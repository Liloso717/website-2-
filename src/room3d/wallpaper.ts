/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { BACK_WAY, BACK_WINDOWS, DEEPER, HALL, HALL_DOORWAY, LANDING_DOORWAY, LANDING_WAY, wallPieces, type Opening } from './houseSize';
import { createEpoxyTigerWall } from './marble';

/** How big one repeat of the tiger print is on the wall, in metres (the material samples it the same way) */
const REPEAT = { wide: 1.72, high: 1.815 };
/** How far off the wall the paper is, so the two never fight over which one's in front */
const OFF = 0.004;

/** A wall's face: `x` for one that looks left or right, `z` for one that looks to the front or the back */
interface Face {
  axis: 'x' | 'z';
  at: number;
  /** Which way it looks along that axis */
  looks: 1 | -1;
  /** Along the wall, and up it */
  area: Opening;
  gaps?: Opening[];
  /** The wall under it stays up in the Walls cut-away, so its paper does too */
  stays?: boolean;
}

const doorway = (z0: number, z1: number, y0: number, y1: number): Opening => ({ x0: z0, x1: z1, y0, y1 });

const FACES: Face[] = [
  // The shop: the long wall by the stairs, and the back wall
  {
    axis: 'x',
    at: -0.55,
    looks: 1,
    area: { x0: -3.64, x1: 1.36 + DEEPER, y0: 0.06, y1: 3.2 },
    gaps: [doorway(HALL_DOORWAY.z0, HALL_DOORWAY.z1, 0, HALL_DOORWAY.top), doorway(-3.7, BACK_WAY.z1, 0, 2.35)],
  },
  // The entry hall, behind the round mirror. That wall is part of the hall, not the shell, so it stays in the cut-away
  { axis: 'z', at: HALL.z0 + 0.005, looks: 1, area: { x0: HALL.x0, x1: HALL.x1, y0: 0.06, y1: 3.15 }, stays: true },
  // Upstairs: the wall with the calendar and the tour map on it, and the back wall
  {
    axis: 'x',
    at: -0.56,
    looks: 1,
    area: { x0: -3.63, x1: 1.0 + DEEPER, y0: 3.6, y1: 6.605 },
    gaps: [doorway(LANDING_DOORWAY.z0, LANDING_DOORWAY.z1, 3, 5.885), doorway(-3.7, LANDING_WAY.z1, 3, 5.745), doorway(0.15, 2.95, 3.75, 6.4), doorway(2.95, 3.1, 3.6, 4.0), doorway(5.0, 5.35, 3.6, 5.45), doorway(5.35, 7.0, 5.05, 6.4)], // both doorways + both connected tanks and their bottom leg: no paper over glass
  },
  { axis: 'z', at: -3.63, looks: 1, area: { x0: -0.56, x1: 5.6, y0: 3.6, y1: 6.605 }, gaps: [BACK_WINDOWS.landing] },
];

/**
 * Your stripes on the walls of the shop, the entry hall and the loft, the same size all through the house.
 * `shell` goes with the walls in the cut-away; `hall` is on a wall that stays, so it stays with it.
 */
export function buildWallpaper(): { shell: THREE.Mesh; hall: THREE.Mesh } {
  // The museum floor's see-through epoxy pour, tiger print kept over it
  const paper = createEpoxyTigerWall();

  const hang = (faces: Face[]) => {
    const position: number[] = [];
    const normal: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    faces.forEach(({ axis, at, looks, area, gaps = [] }) => {
      const out = at + looks * OFF;
      wallPieces(area, gaps).forEach(({ x0, x1, y0, y1 }) => {
        const first = position.length / 3;
        // Left to right as you look at it
        const [from, to] = (axis === 'z') === (looks === 1) ? [x0, x1] : [x1, x0];
        [
          [from, y0],
          [to, y0],
          [to, y1],
          [from, y1],
        ].forEach(([along, y]) => {
          position.push(...(axis === 'x' ? [out, y, along] : [along, y, out]));
          normal.push(...(axis === 'x' ? [looks, 0, 0] : [0, 0, looks]));
          const across = (axis === 'z') === (looks === 1) ? along : -along;
          uv.push(across / REPEAT.wide, y / REPEAT.high);
        });
        index.push(first, first + 1, first + 2, first, first + 2, first + 3);
      });
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    const mesh = new THREE.Mesh(geo, paper);
    mesh.receiveShadow = true;
    // After the window glass, so the tint layers the right way round
    mesh.renderOrder = 1;
    mesh.raycast = () => {}; // taps go through to the wall
    return mesh;
  };

  return { shell: hang(FACES.filter((face) => !face.stays)), hall: hang(FACES.filter((face) => face.stays)) };
}
