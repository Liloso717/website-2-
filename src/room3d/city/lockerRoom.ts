/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BUCHANAN_R, LOCKER_ROOM, LOCKER_ROOM_BUILDING } from './lockerRoomData';
import { BANDS, GLASS, GREEN, LIGHT, NEON, SOLID, type Skin, type Town } from './town';

/**
 * The Locker Room Sports Bar & Lounge on Buchanan Street, as Town
 * geometry (one batched mesh, no new draw calls) apart from the canvas
 * signs in landmarks.ts: a low dark club building fronting Buchanan
 * with a neon-trimmed marquee entrance, lit windows, a rooftop sign
 * board, and its free parking lot out front with marked spaces and a
 * few parked cars. The building footprint is solid (`taken` via its
 * ground-level box, parked cars by hand); the whole site is `grounds`
 * so filler buildings and trees keep out. Walking the lot and sidewalk
 * is handled in cityDrive; Buchanan Street itself stays drivable.
 */

const ASPHALT: Skin = { tone: 0x33373c, kind: SOLID, glow: 0.06 };
const SIDEWALK: Skin = { tone: 0x9a958a, kind: SOLID, glow: 0.12 };
const WALL: Skin = { tone: 0x4a3a34, kind: BANDS, bay: 3.2, floor: 3.4, glow: 0.4 };
const DARK: Skin = { tone: 0x232028, kind: SOLID, glow: 0.18 };
const NEON_RED: Skin = { tone: 0xff2e4d, kind: NEON, glow: 0.95 };
const NEON_TEAL: Skin = { tone: 0x19d3c5, kind: NEON, glow: 0.9 };
const WARM: Skin = { tone: 0xffc46b, kind: LIGHT, glow: 0.95 };
const PAINT_LINE: Skin = { tone: 0xe8e6da, kind: SOLID, glow: 0.35 };

/** A flat piece of ground as facets, so it never registers as a solid */
function slab(town: Town, r: number, o: number, w: number, d: number, y: number, skin: Skin) {
  const [r0, r1, o0, o1] = [r - w / 2, r + w / 2, o - d / 2, o + d / 2];
  town.facet([[r0, y, o0], [r1, y, o0], [r1, y, o1], [r0, y, o1]], skin);
  town.facet([[r0, 0, o0], [r1, 0, o0], [r1, y, o0], [r0, y, o0]], skin);
  town.facet([[r1, 0, o1], [r0, 0, o1], [r0, y, o1], [r1, y, o1]], skin);
  town.facet([[r0, 0, o1], [r0, 0, o0], [r0, y, o0], [r0, y, o1]], skin);
  town.facet([[r1, 0, o0], [r1, 0, o1], [r1, y, o1], [r1, y, o0]], skin);
}

/** One parked car in the lot, nose toward the club (+r), solid at its footprint */
function parkedCar(town: Town, r: number, o: number, tone: number) {
  town.box(r, o, 4.6, 1.9, 0.28, 1.02, { tone, kind: SOLID, glow: 0.3 });
  town.box(r - 0.2, o, 2.4, 1.7, 1.02, 1.48, { tone: 0x1c2733, kind: GLASS, bay: 1.2, floor: 0.5, glow: 0.5 });
  for (const dr of [-1.55, 1.55]) {
    for (const dof of [-0.85, 0.85]) {
      town.box(r + dr, o + dof, 0.72, 0.28, 0, 0.62, { tone: 0x14161a, kind: SOLID });
    }
  }
  // Headlights toward the club, tail lights toward Buchanan
  town.box(r + 2.32, o, 0.1, 1.5, 0.55, 0.85, WARM);
  town.box(r - 2.32, o, 0.1, 1.5, 0.55, 0.85, { tone: 0xd92323, kind: LIGHT, glow: 0.8 });
  town.taken.push([r, o, 2.35, 0.98]);
}

export function buildLockerRoom(town: Town) {
  const b = LOCKER_ROOM_BUILDING;
  const front = b.r - b.halfR; // 1278, the Buchanan-facing wall
  const site = LOCKER_ROOM;

  // Sidewalk along Buchanan, then the parking lot up to the club front
  slab(town, BUCHANAN_R + 9.5, b.o, 4, site.o1 - site.o0, 0.12, SIDEWALK);
  slab(town, (site.r0 + front) / 2 + 1.5, b.o, front - site.r0 - 1, site.o1 - site.o0 - 2, 0.07, ASPHALT);
  // Apron round the building so the sides and back aren't bare ground
  slab(town, b.r, b.o, b.halfR * 2 + 8, b.halfO * 2 + 4, 0.05, ASPHALT);

  // Marked spaces: two nose-in rows either side of the driving aisle,
  // with the walkway to the entrance kept clear in the middle
  for (const rowR of [1257.5, 1273.5]) {
    for (let o = 1179.5; o <= 1208.5; o += 3.2) {
      town.box(rowR, o, 5.4, 0.14, 0.07, 0.11, PAINT_LINE);
    }
    town.box(rowR - 2.7, b.o, 0.14, 31, 0.07, 0.11, PAINT_LINE);
  }
  // The entrance walkway, painted through the lot to the sidewalk
  slab(town, (BUCHANAN_R + 11 + front) / 2, b.o, front - BUCHANAN_R - 11, 5, 0.1, SIDEWALK);

  // Parked cars: a weekend-night handful, none in the aisle or walkway
  parkedCar(town, 1273.5, 1182.5, 0xb02020);
  parkedCar(town, 1273.5, 1186, 0x2a4d8f);
  parkedCar(town, 1273.5, 1202, 0xe8e6e0);
  parkedCar(town, 1273.5, 1205.5, 0x1c1e24);
  parkedCar(town, 1257.5, 1184, 0x8f8f96);
  parkedCar(town, 1257.5, 1204, 0x5a2d82);

  // The club building: low and dark, lit window bands, parapet with a
  // neon trim line running round the front and sides
  town.box(b.r, b.o, b.halfR * 2, b.halfO * 2, 0, 6.8, WALL, { roof: 0x2c2c30 });
  town.box(b.r, b.o, b.halfR * 2 + 1, b.halfO * 2 + 1, 6.8, 7.7, DARK);
  town.box(front - 0.35, b.o, 0.5, b.halfO * 2 + 1.2, 6.15, 6.65, NEON_RED);
  for (const side of [-1, 1]) {
    town.box(b.r, b.o + side * (b.halfO + 0.35), b.halfR * 2 + 1.2, 0.5, 6.15, 6.65, NEON_TEAL);
  }
  // Rooftop units behind the sign board
  town.box(b.r + 6, b.o - 8, 6, 5, 7.7, 9.2, { tone: 0x6a7076, kind: SOLID, glow: 0.15 });
  town.box(b.r + 6, b.o + 7, 5, 4.4, 7.7, 8.9, { tone: 0x6a7076, kind: SOLID, glow: 0.15 });

  // Sign board over the front parapet (the lettering is a canvas sign)
  town.box(front + 0.4, b.o, 0.7, 21, 7.4, 11.6, { tone: 0x160a12, kind: SOLID, glow: 0.25 });
  town.box(front + 0.1, b.o, 0.35, 21.4, 11.6, 11.95, NEON_RED);
  town.box(front + 0.1, b.o, 0.35, 21.4, 7.05, 7.4, NEON_TEAL);
  for (const o of [b.o - 8, b.o + 8]) {
    town.box(front + 1.2, o, 0.4, 0.4, 6.8, 9.5, DARK);
  }

  // Lit front windows either side of the doors, sports-bar warm with a
  // teal glow in a couple, mullions between them
  for (const [o, skin] of [
    [1182.5, WARM],
    [1187, { tone: 0x9fe8e0, kind: LIGHT, glow: 0.85 } as Skin],
    [1201, WARM],
    [1205.5, WARM],
  ] as const) {
    town.box(front - 0.18, o, 0.36, 3.6, 1.15, 3.35, skin);
    town.box(front - 0.3, o, 0.2, 0.24, 1.15, 3.35, DARK);
    town.box(front - 0.3, o, 0.2, 3.6, 2.14, 2.36, DARK);
  }
  // Side windows, fewer and higher, the way a lounge keeps them
  for (const side of [-1, 1]) {
    for (const r of [b.r - 7, b.r, b.r + 7]) {
      town.box(r, b.o + side * (b.halfO + 0.18), 3.4, 0.36, 2.2, 4.1, WARM);
    }
  }

  // Entrance: double doors under a marquee on posts, neon blade signs
  // either side, planters and a red carpet strip down the walkway
  town.box(front - 0.25, b.o, 0.5, 6.4, 0, 3.5, { tone: 0x2a1a20, kind: SOLID, glow: 0.3 });
  for (const side of [-1, 1]) {
    town.box(front - 0.55, b.o + side * 1.55, 0.24, 2.7, 0.15, 3.3, WARM);
    town.box(front - 2.2, b.o + side * 4.6, 0.42, 0.9, 3.9, 6.1, side < 0 ? NEON_RED : NEON_TEAL);
    town.box(front - 3.4, b.o + side * 3.4, 2.6, 1.4, 0, 0.85, { tone: 0x3c3430, kind: SOLID });
    town.round(front - 3.4, b.o + side * 3.4, 1.15, 0.85, 0.85, 1.9, { tone: 0x3f5c27, kind: GREEN }, { sides: 8, a2: 0.7, b2: 0.5 });
  }
  town.box(front - 3.6, b.o, 7.4, 13.6, 3.62, 4.05, DARK, { under: true });
  town.box(front - 7.25, b.o, 0.4, 13.6, 3.62, 4.05, NEON_RED);
  for (const side of [-1, 1]) {
    town.box(front - 6.9, b.o + side * 6.3, 0.34, 0.34, 0, 3.62, DARK);
    town.taken.push([front - 6.9, b.o + side * 6.3, 0.24, 0.24]);
    town.box(front - 3.6, b.o + side * 6.85, 7.4, 0.36, 3.62, 4.05, NEON_TEAL);
  }
  // Marquee bulbs along the front edge
  for (let o = b.o - 6; o <= b.o + 6; o += 1.5) {
    town.box(front - 7.45, o, 0.3, 0.3, 3.3, 3.6, WARM);
  }
  slab(town, front - 5.5, b.o, 11, 3.4, 0.13, { tone: 0x8f1d2c, kind: SOLID, glow: 0.3 });

  // Streetlights on the Buchanan sidewalk and lamps over the lot
  const lamp = (r: number, o: number, tall: number) => {
    town.box(r, o, 0.3, 0.3, 0, tall, { tone: 0x2c3138, kind: SOLID });
    town.box(r, o, 0.9, 0.9, tall, tall + 0.5, WARM);
    town.taken.push([r, o, 0.32, 0.32]);
  };
  lamp(BUCHANAN_R + 9.5, 1180, 5.2);
  lamp(BUCHANAN_R + 9.5, 1208, 5.2);
  lamp(1265.5, 1180.5, 6);
  lamp(1265.5, 1207.5, 6);

  // Buchanan Street sign pole at the lot's east corner (board is canvas)
  town.box(BUCHANAN_R + 9.5, 1178.5, 0.28, 0.28, 0, 4.6, { tone: 0x3c4448, kind: SOLID });
  town.taken.push([BUCHANAN_R + 9.5, 1178.5, 0.3, 0.3]);

  // A couple of street trees framing the lot, clear of the driveway
  for (const o of [1178.5, 1209.5]) {
    town.round(BUCHANAN_R + 9.5, o + 2.5, 0.32, 0.32, 0, 3.2, { tone: 0x5a4632, kind: SOLID }, { sides: 7 });
    town.round(BUCHANAN_R + 9.5, o + 2.5, 2.6, 2.6, 3, 6.6, { tone: 0x4d6b2c, kind: GREEN }, { sides: 8, a2: 1.5, b2: 1.5 });
    town.taken.push([BUCHANAN_R + 9.5, o + 2.5, 0.5, 0.5]);
  }

  town.grounds.push([
    (site.r0 + site.r1) / 2,
    (site.o0 + site.o1) / 2,
    (site.r1 - site.r0) / 2 + 3,
    (site.o1 - site.o0) / 2 + 3,
  ]);
}
