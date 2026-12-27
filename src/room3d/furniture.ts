/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { isMobileOrLowMemDevice } from '../dressup/utils/mobilePerf';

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
  const isMobile = isMobileOrLowMemDevice();
  const anisotropy = isMobile ? 2 : 4;
  let disposed = false;
  let loadedScene: THREE.Object3D | null = null;
  let pieces: THREE.Mesh[] = [];
  const drop = () => {
    loadedScene?.removeFromParent();
    loadedScene = null;
    const materials = new Set<THREE.Material>();
    pieces.forEach((mesh) => {
      mesh.geometry?.dispose();
      if (Array.isArray(mesh.material)) mesh.material.forEach((m) => materials.add(m));
      else if (mesh.material) materials.add(mesh.material as THREE.Material);
    });
    const textures = new Set<THREE.Texture>();
    materials.forEach((mat) => {
      const m = mat as THREE.MeshStandardMaterial;
      [m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.aoMap, m.emissiveMap].forEach((tex) => {
        if (tex) textures.add(tex);
      });
      mat.dispose();
    });
    textures.forEach((tex) => {
      const img = tex.image as ImageBitmap | undefined;
      if (img && typeof img.close === 'function') {
        try {
          img.close();
        } catch {
          // Ignore already-closed ImageBitmap
        }
      }
      tex.dispose();
    });
    pieces = [];
  };
  new GLTFLoader().load(
    FURNITURE_URL,
    (gltf) => {
      loadedScene = gltf.scene;
      gltf.scene.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) pieces.push(o as THREE.Mesh);
      });
      if (disposed) {
        drop();
        return;
      }
      pieces.forEach((mesh) => {
        mesh.castShadow = !isMobile;
        mesh.receiveShadow = true;
        mesh.raycast = () => {};
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mat.map) mat.map.anisotropy = anisotropy;
        if (mat.normalMap) mat.normalMap.anisotropy = anisotropy;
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
