/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

/** Meshes on this layer aren't drawn, but can still be tapped. */
export const TAP_ONLY_LAYER = 1;

type Batches = Map<string, any[]>;

const collectPosScratch = new THREE.Vector3();

/** Sorts everything under `obj` that can be joined by material. The rest goes to `loose`. */
function collect(obj: any, skip: Set<unknown>, batches: Batches, loose?: THREE.Mesh[]) {
  if (skip.has(obj) || !obj.visible || obj.userData?.noJoin) return;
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
    // Join by neighbourhood, not house-wide: one batch per material for the
    // whole house has a bounding sphere covering everything, so the frustum
    // test can never cull it and every vertex is shaded wherever the camera
    // looks. ~7m cells (a room or two) by storey keep the draw-call saving
    // while letting the far side of the house actually drop out in POV.
    collectPosScratch.setFromMatrixPosition(obj.matrixWorld);
    const cell = `${Math.floor(collectPosScratch.x / 7)},${Math.floor(collectPosScratch.y / 3.6)},${Math.floor(collectPosScratch.z / 7)}`;
    const key = `${mat.uuid}|${obj.castShadow}|${obj.receiveShadow}|${cell}`;
    const list = batches.get(key);
    if (list) list.push(obj);
    else batches.set(key, [obj]);
  } else if (obj.isMesh) {
    loose?.push(obj);
  }
  obj.children.forEach((child: any) => collect(child, skip, batches, loose));
}

/** Makes one mesh of each batch, under `root` */
function join(root: THREE.Object3D, batches: Batches, loose?: THREE.Mesh[]): THREE.Mesh[] {
  const made: THREE.Mesh[] = [];
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const m = new THREE.Matrix4();
  const normalMatrix = new THREE.Matrix3();
  const v = new THREE.Vector3();

  batches.forEach((meshes) => {
    if (meshes.length < 2) {
      loose?.push(...meshes);
      return;
    }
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
    geo.computeBoundingSphere();
    const joined = new THREE.Mesh(geo, meshes[0].material);
    joined.castShadow = meshes[0].castShadow;
    joined.receiveShadow = meshes[0].receiveShadow;
    joined.updateMatrix();
    joined.matrixAutoUpdate = false;
    // Never in the way of a tap: the originals answer for it
    joined.raycast = () => {};
    root.add(joined);
    made.push(joined);
  });
  return made;
}

/**
 * Joins everything under `root` that never moves into one mesh per material, so the phone gets a
 * few big things to draw instead of hundreds of small ones. The originals stay for tapping and
 * measuring, on a layer the camera skips. Leave out anything that moves, hides or changes shape.
 */
export function batchStatic(root: THREE.Object3D, moving: Iterable<THREE.Object3D | null | undefined> = []) {
  const batches: Batches = new Map();
  root.updateWorldMatrix(true, true);
  collect(root, new Set(moving), batches);
  join(root, batches);
}

export interface JoinedPieces {
  joined: THREE.Mesh[];
  /** The ones there was nothing to join with */
  loose: THREE.Mesh[];
}

/** Joins just these pieces, all somewhere under `root`, and hands back what's drawn so it can be hidden */
export function joinPieces(root: THREE.Object3D, pieces: THREE.Object3D[]): JoinedPieces {
  const batches: Batches = new Map();
  const loose: THREE.Mesh[] = [];
  root.updateWorldMatrix(true, true);
  pieces.forEach((piece) => collect(piece, new Set(), batches, loose));
  return { joined: join(root, batches, loose), loose };
}
