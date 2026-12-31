/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DEEPER } from './houseSize';
import { crossing, JEFFERSON, river, type Spot } from './city/river';
import { CENTENNIAL_PARK, inCentennialPark, inLakeWatauga, parthenonGroundY } from './city/centennialData';
import { inLockerRoom } from './city/lockerRoomData';
import { civicGroundY, inCivicGrounds } from './city/civicData';
import { inNashvilleYards, NASHVILLE_YARDS } from './city/nashvilleYardsData';
import { inTheGulch } from './city/gulchData';
import {
  HIGHWAY_RAMPS,
  HIGHWAY_ROUTES,
  highwayDistance,
  rampDistance,
} from './city/highwayData';
import type { DriveBoundary, SolidRect } from './driveVehicles';

/**
 * Driving Nashville: where the streets are, how high the bridges sit, and what
 * you can bump into. Pure numbers in the city's own coordinates ([right, out]
 * metres from the front of the house), converted to vehicle state coordinates
 * (x = -right, z = out + DEEPER) at the edges. No three.js, so it can be
 * tested headlessly.
 *
 * The ground shader already draws a street grid every 78m (BLOCK in
 * city/shaders.ts), lined up on Broadway and 214m out, so the drivable
 * network is that grid wherever there's dry land, plus the bridges and a few
 * connectors the grid doesn't cover (the elevator exit, the riverfront), plus
 * the interstates and their ramps (city/highwayData.ts). Highways stack over
 * the street grid, so ground height is resolved against the height the car
 * is already at: pass currentY and a car on the deck stays on the deck while
 * traffic underneath stays on the street.
 */

export const CITY_STREET_Y = -62;

/** The car elevator platform in the garage, in vehicle state coordinates */
export const ELEVATOR = { x: -9.28, z: 3.35, halfW: 1.9, halfD: 2.9 };

export const CITY_BLOCK = 78;
const BLOCK = CITY_BLOCK;
export const CITY_GRID_R = -6; // Broadway
const GRID_R = CITY_GRID_R;
export const CITY_GRID_O = 214;
const GRID_O = CITY_GRID_O;
const STREET_HALF = 8.5;

export const toCity = (x: number, z: number): Spot => [-x, z - DEEPER];
export const toState = (r: number, o: number): { x: number; z: number } => ({ x: -r, z: o + DEEPER });

export interface CitySegment {
  a: Spot;
  b: Spot;
  half: number;
  /** Deck height over the street, for bridges; 0 on the flat */
  deck: number;
  /** How far the ramps run past each end of the flat deck */
  ramp: number;
  /** Half the flat deck's length along the segment */
  flat: number;
}

function bridge(a: Spot, b: Spot, half: number, deck: number, ramp: number, flat: number): CitySegment {
  return { a, b, half, deck, ramp, flat };
}

function roadBridgeSegment(right: number, wide: number, way?: Spot): CitySegment {
  const { at, across } = crossing(right);
  const dir = way ?? across;
  const reach = 112 + 80;
  return bridge(
    [at[0] - dir[0] * reach, at[1] - dir[1] * reach],
    [at[0] + dir[0] * reach, at[1] + dir[1] * reach],
    wide,
    8,
    80,
    112
  );
}

function archSegment(): CitySegment {
  const { at, across } = crossing(-214);
  const reach = 118 + 110;
  return bridge(
    [at[0] - across[0] * reach, at[1] - across[1] * reach],
    [at[0] + across[0] * reach, at[1] + across[1] * reach],
    12,
    9,
    110,
    118
  );
}

/**
 * The walking bridge at the bottom of Broadway, wide enough to drive. Its deck
 * runs the whole [50, 26] -> [-62, 228] span with a 34m ramp past each end
 * (city/bridges.ts roadway()), so the segment is stretched by the ramps and
 * the flat deck is the original half-span.
 */
function walkingBridgeSegment(): CitySegment {
  const a: Spot = [50, 26];
  const b: Spot = [-62, 228];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ux = (b[0] - a[0]) / length;
  const uy = (b[1] - a[1]) / length;
  const ramp = 34;
  return bridge(
    [a[0] - ux * ramp, a[1] - uy * ramp],
    [b[0] + ux * ramp, b[1] + uy * ramp],
    5.4,
    10,
    ramp,
    length / 2
  );
}

/** Every bridge a car can take, matching city/bridges.ts */
export const CITY_BRIDGES: CitySegment[] = [
  walkingBridgeSegment(),
  archSegment(),
  roadBridgeSegment(418, 10),
  roadBridgeSegment(476, 13),
  roadBridgeSegment(JEFFERSON, 10, [0, 1]),
];

/** Connectors the street grid doesn't draw: out of the elevator, along the riverfront */
export const CITY_CONNECTORS: CitySegment[] = [
  // Tunnel out from under the garage, then north to the riverfront
  bridge([9.28, -6], [9.28, 24], 5, 0, 0, 0),
  // Riverfront drive, from the west East Bank avenue (r -84) east past the house tower to the r 150 avenue
  bridge([-84, 24], [158, 24], 7, 0, 0, 0),
  // West avenue connecting Riverfront Drive straight onto the East Bank street grid (r -84)
  bridge([-84, -20], [-84, 24], 7, 0, 0, 0),
  // East avenue connecting Riverfront Drive onto the East Bank street grid (r 150)
  bridge([150, -20], [150, 58], 7, 0, 0, 0),
  // Broadway carries on south to the riverfront landing
  bridge([-6, 196], [-6, 256], 9, 0, 0, 0),
  // Printer's Alley: historic brick music alley between Church St (r 150) and Union St (r 228)
  bridge([150, 331], [228, 331], 5.5, 0, 0, 0),
  // Jefferson Street south from its bridge to the campus grid
  bridge([JEFFERSON, 850], [JEFFERSON, 980], 9, 0, 0, 0),
  // Jefferson bridge landing link (was a 28m non-drivable gap)
  bridge([930, 526], [1008, 542], 8, 0, 0, 0),
  // Bridge landings onto the street grid
  bridge([-62, 228], [-6, 228], 7, 0, 0, 0),
  bridge([-303, 303], [-318, 292], 8, 0, 0, 0),
  bridge([-125, -117], [-162, -98], 8, 0, 0, 0),
  bridge([321, 401], [306, 370], 8, 0, 0, 0),
  bridge([515, 69], [540, 58], 8, 0, 0, 0),
  bridge([373, 433], [384, 448], 8, 0, 0, 0),
  bridge([579, 109], [618, 58], 8, 0, 0, 0),
  // Murfreesboro Pike, diagonal off the East Bank grid toward the airport
  bridge([774, -98], [880, -175], 9, 0, 0, 0),
  bridge([880, -175], [940, -215], 9, 0, 0, 0),
  // Airport west loop, with spurs in to the terminal drive at both ends
  bridge([940, -140], [940, -370], 8, 0, 0, 0),
  bridge([940, -140], [985, -140], 7, 0, 0, 0),
  bridge([940, -370], [985, -370], 7, 0, 0, 0),
  // Terminal drive, tied back to the loop north and south
  bridge([982, -160], [982, -350], 6, 0, 0, 0),
  bridge([940, -160], [982, -160], 7, 0, 0, 0),
  bridge([940, -350], [982, -350], 7, 0, 0, 0),
  // Parking spur west from the loop, past the garages
  bridge([940, -255], [875, -255], 7, 0, 0, 0),
];

function segmentDistance(r: number, o: number, seg: CitySegment): { dist: number; along: number; length: number } {
  const dr = seg.b[0] - seg.a[0];
  const d0 = seg.b[1] - seg.a[1];
  const length = Math.hypot(dr, d0);
  const t = Math.min(1, Math.max(0, ((r - seg.a[0]) * dr + (o - seg.a[1]) * d0) / (length * length)));
  const er = r - (seg.a[0] + dr * t);
  const eo = o - (seg.a[1] + d0 * t);
  return { dist: Math.hypot(er, eo), along: (t - 0.5) * length, length };
}

const nearGridLine = (value: number, origin: number) => {
  const k = Math.round((value - origin) / BLOCK);
  return Math.abs(value - (origin + k * BLOCK));
};

export interface CityRegion {
  r0: number;
  r1: number;
  o0: number;
  o1: number;
}

/** Where the street grid is drivable. The river check keeps cars out of the water between bridges. */
export const CITY_REGIONS: CityRegion[] = [
  { r0: -440, r1: 660, o0: 186, o1: 1030 }, // downtown, the Capitol, the library
  { r0: -200, r1: 820, o0: -440, o1: 76 }, // East Bank, stadiums, under the house
  { r0: 420, r1: 980, o0: 76, o1: 580 }, // Oracle campus and the way to Jefferson
  { r0: 720, r1: 1300, o0: 700, o1: 1600 }, // North Nashville, Fisk, Tennessee State
  { r0: 600, r1: 800, o0: 500, o1: 960 }, // the Capitol and Bicentennial Mall, east of the downtown grid's old edge
  { r0: -640, r1: -300, o0: 560, o1: 660 }, // West End Ave west to Centennial Park, under the loop
  { r0: -430, r1: -300, o0: 340, o1: 660 }, // 25th Ave S down the east side of Centennial Park
];

/**
 * Multi-block stadiums, arenas, hills, and campuses whose interiors have no
 * through-streets. Their perimeter avenues stay open and drivable.
 */
export const CITY_SUPERBLOCKS: CityRegion[] = [
  { r0: 162, r1: 450, o0: -164, o1: 110 }, // Titans' old stadium
  { r0: 162, r1: 450, o0: -440, o1: -188 }, // Titans' new stadium
  { r0: 394, r1: 530, o0: 614, o1: 750 }, // First Horizon Park (Sounds)
  { r0: 628, r1: 764, o0: 536, o1: 672 }, // State Capitol Hill
  { r0: 646, r1: 754, o0: 691, o1: 751 }, // Bicentennial Mall south lawn
  { r0: 646, r1: 754, o0: 769, o1: 829 }, // Bicentennial Mall middle lawn
  { r0: 646, r1: 754, o0: 847, o1: 907 }, // Bicentennial Mall north lawn
  { r0: -152, r1: -16, o0: 536, o1: 672 }, // Bridgestone Arena
  { r0: -308, r1: -94, o0: 150, o1: 282 }, // Ascend Amphitheater & lawn
  { r0: 628, r1: 920, o0: 146, o1: 440 }, // Oracle East Bank campus
  { r0: 1018, r1: 1154, o0: 1004, o1: 1218 }, // Fisk University quad
  { r0: 784, r1: 920, o0: 1316, o1: 1530 }, // TSU football stadium
  { r0: 920, r1: 1155, o0: 1394, o1: 1550 }, // Tennessee State University campus
  { r0: 864, r1: 1460, o0: -520, o1: -108 }, // BNA Airport terminal, garages, and airfield
  { ...CENTENNIAL_PARK }, // Centennial Park: lawn, lake and Parthenon, streets round it
  { ...NASHVILLE_YARDS }, // Nashville Yards: towers and plaza, streets round it
  { r0: -100, r1: -56, o0: 381, o1: 437 }, // Schermerhorn Symphony Center (crosses Demonbreun)
  { r0: -241, r1: -166, o0: 545, o1: 655 }, // Music City Center (crosses 5th Ave; plaza + KVB stay open)
];

export function inCitySuperblock(r: number, o: number, pad = 0): boolean {
  return CITY_SUPERBLOCKS.some(
    (b) => r >= b.r0 - pad && r <= b.r1 + pad && o >= b.o0 - pad && o <= b.o1 + pad
  );
}

/**
 * Signed distance from [r, o] to the outer edge of the nearest non-grid
 * connector or bridge corridor. Negative means inside the corridor.
 */
export function streetCorridorClearance(r: number, o: number): number {
  let best = Infinity;
  for (const seg of CITY_CONNECTORS) {
    const d = segmentDistance(r, o, seg).dist - seg.half;
    if (d < best) best = d;
  }
  for (const seg of CITY_BRIDGES) {
    const d = segmentDistance(r, o, seg).dist - seg.half;
    if (d < best) best = d;
  }
  return best;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function onGrid(r: number, o: number, margin: number): boolean {
  if (!CITY_REGIONS.some((g) => r >= g.r0 && r <= g.r1 && o >= g.o0 && o <= g.o1)) return false;
  if (inCitySuperblock(r, o, 0)) return false;
  if (nearGridLine(r, GRID_R) > STREET_HALF - margin && nearGridLine(o, GRID_O) > STREET_HALF - margin) return false;
  const shore = river(r, o).shore;
  // Street centrelines stay drivable through the shore rule's pinch points
  if (nearGridLine(r, GRID_R) < 2.5 || nearGridLine(o, GRID_O) < 2.5) return shore >= 3 - margin;
  return shore >= 10 - margin;
}

/**
 * The street-level network: grid, connectors and bridges, no highways.
 * On foot (`walk`) a bridge deck never widens past its real edge: the old
 * walk margin stretched every bridge 1.6m wider than the deck, and the
 * ground out there fell back to street level — nine metres over the
 * river — which is how Biggs ended up walking on air on the water.
 */
function onStreetNetwork(r: number, o: number, margin: number, walk = false): boolean {
  if (onGrid(r, o, margin)) return true;
  for (const seg of CITY_CONNECTORS) {
    if (segmentDistance(r, o, seg).dist <= seg.half - margin) return true;
  }
  for (const seg of CITY_BRIDGES) {
    const edge = walk && seg.deck > 0 ? Math.max(margin, 0.3) : margin;
    if (segmentDistance(r, o, seg).dist <= seg.half - edge) return true;
  }
  return false;
}

/** On a bridge deck itself (not beside it), where crossing the river is fine */
function onBridgeDeck(r: number, o: number): boolean {
  return CITY_BRIDGES.some(
    (seg) => seg.deck > 0 && segmentDistance(r, o, seg).dist <= seg.half - 0.3
  );
}

/** Can a wheel be here? `margin` shrinks streets for the car's width. State coordinates in. */
export function isCityDrivable(x: number, z: number, margin = 0): boolean {
  const [r, o] = toCity(x, z);
  if (onStreetNetwork(r, o, margin)) return true;
  const route = highwayDistance(r, o);
  if (route.route && route.dist <= route.route.half - margin) return true;
  const ramp = rampDistance(r, o);
  return !!ramp.ramp && ramp.dist <= ramp.ramp.half - margin;
}

/**
 * Can a person on foot be here, at street level? Like drivable, but the
 * highway routes never add walkability — you can walk under the viaduct on
 * the street below, and up the foot of a ramp until it climbs past 1.5m,
 * but you cannot wander onto the deck or along I-440. State coordinates in.
 */
export function isCityWalkable(x: number, z: number, margin = 0): boolean {
  const [r, o] = toCity(x, z);
  // Park lawns, paths and the Yards plaza are for walking; the lake is not
  if (inCentennialPark(r, o, -margin)) {
    return !inLakeWatauga(r, o, 0.5 + Math.max(0, margin));
  }
  if (inNashvilleYards(r, o, -margin)) return true;
  // The Gulch sidewalks, restaurant patios and mural photo spot are for
  // walking; towers and the rail fences stay solid through colliders
  if (inTheGulch(r, o, -margin)) return true;
  // The Locker Room lot, walkway and sidewalk are for walking; the
  // building and parked cars stay solid through the collider list
  if (inLockerRoom(r, o, -margin)) return true;
  // Civic landmark plazas, steps and market aisles are for walking;
  // the buildings and stalls stay solid through the collider list
  if (inCivicGrounds(r, o, -margin)) return true;
  // The river stops him at the bank. Only a bridge deck carries him over:
  // streets and connectors that clip the shoreline never put him on water.
  if (river(r, o).shore < 0.5 && !onBridgeDeck(r, o)) return false;
  if (onStreetNetwork(r, o, margin, true)) return true;
  const ramp = rampDistance(r, o);
  return !!ramp.ramp && ramp.y <= 1.5 && ramp.dist <= ramp.ramp.half - Math.max(margin, 0.3);
}

/**
 * Projects a candidate point inside a street strip [rLo, rHi] x [oLo, oHi] out
 * past the river shoreline (`shore >= minShore`) along the shore's outward gradient.
 */
function projectOutOfRiver(
  pr: number,
  po: number,
  rLo: number,
  rHi: number,
  oLo: number,
  oHi: number,
  minShore: number
): [number, number] | null {
  let qr = pr;
  let qo = po;
  const h = 0.05;
  for (let iter = 0; iter < 6; iter += 1) {
    const s = river(qr, qo).shore;
    if (s >= minShore) return [qr, qo];
    const deficit = minShore - s + 1e-3;
    const gx = (river(qr + h, qo).shore - river(qr - h, qo).shore) / (2 * h);
    const gy = (river(qr, qo + h).shore - river(qr, qo - h).shore) / (2 * h);
    const gLen = Math.hypot(gx, gy);
    if (gLen < 1e-5) break;
    const nx = gx / gLen;
    const ny = gy / gLen;
    const nr = clamp(qr + nx * deficit, rLo, rHi);
    const no = clamp(qo + ny * deficit, oLo, oHi);
    const achieved = (nr - qr) * nx + (no - qo) * ny;
    qr = nr;
    qo = no;
    if (achieved < deficit * 0.95) {
      const rem = deficit - achieved;
      if (Math.abs(nr - rLo) < 1e-6 || Math.abs(nr - rHi) < 1e-6) {
        if (Math.abs(ny) > 0.15) qo = clamp(qo + Math.sign(ny) * (rem / Math.abs(ny)), oLo, oHi);
      } else if (Math.abs(no - oLo) < 1e-6 || Math.abs(no - oHi) < 1e-6) {
        if (Math.abs(nx) > 0.15) qr = clamp(qr + Math.sign(nx) * (rem / Math.abs(nx)), rLo, rHi);
      }
    }
  }
  return river(qr, qo).shore >= minShore - 1e-3 ? [qr, qo] : null;
}

/**
 * Builds a continuous drivable-network boundary for Nashville so a wheel off a
 * curb is pushed back by the exact penetration depth along the true inward normal.
 */
export function createCityBoundary(margin: number): DriveBoundary {
  const EPS = 1e-4;
  const streetHalf = STREET_HALF - margin;
  const streetHalfInset = Math.max(0, streetHalf - EPS);
  const minShore = 10 - margin + EPS;

  const contains = (x: number, z: number) => isCityDrivable(x, z, margin);

  const pushIn = (x: number, z: number): { x: number; z: number } | null => {
    const [r, o] = toCity(x, z);
    if (isCityDrivable(x, z, margin)) return { x, z };

    let bestDistSq = Infinity;
    let bestR = 0;
    let bestO = 0;
    let found = false;

    const considerPoint = (pr: number, po: number) => {
      const dr = pr - r;
      const do_ = po - o;
      const dSq = dr * dr + do_ * do_;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestR = pr;
        bestO = po;
        found = true;
      }
    };

    const considerCapsule = (a: readonly number[], b: readonly number[], half: number) => {
      const rad = half - margin;
      if (rad <= 0) return;
      const dr = b[0] - a[0];
      const d0 = b[1] - a[1];
      const lenSq = dr * dr + d0 * d0;
      const t = lenSq > 1e-8 ? clamp(((r - a[0]) * dr + (o - a[1]) * d0) / lenSq, 0, 1) : 0;
      const cr = a[0] + dr * t;
      const co = a[1] + d0 * t;
      const er = r - cr;
      const eo = o - co;
      const dist = Math.hypot(er, eo);
      const radInset = Math.max(0, rad - EPS);
      if (dist <= radInset) {
        considerPoint(r, o);
      } else {
        const s = radInset / dist;
        considerPoint(cr + er * s, co + eo * s);
      }
    };

    for (const seg of CITY_CONNECTORS) considerCapsule(seg.a, seg.b, seg.half);
    for (const seg of CITY_BRIDGES) considerCapsule(seg.a, seg.b, seg.half);
    // Highway decks and ramps are capsules too, sampled along their
    // centrelines; the scene's barrier clamping keeps a deck car from being
    // pushed sideways off the edge in the first place
    for (const route of HIGHWAY_ROUTES) {
      for (let i = 1; i < route.points.length; i += 1) {
        considerCapsule(route.points[i - 1], route.points[i], route.half);
      }
    }
    for (const ramp of HIGHWAY_RAMPS) {
      for (let i = 1; i < ramp.points.length; i += 1) {
        considerCapsule(ramp.points[i - 1], ramp.points[i], ramp.half);
      }
    }

    if (streetHalf > 0) {
      const considerGridStrip = (
        pr: number,
        po: number,
        rLo: number,
        rHi: number,
        oLo: number,
        oHi: number
      ) => {
        const dSq0 = (pr - r) * (pr - r) + (po - o) * (po - o);
        if (dSq0 >= bestDistSq) return;
        if (river(pr, po).shore >= minShore) {
          if (onGrid(pr, po, margin)) considerPoint(pr, po);
          return;
        }
        const shifted = projectOutOfRiver(pr, po, rLo, rHi, oLo, oHi, minShore);
        if (shifted && onGrid(shifted[0], shifted[1], margin)) {
          considerPoint(shifted[0], shifted[1]);
        }
      };

      for (const g of CITY_REGIONS) {
        const rMin = g.r0 + 1e-5;
        const rMax = g.r1 - 1e-5;
        const oMin = g.o0 + 1e-5;
        const oMax = g.o1 - 1e-5;
        const gr = clamp(r, rMin, rMax);
        const go = clamp(o, oMin, oMax);
        if ((gr - r) * (gr - r) + (go - o) * (go - o) >= bestDistSq) continue;

        const k0 = Math.round((gr - GRID_R) / BLOCK);
        for (let k = k0 - 1; k <= k0 + 1; k += 1) {
          const rc = GRID_R + k * BLOCK;
          const rLo = Math.max(rMin, rc - streetHalfInset);
          const rHi = Math.min(rMax, rc + streetHalfInset);
          if (rLo > rHi) continue;
          considerGridStrip(clamp(r, rLo, rHi), go, rLo, rHi, oMin, oMax);
        }

        const m0 = Math.round((go - GRID_O) / BLOCK);
        for (let m = m0 - 1; m <= m0 + 1; m += 1) {
          const oc = GRID_O + m * BLOCK;
          const oLo = Math.max(oMin, oc - streetHalfInset);
          const oHi = Math.min(oMax, oc + streetHalfInset);
          if (oLo > oHi) continue;
          considerGridStrip(gr, clamp(o, oLo, oHi), rMin, rMax, oLo, oHi);
        }
      }
    }

    return found ? toState(bestR, bestO) : null;
  };

  return { contains, pushIn };
}

/**
 * How high the road is here: street level, up on a bridge deck, or up on a
 * highway deck or ramp. State coordinates in; `currentY` is the height above
 * street level the caller is already at. Roads now stack — the loop deck
 * crosses streets, I-65 South crosses I-440 — so when several surfaces cover
 * the point, the one closest to currentY wins: a car on the deck (currentY
 * ~9) stays up, traffic underneath (currentY ~0) stays on the street, and a
 * car climbing a ramp follows it up from the foot. Without currentY the old
 * behaviour stands (bridge decks lift you, streets under viaducts don't),
 * except that a point covered only by a highway takes the deck height.
 */
/** Bridge deck/ramp elevation above street level (ignores highways overhead and crossing streets underneath). */
export function cityBridgeY(x: number, z: number): number {
  const [r, o] = toCity(x, z);
  let bridgeRise = 0;
  for (const seg of CITY_BRIDGES) {
    const { dist, along, length } = segmentDistance(r, o, seg);
    if (dist > seg.half) continue;
    const flat = seg.flat > 0 ? seg.flat : length / 2 - seg.ramp;
    const past = Math.abs(along) - flat;
    let rise: number;
    if (past <= 0) {
      rise = seg.deck;
    } else if (past >= seg.ramp) {
      rise = 0;
    } else {
      const t = 1 - past / Math.max(1, seg.ramp);
      rise = 0.12 + (seg.deck - 0.12) * t;
    }
    bridgeRise = Math.max(bridgeRise, rise);
  }
  return bridgeRise;
}

export function cityGroundY(x: number, z: number, currentY?: number): number {
  const [r, o] = toCity(x, z);
  let bridgeRise = 0;
  for (const seg of CITY_BRIDGES) {
    const { dist, along, length } = segmentDistance(r, o, seg);
    if (dist > seg.half) continue;
    const flat = seg.flat > 0 ? seg.flat : length / 2 - seg.ramp;
    const past = Math.abs(along) - flat;
    let rise: number;
    if (past <= 0) {
      rise = seg.deck;
    } else if (past >= seg.ramp) {
      rise = 0;
    } else {
      // The ramp geometry (city/bridges.ts roadway()) is a straight slope from
      // a 0.12m lip at the foot up to the deck, so the ground is that line —
      // a smoothstep here sank/floated the car by up to ~0.9m mid-ramp.
      const t = 1 - past / Math.max(1, seg.ramp);
      rise = 0.12 + (seg.deck - 0.12) * t;
    }
    // Driving UNDER a bridge on a crossing street: no lift onto the deck.
    // A caller already up at deck height is on the bridge, not under it, so
    // the crossing rule only applies at street level (or when unspecified).
    // A grid line the bridge runs ALONG is its own avenue, not a crossing
    // street (Jefferson St bridge sits on the r=1008 avenue its whole
    // length — treating that as a crossing kept him at street height
    // under the deck). Only a line the bridge crosses counts.
    const segLen = Math.max(1, length);
    const dirR = Math.abs(seg.b[0] - seg.a[0]) / segLen;
    const dirO = Math.abs(seg.b[1] - seg.a[1]) / segLen;
    const onCrossingStreet =
      (currentY === undefined || currentY < 2.5) &&
      rise > 2.5 &&
      Math.abs(along) > flat * 0.55 &&
      ((nearGridLine(r, GRID_R) < 4 && dirR > 0.5) ||
        (nearGridLine(o, GRID_O) < 4 && dirO > 0.5) ||
        CITY_CONNECTORS.some((c) => segmentDistance(r, o, c).dist < 4));
    if (!onCrossingStreet) bridgeRise = Math.max(bridgeRise, rise);
  }

  const parthenonY = parthenonGroundY(r, o);
  const civicY = civicGroundY(r, o);
  const route = highwayDistance(r, o);
  const ramp = rampDistance(r, o);
  const routeY = route.route && route.dist <= route.route.half ? route.y : null;
  const rampY = ramp.ramp && ramp.dist <= ramp.ramp.half ? ramp.y : null;

  if (currentY === undefined) {
    if (civicY !== null) return CITY_STREET_Y + civicY;
    if (parthenonY !== null) return CITY_STREET_Y + parthenonY;
    if (bridgeRise > 0) return CITY_STREET_Y + bridgeRise;
    const deckY = Math.max(routeY ?? 0, rampY ?? 0);
    if (deckY > 0 && !onStreetNetwork(r, o, 0)) return CITY_STREET_Y + deckY;
    return CITY_STREET_Y;
  }

  // The Parthenon steps: a tread within a stride below his feet is the
  // ground, so he climbs them instead of walking through at lawn level
  if (parthenonY !== null && currentY > parthenonY - 0.62 && currentY < parthenonY + 2.5) {
    return CITY_STREET_Y + parthenonY;
  }
  if (civicY !== null && currentY > civicY - 0.62 && currentY < civicY + 2.5) {
    return CITY_STREET_Y + civicY;
  }
  // Stacked surfaces: street always counts (so a street-level car pushed
  // under a deck never pops up onto it), plus every deck covering the point
  const candidates = [0];
  if (parthenonY !== null) candidates.push(parthenonY);
  if (civicY !== null) candidates.push(civicY);
  if (bridgeRise > 0) candidates.push(bridgeRise);
  if (routeY !== null) candidates.push(routeY);
  if (rampY !== null) candidates.push(rampY);
  let best = 0;
  for (const candidate of candidates) {
    if (Math.abs(candidate - currentY) < Math.abs(best - currentY)) best = candidate;
  }
  // Ground-level highway (I-440's cut, a ramp foot, a leg's turnaround) sits
  // a fraction above the street; a car merging onto it from street level
  // should ride on it, not sink into it. Bridge ramps too: without this the
  // street candidate always won from street level, so he walked/drove the
  // whole crossing at street height — under the deck, on air over the river.
  // The foot lifts him a fraction, then closest-surface hysteresis tracks
  // the ramp up to the deck and back down.
  if (best === 0 && currentY < 2) {
    const groundDeck = Math.max(
      bridgeRise > 0 && bridgeRise <= 1.2 ? bridgeRise : 0,
      routeY !== null && routeY <= 1.2 ? routeY : 0,
      rampY !== null && rampY <= 1.2 ? rampY : 0
    );
    if (groundDeck > 0) best = groundDeck;
  }
  return CITY_STREET_Y + best;
}

/**
 * Is this point up on a highway deck or ramp, at about `yAboveStreet`? The
 * scene uses it to clamp a deck car inside the barriers instead of letting
 * the street-level boundary logic push it off the edge. State coordinates in.
 */
export function isOnHighwayDeck(x: number, z: number, yAboveStreet: number): boolean {
  if (yAboveStreet <= 3) return false;
  const [r, o] = toCity(x, z);
  const route = highwayDistance(r, o);
  if (route.route && route.dist <= route.route.half && Math.abs(route.y - yAboveStreet) < 2.5) {
    return true;
  }
  const ramp = rampDistance(r, o);
  return !!ramp.ramp && ramp.dist <= ramp.ramp.half && Math.abs(ramp.y - yAboveStreet) < 2.5;
}

/** A building footprint in city coordinates, as the skyline builds them */
export interface CitySolid {
  r: number;
  o: number;
  halfW: number;
  halfD: number;
  /**
   * Exempt from the street-corridor carve: curbside parked cars sit IN
   * the street by design, and carving the corridor out of them made
   * them ghost cars you could drive straight through.
   */
  noCarve?: boolean;
}

export interface CitySolidIndex {
  cells: Map<string, SolidRect[]>;
}

const CELL = 78;

/**
 * Highway corridors that carve building solids: the ground-level route
 * (I-440) and every ramp, whose descending ribbon would otherwise run into
 * invisible building walls. Elevated routes do not carve — the street-level
 * buildings under the loop stay solid, as they should.
 */
const HIGHWAY_CARVE_SEGS: {
  a: [number, number, number];
  b: [number, number, number];
  half: number;
  r0: number;
  r1: number;
  o0: number;
  o1: number;
}[] = [];
for (const route of HIGHWAY_ROUTES) {
  if (route.elevated) continue;
  for (let i = 1; i < route.points.length; i += 1) {
    const a = route.points[i - 1];
    const b = route.points[i];
    HIGHWAY_CARVE_SEGS.push({
      a,
      b,
      half: route.half,
      r0: Math.min(a[0], b[0]),
      r1: Math.max(a[0], b[0]),
      o0: Math.min(a[1], b[1]),
      o1: Math.max(a[1], b[1]),
    });
  }
}
for (const ramp of HIGHWAY_RAMPS) {
  for (let i = 1; i < ramp.points.length; i += 1) {
    const a = ramp.points[i - 1];
    const b = ramp.points[i];
    HIGHWAY_CARVE_SEGS.push({
      a,
      b,
      half: ramp.half,
      r0: Math.min(a[0], b[0]),
      r1: Math.max(a[0], b[0]),
      o0: Math.min(a[1], b[1]),
      o1: Math.max(a[1], b[1]),
    });
  }
}

/** Buckets building footprints so a collision check only looks at the block the car is on */
export function buildCitySolidIndex(solids: CitySolid[]): CitySolidIndex {
  const cells = new Map<string, SolidRect[]>();
  // Landmark AABBs often sit across streets/connectors (Arts Center on the
  // riverfront, Capitol hill over avenues, footprints under bridge decks).
  // Carve the street corridors out of every solid so GPS routes are actually
  // driveable; the building stays solid everywhere off-street.
  const carve = (s: CitySolid): SolidRect[] => {
    let pieces: { r0: number; r1: number; o0: number; o1: number }[] = [
      { r0: s.r - s.halfW, r1: s.r + s.halfW, o0: s.o - s.halfD, o1: s.o + s.halfD },
    ];
    const splitBand = (axis: 'r' | 'o', centre: number, half: number) => {
      const next: typeof pieces = [];
      for (const pc of pieces) {
        const lo = axis === 'r' ? pc.r0 : pc.o0;
        const hi = axis === 'r' ? pc.r1 : pc.o1;
        if (centre + half <= lo || centre - half >= hi) { next.push(pc); continue; }
        if (centre - half > lo) next.push(axis === 'r' ? { ...pc, r1: centre - half } : { ...pc, o1: centre - half });
        if (centre + half < hi) next.push(axis === 'r' ? { ...pc, r0: centre + half } : { ...pc, o0: centre + half });
      }
      pieces = next;
    };
    for (let k = Math.floor((s.r - s.halfW - GRID_R) / BLOCK); k <= Math.ceil((s.r + s.halfW - GRID_R) / BLOCK); k += 1) {
      splitBand('r', GRID_R + k * BLOCK, 7);
    }
    for (let m = Math.floor((s.o - s.halfD - GRID_O) / BLOCK); m <= Math.ceil((s.o + s.halfD - GRID_O) / BLOCK); m += 1) {
      splitBand('o', GRID_O + m * BLOCK, 7);
    }
    // Carve an axis-aligned rectangle [hr0..hr1] × [ho0..ho1] out of current pieces
    const carveRect = (hr0: number, hr1: number, ho0: number, ho1: number) => {
      const next: typeof pieces = [];
      for (const pc of pieces) {
        const cr0 = Math.max(pc.r0, hr0);
        const cr1 = Math.min(pc.r1, hr1);
        const co0 = Math.max(pc.o0, ho0);
        const co1 = Math.min(pc.o1, ho1);
        if (cr0 >= cr1 || co0 >= co1) {
          next.push(pc);
          continue;
        }
        if (pc.o0 < co0) next.push({ r0: pc.r0, r1: pc.r1, o0: pc.o0, o1: co0 });
        if (co1 < pc.o1) next.push({ r0: pc.r0, r1: pc.r1, o0: co1, o1: pc.o1 });
        if (pc.r0 < cr0) next.push({ r0: pc.r0, r1: cr0, o0: co0, o1: co1 });
        if (cr1 < pc.r1) next.push({ r0: cr1, r1: pc.r1, o0: co0, o1: co1 });
      }
      pieces = next;
    };
    // Axis-aligned connectors/bridge landings carve ONLY within their actual longitudinal span
    for (const seg of [...CITY_CONNECTORS, ...CITY_BRIDGES]) {
      const dr = Math.abs(seg.b[0] - seg.a[0]);
      const do_ = Math.abs(seg.b[1] - seg.a[1]);
      const h = Math.max(0.5, seg.half - 1);
      if (dr > do_ * 3) {
        const midO = (seg.a[1] + seg.b[1]) / 2;
        carveRect(Math.min(seg.a[0], seg.b[0]) - h, Math.max(seg.a[0], seg.b[0]) + h, midO - h, midO + h);
      } else if (do_ > dr * 3) {
        const midR = (seg.a[0] + seg.b[0]) / 2;
        carveRect(midR - h, midR + h, Math.min(seg.a[1], seg.b[1]) - h, Math.max(seg.a[1], seg.b[1]) + h);
      }
    }
    return pieces
      .filter((pc) => pc.r1 - pc.r0 > 1 && pc.o1 - pc.o0 > 1)
      .filter((pc) => {
        // Drop pieces centred on a connector/bridge (diagonal streets)
        const cr = (pc.r0 + pc.r1) / 2;
        const co = (pc.o0 + pc.o1) / 2;
        const onSeg = [...CITY_CONNECTORS, ...CITY_BRIDGES].some(
          (seg) => segmentDistance(cr, co, seg).dist < seg.half - 1
        );
        if (onSeg) return false;
        // Drop pieces the ground-level highway or a ramp runs through: the
        // corridor (half - 1 either side of the centreline) reaching into
        // the piece shrunk by a tenth each way. A diagonal corridor crossing
        // a big piece off-centre still carves it; one merely clipping the
        // corner leaves the building solid.
        const insetR = (pc.r1 - pc.r0) * 0.1;
        const insetO = (pc.o1 - pc.o0) * 0.1;
        const q = { r0: pc.r0 + insetR, r1: pc.r1 - insetR, o0: pc.o0 + insetO, o1: pc.o1 - insetO };
        const pointRectDist = (pr: number, po: number) =>
          Math.hypot(Math.max(q.r0 - pr, 0, pr - q.r1), Math.max(q.o0 - po, 0, po - q.o1));
        const onHighway = HIGHWAY_CARVE_SEGS.some((seg) => {
          if (
            q.r1 < seg.r0 - seg.half ||
            q.r0 > seg.r1 + seg.half ||
            q.o1 < seg.o0 - seg.half ||
            q.o0 > seg.o1 + seg.half
          ) {
            return false;
          }
          const asSeg: CitySegment = {
            a: [seg.a[0], seg.a[1]],
            b: [seg.b[0], seg.b[1]],
            half: seg.half,
            deck: 0,
            ramp: 0,
            flat: 0,
          };
          // Segment-to-rect distance: 0 if they cross, else the closest of
          // the segment's ends to the rect and the rect's corners to the segment
          // Liang-Barsky: does the segment pass through the rect at all?
          let t0 = 0;
          let t1 = 1;
          let crosses = true;
          for (const [p, d, lo, hi] of [
            [seg.a[0], seg.b[0] - seg.a[0], q.r0, q.r1],
            [seg.a[1], seg.b[1] - seg.a[1], q.o0, q.o1],
          ] as const) {
            if (Math.abs(d) < 1e-9) {
              if (p < lo || p > hi) crosses = false;
            } else {
              const ta = (lo - p) / d;
              const tb = (hi - p) / d;
              t0 = Math.max(t0, Math.min(ta, tb));
              t1 = Math.min(t1, Math.max(ta, tb));
              if (t0 > t1) crosses = false;
            }
          }
          if (crosses) return true;
          const dist = Math.min(
            pointRectDist(seg.a[0], seg.a[1]),
            pointRectDist(seg.b[0], seg.b[1]),
            segmentDistance(q.r0, q.o0, asSeg).dist,
            segmentDistance(q.r0, q.o1, asSeg).dist,
            segmentDistance(q.r1, q.o0, asSeg).dist,
            segmentDistance(q.r1, q.o1, asSeg).dist
          );
          return dist < seg.half - 1;
        });
        return !onHighway;
      })
      .map((pc) => ({ x0: -pc.r1, x1: -pc.r0, z0: pc.o0 + DEEPER, z1: pc.o1 + DEEPER }));
  };
  const insertRect = (rect: SolidRect) => {
    const cx0 = Math.floor(rect.x0 / CELL);
    const cx1 = Math.floor(rect.x1 / CELL);
    const cz0 = Math.floor(rect.z0 / CELL);
    const cz1 = Math.floor(rect.z1 / CELL);
    for (let cx = cx0; cx <= cx1; cx += 1) {
      for (let cz = cz0; cz <= cz1; cz += 1) {
        const key = `${cx},${cz}`;
        cells.set(key, [...(cells.get(key) ?? []), rect]);
      }
    }
  };
  for (const s of solids) {
    // The house tower pieces are handled explicitly below to match the physical elevator tunnel walls
    if (!s.noCarve && s.r >= -9.5 && s.r <= 12.6 && s.o >= -32 && s.o <= 13) continue;
    if (s.noCarve) {
      insertRect({ x0: -s.r - s.halfW, x1: -s.r + s.halfW, z0: s.o - s.halfD + DEEPER, z1: s.o + s.halfD + DEEPER });
      continue;
    }
    for (const rect of carve(s)) insertRect(rect);
  }
  // The tower under the house (r -9.2..12.4, o -31.5..12.6), matching the concrete tunnel walls
  // around the elevator corridor (r 6.95..11.60 clear from the shaft back wall o -5.9 to mouth o 12.6)
  const tower: SolidRect[] = [
    { x0: -6.95, x1: 9.2, z0: -31.5 + DEEPER, z1: 12.6 + DEEPER },    // west tower + west tunnel wall
    { x0: -12.4, x1: -6.95, z0: -31.5 + DEEPER, z1: -5.9 + DEEPER },  // south tower + shaft back wall
    { x0: -12.4, x1: -11.6, z0: -5.9 + DEEPER, z1: 12.6 + DEEPER },   // east pilaster + east tunnel wall
  ];
  for (const rect of tower) insertRect(rect);
  return { cells };
}

/** Building rects near a state-coordinate point, for collision */
export function citySolidsNear(index: CitySolidIndex, x: number, z: number): SolidRect[] {
  const cx = Math.floor(x / CELL);
  const cz = Math.floor(z / CELL);
  const out: SolidRect[] = [];
  for (let i = cx - 1; i <= cx + 1; i += 1) {
    for (let j = cz - 1; j <= cz + 1; j += 1) {
      const list = index.cells.get(`${i},${j}`);
      if (list) out.push(...list);
    }
  }
  return out;
}
