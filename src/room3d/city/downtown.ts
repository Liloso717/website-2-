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
  town.box(r, o, 54, 46, 0, 17, stone);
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
    const [r, o] = [-201, 409];
    const turn = -0.14;
    town.box(r, o, 54, 46, 0, 15, { tone: 0xcbb99e, bay: 6, floor: 7 });
    town.box(r, o, 38, 26, 15, 154, { tone: 0x4d8db5, kind: GLASS, bay: 2.8, floor: 3.8 }, { turn });
    town.box(r, o, 38.6, 26.6, 154, 165, { tone: 0x2f6076, kind: GLASS, bay: 2.8, floor: 11 }, { turn });
    // Balconies cut into the corner, a white line at every floor
    for (let y = 24; y < 150; y += 7.6) town.box(r - 17, o + 2.2, 8, 26.4, y, y + 1.1, { tone: 0xe9eeef, kind: SOLID }, { turn });
  }
  {
    // Blue glass that steps in and leans back at the top
    const [r, o] = [-123, 409];
    const glass: Skin = { tone: 0x416f93, kind: GLASS, bay: 2.8, floor: 3.9 };
    town.box(r, o, 54, 44, 0, 20, { tone: 0x2f4a5b, kind: GLASS, bay: 4, floor: 5 });
    town.box(r, o, 40, 30, 20, 108, glass, { cut: 6 });
    town.box(r, o, 40, 30, 108, 124, glass, { cut: 6, w2: 34, d2: 24 });
    town.box(r, o, 28, 20, 124, 129, { tone: 0x9fc3d4, kind: GLASS, glow: 0.4, bay: 2.8, floor: 5 }, { cut: 5 });
    town.box(-123, 487, 26, 26, 0, 103, { tone: 0x31485c, kind: GLASS, bay: 3, floor: 3.6 });
  }
  {
    // A wide one on a striped box, a white one with balconies, and the slanted one behind
    const [r, o] = [-279, 409];
    town.box(r, o, 54, 38, 0, 21, { tone: 0xe7e9e6, kind: RIBS, bay: 2.6, floor: 21 });
    town.box(r, o, 46, 28, 21, 66, { tone: 0x7fa9c9, kind: GLASS, bay: 3, floor: 4.1 });
    town.box(r + 6, o, 32, 18, 66, 70, { tone: 0x4c5256, kind: SOLID });
  }
  town.box(-213, 494, 22, 26, 0, 90, { tone: 0xe6e8e6, kind: BANDS, bay: 6, floor: 3.3 });
  town.box(-190, 496, 16, 22, 0, 78, { tone: 0x3b5061, kind: GLASS, bay: 3, floor: 3.3 });
  {
    const [r, o] = [-279, 478];
    const [w, d] = [52, 28];
    const outline: Spot[] = [[r - w / 2, o - d / 2], [r + w / 2, o - d / 2], [r + w / 2, o + d / 2], [r - w / 2, o + d / 2]];
    town.prism(outline, 0, (i) => [126, 140, 140, 126][i], { tone: 0x6f9db8, kind: GLASS, bay: 3, floor: 4 });
  }
  town.box(-279, 565, 24, 26, 0, 98, { tone: 0xcfd3d3, kind: BANDS, bay: 5, floor: 3.4 });
  {
    // Curved like a sail
    const [r, o] = [-279, 643];
    town.round(r, o, 24, 14, 0, 116, { tone: 0x6fa4c4, kind: GLASS, bay: 3, floor: 3.8 }, { sides: 26, turn: 0.25 });
    town.round(r, o, 24.8, 14.8, 113, 120, { tone: 0xe4f2f8, kind: SOLID, glow: 0.8 }, { sides: 26, turn: 0.25 });
  }

  // ---------- Right of it ----------
  batmanBuilding(town, 33, 409);
  town.box(38, 309, 42, 16, 0, 31, { tone: 0xeef0ed, bay: 3.2, floor: 3.9 });
  town.box(38, 309, 20, 16, 0, 34.5, { tone: 0xeef0ed, bay: 3.2, floor: 3.9 });
  {
    // Eight sides of dark green glass with a lid on
    const [r, o] = [111, 409];
    const glass: Skin = { tone: 0x274447, kind: RIBS, bay: 2.2, floor: 3.9 };
    town.box(r, o, 40, 40, 0, 93, glass, { cut: 11.7 });
    town.box(r, o, 41, 41, 92.5, 94, { tone: 0x3b5558, kind: SOLID, glow: 0.3 }, { cut: 12 });
    town.box(r, o, 39, 39, 94, 109, { tone: 0x1f3437, kind: GLASS, bay: 3, floor: 3.6 }, { cut: 11.4, w2: 24, d2: 24, roof: 0x2b3a3c });
  }
  town.box(189, 487, 30, 28, 0, 116, { tone: 0x5fa79d, kind: PUNCHED, bay: 3.2, floor: 3.4 });
  {
    // White stone with dark glass up one side and a mast
    const [r, o] = [111, 487];
    const white: Skin = { tone: 0xe5ddca, bay: 3, floor: 3.9 };
    town.box(r - 7, o, 16, 38, 0, 112, { tone: 0xdad8cf, kind: RIBS, bay: 1.9, floor: 3.9 });
    town.box(r - 7, o - 0.8, 12, 38, 6, 109, { tone: 0x3f6a63, kind: GLASS, bay: 2, floor: 3.9 });
    town.box(r + 7, o, 11, 38, 0, 125, { ...white, kind: SOLID });
    town.box(r + 7, o + 0.6, 11.6, 32, 0, 118, white);
    town.box(r + 7, o, 10, 34, 125, 128, { tone: 0xcff2df, kind: LIGHT });
    town.box(r + 7, o, 0.9, 0.9, 128, 150, { tone: 0xdfe3e4, kind: SOLID, glow: 0.5 }, { w2: 0.3, d2: 0.3 });
    town.box(r + 7, o, 1, 1, 149.6, 150.8, { tone: 0xff3a2c, kind: LIGHT });
  }
  town.box(189, 565, 37, 34, 0, 156, { tone: 0x6fb1d8, kind: GLASS, bay: 3, floor: 3.5 }, { cut: 8 });
  town.box(189, 565, 30, 27, 156, 161, { tone: 0xbfe0ee, kind: SOLID, glow: 0.5 }, { cut: 6 });
  town.box(267, 487, 47, 34, 0, 82, { tone: 0x6b4a35, kind: RIBS, bay: 2.4, floor: 3.9 });
  {
    // Pale granite and blue glass, stepping in twice on the way up
    const [r, o] = [267, 565];
    const stone: Skin = { tone: 0xe0d3c2, bay: 3.4, floor: 3.9 };
    town.box(r, o, 54, 48, 0, 22, stone);
    town.box(r, o, 45, 41, 22, 124, stone, { cut: 4 });
    town.box(r, o, 25, 42.2, 22, 136, { tone: 0x5b8fb4, kind: GLASS, bay: 3.2, floor: 3.9 });
    town.box(r, o, 46.2, 23, 22, 136, { tone: 0x5b8fb4, kind: GLASS, bay: 3.2, floor: 3.9 });
    town.box(r, o, 36, 33, 124, 141, stone, { cut: 4 });
    town.box(r, o, 26, 24, 141, 149, { ...stone, glow: 0.4 }, { cut: 3 });
  }
  town.box(345, 487, 46, 25, 0, 90, { tone: 0xeceeec, kind: BANDS, bay: 6, floor: 3.4 });
  {
    const [r, o] = [345, 565];
    town.box(r, o, 54, 40, 0, 92, { tone: 0x25282b, kind: RIBS, bay: 2.8, floor: 3.9 });
    town.box(r, o, 55, 41, 92, 99, { tone: 0x35312a, kind: SOLID, glow: 0.35 });
  }
  {
    const [r, o] = [423, 487];
    town.box(r, o, 48, 34, 0, 100, { tone: 0xeff1ef, kind: BANDS, bay: 6, floor: 3.9 });
    town.box(r, o, 49.4, 35.4, 99, 110, { tone: 0xf5f6f4, kind: SOLID, glow: 0.35 });
    town.box(r - 22.5, o, 5, 35.6, 0, 100, { tone: 0xf3f4f2, kind: SOLID });
    town.box(r, o, 49.8, 11, 0, 100, { tone: 0xf3f4f2, kind: SOLID });
  }
  // The state's own tower. It really does spell things out with its windows
  town.box(579, 643, 54, 40, 0, 129, { tone: 0xefebe1, kind: RIBS, bay: 3.6, floor: 3.9, glow: 1 }, { roof: 0xd8d4c9 });
  town.box(579, 643, 55.4, 41.4, 129, 138, { tone: 0xefebe1, kind: SOLID, glow: 0.3 }, { roof: 0xd8d4c9 });

  // Further out, up at the Gulch
  (
    [
      [-123, 877, 40, 28, 146, 0x7fa6bd, GLASS],
      [-45, 955, 34, 34, 112, 0x5c8296, GLASS],
      [-123, 799, 34, 26, 104, 0xc9cbc8, BANDS],
      [33, 955, 42, 30, 154, 0x6b9ab5, GLASS],
      [111, 799, 32, 30, 108, 0xd9d6cc, PUNCHED],
      [-201, 721, 38, 28, 98, 0xb7bdbf, BANDS],
      [-357, 799, 36, 30, 92, 0x6d8ea3, GLASS],
      [345, 799, 40, 30, 96, 0xcdc3b2, PUNCHED],
      [423, 877, 44, 30, 88, 0x7c97a6, GLASS],
    ] as const
  ).forEach(([r, o, w, d, h, tone, kind]) => town.box(r, o, w, d, 0, h, { tone, kind, bay: 3.4, floor: 3.8 }));
}

/** Up Church Street: the Y, and the tall glass ones that have gone up round it */
function churchStreet(town: Town) {
  {
    // The Y: brick with a new glass end on the corner, a red fin up the side and a court on the roof
    const [r, o, turn] = [267, 331, 0];
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const block = (along: number, back: number, w: number, d: number, y0: number, y1: number, skin: Skin, roof?: number | Skin) =>
      town.box(r + along * c - back * s, o + along * s + back * c, w, d, y0, y1, skin, { turn, roof });
    block(8, 0, 36, 34, 0, 19, { tone: 0xa85f45, bay: 3.4, floor: 4.6 }, { tone: 0x3d7c56, kind: GREEN });
    block(8, 0, 36.8, 34.8, 18.6, 21, { tone: 0xd9d2c4, kind: SOLID });
    block(-16, -1, 18, 32, 0, 24, { tone: 0x7fb2c4, kind: GLASS, bay: 3, floor: 4.6 });
    block(-16, -1, 19, 33, 24, 25.2, { tone: 0xe9ebe8, kind: SOLID, glow: 0.5 });
    block(-7, -17.4, 2.4, 3, 0, 31, { tone: 0xd8322c, kind: SOLID, glow: 0.9 });
  }
  {
    // Folded like an accordion all the way up, the folds opening into diamonds at the top. The tallest in the state
    const [r, o] = [267, 877];
    const [w, d] = [38, 26];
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
    town.box(r, o, 54, 42, 0, 34, { tone: 0xa9b9c2, kind: GLASS, bay: 3, floor: 3.8 });
    town.prism(fold(2.4), 34, 206, glass, undefined, null);
    town.prism(fold(2.4), 206, 229, { ...glass, tone: 0xb8dcf0 }, fold(0.05));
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
  stack(345, 877, 28, 22, 0, 128, 5, 2.2, 0x8fbad0);
  stack(423, 799, 32, 28, 34, 139, 5, 0.9, 0x79a3ba);
}

/** The downtown library: white stone, tall windows, and a pediment over the front with two columns at the door */
function library(town: Town, r: number, o: number, turn: number) {
  const stone: Skin = { tone: 0xefe6d2, kind: SOLID, glow: 0.42 };
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  /** From the middle of the building: along the front, and back from the street */
  const at = (along: number, back: number): Spot => [r + along * c - back * s, o + along * s + back * c];
  const block = (along: number, back: number, w: number, d: number, y0: number, y1: number, skin: Skin) => town.box(...at(along, back), w, d, y0, y1, skin, { turn, roof: 0xb9b6ac });
  for (const side of [-1, 1]) {
    block(side * 19, 2, 18, 36, 0, 18, { tone: 0xefe6d2, bay: 5.6, floor: 6 });
    block(side * 19, 2, 19, 37, 18, 19.4, stone);
  }
  block(0, 0, 20, 40, 0, 25, stone);
  // Three tall windows over the door
  for (const x of [-6, 0, 6]) block(x, -20.6, 4.2, 1.2, 14, 23, { tone: 0x2f6aa6, kind: GLASS, bay: 1.4, floor: 1.5 });
  const [left, right, top] = [at(-11, -20.4), at(11, -20.4), at(0, -20.4)];
  town.facet([[left[0], 25, left[1]], [right[0], 25, right[1]], [top[0], 31.5, top[1]]], stone);
  const [bl, br, bt] = [at(-11, 20), at(11, 20), at(0, 20)];
  town.facet([[right[0], 25, right[1]], [br[0], 25, br[1]], [bt[0], 31.5, bt[1]], [top[0], 31.5, top[1]]], { tone: 0x7d9a90, kind: SOLID });
  town.facet([[bl[0], 25, bl[1]], [left[0], 25, left[1]], [top[0], 31.5, top[1]], [bt[0], 31.5, bt[1]]], { tone: 0x7d9a90, kind: SOLID });
  // The porch
  block(0, -22.2, 20, 5.4, 10.6, 13, stone);
  for (const x of [-8.4, 8.4]) block(x, -22.2, 2.8, 5, 0, 10.6, stone);
  for (const x of [-3.2, 3.2]) town.round(...at(x, -23.4), 1.0, 1.0, 0, 10.6, stone, { sides: 10 });
  block(0, -20.6, 14, 0.9, 0.4, 10, { tone: 0xffd9a0, kind: LIGHT });
  // The little park across the street
  town.grounds.push([345, 331, 26, 24]);
}

/** The State Capitol, up on its hill, with its grand steps and grounds */
function capitol(town: Town, r: number, o: number) {
  const stone = 0xd5cdb8;
  const pale: Skin = { tone: 0xe9e2d0, kind: SOLID, glow: 0.35 };
  const steps: Skin = { tone: 0xcfc6b0, kind: SOLID, glow: 0.18 };
  town.round(r, o, 66, 66, 0, 20, { tone: 0x4c6b38, kind: GREEN }, { sides: 24, a2: 46, b2: 36, roof: { tone: 0x5a7a42, kind: GREEN } });
  town.box(r, o, 76, 38, 20, 24, { tone: stone, kind: SOLID, glow: 0.3 });
  town.box(r, o, 68, 31, 24, 40, { tone: stone, kind: RIBS, bay: 4, floor: 16 });
  town.gable(r, o, 72, 35, 40, 47, { tone: 0x8f9389, kind: SOLID }, true);
  town.box(r, o, 13, 13, 42, 60, { tone: stone, bay: 6, floor: 9, glow: 0 });
  town.round(r, o, 4.6, 4.6, 60, 74, { tone: 0xf2e6c8, kind: SOLID, glow: 1 }, { sides: 12 });
  town.round(r, o, 4.9, 4.9, 74, 82, { tone: stone, kind: SOLID, glow: 0.7 }, { sides: 12, a2: 0.5, b2: 0.5 });

  // Portico columns on both fronts, under the gable
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i += 1) {
      town.round(r - 28 + i * 8, o + side * 17, 1.0, 1.0, 24, 39.6, pale, { sides: 10 });
    }
    town.box(r, o + side * 17, 64, 3.2, 39.6, 41, pale);
    // A plaza on the plateau in front of each portico, flag poles at its corners
    town.box(r, o + side * 24.5, 52, 11, 20, 20.45, steps);
    for (const end of [-1, 1]) {
      town.box(r + end * 23, o + side * 27.5, 0.35, 0.35, 20.4, 34, { tone: 0xc9ced1, kind: SOLID, glow: 0.4 });
      town.box(r + end * 21.3, o + side * 27.5, 3.6, 0.18, 32.2, 33.9, { tone: end < 0 ? 0xb5202e : 0x1c2f52, kind: SOLID, glow: 0.3 });
    }
  }

  // The grand steps down the north face to Bicentennial Mall, and a
  // shorter flight down the south face (fitting cleanly between o 526 and o 682).
  const flight = (side: number, wide: number, count: number) => {
    for (let k = 0; k < count; k += 1) {
      const t = (k + 0.5) / count;
      const at = o + side * (36 + 29 * t);
      const y = 20 * (1 - t) + 0.7;
      town.box(r, at, wide - k * 0.35, 29 / count + 1.0, 0, y, steps);
    }
    // Cheek walls and lamps down both sides of the flight
    for (const end of [-1, 1]) {
      town.beam([r + end * (wide / 2 + 0.8), 21.2, o + side * 35], [r + end * (wide / 2 + 0.8), 1.6, o + side * 66], 1.5, steps);
      for (const t of [0.2, 0.52, 0.84]) {
        const at = o + side * (36 + 29 * t);
        const y = 20 * (1 - t) + 0.7;
        town.box(r + end * (wide / 2 + 2.4), at, 0.3, 0.3, y - 1.4, y + 3.2, { tone: 0x2a3138, kind: SOLID });
        town.box(r + end * (wide / 2 + 2.4), at, 0.85, 0.85, y + 3.2, y + 4.1, { tone: 0xffd9a0, kind: LIGHT });
      }
    }
  };
  flight(1, 34, 12);
  flight(-1, 28, 12);
  // Statues flanking the top of the north steps
  for (const end of [-1, 1]) {
    town.box(r + end * 21, o + 32, 3.0, 3.0, 20.4, 23.6, steps);
    town.box(r + end * 21, o + 32, 1.5, 1.1, 23.6, 27.8, { tone: 0x6e7a72, kind: SOLID, glow: 0.25 });
    town.round(r + end * 21, o + 32, 0.62, 0.62, 27.8, 29.2, { tone: 0x6e7a72, kind: SOLID, glow: 0.25 }, { sides: 8 });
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

/**
 * The honky-tonk bar look Mike asked for: whole buildings painted the
 * signature colors — a full ORANGE bar building and a full PURPLE bar
 * building, with teal, pink, red, black, white and brick around them.
 * Multi-story, big lit windows, balconies, awnings, rooftop terraces
 * with string lights, neon trim and blade signs. NO artist names, NO
 * real bar names anywhere — just the look and color; the generic neon
 * marquees in buildStreetscape carry the words.
 */
const BAR_COLORS = [
  0xe86a17, // orange
  0x8f5a44, // brick
  0x1f7a72, // teal
  0x6d2fa0, // purple
  0xd94f7a, // pink
  0x232326, // black
  0xe8e2d4, // white
  0xa62b25, // red
  0x7c4636, // brick
  0x2a5f9e, // blue
];
const ORANGE_BAR = 0xe86a17;
const PURPLE_BAR = 0x6d2fa0;

/** One painted bar building: facade on the `face` plane, body behind it */
function barBuilding(
  town: Town,
  rand: () => number,
  tone: number,
  /** Centre of the building */
  r: number,
  o: number,
  /** Size across the street front / depth back from it, front axis */
  front: number,
  deep: number,
  h: number,
  /** Which way the front faces: 'r' faces -right/+right street, 'o' faces the avenue */
  axis: 'r' | 'o',
  faceSign: 1 | -1
) {
  const neon = NEONS[Math.floor(rand() * NEONS.length)];
  const neon2 = NEONS[Math.floor(rand() * NEONS.length)];
  const w = axis === 'r' ? deep : front;
  const d = axis === 'r' ? front : deep;
  // The whole building painted its color, windows punched in
  town.box(r, o, w, d, 0, h, { tone, bay: 2.6, floor: 4.2 }, { roof: 0x3a3a3e });
  // Cornice band in a lighter shade of the same color family
  town.box(r, o, w + 0.7, d + 0.7, h - 1.1, h - 0.3, { tone: 0xf2ead8, kind: SOLID, glow: 0.3 });
  const faceR = axis === 'r' ? r + faceSign * (deep / 2) : r;
  const faceO = axis === 'o' ? o + faceSign * (deep / 2) : o;
  const along = (t: number): [number, number] =>
    axis === 'r' ? [faceR, o + t] : [r + t, faceO];
  const out = (dist: number): [number, number] =>
    axis === 'r' ? [faceSign * dist, 0] : [0, faceSign * dist];
  const put = (t: number, dist: number, sizeAlong: number, thick: number, y0: number, y1: number, skin: Skin) => {
    const [ar, ao] = along(t);
    const [dr, do_] = out(dist);
    town.box(ar + dr, ao + do_, axis === 'r' ? thick : sizeAlong, axis === 'r' ? sizeAlong : thick, y0, y1, skin);
  };
  // Big lit ground-floor windows and doors, open to the sidewalk
  put(0, 0.35, front - 2.2, 0.7, 0.3, 3.4, { tone: 0xffd9a0, kind: LIGHT });
  // Awning over the sidewalk in the neon color
  put(0, 1.5, front - 1.6, 3, 3.55, 3.95, { tone: neon, kind: SOLID, glow: 0.5 });
  // Neon trim lines up the facade edges and across the top
  put(-front / 2 + 0.4, 0.3, 0.55, 0.6, 0.3, h - 0.3, { tone: neon, kind: NEON });
  put(front / 2 - 0.4, 0.3, 0.55, 0.6, 0.3, h - 0.3, { tone: neon2, kind: NEON });
  put(0, 0.3, front - 0.6, 0.6, h - 1.7, h - 1.15, { tone: neon, kind: NEON });
  // Balcony on the second floor with a neon rail
  if (h > 11) {
    put(0, 1.1, front - 2.6, 2.2, 6.9, 7.25, { tone: 0x2a2a2e, kind: SOLID });
    put(0, 2.1, front - 2.6, 0.28, 7.25, 8.25, { tone: neon2, kind: NEON });
  }
  // Rooftop terrace: deck, rail, string-light bulbs, a lit canopy
  town.box(r, o, w - 3, d - 3, h, h + 0.35, { tone: 0x8a6a4a, kind: SOLID });
  put(0, -1.2, front - 3, 0.3, h + 0.35, h + 1.5, { tone: neon, kind: NEON });
  const bulbs = Math.max(3, Math.floor(front / 2.4));
  for (let i = 0; i < bulbs; i += 1) {
    const t = -front / 2 + 1.6 + (i * (front - 3.2)) / Math.max(1, bulbs - 1);
    put(t, -1.2, 0.42, 0.42, h + 2.5 - Math.sin((i / Math.max(1, bulbs - 1)) * Math.PI) * 0.5, h + 2.92 - Math.sin((i / Math.max(1, bulbs - 1)) * Math.PI) * 0.5, { tone: 0xffd9a0, kind: LIGHT });
  }
  town.box(r, o, Math.min(w - 6, 12), Math.min(d - 6, 12), h + 2.7, h + 3.05, { tone: neon2, kind: SOLID, glow: 0.45 }, { under: true });
  // Blade sign standing edge-on to the street, plus a round guitar-ish disc
  const reach = 2.4 + rand() * 1.4;
  put(-front / 2 + 1.8, reach / 2 + 0.3, 0.7, reach, 4.8, 4.8 + 5 + rand() * 5.5, { tone: neon, kind: NEON });
  if (rand() > 0.4) {
    const [gr, go] = along(front / 2 - 2.6);
    const [dr, do_] = out(1.9);
    town.round(gr + dr, go + do_, axis === 'r' ? 0.5 : 1.9, axis === 'r' ? 1.9 : 0.5, h - 2.2, h + 1.6, { tone: neon2, kind: NEON }, { sides: 12 });
  }
}

/** Broadway from First to Fifth: painted honky-tonk bars down both sides */
function broadway(town: Town, rand: () => number) {
  const { right, half, from } = BROADWAY;
  let orangeDone = false;
  let purpleDone = false;
  let count = 0;
  [-1, 1].forEach((side) => {
    for (let o = from + 4; o < 516; ) {
      const d = 11 + rand() * 7;
      const mid = o + d / 2;
      const crossStreet = [214, 292, 370, 448, 526].some((s) => o < s + 10 && o + d > s - 10);
      const walkBridge = side < 0 && o < 236 && o + d > 220;
      const ryman = side > 0 && o + d > 456;
      if (!crossStreet && !walkBridge && !ryman) {
        // The two buildings Mike named: a full orange bar on the south
        // side by 2nd Ave, a full purple bar on the north side by 3rd,
        // both tall so they read from down the street
        let tone = BAR_COLORS[count % BAR_COLORS.length];
        let h = 10.5 + rand() * 7;
        if (side < 0 && !orangeDone && o > 292) {
          tone = ORANGE_BAR;
          h = 18.5;
          orangeDone = true;
        } else if (side > 0 && !purpleDone && o > 370) {
          tone = PURPLE_BAR;
          h = 18.5;
          purpleDone = true;
        }
        count += 1;
        const deep = side > 0 ? 24 : 34;
        const edge = right + side * half;
        barBuilding(town, rand, tone, edge + (side * deep) / 2, mid, d - 0.5, deep, h, 'r', side < 0 ? 1 : -1);
      }
      o += d;
    }
  });
}

/**
 * 2nd Ave at Broadway: the same painted bar row turning the corner up
 * 2nd Ave (o 292) between Commerce and Union — orange and purple
 * facing each other across the avenue, signature colors around them.
 * East side backs onto the Commerce brick row and the Courthouse;
 * west side stops at Printer's Alley.
 */
function secondAveBars(town: Town, rand: () => number) {
  const rows: { r0: number; r1: number; o: number; deep: number; face: 1 | -1; tone: number; h: number }[] = [
    // West side of 2nd Ave (fronts face +out onto the avenue)
    { r0: 84, r1: 102, o: 308, deep: 32, face: -1, tone: ORANGE_BAR, h: 17.5 },
    { r0: 104, r1: 122, o: 308, deep: 32, face: -1, tone: 0xd94f7a, h: 14 },
    { r0: 124, r1: 142, o: 308, deep: 32, face: -1, tone: 0x232326, h: 15.5 },
    // East side of 2nd Ave (fronts face -out onto the avenue)
    { r0: 84, r1: 102, o: 275, deep: 34, face: 1, tone: PURPLE_BAR, h: 17.5 },
    { r0: 104, r1: 122, o: 275, deep: 34, face: 1, tone: 0x1f7a72, h: 13.5 },
    { r0: 124, r1: 142, o: 275, deep: 34, face: 1, tone: 0x8f5a44, h: 15 },
    // East side continuing past Church, shallow against the Courthouse
    { r0: 162, r1: 180, o: 283, deep: 18, face: 1, tone: 0xa62b25, h: 14.5 },
    { r0: 182, r1: 200, o: 283, deep: 18, face: 1, tone: 0xe8e2d4, h: 13 },
    { r0: 202, r1: 216, o: 283, deep: 18, face: 1, tone: 0x2a5f9e, h: 16 },
  ];
  for (const b of rows) {
    barBuilding(town, rand, b.tone, (b.r0 + b.r1) / 2, b.o, b.r1 - b.r0 - 0.5, b.deep, b.h, 'o', b.face);
  }
  town.grounds.push([113, 292, 36, 42]);
  town.grounds.push([189, 283, 30, 14]);
}

/** Where Fifth meets Broadway: the corner screens and two towers on one side, the arena on the other, and the Ryman */
function fifthAndBroad(town: Town) {
  // The Ryman: a brick gable with tall pointed windows
  town.box(21, 482, 27, 38, 0, 15, { tone: 0x8a4a38, bay: 4.4, floor: 12 });
  town.gable(21, 482, 27.8, 38.8, 15, 26, { tone: 0x5f6468, kind: SOLID });
  town.facet([[8.4, 15, 462.7], [33.6, 15, 462.7], [21, 24.6, 462.7]], { tone: 0x8a4a38, kind: PUNCHED, bay: 4.4, floor: 9 });
  town.box(21, 462, 6, 1.4, 9, 13, { tone: 0xffd27a, kind: NEON });

  // Fifth + Broadway
  town.box(33, 565, 54, 50, 0, 33, { tone: 0x3a3d40, bay: 5, floor: 5.4 }, { roof: 0x9fa09c });
  // The frames his screens hang in
  for (const r of [14, 29.5, 45]) town.box(r, 539.6, 13.6, 1.6, 10.6, 34.6, { tone: 0x14181b, kind: SOLID });
  town.box(30, 565, 24, 34, 33, 117, { tone: 0xdfe1de, kind: BANDS, bay: 5, floor: 3.3 });
  town.box(30, 565, 24.8, 34.8, 116, 120, { tone: 0xf4f5f2, kind: SOLID, glow: 0.6 });
  town.box(111, 565, 54, 32, 0, 104, { tone: 0x3f9490, kind: GLASS, bay: 3.2, floor: 4.1 });
  town.box(118, 565, 36, 24, 104, 110, { tone: 0x377f7c, kind: GLASS, bay: 3.2, floor: 6 });

  // The arena: a silver saucer leaning back over a drum of glass, and on the corner a blue glass cone with a mast on it
  const [r, o] = [-84, 594];
  const silver: Skin = { tone: 0xc9ccc8, kind: SOLID, glow: 0.32 };
  town.round(r, o, 44, 43, 0, 15, { tone: 0x5f8ba6, kind: GLASS, bay: 3, floor: 5 }, { sides: 36, roof: null });
  town.round(r, o, 45, 44, 14.6, 16.4, { tone: 0xf2f3f0, kind: SOLID, glow: 0.7 }, { sides: 36, roof: null });
  const dish = (grow: number, y: number, lean: number): number[][] =>
    Array.from({ length: 41 }, (_, i) => {
      const t = (i / 40) * Math.PI * 2;
      return [r + Math.cos(t) * (42 + grow), y - Math.sin(t) * lean, o + 2 + Math.sin(t) * (40 + grow)];
    });
  // Bowl, lip, then a shallow lid
  town.ribbon(dish(0, 15.4, 0), dish(15, 31, 4), silver);
  town.ribbon(dish(15, 31, 4), dish(14, 33, 4), { tone: 0xe6e8e5, kind: SOLID, glow: 0.5 });
  town.ribbon(dish(14, 33, 4), dish(-12, 38, 2), silver);
  town.ribbon(dish(-12, 38, 2), dish(-41.8, 39.6, 0), silver);
  const [cr, co] = [-36, 550];
  town.round(cr, co, 10, 10, 0, 33, { tone: 0x2f6bb0, kind: GLASS, bay: 2.4, floor: 3.4 }, { sides: 20, a2: 6.5, b2: 6.5 });
  for (const [y, wide] of [[33, 7.0], [35, 6.6], [37, 6.0]]) town.round(cr, co, wide, wide, y, y + 1.3, { tone: 0xe9ebe8, kind: SOLID, glow: 0.6 }, { sides: 20, under: true });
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
  town.box(-48, 540, 11, 1.2, 4, 16, { tone: 0xf2c230, kind: NEON });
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
  const line: [out: number, up: number][] = [[-26, 25], [14, 22.5], [21, 21], [26, 16.5], [29, 9], [31, 0]];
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
  town.box(r, o - 23, 24, 7, 0, 23, stone);
  town.box(r, o, 34, 56, 0, 5.6, stone);
  // Stage lights
  [0xff2f8e, 0x36c9ff, 0xffb03a, 0x8e5bff, 0x36c9ff, 0xff2f8e].forEach((tone, i) => town.box(r - 9, o - 17 + i * 6.0, 1, 3.4, 18.4, 19.8, { tone, kind: NEON }));
  town.box(r + 1, o - 2, 1, 32, 6.4, 16.5, { tone: 0x3a2a7a, kind: SOLID, glow: 2.4 });
  // Seats fanned out in front of it, then the lawn
  const arc = (away: number, y: number) =>
    Array.from({ length: 9 }, (_, i) => {
      const t = -0.52 + (1.04 * i) / 8;
      return [r - 6 - Math.cos(t) * away, y, o + Math.sin(t) * away];
    });
  town.ribbon(arc(24, 1.4), arc(54, 7.5), { tone: 0x2c3947, kind: SEATS, bay: 11, floor: 1 });
  town.ribbon(arc(54, 7.6), arc(96, 10.2), { tone: 0x67963f, kind: GREEN });
  for (const t of [-0.45, 0, 0.45]) town.box(r - 6 - Math.cos(t) * 58, o + Math.sin(t) * 58, 1.6, 1.6, 0, 24, { tone: 0xc9ced1, kind: SOLID, glow: 0.4 });
  // Nothing else gets built on the lawn
  town.grounds.push([r - 56, o, 64, 54]);
}

/** Everything over the river */
export function buildDowntown(town: Town, rand: () => number) {
  towers(town);
  capitol(town, 696, 604);
  library(town, 267, 409, 0);
  churchStreet(town);
  broadway(town, rand);
  secondAveBars(town, rand);
  fifthAndBroad(town);
  brickRow(town, rand, 6, 61, 226, [14, 23]);
  brickRow(town, rand, 83, 138, 226, [14, 23]);
  brickRow(town, rand, -64, -18, 238, [11, 17]);
  // Bigger brick block along Commerce, clear of Printer's Alley at [189, 331]
  town.box(111, 331, 46, 34, 0, 47, { tone: 0xe2d8c2, bay: 3.2, floor: 3.9 });
  riverfront(town);
  amphitheater(town, -158, 226);
}

/** Broadway's street, which has to stay clear */
export const onBroadway = (r: number, o: number, reach: number) => Math.abs(r - BROADWAY.right) < BROADWAY.half + 34 + reach && o > BROADWAY.from - 40 && o < 530;
