/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import labelUrl from '../assets/images/some_smooth_label.webp';
import { softBox } from './softBox';

/** Things Biggs holds in one hand */
export type HandItem = 'drink' | 'remote' | 'mic' | 'card';

let bottleMat: THREE.MeshStandardMaterial | null = null;
let bottleGeo: THREE.BufferGeometry | null = null;
const BOTTLE_H = 0.215;

/** A bottle of Some Smooth, standing on its base, with the real label front and back. All of them share one picture. */
export function buildSmoothBottle(): THREE.Mesh {
  if (!bottleGeo || !bottleMat) {
    const r = BOTTLE_H * (550 / 1512 / 2);
    // Its outline, read off the picture: how wide it is, going up from the base
    const outline: [number, number][] = [
      [0, 0], [0.86, 0.001], [0.97, 0.02], [1, 0.05], [0.985, 0.3], [0.99, 0.6], [1, 0.74], [0.95, 0.8], [0.8, 0.852],
      [0.68, 0.878], [0.68, 0.895], [0.74, 0.897], [0.74, 0.985], [0.7, 1], [0, 1],
    ];
    bottleGeo = new THREE.LatheGeometry(outline.map(([x, y]) => new THREE.Vector2(x * r, y * BOTTLE_H)), 28);
    const at = bottleGeo.getAttribute('position');
    const uv = bottleGeo.getAttribute('uv');
    // The label is printed straight on from the front, and again from the back
    for (let i = 0; i < at.count; i++) {
      const across = at.getX(i) / r / 2;
      uv.setXY(i, 0.5 + (at.getZ(i) >= 0 ? across : -across) * 0.985, at.getY(i) / BOTTLE_H);
    }
    const mat = new THREE.MeshStandardMaterial({ color: 0xd81f6a, roughness: 0.22, metalness: 0.02, emissive: 0xffffff, emissiveIntensity: 0 });
    bottleMat = mat;
    const geo = bottleGeo;
    new THREE.TextureLoader().load(labelUrl, (tex: THREE.Texture) => {
      if (bottleMat !== mat) return tex.dispose();
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      mat.map = mat.emissiveMap = tex;
      mat.emissiveIntensity = 0.18;
      mat.color.set(0xffffff);
      mat.needsUpdate = true;
    });
    mat.addEventListener('dispose', () => {
      mat.map?.dispose();
      if (bottleMat !== mat) return;
      bottleMat = null;
      bottleGeo = null;
      geo.dispose();
    });
  }
  const bottle = new THREE.Mesh(bottleGeo, bottleMat);
  bottle.castShadow = true;
  return bottle;
}

/** Each item's middle is where his hand closes on it */
export function buildHandProps(): Record<HandItem, THREE.Group> {
  const drink = new THREE.Group();
  const bottle = buildSmoothBottle();
  bottle.position.y = -BOTTLE_H * 0.42;
  drink.add(bottle);

  const black = new THREE.MeshStandardMaterial({ color: 0x17191d, roughness: 0.42 });
  const silver = new THREE.MeshStandardMaterial({ color: 0xc9ced4, roughness: 0.28, metalness: 0.8 });
  const part = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, to: THREE.Group) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    to.add(mesh);
  };
  const button = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, emissive: color, emissiveIntensity: 0.35 });

  const remote = new THREE.Group();
  part(softBox(0.046, 0.185, 0.02, 0.009, 2), black, 0, 0.03, 0, remote);
  part(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 14).rotateX(Math.PI / 2), button(0xef4444), 0, 0.105, 0.011, remote);
  part(new THREE.TorusGeometry(0.0125, 0.003, 8, 24), silver, 0, 0.066, 0.0105, remote);
  const [teal, gold, grey] = [button(0x17938e), button(0xf4b93a), button(0x8b939c)];
  [[teal, -0.011, 0.034], [gold, 0.011, 0.034]].forEach(([mat, x, y]) =>
    part(softBox(0.011, 0.02, 0.005, 0.002, 1), mat as THREE.Material, x as number, y as number, 0.0105, remote)
  );
  for (let i = 0; i < 9; i++) part(softBox(0.008, 0.006, 0.004, 0.0015, 1), grey, -0.012 + (i % 3) * 0.012, 0.012 - Math.floor(i / 3) * 0.012, 0.0105, remote);

  const mic = new THREE.Group();
  part(new THREE.CylinderGeometry(0.0165, 0.0115, 0.16, 18), black, 0, -0.01, 0, mic);
  part(new THREE.CylinderGeometry(0.021, 0.018, 0.014, 18), silver, 0, 0.074, 0, mic);
  part(new THREE.SphereGeometry(0.027, 18, 14), silver, 0, 0.1, 0, mic);
  // Filled with whichever booking card he's carrying
  const card = new THREE.Group();
  return { drink, remote, mic, card };
}
