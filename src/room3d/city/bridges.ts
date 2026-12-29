/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { crossing, JEFFERSON, WATER, type Spot } from './river';
import { BANDS, BLUE_LIGHT, LIGHT, PUNCHED, SOLID, VIOLET_LIGHT, type Skin, type Town } from './town';

type Point = [right: number, up: number, out: number];

/** Somewhere along a bridge: how far from the middle of it, how far to its side, and how high up */
const line = ([r, o]: Spot, [dr, d0]: Spot) => (along: number, side = 0, up = 0): Point => [r + dr * along - d0 * side, up, o + d0 * along + dr * side];

/** What you walk or drive on, the underneath of it, and a ramp down to the street at both ends */
function roadway(town: Town, at: ReturnType<typeof line>, half: number, wide: number, deck: number, thick: number, ramp: number, tone = 0x8b8c8a) {
  const edge = (side: number, up: number) => [at(-half, side, up), at(half, side, up)];
  town.ribbon(edge(-wide, deck), edge(wide, deck), { tone, kind: SOLID, glow: 0.14 });
  town.ribbon(edge(wide, deck - thick), edge(-wide, deck - thick), { tone: 0x5c5f60, kind: SOLID });
  const slope = (side: number, foot: boolean) => [-half - ramp, -half, half, half + ramp].map((x, i) => at(x, side, foot ? 0 : i === 1 || i === 2 ? deck : 0.12));
  const side: Skin = { tone: 0xaaa598, kind: SOLID };
  for (const [from, to] of [[0, 2], [2, 4]]) {
    town.ribbon(slope(-wide, false).slice(from, to), slope(wide, false).slice(from, to), { tone, kind: SOLID, glow: 0.14 });
    town.ribbon(slope(-wide, true).slice(from, to), slope(-wide, false).slice(from, to), side);
    town.ribbon(slope(wide, false).slice(from, to), slope(wide, true).slice(from, to), side);
  }
}

/** The walking bridge at the bottom of Broadway: white steel humps on stone piers, lit up at night */
function walkingBridge(town: Town) {
  // From the foot of the house over to the riverfront
  const from: Spot = [50, 26];
  const to: Spot = [-62, 228];
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const way: Spot = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
  const at = line([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], way);
  const deck = 10;
  const wide = 5.4;
  const steel: Skin = { tone: 0xe6ebec, kind: SOLID, glow: 0.7, hue: BLUE_LIGHT };
  const stone: Skin = { tone: 0xcfc7b4, kind: SOLID, glow: 0.12 };
  const half = long / 2;
  roadway(town, at, half, wide, deck, 1.4, 34, 0xc9bfa9);
  for (const side of [-wide, wide]) {
    town.beam(at(-half, side, deck - 0.6), at(half, side, deck - 0.6), 1.5, steel);
    town.beam(at(-half, side, deck + 1.3), at(half, side, deck + 1.3), 0.3, steel);
  }

  const span = 54;
  const start = -span * 1.5;
  const humps = [0, 7.6, 10.4, 12, 12.6, 12, 10.4, 7.6, 0];
  const step = span / (humps.length - 1);
  for (let s = 0; s < 3; s += 1) {
    const x = (i: number) => start + s * span + i * step;
    for (const side of [-wide, wide]) {
      humps.forEach((h, i) => {
        if (i < humps.length - 1) town.beam(at(x(i), side, deck + h), at(x(i + 1), side, deck + humps[i + 1]), 1.05, steel);
        if (h) town.beam(at(x(i), side, deck), at(x(i), side, deck + h), 0.6, steel);
        if (i > 0 && i < 4) town.beam(at(x(i), side, deck + h), at(x(i + 1), side, deck), 0.5, steel);
        if (i > 4 && i < 8) town.beam(at(x(i), side, deck + h), at(x(i - 1), side, deck), 0.5, steel);
        if (i > 1 && i < 7) town.beam(at(x(i), side, deck), at(x(i + (i < 4 ? 1 : -1)), side, deck + humps[i + (i < 4 ? 1 : -1)]), 0.36, steel);
      });
      for (let i = 0.5; i < 8; i += 0.5) {
        const k = Math.floor(i);
        const [r, y, o] = at(x(i), side, deck + humps[k] + (humps[Math.min(8, k + 1)] - humps[k]) * (i - k) + 0.7);
        town.box(r, o, 0.7, 0.7, y, y + 0.7, { tone: 0xcff4ff, kind: LIGHT });
      }
    }
    // Braces over the top, corner to corner
    for (let i = 1; i < 8; i += 1) {
      town.beam(at(x(i), -wide, deck + humps[i]), at(x(i), wide, deck + humps[i]), 0.5, steel);
      if (i < 7) town.beam(at(x(i), -wide, deck + humps[i]), at(x(i + 1), wide, deck + humps[i + 1]), 0.32, steel);
    }
  }
  const turn = Math.atan2(way[1], way[0]) - Math.PI / 2;
  for (let s = 0; s <= 3; s += 1) {
    const [r, , o] = at(start + s * span);
    town.box(r, o, 17, 5.6, WATER - 1, WATER + 3.6, stone, { turn });
    for (const side of [-4, 4]) {
      const [pr, , po] = at(start + s * span, side);
      town.box(pr, po, 3.4, 3.4, WATER + 3.6, deck - 1.2, stone, { turn });
    }
  }
  for (const x of [-half + 6, -half + 17, half - 17, half - 6]) {
    for (const side of [-4, 4]) {
      const [r, , o] = at(x, side);
      town.box(r, o, 1.8, 1.8, WATER, deck - 1.2, stone, { turn });
    }
  }
}

/** The white arch further up the river, its two ribs leaning in together with the road hung underneath */
function archBridge(town: Town) {
  const { at: middle, across } = crossing(-214);
  const at = line(middle, across);
  const deck = 9;
  const white: Skin = { tone: 0xf1f4f4, kind: SOLID, glow: 0.9, hue: VIOLET_LIGHT };
  const reach = 62;
  const rise = 30;
  for (const side of [-1, 1]) {
    town.beam(at(-118, side * 12, deck - 0.8), at(118, side * 12, deck - 0.8), 1.8, { tone: 0x8f4a3a, kind: SOLID });
    const n = 22;
    const rib = (i: number): Point => {
      const t = -1 + (2 * i) / n;
      const h = 1 - t * t;
      return at(t * reach, side * (15 - 9 * h), deck - 5 + (rise + 5) * h);
    };
    for (let i = 0; i < n; i += 1) town.beam(rib(i), rib(i + 1), 2.5, white);
    for (let i = 3; i < n - 2; i += 1) {
      const [, y] = rib(i);
      if (y > deck + 3) town.beam(at((-1 + (2 * i) / n) * reach, side * 12, deck), rib(i), 0.3, white);
    }
  }
  for (const t of [-0.34, -0.12, 0.12, 0.34]) {
    const h = 1 - t * t;
    const y = deck - 5 + (rise + 5) * h;
    town.beam(at(t * reach, -(15 - 9 * h), y), at(t * reach, 15 - 9 * h, y), 1.5, white);
  }
  roadway(town, at, 118, 12, deck, 1.8, 110);
  for (const x of [-100, -80, -62, 62, 80, 100]) {
    const [r, , o] = at(x);
    town.round(r, o, Math.abs(x) === 62 ? 9 : 3, Math.abs(x) === 62 ? 5 : 3, WATER - 1, deck - 1.8, { tone: 0xc6c1b4, kind: SOLID }, { sides: 10 });
  }
}

/** A plain road bridge on piers, straight across the river unless it's told which way to go */
function roadBridge(town: Town, right: number, wide: number, tone: number, way?: Spot) {
  const { at: middle, across } = crossing(right);
  const at = line(middle, way ?? across);
  const deck = 8;
  roadway(town, at, 112, wide, deck, 3, 80);
  for (const side of [-wide, wide]) town.beam(at(-112, side, deck - 1.2), at(112, side, deck - 1.2), 2.8, { tone, kind: SOLID });
  for (let x = -90; x <= 90; x += 36) {
    const [r, , o] = at(x);
    town.round(r, o, 5, 3, WATER - 1, deck - 2.4, { tone: 0xc2bcae, kind: SOLID }, { sides: 8 });
    if (Math.abs(x) < 80) for (const side of [-wide + 0.6, wide - 0.6]) town.beam(at(x + 18, side, deck), at(x + 18, side, deck + 7), 0.4, { tone: 0xb9bdbe, kind: SOLID });
    for (const side of [-wide + 0.6, wide - 0.6]) {
      const [lr, , lo] = at(x + 18, side);
      if (Math.abs(x) < 80) town.box(lr, lo, 1, 1, deck + 7, deck + 7.8, { tone: 0xffdca6, kind: LIGHT });
    }
  }
}

/** The new walking bridge by the campus: one long curve, held up by a pair of Y shapes */
function curvedBridge(town: Town, right: number) {
  const { at: middle, across } = crossing(right);
  const straight = line(middle, across);
  const deck = 8;
  const at = (x: number, side = 0, up = deck): Point => straight(x, side + 15 * (1 - (x / 125) ** 2), up);
  const rust: Skin = { tone: 0xb98d6c, kind: SOLID, glow: 0.5 };
  const n = 24;
  const run = (side: number, up: number) => Array.from({ length: n + 1 }, (_, i) => at((250 * i) / n - 125, side, up + 3.4 * (1 - (1 - (2 * i) / n) ** 2)));
  town.ribbon(run(-3, deck), run(3, deck), { tone: 0xe0c9a8, kind: SOLID, glow: 0.75 });
  town.ribbon(run(-3, deck - 1.3), run(-3, deck), rust);
  town.ribbon(run(3, deck), run(3, deck - 1.3), rust);
  town.ribbon(run(3, deck - 1.3), run(-3, deck - 1.3), rust);
  for (const x of [-48, 48]) {
    const lift = deck + 3.4 * (1 - (x / 125) ** 2);
    const [r, , o] = at(x);
    town.round(r, o, 2.4, 2.4, WATER - 1, lift - 5, rust, { sides: 8 });
    for (const side of [-3.6, 3.6]) {
      town.beam(at(x, side * 0.5, lift - 5.5), at(x - 21, side, lift + 5.5), 1.1, rust);
      town.beam(at(x, side * 0.5, lift - 5.5), at(x + 21, side, lift + 5.5), 1.1, rust);
      town.beam(at(x - 21, side, lift + 5.5), at(x + 21, side, lift + 5.5), 0.25, rust);
    }
  }
}

export function buildBridges(town: Town, campus: number) {
  walkingBridge(town);
  archBridge(town);
  roadBridge(town, 418, 10, 0x9a4b3e);
  roadBridge(town, 476, 13, 0xa9584a);
  roadBridge(town, JEFFERSON, 10, 0x3f6f9a, [0, 1]);
  curvedBridge(town, campus);
}

/** The showboat: three white decks, two tall funnels and a red wheel at the back. It points along +right */
export function buildShowboat(town: Town) {
  const white: Skin = { tone: 0xf7f5ee, kind: PUNCHED, bay: 2.4, floor: 3.4 };
  const deck = (w: number, d: number, y0: number, y1: number, skin: Skin = white) => town.box(0, 0, w, d, y0, y1, skin, { roof: 0xe9e3d4 });
  town.box(2, 0, 74, 16, 0, 2.2, { tone: 0xf1ede2, kind: SOLID, glow: 0.2 }, { cut: 5 });
  deck(62, 14, 2.2, 6);
  deck(57, 12.6, 6.3, 9.7);
  deck(50, 11, 10, 13.2);
  for (const [w, d, y] of [[65, 15.4, 6], [60, 14, 9.7], [53, 12.4, 13.2]]) town.box(0, 0, w, d, y, y + 0.35, { tone: 0xffdf9e, kind: LIGHT }, { under: true });
  town.box(17, 0, 7, 6, 13.5, 17.4, { ...white, kind: BANDS });
  for (const side of [-3.4, 3.4]) {
    town.round(22, side, 0.9, 0.9, 13.5, 25, { tone: 0x1f2326, kind: SOLID }, { sides: 9 });
    town.round(22, side, 1.4, 1.4, 25, 26.2, { tone: 0xd9b34a, kind: SOLID, glow: 0.4 }, { sides: 9 });
  }
  town.box(-34, 0, 7, 13, 0.4, 10.4, { tone: 0xb9302a, kind: SOLID, glow: 0.35 }, { cut: 2 });
}
