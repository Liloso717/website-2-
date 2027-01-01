/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

const mat = (color: number, roughness = 0.6) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.08 });

const box = (parent: THREE.Group, w: number, h: number, d: number, color: number, x: number, y: number, z: number) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
};

/** A suited chauffeur, seated, hands to the wheel. Local +z is car-forward. */
export function buildChauffeur(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'chauffeur';
  const suit = 0x1b1e26;
  const skin = 0x8a5a3b;
  box(g, 0.34, 0.52, 0.22, suit, 0, 0.42, 0); // torso
  box(g, 0.13, 0.3, 0.05, 0xf2ead8, 0, 0.46, 0.12); // shirt front
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), mat(skin, 0.7));
  head.position.set(0, 0.82, 0.01);
  g.add(head);
  box(g, 0.3, 0.07, 0.3, 0x101216, 0, 0.93, 0.01); // chauffeur cap
  box(g, 0.3, 0.03, 0.16, 0x101216, 0, 0.9, 0.2); // cap brim
  for (const s of [-1, 1]) {
    const arm = box(g, 0.09, 0.09, 0.46, suit, s * 0.2, 0.52, 0.24); // arms to wheel
    arm.rotation.x = -0.25;
    box(g, 0.12, 0.12, 0.5, suit, s * 0.11, 0.12, 0.26); // thighs
    box(g, 0.11, 0.42, 0.11, suit, s * 0.11, -0.12, 0.48); // shins
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = false;
  });
  return g;
}
