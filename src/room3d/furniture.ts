/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Modelled in Blender, packed by scripts/house/pack_furniture.py. Bump ?v= whenever it is rebuilt.
const FURNITURE_URL = '/assets/villa/furniture.glb?v=1';

/**
 * Swaps the simple loft sofa, bed, desk and chairs for the detailed ones once they have loaded.
 * The simple ones stay in place unseen: taps land on them, which is far quicker to check.
 * If the file can't be loaded, they just stay in view.
 */
export function loadFurniture(
  parent: THREE.Object3D,
  standIns: THREE.Object3D[],
  onReady: (materials: THREE.MeshStandardMaterial[]) => void
): () => void {
  let disposed = false;
  let pieces: THREE.Mesh[] = [];
  const drop = () => {
    const materials = new Set(pieces.map((mesh) => mesh.material as THREE.Material));
    pieces.forEach((mesh) => mesh.geometry.dispose());
    materials.forEach((mat) => {
      [mat.map, mat.normalMap].forEach((tex) => tex?.dispose());
      mat.dispose();
    });
    pieces = [];
  };
  new GLTFLoader().load(
    FURNITURE_URL,
    (gltf) => {
      gltf.scene.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) pieces.push(o as THREE.Mesh);
      });
      if (disposed) {
        drop();
        return;
      }
      pieces.forEach((mesh) => {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.raycast = () => {};
        const { map, normalMap } = mesh.material as THREE.Material;
        if (map) map.anisotropy = 4;
        if (normalMap) normalMap.anisotropy = 4;
      });
      parent.add(gltf.scene);
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse((o) => {
        o.matrixAutoUpdate = false;
      });
      standIns.forEach((o) => {
        o.visible = false;
      });
      onReady([...new Set(pieces.map((mesh) => mesh.material as THREE.MeshStandardMaterial))]);
    },
    undefined,
    () => {}
  );
  return () => {
    disposed = true;
    drop();
  };
}
