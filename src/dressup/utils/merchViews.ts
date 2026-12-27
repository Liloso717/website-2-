/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { buildBiggsJoints } from '../../room3d/biggsBody';
import { getWearableMerch, makeLooseMerch, type MerchPart } from '../../room3d/biggsMerch';
import { getShopCatalog } from '../../services/shopifyShop';
import { detectSoftwareWebGL, isMobileOrLowMemDevice, releaseCanvas } from './mobilePerf';

/**
 * Pictures of a shop piece as it's worn, from the front, back and both sides, for the flat model pictures
 * (#1 to #5). They're taken once of the same 3D clothes Biggs wears, then the 3D is put away again.
 */

export type MerchViewAngle = 'front' | 'side-right' | 'back' | 'side-left';

/** Which way he's turned for each, in quarter turns to his left */
const TURNS: Record<MerchViewAngle, number> = { front: 0, 'side-right': 1, back: 2, 'side-left': 3 };
export const MERCH_VIEW_ANGLES = Object.keys(TURNS) as MerchViewAngle[];

/** The part of him in the picture, in metres: half the width, then the heights */
const FRAME = { half: 0.42, bottom: 0, top: 1.02 };
/** Where the waistband of every pair starts, and where long ones end */
export const WAIST_HEIGHT = 0.961;
export const ANKLE_HEIGHT = 0.08;

export interface MerchViews {
  part: MerchPart;
  piece: string;
  half: number;
  bottom: number;
  top: number;
  pictures: Record<MerchViewAngle, HTMLCanvasElement>;
}

const cache = new Map<string, Promise<MerchViews | null>>();
// One at a time: phones only allow so much 3D at once
let queue: Promise<unknown> = Promise.resolve();

async function takePictures(itemId: string): Promise<MerchViews | null> {
  const { products } = await getShopCatalog();
  const product = products.find((p) => p.itemId === itemId);
  const item = product ? getWearableMerch(product) : null;
  if (!item) return null;
  const { root, joints } = buildBiggsJoints();
  // Legs a little apart, as in the pictures
  joints.LegL.rotation.z = -0.035;
  joints.LegR.rotation.z = 0.035;
  // Only what goes on his legs: shirts would need his hair and arms out of the way
  if (item.part !== 'bottom' && item.part !== 'under') return null;
  const merch = await makeLooseMerch(item, joints);
  if (!merch) return null;

  const frame = FRAME;
  const perMetre = isMobileOrLowMemDevice() ? 440 : 640;
  const w = Math.round(frame.half * 2 * perMetre);
  const h = Math.round((frame.top - frame.bottom) * perMetre);
  let renderer: THREE.WebGLRenderer | null = null;
  try {
    renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: !detectSoftwareWebGL(),
      preserveDrawingBuffer: true,
      powerPreference: 'low-power',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(1);
    renderer.setSize(w, h, false);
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
    const pictures = {} as Record<MerchViewAngle, HTMLCanvasElement>;
    for (const angle of MERCH_VIEW_ANGLES) {
      spinner.rotation.y = (TURNS[angle] * Math.PI) / 2;
      renderer.render(scene, camera);
      const picture = document.createElement('canvas');
      picture.width = w;
      picture.height = h;
      const ctx = picture.getContext('2d');
      if (!ctx || renderer.getContext().isContextLost()) throw new Error('No picture');
      ctx.drawImage(renderer.domElement, 0, 0);
      pictures[angle] = picture;
    }
    return { part: item.part, piece: item.piece, ...frame, pictures };
  } catch {
    return null;
  } finally {
    merch.dispose();
    if (renderer) {
      renderer.dispose();
      renderer.forceContextLoss();
      releaseCanvas(renderer.domElement);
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
  const most = isMobileOrLowMemDevice() ? 4 : 10;
  for (const [oldId, old] of cache) {
    if (cache.size <= most) break;
    cache.delete(oldId);
    void old.then((views) => views && Object.values(views.pictures).forEach(releaseCanvas));
  }
  return job;
}
