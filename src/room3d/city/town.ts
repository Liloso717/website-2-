/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import type { Spot } from './river';

/** What a wall's made of. The numbers are what the shader knows them by */
export const PUNCHED = 0; // windows set in stone or brick
export const GLASS = 1;
export const RIBS = 2; // tall stone ribs with glass between
export const SOLID = 3;
export const LIGHT = 4; // comes on at night
export const NEON = 5;
export const BANDS = 6; // ribbons of window all the way round
export const SEATS = 7;
export const FIELD = 8;
export const DOME = 9; // a see-through roof, lit from inside at night
export const TUBES = 10;
export const GREEN = 11;
export const TIMBER = 12;
export const POND = 13;

export const BLUE_LIGHT = 1;
export const VIOLET_LIGHT = 2;
export const AMBER_LIGHT = 3;

export interface Skin {
  tone: number;
  kind?: number;
  /** One window across, and one floor up, in metres. Up to 12 */
  bay?: number;
  floor?: number;
  /** How much of it's lit up at night, for walls without windows. For a wall of windows, 1 leaves them on in the shape of a number */
  glow?: number;
  /** What color that light is, if it isn't the wall's own */
  hue?: number;
}

/**
 * Buildings, bridges and the rest as one shape: every corner has a color, a place on its own wall and what that wall's
 * made of. Outlines are lists of [right, out], along the side that faces the house first and then on round from there.
 */
export class Town {
  /** Where things stand on the ground, so nothing else gets put there: [right, out, half as wide, half as deep] */
  readonly taken: [number, number, number, number][] = [];
  /** Bigger pieces of ground that go with something, the same way */
  readonly grounds: [number, number, number, number][] = [];
  private at: number[] = [];
  private face: number[] = [];
  private tone: number[] = [];
  private wall: number[] = [];
  private pitch: number[] = [];
  private look: number[] = [];
  private seed = 0;
  private color = new THREE.Color();
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  private normal = new THREE.Vector3();

  /** Corners as [x, y, z], anticlockwise from the side you see */
  private fan(points: number[][], { tone, kind = PUNCHED, bay = 3, floor = 3.9, glow = 0, hue = 0 }: Skin, us?: number[], vs?: number[]) {
    const [p, q] = [points[0], points[points.length - 1]];
    const { normal } = this;
    // The first corner that isn't on top of the one before
    const next = points.find((c, i) => i > 0 && Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2]) > 1e-4) ?? points[1];
    normal.copy(this.a.set(next[0] - p[0], next[1] - p[1], next[2] - p[2])).cross(this.b.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]));
    if (normal.lengthSq() < 1e-9) return;
    normal.normalize();
    this.color.set(tone).convertLinearToSRGB();
    const { r, g, b } = this.color;
    for (let i = 1; i < points.length - 1; i += 1) {
      for (const k of [0, i, i + 1]) {
        const [x, y, z] = points[k];
        this.at.push(x, y, z);
        this.face.push(normal.x * 127, normal.y * 127, normal.z * 127, 0);
        this.tone.push(r * 255, g * 255, b * 255, 255);
        this.wall.push(us?.[k] ?? z * normal.x - x * normal.z, vs?.[k] ?? y);
        this.pitch.push(bay * 20, floor * 20);
        this.look.push(kind, this.seed * 255, glow * 100, hue);
      }
    }
  }

  /** Any flat piece, its corners as [right, up, out], from the bottom left round by the bottom right as you look at it */
  facet(corners: [number, number, number][], skin: Skin, us?: number[], vs?: number[]) {
    this.fan(corners.map(([r, y, o]) => [-r, y, o]), skin, us, vs);
  }

  /** Straight or sloping walls up from one outline to another, with a flat roof */
  prism(bottom: Spot[], y0: number, y1: number | ((corner: number) => number), skin: Skin, top: Spot[] = bottom, roof: number | Skin | null = 0x8f9190, under = false) {
    this.seed = (this.seed + 0.6180339) % 1;
    const n = bottom.length;
    const high = (i: number) => (typeof y1 === 'number' ? y1 : y1(i % n));
    const lengths = bottom.map(([r, o], i) => Math.hypot(bottom[(i + 1) % n][0] - r, bottom[(i + 1) % n][1] - o));
    const smooth = n > 8;
    let along = 0;
    bottom.forEach(([r, o], i) => {
      const k = (i + 1) % n;
      // Windows sit in the middle of each wall. On a round one they carry on round it
      const u0 = smooth ? along : -lengths[i] / 2;
      along += lengths[i];
      const u1 = u0 + lengths[i];
      this.fan(
        [
          [-r, y0, o],
          [-bottom[k][0], y0, bottom[k][1]],
          [-top[k][0], high(k), top[k][1]],
          [-top[i][0], high(i), top[i][1]],
        ],
        skin,
        [u0, u1, u1, u0],
        [y0, y0, high(k), high(i)]
      );
    });
    if (roof !== null) this.fan(top.map(([r, o], i) => [-r, high(i), o]), typeof roof === 'number' ? { tone: roof, kind: SOLID } : roof);
    if (under) this.fan([...bottom].reverse().map(([r, o]) => [-r, y0, o]), { tone: skin.tone, kind: SOLID, glow: skin.glow });
    if (y0 < 1) {
      const rs = bottom.map(([r]) => r);
      const os = bottom.map(([, o]) => o);
      const [r0, r1, o0, o1] = [Math.min(...rs), Math.max(...rs), Math.min(...os), Math.max(...os)];
      if (r1 - r0 > 9 && o1 - o0 > 9) this.taken.push([(r0 + r1) / 2, (o0 + o1) / 2, (r1 - r0) / 2, (o1 - o0) / 2]);
    }
  }

  /** A box, `turn` radians round from square on to the house. `w2` and `d2` are its size at the top */
  box(
    right: number,
    out: number,
    w: number,
    d: number,
    y0: number,
    y1: number,
    skin: Skin,
    { turn = 0, w2 = w, d2 = d, cut = 0, roof = undefined as number | Skin | null | undefined, under = false } = {}
  ) {
    // `cut` takes that much off the corners
    const outline = (hw: number, hd: number, c: number): Spot[] => {
      const flat: Spot[] = c
        ? [[c - hw, -hd], [hw - c, -hd], [hw, c - hd], [hw, hd - c], [hw - c, hd], [c - hw, hd], [-hw, hd - c], [-hw, c - hd]]
        : [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
      return flat.map(([r, o]) => [right + r * Math.cos(turn) - o * Math.sin(turn), out + r * Math.sin(turn) + o * Math.cos(turn)]);
    };
    this.prism(outline(w / 2, d / 2, cut), y0, y1, skin, outline(w2 / 2, d2 / 2, cut * (w2 / w)), roof, under);
  }

  /** A drum, or a cone if the top's a different size */
  round(right: number, out: number, a: number, b: number, y0: number, y1: number, skin: Skin, { sides = 20, turn = 0, a2 = a, b2 = b, roof = undefined as number | Skin | null | undefined, under = false } = {}) {
    this.prism(oval(right, out, a, b, sides, turn), y0, y1, skin, oval(right, out, a2, b2, sides, turn), roof, under);
  }

  /** A pitched roof, its ridge running out from the house, or along the front if it's `across` */
  gable(right: number, out: number, w: number, d: number, y0: number, y1: number, skin: Skin, across = false) {
    const [l, r, f, b] = [right - w / 2, right + w / 2, out - d / 2, out + d / 2];
    if (across) {
      this.facet([[l, y0, f], [r, y0, f], [r, y1, out], [l, y1, out]], skin);
      this.facet([[r, y0, b], [l, y0, b], [l, y1, out], [r, y1, out]], skin);
      this.facet([[r, y0, f], [r, y0, b], [r, y1, out]], skin);
      this.facet([[l, y0, b], [l, y0, f], [l, y1, out]], skin);
    } else {
      this.facet([[r, y0, f], [r, y0, b], [right, y1, b], [right, y1, f]], skin);
      this.facet([[l, y0, b], [l, y0, f], [right, y1, f], [right, y1, b]], skin);
      this.facet([[l, y0, f], [r, y0, f], [right, y1, f]], skin);
      this.facet([[r, y0, b], [l, y0, b], [right, y1, b]], skin);
    }
  }

  /** A bar from one point to another, each [right, up, out] */
  beam(from: number[], to: number[], thick: number, skin: Skin) {
    const a = new THREE.Vector3(-from[0], from[1], from[2]);
    const b = new THREE.Vector3(-to[0], to[1], to[2]);
    const way = b.clone().sub(a).normalize();
    const side = new THREE.Vector3(0, 1, 0).cross(way);
    if (side.lengthSq() < 0.01) side.set(1, 0, 0);
    side.normalize().multiplyScalar(thick / 2);
    const up = way.clone().cross(side).normalize().multiplyScalar(thick / 2);
    const ring = (p: THREE.Vector3) => [side.clone().add(up), up.clone().sub(side), side.clone().add(up).negate(), side.clone().sub(up)].map((q) => q.add(p).toArray());
    const A = ring(a);
    const B = ring(b);
    for (let i = 0; i < 4; i += 1) this.fan([A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i]], skin);
  }

  /** A ribbon between two lines of [right, up, out], the first along its near or lower edge, left to right as you look at it */
  ribbon(low: number[][], high: number[][], skin: Skin, deep?: number) {
    let along = 0;
    for (let i = 1; i < low.length; i += 1) {
      const [p, q, r, s] = [low[i - 1], low[i], high[i], high[i - 1]];
      const long = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      const v = deep ?? Math.hypot(r[0] - q[0], r[1] - q[1], r[2] - q[2]);
      this.fan([p, q, r, s].map(([a, b, c]) => [-a, b, c]), skin, [along, along + long, along + long, along], [0, 0, v, v]);
      along += long;
    }
  }

  build(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.face), 4, true));
    geo.setAttribute('tone', new THREE.BufferAttribute(new Uint8Array(this.tone), 4, true));
    geo.setAttribute('wall', new THREE.Float32BufferAttribute(this.wall, 2));
    geo.setAttribute('pitch', new THREE.BufferAttribute(new Uint8Array(this.pitch), 2));
    geo.setAttribute('look', new THREE.BufferAttribute(new Uint8Array(this.look), 4));
    [this.at, this.face, this.tone, this.wall, this.pitch, this.look].forEach((list) => (list.length = 0));
    return geo;
  }
}

/**
 * A rectangle with round corners, walked round at an even pace from the middle of the right side, going out first. Each
 * step comes with which way is straight away from it.
 */
export function rounded(right: number, out: number, w: number, d: number, corner: number, steps: number) {
  const [sr, so] = [w / 2 - corner, d / 2 - corner];
  const arc = (corner * Math.PI) / 2;
  // Straight, round, straight, round: how long each is, where it starts from and how far round it's got to
  const parts: [long: number, r: number, o: number, turn: number, round: boolean][] = [
    [so, sr, 0, 0, false],
    [arc, sr, so, 0, true],
    [2 * sr, sr, so, 1, false],
    [arc, -sr, so, 1, true],
    [2 * so, -sr, so, 2, false],
    [arc, -sr, -so, 2, true],
    [2 * sr, -sr, -so, 3, false],
    [arc, sr, -so, 3, true],
    [so, sr, -so, 0, false],
  ];
  const all = parts.reduce((sum, [long]) => sum + long, 0);
  return Array.from({ length: steps }, (_, i) => {
    let s = (i / steps) * all;
    let k = 0;
    while (s > parts[k][0] && k < parts.length - 1) s -= parts[k++][0];
    const [long, r, o, turn, round] = parts[k];
    const t = ((turn + (round ? s / long : 0)) * Math.PI) / 2;
    const [nr, no] = [Math.cos(t), Math.sin(t)];
    const go = round ? 0 : s;
    return { r: right + r - no * go + nr * corner, o: out + o + nr * go + no * corner, nr, no, s: (i / steps) * all };
  });
}

/** Round, starting at the right and going out */
export const oval = (right: number, out: number, a: number, b: number, sides: number, turn = 0): Spot[] =>
  Array.from({ length: sides }, (_, i) => {
    const t = (i / sides) * Math.PI * 2 + turn;
    return [right + Math.cos(t) * a, out + Math.sin(t) * b];
  });
