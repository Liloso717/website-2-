/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { Joiner, place, seeded, tint } from '../squads/shapes';
import { createEpoxyTigerWall } from './marble';

/**
 * The reef aquarium wall beside the steps up to the rooftop, from Mike's
 * reference photo: a full-height built-in tank running the length of the
 * stair, steel trim top and bottom, reef rockwork with fans, staghorn,
 * plates and anemones, tropical fish swimming and bubbles rising, blue
 * light spilling onto the steps. Glass on both faces, so it reads from
 * the loft as well as from the climb. The steps themselves are untouched:
 * the tank stands east of the stringer, clear of the treads and handrail.
 *
 * Big flat rectangle tank, thin clear glass (Mike: "Glass thin tank see
 * through and widen it flat square like" / "Rectangle I meant big"):
 * straight flat panels, squared steel corners, 0.90m wide x 2.95m long
 * x 3.30m tall. The tunnel over the climb is flat-sided and rectangular
 * too, with a squared straw-mouth frame at each end.
 *
 * Phone-light: rock and coral are one merged mesh, fish and bubbles are
 * one instanced mesh each, and they only move while the tank is being
 * drawn and the camera is near — off-screen or across the city, it costs
 * nothing. No extra render passes; the blue spill is one point light.
 */

/** The tank's footprint and height, in house metres */
export const AQUARIUM = { x0: 0.63, x1: 1.03, z0: 0.55, z1: 3.5, y0: 3.62, y1: 6.92 };

/** The wall round the tank: how far it runs past each end, and how much it covers at the bottom and top */
export const AQUARIUM_WALL = { end: 0.36, sill: 0.3, head: 0.34 };

const FISH = 36;
const BUBBLES = 42;

export function buildAquarium(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'reef aquarium beside the rooftop steps';
  const rand = seeded(717);
  const { x0, x1, z0, z1, y0, y1 } = AQUARIUM;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const long = z1 - z0;
  const tall = y1 - y0;
  const waterY0 = y0 + 0.21;
  const waterY1 = y1 - 0.14;

  const steel = new THREE.MeshStandardMaterial({ color: 0x9aa4ac, roughness: 0.32, metalness: 0.85 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x2b3138, roughness: 0.45, metalness: 0.7 });
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  // Steel trim top, bottom and ends, like the photo's brushed frame.
  // The base slab bridges the stairwell edge the tank stands over.
  box(x1 - x0 + 0.06, 0.16, long + 0.06, darkSteel, cx, y0 + 0.08, cz);
  box(x1 - x0 + 0.06, 0.05, long + 0.06, steel, cx, y0 + 0.185, cz);
  box(x1 - x0 + 0.06, 0.14, long + 0.06, steel, cx, y1 - 0.07, cz);
  // Squared steel corner posts; the ends are thin glass like the faces
  [x0, x1].forEach((x) => [z0, z1].forEach((z) => box(0.06, tall, 0.06, steel, x, y0 + tall / 2, z)));
  // The wall it's built into (Mike: "blend in the wall, be in it"): the house
  // wall pattern wraps it floor to ceiling, so only the glass shows
  const wall = createEpoxyTigerWall();
  const { end, sill: low, head } = AQUARIUM_WALL;
  const deep = x1 - x0 + 0.12;
  const floorY = 3.6;
  const ceilY = 6.58;
  [z0 - end / 2 + 0.06, z1 + end / 2 - 0.06].forEach((z) => box(deep, ceilY - floorY, end + 0.12, wall, cx, (floorY + ceilY) / 2, z));
  const between = long - 0.12;
  box(deep, low, between, wall, cx, floorY + low / 2, cz);
  box(deep, head, between, wall, cx, ceilY - head / 2, cz);

  // The pale sloped sill along the steps, following the climb like the photo
  const sillFrom = new THREE.Vector3(x0 - 0.015, 3.98, 3.12);
  const sillTo = new THREE.Vector3(x0 - 0.015, 6.28, 1.58);
  const sillPitch = Math.atan2(sillTo.z - sillFrom.z, sillTo.y - sillFrom.y);
  const sillGeo = new THREE.BoxGeometry(0.09, sillFrom.distanceTo(sillTo), 0.16);
  sillGeo.rotateX(sillPitch);
  const sill = new THREE.Mesh(sillGeo, new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.5 }));
  sill.position.copy(sillFrom).add(sillTo).multiplyScalar(0.5);
  sill.castShadow = sill.receiveShadow = true;
  group.add(sill);

  // ---------- reef rockwork and coral, one merged mesh ----------
  const reef = new Joiner();
  const rockTints = [0x3a2f3f, 0x2e3a4a, 0x4a3548, 0x27343e, 0x54404a, 0x31424a];
  // Sand bed
  reef.add(place(new THREE.BoxGeometry(x1 - x0 - 0.04, 0.07, long - 0.06), cx, waterY0 + 0.02, cz), tint(0xcbb98f));
  // The rock spine down the middle, corals on both faces of it
  for (let i = 0; i < 110; i++) {
    const z = z0 + 0.12 + rand() * (long - 0.24);
    const y = waterY0 + 0.1 + rand() * (waterY1 - waterY0 - 0.2);
    const r = 0.09 + rand() * 0.17;
    const rock = new THREE.IcosahedronGeometry(r, 0);
    rock.scale(0.55, 0.8 + rand() * 0.5, 1);
    rock.rotateY(rand() * Math.PI);
    reef.add(place(rock, cx + (rand() - 0.5) * 0.08, y, z), tint(rockTints[i % rockTints.length], 0.8 + rand() * 0.45));
  }
  const coralTints = [0xe8b13c, 0xf2a7bb, 0xd84a3a, 0x2fb3a3, 0x8b5fd6, 0xf2762e, 0xf0ead8, 0x3a7bd8, 0xe85d9e, 0x7ac74f];
  const coral = (side: number) => {
    const faceX = cx + side * 0.13;
    for (let i = 0; i < 46; i++) {
      const z = z0 + 0.18 + rand() * (long - 0.36);
      const y = waterY0 + 0.22 + rand() * (waterY1 - waterY0 - 0.44);
      const color = tint(coralTints[Math.floor(rand() * coralTints.length)], 0.85 + rand() * 0.4);
      const kind = i % 5;
      if (kind === 0) {
        // Sea fan: a flat lacy disc standing off the rock
        const fan = new THREE.CircleGeometry(0.13 + rand() * 0.11, 9);
        fan.scale(1, 1.25, 1);
        fan.rotateY(Math.PI / 2 + (rand() - 0.5) * 0.5);
        reef.add(place(fan, faceX, y, z), color);
      } else if (kind === 1) {
        // Staghorn: a little branching thicket
        for (let b = 0; b < 5; b++) {
          const branch = new THREE.CylinderGeometry(0.008, 0.016, 0.16 + rand() * 0.14, 5);
          branch.translate(0, 0.09, 0);
          branch.rotateZ(side * (0.5 + rand() * 0.6));
          branch.rotateY(rand() * Math.PI * 2);
          reef.add(place(branch, faceX, y, z), color);
        }
      } else if (kind === 2) {
        // Plate coral, tilted to catch the light
        const plate = new THREE.CylinderGeometry(0.1 + rand() * 0.09, 0.07, 0.025, 10);
        plate.rotateZ(side * (0.7 + rand() * 0.5));
        reef.add(place(plate, faceX, y, z), color);
      } else if (kind === 3) {
        // Anemone: a soft mound with tentacles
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
        // Tube sponges standing up off the rock
        for (let t = 0; t < 3; t++) {
          const tube = new THREE.CylinderGeometry(0.02, 0.028, 0.14 + rand() * 0.16, 7, 1, true);
          tube.rotateZ((rand() - 0.5) * 0.35);
          reef.add(place(tube, faceX, y + (rand() - 0.5) * 0.08, z + (rand() - 0.5) * 0.1), color);
        }
      }
    }
  };
  coral(-1);
  coral(1);

  // ---------- the flat rectangular tunnel over the climb ----------
  // Mike: big rectangle, thin see-through glass, flat panels. A squared
  // straw mouth at each end, flat glass sides and a flat glass top
  // following the stair slope, water and reef in the thin shell overhead
  // and beside him, dry tunnel through the middle. Inner width 1.16m
  // clears both handrails, flat top 2.12m over the treads.
  const TUN = { cx: 0.06, hw: 0.58, h: 2.0, zFoot: 3.18, zHead: 1.85, shell: 0.14 };
  const stairY = (z: number) => 3.6 + ((3.0 - z) / (3.0 - 0.95)) * (7.18 - 3.6);
  const topY = (z: number) => Math.max(stairY(z), 3.6) + 0.12 + TUN.h;
  const botY = (z: number) => Math.max(3.58, stairY(z) - 0.18);
  // A point in the thin water shell: overhead, or down either flat side
  const shellPoint = (zone: number, off: number, yFrac: number, z: number) =>
    zone === 0
      ? new THREE.Vector3(TUN.cx + off, topY(z) + TUN.shell / 2, z)
      : new THREE.Vector3(
          TUN.cx + (zone === 1 ? -1 : 1) * (TUN.hw + TUN.shell / 2),
          botY(z) + 0.25 + yFrac * Math.max(0.2, topY(z) - botY(z) - 0.5),
          z
        );
  // Reef and coral in the shell, overhead and down both sides
  for (let i = 0; i < 90; i++) {
    const z = TUN.zHead + 0.08 + rand() * (TUN.zFoot - TUN.zHead - 0.16);
    const at = shellPoint(i % 3, (rand() - 0.5) * 2 * (TUN.hw - 0.08), rand(), z);
    const color = tint(coralTints[Math.floor(rand() * coralTints.length)], 0.85 + rand() * 0.4);
    if (i % 3 === 0) {
      const rock = new THREE.IcosahedronGeometry(0.05 + rand() * 0.05, 0);
      rock.scale(1, 0.75, 1);
      reef.add(place(rock, at.x, at.y, at.z), tint(rockTints[i % rockTints.length], 0.85 + rand() * 0.4));
    } else if (i % 3 === 1) {
      const fan = new THREE.CircleGeometry(0.07 + rand() * 0.07, 9);
      fan.scale(1, 1.25, 1);
      fan.rotateY(rand() * Math.PI);
      reef.add(place(fan, at.x, at.y, at.z), color);
    } else {
      const mound = new THREE.SphereGeometry(0.04 + rand() * 0.03, 9, 7);
      reef.add(place(mound, at.x, at.y, at.z), color);
      for (let t = 0; t < 5; t++) {
        const tentacle = new THREE.ConeGeometry(0.01, 0.08, 5);
        tentacle.translate(0, 0.04, 0);
        tentacle.rotateZ((rand() - 0.5) * 1.6);
        tentacle.rotateY(rand() * Math.PI * 2);
        reef.add(place(tentacle, at.x, at.y, at.z), color);
      }
    }
  }
  const reefMesh = new THREE.Mesh(
    reef.build(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide, emissive: 0x0a2436, emissiveIntensity: 0.55 })
  );
  reefMesh.name = 'aquarium reef and coral';
  group.add(reefMesh);

  // ---------- water, glass and the light bar ----------
  const water = new THREE.Mesh(
    new THREE.BoxGeometry(x1 - x0 - 0.02, waterY1 - waterY0, long - 0.04),
    new THREE.MeshStandardMaterial({ color: 0x2a93cc, transparent: true, opacity: 0.12, roughness: 0.15, depthWrite: false })
  );
  water.position.set(cx, (waterY0 + waterY1) / 2, cz);
  water.renderOrder = 3;
  water.raycast = () => {};
  group.add(water);
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xe8f8fc,
    transparent: true,
    opacity: 0.06,
    roughness: 0.03,
    metalness: 0.1,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  [x0 + 0.005, x1 - 0.005].forEach((x) => {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(long - 0.04, waterY1 - waterY0), glassMat);
    pane.rotation.y = Math.PI / 2;
    pane.position.set(x, (waterY0 + waterY1) / 2, cz);
    pane.renderOrder = 4;
    group.add(pane);
  });
  // Thin glass ends, and slim steel mullions dividing the long faces
  // into flat rectangular panels
  [z0 + 0.005, z1 - 0.005].forEach((z) => {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 - 0.04, waterY1 - waterY0), glassMat);
    pane.position.set(cx, (waterY0 + waterY1) / 2, z);
    pane.renderOrder = 4;
    group.add(pane);
  });
  [x0, x1].forEach((x) => {
    for (let i = 1; i < 4; i++) {
      box(0.035, waterY1 - waterY0, 0.035, steel, x, (waterY0 + waterY1) / 2, z0 + (long * i) / 4);
    }
  });
  // The tunnel shell: flat thin glass sides and top, water skin between
  // inner and outer panes. Depth-write-off, ordered above tank glass.
  const tunnelWater = new THREE.MeshStandardMaterial({
    color: 0x2a93cc,
    transparent: true,
    opacity: 0.14,
    roughness: 0.15,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const quadStrip = (
    a: (z: number) => THREE.Vector3,
    b: (z: number) => THREE.Vector3,
    mat: THREE.Material,
    order: number
  ) => {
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
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = order;
    mesh.raycast = () => {};
    group.add(mesh);
  };
  [-1, 1].forEach((side) => {
    // Flat side panes: inner glass, water skin, outer glass
    [0, TUN.shell / 2, TUN.shell].forEach((grow, i) => {
      const x = TUN.cx + side * (TUN.hw + grow);
      quadStrip(
        (z) => new THREE.Vector3(x, botY(z), z),
        (z) => new THREE.Vector3(x, topY(z) + grow, z),
        i === 1 ? tunnelWater : glassMat,
        i === 1 ? 5 : 6
      );
    });
  });
  // Flat top panes following the slope
  [0, TUN.shell / 2, TUN.shell].forEach((grow, i) => {
    quadStrip(
      (z) => new THREE.Vector3(TUN.cx - TUN.hw - grow, topY(z) + grow, z),
      (z) => new THREE.Vector3(TUN.cx + TUN.hw + grow, topY(z) + grow, z),
      i === 1 ? tunnelWater : glassMat,
      i === 1 ? 5 : 6
    );
  });
  // Squared steel corner rails running the slope, and square straw-mouth
  // frames at the foot and head of the climb
  const railBetween = (from: THREE.Vector3, to: THREE.Vector3, thick: number) => {
    const geo = new THREE.BoxGeometry(thick, from.distanceTo(to), thick);
    geo.rotateX(Math.atan2(to.z - from.z, to.y - from.y));
    const mesh = new THREE.Mesh(geo, steel);
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.castShadow = true;
    group.add(mesh);
  };
  [-1, 1].forEach((side) => {
    const xo = TUN.cx + side * (TUN.hw + TUN.shell);
    railBetween(
      new THREE.Vector3(xo, topY(TUN.zFoot) + TUN.shell, TUN.zFoot),
      new THREE.Vector3(xo, topY(TUN.zHead) + TUN.shell, TUN.zHead),
      0.055
    );
    railBetween(
      new THREE.Vector3(xo, botY(TUN.zFoot), TUN.zFoot),
      new THREE.Vector3(xo, botY(TUN.zHead), TUN.zHead),
      0.055
    );
  });
  [TUN.zFoot, TUN.zHead].forEach((z) => {
    const top = topY(z) + TUN.shell;
    const bot = botY(z);
    [-1, 1].forEach((side) => {
      const x = TUN.cx + side * (TUN.hw + TUN.shell / 2);
      box(0.08, top - bot, 0.08, steel, x, (top + bot) / 2, z);
      box(0.18, 0.2, 0.18, darkSteel, x, bot + 0.02, z);
    });
    box(2 * TUN.hw + TUN.shell + 0.08, 0.08, 0.08, steel, TUN.cx, top - 0.02, z);
  });
  // The light bar under the top trim, and its blue spill onto the steps
  const lightBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.025, long - 0.2),
    new THREE.MeshBasicMaterial({ color: 0xbfeaff })
  );
  lightBar.position.set(cx, waterY1 + 0.03, cz);
  group.add(lightBar);
  const spill = new THREE.PointLight(0x2fa8d8, 3.2, 6.5, 1.7);
  spill.position.set(x0 - 0.35, 5.25, cz);
  group.add(spill);
  const spillEast = new THREE.PointLight(0x2fa8d8, 1.6, 5, 1.8);
  spillEast.position.set(x1 + 0.35, 5.25, cz);
  group.add(spillEast);

  // ---------- fish: one instanced mesh, swimming both lanes ----------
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
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, emissive: 0x11202c, emissiveIntensity: 0.7 }),
    FISH
  );
  fishMesh.name = 'aquarium fish';
  fishMesh.frustumCulled = false;
  const fishTints = [0xffd23c, 0x2a6fe8, 0xff7a1a, 0x9b4de8, 0x2fd4c4, 0xff6fa5, 0xf2f2f2, 0x3ce86a];
  interface Fish {
    lane: number;
    y: number;
    z: number;
    speed: number;
    phase: number;
    size: number;
  }
  const fish: Fish[] = [];
  for (let i = 0; i < FISH; i++) {
    fish.push({
      lane: cx + (i % 2 === 0 ? -0.135 : 0.135) + (rand() - 0.5) * 0.03,
      y: waterY0 + 0.35 + rand() * (waterY1 - waterY0 - 0.7),
      z: z0 + 0.25 + rand() * (long - 0.5),
      speed: (0.14 + rand() * 0.22) * (rand() < 0.5 ? -1 : 1),
      phase: rand() * Math.PI * 2,
      size: 0.75 + rand() * 0.9,
    });
    fishMesh.setColorAt(i, new THREE.Color(fishTints[i % fishTints.length]));
  }
  if (fishMesh.instanceColor) fishMesh.instanceColor.needsUpdate = true;
  group.add(fishMesh);
  // Fish in the tunnel shell, overhead and beside him as he climbs
  const TUNNEL_FISH = 24;
  const tunnelFishMesh = new THREE.InstancedMesh(fishMesh.geometry, fishMesh.material, TUNNEL_FISH);
  tunnelFishMesh.name = 'aquarium tunnel fish';
  tunnelFishMesh.frustumCulled = false;
  const tunnelFish = Array.from({ length: TUNNEL_FISH }, (_, i) => {
    tunnelFishMesh.setColorAt(i, new THREE.Color(fishTints[(i + 3) % fishTints.length]));
    return {
      zone: i % 3,
      off: (rand() - 0.5) * 2 * (TUN.hw - 0.1),
      yFrac: rand(),
      z: TUN.zHead + 0.15 + rand() * (TUN.zFoot - TUN.zHead - 0.3),
      speed: (0.1 + rand() * 0.16) * (rand() < 0.5 ? -1 : 1),
      phase: rand() * Math.PI * 2,
      size: 0.65 + rand() * 0.7,
    };
  });
  if (tunnelFishMesh.instanceColor) tunnelFishMesh.instanceColor.needsUpdate = true;
  group.add(tunnelFishMesh);

  // ---------- bubbles rising off the reef ----------
  const bubbleMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.011, 7, 6),
    new THREE.MeshBasicMaterial({ color: 0xd8f4ff, transparent: true, opacity: 0.55, depthWrite: false }),
    BUBBLES
  );
  bubbleMesh.name = 'aquarium bubbles';
  bubbleMesh.frustumCulled = false;
  bubbleMesh.renderOrder = 3;
  const bubbles = Array.from({ length: BUBBLES }, (_, i) => ({
    x: cx + (i % 3 === 0 ? -0.15 : i % 3 === 1 ? 0.15 : 0) + (rand() - 0.5) * 0.05,
    z: z0 + 0.2 + rand() * (long - 0.4),
    y: waterY0 + rand() * (waterY1 - waterY0),
    speed: 0.22 + rand() * 0.3,
    wobble: rand() * Math.PI * 2,
  }));
  group.add(bubbleMesh);

  // Swim and rise only while drawn and near: throttled to ~30fps, and
  // frozen solid when the camera is across the house or out in Nashville.
  const dummy = new THREE.Object3D();
  let last = 0;
  let lastT = performance.now() / 1000;
  const swim = (camera: THREE.PerspectiveCamera) => {
    const now = performance.now();
    if (now - last < 33) return;
    const t = now / 1000;
    const dt = Math.min(0.1, t - lastT);
    last = now;
    lastT = t;
    if (camera.position.distanceTo(new THREE.Vector3(cx, 5.1, cz)) > 16) return;
    fish.forEach((f, i) => {
      f.z += f.speed * dt;
      if (f.z > z1 - 0.22) f.speed = -Math.abs(f.speed);
      if (f.z < z0 + 0.22) f.speed = Math.abs(f.speed);
      const heading = f.speed > 0 ? 0 : Math.PI;
      dummy.position.set(f.lane, f.y + Math.sin(t * 1.6 + f.phase) * 0.045, f.z);
      dummy.rotation.set(0, heading + Math.sin(t * 7 + f.phase) * 0.16, Math.sin(t * 2.2 + f.phase) * 0.08);
      dummy.scale.setScalar(f.size);
      dummy.updateMatrix();
      fishMesh.setMatrixAt(i, dummy.matrix);
    });
    fishMesh.instanceMatrix.needsUpdate = true;
    tunnelFish.forEach((f, i) => {
      f.z += f.speed * dt;
      if (f.z > TUN.zFoot - 0.14) f.speed = -Math.abs(f.speed);
      if (f.z < TUN.zHead + 0.14) f.speed = Math.abs(f.speed);
      const at = shellPoint(f.zone, f.off + Math.sin(t * 0.7 + f.phase) * 0.05, f.yFrac, f.z);
      dummy.position.copy(at);
      dummy.rotation.set(0, (f.speed > 0 ? 0 : Math.PI) + Math.sin(t * 7 + f.phase) * 0.16, Math.sin(t * 2 + f.phase) * 0.1);
      dummy.scale.setScalar(f.size);
      dummy.updateMatrix();
      tunnelFishMesh.setMatrixAt(i, dummy.matrix);
    });
    tunnelFishMesh.instanceMatrix.needsUpdate = true;
    bubbles.forEach((b, i) => {
      b.y += b.speed * dt;
      if (b.y > waterY1 - 0.04) b.y = waterY0 + 0.12;
      dummy.position.set(b.x + Math.sin(t * 3 + b.wobble) * 0.012, b.y, b.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(0.7 + ((i * 37) % 10) / 14);
      dummy.updateMatrix();
      bubbleMesh.setMatrixAt(i, dummy.matrix);
    });
    bubbleMesh.instanceMatrix.needsUpdate = true;
  };
  fishMesh.onBeforeRender = (_renderer: THREE.WebGLRenderer, _scene: THREE.Scene, camera: THREE.PerspectiveCamera) => swim(camera);
  // One still frame of fish, so the tank is alive even before the first swim tick
  swim(new THREE.PerspectiveCamera());
  return group;
}
