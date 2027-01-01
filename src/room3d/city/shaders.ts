/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BROADWAY, WATER } from './river';

/** How far down the streets are. The house is the penthouse on top of a tower */
export const STREET = -62;
/** How far across the picture of the land reaches, in metres */
export const SPAN = 4400;
/** One downtown block to the next, middle to middle, with Broadway running between two of them */
export const BLOCK = 78;

const COMMON = /* glsl */ `
uniform vec3 horizon;
uniform vec3 top;
// Landmark radius: filler/streets only draw inside it, around Biggs (city r,o)
uniform vec2 focus;
uniform float cullRadius;
uniform vec3 ambient;
uniform vec3 sunlight;
uniform vec3 sunway;
uniform float lamps;
uniform float time;
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float soft(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// Things further off go the color of the sky at the edge of the world, with a whisper of low river mist
vec3 hazed(vec3 color, vec3 at) {
  float dist = distance(at, cameraPosition);
  float far = 1.0 - exp(-pow(dist / 1900.0, 1.6));
  float low = 1.0 - smoothstep(${(STREET - 2).toFixed(1)}, ${(STREET + 28).toFixed(1)}, at.y);
  // No mist up high or close in: skip the four-hash noise entirely there
  if (low <= 0.0 || dist <= 70.0) return mix(color, horizon, far);
  float drift = soft(at.xz * 0.0045 + vec2(time * 0.012, -time * 0.007));
  float mist = low * smoothstep(70.0, 620.0, dist) * (0.09 + 0.12 * drift) * mix(0.65, 1.15, lamps);
  vec3 mistTone = mix(horizon, horizon + sunlight * 0.16, 1.0 - lamps * 0.5);
  return mix(mix(color, mistTone, clamp(mist, 0.0, 0.36)), horizon, far);
}
vec3 lit(vec3 face) {
  return ambient * (0.76 + 0.24 * face.y) + sunlight * max(dot(face, sunway), 0.0);
}`;

/** Every kind of wall there is, by day and by night. `at` is metres along it and up it */
const WALLS = /* glsl */ `
// 717, five windows high
float number717(vec2 cell) {
  vec2 p = cell - vec2(-6.0, 26.0);
  if (p.x < 0.0 || p.x > 10.0 || p.y < 0.0 || p.y > 4.0) return 0.0;
  float digit = floor(p.x / 4.0);
  float x = p.x - digit * 4.0;
  if (x > 2.5) return 0.0;
  if (digit == 1.0) return p.y == 0.0 || x == 1.0 || (p.y == 3.0 && x == 0.0) ? 1.0 : 0.0;
  return p.y == 4.0 || (p.y >= 2.0 && x == 2.0) || (p.y < 2.0 && x == 1.0) ? 1.0 : 0.0;
}
vec3 windows(float kind, vec3 tone, vec2 at, vec2 pitch, float seed, float glow, vec3 face, vec3 look, vec3 light) {
  vec2 p = at / pitch;
  vec2 cell = floor(p), f = fract(p), w = fwidth(p);
  float blur = clamp(max(w.x, w.y) * 1.5 - 0.4, 0.0, 1.0);
  vec2 from = vec2(0.2, 0.22), to = vec2(0.8, 0.84);
  if (kind > 0.5 && kind < 1.5) { from = vec2(0.035, 0.1); to = vec2(0.965, 1.1); }
  else if (kind > 1.5 && kind < 2.5) { from = vec2(0.24, 0.05); to = vec2(0.76, 1.1); }
  else if (kind > 5.5 && kind < 6.5) { from = vec2(-1.0, 0.34); to = vec2(2.0, 0.88); }
  else if (kind > 11.5) { from = vec2(0.07, 0.2); to = vec2(0.93, 0.86); }
  vec2 s = w * 0.7 + 0.001;
  vec2 a = smoothstep(from - s, from + s, f), b = 1.0 - smoothstep(to - s, to + s, f);
  vec2 open = min(to, vec2(1.0)) - max(from, vec2(0.0));
  float pane = mix(a.x * a.y * b.x * b.y, open.x * open.y, blur);
  // What's in the glass: the sky from up here, and the darker city from further down
  vec3 off = reflect(look, face);
  float patches = soft(at * vec2(0.05, 0.022) + seed * 40.0);
  float up = off.y + (hash(cell + seed * 91.0) - 0.5) * 0.045 * (1.0 - blur) + (patches - 0.5) * 0.16;
  vec3 low = vec3(0.075, 0.1, 0.105) * (ambient + sunlight * 0.7);
  vec3 mirror = mix(low, mix(horizon, top, 0.15 + 0.7 * smoothstep(0.0, 0.4, up)), smoothstep(-0.1, 0.1, up));
  bool glassy = (kind > 0.5 && kind < 1.5);
  float edge = pow(1.0 - abs(dot(look, face)), 3.0);
  vec3 tint = glassy ? mix(vec3(1.0), tone * 1.9, 0.62) : vec3(0.72, 0.8, 0.86);
  vec3 glass = mix(tone * (glassy ? 0.34 : 0.1) * (ambient + sunlight * 0.4), mirror * tint, (glassy ? 0.62 : 0.4) + 0.32 * edge);
  // Somebody's still up
  float share = (glassy ? 0.27 : 0.36) * (0.55 + 0.45 * lamps);
  float on = step(1.0 - share, hash(cell + seed * 57.0));
  vec3 lamp = mix(vec3(1.0, 0.7, 0.36), vec3(0.8, 0.9, 1.0), step(0.76, hash(cell.yx + seed * 13.0))) * (0.34 + 0.66 * hash(cell + 7.0));
  if (kind > 11.5) { on = step(0.2, hash(cell + seed)); lamp = vec3(1.0, 0.66, 0.32) * 0.85; }
  if (glow > 0.7) {
    if (kind > 1.5 && kind < 2.5) {
      float sign717 = face.z < -0.5 ? number717(cell) : 0.0;
      on = max(sign717, step(0.94, hash(cell + 3.0)) * step(cell.y, 23.0));
      lamp = mix(lamp * 0.5, vec3(1.3, 1.08, 0.7), sign717);
      blur = 0.0;
    } else { on = 1.0; lamp = tone * 1.05; }
  }
  glass += lamp * mix(on, share * 0.8, blur) * lamps;
  vec3 wall = tone * light;
  if (glassy) wall *= 0.62;
  // Every so often a floor or a pillar that stands out a little
  if (kind < 0.5) wall *= 0.94 + 0.12 * step(0.75, fract(cell.y * 0.25 + 0.01));
#ifdef RICH_CITY
  // Faint vertical piers between windows, and a shaded band under each floor slab
  if (kind < 0.5 || kind > 11.5) {
    float pier = 1.0 - smoothstep(0.0, s.x * 1.5 + 0.02, min(f.x, 1.0 - f.x));
    wall *= 1.0 + pier * (1.0 - blur) * 0.10;
    wall *= 1.0 - (1.0 - smoothstep(0.0, 0.08, f.y)) * (1.0 - blur) * 0.12;
  }
#endif
  if (kind > 11.5) wall *= mix(0.55, 1.12, 1.0 - smoothstep(0.02, 0.2, f.y)) * (1.0 - 0.5 * smoothstep(0.86, 1.0, f.y));
#ifdef RICH_CITY
  {
    // Rich detail: a slim frame down the middle of each pane, a lit ceiling line at the top of lit rooms,
    // and a little more colour difference between buildings, so towers stop looking like one repeated grid
    float mid = 1.0 - smoothstep(0.0, s.x * 1.2 + 0.012, abs(f.x - (from.x + to.x) * 0.5));
    float crisp = (1.0 - blur) * pane;
    glass = mix(glass, tone * light * 0.8, mid * crisp * 0.55);
    float ceiling = smoothstep(0.62, 0.8, f.y) * (1.0 - smoothstep(0.8, 0.86, f.y));
    glass += lamp * on * ceiling * crisp * lamps * 0.35;
    float warmCool = hash(vec2(seed * 17.0, 3.0)) - 0.5;
    glass *= vec3(1.0 + warmCool * 0.12, 1.0, 1.0 - warmCool * 0.12);
  }
#endif
  return mix(wall, glass, pane);
}`;

export const TOWN_VERTEX = /* glsl */ `
attribute vec4 tone;
attribute vec2 wall;
attribute vec2 pitch;
attribute vec4 look;
varying vec3 vAt;
varying vec3 vFace;
varying vec3 vTone;
varying vec4 vWall;
varying vec4 vLook;
void main() {
  vec4 at = modelMatrix * vec4(position, 1.0);
  vAt = at.xyz;
  // In the water it's upside down, but it's lit the way it is on dry land
  vFace = normalize(mat3(modelMatrix) * normal);
  #ifdef IN_WATER
    vFace.y = -vFace.y;
  #endif
  vTone = pow(tone.rgb, vec3(2.2));
  vWall = vec4(wall, pitch / 20.0);
  vLook = look;
  gl_Position = projectionMatrix * viewMatrix * at;
}`;

export const TOWN = /* glsl */ `
${COMMON}
${WALLS}
varying vec3 vAt;
varying vec3 vFace;
varying vec3 vTone;
varying vec4 vWall;
varying vec4 vLook;
void main() {
  vec3 at = vAt;
  #ifdef IN_WATER
    if (at.y > ${(STREET + WATER).toFixed(1)}) discard;
    at.y = ${(2 * (STREET + WATER)).toFixed(1)} - at.y;
  #endif
  float kind = floor(vLook.x + 0.5);
  float seed = vLook.y / 255.0;
  float glow = vLook.z / 100.0;
  vec3 face = normalize(vFace);
  vec3 tone = vTone;
  vec3 light = lit(face);
  // A little darker down between the buildings
  if (kind < 2.5 || kind > 5.5) light *= mix(0.72, 1.0, smoothstep(0.0, 16.0, at.y - ${STREET.toFixed(1)}));
  vec3 look = normalize(at - cameraPosition);
  vec3 color;
  if (kind < 2.5 || (kind > 5.5 && kind < 6.5) || (kind > 11.5 && kind < 12.5)) {
    color = abs(face.y) < 0.8 || (kind > 0.5 && kind < 1.5) ? windows(kind, tone, vWall.xy, vWall.zw, seed, glow, face, look, light) : tone * light;
  } else if (kind < 3.5) {
    float hue = floor(vLook.w + 0.5);
    vec3 tint = hue < 0.5 ? vec3(1.0) : hue < 1.5 ? vec3(0.55, 0.82, 1.12) : hue < 2.5 ? vec3(0.66, 0.42, 1.15) : vec3(1.15, 0.72, 0.36);
    color = tone * light + tone * tint * glow * lamps;
  } else if (kind < 4.5) {
    color = tone * light * 0.86 + tone * lamps * 1.1;
  } else if (kind < 5.5) {
    // Letters you can't quite read from here, and every one with its own flicker
    vec2 p = vWall.xy * vec2(0.9, 0.62) + seed * 31.0;
    float mark = 0.72 + 0.5 * step(0.42, hash(floor(p * 1.6)));
    float beat = 0.86 + 0.14 * sin(time * (2.0 + seed * 5.0) + seed * 40.0);
    color = tone * mix(0.1 + 0.4 * light, vec3(1.35), lamps) * mark * mix(1.0, beat, lamps);
    color += vec3(0.5) * step(0.9, mark) * lamps * tone;
  } else if (kind < 7.5) {
    // Rows of seats, steps up between them
    vec2 p = vWall.xy / vWall.zw;
    vec2 w = fwidth(p);
    float row = mix(smoothstep(0.42 - w.y, 0.42 + w.y, abs(fract(p.y) - 0.5) + 0.08), 0.5, clamp(w.y * 2.0 - 0.5, 0.0, 1.0));
    float step0 = 1.0 - smoothstep(0.045 - w.x, 0.045 + w.x, abs(fract(p.x) - 0.5));
    color = mix(tone * (0.72 + 0.5 * row) * (0.92 + 0.16 * soft(vWall.xy * 0.3)), vec3(0.44, 0.44, 0.42), step0 * 0.8) * light;
    color += tone * (0.4 + 0.6 * row) * lamps * 0.62;
  } else if (kind < 8.5) {
    // The pitch: ten-yard stripes, a line every five, ends in navy
    vec2 p = vWall.xy;
    vec2 w = fwidth(p) * 0.8;
    float stripe = step(0.5, fract(p.x / 18.288 + 0.25));
    color = tone * mix(0.86, 1.16, stripe) * (0.94 + 0.12 * soft(p * 1.3));
    float in0 = step(abs(p.x), 54.86) * step(abs(p.y), 24.4);
    color = mix(color, vec3(0.012, 0.045, 0.13), step(45.72, abs(p.x)) * in0);
    float five = abs(fract(p.x / 4.572 + 0.5) - 0.5) * 4.572;
    float line = (1.0 - smoothstep(0.14, 0.14 + w.x + 0.05, five)) * step(abs(p.x), 45.9);
    float hashes = (1.0 - smoothstep(0.5, 0.5 + w.y, abs(abs(p.y) - 6.0))) * step(0.5, fract(p.x / 0.9144)) * step(abs(p.x), 45.72);
    float side = max(1.0 - smoothstep(0.7, 0.7 + w.y, abs(abs(p.y) - 24.6)), 0.0) * step(abs(p.x), 55.4);
    float goal = max(1.0 - smoothstep(0.7, 0.7 + w.x, abs(abs(p.x) - 55.0)), 0.0) * step(abs(p.y), 25.2);
    color = mix(color, vec3(0.88), max(max(line, hashes * 0.6) * in0, max(side, goal)));
    color = color * light * 1.1 + color * lamps * 1.25;
  } else if (kind < 9.5) {
    // Cushions of clear plastic in a net of cables
    float spoke = abs(fract(vWall.x) - 0.5);
    float hoop = abs(fract(vWall.y / 9.0) - 0.5);
    vec2 w = vec2(fwidth(vWall.x), fwidth(vWall.y / 9.0));
    float net = max(smoothstep(0.47 - w.x, 0.5, spoke), smoothstep(0.46 - w.y, 0.5, hoop) * 0.8);
    vec3 off = reflect(look, face);
    vec3 sky = mix(horizon, top, clamp(off.y * 1.4, 0.0, 1.0));
    color = mix(tone * light * 0.92, sky, 0.36) * (0.93 + 0.1 * hash(floor(vec2(vWall.x, vWall.y / 9.0))));
    color = mix(color, vec3(0.62, 0.7, 0.76) * light, net * 0.42);
    color += mix(vec3(0.3, 0.62, 1.0), vec3(0.85, 0.94, 1.0), smoothstep(100.0, 15.0, vWall.y)) * (0.62 + 0.25 * smoothstep(100.0, 20.0, vWall.y)) * (1.0 - net * 0.5) * lamps;
  } else if (kind < 10.5) {
    float f = fract(vWall.x / 0.85);
    float w = fwidth(vWall.x / 0.85);
    float tube = mix(sin(f * 3.1416), 0.64, clamp(w * 1.6 - 0.3, 0.0, 1.0));
    vec3 off = reflect(look, normalize(face + vec3(0.0, 0.0, 0.0)));
    color = tone * light * (0.5 + 0.62 * tube) + mix(horizon, top, 0.4) * 0.22 * tube * smoothstep(-0.3, 0.5, off.y + 0.4);
    float up = at.y - ${STREET.toFixed(1)};
    color += vec3(1.0, 0.72, 0.4) * tone * (0.75 * exp(-max(up - 6.0, 0.0) / 11.0) + 0.1) * (0.5 + 0.6 * tube) * lamps;
  } else if (kind < 11.5) {
    float n = soft(at.xz * 0.35) * 0.6 + soft(at.xz * 1.1) * 0.4;
    color = tone * mix(0.68, 1.25, n) * light;
  } else {
    float bend = 0.5 + soft(at.xz * 0.3 + time * 0.2) * 0.5;
    color = tone * 0.62 * light + mix(horizon, top, 0.6) * bend * (0.14 + 0.86 * pow(1.0 - abs(look.y), 4.0));
  }
  color = hazed(color, at);
  #ifdef IN_WATER
    color *= 0.86;
  #endif
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`;

export const CITY_VERTEX = /* glsl */ `
uniform vec2 focus;
uniform float cullRadius;
varying vec3 vAt;
varying vec3 vFace;
varying vec3 vTone;
varying vec2 vRoof;
varying vec2 vSize;
varying float vSeed;
void main() {
  // Filler buildings outside the landmark radius shrink away over a 180m
  // band (no pop-in walls); the house tower (tall) always stays.
  vec2 centre = vec2(-instanceMatrix[3].x, instanceMatrix[3].z);
  float keep = instanceMatrix[1].y > 40.0
    ? 1.0
    : clamp((cullRadius + 180.0 - distance(centre, focus)) / 180.0, 0.0, 1.0);
  vec3 pos = position * (keep * keep * (3.0 - 2.0 * keep));
  vec4 at = modelMatrix * instanceMatrix * vec4(pos, 1.0);
  vAt = at.xyz;
  vFace = normal;
  vTone = instanceColor;
  vSize = vec2(instanceMatrix[0].x, instanceMatrix[2].z);
  vRoof = position.xz * vSize;
  vSeed = fract(instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.071);
  gl_Position = projectionMatrix * viewMatrix * at;
}`;

export const BOARD_VERTEX = /* glsl */ `
varying vec3 vAt;
varying vec3 vFace;
varying vec2 vPlace;
void main() {
  vec4 at = modelMatrix * vec4(position, 1.0);
  vAt = at.xyz;
  vFace = normal;
  vPlace = uv;
  gl_Position = projectionMatrix * viewMatrix * at;
}`;

/** A picture on a board, lit up at night */
export const BOARD = /* glsl */ `
${COMMON}
uniform sampler2D board;
varying vec3 vAt;
varying vec3 vFace;
varying vec2 vPlace;
void main() {
  vec3 color = texture2D(board, vPlace).rgb * (lit(vFace) + lamps * 0.85);
  gl_FragColor = vec4(hazed(color, vAt), 1.0);
  #include <colorspace_fragment>
}`;

/** The rest of the city, all boxes */
export const CITY = /* glsl */ `
${COMMON}
${WALLS}
varying vec3 vAt;
varying vec3 vFace;
varying vec3 vTone;
varying vec2 vRoof;
varying vec2 vSize;
varying float vSeed;
void main() {
  vec3 face = normalize(vFace);
  float high = vAt.y - ${STREET.toFixed(1)};
  vec3 light = lit(face) * mix(0.66, 1.0, smoothstep(0.0, 16.0, high));
  vec3 look = normalize(vAt - cameraPosition);
  vec3 color;
  if (abs(face.y) < 0.5) {
    float pick = fract(vSeed * 7.31);
    float kind = pick < 0.62 ? 0.0 : pick < 0.78 ? 6.0 : pick < 0.9 ? 1.0 : 2.0;
    vec2 at = vec2(abs(face.x) > 0.5 ? vRoof.y : vRoof.x, high);
    color = windows(kind, vTone, at, vec2(2.7 + vSeed, 3.7), vSeed, 0.0, face, look, light);
  } else {
    // A wall round the edge, gravel, and the boxes that keep the place cool
    vec2 in0 = vSize * 0.5 - abs(vRoof);
    float rim = 1.0 - smoothstep(0.5, 0.9, min(in0.x, in0.y));
    vec2 spot = vRoof / 6.5 + vSeed * 9.0;
    vec2 box = abs(fract(spot) - 0.5);
    float unit = step(0.7, hash(floor(spot))) * step(max(box.x, box.y * 1.5), 0.26) * step(2.0, min(in0.x, in0.y));
    vec3 gravel = mix(vec3(0.33, 0.32, 0.31), vec3(0.62, 0.61, 0.58), step(0.55, fract(vSeed * 3.7)));
    color = mix(gravel * (0.9 + 0.16 * soft(vRoof * 0.6)), vTone * 0.9, rim);
    color = mix(color, vec3(0.56, 0.58, 0.6), unit * 0.8) * light;
  }
  gl_FragColor = vec4(hazed(color, vAt), 1.0);
  #include <colorspace_fragment>
}`;

export const PLAIN_VERTEX = /* glsl */ `
varying vec3 vAt;
void main() {
  vec4 at = modelMatrix * vec4(position, 1.0);
  vAt = at.xyz;
  gl_Position = projectionMatrix * viewMatrix * at;
}`;

/** `land` says how far it is to the water, and where it's park, neon or busy, over a square of `SPAN` metres */
export const GROUND = /* glsl */ `
${COMMON}
uniform sampler2D land;
varying vec3 vAt;
void main() {
  vec2 plan = vec2(-vAt.x, vAt.z);
  vec4 here = texture2D(land, vAt.xz / ${SPAN.toFixed(1)} + 0.5);
  float inside = step(max(abs(vAt.x), abs(vAt.z)), ${(SPAN / 2 - 12).toFixed(1)});
  float shore = mix(64.0, (here.r - 0.5) * 128.0, inside);
  if (shore < 1.0) discard;
  float park = here.g * inside;
  float busy = here.a * inside;
  float far = distance(vAt, cameraPosition);
  float fine = 1.0 - smoothstep(260.0, 900.0, far);
  // Streets, with a pavement down each side
  vec2 block = (plan - vec2(${BROADWAY.right.toFixed(1)}, 214.0)) / ${BLOCK.toFixed(1)};
  vec2 to = abs(fract(block + 0.5) - 0.5) * ${BLOCK.toFixed(1)};
  vec2 w = fwidth(plan) + 0.05;
  float near = min(to.x, to.y);
  float half0 = mix(4.2, 8.0, busy);
  float aa = max(w.x, w.y);
  // Streets only inside the landmark radius; outside it the ground goes
  // plain (landmarks themselves are separate geometry and always draw)
  float streetKeep = 1.0 - smoothstep(cullRadius, cullRadius + 220.0, distance(plan, focus));
  float road = (1.0 - smoothstep(half0 - aa, half0 + aa, near)) * (1.0 - park) * smoothstep(10.0, 15.0, shore) * streetKeep;
  float walk = (1.0 - smoothstep(half0 + 3.6 * busy + 0.8 - aa, half0 + 3.6 * busy + 0.8 + aa, near)) * (1.0 - park) * streetKeep;
  float big = soft(plan * 0.021);
  float leaves = soft(plan * 0.09) * 0.55 + soft(plan * 0.31) * 0.45;
  // Tree tops from above: rounded, light on one side and dark in between
  vec2 tree = plan / 11.0 + vec2(soft(plan * 0.05), soft(plan * 0.05 + 7.0)) * 2.0;
  vec2 trunk = fract(tree) - 0.5 + (vec2(hash(floor(tree)), hash(floor(tree) + 3.0)) - 0.5) * 0.5;
  float crown = (1.0 - smoothstep(0.2, 0.46, length(trunk))) * step(0.36, hash(floor(tree) + 9.0));
  vec3 grass = mix(vec3(0.11, 0.17, 0.05), vec3(0.19, 0.26, 0.09), leaves);
#ifdef RICH_CITY
  // Rich detail: patches of lighter and darker grass, and mowing bands close to the house
  float patchy = soft(plan * 0.23 + 3.0);
  grass *= 0.82 + 0.36 * patchy;
  grass *= 1.0 + 0.07 * sin(plan.y * 1.3) * fine;
#endif
  vec3 paved = mix(vec3(0.3, 0.295, 0.28), vec3(0.42, 0.4, 0.37), soft(plan * 0.12));
  // Rows of parked cars, where there's room
  vec2 car = plan / vec2(2.6, 5.6);
  float cars = step(0.62, hash(floor(car))) * step(abs(fract(car.x) - 0.5), 0.34) * step(abs(fract(car.y) - 0.5), 0.4) * step(0.5, fract(floor(car.y) * 0.5 + 0.1));
  vec3 paint = mix(vec3(0.75), vec3(0.12, 0.14, 0.2), step(0.5, hash(floor(car) + 5.0)));
  vec3 lot = mix(paved, paint, cars * fine * 0.8 * (1.0 - busy));
  float leafy = max(park, smoothstep(0.34, 0.6, big * 0.7 + leaves * 0.5 + 0.2 - busy * 0.85));
  vec3 canopy = mix(vec3(0.045, 0.085, 0.025), vec3(0.13, 0.2, 0.06), clamp(0.5 + trunk.x * 1.3 - trunk.y * 1.1, 0.0, 1.0)) * (0.8 + 0.5 * hash(floor(tree) + 1.0));
  grass = mix(grass, canopy, crown * (1.0 - park * 0.75) * smoothstep(150.0, 420.0, far));
  vec3 color = mix(lot, grass, leafy);
  color = mix(color, vec3(0.5, 0.49, 0.46), walk * mix(0.35, 0.75, busy));
#ifdef RICH_CITY
  {
    // Pavement slabs: thin joints every 1.5 m, and cleaner, lighter concrete
    vec2 slab = abs(fract(plan / 1.5) - 0.5) * 1.5;
    float joint = 1.0 - smoothstep(0.0, aa + 0.03, min(slab.x, slab.y));
    vec3 clean = mix(color, vec3(0.56, 0.55, 0.52), 0.45);
    clean *= 1.0 - joint * fine * 0.28;
    color = mix(color, clean, walk);
  }
#endif
  color = mix(color, vec3(0.17, 0.175, 0.185) * mix(1.25, 1.0, busy), road);
  float dash = (1.0 - smoothstep(0.1, 0.12 + aa, near)) * step(0.5, fract((to.x < to.y ? plan.y : plan.x) / 9.0));
  color = mix(color, vec3(0.72, 0.62, 0.3), dash * road * fine);
  // Paths by the water, and through the parks
  float path = 1.0 - smoothstep(1.4, 1.9 + aa, abs(shore - 11.0));
  color = mix(color, vec3(0.6, 0.57, 0.5), path * 0.85);
  color *= lit(vec3(0.0, 1.0, 0.0)) * 0.94;
  // Street lights in pools, headlights one way and tail lights the other
  float along = to.x < to.y ? plan.y : plan.x;
  float pool = exp(-pow(abs(fract(along / 26.0) - 0.5) * 26.0 / 7.0, 2.0)) * (1.0 - smoothstep(half0 - 2.0, half0 + 9.0, near));
  vec3 lights = vec3(1.0, 0.63, 0.28) * (0.1 + 0.34 * pool) * max(road, walk * 0.8) * mix(0.55, 1.0, busy);
  vec2 cross0 = fract(block + 0.5) - 0.5;
  float lane = to.x < to.y ? cross0.x : cross0.y;
  float way = sign(lane);
  float stream = fract(along / 34.0 + way * time * 0.32 + hash(vec2(floor(to.x < to.y ? block.x + 0.5 : block.y + 0.5), way)) * 7.0);
  float beam = smoothstep(0.05, 0.0, abs(stream - 0.5)) * smoothstep(2.2, 0.6, abs(near - 3.2)) * road * mix(1.0, 0.3, step(0.6, hash(floor(vec2(along / 34.0, way * 3.0)))));
  lights += mix(vec3(1.0, 0.95, 0.8), vec3(1.0, 0.1, 0.05), step(0.0, way)) * beam * 1.3;
  lights += mix(vec3(1.0, 0.24, 0.5), vec3(1.0, 0.62, 0.22), soft(plan * 0.13)) * here.b * inside * (1.0 - smoothstep(9.0, 24.0, near)) * (0.5 + 0.35 * soft(plan * 0.4 + time * 0.3));
  // From a long way off it's just a glow with sparks in
  float sparks = step(0.965, hash(floor(plan / 9.0))) * smoothstep(500.0, 1100.0, far);
  lights = lights * streetKeep + vec3(1.0, 0.7, 0.4) * (sparks * 0.75 + 0.025) * streetKeep;
  color += lights * lamps;
  gl_FragColor = vec4(hazed(color, vAt), 1.0);
  #include <colorspace_fragment>
}`;

/** Laid over what's mirrored in the river: its own dark green, with ripples */
export const RIVER_TOP = /* glsl */ `
${COMMON}
varying vec3 vAt;
void main() {
  vec3 look = normalize(vAt - cameraPosition);
  float far = distance(vAt, cameraPosition);
  vec2 p = vAt.xz;
  float a = soft(p * vec2(0.045, 0.16) + vec2(time * 0.06, time * 0.14));
  float b = soft(p * vec2(0.32, 0.95) + vec2(-time * 0.3, time * 0.5));
  float ripple = mix(a * 0.62 + b * 0.38, 0.5, smoothstep(260.0, 900.0, far));
  float glance = 0.04 + 0.96 * pow(1.0 - abs(look.y), 4.0);
  // More of a mirror than it would be, since that's the whole point of it
  float shine = clamp(0.24 + glance * 0.95, 0.0, 0.9) * mix(0.86, 1.12, ripple);
  shine = mix(shine, clamp(shine * 1.25 + 0.16, 0.0, 0.95), lamps);
  vec3 deep = vec3(0.012, 0.034, 0.03) * (ambient + sunlight * 0.6) * (0.85 + 0.3 * a);
  gl_FragColor = vec4(hazed(deep, vAt), clamp(1.0 - shine, 0.04, 1.0));
  #include <colorspace_fragment>
}`;

/** The sky goes wherever you do */
export const SKY_VERTEX = /* glsl */ `
varying vec3 vAt;
void main() {
  vAt = position + cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}`;

/** The sky, with a few clouds by day and stars at night. Below the horizon it's upside down, for the river */
export const SKY = /* glsl */ `
${COMMON}
uniform sampler2D clouds;
varying vec3 vAt;
void main() {
  vec3 way = normalize(vAt - cameraPosition);
  float up = abs(way.y);
  vec3 deep = top * vec3(0.4, 0.58, 0.82);
  vec3 color = mix(horizon, top, smoothstep(0.0, 0.22, up));
  color = mix(color, deep, smoothstep(0.16, 0.95, up));
  vec2 over = way.xz / (up + 0.3);
  float puff = texture2D(clouds, over * 0.16 + vec2(time * 0.0005, 0.0)).r * (0.55 + 0.45 * texture2D(clouds, over * 0.47 + 0.3).r);
  float cover = puff * smoothstep(0.03, 0.26, up);
  color = mix(color, mix(horizon, vec3(1.0), 0.5 * (1.0 - lamps)), cover * mix(0.62, 0.1, lamps));
  vec3 net = way * 110.0;
  vec3 cell = floor(net);
  float bright = hash(cell.yz + cell.x * 5.0);
  float star = step(0.985, hash(cell.xy + cell.z * 17.0)) * smoothstep(0.3 * (0.4 + 0.6 * bright), 0.04, length(fract(net) - 0.5)) * smoothstep(0.05, 0.4, up);
  color += vec3(0.8, 0.88, 1.0) * star * (0.35 + 0.65 * bright) * smoothstep(0.5, 1.0, lamps) * (1.0 - cover);
  // A whisper of dither so the gradient doesn't band into stripes on a phone screen
  color += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`;

/** The green hills all round Nashville, a ridge behind a ridge, with lights in among the trees */
export const HILLS = /* glsl */ `
${COMMON}
varying vec3 vAt;
void main() {
  float round0 = atan(vAt.x, vAt.z);
  float up = vAt.y - ${STREET.toFixed(1)};
  float far = smoothstep(3900.0, 4400.0, length(vAt.xz));
  vec2 p = vec2(round0 * 210.0, up * 0.2);
  float trees = soft(p) * 0.6 + soft(p * 3.1) * 0.4;
  vec3 color = mix(vec3(0.07, 0.13, 0.055), vec3(0.13, 0.2, 0.09), trees) * (ambient * 1.1 + sunlight * 0.5);
  color += vec3(1.0, 0.72, 0.42) * step(0.982, hash(floor(vec2(round0 * 900.0, up * 0.4)))) * lamps * 0.8 * (1.0 - far);
  gl_FragColor = vec4(mix(color, horizon, mix(0.5, 0.7, far)) + (hash(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
  #include <colorspace_fragment>
}`;

export const TREE_VERTEX = /* glsl */ `
uniform vec2 focus;
uniform float cullRadius;
varying vec3 vAt;
varying vec3 vFace;
varying vec3 vTone;
varying vec3 vLocal;
void main() {
  vec2 centre = vec2(-instanceMatrix[3].x, instanceMatrix[3].z);
  float keep = clamp((cullRadius + 180.0 - distance(centre, focus)) / 180.0, 0.0, 1.0);
  vec3 pos = position * (keep * keep * (3.0 - 2.0 * keep));
  vec4 at = modelMatrix * instanceMatrix * vec4(pos, 1.0);
  vAt = at.xyz;
  vFace = normalize(mat3(instanceMatrix) * normal);
  vTone = instanceColor;
  vLocal = position * 2.2 + instanceMatrix[3].xyz * 0.37;
  gl_Position = projectionMatrix * viewMatrix * at;
}`;

export const TREES = /* glsl */ `
${COMMON}
varying vec3 vAt;
varying vec3 vFace;
varying vec3 vTone;
varying vec3 vLocal;
void main() {
  vec3 at = vAt;
  #ifdef IN_WATER
    if (at.y > ${(STREET + WATER).toFixed(1)}) discard;
    at.y = ${(2 * (STREET + WATER)).toFixed(1)} - at.y;
  #endif
  vec3 face = normalize(vFace);
  float fine = 1.0 - smoothstep(250.0, 700.0, distance(vAt, cameraPosition));
  float clump = soft(vLocal.xy * 2.1 + vLocal.z) * 0.55 + soft(vLocal.zy * 5.3 + vLocal.x * 2.0) * 0.45;
  // Ragged round the edge
  float facing = abs(dot(face, normalize(vAt - cameraPosition)));
  if (facing < clump * 0.46 * fine) discard;
  vec3 light = lit(normalize(face + (clump - 0.5) * 1.2));
  vec3 color = vTone * mix(0.42, 1.4, mix(0.5, clump, 0.35 + 0.65 * fine)) * light * mix(0.62, 1.08, smoothstep(-0.6, 0.7, face.y));
  color += vTone * vec3(1.0, 0.6, 0.3) * 0.22 * lamps * smoothstep(0.2, -0.9, face.y);
  gl_FragColor = vec4(hazed(color, at), 1.0);
  #include <colorspace_fragment>
}`;
