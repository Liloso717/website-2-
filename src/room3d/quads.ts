/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

export interface Quad {
  width: number;
  height: number;
  /** Where its middle goes */
  at: THREE.Matrix4;
  /** Which part of the picture it shows: left, top, right, bottom, from 0 to 1. The whole picture by default. */
  crop?: [number, number, number, number];
}

/** Many flat pictures that share one material, as a single thing to draw. */
export function quads(material: THREE.Material, list: Quad[]): THREE.Mesh {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const v = new THREE.Vector3();
  const turn = new THREE.Matrix3();
  list.forEach(({ width: w, height: h, at, crop: [l, t, r, b] = [0, 0, 1, 1] }, i) => {
    turn.getNormalMatrix(at);
    (
      [
        [-w / 2, h / 2, l, t],
        [w / 2, h / 2, r, t],
        [w / 2, -h / 2, r, b],
        [-w / 2, -h / 2, l, b],
      ] as const
    ).forEach(([x, y, u, s]) => {
      v.set(x, y, 0).applyMatrix4(at);
      position.push(v.x, v.y, v.z);
      v.set(0, 0, 1).applyMatrix3(turn).normalize();
      normal.push(v.x, v.y, v.z);
      uv.push(u, 1 - s);
    });
    const n = i * 4;
    index.push(n, n + 3, n + 2, n, n + 2, n + 1);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  const mesh = new THREE.Mesh(geo, material);
  mesh.userData.pictures = true;
  return mesh;
}

/** Crop for cell `i` of a picture split into a grid */
export function gridCrop(i: number, cols: number, rows: number): [number, number, number, number] {
  const c = i % cols;
  const r = Math.floor(i / cols);
  return [c / cols, r / rows, (c + 1) / cols, (r + 1) / rows];
}
