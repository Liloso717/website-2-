/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * The Gulch, in city coordinates ([right, out] metres from the front of
 * the house): the neighborhood southwest of downtown/Broadway, inside the
 * downtown loop. Broadway is the grid street at r -6 (its north edge),
 * Demonbreun St crosses it at r -84, 11th Ave S is o 760 and 12th Ave S
 * is o 838, with the CSX rail cut between them. Pure numbers, no
 * three.js, so drive/walk physics, GPS, map and geometry share one site.
 * Streets stay on the drivable grid; blocks between them are buildings,
 * restaurants and the wings-mural wall.
 */

/** District bounds: Broadway (r -6) to south of Demonbreun, 10th to 13th */
export const THE_GULCH = { r0: -240, r1: -6, o0: 682, o1: 916 };

/** Demonbreun St and the avenues, on the street grid */
export const GULCH_STREETS = { demonbreun: -84, eleventh: 760, twelfth: 838 };

/** The rail cut between 11th and 12th, running north-south (along r) */
export const GULCH_RAIL_O = 806;

/** WhatLiftsYou wings mural wall, facing 11th Ave S */
export const GULCH_WINGS = { r: -123, o: 788 };

export function inTheGulch(r: number, o: number, pad = 0): boolean {
  return (
    r >= THE_GULCH.r0 - pad &&
    r <= THE_GULCH.r1 + pad &&
    o >= THE_GULCH.o0 - pad &&
    o <= THE_GULCH.o1 + pad
  );
}
