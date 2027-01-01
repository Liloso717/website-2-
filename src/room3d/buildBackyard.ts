/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { useRichGraphics } from './graphicsDetail';
import { Joiner, leaves, paintGameSign, palm, place, seeded, TEAM_HEX, tint, type Tint } from '../squads/shapes';
import { BACK_WINDOWS, wallPieces } from './houseSize';
import { BLANK_ROOM_DOOR } from './buildBlankRoom';
import { buildPatio, PATIO, PATIO_SOLID, PATIO_Z, type PatioHandle } from './buildPatio';
import { groundShapes, RIVER } from './buildRiver';
import { buildCoatedLogo } from './buildStorefrontSign';
import { softBox } from './softBox';
import { createEpoxyFloorBacking, createEpoxyTigerFloor } from './marble';
import { extractCanvasRgbaAndRelease, isMobileOrLowMemDevice, releaseCanvas } from '../dressup/utils/mobilePerf';

function bakeBackyardCanvasTexture(canvas: HTMLCanvasElement, maxMobileDim: number): THREE.Texture {
  const isMobile = isMobileOrLowMemDevice();
  if (isMobile) {
    let source = canvas;
    const largest = Math.max(canvas.width, canvas.height);
    if (largest > maxMobileDim) {
      const scale = maxMobileDim / largest;
      const small = document.createElement('canvas');
      small.width = Math.max(1, Math.round(canvas.width * scale));
      small.height = Math.max(1, Math.round(canvas.height * scale));
      const ctx = small.getContext('2d', { willReadFrequently: true }) || small.getContext('2d');
      if (ctx) {
        ctx.drawImage(canvas, 0, 0, small.width, small.height);
        releaseCanvas(canvas);
        source = small;
      } else {
        releaseCanvas(small);
      }
    }
    const baked = extractCanvasRgbaAndRelease(source);
    if (baked) {
      const dt = new THREE.DataTexture(baked.data, baked.width, baked.height, THREE.RGBAFormat, THREE.UnsignedByteType);
      dt.colorSpace = THREE.SRGBColorSpace;
      dt.flipY = true;
      dt.generateMipmaps = true;
      dt.minFilter = THREE.LinearMipmapLinearFilter;
      dt.magFilter = THREE.LinearFilter;
      dt.anisotropy = 4;
      dt.needsUpdate = true;
      return dt;
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = isMobile ? 2 : 4;
  return map;
}

/** The game in the yard, by the name its gate is tapped under */
export const SQUAD_BATTLE = 'Star Struck';
export const BACK_DOOR = 'Back door';

/** The way out: a doorway in the back wall, behind the stairs */
export const DOOR = { x0: -0.53, x1: 0.68, top: 2.35 };
const DOOR_X = (DOOR.x0 + DOOR.x1) / 2;

/** The whole plot, from the back of the house to the far fence */
const YARD = { x0: -9.6, x1: 9.3, z0: -31.05, z1: PATIO_Z.near };
/** The field, an island in the river */
const TURF = { x0: -6.75, x1: 5.6, z0: -28.2, z1: -6.2 - PATIO };
const MID_X = -0.3;
const MID_Z = -11.9 - PATIO;
const GROUND = 0.055;

/** Just past the orange gate, looking down the field */
export const YARD_SPOT: [number, number] = [DOOR_X, -8.35 - PATIO];
/** Out of the back door, by the river */
export const PATIO_SPOT: [number, number] = [DOOR_X + 0.1, -7.1];
/** The field starts here, past the patio */
export const FIELD_EDGE_Z = RIVER.near[0];
/** As far back as he can walk */
export const YARD_EDGE_Z = -18.4 - PATIO;
/** Past this he's outside */
export const OUTSIDE_Z = -3.8;

/** The house's back wall either side of the door, and the cover out in the yard: x0, x1, z0, z1 */
export const YARD_SOLID: [number, number, number, number][] = [
  [-7.9, DOOR.x0, -4.05, -3.52],
  // Back wall either side of the blank room doorway (where the showroom
  // mirror was): the doorway itself stays open into the blank room
  [DOOR.x1, BLANK_ROOM_DOOR.x0, -4.05, -3.52],
  [BLANK_ROOM_DOOR.x1, 7.3, -4.05, -3.52],
];

interface Cover {
  kind: 'wall' | 'planter' | 'speakers' | 'lamp';
  x: number;
  z: number;
  w: number;
  d: number;
}
/** One half of the yard's cover. The other half is the same, turned round. */
const HALF: Cover[] = [
  { kind: 'wall', x: 2.6, z: 2.5, w: 1.9, d: 0.3 },
  { kind: 'planter', x: -3, z: 3.1, w: 1.8, d: 0.55 },
  { kind: 'speakers', x: -1.55, z: 1.15, w: 0.72, d: 0.56 },
  { kind: 'lamp', x: 4.6, z: 1.1, w: 0.4, d: 0.4 },
  { kind: 'wall', x: -5, z: 0.9, w: 0.3, d: 1.7 },
];
const COVER: Cover[] = HALF.flatMap((c) => [c, { ...c, x: -c.x, z: -c.z }]).map((c) => ({
  ...c,
  x: c.x + MID_X,
  z: c.z + MID_Z,
}));
const GATES = [
  { z: -7.15 - PATIO, hex: TEAM_HEX.orange, bright: 1.9 },
  { z: -16.65 - PATIO, hex: TEAM_HEX.purple, bright: 2.2 },
];
const GATE_R = 1.25;
COVER.forEach(({ x, z, w, d }) => YARD_SOLID.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]));
GATES.forEach(({ z }) =>
  [-1, 1].forEach((side) => {
    const x = DOOR_X + side * GATE_R;
    YARD_SOLID.push([x - 0.17, x + 0.17, z - 0.17, z + 0.17]);
  })
);
// The blaster rack
YARD_SOLID.push([-4.05, -2.55, -6.55 - PATIO, -6.1 - PATIO]);
YARD_SOLID.push(...PATIO_SOLID);

/**
 * The back wall of the shop, with the doorway cut out of it. Keeps the pattern on the wall lined up,
 * as if it was still one piece.
 */
export function wallWithDoorway(mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number): THREE.Mesh[] {
  const left = x - w / 2;
  const right = x + w / 2;
  const bottom = y - h / 2;
  const top = y + h / 2;
  const openings = [{ x0: DOOR.x0, x1: DOOR.x1, y0: bottom, y1: DOOR.top }, { x0: BLANK_ROOM_DOOR.x0, x1: BLANK_ROOM_DOOR.x1, y0: bottom, y1: BLANK_ROOM_DOOR.top }, BACK_WINDOWS.shop];
  return wallPieces({ x0: left, x1: right, y0: bottom, y1: top }, openings).map(({ x0, x1, y0, y1 }) => {
    const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, d);
    const uv = geo.getAttribute('uv');
    // Front and back faces are the last two of six, four corners each
    for (let i = 16; i < 24; i++) {
      const u = i < 20 ? uv.getX(i) : 1 - uv.getX(i);
      const across = (x0 + u * (x1 - x0) - left) / w;
      uv.setXY(i, i < 20 ? across : 1 - across, (y0 + uv.getY(i) * (y1 - y0) - bottom) / h);
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  });
}

function paintGround(): HTMLCanvasElement {
  const w = YARD.x1 - YARD.x0;
  const l = YARD.z1 - YARD.z0;
  const px = 68;
  const c = document.createElement('canvas');
  c.width = Math.round(w * px);
  c.height = Math.round(l * px);
  const g = c.getContext('2d');
  if (!g) return c;
  const rand = seeded(91);
  const X = (x: number) => (x - YARD.x0) * px;
  const Z = (z: number) => (z - YARD.z0) * px;
  // Only the turf is painted. Everywhere else stays clear, so the museum floor under it shows: no cement or tile
  // Turf, orange by the house and purple at the far end
  const x0 = X(TURF.x0);
  const tw = X(TURF.x1) - x0;
  const z0 = Z(TURF.z0);
  const th = Z(TURF.z1) - z0;
  g.save();
  g.beginPath();
  g.roundRect(x0, z0, tw, th, px * 0.8);
  g.clip();
  for (let i = 0; i < 12; i++) {
    g.fillStyle = i % 2 ? '#3f8a45' : '#4f9d50';
    g.fillRect(x0, z0 + (i * th) / 12, tw, th / 12 + 1);
  }
  const zone = (from: number, to: number, color: string) => {
    const fade = g.createLinearGradient(0, from, 0, to);
    fade.addColorStop(0, color);
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fade;
    g.fillRect(x0, Math.min(from, to), tw, Math.abs(to - from));
  };
  zone(z0 + th, z0 + th - px * 3.6, 'rgba(255,116,20,0.88)');
  zone(z0, z0 + px * 3.6, 'rgba(126,48,255,0.85)');
  for (let i = 0; i < 15000; i++) {
    g.fillStyle = rand() < 0.5 ? 'rgba(18,58,24,0.18)' : 'rgba(214,240,150,0.13)';
    g.fillRect(x0 + rand() * tw, z0 + rand() * th, 1.3, 2 + rand() * 4);
  }
  g.strokeStyle = 'rgba(255,255,255,0.88)';
  g.lineWidth = px * 0.07;
  [-3.1, 0, 3.1].forEach((dz) => {
    g.beginPath();
    g.moveTo(x0, Z(MID_Z + dz));
    g.lineTo(x0 + tw, Z(MID_Z + dz));
    g.stroke();
  });
  g.restore();
  g.beginPath();
  g.roundRect(x0, z0, tw, th, px * 0.8);
  g.stroke();
  // Center ring, read from the far fence, which is where the yard is seen from
  g.save();
  g.translate(X(MID_X), Z(MID_Z));
  g.rotate(Math.PI);
  g.fillStyle = 'rgba(12,58,61,0.94)';
  g.beginPath();
  g.arc(0, 0, px * 1.05, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = g.fillStyle = '#f4d482';
  g.lineWidth = px * 0.07;
  g.stroke();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `900 ${px * 0.92}px "Arial Black", Arial, sans-serif`;
  g.fillText('717', 0, px * 0.05);
  g.restore();
  return c;
}

export interface BackyardHandle {
  group: THREE.Group;
  /** The back of the house. Goes away with the walls */
  facade: THREE.Group;
  /** Tapping it sends Biggs out into the yard */
  door: THREE.Object3D;
  /** The pool and everything round it */
  patio: PatioHandle;
  /** Tapping it starts the game */
  gate: THREE.Object3D;
}

/**
 * Biggs's backyard, where he plays Star Struck: a fenced turf field through the back door, with an orange
 * gate by the house, a purple one at the far end and cover between them. Joined into a few meshes.
 */
export function buildBackyard(): BackyardHandle {
  const group = new THREE.Group();
  const facade = new THREE.Group();
  const rand = seeded(717);
  const solid = new Joiner();
  const green = new Joiner();
  const glow = new Joiner();
  const back = new Joiner();
  const backGlow = new Joiner();

  const black = tint(0x1b1f26);
  const cream = tint(0xe9dfcb);
  const teal = tint(0x0f5257);
  const box = (to: Joiner, w: number, h: number, d: number, x: number, y: number, z: number, color: Tint, round = 0.02) =>
    to.add(place(softBox(w, h, d, Math.min(round, w / 3, h / 3, d / 3), 1), x, y, z), color);
  const team = (z: number, k = 1) => (z > MID_Z ? tint(TEAM_HEX.orange, 1.9 * k) : tint(TEAM_HEX.purple, 2.2 * k));

  // ---------- the ground, carrying on from the house's own base ----------
  const w = YARD.x1 - YARD.x0;
  const l = YARD.z1 - YARD.z0;
  // With the river dug out of it
  const plot = { x0: YARD.x0, x1: YARD.x1, z0: YARD.z0, z1: YARD.z1 };
  const shapes = groundShapes(plot);
  solid.add(new THREE.ExtrudeGeometry(shapes, { depth: 0.62, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -0.6, 0), tint(0x363940));
  const strip = (sw: number, sd: number, x: number, z: number) => box(solid, sw, 0.08, sd, x, -0.04, z, tint(0x101418), 0);
  strip(0.1, l + 0.1, YARD.x0 - 0.01, (YARD.z0 + YARD.z1) / 2);
  strip(0.1, l + 0.1, YARD.x1 + 0.01, (YARD.z0 + YARD.z1) / 2);
  strip(w + 0.12, 0.1, (YARD.x0 + YARD.x1) / 2, YARD.z0 - 0.01);
  const art = paintGround();
  const map = bakeBackyardCanvasTexture(art, 4096);
  const groundMat = new THREE.MeshStandardMaterial({ map, roughness: 0.94, alphaTest: 0.5 });
  groundMat.addEventListener('dispose', () => {
    map.dispose();
    releaseCanvas(art);
  });
  // A rounded rectangle in shape space (x, -z), like groundShapes uses
  const roundedRect = (x0: number, x1: number, z0: number, z1: number, r: number) => {
    const [y0, y1] = [-z1, -z0];
    const s = new THREE.Shape();
    s.moveTo(x0 + r, y0);
    s.lineTo(x1 - r, y0);
    s.quadraticCurveTo(x1, y0, x1, y0 + r);
    s.lineTo(x1, y1 - r);
    s.quadraticCurveTo(x1, y1, x1 - r, y1);
    s.lineTo(x0 + r, y1);
    s.quadraticCurveTo(x0, y1, x0, y1 - r);
    s.lineTo(x0, y0 + r);
    s.quadraticCurveTo(x0, y0, x0 + r, y0);
    return s;
  };
  // Only the turf is painted on the ground canvas, so the turf mesh is
  // only the field (plus a margin for its white border stroke) instead
  // of the whole plot alpha-tested away. Same UVs, same picture.
  const turfTop = new THREE.ShapeGeometry(
    roundedRect(TURF.x0 - 0.06, TURF.x1 + 0.06, TURF.z0 - 0.06, TURF.z1 + 0.06, 0.86)
  ).rotateX(-Math.PI / 2);
  const spot = turfTop.getAttribute('position');
  const uv = turfTop.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (spot.getX(i) - plot.x0) / w, 1 - (spot.getZ(i) - plot.z0) / l);
  const ground = new THREE.Mesh(turfTop, groundMat);
  ground.position.y = GROUND;
  ground.receiveShadow = true;
  group.add(ground);
  // The walkways: the museum floor's see-through glass over its pour.
  // Cut out under the field's middle (inset, so the pour still runs
  // under the turf's edge and border): nobody sees epoxy under opaque
  // turf, and on a phone that was two full-field layers of overdraw.
  // Both layers take shadows, like the patio's same stack, so Biggs
  // and the cover don't float shadowless on the walkway.
  const walkShapes = groundShapes(plot);
  walkShapes[1].holes.push(roundedRect(TURF.x0 + 0.2, TURF.x1 - 0.2, TURF.z0 + 0.2, TURF.z1 - 0.2, 0.6));
  const top = new THREE.ShapeGeometry(walkShapes).rotateX(-Math.PI / 2);
  const under = new THREE.Mesh(top, createEpoxyFloorBacking(true));
  under.position.y = GROUND - 0.024;
  under.receiveShadow = true;
  const glass = new THREE.Mesh(top, createEpoxyTigerFloor());
  glass.position.y = GROUND - 0.01;
  glass.receiveShadow = true;
  glass.renderOrder = 1;
  glass.name = 'back walkway, see-through epoxy tiger';
  group.add(under, glass);
  // And the strip along the back wall, over the house's own cement base
  const sill = { x0: -7.76, x1: 7.16, z0: YARD.z1, z1: -3.9 };
  const along = new THREE.PlaneGeometry(sill.x1 - sill.x0, sill.z1 - sill.z0).rotateX(-Math.PI / 2).translate((sill.x0 + sill.x1) / 2, 0, (sill.z0 + sill.z1) / 2);
  const alongUnder = new THREE.Mesh(along, under.material);
  alongUnder.position.y = GROUND - 0.024;
  alongUnder.receiveShadow = true;
  const alongGlass = new THREE.Mesh(along, glass.material);
  alongGlass.position.y = GROUND - 0.01;
  alongGlass.receiveShadow = true;
  alongGlass.renderOrder = 1;
  group.add(alongUnder, alongGlass);

  // ---------- wood fence, with string lights over it ----------
  const FENCE_H = 1.45;
  const fence = (ax: number, az: number, bx: number, bz: number, bays: number) => {
    const along = Math.abs(bx - ax) > Math.abs(bz - az);
    const len = Math.hypot(bx - ax, bz - az) / bays;
    for (let i = 0; i <= bays; i++) {
      const t = i / bays;
      const x = ax + (bx - ax) * t;
      const z = az + (bz - az) * t;
      box(solid, 0.13, FENCE_H + 0.08, 0.13, x, FENCE_H / 2 + 0.05, z, black);
      if (i === bays) continue;
      const mx = x + (bx - ax) / bays / 2;
      const mz = z + (bz - az) / bays / 2;
      for (let k = 0; k < 6; k++)
        box(solid, along ? len - 0.12 : 0.05, 0.19, along ? 0.05 : len - 0.12, mx, 0.2 + k * 0.225, mz, tint(0xa06f45, 0.82 + rand() * 0.36), 0.012);
      box(solid, along ? len : 0.12, 0.05, along ? 0.12 : len, mx, FENCE_H + 0.09, mz, black, 0.01);
    }
  };
  const LEFT = YARD.x0 + 0.16;
  const RIGHT = YARD.x1 - 0.16;
  const FAR = YARD.z0 + 0.16;
  fence(LEFT, YARD.z1, LEFT, FAR, 13);
  fence(RIGHT, YARD.z1, RIGHT, FAR, 13);
  fence(LEFT, FAR, RIGHT, FAR, 10);

  const POLE = 3.1;
  const poles: [number, number][] = [
    [LEFT, -5.2 - PATIO], [LEFT, MID_Z], [LEFT, FAR], [RIGHT, FAR], [RIGHT, MID_Z], [RIGHT, -5.2 - PATIO],
  ];
  poles.forEach(([x, z]) => solid.add(place(new THREE.CylinderGeometry(0.035, 0.045, POLE, 10), x, POLE / 2, z), black));
  const string = (a: [number, number], b: [number, number], bulbs: number) => {
    const at = (t: number) =>
      new THREE.Vector3(a[0] + (b[0] - a[0]) * t, POLE - 0.04 - 4 * t * (1 - t) * 0.5, a[1] + (b[1] - a[1]) * t);
    solid.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map(at)), 20, 0.01, 4), black);
    for (let i = 0; i < bulbs; i++) {
      const p = at((i + 0.5) / bulbs);
      glow.add(place(new THREE.SphereGeometry(0.055, 8, 6), p.x, p.y - 0.06, p.z), tint(p.z > MID_Z ? 0xffc07a : 0xcba6ff, 1.6));
    }
  };
  for (let i = 0; i < poles.length - 1; i++) string(poles[i], poles[i + 1], 13);
  string(poles[1], poles[4], 24);

  // ---------- a gate for each team ----------
  GATES.forEach(({ z, hex, bright }) => {
    const color = tint(hex);
    // Air-filled arch, in chunky rings
    const legs = 1.25;
    for (let i = 0; i <= 22; i++) {
      const s = i / 22;
      const run = legs * 2 + Math.PI * GATE_R;
      const d = s * run;
      let x: number;
      let y: number;
      if (d < legs) [x, y] = [-GATE_R, d];
      else if (d > run - legs) [x, y] = [GATE_R, run - d];
      else {
        const a = Math.PI - (d - legs) / GATE_R;
        [x, y] = [Math.cos(a) * GATE_R, legs + Math.sin(a) * GATE_R];
      }
      solid.add(place(new THREE.SphereGeometry(0.2, 14, 10), DOOR_X + x, y + 0.12, z), i % 5 === 0 ? tint(0xffffff, 0.95) : color, (gy) => 0.8 + gy * 0.09);
    }
    const strip = new THREE.TorusGeometry(GATE_R - 0.21, 0.022, 6, 36, Math.PI);
    glow.add(place(strip, DOOR_X, legs + 0.12, z), tint(hex, bright));
  });

  // ---------- cover ----------
  COVER.forEach(({ kind, x, z, w: cw, d: cd }) => {
    const long = Math.max(cw, cd);
    const turn = cd > cw ? Math.PI / 2 : 0;
    const deep = Math.min(cw, cd);
    const part = (pw: number, ph: number, pd: number, y: number, color: Tint, round = 0.03, out = 0, to = solid) =>
      to.add(place(softBox(pw, ph, pd, Math.min(round, pw / 3, ph / 3, pd / 3), 1).translate(0, 0, out), x, y, z, turn), color);
    if (kind === 'wall') {
      part(long, 0.72, deep, 0.4, cream, 0.05);
      part(long + 0.1, 0.09, deep + 0.1, 0.79, teal);
      [-1, 1].forEach((side) => part(long - 0.3, 0.035, 0.014, 0.6, team(z), 0.004, side * (deep / 2 + 0.006), glow));
    } else if (kind === 'planter') {
      part(long, 0.36, deep, 0.22, tint(0xb9684a), 0.05);
      for (let i = 0; i < 6; i++) {
        const lx = x + -long / 2 + 0.22 + (i * (long - 0.44)) / 5;
        green.add(place(leaves(rand, 0.25 + rand() * 0.06, 2, 46, useRichGraphics()), lx, 0.56 + rand() * 0.06, z), tint(rand() < 0.5 ? 0x4f9440 : 0x3d7f3b, 0.9 + rand() * 0.4), (y) => 0.5 + y * 0.8);
      }
    } else if (kind === 'speakers') {
      [0, 0.62].forEach((up, i) => {
        const h = i ? 0.46 : 0.62;
        part(cw, h - 0.02, cd, 0.06 + up + h / 2, tint(0x23262d), 0.04);
        [-1, 1].forEach((side) =>
          (i ? [-0.17, 0.17] : [0]).forEach((dx) => {
            const r = i ? 0.13 : 0.24;
            const cone = new THREE.CylinderGeometry(r, r * 0.8, 0.03, 24).rotateX(Math.PI / 2);
            const ring = new THREE.TorusGeometry(r, 0.014, 6, 24);
            solid.add(place(cone, x + dx, 0.06 + up + h / 2, z + side * (cd / 2 + 0.01)), tint(0x6b7280));
            solid.add(place(ring, x + dx, 0.06 + up + h / 2, z + side * (cd / 2 + 0.02)), tint(0xc99a3c));
          })
        );
      });
    } else {
      solid.add(place(new THREE.CylinderGeometry(0.2, 0.22, 0.14, 20), x, 0.12, z), teal);
      solid.add(place(new THREE.CylinderGeometry(0.11, 0.13, 1.3, 16), x, 0.8, z), cream);
      solid.add(place(new THREE.CylinderGeometry(0.17, 0.12, 0.08, 20), x, 1.48, z), teal);
      glow.add(place(new THREE.SphereGeometry(0.13, 16, 12), x, 1.64, z), z > MID_Z ? tint(0xffb066, 1.6) : tint(0xb58aff, 1.7));
    }
  });

  // ---------- blasters on a rack by the house, one for each of his squad ----------
  box(solid, 1.5, 0.07, 0.4, -3.3, 0.62, -6.32 - PATIO, black);
  box(solid, 1.5, 0.07, 0.4, -3.3, 0.12, -6.32 - PATIO, black);
  [-4, -2.6].forEach((x) => box(solid, 0.07, 1.1, 0.4, x, 0.6, -6.32 - PATIO, black));
  for (let i = 0; i < 4; i++) {
    const x = -3.82 + i * 0.35;
    box(solid, 0.09, 0.62, 0.12, x, 0.95, -6.36 - PATIO, cream, 0.03);
    box(solid, 0.1, 0.2, 0.13, x, 0.86, -6.36 - PATIO, tint(TEAM_HEX.orange), 0.03);
    box(solid, 0.07, 0.08, 0.2, x, 0.78, -6.28 - PATIO, black);
    glow.add(place(new THREE.CylinderGeometry(0.032, 0.032, 0.08, 10), x, 1.29, -6.36 - PATIO), tint(TEAM_HEX.orange, 1.9));
  }

  // ---------- somewhere to watch from, and palms ----------
  [0, 1].forEach((row) => {
    const x = 6.05 + row * 0.45;
    const y = 0.38 + row * 0.36;
    box(solid, 0.4, 0.07, 6.4, x, y, MID_Z, tint(0xa06f45));
    [-3, -1, 1, 3].forEach((dz) => box(solid, 0.3, y - 0.03, 0.08, x, y / 2 + 0.03, MID_Z + dz, black));
  });
  // Leaning out over the water from the fence, and on the field's corners
  [[LEFT + 0.14, -10.6, 3.9], [LEFT + 0.14, -17.4, 3.5], [LEFT + 0.14, -25.2, 4.2], [RIGHT - 0.14, -15.8, 3.6], [RIGHT - 0.14, -21.4, 4.1], [RIGHT - 0.14, -27.6, 3.6], [-6.95, -16.0, 3.3], [6.75, -28.35, 3.5]].forEach(([x, z, h]) =>
    palm(rand, solid, green, x, z, h, 0.5)
  );

  // ---------- the back of the house ----------
  const WALL_Z = -3.95;
  const windowGlass = new THREE.MeshStandardMaterial({ color: 0xdff1f6, transparent: true, opacity: 0.1, roughness: 0.05, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide });
  const skin = (x0: number, x1: number, y0: number, y1: number, color: Tint) =>
    wallPieces({ x0, x1, y0, y1 }, [{ x0: DOOR.x0, x1: DOOR.x1, y0: 0, y1: DOOR.top }, { x0: BLANK_ROOM_DOOR.x0, x1: BLANK_ROOM_DOOR.x1, y0: 0, y1: BLANK_ROOM_DOOR.top }, ...Object.values(BACK_WINDOWS)]).forEach((p) =>
      box(back, p.x1 - p.x0, p.y1 - p.y0, 0.06, (p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, WALL_Z, color, 0)
    );
  const stucco = tint(0xcfc8bb);
  skin(-6.92, 5.92, 0.03, 3.2, stucco);
  skin(-6.92, 5.92, 3.2, 3.55, tint(0x3a3d45));
  skin(-6.92, 5.92, 3.55, 6.6, tint(0xe6e0d4));
  // Real windows, deep black frames right through the wall
  Object.values(BACK_WINDOWS).forEach(({ x0, x1, y0, y1 }) => {
    const [cx, cy, ww, wh] = [(x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0];
    [y0, y1].forEach((y) => box(back, ww + 0.1, 0.07, 0.46, cx, y, -3.8, black, 0.01));
    [x0, x1].forEach((x) => box(back, 0.07, wh, 0.46, x, cy, -3.8, black, 0.01));
    const bars = Math.max(1, Math.round(ww / 1.1));
    for (let i = 1; i < bars; i++) box(back, 0.045, wh, 0.06, x0 + (ww * i) / bars, cy, -3.8, black, 0);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), windowGlass);
    pane.position.set(cx, cy, -3.8);
    pane.renderOrder = 2;
    facade.add(pane);
  });
  // Lit windows
  const pane = (x: number, y: number, pw: number, ph: number, cells: number) => {
    box(back, pw + 0.14, ph + 0.14, 0.06, x, y, WALL_Z - 0.05, black, 0.01);
    for (let i = 0; i < cells; i++) {
      const cw = pw / cells;
      backGlow.add(
        place(new THREE.PlaneGeometry(cw - 0.06, ph - 0.05).rotateY(Math.PI), x - pw / 2 + cw * (i + 0.5), y, WALL_Z - 0.09),
        tint(0xffcf94, 0.95),
        (gy) => 0.45 + 0.5 * THREE.MathUtils.clamp((gy - y + ph / 2) / ph, 0, 1)
      );
    }
  };
  pane(4.9, 5, 1.3, 1.5, 2);
  pane(-5.75, 5, 1.5, 1.5, 2);
  // Door frame, awning and lamps
  [DOOR.x0 - 0.04, DOOR.x1 + 0.04].forEach((x) => box(back, 0.1, DOOR.top + 0.06, 0.42, x, DOOR.top / 2 + 0.03, -3.82, black, 0.01));
  box(back, DOOR.x1 - DOOR.x0 + 0.18, 0.1, 0.42, DOOR_X, DOOR.top + 0.04, -3.82, black, 0.01);
  box(back, 1.7, 0.09, 0.95, DOOR_X, DOOR.top + 0.28, -4.4, black); // clear of the blank room (x0 0.95)
  backGlow.add(place(softBox(1.6, 0.025, 0.03, 0.008, 1), DOOR_X, DOOR.top + 0.22, -4.83), tint(TEAM_HEX.orange, 2));
  [-0.92, 0.82].forEach((x) => { // east lamp west of the blank room
    box(back, 0.1, 0.34, 0.12, x, 1.85, -4.04, black);
    backGlow.add(place(new THREE.SphereGeometry(0.075, 12, 10), x, 1.85, -4.14), tint(0xffb066, 1.6));
  });
  // A step down to the patio: a face each way at the old box's top and
  // bottom, never one transparent box blending through itself
  const stepMat = createEpoxyTigerFloor();
  const step = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), stepMat);
  step.rotation.x = -Math.PI / 2;
  step.position.set(DOOR_X, 0.09, -4.32);
  step.renderOrder = 2;
  const stepUnder = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), stepMat);
  stepUnder.rotation.x = Math.PI / 2;
  stepUnder.position.set(DOOR_X, 0.04, -4.32);
  stepUnder.renderOrder = 2;
  facade.add(step, stepUnder);

  // ---------- the sign, on the house and on the far fence ----------
  const signArt = paintGameSign();
  const signMap = bakeBackyardCanvasTexture(signArt, 4096);
  const signMat = new THREE.MeshStandardMaterial({ map: signMap, emissive: 0xffffff, emissiveMap: signMap, emissiveIntensity: 0.5, roughness: 0.45 });
  signMat.addEventListener('dispose', () => {
    signMap.dispose();
    releaseCanvas(signArt);
  });
  // Beside the landing window, so it doesn't block it
  box(back, 3.1, 0.66, 0.08, 2.75, 5.05, WALL_Z - 0.06, black);
  const houseSign = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.5625).rotateY(Math.PI), signMat);
  houseSign.position.set(2.75, 5.05, WALL_Z - 0.115);
  facade.add(houseSign);
  // The W Club Biggs logo coated into the back wall, clear of the landing
  // window, the lit panes and the game sign, facing the yard
  const backLogo = buildCoatedLogo(2.5);
  backLogo.rotation.y = Math.PI;
  backLogo.position.set(-2.6, 5.05, WALL_Z - 0.05);
  facade.add(backLogo);
  box(solid, 4.7, 0.98, 0.04, MID_X, 0.86, FAR + 0.09, black);
  const farSign = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 0.844), signMat);
  farSign.position.set(MID_X, 0.86, FAR + 0.12);
  group.add(farSign);

  const wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0.05 });
  const leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, side: THREE.DoubleSide });
  const lit = new THREE.MeshBasicMaterial({ vertexColors: true });
  const finish = (joiner: Joiner, mat: THREE.Material, to: THREE.Group, shadow: boolean) => {
    const mesh = new THREE.Mesh(joiner.build(), mat);
    mesh.castShadow = mesh.receiveShadow = shadow;
    to.add(mesh);
  };
  finish(solid, wood, group, true);
  finish(green, leaf, group, true);
  finish(glow, lit, group, false);
  finish(back, wood, facade, true);
  finish(backGlow, lit, facade, false);

  // Nothing to see: just the shapes a finger lands on
  const touch = (tw: number, th: number, td: number, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(tw, th, td),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
    );
    mesh.position.set(x, y, z);
    mesh.userData.navPassable = true;
    group.add(mesh);
    return mesh;
  };
  const door = touch(DOOR.x1 - DOOR.x0, DOOR.top, 0.3, DOOR_X, DOOR.top / 2, -3.76);
  const gate = touch(GATE_R * 2 + 0.4, 2.7, 0.5, DOOR_X, 1.35, GATES[0].z);
  const patio = buildPatio();
  group.add(patio.group);
  return { group, facade, door, gate, patio };
}
