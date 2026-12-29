/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * The civic landmarks Mike asked for, in city coordinates ([right, out]
 * metres from the front of the house). Pure numbers, no three.js, so
 * drive/walk physics, GPS, map and geometry share one site each.
 *
 * Real spots, warped onto the game's grid the way the Capitol and
 * Bicentennial Mall already are:
 * - Tennessee War Memorial, 301 6th Ave N on Legislative Plaza, just
 *   south of the Capitol hill (Mike said First Ave; the real building
 *   stands by the Capitol, so it sits there).
 * - Schermerhorn Symphony Center, 1 Symphony Place, south of Broadway
 *   between 3rd and 4th, east of Bridgestone Arena.
 * - Music City Center, 201 Rep. John Lewis Way S, the big convention
 *   center south of Broadway between Demonbreun and Korean Veterans.
 * - Nashville Municipal Auditorium, 417 4th Ave N, north downtown.
 * - Nashville Farmers' Market, 900 Rosa L. Parks Blvd, across the
 *   street west of Bicentennial Mall.
 */

export interface CivicSite {
  r: number;
  o: number;
  r0: number;
  r1: number;
  o0: number;
  o1: number;
}

export const WAR_MEMORIAL: CivicSite = { r: 579, o: 565, r0: 545, r1: 613, o0: 531, o1: 599 };
export const SYMPHONY_CENTER: CivicSite = { r: -78, o: 409, r0: -100, r1: -56, o0: 381, o1: 437 };
export const MUSIC_CITY_CENTER: CivicSite = { r: -201, o: 600, r0: -241, r1: -161, o0: 545, o1: 655 };
export const MUNICIPAL_AUDITORIUM: CivicSite = { r: 345, o: 409, r0: 315, r1: 375, o0: 379, o1: 439 };
export const FARMERS_MARKET: CivicSite = { r: 579, o: 799, r0: 545, r1: 613, o0: 765, o1: 833 };

export const CIVIC_SITES: CivicSite[] = [
  WAR_MEMORIAL,
  SYMPHONY_CENTER,
  MUSIC_CITY_CENTER,
  MUNICIPAL_AUDITORIUM,
  FARMERS_MARKET,
];

/** Plazas, steps and market aisles are for walking; buildings and stalls stay solid through the collider list */
export function inCivicGrounds(r: number, o: number, pad = 0): boolean {
  return CIVIC_SITES.some(
    (s) => r >= s.r0 - pad && r <= s.r1 + pad && o >= s.o0 - pad && o <= s.o1 + pad
  );
}

/**
 * How high the ground is on the War Memorial and Symphony steps, above
 * street level, or null off them. Treads climb to the portico floor so
 * Biggs walks up them instead of through them.
 */
export function civicGroundY(r: number, o: number): number | null {
  // War Memorial: four treads up the +out face (o 588..599) to the
  // portico floor at o 584..588, 2.4m up
  if (r >= 555 && r <= 603) {
    if (o >= 584 && o < 588) return 2.4;
    if (o >= 588 && o <= 599) {
      const tread = Math.min(3, Math.floor((o - 588) / 2.75));
      return 2.4 * (1 - (tread + 1) / 4);
    }
  }
  // Symphony Center: three treads up the +right face (r -64..-56) to
  // the entrance floor at r -68..-64, 1.8m up
  if (o >= 389 && o <= 429) {
    if (r >= -68 && r < -64) return 1.8;
    if (r >= -64 && r <= -56) {
      const tread = Math.min(2, Math.floor((r + 64) / 2.7));
      return 1.8 * (1 - (tread + 1) / 3);
    }
  }
  return null;
}
