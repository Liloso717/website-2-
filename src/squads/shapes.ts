/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

/** Shapes shared by Biggs's backyard at the house and the Star Struck field. */

export const TEAM_HEX = { orange: 0xff7a1a, purple: 0x8b3dff } as const;

export type Tint = [number, number, number];

const _c = new THREE.Color();
export const tint = (hex: number, k = 1): Tint => {
  _c.set(hex);
  return [_c.r * k, _c.g * k, _c.b * k];
};

/** Same numbers every visit, so the field never changes shape */
export function seeded(seed: number): () => number {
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

export const lathe = (points: [number, number][], seg = 24) =>
  new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), seg);

/** A soft, uneven clump covered in small pointed leaves */
export function leaves(rand: () => number, r: number, detail = 3, cover = 150, rich = false): THREE.BufferGeometry {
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
  // Rich detail: more, slightly smaller leaves, plus a second layer of leaves set out past the clump,
  // so the outline breaks up into leaf tips instead of reading as a smooth blob
  const leafCount = rich ? Math.round(cover * 1.7) : cover;
  for (let i = 0; i < leafCount; i++) {
    const outer = rich && i >= cover;
    n.set(rand() * 2 - 1, rand() * 1.5 - 0.5, rand() * 2 - 1).normalize();
    side.set(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).cross(n).normalize();
    tip.crossVectors(n, side).addScaledVector(n, 0.55 + rand() * 0.6).normalize();
    const len = r * (0.22 + rand() * 0.14) * (outer ? 0.8 : 1);
    v.copy(n).multiplyScalar(r * (outer ? 1.0 : 0.92));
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

/** Moves a shape into place, turned round its middle */
export const place = (geo: THREE.BufferGeometry, x: number, y: number, z: number, turn = 0): THREE.BufferGeometry =>
  geo.applyMatrix4(new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z));

/** A palm tree `h` tall. `size` is how thick it is and how wide it spreads. */
export function palm(rand: () => number, solid: Joiner, green: Joiner, x: number, z: number, h: number, size: number): void {
  const lean = (rand() - 0.5) * 1.6 * size;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(x, 0, z),
    new THREE.Vector3(x + lean * 0.2, h * 0.4, z),
    new THREE.Vector3(x + lean, h, z + lean * 0.3),
  ]);
  const trunk = new THREE.TubeGeometry(curve, 26, 0.2 * size, 10);
  const tp = trunk.getAttribute('position');
  for (let k = 0; k < tp.count; k++) tp.setY(k, tp.getY(k) + Math.sin(Math.floor(k / 11) * 2.1) * 0.03);
  trunk.computeVertexNormals();
  solid.add(trunk, tint(0x8a6a4a), (y) => 0.7 + 0.3 * Math.abs(Math.sin(y * 6)));
  const top = curve.getPoint(1);
  const fronds = 13;
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * Math.PI * 2 + rand() * 0.3;
    const len = (2.7 + rand() * 0.7) * size;
    const rise = (0.5 + rand() * 0.6) * size;
    const verts: number[] = [];
    const steps = 13;
    const at = (t: number) => new THREE.Vector3(Math.cos(a) * len * t, rise * Math.sin(t * 2.2) - t * t * 1.9 * size, Math.sin(a) * len * t).add(top);
    const across = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
    for (let s = 1; s < steps; s++) {
      const p = at(s / steps);
      const q = at(Math.min(1, (s + 1.5) / steps));
      const wide = Math.sin(Math.min(1, (s / steps) * 1.15) * Math.PI) * 0.62 * size + 0.08 * size;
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
  for (let n = 0; n < 4; n++) solid.add(place(new THREE.SphereGeometry(0.13 * size, 10, 8), top.x + Math.cos(n * 1.6) * 0.22 * size, top.y - 0.16 * size, top.z + Math.sin(n * 1.6) * 0.22 * size), tint(0x6b4a2c));
}

/** The Star Struck sign, orange running into purple */
export function paintGameSign(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const g = c.getContext('2d');
  if (!g) return c;
  const sides = g.createLinearGradient(0, 0, c.width, 0);
  sides.addColorStop(0, '#ff7a1a');
  sides.addColorStop(0.4, '#ff7a1a');
  sides.addColorStop(0.6, '#8b3dff');
  sides.addColorStop(1, '#8b3dff');
  g.fillStyle = sides;
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = 'rgba(255,255,255,0.9)';
  g.lineWidth = 6;
  g.strokeRect(12, 12, c.width - 24, c.height - 24);
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 124px "Arial Black", Arial, sans-serif';
  g.fillText('STAR STRUCK', c.width / 2, c.height * 0.54, c.width * 0.9);
  return c;
}
