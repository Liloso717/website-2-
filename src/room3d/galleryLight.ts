/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { DEEPER } from './houseSize';

/**
 * The museum is kept dark, with a spotlight on every picture and screen. The house's own lights reach
 * everywhere, so the room is darkened in the paint itself: whatever is inside it loses most of the
 * daylight and gets the spotlights instead. That costs a phone far less than a dozen real lamps would.
 */
export interface GalleryLamp {
  /** Where the lamp hangs, and the spot it's aimed at */
  from: [number, number, number];
  to: [number, number, number];
  /** Half the width of its beam, in radians */
  spread: number;
  power: number;
  wall: 'back' | 'art' | 'side' | 'front';
}

const LAMP_Y = 6.36;
/** Where the big pictures hang along the new half of the museum's side wall */
export const FRONT_PICTURES_Z = [0.62, 1.6, 2.58];
/** The two left on that side wall, recentered either side of the middle slot */
export const SIDE_PICTURES_Z = [1.11, 2.09];
const back = (x: number, y: number, spread: number, power: number, fromX = x): GalleryLamp => ({
  from: [fromX, LAMP_Y, -2.4],
  to: [x, y, -3.61],
  spread,
  power,
  wall: 'back',
});

export const GALLERY_LAMPS: GalleryLamp[] = [
  // Photos
  back(-6.14, 5.2, 0.3, 1),
  back(-5.08, 5.3, 0.4, 1.15),
  back(-4.02, 5.2, 0.3, 1),
  // Videos
  back(-2.97, 5.2, 0.3, 1.3),
  back(-2.12, 5.3, 0.4, 1.5),
  back(-1.27, 5.2, 0.3, 1.3),
  // Biggs Art Gallery
  ...[-2.6, -1.42, -0.24].map(
    (z): GalleryLamp => ({ from: [-5.3, LAMP_Y, z], to: [-6.665, 5.3, z], spread: 0.46, power: 1.05, wall: 'art' })
  ),
  // Videos on the side wall
  ...[
    [-2.05, -2.38],
    [-1.5, -1.6],
    [-0.82, -0.82],
  ].map(
    ([fromZ, z]): GalleryLamp => ({ from: [-1.95, LAMP_Y, fromZ], to: [-0.85, 5.2, z], spread: 0.32, power: 1.3, wall: 'side' })
  ),
  // Big pictures along the new half
  ...SIDE_PICTURES_Z.map((z): GalleryLamp => ({ from: [-2.15, LAMP_Y, z], to: [-0.85, 5.1, z], spread: 0.37, power: 1.55, wall: 'front' })),
  // The freestanding lookbook wall: three lamps on the side facing the side-wall
  // pictures, two on the glass side where the pair hangs recentered
  ...FRONT_PICTURES_Z.map(
    (z): GalleryLamp => ({ from: [-1.55, LAMP_Y, z], to: [-2.09, 5.1, z], spread: 0.37, power: 1.55, wall: 'front' })
  ),
  ...SIDE_PICTURES_Z.map(
    (z): GalleryLamp => ({ from: [-2.75, LAMP_Y, z], to: [-2.21, 5.1, z], spread: 0.37, power: 1.55, wall: 'front' })
  ),
];

const glsl = (n: number) => n.toFixed(4);
const vec = (v: THREE.Vector3) => `vec3(${glsl(v.x)}, ${glsl(v.y)}, ${glsl(v.z)})`;
const lampCode = (wall: GalleryLamp['wall']) =>
  GALLERY_LAMPS.filter((lamp) => lamp.wall === wall)
    .map(({ from, to, spread, power }) => {
      const at = new THREE.Vector3(...from);
      const aim = new THREE.Vector3(...to).sub(at).normalize();
      return `    lit += galleryLamp(at, facing, ${vec(at)}, ${vec(aim)}, ${glsl(Math.cos(spread))}, ${glsl(Math.cos(spread * 0.2))}) * ${glsl(power)};`;
    })
    .join('\n');

const FUNCTIONS = `
float galleryLamp(vec3 at, vec3 facing, vec3 from, vec3 aim, float edge, float core) {
  vec3 toLamp = from - at;
  float away = length(toLamp);
  toLamp /= away;
  float cone = smoothstep(edge, core, dot(-toLamp, aim));
  return cone * (0.25 + 0.75 * max(0.0, dot(facing, toLamp))) * 5.2 / (0.4 + away * away * away * 0.8);
}
`;

const lighting = (daylight: number) => `
  {
    // Where this is in the house
    vec3 at = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz;
    float room = smoothstep(-0.55, -0.82, at.x) * step(-6.75, at.x) * step(3.52, at.y) * step(at.y, 6.62)
      * (1.0 - smoothstep(at.x < -3.47 ? 0.92 : ${glsl(DEEPER - 0.36)}, at.x < -3.47 ? 1.02 : ${glsl(DEEPER - 0.26)}, at.z));
    if (room > 0.0) {
      vec3 facing = inverseTransformDirection(normal, viewMatrix);
      float lit = 0.0;
      if (at.z < -1.6) {
${lampCode('back')}
      }
      if (at.x < -5.0) {
${lampCode('art')}
      }
      if (at.x > -2.3) {
${lampCode('side')}
      }
      if (at.x > -2.6 && at.z > 0.0) {
${lampCode('front')}
      }
      vec3 spotlit = outgoingLight * ${glsl(daylight)} + diffuseColor.rgb * vec3(1.0, 0.86, 0.66) * lit;
      outgoingLight = mix(outgoingLight, spotlit, room);
    }
  }
`;

const WALLS = 0.135;
/** Biggs keeps more of the daylight, so he doesn't turn into a shadow in there */
export const PERSON_IN_GALLERY = 0.38;

/** Makes a material go dark in the museum and catch its spotlights. It looks the same anywhere else. */
export function lightForGallery(material: THREE.Material, daylight = WALLS): void {
  const lit = material as THREE.MeshStandardMaterial;
  if (!lit.isMeshStandardMaterial || lit.userData.galleryLit) return;
  lit.userData.galleryLit = true;
  const before = lit.onBeforeCompile;
  const key = lit.customProgramCacheKey;
  const hadKey = Object.prototype.hasOwnProperty.call(lit, 'customProgramCacheKey');
  lit.onBeforeCompile = (shader: any, renderer: any) => {
    before?.call(lit, shader, renderer);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FUNCTIONS}`)
      .replace('#include <opaque_fragment>', `${lighting(daylight)}\n#include <opaque_fragment>`);
  };
  lit.customProgramCacheKey = () => `${hadKey ? key.call(lit) : ''}gallery-${daylight}`;
  lit.needsUpdate = true;
}

/** The same for everything in `root` */
export function lightAllForGallery(root: THREE.Object3D, daylight?: number): void {
  root.traverse((o: any) => {
    if (!o.isMesh) return;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach((mat: THREE.Material) => lightForGallery(mat, daylight));
  });
}
