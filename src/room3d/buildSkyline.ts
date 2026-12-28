/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { seeded } from '../squads/shapes';

export interface SkylineHandle {
  group: THREE.Group;
  /** The sky overhead, and at the edge of the world, which the city fades into. The darker it is, the more windows are lit */
  setSky: (top: THREE.Color, horizon: THREE.Color) => void;
}

/** How far down the streets are. The house is the penthouse on top of a tower */
const STREET = -62;
/** One city block to the next, middle to middle */
const BLOCK = 27;
const EDGE = 430;
/** The tower under the house and the yard: x0, x1, z0, z1 */
const TOWER = [-12.4, 9.2, -31.5, 12.6];

const VERTEX = /* glsl */ `
varying vec3 vAt;
varying vec3 vFace;
varying vec3 vTone;
varying float vSeed;
void main() {
  vec4 at = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vAt = at.xyz;
  vFace = normal;
  vTone = instanceColor;
  vSeed = fract(instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.071);
  gl_Position = projectionMatrix * viewMatrix * at;
}`;

const CITY = /* glsl */ `
uniform vec3 horizon;
uniform float night;
varying vec3 vAt;
varying vec3 vFace;
varying vec3 vTone;
varying float vSeed;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
vec3 faded(vec3 color) {
  float far = distance(vAt, cameraPosition);
  return mix(color, horizon, 1.0 - exp(-pow(far / 235.0, 1.5)));
}
void main() {
  vec3 color = vTone;
  float side = abs(vFace.y) < 0.5 ? 1.0 : 0.0;
  // Sun on the fronts, less on the sides
  float sun = side > 0.5 ? (abs(vFace.z) > 0.5 ? 0.92 : 0.7) : 1.04;
  vec3 wall = color * mix(sun, 0.13, night);
  if (side > 0.5) {
    vec2 at = vec2(abs(vFace.x) > 0.5 ? vAt.z : vAt.x, vAt.y - ${STREET.toFixed(1)}) / vec2(2.1 + vSeed, 3.3);
    vec2 spot = fract(at);
    // Too small to make out from far off, so it's just their average
    float blur = clamp(max(fwidth(at.x), fwidth(at.y)) * 1.7, 0.0, 1.0);
    vec2 soft = fwidth(at) * 0.8;
    float pane = smoothstep(0.16 - soft.x, 0.16 + soft.x, spot.x) * (1.0 - smoothstep(0.84 - soft.x, 0.84 + soft.x, spot.x))
               * smoothstep(0.24 - soft.y, 0.24 + soft.y, spot.y) * (1.0 - smoothstep(0.82 - soft.y, 0.82 + soft.y, spot.y));
    pane = mix(pane, 0.4, blur);
    float lamp = step(0.56, hash(floor(at) + vSeed * 91.0));
    lamp = mix(lamp, 0.42, blur);
    vec3 glassDay = mix(color * 0.42, horizon * 0.66, 0.42);
    vec3 glassNight = mix(vec3(0.012, 0.018, 0.03), vec3(1.0, 0.72, 0.36) * (0.55 + 0.5 * hash(floor(at.yx) + 3.0)), lamp);
    wall = mix(wall, mix(glassDay * sun, glassNight, night), pane * 0.94);
  }
  gl_FragColor = vec4(faded(wall), 1.0);
  #include <colorspace_fragment>
}`;

const GROUND_VERTEX = /* glsl */ `
varying vec3 vAt;
void main() {
  vec4 at = modelMatrix * vec4(position, 1.0);
  vAt = at.xyz;
  gl_Position = projectionMatrix * viewMatrix * at;
}`;

const GROUND = /* glsl */ `
uniform vec3 horizon;
uniform float night;
varying vec3 vAt;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float soft(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec2 block = vAt.xz / ${BLOCK.toFixed(1)} + 0.5;
  vec2 to = 0.5 - abs(fract(block) - 0.5);
  float street = 1.0 - smoothstep(0.1, 0.13, min(to.x, to.y));
  float trees = smoothstep(0.42, 0.62, soft(vAt.xz * 0.16) * 0.65 + soft(vAt.xz * 0.5) * 0.35);
  vec3 lot = mix(vec3(0.42, 0.41, 0.37), vec3(0.13, 0.25, 0.1), trees);
  vec3 color = mix(lot, vec3(0.3, 0.31, 0.33), street);
  float lamps = street * step(0.8, hash(floor(vAt.xz / 3.2)));
  color = mix(color, color * 0.07 + vec3(1.0, 0.62, 0.24) * lamps * 0.7, night);
  float far = distance(vAt, cameraPosition);
  gl_FragColor = vec4(mix(color, horizon, 1.0 - exp(-pow(far / 235.0, 1.5))), 1.0);
  #include <colorspace_fragment>
}`;

const SKY = /* glsl */ `
uniform vec3 horizon;
uniform vec3 top;
varying vec3 vAt;
void main() {
  float up = normalize(vAt - cameraPosition).y;
  gl_FragColor = vec4(mix(horizon, top, pow(smoothstep(-0.01, 0.62, up), 0.75)), 1.0);
  #include <colorspace_fragment>
}`;

const WALLS = [0x9fb4c4, 0xc9bfae, 0xb4785c, 0xe2ddd2, 0x7f93a5, 0xa8a39a, 0x8c6a56, 0xd3cbbd];

/**
 * The city all round, a long way down, for looking out over from the roof or through any window. It's only there up
 * close, in his views; from outside the house stands on its own.
 */
export function buildSkyline(): SkylineHandle {
  const group = new THREE.Group();
  const rand = seeded(615);
  const uniforms = { horizon: { value: new THREE.Color(0xe6eff8) }, top: { value: new THREE.Color(0xa9c9eb) }, night: { value: 0 } };

  const spots: { x: number; z: number; w: number; d: number; h: number; from: number; tone: THREE.Color }[] = [];
  const downtown: [number, number, number, number][] = [
    [70, 135, 46, 78],
    [-120, 70, 40, 62],
    [55, -170, 48, 74],
    [-95, -130, 34, 50],
    [170, -10, 40, 58],
  ];
  const n = Math.floor(EDGE / BLOCK);
  for (let gx = -n; gx <= n; gx += 1) {
    for (let gz = -n; gz <= n; gz += 1) {
      const cx = gx * BLOCK;
      const cz = gz * BLOCK;
      const out = Math.hypot(cx, cz);
      if (out > EDGE) continue;
      if (cx > TOWER[0] - 22 && cx < TOWER[1] + 22 && cz > TOWER[2] - 22 && cz < TOWER[3] + 22) continue;
      // Far off there's no telling two buildings from one
      const lots = out > 260 ? 1 : 2 + Math.floor(rand() * 2);
      const busy = downtown.reduce((most, [x, z, wide, tall]) => Math.max(most, tall * Math.exp(-((cx - x) ** 2 + (cz - z) ** 2) / (2 * wide * wide))), 0);
      for (let k = 0; k < lots; k += 1) {
        const w = lots === 1 ? 14 + rand() * 7 : 7 + rand() * 4;
        const d = lots === 1 ? 14 + rand() * 7 : 7 + rand() * 4;
        const at = lots === 1 ? [0, 0] : [[-5, -5], [5, 4.4], [-5, 5]][k];
        const h = 6 + rand() * 13 + busy * (0.2 + 0.85 * rand() ** 1.6);
        const tone = new THREE.Color(WALLS[Math.floor(rand() * WALLS.length)]).multiplyScalar(0.8 + rand() * 0.3);
        spots.push({ x: cx + at[0], z: cz + at[1], w, d, h, from: 0, tone });
        // The tall ones step in towards the top
        if (h > 44) spots.push({ x: cx + at[0], z: cz + at[1], w: w * 0.66, d: d * 0.66, h: 5 + rand() * 11, from: h, tone });
      }
    }
  }
  // The one the house is on top of
  const [x0, x1, z0, z1] = TOWER;
  spots.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, h: -0.62 - STREET, from: 0, tone: new THREE.Color(0xb9b4aa) });

  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const city = new THREE.InstancedMesh(box, new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: CITY }), spots.length);
  const at = new THREE.Matrix4();
  spots.forEach(({ x, z, w, d, h, from, tone }, i) => {
    at.makeScale(w, h, d).setPosition(x, STREET + from, z);
    city.setMatrixAt(i, at);
    city.setColorAt(i, tone);
  });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(900, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms, vertexShader: GROUND_VERTEX, fragmentShader: GROUND }));
  ground.position.y = STREET;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(640, 24, 16), new THREE.ShaderMaterial({ uniforms, vertexShader: GROUND_VERTEX, fragmentShader: SKY, side: THREE.BackSide }));
  [city, ground, sky].forEach((mesh) => {
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    mesh.renderOrder = 1; // after the house, which is in front of most of it
    group.add(mesh);
  });

  const hsl = { h: 0, s: 0, l: 0 };
  return {
    group,
    setSky: (top, horizon) => {
      uniforms.top.value.copy(top);
      uniforms.horizon.value.copy(horizon);
      horizon.getHSL(hsl);
      uniforms.night.value = 1 - THREE.MathUtils.smoothstep(hsl.l, 0.1, 0.42);
    },
  };
}
