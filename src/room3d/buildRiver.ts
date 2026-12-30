/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import sealUrl from '../assets/images/villa_seal_512.webp';
import { Joiner, place, seeded, tint, type Tint } from '../squads/shapes';
import { loadPicture } from './wallPictures';

type Spot = [x: number, z: number];

/**
 * The lazy river: a lagoon by the patio with the runway standing in it, then all the way round the field and back past
 * the house, under the bridge. These are the edges of the water.
 */
export const RIVER = {
  water: -0.16,
  floor: -0.54,
  left: [-9.1, -7.35],
  right: [7.0, 8.8],
  far: [-30.5, -28.75],
  near: [-15.5, -13.85],
  lagoon: { x0: -7.35, x1: -1.7, z0: -11.05, z1: -6.75 },
} as const;

/** The bridge over it, on the way from the back door to the field */
export const BRIDGE = { x: 0.075, half: 0.95, z0: -16.75, z1: -12.6, rise: 0.8 };

/** How high the bridge is under him, or null when he isn't on it */
export function bridgeHeight(x: number, z: number): number | null {
  if (Math.abs(x - BRIDGE.x) > BRIDGE.half + 0.05 || z < BRIDGE.z0 || z > BRIDGE.z1) return null;
  return 0.06 + BRIDGE.rise * Math.sin(((z - BRIDGE.z0) / (BRIDGE.z1 - BRIDGE.z0)) * Math.PI);
}

/** A shape with its corners rounded off, as a run of points. Each corner has its own radius. */
function rounded(corners: [x: number, z: number, r: number][]): Spot[] {
  const out: Spot[] = [];
  corners.forEach(([x, z, r], i) => {
    const [px, pz] = corners[(i + corners.length - 1) % corners.length];
    const [nx, nz] = corners[(i + 1) % corners.length];
    const back = Math.hypot(px - x, pz - z);
    const on = Math.hypot(nx - x, nz - z);
    const a: Spot = [x + ((px - x) / back) * r, z + ((pz - z) / back) * r];
    const b: Spot = [x + ((nx - x) / on) * r, z + ((nz - z) / on) * r];
    const steps = r > 0.05 ? 7 : 0;
    if (!steps) out.push([x, z]);
    for (let k = 0; k <= steps && steps; k++) {
      const t = k / steps;
      const u = 1 - t;
      // Close enough to a quarter circle
      const w = u * u + 1.414 * u * t + t * t;
      out.push([(u * u * a[0] + 1.414 * u * t * x + t * t * b[0]) / w, (u * u * a[1] + 1.414 * u * t * z + t * t * b[1]) / w]);
    }
  });
  return out;
}

const { left: L, right: R, far: F, near: N, lagoon: G } = RIVER;
/** Round the outside of all the water, and round the field in the middle of it */
const OUTSIDE = rounded([
  [G.x1, G.z1, 0.7], [L[0], G.z1, 1.5], [L[0], F[0], 1.7], [R[1], F[0], 1.7], [R[1], N[1], 1.7],
  [L[1], N[1], 0.55], [L[1], G.z0, 0.55], [G.x1, G.z0, 0.5],
]);
const ISLAND = rounded([[L[1], N[0], 1.1], [L[1], F[1], 1.1], [R[0], F[1], 1.1], [R[0], N[0], 1.1]]);

const flat = (points: Spot[]) => points.map(([x, z]) => new THREE.Vector2(x, -z));
export interface Plot { x0: number; x1: number; z0: number; z1: number }

/** The ground round the water, and the island the field is on */
export function groundShapes({ x0, x1, z0, z1 }: Plot): THREE.Shape[] {
  const land = new THREE.Shape(flat([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]));
  land.holes.push(new THREE.Shape(flat(OUTSIDE)));
  return [land, new THREE.Shape(flat(ISLAND))];
}

// ---------- the way it flows ----------
const midLeft = (L[0] + L[1]) / 2;
const midRight = (R[0] + R[1]) / 2;
const midFar = (F[0] + F[1]) / 2;
const midNear = (N[0] + N[1]) / 2;
const loopPoints = (): THREE.Vector3[] => {
  const line = rounded([[midLeft, midNear, 1.3], [midLeft, midFar, 1.3], [midRight, midFar, 1.3], [midRight, midNear, 1.3]]);
  const out: THREE.Vector3[] = [];
  line.forEach(([x, z], i) => {
    const [nx, nz] = line[(i + 1) % line.length];
    const parts = Math.max(1, Math.round(Math.hypot(nx - x, nz - z) / 1.4));
    for (let k = 0; k < parts; k++) out.push(new THREE.Vector3(x + ((nx - x) * k) / parts, 0, z + ((nz - z) * k) / parts));
  });
  return out;
};
const LOOP = new THREE.CatmullRomCurve3(loopPoints(), true, 'centripetal');
const LOOP_LENGTH = LOOP.getLength();
/** From where he gets in, round the end of the runway and out into the river */
const WAY_IN = new THREE.CatmullRomCurve3(
  ([[-2.55, -9.1], [-2.6, -8.2], [-3.3, -7.38], [-4.6, -7.28], [-6.2, -7.4], [-7.6, -7.95], [-8.2, -9.3], [midLeft, -11.5], [midLeft, -13.6], [midLeft, midNear - 1.32]] as Spot[]).map(([x, z]) => new THREE.Vector3(x, 0, z)),
  false,
  'centripetal'
);
const WAY_IN_LENGTH = WAY_IN.getLength();
/** Where the way in meets the loop */
const JOINS_AT = (() => {
  const end = WAY_IN.getPointAt(1);
  let best = 0;
  let gap = Infinity;
  for (let i = 0; i < 400; i++) {
    const d = LOOP.getPointAt(i / 400).distanceTo(end);
    if (d < gap) [gap, best] = [d, i / 400];
  }
  return best;
})();

const ahead = new THREE.Vector3();
/** Where the current has taken him after `gone` metres, and which way he's pointing */
export function driftSpot(gone: number, out: THREE.Vector3): number {
  const on = (d: number, to: THREE.Vector3) =>
    d < WAY_IN_LENGTH ? WAY_IN.getPointAt(d / WAY_IN_LENGTH, to) : LOOP.getPointAt((JOINS_AT + (d - WAY_IN_LENGTH) / LOOP_LENGTH) % 1, to);
  on(gone, out);
  on(gone + 0.35, ahead);
  return Math.atan2(ahead.x - out.x, ahead.z - out.z);
}

/** Calls back for every short length of an edge: its middle, how far it's turned and how long it is */
function along(points: Spot[], step: number, each: (x: number, z: number, turn: number, long: number, outX: number, outZ: number) => void) {
  points.forEach(([ax, az], i) => {
    const [bx, bz] = points[(i + 1) % points.length];
    const long = Math.hypot(bx - ax, bz - az);
    if (long < 0.01) return;
    const parts = Math.max(1, Math.round(long / step));
    const turn = Math.atan2(-(bz - az), bx - ax);
    for (let k = 0; k < parts; k++) {
      const t = (k + 0.5) / parts;
      each(ax + (bx - ax) * t, az + (bz - az) * t, turn, long / parts, (bz - az) / long, -(bx - ax) / long);
    }
  });
}

/** Pool tiles, the size of a square metre and a bit */
function drawTiles(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  if (!g) return c;
  const rand = seeded(5);
  g.fillStyle = '#0d7f94';
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32)
    for (let x = 0; x < 256; x += 32) {
      g.fillStyle = `hsl(${184 + rand() * 9}, ${62 + rand() * 12}%, ${44 + rand() * 10}%)`;
      g.fillRect(x + 1, y + 1, 30, 30);
    }
  return c;
}

/** The light that dances on water */
function drawShimmer(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  if (!g) return c;
  g.strokeStyle = 'rgba(255,255,255,0.9)';
  g.lineWidth = 3;
  const at = (i: number, j: number): [number, number] => [i * 64 + 14 * Math.sin((i % 4) * 2.4 + (j % 4) * 1.7), j * 64 + 14 * Math.cos((i % 4) * 1.3 + (j % 4) * 2.9)];
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 4; x++) {
      const [ax, ay] = at(x, y);
      const [bx, by] = at(x + 1, y);
      const [cx, cy] = at(x, y + 1);
      g.beginPath();
      g.moveTo(bx, by);
      g.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + 11, ax, ay);
      g.quadraticCurveTo((ax + cx) / 2 + 11, (ay + cy) / 2, cx, cy);
      g.stroke();
    }
  return c;
}

export interface RiverHandle {
  group: THREE.Group;
  /** Kept apart from the pieces that never move */
  moving: THREE.Object3D[];
  /** What he floats on. It waits by the steps until he gets on */
  float: THREE.Object3D;
  update: (elapsed: number) => void;
}

/** The river's water, its tiled bed and stone edge, the bridge over it, and the tubes that drift round. */
export function buildRiver(): RiverHandle {
  const group = new THREE.Group();
  const rand = seeded(212);
  const solid = new Joiner();
  const glow = new Joiner();
  const stone = tint(0xf3eee3);
  const teal = tint(0x17938e);
  const deepTeal = tint(0x0f5257);
  const white = tint(0xf8f5ee);
  const orange = tint(0xe2703a);
  const gold = tint(0xd2a24c);
  const black = tint(0x1b1f26);
  const cyan = tint(0x7df3ff, 1.5);
  const cube = (w: number, h: number, d: number, x: number, y: number, z: number, color: Tint, turn = 0, to = solid, shade?: (y: number) => number) =>
    to.add(place(new THREE.BoxGeometry(w, h, d), x, y, z, turn), color, shade);

  // ---------- banks: tiles down to the bed, a stone edge along the top and a line of light under it ----------
  const bank = (points: Spot[], side: 1 | -1) => {
    along(points, 0.62, (x, z, turn, long, ox, oz) => {
      cube(long + 0.02, 0.6, 0.04, x - ox * side * 0.015, -0.25, z - oz * side * 0.015, tint(0x1a9aa0, 0.92 + rand() * 0.16), turn, solid, (y) => 0.55 + Math.max(0, y + 0.55) * 0.85);
      cube(long - 0.012, 0.07, 0.34, x + ox * side * 0.1, 0.085, z + oz * side * 0.1, tint(0xf3eee3, 0.94 + rand() * 0.1), turn);
      cube(long + 0.01, 0.022, 0.02, x - ox * side * 0.045, 0.03, z - oz * side * 0.045, cyan, turn, glow);
    });
  };
  bank(OUTSIDE, areaOf(OUTSIDE) > 0 ? 1 : -1);
  bank(ISLAND, areaOf(ISLAND) > 0 ? -1 : 1);

  // ---------- the bed, and the water ----------
  const shape = new THREE.Shape(flat(OUTSIDE));
  shape.holes.push(new THREE.Shape(flat(ISLAND)));
  const sheet = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
  const textured = (canvas: HTMLCanvasElement) => {
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 4;
    return map;
  };
  const tiles = textured(drawTiles());
  tiles.repeat.set(0.75, 0.75);
  const bedMat = new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.4, emissive: 0x1aa3b5, emissiveIntensity: 0.16 });
  bedMat.addEventListener('dispose', () => tiles.dispose());
  const bed = new THREE.Mesh(sheet, bedMat);
  bed.position.y = RIVER.floor;
  bed.receiveShadow = true;
  group.add(bed);
  const water = new THREE.Mesh(sheet, new THREE.MeshStandardMaterial({ color: 0x1fa9cc, transparent: true, opacity: 0.5, roughness: 0.06, metalness: 0.1, depthWrite: false }));
  water.position.y = RIVER.water;
  water.renderOrder = 1;
  group.add(water);

  // The W Club seal on the bed, in front of the runway
  const sealMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  let gone = false;
  sealMat.addEventListener('dispose', () => {
    gone = true;
    sealMat.map?.dispose();
  });
  void loadPicture(sealUrl).then((img) => {
    if (gone || !img) return;
    const map = new THREE.Texture(img);
    map.colorSpace = THREE.SRGBColorSpace;
    map.needsUpdate = true;
    sealMat.map = map;
    sealMat.opacity = 0.8;
    sealMat.needsUpdate = true;
  });
  const seal = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), sealMat);
  seal.position.set(-6.3, RIVER.floor + 0.01, -8.6);
  group.add(seal);

  // Light on the water that runs with the current: a ribbon down the middle of it, and the lagoon's own
  const ribbon = (curve: THREE.CatmullRomCurve3, length: number, half: number) => {
    const n = Math.round(length / 0.5);
    const position: number[] = [];
    const normal: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    const at = new THREE.Vector3();
    const way = new THREE.Vector3();
    for (let i = 0; i <= n; i++) {
      curve.getPointAt(Math.min(1, i / n), at);
      curve.getTangentAt(Math.min(1, i / n), way);
      [-1, 1].forEach((s) => {
        position.push(at.x + way.z * half * s, 0, at.z - way.x * half * s);
        normal.push(0, 1, 0);
        uv.push((i / n) * Math.round(length / 2.1), (s + 1) * 0.42);
      });
      if (i < n) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    return geo;
  };
  const loopStrip = ribbon(LOOP, LOOP_LENGTH, 0.84);
  const pond = new THREE.PlaneGeometry(G.x1 - L[0] - 0.1, G.z1 - G.z0 - 0.1).rotateX(-Math.PI / 2);
  const flows: { map: THREE.Texture; fast: number; pond: boolean }[] = [];
  const shimmer = (geo: THREE.BufferGeometry, x: number, z: number, opacity: number, repeat: [number, number], fast: number, add: boolean, order: number, isPond = false) => {
    const map = textured(drawShimmer());
    map.repeat.set(...repeat);
    const mat = new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, ...(add ? { blending: THREE.AdditiveBlending } : {}) });
    mat.addEventListener('dispose', () => map.dispose());
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, RIVER.water + order * 0.004, z);
    mesh.renderOrder = order + 1;
    group.add(mesh);
    flows.push({ map, fast, pond: isPond });
  };
  shimmer(loopStrip, 0, 0, 0.36, [1, 1], 0.42, false, 1);
  shimmer(loopStrip, 0, 0, 0.2, [0.62, 0.8], 0.27, true, 2);
  shimmer(pond, (L[0] + G.x1) / 2, (G.z0 + G.z1) / 2, 0.34, [4.6, 2.6], 0.03, false, 1, true);

  // ---------- the bridge ----------
  const span = BRIDGE.z1 - BRIDGE.z0;
  const planks = 23;
  const slope = (z: number) => Math.atan2(((bridgeHeight(BRIDGE.x, Math.min(BRIDGE.z1, z + 0.02)) ?? 0.06) - (bridgeHeight(BRIDGE.x, Math.max(BRIDGE.z0, z - 0.02)) ?? 0.06)), 0.04);
  for (let i = 0; i < planks; i++) {
    const z = BRIDGE.z0 + ((i + 0.5) * span) / planks;
    const y = bridgeHeight(BRIDGE.x, z) ?? 0.06;
    solid.add(place(new THREE.BoxGeometry(BRIDGE.half * 2, 0.06, span / planks / Math.cos(slope(z)) - 0.012).rotateX(-slope(z)), BRIDGE.x, y - 0.03, z), tint(0xa87348, 0.84 + rand() * 0.3));
  }
  [-1, 1].forEach((side) => {
    const x = BRIDGE.x + side * (BRIDGE.half + 0.02);
    const arch = (up: number, r: number, color: Tint, to = solid) => {
      const points = Array.from({ length: 13 }, (_, i) => {
        const z = BRIDGE.z0 + (i * span) / 12;
        return new THREE.Vector3(x, (bridgeHeight(BRIDGE.x, THREE.MathUtils.clamp(z, BRIDGE.z0 + 0.001, BRIDGE.z1 - 0.001)) ?? 0.06) + up, z);
      });
      to.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 26, r, 7), color);
    };
    arch(-0.05, 0.05, black);
    arch(0.62, 0.028, black);
    arch(0.34, 0.012, gold);
    arch(0.02, 0.012, tint(0xffc27a, 1.7), glow);
    for (let i = 0; i <= 6; i++) {
      const z = BRIDGE.z0 + 0.08 + (i * (span - 0.16)) / 6;
      const y = bridgeHeight(BRIDGE.x, z) ?? 0.06;
      solid.add(place(new THREE.CylinderGeometry(0.018, 0.018, 0.66, 8), x, y + 0.3, z), black);
    }
  });

  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.03 });
  const finish = (joiner: Joiner, mat: THREE.Material, shadow: boolean) => {
    const mesh = new THREE.Mesh(joiner.build(), mat);
    mesh.castShadow = mesh.receiveShadow = shadow;
    group.add(mesh);
  };
  finish(solid, paint, true);
  finish(glow, new THREE.MeshBasicMaterial({ vertexColors: true }), false);

  // ---------- his float, and tubes going round on their own ----------
  const plastic = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.02 });
  const float = new THREE.Group();
  const lilo = new Joiner();
  for (let i = 0; i < 6; i++) lilo.add(place(new THREE.CapsuleGeometry(0.1, 1.5, 6, 12).rotateX(Math.PI / 2), -0.45 + i * 0.18, 0, 0.1), i % 2 ? white : teal);
  lilo.add(place(new THREE.CapsuleGeometry(0.13, 0.86, 6, 12).rotateZ(Math.PI / 2), 0, 0.09, 0.86), orange);
  float.add(new THREE.Mesh(lilo.build(), plastic));
  group.add(float);
  const ring = new Joiner();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ring.add(place(new THREE.SphereGeometry(0.15, 9, 7).scale(1, 0.85, 1), Math.cos(a) * 0.36, 0.04, Math.sin(a) * 0.36), i % 2 ? white : orange);
  }
  const TUBES = 7;
  const tubes = new THREE.InstancedMesh(ring.build(), plastic, TUBES);
  tubes.frustumCulled = false;
  tubes.castShadow = true;
  group.add(tubes);
  const spot = new THREE.Vector3();
  const spin = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  const place4 = new THREE.Matrix4();
  const colors = [0xffffff, 0x8fe3dd, 0xffffff, 0xffd27d, 0xffffff, 0xa9d5ff, 0xffffff];
  colors.forEach((c, i) => tubes.setColorAt(i, new THREE.Color(c)));

  return {
    group,
    moving: [group],
    float,
    update: (elapsed) => {
      flows.forEach(({ map, fast, pond: isPond }) => {
        if (isPond) map.offset.set(Math.sin(elapsed * 0.21) * 0.3 + elapsed * fast, elapsed * 0.026);
        else map.offset.set(-elapsed * fast * map.repeat.x, Math.sin(elapsed * 0.3) * 0.05);
      });
      for (let i = 0; i < TUBES; i++) {
        LOOP.getPointAt((i / TUBES + (elapsed * 0.5) / LOOP_LENGTH) % 1, spot);
        spot.x += Math.sin(elapsed * 0.4 + i * 2) * 0.2;
        spot.z += Math.cos(elapsed * 0.33 + i * 2.6) * 0.2;
        spot.y = RIVER.water + Math.sin(elapsed * 1.6 + i) * 0.015;
        spin.setFromAxisAngle(UP, elapsed * 0.12 * (i % 2 ? 1 : -1) + i);
        tubes.setMatrixAt(i, place4.compose(spot, spin, one));
      }
      tubes.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Which way round a run of points goes */
function areaOf(points: Spot[]): number {
  return points.reduce((sum, [ax, az], i) => {
    const [bx, bz] = points[(i + 1) % points.length];
    return sum + ax * bz - bx * az;
  }, 0);
}
