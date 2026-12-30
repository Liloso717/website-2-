/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

/**
 * Mike's floor, from his reference photo: glossy teal epoxy resin with deep
 * blue-black marbled swirls flowing like water, turquoise and pale aqua
 * highlights, and a high-gloss sheen. It runs through the whole house.
 *
 * The swirls are poured once into a canvas (seeded, so the same floor every
 * visit) and sampled in house metres, so the flow runs continuously from
 * room to room and pane to pane instead of tiling per slab. The museum gets
 * the same pour as tinted see-through glass. No mirror render pass — the
 * gloss is clearcoat and environment sheen only.
 */
const SIZE = 512;
/** How much floor one pour of the texture covers, in metres */
const SPAN = 8.5;

export interface MarbleFloors {
  /** The epoxy floor, house-wide */
  white: THREE.Material;
  /** The same epoxy (the entry hall used to be checked marble) */
  checked: THREE.Material;
  /** The same pour as see-through tinted glass, for the museum floor */
  glass: THREE.Material;
}

/** Seeded so the pour is identical on every load */
function seeded(seed: number) {
  let k = seed;
  return () => ((k = (k * 16807) % 2147483647) / 2147483647);
}

/**
 * One octave of periodic value noise as a SIZE×SIZE field. Few lattice cells
 * across x, more down y, so the flow streaks sideways like poured resin.
 * Periodic in both axes, so the texture wraps without a seam.
 */
function octave(next: () => number, cellsX: number, cellsY: number, into: Float32Array, weight: number) {
  const grid = new Float32Array(cellsX * cellsY);
  for (let i = 0; i < grid.length; i++) grid[i] = next();
  for (let y = 0; y < SIZE; y++) {
    const gy = (y / SIZE) * cellsY;
    const y0 = Math.floor(gy);
    const fy = gy - y0;
    const sy = fy * fy * (3 - 2 * fy);
    const row0 = (y0 % cellsY) * cellsX;
    const row1 = ((y0 + 1) % cellsY) * cellsX;
    for (let x = 0; x < SIZE; x++) {
      const gx = (x / SIZE) * cellsX;
      const x0 = Math.floor(gx);
      const fx = gx - x0;
      const sx = fx * fx * (3 - 2 * fx);
      const x1 = (x0 + 1) % cellsX;
      const top = grid[row0 + (x0 % cellsX)] * (1 - sx) + grid[row0 + x1] * sx;
      const bottom = grid[row1 + (x0 % cellsX)] * (1 - sx) + grid[row1 + x1] * sx;
      into[y * SIZE + x] += (top * (1 - sy) + bottom * sy) * weight;
    }
  }
}

function fbm(next: () => number, cellsX: number, cellsY: number, octaves: number) {
  const field = new Float32Array(SIZE * SIZE);
  let weight = 0.5;
  let total = 0;
  for (let i = 0; i < octaves; i++) {
    octave(next, cellsX * 2 ** i, cellsY * 2 ** i, field, weight);
    total += weight;
    weight *= 0.55;
  }
  for (let i = 0; i < field.length; i++) field[i] /= total;
  return field;
}

/** Bilinear sample of a field, wrapping round the edges */
function sample(field: Float32Array, x: number, y: number) {
  const px = ((x % SIZE) + SIZE) % SIZE;
  const py = ((y % SIZE) + SIZE) % SIZE;
  const x0 = Math.floor(px);
  const y0 = Math.floor(py);
  const fx = px - x0;
  const fy = py - y0;
  const x1 = (x0 + 1) % SIZE;
  const y1 = (y0 + 1) % SIZE;
  const top = field[y0 * SIZE + x0] * (1 - fx) + field[y0 * SIZE + x1] * fx;
  const bottom = field[y1 * SIZE + x0] * (1 - fx) + field[y1 * SIZE + x1] * fx;
  return top * (1 - fy) + bottom * fy;
}

/** The reference photo's palette, deep water to pale aqua */
const STOPS: [number, [number, number, number]][] = [
  [0, [3, 24, 34]],
  [0.22, [5, 58, 72]],
  [0.42, [8, 98, 110]],
  [0.6, [14, 140, 148]],
  [0.76, [30, 170, 168]],
  [0.9, [105, 203, 196]],
  [1, [190, 232, 222]],
];

function pourEpoxy(): THREE.CanvasTexture {
  const next = seeded(717);
  // Two warp fields bend the pour; the base and fine fields are the swirls
  const warpX = fbm(next, 2, 5, 5);
  const warpY = fbm(next, 2, 5, 5);
  const base = fbm(next, 2, 6, 5);
  const fine = fbm(next, 5, 14, 4);

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(SIZE, SIZE);
  const data = image.data;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      const flow = sample(base, x + (warpX[i] - 0.5) * 260, y + (warpY[i] - 0.5) * 150);
      const detail = sample(fine, x + (warpX[i] - 0.5) * 160, y + (warpY[i] - 0.5) * 90);
      const t = Math.min(1, Math.max(0, (flow - 0.5) * 1.5 + (detail - 0.5) * 0.55 + 0.48));
      // Wide soft dark veins where the flow folds, pale wisps on the crests
      const band = Math.abs(Math.sin((flow * 5.2 + detail * 1.4) * Math.PI));
      const vein = Math.pow(Math.min(1, Math.max(0, 1 - band * 1.15)), 1.6);
      const wisp = Math.min(1, Math.max(0, (band - 0.86) * 5)) * Math.min(1, Math.max(0, (t - 0.5) * 2));

      let stop = 0;
      while (stop < STOPS.length - 2 && t > STOPS[stop + 1][0]) stop++;
      const [at, from] = STOPS[stop];
      const [to, until] = STOPS[stop + 1];
      const f = Math.min(1, Math.max(0, (t - at) / (to - at)));
      const shade = 1 - vein * 0.5;
      const o = i * 4;
      for (let c = 0; c < 3; c++) {
        const poured = (from[c] * (1 - f) + until[c] * f) * shade;
        data[o + c] = poured * (1 - wisp * 0.45) + [210, 240, 234][c] * wisp * 0.45;
      }
      // For the museum glass: the dark veins hold more tint, the pale crests
      // let more of the studio below show through
      data[o + 3] = 150 + vein * 85 - wisp * 40;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  // Floors are nearly always seen at a slant, so keep the swirls sharp across the room, phone included
  texture.anisotropy = 8;
  return texture;
}

export function createMarbleFloors(): MarbleFloors {
  const picture = { value: pourEpoxy() };

  const lay = (glass: boolean) => {
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: glass ? 0.05 : 0.08,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.35,
      ...(glass
        ? { transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide }
        : {}),
    });
    mat.customProgramCacheKey = () => `epoxy-${glass}`;
    mat.onBeforeCompile = (shader: any) => {
      shader.uniforms.epoxy = picture;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vFloor;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFloor = (modelMatrix * vec4(transformed, 1.0)).xz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D epoxy;\nvarying vec2 vFloor;')
        .replace(
          '#include <map_fragment>',
          `
  {
    vec2 at = vFloor / ${SPAN.toFixed(2)};
    vec4 poured = textureGrad(epoxy, at, dFdx(at), dFdy(at));
    diffuseColor.rgb *= poured.rgb;
    ${glass ? 'diffuseColor.a *= poured.a;' : ''}
  }`
        );
    };
    return mat;
  };

  const white = lay(false);
  white.addEventListener('dispose', () => picture.value.dispose());
  return { white, checked: white, glass: lay(true) };
}
