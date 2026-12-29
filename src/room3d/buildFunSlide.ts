/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { Joiner, place, tint } from '../squads/shapes';
import { BOWL, ROOF, TRAP_DOOR } from './houseSize';
import { softBox } from './softBox';

/**
 * The rooftop trap door and the fun slide under it. He steps on the door, falls through onto a
 * rainbow chute that runs west over the tall hall along the garage wall, hairpins back east,
 * loops round, and launches him off the lip into the giant cereal bowl.
 *
 * Everything static is joined into a couple of meshes; the only moving parts are the two door
 * leaves and the milk splash rings in the bowl.
 */

/** The chute's centre line, from the drop under the trap door to the launch lip over the bowl */
export const SLIDE_POINTS: [number, number, number][] = [
  [-3.05, 6.02, 6.5],
  [-3.85, 5.62, 6.4],
  [-4.9, 5.12, 6.35],
  [-5.9, 4.62, 6.2],
  [-6.42, 4.22, 5.75],
  [-6.35, 3.88, 5.05],
  [-5.55, 3.45, 5.6],
  [-4.6, 2.95, 6.05],
  [-3.95, 2.55, 6.15],
  [-3.8, 2.28, 5.72],
  [-4.15, 2.02, 5.42],
];

export interface FunSlideHandle {
  group: THREE.Group;
  /** The trap door itself, for tapping */
  trap: THREE.Object3D;
  /** The chute centre line he rides */
  curve: THREE.CatmullRomCurve3;
  /** 0 shut, 1 swung open under him */
  setDoor: (open: number) => void;
  /** Milk rings burst out across the bowl */
  splash: () => void;
  update: (dt: number, elapsed: number) => void;
}

const RAINBOW = [0x17938e, 0xf4c34a, 0xe2622a, 0xff5d8f, 0x37c3c4, 0x8b3dff];

export function buildFunSlide(): FunSlideHandle {
  const group = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(
    SLIDE_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    'centripetal',
    0.5
  );

  // ---------- the chute: a U-shaped ribbon swept along the curve, rainbow-banded ----------
  const SEGMENTS = 140;
  const across: [number, number][] = [
    [-0.44, 0.36],
    [-0.36, 0.12],
    [-0.2, 0.03],
    [0, 0],
    [0.2, 0.03],
    [0.36, 0.12],
    [0.44, 0.36],
  ];
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const point = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const color = new THREE.Color();
  for (let i = 0; i <= SEGMENTS; i++) {
    const u = i / SEGMENTS;
    curve.getPointAt(u, point);
    curve.getTangentAt(u, tangent);
    side.crossVectors(up, tangent).normalize();
    // Bank into the bends a little, like a water slide
    const ahead = curve.getTangentAt(Math.min(1, u + 0.02), new THREE.Vector3());
    const bank = THREE.MathUtils.clamp((tangent.x * ahead.z - tangent.z * ahead.x) * 2.4, -0.35, 0.35);
    color.set(RAINBOW[Math.floor(u * 18) % RAINBOW.length]);
    across.forEach(([off, lift]) => {
      pos.push(
        point.x + side.x * off,
        point.y + lift + off * bank,
        point.z + side.z * off
      );
      // The bed is a touch paler than the rails so he reads against it
      const k = Math.abs(off) < 0.25 ? 1.12 : 0.92;
      col.push(color.r * k, color.g * k, color.b * k);
    });
    if (i < SEGMENTS) {
      const a = i * across.length;
      const b = a + across.length;
      for (let j = 0; j < across.length - 1; j++) {
        idx.push(a + j, b + j, a + j + 1, a + j + 1, b + j, b + j + 1);
      }
    }
  }
  const chuteGeo = new THREE.BufferGeometry();
  chuteGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  chuteGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  chuteGeo.setIndex(idx);
  chuteGeo.computeVertexNormals();
  const chute = new THREE.Mesh(
    chuteGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.05, side: THREE.DoubleSide })
  );
  chute.castShadow = chute.receiveShadow = true;
  group.add(chute);

  // ---------- supports, signs and trim, joined into one mesh ----------
  const solid = new Joiner();
  const glow = new Joiner();
  const ink = tint(0x1b1f26);
  const gold = tint(0xd8b15a);
  const teal = tint(0x17938e);
  const box = (to: Joiner, w: number, h: number, d: number, x: number, y: number, z: number, c: ReturnType<typeof tint>, round = 0.015) =>
    to.add(place(softBox(w, h, d, Math.min(round, w / 3, h / 3, d / 3), 1), x, y, z), c);

  // Posts down to the tall-hall floor, kept clear of the bowl and the garage wall
  const postAt = (u: number) => {
    curve.getPointAt(u, point);
    if (Math.hypot(point.x - BOWL.x, point.z - BOWL.z) < BOWL.r + 0.35) return;
    const top = point.y - 0.06;
    if (top < 1.2) return;
    solid.add(place(new THREE.CylinderGeometry(0.055, 0.07, top, 10), point.x, top / 2 + 0.03, point.z), ink);
    solid.add(place(new THREE.CylinderGeometry(0.16, 0.19, 0.07, 14), point.x, 0.095, point.z), gold);
    // A cross brace up to the chute bed
    solid.add(place(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 8).rotateZ(Math.PI / 2), point.x, top - 0.04, point.z), ink);
  };
  [0.1, 0.24, 0.38, 0.5, 0.62, 0.86].forEach(postAt);

  // Gold lip at the launch end, so the jump reads
  const lip = curve.getPointAt(1, new THREE.Vector3());
  const lipTan = curve.getTangentAt(1, new THREE.Vector3());
  const lipYaw = Math.atan2(lipTan.x, lipTan.z);
  const lipBar = softBox(0.95, 0.09, 0.16, 0.03, 1).rotateY(lipYaw);
  solid.add(place(lipBar, lip.x, lip.y + 0.02, lip.z), gold);

  // ---------- the trap door in the roof ----------
  const trap = new THREE.Group();
  const { x: tx, z: tz, half } = TRAP_DOOR;
  const Y = ROOF.y;
  // Frame ring round the hole, hazard-striped gold and ink
  const frame = new Joiner();
  const stripe = (w: number, d: number, x: number, z: number) => {
    const n = Math.max(2, Math.round(Math.max(w, d) / 0.16));
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n - 0.5;
      box(frame, w > d ? w / n : w, 0.07, w > d ? d : d / n, x + (w > d ? k * w : 0), Y + 0.035, z + (w > d ? 0 : k * d), i % 2 ? ink : gold, 0.005);
    }
  };
  stripe(half * 2 + 0.3, 0.15, tx, tz - half - 0.075);
  stripe(half * 2 + 0.3, 0.15, tx, tz + half + 0.075);
  stripe(0.15, half * 2, tx - half - 0.075, tz);
  stripe(0.15, half * 2, tx + half + 0.075, tz);
  const frameMesh = new THREE.Mesh(
    frame.build(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.25 })
  );
  frameMesh.castShadow = frameMesh.receiveShadow = true;
  trap.add(frameMesh);

  // Two leaves, hinged at the east and west edges, swinging down and under
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x17938e, roughness: 0.38, metalness: 0.15 });
  const leafTrim = new THREE.MeshStandardMaterial({ color: 0xd8b15a, roughness: 0.35, metalness: 0.55 });
  const leaves: THREE.Group[] = [];
  [-1, 1].forEach((s) => {
    const hinge = new THREE.Group();
    hinge.position.set(tx + s * half, Y - 0.02, tz);
    const leaf = new THREE.Mesh(softBox(half, 0.055, half * 2, 0.015, 1), leafMat);
    leaf.position.set(-s * half / 2, 0, 0);
    leaf.castShadow = leaf.receiveShadow = true;
    hinge.add(leaf);
    // A gold ring handle and a star on each leaf
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.016, 8, 20).rotateX(Math.PI / 2), leafTrim);
    ring.position.set(-s * (half - 0.14), 0.045, 0);
    hinge.add(ring);
    const star = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 5), leafTrim);
    star.position.set(-s * half / 2, 0.04, 0);
    hinge.add(star);
    trap.add(hinge);
    leaves.push(hinge);
  });

  // The sign, so he can find it: post, board, and a painted face
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 256;
  const ctx = signCanvas.getContext('2d')!;
  ctx.fillStyle = '#0c3a3d';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#d8b15a';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 236);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4c34a';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('TRAP DOOR', 256, 84);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.fillText('SLIDE TO THE', 256, 148);
  ctx.fillStyle = '#ff5d8f';
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.fillText('CEREAL BOWL', 256, 214);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  signTex.anisotropy = 4;
  const sign = new THREE.Group();
  sign.position.set(tx + half + 0.42, Y, tz - half - 0.1);
  sign.rotation.y = -0.5;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.15, 10), new THREE.MeshStandardMaterial({ color: 0x1b1f26, roughness: 0.5, metalness: 0.4 }));
  post.position.y = 0.57;
  post.castShadow = true;
  sign.add(post);
  const board = new THREE.Mesh(
    softBox(1.06, 0.54, 0.05, 0.02, 1),
    new THREE.MeshStandardMaterial({ color: 0x0c3a3d, roughness: 0.45 })
  );
  board.position.y = 1.32;
  board.castShadow = true;
  sign.add(board);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(1.0, 0.5),
    new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false })
  );
  face.position.set(0, 1.32, 0.028);
  sign.add(face);
  const faceBack = face.clone();
  faceBack.rotation.y = Math.PI;
  faceBack.position.z = -0.028;
  sign.add(faceBack);
  trap.add(sign);

  // String of bulbs round the frame so it pops at night
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    glow.add(
      place(new THREE.SphereGeometry(0.032, 8, 6), tx + Math.cos(a) * (half + 0.16), Y + 0.1, tz + Math.sin(a) * (half + 0.16)),
      tint(RAINBOW[i % RAINBOW.length], 1.6)
    );
  }
  group.add(trap);

  const solidMesh = new THREE.Mesh(
    solid.build(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.3 })
  );
  solidMesh.castShadow = solidMesh.receiveShadow = true;
  group.add(solidMesh);
  const glowMesh = new THREE.Mesh(glow.build(), new THREE.MeshBasicMaterial({ vertexColors: true }));
  group.add(glowMesh);

  // ---------- milk splash rings in the bowl ----------
  const rings: { mesh: THREE.Mesh; t: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.52, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xfffaf0, transparent: true, opacity: 0, depthWrite: false })
    );
    mesh.position.set(BOWL.x, BOWL.milk + 0.03 + i * 0.012, BOWL.z);
    mesh.visible = false;
    mesh.renderOrder = 3;
    group.add(mesh);
    rings.push({ mesh, t: 9 });
  }

  let doorOpen = 0;
  return {
    group,
    trap,
    curve,
    setDoor: (open) => {
      doorOpen = THREE.MathUtils.clamp(open, 0, 1);
      const swing = doorOpen * doorOpen * (3 - 2 * doorOpen) * 1.85;
      leaves[0].rotation.z = -swing;
      leaves[1].rotation.z = swing;
    },
    splash: () => {
      rings.forEach((r, i) => {
        r.t = -i * 0.14;
        r.mesh.visible = true;
      });
    },
    update: (dt) => {
      rings.forEach((r) => {
        if (r.t > 1.4) {
          r.mesh.visible = false;
          return;
        }
        r.t += dt;
        if (r.t < 0) return;
        const k = r.t / 1.4;
        const s = 0.35 + k * 1.65;
        r.mesh.scale.set(s, 1, s);
        (r.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - k);
        r.mesh.position.y = BOWL.milk + 0.03 + Math.sin(k * Math.PI) * 0.09;
      });
      void doorOpen;
    },
  };
}
