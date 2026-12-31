/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GULCH_RAIL_O, GULCH_STREETS, GULCH_WINGS, THE_GULCH } from './gulchData';
import { BANDS, GLASS, GREEN, LIGHT, NEON, PUNCHED, SOLID, type Skin, type Town } from './town';

/**
 * The Gulch as Town geometry (one batched mesh, no new draw calls apart
 * from the canvas signs in landmarks.ts): glass residential high-rises
 * over retail podiums along 12th Ave S and Demonbreun, the restaurant
 * and bar row on 11th Ave S, the WhatLiftsYou wings mural wall, and the
 * CSX rail cut between 11th and 12th with the Demonbreun bridge over it.
 * Blocks sit between the drivable grid streets (Broadway r -6,
 * Demonbreun r -84, 11th o 760, 12th o 838), so every street round and
 * through the district stays drivable and walkable, and traffic on the
 * grid runs through it. Tower and podium footprints are solid (`taken`
 * via their ground-level boxes); each block is `grounds`, so filler
 * buildings keep out. Landmark-radius drawing keeps the whole district
 * in the always-drawn Town mesh, detailed up close, phone-light.
 */

const PLAZA: Skin = { tone: 0xb8ac96, kind: SOLID, glow: 0.14 };
const BRICK: Skin = { tone: 0x8a5a44, kind: PUNCHED, bay: 3.2, floor: 4 };
const PODIUM: Skin = { tone: 0x6a5f52, kind: BANDS, bay: 3.4, floor: 4.4, glow: 0.35 };
const GLASS_A: Skin = { tone: 0x4a7d9c, kind: GLASS, bay: 3, floor: 3.6, glow: 0.6 };
const GLASS_B: Skin = { tone: 0x5f93a8, kind: GLASS, bay: 2.8, floor: 3.6, glow: 0.65 };
const GLASS_C: Skin = { tone: 0x3d6a7a, kind: GLASS, bay: 3.2, floor: 3.8, glow: 0.55 };
const STONE: Skin = { tone: 0xcabfa8, kind: BANDS, bay: 3.4, floor: 3.8, glow: 0.45 };

/** A flat piece of ground as facets, so it never registers as a solid */
function slab(town: Town, r: number, o: number, w: number, d: number, y: number, skin: Skin) {
  const [r0, r1, o0, o1] = [r - w / 2, r + w / 2, o - d / 2, o + d / 2];
  town.facet([[r0, y, o0], [r1, y, o0], [r1, y, o1], [r0, y, o1]], skin);
  town.facet([[r0, 0, o0], [r1, 0, o0], [r1, y, o0], [r0, y, o0]], skin);
  town.facet([[r1, 0, o1], [r0, 0, o1], [r0, y, o1], [r1, y, o1]], skin);
  town.facet([[r0, 0, o1], [r0, 0, o0], [r0, y, o0], [r0, y, o1]], skin);
  town.facet([[r1, 0, o0], [r1, 0, o1], [r1, y, o1], [r1, y, o0]], skin);
}

/** Glass residential tower over a retail podium, lit crown on top */
function tower(
  town: Town,
  r: number,
  o: number,
  w: number,
  d: number,
  h: number,
  skin: Skin,
  crown: number
) {
  town.box(r, o, w + 10, d + 10, 0, 9, PODIUM);
  town.box(r, o, w + 11, d + 11, 9, 9.8, { tone: 0x4a4238, kind: SOLID, glow: 0.25 });
  // Lit shopfronts round the podium base
  town.box(r, o - d / 2 - 5.4, w + 8, 1, 0, 4.4, { tone: 0xffd78a, kind: NEON, glow: 0.7 });
  town.box(r, o + d / 2 + 5.4, w + 8, 1, 0, 4.4, { tone: 0x9fd8e8, kind: NEON, glow: 0.6 });
  town.box(r, o, w, d, 9, h, skin, { w2: w - 4, d2: d - 4, cut: 3 });
  // Balcony bands up the tower, crown and rooftop plant
  for (let y = 24; y < h - 6; y += 18) {
    town.box(r, o, w + 1.2, d + 1.2, y, y + 0.8, { tone: 0xd8dee2, kind: SOLID, glow: 0.35 });
  }
  town.box(r, o, w - 2, d - 2, h, h + 2.4, { tone: crown, kind: LIGHT, glow: 0.9 });
  town.box(r, o, w * 0.4, d * 0.4, h + 2.4, h + 5, { tone: 0x555c60, kind: SOLID, glow: 0.2 });
}

export function buildTheGulch(town: Town) {
  const site = THE_GULCH;
  const { demonbreun, eleventh, twelfth } = GULCH_STREETS;

  // Sidewalk slabs on every block, so the district reads paved between
  // the grid streets and filler keeps out of the whole neighborhood
  for (const br of [-45, -123, -201]) {
    for (const bo of [721, 877]) {
      slab(town, br, bo, 60, 60, 0.07, PLAZA);
      town.grounds.push([br, bo, 34, 34]);
    }
  }
  // The 11th-to-12th blocks carry the rail cut, so their slabs split
  for (const br of [-45, -123, -201]) {
    slab(town, br, 782, 60, 26, 0.07, PLAZA);
    slab(town, br, 830, 60, 8, 0.07, PLAZA);
    town.grounds.push([br, 799, 34, 34]);
  }

  // Glass residential high-rises: 12th Ave S row west of the tracks,
  // Demonbreun corner towers, and the south Gulch slabs
  tower(town, -45, 877, 34, 30, 118, GLASS_A, 0xbfe0ee); // Twelve Twelve end of 12th
  tower(town, -123, 877, 32, 28, 96, GLASS_B, 0xffd78a); // Icon-style slab
  tower(town, -201, 877, 36, 30, 84, GLASS_C, 0x9fd8e8);
  tower(town, -45, 721, 30, 28, 88, GLASS_B, 0xf4e2b8); // Demonbreun hotel corner
  tower(town, -201, 721, 34, 28, 72, STONE, 0xd8f2f2);
  tower(town, -45, 799, 26, 20, 64, GLASS_C, 0xffc98a); // between 11th and the tracks

  // Mid-rise brick and stone blocks filling the rest of the grid
  town.box(-123, 721, 44, 40, 0, 34, BRICK);
  town.box(-123, 721, 46, 42, 34, 35.4, { tone: 0x4a4238, kind: SOLID, glow: 0.25 });
  town.box(-201, 799, 40, 24, 0, 28, STONE);
  town.box(-201, 799, 42, 26, 28, 29.2, { tone: 0x555c60, kind: SOLID, glow: 0.25 });

  // Restaurant and bar row along 11th Ave S: low brick frontage, neon
  // bands, awnings and patio umbrellas facing the street (o 760)
  const rowTones = [0xff5a3c, 0xffb03a, 0x3cd6c8, 0xff3c8a, 0x8aff3c, 0x3c8aff];
  for (let i = 0; i < 6; i += 1) {
    const r = -218 + i * 34;
    if (Math.abs(r - demonbreun) < 20) continue; // keep Demonbreun clear
    town.box(r, 776, 28, 16, 0, 11, BRICK);
    town.box(r, 767.6, 26, 1, 7.6, 10.2, { tone: rowTones[i], kind: NEON, glow: 0.95 });
    town.box(r, 767.4, 24, 1, 0, 4.6, { tone: 0xffd9a0, kind: LIGHT, glow: 0.85 });
    // Awning sloping out over the sidewalk
    town.facet(
      [[r - 12, 5.6, 768], [r + 12, 5.6, 768], [r + 12, 4.4, 763.5], [r - 12, 4.4, 763.5]],
      { tone: rowTones[i], kind: SOLID, glow: 0.4 }
    );
    // Patio tables with umbrellas on the sidewalk
    for (const dr of [-7, 0, 7]) {
      town.round(r + dr, 765.5, 0.18, 0.18, 0, 2.4, { tone: 0x3c4448, kind: SOLID }, { sides: 6 });
      town.round(r + dr, 765.5, 2.1, 2.1, 2.4, 3.1, { tone: 0xf4f0e6, kind: SOLID, glow: 0.3 }, { sides: 8, a2: 0.3, b2: 0.3 });
    }
  }

  // WhatLiftsYou wings mural: brick wall facing 11th Ave S with the big
  // white wings painted on it, photo spot on the sidewalk in front
  const { r: wr, o: wo } = GULCH_WINGS;
  town.box(wr, wo, 34, 3, 0, 15, { tone: 0x7a4a38, kind: PUNCHED, bay: 3.4, floor: 4.6 });
  town.box(wr, wo, 35, 3.8, 15, 15.8, { tone: 0x4a3428, kind: SOLID, glow: 0.25 });
  const wing: Skin = { tone: 0xf6f2ea, kind: SOLID, glow: 0.55 };
  for (const side of [-1, 1]) {
    // Three feather sweeps fanning out from the middle of the wall
    for (let f = 0; f < 3; f += 1) {
      const lift = 11.5 - f * 2.6;
      const reach = 14.5 - f * 2.2;
      town.facet(
        [
          [wr + side * 1.2, 4.6 + f * 0.7, wo - 1.7],
          [wr + side * reach, lift, wo - 1.7],
          [wr + side * (reach - 2.4), lift - 2.1, wo - 1.7],
          [wr + side * 2.2, 3.4 + f * 0.7, wo - 1.7],
        ],
        wing
      );
    }
  }
  slab(town, wr, wo - 6, 30, 8, 0.16, PLAZA);

  // The CSX rail cut between 11th and 12th: dark ballast trench, twin
  // tracks running north-south, fences along both edges
  slab(town, (site.r0 + site.r1) / 2, GULCH_RAIL_O, site.r1 - site.r0, 11, 0.04, {
    tone: 0x35322e,
    kind: SOLID,
  });
  for (const doff of [-2.6, 2.6]) {
    for (const rail of [-0.75, 0.75]) {
      town.beam(
        [site.r0 + 2, 0.24, GULCH_RAIL_O + doff + rail],
        [site.r1 - 2, 0.24, GULCH_RAIL_O + doff + rail],
        0.28,
        { tone: 0xaab2b8, kind: SOLID, glow: 0.45 }
      );
    }
    // Sleepers under each track
    for (let r = site.r0 + 6; r < site.r1 - 4; r += 6) {
      town.box(r, GULCH_RAIL_O + doff, 1.4, 3.4, 0.02, 0.16, { tone: 0x4a3a2c, kind: SOLID });
    }
  }
  for (const edge of [-5.8, 5.8]) {
    town.box((site.r0 + site.r1) / 2, GULCH_RAIL_O + edge, site.r1 - site.r0, 0.3, 0, 1.6, {
      tone: 0x2e3438,
      kind: SOLID,
      glow: 0.2,
    });
  }

  // Demonbreun bridge over the rail cut: deck, parapets and lamps, the
  // street itself stays on the drivable grid underneath the deck slab
  slab(town, demonbreun, GULCH_RAIL_O, 17, 30, 0.5, { tone: 0x8f8a80, kind: SOLID, glow: 0.2 });
  for (const side of [-1, 1]) {
    town.box(demonbreun + side * 8.2, GULCH_RAIL_O, 0.7, 30, 0.5, 1.9, {
      tone: 0x6a655c,
      kind: SOLID,
      glow: 0.3,
    });
    town.box(demonbreun + side * 8.2, GULCH_RAIL_O, 0.9, 30, 1.9, 2.2, {
      tone: 0xffd78a,
      kind: LIGHT,
      glow: 0.8,
    });
  }
  // Broadway bridge parapets where it crosses the tracks too
  for (const side of [-1, 1]) {
    town.box(-6 + side * 8.2, GULCH_RAIL_O, 0.7, 30, 0, 1.7, {
      tone: 0x6a655c,
      kind: SOLID,
      glow: 0.3,
    });
  }

  // Street trees and lamps along 12th Ave S and Demonbreun
  const tree = (r: number, o: number) => {
    town.round(r, o, 0.3, 0.3, 0, 3.4, { tone: 0x6b4a30, kind: SOLID }, { sides: 7 });
    town.round(r, o, 2.7, 2.7, 3.1, 6.2, { tone: 0x4d7a34, kind: GREEN }, { sides: 8, a2: 1.6, b2: 1.6 });
    town.taken.push([r, o, 0.5, 0.5]);
  };
  for (let r = -222; r <= -24; r += 24) {
    if (Math.abs(r - demonbreun) > 14) tree(r, twelfth - 10.5);
    tree(r, eleventh - 10.5);
  }
  for (let o = 700; o <= 900; o += 25) {
    if (Math.abs(o - GULCH_RAIL_O) < 12) continue;
    town.box(demonbreun - 10.5, o, 0.26, 0.26, 0, 4.8, { tone: 0x3c4448, kind: SOLID });
    town.box(demonbreun - 10.5, o, 0.8, 0.8, 4.8, 5.3, { tone: 0xffd78a, kind: LIGHT, glow: 0.95 });
  }

  // Sign posts at the Demonbreun/12th corner (boards are canvas signs)
  for (const r of [demonbreun - 13, demonbreun + 13]) {
    town.box(r, twelfth - 11, 0.45, 0.45, 0, 7.6, { tone: 0x3c4448, kind: SOLID });
  }
}
