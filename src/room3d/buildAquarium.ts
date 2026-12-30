/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { Joiner, place, seeded, tint } from '../squads/shapes';
import { createEpoxyFloorBacking, createEpoxyTigerWall } from './marble';

/**
 * The fish tank in the house, built into the wall, ceiling and floor at the
 * staircase up to the roof and expanded into a seamless 360° wall-to-wall
 * wrap across both sides of the loft and into the museum wall aquarium
 * (Mike: "connect the fishtank from staircase to wall its a 360 fishtank
 * wall to wall .just expand the tank to the wall both sides").
 *
 * One continuous connected volume: the main staircase volume (low segment,
 * diagonal climb, top segment under the see-through rooftop deck), full-height
 * sloped stair walls meeting the sloped stair ceiling overhead with no gap,
 * under-stair water, west-wall arms + doorway lintels + overhead/under-floor
 * channels connecting straight into the museum wall aquarium, under-floor and
 * overhead wall-to-wall runs across Biggs's loft, north back-wall upper bridge
 * + ceiling tie, east-wall runs north and south of the untouched Live Calendar
 * and Tour Map (Mike: no tank around them), closet doorway frame, and south front-wall upper valance.
 *
 * Built in, frameless: clear teal glass, soft blue glow edge, teal epoxy swirl
 * pour lining (`createEpoxyFloorBacking(true)`) inside with NO tiger print
 * inside, NO gold, and NO steel bars.
 *
 * Fish swim the WHOLE 360° connected tank: one single InstancedMesh (`fishMesh`)
 * steers continuously through every run, stair wall, museum channel, ceiling
 * bridge, and under-floor channel. Phone-light: reef and coral are merged
 * meshes, fish/bubbles/food are one instanced mesh each, and they only animate
 * while drawn and near. No extra render passes or extra PointLights.
 */

/** The tank's wide footprint and full extent, in house metres. Mike widened
 * it on the left wall (0.46m -> 1.09m thick): its east face stands in
 * Biggs's room so the right side sees it from every angle, and its top
 * segment runs under the whole see-through rooftop floor (deck x0 1.5),
 * so the fish show through the ceiling glass from the roof too. */
export const AQUARIUM = { x0: 0.63, x1: 1.72, z0: -0.95, z1: 3.95, y0: 3.62, y1: 6.92 };

/**
 * The main staircase tank's outline in the z-y plane (z along the house, y up):
 * low bottom-left segment, diagonal rising with the climb, long segment
 * extending right at the top. Bottom edge sits in the loft floor (3.62),
 * top edge in the roof slab (6.92).
 */
export const AQUARIUM_OUTLINE: [number, number][] = [
  [3.95, 3.62], // bottom-left, at the foot of the steps
  [3.95, 4.95], // top of the low segment
  [2.85, 4.95],
  [1.72, 6.92], // diagonal up with the climb to the roof slab
  [-0.95, 6.92], // extending right along the top
  [-0.95, 5.8],
  [0.62, 5.8],
  [1.87, 3.62], // diagonal back down to the floor
];

/** Is (z, y) inside the main staircase outline, at least `margin` from every edge? */
export function insideAquarium(z: number, y: number, margin = 0): boolean {
  let inside = false;
  const pts = AQUARIUM_OUTLINE;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [zi, yi] = pts[i];
    const [zj, yj] = pts[j];
    if (yi > y !== yj > y && z < ((zj - zi) * (y - yi)) / (yj - yi) + zi) inside = !inside;
    if (margin > 0) {
      // Distance to this edge
      const dz = zj - zi;
      const dy = yj - yi;
      const t = Math.max(0, Math.min(1, ((z - zi) * dz + (y - yi) * dy) / (dz * dz + dy * dy)));
      if (Math.hypot(z - (zi + t * dz), y - (yi + t * dy)) < margin) return false;
    }
  }
  return inside;
}

/**
 * All carved-in rectangular runs extending the ONE staircase tank into a
 * complete 360° wall-to-wall perimeter (west wall + museum aquarium bridges,
 * overhead ceiling + under-floor runs wall-to-wall both sides, north back-wall
 * upper bridge + ceiling tie, east wall runs stopping cleanly north and south of the
 * Live Calendar & Tour Map (no tank around them), closet doorway frame, and south front valance).
 * Every doorway (LANDING_WAY, LANDING_DOORWAY, CLOSET) and the Live Calendar /
 * Tour Map opening stay 100% clear. Frameless clear teal glass, soft blue glow
 * edge, teal epoxy swirl pour lining, no gold, no steel, no tiger print inside.
 */
export interface TankBox {
  name: string;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}
export const TANK_RUNS: TankBox[] = [
  // Riser at the stair foot tying the ceiling slab into the main tank
  { name: 'tank riser at the stair foot', x0: 0.3, x1: 0.85, y0: 4.55, y1: 6.62, z0: 3.55, z1: 3.98 },
  // Flat ceiling arm east across the room, out of the main tank's top
  { name: 'tank ceiling arm to the right wall', x0: 1.55, x1: 2.75, y0: 6.42, y1: 6.9, z0: 0.65, z1: 3.65 },
  // Overhead ceiling tank run expanded wall-to-wall BOTH sides (west wall to east wall)
  { name: 'tank ceiling run, stops short of calendar wall', x0: -0.8, x1: 5.24, y0: 6.42, y1: 6.9, z0: 2.8, z1: 4.2 },
  // North back wall upper tank bridge (clears BACK_WINDOWS.landing top 6.3 and bioWall top 6.475)
  { name: 'tank north back wall upper bridge', x0: -0.8, x1: 5.62, y0: 6.5, y1: 6.9, z0: -3.63, z1: -3.28 },
  // Short ceiling tie joining the main staircase tank directly north to the back wall bridge
  { name: 'tank ceiling tie north to back wall', x0: 0.63, x1: 1.72, y0: 6.48, y1: 6.9, z0: -3.35, z1: -0.9 },
  // NO tank around the Live Calendar + tour map (Mike): east runs stop
  // cleanly north (z<=1.75) and south (z>=5.62) of their wall; clean
  // see-through tiger epoxy wall panel behind them is in buildArchitecture.
  // East wall expansion wall-to-wall (back to front, x 5.28..5.62)
  { name: 'tank east wall upper run north of calendar', x0: 5.28, x1: 5.62, y0: 5.98, y1: 6.9, z0: -3.63, z1: 1.75 },
  { name: 'tank east wall lower run north of calendar', x0: 5.28, x1: 5.62, y0: 3.3, y1: 3.86, z0: -3.28, z1: 1.75 },
  // East wall middle panel (Mike: missing part of fishtank/wall Biggs room):
  // fills the bare-glass rectangle the VIP lounge used to mask
  { name: 'tank east wall middle panel Biggs room', x0: 5.28, x1: 5.62, y0: 3.86, y1: 5.98, z0: -3.28, z1: 1.7 },
  { name: 'tank east wall south panel over closet', x0: 5.28, x1: 5.62, y0: 3.3, y1: 6.02, z0: 5.62, z1: 7.66 },
  { name: 'tank north-east corner riser', x0: 5.28, x1: 5.62, y0: 3.62, y1: 6.62, z0: -3.63, z1: -3.28 },
  { name: 'tank east wall upper run south over closet', x0: 5.28, x1: 5.62, y0: 6.02, y1: 6.56, z0: 5.62, z1: 7.66 },
  // On over the closet wall to the doorway carved frame
  { name: 'tank ceiling over the closet wall', x0: 3.12, x1: 5.24, y0: 6.02, y1: 6.5, z0: 5.0, z1: 5.32 },
  { name: 'tank frame over the closet doorway', x0: 3.12, x1: 3.48, y0: 5.85, y1: 6.5, z0: 5.0, z1: 7.7 },
  { name: 'tank frame beside the closet doorway, near side', x0: 3.12, x1: 3.48, y0: 3.58, y1: 6.1, z0: 5.42, z1: 5.7 },
  { name: 'tank frame beside the closet doorway, far side', x0: 3.12, x1: 3.48, y0: 3.58, y1: 6.1, z0: 7.42, z1: 7.7 },
  // South front wall upper valance tank connecting west wall, closet doorway frame, and east wall
  { name: 'tank south front wall upper valance', x0: -0.8, x1: 5.62, y0: 6.05, y1: 6.56, z0: 7.34, z1: 7.66 },
  // Under-floor tank run expanded wall-to-wall BOTH sides underfoot through the see-through epoxy floor
  { name: 'tank under the floor at the stair foot', x0: 0.7, x1: 1.72, y0: 3.16, y1: 3.9, z0: 3.0, z1: 3.9 },
  { name: 'tank in the floor, stops short of calendar wall', x0: -0.8, x1: 5.24, y0: 3.16, y1: 3.55, z0: 2.6, z1: 4.4 },
  // Left / west wall of the staircase expanded wall-to-wall (back to front):
  // x0 = -0.78 on north arm stays clear of museum video screens at x = -0.85;
  // LANDING_WAY (z < -2.50) stays open below y = 5.76; LANDING_DOORWAY (z 3.1..5.0) stays open below y = 5.90
  { name: 'tank west wall north arm', x0: -0.78, x1: -0.56, y0: 3.62, y1: 6.6, z0: -2.5, z1: 0.98 },
  { name: 'tank west wall lintel over landing way', x0: -0.8, x1: -0.56, y0: 5.76, y1: 6.62, z0: -3.63, z1: -2.46 },
  { name: 'tank west wall lintel over landing doorway', x0: -0.8, x1: -0.56, y0: 5.9, y1: 6.62, z0: 2.98, z1: 5.06 },
  { name: 'tank west wall south panel', x0: -0.8, x1: -0.56, y0: 3.62, y1: 6.62, z0: 5.0, z1: 7.66 },
  // Museum wall aquarium connected directly into the 360° staircase tank via overhead & under-glass-floor channels
  { name: 'museum wall aquarium', x0: -3.68, x1: -3.3, y0: 3.6, y1: 6.58, z0: 4.68, z1: 5.88 },
  { name: 'tank ceiling channel to museum aquarium', x0: -3.68, x1: -0.56, y0: 6.22, y1: 6.58, z0: 4.85, z1: 5.65 },
  { name: 'tank under-floor channel to museum aquarium', x0: -3.68, x1: -0.56, y0: 3.16, y1: 3.52, z0: 4.85, z1: 5.65 },
  // Flush floor-through & under-doorway ties joining the under-glass-floor museum channel
  // continuously to the museum wall aquarium, west wall south panel, and main floor run
  { name: 'tank museum aquarium floor tie', x0: -3.68, x1: -3.3, y0: 3.36, y1: 3.82, z0: 4.85, z1: 5.65 },
  { name: 'tank west wall south floor tie', x0: -0.8, x1: -0.56, y0: 3.36, y1: 3.72, z0: 5.0, z1: 5.65 },
  { name: 'tank under-floor tie under landing doorway', x0: -0.8, x1: -0.56, y0: 3.16, y1: 3.52, z0: 4.3, z1: 4.95 },
];

/**
 * Tank walls flanking BOTH sides of the roof staircase as Biggs goes up,
 * extended upward to meet STAIR_CEILING cleanly (no vertical gap!), plus the
 * tank filling UNDER the staircase. Stair width between inner faces
 * (x -0.56..0.56) and headroom (>= 2.12m) are unchanged, so Biggs and the
 * camera pass cleanly through a true 360° glass fish-tank tunnel.
 */
export const roofStairY = (z: number) => 3.6 + ((3.0 - z) / (3.0 - 0.95)) * (7.18 - 3.6);
export const STAIR_TANK_WALLS = [
  { name: 'tank wall left of the stairs', x0: -0.8, x1: -0.56 },
  { name: 'tank wall right of the stairs', x0: 0.56, x1: 0.82 },
];
export const UNDER_STAIRS = { x0: -0.68, x1: 0.7, z0: 0.92, z1: 3.02, y0: 3.6 };
/** The sloped ceiling slab over the climb, following the stair slope
 * overhead: bottom edge on the straw canopy top (stair + 2.12), 0.38
 * thick, spanning full width across both stair tank walls. */
export const STAIR_CEILING = { x0: -0.8, x1: 0.82, z0: 1.55, z1: 3.75, thick: 0.38 };
const stairCeilingBottom = (z: number) => Math.min(Math.max(roofStairY(z), 3.6) + 2.12, 7.08); // cap: meets stair wall tops, no floating gap
const stairWallBottom = (z: number) => roofStairY(z) - 0.35;
const stairWallTop = (z: number) => Math.min(stairCeilingBottom(z) + 0.08, 7.08);
/** z where stairCeilingBottom(z) + 0.08 meets the roof cap 7.08 */
const STAIR_WALL_TOP_FLAT_Z = 3.0 - ((7.08 - 0.08 - 2.12 - 3.6) / (7.18 - 3.6)) * (3.0 - 0.95);

/** Is a point inside the raw union of all tank volumes, expanded by `eps` (>= 0)? */
function insideTankRaw(x: number, y: number, z: number, eps = 0): boolean {
  if (
    x >= AQUARIUM.x0 - eps &&
    x <= AQUARIUM.x1 + eps &&
    (insideAquarium(z, y, 0) ||
      (eps > 0 &&
        (insideAquarium(z + eps, y, 0) ||
          insideAquarium(z - eps, y, 0) ||
          insideAquarium(z, y + eps, 0) ||
          insideAquarium(z, y - eps, 0))))
  ) {
    return true;
  }
  for (const b of TANK_RUNS) {
    if (x >= b.x0 - eps && x <= b.x1 + eps && y >= b.y0 - eps && y <= b.y1 + eps && z >= b.z0 - eps && z <= b.z1 + eps) return true;
  }
  for (const w of STAIR_TANK_WALLS) {
    if (x >= w.x0 - eps && x <= w.x1 + eps && z >= 0.92 - eps && z <= 3.02 + eps) {
      const cz = Math.max(0.92, Math.min(3.02, z));
      if (y >= stairWallBottom(cz) - eps && y <= stairWallTop(cz) + eps) return true;
    }
  }
  const u = UNDER_STAIRS;
  if (x >= u.x0 - eps && x <= u.x1 + eps && z >= u.z0 - eps && z <= u.z1 + eps) {
    const cz = Math.max(u.z0, Math.min(u.z1, z));
    if (y >= u.y0 - eps && y <= roofStairY(cz) - 0.08 + eps) return true;
  }
  const c = STAIR_CEILING;
  if (x >= c.x0 - eps && x <= c.x1 + eps && z >= c.z0 - eps && z <= c.z1 + eps) {
    const cz = Math.max(c.z0, Math.min(c.z1, z));
    const bottom = stairCeilingBottom(cz);
    if (y >= bottom - eps && y <= bottom + c.thick + eps) return true;
  }
  return false;
}

/** Is a point inside the ONE connected 360° tank — main staircase volume, any
 * carved run, stair walls, under-stairs, or stair ceiling slab — at least
 * `margin` clear of every outer glass wall (while passing freely through
 * internal junctions where connected runs overlap)? */
export function insideTank(x: number, y: number, z: number, margin = 0): boolean {
  if (margin <= 0) return insideTankRaw(x, y, z, -margin);
  if (!insideTankRaw(x, y, z, 0)) return false;
  const d = margin * 0.7071;
  return (
    insideTankRaw(x + margin, y, z, 0) &&
    insideTankRaw(x - margin, y, z, 0) &&
    insideTankRaw(x, y + margin, z, 0) &&
    insideTankRaw(x, y - margin, z, 0) &&
    insideTankRaw(x, y, z + margin, 0) &&
    insideTankRaw(x, y, z - margin, 0) &&
    insideTankRaw(x, y + d, z + d, 0) &&
    insideTankRaw(x, y + d, z - d, 0) &&
    insideTankRaw(x, y - d, z + d, 0) &&
    insideTankRaw(x, y - d, z - d, 0)
  );
}

const FISH = 74;
const BUBBLES = 76;
const FLAKES = 30;
/** How long a pinch of food lasts, in seconds */
const MEAL = 9;

export function buildAquarium(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'the one staircase fish tank, built into the wall and floor';
  // Nav solids for the tank are explicit in villaNav/cameraWalls (main
  // volume, riser, right-wall frame, doorway jambs, west wall, NE riser,
  // museum wall aquarium). The merged reef and ceiling/floor runs span the
  // whole 360° wrap — auto-blocking their AABBs would seal rooms and
  // doorways, so the group is nav-passable and only explicit solids block.
  group.userData.navPassable = true;
  const rand = seeded(717);
  const { x0, x1, y0, y1 } = AQUARIUM;
  const cx = (x0 + x1) / 2;

  // Luxury finish, frameless (Mike: no gold, no steel): clear polished
  // glass edges only, soft blue glow line, minimal tint so the fish and
  // reef stay crisp. Emissive/basic materials only — no new heavy lights.
  const polishedEdge = new THREE.MeshStandardMaterial({
    color: 0xbfe6f2,
    transparent: true,
    opacity: 0.38,
    roughness: 0.05,
    metalness: 0,
    depthWrite: false,
  });
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  /** A bar between two points, for the polished glass edge round the outline */
  const bar = (from: THREE.Vector3, to: THREE.Vector3, thick: number, mat: THREE.Material = polishedEdge) => {
    const dir = to.clone().sub(from);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(thick, dir.length(), thick), mat);
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };

  /**
   * Returns true if (x, y, z) lies inside ANY tank volume other than the
   * excluded one — used to suppress interior glass panes, seam bars, and
   * floor linings wherever runs meet each other, AQUARIUM, STAIR_TANK_WALLS,
   * UNDER_STAIRS, or STAIR_CEILING.
   */
  const inOtherVolume = (
    x: number,
    y: number,
    z: number,
    exclude: { run?: TankBox; stairWall?: number; kind?: 'aquarium' | 'under' | 'ceiling' } = {}
  ): boolean => {
    const eps = 0.015;
    if (
      exclude.kind !== 'aquarium' &&
      x >= AQUARIUM.x0 - eps &&
      x <= AQUARIUM.x1 + eps &&
      (insideAquarium(z, y, 0) ||
        insideAquarium(z + eps, y, 0) ||
        insideAquarium(z - eps, y, 0) ||
        insideAquarium(z, y + eps, 0) ||
        insideAquarium(z, y - eps, 0))
    ) {
      return true;
    }
    for (const o of TANK_RUNS) {
      if (o === exclude.run) continue;
      if (x >= o.x0 - eps && x <= o.x1 + eps && y >= o.y0 - eps && y <= o.y1 + eps && z >= o.z0 - eps && z <= o.z1 + eps) return true;
    }
    for (let wi = 0; wi < STAIR_TANK_WALLS.length; wi++) {
      if (wi === exclude.stairWall) continue;
      const w = STAIR_TANK_WALLS[wi];
      if (x >= w.x0 - eps && x <= w.x1 + eps && z >= 0.92 - eps && z <= 3.02 + eps) {
        const cz = Math.max(0.92, Math.min(3.02, z));
        if (y >= stairWallBottom(cz) - eps && y <= stairWallTop(cz) + eps) return true;
      }
    }
    if (exclude.kind !== 'under') {
      const u = UNDER_STAIRS;
      if (x >= u.x0 - eps && x <= u.x1 + eps && z >= u.z0 - eps && z <= u.z1 + eps) {
        const cz = Math.max(u.z0, Math.min(u.z1, z));
        if (y >= u.y0 - eps && y <= roofStairY(cz) - 0.08 + eps) return true;
      }
    }
    if (exclude.kind !== 'ceiling') {
      const c = STAIR_CEILING;
      if (x >= c.x0 - eps && x <= c.x1 + eps && z >= c.z0 - eps && z <= c.z1 + eps) {
        const cz = Math.max(c.z0, Math.min(c.z1, z));
        const bottom = stairCeilingBottom(cz);
        if (y >= bottom - eps && y <= bottom + c.thick + eps) return true;
      }
    }
    return false;
  };

  // ---------- the wall it's built into, flush round the outline ----------
  // The house wall design (see-through teal epoxy, tiger print) wraps the
  // tank as a frame band following every edge, proud of the glass on both
  // faces, so the tank reads as built into the wall, not hung on it. The
  // bottom band sinks into the loft floor, the top band into the roof slab.
  const wall = createEpoxyTigerWall();
  const centroid = new THREE.Vector2(1.5, 5.27);
  AQUARIUM_OUTLINE.forEach(([az, ay], i) => {
    const [bz, by] = AQUARIUM_OUTLINE[(i + 1) % AQUARIUM_OUTLINE.length];
    const mid = new THREE.Vector2((az + bz) / 2, (ay + by) / 2);
    const edge = new THREE.Vector2(bz - az, by - ay);
    const outward = new THREE.Vector2(edge.y, -edge.x).normalize();
    if (outward.dot(mid.clone().sub(centroid)) < 0) outward.negate();
    const at = mid.clone().add(outward.multiplyScalar(0.13));
    const panel = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 0.12, edge.length() + 0.26, 0.28), wall);
    panel.position.set(cx, at.y, at.x);
    panel.rotation.x = Math.atan2(bz - az, by - ay);
    panel.castShadow = panel.receiveShadow = true;
    panel.name = 'staircase tank wall surround, built-in';
    group.add(panel);
    // Frameless: a polished clear-glass edge on both faces along every
    // outline edge, with a slim soft-blue glow line just outside it.
    // No metal trim, no mullions, no posts.
    [x0, x1].forEach((x) => {
      const e = bar(new THREE.Vector3(x, ay, az), new THREE.Vector3(x, by, bz), 0.028);
      e.name = 'staircase tank polished frameless glass edge';
      e.renderOrder = 7;
      e.castShadow = false;
    });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x7fd4f2, transparent: true, opacity: 0.85 });
    [x0 - 0.02, x1 + 0.02].forEach((x) => {
      const glow = bar(new THREE.Vector3(x, ay, az), new THREE.Vector3(x, by, bz), 0.012, glowMat);
      glow.name = 'staircase tank soft blue glow edge, frameless';
      glow.castShadow = false;
    });
  });
  // Polished glass corner edges tying the two faces together
  AQUARIUM_OUTLINE.forEach(([z, y]) => {
    const corner = bar(new THREE.Vector3(x0, y, z), new THREE.Vector3(x1, y, z), 0.026);
    corner.name = 'staircase tank polished glass corner, frameless';
    corner.renderOrder = 7;
    corner.castShadow = false;
  });

  // ---------- inside the tank: teal epoxy swirl, NO tiger print ----------
  // The bed and the lining round the inside edges are the house epoxy pour
  // itself (createEpoxyFloorBacking: the same swirl as the floors/walls,
  // sampled offset and lit) — that material has no tiger stripes in it, so
  // the inside of the tank matches the house design without the print.
  const pour = createEpoxyFloorBacking(true);
  const bed = box(x1 - x0 - 0.03, 0.09, 3.95 - 1.9, pour, cx, y0 + 0.045, (1.9 + 3.95) / 2);
  bed.name = 'tank bed, teal epoxy swirl, no tiger print';
  // Lining shelves up the diagonal and along the top segment's floor
  const diagBed = box(x1 - x0 - 0.03, 0.07, 2.6, pour, cx, 4.78, 1.28);
  diagBed.rotation.x = Math.atan2(0.62 - 1.87, 5.8 - 3.62);
  diagBed.name = 'tank diagonal lining, teal epoxy swirl, no tiger print';
  const topBed = box(x1 - x0 - 0.03, 0.08, 1.62, pour, cx, 5.84, -0.14);
  topBed.name = 'tank top lining, teal epoxy swirl, no tiger print';
  // Pale sand over the pour bed, like a reef floor
  const reef = new Joiner();
  reef.add(place(new THREE.BoxGeometry(x1 - x0 - 0.06, 0.035, 1.95), cx, y0 + 0.105, 2.95), tint(0xcbb98f));
  reef.add(place(new THREE.BoxGeometry(x1 - x0 - 0.06, 0.03, 1.5), cx, 5.9, -0.14), tint(0xcbb98f));

  // ---------- reef rockwork and coral through the whole volume ----------
  const rockTints = [0x3a2f3f, 0x2e3a4a, 0x4a3548, 0x27343e, 0x54404a, 0x31424a];
  const coralTints = [0xe8b13c, 0xf2a7bb, 0xd84a3a, 0x2fb3a3, 0x8b5fd6, 0xf2762e, 0xf0ead8, 0x3a7bd8, 0xe85d9e, 0x7ac74f];
  /** A random point inside the main staircase tank, clear of the glass */
  const insidePoint = (margin: number) => {
    for (let tries = 0; tries < 60; tries++) {
      const z = AQUARIUM.z0 + rand() * (AQUARIUM.z1 - AQUARIUM.z0);
      const y = y0 + rand() * (y1 - y0);
      if (insideAquarium(z, y, margin)) return { z, y };
    }
    return { z: 2.9, y: 4.3 };
  };
  for (let i = 0; i < 130; i++) {
    const { z, y } = insidePoint(0.16);
    const r = 0.08 + rand() * 0.16;
    const rock = new THREE.IcosahedronGeometry(r, 0);
    rock.scale(0.55, 0.8 + rand() * 0.5, 1);
    rock.rotateY(rand() * Math.PI);
    reef.add(place(rock, cx + (rand() - 0.5) * (x1 - x0 - 0.35), y, z), tint(rockTints[i % rockTints.length], 0.8 + rand() * 0.45));
  }
  [-1, 1].forEach((side) => {
    const faceX = cx + side * ((x1 - x0) / 2 - 0.13);
    for (let i = 0; i < 52; i++) {
      const { z, y } = insidePoint(0.2);
      const color = tint(coralTints[Math.floor(rand() * coralTints.length)], 0.85 + rand() * 0.4);
      const kind = i % 5;
      if (kind === 0) {
        const fan = new THREE.CircleGeometry(0.12 + rand() * 0.11, 9);
        fan.scale(1, 1.25, 1);
        fan.rotateY(Math.PI / 2 + (rand() - 0.5) * 0.5);
        reef.add(place(fan, faceX, y, z), color);
      } else if (kind === 1) {
        for (let b = 0; b < 5; b++) {
          const branch = new THREE.CylinderGeometry(0.008, 0.016, 0.16 + rand() * 0.14, 5);
          branch.translate(0, 0.09, 0);
          branch.rotateZ(side * (0.5 + rand() * 0.6));
          branch.rotateY(rand() * Math.PI * 2);
          reef.add(place(branch, faceX, y, z), color);
        }
      } else if (kind === 2) {
        const plate = new THREE.CylinderGeometry(0.1 + rand() * 0.09, 0.07, 0.025, 10);
        plate.rotateZ(side * (0.7 + rand() * 0.5));
        reef.add(place(plate, faceX, y, z), color);
      } else if (kind === 3) {
        const mound = new THREE.SphereGeometry(0.075, 9, 7);
        mound.scale(0.6, 1, 1);
        reef.add(place(mound, faceX, y, z), color);
        for (let t = 0; t < 7; t++) {
          const tentacle = new THREE.ConeGeometry(0.011, 0.09, 5);
          tentacle.translate(0, 0.045, 0);
          tentacle.rotateZ(side * (1.1 + rand() * 0.5));
          tentacle.rotateY((t / 7) * Math.PI * 2);
          reef.add(place(tentacle, faceX, y, z), color);
        }
      } else {
        for (let t = 0; t < 3; t++) {
          const tube = new THREE.CylinderGeometry(0.02, 0.028, 0.14 + rand() * 0.16, 7, 1, true);
          tube.rotateZ((rand() - 0.5) * 0.35);
          reef.add(place(tube, faceX, y + (rand() - 0.5) * 0.08, z + (rand() - 0.5) * 0.1), color);
        }
      }
    }
  });
  const reefMesh = new THREE.Mesh(
    reef.build(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide, emissive: 0x0d2f47, emissiveIntensity: 0.72 })
  );
  reefMesh.name = 'staircase tank reef and coral';
  group.add(reefMesh);

  // ---------- water and thin flat glass, both faces plus floor/top ----------
  const shape = new THREE.Shape(AQUARIUM_OUTLINE.map(([z, y]) => new THREE.Vector2(z, y)));
  const waterGeo = new THREE.ExtrudeGeometry(shape, { depth: x1 - x0 - 0.04, bevelEnabled: false });
  waterGeo.rotateY(-Math.PI / 2); // shape x -> world z, extrusion -> -x
  waterGeo.translate(x1 - 0.02, 0, 0);
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x2f9db4, transparent: true, opacity: 0.07, roughness: 0.12, depthWrite: false });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.name = 'staircase tank water, one volume';
  water.renderOrder = 4;
  water.raycast = () => {};
  group.add(water);
  // Clear frameless glass, tinted to match the teal epoxy floor/wall
  // design so the tank blends seamlessly into the wall and floor it's
  // built into — minimal tint, fish and reef stay crisp, no tiger print
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xa9dde0,
    transparent: true,
    opacity: 0.05,
    roughness: 0.02,
    metalness: 0.1,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  [x0 + 0.005, x1 - 0.005].forEach((x) => {
    const paneGeo = new THREE.ShapeGeometry(shape);
    paneGeo.rotateY(-Math.PI / 2);
    paneGeo.translate(x, 0, 0);
    const pane = new THREE.Mesh(paneGeo, glassMat);
    pane.name = 'staircase tank thin flat glass face';
    pane.renderOrder = 7;
    pane.raycast = () => {};
    group.add(pane);
  });
  // Glass in the floor under the low segment and in the roof over the top
  // segment, flush with the floor/roof glass sections cut round them in
  // buildArchitecture: the showroom sees up through the floor, the rooftop
  // sees down through the deck, same one tank.
  const floorGlass = box(x1 - x0, 0.03, 3.92 - 1.92, glassMat, cx, y0 - 0.005, (1.92 + 3.92) / 2);
  floorGlass.name = 'tank glass in the loft floor, over the showroom';
  floorGlass.renderOrder = 7;
  floorGlass.castShadow = floorGlass.receiveShadow = false;
  const roofGlass = box(x1 - x0, 0.03, 1.68 + 0.92, glassMat, cx, y1 + 0.005, (1.68 - 0.92) / 2);
  roofGlass.name = 'tank glass in the roof floor, under the rooftop';
  roofGlass.renderOrder = 7;
  roofGlass.castShadow = roofGlass.receiveShadow = false;
  // No mullions: the big faces are single clear frameless panes
  // Light bars along the low and top segments, blue spill both sides (keep 2 PointLights total)
  const lightBar = (z: number, y: number, long: number) => {
    const barMesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 - 0.3, 0.025, long), new THREE.MeshBasicMaterial({ color: 0xbfeaff }));
    barMesh.position.set(cx, y, z);
    group.add(barMesh);
  };
  lightBar(3.35, 4.9, 1.1);
  lightBar(0.35, y1 - 0.06, 2.4);
  const spill = new THREE.PointLight(0x2fa8d8, 3.2, 7, 1.7);
  spill.position.set(x0 - 0.4, 5.25, 1.6);
  group.add(spill);
  const spillEast = new THREE.PointLight(0x2fa8d8, 1.8, 5.5, 1.8);
  spillEast.position.set(x1 + 0.4, 5.25, 1.6);
  group.add(spillEast);

  // ---------- the 360° wall-to-wall carved runs ----------
  // Same one tank, same frameless clear teal glass and pour lining (no
  // tiger inside, no gold, no steel). Water volume per run, single-face
  // glass sheets on the room faces (never a transparent box), polished
  // edges and the soft blue glow line round each run. All doorways and
  // the calendar/tour map wall stays completely tank-free.
  const glowMatRun = new THREE.MeshBasicMaterial({ color: 0x7fd4f2, transparent: true, opacity: 0.8 });
  const sheet = (w: number, h: number, x: number, y: number, z: number, rotY: number, rotX = 0) => {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat);
    pane.position.set(x, y, z);
    pane.rotation.set(rotX, rotY, 0);
    pane.renderOrder = 7;
    pane.raycast = () => {};
    group.add(pane);
    return pane;
  };
  TANK_RUNS.forEach((b) => {
    const w = b.x1 - b.x0;
    const h = b.y1 - b.y0;
    const d = b.z1 - b.z0;
    const mx = (b.x0 + b.x1) / 2;
    const my = (b.y0 + b.y1) / 2;
    const mz = (b.z0 + b.z1) / 2;
    const joined = (x: number, y: number, z: number) => inOtherVolume(x, y, z, { run: b });
    const vol = box(w - 0.02, h - 0.02, d - 0.02, waterMat, mx, my, mz);
    vol.name = `${b.name}, one tank water`;
    vol.renderOrder = 4;
    vol.castShadow = vol.receiveShadow = false;
    vol.raycast = () => {};
    // Pour lining on the floor of solid-bottom runs (teal swirl, no tiger print);
    // skip vertical water junctions and wide overhead see-through ceiling slabs
    // so looking up from the loft/museum sees fish swimming clearly overhead.
    const isOverheadClearCeiling = b.y0 >= 6.0 && w > 0.45 && d > 0.45;
    if (!joined(mx, b.y0, mz) && !isOverheadClearCeiling) {
      const lining = box(w - 0.03, 0.035, d - 0.03, pour, mx, b.y0 + 0.02, mz);
      lining.name = `${b.name} lining, teal epoxy swirl, no tiger print`;
      lining.castShadow = false;
    }
    // Glass sheets on the room faces only: a face whose centre sits inside
    // another run, AQUARIUM, STAIR_TANK_WALLS, UNDER_STAIRS, or STAIR_CEILING
    // is a junction, not a wall — no pane there, so sections join seamlessly
    // Draw a pane unless the WHOLE face is a junction (9-point sample):
    // centre-only test dropped mostly-exposed faces = missing tank parts
    const faceJoined = (pts: [number, number, number][]) => pts.every(([x, y, z]) => joined(x, y, z));
    const grid = (f: (a: number, c: number) => [number, number, number]) =>
      [0.08, 0.5, 0.92].flatMap((a) => [0.08, 0.5, 0.92].map((c) => f(a, c)));
    if (!faceJoined(grid((a, c) => [b.x0, b.y0 + h * a, b.z0 + d * c]))) sheet(d, h, b.x0 + 0.004, my, mz, -Math.PI / 2).name = `${b.name} glass`;
    if (!faceJoined(grid((a, c) => [b.x1, b.y0 + h * a, b.z0 + d * c]))) sheet(d, h, b.x1 - 0.004, my, mz, Math.PI / 2).name = `${b.name} glass`;
    if (!faceJoined(grid((a, c) => [b.x0 + w * a, b.y0 + h * c, b.z0]))) sheet(w, h, mx, my, b.z0 + 0.004, Math.PI).name = `${b.name} glass`;
    if (!faceJoined(grid((a, c) => [b.x0 + w * a, b.y0 + h * c, b.z1]))) sheet(w, h, mx, my, b.z1 - 0.004, 0).name = `${b.name} glass`;
    if (!faceJoined(grid((a, c) => [b.x0 + w * a, b.y0, b.z0 + d * c]))) sheet(w, d, mx, b.y0 + 0.004, mz, 0, Math.PI / 2).name = `${b.name} glass underside`;
    if (!faceJoined(grid((a, c) => [b.x0 + w * a, b.y1, b.z0 + d * c]))) sheet(w, d, mx, b.y1 - 0.004, mz, 0, -Math.PI / 2).name = `${b.name} glass top`;
    // Polished frameless edges + soft blue glow line round the room-facing rim
    const corners: THREE.Vector3[] = [];
    [b.x0, b.x1].forEach((x) => [b.y0, b.y1].forEach((y) => [b.z0, b.z1].forEach((z) => corners.push(new THREE.Vector3(x, y, z)))));
    const edgePairs: [number, number][] = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    edgePairs.forEach(([a, c]) => {
      const mid = corners[a].clone().add(corners[c]).multiplyScalar(0.5);
      if (joined(mid.x, mid.y, mid.z)) return; // junction edge: no seam bar across the join
      const e = bar(corners[a], corners[c], 0.02);
      e.name = `${b.name} polished frameless glass edge`;
      e.renderOrder = 7;
      e.castShadow = false;
    });
    // Glow accent along the long room-facing bottom rim (skipped if buried in a join)
    if (w > d) {
      const gz = !joined(mx, b.y0, b.z1) && b.z1 < 7.4 ? b.z1 + 0.015 : b.z0 - 0.015;
      if (!joined(mx, b.y0, gz)) {
        const glow = bar(new THREE.Vector3(b.x0, b.y0, gz), new THREE.Vector3(b.x1, b.y0, gz), 0.01, glowMatRun);
        glow.name = `${b.name} soft blue glow edge, frameless`;
        glow.castShadow = false;
      }
    } else {
      const gx = b.x1 <= -0.5 && !joined(b.x1, b.y0, mz) ? b.x1 + 0.015 : b.x0 - 0.015;
      if (!joined(gx, b.y0, mz)) {
        const glow = bar(new THREE.Vector3(gx, b.y0, b.z0), new THREE.Vector3(gx, b.y0, b.z1), 0.01, glowMatRun);
        glow.name = `${b.name} soft blue glow edge, frameless`;
        glow.castShadow = false;
      }
    }
  });

  // The sloped ceiling slab over the climb: full-width extruded water volume
  // spanning from left stair wall (-0.80) to right stair wall (0.82), with
  // kink-accurate glass sheets and polished edges following the slope at z = 3.0.
  {
    const c = STAIR_CEILING;
    const joinedCeil = (x: number, y: number, z: number) => inOtherVolume(x, y, z, { kind: 'ceiling' });
    const ceilOutline: [number, number][] = [
      [c.z1, stairCeilingBottom(c.z1)],
      [3.0, stairCeilingBottom(3.0)],
      [c.z0, stairCeilingBottom(c.z0)],
      [c.z0, stairCeilingBottom(c.z0) + c.thick],
      [3.0, stairCeilingBottom(3.0) + c.thick],
      [c.z1, stairCeilingBottom(c.z1) + c.thick],
    ];
    const ceilShape = new THREE.Shape(ceilOutline.map(([z, y]) => new THREE.Vector2(z, y)));
    const ceilVolGeo = new THREE.ExtrudeGeometry(ceilShape, { depth: c.x1 - c.x0 - 0.02, bevelEnabled: false });
    ceilVolGeo.rotateY(-Math.PI / 2);
    ceilVolGeo.translate(c.x1 - 0.01, 0, 0);
    const ceilVol = new THREE.Mesh(ceilVolGeo, waterMat);
    ceilVol.name = 'tank ceiling water over the stairs, one tank';
    ceilVol.renderOrder = 4;
    ceilVol.raycast = () => {};
    group.add(ceilVol);

    const zKnots = [c.z0, 1.85, STAIR_WALL_TOP_FLAT_Z, 2.65, 3.0, 3.38, c.z1];
    const slabStrip = (yOff: number, name: string) => {
      const pos: number[] = [];
      const idx: number[] = [];
      for (let j = 0; j < zKnots.length; j++) {
        const z = zKnots[j];
        const y = stairCeilingBottom(z) + yOff;
        pos.push(c.x0, y, z, c.x1, y, z);
      }
      for (let j = 0; j < zKnots.length - 1; j++) {
        const k = j * 2;
        idx.push(k, k + 2, k + 1, k + 2, k + 3, k + 1);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, glassMat);
      mesh.name = name;
      mesh.renderOrder = 7;
      mesh.raycast = () => {};
      group.add(mesh);
    };
    slabStrip(0.01, 'tank ceiling glass over the stairs, frameless');
    slabStrip(c.thick - 0.01, 'tank ceiling glass over the stairs, frameless');
    [c.x0 + 0.004, c.x1 - 0.004].forEach((x) => {
      const sideGeo = new THREE.ShapeGeometry(ceilShape);
      sideGeo.rotateY(-Math.PI / 2);
      sideGeo.translate(x, 0, 0);
      const side = new THREE.Mesh(sideGeo, glassMat);
      side.name = 'tank ceiling side glass over the stairs, frameless';
      side.renderOrder = 7;
      side.raycast = () => {};
      group.add(side);
    });
    // Kink-accurate polished frameless edges along both slope segments (c.z0 -> 3.0 -> c.z1)
    [c.x0, c.x1].forEach((x) => {
      [0, c.thick].forEach((off) => {
        const segs: [number, number][] = [[c.z0, 3.0], [3.0, c.z1]];
        segs.forEach(([za, zb]) => {
          const pa = new THREE.Vector3(x, stairCeilingBottom(za) + off, za);
          const pb = new THREE.Vector3(x, stairCeilingBottom(zb) + off, zb);
          const mid = pa.clone().add(pb).multiplyScalar(0.5);
          if (joinedCeil(mid.x, mid.y, mid.z)) return;
          const e = bar(pa, pb, 0.02);
          e.name = 'tank ceiling polished frameless glass edge over the stairs';
          e.renderOrder = 7;
          e.castShadow = false;
        });
      });
    });
    [c.z0, c.z1].forEach((z) => {
      [0, c.thick].forEach((off) => {
        const pa = new THREE.Vector3(c.x0, stairCeilingBottom(z) + off, z);
        const pb = new THREE.Vector3(c.x1, stairCeilingBottom(z) + off, z);
        const mid = pa.clone().add(pb).multiplyScalar(0.5);
        if (joinedCeil(mid.x, mid.y, mid.z)) return;
        const e = bar(pa, pb, 0.02);
        e.name = 'tank ceiling polished frameless glass edge over the stairs';
        e.renderOrder = 7;
        e.castShadow = false;
      });
    });
  }

  // Reef rockwork & coral across all 360° runs (one merged mesh)
  const runReef = new Joiner();
  TANK_RUNS.forEach((b, bi) => {
    const w = b.x1 - b.x0;
    const h = b.y1 - b.y0;
    const d = b.z1 - b.z0;
    const minDim = Math.min(w, h, d);
    const padX = Math.min(0.09, w * 0.34);
    const padZ = Math.min(0.09, d * 0.34);
    const n = Math.max(3, Math.round((w + d) * 3.5));
    for (let i = 0; i < n; i++) {
      const r = Math.min(0.045 + rand() * 0.065, minDim * 0.3);
      const rock = new THREE.IcosahedronGeometry(r, 0);
      rock.scale(0.7, 0.8, 1);
      runReef.add(
        place(
          rock,
          b.x0 + padX + rand() * Math.max(0.01, w - padX * 2),
          b.y0 + 0.06 + rand() * Math.max(0.01, Math.min(0.3, h - 0.14)),
          b.z0 + padZ + rand() * Math.max(0.01, d - padZ * 2)
        ),
        tint(coralTints[(bi + i) % coralTints.length], 0.85 + rand() * 0.4)
      );
    }
  });
  const runReefMesh = new THREE.Mesh(
    runReef.build(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide, emissive: 0x0d2f47, emissiveIntensity: 0.72 })
  );
  runReefMesh.name = 'tank 360 wall-to-wall reef and coral';
  group.add(runReefMesh);

  // ---------- tank walls both sides of the stairs + under the stairs ----------
  // Full-height sloped water prisms meeting STAIR_CEILING cleanly (no vertical
  // gap!): shape in the z-y plane extruded across x, single glass sheets on
  // both faces, polished frameless edges (junction bars suppressed), pour
  // lining along the bottom, reef inside. No gold, no steel, no tiger print.
  const prism = (
    outline: [number, number][],
    x0p: number,
    x1p: number,
    name: string,
    exclude: { stairWall?: number; kind?: 'under' }
  ) => {
    const joinedPrism = (x: number, y: number, z: number) => inOtherVolume(x, y, z, exclude);
    const pShape = new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(z, y)));
    const volGeo = new THREE.ExtrudeGeometry(pShape, { depth: x1p - x0p - 0.02, bevelEnabled: false });
    volGeo.rotateY(-Math.PI / 2);
    volGeo.translate(x1p - 0.01, 0, 0);
    const vol = new THREE.Mesh(volGeo, waterMat);
    vol.name = `${name}, one tank water`;
    vol.renderOrder = 4;
    vol.raycast = () => {};
    group.add(vol);
    [x0p + 0.004, x1p - 0.004].forEach((x) => {
      const paneGeo = new THREE.ShapeGeometry(pShape);
      paneGeo.rotateY(-Math.PI / 2);
      paneGeo.translate(x, 0, 0);
      const pane = new THREE.Mesh(paneGeo, glassMat);
      pane.name = `${name} glass`;
      pane.renderOrder = 7;
      pane.raycast = () => {};
      group.add(pane);
    });
    outline.forEach(([az, ay], i) => {
      const [bz, by] = outline[(i + 1) % outline.length];
      [x0p, x1p].forEach((x) => {
        const pa = new THREE.Vector3(x, ay, az);
        const pb = new THREE.Vector3(x, by, bz);
        const mid = pa.clone().add(pb).multiplyScalar(0.5);
        if (joinedPrism(mid.x, mid.y, mid.z)) return;
        const e = bar(pa, pb, 0.02);
        e.name = `${name} polished frameless glass edge`;
        e.renderOrder = 7;
        e.castShadow = false;
      });
    });
    const glowA = new THREE.Vector3((x0p + x1p) / 2, outline[2][1], outline[2][0]);
    const glowB = new THREE.Vector3((x0p + x1p) / 2, outline[3][1], outline[3][0]);
    if (!joinedPrism((glowA.x + glowB.x) / 2, (glowA.y + glowB.y) / 2, (glowA.z + glowB.z) / 2)) {
      const glow = bar(glowA, glowB, 0.012, glowMatRun);
      glow.name = `${name} soft blue glow edge, frameless`;
      glow.castShadow = false;
    }
  };
  const wallOutline: [number, number][] = [
    [3.02, stairWallBottom(3.02)],
    [3.02, stairWallTop(3.02)],
    [3.0, stairWallTop(3.0)],
    [STAIR_WALL_TOP_FLAT_Z, 7.08],
    [0.92, 7.08],
    [0.92, stairWallBottom(0.92)],
  ];
  STAIR_TANK_WALLS.forEach((w, wi) => prism(wallOutline, w.x0, w.x1, w.name, { stairWall: wi }));
  prism(
    [
      [UNDER_STAIRS.z1, UNDER_STAIRS.y0],
      [UNDER_STAIRS.z1, roofStairY(UNDER_STAIRS.z1) - 0.08],
      [UNDER_STAIRS.z0, roofStairY(UNDER_STAIRS.z0) - 0.08],
      [UNDER_STAIRS.z0, UNDER_STAIRS.y0],
    ],
    UNDER_STAIRS.x0,
    UNDER_STAIRS.x1,
    'tank under the staircase',
    { kind: 'under' }
  );
  // Pour lining on the loft floor under the stairs, teal swirl, no tiger
  const underLining = box(
    UNDER_STAIRS.x1 - UNDER_STAIRS.x0 - 0.03,
    0.035,
    UNDER_STAIRS.z1 - UNDER_STAIRS.z0 - 0.03,
    pour,
    (UNDER_STAIRS.x0 + UNDER_STAIRS.x1) / 2,
    UNDER_STAIRS.y0 + 0.02,
    (UNDER_STAIRS.z0 + UNDER_STAIRS.z1) / 2
  );
  underLining.name = 'tank under the staircase lining, teal epoxy swirl, no tiger print';
  underLining.castShadow = false;
  // Reef in the side walls and under the stairs, same coral as the tank
  const stairReef = new Joiner();
  for (let i = 0; i < 84; i++) {
    const z = 1.05 + rand() * 1.85;
    const under = i % 2 === 0;
    const y = under
      ? UNDER_STAIRS.y0 + 0.08 + rand() * Math.max(0.05, roofStairY(z) - UNDER_STAIRS.y0 - 0.35)
      : stairWallBottom(z) + 0.1 + rand() * Math.max(0.05, stairWallTop(z) - stairWallBottom(z) - 0.25);
    const x = under
      ? UNDER_STAIRS.x0 + 0.1 + rand() * (UNDER_STAIRS.x1 - UNDER_STAIRS.x0 - 0.2)
      : STAIR_TANK_WALLS[i % 2].x0 + 0.07 + rand() * 0.12;
    const rock = new THREE.IcosahedronGeometry(0.04 + rand() * 0.06, 0);
    rock.scale(0.7, 0.85, 1);
    stairReef.add(place(rock, x, y, z), tint(coralTints[i % coralTints.length], 0.85 + rand() * 0.4));
  }
  const stairReefMesh = new THREE.Mesh(
    stairReef.build(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide, emissive: 0x0d2f47, emissiveIntensity: 0.72 })
  );
  stairReefMesh.name = 'tank stair walls and under-stair reef and coral';
  group.add(stairReefMesh);

  // ---------- the dry glass straw over the climb ----------
  // Thin flat frameless glass sides and top following the slope, polished
  // glow edges at foot and head. Inner width clears the stair corridor.
  const TUN = { xWest: -0.52, xEast: 0.54, h: 2.0, zFoot: 3.18, zHead: 1.85 };
  const stairY = (z: number) => 3.6 + ((3.0 - z) / (3.0 - 0.95)) * (7.18 - 3.6);
  const topY = (z: number) => Math.max(stairY(z), 3.6) + 0.12 + TUN.h;
  const botY = (z: number) => Math.max(3.58, stairY(z) - 0.18);
  const quadStrip = (a: (z: number) => THREE.Vector3, b: (z: number) => THREE.Vector3) => {
    const segs = 14;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j <= segs; j++) {
      const z = TUN.zHead + ((TUN.zFoot - TUN.zHead) * j) / segs;
      const pa = a(z);
      const pb = b(z);
      pos.push(pa.x, pa.y, pa.z, pb.x, pb.y, pb.z);
    }
    for (let j = 0; j < segs; j++) {
      const k = j * 2;
      idx.push(k, k + 2, k + 1, k + 2, k + 3, k + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, glassMat);
    mesh.name = 'dry glass straw canopy over the steps';
    mesh.renderOrder = 7;
    mesh.raycast = () => {};
    group.add(mesh);
  };
  [TUN.xWest, TUN.xEast].forEach((x) =>
    quadStrip(
      (z) => new THREE.Vector3(x, botY(z), z),
      (z) => new THREE.Vector3(x, topY(z), z)
    )
  );
  quadStrip(
    (z) => new THREE.Vector3(TUN.xWest, topY(z), z),
    (z) => new THREE.Vector3(TUN.xEast, topY(z), z)
  );
  const strawGlow = new THREE.MeshBasicMaterial({ color: 0x7fd4f2, transparent: true, opacity: 0.8 });
  [TUN.xWest, TUN.xEast].forEach((x) => {
    bar(new THREE.Vector3(x, topY(TUN.zFoot), TUN.zFoot), new THREE.Vector3(x, topY(TUN.zHead), TUN.zHead), 0.02, strawGlow).castShadow = false;
    bar(new THREE.Vector3(x, botY(TUN.zFoot), TUN.zFoot), new THREE.Vector3(x, botY(TUN.zHead), TUN.zHead), 0.02, strawGlow).castShadow = false;
  });
  [TUN.zFoot, TUN.zHead].forEach((z) => {
    [TUN.xWest, TUN.xEast].forEach((x) =>
      bar(new THREE.Vector3(x, botY(z), z), new THREE.Vector3(x, topY(z), z), 0.022, strawGlow).castShadow = false
    );
    bar(new THREE.Vector3(TUN.xWest, topY(z), z), new THREE.Vector3(TUN.xEast, topY(z), z), 0.022, strawGlow).castShadow = false;
  });

  // ---------- fish: one instanced mesh, the WHOLE 360° connected tank ----------
  const fishBody = new Joiner();
  const bodyGeo = new THREE.SphereGeometry(0.045, 10, 8);
  bodyGeo.scale(0.45, 0.85, 1.9);
  fishBody.add(bodyGeo, tint(0xffffff));
  const tailGeo = new THREE.ConeGeometry(0.045, 0.07, 6);
  tailGeo.scale(0.18, 1, 1);
  tailGeo.rotateX(-Math.PI / 2);
  tailGeo.translate(0, 0, -0.11);
  fishBody.add(tailGeo, tint(0xffffff, 0.82));
  const finGeo = new THREE.ConeGeometry(0.03, 0.05, 5);
  finGeo.scale(0.16, 1, 1);
  finGeo.translate(0, 0.055, -0.01);
  fishBody.add(finGeo, tint(0xffffff, 0.9));
  const fishMesh = new THREE.InstancedMesh(
    fishBody.build(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, emissive: 0x16293a, emissiveIntensity: 0.85 }),
    FISH
  );
  fishMesh.name = 'staircase tank fish, whole 360 wall-to-wall perimeter';
  fishMesh.frustumCulled = false;
  const fishTints = [0xffd23c, 0x2a6fe8, 0xff7a1a, 0x9b4de8, 0x2fd4c4, 0xff6fa5, 0xf2f2f2, 0x3ce86a];
  // Unified 360° waypoint circuit in topological swim order across EVERY run:
  // main staircase volume -> north ceiling tie -> north back wall -> NE riser
  // -> east wall north runs (stopping before calendar/map wall, no tank round
  // them) -> back north -> ceiling/west/south valance -> east wall south of
  // tour map -> closet doorway frame -> west wall
  // south panel -> museum overhead ceiling channel -> museum wall aquarium ->
  // museum under-glass-floor channel -> under-floor wall-to-wall run -> stair
  // foot & overhead ceiling wall-to-wall run -> landing doorway lintel ->
  // sloped stair ceiling -> left stair tank wall -> under-stairs -> west wall
  // north arm & landing way lintel -> north back wall -> right stair wall ->
  // back into main staircase volume. Every zone passes insideTank(..., 0.05).
  // Zone = [x0, x1, y0, y1, z0, z1]
  const ZONES: [number, number, number, number, number, number][] = [
    [0.78, 1.57, 6.0, 6.72, -0.75, 1.45], // 0: main staircase top segment
    [0.78, 1.57, 6.56, 6.82, -3.2, -1.05], // 1: ceiling tie north to back wall
    [1.4, 3.6, 6.58, 6.82, -3.55, -3.36], // 2: north back wall upper bridge, center-east
    [4.4, 5.52, 6.58, 6.82, -3.55, -3.36], // 3: north back wall upper bridge, NE corner
    [5.36, 5.54, 5.3, 6.45, -3.55, -3.36], // 4: NE corner riser, upper
    [5.36, 5.54, 3.85, 5.1, -3.55, -3.36], // 5: NE corner riser, lower
    [5.36, 5.54, 3.42, 3.76, -1.4, 0.85], // 6: east wall lower baseboard north of calendar
    [5.36, 5.54, 4.2, 5.75, 0.2, 1.55], // 7: east wall middle panel, north of calendar
    [5.36, 5.54, 6.08, 6.52, 0.2, 1.6], // 8: east wall upper run, stops before calendar wall
    [5.36, 5.54, 6.08, 6.52, -2.4, -0.3], // 9: back north along east upper run (no tank round calendar)
    [5.36, 5.54, 5.3, 6.45, -3.55, -3.36], // 10: back up NE corner riser
    [1.4, 3.6, 6.58, 6.82, -3.55, -3.36], // 11: north back wall bridge back west
    [0.78, 1.57, 6.56, 6.82, -3.2, -1.05], // 12: ceiling tie south back into main tank
    [1.75, 2.55, 6.52, 6.8, 1.0, 3.3], // 13: ceiling arm east
    [2.6, 5.1, 6.52, 6.8, 3.0, 4.0], // 14: overhead ceiling run, east half (stops short of calendar wall)
    [-0.65, 1.6, 6.52, 6.8, 3.0, 4.0], // 15: overhead ceiling run, west half
    [-0.72, -0.64, 6.0, 6.52, 3.2, 4.85], // 16: lintel over LANDING_DOORWAY
    [-0.72, -0.64, 5.4, 6.35, 5.4, 7.2], // 17: west wall south panel, upper
    [0.5, 3.0, 6.14, 6.46, 7.42, 7.58], // 18: south front valance, west-mid
    [3.55, 5.1, 6.14, 6.46, 7.42, 7.58], // 19: south front valance, east-mid
    [5.36, 5.54, 6.14, 6.46, 7.42, 7.58], // 20: SE corner into east wall south runs
    [5.36, 5.54, 6.12, 6.46, 5.75, 7.2], // 21: east wall upper run south of tour map
    [5.36, 5.54, 3.85, 5.75, 5.85, 7.4], // 22: east wall south panel over closet, down
    [5.36, 5.54, 6.12, 6.46, 5.75, 7.2], // 23: back up east wall south panel
    [3.55, 5.1, 6.14, 6.46, 7.42, 7.58], // 24: south front valance back west
    [3.2, 3.4, 4.0, 5.45, 7.5, 7.62], // 25: closet doorway frame, far side
    [3.2, 3.4, 5.96, 6.4, 5.85, 7.2], // 26: closet doorway frame, top beam
    [3.2, 3.4, 4.0, 5.45, 5.5, 5.62], // 27: closet doorway frame, near side
    [3.4, 4.95, 6.12, 6.42, 5.08, 5.24], // 28: ceiling over closet wall (stops short of calendar wall)
    [3.2, 3.4, 5.96, 6.4, 5.3, 7.35], // 29: back along closet doorway top
    [0.5, 3.0, 6.14, 6.46, 7.42, 7.58], // 30: south front valance back west
    [-0.72, -0.64, 6.14, 6.46, 7.42, 7.58], // 31: SW corner into west wall south panel
    [-0.72, -0.64, 4.1, 5.95, 5.4, 7.2], // 32: west wall south panel
    [-0.72, -0.64, 6.3, 6.5, 5.08, 5.57], // 33: west wall south panel -> museum ceiling channel
    [-2.1, -0.85, 6.3, 6.5, 4.95, 5.55], // 34: museum overhead ceiling channel, east half
    [-3.56, -2.3, 6.3, 6.5, 4.95, 5.55], // 35: museum overhead ceiling channel, west half
    [-3.58, -3.4, 5.55, 6.3, 4.85, 5.72], // 36: museum wall aquarium, upper
    [-3.58, -3.4, 4.45, 5.45, 5.1, 5.75], // 37: museum wall aquarium, mid
    [-3.58, -3.4, 3.85, 4.55, 4.92, 5.58], // 38: museum wall aquarium, lower
    [-3.56, -2.3, 3.24, 3.44, 4.95, 5.55], // 39: museum under-glass-floor channel, west half
    [-2.1, -0.82, 3.24, 3.44, 4.95, 5.55], // 40: museum under-glass-floor channel, east half
    [-0.72, -0.64, 3.24, 3.44, 4.4, 4.85], // 41: under-floor tie beneath landing doorway
    [-0.65, 0.8, 3.24, 3.46, 2.85, 4.15], // 42: under-floor run, west end
    [1.6, 3.6, 3.24, 3.46, 2.85, 4.15], // 43: under-floor run, mid loft
    [4.1, 5.1, 3.24, 3.46, 2.85, 4.15], // 44: under-floor run, east end (stops short of calendar wall)
    [1.0, 2.6, 3.24, 3.46, 3.05, 3.85], // 45: under-floor run back to stair foot
    [0.78, 1.57, 3.85, 4.75, 2.55, 3.75], // 46: main staircase low segment at foot
    [0.38, 0.74, 5.4, 6.45, 3.63, 3.9], // 47: riser at stair foot
    [1.75, 2.55, 6.52, 6.8, 1.0, 3.3], // 48: ceiling arm east
    [-0.65, 1.6, 6.52, 6.8, 3.0, 4.0], // 49: overhead ceiling run, west half
    [-0.72, -0.64, 6.0, 6.52, 3.2, 4.85], // 50: lintel over LANDING_DOORWAY
    [-0.55, 0.55, 5.82, 6.0, 3.08, 3.62], // 51: sloped stair ceiling, foot flat
    [-0.55, 0.55, 6.46, 6.58, 2.62, 2.68], // 52: sloped stair ceiling, mid climb
    [-0.55, 0.55, 7.14, 7.24, 2.05, 2.11], // 53: capped stair ceiling slab
    [-0.72, -0.64, 5.2, 6.35, 2.0, 2.45], // 54: left stair tank wall, upper-mid
    [-0.72, -0.64, 3.95, 5.2, 2.55, 2.92], // 55: left stair tank wall, low
    [-0.45, 0.45, 3.8, 4.55, 2.15, 2.65], // 56: under the stairs, lower-mid
    [-0.45, 0.45, 5.4, 6.45, 1.05, 1.5], // 57: under the stairs, head end
    [-0.7, -0.64, 4.1, 6.2, -0.4, 0.85], // 58: west wall north arm, south half
    [-0.7, -0.64, 4.1, 6.2, -2.35, -0.7], // 59: west wall north arm, north half
    [-0.72, -0.64, 5.88, 6.52, -3.5, -2.6], // 60: lintel over LANDING_WAY
    [-0.65, 1.25, 6.58, 6.82, -3.55, -3.36], // 61: north back wall upper bridge, west half
    [0.78, 1.57, 6.56, 6.82, -3.2, -1.05], // 62: ceiling tie south back into main tank
    [0.78, 1.57, 4.65, 6.0, 1.2, 2.4], // 63: main staircase diagonal segment
    [0.64, 0.74, 5.3, 6.35, 1.95, 2.35], // 64: right stair tank wall, upper-mid
    [0.64, 0.74, 3.95, 5.2, 2.55, 2.92], // 65: right stair tank wall, low
    [0.78, 1.57, 4.65, 6.0, 1.2, 2.4], // 66: diagonal climb back to top
  ];
  const waypoint = (zone: number) => {
    const [zx0, zx1, zy0, zy1, zz0, zz1] = ZONES[zone % ZONES.length];
    for (let tries = 0; tries < 40; tries++) {
      const p = new THREE.Vector3(
        zx0 + rand() * (zx1 - zx0),
        zy0 + rand() * (zy1 - zy0),
        zz0 + rand() * (zz1 - zz0)
      );
      if (insideTank(p.x, p.y, p.z, 0.05)) return p;
    }
    for (let a = 0; a <= 4; a++)
      for (let b = 0; b <= 4; b++)
        for (let c = 0; c <= 4; c++) {
          const p = new THREE.Vector3(zx0 + ((zx1 - zx0) * a) / 4, zy0 + ((zy1 - zy0) * b) / 4, zz0 + ((zz1 - zz0) * c) / 4);
          if (insideTank(p.x, p.y, p.z, 0.05)) return p;
        }
    return new THREE.Vector3(cx, 4.3, 2.9);
  };
  interface Fish {
    pos: THREE.Vector3;
    vel: THREE.Vector3;
    target: THREE.Vector3;
    zone: number;
    phase: number;
    size: number;
    speed: number;
  }
  const fish: Fish[] = Array.from({ length: FISH }, (_, i) => {
    fishMesh.setColorAt(i, new THREE.Color(fishTints[i % fishTints.length]));
    const zone = Math.floor((i * ZONES.length) / FISH) % ZONES.length;
    const start = waypoint(zone);
    return {
      pos: start,
      vel: new THREE.Vector3(0, 0, i % 2 ? 0.12 : -0.12),
      target: waypoint(zone + 1),
      zone: (zone + 1) % ZONES.length,
      phase: rand() * Math.PI * 2,
      size: 0.75 + rand() * 0.9,
      speed: 0.22 + rand() * 0.2,
    };
  });
  if (fishMesh.instanceColor) fishMesh.instanceColor.needsUpdate = true;
  group.add(fishMesh);

  // Food flakes, dropped in the low segment when he's fed them
  const flakeMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.022, 0.006, 0.018),
    new THREE.MeshBasicMaterial({ color: 0xffa83a }),
    FLAKES
  );
  flakeMesh.name = 'staircase tank fish food';
  flakeMesh.frustumCulled = false;
  const flakes = Array.from({ length: FLAKES }, () => ({ pos: new THREE.Vector3(), live: false }));
  group.add(flakeMesh);
  const feedCenter = new THREE.Vector3(cx, 4.5, 3.2);
  let fed = -Infinity;
  group.userData.feed = () => {
    fed = performance.now() / 1000;
    flakes.forEach((f) => {
      f.live = true;
      f.pos.set(cx + (rand() - 0.5) * (x1 - x0 - 0.3), 4.82 - rand() * 0.1, 3.3 + (rand() - 0.5) * 0.6);
    });
  };

  // ---------- bubbles rising through the whole 360° tank ----------
  const bubbleMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.011, 7, 6),
    new THREE.MeshBasicMaterial({ color: 0xd8f4ff, transparent: true, opacity: 0.55, depthWrite: false }),
    BUBBLES
  );
  bubbleMesh.name = 'staircase tank bubbles';
  bubbleMesh.frustumCulled = false;
  bubbleMesh.renderOrder = 5;
  const bubbleHome = () => {
    const pick = rand();
    if (pick < 0.25) {
      const { z, y } = insidePoint(0.14);
      return { x: cx + (rand() - 0.5) * (x1 - x0 - 0.2), z, y };
    }
    if (pick < 0.45) {
      const z = 1.1 + rand() * 1.8;
      if (rand() < 0.5) {
        return {
          x: UNDER_STAIRS.x0 + 0.1 + rand() * (UNDER_STAIRS.x1 - UNDER_STAIRS.x0 - 0.2),
          z,
          y: UNDER_STAIRS.y0 + 0.1 + rand() * Math.max(0.05, roofStairY(z) - UNDER_STAIRS.y0 - 0.4),
        };
      }
      const w = STAIR_TANK_WALLS[rand() < 0.5 ? 0 : 1];
      return {
        x: w.x0 + 0.08 + rand() * Math.max(0.01, w.x1 - w.x0 - 0.16),
        z,
        y: stairWallBottom(z) + 0.1 + rand() * Math.max(0.05, stairWallTop(z) - stairWallBottom(z) - 0.25),
      };
    }
    const b = TANK_RUNS[Math.floor(rand() * TANK_RUNS.length)];
    return {
      x: b.x0 + 0.08 + rand() * Math.max(0.01, b.x1 - b.x0 - 0.16),
      z: b.z0 + 0.08 + rand() * Math.max(0.01, b.z1 - b.z0 - 0.16),
      y: b.y0 + 0.08 + rand() * Math.max(0.01, Math.min(0.4, b.y1 - b.y0 - 0.16)),
    };
  };
  const bubbles = Array.from({ length: BUBBLES }, () => ({
    ...bubbleHome(),
    speed: 0.22 + rand() * 0.3,
    wobble: rand() * Math.PI * 2,
  }));
  group.add(bubbleMesh);

  // Swim and rise only while drawn and near the house: throttled to
  // ~30fps, frozen when the camera is out in Nashville.
  const dummy = new THREE.Object3D();
  const steer = new THREE.Vector3();
  let last = 0;
  let lastT = performance.now() / 1000;
  const swim = (camera: THREE.PerspectiveCamera) => {
    const now = performance.now();
    if (now - last < 33) return;
    const t = now / 1000;
    const dt = Math.min(0.1, t - lastT);
    last = now;
    lastT = t;
    if (camera.position.distanceTo(new THREE.Vector3(cx, 5.27, 1.5)) > 22) return;
    const eating = t - fed < MEAL;
    flakes.forEach((f, i) => {
      if (!eating) f.live = false;
      if (f.live) f.pos.y = Math.max(y0 + 0.16, f.pos.y - 0.05 * dt);
      dummy.position.copy(f.pos);
      dummy.rotation.set(0, i + t, 0);
      dummy.scale.setScalar(f.live ? 1 : 0);
      dummy.updateMatrix();
      flakeMesh.setMatrixAt(i, dummy.matrix);
    });
    flakeMesh.instanceMatrix.needsUpdate = true;
    fish.forEach((f, i) => {
      const food = eating && f.pos.distanceToSquared(feedCenter) < 9 ? flakes[i % FLAKES] : undefined;
      const goal = food?.live ? food.pos : f.target;
      steer.copy(goal).sub(f.pos);
      const dist = steer.length();
      if (!food?.live && dist < 0.22) {
        f.zone = (f.zone + 1) % ZONES.length;
        f.target = waypoint(f.zone);
      }
      if (food?.live && dist < 0.09) food.live = false;
      // Steer toward the goal across the whole 360° connected volume; the
      // outer tank boundary is the only bound, checked every tick.
      steer.normalize().multiplyScalar(f.speed);
      f.vel.lerp(steer, Math.min(1, dt * 1.6));
      const next = f.pos.clone().addScaledVector(f.vel, dt);
      if (insideTank(next.x, next.y, next.z, 0.04)) {
        f.pos.copy(next);
      } else {
        // Slide along the glass: every axis that stays in the water moves,
        // else turn for a new waypoint inside the current target zone.
        let slid = false;
        if (insideTank(next.x, f.pos.y, f.pos.z, 0.04)) { f.pos.x = next.x; slid = true; }
        if (insideTank(f.pos.x, next.y, f.pos.z, 0.04)) { f.pos.y = next.y; slid = true; }
        if (insideTank(f.pos.x, f.pos.y, next.z, 0.04)) { f.pos.z = next.z; slid = true; }
        if (!slid) {
          // Retarget the same zone: skipping ahead would strand a fish
          // on the wrong side of a connector run
          f.target = waypoint(f.zone);
          f.vel.multiplyScalar(-0.4);
        }
      }
      dummy.position.copy(f.pos);
      dummy.position.y += Math.sin(t * 1.6 + f.phase) * 0.02;
      dummy.lookAt(f.pos.clone().add(f.vel));
      dummy.rotateZ(Math.sin(t * 7 + f.phase) * 0.14);
      dummy.scale.setScalar(f.size);
      dummy.updateMatrix();
      fishMesh.setMatrixAt(i, dummy.matrix);
    });
    fishMesh.instanceMatrix.needsUpdate = true;
    bubbles.forEach((b, i) => {
      b.y += b.speed * dt;
      if (!insideTank(b.x, b.y, b.z, 0.06)) Object.assign(b, bubbleHome());
      dummy.position.set(b.x + Math.sin(t * 3 + b.wobble) * 0.012, b.y, b.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(0.7 + ((i * 37) % 10) / 14);
      dummy.updateMatrix();
      bubbleMesh.setMatrixAt(i, dummy.matrix);
    });
    bubbleMesh.instanceMatrix.needsUpdate = true;
  };
  fishMesh.onBeforeRender = (_renderer: THREE.WebGLRenderer, _scene: THREE.Scene, camera: THREE.PerspectiveCamera) => swim(camera);
  // One still frame of fish spread through the whole tank, alive before the first tick
  swim(new THREE.PerspectiveCamera());
  return group;
}
