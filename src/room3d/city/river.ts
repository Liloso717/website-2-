/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

/**
 * Nashville is laid out the way you'd point at it from the front of the house, which stands on the East Bank and looks
 * over the Cumberland at downtown: how many metres to the right, and how many out. Heights are from the street.
 */
export type Spot = [right: number, out: number];

/** The middle of the river, from downstream on the right to upstream on the left */
const LINE: Spot[] = [
  [2350, 1880],
  [1500, 1150],
  [900, 640],
  [560, 330],
  [330, 190],
  [130, 128],
  [-60, 122],
  [-210, 95],
  [-340, 20],
  [-480, -70],
  [-700, -110],
  [-1000, -20],
  [-1500, 200],
  [-2350, 640],
];
export const RIVER_HALF = 65;
/** The river's surface, from the street */
export const WATER = -9;

const STEPS = 78;
export const RIVER_LINE: Spot[] = new THREE.CatmullRomCurve3(
  LINE.map(([r, o]) => new THREE.Vector3(r, 0, o)),
  false,
  'centripetal'
)
  .getPoints(STEPS)
  .map((p: THREE.Vector3) => [p.x, p.z] as Spot);

/** How far it is to the water's edge, less than nothing out on the river, and which bank that is */
export function river(right: number, out: number): { shore: number; downtown: boolean } {
  let least = Infinity;
  let side = 0;
  for (let i = 1; i < RIVER_LINE.length; i += 1) {
    const [ar, ao] = RIVER_LINE[i - 1];
    const dr = RIVER_LINE[i][0] - ar;
    const d0 = RIVER_LINE[i][1] - ao;
    const t = Math.min(1, Math.max(0, ((right - ar) * dr + (out - ao) * d0) / (dr * dr + d0 * d0)));
    const [er, eo] = [right - ar - dr * t, out - ao - d0 * t];
    const far = er * er + eo * eo;
    if (far < least) {
      least = far;
      side = er * d0 - eo * dr;
    }
  }
  return { shore: Math.sqrt(least) - RIVER_HALF, downtown: side > 0 };
}

/** The middle of the river as far along as `right` is, and which way is straight across to downtown */
export function crossing(right: number): { at: Spot; across: Spot; along: Spot } {
  const i = Math.max(1, RIVER_LINE.findIndex(([r]) => r <= right));
  const [ar, ao] = RIVER_LINE[i - 1];
  const [br, bo] = RIVER_LINE[i];
  const t = (right - ar) / (br - ar);
  const long = Math.hypot(br - ar, bo - ao);
  const along: Spot = [(br - ar) / long, (bo - ao) / long];
  return { at: [right, ao + (bo - ao) * t], across: [along[1], -along[0]], along };
}

/** Both edges of the river, `inset` metres in from the water's edge */
export function bank(downtown: boolean, inset: number): Spot[] {
  const side = downtown ? 1 : -1;
  return RIVER_LINE.map(([r, o], i) => {
    const [ar, ao] = RIVER_LINE[Math.max(0, i - 1)];
    const [br, bo] = RIVER_LINE[Math.min(RIVER_LINE.length - 1, i + 1)];
    const long = Math.hypot(br - ar, bo - ao);
    const away = side * (RIVER_HALF - inset);
    return [r + ((bo - ao) / long) * away, o - ((br - ar) / long) * away];
  });
}

/** Jefferson Street runs straight up from its bridge as well, a lot further to the right, past Fisk to Tennessee State */
export const JEFFERSON = 1008;

/** Broadway runs straight up from the river, so you look right down the middle of it */
export const BROADWAY = { right: -6, half: 12, from: 256, to: 640 };
