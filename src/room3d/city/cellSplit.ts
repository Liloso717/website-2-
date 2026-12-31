/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

/**
 * Spatial bucketing for Nashville's big joined meshes.
 *
 * The city builders join whole districts into single meshes (one Town mesh
 * for every landmark, one highways mesh, one streetscape mesh...) and the
 * filler buildings / trees are single InstancedMeshes spanning ~3km. A mesh
 * whose bounding sphere covers the whole city can never frustum-cull, so the
 * phone vertex-shades ~600k city triangles every frame even indoors looking
 * at the floor — the "lagging & skipping hard" frame cost.
 *
 * Splitting the same geometry into ~300m cells changes nothing on screen
 * (same triangles, same materials, same transforms) but lets the frustum
 * test drop every cell behind / beside / far outside the camera.
 */

const CELL = 300;
/** Only meshes big enough that a cell split can actually cull something. */
const MIN_TRIS = 1200;
const MIN_RADIUS = 260;

const triCount = (geo: THREE.BufferGeometry) =>
  (geo.index ? geo.index.count : geo.getAttribute('position')?.count ?? 0) / 3;

/** Split geometries are shared between a mesh and its river reflection. */
const splitCache = new WeakMap<THREE.BufferGeometry, Map<string, THREE.BufferGeometry>>();

function bucketGeometries(geo: THREE.BufferGeometry): THREE.BufferGeometry[] | null {
  const cached = splitCache.get(geo);
  if (cached) return [...cached.values()];
  const pos = geo.getAttribute('position');
  if (!pos) return null;
  const index = geo.index;
  const corners = index ? index.count : pos.count;
  const at = (corner: number) => (index ? index.getX(corner) : corner);

  // Triangle -> cell, by centroid in the geometry's own coordinates. The
  // city builders bake world-ish coordinates into the geometry, so local
  // centroids are the right neighbourhoods for every mesh that uses them.
  const cells = new Map<string, number[]>();
  for (let c = 0; c < corners; c += 3) {
    const a = at(c);
    const b = at(c + 1);
    const d = at(c + 2);
    const cx = (pos.getX(a) + pos.getX(b) + pos.getX(d)) / 3;
    const cz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(d)) / 3;
    const key = `${Math.floor(cx / CELL)},${Math.floor(cz / CELL)}`;
    const list = cells.get(key);
    if (list) list.push(c);
    else cells.set(key, [c]);
  }
  if (cells.size < 2) return null;

  const attrs = Object.entries(geo.attributes) as [string, THREE.BufferAttribute][];
  const made = new Map<string, THREE.BufferGeometry>();
  cells.forEach((tris, key) => {
    const out = new THREE.BufferGeometry();
    // Remap only the vertices this cell uses, preserving every attribute
    // (position, normal, uv, and the Town shader's tone/wall/pitch/look).
    const remap = new Map<number, number>();
    const order: number[] = [];
    const outIndex: number[] = [];
    for (const c of tris) {
      for (let k = 0; k < 3; k += 1) {
        const v = at(c + k);
        let mapped = remap.get(v);
        if (mapped === undefined) {
          mapped = order.length;
          remap.set(v, mapped);
          order.push(v);
        }
        outIndex.push(mapped);
      }
    }
    for (const [name, attr] of attrs) {
      const itemSize = attr.itemSize;
      const src = attr.array as ArrayLike<number>;
      const dst = new (attr.array.constructor as new (n: number) => typeof attr.array)(order.length * itemSize);
      order.forEach((v, i) => {
        for (let k = 0; k < itemSize; k += 1) {
          (dst as unknown as number[])[i * itemSize + k] = src[v * itemSize + k];
        }
      });
      out.setAttribute(name, new THREE.BufferAttribute(dst as never, itemSize, attr.normalized));
    }
    out.setIndex(outIndex);
    out.computeBoundingSphere();
    made.set(key, out);
  });
  splitCache.set(geo, made);
  return [...made.values()];
}

function splitInstanced(mesh: THREE.InstancedMesh): THREE.InstancedMesh[] | null {
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const cells = new Map<string, number[]>();
  for (let i = 0; i < mesh.count; i += 1) {
    mesh.getMatrixAt(i, m);
    p.setFromMatrixPosition(m);
    const key = `${Math.floor(p.x / CELL)},${Math.floor(p.z / CELL)}`;
    const list = cells.get(key);
    if (list) list.push(i);
    else cells.set(key, [i]);
  }
  if (cells.size < 2) return null;
  const color = new THREE.Color();
  const made: THREE.InstancedMesh[] = [];
  cells.forEach((list) => {
    const part = new THREE.InstancedMesh(mesh.geometry, mesh.material, list.length);
    list.forEach((src, i) => {
      mesh.getMatrixAt(src, m);
      part.setMatrixAt(i, m);
      if (mesh.instanceColor) part.setColorAt(i, color.fromBufferAttribute(mesh.instanceColor, src));
    });
    part.instanceMatrix.needsUpdate = true;
    if (part.instanceColor) part.instanceColor.needsUpdate = true;
    part.computeBoundingSphere();
    made.push(part);
  });
  return made;
}

/**
 * Replace every oversized static mesh under `root` with per-cell pieces.
 * Moving instancing (traffic, frustumCulled=false) and small meshes are
 * left exactly as built. Returns how many meshes were split.
 */
export function splitCityCells(root: THREE.Object3D): number {
  const targets: THREE.Mesh[] = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.frustumCulled || Array.isArray(mesh.material)) return;
    if (mesh.userData?.noCellSplit) return;
    const geo = mesh.geometry;
    if (!geo?.getAttribute('position')) return;
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    const instanced = mesh as THREE.InstancedMesh;
    const tris = triCount(geo) * (instanced.isInstancedMesh ? instanced.count : 1);
    // Instanced bounds come from the instances, not the base geometry.
    let radius = geo.boundingSphere?.radius ?? 0;
    if (instanced.isInstancedMesh) {
      instanced.computeBoundingSphere();
      radius = instanced.boundingSphere?.radius ?? radius;
    }
    if (tris >= MIN_TRIS && radius >= MIN_RADIUS) targets.push(mesh);
  });

  let split = 0;
  for (const mesh of targets) {
    const parent = mesh.parent;
    if (!parent) continue;
    const instanced = mesh as THREE.InstancedMesh;
    const pieces: THREE.Mesh[] | null = instanced.isInstancedMesh
      ? splitInstanced(instanced)
      : bucketGeometries(mesh.geometry)?.map((geo) => new THREE.Mesh(geo, mesh.material)) ?? null;
    if (!pieces || pieces.length < 2) continue;
    for (const piece of pieces) {
      piece.position.copy(mesh.position);
      piece.quaternion.copy(mesh.quaternion);
      piece.scale.copy(mesh.scale);
      piece.castShadow = mesh.castShadow;
      piece.receiveShadow = mesh.receiveShadow;
      piece.renderOrder = mesh.renderOrder;
      piece.name = mesh.name;
      piece.raycast = () => {};
      parent.add(piece);
    }
    parent.remove(mesh);
    // No dispose(): a reflection may share this mesh's instance buffers.
    split += 1;
  }
  return split;
}
