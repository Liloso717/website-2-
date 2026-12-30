/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DOOR } from './buildBackyard';
import { BACK_WAY, CLOSET, DEEPER, FRONT_DOOR, GARAGE, HALL, HALL_DOORWAY, LANDING_DOORWAY, LANDING_WAY, LIBRARY } from './houseSize';

type Box = [x0: number, x1: number, z0: number, z1: number];

/** The solid walls, with their doorways left open. Glass isn't one: the camera can look in through it. */
const EVERYWHERE: Box[] = [
  [5.7, 6.3, -4.1, 8.2],
  // Round the garage
  [GARAGE.x0 - 0.3, GARAGE.x0, GARAGE.z0 - 0.3, GARAGE.z1 + 0.3],
  [GARAGE.x0 - 0.3, GARAGE.x1, GARAGE.z0 - 0.3, GARAGE.z0],
  [GARAGE.x0 - 0.3, GARAGE.x1, GARAGE.z1 - 0.1, GARAGE.z1 + 0.14],
];
const DOWNSTAIRS: Box[] = [
  ...EVERYWHERE,
  [-7.1, -6.6, -4.1, GARAGE.z0],
  [-7.9, DOOR.x0, -4.05, -3.55],
  [DOOR.x1, 7.3, -4.05, -3.55],
  [-0.8, -0.52, BACK_WAY.z1, HALL_DOORWAY.z0],
  [-0.8, -0.52, HALL_DOORWAY.z1, 1.85 + DEEPER],
  [-3.3, -0.52, HALL.z0 - 0.14, HALL.z0 + 0.02],
  [-3.33, -3.15, HALL.z0 - 0.1, HALL_DOORWAY.z0],
  [-3.33, -3.15, HALL_DOORWAY.z1, 1.3 + DEEPER],
  [-3.3, FRONT_DOOR.x - FRONT_DOOR.width / 2, FRONT_DOOR.z - 0.2, FRONT_DOOR.z + 0.08],
  [FRONT_DOOR.x + FRONT_DOOR.width / 2, -0.5, FRONT_DOOR.z - 0.2, FRONT_DOOR.z + 0.08],
];
const UPSTAIRS: Box[] = [
  ...EVERYWHERE,
  [-7.1, -6.6, -4.1, 1.1],
  [-7.9, 7.3, -4.05, -3.6],
  [-0.82, -0.55, LANDING_WAY.z1, LANDING_DOORWAY.z0],
  [-0.82, -0.55, LANDING_DOORWAY.z1, 1.6 + DEEPER],
  [-3.5, -3.4, -3.7, -2.96],
  [0.57, 1.78, -1.01, 4.01], // the one widened staircase fish tank, beside the rooftop steps
  [0.26, 0.76, 3.51, 4.02], // tank ceiling riser at the stair foot
  [5.24, 5.66, 1.66, 5.66], // tank frame carved round the live calendar and tour map on the right wall
  [5.24, 5.66, -3.66, -3.24], // 360 tank north-east corner vertical riser
  [-0.84, -0.52, 0.88, 3.06], // tank wall left of the roof stairs
  [-0.56, 0.62, 0.88, 3.06], // tank under the roof staircase
  [-3.72, -3.26, 4.64, 5.92], // museum wall aquarium
  [LIBRARY.x - LIBRARY.deep / 2, LIBRARY.x + LIBRARY.deep / 2, LIBRARY.z - LIBRARY.wide / 2, LIBRARY.z + LIBRARY.wide / 2],
  [CLOSET.x0 - 0.22, CLOSET.x0 + 0.22, CLOSET.z0, CLOSET.door.z0], // closet wall + tank frame beside its doorway
  [CLOSET.x0 - 0.22, CLOSET.x0 + 0.22, CLOSET.door.z1, CLOSET.z1],
  [CLOSET.x0, CLOSET.x1, CLOSET.z0 - 0.07, CLOSET.z0 + 0.07],
];

/** How far that way a ray gets before it's inside the box, or Infinity */
function into([x0, x1, z0, z1]: Box, x: number, z: number, dx: number, dz: number): number {
  let near = -Infinity;
  let far = Infinity;
  for (const [from, way, low, high] of [[x, dx, x0, x1], [z, dz, z0, z1]]) {
    if (Math.abs(way) < 1e-6) {
      if (from < low || from > high) return Infinity;
      continue;
    }
    const a = (low - from) / way;
    const b = (high - from) / way;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  // Behind it, past it, or it starts inside (he's leaning on the frame)
  return near > far || near <= 0 ? Infinity : near;
}

/**
 * How far back from (x, z) a camera can go, towards `angle`, before it's in a wall. `bounds` is as far as it may go at
 * all. Going through a doorway this only ever changes a little at a time, so the view doesn't jump from room to room.
 */
export function roomBehind(x: number, y: number, z: number, angle: number, wanted: number, bounds: Box | null): number {
  const dx = Math.sin(angle);
  const dz = Math.cos(angle);
  let reach = wanted;
  if (y < 6.9) (y > 3.5 ? UPSTAIRS : DOWNSTAIRS).forEach((box) => (reach = Math.min(reach, into(box, x, z, dx, dz) - 0.2)));
  if (bounds) {
    const [x0, x1, z0, z1] = bounds;
    if (dx) reach = Math.min(reach, ((dx > 0 ? x1 : x0) - x) / dx);
    if (dz) reach = Math.min(reach, ((dz > 0 ? z1 : z0) - z) / dz);
  }
  return Math.max(0.45, reach);
}
