/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CENTENNIAL_PARK, LAKE_WATAUGA, PARTHENON } from './centennialData';
import { GREEN, LIGHT, POND, SOLID, oval, type Skin, type Town } from './town';

/**
 * Centennial Park and the Parthenon, as Town geometry (one batched mesh,
 * no new draw calls) apart from the canvas signs in landmarks.ts. The
 * Parthenon is full scale — 70m long, 32m wide, columns all round, east
 * and west pediments — on its stepped podium, with Lake Watauga to the
 * east, lawns and paths round it, the bandshell to the southwest and the
 * sunken garden to the southeast. Footprints: the cella and bandshell are
 * solid (`taken`); the whole park is `grounds`, so filler buildings and
 * scattered trees keep out. Walking the lawn, paths, steps and podium is
 * handled in cityDrive; the lake stops you like the river does.
 */

const STONE: Skin = { tone: 0xd9cfb8, kind: SOLID, glow: 0.22 };
const PALE: Skin = { tone: 0xe9e2d0, kind: SOLID, glow: 0.35 };
const LAWN: Skin = { tone: 0x5d8a42, kind: GREEN };
const LAWN_DARK: Skin = { tone: 0x4a7a36, kind: GREEN };
const PATH: Skin = { tone: 0xd8cfb8, kind: SOLID, glow: 0.12 };

/** A flat piece of ground as facets, so it never registers as a solid */
function slab(town: Town, r: number, o: number, w: number, d: number, y: number, skin: Skin) {
  const [r0, r1, o0, o1] = [r - w / 2, r + w / 2, o - d / 2, o + d / 2];
  town.facet([[r0, y, o0], [r1, y, o0], [r1, y, o1], [r0, y, o1]], skin);
  town.facet([[r0, 0, o0], [r1, 0, o0], [r1, y, o0], [r0, y, o0]], skin);
  town.facet([[r1, 0, o1], [r0, 0, o1], [r0, y, o1], [r1, y, o1]], skin);
  town.facet([[r0, 0, o1], [r0, 0, o0], [r0, y, o0], [r0, y, o1]], skin);
  town.facet([[r1, 0, o0], [r1, 0, o1], [r1, y, o1], [r1, y, o0]], skin);
}

function parthenon(town: Town) {
  const { r: cr, o: co, halfLong, halfWide, podiumY } = PARTHENON;
  const w = halfLong * 2;
  const d = halfWide * 2;

  // Stepped podium: three treads past each end, matching parthenonGroundY
  slab(town, cr, co, w, d, podiumY, STONE);
  for (const side of [-1, 1]) {
    for (let tread = 0; tread < 3; tread += 1) {
      const y = podiumY * (1 - (tread + 1) / 4);
      slab(town, cr + side * (halfLong + 1.35 + tread * 2.7), co, 2.7, d + 4, y, STONE);
    }
  }

  // The cella inside the columns, with the great doors east and west
  town.box(cr, co, 52, 20, podiumY, 11.5, { tone: 0xdcd2bc, bay: 3.4, floor: 4.6 });
  town.taken.push([cr, co, 26, 10]);
  for (const side of [-1, 1]) {
    const r = cr + side * 26.1;
    town.facet(
      [[r, podiumY, co - 3.4], [r, podiumY, co + 3.4], [r, 8.6, co + 3.4], [r, 8.6, co - 3.4]],
      { tone: 0x3a2f22, kind: SOLID, glow: 0.3 }
    );
  }

  // Columns all round: 15 down each long side, 8 across each end
  const column = (r: number, o: number) => {
    town.round(r, o, 1.05, 1.05, podiumY, 11.2, PALE, { sides: 10, a2: 0.88, b2: 0.88 });
    town.box(r, o, 2.6, 2.6, 11.2, 11.9, STONE);
  };
  for (let i = 0; i < 15; i += 1) {
    const r = cr - halfLong + 2 + (i * (w - 4)) / 14;
    column(r, co - halfWide + 1.6);
    column(r, co + halfWide - 1.6);
  }
  for (let i = 1; i < 7; i += 1) {
    const o = co - halfWide + 1.6 + (i * (d - 3.2)) / 7;
    column(cr - halfLong + 1.6, o);
    column(cr + halfLong - 1.6, o);
  }

  // Entablature, frieze band, and the pediment roof with its ridge east-west
  town.box(cr, co, w, d, 11.9, 13.2, STONE);
  town.box(cr, co, w + 0.8, d + 0.8, 12.35, 12.95, PALE);
  town.gable(cr, co, w, d, 13.2, 18.2, { tone: 0xcabfa4, kind: SOLID, glow: 0.18 }, true);
  // Pediment sculpture hints: a pale disc in each triangle
  for (const side of [-1, 1]) {
    const r = cr + side * (halfLong + 0.15);
    const disc = oval(co, 15.1, 4.6, 1.9, 16).map(([po, y]): [number, number, number] => [r, y, po]);
    town.facet(side > 0 ? disc : disc.reverse(), PALE);
  }
}

function lake(town: Town) {
  const { r, o, radiusR, radiusO } = LAKE_WATAUGA;
  const ring = oval(r, o, radiusR + 1.6, radiusO + 1.6, 36);
  town.facet(oval(r, o, radiusR, radiusO, 36).map(([pr, po]): [number, number, number] => [pr, 0.1, po]), {
    tone: 0x2f7f86,
    kind: POND,
  });
  // Stone rim round the water, and a little fountain in the middle
  town.ribbon(
    [...ring, ring[0]].map(([pr, po]) => [pr, 0.02, po]),
    [...ring, ring[0]].map(([pr, po]) => [pr, 0.42, po]),
    STONE
  );
  town.round(r, o, 1.1, 1.1, 0.1, 0.9, STONE, { sides: 10 });
  town.beam([r, 0.9, o], [r, 3.1, o], 0.22, { tone: 0xbfe3ea, kind: POND, glow: 0.5 });
}

function bandshell(town: Town) {
  const [r, o] = [-518, 434];
  slab(town, r, o, 34, 20, 0.5, PATH);
  // Curved shell backdrop, opening northeast over the lawn
  const arc = Array.from({ length: 13 }, (_, i) => {
    const t = (i / 12 - 0.5) * Math.PI * 0.95;
    return [r - Math.cos(t) * 15, o - Math.sin(t) * 15] as [number, number];
  });
  town.ribbon(
    arc.map(([pr, po]) => [pr, 0.5, po]),
    arc.map(([pr, po]) => [pr, 9.5, po]),
    { tone: 0xe4dcc8, kind: SOLID, glow: 0.25 }
  );
  town.ribbon(
    arc.map(([pr, po]) => [pr, 9.5, po]),
    arc.map(([pr, po]) => [r + (pr - r) * 0.55, 11.5, o + (po - o) * 0.55]),
    { tone: 0x8a9a8c, kind: SOLID, glow: 0.15 }
  );
  town.taken.push([r - 8, o, 9, 13]);
  // Rows of benches facing it
  for (let row = 0; row < 4; row += 1) {
    for (let i = -2; i <= 2; i += 1) {
      town.box(r + 24 + row * 4.5, o + i * 7, 1.1, 5.4, 0.1, 0.62, { tone: 0x7a5a3c, kind: SOLID });
    }
  }
}

function sunkenGarden(town: Town) {
  const [r, o] = [-408, 436];
  slab(town, r, o, 52, 34, 0.14, LAWN_DARK);
  slab(town, r, o, 52, 3.4, 0.2, PATH);
  slab(town, r, o, 3.4, 34, 0.2, PATH);
  // Hedge walls and flower beds in the four quarters
  for (const dr of [-14, 14]) {
    for (const d0 of [-9, 9]) {
      town.box(r + dr, o + d0, 20, 1.1, 0.1, 1.0, { tone: 0x3f6b2c, kind: GREEN });
      town.box(r + dr, o + d0, 16, 7, 0.14, 0.4, { tone: 0xb85a7a, kind: GREEN, glow: 0.2 });
    }
  }
  const ring = oval(r, o, 4.4, 4.4, 20);
  town.facet(ring.map(([pr, po]): [number, number, number] => [pr, 0.34, po]), { tone: 0x2f7f86, kind: POND });
  town.round(r, o, 0.7, 0.7, 0.3, 1.5, STONE, { sides: 10 });
}

export function buildCentennialPark(town: Town) {
  const park = CENTENNIAL_PARK;
  const cr = (park.r0 + park.r1) / 2;
  const co = (park.o0 + park.o1) / 2;

  // The lawn, then the paths over it: east-west past the Parthenon and the
  // lake, north-south from West End Ave down to the garden, and the loop
  slab(town, cr, co, park.r1 - park.r0, park.o1 - park.o0, 0.06, LAWN);
  slab(town, cr, PARTHENON.o, park.r1 - park.r0 - 6, 7, 0.12, PATH);
  slab(town, -421, co, 6, park.o1 - park.o0 - 6, 0.12, PATH);
  slab(town, cr, park.o1 - 7, park.r1 - park.r0 - 10, 5, 0.12, PATH);
  slab(town, cr, park.o0 + 7, park.r1 - park.r0 - 10, 5, 0.12, PATH);
  slab(town, park.r0 + 7, co, 5, park.o1 - park.o0 - 10, 0.12, PATH);
  slab(town, park.r1 - 7, co, 5, park.o1 - park.o0 - 10, 0.12, PATH);
  // The apron in front of the east steps, where teleporting lands you
  slab(town, -420, PARTHENON.o, 14, 30, 0.14, PATH);

  parthenon(town);
  lake(town);
  bandshell(town);
  sunkenGarden(town);

  // Trees in rows along the paths and scattered on the lawns, kept off the
  // paths, the lake and the Parthenon by hand-picked spacing
  const tree = (r: number, o: number, tall: number) => {
    town.round(r, o, 0.32, 0.32, 0, tall * 0.42, { tone: 0x6b4a30, kind: SOLID }, { sides: 7 });
    town.round(r, o, tall * 0.34, tall * 0.34, tall * 0.38, tall * 0.78, { tone: 0x4d6b2c, kind: GREEN }, { sides: 8, a2: tall * 0.2, b2: tall * 0.2 });
    town.round(r, o, tall * 0.2, tall * 0.2, tall * 0.72, tall, { tone: 0x55702f, kind: GREEN }, { sides: 8, a2: tall * 0.05, b2: tall * 0.05 });
    town.taken.push([r, o, 0.55, 0.55]);
  };
  for (let i = 0; i < 9; i += 1) {
    const r = park.r0 + 18 + i * 19;
    if (Math.abs(r - PARTHENON.r) > 46) tree(r, PARTHENON.o - 34, 9 + (i % 3));
    if (Math.abs(r - LAKE_WATAUGA.r) > 30) tree(r, PARTHENON.o + 36, 8.5 + ((i + 1) % 3));
    tree(r, park.o1 - 18, 9.5);
    if (r < -470 || r > -380) tree(r, park.o0 + 17, 9);
  }
  for (const [r, o] of [[-530, 540], [-500, 565], [-440, 560], [-385, 565], [-385, 445], [-455, 425], [-535, 480], [-525, 395]] as const) {
    tree(r, o, 10);
  }

  // Lamps along the main path, lit after dark
  for (let i = 0; i < 8; i += 1) {
    const r = park.r0 + 16 + i * 22;
    for (const o of [PARTHENON.o - 5.2, PARTHENON.o + 5.2]) {
      if (Math.abs(r - PARTHENON.r) < 42 && Math.abs(o - PARTHENON.o) < 20) continue;
      town.box(r, o, 0.28, 0.28, 0, 4.4, { tone: 0x3c4448, kind: SOLID });
      town.box(r, o, 0.85, 0.85, 4.4, 4.95, { tone: 0xffd78a, kind: LIGHT, glow: 0.9 });
    }
  }

  // Sign posts at the east entrance (the boards themselves are canvas signs)
  for (const o of [PARTHENON.o - 7, PARTHENON.o + 7]) {
    town.box(park.r1 + 1.5, o, 0.4, 0.4, 0, 5.6, STONE);
  }

  town.grounds.push([cr, co, (park.r1 - park.r0) / 2 + 4, (park.o1 - park.o0) / 2 + 4]);
}
