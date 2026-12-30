/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { softBox } from './softBox';
import { isMobileOrLowMemDevice } from '../dressup/utils/mobilePerf';
import tanShirtUrl from '../assets/images/lookbook/tan-shirt.webp';

/**
 * Page 28 as a collectible: Biggs in the fedora-and-tan-shirt look, as a jointed
 * action figure on a stand, in front of its backing card (the lookbook picture
 * itself) on a shelf over the bedside table in his room. All procedural except
 * the card picture, which the museum already loads. Shared materials only, so
 * the static batcher folds it into a handful of draw calls.
 */
export function buildActionFigure(): THREE.Group {
  const group = new THREE.Group();
  group.userData.navPassable = true;

  const skin = new THREE.MeshStandardMaterial({ color: 0x8a5a3b, roughness: 0.62 });
  const hair = new THREE.MeshStandardMaterial({ color: 0x2b1a12, roughness: 0.85 });
  const tan = new THREE.MeshStandardMaterial({ color: 0xd9c3a5, roughness: 0.88 });
  const navy = new THREE.MeshStandardMaterial({ color: 0x2c3a5e, roughness: 0.85 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.7 });
  const green = new THREE.MeshStandardMaterial({ color: 0x3f9e4d, roughness: 0.6 });
  const brown = new THREE.MeshStandardMaterial({ color: 0x6e4f30, roughness: 0.8 });
  const black = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.4, metalness: 0.3 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xdcb65e, roughness: 0.24, metalness: 0.88 });
  const walnut = new THREE.MeshStandardMaterial({ color: 0x5a4230, roughness: 0.72 });

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  /** A limb segment between two joint points, like the figure's own arms and legs */
  const limb = (from: [number, number, number], to: [number, number, number], r: number, mat: THREE.Material) => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const len = a.distanceTo(b);
    const mesh = add(new THREE.CylinderGeometry(r, r * 0.88, len, 10), mat);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    return mesh;
  };
  const joint = (at: [number, number, number], r: number, mat: THREE.Material) =>
    add(new THREE.SphereGeometry(r, 12, 10), mat, ...at);

  // Floating shelf over the bedside table; local y 0 is its top
  add(softBox(0.58, 0.04, 0.3), walnut, 0, -0.02, 0);
  [-0.2, 0.2].forEach((x) => add(new THREE.BoxGeometry(0.03, 0.09, 0.2), gold, x, -0.085, -0.03));

  // Backing card: the page-28 picture, gold-edged, standing against the wall
  add(new THREE.BoxGeometry(0.47, 0.72, 0.014), gold, 0, 0.36, -0.128);
  const card = new THREE.MeshStandardMaterial({ color: 0xd8d4cc, roughness: 0.42 });
  new THREE.TextureLoader().load(tanShirtUrl, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = isMobileOrLowMemDevice() ? 4 : 8;
    card.color.set(0xffffff);
    card.map = tex;
    card.emissive.set(0xffffff);
    card.emissiveMap = tex;
    card.emissiveIntensity = 0.14;
    card.needsUpdate = true;
    card.addEventListener('dispose', () => tex.dispose());
  });
  add(new THREE.PlaneGeometry(0.44, 0.69), card, 0, 0.36, -0.12);

  // Display stand with a name plaque
  add(new THREE.CylinderGeometry(0.135, 0.145, 0.026, 28), black, 0, 0.013, 0.01);
  const rim = add(new THREE.TorusGeometry(0.138, 0.006, 8, 36), gold, 0, 0.027, 0.01);
  rim.rotation.x = Math.PI / 2;
  const plaqueCanvas = document.createElement('canvas');
  plaqueCanvas.width = 512;
  plaqueCanvas.height = 112;
  const ctx = plaqueCanvas.getContext('2d')!;
  ctx.fillStyle = '#101216';
  ctx.fillRect(0, 0, 512, 112);
  ctx.strokeStyle = '#dcb65e';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 100);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.fillText('mrbiggs717o', 256, 50);
  ctx.fillStyle = '#dcb65e';
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillText('TAN SHIRT · COLLECTIBLE FIGURE', 256, 90);
  const plaqueTex = new THREE.CanvasTexture(plaqueCanvas);
  plaqueTex.colorSpace = THREE.SRGBColorSpace;
  plaqueTex.anisotropy = isMobileOrLowMemDevice() ? 4 : 8;
  const plaque = add(
    new THREE.PlaneGeometry(0.25, 0.055),
    new THREE.MeshBasicMaterial({ map: plaqueTex, toneMapped: false }),
    0,
    0.045,
    0.148
  );
  plaque.rotation.x = -0.32;

  // The figure, mid-stride like the picture: left leg and right arm swinging back
  // Legs, socks and sneakers
  limb([-0.045, 0.3, 0], [-0.07, 0.19, 0.07], 0.032, skin);
  limb([-0.07, 0.19, 0.07], [-0.06, 0.085, 0.1], 0.026, skin);
  limb([0.045, 0.3, 0], [0.08, 0.2, -0.05], 0.032, skin);
  limb([0.08, 0.2, -0.05], [0.1, 0.085, -0.11], 0.026, skin);
  joint([-0.07, 0.19, 0.07], 0.03, skin);
  joint([0.08, 0.2, -0.05], 0.03, skin);
  limb([-0.062, 0.11, 0.093], [-0.06, 0.06, 0.103], 0.028, white);
  limb([0.096, 0.11, -0.098], [0.1, 0.06, -0.112], 0.028, white);
  const shoeL = add(softBox(0.055, 0.04, 0.13), white, -0.06, 0.045, 0.135);
  const shoeR = add(softBox(0.055, 0.04, 0.13), white, 0.1, 0.045, -0.13);
  shoeR.rotation.y = 0.35;
  add(new THREE.BoxGeometry(0.057, 0.012, 0.05), green, -0.06, 0.038, 0.175);
  const stripeR = add(new THREE.BoxGeometry(0.057, 0.012, 0.05), green, 0.107, 0.038, -0.168);
  stripeR.rotation.y = 0.35;
  void shoeL;

  // Navy shorts and the tan shirt, open over his chain
  const shorts = add(softBox(0.185, 0.15, 0.115), navy, 0, 0.275, 0);
  shorts.rotation.x = 0.05;
  const torso = add(softBox(0.175, 0.21, 0.105), tan, 0, 0.42, 0.005);
  torso.rotation.set(-0.05, 0.08, 0.03);
  const collar = add(new THREE.TorusGeometry(0.045, 0.014, 8, 20), tan, 0, 0.52, 0.01);
  collar.rotation.x = Math.PI / 2 - 0.25;

  // Arms: tan sleeves, jointed elbows, skin hands
  limb([-0.1, 0.49, 0.01], [-0.155, 0.41, 0.06], 0.034, tan);
  limb([-0.155, 0.41, 0.06], [-0.125, 0.335, 0.125], 0.026, skin);
  limb([0.1, 0.49, 0.01], [0.16, 0.415, -0.035], 0.034, tan);
  limb([0.16, 0.415, -0.035], [0.145, 0.34, -0.1], 0.026, skin);
  joint([-0.1, 0.49, 0.01], 0.04, tan);
  joint([0.1, 0.49, 0.01], 0.04, tan);
  joint([-0.155, 0.41, 0.06], 0.028, skin);
  joint([0.16, 0.415, -0.035], 0.028, skin);
  joint([-0.12, 0.325, 0.135], 0.03, skin);
  joint([0.14, 0.33, -0.11], 0.03, skin);
  // Gold watch on the left wrist
  const watch = add(new THREE.TorusGeometry(0.03, 0.009, 8, 18), gold, -0.132, 0.352, 0.11);
  watch.rotation.set(0.9, 0.3, 0);

  // Chain and pendant over the shirt
  const chain = add(new THREE.TorusGeometry(0.062, 0.009, 8, 28), gold, 0, 0.465, 0.045);
  chain.rotation.x = 0.5;
  add(new THREE.CylinderGeometry(0.032, 0.032, 0.01, 20), gold, 0, 0.4, 0.068).rotation.x = Math.PI / 2 - 0.15;
  // Twists spilling from the pendant, like the picture
  [-0.02, -0.007, 0.007, 0.02].forEach((x, i) =>
    limb([x, 0.385, 0.072], [x * 1.6, 0.3 - (i % 2) * 0.015, 0.078], 0.006, hair)
  );

  // Head, twists, shades and the fedora
  joint([0, 0.575, 0.01], 0.066, skin);
  add(new THREE.CylinderGeometry(0.026, 0.03, 0.05, 10), skin, 0, 0.52, 0.01);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.15 + (i / 8) * 1.7); // around the sides and back, face left clear
    const x = Math.sin(a) * 0.062;
    const z = 0.01 - Math.cos(a) * 0.058;
    limb([x, 0.615, z], [x * 1.25, 0.465 + (i % 3) * 0.012, z - 0.012], 0.011, hair);
  }
  const shades = add(softBox(0.105, 0.032, 0.02), black, 0, 0.588, 0.068);
  shades.rotation.x = -0.08;
  const hat = new THREE.Group();
  hat.position.set(0.004, 0.632, 0.008);
  hat.rotation.set(-0.1, 0, 0.07);
  group.add(hat);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.112, 0.012, 28), brown);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.066, 0.07, 24), brown);
  crown.position.y = 0.038;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.067, 0.068, 0.02, 24), black);
  band.position.y = 0.012;
  [brim, crown, band].forEach((mesh) => {
    mesh.castShadow = true;
    hat.add(mesh);
  });

  return group;
}
