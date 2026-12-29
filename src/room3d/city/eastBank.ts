/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { crossing, RIVER_HALF, type Spot } from './river';
import { AMBER_LIGHT, BANDS, DOME, FIELD, GLASS, GREEN, LIGHT, NEON, POND, PUNCHED, RIBS, SEATS, SOLID, TIMBER, TUBES, oval, rounded, type Skin, type Town } from './town';

/** The old stadium by the river and the new one going up behind it, both in from the right of the house */
export const OLD_STADIUM: Spot = [312, -22];
export const NEW_STADIUM: Spot = [306, -304];
/** Where the campus is, further down the river */
export const CAMPUS = 690;

const NAVY = 0x1c2f52;
const RED = 0xb5202e;
const STEEL = 0xd9503f;

/**
 * Open to the sky: a blue bowl with a ring of red, and two big stands along the sides with red steel lights on top.
 * The pitch runs the same way as the river.
 */
function oldStadium(town: Town) {
  const [R, O] = OLD_STADIUM;
  const pitch = rounded(R, O, 150, 88, 33, 56).reverse();
  /** Round the pitch, so far back from it, the way you'd see it from the middle */
  const ring = (back: number, y: number) => [...pitch, pitch[0]].map(({ r, o, nr, no }) => [r + nr * back, y, o + no * back]);
  town.facet([[R - 74, 0.4, O - 42], [R + 74, 0.4, O - 42], [R + 74, 0.4, O + 42], [R - 74, 0.4, O + 42]], { tone: 0x3f7a35, kind: FIELD }, [-74, 74, 74, -74], [-42, -42, 42, 42]);
  town.ribbon(ring(0, 0.4), ring(0, 2.4), { tone: 0x5fa8dc, kind: SOLID, glow: 0.5 });
  town.ribbon(ring(0, 2.4), ring(24, 14), { tone: NAVY, kind: SEATS, bay: 9, floor: 0.9 });
  town.ribbon(ring(24, 14), ring(27, 14.4), { tone: 0xb3b0a8, kind: SOLID, glow: 0.3 });
  town.ribbon(ring(27, 0).reverse(), ring(27, 14.4).reverse(), { tone: 0xb9b5ab, kind: SOLID, glow: 0.1 });

  for (const side of [-1, 1]) {
    const n = 16;
    // Along the stand from one end to the other: further round and lower towards both ends
    const run = (reach: number, away: number, bend: number, up: number, drop: number) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const u = (-1 + (2 * i) / n) * side;
        return [R + u * reach, up - drop * u * u, O + side * (away - bend * u * u)];
      });
    const inner = run(84, 67, 13, 17.5, 0);
    const club = run(92, 80, 16, 25, 0);
    town.ribbon(run(83, 66, 13, 14.4, 0), inner, { tone: 0x2b2f33, kind: SOLID, glow: 0.2 });
    town.ribbon(inner, club, { tone: RED, kind: SEATS, bay: 12, floor: 0.9 });
    town.ribbon(club, run(89, 77, 15, 29, 0), { tone: 0x23282d, kind: SOLID, glow: 0.45 });
    const low = run(89, 77, 15, 29, 0);
    const high = run(117, 113, 30, 60, 13);
    town.ribbon(low, high, { tone: NAVY, kind: SEATS, bay: 12, floor: 0.9 });
    // The back of the stand, seen from outside
    const lip = run(118, 114.5, 30, 60.5, 13);
    const foot = run(104, 92, 22, 14, 0);
    town.ribbon(high, lip, { tone: STEEL, kind: SOLID, glow: 0.2 });
    town.ribbon([...foot].reverse(), [...lip].reverse(), { tone: 0x9ca1a4, kind: RIBS, bay: 9, floor: 30 });
    town.ribbon(run(108, 98, 23, 0, 0).reverse(), run(108, 98, 23, 14.5, 0).reverse(), { tone: 0xaaa69d, kind: BANDS, bay: 6, floor: 4.8 });
    // Red steel holding the lights
    for (const u of [-0.86, -0.32, 0.32, 0.86]) {
      const top = 60 - 13 * u * u;
      const [r, o] = [R + u * 118, O + side * (114 - 30 * u * u)];
      const skin: Skin = { tone: STEEL, kind: SOLID, glow: 0.12 };
      const p = (a: number, y: number, b: number): number[] => [r + a, top + y, o + side * b];
      for (const a of [-9, 9]) {
        town.beam(p(a, -10, 0.5), p(a, 11, -3), 0.8, skin);
        town.beam(p(a, 11, -3), p(a, 13, -9), 0.8, skin);
        town.beam(p(a, 0, 0), p(a, 13, -9), 0.6, skin);
      }
      for (const [y, b] of [[-3, 0], [4, -1.4], [11, -3], [13, -9]]) town.beam(p(-9, y, b), p(9, y, b), 0.7, skin);
      town.beam(p(-9, -3, 0), p(0, 11, -3), 0.5, skin);
      town.beam(p(9, -3, 0), p(0, 11, -3), 0.5, skin);
      town.beam(p(-9, 11, -3), p(0, 13, -9), 0.5, skin);
      town.beam(p(9, 11, -3), p(0, 13, -9), 0.5, skin);
      town.box(r, o - side * 10, 17, 1.2, top + 10.6, top + 14.6, { tone: 0xf4f7f8, kind: LIGHT });
    }
  }
  // A big screen behind each end, and the ramps at the corners
  for (const end of [-1, 1]) {
    const r = R + end * 122;
    for (const o of [-14, 14]) town.box(r, O + o, 3, 3, 0, 14, { tone: 0x868c90, kind: SOLID });
    town.box(r, O, 5, 46, 13, 33, { tone: 0x5b6165, kind: SOLID });
    town.box(r - end * 3.2, O, 1, 42, 15, 31, { tone: 0x2f7fd6, kind: NEON });
    for (const side of [-1, 1]) {
      const [rr, ro] = [R + end * 113, O + side * 80];
      for (let k = 0; k < 3; k += 1) {
        town.box(rr, ro, 24, 26, 4 + k * 5.4, 5 + k * 5.4, { tone: 0xa3a5a6, kind: SOLID, glow: 0.12 }, { under: true });
        town.box(rr, ro, 24.6, 26.6, 5 + k * 5.4, 6 + k * 5.4, { tone: STEEL, kind: SOLID }, { roof: 0x8f9294 });
      }
      for (const a of [-10.6, 10.6]) for (const b of [-11.6, 0, 11.6]) town.box(rr + a, ro + b, 1, 1, 0, 15.6, { tone: 0xd4d5d3, kind: SOLID });
    }
  }
  town.grounds.push([R, O, 140, 122]);
}

/** Square, with porches all the way round looking out over the city, and a round see-through roof that glows at night */
function newStadium(town: Town) {
  const [R, O] = NEW_STADIUM;
  const wall: Skin = { tone: 0x2c3236, kind: GLASS, bay: 5.5, floor: 13 };
  const bronze: Skin = { tone: 0x8d6b48, kind: RIBS, bay: 2.6, floor: 13.6, glow: 0 };
  const slab: Skin = { tone: 0xf0f1ee, kind: SOLID, glow: 0.5, hue: AMBER_LIGHT };
  const porch = 0xb9b4a8;
  const level = (w: number, d: number, y0: number, y1: number, skin: Skin, dr = 0, d0 = 0) => town.box(R + dr, O + d0, w, d, y0, y1, skin, { cut: 5, roof: porch });
  level(206, 204, 0, 15, wall);
  town.box(R - 3, O + 4, 236, 232, 15, 16.8, slab, { cut: 4, roof: porch, under: true });
  level(212, 208, 16.8, 30, bronze);
  town.box(R + 4, O - 2, 230, 238, 30, 31.8, slab, { cut: 4, roof: porch, under: true });
  level(206, 212, 31.8, 45, wall);
  town.box(R, O, 238, 230, 45, 46.8, slab, { cut: 4, roof: porch, under: true });
  level(202, 202, 46.8, 59, bronze);
  town.box(R, O, 246, 242, 59, 61.6, slab, { cut: 3, roof: 0xf3f4f1, under: true });
  // White columns up the corners
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const k of [0, 1]) town.box(R + a * (k ? 116 : 92), O + b * (k ? 90 : 114), 2.6, 2.6, 0, 59, slab);
  town.round(R, O, 103, 103, 61.6, 65.4, { tone: 0x3a4146, kind: SOLID, glow: 0.3 }, { sides: 48, roof: null });
  const dome: Skin = { tone: 0xdfe9ef, kind: DOME };
  const rings: [number, number][] = [[103, 65.4], [84, 69], [60, 72], [32, 73.8], [0.4, 74.4]];
  for (let i = 1; i < rings.length; i += 1) {
    const [[a, y0], [b, y1]] = [rings[i - 1], rings[i]];
    const [low, high] = [oval(R, O, a, a, 48), oval(R, O, b, b, 48)];
    low.forEach(([r, o], k) => {
      const j = (k + 1) % 48;
      town.facet([[r, y0, o], [low[j][0], y0, low[j][1]], [high[j][0], y1, high[j][1]], [high[k][0], y1, high[k][1]]], dome, [k, k + 1, k + 1, k], [a, a, b, b]);
    });
  }
  town.grounds.push([R, O, 130, 130]);
}

/** The new neighborhood between them and the house: the tall hotel, then brick and glass round a square with trees in */
function eastpoint(town: Town) {
  {
    const [r, o] = [111, -215];
    const turn = 0.05;
    const wall: Skin = { tone: 0xcdb59f, kind: PUNCHED, bay: 2.7, floor: 7.4 };
    const white: Skin = { tone: 0xeee3d6, kind: SOLID, glow: 0.5 };
    town.box(r, o, 54, 42, 0, 15, { tone: 0xe6ddd0, kind: RIBS, bay: 7, floor: 15 }, { turn });
    town.box(r, o, 48, 22, 15, 103, wall, { turn });
    town.box(r, o, 48.6, 22.6, 102.4, 104, white, { turn });
    town.box(r, o, 32, 28, 15, 124, { ...wall, tone: 0xd6c0ab }, { turn });
    // Open at the top, like a doorway
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    for (const side of [-1, 1]) town.box(r + side * 15.8 * c, o + side * 15.8 * s, 1.8, 29, 15, 137, white, { turn });
    town.box(r, o, 33.4, 29, 135, 138, white, { turn, under: true });
    town.box(r, o, 24, 18, 124, 131, { tone: 0xffdca8, kind: LIGHT }, { turn });
  }
  (
    [
      [111, -137, 42, 30, 24, 0x9b5c43, PUNCHED],
      [33, -215, 44, 28, 31, 0x8f8f88, BANDS],
      [33, -137, 40, 32, 22, 0xa4684b, PUNCHED],
      [33, -293, 46, 28, 36, 0xc9bfae, PUNCHED],
      [111, -293, 48, 30, 45, 0x6f8b98, GLASS],
      [111, -371, 40, 30, 28, 0xb08a68, PUNCHED],
    ] as const
  ).forEach(([r, o, w, d, h, tone, kind]) => {
    town.box(r, o, w, d, 0, h, { tone, kind, bay: 3, floor: 3.6 }, { roof: { tone: 0x6c8a4c, kind: GREEN } });
    town.box(r + w * 0.2, o, w * 0.34, d * 0.5, h, h + 3.4, { tone: 0xd7d3c8, kind: SOLID });
  });
  // The glasshouse on the square
  town.box(33, -59, 15, 26, 0, 7, { tone: 0xbfe2dc, kind: GLASS, bay: 2, floor: 3.5 }, { roof: null });
  town.gable(33, -59, 15.6, 26.6, 7, 12, { tone: 0xcfeee6, kind: GLASS, bay: 2, floor: 2 });
}

/** The performing arts center: folds of aluminum tube like a stage curtain, lifted at the hem over a glass lobby */
function artsCenter(town: Town) {
  const [R, O] = [111, -59];
  const n = 120;
  const outline = rounded(R, O, 56, 38, 12, n);
  const fold = (grow: number) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const { r, o, nr, no } = outline[i % n];
      const t = (i / n) * Math.PI * 2;
      const wave = grow + 1.1 * Math.sin(t * 20) + 0.7 * Math.sin(t * 9 + 1);
      return { r: r + nr * wave, o: o + no * wave, t };
    });
  const lift = (t: number) => 2.8 + 6 * Math.max(0, Math.sin(t * 2 + 0.6)) ** 1.6;
  const high = (t: number) => 26 + 4 * Math.sin(t * 2 - 0.9) + Math.sin(t * 5);
  const metal: Skin = { tone: 0xe3dccb, kind: TUBES, bay: 1, floor: 8 };
  const top = fold(0);
  town.ribbon(fold(2.1).map(({ r, o, t }) => [r, lift(t), o]), top.map(({ r, o, t }) => [r, high(t), o]), metal);
  // The back of it, where it stands up above the roof
  const inside = fold(-0.5).reverse();
  town.ribbon(inside.map(({ r, o }) => [r, 19, o]), inside.map(({ r, o, t }) => [r, high(t) - 0.1, o]), { tone: 0x9a968c, kind: SOLID, glow: 0.1 });
  town.box(R, O, 50, 32, 0, 18, { tone: 0xf2c98f, kind: GLASS, bay: 3, floor: 9, glow: 0.8 }, { cut: 5 });
  town.prism(top.slice(0, -1).map(({ r, o }): Spot => [R + (r - R) * 0.985, O + (o - O) * 0.985]), 18, 20.6, { tone: 0xc9c6bd, kind: SOLID }, undefined, 0xb9b8b2);
  town.box(R + 5, O + 1.5, 26, 18, 20, 37, { ...metal, floor: 17 }, { cut: 5, roof: 0xb9b8b2 });
  town.grounds.push([R, O, 30, 22]);
}

/**
 * The $4.5 billion campus down the river: low timber buildings in the trees around a long lake, a round hall, and a
 * hotel by the footbridge.
 */
function campus(town: Town, rand: () => number) {
  const { at: middle, across, along } = crossing(CAMPUS);
  /** Along the river from the middle of the campus, and in from the water's edge */
  const place = (s: number, inland: number): Spot => [middle[0] - along[0] * s - across[0] * (RIVER_HALF + inland), middle[1] - along[1] * s - across[1] * (RIVER_HALF + inland)];
  const turn = Math.atan2(-along[1], -along[0]);
  const wood = [0xb98a63, 0xa87a56, 0xc49a72, 0x9d7452];

  const lake: number[][] = [];
  const shore: number[][] = [];
  for (let i = 0; i <= 30; i += 1) {
    const s = -118 + i * 10;
    const thin = Math.sin((i / 30) * Math.PI) ** 0.4;
    const mid = 52 + 9 * Math.sin(i * 0.55);
    const [a, b] = [place(s, mid - 17 * thin), place(s, mid + (15 + 5 * Math.sin(i * 1.1)) * thin)];
    lake.push([a[0], 0.55, a[1]]);
    shore.push([b[0], 0.55, b[1]]);
  }
  town.ribbon(shore, lake, { tone: 0x2f7f86, kind: POND });

  // Two rows of them, each with its floors stepping back and solar panels on the roof
  for (const [row, count] of [[92, 8], [134, 8]] as const) {
    for (let i = 0; i < count; i += 1) {
      const s = -160 + (i + (row > 100 ? 0.1 : 0.4)) * 37 + rand() * 7;
      const [r, o] = place(s, row + (rand() - 0.5) * 12);
      const tone = wood[Math.floor(rand() * wood.length)];
      const floors = 3 + Math.floor(rand() * 2.4);
      const [w, d] = [21 + rand() * 6, 18 + rand() * 6];
      for (let f = 0; f < floors; f += 1) {
        const shrink = f * 1.7;
        const slide = (f % 2 ? 1.6 : -1.2) * (i % 2 ? 1 : -1);
        const [fr, fo] = [r + Math.cos(turn) * slide, o + Math.sin(turn) * slide];
        town.box(fr, fo, w - shrink, d - shrink, f * 4.4, f * 4.4 + 4.4, { tone, kind: TIMBER, bay: 3, floor: 4.4 }, { turn, roof: 0xcdb796 });
      }
      const top = floors * 4.4;
      town.box(r, o, w - floors * 1.7 + 3, d - floors * 1.7 + 3, top, top + 0.7, { tone: 0xc7a882, kind: SOLID, glow: 0.25 }, { turn, under: true });
      town.box(r, o, (w - floors * 1.7) * 0.6, (d - floors * 1.7) * 0.6, top + 0.7, top + 1.5, { tone: 0x26364a, kind: SOLID }, { turn, roof: { tone: 0x2d4058, kind: GLASS, bay: 2, floor: 2 } });
    }
  }
  {
    // The round hall
    const [r, o] = place(-146, 60);
    const pale: Skin = { tone: 0xd9c3a6, kind: SOLID, glow: 0.4 };
    town.round(r, o, 23, 23, 0, 5, { tone: 0xb98a63, kind: TIMBER, bay: 3, floor: 5 }, { sides: 28 });
    [[25.5, 5, 6.2], [20, 6.2, 8], [14, 8, 9.6], [7, 9.6, 11]].forEach(([a, y0, y1]) => town.round(r, o, a, a, y0, y1, pale, { sides: 28, a2: a - 3.4, b2: a - 3.4 }));
  }
  {
    // The hotel: square, a balcony round every floor, and a hat
    const [r, o] = place(-188, 74);
    for (let f = 0; f < 10; f += 1) town.box(r, o, 27 - f * 0.25, 27 - f * 0.25, f * 4, f * 4 + 4, { tone: 0xab7b55, kind: TIMBER, bay: 3, floor: 4 }, { turn });
    town.box(r, o, 31, 31, 40, 43, { tone: 0x8a6446, kind: SOLID, glow: 0.3 }, { turn, w2: 22, d2: 22, under: true });
  }
  const [r, o] = place(-15, 95);
  town.grounds.push([r, o, 175, 135]);
  return { place };
}

/** Everything on the house's side of the river */
export function buildEastBank(town: Town, rand: () => number) {
  oldStadium(town);
  newStadium(town);
  eastpoint(town);
  artsCenter(town);
  return campus(town, rand);
}

/** Where only parks and car parks go */
export const isOpenGround = (r: number, o: number) => o > -150 && o < 90 && r > -110 && r < 200;
