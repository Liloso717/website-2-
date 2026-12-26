/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

/** Meshes on this layer aren't drawn, but can still be tapped. */
export const TAP_ONLY_LAYER = 1;

/**
 * Joins everything under `root` that never moves into one mesh per material, so the phone gets a
 * few big things to draw instead of hundreds of small ones. The originals stay for tapping and
 * measuring, on a layer the camera skips. Leave out anything that moves, hides or changes shape.
 */
export function batchStatic(root: THREE.Object3D, moving: Iterable<THREE.Object3D | null | undefined> = []) {
  const skip = new Set(moving);
  const batches = new Map<string, any[]>();
  root.updateWorldMatrix(true, true);

  const collect = (obj: any) => {
    if (skip.has(obj) || !obj.visible) return;
    const mat = obj.material;
    const geo = obj.geometry;
    if (
      obj.isMesh &&
      !obj.isInstancedMesh &&
      !obj.isSkinnedMesh &&
      !Array.isArray(mat) &&
      !mat.transparent &&
      obj.renderOrder === 0 &&
      obj.matrixWorld.determinant() > 0 &&
      geo.getAttribute('normal') &&
      geo.getAttribute('uv')
    ) {
      const height = new THREE.Vector3().setFromMatrixPosition(obj.matrixWorld).y > 3.3 ? 'up' : 'down';
      const key = `${mat.uuid}|${obj.castShadow}|${obj.receiveShadow}|${height}`;
      const list = batches.get(key);
      if (list) list.push(obj);
      else batches.set(key, [obj]);
    }
    obj.children.forEach(collect);
  };
  collect(root);

  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const m = new THREE.Matrix4();
  const normalMatrix = new THREE.Matrix3();
  const v = new THREE.Vector3();

  batches.forEach((meshes) => {
    if (meshes.length < 2) return;
    let vertices = 0;
    let corners = 0;
    meshes.forEach(({ geometry: g }) => {
      vertices += g.getAttribute('position').count;
      corners += g.index ? g.index.count : g.getAttribute('position').count;
    });
    const position = new Float32Array(vertices * 3);
    const normal = new Float32Array(vertices * 3);
    const uv = new Float32Array(vertices * 2);
    const index = vertices > 65535 ? new Uint32Array(corners) : new Uint16Array(corners);
    let vAt = 0;
    let iAt = 0;
    meshes.forEach((mesh) => {
      const g = mesh.geometry;
      const p = g.getAttribute('position');
      const n = g.getAttribute('normal');
      const t = g.getAttribute('uv');
      m.multiplyMatrices(toRoot, mesh.matrixWorld);
      normalMatrix.getNormalMatrix(m);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(position, (vAt + i) * 3);
        v.fromBufferAttribute(n, i).applyMatrix3(normalMatrix).normalize().toArray(normal, (vAt + i) * 3);
        uv[(vAt + i) * 2] = t.getX(i);
        uv[(vAt + i) * 2 + 1] = t.getY(i);
      }
      const count = g.index ? g.index.count : p.count;
      for (let i = 0; i < count; i++) index[iAt + i] = vAt + (g.index ? g.index.getX(i) : i);
      vAt += p.count;
      iAt += count;
      mesh.layers.set(TAP_ONLY_LAYER);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    const joined = new THREE.Mesh(geo, meshes[0].material);
    joined.castShadow = meshes[0].castShadow;
    joined.receiveShadow = meshes[0].receiveShadow;
    joined.matrixAutoUpdate = false;
    // Never in the way of a tap: the originals answer for it
    joined.raycast = () => {};
    root.add(joined);
  });
}
