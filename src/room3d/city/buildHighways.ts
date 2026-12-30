/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { releaseCanvas } from '../../dressup/utils/mobilePerf';
import { HIGHWAY_RAMPS, HIGHWAY_ROUTES, type HighwayRamp, type HighwayRoute } from './highwayData';
import { river, WATER } from './river';

/**
 * The interstates: the downtown loop on a viaduct, the I-40 / I-65 / I-24
 * legs running out to their turnaround loops, I-440 in its ground-level cut
 * and the exit ramps down to the street. Geometry only — the routes, ramps
 * and driving live in highwayData.ts / cityDrive.ts.
 *
 * City coordinates throughout: points are [right, up, out] metres, y above
 * the street, scene x = -right, z = out; the group sits in buildSkyline's
 * `land` group (y = STREET). Everything merges into five draw calls: the
 * route decks (one canvas texture, lane markings painted in, repeated along
 * the road), the ramp decks, one vertex-coloured mesh for barriers, median,
 * fascia, embankments, pillars, gantry steel and light poles, one sign mesh
 * reading from a single texture atlas, and one glow mesh for lamp heads and
 * delineators that `update(lamps)` brings up at night, the way the airport
 * airfield does it. No colliders: driving containment is boundary-based and
 * deck colliders would block the streets underneath.
 */

type Pt = [right: number, up: number, out: number];
/** highwayData stores [right, out, up]; internal geometry uses [right, up, out] */
const toPt = ([r, o, y]: [number, number, number]): Pt => [r, y, o];

/** A point on a road, resampled evenly, with which way it runs and how far along it is */
interface Frame {
  r: number;
  y: number;
  o: number;
  /** Unit tangent in plan */
  tr: number;
  to: number;
  /** Arc length from the start */
  s: number;
}

/** Left of the direction of travel, in plan */
const sideOf = (f: Frame): [number, number] => [-f.to, f.tr];
const at = (f: Frame, off: number, dy = 0): Pt => {
  const [sr, so] = sideOf(f);
  return [f.r + sr * off, f.y + dy, f.o + so * off];
};

/** Resample a polyline every `step` metres, tangents smoothed over the neighbours */
function frames(points: Pt[], step: number): { list: Frame[]; length: number; closed: boolean } {
  const closed = points.length > 2 && Math.hypot(points[0][0] - points[points.length - 1][0], points[0][2] - points[points.length - 1][2]) < 1;
  const raw: Pt[] = [points[0]];
  let carry = 0;
  for (let i = 1; i < points.length; i += 1) {
    const [a, b] = [points[i - 1], points[i]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    let t = step - carry;
    while (t < long) {
      raw.push([a[0] + ((b[0] - a[0]) * t) / long, a[1] + ((b[1] - a[1]) * t) / long, a[2] + ((b[2] - a[2]) * t) / long]);
      t += step;
    }
    carry = (carry + long) % step;
  }
  if (!closed) raw.push(points[points.length - 1]);
  const n = raw.length;
  const list: Frame[] = raw.map(([r, y, o], i) => {
    const a = raw[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const b = raw[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const long = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
    return { r, y, o, tr: (b[0] - a[0]) / long, to: (b[2] - a[2]) / long, s: i * step };
  });
  const length = closed ? n * step : (n - 1) * step;
  if (closed) list.push({ ...list[0], s: length });
  return { list, length, closed };
}

/** The frame `s` metres along, wrapping round a closed loop and clamping at the ends of an open one */
function frameAt(route: { list: Frame[]; length: number; closed: boolean }, s: number): Frame {
  const { list, length, closed } = route;
  const want = closed ? ((s % length) + length) % length : THREE.MathUtils.clamp(s, 0, length);
  const i = Math.min(list.length - 2, Math.floor(want / (length / (list.length - 1))));
  const [a, b] = [list[i], list[i + 1]];
  const t = THREE.MathUtils.clamp((want - a.s) / Math.max(1e-6, b.s - a.s), 0, 1);
  const tr = a.tr + (b.tr - a.tr) * t;
  const to = a.to + (b.to - a.to) * t;
  const long = Math.hypot(tr, to) || 1;
  return { r: a.r + (b.r - a.r) * t, y: a.y + (b.y - a.y) * t, o: a.o + (b.o - a.o) * t, tr: tr / long, to: to / long, s: want };
}

/**
 * Merged triangles in city coordinates with a flat colour each. Winding is
 * fixed against a hint normal, so callers never have to think about the
 * scene's x = -right flip.
 */
class Builder {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  uv: number[] = [];
  private color = new THREE.Color();

  private tones = new Map<number, [number, number, number]>();

  /** Corners round the quad, hint = which way it should face, both in city coordinates */
  quad(corners: Pt[], tone: number, hint: Pt, uvs?: [number, number][]) {
    const [a, b, c, d] = corners;
    // Scene space: x = -right
    const ux = -(b[0] - a[0]);
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = -(d[0] - a[0]);
    const vy = d[1] - a[1];
    const vz = d[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const long = Math.hypot(nx, ny, nz);
    if (long < 1e-9) return;
    nx /= long;
    ny /= long;
    nz /= long;
    const flip = nx * -hint[0] + ny * hint[1] + nz * hint[2] < 0;
    if (flip) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    let rgb = this.tones.get(tone);
    if (!rgb) {
      this.color.set(tone);
      rgb = [this.color.r, this.color.g, this.color.b];
      this.tones.set(tone, rgb);
    }
    for (const k of flip ? [0, 3, 2, 0, 2, 1] : [0, 1, 2, 0, 2, 3]) {
      const [r, y, o] = corners[k];
      this.pos.push(-r, y, o);
      this.nor.push(nx, ny, nz);
      this.col.push(rgb[0], rgb[1], rgb[2]);
      if (uvs) this.uv.push(uvs[k][0], uvs[k][1]);
    }
    void c;
  }

  /**
   * A ribbon along the frames through a cross-section profile of
   * [offset, height above deck, tone]. Walk the profile with the solid on
   * your right (in offset/height space) and the faces point out of it.
   */
  strip(list: Frame[], profile: [number, number, number][], when?: (f: Frame) => boolean) {
    for (let i = 1; i < list.length; i += 1) {
      const [a, b] = [list[i - 1], list[i]];
      if (when && !(when(a) && when(b))) continue;
      const [sr, so] = sideOf(a);
      for (let k = 1; k < profile.length; k += 1) {
        const [o0, y0, tone] = profile[k - 1];
        const [o1, y1] = profile[k];
        const hint: Pt = [sr * -(y1 - y0), o1 - o0, so * -(y1 - y0)];
        this.quad([at(a, o0, y0), at(b, o0, y0), at(b, o1, y1), at(a, o1, y1)], tone, hint);
      }
    }
  }

  /** A box centred at `c`, `lenU` along the plan direction `u`, `lenV` across it */
  box(c: Pt, u: [number, number], lenU: number, height: number, lenV: number, tone: number) {
    const v: [number, number] = [-u[1], u[0]];
    const corner = (su: number, sy: number, sv: number): Pt => [
      c[0] + (u[0] * su * lenU) / 2 + (v[0] * sv * lenV) / 2,
      c[1] + (sy * height) / 2,
      c[2] + (u[1] * su * lenU) / 2 + (v[1] * sv * lenV) / 2,
    ];
    const faces: [Pt[], Pt][] = [
      [[corner(-1, 1, -1), corner(1, 1, -1), corner(1, 1, 1), corner(-1, 1, 1)], [0, 1, 0]],
      [[corner(-1, -1, 1), corner(1, -1, 1), corner(1, -1, -1), corner(-1, -1, -1)], [0, -1, 0]],
      [[corner(1, -1, -1), corner(1, -1, 1), corner(1, 1, 1), corner(1, 1, -1)], [u[0], 0, u[1]]],
      [[corner(-1, -1, 1), corner(-1, -1, -1), corner(-1, 1, -1), corner(-1, 1, 1)], [-u[0], 0, -u[1]]],
      [[corner(1, -1, 1), corner(-1, -1, 1), corner(-1, 1, 1), corner(1, 1, 1)], [v[0], 0, v[1]]],
      [[corner(-1, -1, -1), corner(1, -1, -1), corner(1, 1, -1), corner(-1, 1, -1)], [-v[0], 0, -v[1]]],
    ];
    for (const [corners, hint] of faces) this.quad(corners, tone, hint);
  }

  /** A square bar from one point to another */
  beam(a: Pt, b: Pt, thick: number, tone: number) {
    const way = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const long = Math.hypot(...way);
    if (long < 1e-6) return;
    const u = way.map((k) => k / long);
    let v = [u[2], 0, -u[0]]; // up × way, in city axes
    if (Math.hypot(...v) < 0.05) v = [1, 0, 0];
    const vl = Math.hypot(...v);
    v = v.map((k) => (k / vl) * (thick / 2));
    const w = [
      (u[1] * v[2] - u[2] * v[1]) * 1,
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    ];
    const ring = (p: Pt): Pt[] =>
      [
        [v[0] + w[0], v[1] + w[1], v[2] + w[2]],
        [w[0] - v[0], w[1] - v[1], w[2] - v[2]],
        [-v[0] - w[0], -v[1] - w[1], -v[2] - w[2]],
        [v[0] - w[0], v[1] - w[1], v[2] - w[2]],
      ].map(([x, y, z]) => [p[0] + x, p[1] + y, p[2] + z] as Pt);
    const [A, B] = [ring(a), ring(b)];
    for (let i = 0; i < 4; i += 1) {
      const k = (i + 1) % 4;
      const mid: Pt = [(A[i][0] + A[k][0]) / 2 - a[0], (A[i][1] + A[k][1]) / 2 - a[1], (A[i][2] + A[k][2]) / 2 - a[2]];
      this.quad([A[i], A[k], B[k], B[i]], tone, mid);
    }
  }

  build(withUv = false): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (withUv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    return geo;
  }

  get triangles() {
    return this.pos.length / 9;
  }
}

// ---------- how close is a spot to a highway corridor ----------

interface Seg {
  ar: number;
  ao: number;
  dr: number;
  d0: number;
  half: number;
}
let segGrid: Map<string, Seg[]> | null = null;
const CELL = 100;
const PAD = 48; // clearance is exact within this of a corridor, a sentinel beyond it

function corridorGrid(): Map<string, Seg[]> {
  if (segGrid) return segGrid;
  segGrid = new Map();
  const add = (points: [number, number, number][], half: number) => {
    for (let i = 1; i < points.length; i += 1) {
      const seg: Seg = { ar: points[i - 1][0], ao: points[i - 1][1], dr: points[i][0] - points[i - 1][0], d0: points[i][1] - points[i - 1][1], half };
      const reach = half + PAD;
      const [r0, r1] = [Math.min(seg.ar, seg.ar + seg.dr) - reach, Math.max(seg.ar, seg.ar + seg.dr) + reach];
      const [o0, o1] = [Math.min(seg.ao, seg.ao + seg.d0) - reach, Math.max(seg.ao, seg.ao + seg.d0) + reach];
      for (let cx = Math.floor(r0 / CELL); cx <= Math.floor(r1 / CELL); cx += 1) {
        for (let co = Math.floor(o0 / CELL); co <= Math.floor(o1 / CELL); co += 1) {
          const key = `${cx},${co}`;
          segGrid!.set(key, [...(segGrid!.get(key) ?? []), seg]);
        }
      }
    }
  };
  for (const route of HIGHWAY_ROUTES) add(route.points, route.half);
  for (const ramp of HIGHWAY_RAMPS) add(ramp.points, ramp.half);
  return segGrid;
}

/**
 * Metres from the edge of the nearest highway or ramp deck to a spot
 * (negative on the deck itself), exact within 48m of a corridor.
 * buildSkyline uses it to keep filler buildings and trees out of the way.
 */
export function highwayClearance(r: number, o: number): number {
  const segs = corridorGrid().get(`${Math.floor(r / CELL)},${Math.floor(o / CELL)}`);
  if (!segs) return PAD;
  let best = PAD;
  for (const seg of segs) {
    const t = THREE.MathUtils.clamp(((r - seg.ar) * seg.dr + (o - seg.ao) * seg.d0) / (seg.dr * seg.dr + seg.d0 * seg.d0 || 1), 0, 1);
    best = Math.min(best, Math.hypot(r - seg.ar - seg.dr * t, o - seg.ao - seg.d0 * t) - seg.half);
  }
  return best;
}

// ---------- canvas pictures: road paint and the sign atlas ----------

/** Null headlessly, so the geometry can be built and counted without a browser */
function canvas(w: number, h: number, scale = 1): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof document === 'undefined') return null;
  const el = document.createElement('canvas');
  el.width = Math.max(1, Math.round(w * scale));
  el.height = Math.max(1, Math.round(h * scale));
  const ctx = el.getContext('2d')!;
  if (scale !== 1) ctx.scale(scale, scale);
  return [el, ctx];
}

function texture(el: HTMLCanvasElement, repeat = false, light = false): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(el);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = light ? 2 : 4;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.addEventListener('dispose', () => releaseCanvas(el));
  return tex;
}

/**
 * One 12m tile of road, painted across the full deck width: dark asphalt,
 * shoulders, solid white edge lines, dashed white lane lines (3m of paint,
 * 9m of gap) and the double yellow either side of the median. Ramps get the
 * single-lane version. u runs across the deck, v repeats every 12m.
 */
function deckPicture(half: number, ramp: boolean, light = false): THREE.CanvasTexture | null {
  const made = canvas(512, 256, light ? 0.5 : 1);
  if (!made) return null;
  const [el, ctx] = made;
  const u = (off: number) => ((off + half) / (2 * half)) * 512;
  const wide = (m: number) => (m / (2 * half)) * 512;
  ctx.fillStyle = '#2e3236';
  ctx.fillRect(0, 0, 512, 256);
  // Shoulders a touch lighter, wheel tracks a touch darker
  ctx.fillStyle = '#353a3f';
  if (ramp) {
    ctx.fillRect(0, 0, u(-3.4), 256);
    ctx.fillRect(u(3.4), 0, 512 - u(3.4), 256);
  } else {
    for (const s of [-1, 1]) {
      ctx.fillRect(Math.min(u(s * 8.1), u(s * half)), 0, Math.abs(u(s * half) - u(s * 8.1)), 256);
      ctx.fillStyle = '#2a2e32';
      for (const lane of [2.7, 6.3]) ctx.fillRect(u(s * lane - 0.85), 0, wide(1.7), 256);
      ctx.fillStyle = '#353a3f';
    }
  }
  // Grit
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i += 1) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(rand() * 512, rand() * 256, 2, 2);
  }
  const line = (off: number, m: number, tone: string, dash = false) => {
    ctx.fillStyle = tone;
    // 256px of v is 12m of road, so a 3m dash is the first quarter
    ctx.fillRect(u(off) - wide(m) / 2, 0, wide(m), dash ? 64 : 256);
  };
  if (ramp) {
    line(-3.4, 0.18, '#e8eae4');
    line(3.4, 0.18, '#e8eae4');
    line(0, 0.15, '#dfe3da', true);
  } else {
    for (const s of [-1, 1]) {
      line(s * 8.1, 0.18, '#eef0e8'); // edge line
      line(s * 4.5, 0.16, '#eef0e8', true); // lane line
      line(s * 0.85, 0.16, '#e3b93c'); // yellow by the median
    }
  }
  return texture(el, true, light);
}

const SIGN_GREEN = '#0a6b40';
const SIGN_W = 448;
const SIGN_H = 176;
const SHIELD_W = 160;
const SHIELD_H = 196;

interface SignCell {
  key: string;
  w: number;
  h: number;
  draw: (ctx: CanvasRenderingContext2D, x: number, y: number) => void;
  /** Where it landed in the atlas, in uv */
  uv?: [number, number, number, number];
}

/** A Tennessee state-route marker (SR-155 Briley Parkway): white, black border */
function drawStateShield(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, shield: string) {
  const h = w * 1.02;
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, w - 4, h - 4, w * 0.12);
  ctx.fillStyle = '#f4f6f4';
  ctx.fill();
  ctx.lineWidth = Math.max(3, w * 0.045);
  ctx.strokeStyle = '#14181c';
  ctx.stroke();
  ctx.fillStyle = '#14181c';
  ctx.textAlign = 'center';
  ctx.font = `700 ${w * 0.16}px system-ui, sans-serif`;
  ctx.fillText('TENNESSEE', x + w / 2, y + h * 0.26);
  const num = shield.replace(/^SR-/, '');
  ctx.font = `900 ${w * (num.length > 2 ? 0.42 : 0.52)}px system-ui, sans-serif`;
  ctx.fillText(num, x + w / 2, y + h * 0.78);
}

/** An interstate shield: red crown, blue body, white number */
function drawShield(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, shield: string) {
  if (shield.startsWith('SR-')) {
    drawStateShield(ctx, x, y, w, shield);
    return;
  }
  const h = w * 1.02;
  const path = (inset: number) => {
    const [l, r, t] = [x + inset, x + w - inset, y + inset];
    ctx.beginPath();
    ctx.moveTo(l, t + h * 0.06);
    ctx.quadraticCurveTo(x + w / 2, t - h * 0.05, r, t + h * 0.06);
    ctx.quadraticCurveTo(r, t + h * 0.52, x + w / 2, t + h - inset);
    ctx.quadraticCurveTo(l, t + h * 0.52, l, t + h * 0.06);
    ctx.closePath();
  };
  path(0);
  ctx.fillStyle = '#f4f6f4';
  ctx.fill();
  path(w * 0.045);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#b02a30';
  ctx.fillRect(x, y, w, h * 0.3);
  ctx.fillStyle = '#1d3f8f';
  ctx.fillRect(x, y + h * 0.3, w, h * 0.72);
  ctx.fillStyle = '#f4f6f4';
  ctx.textAlign = 'center';
  ctx.font = `700 ${w * 0.17}px system-ui, sans-serif`;
  ctx.fillText('INTERSTATE', x + w / 2, y + h * 0.225);
  const num = shield.replace(/^I-/, '');
  ctx.font = `900 ${w * (num.length > 2 ? 0.42 : 0.52)}px system-ui, sans-serif`;
  ctx.fillText(num, x + w / 2, y + h * 0.78);
  ctx.restore();
}

function panelBase(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = SIGN_GREEN;
  ctx.fillRect(x, y, SIGN_W, SIGN_H);
  ctx.strokeStyle = '#f4f6f4';
  ctx.lineWidth = 5;
  ctx.strokeRect(x + 7, y + 7, SIGN_W - 14, SIGN_H - 14);
}

const fitFont = (ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, max: number) => {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  const wide = ctx.measureText(text).width;
  if (wide > max) ctx.font = `${weight} ${Math.floor((size * max) / wide)}px system-ui, sans-serif`;
};

/** EXIT tab over the street name, arrow showing which side it leaves on */
function exitCell(ramp: HighwayRamp, arrow: string): SignCell {
  return {
    key: `exit:${ramp.id}:${arrow}`,
    w: SIGN_W,
    h: SIGN_H,
    draw: (ctx, x, y) => {
      panelBase(ctx, x, y);
      ctx.fillStyle = '#f4f6f4';
      ctx.textAlign = 'center';
      const tab = `EXIT ${String(ramp.exit).replace(/^Exit /i, '')}`;
      fitFont(ctx, tab, 800, 40, 300);
      const tabW = ctx.measureText(tab).width + 36;
      ctx.strokeRect(x + SIGN_W - tabW - 16, y + 16, tabW, 52);
      ctx.fillText(tab, x + SIGN_W - tabW / 2 - 16, y + 55);
      const parts = ramp.name.split('/').map((p) => p.trim());
      if (parts.length > 1) {
        fitFont(ctx, parts[0], 800, 56, SIGN_W - 110);
        ctx.fillText(parts[0], x + (SIGN_W - 70) / 2, y + 92);
        fitFont(ctx, parts.slice(1).join(' / '), 700, 44, SIGN_W - 110);
        ctx.fillText(parts.slice(1).join(' / '), x + (SIGN_W - 70) / 2, y + 146);
      } else {
        fitFont(ctx, ramp.name, 800, 60, SIGN_W - 110);
        ctx.fillText(ramp.name, x + (SIGN_W - 70) / 2, y + 128);
      }
      ctx.font = '900 64px system-ui, sans-serif';
      ctx.fillText(arrow, x + SIGN_W - 52, y + SIGN_H - 26);
    },
  };
}

/** Shields arrive as 'I-40' or 'SR-155'; tolerate a bare '40' too */
const shieldKey = (shield: string) =>
  shield.startsWith('I-') || shield.startsWith('SR-') ? shield : `I-${shield}`;

const CONTROL: Record<string, Record<string, string>> = {
  'I-40': { East: 'Knoxville', West: 'Memphis', North: 'Knoxville', South: 'Memphis' },
  'I-65': { North: 'Louisville', South: 'Birmingham', East: 'Louisville', West: 'Birmingham' },
  'I-24': { East: 'Chattanooga', West: 'Clarksville', North: 'Clarksville', South: 'Chattanooga' },
  'I-440': { East: 'I-40 East', West: 'I-40 West', North: 'I-65 North', South: 'I-65 South' },
  'SR-155': { East: 'Briley Pkwy', West: 'Briley Pkwy', North: 'Briley Pkwy', South: 'Briley Pkwy' },
};

/** Shields over a direction and its control city; I-40 East also carries the airport */
function directionCell(shields: string[], cardinal: string): SignCell {
  shields = shields.map(shieldKey);
  const city = CONTROL[shields[0]]?.[cardinal] ?? '';
  return {
    key: `dir:${shields.join('+')}:${cardinal}`,
    w: SIGN_W,
    h: SIGN_H,
    draw: (ctx, x, y) => {
      panelBase(ctx, x, y);
      const sw = shields.length > 2 ? 76 : 92;
      const total = shields.length * sw + (shields.length - 1) * 18;
      shields.forEach((shield, i) => drawShield(ctx, x + (SIGN_W - total) / 2 + i * (sw + 18), y + 14, sw, shield));
      ctx.fillStyle = '#f4f6f4';
      ctx.textAlign = 'center';
      const main = city ? `${cardinal}  ${city}` : cardinal;
      fitFont(ctx, main, 800, 52, SIGN_W - 44);
      ctx.fillText(main, x + SIGN_W / 2, y + (shields[0] === 'I-40' && cardinal === 'East' ? 148 : 158));
      if (shields[0] === 'I-40' && cardinal === 'East') {
        ctx.font = '700 30px system-ui, sans-serif';
        ctx.fillText('✈ Airport', x + SIGN_W / 2, y + SIGN_H - 14);
      }
    },
  };
}

/** Roadside reassurance marker: cardinal plaque over the shield */
function markerCell(rawShield: string, cardinal: string): SignCell {
  const shield = shieldKey(rawShield);
  return {
    key: `mark:${shield}:${cardinal}`,
    w: SHIELD_W,
    h: SHIELD_H,
    draw: (ctx, x, y) => {
      ctx.fillStyle = SIGN_GREEN;
      ctx.fillRect(x, y, SHIELD_W, SHIELD_H);
      ctx.strokeStyle = '#f4f6f4';
      ctx.lineWidth = 4;
      ctx.strokeRect(x + 5, y + 5, SHIELD_W - 10, 44);
      ctx.fillStyle = '#f4f6f4';
      ctx.textAlign = 'center';
      fitFont(ctx, cardinal.toUpperCase(), 800, 34, SHIELD_W - 24);
      ctx.fillText(cardinal.toUpperCase(), x + SHIELD_W / 2, y + 40);
      drawShield(ctx, x + 22, y + 58, SHIELD_W - 44, shield);
    },
  };
}

const blankCell = (): SignCell => ({
  key: 'blank',
  w: 48,
  h: 48,
  draw: (ctx, x, y) => {
    ctx.fillStyle = '#5d6a62';
    ctx.fillRect(x, y, 48, 48);
  },
});

/** Shelf-pack every sign into one atlas picture and hand back each cell's uv rect */
function signAtlas(cells: SignCell[], light = false): THREE.CanvasTexture | null {
  const W = 2048;
  let [x, y, shelf] = [0, 0, 0];
  const placed: [SignCell, number, number][] = [];
  for (const cell of cells) {
    if (x + cell.w > W) {
      x = 0;
      y += shelf;
      shelf = 0;
    }
    placed.push([cell, x, y]);
    x += cell.w;
    shelf = Math.max(shelf, cell.h);
  }
  const need = y + shelf;
  const H = need <= 512 ? 512 : need <= 1024 ? 1024 : 2048;
  // On mobile, halve pixel backing store (1024x1024 vs 2048x2048 -> 4x less CPU/GPU RAM) while keeping identical logical coords & UVs
  const made = canvas(W, H, light ? 0.5 : 1);
  for (const [cell, cx, cy] of placed) {
    // Inset half a texel so mipmaps don't bleed the neighbouring sign in
    cell.uv = [(cx + 1) / W, 1 - (cy + cell.h - 1) / H, (cx + cell.w - 1) / W, 1 - (cy + 1) / H];
    if (made) cell.draw(made[1], cx, cy);
  }
  return made ? texture(made[0], false, light) : null;
}

// ---------- the build ----------

const CONCRETE = 0xb0aca0;
const CONCRETE_DARK = 0x8f8c82;
const UNDERSIDE = 0x55534e;
const STEEL = 0x7d8a94;
const POLE = 0x9aa0a4;
const GRASS = 0x4c6e3c;
const GRASS_DARK = 0x425f34;

interface Road {
  route?: HighwayRoute;
  ramp?: HighwayRamp;
  half: number;
  list: Frame[];
  length: number;
  closed: boolean;
  shore: number[];
}

export interface HighwaysHandle {
  group: THREE.Group;
  /** Always empty: containment is boundary-based, and deck colliders would block the streets below */
  colliders: { r: number; o: number; halfW: number; halfD: number }[];
  update: (lamps: number) => void;
  dispose: () => void;
  /** Every sign face put up, for checking against the real interchanges */
  signs: string[];
  stats: { triangles: number; drawCalls: number };
}

export function buildHighways(light = false): HighwaysHandle {
  const group = new THREE.Group();
  const solid = new Builder();
  const glow = new Builder();
  const deckRoute = new Builder();
  const deckRamp = new Builder();
  const signFaces: { cell: SignCell; corners: Pt[]; hint: Pt }[] = [];
  const cells = new Map<string, SignCell>();
  const signs: string[] = [];
  const cellFor = (cell: SignCell) => {
    if (!cells.has(cell.key)) cells.set(cell.key, cell);
    return cells.get(cell.key)!;
  };

  const routeStep = light ? 15 : 9;
  const rampStep = light ? 10 : 6;
  const roads: Road[] = [
    ...HIGHWAY_ROUTES.map((route) => ({ route, half: route.half, ...frames(route.points.map(toPt), routeStep), shore: [] as number[] })),
    ...HIGHWAY_RAMPS.map((ramp) => ({ ramp, half: ramp.half, ...frames(ramp.points.map(toPt), rampStep), shore: [] as number[] })),
  ];
  for (const road of roads) road.shore = road.list.map((f) => river(f.r, f.o).shore);
  const routeRoads = roads.filter((r) => r.route);

  const up: Pt = [0, 1, 0];
  // ---------- decks, barriers, median, fascia, embankments ----------
  for (const road of roads) {
    const { list, half } = road;
    const deck = road.ramp ? deckRamp : deckRoute;
    for (let i = 1; i < list.length; i += 1) {
      const [a, b] = [list[i - 1], list[i]];
      deck.quad([at(a, -half, 0.02), at(b, -half, 0.02), at(b, half, 0.02), at(a, half, 0.02)], 0xffffff, up, [
        [0, a.s / 12],
        [0, b.s / 12],
        [1, b.s / 12],
        [1, a.s / 12],
      ]);
    }
    const elevated = road.route ? road.route.elevated : undefined;
    const raised = (f: Frame) => (elevated !== undefined ? elevated : f.y > 0.9);
    // Jersey barriers on both edges; ramps only where they're up in the air
    for (const s of [-1, 1]) {
      const inner = half - (road.ramp ? 0.85 : 0.95);
      const barrier: [number, number, number][] = [
        [s * inner, 0, CONCRETE],
        [s * (half - 0.62), 0.55, CONCRETE],
        [s * (half - 0.55), road.ramp ? 0.95 : 1.05, CONCRETE_DARK],
        [s * (half - 0.12), road.ramp ? 0.95 : 1.05, CONCRETE_DARK],
        [s * (half - 0.05), 0, CONCRETE_DARK],
      ];
      solid.strip(list, s < 0 ? barrier.reverse() : barrier, road.ramp ? raised : undefined);
    }
    if (road.route) {
      // Concrete median, both faces sloped
      solid.strip(
        list,
        [
          [-0.62, 0, CONCRETE],
          [-0.34, 0.55, CONCRETE],
          [-0.28, 1.1, CONCRETE_DARK],
          [0.28, 1.1, CONCRETE_DARK],
          [0.34, 0.55, CONCRETE],
          [0.62, 0, CONCRETE],
        ]
      );
    }
    if (elevated === false) {
      // I-440 in its cut: grass banks falling away from the shoulders
      for (const s of [-1, 1]) {
        const bank: [number, number, number][] = [
          [s * half, 0, GRASS],
          [s * (half + 2.6), -0.55, GRASS],
          [s * (half + 8), -0.8, GRASS_DARK],
        ];
        solid.strip(list, s < 0 ? bank.reverse() : bank);
      }
    } else {
      // Deck edge fascia and the dark underside
      for (const s of [-1, 1]) {
        const fascia: [number, number, number][] = [
          [s * half, 0.02, CONCRETE_DARK],
          [s * half, -1.4, CONCRETE_DARK],
        ];
        solid.strip(list, s < 0 ? fascia.reverse() : fascia, road.ramp ? raised : undefined);
      }
      solid.strip(
        list,
        [
          [half, -1.4, UNDERSIDE],
          [-half, -1.4, UNDERSIDE],
        ],
        road.ramp ? raised : undefined
      );
    }
  }

  // ---------- pillars, river piers and the truss over the water ----------
  const stations = (road: Road, gap: number, offset: number, put: (f: Frame) => void) => {
    for (let s = offset; s < road.length; s += gap) put(frameAt(road, s));
  };
  for (const road of roads) {
    stations(road, road.ramp ? 45 : 55, 27, (f) => {
      if (f.y < 2.6) return;
      const shore = river(f.r, f.o).shore;
      const tangent: [number, number] = [f.tr, f.to];
      if (shore < 10 && road.route) {
        // A proper pier in the river, Silliman Evans style
        const base = WATER - 1;
        solid.box([f.r, (base + f.y - 1.4) / 2, f.o], tangent, 3.4, f.y - 1.4 - base, road.half * 2 - 5, CONCRETE_DARK);
      } else if (road.ramp) {
        solid.box([f.r, (f.y - 1.4) / 2, f.o], tangent, 1.6, f.y - 1.4, 1.6, CONCRETE);
        const cap = at(f, 0, -1.75);
        solid.box(cap, tangent, 1.8, 0.7, road.half * 2 - 2, CONCRETE);
      } else {
        // A pair of columns near the edges, so the streets below stay open
        for (const s of [-1, 1]) {
          const [r, , o] = at(f, s * (road.half - 3.4));
          solid.box([r, (f.y - 2.6) / 2, o], tangent, 1.7, f.y - 2.6, 1.7, CONCRETE);
        }
        solid.box(at(f, 0, -2), tangent, 1.9, 1.2, road.half * 2 - 2.4, CONCRETE);
      }
    });
    if (!road.route) continue;
    // Truss sides where the deck crosses the river
    let prev: Frame | null = null;
    let flip = false;
    stations(road, 14, 7, (f) => {
      const over = river(f.r, f.o).shore < 6 && f.y > 2.6;
      if (over && prev) {
        for (const s of [-1, 1]) {
          const off = s * (road.half - 0.35);
          solid.beam(at(prev, off, 4.8), at(f, off, 4.8), 0.42, STEEL);
          solid.beam(at(f, off, 1), at(f, off, 4.8), 0.36, STEEL);
          solid.beam(flip ? at(prev, off, 1) : at(prev, off, 4.8), flip ? at(f, off, 4.8) : at(f, off, 1), 0.3, STEEL);
        }
        flip = !flip;
      }
      prev = over ? f : null;
    });
  }

  // ---------- streetlights and delineators ----------
  const delineator = (f: Frame, off: number, dy: number, tone: number) => {
    const c = at(f, off, dy);
    const [sr, so] = sideOf(f);
    const s = off >= 0 ? 1 : -1;
    const corners: Pt[] = [
      [c[0] - f.tr * 0.16, c[1] - 0.12, c[2] - f.to * 0.16],
      [c[0] + f.tr * 0.16, c[1] - 0.12, c[2] + f.to * 0.16],
      [c[0] + f.tr * 0.16, c[1] + 0.12, c[2] + f.to * 0.16],
      [c[0] - f.tr * 0.16, c[1] + 0.12, c[2] - f.to * 0.16],
    ];
    glow.quad(corners, tone, [sr * s, 0, so * s]);
  };
  for (const road of roads) {
    if (road.route) {
      stations(road, 66, 30, (f) => {
        // Median pole with an arm over each carriageway
        solid.beam(at(f, 0, 0.9), at(f, 0, 10.8), 0.34, POLE);
        for (const s of [-1, 1]) {
          solid.beam(at(f, 0, 10.8), at(f, s * 4.8, 11.3), 0.22, POLE);
          glow.box(at(f, s * 5.1, 11.22), [f.tr, f.to], 0.55, 0.22, 1.7, 0xffd9a0);
          delineator(f, s * (road.half - 0.68), 0.8, 0xf2f3ee);
        }
      });
      stations(road, 33, 14, (f) => {
        delineator(f, 0.37, 0.82, 0xffb03a);
        delineator(f, -0.37, 0.82, 0xffb03a);
      });
    } else {
      let side = 1;
      stations(road, 55, 25, (f) => {
        if (f.y < 1) return;
        const s = side;
        side = -side;
        solid.beam(at(f, s * (road.half - 0.5), 0.8), at(f, s * (road.half - 0.5), 8.6), 0.3, POLE);
        solid.beam(at(f, s * (road.half - 0.5), 8.6), at(f, s * (road.half - 3.4), 9), 0.2, POLE);
        glow.box(at(f, s * (road.half - 3.7), 8.95), [f.tr, f.to], 0.5, 0.2, 1.5, 0xffd9a0);
      });
    }
  }

  // ---------- signs: exit gantries, direction gantries, reassurance markers ----------
  // I-65 signs north/south, the rest east/west, whichever way the deck
  // happens to bend where the sign stands
  const cardinalFor = (route: HighwayRoute, tr: number, to: number) =>
    shieldKey(route.shields[0] ?? '') === 'I-65' ? (to >= 0 ? 'North' : 'South') : tr >= 0 ? 'East' : 'West';

  const placePanel = (centre: Pt, normal: [number, number], w: number, h: number, cell: SignCell, back?: SignCell) => {
    const face = (n: [number, number], lift: number, c: SignCell) => {
      const rgt: [number, number] = [-n[1], n[0]];
      const mid: Pt = [centre[0] + n[0] * lift, centre[1], centre[2] + n[1] * lift];
      const corner = (sw: number, sy: number): Pt => [mid[0] + (rgt[0] * sw * w) / 2, mid[1] + (sy * h) / 2, mid[2] + (rgt[1] * sw * w) / 2];
      signFaces.push({ cell: c, corners: [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], hint: [n[0], 0, n[1]] });
    };
    face(normal, 0.09, cell);
    face([-normal[0], -normal[1]], 0.09, back ?? cellFor(blankCell()));
  };

  const gantryAt: [number, number][] = [];
  /** A truss across the whole deck with a panel each way; the front faces traffic travelling `dirSign` along the route */
  const gantry = (road: Road, f: Frame, dirSign: number, front: SignCell, frontOff: number, back: SignCell, minGap = 130) => {
    if (gantryAt.some(([r, o]) => Math.hypot(r - f.r, o - f.o) < minGap)) return false;
    gantryAt.push([f.r, f.o]);
    const baseDy = road.route?.elevated ? -0.4 : -f.y;
    for (const s of [-1, 1]) solid.beam(at(f, s * (road.half + 0.7), baseDy), at(f, s * (road.half + 0.7), 9.6), 0.45, STEEL);
    solid.beam(at(f, -(road.half + 0.7), 9.45), at(f, road.half + 0.7, 9.45), 0.34, STEEL);
    solid.beam(at(f, -(road.half + 0.7), 5.55), at(f, road.half + 0.7, 5.55), 0.3, STEEL);
    const bays = Math.max(4, Math.round((road.half * 2) / 3.7));
    for (let i = 0; i < bays; i += 1) {
      const o0 = -road.half - 0.7 + ((road.half * 2 + 1.4) * i) / bays;
      const o1 = -road.half - 0.7 + ((road.half * 2 + 1.4) * (i + 1)) / bays;
      solid.beam(at(f, o0, i % 2 ? 9.45 : 5.55), at(f, o1, i % 2 ? 5.55 : 9.45), 0.18, STEEL);
    }
    const normal: [number, number] = [-f.tr * dirSign, -f.to * dirSign];
    placePanel(at(f, frontOff, 7.5), normal, 8.7, 3.42, front, back);
    return true;
  };

  // Exit signs first, so direction gantries keep their distance from them
  for (const ramp of HIGHWAY_RAMPS) {
    const start = ramp.points[0];
    const next = ramp.points[Math.min(2, ramp.points.length - 1)];
    const rampDir: [number, number] = [next[0] - start[0], next[1] - start[1]];
    let best: { road: Road; f: Frame; far: number } | null = null;
    for (const road of routeRoads) {
      for (const f of road.list) {
        const far = Math.hypot(f.r - start[0], f.o - start[1]);
        if (!best || far < best.far) best = { road, f, far };
      }
    }
    if (!best) continue;
    const { road, f: near } = best;
    const route = road.route;
    if (!route) continue;
    const dirSign = rampDir[0] * near.tr + rampDir[1] * near.to >= 0 ? 1 : -1;
    const f = frameAt(road, near.s - 85 * dirSign);
    const cross = near.tr * rampDir[1] - near.to * rampDir[0];
    const arrow = cross * dirSign < 0 ? '↗' : '↖';
    const front = cellFor(exitCell(ramp, arrow));
    const backCardinal = cardinalFor(route, -dirSign * f.tr, -dirSign * f.to);
    const back = cellFor(directionCell(route.shields, backCardinal));
    // An exit sign always goes up: if another gantry is in the way, step further back up the approach
    const placed =
      gantry(road, f, dirSign, front, (cross < 0 ? -1 : 1) * road.half * 0.45, back, 40) ||
      gantry(road, frameAt(road, near.s - 175 * dirSign), dirSign, front, (cross < 0 ? -1 : 1) * road.half * 0.45, back, 0);
    if (placed) {
      signs.push(`EXIT ${String(ramp.exit).replace(/^Exit /i, '')} ${ramp.name} ${arrow} (gantry on ${route.id})`);
      signs.push(`${route.shields.join('/')} ${backCardinal} (gantry back, ${route.id})`);
    }
  }

  for (const road of routeRoads) {
    const route = road.route!;
    stations(road, 750, road.closed ? 320 : 150, (f) => {
      const frontCardinal = cardinalFor(route, f.tr, f.to);
      const backCardinal = cardinalFor(route, -f.tr, -f.to);
      const front = cellFor(directionCell(route.shields, frontCardinal));
      const back = cellFor(directionCell(route.shields, backCardinal));
      if (gantry(road, f, 1, front, 0, back)) {
        signs.push(`${route.shields.join('/')} ${frontCardinal} (gantry, ${route.id})`);
        signs.push(`${route.shields.join('/')} ${backCardinal} (gantry back, ${route.id})`);
      }
    });
    // Roadside shields on the right shoulder of each direction in turn
    let flip = false;
    stations(road, 460, 215, (f) => {
      flip = !flip;
      if (gantryAt.some(([r, o]) => Math.hypot(r - f.r, o - f.o) < 70)) return;
      const dirSign = flip ? 1 : -1;
      const off = -dirSign * (road.half + 1.7);
      const baseDy = route.elevated ? 0 : -f.y;
      solid.beam(at(f, off, baseDy), at(f, off, 4.3), 0.24, POLE);
      const cardinal = cardinalFor(route, dirSign * f.tr, dirSign * f.to);
      placePanel(at(f, off, 2.8), [-f.tr * dirSign, -f.to * dirSign], 2.3, 2.82, cellFor(markerCell(route.shields[0], cardinal)));
      signs.push(`${route.shields[0]} ${cardinal} (roadside marker, ${route.id})`);
    });
  }

  // ---------- materials and meshes: five draw calls ----------
  const signB = new Builder();
  const atlas = signAtlas([...cells.values()], light);
  for (const face of signFaces) {
    const [u0, v0, u1, v1] = face.cell.uv ?? [0, 0, 1, 1];
    signB.quad(face.corners, 0xffffff, face.hint, [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ]);
  }

  const deckTextures: THREE.CanvasTexture[] = [];
  const deckMaterial = (half: number, ramp: boolean) => {
    const map = deckPicture(half, ramp, light);
    if (map) deckTextures.push(map);
    return new THREE.MeshStandardMaterial({
      ...(map ? { map, emissiveMap: map } : {}),
      color: map ? 0xffffff : 0x2e3236,
      roughness: 0.94,
      metalness: 0,
      // Lane paint catches the headlights at night
      emissive: 0xffffff,
      emissiveIntensity: 0.04,
    });
  };
  const routeDeckMat = deckMaterial(HIGHWAY_ROUTES[0]?.half ?? 11, false);
  const rampDeckMat = deckMaterial(HIGHWAY_RAMPS[0]?.half ?? 5, true);
  const solidMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.05 });
  const solidMesh = new THREE.Mesh(solid.build(), solidMat);
  const routeDeckMesh = new THREE.Mesh(deckRoute.build(true), routeDeckMat);
  const rampDeckMesh = new THREE.Mesh(deckRamp.build(true), rampDeckMat);
  const signMat = new THREE.MeshBasicMaterial({ ...(atlas ? { map: atlas } : {}), color: atlas ? 0xffffff : 0x0a6b40 });
  const signMesh = new THREE.Mesh(signB.build(true), signMat);
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.35 });
  const glowMesh = new THREE.Mesh(glow.build(), glowMat);
  // Highways sit 62m below the villa outside the rooftop sun shadow frustum — casting shadows wastes GPU shadow-pass work
  for (const mesh of [solidMesh, routeDeckMesh, rampDeckMesh]) {
    mesh.castShadow = false;
    mesh.receiveShadow = !light;
  }
  group.add(solidMesh, routeDeckMesh, rampDeckMesh, signMesh, glowMesh);

  const update = (lamps: number) => {
    const l = THREE.MathUtils.clamp(lamps, 0, 1);
    glowMat.opacity = 0.35 + 0.65 * l;
    glowMat.color.setScalar(0.55 + 0.9 * l);
    // Sign faces are retroreflective: they come up as it gets dark
    signMat.color.setScalar(0.85 + 0.55 * l);
    routeDeckMat.emissiveIntensity = 0.04 + 0.34 * l;
    rampDeckMat.emissiveIntensity = 0.04 + 0.34 * l;
  };
  update(0);

  const dispose = () => {
    solidMesh.geometry.dispose();
    solidMat.dispose();
    routeDeckMesh.geometry.dispose();
    routeDeckMat.dispose();
    rampDeckMesh.geometry.dispose();
    rampDeckMat.dispose();
    signMesh.geometry.dispose();
    signMat.dispose();
    glowMesh.geometry.dispose();
    glowMat.dispose();
    atlas?.dispose();
    for (const tex of deckTextures) tex.dispose();
  };

  return {
    group,
    colliders: [],
    update,
    dispose,
    signs,
    stats: {
      triangles: solid.triangles + glow.triangles + deckRoute.triangles + deckRamp.triangles + signB.triangles,
      drawCalls: 5,
    },
  };
}
