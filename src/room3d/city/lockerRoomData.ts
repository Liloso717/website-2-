/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * The Locker Room Sports Bar & Lounge, 2203 Buchanan St, in city
 * coordinates ([right, out] metres from the front of the house).
 * Buchanan Street is the grid street three blocks north of Jefferson
 * (r 1242, running out/west the way Jefferson does); the club sits on
 * its north side in the block east of the interstate deck (o 1228),
 * west of Fisk and on the way to Tennessee State — the same relative
 * spot the real 2203 Buchanan holds in North Nashville. Pure numbers,
 * no three.js, so drive/walk physics, GPS, map and geometry share
 * one site.
 */

/** Buchanan Street's centreline */
export const BUCHANAN_R = 1242;

/** The club grounds: building, parking lot and sidewalk apron */
export const LOCKER_ROOM = { r0: 1249, r1: 1312, o0: 1176, o1: 1212 };

/** The building itself, fronting Buchanan (its -r face is the front) */
export const LOCKER_ROOM_BUILDING = { r: 1291, o: 1194, halfR: 13, halfO: 16 };

/** Where teleporting on foot lands: the parking-lot aisle, facing the entrance and sign */
export const LOCKER_ROOM_LANDING: [number, number] = [1265, 1194];

/** Where a teleported car lands: on Buchanan Street in front of the club */
export const LOCKER_ROOM_STREET: [number, number] = [BUCHANAN_R, 1194];

export function inLockerRoom(r: number, o: number, pad = 0): boolean {
  return (
    r >= LOCKER_ROOM.r0 - pad &&
    r <= LOCKER_ROOM.r1 + pad &&
    o >= LOCKER_ROOM.o0 - pad &&
    o <= LOCKER_ROOM.o1 + pad
  );
}
