import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * Biggs's sculpted 3D body, made from his own picture and fitted to the joints in buildCharacter.ts by
 * scripts/character/fit_biggs_body.py. It wears the tank and tiger shorts.
 */

// Bump ?v= whenever body.glb is rebuilt, so phones skip the cached copy.
const BODY_URL = '/assets/biggs-3d/body.glb?v=1';

export interface BiggsBody {
  /** Face, locs and shades */
  head: THREE.Object3D;
  hands: THREE.Object3D;
  /** With his chain and pendant */
  neck: THREE.Object3D;
  /** Everything else, clothes included */
  outfit: THREE.Object3D;
  dispose: () => void;
}

/** Hangs the body on `joints` (by name) under `root`. Null if it can't be loaded, so the simple Biggs stays. */
export function loadBiggsBody(
  root: THREE.Object3D,
  joints: Record<string, THREE.Object3D>
): Promise<BiggsBody | null> {
  return new Promise((resolve) => {
    new GLTFLoader().load(
      BODY_URL,
      (gltf) => {
        try {
          const parts: Record<string, THREE.Object3D> = {};
          const found: THREE.SkinnedMesh[] = [];
          gltf.scene.traverse((o) => {
            if ((o as THREE.SkinnedMesh).isSkinnedMesh) found.push(o as THREE.SkinnedMesh);
          });
          // Big enough for any pose, so it never drops out of view
          const reach = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.7);
          found.forEach((mesh) => {
            const { bones, boneInverses } = mesh.skeleton;
            const mine = bones.map((bone) => {
              const joint = joints[bone.name];
              if (!joint) throw new Error(`Missing joint ${bone.name}`);
              return joint;
            });
            mesh.removeFromParent();
            mesh.position.set(0, 0, 0);
            mesh.bind(new THREE.Skeleton(mine, boneInverses), new THREE.Matrix4());
            mesh.boundingSphere = reach;
            mesh.castShadow = true;
            // Taps land on the simple shapes underneath, which are far quicker to check
            mesh.raycast = () => {};
            parts[mesh.name] = mesh;
          });
          const { BiggsHead: head, BiggsHands: hands, BiggsNeck: neck, BiggsBody: outfit } = parts;
          if (!head || !hands || !neck || !outfit) throw new Error('Part missing');
          root.add(head, hands, neck, outfit);
          resolve({
            head,
            hands,
            neck,
            outfit,
            dispose: () => {
              found.forEach((mesh) => {
                mesh.removeFromParent();
                mesh.geometry.dispose();
                mesh.skeleton.dispose();
              });
              const mat = found[0].material as THREE.Material;
              [mat.map, mat.normalMap, mat.roughnessMap].forEach((tex) => tex?.dispose());
              mat.dispose();
            },
          });
        } catch {
          resolve(null);
        }
      },
      undefined,
      () => resolve(null)
    );
  });
}
