/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { Joiner, leaves, place, seeded, tint, type Tint } from '../squads/shapes';
import { buildBarSnacks } from './buildBarSnacks';
import { buildSmoothBottle } from './buildHandProps';
import { BAR, ROOF } from './houseSize';
import { HOUSE_MENU } from './houseMenu';
import { quads } from './quads';
import { softBox } from './softBox';
import { BODY, drawnSurface, HEADING, siteFonts } from './wallPictures';

/**
 * TheWclubbiggs Hydration Bar, up on the roof: a marble counter with stools, a lit back wall of Some Smooth, and a menu
 * stood on the counter that lists what's in the house. It faces the deck, which is to the left.
 */
export function buildHydrationBar(): THREE.Group {
  const group = new THREE.Group();
  const rand = seeded(405);
  const solid = new Joiner();
  const shiny = new Joiner();
  const glow = new Joiner();
  const green = new Joiner();
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: Tint, round = 0.015, to = solid, turn = 0) =>
    to.add(place(softBox(w, h, d, Math.min(round, w / 3, h / 3, d / 3), 1), x, y, z, turn), color);
  const post = (r: number, h: number, x: number, y: number, z: number, color: Tint, to = shiny, sides = 16) =>
    to.add(place(new THREE.CylinderGeometry(r, r, h, sides), x, y, z), color);

  const Y = ROOF.y;
  const { x: X, z: Z, long: L, back: BX } = BAR;
  const TOP = Y + BAR.top;
  const ink = tint(0x15191e);
  const walnut = tint(0x6f4527);
  const marble = tint(0xf6f3ec);
  const gold = tint(0xd9ab4e);
  const teal = tint(0x17938e);
  const deepTeal = tint(0x0b3f43);
  const orange = tint(0xe2622a);
  const warm = tint(0xffc27a, 1.7);

  // ---------- counter: ribbed walnut, a gold foot rail and a thick marble top ----------
  box(0.5, BAR.top - 0.08, L - 0.06, X, Y + (BAR.top - 0.08) / 2, Z, ink, 0.02);
  const ribs = Math.round(L / 0.075);
  for (let i = 0; i < ribs; i++)
    solid.add(place(new THREE.CylinderGeometry(0.03, 0.03, BAR.top - 0.2, 8), X - 0.255, Y + 0.09 + (BAR.top - 0.2) / 2, Z - L / 2 + ((i + 0.5) * L) / ribs), tint(0x6f4527, 0.86 + rand() * 0.3));
  [-1, 1].forEach((end) => box(0.54, BAR.top - 0.1, 0.05, X, Y + (BAR.top - 0.1) / 2, Z + end * (L / 2 - 0.02), walnut, 0.01));
  box(0.74, 0.07, L + 0.16, X - 0.05, TOP - 0.035, Z, marble, 0.02);
  box(0.76, 0.018, L + 0.18, X - 0.05, TOP - 0.078, Z, gold, 0.004, shiny);
  box(0.02, 0.022, L - 0.1, X - 0.3, TOP - 0.105, Z, warm, 0, glow);
  shiny.add(place(new THREE.CylinderGeometry(0.022, 0.022, L - 0.1, 10).rotateX(Math.PI / 2), X - 0.4, Y + 0.2, Z), gold);
  [-0.42, 0, 0.42].forEach((t) => box(0.14, 0.03, 0.03, X - 0.34, Y + 0.2, Z + t * L, gold, 0.005, shiny));

  // ---------- stools, with room between them to stand at the menu ----------
  BAR.stools.forEach((z) => {
    post(0.19, 0.025, BAR.stoolX, Y + 0.013, z, gold, shiny, 28);
    post(0.024, 0.62, BAR.stoolX, Y + 0.33, z, gold);
    shiny.add(place(new THREE.TorusGeometry(0.15, 0.012, 6, 28).rotateX(Math.PI / 2), BAR.stoolX, Y + 0.27, z), gold);
    solid.add(place(new THREE.CylinderGeometry(0.21, 0.19, 0.09, 28), BAR.stoolX, Y + 0.69, z), teal);
    solid.add(place(new THREE.TorusGeometry(0.2, 0.028, 8, 28).rotateX(Math.PI / 2), BAR.stoolX, Y + 0.715, z), deepTeal);
  });

  // ---------- back wall: three lit shelves of Some Smooth, and the name over it ----------
  const TALL = 2.12;
  box(0.06, TALL, L + 0.1, BX + 0.16, Y + TALL / 2, Z, ink, 0.01);
  [-1, 1].forEach((end) => box(0.34, TALL, 0.07, BX, Y + TALL / 2, Z + end * (L / 2 + 0.05), walnut, 0.01));
  box(0.36, 0.86, L + 0.02, BX, Y + 0.43, Z, walnut, 0.015);
  box(0.4, 0.05, L + 0.06, BX - 0.02, Y + 0.88, Z, marble, 0.012);
  const shelves = [0.905, 1.27, 1.63];
  shelves.forEach((up, i) => {
    if (i) box(0.26, 0.022, L, BX, Y + up - 0.011, Z, gold, 0.004, shiny);
    // Light washing down the wall behind the bottles
    box(0.012, 0.3, L - 0.04, BX + 0.125, Y + up + 0.17, Z, tint(i % 2 ? 0xffb676 : 0x57d6cf, 0.62), 0, glow);
    box(0.02, 0.012, L - 0.04, BX - 0.11, Y + up + 0.33, Z, warm, 0, glow);
  });
  // Every bottle is the same one, drawn once
  const one = buildSmoothBottle();
  const across = 9;
  const bottles = new THREE.InstancedMesh(one.geometry, one.material as THREE.Material, across * shelves.length + 5 + 12);
  bottles.castShadow = false;
  bottles.receiveShadow = false;
  bottles.frustumCulled = false;
  const at = new THREE.Matrix4();
  const spin = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const size = new THREE.Vector3(1.18, 1.18, 1.18);
  let n = 0;
  const stand = (x: number, y: number, z: number, turn: number, tip = 0) => {
    spin.setFromAxisAngle(up, turn);
    if (tip) spin.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tip));
    bottles.setMatrixAt(n++, at.compose(new THREE.Vector3(x, y, z), spin, size));
  };
  const facing = -Math.PI / 2;
  shelves.forEach((y) => {
    for (let i = 0; i < across; i++) stand(BX - 0.03, Y + y, Z - L / 2 + 0.16 + (i * (L - 0.32)) / (across - 1), facing + (rand() - 0.5) * 0.3);
  });
  // Three on ice, and two poured for whoever's sitting down
  const iceZ = Z + L / 2 - 0.36;
  [-0.14, 0, 0.14].forEach((dz, i) => stand(X + 0.02, TOP + 0.05, iceZ + dz, facing + i * 0.4 - 0.4, 0.16 - i * 0.16));
  BAR.stools.forEach((z) => stand(X - 0.16, TOP, z + 0.13, facing));

  // ---------- Smooth in the fridge: two cold rows behind the glass door at the far end ----------
  const fridgeZ = Z + L / 2 - 0.34;
  [0.14, 0.5].forEach((up) => {
    for (let i = 0; i < 6; i++) stand(BX - 0.02, Y + up, fridgeZ - 0.24 + i * 0.096, facing + (rand() - 0.5) * 0.2);
  });
  // Fridge cabinet: dark shell, lit interior, glass door facing the deck
  box(0.34, 0.86, 0.68, BX + 0.02, Y + 0.43, fridgeZ, ink, 0.015);
  box(0.02, 0.74, 0.56, BX + 0.15, Y + 0.44, fridgeZ, tint(0xbfeef2, 0.5), 0, glow);
  [0.47].forEach((up) => box(0.26, 0.015, 0.56, BX - 0.02, Y + up, fridgeZ, gold, 0.003, shiny));
  box(0.03, 0.8, 0.04, BX - 0.17, Y + 0.44, fridgeZ - 0.32, gold, 0.005, shiny);
  box(0.03, 0.8, 0.04, BX - 0.17, Y + 0.44, fridgeZ + 0.32, gold, 0.005, shiny);
  box(0.03, 0.04, 0.68, BX - 0.17, Y + 0.85, fridgeZ, gold, 0.005, shiny);
  box(0.02, 0.34, 0.025, BX - 0.2, Y + 0.5, fridgeZ + 0.27, gold, 0.005, shiny);

  // ---------- Smooth on tap: a three-tap tower on the counter, kegs behind it ----------
  const tapZ = Z - 0.62;
  post(0.035, 0.42, X + 0.08, TOP + 0.21, tapZ, gold, shiny, 14);
  box(0.09, 0.09, 0.62, X + 0.08, TOP + 0.44, tapZ, gold, 0.02, shiny);
  box(0.3, 0.02, 0.66, X - 0.02, TOP + 0.01, tapZ, ink, 0.005, shiny);
  [-0.2, 0, 0.2].forEach((dz, i) => {
    shiny.add(place(new THREE.CylinderGeometry(0.016, 0.016, 0.16, 10).rotateZ(Math.PI / 2), X - 0.02, TOP + 0.42, tapZ + dz), gold);
    post(0.011, 0.07, X - 0.09, TOP + 0.38, tapZ + dz, gold, shiny, 8);
    solid.add(place(new THREE.CylinderGeometry(0.02, 0.026, 0.13, 10), X + 0.02, TOP + 0.55, tapZ + dz), tint([0xe5488a, 0x17938e, 0xf2c230][i]));
    post(0.033, 0.09, X - 0.09, TOP + 0.055, tapZ + dz, tint([0xe5488a, 0x2fbfae, 0xffb13d][i]), shiny, 14);
  });
  [-0.18, 0.18].forEach((dz) => {
    post(0.16, 0.52, BX - 0.34, Y + 0.26, tapZ + dz, tint(0xb9c4c9), shiny, 20);
    shiny.add(place(new THREE.TorusGeometry(0.16, 0.014, 6, 24).rotateX(Math.PI / 2), BX - 0.34, Y + 0.4, tapZ + dz), gold);
  });

  // ---------- on the counter: ice, glasses, fruit ----------
  box(0.32, 0.1, 0.56, X + 0.02, TOP + 0.05, iceZ, gold, 0.03, shiny);
  for (let i = 0; i < 46; i++)
    shiny.add(place(new THREE.BoxGeometry(0.045, 0.045, 0.045).rotateX(rand() * 3).rotateY(rand() * 3), X - 0.1 + rand() * 0.24, TOP + 0.1 + rand() * 0.03, iceZ - 0.24 + rand() * 0.48), tint(0xe4f6fb, 0.94 + rand() * 0.1));
  const glasses = new THREE.MeshStandardMaterial({ color: 0xe9f7f8, transparent: true, opacity: 0.34, roughness: 0.04, depthWrite: false });
  const fridgeDoor = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.76), glasses);
  fridgeDoor.rotation.y = -Math.PI / 2;
  fridgeDoor.position.set(BX - 0.175, Y + 0.44, fridgeZ);
  fridgeDoor.renderOrder = 3;
  group.add(fridgeDoor);
  BAR.stools.forEach((z) => {
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.034, 0.15, 20, 1, true), glasses);
    glass.position.set(X - 0.18, TOP + 0.075, z - 0.06);
    glass.renderOrder = 3;
    group.add(glass);
    post(0.033, 0.095, X - 0.18, TOP + 0.05, z - 0.06, tint(0xe5488a), shiny, 18);
    solid.add(place(new THREE.CylinderGeometry(0.005, 0.005, 0.21, 6).rotateX(0.24), X - 0.17, TOP + 0.13, z - 0.05), orange);
    solid.add(place(new THREE.TorusGeometry(0.026, 0.009, 6, 16), X - 0.18, TOP + 0.155, z - 0.105, 0.5), tint(0xffb13d));
  });
  const bowlZ = Z + 0.38;
  shiny.add(place(new THREE.SphereGeometry(0.15, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.62, 1), X + 0.04, TOP + 0.1, bowlZ), ink);
  [[0, 0.13, 0], [0.07, 0.11, 0.05], [-0.07, 0.11, 0.04], [0.02, 0.11, -0.08], [-0.05, 0.12, -0.05]].forEach(([dx, dy, dz], i) =>
    solid.add(place(new THREE.SphereGeometry(0.05, 14, 10), X + 0.04 + dx, TOP + dy, bowlZ + dz), tint([0xf28a1e, 0xf2c230, 0x79b83a, 0xf28a1e, 0xf2c230][i]))
  );

  // ---------- a slatted roof over it with three lamps, and a plant either end ----------
  const HIGH = Y + 2.62;
  [[X - 0.55, Z - L / 2 - 0.2], [X - 0.55, Z + L / 2 + 0.2], [BX + 0.16, Z - L / 2 - 0.2], [BX + 0.16, Z + L / 2 + 0.2]].forEach(([x, z]) => box(0.07, HIGH - Y, 0.07, x, (HIGH + Y) / 2, z, ink, 0.01));
  const [r0, r1] = [X - 0.75, BX + 0.24];
  [-1, 1].forEach((end) => box(r1 - r0, 0.1, 0.07, (r0 + r1) / 2, HIGH, Z + end * (L / 2 + 0.2), ink, 0.01));
  for (let i = 0; i < 13; i++) box(0.05, 0.1, L + 0.7, r0 + 0.06 + (i * (r1 - r0 - 0.12)) / 12, HIGH + 0.09, Z, tint(0x8a5a38, 0.86 + rand() * 0.28), 0.008);
  [-0.62, 0, 0.62].forEach((dz) => {
    post(0.006, 0.42, X - 0.12, HIGH - 0.2, Z + dz, ink, solid, 6);
    solid.add(place(new THREE.SphereGeometry(0.12, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), X - 0.12, HIGH - 0.48, Z + dz), gold);
    glow.add(place(new THREE.SphereGeometry(0.062, 14, 10), X - 0.12, HIGH - 0.5, Z + dz), warm);
  });
  [-1, 1].forEach((end) => {
    const z = Z + end * (L / 2 + 0.42);
    post(0.17, 0.4, BX - 0.02, Y + 0.2, z, deepTeal, solid, 20);
    [0.62, 0.9].forEach((h, i) => green.add(place(leaves(rand, 0.27 - i * 0.07, 2, 70), BX - 0.02, Y + h, z), tint(0x3f7d45, 0.9 + i * 0.2)));
  });

  const finish = (joiner: Joiner, mat: THREE.Material, shadow: boolean) => {
    const mesh = new THREE.Mesh(joiner.build(), mat);
    mesh.castShadow = mesh.receiveShadow = shadow;
    group.add(mesh);
  };
  finish(solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.03 }), true);
  finish(shiny, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.5 }), true);
  finish(green, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, side: THREE.DoubleSide }), true);
  finish(glow, new THREE.MeshBasicMaterial({ vertexColors: true }), false);
  group.add(bottles);
  group.add(buildBarSnacks());

  // ---------- the name, and the menu on the counter. One picture between them ----------
  const W = 1200;
  const NAME = 250;
  const MENU = { w: 660, h: 940 };
  const sheet = drawnSurface(W, NAME + MENU.h);
  const words = quads(sheet.material, [
    { width: L + 0.02, height: ((L + 0.02) * NAME) / W, at: new THREE.Matrix4().makeRotationY(facing).setPosition(BX - 0.2, Y + 2.3, Z), crop: [0, 0, 1, NAME / (NAME + MENU.h)] },
    {
      width: 0.44,
      height: (0.44 * MENU.h) / MENU.w,
      at: new THREE.Matrix4().makeTranslation(X - 0.2, TOP + 0.345, BAR.menuZ).multiply(new THREE.Matrix4().makeRotationY(facing)).multiply(new THREE.Matrix4().makeRotationX(-0.16)),
      crop: [0, NAME / (NAME + MENU.h), MENU.w / W, 1],
    },
  ]);
  group.add(words);
  const frame = new Joiner();
  // Behind the name, and the easel behind the menu
  frame.add(place(softBox(0.06, 0.5, L + 0.12, 0.02, 1), BX - 0.165, Y + 2.3, Z), ink);
  frame.add(place(softBox(0.03, 0.68, 0.49, 0.012, 1).rotateZ(-0.16), X - 0.182, TOP + 0.345, BAR.menuZ), gold);
  frame.add(place(softBox(0.02, 0.6, 0.1, 0.006, 1).rotateZ(0.3), X - 0.02, TOP + 0.29, BAR.menuZ), ink);
  frame.add(place(softBox(0.1, 0.02, 0.46, 0.006, 1), X - 0.23, TOP + 0.012, BAR.menuZ), gold);
  finish(frame, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.2 }), true);

  const paint = () =>
    sheet.paint((ctx) => {
      ctx.fillStyle = '#0b2f32';
      ctx.fillRect(0, 0, W, NAME);
      ctx.strokeStyle = '#d9ab4e';
      ctx.lineWidth = 8;
      ctx.strokeRect(14, 14, W - 28, NAME - 28);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(125,243,255,0.75)';
      ctx.shadowBlur = 22;
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 104px ${HEADING}`;
      ctx.fillText('TheWclubbiggs', W / 2, 96, W - 90);
      ctx.shadowColor = 'rgba(255,176,84,0.8)';
      ctx.fillStyle = '#ffcf7a';
      ctx.font = `800 62px ${HEADING}`;
      ctx.fillText('Hydration Bar', W / 2, 188, W - 90);
      ctx.shadowBlur = 0;

      ctx.translate(0, NAME);
      ctx.fillStyle = '#fbf5e6';
      ctx.fillRect(0, 0, MENU.w, MENU.h);
      ctx.strokeStyle = '#d9ab4e';
      ctx.lineWidth = 6;
      ctx.strokeRect(18, 18, MENU.w - 36, MENU.h - 36);
      ctx.fillStyle = '#0c3a3d';
      ctx.font = `800 104px ${HEADING}`;
      ctx.fillText('Menu', MENU.w / 2, 112);
      ctx.font = `600 32px ${BODY}`;
      ctx.fillStyle = '#6b5a37';
      ctx.fillText("What's in the house", MENU.w / 2, 186);
      let y = 254;
      HOUSE_MENU.forEach(({ title, items }) => {
        ctx.fillStyle = '#c2531f';
        ctx.font = `800 40px ${HEADING}`;
        ctx.fillText(title, MENU.w / 2, y);
        ctx.fillStyle = '#1b1815';
        ctx.font = `600 29px ${BODY}`;
        // Two lines of names, as many as fit
        const names = items.map((item) => item.name);
        const half = Math.ceil(names.length / 2);
        [names.slice(0, half), names.slice(half)].filter((line) => line.length).forEach((line, i) => ctx.fillText(line.join(', '), MENU.w / 2, y + 42 + i * 36, MENU.w - 80));
        y += 132;
      });
    });
  paint();
  void siteFonts().then(paint, () => undefined);
  return group;
}
