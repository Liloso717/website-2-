/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { softBox } from '../room3d/softBox';

/**
 * The field for StarWarfare: a turf pitch between two stages, orange at the near end and purple at the
 * far end, with festival speakers, planters and low walls to fight around. Everything that stands still is
 * merged into a few meshes so a phone draws it in a handful of calls.
 */

export const FIELD = { w: 32, l: 54 };
export const TEAM_HEX = { orange: 0xff7a1a, purple: 0x8b3dff } as const;

/** Something you can't walk or shoot through. `r` makes it round. */
export interface Block {
  x: number;
  z: number;
  hx: number;
  hz: number;
  r?: number;
}

export interface Arena {
  group: THREE.Group;
  blocks: Block[];
  /** Light from the sky, for shiny things */
  skyScene: THREE.Scene;
  dispose: () => void;
}

type Tint = [number, number, number];

const _c = new THREE.Color();
const tint = (hex: number, k = 1): Tint => {
  _c.set(hex);
  return [_c.r * k, _c.g * k, _c.b * k];
};

/** Same numbers every visit, so the field never changes shape */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Collects shapes with their own color and joins them into one geometry */
export class Joiner {
  private parts: { geo: THREE.BufferGeometry; color: Tint; shade?: (y: number) => number }[] = [];

  add(geo: THREE.BufferGeometry, color: Tint, shade?: (y: number) => number): void {
    this.parts.push({ geo: geo.index ? geo.toNonIndexed() : geo, color, shade });
    if (geo.index) geo.dispose();
  }

  build(): THREE.BufferGeometry {
    const total = this.parts.reduce((n, p) => n + p.geo.getAttribute('position').count, 0);
    const pos = new Float32Array(total * 3);
    const nor = new Float32Array(total * 3);
    const col = new Float32Array(total * 3);
    let o = 0;
    this.parts.forEach(({ geo, color, shade }) => {
      const p = geo.getAttribute('position');
      pos.set(p.array as Float32Array, o * 3);
      nor.set(geo.getAttribute('normal').array as Float32Array, o * 3);
      for (let i = 0; i < p.count; i++) {
        const k = shade ? shade(p.getY(i)) : 1;
        col[(o + i) * 3] = color[0] * k;
        col[(o + i) * 3 + 1] = color[1] * k;
        col[(o + i) * 3 + 2] = color[2] * k;
      }
      o += p.count;
      geo.dispose();
    });
    this.parts = [];
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return out;
  }
}

const lathe = (points: [number, number][], seg = 24) =>
  new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), seg);

/** A soft, uneven clump covered in small pointed leaves */
function leaves(rand: () => number, r: number, detail = 3, cover = 150): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(r, detail);
  const p = geo.getAttribute('position');
  const v = new THREE.Vector3();
  const a = rand() * 9;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const bump =
      Math.sin(v.x * 9 + a) * Math.cos(v.y * 8 - a) * 0.09 + Math.sin(v.z * 17 + v.x * 13 + a) * Math.sin(v.y * 19 + a) * 0.08;
    v.multiplyScalar(r * (1 + bump) * 0.93);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  // Rounded shading underneath, then the leaves on top
  const pos = Array.from(p.array as Float32Array);
  const nor = Array.from(geo.getAttribute('normal').array as Float32Array);
  const n = new THREE.Vector3();
  const side = new THREE.Vector3();
  const tip = new THREE.Vector3();
  const mid = new THREE.Vector3();
  for (let i = 0; i < cover; i++) {
    n.set(rand() * 2 - 1, rand() * 1.5 - 0.5, rand() * 2 - 1).normalize();
    side.set(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).cross(n).normalize();
    tip.crossVectors(n, side).addScaledVector(n, 0.55 + rand() * 0.6).normalize();
    const len = r * (0.22 + rand() * 0.14);
    v.copy(n).multiplyScalar(r * 0.92);
    mid.copy(v).addScaledVector(tip, len * 0.45);
    const end = v.clone().addScaledVector(tip, len);
    const a1 = mid.clone().addScaledVector(side, len * 0.24);
    const b1 = mid.clone().addScaledVector(side, -len * 0.24);
    [v, a1, end, v, end, b1].forEach((q) => pos.push(q.x, q.y, q.z));
    for (let k = 0; k < 6; k++) nor.push(n.x + side.x * (k < 3 ? 0.35 : -0.35), n.y + 0.2, n.z + side.z * (k < 3 ? 0.35 : -0.35));
  }
  geo.dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  out.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
  return out;
}

function paintTurf(ground: { w: number; l: number }, seal: number): HTMLCanvasElement {
  const px = 26;
  const c = document.createElement('canvas');
  c.width = Math.round(ground.w * px);
  c.height = Math.round(ground.l * px);
  const g = c.getContext('2d');
  if (!g) return c;
  const X = (x: number) => (x + ground.w / 2) * px;
  const Z = (z: number) => (z + ground.l / 2) * px;
  const rand = seeded(seal);
  // Paving all round, laid in offset slabs
  g.fillStyle = '#8f867c';
  g.fillRect(0, 0, c.width, c.height);
  const slab = px * 1.5;
  for (let row = 0; row * slab < c.height; row++) {
    for (let col = -1; col * slab * 1.6 < c.width; col++) {
      const l = 50 + rand() * 9;
      g.fillStyle = `hsl(${24 + rand() * 14} ${7 + rand() * 6}% ${l}%)`;
      g.fillRect(col * slab * 1.6 + (row % 2 ? slab * 0.8 : 0) + 1.5, row * slab + 1.5, slab * 1.6 - 3, slab - 3);
    }
  }
  // Mown turf
  const x0 = X(-FIELD.w / 2 + 1.2);
  const w = X(FIELD.w / 2 - 1.2) - x0;
  const z0 = Z(-FIELD.l / 2 + 1.2);
  const h = Z(FIELD.l / 2 - 1.2) - z0;
  g.save();
  g.beginPath();
  g.roundRect(x0, z0, w, h, px * 2.4);
  g.clip();
  const bands = 13;
  for (let i = 0; i < bands; i++) {
    g.fillStyle = i % 2 ? '#3f8a45' : '#4c9a4d';
    g.fillRect(x0, z0 + (i * h) / bands, w, h / bands + 1);
  }
  // End zones in team colors
  const zone = (from: number, to: number, color: string) => {
    const grad = g.createLinearGradient(0, Z(from), 0, Z(to));
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(x0, Math.min(Z(from), Z(to)), w, Math.abs(Z(to) - Z(from)));
  };
  zone(FIELD.l / 2 - 1, FIELD.l / 2 - 13, 'rgba(255,116,20,0.8)');
  zone(-FIELD.l / 2 + 1, -FIELD.l / 2 + 13, 'rgba(126,48,255,0.8)');
  // Blades and worn patches
  for (let i = 0; i < 26000; i++) {
    const v = rand();
    g.fillStyle = v < 0.5 ? 'rgba(18,58,24,0.16)' : 'rgba(214,240,150,0.12)';
    g.fillRect(x0 + rand() * w, z0 + rand() * h, 1.2, 2 + rand() * 4);
  }
  for (let i = 0; i < 46; i++) {
    const x = x0 + rand() * w;
    const y = z0 + rand() * h;
    const r = px * (0.5 + rand() * 1.5);
    const wear = g.createRadialGradient(x, y, 0, x, y, r);
    wear.addColorStop(0, 'rgba(122,104,62,0.24)');
    wear.addColorStop(1, 'rgba(122,104,62,0)');
    g.fillStyle = wear;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Lines
  g.strokeStyle = 'rgba(255,255,255,0.86)';
  g.lineWidth = px * 0.14;
  [-FIELD.l / 2 + 12.5, 0, FIELD.l / 2 - 12.5].forEach((z) => {
    g.beginPath();
    g.moveTo(x0, Z(z));
    g.lineTo(x0 + w, Z(z));
    g.stroke();
  });
  g.restore();
  g.beginPath();
  g.roundRect(x0, z0, w, h, px * 2.4);
  g.stroke();
  // Center ring
  g.fillStyle = 'rgba(12,58,61,0.9)';
  g.beginPath();
  g.arc(X(0), Z(0), px * 3.5, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#f4d482';
  g.lineWidth = px * 0.2;
  g.stroke();
  g.fillStyle = '#f4d482';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `900 ${px * 3.1}px "Arial Black", Arial, sans-serif`;
  g.fillText('717', X(0), Z(0.12));
  return c;
}

export function buildArena(lite: boolean): Arena {
  const group = new THREE.Group();
  const blocks: Block[] = [];
  const rand = seeded(717);
  const solid = new Joiner();
  const glow = new Joiner();
  const green = new Joiner();

  // ---------- ground ----------
  const ground = { w: FIELD.w + 16, l: FIELD.l + 26 };
  const art = paintTurf(ground, 7);
  const turf = new THREE.CanvasTexture(art);
  turf.colorSpace = THREE.SRGBColorSpace;
  turf.anisotropy = lite ? 4 : 8;
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(ground.w, ground.l).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: turf, roughness: 0.95, metalness: 0 })
  );
  floor.receiveShadow = true;
  group.add(floor);
  const beyond = new THREE.Mesh(
    new THREE.CircleGeometry(150, 40).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x57704a, roughness: 1 })
  );
  beyond.position.y = -0.06;
  group.add(beyond);

  // ---------- grass standing up along the edges and round the props ----------
  const tufts: [number, number][] = [];

  // ---------- props ----------
  const cream = tint(0xe9dfcb);
  const teal = tint(0x0f5257);
  const gold = tint(0xc99a3c);
  const dark = tint(0x1b1d22);
  const place = (geo: THREE.BufferGeometry, x: number, y: number, z: number, turn = 0) =>
    geo.applyMatrix4(new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z));
  const lay = (x: number, z: number, turn: number, dx: number, dz: number): [number, number] => [
    x + Math.cos(turn) * dx + Math.sin(turn) * dz,
    z - Math.sin(turn) * dx + Math.cos(turn) * dz,
  ];

  /** A chest-high wall with a stone cap and a light strip in the color of the end it's nearest */
  const wall = (x: number, z: number, len: number, along: boolean) => {
    const turn = along ? Math.PI / 2 : 0;
    const team = z > 0 ? tint(TEAM_HEX.orange, 2.1) : tint(TEAM_HEX.purple, 2.4);
    solid.add(place(softBox(len, 0.98, 0.5, 0.1, 3), x, 0.49, z, turn), cream, (y) => 0.72 + y * 0.28);
    solid.add(place(softBox(len + 0.16, 0.14, 0.66, 0.06, 3), x, 1.05, z, turn), teal);
    solid.add(place(softBox(len + 0.12, 0.16, 0.62, 0.05, 2), x, 0.08, z, turn), dark);
    [-1, 1].forEach((side) => {
      const [gx, gz] = lay(x, z, turn, 0, side * 0.262);
      glow.add(place(softBox(len - 0.5, 0.05, 0.02, 0.008, 1), gx, 0.78, gz, turn), team);
      for (let i = 0; i < 3; i++) {
        const [px, pz] = lay(x, z, turn, (i - 1) * (len / 3), side * 0.25);
        solid.add(place(softBox(len / 3 - 0.24, 0.42, 0.04, 0.018, 2), px, 0.44, pz, turn), tint(0xd6c8ab));
      }
    });
    blocks.push({ x, z, hx: along ? 0.33 : len / 2 + 0.08, hz: along ? len / 2 + 0.08 : 0.33 });
  };

  /** Stacked festival speakers */
  const speakers = (x: number, z: number, turn: number) => {
    const box = (y: number, hgt: number, cones: [number, number, number][]) => {
      solid.add(place(softBox(1.5, hgt, 1.1, 0.09, 3), x, y + hgt / 2, z, turn), dark);
      [1, -1].forEach((side) => {
        const face = turn + (side < 0 ? Math.PI : 0);
        const front = (geo: THREE.BufferGeometry, dx: number, up: number, out: number, color: Tint, to = solid) => {
          const [fx, fz] = lay(x, z, face, dx, out);
          to.add(place(geo, fx, y + up, fz, face), color);
        };
        front(softBox(1.34, hgt - 0.16, 0.03, 0.014, 1), 0, hgt / 2, 0.55, tint(0x454a55));
        cones.forEach(([dx, up, r]) => {
          const cone = lathe([[0.001, 0.02], [r * 0.24, 0.03], [r * 0.3, -0.02], [r * 0.82, 0.05], [r * 0.9, 0.085], [r, 0.06], [r, 0]], 28).rotateX(Math.PI / 2);
          front(cone, dx, up, 0.56, tint(0x8a909c));
          front(new THREE.TorusGeometry(r * 0.98, 0.022, 8, 32), dx, up, 0.62, gold);
          front(new THREE.SphereGeometry(r * 0.22, 14, 8).scale(1, 1, 0.5), dx, up, 0.59, gold);
        });
      });
    };
    box(0, 1.25, [[0, 0.63, 0.5]]);
    box(1.25, 0.95, [[-0.33, 0.48, 0.27], [0.33, 0.48, 0.27]]);
    const across = Math.abs(Math.sin(turn)) > 0.7;
    blocks.push({ x, z, hx: across ? 0.58 : 0.78, hz: across ? 0.78 : 0.58 });
  };

  /** A long planter with a clipped, leafy hedge */
  const planter = (x: number, z: number, len: number, along: boolean) => {
    const turn = along ? Math.PI / 2 : 0;
    solid.add(place(softBox(len, 0.52, 0.95, 0.09, 3), x, 0.26, z, turn), tint(0xb9684a), (y) => 0.75 + y * 0.45);
    solid.add(place(softBox(len + 0.1, 0.1, 1.05, 0.045, 2), x, 0.52, z, turn), tint(0xd08a68));
    const n = Math.round(len / 0.5);
    for (let i = 0; i < n; i++) {
      const [lx, lz] = lay(x, z, turn, -len / 2 + 0.36 + (i * (len - 0.72)) / Math.max(1, n - 1), (rand() - 0.5) * 0.16);
      green.add(place(leaves(rand, 0.44 + rand() * 0.1), lx, 0.88 + rand() * 0.1, lz), tint(rand() < 0.5 ? 0x4f9440 : 0x3d7f3b, 0.85 + rand() * 0.4), (y) => 0.45 + y * 0.5);
      if (rand() < 0.75) {
        const flower = tint(z > 0 ? 0xffa14a : 0xb98aff, 1.1);
        for (let k = 0; k < 4; k++) {
          const a = rand() * 6.28;
          green.add(place(new THREE.IcosahedronGeometry(0.055, 1), lx + Math.cos(a) * 0.36, 1.12 + rand() * 0.2, lz + Math.sin(a) * 0.36), flower);
        }
      }
    }
    blocks.push({ x, z, hx: along ? 0.53 : len / 2 + 0.05, hz: along ? len / 2 + 0.05 : 0.53 });
  };

  /** A fluted column with a lamp on top */
  const column = (x: number, z: number) => {
    const shaft = lathe([[0.52, 0.3], [0.44, 0.5], [0.4, 1.6], [0.38, 2.5], [0.46, 2.7]], 80);
    const p = shaft.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const k = 1 - 0.05 * (0.5 + 0.5 * Math.cos(a * 10));
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
    }
    shaft.computeVertexNormals();
    solid.add(place(shaft, x, 0, z), cream);
    solid.add(place(lathe([[0.001, 0], [0.7, 0], [0.7, 0.14], [0.6, 0.2], [0.58, 0.3], [0.5, 0.34]], 36), x, 0, z), teal);
    solid.add(place(lathe([[0.42, 0], [0.62, 0.1], [0.62, 0.22], [0.001, 0.24]], 36), x, 2.68, z), teal);
    glow.add(place(new THREE.SphereGeometry(0.26, 22, 14), x, 3.14, z), z > 0 ? tint(0xffb066, 1.7) : tint(0xb58aff, 1.8));
    solid.add(place(new THREE.TorusGeometry(0.27, 0.02, 8, 30).rotateX(Math.PI / 2), x, 3.14, z), gold);
    blocks.push({ x, z, hx: 0.6, hz: 0.6, r: 0.6 });
  };

  // One half of the field; the other half is the same, turned round, so it's fair
  const half: (() => void)[] = [];
  const both = (make: (x: number, z: number, turn: number) => void, x: number, z: number, turn = 0) =>
    half.push(() => {
      make(x, z, turn);
      make(-x, -z, turn + Math.PI);
    });
  both((x, z) => wall(x, z, 3.4, false), 0, 7.2);
  both((x, z) => wall(x, z, 3, true), 6.2, 3.6);
  both((x, z) => wall(x, z, 3, false), -8.8, 10.6);
  both((x, z) => wall(x, z, 3.2, false), 7.4, 14.6);
  both((x, z) => planter(x, z, 3.6, false), -5.2, 14.8);
  both((x, z) => planter(x, z, 3.2, true), -11.6, 4.4);
  both((x, z) => planter(x, z, 3, false), 12, 9.4);
  both((x, z, t) => speakers(x, z, t), -5.4, 5.4, 0);
  both((x, z, t) => speakers(x, z, t), 3.6, 11.6, 0);
  both((x, z) => column(x, z), 10.6, 4.2);
  both((x, z) => column(x, z), -1.8, 18.2);
  both((x, z) => column(x, z), 12.4, 18.4);
  half.forEach((make) => make());

  // ---------- a stage at each end ----------
  [1, -1].forEach((side) => {
    const z = side * (FIELD.l / 2 + 6.4);
    const color = side > 0 ? tint(TEAM_HEX.orange, 1.9) : tint(TEAM_HEX.purple, 2.2);
    solid.add(place(softBox(18, 0.9, 5, 0.12, 3), 0, 0.45, z), dark);
    solid.add(place(softBox(18.2, 0.1, 5.2, 0.05, 2), 0, 0.92, z), tint(0x3a3d45));
    for (let i = 0; i < 9; i++) glow.add(place(softBox(1.5, 0.07, 0.03, 0.01, 1), -7.6 + i * 1.9, 0.62, z - side * 2.52), color);
    // Trusses
    [-8.4, 8.4].forEach((x) => {
      [[-0.22, -0.22], [0.22, -0.22], [0.22, 0.22], [-0.22, 0.22]].forEach(([dx, dz]) =>
        solid.add(place(new THREE.CylinderGeometry(0.035, 0.035, 6.6, 8), x + dx, 4.2, z + dz), tint(0x9aa0aa))
      );
      for (let y = 0; y < 11; y++) {
        const brace = new THREE.CylinderGeometry(0.02, 0.02, 0.74, 6).rotateZ(y % 2 ? 0.82 : -0.82);
        solid.add(place(brace.clone(), x, 1.25 + y * 0.58, z + 0.22), tint(0x9aa0aa));
        solid.add(place(brace, x, 1.25 + y * 0.58, z - 0.22), tint(0x9aa0aa));
      }
    });
    [-0.2, 0.2].forEach((dy) => solid.add(place(new THREE.CylinderGeometry(0.04, 0.04, 17.2, 8).rotateZ(Math.PI / 2), 0, 7.4 + dy, z), tint(0x9aa0aa)));
    for (let i = 0; i < 7; i++) {
      const x = -6.6 + i * 2.2;
      solid.add(place(lathe([[0.001, 0.3], [0.16, 0.28], [0.2, 0], [0.18, 0]], 18).rotateX(side * 0.6), x, 7, z), dark);
      glow.add(place(new THREE.SphereGeometry(0.15, 14, 8), x, 6.98, z - side * 0.02), color);
    }
    // The big screen, a grid of glowing tiles that spells nothing and just shimmers in team color
    solid.add(place(softBox(12.6, 3.05, 0.3, 0.08, 2), 0, 2.78, z + side * 1.6), dark);
    for (let ix = 0; ix < 22; ix++)
      for (let iy = 0; iy < 5; iy++) {
        const wave = 0.25 + 0.75 * Math.max(0, Math.sin(ix * 0.62 + Math.sin(iy * 0.9) * 1.4) * 0.5 + 0.5 - Math.abs(iy - 2) * 0.12);
        glow.add(
          place(new THREE.PlaneGeometry(0.5, 0.5).rotateY(side > 0 ? Math.PI : 0), -5.78 + ix * 0.55, 1.68 + iy * 0.55, z + side * 1.43),
          [color[0] * wave, color[1] * wave, color[2] * wave]
        );
      }
  });

  // ---------- hedge and palms round the outside ----------
  for (const side of [-1, 1]) {
    for (let z = -FIELD.l / 2; z <= FIELD.l / 2; z += 0.95) {
      const x = side * (FIELD.w / 2 + 0.9 + (rand() - 0.5) * 0.3);
      green.add(place(leaves(rand, 0.78 + rand() * 0.22, 2, 120), x, 0.62 + rand() * 0.18, z), tint(rand() < 0.5 ? 0x3f7d39 : 0x4d8f41, 0.8 + rand() * 0.4), (y) => 0.4 + y * 0.42);
    }
    for (let i = 0; i < 6; i++) {
      const x = side * (FIELD.w / 2 + 3.4 + rand() * 1.6);
      const z = -FIELD.l / 2 + 3 + (i * (FIELD.l - 6)) / 5 + (rand() - 0.5) * 3;
      const h = 6.4 + rand() * 2.4;
      const lean = (rand() - 0.5) * 1.6;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x, 0, z),
        new THREE.Vector3(x + lean * 0.2, h * 0.4, z),
        new THREE.Vector3(x + lean, h, z + lean * 0.3),
      ]);
      const trunk = new THREE.TubeGeometry(curve, 26, 0.2, 10);
      const tp = trunk.getAttribute('position');
      for (let k = 0; k < tp.count; k++) tp.setY(k, tp.getY(k) + Math.sin(Math.floor(k / 11) * 2.1) * 0.03);
      trunk.computeVertexNormals();
      solid.add(trunk, tint(0x8a6a4a), (y) => 0.7 + 0.3 * Math.abs(Math.sin(y * 6)));
      const top = curve.getPoint(1);
      const fronds = 13;
      for (let f = 0; f < fronds; f++) {
        const a = (f / fronds) * Math.PI * 2 + rand() * 0.3;
        const len = 2.7 + rand() * 0.7;
        const rise = 0.5 + rand() * 0.6;
        const verts: number[] = [];
        const steps = 13;
        const at = (t: number) => new THREE.Vector3(Math.cos(a) * len * t, rise * Math.sin(t * 2.2) - t * t * 1.9, Math.sin(a) * len * t).add(top);
        const across = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
        for (let s = 1; s < steps; s++) {
          const p = at(s / steps);
          const q = at(Math.min(1, (s + 1.5) / steps));
          const wide = Math.sin(Math.min(1, (s / steps) * 1.15) * Math.PI) * 0.62 + 0.08;
          [-1, 1].forEach((d) => {
            const tip = q.clone().addScaledVector(across, d * wide).add(new THREE.Vector3(0, -wide * 0.45, 0));
            const root2 = at((s + 0.7) / steps);
            const tri = d > 0 ? [p, tip, root2] : [p, root2, tip];
            tri.forEach((v) => verts.push(v.x, v.y, v.z));
          });
        }
        const frond = new THREE.BufferGeometry();
        frond.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts), 3));
        frond.computeVertexNormals();
        green.add(frond, tint(0x5a9a45, 0.8 + rand() * 0.4));
      }
      for (let n = 0; n < 4; n++) solid.add(place(new THREE.SphereGeometry(0.13, 10, 8), top.x + Math.cos(n * 1.6) * 0.22, top.y - 0.16, top.z + Math.sin(n * 1.6) * 0.22), tint(0x6b4a2c));
    }
  }

  const mats = {
    solid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.08 }),
    green: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: true }),
  };
  const built: [Joiner, THREE.Material, boolean][] = [
    [solid, mats.solid, true],
    [green, mats.green, true],
    [glow, mats.glow, false],
  ];
  built.forEach(([joiner, mat, shadow]) => {
    const mesh = new THREE.Mesh(joiner.build(), mat);
    mesh.castShadow = mesh.receiveShadow = shadow;
    group.add(mesh);
  });

  // ---------- grass blades ----------
  blocks.forEach((b) => {
    const n = lite ? 16 : 30;
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const k = 1 / Math.max(Math.abs(Math.cos(a)) / (b.hx + 0.06), Math.abs(Math.sin(a)) / (b.hz + 0.06));
      tufts.push([b.x + Math.cos(a) * (k + rand() * 0.25), b.z + Math.sin(a) * (k + rand() * 0.25)]);
    }
  });
  for (let i = 0; i < (lite ? 500 : 1100); i++) tufts.push([(rand() - 0.5) * (FIELD.w - 2.8), (rand() - 0.5) * (FIELD.l - 3)]);
  const blade: number[] = [];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05;
    const x = Math.cos(a) * 0.05;
    const z = Math.sin(a) * 0.05;
    const h = 0.13 + (i % 3) * 0.04;
    blade.push(x - Math.sin(a) * 0.014, 0, z + Math.cos(a) * 0.014, x + Math.sin(a) * 0.014, 0, z - Math.cos(a) * 0.014, x * 2.3, h, z * 2.3);
  }
  const bladeGeo = new THREE.BufferGeometry();
  bladeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(blade), 3));
  bladeGeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(blade.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3));
  const grass = new THREE.InstancedMesh(bladeGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide }), tufts.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  tufts.forEach(([x, z], i) => {
    const s = 0.7 + rand() * 0.8;
    m.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(up, rand() * 6.28), new THREE.Vector3(s, s, s));
    grass.setMatrixAt(i, m);
    grass.setColorAt(i, _c.setHSL(0.32 + rand() * 0.04, 0.5, 0.16 + rand() * 0.1));
  });
  grass.receiveShadow = true;
  grass.frustumCulled = false;
  group.add(grass);

  // ---------- sky: orange behind their stage to purple overhead, with a low skyline ----------
  const sky = () => {
    const geo = new THREE.SphereGeometry(140, 32, 20);
    const p = geo.getAttribute('position');
    const col = new Float32Array(p.count * 3);
    const stops: [number, THREE.Color][] = [
      [-0.2, new THREE.Color(0xffb27a)],
      [0.02, new THREE.Color(0xff9a66)],
      [0.1, new THREE.Color(0xc9608c)],
      [0.24, new THREE.Color(0x55328f)],
      [0.5, new THREE.Color(0x1c1548)],
      [1, new THREE.Color(0x0a0a24)],
    ];
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 140;
      let k = 0;
      while (k < stops.length - 2 && y > stops[k + 1][0]) k++;
      const t = THREE.MathUtils.clamp((y - stops[k][0]) / (stops[k + 1][0] - stops[k][0]), 0, 1);
      _c.copy(stops[k][1]).lerp(stops[k + 1][1], t);
      col.set([_c.r, _c.g, _c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  };
  const dome = sky();
  dome.renderOrder = -1;
  group.add(dome);
  // Stars, and a ringed planet over each stage
  const starAt: number[] = [];
  const starCol: number[] = [];
  for (let i = 0; i < 900; i++) {
    const a = rand() * Math.PI * 2;
    const y = 0.16 + rand() * 0.84;
    const flatR = Math.sqrt(1 - y * y);
    starAt.push(Math.cos(a) * flatR * 134, y * 134, Math.sin(a) * flatR * 134);
    const b = (0.35 + rand() * rand() * 1.1) * Math.min(1, (y - 0.12) * 4);
    const warm = rand();
    starCol.push(b, b * (0.86 + warm * 0.1), b * (1.1 - warm * 0.25));
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(starAt), 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(starCol), 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  group.add(stars);
  const planets = new Joiner();
  const ringTilt = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.42, 0, 0.36));
  [1, -1].forEach((side) => {
    const [bx, by, bz] = [side * -20, 38, side * 118];
    const ball = new THREE.SphereGeometry(10, 64, 44);
    const q = ball.getAttribute('position');
    const inks = new Float32Array(q.count);
    for (let i = 0; i < q.count; i++) {
      const band = Math.sin(q.getY(i) * 1.4 + Math.sin(q.getX(i) * 0.24) * 0.9) * 0.16 + Math.sin(q.getY(i) * 3.1) * 0.06;
      inks[i] = 0.3 + Math.max(0, (q.getX(i) * side * 0.5 + q.getY(i) * 0.35 - q.getZ(i) * side * 0.75) / 10) * 0.75 + band * 0.55;
    }
    const body = ball.toNonIndexed();
    const idx = ball.index as THREE.BufferAttribute;
    let at = 0;
    planets.add(body.applyMatrix4(ringTilt).translate(bx, by, bz), side > 0 ? tint(0xb06bff) : tint(0xff9a4a), () => inks[idx.getX(at++)]);
    for (let k = 0; k < 5; k++)
      planets.add(new THREE.RingGeometry(13 + k * 1.6, 14.3 + k * 1.6, 96).rotateX(-Math.PI / 2).applyMatrix4(ringTilt).translate(bx, by, bz), side > 0 ? tint(0xffb98a, 0.75 - k * 0.1) : tint(0xc9a0ff, 0.75 - k * 0.1));
  });
  const planetMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
  group.add(new THREE.Mesh(planets.build(), planetMat));
  const skyline = new Joiner();
  const windows = new Joiner();
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + rand() * 0.06;
    const r = 78 + rand() * 26;
    const h = 6 + rand() * rand() * 20;
    const w = 5 + rand() * 6;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const turn = -a + Math.PI / 2;
    skyline.add(place(rand() < 0.3 ? new THREE.CylinderGeometry(w * 0.42, w * 0.5, h, 18) : softBox(w, h, w * 0.8, 0.5, 2), x, h / 2, z, turn), tint(0x3b2c63, 0.8 + rand() * 0.4));
    for (let k = 0; k < 12; k++) {
      const [wx, wz] = lay(x, z, turn, (rand() - 0.5) * w * 0.7, -w * 0.52);
      windows.add(place(new THREE.PlaneGeometry(0.5, 0.7).rotateY(Math.PI), wx, 2 + rand() * (h - 3), wz, turn), tint(0xffd9a0, 0.7 + rand() * 0.6));
    }
  }
  group.add(new THREE.Mesh(skyline.build(), new THREE.MeshBasicMaterial({ vertexColors: true })));
  group.add(new THREE.Mesh(windows.build(), mats.glow));

  const skyScene = new THREE.Scene();
  const envDome = new THREE.Mesh(dome.geometry, dome.material);
  skyScene.add(envDome);

  return {
    group,
    blocks,
    skyScene,
    dispose: () => {
      const seen = new Set<{ dispose: () => void }>();
      group.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh && !(o as THREE.Points).isPoints) return;
        seen.add(mesh.geometry);
        ([] as THREE.Material[]).concat(mesh.material).forEach((mat) => seen.add(mat));
      });
      grass.dispose();
      seen.forEach((x) => x.dispose());
      turf.dispose();
      art.width = art.height = 0;
    },
  };
}
