/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { releaseCanvas } from '../dressup/utils/mobilePerf';
import { useRichGraphics } from './graphicsDetail';

/**
 * Mike's floor, from his reference photo: glossy teal epoxy resin with deep
 * blue-black marbled swirls flowing like water, turquoise and pale aqua
 * highlights, and a high-gloss sheen. It runs through the whole house.
 *
 * The swirls are poured once into a canvas (seeded, so the same floor every
 * visit) and sampled in house metres, so the flow runs continuously from
 * room to room and pane to pane instead of tiling per slab. No mirror
 * render pass — the gloss is clearcoat and environment sheen only.
 */
const getPourSize = () => 512;
/** How much floor one pour of the texture covers, in metres */
const SPAN = 11;

/**
 * Gamma-2 pre-decode: textures store sqrt(sRGB-decoded) bytes, so the shader
 * decode is one multiply (c*c) instead of pow(vec3) per sample per layer.
 * Round-trip error ≤0.65 LSB over all 256 values — same colour, cheaper pixel.
 * (Storing linear in 8-bit would crush the dark teal; hardware SRGB8 is the
 * brown-on-2012-Mac path; half-float filtering is an extension risk.)
 */
const GAMMA_LUT = (() => {
  const lut = new Uint8Array(256);
  for (let v = 0; v < 256; v++) {
    const c = v / 255;
    const lin = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    lut[v] = Math.round(255 * Math.sqrt(lin));
  }
  return lut;
})();
const gammaEncodeBytes = (data: Uint8Array | Uint8ClampedArray) => {
  for (let i = 0; i < data.length; i += 4) {
    data[i] = GAMMA_LUT[data[i]];
    data[i + 1] = GAMMA_LUT[data[i + 1]];
    data[i + 2] = GAMMA_LUT[data[i + 2]];
  }
};

export interface MarbleFloors {
  /** The epoxy floor, house-wide */
  white: THREE.Material;
  /** The same epoxy (the entry hall used to be checked marble) */
  checked: THREE.Material;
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
function octave(size: number, next: () => number, cellsX: number, cellsY: number, into: Float32Array, weight: number) {
  const grid = new Float32Array(cellsX * cellsY);
  for (let i = 0; i < grid.length; i++) grid[i] = next();
  for (let y = 0; y < size; y++) {
    const gy = (y / size) * cellsY;
    const y0 = Math.floor(gy);
    const fy = gy - y0;
    const sy = fy * fy * (3 - 2 * fy);
    const row0 = (y0 % cellsY) * cellsX;
    const row1 = ((y0 + 1) % cellsY) * cellsX;
    for (let x = 0; x < size; x++) {
      const gx = (x / size) * cellsX;
      const x0 = Math.floor(gx);
      const fx = gx - x0;
      const sx = fx * fx * (3 - 2 * fx);
      const x1 = (x0 + 1) % cellsX;
      const top = grid[row0 + (x0 % cellsX)] * (1 - sx) + grid[row0 + x1] * sx;
      const bottom = grid[row1 + (x0 % cellsX)] * (1 - sx) + grid[row1 + x1] * sx;
      into[y * size + x] += (top * (1 - sy) + bottom * sy) * weight;
    }
  }
}

function fbm(size: number, next: () => number, cellsX: number, cellsY: number, octaves: number) {
  const field = new Float32Array(size * size);
  let weight = 0.5;
  let total = 0;
  for (let i = 0; i < octaves; i++) {
    octave(size, next, cellsX * 2 ** i, cellsY * 2 ** i, field, weight);
    total += weight;
    weight *= 0.55;
  }
  for (let i = 0; i < field.length; i++) field[i] /= total;
  return field;
}

/** Bilinear sample of a field, wrapping round the edges */
function sample(size: number, field: Float32Array, x: number, y: number) {
  const px = ((x % size) + size) % size;
  const py = ((y % size) + size) % size;
  const x0 = Math.floor(px);
  const y0 = Math.floor(py);
  const fx = px - x0;
  const fy = py - y0;
  const x1 = (x0 + 1) % size;
  const y1 = (y0 + 1) % size;
  const top = field[y0 * size + x0] * (1 - fx) + field[y0 * size + x1] * fx;
  const bottom = field[y1 * size + x0] * (1 - fx) + field[y1 * size + x1] * fx;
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

function pourEpoxy(): THREE.DataTexture {
  const size = getPourSize();
  const scale = size / 512;
  const next = seeded(717);
  // Two warp fields bend the pour; the base and fine fields are the swirls
  const warpX = fbm(size, next, 2, 5, 5);
  const warpY = fbm(size, next, 2, 5, 5);
  const base = fbm(size, next, 2, 4, 4);
  const fine = fbm(size, next, 4, 9, 3);

  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const flow = sample(size, base, x + (warpX[i] - 0.5) * 260 * scale, y + (warpY[i] - 0.5) * 150 * scale);
      const detail = sample(size, fine, x + (warpX[i] - 0.5) * 160 * scale, y + (warpY[i] - 0.5) * 90 * scale);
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
      // Fully opaque on purpose. The tint for the see-through walls and
      // floors (dark veins hold more, pale crests let more through) is
      // derived from the pour's luminance in the shader instead of living
      // in this alpha channel: a canvas texture with alpha is stored
      // premultiplied, and on Mike's 2012 Mac the premultiplied mipmaps
      // muddied the teal toward brown at desktop distance, while phones
      // viewing close up stayed teal
      data[o + 3] = 255;
    }
  }
  gammaEncodeBytes(data);
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  // Match CanvasTexture orientation and mipmapped filtering without holding any 2D canvas IOSurface
  texture.flipY = true;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  // No hardware sRGB decode: old Intel Mac drivers (Mike's 2012 Mac) mishandle
  // SRGB8_ALPHA8 textures sampled with explicit gradients in a custom
  // shader and flip the teal epoxy brown, while phones render it correctly.
  // The shader decodes sRGB by hand instead (see DECODE below), which is the
  // exact same colour everywhere and never touches the buggy path
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Exact sRGB-to-linear decode, done by hand in the shader so the pour and
 * the tiger print never rely on the GPU's sRGB texture format — the path
 * that turns the floor brown on a 2012 Mac. Same result as hardware decode
 * on every phone, so the look Mike approved doesn't change.
 */
const DECODE = `
  vec3 epoxyDecode(vec3 c) {
    return c * c;
  }`;

/** The pour is made once per live scene and shared by the floors and the walls */
let sharedPour: THREE.DataTexture | undefined;
const pour = () => (sharedPour ??= pourEpoxy());


/**
 * Rich detail for the epoxy (skipped on Light Mode and old weak GPUs): the pour gets gentle relief, so the
 * swirls and the tiger stripes catch the light like resin with depth instead of a flat print. It uses the
 * colour already worked out plus screen-space derivatives, so no extra texture reads. Tiger colours stay.
 */
const RICH_RELIEF = /* glsl */ `
  {
    float reliefH = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    vec3 dpdx = dFdx(-vViewPosition);
    vec3 dpdy = dFdy(-vViewPosition);
    vec3 r1 = cross(dpdy, normal);
    vec3 r2 = cross(normal, dpdx);
    float det = dot(dpdx, r1);
    vec3 grad = sign(det) * (dFdx(reliefH) * r1 + dFdy(reliefH) * r2);
    normal = normalize(abs(det) * normal - grad * 0.9);
  }`;

export function createMarbleFloors(): MarbleFloors {
  const picture = { value: pour() };

  const lay = () => {
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.08,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.35,
    });
    mat.userData.noZoneGlow = true;
    const rich = useRichGraphics();
    mat.customProgramCacheKey = () => (rich ? 'epoxy-floor-rich' : 'epoxy-floor');
    mat.onBeforeCompile = (shader: any) => {
      shader.uniforms.epoxy = picture;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vFloor;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFloor = (modelMatrix * vec4(transformed, 1.0)).xz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform sampler2D epoxy;\nvarying vec2 vFloor;${DECODE}`)
        .replace(
          '#include <map_fragment>',
          `
  {
    vec2 at = vFloor / ${SPAN.toFixed(2)};
    // Implicit derivatives, not textureGrad: explicit-gradient sampling of
    // a mipmapped texture is another old-Intel-Mac wrong-colour path, and
    // nothing here needs it
    vec3 poured = epoxyDecode(texture(epoxy, at).rgb);
    ${rich ? 'poured = clamp((poured - vec3(0.10)) * 1.14 + vec3(0.10), 0.0, 1.0);' : ''}
    diffuseColor.rgb *= poured;
  }`
        );
      if (rich) shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + RICH_RELIEF);
    };
    return mat;
  };

  const white = lay();
  white.addEventListener('dispose', () => {
    if (sharedPour === picture.value) sharedPour = undefined;
    picture.value.dispose();
  });
  return { white, checked: white };
}

/** The W Club tiger stripe. It repeats without a seam; bump ?v= if it's ever redrawn */
const STRIPES = '/assets/villa/stripes.webp?v=1';
/** How big one repeat of the tiger print is on the wall, in metres — as it always was */
const STRIPE_REPEAT = { wide: 1.72, high: 1.815 };

let sharedWall: THREE.MeshPhysicalMaterial | undefined;
let sharedSolidFloor: THREE.MeshPhysicalMaterial | undefined;
let sharedSeeThroughFloor: THREE.MeshPhysicalMaterial | undefined;
let sharedRoofFloor: THREE.MeshPhysicalMaterial | undefined;
let sharedFloorBacking: THREE.MeshPhysicalMaterial | undefined;
let sharedLitBacking: THREE.MeshPhysicalMaterial | undefined;

/**
 * The opaque layer under a see-through floor: the same pour, sampled a few
 * metres over and poured darker, so it never lines up with the sheet above
 * it. That offset is what makes the sheet read as glassy epoxy with depth
 * instead of a solid print — over an aligned backing the two patterns
 * cancel out and the floor looks opaque no matter how clear the sheet is.
 * It sits a few centimetres under the sheet (never flush, so no z-fight
 * at phone grazing angles) and writes depth like any solid floor.
 */
export function createEpoxyFloorBacking(lit = false): THREE.MeshPhysicalMaterial {
  // Lit: as bright as looking through the museum floor into the studio
  const made = lit ? sharedLitBacking : sharedFloorBacking;
  if (made) return made;
  const picture = { value: pour() };
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.18,
    metalness: 0,
    clearcoat: 0.6,
    clearcoatRoughness: 0.12,
    envMapIntensity: 0.9,
    emissive: lit ? 0x0a3a40 : 0x000000,
    emissiveIntensity: 0.6,
  });
  mat.addEventListener('dispose', () => {
    if (sharedFloorBacking === mat) sharedFloorBacking = undefined;
    if (sharedLitBacking === mat) sharedLitBacking = undefined;
    if (sharedPour === picture.value) {
      sharedPour = undefined;
      picture.value.dispose();
    }
  });
  mat.userData.noZoneGlow = true;
  mat.customProgramCacheKey = () => (lit ? 'epoxy-floor-backing-lit' : 'epoxy-floor-backing');
  mat.onBeforeCompile = (shader: any) => {
    shader.uniforms.epoxy = picture;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFloor;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFloor = (modelMatrix * vec4(transformed, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform sampler2D epoxy;\nvarying vec2 vFloor;${DECODE}`)
      .replace(
        '#include <map_fragment>',
        `
  {
    vec2 at = (vFloor + vec2(3.17, 1.93)) / ${SPAN.toFixed(2)};
    vec3 poured = epoxyDecode(texture(epoxy, at).rgb);
    diffuseColor.rgb *= poured * ${lit ? '1.0' : '0.62'};
  }`
      );
  };
  if (lit) sharedLitBacking = mat;
  else sharedFloorBacking = mat;
  return mat;
}

/**
 * The walls, in the museum floor's pattern: the same see-through teal epoxy
 * pour, with the tiger print kept over it in its own colour. The dark stripes
 * stay near-solid so the print reads clearly; the epoxy field between them is
 * tinted glass, so rooms and light show through somewhat. One shared material
 * for every interior wall — one pass, no extra render targets, and the pour
 * and stripes are sampled in house metres so the flow runs continuously
 * wall to wall instead of tiling per panel.
 *
 * The solid version is the same design fully opaque, for the garage floor:
 * no transparency, so no sorting artifacts, just glossy tiger print epoxy.
 * The showroom went solid once because its see-through sheet glitched, but
 * that was the sheet's construction — a transparent box flush over its
 * backing, so its own bottom face blended through the top and the two
 * surfaces z-fought at grazing angles. See-through floors are now single
 * top-face planes a few centimetres over an offset backing, drawn at
 * renderOrder 1 (after opaque, before glass and water), depthWrite off —
 * nothing left to flicker or sort wrong.
 *
 * Floors get a stronger print than walls. The print's stripes are dark teal
 * and the pour is teal with dark teal veins, so at floor slant on a phone
 * the stripes camouflaged into the swirls and Mike reported the garage
 * print missing. On floors the stripes are printed near-black, the mask is
 * widened, and the repeat is tighter, so the tiger reads at a glance. The
 * see-through floor version (Biggs's room, closet, the museum glass
 * floor, the pool floor and the lazy river bed) keeps the wall design's tinted-glass field — over a solid backing
 * in the room and closet, and see-through to the studio in the museum.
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

/**
 * The whole rooftop floor: same pour, same tiger print, same house-metre
 * sampling as every other floor (pattern consistent, no seam), but clearer
 * — Mike wants the whole floor see-through down into Biggs's room and the
 * room, not just a few sections. Field alpha roughly half the floor's, so
 * even through the top+under sheet pair the room reads clearly; the tiger
 * stripes stay near-solid so the print never washes out.
 */
export function createEpoxyTigerRoofFloor(): THREE.MeshPhysicalMaterial {
  return (sharedRoofFloor ??= makeEpoxyTiger(false, true, true));
}

let sharedStripesUniform: { value: THREE.Texture } | undefined;
let sharedStripesBlankCanvas: HTMLCanvasElement | undefined;
let sharedStripesLoading = false;
let sharedStripesRefs = 0;

function acquireStripesUniform(): { value: THREE.Texture } {
  sharedStripesRefs += 1;
  if (!sharedStripesUniform) {
    const blank = document.createElement('canvas');
    blank.width = blank.height = 1;
    const blankCtx = blank.getContext('2d')!;
    blankCtx.fillStyle = '#2ea7af'; // gamma-2 encoded #33afb7 (see GAMMA_LUT)
    blankCtx.fillRect(0, 0, 1, 1);
    sharedStripesBlankCanvas = blank;
    const blankTex = new THREE.CanvasTexture(blank);
    blankTex.colorSpace = THREE.NoColorSpace;
    sharedStripesUniform = { value: blankTex };
  }
  if (!sharedStripesLoading && sharedStripesUniform.value.image === sharedStripesBlankCanvas) {
    sharedStripesLoading = true;
    const targetUniform = sharedStripesUniform;
    new THREE.TextureLoader().load(
      STRIPES,
      (tex: THREE.Texture) => {
        sharedStripesLoading = false;
        if (sharedStripesRefs <= 0 || sharedStripesUniform !== targetUniform) {
          tex.dispose();
          return;
        }
        // Gamma-2 pre-decode like the pour (see GAMMA_LUT): one LUT pass at
        // load, then the shader decode is c*c instead of pow per pixel.
        const img = tex.image as { width: number; height: number };
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
        ctx.drawImage(img as CanvasImageSource, 0, 0);
        const pixels = ctx.getImageData(0, 0, img.width, img.height);
        gammaEncodeBytes(pixels.data);
        const decoded = new THREE.DataTexture(
          new Uint8Array(pixels.data),
          img.width,
          img.height,
          THREE.RGBAFormat,
          THREE.UnsignedByteType
        );
        decoded.flipY = true;
        decoded.generateMipmaps = true;
        decoded.minFilter = THREE.LinearMipmapLinearFilter;
        decoded.magFilter = THREE.LinearFilter;
        decoded.colorSpace = THREE.NoColorSpace;
        decoded.wrapS = decoded.wrapT = THREE.RepeatWrapping;
        decoded.anisotropy = 8;
        decoded.needsUpdate = true;
        releaseCanvas(canvas);
        tex.dispose();
        const prev = targetUniform.value;
        targetUniform.value = decoded;
        prev.dispose();
        if (sharedStripesBlankCanvas) {
          releaseCanvas(sharedStripesBlankCanvas);
          sharedStripesBlankCanvas = undefined;
        }
      },
      undefined,
      () => {
        sharedStripesLoading = false;
      }
    );
  }
  return sharedStripesUniform;
}

function releaseStripesUniform() {
  sharedStripesRefs = Math.max(0, sharedStripesRefs - 1);
  if (sharedStripesRefs === 0 && sharedStripesUniform) {
    sharedStripesUniform.value.dispose();
    sharedStripesUniform = undefined;
    sharedStripesLoading = false;
    if (sharedStripesBlankCanvas) {
      releaseCanvas(sharedStripesBlankCanvas);
      sharedStripesBlankCanvas = undefined;
    }
  }
}

function makeEpoxyTiger(solid: boolean, strongPrint: boolean, clearer = false): THREE.MeshPhysicalMaterial {
  const epoxy = { value: pour() };
  const stripes = acquireStripesUniform();

  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.08,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    envMapIntensity: clearer ? 1.0 : 1.25,
    emissive: 0x062a30,
    emissiveIntensity: clearer ? 0.18 : 0.45,
    // Solid floors: fully opaque, writes depth, nothing to sort or glitch.
    // See-through walls must not hide each other or what's behind them;
    // depth testing still keeps art and TVs hung on them in front
    transparent: !solid,
    opacity: 1,
    depthWrite: solid,
  });
  let disposedOnce = false;
  mat.addEventListener('dispose', () => {
    if (disposedOnce) return;
    disposedOnce = true;
    if (sharedWall === mat) sharedWall = undefined;
    if (sharedSolidFloor === mat) sharedSolidFloor = undefined;
    if (sharedSeeThroughFloor === mat) sharedSeeThroughFloor = undefined;
    if (sharedRoofFloor === mat) sharedRoofFloor = undefined;
    if (sharedPour === epoxy.value && !sharedWall && !sharedSolidFloor && !sharedSeeThroughFloor && !sharedRoofFloor && !sharedFloorBacking && !sharedLitBacking) {
      sharedPour = undefined;
      epoxy.value.dispose();
    }
    releaseStripesUniform();
  });
  mat.userData.noZoneGlow = true;
  const rich = useRichGraphics();
  mat.customProgramCacheKey = () =>
    (solid ? 'solid-tiger-epoxy-floor' : clearer ? 'epoxy-tiger-roof-floor' : strongPrint ? 'epoxy-tiger-floor' : 'epoxy-tiger-wall') +
    (rich ? '-rich' : '');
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
        `#include <common>\nuniform sampler2D epoxy;\nuniform sampler2D stripes;\nvarying vec3 vWallAt;\nvarying vec3 vWallFacing;${DECODE}`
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
    vec3 poured = epoxyDecode(texture(epoxy, at / ${SPAN.toFixed(2)}).rgb);
    vec2 printAt = vec2(at.x / ${(strongPrint ? 1.28 : STRIPE_REPEAT.wide).toFixed(3)}, at.y / ${(strongPrint ? 1.35 : STRIPE_REPEAT.high).toFixed(3)});
    vec3 print = epoxyDecode(texture(stripes, printAt).rgb);
    // The print is dark stripes on teal: the dark part is the tiger, kept in
    // its own colour and near-solid; the teal field gives way to the pour.
    // On floors the stripes go near-black with a wider mask (see above), or
    // dark-teal-on-teal vanishes into the swirls
    float tiger = 1.0 - smoothstep(${strongPrint ? '0.15, 0.30' : '0.13, 0.24'}, dot(print, vec3(0.2126, 0.7152, 0.0722)));
    diffuseColor.rgb = mix(poured${strongPrint ? ' * 1.06' : ''}, print${strongPrint ? ' * 0.30' : ''}, tiger);

    ${
      solid
        ? ''
        : `// Tint from the pour itself: dark veins hold more, pale crests let
    // more through — the same balance the old alpha channel carried,
    // without an alpha channel for old drivers to premultiply into mud
    float tint = clamp(0.95 - dot(poured, vec3(0.2126, 0.7152, 0.0722)) * 1.1, 0.42, 0.92);
    // Floors run clearer than walls: Mike asked for the see-through look
    // on the showroom, his room, the pool floor and the patio, and at wall
    // strength over a backing they still read as solid. The tiger stays
    // near-solid either way, so the print never washes out
    diffuseColor.a *= mix(mix(${clearer ? '0.06, 0.22' : strongPrint ? '0.16, 0.46' : '0.30, 0.68'}, tint), ${clearer ? '0.88' : '0.97'}, tiger);`
    }
  }`
      );
    if (rich) shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + RICH_RELIEF);
  };
  return mat;
}
