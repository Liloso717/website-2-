/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { Joiner, leaves, place, seeded, tint, type Tint } from '../squads/shapes';
import { buildSmoothBottle } from './buildHandProps';
import { DEEPER } from './houseSize';
import { softBox } from './softBox';

export interface FrontRoomsHandle {
  group: THREE.Group;
  /** Steel under the loft's roof, which comes off with it */
  overhead: THREE.Group;
  /** What Biggs walks round */
  obstacles: THREE.Object3D[];
}

/**
 * What's in the new front halves of the shop and the loft. A warehouse is mostly floor, so each has one
 * big thing in the middle and everything else is kept to the walls.
 */
export function buildFrontRooms(): FrontRoomsHandle {
  const group = new THREE.Group();
  const overhead = new THREE.Group();
  const obstacles: THREE.Object3D[] = [];
  const rand = seeded(41);
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.04 });
  const leafy = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, side: THREE.DoubleSide });
  const shine = new THREE.MeshBasicMaterial({ vertexColors: true });

  const ink = tint(0x1b1f26);
  const teal = tint(0x12646a);
  const deepTeal = tint(0x0c3a3d);
  const cream = tint(0xefe7d8);
  const walnut = tint(0x6a452b);
  const brass = tint(0xd2a84c);
  const orange = tint(0xe2622a);

  /** One piece of furniture: its own mesh, so he walks round it and not round everything at once */
  const piece = (draw: (box: (w: number, h: number, d: number, x: number, y: number, z: number, color: Tint, round?: number, turn?: number) => void, join: Joiner) => void, solid = true) => {
    const join = new Joiner();
    draw((w, h, d, x, y, z, color, round = 0.03, turn = 0) => join.add(place(softBox(w, h, d, Math.min(round, w / 3, h / 3, d / 3), 2), x, y, z, turn), color), join);
    const mesh = new THREE.Mesh(join.build(), paint);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    if (solid) obstacles.push(mesh);
    else mesh.userData.navPassable = true;
    return mesh;
  };
  const plant = (x: number, y: number, z: number, size = 1) => {
    piece((_, join) => join.add(place(new THREE.CylinderGeometry(0.24 * size, 0.18 * size, 0.46 * size, 22), x, y + 0.23 * size, z), ink));
    const green = new Joiner();
    [0.85, 1.25, 1.65].forEach((up, i) =>
      green.add(place(leaves(rand, (0.4 - i * 0.07) * size, 2, 90), x + (rand() - 0.5) * 0.12, y + up * size, z + (rand() - 0.5) * 0.12), tint(0x44784d, 0.8 + i * 0.14))
    );
    const mesh = new THREE.Mesh(green.build(), leafy);
    mesh.castShadow = true;
    mesh.userData.navPassable = true;
    group.add(mesh);
  };

  // =========================================================
  // SHOP: a big round rug with one long sofa, and the window
  // =========================================================
  const G = 0.06;
  const rugX = 2.75;
  const rugZ = 4.95;
  piece((_, join) => {
    join.add(place(new THREE.CylinderGeometry(1.55, 1.55, 0.02, 64), rugX, G + 0.012, rugZ), deepTeal);
    join.add(place(new THREE.TorusGeometry(1.42, 0.035, 6, 72).rotateX(Math.PI / 2).scale(1, 0.25, 1), rugX, G + 0.022, rugZ), brass);
  }, false);
  // An island sofa you can sit on from either side
  piece((box) => {
    box(2.0, 0.16, 1.1, rugX, G + 0.14, rugZ, ink, 0.03);
    [-0.5, 0.5].forEach((dx) => [-0.27, 0.27].forEach((dz) => box(0.97, 0.22, 0.52, rugX + dx, G + 0.33, rugZ + dz, cream, 0.07)));
    box(1.9, 0.42, 0.18, rugX, G + 0.55, rugZ, cream, 0.08);
    box(0.36, 0.3, 0.13, rugX - 0.62, G + 0.6, rugZ + 0.17, orange, 0.06, 0.2);
    box(0.36, 0.3, 0.13, rugX + 0.58, G + 0.6, rugZ - 0.17, teal, 0.06, -0.2);
  });
  // A low stage along the window, with three plinths
  const windowZ = 1.3 + DEEPER;
  piece((box, join) => {
    box(4.3, 0.14, 0.62, 3.2, G + 0.07, windowZ, walnut, 0.02);
    [1.75, 3.2, 4.65].forEach((x, i) => {
      box(0.46, 0.5 + (i === 1 ? 0.22 : 0), 0.42, x, G + 0.39 + (i === 1 ? 0.11 : 0), windowZ, i === 1 ? brass : ink, 0.02);
    });
    // W Club bags on the two low ones
    [1.75, 4.65].forEach((x) => {
      box(0.34, 0.4, 0.17, x, G + 0.85, windowZ, teal, 0.015);
      [-0.09, 0.09].forEach((dz) => join.add(place(new THREE.TorusGeometry(0.075, 0.009, 6, 18, Math.PI), x, G + 1.05, windowZ + dz * 0.7), brass));
    });
  });
  // The oversized prop in the window: a dice twice as big as a football
  const dice = new Joiner();
  dice.add(softBox(0.46, 0.46, 0.46, 0.08, 3), tint(0x8b3dff));
  const pip = new THREE.CylinderGeometry(0.042, 0.042, 0.012, 18);
  const face = (spots: [number, number][], turn: THREE.Euler) =>
    spots.forEach(([a, b]) => dice.add(pip.clone().translate(a * 0.12, 0.231, b * 0.12).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(turn)), tint(0xffffff)));
  face([[0, 0]], new THREE.Euler());
  face([[-1, -1], [1, 1], [0, 0]], new THREE.Euler(Math.PI / 2, 0, 0));
  face([[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]], new THREE.Euler(-Math.PI / 2, 0, 0));
  face([[-1, -1], [1, 1], [-1, 1], [1, -1]], new THREE.Euler(0, 0, Math.PI / 2));
  face([[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], new THREE.Euler(0, 0, -Math.PI / 2));
  pip.dispose();
  const die = new THREE.Mesh(dice.build(), paint);
  die.position.set(3.2, G + 1.16, windowZ);
  die.rotation.set(0.12, 0.6, 0.08);
  die.castShadow = true;
  group.add(die);
  plant(5.22, G, 3.80, 1.05);
  plant(-0.05, G, 1.05 + DEEPER, 1.05);

  // =========================================================
  // LOFT: a pool table with room to walk all the way round, and a bar on the wall
  // =========================================================
  const U = 3.6;
  const tableX = 2.25;
  const tableZ = 3.85;
  piece((box, join) => {
    [-0.95, 0.95].forEach((dz) => [-0.48, 0.48].forEach((dx) => box(0.16, 0.62, 0.16, tableX + dx, U + 0.31, tableZ + dz, ink, 0.02)));
    box(1.36, 0.2, 2.5, tableX, U + 0.7, tableZ, walnut, 0.04);
    box(1.1, 0.02, 2.24, tableX, U + 0.808, tableZ, tint(0x0f7f78), 0);
    // Cushions, with gaps for the pockets
    [-0.6, 0.6].forEach((dx) => [-0.58, 0.58].forEach((dz) => box(0.1, 0.08, 1.02, tableX + dx, U + 0.84, tableZ + dz, walnut, 0.02)));
    [-1.17, 1.17].forEach((dz) => box(1.0, 0.08, 0.1, tableX, U + 0.84, tableZ + dz, walnut, 0.02));
    [-0.56, 0.56].forEach((dx) => [-1.13, 0, 1.13].forEach((dz) => join.add(place(new THREE.CylinderGeometry(0.062, 0.062, 0.012, 18), tableX + dx, U + 0.822, tableZ + dz), ink)));
    // Balls racked, and the cue ball waiting
    const colors = [0xf4b93a, 0x2456c9, 0xd83a34, 0x6b2fa8, 0xe2622a, 0x1c7a45, 0x7a2230, 0x16181d, 0xf4b93a, 0x2456c9];
    let k = 0;
    for (let r = 0; r < 4; r++)
      for (let c = 0; c <= r; c++) join.add(place(new THREE.SphereGeometry(0.036, 14, 10), tableX + (c - r / 2) * 0.074, U + 0.854, tableZ - 0.5 - r * 0.065), tint(colors[k++]));
    join.add(place(new THREE.SphereGeometry(0.036, 14, 10), tableX + 0.06, U + 0.854, tableZ + 0.62), tint(0xffffff));
    // A cue lying across the corner
    join.add(place(new THREE.CylinderGeometry(0.008, 0.015, 1.4, 10).rotateX(Math.PI / 2).rotateY(0.35), tableX + 0.3, U + 0.9, tableZ + 0.75), tint(0xe0b878));
  });
  // Long lamp over it, hung from the steel
  const lamp = new Joiner();
  lamp.add(place(softBox(0.3, 0.09, 1.7, 0.03, 1), tableX, U + 2.0, tableZ), ink);
  [-0.7, 0.7].forEach((dz) => lamp.add(place(new THREE.CylinderGeometry(0.008, 0.008, 0.86, 6), tableX, U + 2.47, tableZ + dz), ink));
  const lampMesh = new THREE.Mesh(lamp.build(), paint);
  overhead.add(lampMesh);
  const lampGlow = new Joiner();
  lampGlow.add(place(softBox(0.22, 0.012, 1.6, 0.004, 1), tableX, U + 1.95, tableZ), tint(0xffe2b4, 1.3));
  overhead.add(new THREE.Mesh(lampGlow.build(), shine));

  // The bar, along the left wall past the doorway
  const barZ = 6.15;
  piece((box, join) => {
    box(0.5, 1.02, 2.0, 0.02, U + 0.51, barZ, deepTeal, 0.02);
    box(0.62, 0.06, 2.12, 0.05, U + 1.05, barZ, walnut, 0.02);
    for (let i = 0; i < 9; i++) box(0.02, 0.86, 0.05, 0.275, U + 0.5, barZ - 0.88 + i * 0.22, brass, 0.005);
    [-0.6, 0, 0.6].forEach((dz) => {
      join.add(place(new THREE.CylinderGeometry(0.17, 0.17, 0.07, 22), 0.72, U + 0.72, barZ + dz), orange);
      join.add(place(new THREE.CylinderGeometry(0.02, 0.02, 0.68, 10), 0.72, U + 0.36, barZ + dz), ink);
      join.add(place(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 22), 0.72, U + 0.02, barZ + dz), ink);
    });
  });
  [-0.75, -0.6, -0.45, 0.62].forEach((dz, i) => {
    const bottle = buildSmoothBottle();
    bottle.position.set(-0.05 + (i % 2) * 0.1, U + 1.08, barZ + dz);
    bottle.rotation.y = Math.PI / 2;
    bottle.userData.navPassable = true;
    group.add(bottle);
  });
  // A chair looking out of the front window, beside the closet
  [1.95].forEach((x, i) =>
    piece((box) => {
      const turn = i ? -0.22 : 0.22;
      const at = (dx: number, dz: number): [number, number] => [x + dx * Math.cos(turn) + dz * Math.sin(turn), 6.85 - dx * Math.sin(turn) + dz * Math.cos(turn)];
      const put = (w: number, h: number, d: number, dx: number, y: number, dz: number, color: Tint, round = 0.05) => {
        const [px, pz] = at(dx, dz);
        box(w, h, d, px, U + y, pz, color, round, turn);
      };
      put(0.74, 0.1, 0.7, 0, 0.12, 0, ink, 0.02);
      put(0.72, 0.24, 0.68, 0, 0.3, 0.02, teal, 0.08);
      put(0.72, 0.56, 0.17, 0, 0.6, -0.31, teal, 0.08);
      [-0.36, 0.36].forEach((dx) => put(0.15, 0.32, 0.68, dx, 0.44, 0, teal, 0.07));
    })
  );
  plant(5.22, U, 4.15, 1.1);

  // ---------- steel beams under both ceilings ----------
  const steel = (y: number, to: THREE.Group, from = -0.48) => {
    const long = 5.72 - from;
    const mid = (5.72 + from) / 2;
    const join = new Joiner();
    [2.3, 4.2, 6.1].forEach((z) => {
      [-0.13, 0.13].forEach((dy) => join.add(place(new THREE.BoxGeometry(long, 0.035, 0.17), mid, y + dy, z), ink));
      join.add(place(new THREE.BoxGeometry(long, 0.26, 0.035), mid, y, z), ink);
    });
    // and a fat round air duct along the side, stopping short of the corner TV
    join.add(place(new THREE.CylinderGeometry(0.17, 0.17, 7.6, 24).rotateX(Math.PI / 2), 5.2, y - 0.06, 3.6), tint(0xaab2b8));
    for (let i = 0; i < 5; i++) join.add(place(new THREE.TorusGeometry(0.175, 0.012, 6, 26), 5.2, y - 0.06, 0.1 + i * 1.7), tint(0x8d969d));
    const mesh = new THREE.Mesh(join.build(), paint);
    mesh.castShadow = true;
    mesh.userData.navPassable = true;
    to.add(mesh);
  };
  steel(3.03, group);
  steel(6.4, overhead, 0.8); // clear of the steps up to the roof

  return { group, overhead, obstacles };
}
