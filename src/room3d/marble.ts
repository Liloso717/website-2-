/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

/** White marble with grey and gold veins. It repeats without a seam; bump ?v= if it's ever remade */
const MARBLE = '/assets/villa/marble.webp?v=1';
/** How much floor one repeat of it covers, in metres */
const REPEAT = 2.6;

export interface MarbleFloors {
  /** Big white slabs */
  white: THREE.Material;
  /** Small ones, every other one in the club's dark teal */
  checked: THREE.Material;
}

/**
 * Polished marble, laid in slabs measured in the house's own metres. Each slab is cut from a different part of the
 * stone, with the veins running the same way across the room.
 */
export function createMarbleFloors(): MarbleFloors {
  const picture: { value: THREE.Texture | null } = { value: null };
  const blank = new THREE.DataTexture(new Uint8Array([236, 235, 232, 255]), 1, 1);
  blank.needsUpdate = true;
  picture.value = blank;

  const lay = (slab: number, checked: boolean) => {
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.16,
      metalness: 0,
      clearcoat: 0.6,
      clearcoatRoughness: 0.08,
    });
    mat.customProgramCacheKey = () => `marble-${slab}-${checked}`;
    mat.onBeforeCompile = (shader: any) => {
      shader.uniforms.marble = picture;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vFloor;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFloor = (modelMatrix * vec4(transformed, 1.0)).xz;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
uniform sampler2D marble;
varying vec2 vFloor;
float slabHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }`
        )
        .replace(
          '#include <map_fragment>',
          `
  {
    const float SLAB = ${slab.toFixed(3)};
    vec2 which = floor(vFloor / SLAB);
    // Half of them turned right round, and all of them from somewhere else in the stone
    float turn = slabHash(which + 11.0) < 0.5 ? 1.0 : -1.0;
    vec2 stoneAt = vFloor * turn / ${REPEAT.toFixed(2)};
    vec2 across = dFdx(vFloor) * turn / ${REPEAT.toFixed(2)};
    vec2 along = dFdy(vFloor) * turn / ${REPEAT.toFixed(2)};
    vec3 stone = textureGrad(marble, stoneAt + vec2(slabHash(which), slabHash(which + 5.0)), across, along).rgb;
    float vein = 1.0 - dot(stone, vec3(0.3, 0.59, 0.11));
    // The house is bright, so the stone's a shade darker than it looks and its veins a good deal deeper
    stone = pow(stone, vec3(2.1)) * (0.6 + 0.05 * slabHash(which + 2.0));
    ${
      checked
        ? `if (mod(which.x + which.y, 2.0) > 0.5)
      stone = mix(vec3(0.004, 0.036, 0.042), vec3(0.34, 0.42, 0.36), smoothstep(0.2, 0.95, vein) * 0.8);`
        : ''
    }
    // A hairline between them, no thinner than the screen can show and gone from far off
    vec2 edge = (0.5 - abs(fract(vFloor / SLAB) - 0.5)) * SLAB;
    vec2 seen = max(fwidth(vFloor), vec2(1e-5));
    vec2 line = (1.0 - smoothstep(vec2(0.0), max(vec2(0.0022), seen), edge)) * clamp(0.0044 / seen, 0.0, 1.0);
    diffuseColor.rgb *= stone * (1.0 - 0.42 * max(line.x, line.y));
  }`
        );
    };
    return mat;
  };

  new THREE.TextureLoader().load(
    MARBLE,
    (tex: THREE.Texture) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      // Floors are nearly always seen at a slant, so keep the veins sharp across the room, phone included
      tex.anisotropy = 8;
      picture.value = tex;
      blank.dispose();
    },
    undefined,
    () => undefined
  );
  const white = lay(1.5, false);
  white.addEventListener('dispose', () => picture.value?.dispose());
  return { white, checked: lay(0.5, true) };
}
