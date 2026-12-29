/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  FARMERS_MARKET,
  MUNICIPAL_AUDITORIUM,
  MUSIC_CITY_CENTER,
  SYMPHONY_CENTER,
  WAR_MEMORIAL,
} from './civicData';
import { BANDS, GLASS, GREEN, LIGHT, NEON, PUNCHED, SOLID, type Skin, type Town } from './town';

/**
 * The civic landmarks: Tennessee War Memorial by the Capitol, the
 * Schermerhorn Symphony Center and Music City Center south of Broadway,
 * Municipal Auditorium north downtown, and the Farmers' Market across
 * from Bicentennial Mall. All Town geometry (the one batched mesh, no
 * new draw calls) apart from the canvas signs in landmarks.ts.
 * Footprints register in `taken` (solid) and `grounds` (keeps filler
 * buildings and trees out). Heights up from the street; the real-time
 * sky from nashvilleSky lights them day and night like the rest.
 */

const LIMESTONE: Skin = { tone: 0xdcd2bc, bay: 3.4, floor: 4.6 };
const STONE: Skin = { tone: 0xd9cfb8, kind: SOLID, glow: 0.22 };
const PALE: Skin = { tone: 0xe9e2d0, kind: SOLID, glow: 0.35 };
const BRONZE: Skin = { tone: 0x6e7a72, kind: SOLID, glow: 0.3 };

function slab(town: Town, r: number, o: number, w: number, d: number, y: number, skin: Skin) {
  const [r0, r1, o0, o1] = [r - w / 2, r + w / 2, o - d / 2, o + d / 2];
  town.facet([[r0, y, o0], [r1, y, o0], [r1, y, o1], [r0, y, o1]], skin);
  town.facet([[r0, 0, o0], [r1, 0, o0], [r1, y, o0], [r0, y, o0]], skin);
  town.facet([[r1, 0, o1], [r0, 0, o1], [r0, y, o1], [r1, y, o1]], skin);
  town.facet([[r0, 0, o1], [r0, 0, o0], [r0, y, o0], [r0, y, o1]], skin);
  town.facet([[r1, 0, o0], [r1, 0, o1], [r1, y, o1], [r1, y, o0]], skin);
}

function lamp(town: Town, r: number, o: number, y = 0) {
  town.box(r, o, 0.3, 0.3, y, y + 4.4, { tone: 0x2a3138, kind: SOLID });
  town.box(r, o, 0.85, 0.85, y + 4.4, y + 5.3, { tone: 0xffd9a0, kind: LIGHT });
}

function flag(town: Town, r: number, o: number, tone: number, y = 0) {
  town.box(r, o, 0.32, 0.32, y, y + 13, { tone: 0xc9ced1, kind: SOLID, glow: 0.4 });
  town.box(r - 1.7, o, 3.4, 0.16, y + 11.1, y + 12.8, { tone, kind: SOLID, glow: 0.3 });
}

/** A pediment (triangular gable end) on a face at constant o, spanning r0..r1 */
function pedimentO(town: Town, r0: number, r1: number, o: number, y0: number, y1: number, skin: Skin, flip = false) {
  const mid = (r0 + r1) / 2;
  const pts: [number, number, number][] = [[r0, y0, o], [r1, y0, o], [mid, y1, o]];
  town.facet(flip ? [...pts].reverse() : pts, skin);
}

/** A pediment on a face at constant r, spanning o0..o1 */
function pedimentR(town: Town, r: number, o0: number, o1: number, y0: number, y1: number, skin: Skin, flip = false) {
  const mid = (o0 + o1) / 2;
  const pts: [number, number, number][] = [[r, y0, o0], [r, y0, o1], [r, y1, mid]];
  town.facet(flip ? [...pts].reverse() : pts, skin);
}

/**
 * Tennessee War Memorial, 301 6th Ave N: limestone Classical Revival,
 * Doric colonnade and pediment facing Legislative Plaza (+out, toward
 * the 6th Ave street), memorial court, Victory statue, flags. The
 * portico floor is 2.4m up the four treads civicGroundY climbs.
 */
function warMemorial(town: Town) {
  const { r: R, o: O } = WAR_MEMORIAL;
  // Plaza and lawns in front, down to the street
  slab(town, R, 593, 64, 13, 0.3, STONE);
  slab(town, R - 26, 578, 14, 34, 0.3, { tone: 0x5d8a42, kind: GREEN });
  slab(town, R + 26, 578, 14, 34, 0.3, { tone: 0x5d8a42, kind: GREEN });
  slab(town, R, 540, 64, 16, 0.3, { tone: 0x5d8a42, kind: GREEN });

  // Rusticated base, main limestone block, end pavilions, entablature
  town.box(R, 561, 57, 47, 0, 3.2, { tone: 0xcabfa4, kind: BANDS, bay: 3.4, floor: 1.6 });
  town.box(R, 561, 56, 46, 3.2, 19, LIMESTONE);
  for (const side of [-1, 1]) {
    town.box(R + side * 22, 561, 13, 50, 0, 17.6, LIMESTONE);
    town.box(R + side * 22, 561, 14.2, 51.2, 17.6, 18.8, PALE);
  }
  town.box(R, 561, 58.4, 48.4, 19, 20.6, PALE);
  town.box(R, 561, 50, 40, 20.6, 21.8, { tone: 0x9a958a, kind: SOLID });
  // Low hipped roof behind the pediment
  town.box(R, 558, 44, 34, 21.8, 25, { tone: 0x7d9a90, kind: SOLID, glow: 0.2 }, { w2: 30, d2: 20 });

  // The colonnade: eight Doric columns on the portico floor, pediment over
  town.box(R, 586, 48, 4.4, 0, 2.4, STONE);
  for (let i = 0; i < 8; i += 1) {
    town.round(R - 19.25 + i * 5.5, 586.5, 0.95, 0.95, 2.4, 15.4, PALE, { sides: 10 });
  }
  town.box(R, 586.5, 46, 4.8, 15.4, 17, PALE);
  pedimentO(town, R - 23, R + 23, 588.6, 17, 22.4, PALE);
  pedimentO(town, R - 23, R + 23, 584.4, 17, 22.4, PALE, true);
  town.facet([[R - 23, 17, 588.6], [R, 22.4, 588.6], [R, 22.4, 584.4], [R - 23, 17, 584.4]], { tone: 0x7d9a90, kind: SOLID });
  town.facet([[R, 22.4, 588.6], [R + 23, 17, 588.6], [R + 23, 17, 584.4], [R, 22.4, 584.4]], { tone: 0x7d9a90, kind: SOLID });
  // Lit bronze doors behind the columns
  town.box(R, 584.2, 18, 0.8, 2.4, 12, { tone: 0xffd9a0, kind: LIGHT });

  // The four treads down to the plaza (civicGroundY climbs these)
  for (let k = 0; k < 4; k += 1) {
    town.box(R, 588 + k * 2.75 + 1.4, 48 - k * 1.6, 3.4, 0, 2.4 * (1 - k / 4), STONE);
  }

  // Victory statue on the plaza, flags and lamps flanking the steps
  town.box(R - 27, 594, 3.2, 3.2, 0.3, 3.4, STONE);
  town.box(R - 27, 594, 1.5, 1.1, 3.4, 7.6, BRONZE);
  town.round(R - 27, 594, 0.62, 0.62, 7.6, 9, BRONZE, { sides: 8 });
  town.box(R - 25.6, 594, 1.8, 0.24, 8.2, 9.4, BRONZE);
  flag(town, R - 31, 596, 0xb5202e);
  flag(town, R + 31, 596, 0x1c2f52);
  for (const side of [-1, 1]) {
    lamp(town, R + side * 26, 590);
    lamp(town, R + side * 26, 552);
  }
  town.grounds.push([R, O, 36, 36]);
}

/**
 * Schermerhorn Symphony Center, 1 Symphony Place: neoclassical
 * limestone shoebox, columned north entrance facing +right (toward
 * Broadway), copper roof, garden colonnade on the 4th Ave side.
 * Entrance floor 1.8m up the three treads civicGroundY climbs.
 */
function symphonyCenter(town: Town) {
  const { r: R, o: O } = SYMPHONY_CENTER;
  slab(town, -60, O, 9, 56, 0.3, STONE);
  slab(town, R, 433, 44, 9, 0.3, { tone: 0x5d8a42, kind: GREEN });

  town.box(R - 4, O, 36, 54, 0, 3, { tone: 0xcabfa4, kind: BANDS, bay: 3.4, floor: 1.5 });
  town.box(R - 4, O, 35, 53, 3, 20, LIMESTONE);
  town.box(R - 4, O, 37, 55, 20, 21.4, PALE);
  // Copper roof, gently pitched along the hall
  town.gable(R - 4, O, 34, 52, 21.4, 26, { tone: 0x6f9a8a, kind: SOLID, glow: 0.25 });
  // Clerestory windows glowing along both long sides
  for (const side of [-1, 1]) {
    town.box(R - 4, O + side * 26.8, 30, 0.7, 14, 19.4, { tone: 0xffd9a0, kind: LIGHT });
  }

  // The columned entrance: six columns, entablature, pediment
  town.box(-66, O, 4.4, 44, 0, 1.8, STONE);
  for (let i = 0; i < 6; i += 1) {
    town.round(-65.5, O - 16.5 + i * 6.6, 0.9, 0.9, 1.8, 14.6, PALE, { sides: 10 });
  }
  town.box(-65.5, O, 4.6, 42, 14.6, 16.2, PALE);
  pedimentR(town, -63.4, O - 21, O + 21, 16.2, 21.2, PALE);
  pedimentR(town, -67.6, O - 21, O + 21, 16.2, 21.2, PALE, true);
  town.facet([[-63.4, 16.2, O - 21], [-63.4, 21.2, O], [-67.6, 21.2, O], [-67.6, 16.2, O - 21]], { tone: 0x6f9a8a, kind: SOLID });
  town.facet([[-63.4, 21.2, O], [-63.4, 16.2, O + 21], [-67.6, 16.2, O + 21], [-67.6, 21.2, O]], { tone: 0x6f9a8a, kind: SOLID });
  town.box(-67.8, O, 0.8, 20, 1.8, 11, { tone: 0xffd9a0, kind: LIGHT });

  // The three treads down to the plaza
  for (let k = 0; k < 3; k += 1) {
    town.box(-64 + k * 2.7 + 1.35, O, 3.4, 40 - k * 1.6, 0, 1.8 * (1 - k / 3), STONE);
  }

  // Garden colonnade along the 4th Ave side
  for (let i = 0; i < 7; i += 1) {
    town.round(R - 18 + i * 6, 434.5, 0.55, 0.55, 0, 6.4, PALE, { sides: 8 });
  }
  town.box(R, 434.5, 40, 2.2, 6.4, 7.2, PALE);
  for (const side of [-1, 1]) lamp(town, -58, O + side * 24);
  flag(town, -58, O - 27, 0x1c2f52);
  town.grounds.push([R, O, 24, 30]);
}

/**
 * Music City Center, 201 Rep. John Lewis Way S: the big convention
 * center south of Broadway — glass front facing +right, sweeping
 * green roof rolling like the hills, plaza on the street side.
 */
function musicCityCenter(town: Town) {
  const { r: R, o: O } = MUSIC_CITY_CENTER;
  slab(town, -165, O, 9, 108, 0.3, STONE);

  // Main mass: stone base, glass-and-band walls
  town.box(-204, O, 68, 104, 0, 6, { tone: 0xcabfa4, kind: BANDS, bay: 5, floor: 3 });
  town.box(-204, O, 66, 102, 6, 24, { tone: 0x5d7d8c, kind: BANDS, bay: 4.5, floor: 3.6 });
  // The glass front, lit at night
  town.box(-170.4, O, 1.6, 96, 2, 22, { tone: 0x7fb2c4, kind: GLASS, bay: 3, floor: 4 });
  town.box(-169.4, O, 0.7, 60, 0.4, 7, { tone: 0xffd9a0, kind: LIGHT });
  // Guitar-curve fins down the front
  for (let i = 0; i < 9; i += 1) {
    town.box(-169.8, O - 44 + i * 11, 1.1, 1.4, 0, 24, { tone: 0xe9e2d0, kind: SOLID, glow: 0.4 });
  }

  // The sweeping green roof: segments rolling up and down along the hall
  const roofSkin: Skin = { tone: 0x5a7a42, kind: GREEN };
  for (let i = 0; i < 8; i += 1) {
    const o = O - 45.5 + i * 13;
    const lift = 24 + Math.sin((i / 7) * Math.PI) * 7;
    town.box(-204, o, 70, 13.4, 24, lift, roofSkin, { roof: roofSkin });
    town.box(-204, o, 70.8, 13.4, lift - 0.7, lift, { tone: 0xe9e2d0, kind: SOLID, glow: 0.35 });
  }
  // Solar panel rows on the flat part of the roof
  for (let i = 0; i < 5; i += 1) {
    town.box(-222 + i * 9, O - 30, 7, 26, 26.5, 27.1, { tone: 0x24406a, kind: GLASS, bay: 2, floor: 2 });
  }

  for (const side of [-1, 1]) {
    lamp(town, -163, O + side * 40);
    lamp(town, -163, O + side * 14);
  }
  flag(town, -163, O - 52, 0xb5202e);
  flag(town, -163, O + 52, 0x1c2f52);
  town.grounds.push([R, O, 42, 57]);
}

/**
 * Nashville Municipal Auditorium, 417 4th Ave N: the round 1962 arena,
 * bowl roof ring, glass-and-concrete banding, marquee facing 4th Ave
 * (+out), plaza in front.
 */
function municipalAuditorium(town: Town) {
  const { r: R, o: O } = MUNICIPAL_AUDITORIUM;
  slab(town, R, 434, 56, 11, 0.3, STONE);
  slab(town, R, 384, 56, 9, 0.3, { tone: 0x5d8a42, kind: GREEN });

  // The drum: concrete base, glass concourse band, punched upper wall
  town.round(R, O, 30, 30, 0, 4, { tone: 0xb9b2a2, kind: BANDS, bay: 4, floor: 2 }, { sides: 36, roof: null });
  town.round(R, O, 30.4, 30.4, 4, 10, { tone: 0x6fa8c0, kind: GLASS, bay: 3, floor: 3 }, { sides: 36, roof: null });
  town.round(R, O, 30, 30, 10, 17, { tone: 0xd8d2c2, kind: PUNCHED, bay: 3.4, floor: 3.5 }, { sides: 36, roof: null });
  // The ring roof: lip, then the shallow bowl lid
  town.round(R, O, 31.6, 31.6, 17, 18.6, { tone: 0xe9e2d0, kind: SOLID, glow: 0.5 }, { sides: 36, roof: null });
  town.round(R, O, 31.2, 31.2, 18.6, 23.5, { tone: 0x9aa0a4, kind: SOLID, glow: 0.3 }, { sides: 36, a2: 12, b2: 12 });
  town.round(R, O, 12, 12, 23.5, 24.6, { tone: 0xffd9a0, kind: LIGHT }, { sides: 24 });
  // Vertical fins round the drum
  for (let i = 0; i < 18; i += 1) {
    const t = (i / 18) * Math.PI * 2;
    town.box(R + Math.cos(t) * 30.7, O + Math.sin(t) * 30.7, 1.1, 1.1, 0, 17.4, { tone: 0xe9e2d0, kind: SOLID, glow: 0.3 });
  }

  // Marquee and lit doors facing 4th Ave
  town.box(R, 438.6, 30, 2.4, 6.4, 11.6, { tone: 0x1a0d2e, kind: SOLID, glow: 0.4 });
  town.box(R, 439.9, 30.6, 0.5, 11.6, 12.2, { tone: 0xffaa33, kind: NEON });
  town.box(R, 439.9, 30.6, 0.5, 5.9, 6.4, { tone: 0xc066ff, kind: NEON });
  town.box(R, 438.2, 22, 0.8, 0.3, 5.6, { tone: 0xffd9a0, kind: LIGHT });
  for (const side of [-1, 1]) {
    lamp(town, R + side * 24, 436);
    flag(town, R + side * 28, 434, side < 0 ? 0xb5202e : 0x1c2f52);
  }
  town.grounds.push([R, O, 33, 33]);
}

/**
 * Nashville Farmers' Market, 900 Rosa L. Parks Blvd: two long open
 * market sheds with pitched roofs and vendor stalls, the market house
 * at the south end, aisles you can walk through.
 */
function farmersMarket(town: Town) {
  const { r: R, o: O } = FARMERS_MARKET;
  slab(town, R, O, 66, 66, 0.25, { tone: 0xc9c2b2, kind: SOLID });

  const produce = [0xd94f30, 0xf2a03c, 0x5d9a42, 0xf2d13c, 0x9a3c6e, 0x3c7a5a, 0xe86a8a, 0x7ab648];
  const stallRow = (r: number, o0: number, o1: number, seed: number) => {
    // The stall counter itself is solid; crates of produce sit on top
    town.box(r, (o0 + o1) / 2, 5.6, o1 - o0, 0, 1.15, { tone: 0x8a6a4a, kind: SOLID });
    town.taken.push([r, (o0 + o1) / 2, 2.8, (o1 - o0) / 2]);
    let i = 0;
    for (let o = o0 + 2.4; o < o1 - 1.6; o += 4.4, i += 1) {
      const tone = produce[(seed + i) % produce.length];
      town.box(r - 1.3, o, 2.2, 3.4, 1.15, 1.95, { tone, kind: SOLID, glow: 0.15 });
      town.box(r + 1.3, o + 1.8, 2.2, 3.0, 1.15, 1.8, { tone: produce[(seed + i + 3) % produce.length], kind: SOLID, glow: 0.15 });
    }
    // Striped canopy over the row
    town.box(r, (o0 + o1) / 2, 7.4, o1 - o0, 3.1, 3.45, { tone: seed % 2 ? 0x1e6b4a : 0xb5202e, kind: SOLID, glow: 0.2 }, { under: true });
  };

  // Two sheds, open sides, pitched roofs on posts; centre aisle between
  const shed = (r: number, seed: number) => {
    for (let o = 792; o <= 828; o += 9) {
      for (const side of [-1, 1]) {
        town.box(r + side * 11, o, 0.55, 0.55, 0, 6.2, { tone: 0x3a4a42, kind: SOLID });
      }
    }
    town.gable(r, 810, 26, 46, 6.2, 10.4, { tone: 0x2e5a48, kind: SOLID, glow: 0.15 });
    town.box(r, 810, 1.2, 46, 10.2, 10.9, { tone: 0xffd9a0, kind: LIGHT });
    // Stall rows inside, leaving the shed's own aisle down the middle
    stallRow(r - 6.4, 792, 828, seed);
    stallRow(r + 6.4, 792, 828, seed + 2);
  };
  shed(564, 0);
  shed(594, 3);

  // The market house at the south end: brick, glass front, sign band
  town.box(R, 776, 58, 17, 0, 9.5, { tone: 0x8a4a38, kind: PUNCHED, bay: 3.4, floor: 4.2 });
  town.box(R, 776, 60, 19, 9.5, 10.6, { tone: 0x2e5a48, kind: SOLID, glow: 0.25 });
  town.gable(R, 776, 56, 17, 10.6, 14.4, { tone: 0x3a4a42, kind: SOLID }, true);
  town.box(R, 784.9, 34, 0.8, 0.4, 6.8, { tone: 0xffd9a0, kind: LIGHT });
  town.box(R, 785.1, 44, 0.6, 7.4, 9.2, { tone: 0x1e4d3a, kind: SOLID, glow: 0.4 });

  // Plaza lamps, flags and a few trees round the parking edge
  for (const [r, o] of [[550, 790], [608, 790], [550, 828], [608, 828], [579, 788]] as const) lamp(town, r, o);
  flag(town, 612, 770, 0x1e6b4a);
  flag(town, 546, 770, 0xb5202e);
  for (const [r, o] of [[550, 806], [608, 806], [550, 820], [608, 820]] as const) {
    town.box(r, o, 0.5, 0.5, 0, 2.6, { tone: 0x5a4632, kind: SOLID });
    town.round(r, o, 3.1, 3.1, 2.4, 7.6, { tone: 0x4d6b2c, kind: GREEN }, { sides: 8, a2: 1.7, b2: 1.7 });
  }
  town.grounds.push([R, O, 36, 36]);
}

/** All five, into the one batched Town mesh */
export function buildCivicLandmarks(town: Town) {
  warMemorial(town);
  symphonyCenter(town);
  musicCityCenter(town);
  municipalAuditorium(town);
  farmersMarket(town);
}
