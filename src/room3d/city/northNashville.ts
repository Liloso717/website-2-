/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { seeded } from '../../squads/shapes';
import { JEFFERSON } from './river';
import { BANDS, FIELD, GLASS, GREEN, LIGHT, NEON, SEATS, SOLID, type Skin, type Town } from './town';

const BRICKS = [0x8f4a36, 0x7a4032, 0xa25c43, 0x9c7a5a, 0xb9a184, 0x6f3b30];
const PAINTS = [0xe2572b, 0xf0b429, 0x2a9d8f, 0x3a6ea5, 0x8e4a9e, 0xd1345b];
const STONE = 0xe6dfd0;
// The houses round Fisk and Jefferson: quiet paint and brick, dark roofs, the odd bright door
const SIDINGS = [0xd8cfbc, 0xb7c0ae, 0x9fb4c0, 0xd9c08a, 0xc4a189, 0xa8b8a4, 0xd3b8a6, 0xe4ded2, 0x96503c, 0x8a4a38];
const ROOF_TONES = [0x4c4640, 0x5d5148, 0x6b4a3a, 0x555c60, 0x74584a, 0x3f4448];
const DOORS = [0x7a2e2a, 0x2e5a5c, 0x2c3e63, 0xb07d2b, 0x4a5d3a];
const LEAVES = [0x4d6b2c, 0x5b7a33, 0x3f5c27, 0x6b8238];

/** Brick with white bands round it at every floor, the way both campuses build */
function banded(town: Town, r: number, o: number, w: number, d: number, tall: number, floors: number, tone: number, bay = 3.4) {
  const each = tall / floors;
  town.box(r, o, w, d, 0, tall, { tone, bay, floor: each });
  for (let f = 1; f <= floors; f += 1) town.box(r, o, w + 0.7, d + 0.7, f * each - 0.7, f * each - 0.1, { tone: STONE, kind: SOLID });
}

/** Shops, clubs and churches along Jefferson Street, paintings on the ends of them, and the interstate going over */
function jeffersonStreet(town: Town, rand: () => number) {
  for (const side of [-1, 1]) {
    for (let o = 878; o < 1330; ) {
      const w = 10 + rand() * 9;
      const mid = o + w / 2;
      const crossO = 214 + Math.round((mid - 214) / 78) * 78;
      const street = o < crossO + 9.5 && o + w > crossO - 9.5;
      const under = Math.abs(mid - 1228) < 34;
      const fisk = side > 0 && mid > 1026 && mid < 1196;
      if (!street && !under && !fisk) {
        const h = 6 + rand() * 7;
        const deep = 18 + rand() * 6;
        const r = JEFFERSON + side * (13 + deep / 2);
        town.box(r, mid, deep, w - 0.8, 0, h, { tone: BRICKS[Math.floor(rand() * BRICKS.length)], bay: 2.8, floor: 3.9 }, { roof: 0x8d8a84 });
        town.box(r, mid, deep + 0.6, w - 0.2, h - 0.9, h - 0.2, { tone: STONE, kind: SOLID });
        // An awning, and a sign or a painting on the end wall that faces you as you come up the street
        const paint = () => PAINTS[Math.floor(rand() * PAINTS.length)];
        town.box(JEFFERSON + side * 12, mid, 2.2, w - 2.4, 3.1, 3.5, { tone: paint(), kind: SOLID, glow: 0.3 }, { under: true });
        if (rand() > 0.5) town.box(JEFFERSON + side * 11.4, o + 1.4, 2.4, 0.6, 4.4, 4.4 + 3 + rand() * 3, { tone: paint(), kind: NEON });
        else for (let k = 0; k < 4; k += 1) town.box(r - side * (deep / 2 - 3 - k * 3.4), o + 0.3, 3.4, 0.5, 0.8, h - 1.4, { tone: PAINTS[(k * 2 + Math.floor(o)) % PAINTS.length], kind: SOLID, glow: 0.35 });
      }
      o += w;
    }
  }
  // The interstate on its piers, every pier painted, straddling the o=1228 cross-street and skipping grid avenues
  const deck: Skin = { tone: 0xb4b2aa, kind: SOLID, glow: 0.12 };
  town.box(JEFFERSON, 1228, 620, 30, 8.6, 10.6, deck, { roof: 0x7f8180, under: true });
  for (const o of [1213, 1228, 1243]) town.box(JEFFERSON, o, 620, 0.7, 10.6, 11.6, deck);
  for (let k = -9; k <= 9; k += 1) {
    const r = JEFFERSON + k * 32 + 16;
    const nearestAve = -6 + Math.round((r + 6) / 78) * 78;
    if (Math.abs(r - nearestAve) < 11) continue;
    const skin = Math.abs(k * 32 + 16) < 60
      ? { tone: PAINTS[(k + 12) % PAINTS.length], kind: SOLID, glow: 0.45 }
      : { tone: 0xc2bfb6, kind: SOLID };
    for (const po of [1216.5, 1239.5]) town.box(r, po, 2.4, 2.6, 0, 8.6, skin);
  }
  town.grounds.push([JEFFERSON, 1228, 316, 22], [JEFFERSON, 1105, 40, 235]);
}

/** Fisk: Jubilee Hall with its spire on the corner, the chapel and the old library tower round a green */
function fisk(town: Town) {
  const brick = 0x8a3f30;
  const slate: Skin = { tone: 0x5b6068, kind: SOLID };
  const [r, o] = [1062, 1062];
  const [long, deep, eaves] = [50, 16, 18.5];
  // Two wings off one corner
  const wing = (wr: number, wo: number, w: number, d: number, across: boolean) => {
    town.box(wr, wo, w + 0.8, d + 0.8, 0, 3.4, { tone: STONE, kind: SOLID });
    town.box(wr, wo, w, d, 3.4, eaves, { tone: brick, bay: 2.9, floor: 3.8 });
    for (let f = 0; f < 4; f += 1) town.box(wr, wo, w + 0.6, d + 0.6, 5.6 + f * 3.8, 6.1 + f * 3.8, { tone: STONE, kind: SOLID });
    town.box(wr, wo, w + 1.4, d + 1.4, eaves, eaves + 5, slate, across ? { w2: w - 5, d2: d - 8 } : { w2: w - 8, d2: d - 5 });
    // Windows in the roof, each under its own little gable, and chimneys
    const n = 6;
    for (let i = 0; i < n; i += 1) {
      const t = ((i + 0.5) / n - 0.5) * ((across ? w : d) - 6);
      for (const s of [-1, 1]) {
        const [gr, go] = across ? [wr + t, wo + s * (d / 2 - 1.4)] : [wr + s * (w / 2 - 1.4), wo + t];
        town.box(gr, go, 2.6, 2.6, eaves, eaves + 3, { tone: brick, bay: 2.6, floor: 3 });
        town.gable(gr, go, 3.2, 3.2, eaves + 3, eaves + 5, slate, !across);
      }
    }
    for (const t of [-0.3, 0.34]) town.box(wr + (across ? t * w : 0), wo + (across ? 0 : t * d), 1.8, 1.8, eaves + 2, eaves + 9.4, { tone: brick, kind: SOLID });
  };
  wing(r + long / 2, o, long, deep, true);
  wing(r, o + long / 2 + 3, deep, long, false);
  // The pavilions at the corner and the ends
  for (const [pr, po] of [[r, o], [r + long - 4, o], [r, o + long - 1]]) {
    town.box(pr, po, 19, 19, 0, eaves + 2.4, { tone: brick, bay: 3, floor: 3.8 });
    for (let f = 0; f < 5; f += 1) town.box(pr, po, 19.6, 19.6, 5.6 + f * 3.8, 6.1 + f * 3.8, { tone: STONE, kind: SOLID });
    town.gable(pr, po, 19.8, 19.8, eaves + 2.4, eaves + 9, slate);
    town.gable(pr, po, 19.8, 19.8, eaves + 2.4, eaves + 9, slate, true);
  }
  town.round(r, o, 4.6, 4.6, eaves + 4, eaves + 13, { tone: brick, kind: SOLID }, { sides: 8 });
  town.round(r, o, 5, 5, eaves + 12.4, eaves + 13.4, { tone: STONE, kind: SOLID, glow: 0.6 }, { sides: 8 });
  for (let i = 0; i < 8; i += 1) {
    const t = (i / 8) * Math.PI * 2;
    town.box(r + Math.cos(t) * 4, o + Math.sin(t) * 4, 0.9, 0.9, eaves + 13.4, eaves + 20, { tone: STONE, kind: SOLID, glow: 0.6 });
  }
  town.round(r, o, 2, 2, eaves + 13.4, eaves + 19.4, { tone: 0xffd99a, kind: LIGHT }, { sides: 8 });
  town.round(r, o, 5.4, 5.4, eaves + 20, eaves + 34, slate, { sides: 8, a2: 0.25, b2: 0.25, under: true });
  town.box(r, o, 0.3, 0.3, eaves + 34, eaves + 38, { tone: 0xd9b34a, kind: SOLID, glow: 0.5 });
  town.box(r + 25, o - 9.4, 8, 3.4, 0, 7.4, { tone: STONE, kind: SOLID, glow: 0.4 });

  // The chapel
  const [cr, co] = [1136, 1134];
  town.box(cr, co, 24, 30, 0, 9, { tone: 0xa85a42, bay: 4, floor: 8 });
  town.gable(cr, co, 25, 31, 9, 18, slate);
  town.box(cr - 14, co - 12, 7.4, 7.4, 0, 20, { tone: 0xa85a42, bay: 3.6, floor: 7 });
  town.box(cr - 14, co - 12, 8.4, 8.4, 20, 30, slate, { w2: 0.4, d2: 0.4, under: true });
  // The old library, a stone tower with the books in it
  const [lr, lo] = [1104, 1174];
  town.box(lr, lo, 46, 18, 0, 11, { tone: 0xcfc3aa, bay: 3.4, floor: 5 });
  town.box(lr, lo, 15, 15, 0, 29, { tone: 0xcfc3aa, bay: 3.2, floor: 7 }, { cut: 1.6 });
  town.box(lr, lo, 12, 12, 29, 33, { tone: 0xcfc3aa, bay: 3, floor: 4, glow: 0 }, { cut: 1.6 });
  town.box(1094, 1118, 34, 34, 0, 0.7, { tone: 0x5f8f3e, kind: GREEN }, { cut: 8, roof: { tone: 0x5f8f3e, kind: GREEN } });
  town.grounds.push([1112, 1118, 72, 78]);
}

/** Tennessee State: red brick round the steps and the long white beam, the torch over it all, the big dorm and the old football ground */
function tennesseeState(town: Town) {
  const brick = 0x9b3f30;
  const [r, o] = [JEFFERSON, 1420];
  // Either side of the steps
  banded(town, r - 41, o, 46, 34, 17, 3, brick, 5);
  banded(town, r + 44, o + 2, 50, 36, 15, 3, brick, 4.4);
  const ring = (radius: number, away: number, tone: number, glow: number) =>
    town.facet(Array.from({ length: 28 }, (_, i): [number, number, number] => {
      const t = (i / 28) * Math.PI * 2;
      return [r - 41 + Math.cos(t) * radius, 8.6 + Math.sin(t) * radius, o - 17 - away];
    }), { tone, kind: SOLID, glow });
  ring(6.4, 0.6, STONE, 0.5);
  ring(5.8, 0.9, brick, 0.2);
  ring(4.9, 1.2, STONE, 0.6);
  ring(3.4, 1.5, 0xcfc7b4, 0.6);
  for (let k = 0; k < 7; k += 1) town.box(r + 1, o - 12 + k * 1.6, 32, 1.7, 0, 0.5 + k * 0.5, { tone: 0xcfc6b3, kind: SOLID, glow: 0.25 });
  town.box(r + 1, o + 8, 34, 2.4, 9.6, 12, { tone: STONE, kind: SOLID, glow: 0.7 }, { under: true });
  for (let k = -3; k <= 3; k += 1) town.round(r + 1 + k * 4.4, o + 8, 0.7, 0.7, 3, 9.6, { tone: STONE, kind: SOLID, glow: 0.6 }, { sides: 10 });
  // The torch
  const [tr, to] = [r - 30, o + 24];
  town.box(tr, to, 7, 7, 0, 27, { tone: brick, kind: SOLID });
  town.box(tr, to, 7.6, 7.6, 25.4, 26.4, { tone: STONE, kind: SOLID, glow: 0.5 });
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) town.box(tr + a * 2.7, to + b * 2.7, 0.7, 0.7, 27, 33, { tone: 0xf2f3f1, kind: SOLID, glow: 0.7 });
  town.round(tr, to, 2.6, 2.6, 27, 32, { tone: 0xbfe0ff, kind: LIGHT }, { sides: 12 });
  town.round(tr, to, 4.2, 4.2, 32, 39, { tone: 0xf4f5f3, kind: SOLID, glow: 0.9 }, { sides: 22, a2: 8.6, b2: 8.6, under: true });

  // The dorm, on a corner
  const dorm: Skin = { tone: 0x93412f, bay: 3.4, floor: 3.2 };
  town.box(r + 106, o + 60, 78, 16, 0, 23, dorm);
  town.box(r + 138, o + 92, 16, 64, 0, 23, dorm);
  town.box(r + 140, o + 58, 12, 12, 0, 30, { tone: 0x93412f, kind: SOLID });
  banded(town, r + 60, o + 66, 40, 22, 12, 3, 0xa14a38);
  banded(town, r - 86, o + 70, 48, 20, 14, 3, 0xa14a38);
  town.box(r - 20, o + 82, 50, 24, 0, 11, { tone: 0x6f97b5, kind: GLASS, bay: 3, floor: 3.6 });

  // The football ground: blue walls and two banks of seats
  const [fr, fo] = [r - 156, o + 8];
  town.facet([[fr - 35, 0.5, fo - 70], [fr + 35, 0.5, fo - 70], [fr + 35, 0.5, fo + 70], [fr - 35, 0.5, fo + 70]], { tone: 0x47823a, kind: FIELD }, [-70, -70, 70, 70], [-35, 35, 35, -35]);
  const blue: Skin = { tone: 0x2a4fb0, kind: SOLID, glow: 0.4 };
  for (const side of [-1, 1]) {
    const x = (away: number) => fr + side * away;
    const [near, far] = side > 0 ? [fo + 52, fo - 52] : [fo - 52, fo + 52];
    town.ribbon([[x(38), 1.6, near], [x(38), 1.6, far]], [[x(58), 13, near], [x(58), 13, far]], { tone: 0x8d9296, kind: SEATS, bay: 12, floor: 0.9 });
    town.box(x(38), fo, 0.8, 106, 0, 1.8, blue);
    town.box(x(59), fo, 1.6, 106, 0, 14, blue);
    town.box(x(62), fo, 6, 34, 11, 19, { tone: 0xe8eaea, kind: BANDS, bay: 4, floor: 3.8 });
    for (const t of [-44, -15, 15, 44]) {
      town.box(x(66), fo + t, 0.7, 0.7, 0, 30, { tone: 0xc4c9cc, kind: SOLID });
      town.box(x(66), fo + t, 1, 5.6, 29, 33, { tone: 0xf4f7f8, kind: LIGHT });
    }
  }
  town.grounds.push([r, o + 30, 235, 100]);
}

/**
 * One house on its lot, front porch facing `face` (+1 out, -1 back toward the house): walls with windows in them, a
 * pitched roof with the gable ends in the wall's own color, a porch on posts, sometimes a chimney and a yard tree.
 * All of it goes in the town's one merged shape, so a street of them costs no extra draw calls.
 */
function house(town: Town, rand: () => number, r: number, o: number, face: number) {
  const pick = (list: number[]) => list[Math.floor(rand() * list.length)];
  const w = 9.5 + rand() * 2.5;
  const d = 9 + rand() * 3;
  const eaves = (rand() > 0.45 ? 2 : 1) * 3.1 + 0.5;
  const ridge = eaves + 2.2 + rand() * 1.3;
  const wall: Skin = { tone: pick(SIDINGS), bay: 2.6, floor: 3.1 };
  const roof: Skin = { tone: pick(ROOF_TONES), kind: SOLID };
  town.box(r, o, w, d, 0, eaves, wall, { roof: null });
  // The roof, a little overhang all round. Half of them gable-end to the street, shotgun style, half side-on
  const [l, rr, f, b] = [r - w / 2 - 0.5, r + w / 2 + 0.5, o - d / 2 - 0.5, o + d / 2 + 0.5];
  if (rand() > 0.5) {
    town.facet([[rr, eaves, f], [rr, eaves, b], [r, ridge, b], [r, ridge, f]], roof);
    town.facet([[l, eaves, b], [l, eaves, f], [r, ridge, f], [r, ridge, b]], roof);
    town.facet([[l, eaves, f], [rr, eaves, f], [r, ridge, f]], wall);
    town.facet([[rr, eaves, b], [l, eaves, b], [r, ridge, b]], wall);
  } else {
    town.facet([[l, eaves, f], [rr, eaves, f], [rr, ridge, o], [l, ridge, o]], roof);
    town.facet([[rr, eaves, b], [l, eaves, b], [l, ridge, o], [rr, ridge, o]], roof);
    town.facet([[rr, eaves, f], [rr, eaves, b], [rr, ridge, o]], wall);
    town.facet([[l, eaves, b], [l, eaves, f], [l, ridge, o]], wall);
  }
  if (rand() > 0.55) town.box(r + (rand() > 0.5 ? 1 : -1) * w * 0.28, o - face * d * 0.18, 0.85, 0.85, ridge - 1.6, ridge + 0.9, { tone: pick(BRICKS), kind: SOLID });
  // The porch: a slab to sit on, a flat roof on posts, and the front door behind it
  const front = o + face * (d / 2);
  const porchW = w * (0.6 + rand() * 0.4);
  const porchR = r + (rand() - 0.5) * (w - porchW);
  town.box(porchR, front + face * 1.2, porchW, 2.4, 0, 0.35, { tone: 0xb9b2a4, kind: SOLID });
  town.box(porchR, front + face * 1.25, porchW + 0.4, 2.7, 2.72, 2.95, roof, { under: true });
  for (const side of [-1, 1]) town.box(porchR + side * (porchW / 2 - 0.35), front + face * 2.25, 0.2, 0.2, 0.35, 2.72, { tone: STONE, kind: SOLID }, { roof: null });
  town.box(porchR + (rand() - 0.5) * porchW * 0.5, front + face * 0.08, 1.15, 0.16, 0.35, 2.5, { tone: pick(DOORS), kind: SOLID }, { roof: null });
  // A tree in the front yard, kept inside the lot off the cross street
  if (rand() > 0.35) {
    const [tr, to] = [r + (rand() - 0.5) * w * 0.7, front + face * (2.6 + rand() * 1.2)];
    const leaf: Skin = { tone: pick(LEAVES), kind: GREEN };
    town.box(tr, to, 0.35, 0.35, 0, 2.4, { tone: 0x5a4632, kind: SOLID }, { roof: null });
    town.round(tr, to, 2.3 + rand(), 2.3 + rand(), 2.2, 5.8 + rand() * 2, leaf, { sides: 7, a2: 0.5, b2: 0.5, roof: leaf, under: true });
  }
}

/**
 * The neighborhood round Fisk and Jefferson Street: rows of houses fronting the cross streets, block by block on the
 * city's 78-metre grid. Claiming each block as grounds keeps the generic filler blocks out of it, so these replace
 * them. Rows stop where the interstate, the football ground and Fisk itself start. Its own seeded numbers, so the
 * houses don't shift the numbers the rest of the city is scattered by.
 */
function houses(town: Town) {
  const rand = seeded(717);
  // [block centre right, block centre out, rows: both sides of the block, or just one side of it]
  const blocks: [number, number, 'both' | 'south' | 'north'][] = [];
  for (const r of [813, 891]) for (const o of [799, 877, 955, 1033, 1111]) blocks.push([r, o, 'both']);
  for (const r of [813, 891]) blocks.push([r, 1189, 'south'], [r, 1267, 'north'], [r, 1345, 'south']);
  for (const o of [799, 877, 955, 1345]) blocks.push([1125, o, 'both']);
  blocks.push([1125, 1033, 'south'], [1125, 1267, 'north'], [1125, 1423, 'south']);
  for (const r of [1203, 1281]) {
    for (const o of [799, 877, 955, 1033, 1111, 1345]) blocks.push([r, o, 'both']);
    blocks.push([r, 1189, 'south'], [r, 1267, 'north'], [r, 1423, 'south']);
  }
  for (const [br, bo, rows] of blocks) {
    town.grounds.push([br, bo, 34, 34]);
    for (const face of rows === 'both' ? [-1, 1] : [rows === 'south' ? -1 : 1]) {
      for (let i = 0; i < 4; i += 1) {
        if (rand() < 0.06) continue; // the odd empty lot
        house(town, rand, br - 22.5 + i * 15 + (rand() - 0.5) * 2.4, bo + face * (18.5 + (rand() - 0.5) * 1.4), face);
      }
    }
  }
}

/** Up Jefferson Street from the river: the shops and clubs, Fisk, then Tennessee State at the end of it */
export function buildNorthNashville(town: Town, rand: () => number) {
  jeffersonStreet(town, rand);
  fisk(town);
  tennesseeState(town);
  houses(town);
}
