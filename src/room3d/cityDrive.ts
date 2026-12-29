/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DEEPER } from './houseSize';
import { crossing, JEFFERSON, river, type Spot } from './city/river';
import type { SolidRect } from './driveVehicles';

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
 * connectors the grid doesn't cover (the elevator exit, the riverfront).
 */

export const CITY_STREET_Y = -62;

/** The car elevator platform in the garage, in vehicle state coordinates */
export const ELEVATOR = { x: -9.28, z: 3.35, halfW: 1.9, halfD: 2.9 };

const BLOCK = 78;
const GRID_R = -6; // Broadway
const GRID_O = 214;
const STREET_HALF = 8.5;

export const toCity = (x: number, z: number): Spot => [-x, z - DEEPER];
export const toState = (r: number, o: number): { x: number; z: number } => ({ x: -r, z: o + DEEPER });

interface Segment {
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

function bridge(a: Spot, b: Spot, half: number, deck: number, ramp: number, flat: number): Segment {
  return { a, b, half, deck, ramp, flat };
}

function roadBridgeSegment(right: number, wide: number, way?: Spot): Segment {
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

function archSegment(): Segment {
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

/** Every bridge a car can take, matching city/bridges.ts */
export const CITY_BRIDGES: Segment[] = [
  // The walking bridge at the bottom of Broadway is wide enough to drive
  bridge([50, 26], [-62, 228], 5.4, 10, 34, 0),
  archSegment(),
  roadBridgeSegment(418, 10),
  roadBridgeSegment(476, 13),
  roadBridgeSegment(JEFFERSON, 10, [0, 1]),
];

/** Connectors the street grid doesn't draw: out of the elevator, along the riverfront */
const CONNECTORS: Segment[] = [
  // Tunnel out from under the garage, then north to the riverfront
  bridge([9.28, -6], [9.28, 24], 5, 0, 0, 0),
  // Riverfront drive, from the walking bridge foot east past the house tower
  bridge([-46, 24], [186, 24], 7, 0, 0, 0),
  // Up to the grid avenue east of the tower
  bridge([150, 24], [150, 58], 7, 0, 0, 0),
  // Broadway carries on south to the riverfront landing
  bridge([-6, 196], [-6, 256], 9, 0, 0, 0),
  // Jefferson Street south from its bridge to the campus grid
  bridge([JEFFERSON, 850], [JEFFERSON, 980], 9, 0, 0, 0),
  // Bridge landings onto the street grid
  bridge([-62, 228], [-6, 228], 7, 0, 0, 0),
  bridge([-303, 303], [-318, 292], 8, 0, 0, 0),
  bridge([-125, -117], [-162, -98], 8, 0, 0, 0),
  bridge([321, 401], [306, 370], 8, 0, 0, 0),
  bridge([515, 69], [540, 58], 8, 0, 0, 0),
  bridge([373, 433], [384, 448], 8, 0, 0, 0),
  bridge([579, 109], [618, 58], 8, 0, 0, 0),
];

function segmentDistance(r: number, o: number, seg: Segment): { dist: number; along: number; length: number } {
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

interface Region {
  r0: number;
  r1: number;
  o0: number;
  o1: number;
}

/** Where the street grid is drivable. The river check keeps cars out of the water between bridges. */
const REGIONS: Region[] = [
  { r0: -440, r1: 660, o0: 186, o1: 1030 }, // downtown, the Capitol, the library
  { r0: -200, r1: 820, o0: -440, o1: 76 }, // East Bank, stadiums, under the house
  { r0: 420, r1: 980, o0: 76, o1: 580 }, // Oracle campus and the way to Jefferson
  { r0: 720, r1: 1300, o0: 700, o1: 1600 }, // North Nashville, Fisk, Tennessee State
];

function onGrid(r: number, o: number, margin: number): boolean {
  if (!REGIONS.some((g) => r >= g.r0 && r <= g.r1 && o >= g.o0 && o <= g.o1)) return false;
  if (nearGridLine(r, GRID_R) > STREET_HALF - margin && nearGridLine(o, GRID_O) > STREET_HALF - margin) return false;
  return river(r, o).shore >= 10 - margin;
}

/** Can a wheel be here? `margin` shrinks streets for the car's width. State coordinates in. */
export function isCityDrivable(x: number, z: number, margin = 0): boolean {
  const [r, o] = toCity(x, z);
  if (onGrid(r, o, margin)) return true;
  for (const seg of CONNECTORS) {
    if (segmentDistance(r, o, seg).dist <= seg.half - margin) return true;
  }
  for (const seg of CITY_BRIDGES) {
    if (segmentDistance(r, o, seg).dist <= seg.half - margin) return true;
  }
  return false;
}

/** How high the road is here: street level, or up on a bridge deck or its ramps. State coordinates in. */
export function cityGroundY(x: number, z: number): number {
  const [r, o] = toCity(x, z);
  let y = CITY_STREET_Y;
  for (const seg of CITY_BRIDGES) {
    const { dist, along, length } = segmentDistance(r, o, seg);
    if (dist > seg.half + 2) continue;
    const flat = seg.flat > 0 ? seg.flat : length / 2 - seg.ramp;
    const past = Math.abs(along) - flat;
    const rise = past <= 0 ? seg.deck : seg.deck * Math.max(0, 1 - past / Math.max(1, seg.ramp));
    y = Math.max(y, CITY_STREET_Y + rise);
  }
  return y;
}

/** A building footprint in city coordinates, as the skyline builds them */
export interface CitySolid {
  r: number;
  o: number;
  halfW: number;
  halfD: number;
}

export interface CitySolidIndex {
  cells: Map<string, SolidRect[]>;
}

const CELL = 78;

/** Buckets building footprints so a collision check only looks at the block the car is on */
export function buildCitySolidIndex(solids: CitySolid[]): CitySolidIndex {
  const cells = new Map<string, SolidRect[]>();
  for (const s of solids) {
    // The house tower is handled separately: the elevator tunnel runs through it
    if (Math.abs(s.r - 1.6) < 2 && Math.abs(s.o + 9.45) < 2) continue;
    const rect: SolidRect = {
      x0: -(s.r + s.halfW),
      x1: -(s.r - s.halfW),
      z0: s.o - s.halfD + DEEPER,
      z1: s.o + s.halfD + DEEPER,
    };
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
  }
  // The tower under the house (r -9.2..12.4, o -31.5..12.6), split round the
  // elevator tunnel: the corridor r 4.5..12.4 stays open from the platform
  // (o -6) out through the north face
  const tower: SolidRect[] = [
    { x0: -4.5, x1: 9.2, z0: -31.5 + DEEPER, z1: 12.6 + DEEPER },
    { x0: -12.4, x1: -4.5, z0: -31.5 + DEEPER, z1: -6 + DEEPER },
  ];
  for (const rect of tower) {
    const key = `${Math.floor(((rect.x0 + rect.x1) / 2) / CELL)},${Math.floor(((rect.z0 + rect.z1) / 2) / CELL)}`;
    cells.set(key, [...(cells.get(key) ?? []), rect]);
  }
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
