/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { Joiner, leaves, place, seeded, tint, type Tint } from '../squads/shapes';
import { DOOR } from './buildBackyard';
import { BACK_WAY, CLOSET, DEEPER, FRONT_DOOR, HALL, HALL_DOORWAY, LANDING_DOORWAY, LANDING_WAY, STAIRS } from './houseSize';
import { gridCrop, quads, type Quad } from './quads';
import { softBox } from './softBox';
import { drawnSurface, HEADING, siteFonts } from './wallPictures';

export interface EntryHallHandle {
  group: THREE.Group;
  /** The door itself, and an unseen shape over it that's easier to tap */
  door: THREE.Object3D;
  /** Parts that move, which must not be joined with the rest of the house */
  moving: THREE.Object3D[];
  /** Swings the door open while someone's at it. `near` is how far away he is, in metres. */
  update: (dt: number, near: number) => void;
}

interface HallMaterials {
  black: THREE.Material;
  gold: THREE.Material;
  glow: THREE.Material;
  plaster: THREE.Material;
}

/** Room names over the doorways: what's through it, where, and which way the sign faces (0 is the driveway) */
const SIGNS: { text: string; at: [number, number, number]; turn: number; wide?: number }[] = (() => {
  const backZ = (BACK_WAY.z1 - 3.6) / 2;
  const over = HALL_DOORWAY.top + 0.26;
  const hallZ = (HALL_DOORWAY.z0 + HALL_DOORWAY.z1) / 2;
  const landingZ = (LANDING_DOORWAY.z0 + LANDING_DOORWAY.z1) / 2;
  const LEFT = -Math.PI / 2;
  const RIGHT = Math.PI / 2;
  const BACK = Math.PI;
  return [
    // In the entry hall
    { text: 'Showroom', at: [-0.83, over, hallZ], turn: LEFT },
    { text: 'UGC Studio', at: [-3.17, over, hallZ], turn: RIGHT },
    { text: 'Front door', at: [FRONT_DOOR.x, 2.86, HALL.z1 - 0.02], turn: BACK },
    // Coming back the other way
    { text: 'Entry hall', at: [-0.53, over, hallZ], turn: RIGHT },
    { text: 'Entry hall', at: [-3.31, over, hallZ], turn: LEFT },
    // Behind the stairs
    { text: 'UGC Studio', at: [-0.53, 2.6, backZ], turn: RIGHT },
    { text: 'Showroom', at: [-0.86, 2.6, backZ], turn: LEFT },
    { text: 'River & field', at: [(DOOR.x0 + DOOR.x1) / 2, 2.6, -3.62], turn: 0 },
    // Upstairs
    { text: 'Museum', at: [-0.54, 5.99, (LANDING_WAY.z1 - 3.63) / 2], turn: RIGHT },
    { text: 'Loft', at: [-0.87, 5.99, (LANDING_WAY.z1 - 3.63) / 2], turn: LEFT },
    { text: 'Museum', at: [-0.54, 6.12, landingZ], turn: RIGHT },
    { text: 'Loft', at: [-0.87, 6.12, landingZ], turn: LEFT },
    { text: 'Walk-in closet', at: [CLOSET.x0 - 0.03, CLOSET.floor + (CLOSET.height + CLOSET.door.top) / 2 - 0.01, (CLOSET.door.z0 + CLOSET.door.z1) / 2], turn: LEFT },
    // On the wall at the foot of the stairs, out of the way of the camera following him up
    { text: 'Loft & Museum', at: [-0.53, 1.68, (STAIRS.foot + HALL_DOORWAY.z0) / 2], turn: RIGHT, wide: 0.74 },
  ];
})();
const COLS = 2;

/** The entry hall, the front door that opens into it, the walkway up to that, and a name over every doorway in the house. */
export function buildEntryHall({ black, gold, glow, plaster }: HallMaterials): EntryHallHandle {
  const group = new THREE.Group();
  const solid = new Joiner();
  const lit = new Joiner();
  const rand = seeded(17);
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: Tint, round = 0.015, to = solid, turn = 0) =>
    to.add(place(softBox(w, h, d, Math.min(round, w / 3, h / 3, d / 3), 1), x, y, z, turn), color);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = group) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    to.add(mesh);
    return mesh;
  };
  const midX = (HALL.x0 + HALL.x1) / 2;
  const midZ = (HALL.z0 + HALL.z1) / 2;
  const ink = tint(0x1b1f26);
  const brass = tint(0xd2a84c);
  const stone = tint(0xd9d3c7);

  // ---------- the hall ----------
  for (let z = HALL.z0; z < HALL.z1 - 0.01; z += 0.5)
    for (let x = HALL.x0; x < HALL.x1 - 0.01; x += 0.5) {
      const w = Math.min(0.5, HALL.x1 - x);
      const d = Math.min(0.5, HALL.z1 - z);
      const dark = (Math.round((x - HALL.x0) / 0.5) + Math.round((z - HALL.z0) / 0.5)) % 2;
      box(w - 0.006, 0.05, d - 0.006, x + w / 2, 0.035, z + d / 2, dark ? tint(0x155a55, 0.9 + rand() * 0.2) : tint(0xf0eadc, 0.94 + rand() * 0.08), 0);
    }
  add(new THREE.BoxGeometry(HALL.x1 - HALL.x0, 3.1, 0.05), plaster, midX, 1.6, HALL.z0 - 0.02);
  // A long runner from the door
  box(1.5, 0.014, 3.3, FRONT_DOOR.x, 0.068, 4.1, tint(0x0f3732), 0.004);
  [-0.69, 0.69].forEach((dx) => box(0.05, 0.016, 3.3, FRONT_DOOR.x + dx, 0.069, 4.1, brass, 0));
  // A narrow table at the end of it, with a round mirror over it and a lamp
  box(1.35, 0.05, 0.34, midX, 0.86, HALL.z0 + 0.22, tint(0x6a452b));
  [-0.58, 0.58].forEach((dx) => box(0.05, 0.8, 0.28, midX + dx, 0.45, HALL.z0 + 0.22, ink));
  solid.add(place(new THREE.TorusGeometry(0.44, 0.035, 12, 48), midX, 1.78, HALL.z0 + 0.03), brass);
  solid.add(place(new THREE.CylinderGeometry(0.05, 0.08, 0.26, 16), midX + 0.48, 1.01, HALL.z0 + 0.22), brass);
  lit.add(place(new THREE.SphereGeometry(0.12, 20, 14), midX + 0.48, 1.24, HALL.z0 + 0.22), tint(0xffd9a0, 1.25));
  const mirror = new THREE.MeshStandardMaterial({ color: 0xdfeaf0, roughness: 0.05, metalness: 0.95, envMapIntensity: 1.3 });
  add(new THREE.CircleGeometry(0.43, 40), mirror, midX, 1.78, HALL.z0 + 0.025);
  // One tall plant, in the far corner, clear of the doors and the doorways
  solid.add(place(new THREE.CylinderGeometry(0.2, 0.15, 0.42, 20), HALL.x0 + 0.27, 0.27, HALL.z0 + 0.3), ink);
  const green = new Joiner();
  [0.9, 1.3, 1.7].forEach((y, i) => green.add(place(leaves(rand, 0.26 - i * 0.04, 2, 70), HALL.x0 + 0.27, y, HALL.z0 + 0.3), tint(0x3f7048, 0.85 + i * 0.12)));
  // Two steel lamps
  [3.1, 5.1].forEach((z) => {
    solid.add(place(new THREE.CylinderGeometry(0.01, 0.01, 0.36, 6), midX, 2.98, z), ink);
    solid.add(place(new THREE.CylinderGeometry(0.05, 0.2, 0.18, 20), midX, 2.76, z), ink);
    lit.add(place(new THREE.CylinderGeometry(0.17, 0.17, 0.012, 20), midX, 2.67, z), tint(0xffe2b4, 1.3));
  });

  // Trim round the doorways, so they read as ways through
  const frame = (x: number, z0: number, z1: number, floor: number, top: number, deep: number) => {
    [z0, z1].forEach((z) => box(deep, top - floor, 0.07, x, (floor + top) / 2, z, ink, 0.01));
    box(deep, 0.07, z1 - z0 + 0.07, x, top, (z0 + z1) / 2, ink, 0.01);
  };
  frame(-0.68, HALL_DOORWAY.z0, HALL_DOORWAY.z1, 0.05, HALL_DOORWAY.top, 0.3);
  frame(-3.24, HALL_DOORWAY.z0, HALL_DOORWAY.z1, 0.05, HALL_DOORWAY.top, 0.14);
  frame(-0.68, -3.58, BACK_WAY.z1, 0.05, 2.35, 0.3);
  frame(-0.7, LANDING_DOORWAY.z0, LANDING_DOORWAY.z1, 3.6, 5.88, 0.32);

  // ---------- the front doors, a pair that open from the middle ----------
  const { x: doorX, z: doorZ, width, top } = FRONT_DOOR;
  [-1, 1].forEach((side) => box(0.07, top - 0.1, 0.26, doorX + side * (width / 2 + 0.01), (top + 0.1) / 2, doorZ - 0.12, ink, 0.01));
  box(width + 0.09, 0.07, 0.26, doorX, top, doorZ - 0.12, ink, 0.01);
  const wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.08 });
  const wide = width / 2 - 0.035;
  const tall = top - 0.2;
  // `side` is -1 for the left one, hung on the left, and 1 for the right
  const hinges = [-1, 1].map((side) => {
    const hinge = new THREE.Group();
    hinge.position.set(doorX + side * (width / 2 - 0.03), 0.14, doorZ - 0.06);
    group.add(hinge);
    const leaf = new Joiner();
    const planks = 6;
    box(wide, tall, 0.05, (-side * wide) / 2, tall / 2, 0, tint(0x3a2416), 0.01, leaf);
    for (let i = 0; i < planks; i++)
      [-0.03, 0.03].forEach((z) => box(wide / planks - 0.008, tall - 0.04, 0.014, (-side * (i + 0.5) * wide) / planks, tall / 2, z, tint(0x8a5530, 0.88 + rand() * 0.26), 0.004, leaf));
    // A long brass pull on each face, by the middle
    const pull = -side * (wide - 0.12);
    [-0.095, 0.095].forEach((z) => {
      leaf.add(place(new THREE.CylinderGeometry(0.018, 0.018, 1.25, 14), pull, tall * 0.5, z), brass);
      [-0.5, 0.5].forEach((dy) => leaf.add(place(new THREE.CylinderGeometry(0.01, 0.01, 0.07, 8).rotateX(Math.PI / 2), pull, tall * 0.5 + dy, z * 0.66), brass));
    });
    const leafMesh = new THREE.Mesh(leaf.build(), wood);
    leafMesh.castShadow = leafMesh.receiveShadow = true;
    hinge.add(leafMesh);
    return hinge;
  });
  // Nothing to see: what a finger lands on, whether it's open or not
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.1, top, 0.3),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
  );
  door.position.set(doorX, top / 2 + 0.1, doorZ);
  door.userData.navPassable = true;
  group.add(door);

  // ---------- the walkway from the street ----------
  const curb = 6.62 + DEEPER;
  const wayStart = 1.86 + DEEPER;
  const slab = 0.62;
  for (let z = wayStart; z < curb - 0.1; z += slab) box(1.85, 0.05, slab - 0.05, doorX, 0.045, z + slab / 2, tint(0xd9d3c7, 0.95 + rand() * 0.08), 0.012);
  // Light along both edges, broken where the seal is set into the stone
  [-0.97, 0.97].forEach((dx) => {
    box(0.05, 0.03, curb - wayStart, doorX + dx, 0.04, (curb + wayStart) / 2, stone, 0);
    box(0.025, 0.012, curb - wayStart, doorX + dx, 0.061, (curb + wayStart) / 2, tint(0xffdca8, 1.25), 0, lit);
  });

  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05 });
  const leafy = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, side: THREE.DoubleSide });
  const shine = new THREE.MeshBasicMaterial({ vertexColors: true });
  const finish = (joiner: Joiner, mat: THREE.Material, shadow: boolean) => {
    const mesh = new THREE.Mesh(joiner.build(), mat);
    mesh.castShadow = mesh.receiveShadow = shadow;
    group.add(mesh);
  };

  // ---------- names over the doorways ----------
  const names = [...new Set(SIGNS.map((sign) => sign.text))];
  const rows = Math.ceil(names.length / COLS);
  const W = 560;
  const H = 128;
  const board = drawnSurface(W * COLS, H * rows);
  const paintNames = () =>
    board.paint((ctx) =>
      names.forEach((name, i) => {
        const x = (i % COLS) * W;
        const y = Math.floor(i / COLS) * H;
        ctx.fillStyle = '#0c2f31';
        ctx.fillRect(x, y, W, H);
        ctx.strokeStyle = '#d8b15a';
        ctx.lineWidth = 5;
        ctx.strokeRect(x + 9, y + 9, W - 18, H - 18);
        ctx.fillStyle = '#ffe9b0';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `800 70px ${HEADING}`;
        ctx.fillText(name, x + W / 2, y + H / 2 + 4, W - 60);
      })
    );
  paintNames();
  void siteFonts().then(paintNames, () => undefined);
  const faces: Quad[] = SIGNS.map(({ text, at, turn, wide: w = 0.92 }) => ({
    width: w,
    height: (w * H) / W,
    at: new THREE.Matrix4()
      .makeRotationY(turn)
      .setPosition(at[0] + Math.sin(turn) * 0.022, at[1], at[2] + Math.cos(turn) * 0.022),
    crop: gridCrop(names.indexOf(text), COLS, rows),
  }));
  SIGNS.forEach(({ at, turn, wide: w = 0.92 }) => box(w + 0.03, (w * H) / W + 0.03, 0.035, at[0], at[1], at[2], brass, 0.008, solid, turn));
  // The one by the stairs hangs from the ceiling
  [-0.42, 0.42].forEach((dx) => solid.add(place(new THREE.CylinderGeometry(0.008, 0.008, 0.36, 6), 0.24 + dx, 3.02, 0.98), ink));
  group.add(quads(board.material, faces));

  finish(solid, paint, true);
  finish(green, leafy, true);
  finish(lit, shine, false);
  void gold;
  void black;
  void glow;

  let open = 0;
  return {
    group,
    door,
    moving: hinges,
    update: (dt, near) => {
      const want = near < 1.7 ? 1 : near > 2.1 ? 0 : open > 0.5 ? 1 : 0;
      if (Math.abs(open - want) < 0.001) return;
      open = THREE.MathUtils.damp(open, want, 5, dt);
      if (Math.abs(open - want) < 0.002) open = want;
      // Both swing in, back against the hall's walls
      hinges.forEach((hinge, i) => (hinge.rotation.y = (i ? -1 : 1) * open * 1.55));
    },
  };
}
