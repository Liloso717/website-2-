/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Nashville Yards, in city coordinates ([right, out] metres from the front
 * of the house): the west edge of downtown between the arena/Broadway
 * corner and the downtown loop, with 10th Ave and the rail gulch along its
 * west side and Church/West End along the north (o 604). Pure numbers, no
 * three.js, so drive/walk physics, GPS, map and geometry share one site.
 * The Music City Loop sites elsewhere in the city are untouched by this.
 */

/** The development grounds: towers, podium, plaza — no through streets */
export const NASHVILLE_YARDS = { r0: -280, r1: -140, o0: 456, o1: 596 };

/** Where teleporting on foot lands: the plaza, facing the towers and sign */
export const NASHVILLE_YARDS_LANDING: [number, number] = [-196, 512];

export function inNashvilleYards(r: number, o: number, pad = 0): boolean {
  return (
    r >= NASHVILLE_YARDS.r0 - pad &&
    r <= NASHVILLE_YARDS.r1 + pad &&
    o >= NASHVILLE_YARDS.o0 - pad &&
    o <= NASHVILLE_YARDS.o1 + pad
  );
}
