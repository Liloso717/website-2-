import * as THREE from 'three';
import { Joiner, place, seeded, tint } from '../squads/shapes';
import { ROOF, ROOF_POND } from './houseSize';
import { createEpoxyTigerFloor } from './marble';

const FISH = 22;
const FLAKES = 30;
/** How long a pinch of food lasts, in seconds */
const MEAL = 9;

/**
 * A reef tank sunk into the roof deck under a walk-on glass window in the
 * museum floor's epoxy. `group.userData.feed()` drops a pinch of flakes and
 * the fish come up for them. Same phone rules as the stair aquarium: instanced
 * fish, ~30fps, frozen unless drawn and near.
 */
export function buildRoofPond(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'rooftop fish tank under the glass floor';
  const rand = seeded(318);
  const { x0, x1, z0, z1 } = ROOF_POND;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const w = x1 - x0;
  const d = z1 - z0;
  const Y = ROOF.y;
  const bed = Y - 0.55;
  const top = Y - 0.08;

  const liner = new THREE.MeshStandardMaterial({ color: 0x0b3d52, roughness: 0.7, emissive: 0x0a4a66, emissiveIntensity: 0.7 });
  const box = (bw: number, bh: number, bd: number, mat: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  box(w, 0.03, d, liner, cx, bed - 0.015, cz);
  [z0, z1].forEach((z) => box(w, Y - 0.05 - bed, 0.02, liner, cx, (bed + Y - 0.05) / 2, z));
  [x0, x1].forEach((x) => box(0.02, Y - 0.05 - bed, d, liner, x, (bed + Y - 0.05) / 2, cz));

  const reef = new Joiner();
  reef.add(place(new THREE.BoxGeometry(w - 0.04, 0.03, d - 0.04), cx, bed + 0.015, cz), tint(0xcbb98f));
  const corals = [0xe8b13c, 0xf2a7bb, 0xd84a3a, 0x2fb3a3, 0x8b5fd6, 0xf2762e, 0x3a7bd8, 0x7ac74f];
  for (let i = 0; i < 60; i++) {
    const r = 0.035 + rand() * 0.06;
    const lump = new THREE.IcosahedronGeometry(r, 0);
    lump.scale(1, 0.7, 1);
    reef.add(place(lump, x0 + 0.1 + rand() * (w - 0.2), bed + 0.03 + r * 0.4, z0 + 0.1 + rand() * (d - 0.2)), tint(corals[i % corals.length], 0.8 + rand() * 0.4));
  }
  group.add(new THREE.Mesh(reef.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, emissive: 0x0a2436, emissiveIntensity: 0.55 })));

  const water = box(w - 0.03, top - bed, d - 0.03, new THREE.MeshStandardMaterial({ color: 0x1478b8, transparent: true, opacity: 0.16, roughness: 0.15, depthWrite: false }), cx, (top + bed) / 2, cz);
  water.renderOrder = 3;
  water.raycast = () => {};

  const body = new Joiner();
  const bodyGeo = new THREE.SphereGeometry(0.045, 10, 8);
  bodyGeo.scale(0.85, 0.5, 1.9);
  body.add(bodyGeo, tint(0xffffff));
  const tail = new THREE.ConeGeometry(0.045, 0.07, 6);
  tail.scale(1, 1, 0.2);
  tail.rotateX(Math.PI / 2);
  tail.translate(0, 0, -0.11);
  body.add(tail, tint(0xffffff, 0.82));
  const fishMesh = new THREE.InstancedMesh(body.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, emissive: 0x2a2014, emissiveIntensity: 0.8 }), FISH);
  fishMesh.name = 'rooftop tank fish';
  fishMesh.frustumCulled = false;
  const colors = [0xffd23c, 0xff7a1a, 0x2a6fe8, 0x9b4de8, 0x2fd4c4, 0xff6fa5, 0xf2f2f2];
  const fish = Array.from({ length: FISH }, (_, i) => {
    fishMesh.setColorAt(i, new THREE.Color(colors[i % colors.length]));
    return {
      pos: new THREE.Vector3(x0 + 0.2 + rand() * (w - 0.4), bed + 0.26 + rand() * 0.18, z0 + 0.2 + rand() * (d - 0.4)),
      heading: rand() * Math.PI * 2,
      speed: 0.14 + rand() * 0.16,
      depth: bed + 0.26 + rand() * 0.18,
      phase: rand() * Math.PI * 2,
      size: 1.35 + rand() * 0.75,
    };
  });
  group.add(fishMesh);

  const flakeMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.022, 0.006, 0.018), new THREE.MeshBasicMaterial({ color: 0xffa83a }), FLAKES);
  flakeMesh.name = 'fish food';
  flakeMesh.frustumCulled = false;
  const flakes = Array.from({ length: FLAKES }, () => ({ pos: new THREE.Vector3(), live: false }));
  group.add(flakeMesh);

  const pane = box(w, 0.05, d, createEpoxyTigerFloor(), cx, Y - 0.025, cz);
  pane.name = 'rooftop glass floor';
  pane.renderOrder = 5;
  const frame = new THREE.MeshStandardMaterial({ color: 0x101418, roughness: 0.4, metalness: 0.6 });
  [z0 + 0.045, z1 - 0.045].forEach((z) => box(w, 0.052, 0.09, frame, cx, Y - 0.025, z));
  [x0 + 0.045, x1 - 0.045].forEach((x) => box(0.09, 0.052, d, frame, x, Y - 0.025, cz));

  const dummy = new THREE.Object3D();
  const here = new THREE.Vector3(cx, Y, cz);
  let fed = -Infinity;
  let last = 0;
  const swim = (camera?: THREE.PerspectiveCamera) => {
    const now = performance.now();
    if (now - last < 33) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    if (camera && camera.position.distanceTo(here) > 16) return;
    const eating = t - fed < MEAL;
    flakes.forEach((f, i) => {
      if (!eating) f.live = false;
      if (f.live) f.pos.y = Math.max(bed + 0.1, f.pos.y - 0.035 * dt);
      dummy.position.copy(f.pos);
      dummy.rotation.set(0, i + t, 0);
      dummy.scale.setScalar(f.live ? 1 : 0);
      dummy.updateMatrix();
      flakeMesh.setMatrixAt(i, dummy.matrix);
    });
    flakeMesh.instanceMatrix.needsUpdate = true;
    fish.forEach((f, i) => {
      const food = eating ? flakes[i % FLAKES] : undefined;
      let speed = f.speed;
      let wantY = f.depth;
      if (food?.live) {
        const dx = food.pos.x - f.pos.x;
        const dz = food.pos.z - f.pos.z;
        f.heading = Math.atan2(dx, dz);
        speed = Math.min(0.55, Math.hypot(dx, dz) * 2);
        wantY = food.pos.y - 0.03;
        if (Math.hypot(dx, dz) < 0.05 && Math.abs(food.pos.y - f.pos.y) < 0.07) food.live = false;
      }
      f.pos.x += Math.sin(f.heading) * speed * dt;
      f.pos.z += Math.cos(f.heading) * speed * dt;
      f.pos.y += (wantY - f.pos.y) * Math.min(1, dt * 2);
      // Turn back off the glass walls
      if (f.pos.x < x0 + 0.16 || f.pos.x > x1 - 0.16 || f.pos.z < z0 + 0.16 || f.pos.z > z1 - 0.16) {
        f.pos.x = THREE.MathUtils.clamp(f.pos.x, x0 + 0.16, x1 - 0.16);
        f.pos.z = THREE.MathUtils.clamp(f.pos.z, z0 + 0.16, z1 - 0.16);
        f.heading = Math.atan2(cx - f.pos.x, cz - f.pos.z) + (rand() - 0.5);
      }
      dummy.position.copy(f.pos);
      dummy.rotation.set(0, f.heading + Math.sin(t * 7 + f.phase) * 0.16, 0);
      dummy.scale.setScalar(f.size);
      dummy.updateMatrix();
      fishMesh.setMatrixAt(i, dummy.matrix);
    });
    fishMesh.instanceMatrix.needsUpdate = true;
  };
  fishMesh.onBeforeRender = (_r: THREE.WebGLRenderer, _s: THREE.Scene, camera: THREE.PerspectiveCamera) => swim(camera);
  swim();

  group.userData.feed = () => {
    fed = performance.now() / 1000;
    const px = x0 + 0.35 + rand() * (w - 0.7);
    const pz = z0 + 0.35 + rand() * (d - 0.7);
    flakes.forEach((f) => {
      f.live = true;
      f.pos.set(px + (rand() - 0.5) * 0.55, top - rand() * 0.04, pz + (rand() - 0.5) * 0.55);
    });
  };
  return group;
}
