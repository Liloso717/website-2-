/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

export interface YardCatHandle {
  group: THREE.Group;
  /** Roams the property outside; sometimes trots after Biggs out there. */
  update: (dt: number, elapsed: number, biggs: THREE.Vector3, biggsOutside: boolean) => void;
}

// Ground spots round the property — patio, field, driveway, front yard.
// All outside the house footprint, on the ground plane.
const SPOTS: [number, number][] = [
  [0.8, -7.4], [-3.6, -9.8], [3.4, -13.5], [-2.4, -18], [2.8, -22],
  [-4.5, -26], [0.4, -30], [5.2, -6.2], [-6.8, -12], [1.8, 10.4],
  [-3.2, 11.2], [4.6, 9.6], [-8.6, 4.5], [7.6, -16.5],
];

/**
 * The black yard cat from Mike's gameplay video: it roams the property
 * outside, sits and grooms, and sometimes trots along behind Biggs when
 * he's out there. A couple dozen small meshes, no textures, no sound.
 */
export function buildYardCat(): YardCatHandle {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const fur = new THREE.MeshStandardMaterial({ color: 0x17181c, roughness: 0.92 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xf5c542, emissive: 0x8a5a00, emissiveIntensity: 0.55, roughness: 0.3 });

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), fur);
  torso.scale.set(0.82, 0.78, 1.55);
  torso.position.y = 0.27;
  body.add(torso);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), fur);
  chest.position.set(0, 0.3, 0.2);
  body.add(chest);
  const head = new THREE.Group();
  head.position.set(0, 0.42, 0.32);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 10), fur);
  skull.scale.set(0.95, 0.88, 0.92);
  head.add(skull);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.1, 6), fur);
    ear.position.set(side * 0.062, 0.1, -0.01);
    ear.rotation.z = side * -0.18;
    head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), eyeMat);
    eye.position.set(side * 0.042, 0.015, 0.09);
    head.add(eye);
  }
  body.add(head);

  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [[-0.075, 0.17], [0.075, 0.17], [-0.075, -0.18], [0.075, -0.18]] as const) {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.24, lz);
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.24, 7), fur);
    limb.position.y = -0.12;
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), fur);
    paw.scale.set(1, 0.55, 1.35);
    paw.position.set(0, -0.235, 0.018);
    leg.add(limb, paw);
    body.add(leg);
    legs.push(leg);
  }

  // Tail: three chained segments so it can curl and sway
  const tailSegs: THREE.Group[] = [];
  let tailParent: THREE.Object3D = body;
  let tailAt = new THREE.Vector3(0, 0.34, -0.24);
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Group();
    seg.position.copy(tailAt);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.026 - i * 0.005, 0.021 - i * 0.004, 0.17, 7), fur);
    mesh.position.y = 0.085;
    seg.add(mesh);
    tailParent.add(seg);
    tailSegs.push(seg);
    tailParent = seg;
    tailAt = new THREE.Vector3(0, 0.17, 0);
  }

  group.position.set(1.8, 0.02, -8.6);
  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });

  let target = new THREE.Vector3(...SPOTS[1], 0).setY(0.02);
  target.set(SPOTS[1][0], 0.02, SPOTS[1][1]);
  let waitFor = 2;
  let following = false;
  let groom = 0;
  let gait = 0;
  const pickSpot = () => {
    const [x, z] = SPOTS[Math.floor(Math.random() * SPOTS.length)];
    target.set(x, 0.02, z);
  };

  const update = (dt: number, elapsed: number, biggs: THREE.Vector3, biggsOutside: boolean) => {
    const pos = group.position;
    // Sometimes follow him outside, trailing a step or two behind
    if (biggsOutside && biggs.y < 1.2 && !following && Math.random() < dt * 0.05) following = true;
    if (!biggsOutside || biggs.y > 1.6) following = false;

    let want: THREE.Vector3 | null = null;
    let speed = 0.85;
    if (following) {
      const away = Math.hypot(biggs.x - pos.x, biggs.z - pos.z);
      if (away > 1.35) {
        want = biggs;
        speed = away > 4 ? 2.1 : 1.25;
      }
    } else if (waitFor > 0) {
      waitFor -= dt;
      if (waitFor <= 0) pickSpot();
    } else {
      want = target;
      if (Math.hypot(target.x - pos.x, target.z - pos.z) < 0.25) {
        waitFor = 3 + Math.random() * 7;
        groom = Math.random() < 0.55 ? 2.4 : 0;
        want = null;
      }
    }

    let moving = 0;
    if (want) {
      const dx = want.x - pos.x;
      const dz = want.z - pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.05) {
        const yaw = Math.atan2(dx, dz);
        let turn = yaw - group.rotation.y;
        while (turn > Math.PI) turn -= Math.PI * 2;
        while (turn < -Math.PI) turn += Math.PI * 2;
        group.rotation.y += THREE.MathUtils.clamp(turn, -3.2 * dt, 3.2 * dt);
        const step = Math.min(dist, speed * dt) * Math.max(0.25, Math.cos(turn));
        pos.x += Math.sin(group.rotation.y) * step;
        pos.z += Math.cos(group.rotation.y) * step;
        moving = speed;
      }
    }
    pos.y = 0.02;
    gait += dt * (moving > 0 ? 6 + moving * 3.4 : 0);
    const swing = moving > 0 ? Math.sin(gait) * 0.55 : 0;
    legs[0].rotation.x = swing;
    legs[3].rotation.x = swing;
    legs[1].rotation.x = -swing;
    legs[2].rotation.x = -swing;
    body.position.y = moving > 0 ? Math.abs(Math.sin(gait)) * 0.018 : 0;
    body.rotation.x = moving > 0 ? Math.sin(gait * 2) * 0.02 : 0;

    // Sit + groom while waiting, head scanning otherwise
    if (groom > 0) groom -= dt;
    const sitting = !moving && groom > 0;
    body.rotation.x += sitting ? -0.38 : 0;
    body.position.y += sitting ? -0.07 : 0;
    head.rotation.y = sitting ? Math.sin(elapsed * 2.6) * 0.35 : Math.sin(elapsed * 0.7) * 0.4;
    head.rotation.x = sitting ? 0.55 + Math.sin(elapsed * 5.2) * 0.16 : 0;
    tailSegs.forEach((seg, i) => {
      seg.rotation.x = -0.7 + i * 0.34 + Math.sin(elapsed * 1.8 + i * 0.8) * 0.12;
      seg.rotation.z = Math.sin(elapsed * 2.3 + i * 0.9) * (moving > 0 ? 0.1 : 0.22);
    });
  };

  return { group, update };
}
