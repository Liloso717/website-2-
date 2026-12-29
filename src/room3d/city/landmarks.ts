/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { signTexture } from './buildTransit';
import type { Spot } from './river';
import { BANDS, GREEN, LIGHT, NEON, POND, PUNCHED, SEATS, SOLID, oval, rounded, type Skin, type Town } from './town';

/**
 * The landmarks Mike asked for by name: the Sounds' ballpark in Germantown
 * with its guitar scoreboard, the Metro Courthouse on Public Square, and
 * Bicentennial Capitol Mall running north from the Capitol steps. All of it
 * is Town geometry (one batched mesh, no new draw calls) apart from two
 * canvas signs. Footprints go in `taken` (solid, cars bump into them) and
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
  for (const [o0, o1] of [[692, 750], [770, 828], [848, 908]] as const) {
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
  town.box(R, 904, 6.4, 6.4, 0, 24, LIMESTONE);
  town.box(R, 904, 5, 5, 24, 28.4, { tone: 0xffd9a0, kind: LIGHT });
  town.round(R, 904, 4.4, 4.4, 28.4, 34, { tone: 0x7d9a90, kind: SOLID, glow: 0.35 }, { sides: 4, turn: Math.PI / 4, a2: 0.3, b2: 0.3 });
  town.taken.push([R, 904, 3.6, 3.6]);

  // Stone piers the entrance sign hangs between, at the Capitol end
  for (const side of [-1, 1]) town.box(R + side * 11, 692, 1.6, 1.6, 0, 5.2, STONE);

  town.grounds.push([R, 800, 50, 116]);
}

/** All three, into the one batched Town mesh */
export function buildLandmarks(town: Town) {
  soundsStadium(town);
  courthouse(town);
  bicentennialMall(town);
}

/** Two canvas signs, the way the transit signs are made: one draw call each */
export function buildLandmarkSigns(): THREE.Group {
  const group = new THREE.Group();
  const sign = (lines: [string, string], w: number, r: number, y: number, o: number, bg: string, fg: string) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, w * 0.3125),
      new THREE.MeshBasicMaterial({ map: signTexture(lines, bg, fg), side: THREE.DoubleSide })
    );
    mesh.position.set(-r, y, o);
    mesh.rotation.y = Math.PI;
    group.add(mesh);
  };
  sign(['FIRST HORIZON PARK', 'Nashville Sounds'], 34, 462, 16.8, 611.4, '#14213d', '#f4f6f8');
  sign(['BICENTENNIAL MALL', 'State Park'], 21, 700, 8.4, 692, '#1e4d3a', '#f4f6f8');
  return group;
}
