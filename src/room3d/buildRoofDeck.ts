/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { Joiner, leaves, place, seeded, tint, type Tint } from '../squads/shapes';
import { buildHydrationBar } from './buildHydrationBar';
import { buildAquarium } from './buildAquarium';
import { buildRoofPond } from './buildRoofPond';
import { ROOF, LEDGE, ROOF_POND, BAR_GLASS, around } from './houseSize';
import { createEpoxyTigerFloor, createEpoxyTigerWall, createMarbleFloors } from './marble';
import { buildCoatedLogo } from './buildStorefrontSign';
import { softBox } from './softBox';

export interface RoofDeckHandle {
  /** What's on the roof. It comes off with it. */
  top: THREE.Group;
  /** The steps up from the loft */
  steps: THREE.Group;
  /** The sofa, for tapping */
  sofa: THREE.Object3D;
  /** The hydration bar, for tapping */
  bar: THREE.Object3D;
  /** The walk-on glass floor window in the deck (no tank up here) */
  pond: THREE.Group;
  /** The one staircase fish tank, built into the wall and floor */
  aquarium: THREE.Group;
  /** The cushion on the front edge */
  ledge: THREE.Object3D;
}

/** A deck on the roof with a big sofa facing the back, over the river and the field, a bar at the front, and steps up to it from the loft. */
export function buildRoofDeck(): RoofDeckHandle {
  const top = new THREE.Group();
  const steps = new THREE.Group();
  const rand = seeded(63);
  const solid = new Joiner();
  const green = new Joiner();
  const glow = new Joiner();
  const box = (to: Joiner, w: number, h: number, d: number, x: number, y: number, z: number, color: Tint, round = 0.02) =>
    to.add(place(softBox(w, h, d, Math.min(round, w / 3, h / 3, d / 3), 2), x, y, z), color);
  const ink = tint(0x1b1f26);
  const cream = tint(0xf1e8d8);
  const teal = tint(0x17938e);
  const orange = tint(0xe2622a);
  const Y = ROOF.y;
  const { x0, x1, z0, z1 } = ROOF.deck;
  const midX = (x0 + x1) / 2;

  // One seamless sheet of Mike's teal epoxy, and a black edge. No boards.
  // Laid in four pieces round the glass floor window; the pour is mapped in house
  // metres, so the joins don't show.
  // Cut round the glass floor window and round the bar's see-through floor
  const pieces: [number, number, number, number][] = around(ROOF.deck, ROOF_POND)
    .flatMap((r) => around(r, BAR_GLASS))
    .map((r) => [r.x0, r.x1, r.z0, r.z1]);
  const plain = createMarbleFloors().white;
  const printed = createEpoxyTigerWall();
  pieces.forEach(([ax, bx, az, bz]) => {
    const under = new THREE.Mesh(new THREE.BoxGeometry(bx - ax, 0.05, bz - az), plain);
    under.name = 'rooftop deck, teal epoxy';
    under.position.set((ax + bx) / 2, Y - 0.025, (az + bz) / 2);
    under.receiveShadow = true;
    // The wall pattern over it, matching its ceiling, flush at the walk height
    const over = new THREE.Mesh(new THREE.BoxGeometry(bx - ax, 0.02, bz - az), printed);
    over.name = 'rooftop floor, see-through epoxy tiger';
    over.position.set((ax + bx) / 2, Y - 0.01, (az + bz) / 2);
    over.receiveShadow = true;
    over.renderOrder = 1;
    top.add(under, over);
  });
  const pond = buildRoofPond();
  top.add(pond);
  // The bar floor: one see-through sheet in the house floor pattern — the
  // same teal epoxy tiger, poured in house metres, so it runs unbroken
  // into the deck round it. Single faces top and bottom (never a
  // transparent box, which flickers), top flush at the walk height, over
  // a real cut in the roof slab: Biggs's room shows straight through it.
  const G = BAR_GLASS;
  const barFloorMat = createEpoxyTigerFloor();
  const barTop = new THREE.Mesh(new THREE.PlaneGeometry(G.x1 - G.x0, G.z1 - G.z0), barFloorMat);
  barTop.rotation.x = -Math.PI / 2;
  barTop.position.set((G.x0 + G.x1) / 2, Y, (G.z0 + G.z1) / 2);
  barTop.name = 'rooftop bar floor, see-through epoxy tiger over Biggs room';
  barTop.receiveShadow = true;
  barTop.renderOrder = 1;
  const barUnder = new THREE.Mesh(new THREE.PlaneGeometry(G.x1 - G.x0, G.z1 - G.z0), barFloorMat);
  barUnder.rotation.x = Math.PI / 2;
  barUnder.position.set((G.x0 + G.x1) / 2, Y - 0.05, (G.z0 + G.z1) / 2);
  barUnder.name = "Biggs's room ceiling at the bar, see-through epoxy tiger";
  barUnder.renderOrder = 1;
  top.add(barTop, barUnder);
  // Slim dark edge round the cut, like the deck's own edge
  [G.z0, G.z1].forEach((z) => box(solid, G.x1 - G.x0 + 0.06, 0.07, 0.06, (G.x0 + G.x1) / 2, Y - 0.03, z, ink, 0));
  [G.x0, G.x1].forEach((x) => box(solid, 0.06, 0.07, G.z1 - G.z0, x, Y - 0.03, (G.z0 + G.z1) / 2, ink, 0));
  [z0, z1].forEach((z) => box(solid, x1 - x0 + 0.1, 0.07, 0.06, midX, Y - 0.03, z, ink, 0));
  [x0, x1].forEach((x) => box(solid, 0.06, 0.07, z1 - z0, x, Y - 0.03, (z0 + z1) / 2, ink, 0));
  // A path from the hatch
  for (let x = ROOF.hatch.x1 + 0.1; x < x0; x += 0.42) box(solid, 0.36, 0.04, 0.9, x + 0.18, Y - 0.03, ROOF.steps.head, tint(0xd9d3c7, 0.94 + rand() * 0.08), 0.01);

  // Glass rail along the back and the side, with a slim top bar
  const glass = new THREE.MeshStandardMaterial({ color: 0xdceff2, transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide });
  const rail = (ax: number, az: number, bx: number, bz: number) => {
    const long = Math.hypot(bx - ax, bz - az);
    const along = Math.abs(bx - ax) > Math.abs(bz - az);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(long, 0.86), glass);
    pane.position.set((ax + bx) / 2, Y + 0.47, (az + bz) / 2);
    if (!along) pane.rotation.y = Math.PI / 2;
    pane.renderOrder = 2;
    top.add(pane);
    box(solid, along ? long : 0.05, 0.045, along ? 0.05 : long, (ax + bx) / 2, Y + 0.92, (az + bz) / 2, ink, 0.01);
    const posts = Math.max(1, Math.round(long / 1.5));
    for (let i = 0; i <= posts; i++) box(solid, 0.045, 0.92, 0.045, ax + ((bx - ax) * i) / posts, Y + 0.46, az + ((bz - az) * i) / posts, ink, 0.005);
  };
  rail(x0, z0 + 0.05, x1 - 0.04, z0 + 0.05);
  rail(x1 - 0.04, z0 + 0.05, x1 - 0.04, z1 - 0.05);
  // and round the hatch, open where he steps off
  const h = ROOF.hatch;
  rail(h.x0, h.z1, h.x1, h.z1);
  // Side rails stop where the tank's dry glass straw comes through the hatch;
  // the straw itself is the barrier there
  rail(h.x0, h.z0, h.x0, 1.8);

  // The sofa: an L of deep cushions, open to the view
  const sofa = new THREE.Group();
  const couch = new Joiner();
  const { x: sx, z: sz } = ROOF.seat;
  box(couch, 3.0, 0.16, 0.92, sx, Y + 0.12, sz + 0.1, ink, 0.02);
  [-1, 0, 1].forEach((i) => {
    box(couch, 0.97, 0.2, 0.86, sx + i * 0.99, Y + 0.3, sz + 0.06, cream, 0.07);
    box(couch, 0.95, 0.44, 0.2, sx + i * 0.99, Y + 0.56, sz + 0.47, cream, 0.09);
  });
  box(couch, 0.92, 0.16, 1.2, sx + 1.04, Y + 0.12, sz - 0.95, ink, 0.02);
  box(couch, 0.88, 0.2, 1.16, sx + 1.02, Y + 0.3, sz - 0.94, cream, 0.07);
  box(couch, 0.2, 0.36, 2.0, sx + 1.52, Y + 0.5, sz - 0.5, cream, 0.09);
  box(couch, 0.4, 0.34, 0.14, sx - 1.1, Y + 0.56, sz + 0.3, orange, 0.06);
  box(couch, 0.4, 0.34, 0.14, sx + 0.72, Y + 0.56, sz + 0.3, teal, 0.06);
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.04 });
  const couchMesh = new THREE.Mesh(couch.build(), paint);
  couchMesh.castShadow = couchMesh.receiveShadow = true;
  sofa.add(couchMesh);
  top.add(sofa);
  // A long cushion on the front edge, to sit and look out over the city from
  const ledge = new THREE.Group();
  const pad = new Joiner();
  box(pad, 1.5, 0.07, 0.46, LEDGE.x, LEDGE.y + 0.035, LEDGE.z - 0.16, teal, 0.03);
  [-0.5, 0, 0.5].forEach((dx) => box(pad, 0.012, 0.012, 0.47, LEDGE.x + dx, LEDGE.y + 0.07, LEDGE.z - 0.16, tint(0xf4c34a), 0));
  const padMesh = new THREE.Mesh(pad.build(), paint);
  padMesh.castShadow = padMesh.receiveShadow = true;
  ledge.add(padMesh);
  top.add(ledge);
  const bar = buildHydrationBar();
  top.add(bar);

  // A round table with a flame in the middle
  const tz = sz - 1.35;
  const tx = sx - 0.55;
  solid.add(place(new THREE.CylinderGeometry(0.46, 0.4, 0.3, 36), tx, Y + 0.15, tz), tint(0x8d8a84));
  solid.add(place(new THREE.CylinderGeometry(0.5, 0.5, 0.045, 36), tx, Y + 0.32, tz), ink);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    const tall = 0.16 + rand() * 0.12;
    glow.add(place(new THREE.ConeGeometry(0.035, tall, 7), tx + Math.cos(a) * 0.09, Y + 0.34 + tall / 2, tz + Math.sin(a) * 0.09), tint(i % 2 ? 0xffb347 : 0xff7a1a, 1.7));
  }
  // Plants in two corners, and string lights over it all
  [[x0 + 0.4, z0 + 0.45], [x1 - 0.45, z1 - 0.45]].forEach(([x, z]) => {
    box(solid, 0.46, 0.44, 0.46, x, Y + 0.22, z, ink, 0.02);
    [0.72, 1.05, 1.34].forEach((up, i) => green.add(place(leaves(rand, 0.34 - i * 0.06, 2, 80), x, Y + up, z), tint(0x44784d, 0.85 + i * 0.13)));
  });
  const POST = 2.35;
  const corners: [number, number][] = [[x0 + 0.1, z0 + 0.15], [x1 - 0.14, z0 + 0.15], [x1 - 0.14, z1 - 0.12], [x0 + 0.1, z1 - 0.12]];
  corners.forEach(([x, z]) => box(solid, 0.07, POST, 0.07, x, Y + POST / 2, z, ink, 0.01));
  corners.forEach(([ax, az], i) => {
    const [bx, bz] = corners[(i + 1) % 4];
    const n = Math.round(Math.hypot(bx - ax, bz - az) / 0.42);
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const y = Y + POST - 0.05 - Math.sin(t * Math.PI) * 0.26;
      glow.add(place(new THREE.SphereGeometry(0.035, 8, 6), ax + (bx - ax) * t, y, az + (bz - az) * t), tint(0xffd9a0, 1.5));
      if (k < n) {
        const u = (k + 1) / n;
        const from = new THREE.Vector3(ax + (bx - ax) * t, y + 0.03, az + (bz - az) * t);
        const to = new THREE.Vector3(ax + (bx - ax) * u, Y + POST - 0.02 - Math.sin(u * Math.PI) * 0.26, az + (bz - az) * u);
        const wire = new THREE.CylinderGeometry(0.006, 0.006, from.distanceTo(to), 4);
        const mid = from.clone().add(to).multiplyScalar(0.5);
        wire.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
        solid.add(place(wire, mid.x, mid.y, mid.z), ink);
      }
    }
  });

  // ---------- the ceiling over the lounge half of the deck ----------
  // The same see-through teal epoxy and tiger print as the walls, so the sky
  // and the string lights still show through it. It stops short of the bar,
  // which keeps its own slatted roof, and of the hatch and ledge, so the
  // telescope and the trap door stay under open sky.
  const CEIL = { x0: x0 + 0.08, x1: x1 - 0.12, z0: z0 + 0.13, z1: 2.17, y: Y + POST + 0.02 };
  const ceilCx = (CEIL.x0 + CEIL.x1) / 2;
  const ceilCz = (CEIL.z0 + CEIL.z1) / 2;
  // Two more posts at its front corners; the back corners land on the string-light posts
  [CEIL.x0 + 0.02, CEIL.x1 - 0.02].forEach((x) => box(solid, 0.07, POST, 0.07, x, Y + POST / 2, CEIL.z1 - 0.02, ink, 0.01));
  // Slim beams round its edge, carrying it
  box(solid, CEIL.x1 - CEIL.x0 + 0.08, 0.07, 0.07, ceilCx, CEIL.y - 0.05, CEIL.z0, ink, 0.01);
  box(solid, CEIL.x1 - CEIL.x0 + 0.08, 0.07, 0.07, ceilCx, CEIL.y - 0.05, CEIL.z1, ink, 0.01);
  box(solid, 0.07, 0.07, CEIL.z1 - CEIL.z0, CEIL.x0, CEIL.y - 0.05, ceilCz, ink, 0.01);
  box(solid, 0.07, 0.07, CEIL.z1 - CEIL.z0, CEIL.x1, CEIL.y - 0.05, ceilCz, ink, 0.01);
  const ceiling = new THREE.Mesh(
    new THREE.BoxGeometry(CEIL.x1 - CEIL.x0, 0.04, CEIL.z1 - CEIL.z0),
    createEpoxyTigerWall()
  );
  ceiling.name = 'rooftop ceiling, see-through epoxy tiger';
  ceiling.position.set(ceilCx, CEIL.y, ceilCz);
  ceiling.renderOrder = 4;
  top.add(ceiling);
  // The W Club Biggs logo coated into the ceiling, reading from the deck
  // below and from above, sealed under the epoxy like the museum floor
  const logoUnder = buildCoatedLogo(2.5);
  logoUnder.geometry.rotateX(Math.PI / 2).rotateY(Math.PI);
  logoUnder.position.set(ceilCx, CEIL.y - 0.03, ceilCz);
  top.add(logoUnder);
  const logoOver = buildCoatedLogo(2.5);
  logoOver.geometry.rotateX(-Math.PI / 2);
  logoOver.position.set(ceilCx, CEIL.y + 0.03, ceilCz);
  top.add(logoOver);

  // ---------- the steps up from the loft ----------
  const climb = new Joiner();
  const { x, foot, head } = ROOF.steps;
  const LOFT = 3.6;
  const count = 15;
  for (let i = 1; i <= count; i++) {
    const t = i / (count + 1);
    box(climb, 0.98, 0.045, 0.24, x, LOFT + (Y - LOFT) * t, foot + (head - foot) * t, tint(0x0e7c86), 0.01);
  }
  const from = new THREE.Vector3(0, LOFT, foot);
  const to = new THREE.Vector3(0, Y, head);
  const pitch = Math.atan2(to.z - from.z, to.y - from.y);
  [-0.51, 0.51].forEach((dx) => {
    const side = softBox(0.05, from.distanceTo(to), 0.2, 0.01, 1).rotateX(pitch);
    climb.add(place(side, x + dx, (LOFT + Y) / 2, (foot + head) / 2), ink);
    const hand = new THREE.CylinderGeometry(0.02, 0.02, from.distanceTo(to), 10).rotateX(pitch);
    climb.add(place(hand, x + dx, (LOFT + Y) / 2 + 0.72, (foot + head) / 2), ink);
  });
  const climbMesh = new THREE.Mesh(climb.build(), paint);
  climbMesh.castShadow = climbMesh.receiveShadow = true;
  steps.add(climbMesh);
  // The one staircase fish tank, built into the wall and floor, with its
  // dry glass straw over the climb
  const aquarium = buildAquarium();
  steps.add(aquarium);

  const finish = (joiner: Joiner, mat: THREE.Material, shadow: boolean) => {
    const mesh = new THREE.Mesh(joiner.build(), mat);
    mesh.castShadow = mesh.receiveShadow = shadow;
    top.add(mesh);
  };
  finish(solid, paint, true);
  finish(green, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, side: THREE.DoubleSide }), true);
  finish(glow, new THREE.MeshBasicMaterial({ vertexColors: true }), false);
  return { top, steps, sofa, bar, pond, aquarium, ledge };
}
