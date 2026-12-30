/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { Joiner, place, tint, type Tint } from '../squads/shapes';
import { buildMerchRack, CLOSET_RAIL, type MerchRackHandle } from './buildMerchRack';
import { CLOSET } from './houseSize';
import { createEpoxyTigerWall } from './marble';
import type { MirrorSpec } from './mirrors';
import { softBox } from './softBox';

export interface ClosetHandle {
  group: THREE.Group;
  /** The mirror he dresses at */
  mirror: THREE.Group;
  mirrorGlass: MirrorSpec;
  /** The merch hanging along the back */
  rail: MerchRackHandle;
  /** What Biggs walks round */
  obstacles: THREE.Object3D[];
}

/**
 * Biggs's walk-in closet, in the front corner of his room: steel and glass on the side you come in, his merch along the
 * back, and a lit mirror at the end. The mirror opens the Dress-Up Game.
 */
export function buildCloset(): ClosetHandle {
  const group = new THREE.Group();
  const obstacles: THREE.Object3D[] = [];
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.05 });
  const shine = new THREE.MeshBasicMaterial({ vertexColors: true });
  const glass = new THREE.MeshStandardMaterial({ color: 0xdfeef2, transparent: true, opacity: 0.16, roughness: 0.08, metalness: 0.1, depthWrite: false });

  const ink = tint(0x1b1f26);
  const teal = tint(0x12646a);
  const deepTeal = tint(0x0c3a3d);
  const cream = tint(0xefe7d8);
  const walnut = tint(0x6a452b);
  const oak = tint(0x8d6440);
  const brass = tint(0xd2a84c);
  const orange = tint(0xe2622a);
  const bulb = tint(0xfff0cf, 1.25);

  type Box = (w: number, h: number, d: number, x: number, y: number, z: number, color: Tint, round?: number, turn?: number) => void;
  const piece = (draw: (box: Box, join: Joiner) => void, { solid = true, mat = paint as THREE.Material, to = group as THREE.Object3D } = {}) => {
    const join = new Joiner();
    draw((w, h, d, x, y, z, color, round = 0.012, turn = 0) => join.add(place(softBox(w, h, d, Math.min(round, w / 3, h / 3, d / 3), 1), x, y, z, turn), color), join);
    const mesh = new THREE.Mesh(join.build(), mat);
    mesh.castShadow = mesh.receiveShadow = mat === paint;
    to.add(mesh);
    if (solid) obstacles.push(mesh);
    else mesh.userData.navPassable = true;
    return mesh;
  };

  const { x0, x1, z0, z1, floor: U, height: H, door } = CLOSET;
  const midX = (x0 + x1) / 2;
  const long = x1 - x0;

  // ---------- The back: the wall design on the room's side ----------
  // See-through teal epoxy with the tiger print, like every other wall —
  // the rail and merch show through it from Biggs's room. It wasn't in the
  // design before (walnut slats), so this is the outside closet wall Mike
  // asked for. Same footprint and height as the old back panel
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(long, H, 0.05), createEpoxyTigerWall());
  backWall.name = 'outside closet wall, see-through epoxy tiger';
  backWall.position.set(midX, U + H / 2, z0);
  backWall.receiveShadow = true;
  backWall.renderOrder = 1;
  group.add(backWall);
  obstacles.push(backWall);

  // ---------- Steel frame, open in the middle ----------
  // One piece, so for walking it's the glass either side that counts, not this
  piece((box) => [z0, door.z0, door.z1, z1].forEach((z) => box(0.06, H, 0.06, x0, U + H / 2, z, ink, 0.004)), { solid: false });
  piece(
    (box) => {
      const run = z1 - z0;
      box(0.07, 0.07, run + 0.06, x0, U + H - 0.02, (z0 + z1) / 2, ink, 0.004);
      box(0.05, 0.05, door.z1 - door.z0, x0, U + door.top, (door.z0 + door.z1) / 2, ink, 0.004);
      box(long, 0.07, 0.07, midX, U + H - 0.02, z1, ink, 0.004);
      box(long, 0.05, 0.07, midX, U + H - 0.01, z0, ink, 0.004);
      // The panel over the way in, for its name
      box(0.03, H - door.top - 0.05, door.z1 - door.z0, x0, U + (H + door.top) / 2, (door.z0 + door.z1) / 2, deepTeal, 0.004);
      [door.z0, door.z1].forEach((z, i) => {
        const end = i ? z1 : z0;
        box(0.035, 0.035, Math.abs(end - z), x0, U + 0.03, (z + end) / 2, ink, 0.004);
        box(0.03, 0.03, Math.abs(end - z), x0, U + 1.2, (z + end) / 2, ink, 0.004);
      });
    },
    { solid: false }
  );
  [[z0, door.z0], [door.z1, z1]].forEach(([a, b]) => {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.012, H - 0.08, b - a - 0.06), glass);
    pane.position.set(x0, U + H / 2, (a + b) / 2);
    group.add(pane);
    obstacles.push(pane);
  });

  // ---------- Along the back: the rail, a shelf over it and shoe boxes under it ----------
  const railX = x0 + 1.02;
  const railZ = z0 + 0.36;
  const rail = buildMerchRack(CLOSET_RAIL);
  rail.group.position.set(railX, U, railZ);
  rail.group.userData.navPassable = true;
  group.add(rail.group);
  const boxes: [number, number, number, Tint][] = [
    [-0.72, 0.34, 0.13, teal],
    [-0.33, 0.34, 0.13, cream],
    [0.06, 0.34, 0.13, ink],
    [0.45, 0.34, 0.13, orange],
    [0.8, 0.28, 0.13, teal],
  ];
  piece((box) => {
    box(1.9, 0.035, 0.44, railX, U + 2.04, z0 + 0.26, oak, 0.006);
    box(1.9, 0.12, 0.4, railX, U + 0.06, z0 + 0.25, walnut, 0.01);
    // Shoe boxes: a lid a little wider than the box
    const shoes = (x: number, y: number, w: number, color: Tint) => {
      box(w - 0.02, 0.1, 0.24, x, y + 0.05, z0 + 0.27, color, 0.004);
      box(w, 0.035, 0.26, x, y + 0.112, z0 + 0.27, color, 0.004);
      box(0.1, 0.03, 0.006, x, y + 0.052, z0 + 0.392, brass, 0.001);
    };
    boxes.forEach(([dx, w, , color]) => shoes(railX + dx, U + 0.12, w, color));
    [[-0.7, cream], [-0.32, teal], [0.5, ink]].forEach(([dx, color]) => shoes(railX + (dx as number), U + 2.058, 0.34, color as Tint));
    shoes(railX - 0.7, U + 2.19, 0.34, orange);
  });

  // ---------- Folded clothes in the corner ----------
  const towerX = x1 - 0.24;
  const towerZ = z0 + 0.33;
  piece((box) => {
    box(0.03, H - 0.24, 0.56, x1 - 0.03, U + (H - 0.24) / 2, towerZ, walnut, 0.004);
    [-0.28, 0.28].forEach((dz) => box(0.44, H - 0.24, 0.03, towerX, U + (H - 0.24) / 2, towerZ + dz, oak, 0.004));
    const piles: Tint[][] = [
      [ink, ink, teal],
      [cream, teal, deepTeal, cream],
      [orange, cream, ink],
      [teal, teal, cream, orange],
    ];
    for (let i = 0; i < 6; i++) box(0.44, 0.03, 0.56, towerX, U + 0.04 + i * 0.41, towerZ, oak, 0.004);
    piles.forEach((pile, i) =>
      pile.forEach((color, k) => box(0.32 - (k % 2) * 0.015, 0.055, 0.4 - (k % 3) * 0.012, towerX - 0.02, U + 0.085 + i * 0.41 + k * 0.058, towerZ, color, 0.024))
    );
  });

  // ---------- The mirror at the end, with lights round it ----------
  const mirror = new THREE.Group();
  mirror.position.set(x1 - 0.08, U, CLOSET.mirrorZ);
  mirror.rotation.y = -Math.PI / 2;
  mirror.userData.navPassable = true;
  group.add(mirror);
  const W = 0.86;
  const TALL = 1.9;
  const up = 0.12 + TALL / 2;
  piece(
    (box) => {
      box(W + 0.24, TALL + 0.24, 0.06, 0, up, -0.02, ink, 0.02);
      box(W + 0.05, TALL + 0.05, 0.02, 0, up, 0.015, brass, 0.006);
    },
    { solid: false, to: mirror }
  );
  piece(
    (_, join) => {
      const ball = (x: number, y: number) => join.add(place(new THREE.SphereGeometry(0.03, 12, 9), x, y, 0.03), bulb);
      for (let i = 0; i < 7; i++) [-1, 1].forEach((s) => ball(s * (W / 2 + 0.075), up - TALL / 2 + 0.06 + (i * (TALL - 0.12)) / 6));
      [-0.27, 0, 0.27].forEach((x) => ball(x, up + TALL / 2 + 0.075));
    },
    { solid: false, mat: shine, to: mirror }
  );
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(W, TALL), new THREE.MeshStandardMaterial({ color: 0xb9c8cd, roughness: 0.1, metalness: 0.6 }));
  pane.position.set(0, up, 0.027);
  mirror.add(pane);

  // ---------- Light along the shelf and over the way in, a rug, and somewhere to sit ----------
  piece(
    (box) => {
      box(1.86, 0.014, 0.02, railX, U + 2.014, z0 + 0.46, bulb, 0.002);
      box(long - 0.1, 0.014, 0.02, midX, U + H - 0.06, z1 - 0.04, bulb, 0.002);
      box(0.02, 0.014, z1 - z0 - 0.1, x0 + 0.045, U + H - 0.06, (z0 + z1) / 2, bulb, 0.002);
      for (let i = 1; i < 5; i++) box(0.012, 0.012, 0.5, towerX - 0.2, U + 0.02 + i * 0.41, towerZ, bulb, 0.002);
    },
    { solid: false, mat: shine }
  );
  piece(
    (_, join) => {
      join.add(place(new THREE.CylinderGeometry(0.66, 0.66, 0.018, 48), x0 + 1.2, U + 0.012, CLOSET.mirrorZ), deepTeal);
      join.add(place(new THREE.TorusGeometry(0.6, 0.018, 6, 56).rotateX(Math.PI / 2).scale(1, 0.3, 1), x0 + 1.2, U + 0.021, CLOSET.mirrorZ), brass);
    },
    { solid: false }
  );
  piece((_, join) => {
    join.add(place(new THREE.CylinderGeometry(0.23, 0.23, 0.3, 32), x0 + 1.3, U + 0.2, z1 - 0.28), cream);
    join.add(place(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 24), x0 + 1.3, U + 0.03, z1 - 0.28), brass);
  });

  return {
    group,
    mirror,
    mirrorGlass: { mesh: pane, x0: -W / 2, x1: W / 2, y0: -TALL / 2, y1: TALL / 2, z: 0 },
    rail,
    obstacles,
  };
}
