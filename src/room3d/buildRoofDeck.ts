/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { Joiner, leaves, place, seeded, tint, type Tint } from '../squads/shapes';
import { buildHydrationBar } from './buildHydrationBar';
import { buildAquarium } from './buildAquarium';
import { buildRoofPond } from './buildRoofPond';
import { ROOF, LEDGE, ROOF_POOL_TABLE } from './houseSize';
import { createEpoxyTigerRoofFloor } from './marble';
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
  /** The whole see-through rooftop floor (no tank up here) */
  pond: THREE.Group;
  /** The one big fishtank filling inside the red line, divider wall */
  aquariums: { museum: THREE.Group; biggs: THREE.Group; pillar: THREE.Group };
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

  // The WHOLE floor see-through, frameless, no black borders: one sheet
  // pair over the entire deck (buildRoofPond), pattern consistent with the
  // house floors, clearer so Biggs's room shows through.
  const pond = buildRoofPond();
  top.add(pond);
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
  rail(h.x0, h.z0, h.x0, h.z1);
  rail(h.x1, 1.8, h.x1, h.z1);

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

  // Pool table on the front-west half of the rooftop patio, across from the hydration bar
  const walnut = tint(0x6a452b);
  const pool = new Joiner();
  const { x: tableX, z: tableZ } = ROOF_POOL_TABLE;
  [-0.95, 0.95].forEach((dz) => [-0.48, 0.48].forEach((dx) => box(pool, 0.16, 0.62, 0.16, tableX + dx, Y + 0.31, tableZ + dz, ink, 0.02)));
  box(pool, 1.36, 0.2, 2.5, tableX, Y + 0.7, tableZ, walnut, 0.04);
  box(pool, 1.1, 0.02, 2.24, tableX, Y + 0.808, tableZ, tint(0x0f7f78), 0);
  // Cushions, with gaps for the pockets
  [-0.6, 0.6].forEach((dx) => [-0.58, 0.58].forEach((dz) => box(pool, 0.1, 0.08, 1.02, tableX + dx, Y + 0.84, tableZ + dz, walnut, 0.02)));
  [-1.17, 1.17].forEach((dz) => box(pool, 1.0, 0.08, 0.1, tableX, Y + 0.84, tableZ + dz, walnut, 0.02));
  [-0.56, 0.56].forEach((dx) => [-1.13, 0, 1.13].forEach((dz) => pool.add(place(new THREE.CylinderGeometry(0.062, 0.062, 0.012, 18), tableX + dx, Y + 0.822, tableZ + dz), ink)));
  // Balls racked, and the cue ball waiting
  const ballColors = [0xf4b93a, 0x2456c9, 0xd83a34, 0x6b2fa8, 0xe2622a, 0x1c7a45, 0x7a2230, 0x16181d, 0xf4b93a, 0x2456c9];
  let ballIdx = 0;
  for (let r = 0; r < 4; r++)
    for (let c = 0; c <= r; c++) pool.add(place(new THREE.SphereGeometry(0.036, 14, 10), tableX + (c - r / 2) * 0.074, Y + 0.854, tableZ - 0.5 - r * 0.065), tint(ballColors[ballIdx++]));
  pool.add(place(new THREE.SphereGeometry(0.036, 14, 10), tableX + 0.06, Y + 0.854, tableZ + 0.62), tint(0xffffff));
  // A cue lying across the corner
  pool.add(place(new THREE.CylinderGeometry(0.008, 0.015, 1.4, 10).rotateX(Math.PI / 2).rotateY(0.35), tableX + 0.3, Y + 0.9, tableZ + 0.35), tint(0xe0b878));
  const poolMesh = new THREE.Mesh(pool.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.04 }));
  poolMesh.name = 'rooftop pool table';
  poolMesh.castShadow = poolMesh.receiveShadow = true;
  top.add(poolMesh);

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
  [[x1 - 0.45, z0 + 0.45], [x1 - 0.45, z1 - 0.45]].forEach(([x, z]) => {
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
  // Single-face plane pair, never a transparent box (far face blends
  // through near); clearer roof variant so looking down through ceiling
  // + floor stays clear
  const ceilMat = createEpoxyTigerRoofFloor();
  const ceilOver = new THREE.Mesh(new THREE.PlaneGeometry(CEIL.x1 - CEIL.x0, CEIL.z1 - CEIL.z0), ceilMat);
  ceilOver.rotation.x = -Math.PI / 2;
  ceilOver.position.set(ceilCx, CEIL.y + 0.02, ceilCz);
  ceilOver.name = 'rooftop ceiling, see-through epoxy tiger';
  ceilOver.renderOrder = 4;
  const ceilUnder = new THREE.Mesh(new THREE.PlaneGeometry(CEIL.x1 - CEIL.x0, CEIL.z1 - CEIL.z0), ceilMat);
  ceilUnder.rotation.x = Math.PI / 2;
  ceilUnder.position.set(ceilCx, CEIL.y - 0.02, ceilCz);
  ceilUnder.name = 'rooftop ceiling underside, see-through epoxy tiger';
  ceilUnder.renderOrder = 4;
  top.add(ceilOver, ceilUnder);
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
  // Clean stringers and handrails both sides of the climb (no tank here:
  // the tanks are in the divider wall, museum side and Biggs's side).
  const stairY = (z: number) => LOFT + ((Y - LOFT) * (foot - z)) / (foot - head);
  [-0.52, 0.64].forEach((sx) => {
    const from = new THREE.Vector3(sx, stairY(foot + 0.12) - 0.06, foot + 0.12);
    const to = new THREE.Vector3(sx, stairY(head - 0.12) - 0.06, head - 0.12);
    const dir = to.clone().sub(from);
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, dir.length()), paint);
    stringer.position.copy(from).add(to).multiplyScalar(0.5);
    stringer.rotation.x = Math.atan2(from.y - to.y, to.z - from.z);
    stringer.castShadow = stringer.receiveShadow = true;
    steps.add(stringer);
    const railFrom = from.clone(); railFrom.y += 0.92;
    const railTo = to.clone(); railTo.y += 0.92;
    const railDir = railTo.clone().sub(railFrom);
    const handrail = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, railDir.length(), 10), paint);
    handrail.position.copy(railFrom).add(railTo).multiplyScalar(0.5);
    handrail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), railDir.normalize());
    handrail.castShadow = true;
    steps.add(handrail);
    for (let i = 0; i <= 4; i++) {
      const z = foot - ((foot - head) * i) / 4;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.92, 8), paint);
      post.position.set(sx, stairY(z) + 0.44, z);
      post.castShadow = true;
      steps.add(post);
    }
  });
  const climbMesh = new THREE.Mesh(climb.build(), paint);
  climbMesh.castShadow = climbMesh.receiveShadow = true;
  steps.add(climbMesh);
  // The one big fishtank filling inside Mike's red line, divider wall
  const aquariums = buildAquarium();
  steps.add(aquariums.museum, aquariums.biggs, aquariums.pillar);

  const finish = (joiner: Joiner, mat: THREE.Material, shadow: boolean) => {
    const mesh = new THREE.Mesh(joiner.build(), mat);
    mesh.castShadow = mesh.receiveShadow = shadow;
    top.add(mesh);
  };
  finish(solid, paint, true);
  finish(green, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, side: THREE.DoubleSide }), true);
  finish(glow, new THREE.MeshBasicMaterial({ vertexColors: true }), false);
  return { top, steps, sofa, bar, pond, aquariums, ledge };
}
