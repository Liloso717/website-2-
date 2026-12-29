/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DEEPER } from './houseSize';
import { crossing, JEFFERSON, river, type Spot } from './city/river';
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
 * connectors the grid doesn't cover (the elevator exit, the riverfront).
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
  // Riverfront drive, from the walking bridge foot east past the house tower
  bridge([-46, 24], [186, 24], 7, 0, 0, 0),
  // Up to the grid avenue east of the tower
  bridge([150, 24], [150, 58], 7, 0, 0, 0),
  // Broadway carries on south to the riverfront landing
  bridge([-6, 196], [-6, 256], 9, 0, 0, 0),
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
];

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function onGrid(r: number, o: number, margin: number): boolean {
  if (!CITY_REGIONS.some((g) => r >= g.r0 && r <= g.r1 && o >= g.o0 && o <= g.o1)) return false;
  if (nearGridLine(r, GRID_R) > STREET_HALF - margin && nearGridLine(o, GRID_O) > STREET_HALF - margin) return false;
  const shore = river(r, o).shore;
  // Street centrelines stay drivable through the shore rule's pinch points
  if (nearGridLine(r, GRID_R) < 2.5 || nearGridLine(o, GRID_O) < 2.5) return shore >= 3 - margin;
  return shore >= 10 - margin;
}

/** Can a wheel be here? `margin` shrinks streets for the car's width. State coordinates in. */
export function isCityDrivable(x: number, z: number, margin = 0): boolean {
  const [r, o] = toCity(x, z);
  if (onGrid(r, o, margin)) return true;
  for (const seg of CITY_CONNECTORS) {
    if (segmentDistance(r, o, seg).dist <= seg.half - margin) return true;
  }
  for (const seg of CITY_BRIDGES) {
    if (segmentDistance(r, o, seg).dist <= seg.half - margin) return true;
  }
  return false;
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

    const considerSegment = (seg: CitySegment) => {
      const rad = seg.half - margin;
      if (rad <= 0) return;
      const dr = seg.b[0] - seg.a[0];
      const d0 = seg.b[1] - seg.a[1];
      const lenSq = dr * dr + d0 * d0;
      const t = lenSq > 1e-8 ? clamp(((r - seg.a[0]) * dr + (o - seg.a[1]) * d0) / lenSq, 0, 1) : 0;
      const cr = seg.a[0] + dr * t;
      const co = seg.a[1] + d0 * t;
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

    for (const seg of CITY_CONNECTORS) considerSegment(seg);
    for (const seg of CITY_BRIDGES) considerSegment(seg);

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

/** How high the road is here: street level, or up on a bridge deck or its ramps. State coordinates in. */
export function cityGroundY(x: number, z: number): number {
  const [r, o] = toCity(x, z);
  let y = CITY_STREET_Y;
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
    // Driving UNDER a bridge on a crossing street: no lift onto the deck
    const onCrossingStreet =
      rise > 2.5 &&
      Math.abs(along) > flat * 0.55 &&
      (nearGridLine(r, GRID_R) < 4 ||
        nearGridLine(o, GRID_O) < 4 ||
        CITY_CONNECTORS.some((c) => segmentDistance(r, o, c).dist < 4));
    if (!onCrossingStreet) y = Math.max(y, CITY_STREET_Y + rise);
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
    // Axis-aligned connectors/bridge landings carve their band too
    for (const seg of [...CITY_CONNECTORS, ...CITY_BRIDGES]) {
      const dr = Math.abs(seg.b[0] - seg.a[0]);
      const do_ = Math.abs(seg.b[1] - seg.a[1]);
      if (dr > do_ * 3) splitBand('o', (seg.a[1] + seg.b[1]) / 2, seg.half - 1);
      else if (do_ > dr * 3) splitBand('r', (seg.a[0] + seg.b[0]) / 2, seg.half - 1);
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
        return !onSeg;
      })
      .map((pc) => ({ x0: -pc.r1, x1: -pc.r0, z0: pc.o0 + DEEPER, z1: pc.o1 + DEEPER }));
  };
  for (const s of solids) {
    // The house tower is handled separately: the elevator tunnel runs through it
    if (Math.abs(s.r - 1.6) < 2 && Math.abs(s.o + 9.45) < 2) continue;
    for (const rect of carve(s)) {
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
