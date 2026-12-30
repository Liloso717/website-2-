/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { Joiner, place, seeded, tint } from '../squads/shapes';
import { createEpoxyFloorBacking, createEpoxyTigerWall } from './marble';

/**
 * The ONE fish tank in the house, built into the wall and floor at the
 * staircase up to the roof (Mike: "Tank only at the staircase", "build in
 * the wall and floor", "fish can swim in the whole rectangle").
 *
 * One flat, wide, big rectangular tank on the left wall wrapped along the climb in an
 * L/diagonal: a low segment at the bottom-left (the foot of the steps),
 * rising diagonally with the stairs, then extending right along the top
 * past the head of the climb. The outline below is that one connected
 * volume — there are no other tanks, no room tanks and no water channels
 * anywhere else. Rooms see this tank through glass sections cut into the
 * walls and floors between them and the staircase (see buildArchitecture
 * and buildUgcStudio); the water itself never leaves the staircase.
 *
 * Built in, flush: the house wall design wraps the tank's outline as a
 * frame band proud of the glass on both faces, its base is sunk into the
 * loft floor with a glass floor section under and beside it (the showroom
 * below sees the fish through its ceiling), and its top is sunk into the
 * roof slab with a walk-on glass floor section over it (the rooftop and
 * hydration bar see the fish through the deck). Inside the tank, the bed
 * and lining are the house teal epoxy swirl pour matching the floors and
 * walls — with NO tiger print inside the tank.
 *
 * Fish swim the WHOLE rectangle: every fish steers between waypoints in
 * the low, diagonal and top segments across the full length, width and
 * height of the one interior volume, never confined to a section or shell.
 * The straw over the steps is a dry thin-glass canopy with polished glow edges — tunnel feel, no second water volume.
 *
 * Phone-light: reef and coral are one merged mesh, fish, bubbles and food
 * are one instanced mesh each, shared with nothing else, and they only
 * move while drawn and near. No extra render passes.
 */

/** The tank's wide footprint and full extent, in house metres. Mike widened
 * it on the left wall (0.46m -> 1.09m thick): its east face stands in
 * Biggs's room so the right side sees it from every angle, and its top
 * segment runs under the whole see-through rooftop floor (deck x0 1.5),
 * so the fish show through the ceiling glass from the roof too. */
export const AQUARIUM = { x0: 0.63, x1: 1.72, z0: -0.95, z1: 3.95, y0: 3.62, y1: 6.92 };

/**
 * The one tank's outline in the z-y plane (z along the house, y up):
 * low bottom-left segment, diagonal rising with the climb, long segment
 * extending right at the top. Bottom edge sits in the loft floor (3.62),
 * top edge in the roof slab (6.92).
 */
export const AQUARIUM_OUTLINE: [number, number][] = [
  [3.95, 3.62], // bottom-left, at the foot of the steps
  [3.95, 4.95], // top of the low segment
  [2.85, 4.95],
  [1.72, 6.92], // diagonal up with the climb to the roof slab
  [-0.95, 6.92], // extending right along the top
  [-0.95, 5.8],
  [0.62, 5.8],
  [1.87, 3.62], // diagonal back down to the floor
];

/** Is (z, y) inside the one tank, at least `margin` from every edge? */
export function insideAquarium(z: number, y: number, margin = 0): boolean {
  let inside = false;
  const pts = AQUARIUM_OUTLINE;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [zi, yi] = pts[i];
    const [zj, yj] = pts[j];
    if (yi > y !== yj > y && z < ((zj - zi) * (y - yi)) / (yj - yi) + zi) inside = !inside;
    if (margin > 0) {
      // Distance to this edge
      const dz = zj - zi;
      const dy = yj - yi;
      const t = Math.max(0, Math.min(1, ((z - zi) * dz + (y - yi) * dy) / (dz * dz + dy * dy)));
      if (Math.hypot(z - (zi + t * dz), y - (yi + t * dy)) < margin) return false;
    }
  }
  return inside;
}

const FISH = 44;
const BUBBLES = 48;
const FLAKES = 30;
/** How long a pinch of food lasts, in seconds */
const MEAL = 9;

export function buildAquarium(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'the one staircase fish tank, built into the wall and floor';
  const rand = seeded(717);
  const { x0, x1, y0, y1 } = AQUARIUM;
  const cx = (x0 + x1) / 2;

  // Luxury finish, frameless (Mike: no gold, no steel): clear polished
  // glass edges only, soft blue glow line, minimal tint so the fish and
  // reef stay crisp. Emissive/basic materials only — no new heavy lights.
  const polishedEdge = new THREE.MeshStandardMaterial({
    color: 0xbfe6f2,
    transparent: true,
    opacity: 0.38,
    roughness: 0.05,
    metalness: 0,
    depthWrite: false,
  });
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  /** A bar between two points, for the polished glass edge round the outline */
  const bar = (from: THREE.Vector3, to: THREE.Vector3, thick: number, mat: THREE.Material = polishedEdge) => {
    const dir = to.clone().sub(from);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(thick, dir.length(), thick), mat);
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };

  // ---------- the wall it's built into, flush round the outline ----------
  // The house wall design (see-through teal epoxy, tiger print) wraps the
  // tank as a frame band following every edge, proud of the glass on both
  // faces, so the tank reads as built into the wall, not hung on it. The
  // bottom band sinks into the loft floor, the top band into the roof slab.
  const wall = createEpoxyTigerWall();
  const centroid = new THREE.Vector2(1.5, 5.27);
  AQUARIUM_OUTLINE.forEach(([az, ay], i) => {
    const [bz, by] = AQUARIUM_OUTLINE[(i + 1) % AQUARIUM_OUTLINE.length];
    const mid = new THREE.Vector2((az + bz) / 2, (ay + by) / 2);
    const edge = new THREE.Vector2(bz - az, by - ay);
    const outward = new THREE.Vector2(edge.y, -edge.x).normalize();
    if (outward.dot(mid.clone().sub(centroid)) < 0) outward.negate();
    const at = mid.clone().add(outward.multiplyScalar(0.13));
    const panel = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 0.12, edge.length() + 0.26, 0.28), wall);
    panel.position.set(cx, at.y, at.x);
    panel.rotation.x = Math.atan2(bz - az, by - ay);
    panel.castShadow = panel.receiveShadow = true;
    panel.name = 'staircase tank wall surround, built-in';
    group.add(panel);
    // Frameless: a polished clear-glass edge on both faces along every
    // outline edge, with a slim soft-blue glow line just outside it.
    // No metal trim, no mullions, no posts.
    [x0, x1].forEach((x) => {
      const edge = bar(new THREE.Vector3(x, ay, az), new THREE.Vector3(x, by, bz), 0.028);
      edge.name = 'staircase tank polished frameless glass edge';
      edge.renderOrder = 7;
      edge.castShadow = false;
    });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x7fd4f2, transparent: true, opacity: 0.85 });
    [x0 - 0.02, x1 + 0.02].forEach((x) => {
      const glow = bar(new THREE.Vector3(x, ay, az), new THREE.Vector3(x, by, bz), 0.012, glowMat);
      glow.name = 'staircase tank soft blue glow edge, frameless';
      glow.castShadow = false;
    });
  });
  // Polished glass corner edges tying the two faces together
  AQUARIUM_OUTLINE.forEach(([z, y]) => {
    const corner = bar(new THREE.Vector3(x0, y, z), new THREE.Vector3(x1, y, z), 0.026);
    corner.name = 'staircase tank polished glass corner, frameless';
    corner.renderOrder = 7;
    corner.castShadow = false;
  });

  // ---------- inside the tank: teal epoxy swirl, NO tiger print ----------
  // The bed and the lining round the inside edges are the house epoxy pour
  // itself (createEpoxyFloorBacking: the same swirl as the floors/walls,
  // sampled offset and lit) — that material has no tiger stripes in it, so
  // the inside of the tank matches the house design without the print.
  const pour = createEpoxyFloorBacking(true);
  const bed = box(x1 - x0 - 0.03, 0.09, 3.95 - 1.9, pour, cx, y0 + 0.045, (1.9 + 3.95) / 2);
  bed.name = 'tank bed, teal epoxy swirl, no tiger print';
  // Lining shelves up the diagonal and along the top segment's floor
  const diagBed = box(x1 - x0 - 0.03, 0.07, 2.6, pour, cx, 4.78, 1.28);
  diagBed.rotation.x = Math.atan2(0.62 - 1.87, 5.8 - 3.62);
  diagBed.name = 'tank diagonal lining, teal epoxy swirl, no tiger print';
  const topBed = box(x1 - x0 - 0.03, 0.08, 1.62, pour, cx, 5.84, -0.14);
  topBed.name = 'tank top lining, teal epoxy swirl, no tiger print';
  // Pale sand over the pour bed, like a reef floor
  const reef = new Joiner();
  reef.add(place(new THREE.BoxGeometry(x1 - x0 - 0.06, 0.035, 1.95), cx, y0 + 0.105, 2.95), tint(0xcbb98f));
  reef.add(place(new THREE.BoxGeometry(x1 - x0 - 0.06, 0.03, 1.5), cx, 5.9, -0.14), tint(0xcbb98f));

  // ---------- reef rockwork and coral through the whole volume ----------
  const rockTints = [0x3a2f3f, 0x2e3a4a, 0x4a3548, 0x27343e, 0x54404a, 0x31424a];
  const coralTints = [0xe8b13c, 0xf2a7bb, 0xd84a3a, 0x2fb3a3, 0x8b5fd6, 0xf2762e, 0xf0ead8, 0x3a7bd8, 0xe85d9e, 0x7ac74f];
  /** A random point inside the one tank, clear of the glass */
  const insidePoint = (margin: number) => {
    for (let tries = 0; tries < 60; tries++) {
      const z = AQUARIUM.z0 + rand() * (AQUARIUM.z1 - AQUARIUM.z0);
      const y = y0 + rand() * (y1 - y0);
      if (insideAquarium(z, y, margin)) return { z, y };
    }
    return { z: 2.9, y: 4.3 };
  };
  for (let i = 0; i < 130; i++) {
    const { z, y } = insidePoint(0.16);
    const r = 0.08 + rand() * 0.16;
    const rock = new THREE.IcosahedronGeometry(r, 0);
    rock.scale(0.55, 0.8 + rand() * 0.5, 1);
    rock.rotateY(rand() * Math.PI);
    reef.add(place(rock, cx + (rand() - 0.5) * (x1 - x0 - 0.35), y, z), tint(rockTints[i % rockTints.length], 0.8 + rand() * 0.45));
  }
  [-1, 1].forEach((side) => {
    const faceX = cx + side * ((x1 - x0) / 2 - 0.13);
    for (let i = 0; i < 52; i++) {
      const { z, y } = insidePoint(0.2);
      const color = tint(coralTints[Math.floor(rand() * coralTints.length)], 0.85 + rand() * 0.4);
      const kind = i % 5;
      if (kind === 0) {
        const fan = new THREE.CircleGeometry(0.12 + rand() * 0.11, 9);
        fan.scale(1, 1.25, 1);
        fan.rotateY(Math.PI / 2 + (rand() - 0.5) * 0.5);
        reef.add(place(fan, faceX, y, z), color);
      } else if (kind === 1) {
        for (let b = 0; b < 5; b++) {
          const branch = new THREE.CylinderGeometry(0.008, 0.016, 0.16 + rand() * 0.14, 5);
          branch.translate(0, 0.09, 0);
          branch.rotateZ(side * (0.5 + rand() * 0.6));
          branch.rotateY(rand() * Math.PI * 2);
          reef.add(place(branch, faceX, y, z), color);
        }
      } else if (kind === 2) {
        const plate = new THREE.CylinderGeometry(0.1 + rand() * 0.09, 0.07, 0.025, 10);
        plate.rotateZ(side * (0.7 + rand() * 0.5));
        reef.add(place(plate, faceX, y, z), color);
      } else if (kind === 3) {
        const mound = new THREE.SphereGeometry(0.075, 9, 7);
        mound.scale(0.6, 1, 1);
        reef.add(place(mound, faceX, y, z), color);
        for (let t = 0; t < 7; t++) {
          const tentacle = new THREE.ConeGeometry(0.011, 0.09, 5);
          tentacle.translate(0, 0.045, 0);
          tentacle.rotateZ(side * (1.1 + rand() * 0.5));
          tentacle.rotateY((t / 7) * Math.PI * 2);
          reef.add(place(tentacle, faceX, y, z), color);
        }
      } else {
        for (let t = 0; t < 3; t++) {
          const tube = new THREE.CylinderGeometry(0.02, 0.028, 0.14 + rand() * 0.16, 7, 1, true);
          tube.rotateZ((rand() - 0.5) * 0.35);
          reef.add(place(tube, faceX, y + (rand() - 0.5) * 0.08, z + (rand() - 0.5) * 0.1), color);
        }
      }
    }
  });
  const reefMesh = new THREE.Mesh(
    reef.build(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide, emissive: 0x0d2f47, emissiveIntensity: 0.72 })
  );
  reefMesh.name = 'staircase tank reef and coral';
  group.add(reefMesh);

  // ---------- water and thin flat glass, both faces plus floor/top ----------
  const shape = new THREE.Shape(AQUARIUM_OUTLINE.map(([z, y]) => new THREE.Vector2(z, y)));
  const waterGeo = new THREE.ExtrudeGeometry(shape, { depth: x1 - x0 - 0.04, bevelEnabled: false });
  waterGeo.rotateY(-Math.PI / 2); // shape x -> world z, extrusion -> -x
  waterGeo.translate(x1 - 0.02, 0, 0);
  const water = new THREE.Mesh(
    waterGeo,
    new THREE.MeshStandardMaterial({ color: 0x2f9db4, transparent: true, opacity: 0.07, roughness: 0.12, depthWrite: false })
  );
  water.name = 'staircase tank water, one volume';
  water.renderOrder = 4;
  water.raycast = () => {};
  group.add(water);
  // Clear frameless glass, tinted to match the teal epoxy floor/wall
  // design so the tank blends seamlessly into the wall and floor it's
  // built into — minimal tint, fish and reef stay crisp, no tiger print
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xa9dde0,
    transparent: true,
    opacity: 0.05,
    roughness: 0.02,
    metalness: 0.1,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  [x0 + 0.005, x1 - 0.005].forEach((x) => {
    const paneGeo = new THREE.ShapeGeometry(shape);
    paneGeo.rotateY(-Math.PI / 2);
    paneGeo.translate(x, 0, 0);
    const pane = new THREE.Mesh(paneGeo, glassMat);
    pane.name = 'staircase tank thin flat glass face';
    pane.renderOrder = 7;
    pane.raycast = () => {};
    group.add(pane);
  });
  // Glass in the floor under the low segment and in the roof over the top
  // segment, flush with the floor/roof glass sections cut round them in
  // buildArchitecture: the showroom sees up through the floor, the rooftop
  // sees down through the deck, same one tank.
  const floorGlass = box(x1 - x0, 0.03, 3.92 - 1.92, glassMat, cx, y0 - 0.005, (1.92 + 3.92) / 2);
  floorGlass.name = 'tank glass in the loft floor, over the showroom';
  floorGlass.renderOrder = 7;
  floorGlass.castShadow = floorGlass.receiveShadow = false;
  const roofGlass = box(x1 - x0, 0.03, 1.68 + 0.92, glassMat, cx, y1 + 0.005, (1.68 - 0.92) / 2);
  roofGlass.name = 'tank glass in the roof floor, under the rooftop';
  roofGlass.renderOrder = 7;
  roofGlass.castShadow = roofGlass.receiveShadow = false;
  // No mullions: the big faces are single clear frameless panes
  // Light bars along the low and top segments, blue spill both sides
  const lightBar = (z: number, y: number, long: number) => {
    const barMesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 - 0.3, 0.025, long), new THREE.MeshBasicMaterial({ color: 0xbfeaff }));
    barMesh.position.set(cx, y, z);
    group.add(barMesh);
  };
  lightBar(3.35, 4.9, 1.1);
  lightBar(0.35, y1 - 0.06, 2.4);
  const spill = new THREE.PointLight(0x2fa8d8, 3.2, 7, 1.7);
  spill.position.set(x0 - 0.4, 5.25, 1.6);
  group.add(spill);
  const spillEast = new THREE.PointLight(0x2fa8d8, 1.8, 5.5, 1.8);
  spillEast.position.set(x1 + 0.4, 5.25, 1.6);
  group.add(spillEast);

  // ---------- the dry glass straw over the climb ----------
  // Thin flat frameless glass sides and top following the slope, polished
  // glow edges at foot and head. Dry: no water, no fish — the one tank beside
  // it is the only water. Inner width clears both handrails.
  const TUN = { xWest: -0.52, xEast: 0.6, h: 2.0, zFoot: 3.18, zHead: 1.85 };
  const stairY = (z: number) => 3.6 + ((3.0 - z) / (3.0 - 0.95)) * (7.18 - 3.6);
  const topY = (z: number) => Math.max(stairY(z), 3.6) + 0.12 + TUN.h;
  const botY = (z: number) => Math.max(3.58, stairY(z) - 0.18);
  const quadStrip = (a: (z: number) => THREE.Vector3, b: (z: number) => THREE.Vector3) => {
    const segs = 14;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j <= segs; j++) {
      const z = TUN.zHead + ((TUN.zFoot - TUN.zHead) * j) / segs;
      const pa = a(z);
      const pb = b(z);
      pos.push(pa.x, pa.y, pa.z, pb.x, pb.y, pb.z);
    }
    for (let j = 0; j < segs; j++) {
      const k = j * 2;
      idx.push(k, k + 2, k + 1, k + 2, k + 3, k + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, glassMat);
    mesh.name = 'dry glass straw canopy over the steps';
    mesh.renderOrder = 7;
    mesh.raycast = () => {};
    group.add(mesh);
  };
  [TUN.xWest, TUN.xEast].forEach((x) =>
    quadStrip(
      (z) => new THREE.Vector3(x, botY(z), z),
      (z) => new THREE.Vector3(x, topY(z), z)
    )
  );
  quadStrip(
    (z) => new THREE.Vector3(TUN.xWest, topY(z), z),
    (z) => new THREE.Vector3(TUN.xEast, topY(z), z)
  );
  const strawGlow = new THREE.MeshBasicMaterial({ color: 0x7fd4f2, transparent: true, opacity: 0.8 });
  [TUN.xWest, TUN.xEast].forEach((x) => {
    bar(new THREE.Vector3(x, topY(TUN.zFoot), TUN.zFoot), new THREE.Vector3(x, topY(TUN.zHead), TUN.zHead), 0.02, strawGlow).castShadow = false;
    bar(new THREE.Vector3(x, botY(TUN.zFoot), TUN.zFoot), new THREE.Vector3(x, botY(TUN.zHead), TUN.zHead), 0.02, strawGlow).castShadow = false;
  });
  [TUN.zFoot, TUN.zHead].forEach((z) => {
    [TUN.xWest, TUN.xEast].forEach((x) =>
      bar(new THREE.Vector3(x, botY(z), z), new THREE.Vector3(x, topY(z), z), 0.022, strawGlow).castShadow = false
    );
    bar(new THREE.Vector3(TUN.xWest, topY(z), z), new THREE.Vector3(TUN.xEast, topY(z), z), 0.022, strawGlow).castShadow = false;
  });

  // ---------- fish: one instanced mesh, the WHOLE rectangle ----------
  const fishBody = new Joiner();
  const bodyGeo = new THREE.SphereGeometry(0.045, 10, 8);
  bodyGeo.scale(0.45, 0.85, 1.9);
  fishBody.add(bodyGeo, tint(0xffffff));
  const tailGeo = new THREE.ConeGeometry(0.045, 0.07, 6);
  tailGeo.scale(0.18, 1, 1);
  tailGeo.rotateX(-Math.PI / 2);
  tailGeo.translate(0, 0, -0.11);
  fishBody.add(tailGeo, tint(0xffffff, 0.82));
  const finGeo = new THREE.ConeGeometry(0.03, 0.05, 5);
  finGeo.scale(0.16, 1, 1);
  finGeo.translate(0, 0.055, -0.01);
  fishBody.add(finGeo, tint(0xffffff, 0.9));
  const fishMesh = new THREE.InstancedMesh(
    fishBody.build(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, emissive: 0x16293a, emissiveIntensity: 0.85 }),
    FISH
  );
  fishMesh.name = 'staircase tank fish, whole rectangle';
  fishMesh.frustumCulled = false;
  const fishTints = [0xffd23c, 0x2a6fe8, 0xff7a1a, 0x9b4de8, 0x2fd4c4, 0xff6fa5, 0xf2f2f2, 0x3ce86a];
  // Waypoint zones spanning the full tank: low bottom-left, the diagonal
  // rise, and the long top segment. Fish cycle through all of them, so
  // every fish traverses the whole length, width and height over time.
  const ZONES: [number, number, number, number][] = [
    [2.5, 3.75, 3.85, 4.75], // low segment: z0, z1, y0, y1
    [1.15, 2.5, 4.5, 6.1], // diagonal rise
    [-0.75, 1.45, 6.0, 6.72], // top segment, extending right
  ];
  const waypoint = (zone: number) => {
    const [z0, z1, yA, yB] = ZONES[zone % ZONES.length];
    for (let tries = 0; tries < 40; tries++) {
      const z = z0 + rand() * (z1 - z0);
      const y = yA + rand() * (yB - yA);
      if (insideAquarium(z, y, 0.18)) return new THREE.Vector3(cx + (rand() - 0.5) * (x1 - x0 - 0.24), y, z);
    }
    return new THREE.Vector3(cx, 4.3, 2.9);
  };
  interface Fish {
    pos: THREE.Vector3;
    vel: THREE.Vector3;
    target: THREE.Vector3;
    zone: number;
    phase: number;
    size: number;
    speed: number;
  }
  const fish: Fish[] = Array.from({ length: FISH }, (_, i) => {
    fishMesh.setColorAt(i, new THREE.Color(fishTints[i % fishTints.length]));
    const zone = i % ZONES.length;
    const start = waypoint(zone);
    return {
      pos: start,
      vel: new THREE.Vector3(0, 0, i % 2 ? 0.12 : -0.12),
      target: waypoint(zone + 1),
      zone: zone + 1,
      phase: rand() * Math.PI * 2,
      size: 0.75 + rand() * 0.9,
      speed: 0.22 + rand() * 0.2,
    };
  });
  if (fishMesh.instanceColor) fishMesh.instanceColor.needsUpdate = true;
  group.add(fishMesh);

  // Food flakes, dropped in the low segment when he's fed them
  const flakeMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.022, 0.006, 0.018),
    new THREE.MeshBasicMaterial({ color: 0xffa83a }),
    FLAKES
  );
  flakeMesh.name = 'staircase tank fish food';
  flakeMesh.frustumCulled = false;
  const flakes = Array.from({ length: FLAKES }, () => ({ pos: new THREE.Vector3(), live: false }));
  group.add(flakeMesh);
  let fed = -Infinity;
  group.userData.feed = () => {
    fed = performance.now() / 1000;
    flakes.forEach((f) => {
      f.live = true;
      f.pos.set(cx + (rand() - 0.5) * (x1 - x0 - 0.3), 4.82 - rand() * 0.1, 3.3 + (rand() - 0.5) * 0.6);
    });
  };

  // ---------- bubbles rising through the whole tank ----------
  const bubbleMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.011, 7, 6),
    new THREE.MeshBasicMaterial({ color: 0xd8f4ff, transparent: true, opacity: 0.55, depthWrite: false }),
    BUBBLES
  );
  bubbleMesh.name = 'staircase tank bubbles';
  bubbleMesh.frustumCulled = false;
  bubbleMesh.renderOrder = 5;
  const bubbles = Array.from({ length: BUBBLES }, () => {
    const { z, y } = insidePoint(0.14);
    return { x: cx + (rand() - 0.5) * (x1 - x0 - 0.2), z, y, speed: 0.22 + rand() * 0.3, wobble: rand() * Math.PI * 2 };
  });
  group.add(bubbleMesh);

  // Swim and rise only while drawn and near the house: throttled to
  // ~30fps, frozen when the camera is out in Nashville.
  const dummy = new THREE.Object3D();
  const steer = new THREE.Vector3();
  let last = 0;
  let lastT = performance.now() / 1000;
  const swim = (camera: THREE.PerspectiveCamera) => {
    const now = performance.now();
    if (now - last < 33) return;
    const t = now / 1000;
    const dt = Math.min(0.1, t - lastT);
    last = now;
    lastT = t;
    if (camera.position.distanceTo(new THREE.Vector3(cx, 5.27, 1.5)) > 19) return;
    const eating = t - fed < MEAL;
    flakes.forEach((f, i) => {
      if (!eating) f.live = false;
      if (f.live) f.pos.y = Math.max(y0 + 0.16, f.pos.y - 0.05 * dt);
      dummy.position.copy(f.pos);
      dummy.rotation.set(0, i + t, 0);
      dummy.scale.setScalar(f.live ? 1 : 0);
      dummy.updateMatrix();
      flakeMesh.setMatrixAt(i, dummy.matrix);
    });
    flakeMesh.instanceMatrix.needsUpdate = true;
    fish.forEach((f, i) => {
      const food = eating ? flakes[i % FLAKES] : undefined;
      const goal = food?.live ? food.pos : f.target;
      steer.copy(goal).sub(f.pos);
      const dist = steer.length();
      if (!food?.live && dist < 0.22) {
        f.zone = (f.zone + 1) % ZONES.length;
        f.target = waypoint(f.zone);
      }
      if (food?.live && dist < 0.09) food.live = false;
      // Steer toward the goal across the whole volume; the tank outline is
      // the only bound, checked every tick so no fish leaves the rectangle
      steer.normalize().multiplyScalar(f.speed);
      f.vel.lerp(steer, Math.min(1, dt * 1.6));
      const next = f.pos.clone().addScaledVector(f.vel, dt);
      next.x = THREE.MathUtils.clamp(next.x, x0 + 0.09, x1 - 0.09);
      if (insideAquarium(next.z, next.y, 0.13)) {
        f.pos.copy(next);
      } else {
        // Slide along the glass: try each axis, else turn for a new waypoint
        if (insideAquarium(next.z, f.pos.y, 0.13)) f.pos.z = next.z;
        else if (insideAquarium(f.pos.z, next.y, 0.13)) f.pos.y = next.y;
        else {
          f.zone = (f.zone + 1) % ZONES.length;
          f.target = waypoint(f.zone);
          f.vel.multiplyScalar(-0.4);
        }
        f.pos.x = next.x;
      }
      dummy.position.copy(f.pos);
      dummy.position.y += Math.sin(t * 1.6 + f.phase) * 0.02;
      dummy.lookAt(f.pos.clone().add(f.vel));
      dummy.rotateZ(Math.sin(t * 7 + f.phase) * 0.14);
      dummy.scale.setScalar(f.size);
      dummy.updateMatrix();
      fishMesh.setMatrixAt(i, dummy.matrix);
    });
    fishMesh.instanceMatrix.needsUpdate = true;
    bubbles.forEach((b, i) => {
      b.y += b.speed * dt;
      if (!insideAquarium(b.z, b.y, 0.1)) {
        const p = insidePoint(0.14);
        b.z = p.z;
        b.y = Math.min(p.y, y0 + 0.3 + rand() * 0.8);
        if (!insideAquarium(b.z, b.y, 0.1)) {
          b.z = 2.9 + (rand() - 0.5) * 0.8;
          b.y = y0 + 0.25;
        }
      }
      dummy.position.set(b.x + Math.sin(t * 3 + b.wobble) * 0.012, b.y, b.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(0.7 + ((i * 37) % 10) / 14);
      dummy.updateMatrix();
      bubbleMesh.setMatrixAt(i, dummy.matrix);
    });
    bubbleMesh.instanceMatrix.needsUpdate = true;
  };
  fishMesh.onBeforeRender = (_renderer: THREE.WebGLRenderer, _scene: THREE.Scene, camera: THREE.PerspectiveCamera) => swim(camera);
  // One still frame of fish spread through the whole tank, alive before the first tick
  swim(new THREE.PerspectiveCamera());
  return group;
}
