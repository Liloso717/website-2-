import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * Wardrobe meshes modeled in Blender (scripts/blender/build_wardrobe_pieces.py)
 * and exported to public/assets/dressup-3d/pieces.glb.
 * Root object names match wardrobe item ids. A child named "spin" is the
 * dollar medallion the stage overlay rotates.
 */

// Bump ?v= whenever pieces.glb is rebuilt so phones skip the cached copy.
export const BLENDER_PIECE_URL = '/assets/dressup-3d/pieces.glb?v=2';

const templates = new Map<string, THREE.Object3D>();
let ready = false;
let pending: Promise<void> | null = null;

export function isBlenderPiece(itemId: string): boolean {
  return ready && templates.has(itemId);
}

export function blenderPiecesReady(): boolean {
  return ready;
}

export function preloadBlenderPieces(): Promise<void> {
  if (pending) return pending;
  pending = new Promise((resolve) => {
    const loader = new GLTFLoader();
    loader.load(
      BLENDER_PIECE_URL,
      (gltf) => {
        gltf.scene.updateMatrixWorld(true);
        for (const child of gltf.scene.children) {
          if (!child.name || child.name === 'spin') continue;
          templates.set(child.name, child);
        }
        ready = true;
        resolve();
      },
      undefined,
      () => {
        ready = true;
        resolve();
      }
    );
  });
  return pending;
}

function cloneMaterials(mesh: THREE.Mesh): void {
  const source = mesh.material;
  mesh.material = Array.isArray(source) ? source.map((mat) => mat.clone()) : source.clone();
}

/** Deep copy so disposing one worn piece does not wipe the shared template. */
export function cloneBlenderPiece(itemId: string): THREE.Group | null {
  const source = templates.get(itemId);
  if (!source) return null;
  const clone = source.clone(true);
  const group = new THREE.Group();
  group.name = itemId;
  group.add(clone);
  clone.traverse((obj: THREE.Object3D) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry = mesh.geometry.clone();
      cloneMaterials(mesh);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
    }
    if (obj.name === 'spin') {
      group.userData.spinPart = obj;
    }
  });
  return group;
}
