/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { Joiner, place, tint, type Tint } from '../squads/shapes';
import { createContactShadows } from './contactShadows';
import { BODY, HEADING, drawnSurface, siteFonts } from './wallPictures';
import { GARAGE, GARAGE_DOOR, TALL_HALL, TRUCK } from './houseSize';
import { drawMural, MURAL } from './mural';
import { createSolidTigerEpoxyFloor } from './marble';
import { quads } from './quads';
import { softBox } from './softBox';

interface GarageMaterials {
  concrete: THREE.Material;
  black: THREE.Material;
  glass: THREE.Material;
  brick: THREE.Material;
  floor: THREE.Material;
}

export interface GarageHandle {
  group: THREE.Group;
  /** What Biggs walks round */
  obstacles: THREE.Object3D[];
  /** Parts that move, which must not be joined with the rest of the house */
  moving: THREE.Object3D[];
  /** Rolls the glass door up: 0 shut, 1 open */
  setDoorOpen: (amount: number) => void;
}

const FLOOR = 0.06;
/** Where the smiley hangs: its middle, how big across, and how far off the back wall */
const SMILEY = { x: TRUCK.x, y: 3.95, r: 1.32 };

/**
 * The garage end of the studio: as tall as the hall it opens into, with a glass door at the front, the truck parked
 * on a turntable, and a neon smiley over it. "The world is yours" is painted on the outside.
 */
export function buildGarage(mats: GarageMaterials, walls: THREE.Group): GarageHandle {
  const group = new THREE.Group();
  const obstacles: THREE.Object3D[] = [];
  const { x0, x1, z0, z1, top } = GARAGE;
  const midX = (x0 + x1) / 2;
  const midZ = (z0 + z1) / 2;
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = walls) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    to.add(mesh);
    return mesh;
  };

  // ---------- the shell ----------
  const dark = new THREE.MeshStandardMaterial({ color: 0x14191c, roughness: 0.92 });
  box(0.24, top, z1 - z0 + 0.36, mats.concrete, x0 - 0.12, top / 2, midZ);
  box(x1 - x0 + 0.24, top, 0.24, mats.concrete, midX - 0.12, top / 2, z0 - 0.12);
  // Under the museum it's only one floor tall
  box(0.2, top - 3.2, 0.2, mats.concrete, x1 + 0.02, (top + 3.2) / 2, z0 + 0.1);
  box(0.03, top - 0.1, z1 - z0, mats.brick, x0 + 0.015, top / 2, midZ);
  box(x1 - x0, top - 0.1, 0.03, dark, midX, top / 2, z0 + 0.015);
  // The front, round the door
  const front = (ax: number, bx: number, ay: number, by: number) => box(bx - ax, by - ay, 0.24, mats.concrete, (ax + bx) / 2, (ay + by) / 2, z1);
  front(x0 - 0.24, GARAGE_DOOR.x0, 0.03, GARAGE_DOOR.top);
  front(GARAGE_DOOR.x1, x1 + 0.12, 0.03, GARAGE_DOOR.top);
  front(x0 - 0.24, x1 + 0.12, GARAGE_DOOR.top, top);
  box(x1 - x0 + 0.62, 0.34, z1 - z0 + 0.62, mats.concrete, midX - 0.1, top + 0.17, midZ);

  // The floor carries on from the hall's
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 0.2, z1 - z0), mats.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(midX + 0.05, FLOOR - 0.001, midZ);
  floor.receiveShadow = true;
  group.add(floor);
  // The wall design on the garage floor too, but SOLID tiger print epoxy —
  // the see-through version glitched on Mike's phone. Fully opaque. Top
  // flush at FLOOR, so the turntable, bay lines, glow, platform and
  // walking/driving heights are all exactly as they were, markings on top
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 0.2, 0.02, z1 - z0), createSolidTigerEpoxyFloor());
  sheet.name = 'garage floor, solid tiger print epoxy';
  sheet.position.set(midX + 0.05, FLOOR - 0.01, midZ);
  sheet.receiveShadow = true;
  group.add(sheet);

  // ---------- steel, and the door ----------
  const steel = new Joiner();
  const ink = tint(0x15181c);
  const bar = (w: number, h: number, d: number, x: number, y: number, z: number, color: Tint = ink) =>
    steel.add(place(new THREE.BoxGeometry(w, h, d), x, y, z), color);
  // Posts and a beam where the old outside wall was
  [z0 + 0.12, TALL_HALL.z0 + 0.02, z1 - 0.12].forEach((z) => {
    bar(0.05, z < 0 ? 3.15 : top, 0.24, x1 + 0.1, (z < 0 ? 3.15 : top) / 2, z);
    [-0.11, 0.11].forEach((dz) => bar(0.22, z < 0 ? 3.15 : top, 0.03, x1 + 0.1, (z < 0 ? 3.15 : top) / 2, z + dz));
  });
  bar(0.24, 0.34, z1 - TALL_HALL.z0, x1 + 0.1, top - 0.2, (z1 + TALL_HALL.z0) / 2);
  bar(0.24, 0.3, TALL_HALL.z0 - z0, x1 + 0.1, 3.05, (TALL_HALL.z0 + z0) / 2);
  [0.9, 2.9, 4.9, 6.7].forEach((z) => {
    [-0.14, 0.14].forEach((dy) => bar(x1 - x0, 0.04, 0.18, midX, top - 0.24 + dy, z));
    bar(x1 - x0, 0.28, 0.04, midX, top - 0.24, z);
  });
  const doorW = GARAGE_DOOR.x1 - GARAGE_DOOR.x0;
  const doorX = (GARAGE_DOOR.x0 + GARAGE_DOOR.x1) / 2;
  // The door itself, on its own so it can roll up when he drives out
  const doorSteel = new Joiner();
  const doorBar = (w: number, h: number, d: number, x: number, y: number, z: number) =>
    doorSteel.add(place(new THREE.BoxGeometry(w, h, d), x, y, z), ink);
  for (let i = 0; i <= 5; i += 1) doorBar(doorW, i % 5 ? 0.07 : 0.12, 0.07, doorX, 0.09 + (i / 5) * (GARAGE_DOOR.top - 0.14), z1 - 0.02);
  for (let i = 0; i <= 4; i += 1) doorBar(i % 4 ? 0.06 : 0.12, GARAGE_DOOR.top, 0.07, GARAGE_DOOR.x0 + (i / 4) * doorW, GARAGE_DOOR.top / 2, z1 - 0.02);
  // Its rails
  [GARAGE_DOOR.x0 - 0.1, GARAGE_DOOR.x1 + 0.1].forEach((x) => {
    bar(0.05, GARAGE_DOOR.top + 0.2, 0.05, x, GARAGE_DOOR.top / 2, z1 - 0.22);
  });
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.18 });
  const steelMesh = new THREE.Mesh(steel.build(), paint);
  steelMesh.castShadow = steelMesh.receiveShadow = true;
  steelMesh.userData.navPassable = true;
  walls.add(steelMesh);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(doorW, GARAGE_DOOR.top), mats.glass);
  pane.position.set(doorX, GARAGE_DOOR.top / 2, z1 + 0.02);
  pane.renderOrder = 2;
  const doorGroup = new THREE.Group();
  const doorMesh = new THREE.Mesh(doorSteel.build(), paint);
  doorMesh.castShadow = doorMesh.receiveShadow = true;
  doorMesh.userData.navPassable = true;
  doorGroup.add(doorMesh, pane);
  walls.add(doorGroup); // with the walls, so cutaway takes it too

  // ---------- what's in it ----------
  const kit = new Joiner();
  const soft = (w: number, h: number, d: number, x: number, y: number, z: number, color: Tint, round = 0.02) =>
    kit.add(place(softBox(w, h, d, Math.min(round, w / 3, h / 3, d / 3), 2), x, y, z), color);
  const round = (r: number, h: number, x: number, y: number, z: number, color: Tint, r2 = r, seg = 32) =>
    kit.add(place(new THREE.CylinderGeometry(r, r2, h, seg), x, y, z), color);
  const teal = tint(0x17938e);
  const deep = tint(0x0c3a3d);
  const gold = tint(0xe0ad45);
  const cream = tint(0xf1e8d8);
  const steelGrey = tint(0xb9c0c5);
  const orange = tint(0xe2622a);

  // A turntable for the truck, flush enough to walk over
  round(2.14, 0.04, TRUCK.x, FLOOR + 0.02, TRUCK.z, tint(0x23282d), 2.18, 72);
  kit.add(place(new THREE.TorusGeometry(2.1, 0.03, 6, 88).rotateX(Math.PI / 2).scale(1, 0.4, 1), TRUCK.x, FLOOR + 0.042, TRUCK.z), gold);
  // Teal lines either side of the bay, out to the door
  [-1.55, 1.55].forEach((dx) => soft(0.1, 0.008, z1 - TRUCK.z - 1.6, TRUCK.x + dx, FLOOR + 0.004, (z1 + TRUCK.z + 1.6) / 2 - 0.1, teal, 0));

  // Tool chest and bench down the left wall
  const benchX = x0 + 0.38;
  const chest = (z: number, wide: number, tall: number, color: Tint, rows: number) => {
    soft(0.62, tall, wide, benchX, FLOOR + 0.09 + tall / 2, z, color, 0.03);
    [-1, 1].forEach((s) => [-0.2, 0.2].forEach((dx) => round(0.05, 0.08, benchX + dx, FLOOR + 0.05, z + s * (wide / 2 - 0.12), ink, 0.05, 14)));
    for (let i = 0; i < rows; i += 1) {
      const y = FLOOR + 0.16 + ((i + 0.5) * (tall - 0.12)) / rows;
      soft(0.012, (tall - 0.12) / rows - 0.03, wide - 0.08, benchX + 0.312, y, z, color, 0.004);
      soft(0.03, 0.02, wide - 0.3, benchX + 0.33, y + (tall - 0.12) / rows / 2 - 0.06, z, steelGrey, 0.008);
    }
  };
  chest(0.75, 1.3, 0.92, teal, 5);
  chest(2.15, 1.3, 0.92, deep, 4);
  soft(0.7, 0.06, 2.8, benchX, FLOOR + 1.04, 1.45, tint(0x8a5a38), 0.012);
  // On the bench: a vise, a red-lidded can, a stack of spray cans
  soft(0.16, 0.14, 0.26, benchX + 0.12, FLOOR + 1.14, 2.55, steelGrey, 0.02);
  [0, 0.1, 0.2, 0.3].forEach((dz, i) => {
    round(0.035, 0.18, benchX - 0.12, FLOOR + 1.16, 0.4 + dz, [teal, orange, gold, cream][i], 0.035, 16);
    round(0.02, 0.03, benchX - 0.12, FLOOR + 1.265, 0.4 + dz, cream, 0.03, 12);
  });
  // A board of tools over it
  soft(0.03, 1.15, 2.7, x0 + 0.05, 1.98, 1.45, tint(0x2b3238), 0.01);
  const hang = (z: number, y: number, long: number, color: Tint, head: 'wrench' | 'hammer' | 'driver') => {
    soft(0.03, long, 0.045, x0 + 0.085, y, z, head === 'wrench' ? steelGrey : color, 0.012);
    if (head === 'wrench') [-1, 1].forEach((s) => kit.add(place(new THREE.TorusGeometry(0.05, 0.02, 8, 18, 5).rotateZ(s > 0 ? 2.2 : -0.9).rotateY(Math.PI / 2), x0 + 0.085, y + (s * long) / 2, z), steelGrey));
    if (head === 'hammer') soft(0.06, 0.07, 0.2, x0 + 0.09, y + long / 2, z, steelGrey, 0.015);
    if (head === 'driver') soft(0.055, long * 0.4, 0.07, x0 + 0.09, y + long * 0.36, z, color, 0.02);
  };
  [0.3, 0.48, 0.64, 0.78].forEach((z, i) => hang(z, 2.12, 0.52 - i * 0.08, steelGrey, 'wrench'));
  [1.1, 1.4].forEach((z, i) => hang(z, 2.08, 0.42, i ? orange : tint(0x8a5a38), 'hammer'));
  [1.7, 1.84, 1.98, 2.12, 2.26].forEach((z, i) => hang(z, 2.12, 0.34, [teal, orange, gold, cream, teal][i], 'driver'));

  // Spare tires, and a jack
  [0, 1, 2].forEach((i) => {
    const y = FLOOR + 0.13 + i * 0.255;
    kit.add(place(new THREE.TorusGeometry(0.3, 0.13, 12, 30).rotateX(Math.PI / 2), x0 + 0.62, y, z0 + 0.62), tint(0x1a1c1f));
    if (i === 2) round(0.2, 0.05, x0 + 0.62, y + 0.02, z0 + 0.62, gold);
  });
  soft(0.34, 0.12, 0.72, TRUCK.x + 1.62, FLOOR + 0.1, z0 + 0.75, orange, 0.03);
  round(0.022, 0.9, TRUCK.x + 1.62, FLOOR + 0.55, z0 + 0.42, steelGrey, 0.022, 10);

  const kitMesh = new THREE.Mesh(kit.build(), paint);
  kitMesh.castShadow = kitMesh.receiveShadow = true;
  kitMesh.userData.navPassable = true; // its solid parts are in villaNav.ts, so he can walk between them
  group.add(kitMesh);

  // Long lamps over the truck
  const lit = new Joiner();
  const shades = new Joiner();
  [-0.95, 0.95].forEach((dx) => {
    shades.add(place(softBox(0.2, 0.08, 3.4, 0.02, 1), TRUCK.x + dx, 5.62, TRUCK.z), ink);
    lit.add(place(softBox(0.13, 0.03, 3.3, 0.012, 1), TRUCK.x + dx, 5.57, TRUCK.z), tint(0xfff1d6, 1.2));
    [-1.3, 1.3].forEach((dz) => shades.add(place(new THREE.CylinderGeometry(0.01, 0.01, 0.7, 6), TRUCK.x + dx, 6, TRUCK.z + dz), ink));
  });

  // ---------- the neon smiley ----------
  const { x: sx, y: sy, r } = SMILEY;
  const wall = z0 + 0.03;
  const yellow = tint(0xffc61a, 1.25);
  const white = tint(0xeaf7ff, 1.35);
  const amber = tint(0xb87400);
  const pale = tint(0x7f9aa6);
  /** A lit tube on a painted track behind it */
  const tube = (radius: number, from: number, to: number, x: number, y: number, fat: number, glow: Tint, track: Tint, tall = 1) => {
    const arc = (thick: number, z: number, flat: number) =>
      new THREE.TorusGeometry(radius, thick, 10, Math.max(20, Math.round((to - from) * 26)), to - from).rotateZ(from).scale(1, tall, flat).translate(x, y, z);
    shades.add(arc(fat * 3.1, wall + 0.05, 0.4), track);
    lit.add(arc(fat, wall + 0.13, 1), glow);
  };
  tube(r, -Math.PI / 2 + 0.05, (Math.PI * 3) / 2 - 0.05, sx, sy, 0.032, yellow, amber);
  [-0.44, 0.44].forEach((dx) => tube(0.17, 0, Math.PI * 2, sx + dx, sy + 0.4, 0.024, white, pale, 1.45));
  tube(0.74, Math.PI + 0.3, Math.PI * 2 - 0.3, sx, sy - 0.02, 0.03, white, pale);
  const shadeMesh = new THREE.Mesh(shades.build(), paint);
  const litMesh = new THREE.Mesh(lit.build(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  [shadeMesh, litMesh].forEach((mesh) => {
    mesh.userData.navPassable = true;
    group.add(mesh);
  });
  // The light it throws on the wall, and on the floor in front of it
  const halo = drawnSurface(256, 256, true);
  halo.paint((ctx, w) => {
    const spread = ctx.createRadialGradient(w / 2, w / 2, w * 0.08, w / 2, w / 2, w / 2);
    spread.addColorStop(0, 'rgba(190,225,255,0.34)');
    spread.addColorStop(0.45, 'rgba(255,205,70,0.30)');
    spread.addColorStop(0.62, 'rgba(255,186,30,0.42)');
    spread.addColorStop(1, 'rgba(255,170,20,0)');
    ctx.fillStyle = spread;
    ctx.fillRect(0, 0, w, w);
  });
  halo.material.blending = THREE.AdditiveBlending;
  halo.material.depthWrite = false;
  const glow = quads(halo.material, [
    { width: r * 4, height: r * 4, at: new THREE.Matrix4().makeTranslation(sx, sy, wall + 0.01) },
    { width: 5, height: 3.2, at: new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(sx, FLOOR + 0.012, z0 + 1.2) },
  ]);
  glow.renderOrder = 1;
  glow.userData.navPassable = true;
  group.add(glow);

  // ---------- the world is yours ----------
  const mural = drawnSurface(MURAL.w, MURAL.h);
  const paintMural = () => mural.paint((ctx) => drawMural(ctx));
  paintMural();
  void siteFonts().then(paintMural);
  // Lit like a wall, not like a screen
  const muralPaint = new THREE.MeshStandardMaterial({
    map: mural.material.map,
    roughness: 0.9,
    emissive: 0xffffff,
    emissiveMap: mural.material.map,
    emissiveIntensity: 0.55,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  muralPaint.addEventListener('dispose', () => mural.material.dispose());
  const shape = MURAL.w / MURAL.h;
  // Outside copies trimmed to the walls they sit on (they used to spill past
  // the corners) and stood 35mm proud of the concrete so they can't z-fight
  // or flicker at a grazing phone angle
  const overDoor = Math.min(top - GARAGE_DOOR.top - 0.2, (x1 - x0 - 0.2) / shape);
  const alongSide = Math.min((z1 - z0 - 0.2) / shape, top - 0.5);
  const outsideMural = quads(muralPaint, [
    { width: overDoor * shape, height: overDoor, at: new THREE.Matrix4().makeTranslation(midX, GARAGE_DOOR.top + 0.1 + overDoor / 2, z1 + 0.155) },
    { width: alongSide * shape, height: alongSide, at: new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(x0 - 0.275, top - 0.25 - alongSide / 2, midZ) },
  ]);
  outsideMural.name = 'THE WORLD IS YOURS mural (outside)';
  outsideMural.frustumCulled = false;
  outsideMural.renderOrder = 1;
  outsideMural.userData.navPassable = true;
  walls.add(outsideMural);
  // Same mural inside, big on the west brick wall, in the room group (not
  // the cutaway walls) so it shows from inside the garage at phone size.
  // Raised so the whole bottom line clears the tool board over the bench
  // (board top y2.56; "YOURS" now sits at y2.59–3.60) and the truck roof.
  const insideMural = quads(muralPaint, [
    { width: 6.2, height: 6.2 / shape, at: new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(x0 + 0.055, 4.25, midZ + 0.4) },
  ]);
  insideMural.name = 'THE WORLD IS YOURS mural (inside garage)';
  insideMural.frustumCulled = false;
  insideMural.renderOrder = 1;
  insideMural.userData.navPassable = true;
  group.add(insideMural);

  // A bay number on the back wall
  const plate = drawnSurface(512, 160, true);
  const paintPlate = () =>
    plate.paint((ctx) => {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f1e8d8';
      ctx.font = `800 84px ${HEADING}`;
      ctx.fillText('Garage 717', 12, 60, 488);
      ctx.fillStyle = '#23b3ab';
      ctx.font = `600 34px ${BODY}`;
      ctx.fillText('The W Club, Nashville', 14, 126, 480);
    });
  paintPlate();
  void siteFonts().then(paintPlate);
  const sign = quads(plate.material, [{ width: 1.5, height: 0.47, at: new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(x0 + 0.045, 3.1, 1.45) }]);
  sign.userData.navPassable = true;
  group.add(sign);

  const shade = createContactShadows();
  shade.patch(TRUCK.x, TRUCK.z, 1.7, 3.7, FLOOR + 0.05, 0.75);
  shade.patch(benchX, 1.45, 0.8, 2.9, FLOOR + 0.004, 0.5);
  shade.alongWall(midX, z0 + 0.03, x1 - x0, FLOOR + 0.004);
  shade.group.userData.navPassable = true;
  group.add(shade.group);

  return {
    group,
    obstacles,
    moving: [doorGroup],
    setDoorOpen: (amount) => {
      doorGroup.position.y = Math.min(1, Math.max(0, amount)) * (GARAGE_DOOR.top - 0.12);
    },
  };
}
