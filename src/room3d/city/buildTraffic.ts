/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { Joiner, seeded, type Tint } from '../../squads/shapes';
import { softBox } from '../softBox';
import { CITY_BRIDGES, cityBridgeY, isCityDrivable } from '../cityDrive';
import { DEEPER } from '../houseSize';
import { JEFFERSON, river, type Spot } from './river';
import { HIGHWAY_ROUTES, type HighwayRoute } from './highwayData';

/**
 * Nashville street traffic and parked curbside cars, ported from Iron Meridian's
 * sculpted vertex-colored car style (`saloon`, `estate`, `pickup`).
 *
 * Mounted inside `buildSkyline`'s `land` group (which sits at `y = CITY_STREET_Y`):
 * - `sceneX = -r` (city `right` metres)
 * - `sceneY = elevationAboveStreet` (`0` on flat streets; `cityGroundY(-r, o + DEEPER) - CITY_STREET_Y` on bridges)
 * - `sceneZ = o` (city `out` metres)
 *
 * Uses 3 instanced meshes sharing 1 `MeshStandardMaterial` (3 draw calls by day) plus
 * 1 shared instanced night headlight/taillight glow pass when `lamps > 0.15` (<= 4 draw calls total).
 */

/**
 * Where Biggs's car is, in traffic scene coordinates (x = -r, z = o,
 * y = height above street level), with its velocity in m/s. Null on foot.
 */
export interface CityPlayerCar {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
}

export interface CityTrafficHandle {
  group: THREE.Group;
  /** Curbside parked cars as city-coordinate footprints, for driving collision */
  parkedColliders: { r: number; o: number; halfW: number; halfD: number }[];
  /**
   * Traffic only draws/runs inside `focus.radius` metres of the focus point
   * (Biggs, or the landmark in the telescope), in traffic scene coords
   * (x = -r, z = o). Outside it cars are pooled: not drawn, not simulated.
   * They scale in over the outer band, so nothing pops in beside him.
   */
  update: (
    time: number,
    lamps: number,
    player?: CityPlayerCar | null,
    focus?: { x: number; z: number; radius: number } | null
  ) => void;
  /** Moving/highway/parked cars currently inside the radius, for checks */
  activeCounts: () => { moving: number; highway: number; parked: number; total: number };
  /**
   * Moving traffic near the player as solid rects in vehicle state
   * coordinates, so Biggs's car pushes out of traffic instead of
   * ghosting through it. Nearby + same height only; traffic brakes for
   * him, this is the last-resort bodywork.
   */
  solidsNear: (x: number, z: number, yAboveStreet: number) => { x0: number; x1: number; z0: number; z1: number }[];
  dispose: () => void;
}

type CarKind = 'saloon' | 'estate' | 'pickup';
const CAR_KINDS: readonly CarKind[] = ['saloon', 'estate', 'pickup'];

// Street grid constants matching `cityDrive.ts`
const BLOCK = 78;
const GRID_R = -6; // Broadway
const GRID_O = 214;
const LANE_OFFSET = 3.1; // US right-hand traffic lane offset from road centerline
const CURB_OFFSET = 6.8; // Curbside parallel parking offset on 17m-wide grid streets
const RIVERFRONT_CURB = 5.6; // Curbside offset on narrower 14m East Bank riverfront drive

// Realistic automotive paint palette (multiplied with white body vertex colors via InstancedMesh)
const PAINT_PALETTE = [
  0xeaeef2, // pearl white
  0xc8cfd6, // metallic silver
  0x929aa3, // gunmetal gray
  0x3a4049, // obsidian charcoal
  0x2c4a6e, // midnight blue
  0x4a6b88, // slate steel blue
  0x96272e, // ruby crimson
  0x6b2830, // deep burgundy
  0x365745, // forest pine
  0xbdaea0, // champagne beige
  0x5e5449, // warm espresso
  0x70808c, // pewter blue
  0xa85835, // burnt copper
  0xd8d1c4, // warm alabaster
];

const BODY_PAINT: Tint = [1, 1, 1];
const DARK_TRIM: Tint = [0.04, 0.042, 0.048];
const TINTED_GLASS: Tint = [0.06, 0.08, 0.105];
const TIRE_RUBBER: Tint = [0.032, 0.032, 0.036];
const ALLOY_TRIM: Tint = [0.76, 0.78, 0.82];
const PLATE_TINT: Tint = [0.82, 0.81, 0.74];
const HEADLIGHT_DAY: Tint = [2.6, 2.5, 2.25];
const TAILLIGHT_DAY: Tint = [2.1, 0.18, 0.14];
const HEADLIGHT_GLOW: Tint = [1.0, 0.94, 0.78];
const TAILLIGHT_GLOW: Tint = [1.0, 0.12, 0.08];

const UP_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * Exact-key vertex weld (position+normal+color): same triangles, same
 * interpolation, ~61% fewer vertices submitted per car (8,652 → 3,338 mobile).
 */
function weldGeometry(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const col = geo.getAttribute('color');
  if (!pos || !nor || !col || geo.getIndex()) return geo;
  const seen = new Map<string, number>();
  const index: number[] = [];
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const key = [
      pos.getX(i), pos.getY(i), pos.getZ(i),
      nor.getX(i), nor.getY(i), nor.getZ(i),
      col.getX(i), col.getY(i), col.getZ(i),
    ].join(',');
    let at = seen.get(key);
    if (at === undefined) {
      at = positions.length / 3;
      seen.set(key, at);
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      normals.push(nor.getX(i), nor.getY(i), nor.getZ(i));
      colors.push(col.getX(i), col.getY(i), col.getZ(i));
    }
    index.push(at);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  out.setIndex(index);
  geo.dispose();
  return out;
}

/**
 * Builds one sculpted vertex-colored car geometry (`~4.48m long, ~1.78m wide, ~1.42–1.52m tall`)
 * with nose facing `+Z` local and tires sitting flush on `y = 0`.
 */
function createCarGeometry(kind: CarKind, light: boolean): THREE.BufferGeometry {
  const join = new Joiner();
  const bevelSegs = light ? 1 : 2;
  const curveSegs = light ? 6 : 8;
  const softSteps = 1;
  const tireTubular = light ? 12 : 16;
  const tireRadial = light ? 6 : 7;

  const box = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    color: Tint,
    radius = 0
  ) => {
    const geo = radius > 0 ? softBox(w, h, d, radius, softSteps) : new THREE.BoxGeometry(w, h, d);
    geo.translate(x, y, z);
    join.add(geo, color);
  };

  const quad = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
    color: Tint
  ) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)
    );
    geo.computeVertexNormals();
    join.add(geo, color);
  };

  const bar = (a: [number, number, number], b: [number, number, number], w: number, color: Tint) => {
    const p = new THREE.Vector3(a[0], a[1], a[2]);
    const q = new THREE.Vector3(b[0], b[1], b[2]);
    const delta = q.clone().sub(p);
    const len = delta.length();
    const geo = new THREE.BoxGeometry(w, len + 0.05, w);
    const quat = new THREE.Quaternion().setFromUnitVectors(UP_AXIS, delta.normalize());
    const mat = new THREE.Matrix4().compose(p.add(q).multiplyScalar(0.5), quat, new THREE.Vector3(1, 1, 1));
    geo.applyMatrix4(mat);
    join.add(geo, color);
  };

  const W = 1.78;
  const R = 0.34;
  const AR = 0.41;
  const A = 1.36;
  const y0 = 0.27;
  const belt = kind === 'pickup' ? 0.98 : 0.92;
  const tail = -2.24;
  const nose = 2.24;

  // Lower body: side profile extruded across width with semicircular wheel arch cutouts
  const profile = new THREE.Shape();
  profile.moveTo(tail + 0.06, y0 + 0.12);
  profile.lineTo(tail + 0.12, y0);
  for (const az of [-A, A]) {
    profile.lineTo(az - AR, y0);
    profile.absarc(az, R + 0.02, AR, Math.PI + 0.2, -0.2, true);
    profile.lineTo(az + AR, y0);
  }
  profile.lineTo(nose - 0.12, y0);
  profile.lineTo(nose, y0 + 0.14);
  profile.quadraticCurveTo(nose + 0.05, 0.62, nose - 0.12, 0.74);
  profile.quadraticCurveTo(1.7, 0.9, 1.0, belt);
  if (kind === 'pickup') {
    profile.lineTo(-0.62, belt);
    profile.lineTo(-0.62, belt - 0.02);
    profile.lineTo(tail, belt);
  } else {
    profile.lineTo(-1.35, belt + 0.02);
    profile.quadraticCurveTo(-2.0, belt + 0.02, tail, belt - 0.05);
  }
  profile.quadraticCurveTo(tail - 0.05, 0.6, tail + 0.06, y0 + 0.12);

  const body = new THREE.ExtrudeGeometry(profile, {
    depth: W - 0.16,
    bevelEnabled: true,
    bevelSize: 0.05,
    bevelThickness: 0.08,
    bevelSegments: bevelSegs,
    curveSegments: curveSegs,
  });
  body.translate(0, 0, -(W - 0.16) / 2);
  // Rotate so shape +X (nose) aligns with +Z local
  body.rotateY(-Math.PI / 2);
  join.add(body, BODY_PAINT);

  // Dark inner chassis visible behind wheel arches
  box(W - 0.3, 0.3, 4.1, 0, y0 + 0.2, 0, DARK_TRIM);

  // Glasshouse: tapered tinted windows + rounded painted roof + angled painted pillars
  const glassRange: [[number, number], [number, number]] =
    kind === 'saloon'
      ? [
          [1.02, 0.2],
          [-0.62, -1.62],
        ]
      : kind === 'estate'
        ? [
            [1.02, 0.26],
            [-1.78, -2.12],
          ]
        : [
            [1.0, 0.24],
            [-0.48, -0.58],
          ];
  const top = kind === 'estate' ? 1.5 : kind === 'pickup' ? 1.52 : 1.42;
  const zf0 = glassRange[0][0];
  const zf1 = glassRange[0][1];
  const zr1 = glassRange[1][0];
  const zr0 = glassRange[1][1];
  const b0 = W / 2 - 0.07;
  const b1 = W / 2 - 0.25;
  const y1 = belt - 0.03;

  // Windshield, rear glass, left and right side windows (all outward-facing normals)
  quad([-b0, y1, zf0], [b0, y1, zf0], [b1, top, zf1], [-b1, top, zf1], TINTED_GLASS);
  quad([b0, y1, zr0], [-b0, y1, zr0], [-b1, top, zr1], [b1, top, zr1], TINTED_GLASS);
  quad([b0, y1, zf0], [b0, y1, zr0], [b1, top, zr1], [b1, top, zf1], TINTED_GLASS);
  quad([-b0, y1, zr0], [-b0, y1, zf0], [-b1, top, zf1], [-b1, top, zr1], TINTED_GLASS);

  // Painted roof cap
  const roofLen = zf1 - zr1 + 0.1;
  box(b1 * 2 + 0.08, 0.09, roofLen, 0, top + 0.01, (zf1 + zr1) / 2, BODY_PAINT, 0.04);

  // Subtle roof rails on estate/SUV
  if (kind === 'estate') {
    for (const side of [-1, 1]) {
      box(0.04, 0.04, roofLen - 0.28, side * (b1 - 0.04), top + 0.07, (zf1 + zr1) / 2, ALLOY_TRIM);
    }
  }

  // Pillars, side mirrors, door handles, door seams, headlights, taillights
  for (const side of [-1, 1]) {
    bar([side * b0, y1, zf0], [side * b1, top, zf1], 0.075, BODY_PAINT);
    bar([side * b0, y1, zr0], [side * b1, top, zr1], 0.1, BODY_PAINT);
    if (kind !== 'pickup') {
      bar([side * (b0 + 0.004), y1, -0.18], [side * (b1 + 0.004), top, -0.18], 0.07, BODY_PAINT);
    }
    if (kind === 'estate') {
      bar([side * (b0 + 0.004), y1, -1.2], [side * (b1 + 0.004), top, -1.2], 0.08, BODY_PAINT);
    }

    // Side mirrors and metallic door handles
    box(0.17, 0.11, 0.1, side * (W / 2 + 0.08), belt + 0.07, 0.72, BODY_PAINT, 0.03);
    box(0.014, 0.028, 0.16, side * (W / 2 + 0.004), belt - 0.13, 0.02, ALLOY_TRIM);
    if (kind !== 'pickup') {
      box(0.014, 0.028, 0.16, side * (W / 2 + 0.004), belt - 0.13, -0.88, ALLOY_TRIM);
    }

    // Door seam accents
    const seams = kind === 'pickup' ? [0.86, -0.36] : [0.86, -0.2, -1.0];
    for (const sz of seams) {
      box(0.008, belt - y0 - 0.16, 0.014, side * (W / 2 + 0.001), (belt + y0) / 2 + 0.02, sz, DARK_TRIM);
    }

    // Headlights (+Z) and taillights (-Z)
    box(0.4, 0.13, 0.12, side * 0.62, 0.665, nose - 0.005, HEADLIGHT_DAY, 0.03);
    box(0.34, 0.15, 0.08, side * 0.66, 0.73, tail - 0.03, TAILLIGHT_DAY, 0.02);
  }

  // Front grille, chrome bars, lower intake, bumpers, license plates
  box(0.8, 0.13, 0.08, 0, 0.65, nose + 0.012, DARK_TRIM);
  box(0.74, 0.014, 0.09, 0, 0.67, nose + 0.015, ALLOY_TRIM);
  box(0.74, 0.014, 0.09, 0, 0.63, nose + 0.015, ALLOY_TRIM);
  box(1.45, 0.15, 0.06, 0, 0.42, nose + 0.03, DARK_TRIM);
  box(1.72, 0.16, 0.16, 0, 0.4, nose - 0.07, BODY_PAINT, 0.05);
  box(1.72, 0.18, 0.16, 0, 0.42, tail + 0.05, BODY_PAINT, 0.05);
  box(0.5, 0.11, 0.02, 0, 0.6, tail - 0.045, PLATE_TINT);
  box(0.5, 0.1, 0.02, 0, 0.42, nose + 0.05, PLATE_TINT);

  // Pickup truck recessed dark bed, side rails, tailgate cap, rear header bar
  if (kind === 'pickup') {
    box(W - 0.26, 0.02, 1.5, 0, belt + 0.022, -1.42, DARK_TRIM);
    for (const side of [-1, 1]) {
      box(0.09, 0.06, 1.6, side * (W / 2 - 0.07), belt + 0.03, -1.43, BODY_PAINT);
    }
    box(W - 0.1, 0.06, 0.09, 0, belt + 0.03, tail + 0.04, BODY_PAINT);
    bar([-b1, top, zr1 - 0.08], [b1, top, zr1 - 0.08], 0.05, DARK_TRIM);
  }

  // 4 sculpted wheels: rubber tire, inner barrel, 5-spoke alloy rim, center hub
  for (const side of [-1, 1]) {
    for (const az of [-A, A]) {
      const cx = side * (W / 2 - 0.13);
      const tire = new THREE.TorusGeometry(R - 0.09, 0.09, tireRadial, tireTubular);
      tire.scale(1, 1, 1.25);
      tire.rotateY(Math.PI / 2);
      tire.translate(cx, R, az);
      join.add(tire, TIRE_RUBBER);

      const drum = new THREE.CylinderGeometry(R - 0.12, R - 0.12, 0.13, tireTubular);
      drum.rotateZ(Math.PI / 2);
      drum.translate(cx, R, az);
      join.add(drum, DARK_TRIM);

      for (let s = 0; s < 5; s += 1) {
        const spoke = new THREE.BoxGeometry(0.03, R - 0.12, 0.058);
        spoke.translate(0, (R - 0.12) / 2, 0);
        spoke.rotateX(s * ((Math.PI * 2) / 5));
        spoke.translate(cx + side * 0.066, R, az);
        join.add(spoke, ALLOY_TRIM);
      }

      const hub = new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10);
      hub.rotateZ(Math.PI / 2);
      hub.translate(cx + side * 0.07, R, az);
      join.add(hub, ALLOY_TRIM);
    }
  }

  return weldGeometry(join.build());
}

/**
 * Shared emissive lens geometry for all moving cars' night headlights & taillights.
 * Rendered with an un-tinted `MeshBasicMaterial({ vertexColors: true })` so headlights
 * stay crisp warm-white and taillights stay vivid ruby-red regardless of car paint color.
 */
function createLightLensGeometry(): THREE.BufferGeometry {
  const join = new Joiner();
  for (const side of [-1, 1]) {
    const head = new THREE.BoxGeometry(0.42, 0.14, 0.05);
    head.translate(side * 0.62, 0.665, 2.275);
    join.add(head, HEADLIGHT_GLOW);

    const tail = new THREE.BoxGeometry(0.36, 0.16, 0.05);
    tail.translate(side * 0.66, 0.73, -2.295);
    join.add(tail, TAILLIGHT_GLOW);
  }
  return weldGeometry(join.build());
}

interface ParkedSpec {
  r: number;
  o: number;
  /** Direction of travel in city (dr, do) — car faces along this direction */
  dr: number;
  do_: number;
  kindIdx: number;
  colorHex: number;
  mobile: boolean;
}

interface RouteDef {
  /** Start point in city [r, o] on street centerline */
  a: Spot;
  /** End point in city [r, o] on street centerline */
  b: Spot;
  /** Offset along driver's right (US right-hand lane = +LANE_OFFSET) */
  laneOffset: number;
  /** Number of evenly staggered cars in this lane (desktop / mobile) */
  desktopCount: number;
  mobileCount: number;
  /** True if route traverses a bridge deck / ramps and needs ground elevation + pitch */
  elevated: boolean;
  /** Base speed in m/s (seeded per lane in 8..16 m/s so same-lane cars never overlap) */
  speed: number;
}

interface MovingCar {
  /** Start and end positions in scene XZ (already shifted into right-hand lane!) */
  ax: number;
  az: number;
  bx: number;
  bz: number;
  /** Unit forward vector in scene XZ */
  ux: number;
  uz: number;
  /** Route length in metres */
  length: number;
  /** Speed in m/s */
  speed: number;
  /** Initial phase in [0, 1) */
  phase: number;
  /** Whether to query bridge elevation + pitch */
  elevated: boolean;
  /** Car geometry bucket (0 = saloon, 1 = estate, 2 = pickup) */
  kindIdx: number;
  /** Slot index inside that bucket's InstancedMesh */
  instanceIdx: number;
  /** Which lane route this car belongs to, for following the car ahead */
  routeIdx: number;
  /** Distance along the route right now (stateful, so it can brake) */
  dist: number;
  /** Current speed in m/s (stateful, so it can brake and pull away) */
  speedNow: number;
  /** Height above street this frame, for the player-height check */
  yNow: number;
  /** Inside the traffic radius: drawn and simulated. Outside: pooled */
  active: boolean;
}

/** Checks distance to nearest street grid intersection (`r = -6 + k*78`, `o = 214 + m*78`) */
/** A car circulating an interstate centreline, offset into its right-hand lane */
interface HighwayCar {
  route: HighwayRoute;
  /** Cumulative arc lengths of the centreline points */
  cum: number[];
  length: number;
  /** +1 follows the polyline, -1 runs it backwards (the other carriageway) */
  dir: 1 | -1;
  /** Closed ring (the loop): wraps with no fade. Open/retraced routes fade at the ends */
  ring: boolean;
  /** Lane identity for following the car ahead */
  laneKey: string;
  speed: number;
  dist: number;
  speedNow: number;
  kindIdx: number;
  instanceIdx: number;
  /** Scene position/heading/height last frame, for player braking */
  x: number;
  z: number;
  ux: number;
  uz: number;
  yNow: number;
  active: boolean;
}

/**
 * How a route's traffic circulates. A ring (the downtown loop: ends meet,
 * opposite sides far apart) runs both ways. A leg whose polyline goes out,
 * round its turnaround loop and back along itself (ends meet, the three-
 * quarter point retraces the quarter point) runs one way round that whole
 * path — running it backwards too would put wrong-way cars in both lanes.
 * Anything else (I-440) is an open road run both ways, fading at the ends.
 */
function highwayCirculation(route: HighwayRoute): { dirs: (1 | -1)[]; ring: boolean } {
  const pts = route.points;
  const first = pts[0];
  const last = pts[pts.length - 1];
  const endsMeet = Math.hypot(first[0] - last[0], first[1] - last[1]) < 90;
  if (!endsMeet) return { dirs: [1, -1], ring: false };
  const at = (frac: number): [number, number] => {
    let total = 0;
    for (let i = 1; i < pts.length; i += 1) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    let target = total * frac;
    for (let i = 1; i < pts.length; i += 1) {
      const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (target <= seg && seg > 0) {
        const t = target / seg;
        return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
      }
      target -= seg;
    }
    return [last[0], last[1]];
  };
  const q1 = at(0.25);
  const q3 = at(0.75);
  const retraced = Math.hypot(q1[0] - q3[0], q1[1] - q3[1]) < 30;
  return retraced ? { dirs: [1], ring: false } : { dirs: [1, -1], ring: true };
}

/** Centreline point, tangent and deck height at an arc distance along a route */
function highwayPointAt(
  route: HighwayRoute,
  cum: number[],
  arc: number
): { r: number; o: number; y: number; tr: number; to: number } {
  const pts = route.points;
  const length = cum[cum.length - 1];
  const d = Math.min(Math.max(arc, 0), length);
  let i = 1;
  while (i < cum.length - 1 && cum[i] < d) i += 1;
  const segLen = Math.max(0.001, cum[i] - cum[i - 1]);
  const t = (d - cum[i - 1]) / segLen;
  const a = pts[i - 1];
  const b = pts[i];
  const tr = (b[0] - a[0]) / segLen;
  const to = (b[1] - a[1]) / segLen;
  return {
    r: a[0] + (b[0] - a[0]) * t,
    o: a[1] + (b[1] - a[1]) * t,
    y: a[2] + (b[2] - a[2]) * t,
    tr,
    to,
  };
}

/** Checks distance to nearest street grid intersection (`r = -6 + k*78`, `o = 214 + m*78`) */
function isClearOfIntersections(r: number, o: number, minDist = 14): boolean {
  const nearestR = GRID_R + Math.round((r - GRID_R) / BLOCK) * BLOCK;
  const nearestO = GRID_O + Math.round((o - GRID_O) / BLOCK) * BLOCK;
  const dr = Math.abs(r - nearestR);
  const do_ = Math.abs(o - nearestO);
  // If parked along an avenue (near a grid R), check clearance from grid O cross-streets
  if (dr <= 10 && do_ < minDist) return false;
  // If parked along a cross-street (near a grid O), check clearance from grid R avenues
  if (do_ <= 10 && dr < minDist) return false;
  return true;
}

/** Keeps the elevator exit tunnel (`r = 9.28, o in [-10, 32]`) completely unobstructed */
function isClearOfElevator(r: number, o: number): boolean {
  return !(Math.abs(r - 9.28) < 12 && o > -12 && o < 34);
}

/** Builds the deterministic curbside parked car list (~28 desktop / ~16 mobile) */
function buildParkedSpecs(rand: () => number, light: boolean): ParkedSpec[] {
  const pickKind = () => Math.floor(rand() * 3);
  const pickColor = () => PAINT_PALETTE[Math.floor(rand() * PAINT_PALETTE.length)];

  const raw: { r: number; o: number; dr: number; do_: number; mobile: boolean }[] = [
    // Broadway (r = -6, o = 240..600): east curb (+6.8 facing +o) and west curb (-6.8 facing -o)
    { r: -6 + CURB_OFFSET, o: 248, dr: 0, do_: 1, mobile: true },
    { r: -6 - CURB_OFFSET, o: 262, dr: 0, do_: -1, mobile: true },
    { r: -6 + CURB_OFFSET, o: 320, dr: 0, do_: 1, mobile: true },
    { r: -6 - CURB_OFFSET, o: 342, dr: 0, do_: -1, mobile: false },
    { r: -6 + CURB_OFFSET, o: 398, dr: 0, do_: 1, mobile: true },
    { r: -6 - CURB_OFFSET, o: 418, dr: 0, do_: -1, mobile: true },
    { r: -6 + CURB_OFFSET, o: 476, dr: 0, do_: 1, mobile: false },
    { r: -6 - CURB_OFFSET, o: 496, dr: 0, do_: -1, mobile: true },
    { r: -6 + CURB_OFFSET, o: 554, dr: 0, do_: 1, mobile: false },
    { r: -6 - CURB_OFFSET, o: 576, dr: 0, do_: -1, mobile: false },

    // Downtown avenues (r = -84, 72, 150) on audited building-free mid-blocks
    { r: -84 + CURB_OFFSET, o: 254, dr: 0, do_: 1, mobile: true },
    { r: -84 - CURB_OFFSET, o: 318, dr: 0, do_: -1, mobile: false },
    { r: -84 + CURB_OFFSET, o: 416, dr: 0, do_: 1, mobile: true },
    { r: -84 - CURB_OFFSET, o: 486, dr: 0, do_: -1, mobile: false },
    { r: 72 + CURB_OFFSET, o: 476, dr: 0, do_: 1, mobile: true },
    { r: 72 - CURB_OFFSET, o: 498, dr: 0, do_: -1, mobile: false },
    { r: 150 - CURB_OFFSET, o: 252, dr: 0, do_: -1, mobile: true },
    { r: 150 + CURB_OFFSET, o: 408, dr: 0, do_: 1, mobile: false },

    // East Bank riverfront drive (o = 24), clear of elevator exit (r ≈ 9.28) and Arts Center (r = 74..134)
    { r: -34, o: 24 - RIVERFRONT_CURB, dr: 1, do_: 0, mobile: true },
    { r: -22, o: 24 + RIVERFRONT_CURB, dr: -1, do_: 0, mobile: false },
    { r: 38, o: 24 - RIVERFRONT_CURB, dr: 1, do_: 0, mobile: true },
    { r: 56, o: 24 + RIVERFRONT_CURB, dr: -1, do_: 0, mobile: true },

    // Jefferson Street (r = 1008, o = 850..1420)
    { r: JEFFERSON + CURB_OFFSET, o: 878, dr: 0, do_: 1, mobile: true },
    { r: JEFFERSON - CURB_OFFSET, o: 954, dr: 0, do_: -1, mobile: false },
    { r: JEFFERSON + CURB_OFFSET, o: 1034, dr: 0, do_: 1, mobile: true },
    { r: JEFFERSON - CURB_OFFSET, o: 1112, dr: 0, do_: -1, mobile: false },
    { r: JEFFERSON + CURB_OFFSET, o: 1268, dr: 0, do_: 1, mobile: true },
    { r: JEFFERSON - CURB_OFFSET, o: 1348, dr: 0, do_: -1, mobile: false },
  ];

  const out: ParkedSpec[] = [];
  for (const spot of raw) {
    const kindIdx = pickKind();
    const colorHex = pickColor();
    if (light && !spot.mobile) continue;
    if (!isClearOfElevator(spot.r, spot.o)) continue;
    if (!isClearOfIntersections(spot.r, spot.o, 14)) continue;
    if (river(spot.r, spot.o).shore <= 14) continue;
    if (!isCityDrivable(-spot.r, spot.o + DEEPER, 0.4)) continue;
    out.push({ ...spot, kindIdx, colorHex });
  }
  return out;
}

/** Helper to trim a bridge segment `a -> b` to parameter range `[t0, t1]` */
function bridgeSpan(bridgeIdx: number, t0: number, t1: number): [Spot, Spot] {
  const seg = CITY_BRIDGES[bridgeIdx];
  const ar = seg.a[0] + (seg.b[0] - seg.a[0]) * t0;
  const ao = seg.a[1] + (seg.b[1] - seg.a[1]) * t0;
  const br = seg.a[0] + (seg.b[0] - seg.a[0]) * t1;
  const bo = seg.a[1] + (seg.b[1] - seg.a[1]) * t1;
  return [
    [ar, ao],
    [br, bo],
  ];
}

/** Builds all moving traffic lane routes (~44 desktop / ~24 mobile) */
function buildRouteDefs(rand: () => number): RouteDef[] {
  const speed = (lo: number, hi: number) => lo + rand() * (hi - lo);
  const routes: RouteDef[] = [];

  const twoWay = (
    a: Spot,
    b: Spot,
    desktopEach: number,
    mobileFwd: number,
    mobileRev: number,
    elevated: boolean,
    loSpeed: number,
    hiSpeed: number,
    laneOffset = LANE_OFFSET
  ) => {
    routes.push({
      a,
      b,
      laneOffset,
      desktopCount: desktopEach,
      mobileCount: mobileFwd,
      elevated,
      speed: speed(loSpeed, hiSpeed),
    });
    routes.push({
      a: b,
      b: a,
      laneOffset,
      desktopCount: desktopEach,
      mobileCount: mobileRev,
      elevated,
      speed: speed(loSpeed, hiSpeed),
    });
  };

  // 1. Broadway (r = -6, north & south) — 8 desktop / 4 mobile
  twoWay([-6, 218], [-6, 976], 4, 2, 2, false, 10.5, 13.5);

  // 2. Downtown cross-streets (o = 214, 292, 370, 448, 526, 604) — 10 desktop / 5 mobile
  twoWay([-130, 214], [148, 214], 1, 1, 0, false, 9.5, 12.5);
  twoWay([-370, 292], [22, 292], 1, 0, 1, false, 9.5, 12.5);
  twoWay([-46, 370], [228, 370], 1, 1, 0, false, 9.5, 12.5);
  routes.push({
    a: [468, 448],
    b: [572, 448],
    laneOffset: LANE_OFFSET,
    desktopCount: 1,
    mobileCount: 1,
    elevated: false,
    speed: speed(9.5, 12.0),
  });
  routes.push({
    a: [304, 526],
    b: [568, 526],
    laneOffset: LANE_OFFSET,
    desktopCount: 1,
    mobileCount: 1,
    elevated: false,
    speed: speed(10.0, 13.0),
  });
  twoWay([-20, 604], [188, 604], 1, 1, 0, false, 9.5, 12.5);

  // 3. Downtown parallel avenues (r = -84, 72, 150, 228) — 6 desktop / 4 mobile
  twoWay([-84, 638], [-84, 796], 1, 1, 0, false, 10.0, 13.0);
  twoWay([72, 606], [72, 852], 1, 0, 1, false, 10.0, 13.0);
  routes.push({
    a: [150, 342],
    b: [150, 498],
    laneOffset: LANE_OFFSET,
    desktopCount: 1,
    mobileCount: 1,
    elevated: false,
    speed: speed(9.5, 12.5),
  });
  routes.push({
    a: [228, 842],
    b: [228, 618],
    laneOffset: LANE_OFFSET,
    desktopCount: 1,
    mobileCount: 1,
    elevated: false,
    speed: speed(10.0, 13.0),
  });

  // 4. East Bank riverfront drive (o = 24, clear of elevator exit & Arts Center) & East Bank avenues (o = -20, -98) — 6 desktop / 4 mobile
  routes.push({
    a: [24, 24],
    b: [68, 24],
    laneOffset: 2.6,
    desktopCount: 1,
    mobileCount: 1,
    elevated: false,
    speed: speed(8.2, 9.4),
  });
  routes.push({
    a: [-8, 24],
    b: [-42, 24],
    laneOffset: 2.6,
    desktopCount: 1,
    mobileCount: 0,
    elevated: false,
    speed: speed(8.2, 9.4),
  });
  twoWay([-184, -20], [-22, -20], 1, 1, 0, false, 9.5, 12.5);
  routes.push({
    a: [164, -20],
    b: [24, -20],
    laneOffset: LANE_OFFSET,
    desktopCount: 1,
    mobileCount: 1,
    elevated: false,
    speed: speed(9.5, 12.5),
  });
  routes.push({
    a: [-180, -98],
    b: [164, -98],
    laneOffset: LANE_OFFSET,
    desktopCount: 1,
    mobileCount: 1,
    elevated: false,
    speed: speed(10.5, 13.5),
  });

  // 5. The 4 road bridges across the Cumberland (CITY_BRIDGES indices 1, 2, 3, 4; skip 0 walking bridge) — 10 desktop / 5 mobile
  const [b1a, b1b] = bridgeSpan(1, 0.02, 0.98);
  twoWay(b1a, b1b, 2, 1, 1, true, 12.5, 15.8);

  const [b2a, b2b] = bridgeSpan(2, 0.02, 0.84);
  twoWay(b2a, b2b, 1, 1, 0, true, 12.0, 15.2);

  const [b3a, b3b] = bridgeSpan(3, 0.02, 0.88);
  twoWay(b3a, b3b, 1, 0, 1, true, 12.0, 15.2);

  const [b4a, b4b] = bridgeSpan(4, 0.02, 0.98);
  twoWay(b4a, b4b, 1, 1, 0, true, 12.0, 15.5);

  // 6. Jefferson Street (r = 1008, north of bridge landing) — 4 desktop / 2 mobile
  twoWay([JEFFERSON, 932], [JEFFERSON, 1408], 2, 1, 1, false, 11.0, 14.2);

  return routes;
}

/**
 * Builds Nashville's curbside parked cars and live moving street/bridge traffic.
 * Pass `light = true` on mobile devices to halve instance counts while keeping all zones active.
 */
export function buildCityTraffic(light = false): CityTrafficHandle {
  const group = new THREE.Group();
  group.name = 'nashvilleTraffic';

  const rand = seeded(717615);

  // Build 3 sculpted car geometries + 1 shared PBR material (3 draw calls total)
  const carGeos = CAR_KINDS.map((kind) => createCarGeometry(kind, light));
  const carMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.34,
    metalness: 0.25,
  });

  // Build parked specs and moving car records
  const parked = buildParkedSpecs(rand, light);
  const routeDefs = buildRouteDefs(rand);

  // Count instances per car kind bucket (parked first, then moving)
  const parkedByKind: ParkedSpec[][] = [[], [], []];
  for (const p of parked) parkedByKind[p.kindIdx].push(p);

  const movingCars: MovingCar[] = [];
  const movingColors: number[] = [];
  const movingCountsByKind = [0, 0, 0];

  for (let routeIdx = 0; routeIdx < routeDefs.length; routeIdx += 1) {
    const route = routeDefs[routeIdx];
    const count = light ? route.mobileCount : route.desktopCount;
    if (count <= 0) continue;

    // Scene XZ endpoints of road centerline
    const cax = -route.a[0];
    const caz = route.a[1];
    const cbx = -route.b[0];
    const cbz = route.b[1];
    const dx = cbx - cax;
    const dz = cbz - caz;
    const length = Math.hypot(dx, dz);
    if (length < 10) continue;

    const ux = dx / length;
    const uz = dz / length;
    // Driver's right in right-handed scene coords: fwd × up = (-uz, 0, ux)
    const rx = -uz;
    const rz = ux;
    const ax = cax + rx * route.laneOffset;
    const az = caz + rz * route.laneOffset;
    const bx = cbx + rx * route.laneOffset;
    const bz = cbz + rz * route.laneOffset;

    const basePhase = rand();
    for (let k = 0; k < count; k += 1) {
      const kindIdx = Math.floor(rand() * 3);
      const colorHex = PAINT_PALETTE[Math.floor(rand() * PAINT_PALETTE.length)];
      const instanceIdx = parkedByKind[kindIdx].length + movingCountsByKind[kindIdx];
      movingCountsByKind[kindIdx] += 1;

      const phase = (basePhase + k / count) % 1;
      movingCars.push({
        ax,
        az,
        bx,
        bz,
        ux,
        uz,
        length,
        speed: route.speed,
        phase,
        elevated: route.elevated,
        kindIdx,
        instanceIdx,
        routeIdx,
        dist: phase * length,
        speedNow: route.speed,
        yNow: 0,
        active: true,
      });
      movingColors.push(colorHex);
    }
  }

  // Interstate traffic: faster, in lanes offset ±5.5m from the centreline
  // (driver's right, so the two directions pass on the correct sides), deck
  // height from the route points. Spacing ~320m desktop / ~640m on phones.
  const highwayCars: HighwayCar[] = [];
  const highwayColors: number[] = [];
  for (const route of HIGHWAY_ROUTES) {
    const cum = [0];
    for (let i = 1; i < route.points.length; i += 1) {
      cum.push(
        cum[i - 1] +
          Math.hypot(route.points[i][0] - route.points[i - 1][0], route.points[i][1] - route.points[i - 1][1])
      );
    }
    const length = cum[cum.length - 1];
    if (length < 80) continue;
    const { dirs, ring } = highwayCirculation(route);
    const spacing = light ? 640 : 320;
    const perDir = Math.max(light ? 1 : 2, Math.min(12, Math.round(length / spacing)));
    for (const dir of dirs) {
      // One speed per lane, like the street routes, so cars never overlap
      const speed = route.elevated ? 24 + rand() * 4 : 20 + rand() * 3;
      const basePhase = rand();
      for (let k = 0; k < perDir; k += 1) {
        const kindIdx = Math.floor(rand() * 3);
        const instanceIdx = parkedByKind[kindIdx].length + movingCountsByKind[kindIdx];
        movingCountsByKind[kindIdx] += 1;
        const dist = ((basePhase + k / perDir) % 1) * length;
        highwayCars.push({
          route,
          cum,
          length,
          dir,
          ring,
          laneKey: `${route.id}:${dir}`,
          speed,
          dist,
          speedNow: speed,
          kindIdx,
          instanceIdx,
          x: 0,
          z: 0,
          ux: 0,
          uz: 1,
          yNow: route.elevated ? 9 : 0.5,
          active: true,
        });
        highwayColors.push(PAINT_PALETTE[Math.floor(rand() * PAINT_PALETTE.length)]);
      }
    }
  }

  // Cell-bucketed instancing: cars are written into 200m-cell InstancedMesh
  // buckets (cap 16, overflow bucket per cell) with real bounding spheres,
  // so the frustum culls in-radius-but-off-screen traffic instead of
  // vertex-shading every car around Biggs. Same matrices/colors/order.
  const scratchMat = new THREE.Matrix4();
  const scratchFwd = new THREE.Vector3();
  const scratchRight = new THREE.Vector3();
  const scratchUp = new THREE.Vector3();
  const scratchScale = new THREE.Vector3();
  const scratchColor = new THREE.Color();

  interface TrafficBucket {
    mesh: THREE.InstancedMesh;
    slot: number;
    minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number;
  }
  const BUCKET_CAP = 16;
  const BUCKET_CELL = 200;
  const carPools: TrafficBucket[][] = [[], [], []];
  const lightPool: TrafficBucket[] = [];
  const carCells: Map<number, TrafficBucket[]>[] = [new Map(), new Map(), new Map()];
  const lightCells = new Map<number, TrafficBucket[]>();

  const makeBucket = (geo: THREE.BufferGeometry, mat: THREE.Material): TrafficBucket => {
    const mesh = new THREE.InstancedMesh(geo, mat, BUCKET_CAP);
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = true;
    // Critical: static cell-split must never touch live traffic buckets
    mesh.userData.noCellSplit = true;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.renderOrder = 1;
    mesh.raycast = () => {};
    group.add(mesh);
    return { mesh, slot: 0, minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, minZ: Infinity, maxZ: -Infinity };
  };
  const bucketFor = (
    pool: TrafficBucket[],
    cells: Map<number, TrafficBucket[]>,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    z: number
  ): TrafficBucket => {
    const key = (Math.floor(x / BUCKET_CELL) + 64) * 128 + (Math.floor(z / BUCKET_CELL) + 64);
    let list = cells.get(key);
    if (!list) {
      list = [];
      cells.set(key, list);
    }
    for (const bucket of list) if (bucket.slot < BUCKET_CAP) return bucket;
    const bucket = makeBucket(geo, mat);
    list.push(bucket);
    pool.push(bucket);
    return bucket;
  };
  const growBucket = (b: TrafficBucket, x: number, y: number, z: number) => {
    if (x - 2.6 < b.minX) b.minX = x - 2.6;
    if (x + 2.6 > b.maxX) b.maxX = x + 2.6;
    if (y - 0.2 < b.minY) b.minY = y - 0.2;
    if (y + 1.8 > b.maxY) b.maxY = y + 1.8;
    if (z - 2.6 < b.minZ) b.minZ = z - 2.6;
    if (z + 2.6 > b.maxZ) b.maxZ = z + 2.6;
  };
  const putCar = (kindIdx: number, x: number, y: number, z: number, mat: THREE.Matrix4, colorHex: number) => {
    const b = bucketFor(carPools[kindIdx], carCells[kindIdx], carGeos[kindIdx], carMat, x, z);
    const slot = b.slot++;
    b.mesh.setMatrixAt(slot, mat);
    b.mesh.setColorAt(slot, scratchColor.setHex(colorHex));
    growBucket(b, x, y, z);
  };

  // Parked cars pool by radius too; active cars are written into their
  // cell buckets every update, pooled cars cost zero vertices.
  const parkedBase: { kindIdx: number; x: number; z: number; mat: THREE.Matrix4; colorHex: number }[] = [];
  parkedByKind.forEach((list, kindIdx) => {
    list.forEach((pk) => {
      const len = Math.hypot(-pk.dr, pk.do_) || 1;
      scratchFwd.set(-pk.dr / len, 0, pk.do_ / len);
      scratchRight.crossVectors(UP_AXIS, scratchFwd).normalize();
      scratchUp.crossVectors(scratchFwd, scratchRight);
      const mat = new THREE.Matrix4().makeBasis(scratchRight, scratchUp, scratchFwd);
      mat.setPosition(-pk.r, 0, pk.o);
      parkedBase.push({ kindIdx, x: -pk.r, z: pk.o, mat, colorHex: pk.colorHex });
    });
  });
  let parkedFocusKey = '';
  let parkedActive = parkedBase.length;
  let parkedInside = parkedBase;
  const refreshParked = (fx: number, fz: number, radius: number) => {
    const key = `${Math.round(fx / 60)},${Math.round(fz / 60)},${Math.round(radius / 60)}`;
    if (key === parkedFocusKey) return;
    parkedFocusKey = key;
    parkedInside = parkedBase.filter((pk) => Math.hypot(pk.x - fx, pk.z - fz) <= radius + 60);
    parkedActive = parkedInside.length;
  };
  // Braking only ever looks at the same lane: group once instead of
  // scanning every car for every car each frame.
  const laneGroups = new Map<string, MovingCar[]>();
  for (const car of movingCars) {
    const key = `r${car.routeIdx}`;
    const list = laneGroups.get(key);
    if (list) list.push(car);
    else laneGroups.set(key, [car]);
  }
  const highwayGroups = new Map<string, HighwayCar[]>();
  for (const car of highwayCars) {
    const list = highwayGroups.get(car.laneKey);
    if (list) list.push(car);
    else highwayGroups.set(car.laneKey, [car]);
  }

  // Night headlights/taillights, bucketed the same way
  const lightsGeo = createLightLensGeometry();
  const lightsMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
  });
  const putLight = (x: number, y: number, z: number, mat: THREE.Matrix4) => {
    const b = bucketFor(lightPool, lightCells, lightsGeo, lightsMat, x, z);
    b.mesh.setMatrixAt(b.slot++, mat);
    growBucket(b, x, y, z);
  };
  const resetBuckets = () => {
    for (const pool of [...carPools, lightPool]) {
      for (const b of pool) {
        b.slot = 0;
        b.minX = b.minY = b.minZ = Infinity;
        b.maxX = b.maxY = b.maxZ = -Infinity;
      }
    }
  };
  const finalizeBuckets = (pool: TrafficBucket[], show: boolean) => {
    for (const b of pool) {
      b.mesh.count = b.slot;
      b.mesh.visible = show && b.slot > 0;
      if (b.slot === 0) continue;
      const cx = (b.minX + b.maxX) / 2;
      const cy = (b.minY + b.maxY) / 2;
      const cz = (b.minZ + b.maxZ) / 2;
      const radius = Math.hypot(b.maxX - cx, b.maxY - cy, b.maxZ - cz);
      if (!b.mesh.boundingSphere) b.mesh.boundingSphere = new THREE.Sphere();
      b.mesh.boundingSphere.center.set(cx, cy, cz);
      b.mesh.boundingSphere.radius = radius;
      b.mesh.instanceMatrix.clearUpdateRanges();
      b.mesh.instanceMatrix.addUpdateRange(0, b.slot * 16);
      b.mesh.instanceMatrix.needsUpdate = true;
      if (b.mesh.instanceColor) {
        b.mesh.instanceColor.clearUpdateRanges();
        b.mesh.instanceColor.addUpdateRange(0, b.slot * 3);
        b.mesh.instanceColor.needsUpdate = true;
      }
    }
  };

  // Half-wheelbase probe distance for smooth bridge ramp pitch alignment
  const PITCH_HALF = 2.0;

  // Stateful braking: cars keep their own distance/speed along their lane and
  // slow for Biggs's car (or the car ahead in their lane) instead of ghosting
  // through. `time` is seconds; only the gap since the last update is used,
  // clamped so a hidden tab or a hidden skyline never teleports traffic.
  let lastTime: number | null = null;
  const CAR_HALF_LENGTH = 2.24;
  const PLAYER_HALF_LENGTH = 2.3;
  const update = (
    time: number,
    lamps: number,
    player?: CityPlayerCar | null,
    focus?: { x: number; z: number; radius: number } | null
  ): void => {
    // Traffic radius: full size inside, scaling in over the outer 140m band,
    // pooled (undrawn, unsimulated) beyond it. No focus = whole city (desktop
    // telescope-style views pass a big radius instead).
    const fx = focus?.x ?? 0;
    const fz = focus?.z ?? 0;
    const radius = focus?.radius ?? Infinity;
    const bandScale = (x: number, z: number) => {
      if (!Number.isFinite(radius)) return 1;
      const d = Math.hypot(x - fx, z - fz);
      if (d <= radius) return 1;
      if (d >= radius + 140) return 0;
      const u = 1 - (d - radius) / 140;
      return u * u * (3 - 2 * u);
    };
    if (Number.isFinite(radius)) refreshParked(fx, fz, radius);
    else if (parkedFocusKey !== 'all') {
      parkedFocusKey = 'all';
      parkedInside = parkedBase;
      parkedActive = parkedBase.length;
    }
    const lightsOn = lamps > 0.15;
    if (lightsOn) {
      const glowAlpha = (lamps - 0.15) / 0.45;
      lightsMat.opacity = glowAlpha > 1 ? 1 : glowAlpha;
    }
    const dt = lastTime === null ? 0 : Math.min(0.1, Math.max(0, time - lastTime));
    lastTime = time;

    if (dt > 0) {
      for (let i = 0; i < movingCars.length; i += 1) {
        const car = movingCars[i];
        const t = car.dist / car.length;
        const x = car.ax + (car.bx - car.ax) * t;
        const z = car.az + (car.bz - car.az) * t;
        car.active = bandScale(x, z) > 0;
        if (!car.active) continue; // pooled outside the radius: no sim at all
        let desired = car.speed;
        let hardCap = Infinity;

        // The car ahead in the same lane: queue behind it, never through it
        for (const other of laneGroups.get(`r${car.routeIdx}`) ?? []) {
          if (other === car || !other.active) continue;
          let ahead = other.dist - car.dist;
          if (ahead <= 0) ahead += car.length;
          if (ahead > 40) continue;
          const gap = ahead - CAR_HALF_LENGTH * 2;
          const follow = other.speedNow + Math.sqrt(2 * 2.0 * Math.max(0, gap - 1.4));
          if (follow < desired) desired = follow;
          // Last resort: never close the final metre into the car ahead
          if (gap < 2.6) hardCap = Math.min(hardCap, other.speedNow + Math.max(0, gap - 1.0) * 1.8);
        }

        // Biggs's car in (or crossing) this lane: brake to a stop behind it,
        // match its speed when it's rolling the same way, and pull away once
        // it clears. A car alongside also slows, so traffic never sideswipes
        // through him while he overtakes.
        if (player && Math.abs(player.y - car.yNow) < 3.2) {
          const dx = player.x - x;
          const dz = player.z - z;
          const along = dx * car.ux + dz * car.uz;
          const side = dx * -car.uz + dz * car.ux;
          if (Math.abs(side) < 2.05 && along > -CAR_HALF_LENGTH - PLAYER_HALF_LENGTH && along < 58) {
            const gap = along - CAR_HALF_LENGTH - PLAYER_HALF_LENGTH;
            const playerAlong = player.vx * car.ux + player.vz * car.uz;
            // Gentle approach profile, well inside the braking rate below, so
            // the car settles behind Biggs instead of arriving too hot
            const closing = Math.sqrt(2 * 2.0 * Math.max(0, gap - 1.4));
            let stopFor = Math.max(0, playerAlong) + closing;
            // Cut in close ahead: clamp hard rather than ghost through
            if (gap < 2.6) hardCap = Math.min(hardCap, Math.max(0, playerAlong) + Math.max(0, gap - 1.0) * 1.8);
            if (stopFor < desired) desired = stopFor;
          }
        }

        // Gentle pull-away, firm braking; a near-zero gap brakes hardest
        const rate = desired < car.speedNow ? (car.speedNow - desired > 2 ? 6.0 : 4.5) : 2.1;
        car.speedNow += Math.max(-rate * dt, Math.min(rate * dt, desired - car.speedNow));
        if (car.speedNow > hardCap) car.speedNow = hardCap;
        if (car.speedNow < 0.001 && desired < 0.001) car.speedNow = 0;
        car.dist = (car.dist + car.speedNow * dt) % car.length;
      }
    }

    // Write active cars into their 200m cell buckets (see parkedBase).
    resetBuckets();
    for (const pk of parkedInside) {
      putCar(pk.kindIdx, pk.x, 0, pk.z, pk.mat, pk.colorHex);
    }

    for (let i = 0; i < movingCars.length; i += 1) {
      const car = movingCars[i];
      const dist = car.dist;
      const t = dist / car.length;

      const x = car.ax + (car.bx - car.ax) * t;
      const z = car.az + (car.bz - car.az) * t;

      let y = 0;
      if (car.elevated) {
        y = cityBridgeY(x, z + DEEPER);
        const yFront = cityBridgeY(x + car.ux * PITCH_HALF, z + car.uz * PITCH_HALF + DEEPER);
        const yBack = cityBridgeY(x - car.ux * PITCH_HALF, z - car.uz * PITCH_HALF + DEEPER);
        const dy = (yFront - yBack) / (PITCH_HALF * 2);
        scratchFwd.set(car.ux, dy, car.uz).normalize();
      } else {
        scratchFwd.set(car.ux, 0, car.uz);
      }
      car.yNow = y;

      scratchRight.crossVectors(UP_AXIS, scratchFwd).normalize();
      scratchUp.crossVectors(scratchFwd, scratchRight);
      scratchMat.makeBasis(scratchRight, scratchUp, scratchFwd);

      // Smoothly ease scale at the very start/end of a route segment so wrapping never pops,
      // and over the traffic-radius band so pooled cars never pop in beside Biggs
      const edgeLen = car.length * 0.12 < 7 ? car.length * 0.12 : 7;
      const distEnd = dist < car.length - dist ? dist : car.length - dist;
      let sc = bandScale(x, z);
      car.active = sc > 0;
      if (distEnd < edgeLen) {
        const u = distEnd / edgeLen;
        sc *= u * u * (3 - 2 * u);
      }
      if (sc < 1) {
        scratchScale.setScalar(sc < 0.001 ? 0.001 : sc);
        scratchMat.scale(scratchScale);
      }

      if (sc <= 0.001) continue; // pooled: not submitted at all
      scratchMat.setPosition(x, y, z);
      putCar(car.kindIdx, x, y, z, scratchMat, movingColors[i]);
      if (lightsOn) putLight(x, y, z, scratchMat);
    }

    // Interstate cars: same braking manners as street traffic (queue behind
    // the car ahead, brake for Biggs when he's in the lane at deck height —
    // the height check means traffic overhead never brakes for a car on the
    // street underneath, and vice versa)
    if (dt > 0) {
      for (let i = 0; i < highwayCars.length; i += 1) {
        const car = highwayCars[i];
        car.active = bandScale(car.x, car.z) > 0;
        if (!car.active) continue; // pooled outside the radius
        let desired = car.speed;
        let hardCap = Infinity;
        for (const other of highwayGroups.get(car.laneKey) ?? []) {
          if (other === car || !other.active) continue;
          let ahead = other.dist - car.dist;
          if (ahead <= 0) ahead += car.length;
          if (ahead > 70) continue;
          const gap = ahead - CAR_HALF_LENGTH * 2;
          const follow = other.speedNow + Math.sqrt(2 * 2.4 * Math.max(0, gap - 2.2));
          if (follow < desired) desired = follow;
          if (gap < 3.2) hardCap = Math.min(hardCap, other.speedNow + Math.max(0, gap - 1.2) * 1.8);
        }
        if (player && Math.abs(player.y - car.yNow) < 3.2) {
          const dx = player.x - car.x;
          const dz = player.z - car.z;
          const along = dx * car.ux + dz * car.uz;
          const side = dx * -car.uz + dz * car.ux;
          if (Math.abs(side) < 2.05 && along > -CAR_HALF_LENGTH - PLAYER_HALF_LENGTH && along < 80) {
            const gap = along - CAR_HALF_LENGTH - PLAYER_HALF_LENGTH;
            const playerAlong = player.vx * car.ux + player.vz * car.uz;
            const closing = Math.sqrt(2 * 2.4 * Math.max(0, gap - 2.2));
            const stopFor = Math.max(0, playerAlong) + closing;
            if (gap < 3.2) hardCap = Math.min(hardCap, Math.max(0, playerAlong) + Math.max(0, gap - 1.2) * 1.8);
            if (stopFor < desired) desired = stopFor;
          }
        }
        const rate = desired < car.speedNow ? (car.speedNow - desired > 2 ? 6.5 : 4.5) : 2.4;
        car.speedNow += Math.max(-rate * dt, Math.min(rate * dt, desired - car.speedNow));
        if (car.speedNow > hardCap) car.speedNow = hardCap;
        if (car.speedNow < 0.001 && desired < 0.001) car.speedNow = 0;
        car.dist = (car.dist + car.speedNow * dt) % car.length;
      }
    }
    for (let i = 0; i < highwayCars.length; i += 1) {
      const car = highwayCars[i];
      const arc = car.dir === 1 ? car.dist : car.length - car.dist;
      const at = highwayPointAt(car.route, car.cum, arc);
      // Heading in city coords, then the right-hand lane offset (±5.5m)
      const hr = at.tr * car.dir;
      const ho = at.to * car.dir;
      const laneR = at.r + ho * 5.5;
      const laneO = at.o - hr * 5.5;
      const x = -laneR;
      const z = laneO;
      // Pitch from deck height a half-wheelbase ahead/behind along the route
      const aheadPt = highwayPointAt(car.route, car.cum, arc + car.dir * PITCH_HALF);
      const behindPt = highwayPointAt(car.route, car.cum, arc - car.dir * PITCH_HALF);
      const dy = (aheadPt.y - behindPt.y) / (PITCH_HALF * 2);
      // Scene heading: x = -r, z = o
      scratchFwd.set(-hr, dy, ho).normalize();
      car.x = x;
      car.z = z;
      car.ux = -hr;
      car.uz = ho;
      car.yNow = at.y;
      scratchRight.crossVectors(UP_AXIS, scratchFwd).normalize();
      scratchUp.crossVectors(scratchFwd, scratchRight);
      scratchMat.makeBasis(scratchRight, scratchUp, scratchFwd);
      let sc = 1;
      {
        // Fade in/out at the route ends (interchange mouths, turnaround
        // wrap) and over the traffic-radius band, so cars never pop
        sc = bandScale(x, z);
        car.active = sc > 0;
        if (!car.ring) {
          const edgeLen = 14;
          const distEnd = Math.min(car.dist, car.length - car.dist);
          if (distEnd < edgeLen) {
            const u = distEnd / edgeLen;
            sc *= u * u * (3 - 2 * u);
          }
        }
        if (sc < 1) {
          scratchScale.setScalar(Math.max(0.001, sc));
          scratchMat.scale(scratchScale);
        }
      }
      if (sc <= 0.001) continue; // pooled: not submitted at all
      scratchMat.setPosition(x, at.y, z);
      putCar(car.kindIdx, x, at.y, z, scratchMat, highwayColors[i]);
      if (lightsOn) putLight(x, at.y, z, scratchMat);
    }

    for (const pool of carPools) finalizeBuckets(pool, true);
    finalizeBuckets(lightPool, lightsOn);
  };

  // Seed initial moving car transforms at time = 0
  update(0, 0);

  const dispose = (): void => {
    for (const pool of [...carPools, lightPool]) for (const b of pool) b.mesh.dispose();
    for (const geo of carGeos) geo.dispose();
    lightsGeo.dispose();
    carMat.dispose();
    lightsMat.dispose();
  };

  // Parked cars are solid: axis-aligned footprints (they all park along a
  // street), a touch padded so the player's collision circles meet the body.
  const parkedColliders = parked.map((p) => {
    const alongOut = Math.abs(p.do_) > Math.abs(p.dr);
    return {
      r: p.r,
      o: p.o,
      halfW: alongOut ? 0.95 : 2.3,
      halfD: alongOut ? 2.3 : 0.95,
    };
  });

  const solidsNear = (px: number, pz: number, yAboveStreet: number) => {
    // Player in vehicle state coords; traffic scene z = state z - DEEPER
    const sceneZ = pz - DEEPER;
    const out: { x0: number; x1: number; z0: number; z1: number }[] = [];
    const addCar = (x: number, z: number, ux: number, uz: number) => {
      if (Math.hypot(x - px, z - sceneZ) > 34) return;
      // Three body rects along the car, like the other driveable cars
      for (const along of [-1.55, 0, 1.55]) {
        const cx = x + ux * along;
        const cz = z + uz * along + DEEPER;
        const ext = 0.92;
        out.push({ x0: cx - ext, x1: cx + ext, z0: cz - ext, z1: cz + ext });
      }
    };
    for (const car of movingCars) {
      if (!car.active || Math.abs(car.yNow - yAboveStreet) > 3.2) continue;
      const t = car.dist / car.length;
      addCar(car.ax + (car.bx - car.ax) * t, car.az + (car.bz - car.az) * t, car.ux, car.uz);
    }
    for (const car of highwayCars) {
      if (!car.active || Math.abs(car.yNow - yAboveStreet) > 3.2) continue;
      addCar(car.x, car.z, car.ux, car.uz);
    }
    return out;
  };

  return {
    group,
    parkedColliders,
    update,
    solidsNear,
    activeCounts: () => ({
      moving: movingCars.filter((c) => c.active).length,
      highway: highwayCars.filter((c) => c.active).length,
      parked: parkedActive,
      total: movingCars.length + highwayCars.length + parkedBase.length,
    }),
    dispose,
  };
}
