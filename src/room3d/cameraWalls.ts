/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DOOR } from './buildBackyard';
import { DELIVERY_DOOR, LOGISTICS, LOGISTICS_DOOR } from './buildLogistics';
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
  [DOOR.x1, LOGISTICS_DOOR.x0, -4.05, -3.55], // back wall, logistics doorway open
  [LOGISTICS_DOOR.x1, 7.3, -4.05, -3.55],
  [LOGISTICS.x0 - 0.12, LOGISTICS.x0, LOGISTICS.z0, LOGISTICS.z1], // logistics west wall
  [LOGISTICS.x1, LOGISTICS.x1 + 0.12, LOGISTICS.z0, LOGISTICS.z1], // logistics east wall
  [LOGISTICS.x0, DELIVERY_DOOR.x0, LOGISTICS.z0 - 0.12, LOGISTICS.z0], // logistics south, delivery door open
  [DELIVERY_DOOR.x1, LOGISTICS.x1, LOGISTICS.z0 - 0.12, LOGISTICS.z0],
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
  [5.58, 5.78, 1.66, 5.66], // clean wall behind live calendar and tour map (no tank round them)
  [0.68, 1.1, 0.9, 3.55], // aquarium east surround + arch tank tunnel east leg + entrance pillar + pillar tank north leg beside roof flight
  [0.68, 1.1, 4.55, 4.96], // pillar tank south leg — curved arch tank over the museum doorway between the legs, camera passes through the arch with Biggs
  // The one big tank fills the divider wall above; pillar tank leg solids are the two boxes above.
  [LIBRARY.x - LIBRARY.deep / 2, LIBRARY.x + LIBRARY.deep / 2, LIBRARY.z - LIBRARY.wide / 2, LIBRARY.z + LIBRARY.wide / 2],
  [CLOSET.x0 - 0.22, CLOSET.x0 + 0.22, CLOSET.z0, CLOSET.door.z0], // closet wall beside its doorway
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
