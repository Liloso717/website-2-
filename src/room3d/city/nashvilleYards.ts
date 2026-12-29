/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { NASHVILLE_YARDS } from './nashvilleYardsData';
import { BANDS, GLASS, GREEN, LIGHT, NEON, SOLID, type Skin, type Town } from './town';

/**
 * Nashville Yards as Town geometry (one batched mesh, no new draw calls)
 * apart from the canvas signs in landmarks.ts: the two Amazon glass
 * towers, the Grand Hyatt, the Pinnacle tower and The Pinnacle venue over
 * a retail podium, with the plaza and lawn between them, street trees and
 * lamps, and the rail gulch cut along the west edge by 10th Ave. Tower
 * and podium footprints are solid (`taken` via their ground-level boxes);
 * the whole site is `grounds`, so filler buildings keep out. Walking the
 * plaza is handled in cityDrive; the streets round it stay drivable.
 */

const PLAZA: Skin = { tone: 0xcac0aa, kind: SOLID, glow: 0.14 };
const LAWN: Skin = { tone: 0x5d8a42, kind: GREEN };
const PODIUM: Skin = { tone: 0x8a7a68, bay: 3.2, floor: 4.2, glow: 0.3 };
const AMAZON_GLASS: Skin = { tone: 0x3d6a8c, kind: GLASS, bay: 3, floor: 3.6, glow: 0.55 };
const PINNACLE_GLASS: Skin = { tone: 0x2e6a72, kind: GLASS, bay: 2.8, floor: 3.6, glow: 0.6 };
const HYATT: Skin = { tone: 0xb8a888, kind: BANDS, bay: 3.4, floor: 3.4, glow: 0.5 };

/** A flat piece of ground as facets, so it never registers as a solid */
function slab(town: Town, r: number, o: number, w: number, d: number, y: number, skin: Skin) {
  const [r0, r1, o0, o1] = [r - w / 2, r + w / 2, o - d / 2, o + d / 2];
  town.facet([[r0, y, o0], [r1, y, o0], [r1, y, o1], [r0, y, o1]], skin);
  town.facet([[r0, 0, o0], [r1, 0, o0], [r1, y, o0], [r0, y, o0]], skin);
  town.facet([[r1, 0, o1], [r0, 0, o1], [r0, y, o1], [r1, y, o1]], skin);
  town.facet([[r0, 0, o1], [r0, 0, o0], [r0, y, o0], [r0, y, o1]], skin);
  town.facet([[r1, 0, o0], [r1, 0, o1], [r1, y, o1], [r1, y, o0]], skin);
}

export function buildNashvilleYards(town: Town) {
  const site = NASHVILLE_YARDS;
  const cr = (site.r0 + site.r1) / 2;
  const co = (site.o0 + site.o1) / 2;

  // Plaza deck over the whole site, lawn panels and the main walks
  slab(town, cr, co, site.r1 - site.r0, site.o1 - site.o0, 0.08, PLAZA);
  slab(town, -196, 540, 58, 44, 0.16, LAWN);
  slab(town, -196, 512, 70, 7, 0.18, PLAZA);
  slab(town, -196, 540, 7, 120, 0.18, PLAZA);
  slab(town, cr, site.o0 + 6, site.r1 - site.r0 - 8, 6, 0.14, PLAZA);

  // Retail podium frontage round the plaza, lit shopfronts at street level
  town.box(-196, 578, 96, 16, 0, 9, PODIUM);
  town.box(-196, 569.6, 96, 1.2, 0, 4.6, { tone: 0xffd78a, kind: NEON, glow: 0.7 });
  town.box(-262, 526, 14, 96, 0, 8, PODIUM);
  town.box(-254.6, 526, 1.2, 96, 0, 4.4, { tone: 0x9fd8e8, kind: NEON, glow: 0.6 });

  // The two Amazon towers, glass with lit crowns
  town.box(-240, 578, 34, 28, 0, 64, AMAZON_GLASS, { w2: 30, d2: 25 });
  town.box(-240, 578, 31, 26, 64, 66.4, { tone: 0xff9900, kind: LIGHT, glow: 0.85 });
  town.box(-242, 500, 30, 26, 0, 50, AMAZON_GLASS, { w2: 27, d2: 23 });
  town.box(-242, 500, 28, 24, 50, 52.2, { tone: 0xff9900, kind: LIGHT, glow: 0.8 });

  // Grand Hyatt, with its crown and porte-cochere over the plaza walk
  town.box(-162, 578, 38, 26, 0, 56, HYATT, { w2: 34, d2: 23 });
  town.box(-162, 578, 35, 24, 56, 59, { tone: 0xf4e2b8, kind: LIGHT, glow: 0.9 });
  town.box(-162, 560, 30, 10, 5.2, 6.4, { tone: 0x6a5a44, kind: SOLID, glow: 0.3 });

  // The Pinnacle tower, slender and tallest, with its lit spire
  town.box(-158, 498, 26, 26, 0, 72, PINNACLE_GLASS, { w2: 20, d2: 20 });
  town.box(-158, 498, 21, 21, 72, 74.6, { tone: 0xbfe8ea, kind: LIGHT, glow: 0.9 });
  town.box(-158, 498, 1.4, 1.4, 74.6, 84, { tone: 0xd8f2f2, kind: LIGHT, glow: 1 });

  // The Pinnacle venue at the south end: low, dark, neon band
  town.box(-208, 470, 52, 20, 0, 15, { tone: 0x2c3038, kind: BANDS, bay: 4, floor: 4.6, glow: 0.45 });
  town.box(-208, 459.6, 52, 1.2, 9.5, 12.5, { tone: 0x7a4ae8, kind: NEON, glow: 0.9 });
  town.box(-208, 470, 54, 22, 15, 16.4, { tone: 0x454c58, kind: SOLID, glow: 0.25 });

  // The rail gulch along the west edge: dark cut, twin tracks, a bridge walk
  slab(town, site.r0 + 4, co, 8, site.o1 - site.o0, 0.04, { tone: 0x3a3f3a, kind: SOLID });
  for (const dr of [2.2, 5.8]) {
    town.beam([site.r0 + dr, 0.22, site.o0 + 2], [site.r0 + dr, 0.22, site.o1 - 2], 0.3, {
      tone: 0x9aa2a8,
      kind: SOLID,
      glow: 0.4,
    });
  }
  slab(town, site.r0 + 4, 512, 16, 7, 0.3, PLAZA);

  // Street trees and lamps round the plaza and walks
  const tree = (r: number, o: number) => {
    town.round(r, o, 0.3, 0.3, 0, 3.4, { tone: 0x6b4a30, kind: SOLID }, { sides: 7 });
    town.round(r, o, 2.9, 2.9, 3.1, 6.4, { tone: 0x4d6b2c, kind: GREEN }, { sides: 8, a2: 1.7, b2: 1.7 });
    town.taken.push([r, o, 0.5, 0.5]);
  };
  for (let i = 0; i < 6; i += 1) {
    tree(-226 + i * 12, 506);
    tree(-226 + i * 12, 518);
    tree(-228, 478 + i * 17);
    tree(-164, 478 + i * 17);
  }
  for (let i = 0; i < 7; i += 1) {
    const r = -232 + i * 12;
    for (const o of [508.6, 515.4]) {
      town.box(r, o, 0.26, 0.26, 0, 4.6, { tone: 0x3c4448, kind: SOLID });
      town.box(r, o, 0.8, 0.8, 4.6, 5.1, { tone: 0xffd78a, kind: LIGHT, glow: 0.95 });
    }
  }
  // Benches on the lawn
  for (const [r, o] of [[-214, 532], [-178, 532], [-214, 552], [-178, 552]] as const) {
    town.box(r, o, 4.6, 1.1, 0.15, 0.7, { tone: 0x7a5a3c, kind: SOLID });
  }

  // Sign posts at the plaza entrance (the boards are canvas signs)
  for (const r of [-212, -180]) {
    town.box(r, site.o0 + 2, 0.45, 0.45, 0, 7.4, { tone: 0x3c4448, kind: SOLID });
  }

  town.grounds.push([cr, co, (site.r1 - site.r0) / 2 + 4, (site.o1 - site.o0) / 2 + 4]);
}
