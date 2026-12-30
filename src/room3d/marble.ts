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
const SPAN = 11;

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
  [0, [2, 32, 48]],
  [0.2, [4, 78, 96]],
  [0.4, [6, 128, 140]],
  [0.58, [10, 168, 172]],
  [0.74, [22, 196, 192]],
  [0.89, [96, 220, 208]],
  [1, [196, 242, 232]],
];

function pourEpoxy(): THREE.CanvasTexture {
  const next = seeded(717);
  // Two warp fields bend the pour; the base and fine fields are the swirls
  const warpX = fbm(next, 2, 5, 5);
  const warpY = fbm(next, 2, 5, 5);
  const base = fbm(next, 2, 4, 4);
  const fine = fbm(next, 4, 9, 3);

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
      const t = Math.min(1, Math.max(0, (flow - 0.5) * 1.5 + (detail - 0.5) * 0.3 + 0.48));
      // Wide soft dark veins where the flow folds, pale wisps on the crests
      const band = Math.abs(Math.sin((flow * 3.4 + detail * 0.8) * Math.PI));
      const vein = Math.pow(Math.min(1, Math.max(0, 1 - band * 1.15)), 1.6);
      const wisp = Math.min(1, Math.max(0, (band - 0.86) * 5)) * Math.min(1, Math.max(0, (t - 0.5) * 2));

      let stop = 0;
      while (stop < STOPS.length - 2 && t > STOPS[stop + 1][0]) stop++;
      const [at, from] = STOPS[stop];
      const [to, until] = STOPS[stop + 1];
      const f = Math.min(1, Math.max(0, (t - at) / (to - at)));
      const shade = 1 - vein * 0.38;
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

/** The pour is made once and shared by the floors and the walls */
let sharedPour: THREE.CanvasTexture | undefined;
const pour = () => (sharedPour ??= pourEpoxy());

export function createMarbleFloors(): MarbleFloors {
  const picture = { value: pour() };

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

/** The W Club tiger stripe. It repeats without a seam; bump ?v= if it's ever redrawn */
const STRIPES = '/assets/villa/stripes.webp?v=1';
/** How big one repeat of the tiger print is on the wall, in metres — as it always was */
const STRIPE_REPEAT = { wide: 1.72, high: 1.815 };

let sharedWall: THREE.MeshPhysicalMaterial | undefined;
let sharedSolidFloor: THREE.MeshPhysicalMaterial | undefined;
let sharedSeeThroughFloor: THREE.MeshPhysicalMaterial | undefined;

/**
 * The walls, in the museum floor's pattern: the same see-through teal epoxy
 * pour, with the tiger print kept over it in its own colour. The dark stripes
 * stay near-solid so the print reads clearly; the epoxy field between them is
 * tinted glass, so rooms and light show through somewhat. One shared material
 * for every interior wall — one pass, no extra render targets, and the pour
 * and stripes are sampled in house metres so the flow runs continuously
 * wall to wall instead of tiling per panel.
 *
 * The solid version is the same design fully opaque, for floors where the
 * see-through version glitched on Mike's phone (showroom, garage): no
 * transparency, so no sorting artifacts, just glossy tiger print epoxy.
 *
 * Floors get a stronger print than walls. The print's stripes are dark teal
 * and the pour is teal with dark teal veins, so at floor slant on a phone
 * the stripes camouflaged into the swirls and Mike reported the garage
 * print missing. On floors the stripes are printed near-black, the mask is
 * widened, and the repeat is tighter, so the tiger reads at a glance. The
 * see-through floor version (Biggs's room and closet) keeps the wall
 * design's tinted-glass field over its solid backing.
 */
export function createEpoxyTigerWall(): THREE.MeshPhysicalMaterial {
  return (sharedWall ??= makeEpoxyTiger(false, false));
}

export function createSolidTigerEpoxyFloor(): THREE.MeshPhysicalMaterial {
  return (sharedSolidFloor ??= makeEpoxyTiger(true, true));
}

export function createEpoxyTigerFloor(): THREE.MeshPhysicalMaterial {
  return (sharedSeeThroughFloor ??= makeEpoxyTiger(false, true));
}

function makeEpoxyTiger(solid: boolean, strongPrint: boolean): THREE.MeshPhysicalMaterial {
  const epoxy = { value: pour() };
  // Plain tiger-teal until the print's here, so the wall is epoxy-only for a beat
  const blank = document.createElement('canvas');
  blank.width = blank.height = 1;
  const blankCtx = blank.getContext('2d')!;
  blankCtx.fillStyle = '#33afb7';
  blankCtx.fillRect(0, 0, 1, 1);
  const stripes: { value: THREE.Texture } = { value: new THREE.CanvasTexture(blank) };
  new THREE.TextureLoader().load(
    STRIPES,
    (tex: THREE.Texture) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      // The long walls are mostly seen at a slant, so keep the stripes sharp down their length, phone included
      tex.anisotropy = 8;
      stripes.value = tex;
    },
    undefined,
    () => undefined
  );

  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.08,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.25,
    emissive: 0x062a30,
    emissiveIntensity: 0.45,
    // Solid floors: fully opaque, writes depth, nothing to sort or glitch.
    // See-through walls must not hide each other or what's behind them;
    // depth testing still keeps art and TVs hung on them in front
    transparent: !solid,
    opacity: 1,
    depthWrite: solid,
  });
  mat.customProgramCacheKey = () =>
    solid ? 'solid-tiger-epoxy-floor' : strongPrint ? 'epoxy-tiger-floor' : 'epoxy-tiger-wall';
  mat.onBeforeCompile = (shader: any) => {
    shader.uniforms.epoxy = epoxy;
    shader.uniforms.stripes = stripes;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWallAt;\nvarying vec3 vWallFacing;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n  vWallAt = (modelMatrix * vec4(transformed, 1.0)).xyz;\n  vWallFacing = mat3(modelMatrix) * normal;'
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D epoxy;\nuniform sampler2D stripes;\nvarying vec3 vWallAt;\nvarying vec3 vWallFacing;'
      )
      .replace(
        '#include <map_fragment>',
        `
  {
    vec3 facing = normalize(vWallFacing);
    // Along the wall as you look at it, whichever way it faces, in metres;
    // flat surfaces (the pool deck, the patio) are poured in plan, like a floor
    float along = abs(facing.x) > abs(facing.z) ? -sign(facing.x) * vWallAt.z : sign(facing.z) * vWallAt.x;
    vec2 at = abs(facing.y) > 0.7 ? vWallAt.xz : vec2(along, vWallAt.y);
    vec4 poured = textureGrad(epoxy, at / ${SPAN.toFixed(2)}, dFdx(at / ${SPAN.toFixed(2)}), dFdy(at / ${SPAN.toFixed(2)}));
    vec2 printAt = vec2(at.x / ${(strongPrint ? 1.28 : STRIPE_REPEAT.wide).toFixed(3)}, at.y / ${(strongPrint ? 1.35 : STRIPE_REPEAT.high).toFixed(3)});
    vec4 print = textureGrad(stripes, printAt, dFdx(printAt), dFdy(printAt));
    // The print is dark stripes on teal: the dark part is the tiger, kept in
    // its own colour and near-solid; the teal field gives way to the pour.
    // On floors the stripes go near-black with a wider mask (see above), or
    // dark-teal-on-teal vanishes into the swirls
    float tiger = 1.0 - smoothstep(${strongPrint ? '0.15, 0.30' : '0.13, 0.24'}, dot(print.rgb, vec3(0.2126, 0.7152, 0.0722)));
    diffuseColor.rgb = mix(poured.rgb${strongPrint ? ' * 1.06' : ''}, print.rgb${strongPrint ? ' * 0.30' : ''}, tiger);
    ${solid ? '' : 'diffuseColor.a *= mix(mix(0.30, 0.68, poured.a), 0.97, tiger);'}
  }`
      );
  };
  return mat;
}
