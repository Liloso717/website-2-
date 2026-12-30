/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import ironMeridianUrl from '../assets/images/iron_meridian_tv.webp';
import * as THREE from 'three';
import sealUrl from '../assets/images/villa_seal_512.webp';
import { buildGarage } from './buildGarage';
import { standIn } from './detailedRooms';
import { BACK_WAY, BACK_WINDOWS, BOWL, DIVE, GARAGE, HALL, HALL_DOORWAY, TALL_HALL, wallPieces } from './houseSize';
import type { MirrorSpec } from './mirrors';
import { quads, type Quad } from './quads';
import { softBox } from './softBox';
import type { StudioSet } from './types';
import type { VideoReelHandle } from './videoReel';
import { BODY, drawnSurface, HEADING, loadPicture, siteFonts } from './wallPictures';
import { isMobileOrLowMemDevice, releaseCanvas } from '../dressup/utils/mobilePerf';
import { createEpoxyFloorBacking, createEpoxyTigerFloor, createEpoxyTigerWall } from './marble';

interface StudioMaterials {
  concrete: THREE.Material;
  black: THREE.Material;
  gold: THREE.Material;
  chrome: THREE.Material;
  walnut: THREE.Material;
  glass: THREE.Material;
  glow: THREE.Material;
  /** Mike's teal epoxy house floor */
  floor: THREE.Material;
}

export interface UgcStudioHandle {
  group: THREE.Group;
  /** Exterior/interior shell walls, garage glass, mullions, and ceiling — hidden in walls-down cutaway mode */
  walls: THREE.Group;
  /** Every set he can use, for tapping */
  sets: { object: THREE.Object3D; set: StudioSet; label: string }[];
  /** Everything to walk around */
  obstacles: THREE.Object3D[];
  /** Parts that move, which must not be joined with the rest of the house */
  moving: THREE.Object3D[];
  /** The oversized dumbbell, for his hands. The one on the floor hides while he has it. */
  dumbbell: THREE.Group;
  dumbbellGrip: { left: THREE.Vector3; right: THREE.Vector3 };
  setLifting: (lifting: boolean) => void;
  /** The orange controller, for his hands, and where they go on it */
  controller: THREE.Object3D;
  controllerGrip: { left: THREE.Vector3; right: THREE.Vector3; seated: boolean };
  /** Takes it off the shelf, or puts it back */
  setGaming: (gaming: boolean) => void;
  setRunning: (running: boolean) => void;
  /** Where the float is, and how it bobs, while he's on it */
  float: THREE.Object3D;
  /** The giant wall mirror (one of Mike's four house mirrors) */
  mirror: MirrorSpec;
  /** Milk and cereal fly up from here */
  splash: (x: number, z: number) => void;
  /** Bends the diving board, 1 is all the way down */
  bendBoard: (amount: number) => void;
  /** Rolls the garage door up: 0 shut, 1 open */
  setGarageDoor: (amount: number) => void;
  /** `seen` is false when nothing in here is on screen, and then it all holds still */
  update: (dt: number, elapsed: number, seen: boolean) => void;
}

const FLOOR = 0.06;
const CEILING = 3.17;
const BACK_Z = -3.6;
/** Inside of the wall shared with the shop */
const RIGHT_X = -0.82;
export const STUDIO_ROOM = { x0: -6.58, x1: RIGHT_X, z0: BACK_Z, z1: TALL_HALL.z1 };

// Where the big things stand, shared with the moves he makes on them
export const POOL = { x0: -6.52, x1: -4.3, z0: -3.55, z1: -1.95, rim: 0.6, water: 0.5 };
/** The giant donut, against the garage's outside wall, by the door */
export const DONUT = { x: GARAGE.x0 + 0.3, z: 5.9 };
/** The man cave's sofa, looking at the TV on the wall it shares with the shop */
export const CAVE_SOFA = { x: -1.94, z: 0.49 };
export const TREADMILL = { x: -3.55, z: -2.73, deck: 0.24 };

/** The giant UGC studio wall mirror: what it spans */
export const MIRRORS = { x0: -4.15, x1: -1.35, y0: 0.4, y1: 2.6, z: BACK_Z + 0.08 };

/** A piece of cereal: how far round, and how fat */
const LOOP_R = 0.105;
const LOOP_FAT = 0.047;
const CEREAL_COLORS = [0xff7a59, 0xf4c84a, 0x17a6a0, 0xf59bb4, 0xa883e0, 0x7cc46a];

/** A picture painted once for a lit surface */
function printed(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const isMobile = isMobileOrLowMemDevice();
  const maxDim = isMobile ? 512 : 1024;
  const largest = Math.max(w, h);
  const scale = largest > maxDim ? maxDim / largest : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d');
  if (ctx) {
    if (scale !== 1) ctx.setTransform(scale, 0, 0, scale, 0, 0);
    draw(ctx, w, h);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = isMobile ? 4 : 8;
  map.addEventListener('dispose', () => releaseCanvas(canvas));
  return map;
}
const withMap = (map: THREE.Texture, settings: Record<string, unknown> = {}) => {
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.8, ...settings });
  material.addEventListener('dispose', () => map.dispose());
  return material;
};

/** The W Club tiger stripes, as on the merch */
function drawStripes(ctx: CanvasRenderingContext2D, w: number, h: number, base: string, ink: string, rows: number) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = ink;
  const step = h / rows;
  for (let r = 0; r < rows; r++) {
    for (let side = 0; side < 2; side++) {
      const y = (r + side * 0.5) * step;
      const reach = w * (0.34 + 0.12 * Math.sin(r * 2.1 + side * 1.7));
      const dir = side ? -1 : 1;
      const x = side ? w : 0;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + dir * reach * 0.4, y - step * 0.18, x + dir * reach * 0.7, y + step * 0.3, x + dir * reach, y + step * 0.22);
      ctx.bezierCurveTo(x + dir * reach * 0.66, y + step * 0.52, x + dir * reach * 0.35, y + step * 0.2, x, y + step * 0.42);
      ctx.fill();
    }
  }
}

/** The dumbbell, bigger than any real one. `plates` is the radius of its ends. */
function buildDumbbell(length: number, plates: number, mats: { chrome: THREE.Material; black: THREE.Material; teal: THREE.Material; gold: THREE.Material }) {
  const g = new THREE.Group();
  const disc = (r: number, w: number, x: number, mat: THREE.Material) => {
    // Beveled, with the corners doubled up so the flat sides stay flat
    const b = Math.min(w, r) * 0.13;
    const side = [[0.001, -w / 2], [r - b - 0.002, -w / 2], [r - b, -w / 2], [r, b - w / 2], [r, b - w / 2 + 0.002]];
    const profile = [...side, ...side.map(([x, y]) => [x, -y]).reverse()].map(([x, y]) => new THREE.Vector2(x, y));
    const m = new THREE.Mesh(new THREE.LatheGeometry(profile, 32), mat);
    m.rotation.z = Math.PI / 2;
    m.position.x = x;
    m.castShadow = true;
    g.add(m);
  };
  disc(plates * 0.13, length, 0, mats.chrome);
  [-1, 1].forEach((s) => {
    const end = (s * length) / 2;
    disc(plates, plates * 0.42, end - s * plates * 0.62, mats.black);
    disc(plates * 0.86, plates * 0.34, end - s * plates * 0.22, mats.teal);
    disc(plates * 0.6, plates * 0.36, end - s * plates * 0.21, mats.black);
    disc(plates * 0.4, plates * 0.4, end - s * plates * 0.16, mats.gold);
    disc(plates * 0.22, plates * 0.12, end - s * plates * 0.9, mats.gold); // collar
  });
  return g;
}

/** The game on the man cave's screen, by the name its shelf is tapped under */
export const IRON_MERIDIAN = 'Iron Meridian';

/**
 * The UGC studio under the museum: a room of oversized props to shoot content with. A pool, a bowl of
 * cereal deep enough to dive into off a high board, a mirror gym, a donut, and a man cave.
 */
export function buildUgcStudio(mats: StudioMaterials, _reel: VideoReelHandle): UgcStudioHandle {
  const group = new THREE.Group();
  const walls = new THREE.Group();
  group.add(walls);
  const glowing = (color: number, amount: number, settings: Record<string, unknown> = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.9, emissive: color, emissiveIntensity: amount, ...settings });
  // The walls: the museum floor's see-through epoxy pour, tiger print kept over it
  const plaster = createEpoxyTigerWall();
  const green = glowing(0x0f3732, 0.3);
  const white = glowing(0xffffff, 0.12, { roughness: 0.55 });
  const teal = glowing(0x17938e, 0.18, { roughness: 0.5 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x23272c, roughness: 0.92 });
  const leather = new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.48 });

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = group) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, parent?: THREE.Object3D) => {
    const mesh = add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };
  const soft = (w: number, h: number, d: number, r: number, mat: THREE.Material, x: number, y: number, z: number, parent?: THREE.Object3D) => {
    const mesh = add(softBox(w, h, d, r, 3), mat, x, y, z, parent);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };
  const obstacles: THREE.Object3D[] = [];
  const moving: THREE.Object3D[] = [];
  /** Too small to see from across the driveway, so they're only drawn from inside */
  const details: THREE.Object3D[] = [];
  const sets: UgcStudioHandle['sets'] = [];
  const setPiece = (set: StudioSet, label: string, solid = true) => {
    const g = new THREE.Group();
    group.add(g);
    if (solid) obstacles.push(g);
    sets.push({ object: g, set, label });
    return g;
  };

  // =========================================================
  // SHELL
  // =========================================================
  const floor = add(new THREE.PlaneGeometry(5.9, 4.95), mats.floor, -3.7, FLOOR, -1.15);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  box(0.62, 0.03, 0.75, mats.floor, -0.6, FLOOR - 0.013, -3.27); // threshold
  // No plaster ceiling: the museum's see-through glass floor is the ceiling here

  wallPieces({ x0: -6.61, x1: -2.91, y0: 0.05, y1: 3.15 }, [BACK_WINDOWS.studio]).forEach((p) =>
    box(p.x1 - p.x0, p.y1 - p.y0, 0.04, teal, (p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, BACK_Z, walls)
  );
  box(2.1, 3.1, 0.04, plaster, -1.87, 1.6, BACK_Z - 0.0, walls);
  box(0.04, 3.1, GARAGE.z0 + 3.6, plaster, -6.6, 1.6, (GARAGE.z0 - 3.6) / 2, walls);
  // Clear glass sections in the wall the UGC studio / man cave shares with
  // the showroom, either side of the man cave TV: turning in the room
  // catches the staircase tank through the showroom and its glass floor.
  // Sightline glass only — the one tank stays at the staircase.
  const sightGlass = new THREE.MeshStandardMaterial({
    color: 0xa9dde0, // clear, tinted to match the teal epoxy floor/wall, blended in
    transparent: true,
    opacity: 0.06,
    roughness: 0.03,
    metalness: 0.1,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const sightWindow = (at: number, z0: number, z1: number, y0: number, y1: number, name: string) => {
    const pane = box(0.03, y1 - y0, z1 - z0, sightGlass, at, (y0 + y1) / 2, (z0 + z1) / 2, walls);
    pane.name = name;
    pane.renderOrder = 6;
    pane.castShadow = pane.receiveShadow = false;
    pane.raycast = () => {};
    [y0, y1].forEach((y) => box(0.07, 0.07, z1 - z0 + 0.07, mats.black, at, y, (z0 + z1) / 2, walls));
    [z0, z1, (z0 + z1) / 2].forEach((z) => box(0.07, y1 - y0, 0.06, mats.black, at, (y0 + y1) / 2, z, walls));
  };
  // The green wall, split round two glass sections (TV hangs between them)
  box(0.04, 3.1, -1.75 - BACK_WAY.z1, green, RIGHT_X, 1.6, (-1.75 + BACK_WAY.z1) / 2, walls);
  box(0.04, 3.1, 1.35 - -0.45, green, RIGHT_X, 1.6, (1.35 + -0.45) / 2, walls);
  box(0.04, 3.1, 2.045 - 1.98, green, RIGHT_X, 1.6, (2.045 + 1.98) / 2, walls);
  [-1.75, 1.35].forEach((z0) => {
    const z1 = z0 === -1.75 ? -0.45 : 1.98;
    box(0.04, 0.95, z1 - z0, green, RIGHT_X, 0.475, (z0 + z1) / 2, walls);
    box(0.04, 3.15 - 2.55, z1 - z0, green, RIGHT_X, (3.15 + 2.55) / 2, (z0 + z1) / 2, walls);
  });
  sightWindow(RIGHT_X, -1.75, -0.45, 0.95, 2.55, 'UGC/man-cave to showroom sightline glass, toward staircase tank');
  sightWindow(RIGHT_X, 1.35, 1.98, 0.95, 2.55, 'man-cave front sightline glass, toward staircase tank');
  box(0.04, 0.82, BACK_WAY.z1 + 3.625, green, RIGHT_X, 2.74, (BACK_WAY.z1 - 3.625) / 2, walls);

  // ---------- on to the back of the entry hall, and out into the tall hall ----------
  const concreteFloor = new THREE.MeshStandardMaterial({ color: 0xb9b4aa, roughness: 0.42, metalness: 0.02 });
  const lay = (x0: number, x1: number, z0: number, z1: number, mat: THREE.Material, y = FLOOR) => {
    const mesh = add(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat, (x0 + x1) / 2, y, (z0 + z1) / 2);
    mesh.rotation.x = -Math.PI / 2;
    mesh.receiveShadow = true;
  };
  const OLD_FRONT = 1.325;
  lay(-6.62, -3.2, OLD_FRONT, TALL_HALL.z1, mats.floor);
  lay(-3.2, RIGHT_X, OLD_FRONT, HALL.z0 - 0.05, mats.floor);
  box(2.5, 3.1, 0.06, plaster, -2.03, 1.6, HALL.z0 - 0.07, walls);

  // The wall it shares with the entry hall, with a doorway across from the shop's
  const hallWall = (z0: number, z1: number, y0 = 0.05, y1 = 3.2) => box(0.1, y1 - y0, z1 - z0, mats.concrete, -3.24, (y0 + y1) / 2, (z0 + z1) / 2, walls);
  // Clear glass sections in the entry hall's west wall, so the entry and
  // the UGC/man-cave side see each other and on toward the staircase tank
  const hallWindow = (z0: number, z1: number) => {
    hallWall(z0, z1, 0.05, 1.0);
    hallWall(z0, z1, 2.5, 3.2);
    sightWindow(-3.24, z0, z1, 1.0, 2.5, 'entry hall to UGC/man-cave sightline glass, toward staircase tank');
  };
  hallWall(HALL.z0 - 0.1, 2.15);
  hallWindow(2.15, 2.75);
  hallWall(2.75, HALL_DOORWAY.z0);
  hallWall(HALL_DOORWAY.z1, 5.45);
  hallWindow(5.45, 6.35);
  hallWall(6.35, TALL_HALL.z1);
  hallWall(HALL_DOORWAY.z0, HALL_DOORWAY.z1, HALL_DOORWAY.top);

  // Old brick up to the roof, on the garage's outside wall
  const brickMap = printed(512, 512, (ctx) => {
    ctx.fillStyle = '#8f8577';
    ctx.fillRect(0, 0, 512, 512);
    let k = 3;
    const next = () => ((k = (k * 16807) % 2147483647) / 2147483647);
    for (let r = 0; r < 16; r++)
      for (let c = -1; c < 8; c++) {
        ctx.fillStyle = `hsl(${12 + next() * 12}, ${30 + next() * 16}%, ${36 + next() * 15}%)`;
        ctx.fillRect(c * 64 + (r % 2 ? 32 : 0) + 2, r * 32 + 2, 60, 28);
      }
  });
  brickMap.wrapS = brickMap.wrapT = THREE.RepeatWrapping;
  brickMap.repeat.set(3.4, 3.6);
  const garage = buildGarage({ concrete: mats.concrete, black: mats.black, glass: mats.glass, brick: withMap(brickMap, { roughness: 0.95 }), floor: concreteFloor }, walls);
  group.add(garage.group);
  moving.push(...garage.moving);

  // Steel holds the roof up, and big lamps hang from it
  [2.6, 4.2, 5.8].forEach((z) => {
    [6.18, 6.5].forEach((y) => box(3.1, 0.05, 0.2, mats.black, -5.05, y, z, walls));
    box(3.1, 0.3, 0.05, mats.black, -5.05, 6.34, z, walls);
  });
  [3.4, 5].forEach((z) => {
    add(new THREE.CylinderGeometry(0.012, 0.012, 0.75, 6), mats.black, -4.15, 5.95, z, walls);
    add(new THREE.CylinderGeometry(0.07, 0.34, 0.3, 24), mats.black, -4.15, 5.45, z, walls);
    const bulb = add(new THREE.CircleGeometry(0.3, 24), mats.glow, -4.15, 5.305, z, walls);
    bulb.rotation.x = Math.PI / 2;
  });

  // Factory windows, two storeys tall, beside the garage door
  const front = add(new THREE.PlaneGeometry(3.3, 6.45), mats.glass, -4.93, 3.3, TALL_HALL.z1, walls);
  front.renderOrder = 2;
  [-6.6, -5.48, -4.38, -3.27].forEach((x) => box(0.08, 6.5, 0.09, mats.black, x, 3.3, TALL_HALL.z1, walls));
  [0.08, 0.82, 1.56, 2.3, 3.1, 3.95, 4.8, 5.65, 6.5].forEach((y) => box(3.36, 0.06, 0.09, mats.black, -4.93, y, TALL_HALL.z1, walls));

  // =========================================================
  // POOL — deck rim and coping in the see-through epoxy tiger, the pool floor
  // in the museum floor's pattern: see-through tiger print epoxy (strong
  // print so it reads through the water) over an offset-pour backing, so
  // the depth shows through the sheet instead of the aligned studio floor
  // cancelling it out; the water stays water
  // =========================================================
  const pool = setPiece('pool', 'Indoor pool');
  const pw = POOL.x1 - POOL.x0;
  const pd = POOL.z1 - POOL.z0;
  const px = (POOL.x0 + POOL.x1) / 2;
  const pz = (POOL.z0 + POOL.z1) / 2;
  const T = 0.14;
  const rimH = POOL.rim - FLOOR;
  const wallY = FLOOR + rimH / 2;
  box(pw, rimH, T, plaster, px, wallY, POOL.z1 - T / 2, pool);
  box(pw, rimH, T, plaster, px, wallY, POOL.z0 + T / 2, pool);
  box(T, rimH, pd, plaster, POOL.x0 + T / 2, wallY, pz, pool);
  box(T, rimH, pd, plaster, POOL.x1 - T / 2, wallY, pz, pool);
  soft(pw + 0.06, 0.05, T + 0.08, 0.02, plaster, px, POOL.rim, POOL.z1 - T / 2, pool);
  soft(T + 0.08, 0.05, pd, 0.02, plaster, POOL.x1 - T / 2, POOL.rim, pz, pool);
  // Backing 28mm under the sheet, clear of the studio floor at y = 0.06;
  // sheet after opaque and before the seal and water, so sorting is fixed
  const poolBacking = add(new THREE.PlaneGeometry(pw, pd), createEpoxyFloorBacking(), px, 0.072, pz, pool);
  poolBacking.rotation.x = -Math.PI / 2;
  poolBacking.receiveShadow = true;
  const poolFloor = add(new THREE.PlaneGeometry(pw, pd), createEpoxyTigerFloor(), px, 0.1, pz, pool);
  poolFloor.rotation.x = -Math.PI / 2;
  poolFloor.receiveShadow = true;
  poolFloor.renderOrder = 1;

  // Water: the light that dances on a pool, over the W Club seal at the bottom
  const poolSeal = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const sealOnFloor = add(new THREE.CircleGeometry(0.52, 40), poolSeal, px - 0.3, 0.11, pz + 0.1, pool);
  sealOnFloor.rotation.x = -Math.PI / 2;
  sealOnFloor.renderOrder = 1;
  const shimmer = printed(256, 256, (ctx) => {
    ctx.clearRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    const cell = 64;
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        const at = (i: number, j: number): [number, number] => [
          i * cell + 14 * Math.sin((i % 4) * 2.4 + (j % 4) * 1.7),
          j * cell + 14 * Math.cos((i % 4) * 1.3 + (j % 4) * 2.9),
        ];
        const [ax, ay] = at(x, y);
        const [bx, by] = at(x + 1, y);
        const [cx, cy] = at(x, y + 1);
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + 11, ax, ay);
        ctx.quadraticCurveTo((ax + cx) / 2 + 11, (ay + cy) / 2, cx, cy);
        ctx.stroke();
      }
  });
  shimmer.wrapS = shimmer.wrapT = THREE.RepeatWrapping;
  shimmer.repeat.set(2.2, 1.6);
  const shimmer2 = shimmer.clone();
  shimmer2.needsUpdate = true;
  shimmer2.repeat.set(1.65, 2.35);
  const water = new THREE.MeshPhysicalMaterial({
    color: 0x38cdd6,
    transparent: true,
    opacity: 0.44,
    roughness: 0.05,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    depthWrite: false,
  });
  const waterGeo = new THREE.PlaneGeometry(pw - T * 2, pd - T * 2, 14, 10);
  waterGeo.rotateX(-Math.PI / 2);
  const surface = new THREE.Group();
  surface.position.set(px, POOL.water, pz);
  pool.add(surface);
  moving.push(surface);
  add(waterGeo, water, 0, 0, 0, surface).renderOrder = 2;
  const glint = new THREE.MeshBasicMaterial({ map: shimmer, transparent: true, opacity: 0.38, depthWrite: false });
  glint.addEventListener('dispose', () => shimmer.dispose());
  add(waterGeo, glint, 0, 0.004, 0, surface).renderOrder = 3;
  const glint2 = new THREE.MeshBasicMaterial({
    map: shimmer2,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  glint2.addEventListener('dispose', () => shimmer2.dispose());
  add(waterGeo, glint2, 0, 0.008, 0, surface).renderOrder = 4;

  // Handrails to climb in by
  [-4.95, -4.55].forEach((x) => {
    const arch = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, FLOOR, POOL.z1 + 0.16),
      new THREE.Vector3(x, 0.95, POOL.z1 + 0.12),
      new THREE.Vector3(x, 1.08, POOL.z1 - 0.08),
      new THREE.Vector3(x, 0.95, POOL.z1 - 0.26),
      new THREE.Vector3(x, 0.3, POOL.z1 - 0.28),
    ]);
    add(new THREE.TubeGeometry(arch, 24, 0.02, 8), mats.chrome, 0, 0, 0, pool);
  });
  // Tiger-stripe float
  const float = new THREE.Group();
  float.position.set(-5.4, POOL.water + 0.05, -2.75);
  pool.add(float);
  moving.push(float);
  const floatSkin = withMap(printed(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#17938e';
    for (let i = 0; i < 12; i++) {
      const x = (i * w) / 12;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x + 26, h / 2, x + 6, h);
      ctx.lineTo(x + 24, h);
      ctx.quadraticCurveTo(x + 44, h / 2, x + 18, 0);
      ctx.fill();
    }
  }), { roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0.06 });
  add(new THREE.TorusGeometry(0.4, 0.15, 16, 40), floatSkin, 0, 0, 0, float).rotation.x = Math.PI / 2;

  // =========================================================
  // GIANT BOWL OF CEREAL, WITH A HIGH DIVE INTO IT
  // =========================================================
  const pit = setPiece('dive', 'Giant cereal bowl');
  const bowlAt = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number, turn = 0) => {
    const mesh = add(geo, mat, BOWL.x, y, BOWL.z, pit);
    mesh.rotation.y = turn;
    return mesh;
  };
  const skin = (draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) => {
    const map = printed(2048, 256, draw);
    return withMap(map, { roughness: 0.22, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.1 });
  };
  const depthText = (ctx: CanvasRenderingContext2D, x: number, y: number, px: number) => {
    ctx.fillStyle = '#0c3a3d';
    ctx.font = `800 ${px}px ${HEADING}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('8 FT DEEP', x, y);
  };
  const outside = skin((ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#17938e';
    const stripes = 32;
    for (let i = 0; i < stripes; i++) {
      // Stripes that hang from the rim and climb from the floor by turns
      const x = (i * w) / stripes;
      const tip = i % 2 ? h * 0.16 : h * 0.88;
      const root = i % 2 ? h : 0;
      ctx.beginPath();
      ctx.moveTo(x + 6, root);
      ctx.quadraticCurveTo(x + 14, (root + tip) / 2, x + 34, tip);
      ctx.quadraticCurveTo(x + 46, (root + tip) / 2, x + 52, root);
      ctx.fill();
    }
    ctx.fillRect(0, 0, w, 20);
    // How deep it is, on the side you walk up to
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#d8b15a';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.roundRect(w / 2 - 206, h * 0.27, 412, h * 0.48, 40);
    ctx.fill();
    ctx.stroke();
    depthText(ctx, w / 2, h * 0.52, 74);
  });
  const lining = skin((ctx, w, h) => {
    ctx.fillStyle = '#fbfaf6';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d8b15a';
    ctx.fillRect(0, 22, w, 9);
  });
  const { rim, milk: milkY } = BOWL;
  const profile = [
    [0.8, FLOOR],
    [0.93, 0.2],
    [0.975, 0.42],
    [0.995, 0.7],
    [1, rim],
  ].map(([k, y]) => new THREE.Vector2(BOWL.r * k, y));
  const facing = Math.PI + 0.3; // its label looks towards the way in
  bowlAt(new THREE.LatheGeometry(profile, 72), outside, 0, facing).castShadow = true;
  bowlAt(new THREE.LatheGeometry(profile.slice(2).map((p) => new THREE.Vector2(p.x - 0.045, p.y)), 72), lining, 0);
  bowlAt(new THREE.TorusGeometry(BOWL.r - 0.022, 0.034, 12, 96).rotateX(Math.PI / 2), glowing(0xffffff, 0.12, { roughness: 0.2 }), rim);
  // It's let into the floor, with a brass ring where it goes in
  bowlAt(new THREE.TorusGeometry(BOWL.r * 0.8 + 0.03, 0.03, 8, 72).rotateX(Math.PI / 2).scale(1, 0.5, 1), mats.gold, FLOOR + 0.008);
  bowlAt(new THREE.CircleGeometry(BOWL.r - 0.05, 64).rotateX(-Math.PI / 2), glowing(0xfffaf0, 0.3, { roughness: 0.18 }), milkY);

  interface Bit {
    x: number;
    y: number;
    z: number;
    hy: number;
    hx: number;
    hz: number;
    vx: number;
    vy: number;
    vz: number;
    /** Which way up it is, and how fast it's tumbling */
    tilt: number;
    roll: number;
    spin: number;
    /** A drop of milk, which goes under and stays there */
    drop: boolean;
  }
  const bits: Bit[] = [];
  const reach = BOWL.r - 0.075 - LOOP_R - LOOP_FAT;
  // Repeatable scatter, so it looks the same every visit
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const float1 = (x: number, y: number, z: number, drop = false) =>
    bits.push({ x, y, z, hx: x, hy: y, hz: z, vx: 0, vy: 0, vz: 0, tilt: (rand() - 0.5) * 0.7, roll: rand() * 6.3, spin: 0, drop });
  const LOOPS = 84;
  for (let i = 0; i < LOOPS; i++) {
    const out = reach * Math.sqrt((i + 0.5) / LOOPS);
    const a = i * 2.39996;
    float1(BOWL.x + Math.cos(a) * out, milkY + 0.018 + rand() * 0.035 + (i % 4 === 0 ? 0.06 : 0), BOWL.z + Math.sin(a) * out);
  }
  const DROPS = 22;
  for (let i = 0; i < DROPS; i++) {
    const out = reach * 0.6 * Math.sqrt((i + 0.5) / DROPS);
    float1(BOWL.x + Math.cos(i * 2.39996) * out, milkY - 0.16, BOWL.z + Math.sin(i * 2.39996) * out, true);
  }
  // One batch for each color, and one for the milk
  const place = new THREE.Matrix4();
  const loopGeo = new THREE.TorusGeometry(LOOP_R, LOOP_FAT, 8, 18).rotateX(Math.PI / 2);
  const dropGeo = new THREE.SphereGeometry(0.045, 8, 6);
  const batch = (geo: THREE.BufferGeometry, color: number, mine: Bit[], roughness: number) => {
    const mesh = new THREE.InstancedMesh(geo, glowing(color, 0.18, { roughness }), mine.length);
    // Room for them to fly up without vanishing
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(BOWL.x, 1.2, BOWL.z), 3);
    pit.add(mesh);
    moving.push(mesh);
    return { mesh, mine };
  };
  const batches = [
    ...CEREAL_COLORS.map((color, c) => batch(loopGeo, color, bits.filter((b, i) => !b.drop && (i * 5 + (i % 7)) % CEREAL_COLORS.length === c), 0.8)),
    batch(dropGeo, 0xfffaf0, bits.filter((b) => b.drop), 0.2),
  ];
  const lean = new THREE.Euler();
  const layBits = () =>
    batches.forEach(({ mesh, mine }) => {
      mine.forEach((b, i) => {
        place.makeRotationFromEuler(lean.set(b.tilt, b.roll, b.tilt * 0.6));
        mesh.setMatrixAt(i, place.setPosition(b.x, b.y, b.z));
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  layBits();
  let bitsLoose = false;

  // A spoon taller than he is, leaning on the rim
  const spoon = new THREE.Group();
  spoon.userData.navPassable = true; // it leans out over his head
  spoon.position.set(BOWL.x + BOWL.r * 0.72, milkY - 0.06, BOWL.z - 0.52);
  spoon.rotation.set(-0.06, 0.4, -0.2);
  pit.add(spoon);
  soft(0.1, 1.9, 0.045, 0.02, mats.gold, 0, 0.95, 0, spoon);
  add(new THREE.SphereGeometry(0.13, 24, 16), mats.gold, 0, 1.95, 0, spoon).scale.set(1, 1.5, 0.24);

  // Museum-to-diveboard skybridge walkway: connects straight out of the museum doorway (z = 1.0)
  // onto the high dive board so Biggs can sprint out and dive head-first into the cereal pit
  const tower = pit;
  const walkY = 3.6;
  const deckY = walkY - 0.04;
  const walkZ0 = 0.98;
  const walkZ1 = DIVE.z + 0.28;
  const walkLen = walkZ1 - walkZ0;
  const walkMidZ = (walkZ0 + walkZ1) / 2;
  const [tx0, tx1] = [DIVE.x - 0.54, DIVE.x + 0.54];
  const strut = (a: [number, number, number], b: [number, number, number], r = 0.018, mat: THREE.Material = mats.black) => {
    const from = new THREE.Vector3(...a);
    const to = new THREE.Vector3(...b);
    const mesh = add(new THREE.CylinderGeometry(r, r, from.distanceTo(to), 8), mat, 0, 0, 0, tower);
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
  };
  // Clean steel support columns & structural cross-bracing under the walkway deck
  [tx0 + 0.06, tx1 - 0.06].forEach((x) =>
    [walkZ0 + 0.22, walkZ1 - 0.14].forEach((z) =>
      add(new THREE.CylinderGeometry(0.045, 0.045, deckY - FLOOR, 12), mats.black, x, (deckY + FLOOR) / 2, z, tower)
    )
  );
  const level = (deckY - FLOOR) / 3;
  for (let i = 0; i < 3; i++) {
    const [y0, y1] = [FLOOR + i * level, FLOOR + (i + 1) * level];
    strut([tx0 + 0.06, y0, walkZ0 + 0.22], [tx0 + 0.06, y1, walkZ1 - 0.14]);
    strut([tx0 + 0.06, y0, walkZ1 - 0.14], [tx0 + 0.06, y1, walkZ0 + 0.22]);
    strut([tx1 - 0.06, y0, walkZ0 + 0.22], [tx1 - 0.06, y1, walkZ1 - 0.14]);
    strut([tx1 - 0.06, y0, walkZ1 - 0.14], [tx1 - 0.06, y1, walkZ0 + 0.22]);
  }
  // Walkway deck slab + teal runway strip + brushed-gold architectural edge rails
  soft(1.12, 0.08, walkLen, 0.02, white, DIVE.x, deckY, walkMidZ, tower);
  box(0.54, 0.008, walkLen - 0.08, teal, DIVE.x, walkY + 0.004, walkMidZ, tower);
  [tx0 + 0.03, tx1 - 0.03].forEach((rx) => {
    box(0.04, 0.016, walkLen, mats.gold, rx, walkY + 0.008, walkMidZ, tower);
    // Side safety rails + slim glass balustrade along both sides of the running walkway
    [0.52, 0.96].forEach((up, idx) =>
      strut([rx, walkY + up, walkZ0 + 0.04], [rx, walkY + up, walkZ1 - 0.04], idx === 1 ? 0.024 : 0.016, idx === 1 ? mats.gold : mats.black)
    );
    [walkZ0 + 0.06, walkMidZ, walkZ1 - 0.06].forEach((rz) =>
      strut([rx, walkY, rz], [rx, walkY + 0.96, rz], 0.022, mats.black)
    );
    const sideGlass = add(new THREE.PlaneGeometry(walkLen - 0.12, 0.88), mats.glass, rx, walkY + 0.48, walkMidZ, tower);
    sideGlass.rotation.y = Math.PI / 2;
  });
  // Subtle warm LED strip recessed along the underside of the walkway edges
  [tx0 + 0.05, tx1 - 0.05].forEach((rx) => box(0.022, 0.016, walkLen - 0.1, mats.glow, rx, deckY - 0.045, walkMidZ, tower));

  // Springboard extending straight out from the end of the museum walkway over the giant cereal bowl
  const board = new THREE.Group();
  board.position.set(DIVE.x, DIVE.y, DIVE.z);
  pit.add(board);
  moving.push(board);
  const plank = DIVE.tip - DIVE.z + 0.08;
  soft(0.52, 0.055, plank, 0.018, teal, 0, 0, plank / 2, board);
  box(0.4, 0.008, plank * 0.86, white, 0, 0.03, plank * 0.52, board);
  box(0.48, 0.012, 0.14, mats.gold, 0, 0.032, plank - 0.1, board);

  // =========================================================
  // GYM: the giant wall mirror, a treadmill and a dumbbell bigger than he is wide
  // =========================================================
  const mirrorMat = new THREE.MeshBasicMaterial({ color: 0xe9f1f5 });
  const panes: Quad[] = [];
  [-3.75, -2.75, -1.75].forEach((x) => {
    box(0.94, 2.34, 0.03, mats.glow, x, 1.5, BACK_Z + 0.03);
    standIn('studio', box(0.88, 2.28, 0.05, mats.gold, x, 1.5, BACK_Z + 0.04));
    panes.push({
      width: 0.8,
      height: 2.2,
      at: new THREE.Matrix4().makeTranslation(x, 1.5, BACK_Z + 0.067),
    });
  });
  const mirrorMesh = quads(mirrorMat, panes);
  group.add(mirrorMesh);
  moving.push(mirrorMesh);
  box(3.1, 0.012, 1.95, rubber, -2.75, FLOOR + 0.006, -2.55);

  const mill = setPiece('treadmill', 'Treadmill');
  const { x: tx, z: tz, deck } = TREADMILL;
  soft(0.74, 0.15, 1.62, 0.04, mats.black, tx, FLOOR + 0.09, tz, mill);
  const beltMap = printed(64, 256, (ctx) => {
    ctx.fillStyle = '#1d2024';
    ctx.fillRect(0, 0, 64, 256);
    ctx.fillStyle = '#3d4650';
    for (let y = 0; y < 256; y += 32) ctx.fillRect(0, y, 64, 4);
    ctx.fillStyle = '#17938e';
    ctx.fillRect(26, 40, 12, 26);
    ctx.fillRect(26, 168, 12, 26);
  });
  beltMap.wrapS = beltMap.wrapT = THREE.RepeatWrapping;
  const belt = add(new THREE.PlaneGeometry(0.52, 1.46), withMap(beltMap, { roughness: 0.75 }), tx, deck, tz, mill);
  belt.rotation.x = -Math.PI / 2;
  moving.push(belt);
  [-0.35, 0.35].forEach((side) => {
    const post = box(0.06, 1.05, 0.07, mats.chrome, tx + side, FLOOR + 0.62, tz + 0.72, mill);
    post.rotation.x = 0.1;
    box(0.05, 0.05, 0.62, rubber, tx + side, 0.98, tz + 0.46, mill);
  });
  const dash = soft(0.76, 0.3, 0.06, 0.02, mats.black, tx, 1.2, tz + 0.79, mill);
  dash.rotation.x = -0.35;
  standIn('studio', ...mill.children.filter((part) => part !== belt));
  const readout = drawnSurface(512, 192);
  const paintReadout = (seconds: number) =>
    readout.paint((ctx, w, h) => {
      ctx.fillStyle = '#06201f';
      ctx.fillRect(0, 0, w, h);
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#6ff0e4';
      ctx.font = `800 84px ${BODY}`;
      const s = Math.floor(seconds);
      ctx.fillText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, w / 2, h * 0.42);
      ctx.fillStyle = '#f4d482';
      ctx.font = `700 34px ${BODY}`;
      ctx.fillText(`${((seconds * 2.7) / 1000).toFixed(2)} km`, w / 2, h * 0.8);
    });
  // Faces him; a second one on the front lets whoever is filming read it too
  const screenGeo = new THREE.PlaneGeometry(0.42, 0.158);
  const facingHim = add(screenGeo, readout.material, tx, 1.187, tz + 0.754, mill);
  facingHim.rotation.set(-0.35, Math.PI, 0);
  const facingYou = add(screenGeo, readout.material, tx, 1.213, tz + 0.826, mill);
  facingYou.rotation.x = -0.35;

  const barMats = { chrome: mats.chrome, black: rubber, teal, gold: mats.gold };
  const lift = setPiece('lift', 'Giant dumbbell');
  const onFloor = buildDumbbell(1.1, 0.28, barMats);
  onFloor.position.set(-2.15, FLOOR + 0.29, -2.52);
  onFloor.rotation.y = 0.1;
  lift.add(onFloor);
  moving.push(onFloor);
  // Bars and shelves are thin, so a tap in the gaps counts too
  const tapArea = new THREE.MeshBasicMaterial({ visible: false });
  const barTap = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.56, 0.5), tapArea);
  barTap.position.copy(onFloor.position);
  const rackTap = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.8, 0.28), tapArea);
  rackTap.position.set(-2.52, 0.46, -3.34);
  lift.add(barTap, rackTap);
  const dumbbell = buildDumbbell(1.1, 0.24, barMats);
  // A rack of ordinary ones, to show how big the big one is
  const rack = new THREE.Group();
  lift.add(rack);
  [0.34, 0.68].forEach((y) => box(1.15, 0.035, 0.26, mats.black, -2.52, y, -3.34, rack));
  [-3.07, -1.97].forEach((x) => box(0.05, 0.72, 0.28, mats.black, x, 0.42, -3.34, rack));
  [0.34, 0.68].forEach((y, r) =>
    [-0.36, 0, 0.36].forEach((dx, i) => {
      const small = buildDumbbell(0.27, 0.062 + i * 0.008, barMats);
      small.position.set(-2.52 + dx, y + 0.085, -3.34);
      small.rotation.y = r ? 0 : 0.06;
      rack.add(small);
    })
  );

  standIn('studio', rack);

  // =========================================================
  // GIANT DONUT
  // =========================================================
  const donut = setPiece('selfie', 'Giant donut');
  const treat = new THREE.Group();
  treat.position.set(DONUT.x, 0.8, DONUT.z);
  treat.rotation.set(0, Math.PI / 2, 0);
  donut.add(treat);
  const dough = glowing(0xdf9f58, 0.14, { roughness: 0.85 });
  const icing = glowing(0xf686ad, 0.22, { roughness: 0.28 });
  add(new THREE.TorusGeometry(0.48, 0.245, 20, 48), dough, 0, 0, 0, treat).castShadow = true;
  // Icing: a slightly bigger ring over the front half, with a wavy edge
  const icingGeo = new THREE.TorusGeometry(0.48, 0.262, 18, 64);
  const ip = icingGeo.getAttribute('position');
  for (let i = 0; i < ip.count; i++) {
    const x = ip.getX(i);
    const y = ip.getY(i);
    const around = Math.atan2(y, x);
    const edge = 0.02 + 0.035 * Math.sin(around * 9) + 0.02 * Math.sin(around * 5 + 1);
    if (ip.getZ(i) < edge) {
      // Tucked inside the dough, so only the front shows
      const r = Math.hypot(x, y);
      const pull = 0.48 + (r - 0.48) * 0.86;
      ip.setXYZ(i, (x / r) * pull, (y / r) * pull, ip.getZ(i) * 0.86);
    }
  }
  icingGeo.computeVertexNormals();
  add(icingGeo, icing, 0, 0, 0, treat);
  const sprinkle = new THREE.CapsuleGeometry(0.014, 0.055, 3, 6);
  [0xffffff, 0x17a6a0, 0xf4d482, 0x7a4bd0].forEach((color, c) => {
    const n = 16;
    const mesh = new THREE.InstancedMesh(sprinkle, glowing(color, 0.2, { roughness: 0.4 }), n);
    mesh.frustumCulled = false;
    const spin = new THREE.Quaternion();
    const tip = new THREE.Quaternion();
    for (let i = 0; i < n; i++) {
      const around = ((i * 4 + c) / (n * 4)) * Math.PI * 2 + rand() * 0.08;
      const across = -0.95 + rand() * 1.9;
      const r = 0.48 + Math.sin(across) * 0.264;
      spin.setFromEuler(new THREE.Euler(0, 0, rand() * Math.PI));
      tip.setFromEuler(new THREE.Euler(-Math.sin(around) * across * 0.9, Math.cos(around) * across * 0.9, 0));
      place.compose(
        new THREE.Vector3(Math.cos(around) * r, Math.sin(around) * r, Math.cos(across) * 0.264 + 0.006),
        tip.multiply(spin),
        new THREE.Vector3(1, 1, 1)
      );
      mesh.setMatrixAt(i, place);
    }
    treat.add(mesh);
    details.push(mesh);
  });

  standIn('studio', treat);

  // Ring light with a phone in the middle, aimed at the bowl
  const stand = new THREE.Group();
  stand.position.set(-3.7, FLOOR, 6.72);
  stand.rotation.y = Math.atan2(-5.55 + 4.0, -0.32 - 0.9);
  group.add(stand);
  obstacles.push(stand);
  add(new THREE.CylinderGeometry(0.016, 0.022, 1.42, 10), mats.black, 0, 0.71, 0, stand);
  [0, 2.1, 4.2].forEach((a) => {
    const leg = box(0.03, 0.03, 0.36, mats.black, Math.sin(a) * 0.16, 0.05, Math.cos(a) * 0.16, stand);
    leg.rotation.y = a;
  });
  const ringGlow = new THREE.MeshBasicMaterial({ color: 0xfff6e6, toneMapped: false });
  add(new THREE.TorusGeometry(0.33, 0.045, 10, 44), ringGlow, 0, 1.72, 0.02, stand);
  add(new THREE.TorusGeometry(0.33, 0.052, 10, 44), white, 0, 1.72, -0.03, stand);
  soft(0.1, 0.2, 0.014, 0.006, mats.black, 0, 1.72, 0, stand);

  standIn('studio', ...stand.children.filter((part) => part.material !== ringGlow));

  // =========================================================
  // MAN CAVE: W Club colors, a big screen, a turf rug and dice to put your feet on
  // =========================================================
  const cave = setPiece('cave', 'Man cave');
  const turf = withMap(printed(512, 384, (ctx, w, h) => {
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? '#2f7d43' : '#37914e';
      ctx.fillRect((i * w) / 8, 0, w / 8, h);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 1; i < 8; i += 2) ctx.fillRect((i * w) / 8 - 2, 0, 5, h);
    for (let i = 0; i < 32; i++) {
      ctx.fillRect((i * w) / 32, h * 0.33, 3, 12);
      ctx.fillRect((i * w) / 32, h * 0.64, 3, 12);
    }
    ctx.textAlign = 'center';
    ctx.font = `800 54px ${BODY}`;
    ['7', '1', '7'].forEach((n, i) => ctx.fillText(n, w * (0.25 + i * 0.25), h * 0.2));
  }), { roughness: 0.96 });
  const rug = add(new THREE.PlaneGeometry(1.42, 1.12), turf, -1.6, FLOOR + 0.008, 0.27, cave);
  rug.rotation.x = -Math.PI / 2;
  rug.receiveShadow = true;
  // Sofa facing the screen
  const sofa = new THREE.Group();
  sofa.position.set(CAVE_SOFA.x, FLOOR, CAVE_SOFA.z);
  sofa.rotation.y = Math.PI / 2;
  cave.add(sofa);
  soft(1.3, 0.2, 0.68, 0.05, leather, 0, 0.16, 0, sofa);
  [-0.27, 0.27].forEach((x) => {
    soft(0.52, 0.16, 0.56, 0.06, leather, x, 0.33, 0.06, sofa);
    soft(0.52, 0.5, 0.17, 0.07, leather, x, 0.6, -0.26, sofa);
  });
  [-0.62, 0.62].forEach((x) => soft(0.18, 0.44, 0.7, 0.06, leather, x, 0.3, 0.02, sofa));
  standIn('studio', ...sofa.children);
  const pillow = withMap(printed(128, 128, (ctx, w, h) => drawStripes(ctx, w, h, '#17938e', '#0c3a3d', 4)), { roughness: 0.9 });
  const cushion = soft(0.3, 0.28, 0.1, 0.045, pillow, 0.4, 0.55, -0.1, sofa);
  cushion.rotation.set(-0.25, 0, 0.12);

  // Feature wall: tiger stripes, the big screen and the seal in lights
  const stripes = withMap(printed(512, 512, (ctx, w, h) => drawStripes(ctx, w, h, '#0f4a44', '#0a302d', 6)), {
    emissive: 0x0f4a44,
    emissiveIntensity: 0.28,
    roughness: 0.9,
  });
  const facingLeft = (y: number, z: number, out: number) => new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(RIGHT_X - 0.022 - out, y, z);
  const facingBack = (x: number, y: number, out: number) => new THREE.Matrix4().makeRotationY(Math.PI).setPosition(x, y, 1.99 - out);
  group.add(quads(stripes, [{ width: 1.62, height: 3.08, at: facingBack(-1.64, 1.6, 0.002) }]));
  soft(0.05, 0.84, 1.36, 0.012, mats.black, RIGHT_X - 0.05, 1.62, CAVE_SOFA.z, cave);
  // Iron Meridian is always on this one
  const gamePicture = new THREE.MeshBasicMaterial({ color: 0x0a0b0c, toneMapped: false });
  let pictureGone = false;
  gamePicture.addEventListener('dispose', () => {
    pictureGone = true;
    gamePicture.map?.dispose();
  });
  new THREE.TextureLoader().load(ironMeridianUrl, (tex: THREE.Texture) => {
    if (pictureGone) {
      tex.dispose();
      return;
    }
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    gamePicture.map = tex;
    gamePicture.color.set(0xffffff);
    gamePicture.needsUpdate = true;
  });
  cave.add(quads(gamePicture, [{ width: 1.28, height: 0.76, at: facingLeft(1.62, CAVE_SOFA.z, 0.055) }]));

  // Iron Meridian, the game on that screen: its sign, the console and two controllers on a shelf below
  const versus = setPiece('cave', IRON_MERIDIAN, false);
  const gameSign = withMap(printed(640, 112, (ctx, w, h) => {
    ctx.fillStyle = '#0a0b0c';
    ctx.fillRect(0, 0, w, h);
    const sides = ctx.createLinearGradient(w * 0.08, 0, w * 0.92, 0);
    sides.addColorStop(0.3, '#ff8a2a');
    sides.addColorStop(0.7, '#a970ff');
    ctx.fillStyle = sides;
    ctx.fillRect(0, 0, w, 7);
    ctx.fillRect(0, h - 7, w, 7);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 78px ${BODY}`;
    ctx.fillText('IRON MERIDIAN', w / 2, h * 0.55, w * 0.92);
  }), { roughness: 0.4 });
  gameSign.emissive.set(0xffffff);
  gameSign.emissiveMap = gameSign.map; // lit like a sign, in its own colors
  gameSign.emissiveIntensity = 0.6;
  versus.add(quads(gameSign, [{ width: 1.2, height: 0.21, at: facingLeft(1.07, CAVE_SOFA.z, 0.03) }]));
  soft(0.22, 0.035, 1.2, 0.012, mats.black, RIGHT_X - 0.11, 0.86, CAVE_SOFA.z, versus);
  soft(0.16, 0.05, 0.3, 0.018, white, RIGHT_X - 0.11, 0.903, CAVE_SOFA.z, versus);
  const pads: [number, THREE.Material][] = [
    [CAVE_SOFA.z - 0.36, new THREE.MeshStandardMaterial({ color: 0x8b3dff, roughness: 0.4 })],
    [CAVE_SOFA.z + 0.36, new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.4 })],
  ];
  const buildPad = (color: THREE.Material) => {
    const pad = new THREE.Group();
    soft(0.075, 0.03, 0.13, 0.014, color, 0, 0, 0, pad);
    [-1, 1].forEach((side) => {
      soft(0.085, 0.032, 0.036, 0.015, color, -0.022, 0, side * 0.056, pad).rotation.y = side * 0.28;
      add(new THREE.SphereGeometry(0.011, 12, 8), mats.black, -0.008, 0.018, side * 0.03, pad);
    });
    return pad;
  };
  const [, shelfPad] = pads.map(([z, color]) => {
    const pad = buildPad(color);
    pad.position.set(RIGHT_X - 0.12, 0.9, z);
    versus.add(pad);
    return pad;
  });
  // The orange one leaves the shelf when he picks it up. The one in his hands has its own turn, top towards him
  moving.push(shelfPad);
  const controller = new THREE.Group();
  const inHands = buildPad(pads[1][1]);
  inHands.rotation.set(0.5, Math.PI / 2, 0, 'YXZ');
  inHands.scale.setScalar(1.25);
  controller.add(inHands);
  controller.position.set(0, -0.36, -0.1);

  // Dice as footrests
  const die = withMap(printed(256, 384, (ctx) => {
    const pips = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
    pips.forEach((spots, f) => {
      const x = (f % 2) * 128;
      const y = Math.floor(f / 2) * 128;
      ctx.fillStyle = f % 2 ? '#ffffff' : '#fbf8f1';
      ctx.fillRect(x, y, 128, 128);
      ctx.fillStyle = '#0f6b66';
      spots.forEach((s) => {
        ctx.beginPath();
        ctx.arc(x + 32 + (s % 3) * 32, y + 32 + Math.floor(s / 3) * 32, 12, 0, Math.PI * 2);
        ctx.fill();
      });
    });
  }), { roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0.05 });
  const throwDie = (size: number, x: number, y: number, z: number, turn: number, up: number) => {
    const body = new THREE.Group();
    standIn('studio', body);
    body.position.set(x, y, z);
    body.rotation.y = turn;
    group.add(body);
    obstacles.push(body);
    soft(size, size, size, size * 0.12, white, 0, 0, 0, body);
    const s = size * 0.8;
    const half = size / 2 + 0.002;
    const face = (n: number): [number, number, number, number] => [(n % 2) / 2, Math.floor(n / 2) / 3, ((n % 2) + 1) / 2, (Math.floor(n / 2) + 1) / 3];
    const turns: [number, number, number][] = [
      [-Math.PI / 2, 0, up],
      [0, 0, up + 1],
      [0, Math.PI / 2, up + 2],
      [0, Math.PI, 5 + up],
      [0, -Math.PI / 2, 4 + up],
    ];
    body.add(
      quads(
        die,
        turns.map(([rx, ry, n]) => {
          const at = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0));
          const out = new THREE.Vector3(0, 0, half).applyMatrix4(at);
          return { width: s, height: s, at: at.setPosition(out.x, out.y, out.z), crop: face(n % 6) };
        })
      )
    );
  };
  throwDie(0.42, -1.24, FLOOR + 0.21, 0.87, 0.3, 4);
  throwDie(0.42, -1.19, FLOOR + 0.21, -0.05, -0.3, 2);
  throwDie(0.3, -1.2, FLOOR + 0.57, -0.05, 0.5, 5);

  // =========================================================
  // DISCO BALL
  // =========================================================
  const disco = new THREE.Group();
  disco.position.set(-3.35, 2.68, -0.95);
  group.add(disco);
  moving.push(disco);
  add(new THREE.CylinderGeometry(0.006, 0.006, 3.51 - 2.92, 6), mats.chrome, -3.35, (3.51 + 2.92) / 2, -0.95); // rod up to the glass floor
  const facetMap = printed(256, 128, (ctx) => {
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 32; x++) {
        const v = 150 + Math.floor(rand() * 105);
        ctx.fillStyle = `rgb(${v},${v + 4 > 255 ? 255 : v + 4},${Math.min(255, v + 12)})`;
        ctx.fillRect(x * 8, y * 8, 7, 7);
      }
  });
  add(
    new THREE.SphereGeometry(0.26, 32, 16),
    withMap(facetMap, { metalness: 0.75, roughness: 0.16, flatShading: true, emissive: 0xffffff, emissiveMap: facetMap, emissiveIntensity: 0.35 }),
    0,
    0,
    0,
    disco
  );
  // Specks of light it throws round the room
  const SPECKS = 54;
  const speckMap = drawnSurface(32, 32, true);
  speckMap.paint((ctx) => {
    const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.7)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
  });
  const speckMat = new THREE.MeshBasicMaterial({ map: speckMap.material.map, transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false });
  speckMat.addEventListener('dispose', () => speckMap.material.dispose());
  const specks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.13, 0.1), speckMat, SPECKS);
  specks.frustumCulled = false;
  specks.renderOrder = 1;
  specks.raycast = () => {};
  group.add(specks);
  details.push(specks);
  moving.push(specks);
  const rays = Array.from({ length: SPECKS }, (_, i) => ({ a: i * 2.39996, y: -0.92 + (i / SPECKS) * 1.25 }));
  const room = { x0: STUDIO_ROOM.x0 + 0.02, x1: STUDIO_ROOM.x1 - 0.05, z0: STUDIO_ROOM.z0 + 0.04, z1: 1.95, y0: FLOOR + 0.02, y1: CEILING - 0.04 };
  const flat = [
    new THREE.Matrix4().makeRotationY(Math.PI / 2),
    new THREE.Matrix4().makeRotationY(-Math.PI / 2),
    new THREE.Matrix4().makeRotationX(-Math.PI / 2),
    new THREE.Matrix4().makeRotationX(Math.PI / 2),
    new THREE.Matrix4(),
    new THREE.Matrix4().makeRotationY(Math.PI),
  ];
  const throwLight = (spin: number) => {
    const o = disco.position;
    rays.forEach(({ a, y }, i) => {
      const flatR = Math.sqrt(Math.max(0.02, 1 - y * y));
      const dx = Math.cos(a + spin) * flatR;
      const dz = Math.sin(a + spin) * flatR;
      const hits = [
        dx < 0 ? (room.x0 - o.x) / dx : Infinity,
        dx > 0 ? (room.x1 - o.x) / dx : Infinity,
        y < 0 ? (room.y0 - o.y) / y : Infinity,
        y > 0 ? (room.y1 - o.y) / y : Infinity,
        dz < 0 ? (room.z0 - o.z) / dz : Infinity,
        dz > 0 ? (room.z1 - o.z) / dz : Infinity,
      ];
      const side = hits.indexOf(Math.min(...hits));
      const t = hits[side];
      // Out through the garage, where there's no wall to land on
      if (side === 0 && o.z + dz * t > GARAGE.z0) {
        place.makeScale(0, 0, 0);
        specks.setMatrixAt(i, place);
        return;
      }
      place.copy(flat[side]).setPosition(o.x + dx * t, o.y + y * t, o.z + dz * t);
      specks.setMatrixAt(i, place);
    });
    specks.instanceMatrix.needsUpdate = true;
  };
  throwLight(0);

  // =========================================================
  // NAMES IN LIGHTS
  // =========================================================
  const sign = drawnSurface(1024, 512, true);
  let seal: HTMLImageElement | null = null;
  const paintSign = () =>
    sign.paint((ctx) => {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const neon = (text: string, y: number, px: number, color: string, halo: string) => {
        ctx.font = `800 ${px}px ${HEADING}`;
        ctx.shadowColor = halo;
        ctx.shadowBlur = 34;
        ctx.fillStyle = color;
        ctx.fillText(text, 512, y, 960);
        ctx.fillText(text, 512, y, 960);
        ctx.shadowBlur = 0;
      };
      neon('TheWclubbiggs VIP', 128, 150, '#fff3f7', '#ff5c93');
      if (seal) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(150, 384, 92, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.clip();
        ctx.drawImage(seal, 62, 296, 176, 176);
        ctx.restore();
      }
      ctx.textAlign = 'left';
      ctx.font = `800 96px ${HEADING}`;
      ctx.shadowColor = '#f4b93a';
      ctx.shadowBlur = 26;
      ctx.fillStyle = '#ffe9b0';
      ctx.fillText('The Man Cave', 270, 388, 730);
    });
  const top: [number, number, number, number] = [0, 0, 1, 0.5];
  const bottom: [number, number, number, number] = [0, 0.5, 1, 1];
  const signs: Quad[] = [
    { width: 1.9, height: 0.475, at: new THREE.Matrix4().makeTranslation(-5.42, 2.5, BACK_Z + 0.04), crop: top },
    { width: 2.7, height: 0.675, at: new THREE.Matrix4().makeTranslation(-4.93, 4.38, TALL_HALL.z1 + 0.07), crop: top },
    { width: 1.5, height: 0.375, at: facingBack(-1.64, 1.98, 0.02), crop: bottom },
  ];
  const signMesh = quads(sign.material, signs);
  signMesh.renderOrder = 3;
  group.add(signMesh);
  paintSign();
  paintReadout(0);
  let sealDisposed = false;
  poolSeal.addEventListener('dispose', () => {
    sealDisposed = true;
    poolSeal.map?.dispose();
  });
  void Promise.all([loadPicture(sealUrl), siteFonts()]).then(([img]) => {
    if (sealDisposed) return;
    seal = img;
    paintSign();
    if (!img) return;
    const map = new THREE.Texture(img);
    map.colorSpace = THREE.SRGBColorSpace;
    map.needsUpdate = true;
    poolSeal.map = map;
    poolSeal.opacity = 0.62;
    poolSeal.needsUpdate = true;
  });

  // =========================================================
  // MOVEMENT
  // =========================================================
  let running = false;
  let ran = 0;
  let shownSecond = 0;
  let speckAge = 0;
  let detailed = true;
  const wave = waterGeo.getAttribute('position');
  return {
    group,
    walls,
    sets,
    obstacles,
    moving,
    dumbbell,
    dumbbellGrip: { left: new THREE.Vector3(-0.17, 0, -0.01), right: new THREE.Vector3(0.17, 0, -0.01) },
    controller,
    controllerGrip: { left: new THREE.Vector3(-0.085, 0, -0.03), right: new THREE.Vector3(0.085, 0, -0.03), seated: true },
    setGaming: (gaming) => {
      shelfPad.visible = !gaming;
    },
    setLifting: (lifting) => {
      onFloor.visible = !lifting;
    },
    setRunning: (next) => {
      running = next;
      if (next) {
        ran = shownSecond = 0;
        paintReadout(0);
      }
    },
    float,
    mirror: { mesh: mirrorMesh, x0: MIRRORS.x0, x1: MIRRORS.x1, y0: MIRRORS.y0, y1: MIRRORS.y1, z: BACK_Z + 0.067 },
    splash: (x, z) => {
      bitsLoose = true;
      bits.forEach((b) => {
        const dx = b.x - x;
        const dz = b.z - z;
        const d = Math.hypot(dx, dz) + 0.05;
        const kick = Math.max(0, 1.15 - d) * (b.drop ? 1.5 : 1);
        b.vy += kick * (2 + rand() * 1.7);
        b.vx += (dx / d) * kick * (0.5 + rand());
        b.vz += (dz / d) * kick * (0.5 + rand());
        b.spin = kick * (rand() - 0.5) * 16;
      });
    },
    bendBoard: (amount) => {
      board.rotation.x = amount * 0.12;
    },
    setGarageDoor: (amount) => garage.setDoorOpen(amount),
    update: (dt, elapsed, seen) => {
      if (running) {
        beltMap.offset.y = (beltMap.offset.y + dt * 1.15) % 1;
        ran += dt;
        if (Math.floor(ran) !== shownSecond) {
          shownSecond = Math.floor(ran);
          paintReadout(ran);
        }
      }
      if (bitsLoose) {
        bitsLoose = false;
        bits.forEach((b) => {
          b.vy -= 6.5 * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.z += b.vz * dt;
          b.tilt += b.spin * dt;
          b.roll += b.spin * 0.4 * dt;
          // Round the inside of the bowl
          const dx = b.x - BOWL.x;
          const dz = b.z - BOWL.z;
          const out = Math.hypot(dx, dz);
          if (out > reach) {
            b.x = BOWL.x + (dx / out) * reach;
            b.z = BOWL.z + (dz / out) * reach;
            b.vx *= -0.4;
            b.vz *= -0.4;
          }
          if (b.y < b.hy) {
            b.y = b.hy;
            b.vy = !b.drop && b.vy < -0.5 ? -b.vy * 0.3 : 0;
            // Floats back to its place once it's down
            const settle = Math.min(1, dt * 5);
            b.vx = b.vz = b.spin = 0;
            b.x += (b.hx - b.x) * settle;
            b.z += (b.hz - b.z) * settle;
            b.tilt += (((b.tilt + 0.35) % Math.PI) - 0.35 - b.tilt) * settle;
          }
          if (b.y > b.hy + 0.002 || Math.abs(b.vy) > 0.05 || Math.abs(b.x - b.hx) + Math.abs(b.z - b.hz) > 0.004) bitsLoose = true;
        });
        layBits();
      }
      if (seen !== detailed) {
        detailed = seen;
        details.forEach((d) => (d.visible = seen));
      }
      if (!seen) return;
      shimmer.offset.set(Math.sin(elapsed * 0.21) * 0.3 + elapsed * 0.018, elapsed * 0.026);
      shimmer2.offset.set(-elapsed * 0.022 + Math.cos(elapsed * 0.17) * 0.22, -elapsed * 0.019);
      speckAge += dt;
      if (speckAge >= 0.042) {
        speckAge = 0;
        for (let i = 0; i < wave.count; i++) {
          wave.setY(i, Math.sin(wave.getX(i) * 5 + elapsed * 1.7) * 0.007 + Math.cos(wave.getZ(i) * 6 - elapsed * 1.3) * 0.006);
        }
        wave.needsUpdate = true;
        throwLight(-elapsed * 0.35);
      }
      float.position.y = POOL.water + 0.05 + Math.sin(elapsed * 1.4) * 0.018;
      float.rotation.x = Math.sin(elapsed * 1.1) * 0.03;
      float.rotation.z = Math.cos(elapsed * 0.9) * 0.03;
      disco.rotation.y = elapsed * 0.35;
    },
  };
}
