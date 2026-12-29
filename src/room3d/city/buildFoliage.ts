/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { releaseCanvas } from '../../dressup/utils/mobilePerf';
import { seeded } from '../../squads/shapes';
import { isCityDrivable } from '../cityDrive';
import { DEEPER } from '../houseSize';
import { bank, BROADWAY, JEFFERSON, river } from './river';
import { BLOCK } from './shaders';

/**
 * Rich Nashville foliage — broadleaf oaks/maples, Tennessee cedars/pines, and
 * riverfront bushes & meadow grass tufts — ported from Iron Meridian's
 * 4-quadrant procedural leaf-card atlas (`trees.js`) and backlit leaf
 * translucency (`lightplus.js`).
 *
 * Renders the entire city's foliage in just 2 draw calls:
 * 1. `barkMesh` — merged tapered trunks & forked branches
 * 2. `leafMesh` — merged double-sided alpha-tested leaf, pine bough, bush & grass cards
 *
 * City coordinates (inside `land` at `y = STREET = -62`):
 *   sceneX = -r, sceneY = elevationAboveStreet, sceneZ = o
 */

export interface CityFoliageHandle {
  group: THREE.Group;
  update: (lamps: number, sunlight: THREE.Color, ambient: THREE.Color) => void;
  dispose: () => void;
}

type Footprint = [number, number, number, number];

interface BarkAcc {
  pos: number[];
  nor: number[];
  col: number[];
  idx: number[];
}

interface LeafAcc {
  pos: number[];
  nor: number[];
  col: number[];
  uv: number[];
  idx: number[];
}

interface PlacedSpot {
  r: number;
  o: number;
  radius: number;
}

const ATLAS_SIZE = 512;
const SUN_DIR = new THREE.Vector3(0.5, 0.62, -0.6).normalize();

// Vibrant linear-balanced tints multiplied with the painted atlas leaves
const BROADLEAF_GREENS = [0x7aa64c, 0x8cb858, 0x679440, 0x95b85c, 0x5d883f, 0x72a048];
const AUTUMN_GOLDS = [0xe29238, 0xe8b244, 0xcf6e34, 0xd8a038];
const PINE_GREENS = [0x4c7c42, 0x3e6b38, 0x58884c, 0x45733e];
const BUSH_GREENS = [0x6e9e44, 0x7fb04e, 0x5a8c3c, 0x8cb454];
const GRASS_TONES = [0x82ae4e, 0x96bc58, 0x6f9b42, 0xa8be5a];
const OAK_BARKS = [0x5d4838, 0x503d30, 0x69523f, 0x4a392c];
const CEDAR_BARKS = [0x5e4132, 0x4f3629, 0x684836];

/** Transit pits/stations and athletic fields not covered by generic `taken`/`grounds` */
const EXTRA_EXCLUSIONS: Footprint[] = [
  [579, 721, 31, 27], // Music City Loop Lot 16 pit & crane
  [111, 643, 22, 19], // Lafayette St launch site
  [189, 415, 31, 34], // Elizabeth Duff Transit Center & bus bays
  [33, 622, 11, 8], // Music City Center station
  [-34, 646, 11, 8], // JW Marriott station
  [356, 352, 11, 8], // Church Street station
  [-188, 468, 11, 8], // Nashville Yards station
  [189, 331, 32, 32], // Printer's Alley brick clubs & neon roadway
  [852, 1428, 44, 78], // TSU football field & stands
];

/**
 * Procedural 512x512 4-quadrant alpha-tested foliage atlas ported from Iron Meridian `trees.js`:
 * - (0, 0) q=0: Dense broadleaf spray (darker interior, ragged bright rim, leaves with center veins)
 * - (1, 0) q=1: Pine bough with brown woody stem and tapered pine needles
 * - (0, 1) q=2: Grass tuft standing on its bottom edge
 * - (1, 1) q=3: Tall riverfront meadow stalks with small leaves
 */
function buildFoliageAtlas(light = false): THREE.DataTexture {
  const S = ATLAS_SIZE;
  const h = S / 2;
  const scale = light ? 0.5 : 1;
  const px = Math.round(S * scale);
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px;
  const g = canvas.getContext('2d', { willReadFrequently: true });

  if (!g) {
    releaseCanvas(canvas);
    const fallback = new Uint8Array(4 * 4);
    for (let i = 0; i < fallback.length; i += 4) {
      fallback[i] = 140;
      fallback[i + 1] = 150;
      fallback[i + 2] = 118;
      fallback[i + 3] = 255;
    }
    const tex = new THREE.DataTexture(fallback, 2, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  if (scale !== 1) g.scale(scale, scale);

  let sd = 77;
  const R = () => {
    sd = (sd * 16807) % 2147483647;
    return sd / 2147483647;
  };

  const paintLeaf = (x: number, y: number, l: number, w: number, a: number, v: number) => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    const rv = Math.min(255, (v * 0.96) | 0);
    const gv = Math.min(255, v | 0);
    const bv = Math.min(255, (v * 0.8) | 0);
    g.fillStyle = `rgb(${rv},${gv},${bv})`;
    g.beginPath();
    g.moveTo(-l, 0);
    g.quadraticCurveTo(0, -w, l, 0);
    g.quadraticCurveTo(0, w, -l, 0);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.16)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(-l, 0);
    g.lineTo(l, 0);
    g.stroke();
    g.restore();
  };

  const clipQuad = (qx: number, qy: number, draw: () => void) => {
    g.save();
    g.beginPath();
    g.rect(qx * h + 3, qy * h + 3, h - 6, h - 6);
    g.clip();
    g.translate(qx * h, qy * h);
    draw();
    g.restore();
  };

  // Quadrant (0, 0): dense broadleaf spray, dark interior, bright ragged rim
  clipQuad(0, 0, () => {
    for (let i = 0; i < 270; i += 1) {
      const a = R() * 6.2831853;
      const rad = Math.sqrt(R()) * (92 + 22 * Math.sin(a * 5 + 1));
      const k = i / 270;
      paintLeaf(
        h / 2 + Math.cos(a) * rad,
        h / 2 + Math.sin(a) * rad,
        13 + R() * 8,
        8 + R() * 5,
        a + (R() - 0.5) * 2,
        95 + k * 120 + R() * 40
      );
    }
  });

  // Quadrant (1, 0): pine bough with brown stem and tapered pine needles
  clipQuad(1, 0, () => {
    g.strokeStyle = 'rgb(120,92,70)';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(0, h / 2);
    g.lineTo(h - 14, h / 2);
    g.stroke();
    for (let i = 0; i < 620; i += 1) {
      const u = R();
      const x = u * (h - 22);
      const len = (1 - u * 0.75) * 92 * (0.5 + R() * 0.5) * (0.75 + 0.25 * Math.sin(u * 34));
      const side = R() < 0.5 ? -1 : 1;
      const v = 105 + R() * 125;
      g.strokeStyle = `rgb(${(v * 0.9) | 0},${v | 0},${(v * 0.88) | 0})`;
      g.lineWidth = 3.4;
      g.beginPath();
      g.moveTo(x, h / 2);
      g.lineTo(x + len * 0.62, h / 2 + side * len);
      g.stroke();
    }
  });

  // Quadrant (0, 1): grass tuft standing on its bottom edge
  clipQuad(0, 1, () => {
    for (let i = 0; i < 48; i += 1) {
      const x0 = h / 2 + (R() - 0.5) * 130;
      const dx = (x0 - h / 2) * 0.7 + (R() - 0.5) * 60;
      const top = 20 + R() * 120;
      const w = 5 + R() * 4;
      const v = 120 + R() * 125;
      g.fillStyle = `rgb(${v | 0},${v | 0},${(v * 0.72) | 0})`;
      g.beginPath();
      g.moveTo(x0 - w, h);
      g.quadraticCurveTo(x0 - w * 0.4 + dx * 0.3, h * 0.6, x0 + dx, top);
      g.quadraticCurveTo(x0 + w * 0.8 + dx * 0.3, h * 0.6, x0 + w, h);
      g.fill();
    }
  });

  // Quadrant (1, 1): tall riverfront meadow stalks with small leaves
  clipQuad(1, 1, () => {
    for (let i = 0; i < 32; i += 1) {
      const x0 = 18 + R() * (h - 36);
      const dx = (R() - 0.5) * 34;
      const top = 24 + R() * 72;
      const v = 148 + R() * 96;
      g.strokeStyle = `rgb(${v | 0},${v | 0},${(v * 0.7) | 0})`;
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(x0, h);
      g.quadraticCurveTo(x0, h * 0.55, x0 + dx, top);
      g.stroke();
      for (let k = 0; k < 6; k += 1) {
        paintLeaf(
          x0 + dx * (1 - k * 0.1),
          top + k * 8.5,
          10,
          6,
          -1.57 + (k % 2 ? 0.6 : -0.6),
          v + 8
        );
      }
    }
  });

  // Fill transparent pixels with leaf green so mipmapping never bleeds dark halos
  const im = g.getImageData(0, 0, px, px);
  releaseCanvas(canvas);
  const d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) {
      d[i] = 140;
      d[i + 1] = 150;
      d[i + 2] = 118;
    }
  }

  const tex = new THREE.DataTexture(new Uint8Array(d.buffer.slice(0)), px, px);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = light ? 2 : 4;
  tex.needsUpdate = true;
  return tex;
}

const LEAF_VERTEX = /* glsl */ `
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vColor;
varying vec2 vUv;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vColor = color;
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const LEAF_FRAGMENT = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uSunlight;
uniform vec3 uAmbient;
uniform vec3 uSunDir;
uniform float uLamps;
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vColor;
varying vec2 vUv;
void main() {
  vec4 tex = texture2D(uMap, vUv);
  if (tex.a < 0.36) discard;
  vec3 base = tex.rgb * vColor;
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = uSunDir;
  float ndl = dot(N, L);
  float wrapDiff = clamp((ndl + 0.35) / 1.35, 0.0, 1.0);
  vec3 light = uAmbient * (0.74 + 0.26 * N.y) + uSunlight * wrapDiff;
  // Backlit sun-through-leaves warmth (Iron Meridian lightplus.js)
  float thru = pow(clamp(dot(V, -normalize(L + N * 0.35)), 0.0, 1.0), 3.0) * 1.15
             + clamp(-ndl, 0.0, 1.0) * 0.35;
  vec3 sss = uSunlight * base * vec3(1.55, 1.25, 0.28) * thru * 0.65;
  // Warm streetlamp bounce on undersides at dusk/night
  vec3 bounce = base * vec3(1.0, 0.62, 0.32) * 0.28 * uLamps * smoothstep(0.25, -0.85, N.y);
  vec3 color = base * light + sss + bounce;
  float dist = distance(vWorldPos, cameraPosition);
  vec3 haze = uAmbient * 1.25 + uSunlight * 0.24;
  float fog = 1.0 - exp(-pow(dist / 1600.0, 1.7));
  color = mix(color, haze, clamp(fog, 0.0, 0.96));
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`;

const BARK_VERTEX = /* glsl */ `
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vColor;
varying float vLocalY;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vColor = color;
  vLocalY = position.y;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const BARK_FRAGMENT = /* glsl */ `
uniform vec3 uSunlight;
uniform vec3 uAmbient;
uniform vec3 uSunDir;
uniform float uLamps;
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vColor;
varying float vLocalY;
void main() {
  vec3 N = normalize(vNormal);
  float grain = 0.9 + 0.16 * sin(vLocalY * 4.2 + atan(N.z, N.x) * 6.0);
  vec3 base = vColor * grain;
  float ndl = max(dot(N, uSunDir), 0.0);
  vec3 light = uAmbient * (0.72 + 0.28 * N.y) + uSunlight * ndl;
  vec3 lampGlow = base * vec3(1.0, 0.64, 0.32) * 0.2 * uLamps * smoothstep(7.0, 0.5, vLocalY);
  vec3 color = base * light + lampGlow;
  float dist = distance(vWorldPos, cameraPosition);
  vec3 haze = uAmbient * 1.25 + uSunlight * 0.24;
  float fog = 1.0 - exp(-pow(dist / 1600.0, 1.7));
  color = mix(color, haze, clamp(fog, 0.0, 0.96));
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`;

/** Push one alpha-tested leaf/bough/tuft card with wrap-around crown normals */
function addCard(
  acc: LeafAcc,
  x: number,
  y: number,
  z: number,
  ux: number,
  uy: number,
  uz: number,
  vx: number,
  vy: number,
  vz: number,
  quadrant: number,
  ox: number,
  oy: number,
  oz: number,
  r: number,
  g: number,
  b: number,
  lo = 1,
  hi = 1
): void {
  const base = acc.pos.length / 3;
  const u0 = (quadrant & 1) * 0.5 + 0.008;
  const v0 = (quadrant >> 1) * 0.5 + 0.008;
  const e = 0.484;
  const corners: readonly [number, number][] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  for (let i = 0; i < 4; i += 1) {
    const s = corners[i][0];
    const t = corners[i][1];
    const px = x + ux * s + vx * t;
    const py = y + uy * s + vy * t;
    const pz = z + uz * s + vz * t;
    const nx = px - ox;
    const ny = py - oy;
    const nz = pz - oz;
    const len = Math.hypot(nx, ny, nz) || 1;
    const k = t < 0 ? lo : hi;
    acc.pos.push(px, py, pz);
    acc.nor.push(nx / len, ny / len, nz / len);
    acc.col.push(r * k, g * k, b * k);
    acc.uv.push(u0 + (s + 1) * 0.5 * e, v0 + (1 - t) * 0.5 * e);
  }
  acc.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

/** Push one tapered cylinder trunk or branch segment with CCW outward winding */
function addTaperedLimb(
  acc: BarkAcc,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  r0: number,
  r1: number,
  c: THREE.Color,
  sides: number,
  lo = 0.7,
  hi = 1.0
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) return;
  const ax = dx / len;
  const ay = dy / len;
  const az = dz / len;

  // Orthonormal basis: right perp to axis, forward = axis x right
  let rx = 0;
  let ry = 0;
  let rz = 0;
  if (Math.abs(ax) < 0.85) {
    // (1,0,0) - ax * a
    rx = 1 - ax * ax;
    ry = -ax * ay;
    rz = -ax * az;
  } else {
    rx = -az * ax;
    ry = -az * ay;
    rz = 1 - az * az;
  }
  const rl = Math.hypot(rx, ry, rz) || 1;
  rx /= rl;
  ry /= rl;
  rz /= rl;
  const fx = ay * rz - az * ry;
  const fy = az * rx - ax * rz;
  const fz = ax * ry - ay * rx;

  const base = acc.pos.length / 3;
  for (let i = 0; i < sides; i += 1) {
    const a = (i / sides) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const nx = rx * ca + fx * sa;
    const ny = ry * ca + fy * sa;
    const nz = rz * ca + fz * sa;
    // Bottom ring vertex
    acc.pos.push(x0 + nx * r0, y0 + ny * r0, z0 + nz * r0);
    acc.nor.push(nx, ny, nz);
    acc.col.push(c.r * lo, c.g * lo, c.b * lo);
    // Top ring vertex
    acc.pos.push(x1 + nx * r1, y1 + ny * r1, z1 + nz * r1);
    acc.nor.push(nx, ny, nz);
    acc.col.push(c.r * hi, c.g * hi, c.b * hi);
  }
  for (let i = 0; i < sides; i += 1) {
    const next = (i + 1) % sides;
    const b0 = base + i * 2;
    const t0 = b0 + 1;
    const b1 = base + next * 2;
    const t1 = b1 + 1;
    acc.idx.push(b0, b1, t1, b0, t1, t0);
  }
}

/** Broadleaf street/park tree: tapered trunk, root flare, upper branches, and lush wrap-lit leaf crown */
function addBroadleafTree(
  bark: BarkAcc,
  leaf: LeafAcc,
  x: number,
  y: number,
  z: number,
  height: number,
  crownScale: number,
  leafColor: THREE.Color,
  barkColor: THREE.Color,
  rand: () => number,
  light: boolean
): void {
  const sides = light ? 5 : 6;
  const leanA = rand() * Math.PI * 2;
  const lean = (0.14 + rand() * 0.24) * (height / 9);
  const lx = Math.cos(leanA) * lean;
  const lz = Math.sin(leanA) * lean;
  const trunkH = height * 0.56;
  const rBase = height * (0.032 + rand() * 0.008);
  const rTop = rBase * 0.48;

  // Lower root flare + main trunk
  const midY = y + trunkH * 0.28;
  addTaperedLimb(bark, x, y - 0.5, z, x + lx * 0.28, midY, z + lz * 0.28, rBase * 1.28, rBase * 0.85, barkColor, sides, 0.62, 0.82);
  addTaperedLimb(bark, x + lx * 0.28, midY, z + lz * 0.28, x + lx, y + trunkH, z + lz, rBase * 0.85, rTop, barkColor, sides, 0.8, 1.0);

  // Forked limbs reaching into the canopy
  const limbs = light ? 2 : 3;
  const limbPhase = rand() * Math.PI * 2;
  const crownR = height * (0.31 + rand() * 0.06) * crownScale;
  const crownY = y + height * 0.67;
  for (let i = 0; i < limbs; i += 1) {
    const a = limbPhase + (i / limbs) * Math.PI * 2 + (rand() - 0.5) * 0.5;
    const reach = crownR * (0.48 + rand() * 0.22);
    const startY = y + trunkH * (0.72 + rand() * 0.18);
    const endY = crownY + (rand() - 0.2) * crownR * 0.45;
    addTaperedLimb(
      bark,
      x + lx * 0.85,
      startY,
      z + lz * 0.85,
      x + lx + Math.cos(a) * reach,
      endY,
      z + lz + Math.sin(a) * reach,
      rTop * 0.72,
      rTop * 0.28,
      barkColor,
      4,
      0.84,
      0.96
    );
  }

  // Broadleaf leaf-card crown (ported from Iron Meridian `folCrown`)
  const sprays = light ? 7 : 10;
  const ph = rand() * 6.283;
  const cx = x + lx;
  const cz = z + lz;
  for (let i = 0; i < sprays; i += 1) {
    const f = 1 - ((i + 0.5) / sprays) * 1.72;
    const q = Math.sqrt(Math.max(0, 1 - f * f));
    const a = ph + i * 2.39996;
    const d = crownR * (0.48 + rand() * 0.22);
    const px = cx + Math.cos(a) * q * d;
    const py = crownY + f * d * 0.82;
    const pz = cz + Math.sin(a) * q * d;
    const s = crownR * (0.48 + rand() * 0.16);
    const k = 0.78 + (f + 1) * 0.17 + rand() * 0.1;
    for (let j = 0; j < 2; j += 1) {
      const w = a + 1.57 + j * 1.35 + rand() * 0.5;
      const tl = (rand() - 0.5) * 0.88;
      const cw = Math.cos(w);
      const sw = Math.sin(w);
      const ctl = Math.cos(tl);
      const stl = Math.sin(tl);
      addCard(
        leaf,
        px,
        py,
        pz,
        cw * s,
        0,
        sw * s,
        -sw * stl * s,
        ctl * s,
        cw * stl * s,
        0,
        cx,
        crownY - crownR * 0.35,
        cz,
        leafColor.r * k,
        leafColor.g * k,
        leafColor.b * k,
        0.72,
        1.12
      );
    }
  }
}

/** Tennessee cedar / pine tree: straight reddish-brown trunk and layered pine bough whorls */
function addPineTree(
  bark: BarkAcc,
  leaf: LeafAcc,
  x: number,
  y: number,
  z: number,
  height: number,
  leafColor: THREE.Color,
  barkColor: THREE.Color,
  rand: () => number,
  light: boolean
): void {
  const sides = light ? 5 : 6;
  const rBase = height * (0.026 + rand() * 0.006);
  addTaperedLimb(bark, x, y - 0.55, z, x, y + height * 0.88, z, rBase, rBase * 0.18, barkColor, sides, 0.65, 0.98);

  // Layered pine boughs (ported from Iron Meridian `folPine`)
  const crownBase = y + height * 0.2;
  const crownH = height * 0.8;
  const maxR = height * (0.24 + rand() * 0.05);
  const whorls = light ? 5 : 7;
  for (let w = 0; w < whorls; w += 1) {
    const t = w / whorls;
    const R = maxR * Math.pow(1 - t, 0.84) + maxR * 0.14;
    const Y = crownBase + crownH * t;
    const boughs = light ? (w < 3 ? 5 : 4) : w < 4 ? 6 : 4;
    const ph = rand() * 6.283;
    const k = 0.72 + t * 0.48;
    for (let i = 0; i < boughs; i += 1) {
      const a = ph + (i / boughs) * 6.2831853 + (rand() - 0.5) * 0.3;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const dr = 0.28 + rand() * 0.22;
      const L = R * 0.5;
      const roll = i % 2 ? 0.58 : -0.58;
      const wd = R * 0.5 * (1.05 + t * 0.2);
      addCard(
        leaf,
        x + ca * L,
        Y - dr * L * 0.6 + crownH * 0.05,
        z + sa * L,
        ca * L,
        -dr * L,
        sa * L,
        -sa * wd * Math.cos(roll),
        Math.sin(roll) * wd,
        ca * wd * Math.cos(roll),
        1,
        x,
        Y - maxR * 0.85,
        z,
        leafColor.r * k,
        leafColor.g * k,
        leafColor.b * k,
        0.95,
        1.05
      );
    }
  }
  // Pointed pine leader tip
  for (let j = 0; j < 2; j += 1) {
    const a = j * 1.5708;
    const s = maxR * 0.22;
    addCard(
      leaf,
      x,
      crownBase + crownH * 0.98,
      z,
      0,
      crownH * 0.13,
      0,
      Math.cos(a) * s,
      0,
      Math.sin(a) * s,
      1,
      x,
      crownBase + crownH * 0.62,
      z,
      leafColor.r * 1.22,
      leafColor.g * 1.22,
      leafColor.b * 1.22
    );
  }
}

/** Low lush broadleaf shrub cluster (ported from Iron Meridian `folBush`) */
function addBushCluster(
  leaf: LeafAcc,
  x: number,
  y: number,
  z: number,
  radius: number,
  color: THREE.Color,
  rand: () => number,
  light: boolean
): void {
  const count = light ? 3 : 5;
  for (let j = 0; j < count; j += 1) {
    const a = j * 0.785 + rand() * 0.45;
    const ox = (rand() - 0.5) * radius * 0.75;
    const oz = (rand() - 0.5) * radius * 0.75;
    const s = radius * (0.78 + rand() * 0.28);
    addCard(
      leaf,
      x + ox,
      y + s * 0.56,
      z + oz,
      Math.cos(a) * s,
      0,
      Math.sin(a) * s,
      0,
      s * 0.74,
      0,
      0,
      x,
      y - radius * 0.6,
      z,
      color.r,
      color.g,
      color.b,
      0.64,
      1.1
    );
  }
}

/** Riverfront grass & tall meadow stalk cluster (quadrants 2 & 3, ported from `folTuft`) */
function addGrassCluster(
  leaf: LeafAcc,
  x: number,
  y: number,
  z: number,
  spread: number,
  color: THREE.Color,
  rand: () => number,
  tallMeadow: boolean,
  light: boolean
): void {
  const tufts = light ? 2 : 3;
  for (let i = 0; i < tufts; i += 1) {
    const ang = rand() * Math.PI * 2;
    const dist = i === 0 ? 0 : (0.35 + rand() * 0.65) * spread;
    const px = x + Math.cos(ang) * dist;
    const pz = z + Math.sin(ang) * dist;
    const pic = tallMeadow && (i === 0 || rand() > 0.4) ? 3 : 2;
    const w = (pic === 3 ? 0.75 : 0.9) + rand() * 0.55;
    const hgt = (pic === 3 ? 1.25 : 0.85) + rand() * 0.75;
    const rot = rand() * Math.PI;
    const k = 0.88 + rand() * 0.24;
    for (let j = 0; j < 2; j += 1) {
      const q = rot + j * 1.5708;
      addCard(
        leaf,
        px,
        y + hgt * 0.5 - 0.04,
        pz,
        Math.cos(q) * w,
        0,
        Math.sin(q) * w,
        0,
        hgt * 0.5,
        0,
        pic,
        px,
        y - 3,
        pz,
        color.r * k,
        color.g * k,
        color.b * k,
        0.62,
        1.12
      );
    }
  }
}

/** Exact elevation on the grassy Capitol Hill slope (`downtown.ts` round mound at [696, 604]) */
function capitolSlopeY(r: number, o: number): number | null {
  const dr = r - 696;
  const do_ = o - 604;
  const d = Math.hypot(dr, do_);
  if (d < 36 || d > 67) return null;
  const cos = dr / d;
  const sin = do_ / d;
  const rOuter = 1 / Math.hypot(cos / 66, sin / 66);
  const rInner = 1 / Math.hypot(cos / 46, sin / 36);
  if (d <= rInner + 3 || d >= rOuter - 3.5) return null;
  const t = (rOuter - d) / (rOuter - rInner);
  return 20 * t - 0.65;
}

function buildBufferGeo(acc: BarkAcc | LeafAcc, hasUv: boolean): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(acc.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(acc.nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(acc.col, 3));
  if (hasUv) {
    geo.setAttribute('uv', new THREE.Float32BufferAttribute((acc as LeafAcc).uv, 2));
  }
  geo.setIndex(acc.idx);
  geo.computeBoundingSphere();
  return geo;
}

export function buildCityFoliage(
  taken: [number, number, number, number][],
  grounds: [number, number, number, number][],
  light = false
): CityFoliageHandle {
  const group = new THREE.Group();
  const rand = seeded(71703);

  const barkAcc: BarkAcc = { pos: [], nor: [], col: [], idx: [] };
  const leafAcc: LeafAcc = { pos: [], nor: [], col: [], uv: [], idx: [] };
  const placedTrees: PlacedSpot[] = [];
  const placedShrubs: PlacedSpot[] = [];

  const colorTmp = new THREE.Color();
  const barkTmp = new THREE.Color();
  const pick = (list: number[]) => list[Math.floor(rand() * list.length)];

  const inHouseTower = (r: number, o: number) => r >= -14 && r <= 18 && o >= -36 && o <= 26;

  const hitsFootprint = (
    list: Footprint[],
    r: number,
    o: number,
    pad: number,
    skipCapitolMound = false
  ): boolean => {
    for (let i = 0; i < list.length; i += 1) {
      const b = list[i];
      if (skipCapitolMound && Math.abs(b[0] - 696) < 8 && Math.abs(b[1] - 604) < 8 && b[2] > 55 && b[3] > 55) {
        continue;
      }
      if (Math.abs(r - b[0]) < b[2] + pad && Math.abs(o - b[1]) < b[3] + pad) {
        return true;
      }
    }
    return false;
  };

  const tooClose = (list: PlacedSpot[], r: number, o: number, minGap: number): boolean => {
    for (let i = 0; i < list.length; i += 1) {
      const p = list[i];
      const gap = minGap + p.radius;
      const dr = r - p.r;
      const do_ = o - p.o;
      if (dr * dr + do_ * do_ < gap * gap) return true;
    }
    return false;
  };

  const onRoad = (r: number, o: number): boolean =>
    isCityDrivable(-r, o + DEEPER, -1.6) || isCityDrivable(-r, o + DEEPER, 0);

  interface PlaceOpts {
    pad?: number;
    allowGrounds?: boolean;
    skipCapitolMound?: boolean;
    minGap?: number;
    y?: number;
  }

  const canPlace = (r: number, o: number, isTree: boolean, opts: PlaceOpts = {}): boolean => {
    const pad = opts.pad ?? (isTree ? 2.2 : 1.0);
    if (inHouseTower(r, o)) return false;
    if (river(r, o).shore <= 6) return false;
    if (onRoad(r, o)) return false;
    if (hitsFootprint(taken, r, o, pad, opts.skipCapitolMound ?? false)) return false;
    if (!opts.allowGrounds && hitsFootprint(grounds, r, o, pad)) return false;
    if (hitsFootprint(EXTRA_EXCLUSIONS, r, o, pad)) return false;
    const minGap = opts.minGap ?? (isTree ? 4.2 : 2.1);
    if (isTree) {
      if (tooClose(placedTrees, r, o, minGap)) return false;
    } else if (tooClose(placedShrubs, r, o, minGap) || tooClose(placedTrees, r, o, 1.4)) {
      return false;
    }
    return true;
  };

  let treeCount = 0;
  let shrubCount = 0;

  const plantBroadleaf = (
    r: number,
    o: number,
    hMin: number,
    hMax: number,
    crownScale: number,
    autumnChance: number,
    opts: PlaceOpts = {}
  ): boolean => {
    if (!canPlace(r, o, true, opts)) return false;
    const h = hMin + rand() * (hMax - hMin);
    const palette = rand() < autumnChance ? AUTUMN_GOLDS : BROADLEAF_GREENS;
    colorTmp.setHex(pick(palette)).multiplyScalar(0.88 + rand() * 0.24);
    barkTmp.setHex(pick(OAK_BARKS)).multiplyScalar(0.88 + rand() * 0.24);
    addBroadleafTree(barkAcc, leafAcc, -r, opts.y ?? 0, o, h, crownScale, colorTmp, barkTmp, rand, light);
    placedTrees.push({ r, o, radius: h * 0.24 });
    treeCount += 1;
    return true;
  };

  const plantPine = (r: number, o: number, hMin: number, hMax: number, opts: PlaceOpts = {}): boolean => {
    if (!canPlace(r, o, true, opts)) return false;
    const h = hMin + rand() * (hMax - hMin);
    colorTmp.setHex(pick(PINE_GREENS)).multiplyScalar(0.88 + rand() * 0.24);
    barkTmp.setHex(pick(CEDAR_BARKS)).multiplyScalar(0.88 + rand() * 0.22);
    addPineTree(barkAcc, leafAcc, -r, opts.y ?? 0, o, h, colorTmp, barkTmp, rand, light);
    placedTrees.push({ r, o, radius: h * 0.2 });
    treeCount += 1;
    return true;
  };

  const plantBushOrGrass = (
    r: number,
    o: number,
    grassChance: number,
    tallMeadow: boolean,
    opts: PlaceOpts = {}
  ): boolean => {
    if (!canPlace(r, o, false, opts)) return false;
    const y = opts.y ?? 0;
    if (rand() < grassChance) {
      colorTmp.setHex(pick(GRASS_TONES)).multiplyScalar(0.88 + rand() * 0.24);
      addGrassCluster(leafAcc, -r, y, o, 1.15 + rand() * 0.9, colorTmp, rand, tallMeadow, light);
      placedShrubs.push({ r, o, radius: 1.4 });
    } else {
      colorTmp.setHex(pick(BUSH_GREENS)).multiplyScalar(0.86 + rand() * 0.26);
      addBushCluster(leafAcc, -r, y, o, 1.05 + rand() * 0.85, colorTmp, rand, light);
      placedShrubs.push({ r, o, radius: 1.6 });
    }
    shrubCount += 1;
    return true;
  };

  // Sample points along a riverbank strip between `insetMin` and `insetMax` metres inland from water
  const sampleBankStrip = (
    downtown: boolean,
    rMin: number,
    rMax: number,
    inlandMin: number,
    inlandMax: number,
    targetCount: number,
    placeFn: (r: number, o: number) => boolean
  ) => {
    const inner = bank(downtown, -inlandMin);
    const outer = bank(downtown, -inlandMax);
    const maxAttempts = targetCount * 8;
    let added = 0;
    for (let i = 0; i < maxAttempts && added < targetCount; i += 1) {
      const k = rand() * (inner.length - 1);
      const j = Math.floor(k);
      const f = k - j;
      const t = rand();
      const ir = inner[j][0] + (inner[j + 1][0] - inner[j][0]) * f;
      const io = inner[j][1] + (inner[j + 1][1] - inner[j][1]) * f;
      const or = outer[j][0] + (outer[j + 1][0] - outer[j][0]) * f;
      const oo = outer[j][1] + (outer[j + 1][1] - outer[j][1]) * f;
      const r = ir + (or - ir) * t;
      const o = io + (oo - io) * t;
      if (r < rMin || r > rMax) continue;
      if (placeFn(r, o)) added += 1;
    }
  };

  // =========================================================================
  // 1. CUMBERLAND RIVERBANKS (East Bank Greenway + Downtown Riverfront Park)
  // =========================================================================
  const eastBankTrees = light ? 28 : 52;
  sampleBankStrip(false, -260, 560, 7.5, 28, eastBankTrees, (r, o) =>
    rand() < 0.38
      ? plantPine(r, o, 8.2, 12.2, { pad: 2.0, minGap: 3.8 })
      : plantBroadleaf(r, o, 7.6, 11.0, 1.0, 0.16, { pad: 2.0, minGap: 4.0 })
  );

  const downtownBankTrees = light ? 24 : 44;
  sampleBankStrip(true, -360, 620, 7.5, 28, downtownBankTrees, (r, o) =>
    rand() < 0.34
      ? plantPine(r, o, 8.0, 11.8, { pad: 2.0, minGap: 3.8 })
      : plantBroadleaf(r, o, 7.4, 10.8, 1.0, 0.14, { pad: 2.0, minGap: 4.0 })
  );

  // Lush riverfront bushes & tall meadow grass tufts right along both shorelines
  const eastBankShrubs = light ? 18 : 34;
  sampleBankStrip(false, -240, 520, 6.6, 17, eastBankShrubs, (r, o) =>
    plantBushOrGrass(r, o, 0.52, true, { pad: 1.0, minGap: 1.8 })
  );

  const downtownBankShrubs = light ? 16 : 30;
  sampleBankStrip(true, -320, 580, 6.6, 18, downtownBankShrubs, (r, o) =>
    plantBushOrGrass(r, o, 0.55, true, { pad: 1.0, minGap: 1.8 })
  );

  // =========================================================================
  // 2. STREET-SIDE BOULEVARD TREES (Broadway, 2nd/3rd Ave, Downtown, East Bank)
  // =========================================================================
  const streetStep = light ? 38 : 25;
  const nearCrossStreet = (o: number) => {
    const k = Math.round((o - 214) / BLOCK);
    return Math.abs(o - (214 + k * BLOCK)) < 14.5;
  };
  const nearCrossAvenue = (r: number) => {
    const k = Math.round((r - BROADWAY.right) / BLOCK);
    return Math.abs(r - (BROADWAY.right + k * BLOCK)) < 14.5;
  };

  // Lower & Upper Broadway sidewalks (r = -6 +/- 10.75m, clear of 8.5m road + 1.6m setback & 12m building wall)
  for (let o = 232; o <= 616; o += streetStep) {
    if (nearCrossStreet(o)) continue;
    for (const side of [-1, 1]) {
      const r = BROADWAY.right + side * 10.75;
      const jitterO = o + (rand() - 0.5) * 3.5;
      plantBroadleaf(r, jitterO, 7.0, 8.8, 0.82, 0.18, { pad: 0.75, minGap: 5.5 });
    }
  }

  // Downtown avenues (2nd, 3rd, 4th, 5th Ave & SoBro avenues)
  const downtownAvenues = light ? [-84, 72, 150] : [-162, -84, 72, 150, 228];
  const aveTarget = light ? 20 : 40;
  let aveAdded = 0;
  for (let pass = 0; pass < 2 && aveAdded < aveTarget; pass += 1) {
    for (const aveR of downtownAvenues) {
      for (let o = 230 + pass * 16; o <= 630 && aveAdded < aveTarget; o += light ? 48 : 34) {
        if (nearCrossStreet(o)) continue;
        const side = rand() < 0.5 ? -1 : 1;
        const r = aveR + side * (10.8 + rand() * 1.4);
        const ok = plantBroadleaf(r, o + (rand() - 0.5) * 4, 7.2, 9.6, 0.88, 0.16, {
          pad: 1.2,
          minGap: 5.5,
        });
        if (ok) aveAdded += 1;
      }
    }
  }

  // East Bank Riverfront Drive promenade (o = 24 +/- 9.6m, clear of elevator & house tower)
  for (let r = -42; r <= 184; r += light ? 28 : 19) {
    if (nearCrossAvenue(r)) continue;
    const oNorth = 24 + 9.6 + rand() * 1.6;
    const oSouth = 24 - 9.6 - rand() * 1.6;
    if (rand() < 0.75) {
      plantBroadleaf(r, oNorth, 7.4, 9.8, 0.9, 0.15, { pad: 1.4, minGap: 4.5 });
    }
    if (rand() < 0.65) {
      plantBroadleaf(r + 6, oSouth, 7.2, 9.5, 0.9, 0.12, { pad: 1.4, minGap: 4.5 });
    }
    if (rand() < 0.55) {
      plantBushOrGrass(r + 4, oNorth + 1.4, 0.35, false, { pad: 0.9, minGap: 1.8 });
    }
  }

  // =========================================================================
  // 3. CAPITOL HILL PARK SLOPES, BICENTENNIAL MALL & LIBRARY PARK
  // =========================================================================
  const capitolTarget = light ? 18 : 32;
  let capitolAdded = 0;
  for (let i = 0; i < capitolTarget * 10 && capitolAdded < capitolTarget; i += 1) {
    const a = rand() * Math.PI * 2;
    const u = 0.68 + rand() * 0.28;
    const r = 696 + Math.cos(a) * 66 * u;
    const o = 604 + Math.sin(a) * 66 * u;
    const y = capitolSlopeY(r, o);
    if (y === null) continue;
    const ok =
      rand() < 0.48
        ? plantPine(r, o, 8.0, 12.0, { pad: 2.0, skipCapitolMound: true, minGap: 4.2, y })
        : plantBroadleaf(r, o, 7.4, 10.6, 0.96, 0.2, { pad: 2.0, skipCapitolMound: true, minGap: 4.5, y });
    if (ok) capitolAdded += 1;
  }

  // Capitol Hill bushes & meadow tufts on the slopes
  const capitolShrubTarget = light ? 12 : 24;
  let capitolShrubs = 0;
  for (let i = 0; i < capitolShrubTarget * 8 && capitolShrubs < capitolShrubTarget; i += 1) {
    const a = rand() * Math.PI * 2;
    const u = 0.68 + rand() * 0.29;
    const r = 696 + Math.cos(a) * 66 * u;
    const o = 604 + Math.sin(a) * 66 * u;
    const y = capitolSlopeY(r, o);
    if (y === null) continue;
    if (plantBushOrGrass(r, o, 0.42, false, { pad: 1.0, skipCapitolMound: true, minGap: 1.8, y })) {
      capitolShrubs += 1;
    }
  }

  // Bicentennial Mall greenway (extending north/west from Capitol Hill) & Library Park
  const bicentennialTarget = light ? 10 : 18;
  let bicAdded = 0;
  for (let i = 0; i < bicentennialTarget * 10 && bicAdded < bicentennialTarget; i += 1) {
    const r = 560 + rand() * 240;
    const o = 700 + rand() * 220;
    const ok =
      rand() < 0.35
        ? plantPine(r, o, 8.2, 11.8, { pad: 2.0, minGap: 4.5 })
        : plantBroadleaf(r, o, 7.6, 10.8, 0.98, 0.18, { pad: 2.0, minGap: 4.5 });
    if (ok) bicAdded += 1;
  }

  // Library Park across from the Downtown Public Library ([345, 331])
  for (let i = 0; i < (light ? 10 : 20); i += 1) {
    const r = 322 + rand() * 46;
    const o = 309 + rand() * 44;
    if (i < (light ? 4 : 7)) {
      plantBroadleaf(r, o, 7.6, 10.4, 0.95, 0.2, { pad: 1.8, allowGrounds: true, minGap: 4.5 });
    } else {
      plantBushOrGrass(r, o, 0.4, false, { pad: 1.0, allowGrounds: true, minGap: 1.8 });
    }
  }

  // =========================================================================
  // 4. NORTH NASHVILLE — JEFFERSON ST, FISK & TSU CAMPUS GREENS
  // =========================================================================
  // Jefferson Street boulevard trees (avoiding cross-streets & interstate o ≈ 1226)
  for (let o = 868; o <= 1372; o += light ? 52 : 34) {
    if (nearCrossStreet(o) || Math.abs(o - 1226) < 30) continue;
    for (const side of [-1, 1]) {
      const r = JEFFERSON + side * 11.1;
      plantBroadleaf(r, o + (rand() - 0.5) * 4, 7.2, 9.6, 0.88, 0.18, {
        pad: 0.9,
        allowGrounds: true,
        minGap: 5.5,
      });
    }
  }

  // Fisk University campus green (r 1044..1180, o 1046..1188)
  const fiskTarget = light ? 10 : 18;
  let fiskAdded = 0;
  for (let i = 0; i < fiskTarget * 10 && fiskAdded < fiskTarget; i += 1) {
    const r = 1044 + rand() * 136;
    const o = 1046 + rand() * 142;
    if (Math.abs(r - JEFFERSON) < 16) continue;
    const ok =
      rand() < 0.28
        ? plantPine(r, o, 8.4, 11.6, { pad: 2.2, allowGrounds: true, minGap: 4.5 })
        : plantBroadleaf(r, o, 7.8, 11.0, 1.02, 0.22, { pad: 2.2, allowGrounds: true, minGap: 4.5 });
    if (ok) fiskAdded += 1;
  }

  // TSU campus greens (r 890..1195, o 1368..1545; football field excluded via EXTRA_EXCLUSIONS)
  const tsuTarget = light ? 12 : 22;
  let tsuAdded = 0;
  for (let i = 0; i < tsuTarget * 10 && tsuAdded < tsuTarget; i += 1) {
    const r = 890 + rand() * 305;
    const o = 1368 + rand() * 176;
    const ok =
      rand() < 0.3
        ? plantPine(r, o, 8.4, 12.0, { pad: 2.2, allowGrounds: true, minGap: 4.5 })
        : plantBroadleaf(r, o, 7.8, 11.2, 1.02, 0.2, { pad: 2.2, allowGrounds: true, minGap: 4.5 });
    if (ok) tsuAdded += 1;
  }

  // Campus bushes & ornamental grass clusters on Fisk & TSU quads
  const campusShrubTarget = light ? 16 : 32;
  let campusShrubs = 0;
  for (let i = 0; i < campusShrubTarget * 8 && campusShrubs < campusShrubTarget; i += 1) {
    const onFisk = i % 2 === 0;
    const r = onFisk ? 1046 + rand() * 132 : 895 + rand() * 295;
    const o = onFisk ? 1048 + rand() * 138 : 1372 + rand() * 168;
    if (Math.abs(r - JEFFERSON) < 15) continue;
    if (plantBushOrGrass(r, o, 0.45, false, { pad: 1.2, allowGrounds: true, minGap: 2.0 })) {
      campusShrubs += 1;
    }
  }

  // Top-up East Bank & near-downtown park greens if strict road/building checks trimmed counts
  const desiredTrees = light ? 140 : 260;
  const desiredShrubs = light ? 70 : 140;
  for (let i = 0; i < 400 && treeCount < desiredTrees; i += 1) {
    const r = -160 + rand() * 440;
    const o = -160 + rand() * 220;
    if (rand() < 0.36) {
      plantPine(r, o, 8.0, 11.5, { pad: 2.4, minGap: 4.5 });
    } else {
      plantBroadleaf(r, o, 7.4, 10.6, 0.96, 0.16, { pad: 2.4, minGap: 4.5 });
    }
  }
  for (let i = 0; i < 300 && shrubCount < desiredShrubs; i += 1) {
    const r = -150 + rand() * 420;
    const o = -120 + rand() * 180;
    plantBushOrGrass(r, o, 0.5, true, { pad: 1.2, minGap: 2.0 });
  }

  // =========================================================================
  // BUILD THE 2 MERGED MESHES (2 DRAW CALLS TOTAL!)
  // =========================================================================
  const atlas = buildFoliageAtlas(light);
  const sharedUniforms = {
    uSunlight: { value: new THREE.Color(1.02, 0.92, 0.75) },
    uAmbient: { value: new THREE.Color(0.44, 0.5, 0.6) },
    uSunDir: { value: SUN_DIR.clone() },
    uLamps: { value: 0 },
  };

  const barkGeo = buildBufferGeo(barkAcc, false);
  const barkMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    vertexShader: BARK_VERTEX,
    fragmentShader: BARK_FRAGMENT,
    vertexColors: true,
    side: THREE.FrontSide,
  });
  const barkMesh = new THREE.Mesh(barkGeo, barkMat);
  barkMesh.name = 'cityFoliageBark';

  const leafGeo = buildBufferGeo(leafAcc, true);
  const leafMat = new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
      uMap: { value: atlas },
    },
    vertexShader: LEAF_VERTEX,
    fragmentShader: LEAF_FRAGMENT,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  const leafMesh = new THREE.Mesh(leafGeo, leafMat);
  leafMesh.name = 'cityFoliageLeaves';

  group.name = 'cityFoliage';
  group.add(barkMesh, leafMesh);

  return {
    group,
    update(lamps: number, sunlight: THREE.Color, ambient: THREE.Color) {
      sharedUniforms.uLamps.value = lamps;
      sharedUniforms.uSunlight.value.copy(sunlight);
      sharedUniforms.uAmbient.value.copy(ambient);
    },
    dispose() {
      barkGeo.dispose();
      leafGeo.dispose();
      barkMat.dispose();
      leafMat.dispose();
      atlas.dispose();
    },
  };
}
