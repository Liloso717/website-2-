/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { Joiner, place, tint } from '../squads/shapes';
import { SCOPE } from './houseSize';
import { softBox } from './softBox';

/** One of those big viewers you find at a lookout, on a post at the front of the roof: teal, with gold rims, turned on downtown */
export function buildTelescope(): THREE.Group {
  const group = new THREE.Group();
  const parts = new Joiner();
  const teal = tint(0x17938e);
  const dark = tint(0x0f3f44);
  const gold = tint(0xe0b04a);
  const ink = tint(0x15191d);
  const drum = (a: number, b: number, h: number, x: number, y: number, z: number, color: ReturnType<typeof tint>) => parts.add(place(new THREE.CylinderGeometry(a, b, h, 28), x, y, z), color);
  // The post, and a step to stand on
  drum(0.3, 0.33, 0.05, 0, 0.025, 0, ink);
  drum(0.075, 0.15, 0.2, 0, 0.14, 0, dark);
  drum(0.06, 0.07, 0.86, 0, 0.64, 0, dark);
  drum(0.085, 0.085, 0.05, 0, 1.06, 0, gold);
  parts.add(place(softBox(0.36, 0.05, 0.2, 0.015, 2), 0, 1.1, 0), dark);
  [-0.19, 0.19].forEach((x) => parts.add(place(softBox(0.035, 0.3, 0.09, 0.012, 2), x, 1.22, 0), dark));

  // The head, tipped down a little at the river
  const head = new Joiner();
  const lens = (r: number, h: number, x: number, z: number, color: ReturnType<typeof tint>) => head.add(place(new THREE.CylinderGeometry(r, r, h, 26).rotateX(Math.PI / 2), x, 0, z), color);
  head.add(place(softBox(0.33, 0.21, 0.34, 0.09, 4), 0, 0, 0.02), teal);
  head.add(place(softBox(0.335, 0.03, 0.2, 0.012, 2), 0, 0.02, 0.02), gold);
  [-0.082, 0.082].forEach((x) => {
    lens(0.084, 0.16, x, 0.24, teal);
    lens(0.089, 0.03, x, 0.32, gold);
    lens(0.07, 0.012, x, 0.334, tint(0x0a2c3a));
    lens(0.036, 0.12, x, -0.2, ink);
    lens(0.044, 0.022, x, -0.262, gold);
  });
  const shine = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.35 });
  const post = new THREE.Mesh(parts.build(), shine);
  const top = new THREE.Mesh(head.build(), shine);
  top.position.y = 1.32;
  top.rotation.x = 0.16;
  [post, top].forEach((mesh) => {
    mesh.castShadow = mesh.receiveShadow = true;
  });
  group.add(post, top);
  group.position.set(SCOPE.x, SCOPE.y, SCOPE.z);
  group.rotation.y = SCOPE.turn;
  return group;
}
