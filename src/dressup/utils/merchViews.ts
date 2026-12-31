/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { buildBiggsJoints } from '../../room3d/biggsBody';
import { getWearableMerch, makeLooseMerch, type MerchPart } from '../../room3d/biggsMerch';
import { getShopCatalog } from '../../services/shopifyShop';
import { detectSoftwareWebGL, isMobileOrLowMemDevice, releaseCanvas } from './mobilePerf';
import { createSafeWebGLRenderer } from '../../utils/safeWebGL';

let sharedMerchRenderer: THREE.WebGLRenderer | null = null;
let merchRendererIdleTimer: number | null = null;

function disposeSharedMerchRenderer(): void {
  if (merchRendererIdleTimer !== null) {
    window.clearTimeout(merchRendererIdleTimer);
    merchRendererIdleTimer = null;
  }
  if (sharedMerchRenderer) {
    const canvas = sharedMerchRenderer.domElement;
    sharedMerchRenderer.dispose();
    releaseCanvas(canvas);
    sharedMerchRenderer = null;
  }
}

function getSharedMerchRenderer(): THREE.WebGLRenderer | null {
  if (merchRendererIdleTimer !== null) {
    window.clearTimeout(merchRendererIdleTimer);
    merchRendererIdleTimer = null;
  }
  if (sharedMerchRenderer) {
    const gl = sharedMerchRenderer.getContext();
    if (gl && !gl.isContextLost()) return sharedMerchRenderer;
    disposeSharedMerchRenderer();
  }
  sharedMerchRenderer = createSafeWebGLRenderer({
    alpha: true,
    antialias: !detectSoftwareWebGL(),
    preserveDrawingBuffer: true,
    powerPreference: 'low-power',
  });
  return sharedMerchRenderer;
}

function scheduleMerchRendererIdleDispose(): void {
  if (merchRendererIdleTimer !== null) window.clearTimeout(merchRendererIdleTimer);
  merchRendererIdleTimer = window.setTimeout(disposeSharedMerchRenderer, 12000);
}

/**
 * Pictures of a shop piece as it's worn, from the front, back and both sides (and with his arms out for shirts), for the flat model pictures
 * (#1 to #5). They're taken once of the same 3D clothes Biggs wears, then the 3D is put away again.
 */

export type MerchViewAngle = 'front' | 'side-right' | 'back' | 'side-left';
/** Shirts are also needed with his arms straight out, for the poses */
export type MerchPicture = MerchViewAngle | 'tpose';

/** Which way he's turned for each, in quarter turns to his left */
const TURNS: Record<MerchViewAngle, number> = { front: 0, 'side-right': 1, back: 2, 'side-left': 3 };
export const MERCH_VIEW_ANGLES = Object.keys(TURNS) as MerchViewAngle[];

/** The part of him in the picture, in metres: half the width, then the heights */
const FRAME = { half: 0.42, bottom: 0, top: 1.02 };
const TOP_FRAME = { half: 0.4, bottom: 0.64, top: 1.5 };
/** Wide enough for both arms */
const TPOSE_HALF = 0.78;
/** How his arms are in the model pictures: out to the side, the elbow, forward, the forearm forward, the shoulder up */
const ARMS: Record<'front' | 'side' | 'tpose', { out: number; elbow: number; forward: number; reach: number; raise: number }> = {
  front: { out: 0.13, elbow: 0, forward: 0, reach: 0, raise: 0 },
  side: { out: 0.06, elbow: 0, forward: 0.06, reach: -0.36, raise: 0 },
  // His shoulders come up with them
  tpose: { out: 1.5, elbow: -0.06, forward: 0, reach: 0, raise: 0.045 },
};
/** Where the waistband of every pair starts, and where long ones end */
export const WAIST_HEIGHT = 0.961;
export const ANKLE_HEIGHT = 0.08;

export interface MerchViews {
  part: MerchPart;
  piece: string;
  half: number;
  bottom: number;
  top: number;
  pictures: Partial<Record<MerchPicture, HTMLCanvasElement>>;
  /** Half the width of the picture with his arms out */
  tposeHalf: number;
  /** Just the sleeve on the near side, to go over his arm */
  sleeves: Partial<Record<'side-right' | 'side-left', HTMLCanvasElement>>;
}

const cache = new Map<string, Promise<MerchViews | null>>();
// One at a time: phones only allow so much 3D at once
let queue: Promise<unknown> = Promise.resolve();

/** Which way each panel faces, in the front and back halves of a shirt */
interface Panel {
  triangles: number[];
  /** Added up over the panel: how much it faces forward, and where its middle is */
  forward: number;
  x: number;
}

/**
 * Shirts are made of a front and a back, each a body panel and two sleeves that aren't joined up. Some panels
 * are modelled facing in, which only matters when nobody's in the shirt, so those are turned round. The
 * sleeves are put at the end so one can be drawn without the rest: the result picks what to show, the left
 * sleeve, the right one, everything that shows with his arms out, or null for the whole shirt.
 */
function sortPanels(meshes: THREE.SkinnedMesh[]) {
  const corners = [0, 1, 2].map(() => new THREE.Vector3());
  const [edge, facing] = [new THREE.Vector3(), new THREE.Vector3()];
  const spans = meshes.map((mesh) => {
    const { geometry } = mesh;
    const normal = geometry.getAttribute('normal');
    const index = geometry.getIndex();
    const order = index
      ? Array.from(index.array as ArrayLike<number>)
      : Array.from({ length: geometry.getAttribute('position').count }, (_, n) => n);
    // Points that share a triangle are on the same panel
    const joined = Array.from({ length: normal.count }, (_, n) => n);
    const panelOf = (v: number): number => {
      while (joined[v] !== v) v = joined[v] = joined[joined[v]];
      return v;
    };
    for (let t = 0; t < order.length; t += 3) {
      joined[panelOf(order[t])] = panelOf(order[t + 1]);
      joined[panelOf(order[t + 1])] = panelOf(order[t + 2]);
    }
    const panels = new Map<number, Panel>();
    for (let t = 0; t < order.length; t += 3) {
      const id = panelOf(order[t]);
      const panel = panels.get(id) ?? { triangles: [], forward: 0, x: 0 };
      panels.set(id, panel);
      corners.forEach((corner, n) => mesh.getVertexPosition(order[t + n], corner));
      facing.subVectors(corners[1], corners[0]).cross(edge.subVectors(corners[2], corners[0]));
      panel.forward += facing.z;
      panel.x += corners[0].x;
      panel.triangles.push(order[t], order[t + 1], order[t + 2]);
    }
    const isBack = mesh.name.endsWith(' back');
    const groups: Record<'body' | 'L' | 'R', number[]> = { body: [], L: [], R: [] };
    panels.forEach(({ triangles, forward, x }) => {
      if (forward < 0 !== isBack) {
        for (let t = 0; t < triangles.length; t += 3) [triangles[t + 1], triangles[t + 2]] = [triangles[t + 2], triangles[t + 1]];
        new Set(triangles).forEach((v) => normal.setXYZ(v, -normal.getX(v), -normal.getY(v), -normal.getZ(v)));
      }
      const middle = x / (triangles.length / 3);
      const group = groups[middle < -0.1 ? 'L' : middle > 0.1 ? 'R' : 'body'];
      triangles.forEach((v) => group.push(v));
    });
    const body = groups.body.length;
    const left = groups.L.length;
    geometry.setIndex([...groups.body, ...groups.L, ...groups.R]);
    return {
      geometry,
      all: [0, order.length],
      // The back panel gets pulled out into wings when his arms go up
      open: isBack ? [body, order.length - body] : [0, order.length],
      L: [body, left],
      R: [body + left, groups.R.length],
    };
  });
  return (show: 'L' | 'R' | 'open' | null) =>
    spans.forEach((span) => {
      const [start, count] = span[show ?? 'all'];
      span.geometry.setDrawRange(start, count);
    });
}

async function takePictures(itemId: string): Promise<MerchViews | null> {
  const { products } = await getShopCatalog();
  const product = products.find((p) => p.itemId === itemId);
  const item = product ? getWearableMerch(product) : null;
  if (!item) return null;
  const { root, joints } = buildBiggsJoints();
  // Legs a little apart, as in the pictures
  joints.LegL.rotation.z = -0.035;
  joints.LegR.rotation.z = 0.035;
  if (item.part === 'head') return null;
  const isTop = item.part === 'top';
  const merch = await makeLooseMerch(item, joints);
  if (!merch) return null;

  const frame = isTop ? TOP_FRAME : FRAME;
  const isMobile = isMobileOrLowMemDevice();
  const perMetre = isTop ? (isMobile ? 380 : 560) : isMobile ? 440 : 640;
  const h = Math.round((frame.top - frame.bottom) * perMetre);
  const renderer = getSharedMerchRenderer();
  if (!renderer) {
    merch.dispose();
    return null;
  }
  try {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(1);
    const scene = new THREE.Scene();
    // Lit from the front and a little above, like the photos of him
    const key = new THREE.DirectionalLight(0xffffff, 1.7);
    key.position.set(-0.8, 2.2, 3.4);
    scene.add(key, new THREE.HemisphereLight(0xffffff, 0xb0a596, 2.1));
    const spinner = new THREE.Group();
    spinner.add(root);
    root.add(...merch.meshes);
    merch.meshes.forEach((mesh) => {
      mesh.frustumCulled = false;
      // He isn't there to hide the inside of it, so leave out whatever faces away
      (mesh.material as THREE.MeshStandardMaterial).side = THREE.FrontSide;
    });
    scene.add(spinner);
    const middle = (frame.top + frame.bottom) / 2;
    const camera = new THREE.OrthographicCamera(-frame.half, frame.half, frame.top - middle, frame.bottom - middle, 0.1, 6);
    camera.position.set(0, middle, 3);
    const pictures: MerchViews['pictures'] = {};
    const sleeves: MerchViews['sleeves'] = {};
    const take = (half: number) => {
      const wide = Math.round(half * 2 * perMetre);
      renderer!.setSize(wide, h, false);
      camera.left = -half;
      camera.right = half;
      camera.updateProjectionMatrix();
      renderer!.render(scene, camera);
      const picture = document.createElement('canvas');
      picture.width = wide;
      picture.height = h;
      const ctx = picture.getContext('2d');
      if (!ctx || renderer!.getContext().isContextLost()) throw new Error('No picture');
      ctx.drawImage(renderer!.domElement, 0, 0);
      return picture;
    };
    const shoulder = joints.ArmL.position.y;
    const setArms = ({ out, elbow, forward, reach, raise }: (typeof ARMS)['front']) =>
      ([['L', -1], ['R', 1]] as [string, number][]).forEach(([S, side]) => {
        joints[`Arm${S}`].position.y = shoulder + raise;
        joints[`Arm${S}`].rotation.set(forward, 0, side * out);
        joints[`Forearm${S}`].rotation.set(reach, 0, side * elbow);
      });
    root.updateMatrixWorld(true);
    const sleeveOnly = isTop ? sortPanels(merch.meshes) : null;
    for (const angle of MERCH_VIEW_ANGLES) {
      const fromSide = angle === 'side-right' || angle === 'side-left';
      if (isTop) setArms(ARMS[fromSide ? 'side' : 'front']);
      spinner.rotation.y = (TURNS[angle] * Math.PI) / 2;
      pictures[angle] = take(frame.half);
      if (fromSide && sleeveOnly) {
        sleeveOnly(angle === 'side-right' ? 'L' : 'R');
        sleeves[angle] = take(frame.half);
        sleeveOnly(null);
      }
    }
    if (isTop) {
      setArms(ARMS.tpose);
      sleeveOnly?.('open');
      // Short sleeves stop above his elbows, so they bend with the right part of his arms
      if (item.piece === 'tee' || item.piece === 'football') joints.ArmL.scale.y = joints.ArmR.scale.y = 0.62;
      spinner.rotation.y = 0;
      pictures.tpose = take(TPOSE_HALF);
    }
    return { part: item.part, piece: item.piece, ...frame, tposeHalf: TPOSE_HALF, pictures, sleeves };
  } catch {
    disposeSharedMerchRenderer();
    return null;
  } finally {
    merch.dispose();
    if (sharedMerchRenderer) {
      scheduleMerchRendererIdleDispose();
    }
  }
}

/** The four pictures of a piece, or null when there's no 3D shape for it or it can't be loaded right now */
export function getMerchViews(itemId: string): Promise<MerchViews | null> {
  const ready = cache.get(itemId);
  if (ready) {
    cache.delete(itemId);
    cache.set(itemId, ready); // most recent last
    return ready;
  }
  const job = queue.then(() => takePictures(itemId)).catch(() => null);
  queue = job;
  cache.set(itemId, job);
  void job.then((views) => {
    if (!views) cache.delete(itemId); // try again next time
  });
  const most = isMobileOrLowMemDevice() ? 5 : 10;
  for (const [oldId, old] of cache) {
    if (cache.size <= most) break;
    cache.delete(oldId);
    void old.then((views) => views && [...Object.values(views.pictures), ...Object.values(views.sleeves)].forEach((c) => releaseCanvas(c)));
  }
  return job;
}
