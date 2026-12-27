/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { softBox } from './softBox';

interface DuallyOptions {
  glass: THREE.Material;
  chrome: THREE.Material;
  head: THREE.Material;
  tail: THREE.Material;
}

/** A lifted dually pickup, an original design: black with teal tiger stripes and gold wheels, four of them on the back axle. */
export function buildDually({ glass, chrome, head, tail }: DuallyOptions): THREE.Group {
  const truck = new THREE.Group();
  truck.userData.carName = 'Lifted Dually';
  const paint = new THREE.MeshPhysicalMaterial({ color: 0x14181b, roughness: 0.28, metalness: 0.45, clearcoat: 0.9, clearcoatRoughness: 0.12 });
  const teal = new THREE.MeshStandardMaterial({ color: 0x17938e, roughness: 0.4, metalness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.7, metalness: 0.3 });
  const tire = new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.92 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd8b15a, roughness: 0.24, metalness: 0.88 });

  const box = (w: number, h: number, d: number, r: number, mat: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(softBox(w, h, d, r, 2), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    truck.add(mesh);
    return mesh;
  };

  // Frame and suspension, on show because it sits so high
  [-0.32, 0.32].forEach((x) => box(0.09, 0.12, 3.3, 0.02, dark, x, 0.64, 0));
  [1.12, -1.02].forEach((z) => {
    box(1.1, 0.09, 0.1, 0.03, dark, 0, 0.42, z);
    [-0.4, 0.4].forEach((x) => {
      const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 10), teal);
      shock.position.set(x, 0.6, z + 0.12);
      truck.add(shock);
    });
  });

  // Body
  box(1.24, 0.42, 0.98, 0.09, paint, 0, 0.98, 1.24); // nose
  box(1.16, 0.07, 0.9, 0.03, paint, 0, 1.2, 1.2); // hood bulge
  box(1.28, 0.46, 1.32, 0.07, paint, 0, 0.97, 0.16); // doors
  box(1.28, 0.44, 1.3, 0.05, paint, 0, 0.97, -1.08); // bed
  box(1.06, 0.05, 1.12, 0.01, dark, 0, 1.19, -1.08); // bed liner
  // Cab
  const side = new THREE.Shape();
  side.moveTo(-0.66, 0);
  side.lineTo(0.72, 0);
  side.lineTo(0.4, 0.46);
  side.lineTo(-0.58, 0.46);
  side.closePath();
  const cab = new THREE.ExtrudeGeometry(side, { depth: 1.04, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2 });
  cab.center();
  const windows = new THREE.Mesh(cab, glass);
  windows.rotation.y = -Math.PI / 2;
  windows.position.set(0, 1.42, 0.14);
  windows.castShadow = true;
  truck.add(windows);
  box(1.08, 0.06, 1.02, 0.025, paint, 0, 1.67, 0.06);
  [-0.56, 0.56].forEach((x) => box(0.05, 0.44, 0.08, 0.02, paint, x, 1.42, 0.1));

  // Wide hips over the double wheels, and arches in front
  [-0.72, 0.72].forEach((x) => {
    box(0.3, 0.2, 1.02, 0.09, paint, x, 1.0, -1.02);
    box(0.14, 0.14, 0.98, 0.06, paint, x * 0.92, 1.03, 1.12);
    box(0.1, 0.045, 1.2, 0.02, chrome, x * 0.95, 0.62, 0.14); // step
    box(0.12, 0.13, 0.05, 0.02, paint, x * 1.02, 1.32, 0.62); // mirror
  });

  // Face
  box(0.78, 0.3, 0.05, 0.02, chrome, 0, 0.98, 1.73);
  for (let i = 0; i < 4; i++) box(0.7, 0.035, 0.06, 0.008, dark, 0, 0.88 + i * 0.066, 1.74);
  box(1.3, 0.15, 0.13, 0.04, chrome, 0, 0.72, 1.76);
  box(1.3, 0.12, 0.1, 0.03, chrome, 0, 0.72, -1.77);
  [-0.5, 0.5].forEach((x) => {
    box(0.2, 0.2, 0.05, 0.02, head, x, 1.0, 1.73);
    box(0.14, 0.26, 0.04, 0.015, tail, x * 1.12, 1.0, -1.73);
  });
  // Light bar on the roof
  box(0.92, 0.07, 0.07, 0.02, dark, 0, 1.745, 0.5);
  for (let i = 0; i < 5; i++) box(0.14, 0.05, 0.02, 0.008, head, -0.35 + i * 0.175, 1.745, 0.54);
  // Stacks behind the cab
  [-0.45, 0.45].forEach((x) => {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.86, 14), chrome);
    stack.position.set(x, 1.55, -0.55);
    stack.castShadow = true;
    truck.add(stack);
  });

  // Tiger stripes down each side
  const stripe = new THREE.Shape();
  stripe.moveTo(0, 0);
  stripe.quadraticCurveTo(0.1, 0.16, 0.02, 0.34);
  stripe.lineTo(0.1, 0.34);
  stripe.quadraticCurveTo(0.19, 0.17, 0.05, 0);
  stripe.closePath();
  const stripeGeo = new THREE.ExtrudeGeometry(stripe, { depth: 0.012, bevelEnabled: false });
  [-1, 1].forEach((s) =>
    [-0.36, -0.12, 0.12, 0.36, 0.6].forEach((z, i) => {
      const mark = new THREE.Mesh(stripeGeo, teal);
      mark.position.set(s * (s > 0 ? 0.636 : 0.648), 0.8 + (i % 2) * 0.03, z);
      mark.rotation.y = -Math.PI / 2;
      truck.add(mark);
    })
  );

  // Six big tires: single in front, doubled behind
  const R = 0.42;
  const wheel = (x: number, z: number, w: number, dish: number) => {
    const g = new THREE.Group();
    g.position.set(x, R, z);
    const part = (r: number, width: number, mat: THREE.Material, at = 0) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, width, 24), mat);
      m.rotation.z = Math.PI / 2;
      m.position.x = at;
      m.castShadow = true;
      g.add(m);
    };
    part(R, w, tire);
    part(R * 0.6, w + 0.012, dark);
    part(R * 0.56, w + 0.02, gold);
    part(R * 0.4, w + 0.026, dark);
    part(R * 0.2, w + 0.05, gold, dish);
    for (let i = 0; i < 18; i++) {
      const lug = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.05, 0.07), tire);
      const a = (i / 18) * Math.PI * 2;
      lug.position.set(0, Math.cos(a) * R, Math.sin(a) * R);
      lug.rotation.x = a;
      g.add(lug);
    }
    truck.add(g);
  };
  [-1, 1].forEach((s) => {
    wheel(s * 0.62, 1.12, 0.26, s * 0.02);
    wheel(s * 0.52, -1.02, 0.2, 0);
    wheel(s * 0.77, -1.02, 0.2, s * 0.02);
  });
  return truck;
}
