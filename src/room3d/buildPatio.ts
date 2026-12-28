/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import sealUrl from '../assets/images/villa_seal_512.webp';
import { Joiner, leaves, palm, place, seeded, tint, type Tint } from '../squads/shapes';
import { buildSmoothBottle } from './buildHandProps';
import { softBox } from './softBox';
import type { StudioSet } from './types';
import { loadPicture } from './wallPictures';

/** How far the patio pushes the field back from the house */
export const PATIO = 9.8;
/** Where it starts and ends, and the edge of the field beyond */
export const PATIO_Z = { near: -4.75, far: -4.75 - PATIO };

/** The outdoor pool: nine feet deep, tiled, with the big screen at its far side */
export const SWIM = { x0: -7.05, x1: -1.7, z0: -10.55, z1: -6.95, rim: 0.36, water: 0.27, deep: 0.27 - 2.74 };
/** The hole in the ground it needs */
export const SWIM_HOLE = { x0: SWIM.x0 + 0.14, x1: SWIM.x1 - 0.14, z0: SWIM.z0 + 0.14, z1: SWIM.z1 - 0.14 };
/** The stage behind it. `top` is how high he stands on it */
export const STAGE = { x0: -7.25, x1: -1.5, z0: -13.55, z1: -11.05, top: 0.82 };
/** The steps up its side, from the path */
export const STAGE_STEPS = { x0: STAGE.x1, x1: STAGE.x1 + 1.26, z0: -12.45, z1: -11.1 };
/** Middle of the big screen, hung over the stage, and how wide its picture is */
export const PATIO_TV = { x: -4.38, y: 3.55, z: -13.05, width: 4.5 };
/** The daybed, across the water from the screen */
export const DAYBED = { x: -4.38, z: -5.75 };
/** The round fire table on the other side of the path */
const FIRE = { x: 4.2, z: -9.35 };

/** What Biggs walks round: x0, x1, z0, z1 */
export const PATIO_SOLID: [number, number, number, number][] = [
  [SWIM.x0 - 0.1, SWIM.x1 + 0.1, SWIM.z0 - 0.1, SWIM.z1 + 0.1],
  // Round the edge of the stage, leaving the steps open
  [STAGE.x0, STAGE.x1, STAGE.z1 - 0.02, STAGE.z1 + 0.1],
  [STAGE.x0, STAGE.x1, STAGE.z0, -13.15],
  [STAGE.x0 - 0.1, STAGE.x0 + 0.1, STAGE.z0, STAGE.z1],
  [STAGE.x1 - 0.06, STAGE.x1 + 0.08, STAGE.z0, STAGE_STEPS.z0 - 0.02],
  [STAGE_STEPS.x0, STAGE_STEPS.x1 - 0.05, STAGE_STEPS.z0 - 0.08, STAGE_STEPS.z0],
  [STAGE_STEPS.x0, STAGE_STEPS.x1 - 0.05, STAGE_STEPS.z1, STAGE_STEPS.z1 + 0.08],
  // The speakers, monitors and mic stand on it
  [-7.05, -6.4, -13.05, -12.5],
  [-2.35, -1.7, -13.05, -12.5],
  [-5.7, -5.1, -11.5, -11.15],
  [-3.6, -3.05, -11.5, -11.15],
  [-3.83, -3.68, -11.63, -11.47],
  [DAYBED.x - 1.05, DAYBED.x + 1.05, DAYBED.z - 0.6, DAYBED.z + 0.55],
  [-7.1, -6.05, -6.45, -4.9], // loungers either side of it
  [-2.7, -1.85, -6.45, -4.9],
  [2.6, 6.7, -6.0, -4.75], // bar and kitchen
  [2.95, 5.35, -6.75, -6.3], // stools
  [FIRE.x - 0.62, FIRE.x + 0.62, FIRE.z - 0.62, FIRE.z + 0.62],
  [2.2, 6.6, -11.75, -10.75], // sofa, back and side
  [5.55, 6.6, -10.75, -8.1],
];

/** How high the ground is out on the patio: up the steps and across the stage */
export function patioHeight(x: number, z: number): number {
  if (x >= STAGE.x0 && x <= STAGE.x1 && z >= STAGE.z0 && z <= STAGE.z1) return STAGE.top;
  const s = STAGE_STEPS;
  if (x > s.x0 && x < s.x1 + 0.12 && z > s.z0 - 0.1 && z < s.z1 + 0.1) return 0.06 + (STAGE.top - 0.06) * Math.min(1, (s.x1 + 0.12 - x) / (s.x1 + 0.12 - s.x0 - 0.1));
  return 0.06;
}

export interface PatioHandle {
  group: THREE.Group;
  /** Kept apart from the pieces that never move */
  moving: THREE.Object3D[];
  spots: { object: THREE.Object3D; set: StudioSet; label: string }[];
  float: THREE.Object3D;
  update: (elapsed: number, seen: boolean) => void;
}

/** The light that dances on water */
function drawShimmer(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  if (!g) return c;
  g.strokeStyle = 'rgba(255,255,255,0.9)';
  g.lineWidth = 3;
  const at = (i: number, j: number): [number, number] => [
    i * 64 + 14 * Math.sin((i % 4) * 2.4 + (j % 4) * 1.7),
    j * 64 + 14 * Math.cos((i % 4) * 1.3 + (j % 4) * 2.9),
  ];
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

/** Tiles under the water, deeper blue in the middle, with the W Club seal */
function drawPoolFloor(seal: HTMLImageElement | null): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 512;
  const g = c.getContext('2d');
  if (!g) return c;
  const rand = seeded(5);
  const t = 32;
  for (let y = 0; y < c.height; y += t)
    for (let x = 0; x < c.width; x += t) {
      const edge = Math.min(x, y, c.width - t - x, c.height - t - y) < t;
      g.fillStyle = edge ? (((x + y) / t) % 2 ? '#0f5257' : '#17938e') : `hsl(${184 + rand() * 9} ${62 + rand() * 12}% ${47 + rand() * 9}%)`;
      g.fillRect(x + 1, y + 1, t - 2, t - 2);
    }
  const deep = g.createRadialGradient(c.width / 2, c.height / 2, 60, c.width / 2, c.height / 2, 430);
  deep.addColorStop(0, 'rgba(0,58,104,0.5)');
  deep.addColorStop(1, 'rgba(0,58,104,0)');
  g.fillStyle = deep;
  g.fillRect(0, 0, c.width, c.height);
  if (seal) {
    g.globalAlpha = 0.82;
    g.drawImage(seal, c.width / 2 - 135, c.height / 2 - 135, 270, 270);
  }
  return c;
}

/** One stretch of the deep pool's wall: waterline tiles, how deep it is, and darker towards the bottom */
function drawPoolWall(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  if (!g) return c;
  const rand = seeded(31);
  const t = 32;
  for (let y = 0; y < 512; y += t)
    for (let x = 0; x < 512; x += t) {
      g.fillStyle = y < t * 2 ? ((x + y) / t) % 2 ? '#0f5257' : '#17938e' : `hsl(${186 + rand() * 9} ${60 + rand() * 12}% ${50 + rand() * 8}%)`;
      g.fillRect(x + 1, y + 1, t - 2, t - 2);
    }
  const shade = g.createLinearGradient(0, 60, 0, 512);
  shade.addColorStop(0, 'rgba(0,48,96,0)');
  shade.addColorStop(1, 'rgba(0,48,96,0.72)');
  g.fillStyle = shade;
  g.fillRect(0, 60, 512, 452);
  g.fillStyle = '#f8f5ee';
  g.fillRect(166, 76, 180, 84);
  g.fillStyle = '#0c3a3d';
  g.font = "800 62px Inter, 'Helvetica Neue', Arial, sans-serif";
  g.textAlign = 'center';
  g.fillText('9 FT', 256, 140);
  return c;
}

/**
 * Biggs's pool patio, between the house and the field: a pool with a big screen across the water, a daybed and
 * loungers, a bar with a grill, and a sofa round a fire under a pergola. The TV itself comes from buildCornerTv.
 */
export function buildPatio(): PatioHandle {
  const group = new THREE.Group();
  const rand = seeded(99);
  const solid = new Joiner();
  const green = new Joiner();
  const glow = new Joiner();
  const shiny = new Joiner();

  const black = tint(0x1b1f26);
  const cream = tint(0xf1e8d8);
  const white = tint(0xf8f5ee);
  const teal = tint(0x17938e);
  const deepTeal = tint(0x0f5257);
  const orange = tint(0xe2703a);
  const teak = tint(0xa87348);
  const stone = tint(0xd8cfbf);
  const gold = tint(0xd2a24c);
  const steel = tint(0xb9c0c7);
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: Tint, round = 0.02, to = solid, turn = 0) =>
    to.add(place(softBox(w, h, d, Math.min(round, w / 3, h / 3, d / 3), 1), x, y, z, turn), color);
  const post = (r: number, h: number, x: number, z: number, color: Tint, y = h / 2, to = solid) =>
    to.add(place(new THREE.CylinderGeometry(r, r, h, 14), x, y, z), color);
  const textured = (canvas: HTMLCanvasElement) => {
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  };

  // ---------- teak deck round the pool, with a stone edge ----------
  const deck = { x0: -7.4, x1: -1.15, z0: -13.7, z1: -5 };
  const plank = 0.17;
  for (let z = deck.z0; z < deck.z1 - 0.01; z += plank) {
    const mid = z + plank / 2;
    const shade = tint(0xa87348, 0.86 + rand() * 0.28);
    const across = mid > SWIM.z0 && mid < SWIM.z1 ? [[deck.x0, SWIM.x0], [SWIM.x1, deck.x1]] : [[deck.x0, deck.x1]];
    across.forEach(([a, b]) => box(b - a, 0.05, plank - 0.012, (a + b) / 2, 0.06, mid, shade, 0));
  }
  box(0.08, 0.07, deck.z1 - deck.z0 + 0.08, deck.x1 + 0.04, 0.062, (deck.z0 + deck.z1) / 2, black, 0);

  // ---------- the pool ----------
  const pw = SWIM.x1 - SWIM.x0;
  const pd = SWIM.z1 - SWIM.z0;
  const px = (SWIM.x0 + SWIM.x1) / 2;
  const pz = (SWIM.z0 + SWIM.z1) / 2;
  const T = 0.28;
  const wallH = SWIM.rim - 0.06;
  [SWIM.z0 + T / 2, SWIM.z1 - T / 2].forEach((z) => {
    box(pw, wallH, T, px, 0.06 + wallH / 2, z, deepTeal, 0);
    box(pw + 0.1, 0.055, T + 0.1, px, SWIM.rim, z, white, 0.02);
  });
  [SWIM.x0 + T / 2, SWIM.x1 - T / 2].forEach((x) => {
    box(T, wallH, pd, x, 0.06 + wallH / 2, pz, deepTeal, 0);
    box(T + 0.1, 0.055, pd, x, SWIM.rim, pz, white, 0.02);
  });
  // Lights under the lip
  [SWIM.z0 - 0.006, SWIM.z1 + 0.006].forEach((z) => box(pw - 0.1, 0.022, 0.01, px, SWIM.rim - 0.05, z, tint(0x7df3ff, 1.5), 0, glow));
  box(0.01, 0.022, pd - 0.1, SWIM.x1 + 0.006, SWIM.rim - 0.05, pz, tint(0x7df3ff, 1.5), 0, glow);
  // A step up to it, and rails to climb out by
  box(0.42, 0.15, 1.5, SWIM.x1 + 0.24, 0.13, -8.75, white, 0.03);
  [-8.35, -9.15].forEach((z) => {
    const arch = new THREE.CatmullRomCurve3([
      new THREE.Vector3(SWIM.x1 + 0.12, 0.2, z), new THREE.Vector3(SWIM.x1 + 0.08, 0.82, z), new THREE.Vector3(SWIM.x1 - 0.14, 0.96, z),
      new THREE.Vector3(SWIM.x1 - 0.38, 0.82, z), new THREE.Vector3(SWIM.x1 - 0.42, 0.1, z),
    ]);
    shiny.add(new THREE.TubeGeometry(arch, 24, 0.024, 8), steel);
  });

  let gone = false;
  const floorMat = new THREE.MeshStandardMaterial({ map: textured(drawPoolFloor(null)), roughness: 0.4, emissive: 0x1aa3b5, emissiveIntensity: 0.16 });
  floorMat.addEventListener('dispose', () => {
    gone = true;
    floorMat.map?.dispose();
  });
  void loadPicture(sealUrl).then((img) => {
    if (gone || !img) return;
    floorMat.map?.dispose();
    floorMat.map = textured(drawPoolFloor(img));
    floorMat.needsUpdate = true;
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(pw - T * 2, pd - T * 2).rotateX(-Math.PI / 2), floorMat);
  floor.position.set(px, SWIM.deep, pz);
  // From the front of the house the deep end would show under the garden, so it's a shallow one until you're out here
  const deepEnd = new THREE.Group();
  deepEnd.visible = false;
  deepEnd.add(floor);
  const shallow = new THREE.Mesh(floor.geometry, floorMat);
  shallow.position.set(px, 0.09, pz);
  group.add(deepEnd, shallow);
  // Tiled walls down to it. Only their insides are drawn, so nothing shows from under the garden
  const wallMap = textured(drawPoolWall());
  wallMap.wrapS = THREE.RepeatWrapping;
  const wallMat = new THREE.MeshStandardMaterial({ map: wallMap, roughness: 0.35, emissive: 0xffffff, emissiveMap: wallMap, emissiveIntensity: 0.22 });
  wallMat.addEventListener('dispose', () => wallMap.dispose());
  const side = (w: number, x: number, z: number, turn: number) => {
    const tall = SWIM.rim - 0.03 - SWIM.deep;
    const geo = new THREE.PlaneGeometry(w, tall);
    const uv = geo.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * Math.max(1, Math.round(w / 2.7)));
    const mesh = new THREE.Mesh(geo, wallMat);
    mesh.position.set(x, SWIM.deep + tall / 2, z);
    mesh.rotation.y = turn;
    deepEnd.add(mesh);
  };
  side(pw - T * 2, px, SWIM.z0 + T + 0.002, 0);
  side(pw - T * 2, px, SWIM.z1 - T - 0.002, Math.PI);
  side(pd - T * 2, SWIM.x0 + T + 0.002, pz, Math.PI / 2);
  side(pd - T * 2, SWIM.x1 - T - 0.002, pz, -Math.PI / 2);
  // Lights down the walls
  const underwater = new THREE.MeshBasicMaterial({ color: 0xd6fbff, toneMapped: false });
  [SWIM.x0 + 1.2, px, SWIM.x1 - 1.2].forEach((x) =>
    [SWIM.z0 + T + 0.02, SWIM.z1 - T - 0.02].forEach((z) => {
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 18).rotateX(Math.PI / 2), underwater);
      lamp.position.set(x, -1.1, z);
      deepEnd.add(lamp);
    })
  );

  const shimmer = textured(drawShimmer());
  shimmer.wrapS = shimmer.wrapT = THREE.RepeatWrapping;
  shimmer.repeat.set(4.4, 3);
  const shimmer2 = shimmer.clone();
  shimmer2.needsUpdate = true;
  shimmer2.repeat.set(3.1, 2.3);
  const surface = new THREE.Group();
  surface.position.set(px, SWIM.water, pz);
  group.add(surface);
  const sheet = new THREE.PlaneGeometry(pw - T * 2, pd - T * 2).rotateX(-Math.PI / 2);
  const layer = (mat: THREE.Material, y: number, order: number, map?: THREE.Texture) => {
    if (map) mat.addEventListener('dispose', () => map.dispose());
    const mesh = new THREE.Mesh(sheet, mat);
    mesh.position.y = y;
    mesh.renderOrder = order;
    surface.add(mesh);
  };
  layer(new THREE.MeshStandardMaterial({ color: 0x1fa9cc, transparent: true, opacity: 0.46, roughness: 0.06, metalness: 0.1, depthWrite: false }), 0, 1);
  layer(new THREE.MeshBasicMaterial({ map: shimmer, transparent: true, opacity: 0.4, depthWrite: false }), 0.004, 2, shimmer);
  layer(new THREE.MeshBasicMaterial({ map: shimmer2, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }), 0.008, 3, shimmer2);

  // ---------- his lilo, and a couple of things bobbing about ----------
  const plastic = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.02 });
  const float = new THREE.Group();
  const lilo = new Joiner();
  for (let i = 0; i < 6; i++)
    lilo.add(place(new THREE.CapsuleGeometry(0.1, 1.5, 6, 12).rotateX(Math.PI / 2), -0.45 + i * 0.18, 0, 0.1), i % 2 ? white : teal);
  lilo.add(place(new THREE.CapsuleGeometry(0.13, 0.86, 6, 12).rotateZ(Math.PI / 2), 0, 0.09, 0.86), orange);
  float.add(new THREE.Mesh(lilo.build(), plastic));
  float.position.set(-4.38, SWIM.water + 0.04, -8.7);
  group.add(float);
  const toys = new THREE.Group();
  const toyShapes = new Joiner();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    toyShapes.add(place(new THREE.SphereGeometry(0.15, 10, 8).scale(1, 0.85, 1), Math.cos(a) * 0.36, 0.04, Math.sin(a) * 0.36), i % 2 ? white : orange);
  }
  const ball = new THREE.SphereGeometry(0.19, 20, 14).toNonIndexed();
  toyShapes.add(place(ball, 1.05, 0.13, -1.5), white);
  toyShapes.add(place(new THREE.SphereGeometry(0.192, 20, 14, 0, 1.05), 1.05, 0.13, -1.5), teal);
  toyShapes.add(place(new THREE.SphereGeometry(0.192, 20, 14, 2.1, 1.05), 1.05, 0.13, -1.5), orange);
  toyShapes.add(place(new THREE.SphereGeometry(0.192, 20, 14, 4.2, 1.05), 1.05, 0.13, -1.5), gold);
  toys.add(new THREE.Mesh(toyShapes.build(), plastic));
  toys.position.set(-6.1, SWIM.water, -8);
  group.add(toys);

  // ---------- the stage, with the screen hung over it from a lighting rig ----------
  const sx = (STAGE.x0 + STAGE.x1) / 2;
  const sw = STAGE.x1 - STAGE.x0;
  const sz = (STAGE.z0 + STAGE.z1) / 2;
  const sd = STAGE.z1 - STAGE.z0;
  box(sw, STAGE.top - 0.1, sd, sx, 0.05 + (STAGE.top - 0.1) / 2, sz, black, 0.01);
  for (let i = 0; i < 14; i++) box(sw + 0.06, 0.05, sd / 14 - 0.01, sx, STAGE.top - 0.025, STAGE.z0 + ((i + 0.5) * sd) / 14, tint(0x7c5433, 0.8 + rand() * 0.24), 0);
  // Front: tiger stripes between two lines of light
  box(sw - 0.1, 0.46, 0.03, sx, 0.4, STAGE.z1 + 0.01, teal, 0.01);
  for (let i = 0; i < 19; i++) {
    const x = STAGE.x0 + 0.25 + (i * (sw - 0.5)) / 18;
    solid.add(place(new THREE.ConeGeometry(0.075, 0.34, 3).scale(1, i % 2 ? -1 : 1, 0.12), x, i % 2 ? 0.45 : 0.35, STAGE.z1 + 0.026), deepTeal);
  }
  [0.15, 0.66].forEach((y) => box(sw - 0.1, 0.026, 0.02, sx, y, STAGE.z1 + 0.03, tint(0xffc27a, 1.7), 0, glow));
  // Steps up the side
  const { x0: sx0, x1: sx1, z0: sz0, z1: sz1 } = STAGE_STEPS;
  const tread = (sx1 - sx0) / 3;
  [0.21, 0.41, 0.61].forEach((h, i) => {
    box(tread + 0.02, h, sz1 - sz0, sx1 - (i + 0.5) * tread, h / 2 + 0.05, (sz0 + sz1) / 2, tint(0x2a2f37), 0.015);
    box(0.03, 0.02, sz1 - sz0 - 0.08, sx1 - i * tread - 0.02, h + 0.055, (sz0 + sz1) / 2, tint(0xffc27a, 1.6), 0, glow);
  });
  // Rig: two towers and a beam across, all lattice
  const RIG = 5.05;
  const truss = (ax: number, ay: number, bx: number, by: number, z: number) => {
    const upright = Math.abs(by - ay) > Math.abs(bx - ax);
    const len = upright ? by - ay : bx - ax;
    [-0.09, 0.09].forEach((i) =>
      [-0.09, 0.09].forEach((k) =>
        shiny.add(place(new THREE.CylinderGeometry(0.018, 0.018, len, 8).rotateZ(upright ? 0 : Math.PI / 2), (ax + bx) / 2 + (upright ? i : 0), (ay + by) / 2 + (upright ? 0 : i), z + k), steel)
      )
    );
    const n = Math.round(len / 0.3);
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) * len) / n;
      const bar = new THREE.CylinderGeometry(0.009, 0.009, 0.33, 6).rotateZ((i % 2 ? 1 : -1) * 0.62 + (upright ? 0 : Math.PI / 2));
      [-0.09, 0.09].forEach((k) => shiny.add(place(bar.clone(), upright ? ax : ax + t, upright ? ay + t : ay, z + k), steel));
      bar.dispose();
    }
  };
  const rigZ = PATIO_TV.z - 0.2;
  [STAGE.x0 + 0.16, STAGE.x1 - 0.16].forEach((x) => truss(x, 0.05, x, RIG, rigZ));
  truss(STAGE.x0 + 0.05, RIG, STAGE.x1 - 0.05, RIG, rigZ);
  [-1.5, 1.5].forEach((dx) => box(0.03, 0.4, 0.03, PATIO_TV.x + dx, RIG - 0.2, rigZ + 0.08, black, 0));
  // Curtain below and behind the screen, and the back of it all as seen from the field
  for (let i = 0; i < 34; i++)
    solid.add(place(new THREE.CylinderGeometry(0.085, 0.085, 4.05, 8, 1).scale(1, 1, 0.5), STAGE.x0 + 0.4 + (i * (sw - 0.8)) / 33, STAGE.top + 2.02, STAGE.z0 + 0.12), i % 2 ? deepTeal : tint(0x0b3f43));
  // Lamps on the beam
  [-2.3, -1.15, 0, 1.15, 2.3].forEach((dx, i) => {
    const x = PATIO_TV.x + dx;
    shiny.add(place(new THREE.CylinderGeometry(0.09, 0.12, 0.24, 16).rotateX(-0.7), x, RIG - 0.18, rigZ + 0.32), black);
    glow.add(place(new THREE.CylinderGeometry(0.105, 0.105, 0.012, 16).rotateX(-0.7), x, RIG - 0.28, rigZ + 0.4), tint([0xff7a1a, 0x7df3ff, 0xfff1cf, 0x7df3ff, 0xff7a1a][i], 1.7));
  });
  // Speaker stacks and floor monitors
  [-1, 1].forEach((side) => {
    const x = sx + side * (sw / 2 - 0.52);
    [0.42, 1.18].forEach((y) => {
      box(0.62, 0.74, 0.5, x, STAGE.top + y - 0.04, -12.78, tint(0x23262d), 0.03);
      solid.add(place(new THREE.CylinderGeometry(0.23, 0.18, 0.03, 28).rotateX(Math.PI / 2), x, STAGE.top + y - 0.1, -12.53), tint(0x6b7280));
      solid.add(place(new THREE.TorusGeometry(0.235, 0.016, 6, 28), x, STAGE.top + y - 0.1, -12.52), gold);
      solid.add(place(new THREE.CylinderGeometry(0.07, 0.05, 0.03, 18).rotateX(Math.PI / 2), x, STAGE.top + y + 0.23, -12.53), tint(0x8b939c));
    });
    solid.add(place(softBox(0.5, 0.26, 0.32, 0.03, 1).rotateX(-0.55), sx + side * 1.05, STAGE.top + 0.13, -11.32), tint(0x23262d));
  });
  // Mic stand
  post(0.12, 0.02, sx + 0.62, -11.55, black, STAGE.top + 0.012, shiny);
  post(0.011, 1.25, sx + 0.62, -11.55, steel, STAGE.top + 0.64, shiny);
  shiny.add(place(new THREE.SphereGeometry(0.035, 12, 10), sx + 0.62, STAGE.top + 1.33, -11.5), steel);

  // ---------- daybed and loungers ----------
  const daybed = (x: number, z: number) => {
    box(1.9, 0.24, 1.08, x, 0.22, z, teak, 0.03);
    box(1.82, 0.18, 1, x, 0.43, z, cream, 0.07);
    box(1.82, 0.4, 0.2, x, 0.68, z + 0.43, cream, 0.08);
    [-0.68, 0.62].forEach((dx, i) => box(0.46, 0.38, 0.16, x + dx, 0.7, z + 0.3, i ? orange : teal, 0.07, solid, i ? -0.12 : 0.14));
    // Posts at the back only, so nothing's in front of the screen
    [[-0.92, 0.5], [0.92, 0.5]].forEach(([dx, dz]) => box(0.06, 2.2, 0.06, x + dx, 1.13, z + dz, black, 0.01));
    box(2.0, 0.05, 1.16, x, 2.24, z, black, 0.01);
    for (let i = 0; i < 9; i++) box(1.9, 0.035, 0.07, x, 2.28, z - 0.52 + i * 0.13, teak, 0.01);
    // Curtains, tied at the back posts
    [-0.9, 0.9].forEach((dx) =>
      [0, 1, 2].forEach((k) => solid.add(place(new THREE.CylinderGeometry(0.045, 0.06, 2.05, 8), x + dx, 1.18, z + 0.44 - k * 0.075), tint(0xfaf6ec, 0.94 + (k % 2) * 0.08)))
    );
  };
  daybed(DAYBED.x, DAYBED.z);
  const lounger = (x: number, z: number, towel: Tint) => {
    box(0.62, 0.07, 1.2, x, 0.3, z - 0.12, white, 0.03);
    solid.add(place(softBox(0.62, 0.07, 0.72, 0.02, 1).rotateX(0.72).translate(0, 0.24, 0.28), x, 0.3, z + 0.42), white);
    box(0.44, 0.03, 0.95, x, 0.35, z - 0.18, towel, 0.012);
    box(0.36, 0.12, 0.14, x, 0.41, z - 0.55, towel, 0.05);
    [[-0.26, -0.6], [0.26, -0.6], [-0.26, 0.4], [0.26, 0.4]].forEach(([dx, dz]) => box(0.05, 0.28, 0.05, x + dx, 0.17, z + dz, steel, 0.01, shiny));
  };
  lounger(-6.58, -5.65, teal);
  lounger(-2.28, -5.65, orange);
  // Parasols over them
  [[-6.95, -5.05, 0], [-1.72, -5.05, 1]].forEach(([x, z, k]) => {
    post(0.03, 2.35, x, z, black);
    post(0.2, 0.07, x, z, black, 0.11);
    const cover = new THREE.ConeGeometry(0.98, 0.36, 8, 1, true);
    solid.add(place(cover, x + (k ? -0.3 : 0.3), 2.32, z - 0.35), k ? orange : teal, (y) => (y > 2.25 ? 1 : 0.85));
    solid.add(place(new THREE.SphereGeometry(0.04, 10, 8), x + (k ? -0.3 : 0.3), 2.52, z - 0.35), gold);
  });

  // ---------- bar and grill, along the house ----------
  const barX = 4.15;
  box(3.1, 0.92, 0.5, barX, 0.52, -5.8, stone, 0.02);
  for (let i = 0; i < 21; i++) box(0.09, 0.84, 0.03, barX - 1.45 + i * 0.145, 0.5, -6.06, teak, 0.01);
  box(3.3, 0.06, 0.74, barX, 1.02, -5.86, tint(0x24282f), 0.015, shiny);
  box(3.0, 0.02, 0.02, barX, 0.955, -6.1, tint(0xffb066, 1.6), 0, glow);
  // Grill, fridge and sink behind, against the house
  box(4.0, 0.9, 0.56, 4.6, 0.51, -5.02, tint(0x3a3f47), 0.02);
  box(4.05, 0.05, 0.6, 4.6, 0.985, -5.02, stone, 0.012);
  box(0.95, 0.3, 0.46, 5.75, 1.16, -5.02, steel, 0.05, shiny);
  box(0.75, 0.025, 0.03, 5.75, 1.2, -5.28, black, 0.01, shiny);
  [0, 1, 2, 3].forEach((i) => shiny.add(place(new THREE.CylinderGeometry(0.028, 0.028, 0.03, 12).rotateX(Math.PI / 2), 5.42 + i * 0.22, 1.06, -5.26), black));
  box(0.62, 0.78, 0.02, 3.3, 0.5, -5.31, steel, 0.02, shiny);
  box(0.02, 0.5, 0.03, 3.54, 0.55, -5.335, black, 0.005, shiny);
  // Some Smooth on the bar and in the ice, and glasses
  const bottles = new THREE.Group();
  [[3.0, 1.05, -5.72, 0.1], [3.16, 1.05, -5.74, -0.2], [3.08, 1.05, -5.6, 0.3], [4.62, 1.05, -5.78, -0.1], [4.45, 0.49, -9.0, -0.6], [-2.62, 0.09, -6.3, 0.4]].forEach(([x, y, z, turn]) => {
    const bottle = buildSmoothBottle();
    bottle.position.set(x, y, z);
    bottle.rotation.y = turn + (z > -6 ? Math.PI : 0);
    bottles.add(bottle);
  });
  group.add(bottles);
  [[3.4, 0xe2703a], [4.2, 0x17938e], [5, 0xe2703a]].forEach(([x, hex]) => {
    shiny.add(place(new THREE.CylinderGeometry(0.04, 0.03, 0.13, 14), x, 1.115, -5.95), tint(hex));
    solid.add(place(new THREE.TorusGeometry(0.03, 0.01, 6, 14), x + 0.045, 1.185, -5.95), tint(0xf4d482));
  });
  [3.25, 4.15, 5.05].forEach((x) => {
    post(0.025, 0.62, x, -6.52, steel, 0.36, shiny);
    post(0.18, 0.03, x, -6.52, steel, 0.075, shiny);
    solid.add(place(new THREE.CylinderGeometry(0.2, 0.18, 0.09, 20), x, 0.71, -6.52), deepTeal);
  });
  // Roof over the bar, with lamps
  [[2.7, -6.2], [6.6, -6.2]].forEach(([x, z]) => box(0.09, 2.5, 0.09, x, 1.28, z, black, 0.01));
  box(4.2, 0.09, 1.55, 4.65, 2.55, -5.5, black, 0.01);
  for (let i = 0; i < 24; i++) box(0.11, 0.05, 1.7, 2.65 + i * 0.174, 2.62, -5.5, tint(0xa87348, 0.86 + rand() * 0.26), 0.01);
  [3.3, 4.15, 5].forEach((x) => {
    post(0.008, 0.36, x, -5.95, black, 2.33);
    glow.add(place(new THREE.SphereGeometry(0.075, 14, 10), x, 2.12, -5.95), tint(0xffc98a, 1.6));
    solid.add(place(new THREE.ConeGeometry(0.13, 0.12, 16, 1, true), x, 2.21, -5.95), gold);
  });

  // ---------- fire table and the sofa round it, under a pergola ----------
  const rug = { x0: 2.3, x1: 6.5, z0: -11.6, z1: -8 };
  box(rug.x1 - rug.x0, 0.025, rug.z1 - rug.z0, (rug.x0 + rug.x1) / 2, 0.066, (rug.z0 + rug.z1) / 2, cream, 0.01);
  for (let i = 0; i < 9; i++) box(rug.x1 - rug.x0 - 0.3, 0.01, 0.1, (rug.x0 + rug.x1) / 2, 0.082, rug.z0 + 0.3 + i * 0.38, i % 2 ? teal : deepTeal, 0);
  const seat = (w: number, d: number, x: number, z: number) => {
    box(w, 0.2, d, x, 0.2, z, teak, 0.02);
    box(w - 0.04, 0.2, d - 0.04, x, 0.4, z, cream, 0.07);
  };
  seat(4.2, 0.85, 4.45, -11.22);
  seat(0.85, 2.4, 6.12, -9.55);
  for (let i = 0; i < 4; i++) box(0.98, 0.42, 0.2, 2.92 + i * 1.02, 0.66, -11.52, cream, 0.08);
  for (let i = 0; i < 2; i++) box(0.2, 0.42, 1.1, 6.42, 0.66, -10.1 + i * 1.14, cream, 0.08);
  [[2.75, -11.3, teal, 0.2], [4.4, -11.3, orange, -0.1], [5.85, -11.25, teal, -0.5], [6.25, -8.75, orange, 1.4]].forEach(([x, z, c, t]) =>
    box(0.42, 0.38, 0.15, x as number, 0.66, z as number, c as Tint, 0.07, solid, t as number)
  );
  solid.add(place(new THREE.CylinderGeometry(0.58, 0.5, 0.42, 36), FIRE.x, 0.27, FIRE.z), tint(0x4a4e55));
  solid.add(place(new THREE.TorusGeometry(0.5, 0.075, 10, 40).rotateX(Math.PI / 2), FIRE.x, 0.49, FIRE.z), stone);
  for (let i = 0; i < 46; i++) {
    const a = rand() * 9;
    const r = Math.sqrt(rand()) * 0.4;
    solid.add(place(new THREE.IcosahedronGeometry(0.045 + rand() * 0.02, 0), FIRE.x + Math.cos(a) * r, 0.47, FIRE.z + Math.sin(a) * r), tint(rand() < 0.4 ? 0xffa35c : 0x59616b));
  }
  [[2.2, -11.75], [6.75, -11.75], [2.2, -7.95], [6.75, -7.95]].forEach(([x, z]) => box(0.11, 2.7, 0.11, x, 1.38, z, black, 0.01));
  [-11.75, -7.95].forEach((z) => box(4.8, 0.13, 0.1, 4.47, 2.72, z, black, 0.01));
  for (let i = 0; i < 15; i++) box(0.06, 0.13, 4.1, 2.35 + i * 0.304, 2.84, -9.85, teak, 0.01);

  // String lights under the pergola and over the path
  const string = (a: THREE.Vector3, b: THREE.Vector3, bulbs: number, sag: number) => {
    const at = (t: number) => a.clone().lerp(b, t).add(new THREE.Vector3(0, -4 * t * (1 - t) * sag, 0));
    solid.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map(at)), 20, 0.008, 4), black);
    for (let i = 0; i < bulbs; i++) {
      const p = at((i + 0.5) / bulbs);
      glow.add(place(new THREE.SphereGeometry(0.045, 8, 6), p.x, p.y - 0.05, p.z), tint(0xffcf94, 1.7));
    }
  };
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  string(v(2.25, 2.68, -7.95), v(6.7, 2.68, -11.75), 12, 0.3);
  string(v(6.7, 2.68, -7.95), v(2.25, 2.68, -11.75), 12, 0.3);
  string(v(-1.55, 4.7, -11.3), v(2.2, 2.72, -7.95), 11, 0.4);
  string(v(-1.72, 2.4, -5.05), v(2.7, 2.6, -6.2), 11, 0.35);

  // ---------- planting, lamps along the path, and a towel stand ----------
  palm(rand, solid, green, -7.2, -14.05, 4.3, 0.5);
  palm(rand, solid, green, 1.75, -11.9, 3.7, 0.48);
  palm(rand, solid, green, 6.95, -7.3, 3.5, 0.46);
  const planter = (x: number, z: number, w: number, d: number) => {
    box(w, 0.42, d, x, 0.25, z, tint(0x2a2f37), 0.03);
    const many = Math.round(Math.max(w, d) / 0.3);
    for (let i = 0; i < many; i++) {
      const t = (i + 0.5) / many - 0.5;
      green.add(
        place(leaves(rand, 0.2 + rand() * 0.06, 2, 40), x + (w > d ? t * w : 0), 0.56 + rand() * 0.08, z + (w > d ? 0 : t * d)),
        tint(rand() < 0.5 ? 0x4f9440 : 0x3d7f3b, 0.9 + rand() * 0.4),
        (y) => 0.55 + y * 0.7
      );
    }
  };
  planter(-7.3, -8.75, 0.3, 3.4);
  planter(1.75, -9.9, 0.34, 2.6);
  [-7.4, -9.4, -11.4, -13.4].forEach((z) =>
    [-0.98, 1.38].forEach((x) => {
      post(0.05, 0.46, x, z, black, 0.28);
      glow.add(place(new THREE.CylinderGeometry(0.052, 0.052, 0.07, 14), x, 0.44, z), tint(0xffcf94, 1.7));
    })
  );
  [0, 1, 2].forEach((i) => solid.add(place(new THREE.CylinderGeometry(0.075, 0.075, 0.42, 14).rotateZ(Math.PI / 2), -1.42, 0.2 + i * 0.15, -6.6), i === 1 ? orange : i ? white : teal));

  const wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.66, metalness: 0.03, side: THREE.DoubleSide });
  const leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, side: THREE.DoubleSide });
  const lit = new THREE.MeshBasicMaterial({ vertexColors: true });
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.55 });
  const finish = (joiner: Joiner, mat: THREE.Material, shadow: boolean) => {
    const mesh = new THREE.Mesh(joiner.build(), mat);
    mesh.castShadow = mesh.receiveShadow = shadow;
    group.add(mesh);
  };
  finish(solid, wood, true);
  finish(green, leaf, true);
  finish(shiny, metal, true);
  finish(glow, lit, false);

  // ---------- fire: a few tongues that flicker ----------
  const flames = new THREE.Group();
  flames.position.set(FIRE.x, 0.5, FIRE.z);
  const flame = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const tongue = new Joiner();
  tongue.add(new THREE.ConeGeometry(0.1, 0.44, 7, 3, true).translate(0, 0.22, 0), tint(0xff7a1a), (y) => 1.15 - y * 1.7);
  tongue.add(new THREE.ConeGeometry(0.055, 0.3, 7, 2, true).translate(0, 0.15, 0), tint(0xffd98a), (y) => 1.1 - y * 1.6);
  const tongueShape = tongue.build();
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(tongueShape, flame);
    const a = (i / 6) * Math.PI * 2;
    if (i) m.position.set(Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22);
    m.renderOrder = 4;
    flames.add(m);
  }
  group.add(flames);

  // ---------- where a finger lands ----------
  const spots: PatioHandle['spots'] = [];
  const touch = (set: StudioSet, label: string, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
    );
    mesh.position.set(x, y, z);
    mesh.userData.navPassable = true;
    group.add(mesh);
    spots.push({ object: mesh, set, label });
  };
  touch('swim', 'Outdoor pool', pw, 0.5, pd, px, 0.25, pz);
  touch('stage', 'Poolside stage', STAGE.x1 - STAGE.x0, 1.1, STAGE.z1 - STAGE.z0, (STAGE.x0 + STAGE.x1) / 2, 0.75, (STAGE.z0 + STAGE.z1) / 2);
  touch('daybed', 'Poolside daybed', 2, 2.2, 1.15, DAYBED.x, 1.1, DAYBED.z);
  touch('fire', 'Fire pit lounge', 4.4, 0.9, 3.6, 4.5, 0.45, -9.9);

  return {
    group,
    moving: [surface, float, toys, flames, deepEnd, shallow],
    spots,
    float,
    update: (elapsed, seen) => {
      deepEnd.visible = seen;
      shallow.visible = !seen;
      if (!seen) return;
      shimmer.offset.set(Math.sin(elapsed * 0.21) * 0.3 + elapsed * 0.018, elapsed * 0.026);
      shimmer2.offset.set(-elapsed * 0.022 + Math.cos(elapsed * 0.17) * 0.22, -elapsed * 0.019);
      float.position.y = SWIM.water + 0.04 + Math.sin(elapsed * 1.3) * 0.02;
      float.rotation.z = Math.cos(elapsed * 0.9) * 0.025;
      toys.position.y = SWIM.water + Math.sin(elapsed * 1.6 + 1) * 0.016;
      toys.rotation.y = elapsed * 0.05;
      flames.children.forEach((f, i) => {
        const k = 0.75 + 0.35 * Math.sin(elapsed * (7 + i) + i * 2.1) * Math.sin(elapsed * 3.1 + i);
        f.scale.set(1, (i ? 0.75 : 1.15) * k, 1);
        f.rotation.y = elapsed * 1.5 + i;
      });
    },
  };
}
