/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BROADWAY, WATER, type Spot } from './river';
import { BANDS, BLUE_LIGHT, GLASS, GREEN, LIGHT, NEON, PUNCHED, RIBS, SEATS, SOLID, type Skin, type Town } from './town';

const BRICKS = [0x7c4636, 0x8f5a44, 0x6d3c30, 0x94705a, 0xa06a4e, 0x7a5140];
const NEONS = [0xff2f74, 0xff9a1f, 0x2adcff, 0xffd93b, 0xff4030, 0x9a6bff, 0x46ff98];
const PALE = 0xd8d3c6;

/** The one everybody knows: two needles on a pale frame with an arch through it, over blue glass and steps of pink stone */
function batmanBuilding(town: Town, r: number, o: number) {
  const stone: Skin = { tone: 0xc9a98f, bay: 3, floor: 3.9 };
  const glass: Skin = { tone: 0x3c74a8, kind: GLASS, bay: 2.6, floor: 3.9 };
  const slate: Skin = { tone: 0x24406a, kind: GLASS, bay: 2.6, floor: 2.6 };
  const frame: Skin = { tone: 0xd9dcda, kind: SOLID, glow: 0.8, hue: BLUE_LIGHT };
  town.box(r, o, 62, 50, 0, 17, stone);
  [-1, 1].forEach((side) => {
    town.box(r + side * 20.6, o, 9, 38, 0, 132, stone, { cut: 1.6 });
    town.box(r + side * 15.4, o - 1.8, 8, 38, 0, 124, stone, { cut: 1.6 });
    town.box(r + side * 11, o - 3.6, 6, 38, 0, 113.5, stone, { cut: 1.6 });
    // The frame's two sides, and a needle on each in five steps
    town.box(r + side * 22.6, o + 3, 4.4, 11, 128, 161, frame, { cut: 0.9 });
    town.box(r + side * 22.6, o + 3, 3.6, 5.4, 161, 165.5, frame);
    town.box(r + side * 22.6, o + 3, 2.6, 3.2, 165.5, 171, frame);
    town.box(r + side * 22.6, o + 3, 1.7, 1.9, 171, 178, frame);
    town.box(r + side * 22.6, o + 3, 0.9, 0.9, 178, 190, { tone: 0xe8ebeb, kind: SOLID, glow: 0.8 }, { w2: 0.25, d2: 0.25 });
    town.box(r + side * 22.6, o + 3, 1, 1, 189.6, 190.8, { tone: 0xff3a2c, kind: LIGHT });
  });
  town.box(r, o - 4, 17, 37, 0, 131, glass);
  town.box(r, o + 5, 36, 16, 100, 153, glass);
  const f = o - 22.5;
  const b = o - 3;
  town.facet([[r - 8.5, 131, f], [r + 8.5, 131, f], [r + 18, 153, b], [r - 18, 153, b]], slate);
  town.facet([[r + 8.5, 112, f], [r + 18, 112, b], [r + 18, 153, b], [r + 8.5, 131, f]], glass);
  town.facet([[r - 18, 112, b], [r - 8.5, 112, f], [r - 8.5, 131, f], [r - 18, 153, b]], glass);
  // The top of the frame, over an arch you can see the sky through
  const steps = 16;
  for (let i = 0; i < steps; i += 1) {
    const at = (k: number) => -20.6 + (41.2 * k) / steps;
    const [x0, x1] = [at(i), at(i + 1)];
    const under = (x: number) => (Math.abs(x) < 13.5 ? 150 + 8 * Math.sqrt(1 - (x / 13.5) ** 2) : 150);
    const [y0, y1] = [under(x0), under(x1)];
    const [front, back] = [o, o + 6];
    town.facet([[r + x0, y0, front], [r + x1, y1, front], [r + x1, 161, front], [r + x0, 161, front]], frame);
    town.facet([[r + x1, y1, back], [r + x0, y0, back], [r + x0, 161, back], [r + x1, 161, back]], frame);
    town.facet([[r + x0, y0, back], [r + x1, y1, back], [r + x1, y1, front], [r + x0, y0, front]], frame);
    town.facet([[r + x0, 161, front], [r + x1, 161, front], [r + x1, 161, back], [r + x0, 161, back]], frame);
  }
}

function towers(town: Town) {
  // ---------- Left of Broadway: SoBro ----------
  {
    const [r, o] = [-160, 395];
    const turn = -0.16;
    town.box(r, o - 6, 74, 52, 0, 15, { tone: 0xcbb99e, bay: 6, floor: 7 });
    town.box(r, o, 42, 27, 15, 154, { tone: 0x4d8db5, kind: GLASS, bay: 2.8, floor: 3.8 }, { turn });
    town.box(r, o, 42.6, 27.6, 154, 165, { tone: 0x2f6076, kind: GLASS, bay: 2.8, floor: 11 }, { turn });
    // Balconies cut into the corner, a white line at every floor
    for (let y = 24; y < 150; y += 7.6) town.box(r - 19, o + 2.4, 8, 27.4, y, y + 1.1, { tone: 0xe9eeef, kind: SOLID }, { turn });
  }
  {
    // Blue glass that steps in and leans back at the top
    const [r, o] = [-88, 372];
    const glass: Skin = { tone: 0x416f93, kind: GLASS, bay: 2.8, floor: 3.9 };
    town.box(r, o - 4, 60, 46, 0, 20, { tone: 0x2f4a5b, kind: GLASS, bay: 4, floor: 5 });
    town.box(r, o, 42, 33, 20, 108, glass, { cut: 6 });
    town.box(r, o, 42, 33, 108, 124, glass, { cut: 6, w2: 36, d2: 26 });
    town.box(r, o, 30, 21, 124, 129, { tone: 0x9fc3d4, kind: GLASS, glow: 0.4, bay: 2.8, floor: 5 }, { cut: 5 });
    town.box(r - 24, o + 40, 23, 24, 0, 103, { tone: 0x31485c, kind: GLASS, bay: 3, floor: 3.6 });
  }
  {
    // A wide one on a striped box, a white one with balconies, and the slanted one behind
    const [r, o] = [-242, 372];
    town.box(r - 4, o - 8, 88, 40, 0, 21, { tone: 0xe7e9e6, kind: RIBS, bay: 2.6, floor: 21 });
    town.box(r, o, 68, 30, 21, 66, { tone: 0x7fa9c9, kind: GLASS, bay: 3, floor: 4.1 });
    town.box(r + 8, o, 40, 18, 66, 70, { tone: 0x4c5256, kind: SOLID });
  }
  town.box(-204, 424, 25, 27, 0, 90, { tone: 0xe6e8e6, kind: BANDS, bay: 6, floor: 3.3 });
  town.box(-187, 436, 13, 24, 0, 78, { tone: 0x3b5061, kind: GLASS, bay: 3, floor: 3.3 });
  {
    const [r, o] = [-232, 520];
    const [w, d] = [58, 27];
    const outline: Spot[] = [[r - w / 2, o - d / 2], [r + w / 2, o - d / 2], [r + w / 2, o + d / 2], [r - w / 2, o + d / 2]];
    town.prism(outline, 0, (i) => [126, 140, 140, 126][i], { tone: 0x6f9db8, kind: GLASS, bay: 3, floor: 4 });
  }
  town.box(-292, 452, 24, 26, 0, 98, { tone: 0xcfd3d3, kind: BANDS, bay: 5, floor: 3.4 });
  {
    // Curved like a sail
    const [r, o] = [-352, 498];
    town.round(r, o, 34, 17, 0, 116, { tone: 0x6fa4c4, kind: GLASS, bay: 3, floor: 3.8 }, { sides: 26, turn: 0.3 });
    town.round(r, o, 34.8, 17.8, 113, 120, { tone: 0xe4f2f8, kind: SOLID, glow: 0.8 }, { sides: 26, turn: 0.3 });
  }

  // ---------- Right of it ----------
  batmanBuilding(town, 52, 400);
  town.box(61, 304, 47, 25, 0, 31, { tone: 0xeef0ed, bay: 3.2, floor: 3.9 });
  town.box(61, 302, 21, 26, 0, 34.5, { tone: 0xeef0ed, bay: 3.2, floor: 3.9 });
  {
    // Eight sides of dark green glass with a lid on
    const [r, o] = [112, 440];
    const glass: Skin = { tone: 0x274447, kind: RIBS, bay: 2.2, floor: 3.9 };
    town.box(r, o, 40, 40, 0, 93, glass, { cut: 11.7 });
    town.box(r, o, 41, 41, 92.5, 94, { tone: 0x3b5558, kind: SOLID, glow: 0.3 }, { cut: 12 });
    town.box(r, o, 39, 39, 94, 109, { tone: 0x1f3437, kind: GLASS, bay: 3, floor: 3.6 }, { cut: 11.4, w2: 24, d2: 24, roof: 0x2b3a3c });
  }
  town.box(154, 524, 30, 28, 0, 116, { tone: 0x5fa79d, kind: PUNCHED, bay: 3.2, floor: 3.4 });
  {
    // White stone with dark glass up one side and a mast
    const [r, o] = [172, 450];
    const white: Skin = { tone: 0xe5ddca, bay: 3, floor: 3.9 };
    town.box(r - 7, o, 18, 38, 0, 112, { tone: 0xdad8cf, kind: RIBS, bay: 1.9, floor: 3.9 });
    town.box(r - 7, o - 0.8, 12, 38, 6, 109, { tone: 0x3f6a63, kind: GLASS, bay: 2, floor: 3.9 });
    town.box(r + 7, o, 11, 38, 0, 125, { ...white, kind: SOLID });
    town.box(r + 7, o + 0.6, 11.6, 32, 0, 118, white);
    town.box(r + 7, o, 10, 34, 125, 128, { tone: 0xcff2df, kind: LIGHT });
    town.box(r + 7, o, 0.9, 0.9, 128, 150, { tone: 0xdfe3e4, kind: SOLID, glow: 0.5 }, { w2: 0.3, d2: 0.3 });
    town.box(r + 7, o, 1, 1, 149.6, 150.8, { tone: 0xff3a2c, kind: LIGHT });
  }
  town.box(216, 592, 37, 34, 0, 156, { tone: 0x6fb1d8, kind: GLASS, bay: 3, floor: 3.5 }, { cut: 8 });
  town.box(216, 592, 30, 27, 156, 161, { tone: 0xbfe0ee, kind: SOLID, glow: 0.5 }, { cut: 6 });
  town.box(214, 440, 47, 34, 0, 82, { tone: 0x6b4a35, kind: RIBS, bay: 2.4, floor: 3.9 });
  {
    // Pale granite and blue glass, stepping in twice on the way up
    const [r, o] = [264, 510];
    const stone: Skin = { tone: 0xe0d3c2, bay: 3.4, floor: 3.9 };
    town.box(r, o, 58, 52, 0, 22, stone);
    town.box(r, o, 47, 43, 22, 124, stone, { cut: 4 });
    town.box(r, o, 26, 44.2, 22, 136, { tone: 0x5b8fb4, kind: GLASS, bay: 3.2, floor: 3.9 });
    town.box(r, o, 48.2, 24, 22, 136, { tone: 0x5b8fb4, kind: GLASS, bay: 3.2, floor: 3.9 });
    town.box(r, o, 38, 35, 124, 141, stone, { cut: 4 });
    town.box(r, o, 28, 26, 141, 149, { ...stone, glow: 0.4 }, { cut: 3 });
  }
  town.box(304, 470, 46, 25, 0, 90, { tone: 0xeceeec, kind: BANDS, bay: 6, floor: 3.4 });
  {
    const [r, o] = [364, 500];
    town.box(r, o, 56, 40, 0, 92, { tone: 0x25282b, kind: RIBS, bay: 2.8, floor: 3.9 });
    town.box(r, o, 57, 41, 92, 99, { tone: 0x35312a, kind: SOLID, glow: 0.35 });
  }
  {
    const [r, o] = [432, 430];
    town.box(r, o, 48, 34, 0, 100, { tone: 0xeff1ef, kind: BANDS, bay: 6, floor: 3.9 });
    town.box(r, o, 49.4, 35.4, 99, 110, { tone: 0xf5f6f4, kind: SOLID, glow: 0.35 });
    town.box(r - 22.5, o, 5, 35.6, 0, 100, { tone: 0xf3f4f2, kind: SOLID });
    town.box(r, o, 49.8, 11, 0, 100, { tone: 0xf3f4f2, kind: SOLID });
  }
  // The state's own tower. It really does spell things out with its windows
  town.box(556, 628, 68, 40, 0, 129, { tone: 0xefebe1, kind: RIBS, bay: 3.6, floor: 3.9, glow: 1 }, { roof: 0xd8d4c9 });
  town.box(556, 628, 69.4, 41.4, 129, 138, { tone: 0xefebe1, kind: SOLID, glow: 0.3 }, { roof: 0xd8d4c9 });

  // Further out, up at the Gulch
  (
    [
      [-128, 900, 40, 28, 146, 0x7fa6bd, GLASS],
      [-60, 960, 34, 34, 112, 0x5c8296, GLASS],
      [-96, 820, 34, 26, 104, 0xc9cbc8, BANDS],
      [30, 940, 42, 30, 154, 0x6b9ab5, GLASS],
      [84, 880, 32, 30, 108, 0xd9d6cc, PUNCHED],
      [-262, 860, 38, 28, 98, 0xb7bdbf, BANDS],
      [-398, 760, 36, 30, 92, 0x6d8ea3, GLASS],
      [330, 760, 40, 30, 96, 0xcdc3b2, PUNCHED],
      [430, 860, 44, 30, 88, 0x7c97a6, GLASS],
    ] as const
  ).forEach(([r, o, w, d, h, tone, kind]) => town.box(r, o, w, d, 0, h, { tone, kind, bay: 3.4, floor: 3.8 }));
}

/** Up Church Street: the Y, and the tall glass ones that have gone up round it */
function churchStreet(town: Town) {
  {
    // The Y: brick with a new glass end on the corner, a red fin up the side and a court on the roof
    const [r, o, turn] = [262, 350, 0.42];
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const block = (along: number, back: number, w: number, d: number, y0: number, y1: number, skin: Skin, roof?: number | Skin) =>
      town.box(r + along * c - back * s, o + along * s + back * c, w, d, y0, y1, skin, { turn, roof });
    block(10, 0, 42, 36, 0, 19, { tone: 0xa85f45, bay: 3.4, floor: 4.6 }, { tone: 0x3d7c56, kind: GREEN });
    block(10, 0, 42.8, 36.8, 18.6, 21, { tone: 0xd9d2c4, kind: SOLID });
    block(-22, -1.5, 25, 34, 0, 24, { tone: 0x7fb2c4, kind: GLASS, bay: 3, floor: 4.6 });
    block(-22, -1.5, 26, 35, 24, 25.2, { tone: 0xe9ebe8, kind: SOLID, glow: 0.5 });
    block(-8.4, -18.6, 2.4, 3, 0, 31, { tone: 0xd8322c, kind: SOLID, glow: 0.9 });
  }
  {
    // Folded like an accordion all the way up, the folds opening into diamonds at the top. The tallest in the state
    const [r, o] = [224, 880];
    const [w, d] = [42, 28];
    const fold = (deep: number) => {
      const sides: [Spot, Spot, number][] = [[[-w / 2, -d / 2], [w / 2, -d / 2], 5], [[w / 2, -d / 2], [w / 2, d / 2], 3], [[w / 2, d / 2], [-w / 2, d / 2], 5], [[-w / 2, d / 2], [-w / 2, -d / 2], 3]];
      return sides.flatMap(([[ar, ao], [br, bo], n]) => {
        const long = Math.hypot(br - ar, bo - ao);
        const inward: Spot = [-(bo - ao) / long, (br - ar) / long];
        return Array.from({ length: n * 2 }, (_, i): Spot => {
          const t = i / (n * 2);
          const back = i % 2 ? deep : 0;
          return [r + ar + (br - ar) * t + inward[0] * back, o + ao + (bo - ao) * t + inward[1] * back];
        });
      });
    };
    const glass: Skin = { tone: 0x8db7d6, kind: GLASS, bay: 2.1, floor: 3.6 };
    town.box(r - 16, o - 4, 82, 44, 0, 34, { tone: 0xa9b9c2, kind: GLASS, bay: 3, floor: 3.8 });
    town.prism(fold(2.6), 34, 206, glass, undefined, null);
    town.prism(fold(2.6), 206, 229, { ...glass, tone: 0xb8dcf0 }, fold(0.05));
  }
  // Glass boxes stacked up, each pushed out a little from the one below
  const stack = (r: number, o: number, w: number, d: number, foot: number, tall: number, count: number, push: number, tone: number) => {
    if (foot) town.box(r, o, w + 8, d + 8, 0, foot, { tone: 0x9aa7ae, kind: BANDS, bay: 5, floor: 3.4 });
    const each = (tall - foot) / count;
    for (let i = 0; i < count; i += 1) {
      const y = foot + i * each;
      town.box(r, o, w - 3, d - 3, y, y + 1.6, { tone: 0x22292e, kind: SOLID });
      town.box(r + (i % 2 ? push : -push), o - (i % 2 ? push : 0), w, d, y + 1.6, y + each, { tone, kind: GLASS, bay: 2.8, floor: 3.5 }, { under: true });
    }
  };
  stack(368, 830, 30, 24, 0, 128, 5, 2.4, 0x8fbad0);
  stack(456, 768, 34, 32, 34, 139, 5, 0.9, 0x79a3ba);
}

/** The downtown library: white stone, tall windows, and a pediment over the front with two columns at the door */
function library(town: Town, r: number, o: number, turn: number) {
  const stone: Skin = { tone: 0xefe6d2, kind: SOLID, glow: 0.42 };
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  /** From the middle of the building: along the front, and back from the street */
  const at = (along: number, back: number): Spot => [r + along * c - back * s, o + along * s + back * c];
  const block = (along: number, back: number, w: number, d: number, y0: number, y1: number, skin: Skin) => town.box(...at(along, back), w, d, y0, y1, skin, { turn, roof: 0xb9b6ac });
  for (const side of [-1, 1]) {
    block(side * 33, 3, 34, 50, 0, 18, { tone: 0xefe6d2, bay: 5.6, floor: 6 });
    block(side * 33, 3, 35.4, 51.4, 18, 19.4, stone);
  }
  block(0, 0, 33, 56, 0, 25, stone);
  // Three tall windows over the door
  for (const x of [-9, 0, 9]) block(x, -28.6, 5.6, 1.4, 14, 23, { tone: 0x2f6aa6, kind: GLASS, bay: 1.4, floor: 1.5 });
  const [left, right, top] = [at(-17.6, -28.4), at(17.6, -28.4), at(0, -28.4)];
  town.facet([[left[0], 25, left[1]], [right[0], 25, right[1]], [top[0], 31.5, top[1]]], stone);
  const [bl, br, bt] = [at(-17.6, 28), at(17.6, 28), at(0, 28)];
  town.facet([[right[0], 25, right[1]], [br[0], 25, br[1]], [bt[0], 31.5, bt[1]], [top[0], 31.5, top[1]]], { tone: 0x7d9a90, kind: SOLID });
  town.facet([[bl[0], 25, bl[1]], [left[0], 25, left[1]], [top[0], 31.5, top[1]], [bt[0], 31.5, bt[1]]], { tone: 0x7d9a90, kind: SOLID });
  // The porch
  block(0, -31, 29, 7, 10.6, 13, stone);
  for (const x of [-12.6, 12.6]) block(x, -31, 3.6, 6.4, 0, 10.6, stone);
  for (const x of [-4.4, 4.4]) town.round(...at(x, -32.6), 1.2, 1.2, 0, 10.6, stone, { sides: 10 });
  block(0, -28.7, 20, 1, 0.4, 10, { tone: 0xffd9a0, kind: LIGHT });
  // The little park across the street
  town.grounds.push([362, 344, 28, 24]);
}

/** The State Capitol, up on its hill, with its grand steps and grounds */
function capitol(town: Town, r: number, o: number) {
  const stone = 0xd5cdb8;
  const pale: Skin = { tone: 0xe9e2d0, kind: SOLID, glow: 0.35 };
  const steps: Skin = { tone: 0xcfc6b0, kind: SOLID, glow: 0.18 };
  town.round(r, o, 120, 96, 0, 20, { tone: 0x4c6b38, kind: GREEN }, { sides: 24, a2: 62, b2: 40, roof: { tone: 0x5a7a42, kind: GREEN } });
  town.box(r, o, 84, 42, 20, 24, { tone: stone, kind: SOLID, glow: 0.3 });
  town.box(r, o, 73, 33, 24, 40, { tone: stone, kind: RIBS, bay: 4, floor: 16 });
  town.gable(r, o, 78, 37, 40, 47, { tone: 0x8f9389, kind: SOLID }, true);
  town.box(r, o, 13, 13, 42, 60, { tone: stone, bay: 6, floor: 9, glow: 0 });
  town.round(r, o, 4.6, 4.6, 60, 74, { tone: 0xf2e6c8, kind: SOLID, glow: 1 }, { sides: 12 });
  town.round(r, o, 4.9, 4.9, 74, 82, { tone: stone, kind: SOLID, glow: 0.7 }, { sides: 12, a2: 0.5, b2: 0.5 });

  // Portico columns on both fronts, under the gable
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i += 1) {
      town.round(r - 28 + i * 8, o + side * 18.6, 1.05, 1.05, 24, 39.6, pale, { sides: 10 });
    }
    town.box(r, o + side * 18.6, 66, 3.4, 39.6, 41, pale);
    // A plaza on the plateau in front of each portico, flag poles at its corners
    town.box(r, o + side * 27, 58, 13, 20, 20.45, steps);
    for (const end of [-1, 1]) {
      town.box(r + end * 25, o + side * 30, 0.35, 0.35, 20.4, 34, { tone: 0xc9ced1, kind: SOLID, glow: 0.4 });
      town.box(r + end * 23.3, o + side * 30, 3.6, 0.18, 32.2, 33.9, { tone: end < 0 ? 0xb5202e : 0x1c2f52, kind: SOLID, glow: 0.3 });
    }
  }

  // The grand steps down the north face to Bicentennial Mall, and a
  // shorter flight down the south face. Each tread sits on the slope of
  // the hill (plateau edge o 630 at 20 up, foot o 686 at street level).
  const flight = (side: number, wide: number, count: number) => {
    for (let k = 0; k < count; k += 1) {
      const t = (k + 0.5) / count;
      const at = o + side * (40 + 56 * t);
      const y = 20 * (1 - t) + 0.7;
      town.box(r, at, wide - k * 0.35, 56 / count + 1.2, 0, y, steps);
    }
    // Cheek walls and lamps down both sides of the flight
    for (const end of [-1, 1]) {
      town.beam([r + end * (wide / 2 + 0.8), 21.2, o + side * 39], [r + end * (wide / 2 + 0.8), 1.6, o + side * 97], 1.5, steps);
      for (const t of [0.18, 0.5, 0.82]) {
        const at = o + side * (40 + 56 * t);
        const y = 20 * (1 - t) + 0.7;
        town.box(r + end * (wide / 2 + 2.6), at, 0.3, 0.3, y - 1.4, y + 3.2, { tone: 0x2a3138, kind: SOLID });
        town.box(r + end * (wide / 2 + 2.6), at, 0.85, 0.85, y + 3.2, y + 4.1, { tone: 0xffd9a0, kind: LIGHT });
      }
    }
  };
  flight(1, 38, 14);
  flight(-1, 30, 14);
  // Statues flanking the top of the north steps
  for (const end of [-1, 1]) {
    town.box(r + end * 23, o + 36, 3.2, 3.2, 20.4, 23.6, steps);
    town.box(r + end * 23, o + 36, 1.5, 1.1, 23.6, 27.8, { tone: 0x6e7a72, kind: SOLID, glow: 0.25 });
    town.round(r + end * 23, o + 36, 0.62, 0.62, 27.8, 29.2, { tone: 0x6e7a72, kind: SOLID, glow: 0.25 }, { sides: 8 });
  }
}

/** Old brick warehouses with a pale trim, shoulder to shoulder */
function brickRow(town: Town, rand: () => number, from: number, to: number, out: number, tall: [number, number]) {
  for (let r = from; r < to - 5; ) {
    const w = Math.min(to - r, 9 + rand() * 9);
    const h = tall[0] + rand() * (tall[1] - tall[0]);
    const tone = BRICKS[Math.floor(rand() * BRICKS.length)];
    const at = r + w / 2;
    const deep = 28 + rand() * 4;
    town.box(at, out + deep / 2, w - 0.4, deep, 0, h, { tone, bay: 2.3 + rand() * 0.8, floor: 4.3 }, { roof: rand() > 0.5 ? 0x8d8a84 : 0xb9b7b1 });
    town.box(at, out + deep / 2, w, deep + 0.9, h - 1.2, h - 0.4, { tone: PALE, kind: SOLID });
    town.box(at, out - 0.4, w - 1.4, 0.8, 3.7, 4.6, { tone: 0xffd9a0, kind: LIGHT });
    r += w;
  }
}

/** Broadway from First to Fifth: honky-tonks down both sides, every one with its signs hung out over the street */
function broadway(town: Town, rand: () => number) {
  const { right, half, from } = BROADWAY;
  [-1, 1].forEach((side) => {
    for (let o = from + 4; o < 520; ) {
      const d = 9 + rand() * 8;
      const mid = o + d / 2;
      const crossStreet = [292, 372, 452].some((s) => Math.abs(mid - s) < 11);
      const ryman = side > 0 && o + d > 456;
      if (!crossStreet && !ryman) {
        const h = 9.5 + rand() * 8;
        const deep = side > 0 ? 24 : 34;
        const edge = right + side * half;
        town.box(edge + (side * deep) / 2, mid, deep, d - 0.5, 0, h, { tone: BRICKS[Math.floor(rand() * BRICKS.length)], bay: 2.6, floor: 4.2 }, { roof: 0x77736c });
        // The party's on the roof as well
        town.box(edge + side * 5, mid, 9, d - 2.4, h + 2.6, h + 3, { tone: 0xffcf7a, kind: LIGHT }, { under: true });
        const hang = () => NEONS[Math.floor(rand() * NEONS.length)];
        // Signs stand edge on to the shop, so they face you all the way up the street
        const reach = 2.2 + rand() * 1.6;
        const y = 4.6 + rand() * 1.6;
        town.box(edge - side * (reach / 2 + 0.3), o + 1.6, reach, 0.7, y, y + 5 + rand() * 6.5, { tone: hang(), kind: NEON });
        const low = 1.8 + rand() * 1.4;
        town.box(edge - side * (low / 2 + 0.2), mid + 1, low, 0.7, 3.6, 5.4 + rand() * 2.2, { tone: hang(), kind: NEON });
        if (rand() > 0.55) town.round(edge - side * 2.1, mid + 2.4, 1.7, 0.5, h - 1, h + 2.4, { tone: hang(), kind: NEON }, { sides: 10 });
        town.box(edge - side * 0.3, mid, 0.6, d - 1.4, 3.1, 4, { tone: hang(), kind: NEON });
      }
      o += d;
    }
  });
}

/** Where Fifth meets Broadway: the corner screens and two towers on one side, the arena on the other, and the Ryman */
function fifthAndBroad(town: Town) {
  // The Ryman: a brick gable with tall pointed windows
  town.box(21, 482, 27, 38, 0, 15, { tone: 0x8a4a38, bay: 4.4, floor: 12 });
  town.gable(21, 482, 27.8, 38.8, 15, 26, { tone: 0x5f6468, kind: SOLID });
  town.facet([[8.4, 15, 462.7], [33.6, 15, 462.7], [21, 24.6, 462.7]], { tone: 0x8a4a38, kind: PUNCHED, bay: 4.4, floor: 9 });
  town.box(21, 462, 6, 1.4, 9, 13, { tone: 0xffd27a, kind: NEON });

  // Fifth + Broadway
  town.box(38, 556, 62, 52, 0, 33, { tone: 0x3a3d40, bay: 5, floor: 5.4 }, { roof: 0x9fa09c });
  // The frames his screens hang in
  for (const r of [14, 29.5, 45]) town.box(r, 529.6, 13.6, 1.6, 10.6, 34.6, { tone: 0x14181b, kind: SOLID });
  town.box(30, 566, 24, 34, 33, 117, { tone: 0xdfe1de, kind: BANDS, bay: 5, floor: 3.3 });
  town.box(30, 566, 24.8, 34.8, 116, 120, { tone: 0xf4f5f2, kind: SOLID, glow: 0.6 });
  town.box(98, 566, 72, 32, 0, 104, { tone: 0x3f9490, kind: GLASS, bay: 3.2, floor: 4.1 });
  town.box(110, 566, 40, 24, 104, 110, { tone: 0x377f7c, kind: GLASS, bay: 3.2, floor: 6 });

  // The arena: a silver saucer leaning back over a drum of glass, and on the corner a blue glass cone with a mast on it
  const [r, o] = [-80, 580];
  const silver: Skin = { tone: 0xc9ccc8, kind: SOLID, glow: 0.32 };
  town.round(r, o, 49, 47, 0, 15, { tone: 0x5f8ba6, kind: GLASS, bay: 3, floor: 5 }, { sides: 36, roof: null });
  town.round(r, o, 50, 48, 14.6, 16.4, { tone: 0xf2f3f0, kind: SOLID, glow: 0.7 }, { sides: 36, roof: null });
  const dish = (grow: number, y: number, lean: number): number[][] =>
    Array.from({ length: 41 }, (_, i) => {
      const t = (i / 40) * Math.PI * 2;
      return [r + Math.cos(t) * (46 + grow), y - Math.sin(t) * lean, o + 2 + Math.sin(t) * (44 + grow)];
    });
  // Bowl, lip, then a shallow lid
  town.ribbon(dish(0, 15.4, 0), dish(17, 31, 4), silver);
  town.ribbon(dish(17, 31, 4), dish(16, 33, 4), { tone: 0xe6e8e5, kind: SOLID, glow: 0.5 });
  town.ribbon(dish(16, 33, 4), dish(-14, 38, 2), silver);
  town.ribbon(dish(-14, 38, 2), dish(-45.8, 39.6, 0), silver);
  const [cr, co] = [-30, 541];
  town.round(cr, co, 11.4, 11.4, 0, 33, { tone: 0x2f6bb0, kind: GLASS, bay: 2.4, floor: 3.4 }, { sides: 20, a2: 7, b2: 7 });
  for (const [y, wide] of [[33, 7.6], [35, 7.2], [37, 6.6]]) town.round(cr, co, wide, wide, y, y + 1.3, { tone: 0xe9ebe8, kind: SOLID, glow: 0.6 }, { sides: 20, under: true });
  const mast: Skin = { tone: 0x8d979c, kind: SOLID, glow: 0.45, hue: BLUE_LIGHT };
  const reach = (y: number) => 2.7 - ((y - 38) / 62) * 2.1;
  for (let k = 0; k < 9; k += 1) {
    const [y0, y1] = [38 + k * 6.9, 38 + (k + 1) * 6.9];
    for (const [a, b] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
      const [p, q] = [reach(y0), reach(y1)];
      town.beam([cr + a * p, y0, co + b * p], [cr + a * q, y1, co + b * q], 0.5, mast);
      // Across each side, corner to corner
      const [c, d] = a === b ? [-a, b] : [a, -b];
      town.beam([cr + a * p, y0, co + b * p], [cr + c * q, y1, co + d * q], 0.28, mast);
    }
  }
  town.round(cr, co, 5.6, 5.6, 43.6, 44.8, mast, { sides: 18, under: true });
  town.round(cr, co, 1.7, 1.7, 98, 100.2, { tone: 0x4a5358, kind: SOLID }, { sides: 10 });
  town.box(cr, co, 0.5, 0.5, 100, 112, mast);
  town.box(cr, co, 1, 1, 112, 113, { tone: 0xff3a2c, kind: LIGHT });
  town.box(-46, 530.6, 11, 1.2, 4, 16, { tone: 0xf2c230, kind: NEON });
}

/** Riverfront Park: stone steps and a lawn going down to the water at the bottom of Broadway */
function riverfront(town: Town) {
  const stone: Skin = { tone: 0xddd2ba, kind: SOLID, glow: 0.14 };
  const [r, w] = [22, 118];
  town.box(r, 170, w + 10, 9, WATER - 2, WATER + 1.7, stone);
  for (let k = 0; k < 6; k += 1) {
    const o = 177 + k * 4.4;
    const y = WATER + 2.8 + k * 1.15;
    town.box(r, o, w - k * 5, 5, WATER - 2, y, stone);
    if (k > 0 && k < 5) town.box(r + 6, o, 58, 3.3, y, y + 0.35, { tone: 0x5f8a3c, kind: GREEN }, { roof: { tone: 0x5f8a3c, kind: GREEN } });
  }
}

/** The amphitheater on the river: a metal roof that folds down to the ground behind the stage, and a lawn in front of it */
function amphitheater(town: Town, r: number, o: number) {
  const metal: Skin = { tone: 0x8c949b, kind: RIBS, bay: 1.2, floor: 9, glow: 0 };
  const stone: Skin = { tone: 0xb7ae9d, kind: SOLID, glow: 0.1 };
  // How it runs, out from the river: flat over the stage, then down in a curve
  const line: [out: number, up: number][] = [[-30, 25], [16, 22.5], [24, 21], [30, 16.5], [33.5, 9], [35.5, 0]];
  const [near, far] = [r + 14, r - 14];
  for (let i = 1; i < line.length; i += 1) {
    const [[o0, y0], [o1, y1]] = [line[i - 1], line[i]];
    const long = Math.hypot(o1 - o0, y1 - y0);
    // Top, then the two edges, then underneath
    town.facet([[near, y0, o + o0], [near, y1, o + o1], [far, y1, o + o1], [far, y0, o + o0]], { ...metal, kind: SOLID }, [0, long, long, 0], [0, 0, 28, 28]);
    const thick = 1.7;
    town.facet([[near, y0 - thick, o + o0], [near, Math.max(0, y1 - thick), o + o1 - (i > 3 ? 1.6 : 0)], [near, y1, o + o1], [near, y0, o + o0]], { tone: 0xc6cbce, kind: SOLID, glow: 0.35 });
    town.facet([[far, Math.max(0, y1 - thick), o + o1 - (i > 3 ? 1.6 : 0)], [far, y0 - thick, o + o0], [far, y0, o + o0], [far, y1, o + o1]], { tone: 0xc6cbce, kind: SOLID, glow: 0.35 });
    town.facet([[far, y0 - thick, o + o0], [far, Math.max(0, y1 - thick), o + o1 - 1], [near, Math.max(0, y1 - thick), o + o1 - 1], [near, y0 - thick, o + o0]], { tone: 0x4a4f54, kind: SOLID, glow: 0.35 });
  }
  town.box(r, o - 27, 24, 7, 0, 23, stone);
  town.box(r, o, 34, 66, 0, 5.6, stone);
  // Stage lights
  [0xff2f8e, 0x36c9ff, 0xffb03a, 0x8e5bff, 0x36c9ff, 0xff2f8e].forEach((tone, i) => town.box(r - 9, o - 19 + i * 6.6, 1, 3.4, 18.4, 19.8, { tone, kind: NEON }));
  town.box(r + 1, o - 2, 1, 36, 6.4, 16.5, { tone: 0x3a2a7a, kind: SOLID, glow: 2.4 });
  // Seats fanned out in front of it, then the lawn
  const arc = (away: number, y: number) =>
    Array.from({ length: 9 }, (_, i) => {
      const t = -0.62 + (1.24 * i) / 8;
      return [r - 6 - Math.cos(t) * away, y, o + Math.sin(t) * away];
    });
  town.ribbon(arc(26, 1.4), arc(62, 7.5), { tone: 0x2c3947, kind: SEATS, bay: 11, floor: 1 });
  town.ribbon(arc(62, 7.6), arc(116, 10.5), { tone: 0x67963f, kind: GREEN });
  for (const t of [-0.5, 0, 0.5]) town.box(r - 6 - Math.cos(t) * 66, o + Math.sin(t) * 66, 1.6, 1.6, 0, 24, { tone: 0xc9ced1, kind: SOLID, glow: 0.4 });
  // Nothing else gets built on the lawn
  town.grounds.push([r - 60, o, 70, 66]);
}

/** Everything over the river */
export function buildDowntown(town: Town, rand: () => number) {
  towers(town);
  capitol(town, 700, 590);
  library(town, 330, 392, 0.62);
  churchStreet(town);
  broadway(town, rand);
  fifthAndBroad(town);
  brickRow(town, rand, 6, 132, 226, [14, 23]);
  brickRow(town, rand, -64, -18, 230, [11, 17]);
  // Bigger brick blocks further along, following the river round
  town.box(204, 300, 66, 34, 0, 25, { tone: 0x8a4334, bay: 3, floor: 4.4 }, { turn: 0.34, roof: 0xb4b1aa });
  town.box(150, 312, 46, 36, 0, 47, { tone: 0xe2d8c2, bay: 3.2, floor: 3.9 });
  riverfront(town);
  amphitheater(town, -158, 226);
}

/** Broadway's street, which has to stay clear */
export const onBroadway = (r: number, o: number, reach: number) => Math.abs(r - BROADWAY.right) < BROADWAY.half + 34 + reach && o > BROADWAY.from - 40 && o < 530;
