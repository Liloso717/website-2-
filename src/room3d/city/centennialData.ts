/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Centennial Park, in city coordinates ([right, out] metres from the front
 * of the house). West of the downtown loop, east of I-440, south of the
 * I-40 West leg: West End Ave is the grid street along its north edge
 * (o 604, running east to Broadway at the arena corner) and 25th Ave S is
 * the avenue along its east edge (r -366). Pure numbers, no three.js, so
 * the drive/walk physics, GPS, map and geometry all read the same park.
 */

/** The park grounds: lawn, paths, lake and the Parthenon, no through streets */
export const CENTENNIAL_PARK = { r0: -548, r1: -372, o0: 382, o1: 592 };

/** The Parthenon: full-scale footprint (70m x 32m), long axis east-west */
export const PARTHENON = { r: -468, o: 502, halfLong: 35, halfWide: 16, podiumY: 1.35 };

/** Lake Watauga, east of the Parthenon the way it really sits */
export const LAKE_WATAUGA = { r: -395, o: 502, radiusR: 16, radiusO: 30 };

/** Where teleporting on foot lands: the path in front of the east steps */
export const CENTENNIAL_LANDING: [number, number] = [-421, 502];

/** Is this point on the park grounds? */
export function inCentennialPark(r: number, o: number, pad = 0): boolean {
  return (
    r >= CENTENNIAL_PARK.r0 - pad &&
    r <= CENTENNIAL_PARK.r1 + pad &&
    o >= CENTENNIAL_PARK.o0 - pad &&
    o <= CENTENNIAL_PARK.o1 + pad
  );
}

/** Is this point in Lake Watauga (with a margin so the edge stops you)? */
export function inLakeWatauga(r: number, o: number, pad = 0): boolean {
  const dr = (r - LAKE_WATAUGA.r) / (LAKE_WATAUGA.radiusR + pad);
  const d0 = (o - LAKE_WATAUGA.o) / (LAKE_WATAUGA.radiusO + pad);
  return dr * dr + d0 * d0 < 1;
}

/**
 * How high the ground is on the Parthenon steps and podium, above street
 * level, or null off them. East and west steps climb in three treads to the
 * podium; the podium itself is walkable between the columns, up to the
 * cella walls (which are solid footprints in the geometry).
 */
export function parthenonGroundY(r: number, o: number): number | null {
  const { r: cr, o: co, halfLong, halfWide, podiumY } = PARTHENON;
  if (Math.abs(o - co) > halfWide + 2) return null;
  const along = Math.abs(r - cr);
  if (along <= halfLong) return podiumY;
  // Three treads past each end, each about 2.7m deep
  const past = along - halfLong;
  if (past > 8.1) return null;
  const tread = Math.floor(past / 2.7); // 0 nearest the podium
  return podiumY * (1 - (tread + 1) / 4);
}
