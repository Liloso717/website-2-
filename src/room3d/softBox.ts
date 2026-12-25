/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

/**
 * A box with rounded edges that catch the light. Drop-in for BoxGeometry: same size,
 * same six faces for textures and materials.
 */
export function softBox(
  width: number,
  height: number,
  depth: number,
  radius = Math.min(Math.min(width, height, depth) * 0.3, 0.05),
  steps = 2
): THREE.BufferGeometry {
  const r = Math.min(radius, Math.min(width, height, depth) / 2 - 0.0005);
  if (r <= 0.0005) return new THREE.BoxGeometry(width, height, depth);

  const seg = steps * 2 + 1;
  const geo = new THREE.BoxGeometry(1, 1, 1, seg, seg, seg);
  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const uv = geo.getAttribute('uv');
  const perFace = (seg + 1) * (seg + 1);
  const half = 0.5 / seg;
  const n = new THREE.Vector3();
  const pull = (v: number) => v - Math.sign(v) * half;

  for (let i = 0; i < pos.count; i++) {
    const sx = Math.sign(pos.getX(i));
    const sy = Math.sign(pos.getY(i));
    const sz = Math.sign(pos.getZ(i));
    n.set(pull(pos.getX(i)), pull(pos.getY(i)), pull(pos.getZ(i))).normalize();
    const x = sx * (width / 2 - r) + n.x * r;
    const y = sy * (height / 2 - r) + n.y * r;
    const z = sz * (depth / 2 - r) + n.z * r;
    pos.setXYZ(i, x, y, z);
    nor.setXYZ(i, n.x, n.y, n.z);

    // Faces come in the order right, left, top, bottom, front, back
    const a = x / width;
    const b = y / height;
    const c = z / depth;
    const face = Math.floor(i / perFace);
    if (face === 0) uv.setXY(i, 0.5 - c, 0.5 + b);
    else if (face === 1) uv.setXY(i, 0.5 + c, 0.5 + b);
    else if (face === 2) uv.setXY(i, 0.5 + a, 0.5 - c);
    else if (face === 3) uv.setXY(i, 0.5 + a, 0.5 + c);
    else if (face === 4) uv.setXY(i, 0.5 + a, 0.5 + b);
    else uv.setXY(i, 0.5 - a, 0.5 + b);
  }
  return geo;
}
