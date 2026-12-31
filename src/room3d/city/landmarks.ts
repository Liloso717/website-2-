/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { signTexture } from './buildTransit';
import { buildCentennialPark } from './centennial';
import { buildCivicLandmarks } from './civicLandmarks';
import { buildLockerRoom } from './lockerRoom';
import { buildNashvilleYards } from './nashvilleYards';
import { buildTheGulch } from './gulch';
import type { Spot } from './river';
import { BANDS, GLASS, GREEN, LIGHT, NEON, POND, PUNCHED, SEATS, SOLID, oval, rounded, type Skin, type Town } from './town';

/**
 * The landmarks Mike asked for by name: the Sounds' ballpark in Germantown
 * with its guitar scoreboard, the Metro Courthouse on Public Square,
 * Bicentennial Capitol Mall running north from the Capitol steps, and
 * Dolly Parton's SongTeller Hotel on Commerce. All of it is Town geometry
 * (one batched mesh, no new draw calls) apart from the canvas signs.
 * Footprints go in `taken` (solid, cars bump into them) and
 * `grounds` (keeps the filler buildings and trees out) before the filler
 * runs in buildSkyline. City coordinates: [right, out] metres from the
 * front of the house, heights up from the street.
 */

const STONE: Skin = { tone: 0xd9cfb8, kind: SOLID, glow: 0.22 };
const LIMESTONE: Skin = { tone: 0xdcd2bc, bay: 3.4, floor: 4.6 };
const PALE: Skin = { tone: 0xe9e2d0, kind: SOLID, glow: 0.35 };

/**
 * A flat piece of ground — lawn, plaza — as facets, so it doesn't register
 * as a solid footprint the way a ground-level box would. Cars and people
 * can cross it; the streets through the mall stay open.
 */
function slab(town: Town, r: number, o: number, w: number, d: number, y: number, skin: Skin) {
  const [r0, r1, o0, o1] = [r - w / 2, r + w / 2, o - d / 2, o + d / 2];
  town.facet([[r0, y, o0], [r1, y, o0], [r1, y, o1], [r0, y, o1]], skin);
  town.facet([[r0, 0, o0], [r1, 0, o0], [r1, y, o0], [r0, y, o0]], skin);
  town.facet([[r1, 0, o1], [r0, 0, o1], [r0, y, o1], [r1, y, o1]], skin);
  town.facet([[r0, 0, o1], [r0, 0, o0], [r0, y, o0], [r0, y, o1]], skin);
  town.facet([[r1, 0, o0], [r1, 0, o1], [r1, y, o1], [r1, y, o0]], skin);
}

/** A flat round plaza, the same way */
function disc(town: Town, r: number, o: number, radius: number, y0: number, y1: number, skin: Skin) {
  const ring = oval(r, o, radius, radius, 28);
  town.facet(ring.map(([pr, po]): [number, number, number] => [pr, y1, po]), skin);
  town.ribbon(
    [...ring, ring[0]].map(([pr, po]) => [pr, y0, po]),
    [...ring, ring[0]].map(([pr, po]) => [pr, y1, po]),
    skin
  );
}

/**
 * First Horizon Park, home of the Nashville Sounds, in Germantown west of
 * the Capitol. It fills the two-by-two blocks between the grid streets at
 * r 384/540 and o 604/760, so cars can loop it on all four sides. Home
 * plate is at the south end, the outfield opens north, and the guitar
 * scoreboard stands behind centre field facing back toward the house.
 */
function soundsStadium(town: Town) {
  const [R, O] = [462, 682];
  const pitch = rounded(R, O, 92, 92, 28, 48).reverse();
  /** Round the pitch, so far back from it; the stands are tall behind home plate and low in the outfield */
  const ring = (back: number, y: number | ((no: number) => number)) =>
    [...pitch, pitch[0]].map(({ r, o, nr, no }) => [r + nr * back, typeof y === 'number' ? y : y(no), o + no * back]);
  const top = (no: number) => 11.5 - 3.5 * no;

  // The grass, the warning track and the diamond
  town.facet([[R - 46, 0.35, O - 46], [R + 46, 0.35, O - 46], [R + 46, 0.35, O + 46], [R - 46, 0.35, O + 46]], { tone: 0x4a8a3a, kind: GREEN });
  town.ribbon(ring(-3.4, 0.42), ring(0, 0.42), { tone: 0xa9744f, kind: SOLID });
  const dirt: Skin = { tone: 0xb08256, kind: SOLID };
  const home: Spot = [R, O - 32];
  const diamond = (grow: number, y: number, skin: Skin) => {
    const [hx, ho] = home;
    const pts: [number, number, number][] = [
      [hx, y, ho - grow],
      [hx + 15 + grow, y, ho + 15],
      [hx, y, ho + 30 + grow],
      [hx - 15 - grow, y, ho + 15],
    ];
    town.facet(pts, skin);
  };
  diamond(3.2, 0.45, dirt);
  diamond(-1.6, 0.52, { tone: 0x549544, kind: GREEN });
  town.round(R, O - 17, 2.7, 2.7, 0.45, 0.95, dirt, { sides: 14 });
  town.round(R, O - 32, 2.4, 2.4, 0.45, 0.6, dirt, { sides: 14 });
  for (const [br, bo] of [[R + 15, O - 17], [R, O - 2], [R - 15, O - 17]] as Spot[]) {
    town.box(br, bo, 1.1, 1.1, 0.5, 0.85, { tone: 0xf4f6f8, kind: SOLID });
  }
  // Foul lines out to the poles
  for (const side of [-1, 1]) {
    town.beam([R, 0.55, O - 32], [R + side * 42, 0.55, O + 10], 0.45, { tone: 0xf4f6f8, kind: SOLID });
    town.box(R + side * 42, O + 10, 0.7, 0.7, 0, 13, { tone: 0xf2c230, kind: SOLID, glow: 0.5 });
  }

  // The padded wall, the seats, the rim and the brick-and-glass outside
  town.ribbon(ring(0, 0.4), ring(0, 2.4), { tone: 0x1e4d3a, kind: SOLID, glow: 0.15 });
  town.ribbon(ring(0, 2.4), ring(18, top), { tone: 0x27355e, kind: SEATS, bay: 9, floor: 0.9 });
  town.ribbon(ring(18, top), ring(22, (no) => top(no) + 0.6), { tone: 0xb9b2a2, kind: SOLID, glow: 0.2 });
  town.ribbon(ring(22, 0).reverse(), ring(22, 6).reverse(), { tone: 0x8a4a38, kind: PUNCHED, bay: 4.5, floor: 4.5 });
  town.ribbon(ring(22, 6).reverse(), ring(22, (no) => top(no) + 0.6).reverse(), { tone: 0x5d7d8c, kind: BANDS, bay: 4.5, floor: 3.4 });

  // Press box and suites behind home plate, under a thin roof
  town.box(R, O - 58, 56, 9, 15, 19.4, { tone: 0x3c5a6e, kind: BANDS, bay: 4, floor: 4.4 });
  town.box(R, O - 58, 60, 12, 19.4, 20.2, { tone: 0xd8d2c2, kind: SOLID, glow: 0.3 }, { under: true });
  // The entrance portal on the south side, under the sign
  town.box(R, O - 68.5, 32, 3, 0, 11, STONE);
  town.box(R, O - 69.6, 20, 1.2, 0, 7.6, { tone: 0x22303c, kind: SOLID, glow: 0.4 });
  town.box(R, O - 68.5, 34, 3.6, 11, 12.2, PALE);

  // Floodlights on the four corners
  for (const [lr, lo, turn] of [[R - 54, O - 54, 0.7], [R + 54, O - 54, -0.7], [R - 54, O + 54, 2.4], [R + 54, O + 54, -2.4]] as const) {
    town.box(lr, lo, 1.1, 1.1, 0, 29, { tone: 0x4a5258, kind: SOLID });
    town.box(lr, lo, 11, 1.1, 29, 33.4, { tone: 0xf6f9fa, kind: LIGHT }, { turn });
  }

  guitarScoreboard(town, R, O + 60);

  town.taken.push([R, O, 68, 68]);
  town.grounds.push([R, O, 72, 72]);
}

/**
 * The signature piece: a guitar-shaped scoreboard, body at the bottom with
 * the screen in it, a long fretted neck and the headstock on top, leaning
 * a touch as it rises. Built as stacked slices of the outline, front, back
 * and edges, so the waist of the body reads from the house.
 */
function guitarScoreboard(town: Town, R: number, O: number) {
  const wood: Skin = { tone: 0x9a5a34, kind: SOLID, glow: 0.28 };
  const [front, back] = [O - 1.2, O + 1.2];
  // [height, half as wide] up the outline: lower bout, waist, upper bout, neck, headstock
  const profile: [number, number][] = [
    [5, 7], [8, 12.5], [12, 14], [16, 13], [19, 10.5], [22, 11.5], [25, 9.5],
    [27, 5.5], [32, 4.8], [38, 4.2], [40, 5.8], [44, 5.2], [46, 2.5],
  ];
  const centre = (y: number) => R + (y - 5) * 0.1;
  for (let i = 1; i < profile.length; i += 1) {
    const [[y0, w0], [y1, w1]] = [profile[i - 1], profile[i]];
    const [c0, c1] = [centre(y0), centre(y1)];
    town.facet([[c0 - w0, y0, front], [c0 + w0, y0, front], [c1 + w1, y1, front], [c1 - w1, y1, front]], wood);
    town.facet([[c0 + w0, y0, back], [c0 - w0, y0, back], [c1 - w1, y1, back], [c1 + w1, y1, back]], wood);
    town.facet([[c0 - w0, y0, back], [c0 - w0, y0, front], [c1 - w1, y1, front], [c1 - w1, y1, back]], wood);
    town.facet([[c0 + w0, y0, front], [c0 + w0, y0, back], [c1 + w1, y1, back], [c1 + w1, y1, front]], wood);
  }
  // The screen in the body, and the sound hole over it
  const screen: Skin = { tone: 0x1d4e89, kind: NEON };
  town.facet([[R - 9.5, 9, front - 0.15], [R + 10.5, 9, front - 0.15], [R + 11.5, 21.5, front - 0.15], [R - 8.5, 21.5, front - 0.15]], screen);
  const hole = Array.from({ length: 12 }, (_, i): [number, number, number] => {
    const t = (i / 12) * Math.PI * 2;
    return [centre(24) + Math.cos(t) * 2.9, 24 + Math.sin(t) * 2.9, front - 0.15];
  });
  town.facet(hole, { tone: 0x2a1a10, kind: SOLID });
  // Frets and strings up the neck
  for (let y = 28.4; y < 39.5; y += 2.2) {
    town.box(centre(y), front - 0.1, 9.4 - (y - 28) * 0.12, 0.35, y, y + 0.32, { tone: 0xd8c9a8, kind: SOLID, glow: 0.3 });
  }
  for (const off of [-2.4, -0.8, 0.8, 2.4]) {
    town.beam([centre(8) + off * 1.6, 8, front - 0.3], [centre(43) + off, 43, front - 0.3], 0.14, { tone: 0xf0e6cc, kind: SOLID, glow: 0.5 });
  }
  // Struts back down to the outfield rim
  for (const side of [-1, 1]) {
    town.beam([R + side * 9, 14, back], [R + side * 13, 7, O + 7], 0.8, { tone: 0x4a5258, kind: SOLID });
    town.beam([centre(30) + side * 3, 30, back], [R + side * 13, 7, O + 7], 0.6, { tone: 0x4a5258, kind: SOLID });
  }
}

/**
 * The Metro / Davidson County Courthouse on Public Square, east downtown
 * by the river: limestone, a columned portico facing the square and the
 * water, and the cupola in the middle. It sits in the block between the
 * streets at r 150/228 and o 214/292, clear of the Batman Building and
 * Riverfront Station.
 */
function courthouse(town: Town) {
  const [R, O] = [188, 252];
  // The square in front of it, down toward the river
  slab(town, R, O - 29, 68, 15, 0.35, { tone: 0x5d8a42, kind: GREEN });
  town.box(R, O - 29, 7, 15, 0.35, 0.5, STONE);
  disc(town, R, O - 29, 4.6, 0.35, 1.0, STONE);
  disc(town, R, O - 29, 4.1, 0.95, 1.05, { tone: 0x2f7f86, kind: POND });
  town.round(R, O - 29, 0.5, 0.5, 1.0, 3.2, STONE, { sides: 10 });
  town.round(R, O - 29, 1.5, 1.5, 3.2, 3.7, STONE, { sides: 14, roof: { tone: 0x2f7f86, kind: POND } });
  for (const side of [-1, 1]) {
    town.box(R + side * 26, O - 29, 0.35, 0.35, 0, 13, { tone: 0xc9ced1, kind: SOLID, glow: 0.4 });
    town.box(R + side * 24.4, O - 29, 3.4, 0.18, 11.2, 12.9, { tone: side < 0 ? 0xb5202e : 0x1c2f52, kind: SOLID, glow: 0.3 });
  }

  // Rusticated base, the main limestone block and its end pavilions
  town.box(R, O, 57, 41, 0, 3.4, { tone: 0xcabfa4, kind: BANDS, bay: 3.4, floor: 1.7 });
  town.box(R, O, 56, 40, 3.4, 18.6, LIMESTONE);
  for (const side of [-1, 1]) {
    town.box(R + side * 21, O, 14, 44, 0, 17.2, LIMESTONE);
    town.box(R + side * 21, O, 15.2, 45.2, 17.2, 18.4, PALE);
  }
  town.box(R, O, 58.4, 42.4, 18.6, 20, PALE);
  town.box(R, O, 50, 34, 20, 21.2, { tone: 0x9a958a, kind: SOLID });

  // The portico facing Public Square: wide steps, six columns, pediment
  for (let k = 0; k < 4; k += 1) {
    town.box(R, O - 26 + k * 1.7, 36 - k * 2, 3.6, 0, 0.85 + k * 0.85, STONE);
  }
  for (let i = 0; i < 6; i += 1) {
    town.round(R - 13.75 + i * 5.5, O - 21.5, 0.95, 0.95, 3.4, 15.2, PALE, { sides: 10 });
  }
  town.box(R, O - 21.5, 34, 4.6, 15.2, 16.8, PALE);
  town.facet([[R - 17, 16.8, O - 23.6], [R + 17, 16.8, O - 23.6], [R, 21.4, O - 23.6]], PALE);
  town.facet([[R + 17, 16.8, O - 19.4], [R - 17, 16.8, O - 19.4], [R, 21.4, O - 19.4]], PALE);
  town.facet([[R - 17, 16.8, O - 23.6], [R, 21.4, O - 23.6], [R, 21.4, O - 19.4], [R - 17, 16.8, O - 19.4]], { tone: 0x8f9389, kind: SOLID });
  town.facet([[R, 21.4, O - 23.6], [R + 17, 16.8, O - 23.6], [R + 17, 16.8, O - 19.4], [R, 21.4, O - 19.4]], { tone: 0x8f9389, kind: SOLID });
  town.box(R, O - 20.4, 16, 0.8, 3.4, 12.6, { tone: 0xffd9a0, kind: LIGHT });

  // The cupola: drum, dome, lantern and finial
  town.box(R, O, 17, 17, 21.2, 23.4, LIMESTONE);
  town.round(R, O, 8.6, 8.6, 23.4, 29.4, { tone: 0xe6dcc4, kind: PUNCHED, bay: 3.4, floor: 6 }, { sides: 16 });
  town.round(R, O, 9.3, 9.3, 29.4, 30.6, PALE, { sides: 16 });
  town.round(R, O, 8.8, 8.8, 30.6, 37.6, { tone: 0x7d9a90, kind: SOLID, glow: 0.35 }, { sides: 16, a2: 2.2, b2: 2.2 });
  town.round(R, O, 2.3, 2.3, 37.6, 40.6, { tone: 0xf2e6c8, kind: SOLID, glow: 0.9 }, { sides: 10 });
  town.round(R, O, 2.7, 2.7, 40.6, 43.6, { tone: 0x7d9a90, kind: SOLID, glow: 0.4 }, { sides: 10, a2: 0.3, b2: 0.3 });
  town.box(R, O, 0.35, 0.35, 43.6, 46.4, { tone: 0xd9b34a, kind: SOLID, glow: 0.6 });

  town.grounds.push([R, O - 4, 40, 36]);
}

/**
 * Bicentennial Capitol Mall State Park: the long green mall running north
 * from the Capitol steps (the hill foot is at o 686) to the carillon at
 * o 904, between the streets at r 618 and r 774. The cross streets at
 * o 760 and o 838 cut through it, as they do in life, so the lawn,
 * columns and fountain channel all leave gaps there and cars can cross
 * and loop round it.
 */
function bicentennialMall(town: Town) {
  const R = 700;
  const lawn: Skin = { tone: 0x5d8a42, kind: GREEN };
  // Lawn, central walk and the Rivers of Tennessee fountain channel,
  // in three stretches between the cross streets
  for (const [o0, o1] of [[693, 750], [770, 828], [848, 905]] as const) {
    const mid = (o0 + o1) / 2;
    const deep = o1 - o0;
    slab(town, R, mid, 52, deep, 0.35, lawn);
    town.box(R, mid, 9, deep, 0.35, 0.5, STONE);
    town.box(R + 17, mid, 3.6, deep, 0.35, 0.55, { tone: 0x2f7f86, kind: POND }, { roof: { tone: 0x2f7f86, kind: POND } });
    town.box(R - 17, mid, 3, deep, 0.35, 0.48, STONE);
  }
  // Fountain jets along the channel
  for (let o = 704; o <= 900; o += 18) {
    if (Math.abs(o - 760) < 13 || Math.abs(o - 838) < 13) continue;
    town.round(R + 17, o, 1.7, 1.7, 0.5, 0.85, STONE, { sides: 12, roof: { tone: 0x2f7f86, kind: POND } });
    town.round(R + 17, o, 0.85, 0.85, 0.85, 2.7, { tone: 0xcfe8f2, kind: SOLID, glow: 0.55 }, { sides: 8, a2: 0.18, b2: 0.18 });
  }
  // The map plaza at the Capitol end: a granite disc with Tennessee in it
  disc(town, R, 716, 17, 0.35, 0.75, { tone: 0xb9b2a2, kind: SOLID, glow: 0.15 });
  disc(town, R, 716, 13.4, 0.75, 0.88, { tone: 0xc9b98f, kind: SOLID });

  // The columns down both sides, and avenue trees outside them
  for (const side of [-1, 1]) {
    for (const o of [706, 724, 742, 778, 796, 814, 856, 874, 892]) {
      const r = R + side * 38;
      town.box(r, o, 2.8, 2.8, 0, 1.1, STONE);
      town.round(r, o, 1.05, 1.05, 1.1, 21, PALE, { sides: 10 });
      town.box(r, o, 2.9, 2.9, 21, 22.5, STONE);
    }
    for (let o = 700; o <= 902; o += 26) {
      if (Math.abs(o - 760) < 12 || Math.abs(o - 838) < 12) continue;
      const r = R + side * 45;
      town.box(r, o, 0.5, 0.5, 0, 2.6, { tone: 0x5a4632, kind: SOLID });
      town.round(r, o, 3.1, 3.1, 2.4, 7.6, { tone: 0x4d6b2c, kind: GREEN }, { sides: 8, a2: 1.7, b2: 1.7 });
      town.round(r, o, 1.9, 1.9, 6.8, 10.6, { tone: 0x55702f, kind: GREEN }, { sides: 8, a2: 0.4, b2: 0.4 });
    }
  }
  // Lamps along the walk
  for (let o = 700; o <= 902; o += 36) {
    if (Math.abs(o - 760) < 11 || Math.abs(o - 838) < 11) continue;
    for (const side of [-1, 1]) {
      town.box(R + side * 6, o, 0.3, 0.3, 0, 4.4, { tone: 0x2a3138, kind: SOLID });
      town.box(R + side * 6, o, 0.85, 0.85, 4.4, 5.3, { tone: 0xffd9a0, kind: LIGHT });
    }
  }

  // The amphitheater at the far end, terraced seats facing back down the mall
  const arc = (away: number, y: number) =>
    Array.from({ length: 13 }, (_, i) => {
      const t = -1.35 + (2.7 * i) / 12;
      return [R + Math.sin(t) * away, y, 876 + Math.cos(t) * away];
    });
  town.ribbon(arc(13, 1), arc(23, 6.2), { tone: 0xa8a294, kind: SEATS, bay: 11, floor: 1 });
  town.box(R, 872, 21, 8, 0, 1.2, STONE);

  // The carillon tower closing the vista
  town.box(R, 900, 6.4, 6.4, 0, 24, LIMESTONE);
  town.box(R, 900, 5, 5, 24, 28.4, { tone: 0xffd9a0, kind: LIGHT });
  town.round(R, 900, 4.4, 4.4, 28.4, 34, { tone: 0x7d9a90, kind: SOLID, glow: 0.35 }, { sides: 4, turn: Math.PI / 4, a2: 0.3, b2: 0.3 });
  town.taken.push([R, 900, 3.6, 3.6]);

  // Stone piers the entrance sign hangs between, at the Capitol end
  for (const side of [-1, 1]) town.box(R + side * 11, 693, 1.6, 1.6, 0, 5.2, STONE);

  town.grounds.push([R, 799, 50, 110]);
}

/**
 * Dolly Parton's SongTeller Hotel, 211 Commerce St at 3rd Avenue North:
 * the 11-story former office building a block north of Lower Broadway,
 * between 2nd (o 292) and 3rd (o 370), fronting Commerce (r 72) with the
 * museum entrance on 3rd. In the model it fills r 32..63, o 319..359 —
 * behind the Broadway honky-tonks (which end at r 30), clear of the white
 * blocks at o 292..317 and the Batman Building west of 3rd, and off both
 * streets (Commerce traffic runs r 63.5..80.5, 3rd Ave o 361.5..378.5).
 * Curved glass corner at Commerce & 3rd, guitar-shaped entry and pink
 * awnings on Commerce, butterflies in pink and gold, and Jolene's rooftop
 * lounge on the 11th floor. The podium prism registers the footprint in
 * `taken`, so cars and walkers bump into it like every other landmark.
 */
export function songTellerHotel(town: Town) {
  const cream: Skin = { tone: 0xe9dcc4, kind: PUNCHED, bay: 3, floor: 3.6 };
  const pink: Skin = { tone: 0xe7549a, kind: SOLID, glow: 0.55 };
  const blush: Skin = { tone: 0xe3b7c4, kind: PUNCHED, bay: 3.4, floor: 3.6 };
  const gold: Skin = { tone: 0xd9a83c, kind: SOLID, glow: 0.5 };
  const glass: Skin = { tone: 0x6fa8c0, kind: GLASS, bay: 2.4, floor: 3.6 };

  /** The footprint, walked the way Town outlines go, with the Commerce & 3rd corner rounded off */
  const outline = (r0: number, r1: number, o0: number, o1: number, cr: number, co: number, rad: number): Spot[] => {
    const arc = Array.from({ length: 7 }, (_, i): Spot => {
      const t = (i / 6) * (Math.PI / 2);
      return [cr + rad * Math.cos(t), co + rad * Math.sin(t)];
    });
    return [[r0, o0], [r1, o0], ...arc, [r0, o1]];
  };
  const main = outline(33, 63, 320, 358, 51, 346, 12);
  const podium = outline(32, 63, 318.8, 359.2, 51, 347.2, 12);

  // Two-story podium in blush stone; this is the solid footprint
  town.prism(podium, 0, 7.2, blush, podium, null);
  // Gold band where the podium meets the tower
  town.prism(outline(31.8, 63.25, 318.55, 359.45, 51, 347.2, 12.25), 7.2, 8, gold, outline(31.8, 63.25, 318.55, 359.45, 51, 347.2, 12.25), null);
  // The other nine floors, cream with punched windows; pink deck on top
  town.prism(main, 7.2, 39.6, cream, main, { tone: 0xd9a7b8, kind: SOLID, glow: 0.2 });
  // Pink parapet band round the roofline
  town.prism(outline(32.7, 63.3, 319.7, 358.3, 51, 346, 12.3), 38.8, 39.65, pink, outline(32.7, 63.3, 319.7, 358.3, 51, 346, 12.3), { tone: 0xd9a7b8, kind: SOLID, glow: 0.2 });
  // The curved glass corner, a wedge of blue glass over the cream
  const wedge: Spot[] = [[51, 346], ...Array.from({ length: 9 }, (_, i): Spot => {
    const t = (i / 8) * (Math.PI / 2);
    return [51 + 12.25 * Math.cos(t), 346 + 12.25 * Math.sin(t)];
  })];
  town.prism(wedge, 7.2, 38.8, glass, wedge, null);
  // Gold fins up the Commerce face
  for (const o of [324, 330, 336, 342]) town.box(63.05, o, 0.5, 0.7, 8, 38.8, gold);

  // The guitar-shaped main entry on Commerce, pink with a dark sound hole
  const entry = 330;
  const profile: [number, number][] = [[0, 3.4], [1.6, 4.3], [3.2, 4.1], [4.4, 3.1], [5.4, 3.5], [6.4, 2.4], [7.2, 1.15], [9.6, 1.0], [10.6, 1.5], [11.4, 0.7]];
  for (let i = 1; i < profile.length; i += 1) {
    const [[y0, w0], [y1, w1]] = [profile[i - 1], profile[i]];
    town.facet([[63.45, y0, entry - w0], [63.45, y0, entry + w0], [63.45, y1, entry + w1], [63.45, y1, entry - w1]], { tone: 0xe7549a, kind: NEON });
  }
  const hole = Array.from({ length: 12 }, (_, i): [number, number, number] => {
    const t = (i / 12) * Math.PI * 2;
    return [63.55, 4.9 + Math.sin(t) * 1.15, entry + Math.cos(t) * 1.15];
  });
  town.facet(hole, { tone: 0x2a1a10, kind: SOLID });
  for (const off of [-0.55, 0, 0.55]) town.beam([63.6, 1.2, entry + off * 2.2], [63.6, 10.8, entry + off], 0.13, { tone: 0xf0e6cc, kind: SOLID, glow: 0.6 });
  // Lit doors under the guitar body, and the museum glass on 3rd Ave
  town.box(62.9, entry, 0.9, 6.4, 0.2, 4.4, { tone: 0xffd9a0, kind: LIGHT });
  town.box(44, 359, 16, 0.8, 0.4, 6.4, { tone: 0xffd9a0, kind: LIGHT });

  // Pink awnings over the Commerce windows and the museum front on 3rd
  for (const o of [323, 337.5, 343, 348.5]) {
    town.facet([[63, 6.3, o - 2.2], [64.7, 5.3, o - 2.2], [64.7, 5.3, o + 2.2], [63, 6.3, o + 2.2]], pink);
  }
  for (const r of [38.5, 44, 49.5]) {
    town.facet([[r - 2.2, 6.3, 359.2], [r + 2.2, 6.3, 359.2], [r + 2.2, 5.3, 360.9], [r - 2.2, 5.3, 360.9]], pink);
  }

  // Butterflies, pink over gold, on the Commerce and 3rd Ave faces
  const butterfly = (at: (u: number, v: number) => [number, number, number], flip: boolean, scale = 1) => {
    const wings: [number, number][][] = [
      [[0.3, -0.3], [3.2, 0.2], [2.7, 2.3], [0.3, 0.9]],
      [[0.3, -0.5], [0.4, -1.7], [2.2, -2.4], [2.6, -0.7]],
    ];
    for (const side of [1, -1]) {
      wings.forEach((wing, i) => {
        const pts = wing.map(([u, v]) => at(side * u * scale, v * scale));
        town.facet(side * (flip ? -1 : 1) < 0 ? [...pts].reverse() : pts, i ? gold : pink);
      });
    }
    town.beam(at(0, -1.9 * scale), at(0, 1.3 * scale), 0.42 * scale, { tone: 0x8a5a1e, kind: SOLID, glow: 0.5 });
  };
  butterfly((u, v) => [63.2, 29 + v, 352 + u], false, 1.15);
  butterfly((u, v) => [63.2, 21 + v, 326 + u], false, 0.85);
  butterfly((u, v) => [42 + u, 29 + v, 358.2], true, 1.15);

  // Jolene's, the 11th-floor rooftop lounge: glass pavilion, terrace,
  // umbrellas, planters and string lights behind a glass balustrade
  town.box(41, 331, 13, 17, 39.65, 43.3, { tone: 0xc9a0b4, kind: GLASS, bay: 3, floor: 3.65 });
  town.box(41, 331, 14.4, 18.4, 43.3, 43.9, pink);
  town.box(41, 331, 14.8, 18.8, 43.05, 43.3, gold);
  const rail: Skin = { tone: 0xd98bb0, kind: GLASS, bay: 2.2, floor: 1.1 };
  town.box(62.7, 333, 0.3, 26, 39.65, 40.75, rail);
  town.box(42, 357.7, 18, 0.3, 39.65, 40.75, rail);
  town.box(48, 320.3, 30, 0.3, 39.65, 40.75, rail);
  town.box(33.3, 339, 0.3, 38, 39.65, 40.75, rail);
  town.box(62.7, 333, 0.45, 26.4, 40.75, 41, gold);
  town.box(42, 357.7, 18.4, 0.45, 40.75, 41, gold);
  for (const [r, o, tone] of [[56, 329, 0xe7549a], [56, 341, 0xf4f6f8], [55, 352, 0xe7549a], [44, 352, 0xf4f6f8]] as const) {
    town.box(r, o, 0.22, 0.22, 39.65, 42.3, gold);
    town.round(r, o, 2.7, 2.7, 42, 43.1, { tone, kind: SOLID, glow: 0.45 }, { sides: 10, a2: 0.3, b2: 0.3 });
    town.round(r, o, 1.1, 1.1, 39.65, 40.4, { tone: 0x4d6b2c, kind: GREEN }, { sides: 8 });
  }
  for (const o of [324, 332, 340, 348]) town.box(60.8, o, 1.6, 3.4, 39.65, 40.6, { tone: 0x4d6b2c, kind: GREEN });
  // String lights sagging between posts along the Commerce edge
  const posts = [322, 330, 338, 346];
  for (const o of posts) town.box(62.2, o, 0.18, 0.18, 39.65, 43.4, gold);
  for (let i = 1; i < posts.length; i += 1) {
    for (let k = 0; k < 6; k += 1) {
      const t0 = k / 6;
      const t1 = (k + 1) / 6;
      const sag = (t: number) => 43.4 - Math.sin(t * Math.PI) * 0.9;
      const o0 = posts[i - 1] + (posts[i] - posts[i - 1]) * t0;
      const o1 = posts[i - 1] + (posts[i] - posts[i - 1]) * t1;
      town.beam([62.2, sag(t0), o0], [62.2, sag(t1), o1], 0.07, gold);
      town.box(62.2, (o0 + o1) / 2, 0.34, 0.34, sag((t0 + t1) / 2) - 0.42, sag((t0 + t1) / 2) - 0.08, { tone: 0xffd9a0, kind: LIGHT });
    }
  }
  // Posts for the big rooftop sign on the river side (see buildLandmarkSigns)
  for (const r of [38, 58]) town.box(r, 320.6, 0.5, 0.5, 39.65, 44.4, gold);

  town.grounds.push([47.5, 339, 19, 23]);
}

/**
 * Printer's Alley: Nashville's historic neon-lit brick music alley running
 * between Church St (r 150) and Union St (r 228) along o 331. Cobblestone
 * roadway (11m wide, o 325.5..336.5) stays completely open to cars and
 * walkers, flanked by 8 brick jazz/blues clubs, twin overhead wrought-iron
 * archways with 5.5m headroom, and warm zigzag string lights.
 */
function printersAlley(town: Town) {
  const O = 331;
  const iron: Skin = { tone: 0x1c2128, kind: SOLID };
  const bricks = [0x7c3f31, 0x8d523e, 0x67372c, 0x93624b, 0x744136, 0x884c38];
  const neons = [0xffa826, 0xc05cff, 0xff3b6e, 0x2ee2ff, 0xffd13b, 0x48f5a8];

  // Cobblestone alley pavement & low sidewalk curbs (flat facets, zero ground collision)
  town.facet([[157.5, 0.08, O - 5.6], [220.5, 0.08, O - 5.6], [220.5, 0.08, O + 5.6], [157.5, 0.08, O + 5.6]], { tone: 0x56433c, kind: SOLID });
  for (const side of [-1, 1]) {
    const c0 = O + side * 5.6;
    const c1 = O + side * 7.2;
    const [lo, hi] = side > 0 ? [c0, c1] : [c1, c0];
    town.facet([[158, 0.14, lo], [220, 0.14, lo], [220, 0.14, hi], [158, 0.14, hi]], { tone: 0x8b8276, kind: SOLID });
  }

  // Historic 2-to-4-story brick jazz/blues/karaoke clubs lining both sides
  const slots = [
    { r: 166.8, w: 14.2, hs: 14.5, hn: 17.0, ds: 20.4, dn: 20.8 },
    { r: 181.6, w: 14.4, hs: 18.5, hn: 13.5, ds: 20.8, dn: 20.2 },
    { r: 196.4, w: 14.4, hs: 13.0, hn: 19.5, ds: 20.2, dn: 20.8 },
    { r: 211.2, w: 14.2, hs: 16.5, hn: 15.0, ds: 20.6, dn: 20.4 },
  ];
  slots.forEach((slot, i) => {
    for (const side of [-1, 1]) {
      const h = side < 0 ? slot.hs : slot.hn;
      const d = side < 0 ? slot.ds : slot.dn;
      const o = O + side * (7.2 + d / 2); // alley wall sits at O ± 7.2 (1.7m clear of 5.5m road)
      const faceO = O + side * 7.2;
      const tone = bricks[(i * 2 + (side > 0 ? 1 : 0)) % bricks.length];
      const neonTone = neons[(i * 2 + (side > 0 ? 3 : 0)) % neons.length];
      const altNeon = neons[(i * 2 + (side > 0 ? 5 : 2)) % neons.length];
      town.box(slot.r, o, slot.w, d, 0, h, { tone, bay: 2.8, floor: 3.7 }, { roof: 0x6f6c66 });
      // Stone cornice & parapet trim
      town.box(slot.r, o, slot.w + 0.4, d + 0.4, h - 0.8, h - 0.1, LIMESTONE);
      // Warm glowing club awning flush against brick facade over sidewalk (high at y=3.1..3.55)
      town.box(slot.r, faceO - side * 0.65, slot.w - 2.6, 1.3, 3.1, 3.55, { tone: neonTone, kind: SOLID, glow: 0.45 }, { under: true });
      // Warm lit club entry doorway grounded cleanly on the y=0.14 sidewalk curb
      town.box(slot.r, faceO - side * 0.08, 3.4, 0.2, 0.14, 2.9, { tone: 0xffd28a, kind: LIGHT });
      // Projecting neon club blade flush-mounted into the brick facade with twin iron brackets
      const bladeR = slot.r + (i % 2 ? 3.2 : -3.2);
      const bladeTop = Math.min(h - 1.5, 9.6);
      town.box(bladeR, faceO - side * 0.55, 0.42, 1.1, 4.5, bladeTop, { tone: neonTone, kind: NEON });
      town.box(bladeR, faceO - side * 0.58, 0.18, 1.16, 4.9, 5.08, iron);
      town.box(bladeR, faceO - side * 0.58, 0.18, 1.16, bladeTop - 0.6, bladeTop - 0.42, iron);
      // Horizontal neon fascia band flush against the facade below the blade
      town.box(slot.r, faceO - side * 0.15, slot.w - 3.6, 0.35, 3.85, 4.35, { tone: altNeon, kind: NEON });
    }
  });

  // Twin wrought-iron overhead entrance archways just outside the club facades
  // (Church St r=158.6, Union St r=219.4; pillars at O ± 6.45 on sidewalk curbs, 5.4m+ headroom)
  for (const archR of [158.6, 219.4]) {
    for (const side of [-1, 1]) {
      town.box(archR, O + side * 6.45, 0.62, 0.62, 0, 9.25, iron);
      town.box(archR, O + side * 6.45, 0.96, 0.96, 0, 0.6, LIMESTONE);
    }
    // Upper and lower iron transoms + neon accents cleanly outside the 5.82..8.82 sign window
    town.box(archR, O, 0.48, 13.5, 8.92, 9.25, iron, { under: true });
    town.box(archR, O, 0.30, 12.8, 9.25, 9.52, { tone: 0xffaa33, kind: NEON });
    town.box(archR, O, 0.44, 13.2, 5.42, 5.72, iron, { under: true });
    town.box(archR, O, 0.28, 12.2, 5.20, 5.42, { tone: 0xc066ff, kind: NEON }, { under: true });
    // Solid 3D marquee sign housing + horizontal & vertical mounting struts (zero Z-fighting or air gaps)
    town.box(archR, O, 0.18, 9.8, 5.78, 8.86, iron, { under: true });
    for (const sy of [6.45, 8.15]) {
      town.box(archR, O - 5.65, 0.2, 1.55, sy - 0.1, sy + 0.1, iron);
      town.box(archR, O + 5.65, 0.2, 1.55, sy - 0.1, sy + 0.1, iron);
    }
    for (const so of [-3.2, 0, 3.2]) {
      town.box(archR, O + so, 0.2, 0.22, 5.7, 5.8, iron);
      town.box(archR, O + so, 0.2, 0.22, 8.84, 8.94, iron);
    }
  }

  // Overhead zigzag festoon string lights anchored flush into the O ± 7.2 brick facades
  const anchors = [165, 174.5, 184, 193.5, 203, 212.5];
  for (let i = 0; i < anchors.length - 1; i += 1) {
    const r0 = anchors[i];
    const r1 = anchors[i + 1];
    const o0 = O + (i % 2 === 0 ? -7.2 : 7.2);
    const o1 = O + (i % 2 === 0 ? 7.2 : -7.2);
    for (let k = 0; k < 6; k += 1) {
      const t0 = k / 6;
      const t1 = (k + 1) / 6;
      const sag = (t: number) => 6.6 - Math.sin(t * Math.PI) * 0.55;
      const sr0 = r0 + (r1 - r0) * t0;
      const sr1 = r0 + (r1 - r0) * t1;
      const so0 = o0 + (o1 - o0) * t0;
      const so1 = o0 + (o1 - o0) * t1;
      town.beam([sr0, sag(t0), so0], [sr1, sag(t1), so1], 0.06, iron);
      town.box((sr0 + sr1) / 2, (so0 + so1) / 2, 0.28, 0.28, sag((t0 + t1) / 2) - 0.34, sag((t0 + t1) / 2) - 0.06, { tone: 0xffd78a, kind: LIGHT });
    }
  }

  town.grounds.push([189, O, 31, 31]);
}

/** All of them, into the one batched Town mesh */
export function buildLandmarks(town: Town) {
  buildCentennialPark(town);
  buildNashvilleYards(town);
  buildTheGulch(town);
  buildLockerRoom(town);
  soundsStadium(town);
  courthouse(town);
  bicentennialMall(town);
  songTellerHotel(town);
  printersAlley(town);
  buildCivicLandmarks(town);
}

/** Canvas signs, the way the transit signs are made: one draw call each.
 *  `turn` faces them: Math.PI toward the house, -Math.PI / 2 onto Commerce
 *  (the +right face), 0 onto 3rd Ave (the +out face). MeshBasicMaterial,
 *  so they read at night the way the transit signs do. */
export function buildLandmarkSigns(): THREE.Group {
  const group = new THREE.Group();
  const sign = (lines: [string, string], w: number, r: number, y: number, o: number, bg: string, fg: string, turn = Math.PI, doubleSided = true) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, w * 0.3125),
      new THREE.MeshBasicMaterial({ map: signTexture(lines, bg, fg), side: doubleSided ? THREE.DoubleSide : THREE.FrontSide })
    );
    mesh.position.set(-r, y, o);
    mesh.rotation.y = turn;
    group.add(mesh);
  };
  sign(['FIRST HORIZON PARK', 'Nashville Sounds'], 34, 462, 16.8, 611.4, '#14213d', '#f4f6f8');
  // Centennial Park: entrance board facing 25th Ave, Parthenon frieze, lake
  sign(['CENTENNIAL PARK', 'The Parthenon · Lake Watauga'], 26, -370, 4.6, 502, '#1e4d3a', '#f4f6f8', -Math.PI / 2);
  sign(['PARTHENON', 'Centennial Park'], 20, -431.8, 12.65, 502, '#e9e2d0', '#4a3f2a', -Math.PI / 2);
  sign(['LAKE WATAUGA', 'Centennial Park'], 13, -378, 3.2, 502, '#164e63', '#e8f6fa', -Math.PI / 2);
  // Nashville Yards: plaza entrance, then the towers by name
  sign(['NASHVILLE YARDS', 'Amazon · Grand Hyatt · The Pinnacle'], 30, -196, 6.2, 456, '#101820', '#f4f6f8');
  sign(['amazon', 'Nashville Yards'], 22, -222.6, 58, 578, '#131921', '#ff9900', -Math.PI / 2);
  sign(['GRAND HYATT', 'Nashville'], 24, -142.6, 50, 578, '#2a2118', '#f4e2b8', -Math.PI / 2);
  sign(['THE PINNACLE', 'Nashville Yards'], 20, -144.6, 66, 498, '#0d2b2e', '#bfe8ea', -Math.PI / 2);
  sign(['THE PINNACLE', 'Live at Nashville Yards'], 26, -208, 11, 458.8, '#1a0d2e', '#d8c8ff');
  sign(['BICENTENNIAL MALL', 'State Park'], 21, 700, 8.4, 693, '#1e4d3a', '#f4f6f8');
  // The Gulch: district board at Demonbreun/12th, wings mural caption on
  // 11th, street blades on the corner
  sign(['THE GULCH', '12th Ave S · Demonbreun'], 30, -84, 7.8, 827, '#101820', '#ffd76b');
  sign(['WHAT LIFTS YOU', 'The Gulch wings · 11th Ave S'], 20, -123, 13.4, 785.8, '#2a2118', '#f6f2ea');
  sign(['12TH AVE S', 'The Gulch'], 11, -97, 5.2, 827, '#14532d', '#f4f6f8', -Math.PI / 2);
  sign(['DEMONBREUN ST', 'The Gulch'], 11, -71, 5.2, 827, '#14532d', '#f4f6f8', -Math.PI / 2);
  // The Locker Room on Buchanan: rooftop board facing the street (-r),
  // then the Buchanan Street sign at the lot corner
  sign(['THE LOCKER ROOM', 'Sports Bar & Lounge · 2203 Buchanan St'], 20, 1277.7, 9.5, 1194, '#160a12', '#ffd76b', Math.PI / 2);
  sign(['BUCHANAN ST', '2203 · North Nashville'], 7.5, 1251.2, 4.1, 1178.5, '#14532d', '#f4f6f8', Math.PI / 2);
  // SongTeller: the big rooftop sign toward the river, then street level —
  // Commerce for the hotel, 3rd Ave for the museum, Jolene's over the terrace
  sign(['SONGTELLER', 'Dolly Parton'], 26, 48, 44.6, 319.55, '#7a1e4d', '#ffe3f0');
  sign(['SongTeller', 'Dolly Parton Hotel'], 20, 63.65, 10.6, 343, '#7a1e4d', '#ffe3f0', -Math.PI / 2);
  sign(['Life of Many Colors', 'Dolly Parton Museum'], 17, 44, 9.6, 359.55, '#7a1e4d', '#ffe3f0', 0);
  sign(['Jolene’s', 'Rooftop Lounge'], 15, 63.55, 42.3, 339, '#7a1e4d', '#ffe3f0', -Math.PI / 2);
  // Civic landmarks: War Memorial facing Legislative Plaza (+out),
  // Symphony and Music City Center facing +right, Municipal Auditorium
  // facing 4th Ave (+out), Farmers' Market facing Rosa L. Parks (+right)
  sign(['WAR MEMORIAL', '301 6th Ave N · Legislative Plaza'], 24, 579, 18.2, 589.2, '#2a3138', '#f4e2b8', 0);
  sign(['SCHERMERHORN', 'Symphony Center · 1 Symphony Place'], 22, -62.8, 18.4, 409, '#2a2118', '#f4e2b8', -Math.PI / 2);
  sign(['MUSIC CITY CENTER', '201 Rep. John Lewis Way S'], 34, -168.6, 20, 600, '#101820', '#bfe8ea', -Math.PI / 2);
  sign(['MUNICIPAL AUDITORIUM', '417 4th Ave N'], 26, 345, 9, 440.3, '#1a0d2e', '#ffbe44', 0);
  sign(["NASHVILLE FARMERS' MARKET", '900 Rosa L. Parks Blvd'], 26, 613.4, 8.2, 799, '#1e4d3a', '#f4f6f8', -Math.PI / 2);
  // Printer's Alley overhead neon arch signs on both front/back faces of each 3D marquee box
  for (const archR of [158.6, 219.4]) {
    sign(["PRINTER'S ALLEY", 'Historic Blues & Jazz District'], 9.6, archR - 0.11, 7.32, 331, '#1a0d2e', '#ffbe44', Math.PI / 2, false);
    sign(["PRINTER'S ALLEY", 'Historic Blues & Jazz District'], 9.6, archR + 0.11, 7.32, 331, '#1a0d2e', '#ffbe44', -Math.PI / 2, false);
  }
  return group;
}
