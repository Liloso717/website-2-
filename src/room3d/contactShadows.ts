/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

/**
 * Soft dark patches where things meet the floor, so furniture looks like it has weight.
 * They are plain transparent planes: far cheaper on phones than screen-space shading.
 */
export interface ContactShadows {
  group: THREE.Group;
  /** Patch under an object, sized from the object itself. */
  under: (obj: THREE.Object3D, floorY: number, strength?: number, spread?: number) => THREE.Group;
  /** Patch at a known spot. */
  patch: (x: number, z: number, w: number, d: number, floorY: number, strength?: number) => void;
  /** Shade along the foot of a wall. The wall is on the far (-z) side before turning. */
  alongWall: (x: number, z: number, length: number, floorY: number, turn?: number) => void;
}

export function createContactShadows(): ContactShadows {
  const group = new THREE.Group();

  const blob = document.createElement('canvas');
  blob.width = blob.height = 128;
  const b = blob.getContext('2d');
  if (b) {
    // Only the blurred shadow of an off-canvas square lands here (works on iPhone, unlike ctx.filter)
    b.shadowColor = '#000';
    b.shadowBlur = 30;
    b.shadowOffsetX = 256;
    b.fillStyle = '#000';
    b.fillRect(30 - 256, 30, 68, 68);
  }
  const strip = document.createElement('canvas');
  strip.width = 4;
  strip.height = 64;
  const s = strip.getContext('2d');
  if (s) {
    const g = s.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, 'rgba(0,0,0,0.9)');
    g.addColorStop(0.35, 'rgba(0,0,0,0.32)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    s.fillStyle = g;
    s.fillRect(0, 0, 4, 64);
  }
  const blobTex = new THREE.CanvasTexture(blob);
  const stripTex = new THREE.CanvasTexture(strip);

  const lay = (map: THREE.Texture, w: number, d: number, strength: number) => {
    const mat = new THREE.MeshBasicMaterial({
      map,
      transparent: true,
      opacity: strength,
      depthWrite: false,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    mat.addEventListener('dispose', () => map.dispose());
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = -Math.PI / 2;
    const holder = new THREE.Group();
    holder.add(m);
    group.add(holder);
    return holder;
  };

  // The blurred square fills about 53% of its picture
  const patch: ContactShadows['patch'] = (x, z, w, d, floorY, strength = 0.5) => {
    lay(blobTex, w / 0.6, d / 0.6, strength).position.set(x, floorY, z);
  };

  return {
    group,
    patch,
    under: (obj, floorY, strength = 0.5, spread = 0.08) => {
      // Measure it unturned, then turn the patch to match
      const turn = obj.rotation.y;
      obj.rotation.y = 0;
      obj.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(obj);
      obj.rotation.y = turn;
      obj.updateMatrixWorld(true);
      const size = box.getSize(new THREE.Vector3());
      const mid = box.getCenter(new THREE.Vector3()).sub(obj.position);
      const holder = lay(blobTex, (size.x + spread) / 0.6, (size.z + spread) / 0.6, strength);
      holder.children[0].position.set(mid.x, 0, mid.z);
      holder.position.set(obj.position.x, floorY, obj.position.z);
      holder.rotation.y = turn;
      return holder;
    },
    alongWall: (x, z, length, floorY, turn = 0) => {
      const depth = 0.75;
      const holder = lay(stripTex, length, depth, 0.42);
      holder.children[0].position.z = depth / 2;
      holder.position.set(x, floorY, z);
      holder.rotation.y = turn;
    },
  };
}
