/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { useRichGraphics } from './graphicsDetail';
import { releaseCanvas } from '../dressup/utils/mobilePerf';
import { seeded } from '../squads/shapes';
import { buildBridges, buildShowboat } from './city/bridges';
import { buildDowntown, onBroadway } from './city/downtown';
import { buildBoards } from './city/board';
import { buildEastBank, CAMPUS, isOpenGround } from './city/eastBank';
import { buildNorthNashville } from './city/northNashville';
import { buildLandmarks, buildLandmarkSigns } from './city/landmarks';
import { buildTransit } from './city/buildTransit';
import { buildAirportTerminal } from './city/buildAirportTerminal';
import { buildAirportAirfield } from './city/buildAirportAirfield';
import { buildCityTraffic, type CityPlayerCar } from './city/buildTraffic';

export interface TrafficFocus { x: number; z: number; radius: number }
import { buildCityFoliage } from './city/buildFoliage';
import { buildCityStreetscape } from './city/buildStreetscape';
import { buildHighways, highwayClearance } from './city/buildHighways';
import { isCityDrivable, streetCorridorClearance, toState } from './cityDrive';
import { bank, BROADWAY, JEFFERSON, river, WATER, type Spot } from './city/river';
import { BLOCK, BOARD, BOARD_VERTEX, CITY, CITY_VERTEX, GROUND, HILLS, PLAIN_VERTEX, RIVER_TOP, SKY, SKY_VERTEX, SPAN, STREET, TOWN, TOWN_VERTEX, TREE_VERTEX, TREES } from './city/shaders';
import { GREEN, Town } from './city/town';
import { splitCityCells } from './city/cellSplit';

export interface SkylineHandle {
  group: THREE.Group;
  /** Building footprints in city coordinates, for driving collision */
  colliders: { r: number; o: number; halfW: number; halfD: number; noCarve?: boolean }[];
  /** Moving traffic near a scene point, as solid rects in vehicle state coords */
  trafficSolidsNear: (x: number, z: number, yAboveStreet: number) => { x0: number; x1: number; z0: number; z1: number }[];
  /** The sky overhead, and at the edge of the world, which the city fades into. The darker it is, the more windows are lit */
  setSky: (top: THREE.Color, horizon: THREE.Color, player?: CityPlayerCar | null, focus?: TrafficFocus | null, sunDir?: THREE.Vector3 | null) => void;
  /** Frees all city geometries, materials, textures, and backing canvases */
  dispose: () => void;
}

/** The tower under the house and the yard, as [left, right, nearest, furthest] */
const TOWER = [-9.2, 12.4, -31.5, 12.6];
const WALLS = [0xc9bfae, 0xa9674d, 0xe2ddd2, 0x8a4f3c, 0xb8b2a6, 0xd3cbbd, 0x8f9aa2, 0x9c7a63, 0xc4b79f];
const ROOFS = [0xe0d9cb, 0xc7b8a2, 0x9fb0b8, 0xb9856c, 0xd8d6cf, 0xa9b49c];
const LEAVES = [0x4d6b2c, 0x5b7a33, 0x3f5c27, 0x6b8238, 0x55702f];
const TURNING = [0xa9612a, 0xb9822f, 0x8f4a26];

interface Tree {
  at: Spot;
  up: number;
  size: number;
  tone: number;
}

/** Where the river is, the parks along it, Broadway's neon and how busy it is, drawn once as a small picture for the ground to read */
function landPicture(parks: [number, number, number, number][], n = 224): THREE.DataTexture {
  const tile = 4;
  const data = new Uint8Array(n * n * 4);
  const step = THREE.MathUtils.smoothstep;
  const place = (k: number) => ((k + 0.5) / n - 0.5) * SPAN;
  // Most of it's nowhere near the river, so ask about a few squares at a time first
  const rough = Array.from({ length: (n / tile) ** 2 }, (_, k) => river(-place((k % (n / tile)) * tile + 1.5), place(Math.floor(k / (n / tile)) * tile + 1.5)));
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const r = -place(i);
      const o = place(j);
      const about = rough[Math.floor(j / tile) * (n / tile) + Math.floor(i / tile)];
      const { shore, downtown } = about.shore > 64 + (SPAN / n) * tile * 0.75 ? about : river(r, o);
      const green = Math.max(1 - step(shore, 14, 34), ...parks.map(([pr, po, w, d]) => 1 - step(Math.max(Math.abs(r - pr) - w, Math.abs(o - po) - d), -8, 12)));
      const strip = o > 214 && o < BROADWAY.to ? Math.exp(-(((r - BROADWAY.right) / 15) ** 2)) : 0;
      const jefferson = o > 830 && o < 1420 ? 1 - step(Math.abs(r - JEFFERSON), 20, 46) : 0;
      const k = (j * n + i) * 4;
      data[k] = THREE.MathUtils.clamp(0.5 + shore / 128, 0, 1) * 255;
      data[k + 1] = green * 255;
      data[k + 2] = Math.max(strip, jefferson * 0.3) * 255;
      data[k + 3] = Math.max(jefferson * 0.9, downtown ? 1 - step(Math.hypot(r - 60, o - 420), 420, 900) * 0.8 : 0.18) * 255;
    }
  }
  const picture = new THREE.DataTexture(data, n, n);
  // Mipmaps + anisotropy: the ground reads this at a grazing angle from the roof, and without them
  // the shoreline and parks crawl and shimmer as the camera moves, worst on a phone
  picture.magFilter = THREE.LinearFilter;
  picture.minFilter = THREE.LinearMipmapLinearFilter;
  picture.generateMipmaps = true;
  picture.anisotropy = 4;
  picture.needsUpdate = true;
  return picture;
}

/** Soft white cloud that joins up with itself at the edges */
function cloudPicture(rand: () => number, n = 128): THREE.DataTexture {
  const layers = [4, 8, 16, 32].map((cells) => ({ cells, grid: Array.from({ length: cells * cells }, rand) }));
  const data = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      let sum = 0;
      let share = 0.5;
      for (const { cells, grid } of layers) {
        const [x, y] = [(i / n) * cells, (j / n) * cells];
        const [x0, y0] = [Math.floor(x), Math.floor(y)];
        const [x1, y1] = [(x0 + 1) % cells, (y0 + 1) % cells];
        const ease = (t: number) => t * t * (3 - 2 * t);
        const [fx, fy] = [ease(x - x0), ease(y - y0)];
        const mix = THREE.MathUtils.lerp;
        sum += share * mix(mix(grid[y0 * cells + x0], grid[y0 * cells + x1], fx), mix(grid[y1 * cells + x0], grid[y1 * cells + x1], fx), fy);
        share /= 2;
      }
      data[(j * n + i) * 4] = THREE.MathUtils.smoothstep(sum, 0.5, 0.7) * 255;
      data[(j * n + i) * 4 + 3] = 255;
    }
  }
  const picture = new THREE.DataTexture(data, n, n);
  picture.magFilter = THREE.LinearFilter;
  picture.minFilter = THREE.LinearMipmapLinearFilter;
  picture.generateMipmaps = true;
  picture.wrapS = picture.wrapT = THREE.RepeatWrapping;
  picture.needsUpdate = true;
  return picture;
}

/** A lump of leaves, a bit different every way you look at it */
function leafLump(detail: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const at = geo.getAttribute('position');
  const p = new THREE.Vector3();
  const face = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i += 1) {
    p.fromBufferAttribute(at, i).normalize();
    p.toArray(face, i * 3);
    p.multiplyScalar(1 + 0.16 * Math.sin(p.x * 5.1 + p.y * 3.3) * Math.cos(p.z * 4.7 + p.x * 2.1));
    at.setXYZ(i, p.x, p.y * 0.86, p.z);
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(face, 3));
  geo.deleteAttribute('uv');
  return geo;
}

/**
 * Nashville all round, a long way down, for looking out over from the roof or through any window. The house stands on the
 * East Bank: the river, Broadway and downtown out of the front, the stadiums to the right of it, and the hills at the
 * edge. It's only there up close, in his views; from outside the house stands on its own.
 *
 * `light` is for phones: the same Nashville, with about half the far-off filler houses and trees left out
 *  (the landmarks, the near shore and everything you'd pick out stay), and smaller pictures for the ground
 *  and clouds so it builds quicker. Nothing on a computer changes. */
export function buildSkyline(light = false): SkylineHandle {
  const isMobileBuild = light;
  const group = new THREE.Group();
  const rand = seeded(615);

  // ---------- what you'd know it by ----------
  const town = new Town();
  buildDowntown(town, rand);
  buildBridges(town, CAMPUS - 128);
  const { place } = buildEastBank(town, rand);
  buildNorthNashville(town, rand);
  // The Sounds' ballpark, the Courthouse and Bicentennial Mall: their
  // footprints have to be down before the filler and trees are scattered
  buildLandmarks(town);
  // Reserve the BNA airport footprint so no filler houses or trees spawn there.
  // grounds, not taken: clear()/foliage respect both, but only taken becomes
  // driving colliders, and the whole airport must not turn solid.
  town.grounds.push([1150, -270, 330, 400]);
  const flip = <T,>(list: T[]) => [...list].reverse();
  const edge = (downtown: boolean, inset: number, up: number) => bank(downtown, inset).map(([r, o]) => [r, up, o]);
  town.ribbon(edge(false, 8, WATER - 0.6), edge(false, -3, 0.06), { tone: 0x4a5a2c, kind: GREEN });
  town.ribbon(flip(edge(true, 8, WATER - 0.6)), flip(edge(true, -3, 0.06)), { tone: 0x4a5a2c, kind: GREEN });

  const free = (list: Town['taken'], r: number, o: number, reach: number) => !list.some(([tr, t0, w, d]) => Math.abs(r - tr) < w + reach && Math.abs(o - t0) < d + reach);
  const clear = (r: number, o: number, reach: number) => free(town.taken, r, o, reach) && free(town.grounds, r, o, reach);

  // ---------- the rest of the city, all of it low enough to leave those standing out ----------
  let spots: { r: number; o: number; w: number; d: number; h: number; tone: THREE.Color }[] = [];
  /** The same ones by the block they're on, for finding room between them quickly */
  const blocks = new Map<string, typeof spots>();
  const blockAt = (r: number, o: number) => `${Math.floor((r - BROADWAY.right) / BLOCK)},${Math.floor((o - 214) / BLOCK)}`;
  /** Where it's taller: how far right and out, how far that reaches, and how tall it gets */
  const busier: [number, number, number, number][] = [
    [210, 560, 170, 58],
    [-260, 560, 150, 46],
    [-60, 900, 190, 58],
    [470, 720, 190, 34],
  ];
  const n = Math.ceil(1500 / BLOCK);
  for (let i = -n; i <= n; i += 1) {
    for (let j = -n; j <= n; j += 1) {
      const cr = BROADWAY.right + (i + 0.5) * BLOCK;
      const co = 214 + (j + 0.5) * BLOCK;
      const away = Math.hypot(cr, co);
      if (away > 1500 && Math.hypot(cr - JEFFERSON, co - 1280) > 640) continue;
      const { downtown: across0 } = river(cr, co);
      // Up Jefferson Street it's houses again
      const downtown = across0 && !(cr > 760 && co > 760);
      const middling = away > 760;
      const across = middling ? 2 : 3;
      const cell = (BLOCK - 21) / across;
      const busy = busier.reduce((most, [r, o, wide, tall]) => Math.max(most, tall * Math.exp(-((cr - r) ** 2 + (co - o) ** 2) / (2 * wide * wide))), 0);
      for (let k = 0; k < across * across; k += 1) {
        // The East side's mostly houses among trees
        if (rand() > (downtown ? (middling ? 0.62 : 0.86) : middling ? 0.3 : 0.4)) continue;
        const r = cr + ((k % across) - (across - 1) / 2) * cell;
        const o = co + (Math.floor(k / across) - (across - 1) / 2) * cell;
        const w = cell * (0.68 + rand() * 0.3) * (downtown ? 1 : 0.78);
        const d = cell * (0.68 + rand() * 0.3) * (downtown ? 1 : 0.78);
        const grow = rand();
        const reach = Math.max(w, d) / 2;
        const { shore } = river(r, o);
        if (shore < reach + (downtown ? 30 : 26)) continue;
        if (!clear(r, o, reach * 0.9) || onBroadway(r, o, reach)) continue;
        // Nothing stands in a highway, bridge, or connector street corridor
        if (highwayClearance(r, o) < 6 + reach) continue;
        if (streetCorridorClearance(r, o) < reach + 2.5) continue;
        if (!downtown && isOpenGround(r, o)) continue;
        // Nothing in front of the towers comes up past their feet
        const front = downtown && o < 380;
        const h = downtown ? (front ? 10 + grow * 17 : 9 + grow * 15 + busy * grow ** 2.2 * 1.5) : 5.5 + grow ** 3 * 14;
        const list = downtown ? WALLS : ROOFS;
        spots.push({ r, o, w, d, h, tone: new THREE.Color(list[Math.floor(rand() * list.length)]).multiplyScalar(0.78 + rand() * 0.34) });
        const key = blockAt(r, o);
        blocks.set(key, [...(blocks.get(key) ?? []), spots[spots.length - 1]]);
      }
    }
  }
  // Solid architectural tower under the house (no elevator shaft or tunnel cutout)
  const [r0, r1, o0, o1] = TOWER;
  const towerH = -0.62 - STREET;
  const towerTone = new THREE.Color(0xc9c1b2);
  const towerStart = spots.length;
  spots.push({ r: (r0 + r1) / 2, o: (o0 + o1) / 2, w: r1 - r0, d: o1 - o0, h: towerH, tone: towerTone });

  // Clean street-level Riverfront Drive & East Bank avenue connectors in front of the house tower
  const riverfrontGroup = new THREE.Group();
  const riverfrontAsphalt = new THREE.MeshStandardMaterial({ color: 0x2b2e33, roughness: 0.96 });
  const riverfrontDash = new THREE.MeshStandardMaterial({ color: 0xf2c94c, roughness: 0.8 });
  const addRoad = (w: number, d: number, x: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), riverfrontAsphalt);
    mesh.position.set(x, STREET + 0.03, z);
    mesh.receiveShadow = true;
    riverfrontGroup.add(mesh);
  };
  // Riverfront Drive (r = -91..158 -> x = 91..-158, z = 17..31) & East Bank grid connectors
  addRoad(249, 14, -33.5, 24);
  addRoad(14, 41, 84, -3.5);
  addRoad(14, 41, -150, -3.5);
  addRoad(14, 31, -150, 46.5);
  // Subtle roadside dashes along Riverfront Drive and East Bank connectors
  const addDash = (w: number, d: number, x: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), riverfrontDash);
    mesh.position.set(x, STREET + 0.075, z);
    riverfrontGroup.add(mesh);
  };
  for (let x = -152; x <= 78; x += 6) addDash(1.8, 0.14, x, 24);
  for (let z = -18; z <= 14; z += 6) {
    addDash(0.14, 1.8, 84, z);
    addDash(0.14, 1.8, -150, z);
  }
  for (let z = 35; z <= 56; z += 6) addDash(0.14, 1.8, -150, z);
  group.add(riverfrontGroup);

  // ---------- trees ----------
  let near: Tree[] = [];
  let far: Tree[] = [];
  const pick = (list: number[]) => list[Math.floor(rand() * list.length)];
  /** A tree's a few lumps together */
  const plant = (list: Tree[], r: number, o: number, tall: number, lumps: number, up = 0, tones = LEAVES) => {
    const tone = pick(tones);
    for (let k = 0; k < lumps; k += 1) {
      const t = (k / lumps) * Math.PI * 2 + rand();
      const out = k === 0 ? 0 : tall * 0.27;
      list.push({ at: [r + Math.cos(t) * out, o + Math.sin(t) * out], up: up + tall * (k === 0 ? 0.62 : 0.4 + rand() * 0.16), size: tall * (k === 0 ? 0.36 : 0.29) * (0.9 + rand() * 0.2), tone });
    }
  };
  const slope = (shore: number) => (shore > 3 ? 0 : THREE.MathUtils.mapLinear(Math.max(shore, -6), -6, 3, WATER + 1.4, 0));
  const scatter = (count: number, box: [number, number, number, number], put: (r: number, o: number, shore: number, downtown: boolean) => void) => {
    for (let i = 0; i < count; i += 1) {
      const r = THREE.MathUtils.lerp(box[0], box[1], rand());
      const o = THREE.MathUtils.lerp(box[2], box[3], rand());
      const { shore, downtown } = river(r, o);
      put(r, o, shore, downtown);
    }
  };
  const shoreline = (count: number, downtown: boolean, deep: number, put: (r: number, o: number, shore: number) => void) => {
    const lines = [bank(downtown, 5), bank(downtown, -deep)];
    for (let i = 0; i < count; i += 1) {
      const k = rand() * (lines[0].length - 1);
      const j = Math.floor(k);
      const t = rand();
      const [r, o] = [0, 1].map((c) => {
        const [a, b] = lines.map((l) => THREE.MathUtils.lerp(l[j][c], l[j + 1][c], k - j));
        return THREE.MathUtils.lerp(a, b, t);
      });
      put(r, o, THREE.MathUtils.lerp(-5, deep, t));
    }
  };
  // The far bank first: those are the ones you see in the water
  shoreline(520, true, 13, (r, o, shore) => {
    if (r < -640 || r > 900 || (r > -48 && r < 88) || !clear(r, o, 3)) return;
    plant(far, r, o, 9 + rand() * 6, 2, slope(shore));
  });
  const mirrored = far.length;
  shoreline(430, false, 26, (r, o, shore) => {
    if (r < -330 || r > 1000 || !clear(r, o, 4) || Math.hypot(r - 44, o - 34) < 17 || (shore > 8 && rand() > 0.5)) return;
    if (Math.hypot(r, o) < 300) plant(near, r, o, 9 + rand() * 6, 4, slope(shore));
    else plant(far, r, o, 9 + rand() * 6, 2, slope(shore));
  });
  scatter(420, [-160, 190, -340, 40], (r, o, shore) => {
    if (shore < 20 || !clear(r, o, 5) || near.length > 640 || (r > r0 - 8 && r < r1 + 8 && o > o0 - 8 && o < o1 + 8)) return;
    if (rand() > 0.34) return;
    plant(near, r, o, 7 + rand() * 5, 3);
  });
  // In and around the campus, some of them turning
  for (let i = 0; i < 620; i += 1) {
    const [r, o] = place(-225 + rand() * 460, 4 + rand() * 210);
    const { shore, downtown } = river(r, o);
    if (downtown || shore < 2 || !free(town.taken, r, o, 3)) continue;
    plant(far, r, o, 8 + rand() * 6, 1, 0, rand() > 0.8 ? TURNING : LEAVES);
  }
  // On the greens at both universities, and in the park across from the library
  for (const [box, count] of [[[1045, 1180, 1046, 1190], 60], [[860, 1200, 1380, 1540], 110], [[340, 384, 324, 364], 9]] as [[number, number, number, number], number][]) {
    scatter(count, box, (r, o) => {
      if (free(town.taken, r, o, 4) && Math.abs(r - JEFFERSON) > 22) plant(far, r, o, 9 + rand() * 5, 2);
    });
  }
  scatter(3800, [-1000, 1400, -1000, 1850], (r, o, shore, downtown) => {
    if (shore < 14 || !clear(r, o, 4) || far.length > 2500 || (downtown && rand() > (Math.hypot(r, o) > 560 ? 0.55 : 0.2)) || onBroadway(r, o, 6)) return;
    if (r > r0 - 30 && r < r1 + 30 && o > o0 - 30 && o < o1 + 30) return;
    if (blocks.get(blockAt(r, o))?.some((s) => Math.abs(s.r - r) < s.w / 2 + 1 && Math.abs(s.o - o) < s.d / 2 + 1)) return;
    plant(far, r, o, 9 + rand() * 7, 1);
  });

  // Trees keep 3m clear of every highway, bridge, connector, and active street
  const treeClearOfRoads = (t: Tree) => {
    const [tr, to] = t.at;
    if (highwayClearance(tr, to) < 3) return false;
    if (streetCorridorClearance(tr, to) < 3) return false;
    const st = toState(tr, to);
    return !isCityDrivable(st.x, st.z, -1.5);
  };
  near = near.filter(treeClearOfRoads);
  far = far.filter(treeClearOfRoads);

  if (light) {
    // Phones: keep every landmark, the tower pieces under the house, and all the filler within 650m;
    // past that, every other house and tree. At that distance they're specks between the streets anyway.
    spots = spots.filter((s, i) => i >= towerStart || Math.hypot(s.r, s.o) < 650 || i % 2 === 0);
    // The first `mirrored` trees are the far shore, which is also what's mirrored in the river: keep them all
    far = far.filter((t, i) => i < mirrored || Math.hypot(t.at[0], t.at[1]) < 420 || i % 2 === 0);
  }

  const boards = buildBoards(light);
  const uniforms = {
    horizon: { value: new THREE.Color(0xe6eff8) },
    top: { value: new THREE.Color(0xa9c9eb) },
    ambient: { value: new THREE.Color() },
    sunlight: { value: new THREE.Color() },
    // Scene-space direction TO the sun (east -x, north +z); setSky feeds
    // the real Nashville bearing in, this is only the pre-first-frame guess
    sunway: { value: new THREE.Vector3(-0.5, 0.62, 0.6).normalize() },
    lamps: { value: 0 },
    time: { value: 0 },
    focus: { value: new THREE.Vector2(0, 0) },
    cullRadius: { value: 10000 },
    land: { value: landPicture([[2, 56, 76, 16], [312, -22, 134, 114], [306, -304, 134, 108], [696, 604, 60, 60], [-84, 594, 60, 60], [-190, 226, 70, 56], [1086, 1111, 58, 66], [JEFFERSON, 1462, 180, 66], [345, 331, 26, 24], [700, 799, 48, 106], [462, 682, 66, 66], [188, 240, 36, 28], [-460, 487, 84, 100], [-210, 526, 66, 66], ...[-140, -40, 60, 140].map((s) => [...place(s, 100), 82, 82] as [number, number, number, number])], light ? 160 : 224) },
    clouds: { value: cloudPicture(rand, light ? 96 : 128) },
    board: { value: boards.picture },
  };
  // Rich detail on capable devices and phones; Light Mode and old weak GPUs keep the original shaders
  const richCity = useRichGraphics() ? { RICH_CITY: 1 } : {};
  const material = (vertexShader: string, fragmentShader: string, more: { defines?: Record<string, unknown> } & Record<string, unknown> = {}) =>
    new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, ...more, defines: { ...richCity, ...(more.defines ?? {}) } });
  const inWater = { defines: { IN_WATER: 1 } };

  // ---------- on land ----------
  const land = new THREE.Group();
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const city = new THREE.InstancedMesh(box, material(CITY_VERTEX, CITY), spots.length);
  const matrix = new THREE.Matrix4();
  spots.forEach(({ r, o, w, d, h, tone }, i) => {
    city.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(-r, 0, o));
    city.setColorAt(i, tone);
  });
  const treeSkin = material(TREE_VERTEX, TREES);
  const grove = (trees: Tree[], detail: number) => {
    const mesh = new THREE.InstancedMesh(leafLump(detail), treeSkin, trees.length);
    const turn = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const color = new THREE.Color();
    trees.forEach(({ at: [r, o], up: y, size, tone }, i) => {
      const shape = size * (0.92 + rand() * 0.16);
      mesh.setMatrixAt(i, matrix.compose(new THREE.Vector3(-r, y, o), turn.setFromAxisAngle(up, rand() * 6.3), new THREE.Vector3(shape, size, shape)));
      mesh.setColorAt(i, color.set(tone).multiplyScalar(0.8 + rand() * 0.4));
    });
    return mesh;
  };
  const wood = grove(far, 0);
  const townSkin = material(TOWN_VERTEX, TOWN);
  const landmarks = new THREE.Mesh(town.build(), townSkin);
  const boatTown = new Town();
  buildShowboat(boatTown);
  const boat = new THREE.Mesh(boatTown.build(), townSkin);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(4700, 64).rotateX(-Math.PI / 2), material(PLAIN_VERTEX, GROUND));
  const transit = buildTransit();
  const airportTerminal = buildAirportTerminal();
  const airportAirfield = buildAirportAirfield();
  const traffic = buildCityTraffic(light);
  const foliage = buildCityFoliage(town.taken, town.grounds, light);
  const streetscape = buildCityStreetscape(light);
  const highways = buildHighways(light);
  land.add(
    landmarks,
    city,
    grove(near, 1),
    wood,
    boat,
    ground,
    transit.group,
    airportTerminal.group,
    airportAirfield.group,
    traffic.group,
    foliage.group,
    streetscape.group,
    highways.group,
    buildLandmarkSigns(),
    new THREE.Mesh(boards.geometry, material(BOARD_VERTEX, BOARD))
  );
  land.position.y = STREET;

  // ---------- upside down in the river ----------
  const below = new THREE.Group();
  const wet = material(TOWN_VERTEX, TOWN, inWater);
  const wetTrees = new THREE.InstancedMesh(wood.geometry, material(TREE_VERTEX, TREES, inWater), mirrored);
  wetTrees.instanceMatrix = wood.instanceMatrix;
  wetTrees.instanceColor = wood.instanceColor;
  const wetBoat = new THREE.Mesh(boat.geometry, wet);
  below.add(new THREE.Mesh(landmarks.geometry, wet), wetTrees, wetBoat);
  below.scale.y = -1;
  below.position.y = STREET + 2 * WATER;

  // ---------- the hills, the sky and the top of the water ----------
  const ridge = (away: number, low: number, tall: number, seed: number) => {
    const steps = light ? 72 : 120;
    const position: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= steps; i += 1) {
      const t = (i / steps) * Math.PI * 2;
      const up = low + tall * (0.5 + 0.28 * Math.sin(t * 5 + seed) + 0.16 * Math.sin(t * 11 + seed * 2.3) + 0.1 * Math.sin(t * 23 + seed * 0.7) + 0.05 * Math.sin(t * 51 + seed));
      position.push(Math.sin(t) * away, 0, Math.cos(t) * away, Math.sin(t) * away, up, Math.cos(t) * away);
      if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geo.setIndex(index);
    return geo;
  };
  const hillside = material(PLAIN_VERTEX, HILLS, { side: THREE.DoubleSide });
  const hills = [new THREE.Mesh(ridge(4500, 86, 100, 1.3), hillside), new THREE.Mesh(ridge(3800, 48, 76, 4.1), hillside)];
  const sky = new THREE.Mesh(new THREE.SphereGeometry(5200, light ? 16 : 24, light ? 12 : 16), material(SKY_VERTEX, SKY, { side: THREE.BackSide, depthWrite: false }));
  // It goes over what's mirrored in it, so it can't wait for the see-through things: those are drawn after the whole city
  const top = new THREE.Mesh(
    new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2),
    material(PLAIN_VERTEX, RIVER_TOP, { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })
  );
  top.position.y = STREET + WATER;

  // After the house, which is in front of most of it
  land.add(...hills);

  // Split the district-sized joined meshes (Town landmarks, highways,
  // streetscape, foliage, filler buildings/trees) into ~300m cells so the
  // frustum can actually cull them. Same triangles/materials/transforms —
  // the picture is identical, the phone just stops vertex-shading the whole
  // city from indoors or looking the other way.
  splitCityCells(land);
  splitCityCells(below);
  // The river reflection only ever shows near the water: mirrored cells far
  // from either bank sit under opaque ground and can never be seen, so they
  // don't get drawn at all. (The showboat's reflection moves; it stays.)
  const corridor: [number, number][] = [...bank(true, 0), ...bank(false, 0)].map(([r, o]) => [-r, o]);
  const riverDist = (x: number, z: number) => {
    let best = Infinity;
    for (const [cx, cz] of corridor) {
      const d = Math.hypot(x - cx, z - cz);
      if (d < best) best = d;
    }
    return best;
  };
  for (const child of [...below.children]) {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || mesh === wetBoat) continue;
    const instanced = mesh as THREE.InstancedMesh;
    const sphere = instanced.isInstancedMesh ? instanced.boundingSphere : mesh.geometry.boundingSphere;
    if (!sphere) continue;
    const c = sphere.center;
    if (riverDist(c.x + mesh.position.x, c.z + mesh.position.z) - sphere.radius > 340 && c.y + sphere.radius < 70) below.remove(mesh); // tall towers still reflect
  }
  [land, below, sky, top].forEach((part, i) => {
    group.add(part);
    part.traverse((mesh) => {
      // An order on a group counts for more than the order of what's in it
      if (!(mesh as THREE.Mesh).isMesh) return;
      // Real bounds, so the whole city isn't drawn from indoors or into
      // every mirror pass facing away from it. The filler/trees shader only
      // ever shrinks instances toward their own base, so the unshrunk
      // bounds are a safe superset and the picture is identical. Meshes a
      // builder already marked frustumCulled=false stay that way: the
      // traffic instancing moves every frame, so its bounds would go stale.
      // The sky is centred on the camera in its shader, so it never culls.
      if (mesh === sky) mesh.frustumCulled = false;
      else if (mesh.frustumCulled) {
        const instanced = mesh as THREE.InstancedMesh;
        if (instanced.isInstancedMesh) instanced.computeBoundingSphere();
        else if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      }
      mesh.raycast = () => {};
      mesh.renderOrder = 1 + i;
    });
  });
  let disposed = false;
  const disposeAll = () => {
    if (disposed) return;
    disposed = true;
    uniforms.land.value.dispose();
    uniforms.clouds.value.dispose();
    uniforms.board.value.dispose();
    traffic.dispose();
    foliage.dispose();
    streetscape.dispose();
    highways.dispose();
    const seenTex = new Set<THREE.Texture>();
    group.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (!mat) continue;
        for (const val of Object.values(mat as unknown as Record<string, unknown>)) {
          if ((val as THREE.Texture)?.isTexture && !seenTex.has(val as THREE.Texture)) {
            const tex = val as THREE.Texture;
            seenTex.add(tex);
            const img = tex.image as HTMLCanvasElement | undefined;
            tex.dispose();
            if (img && typeof HTMLCanvasElement !== 'undefined' && img instanceof HTMLCanvasElement) {
              releaseCanvas(img);
            }
          }
        }
      }
    });
  };
  ground.material.addEventListener('dispose', disposeAll);

  // The showboat goes up the river past Broadway, out of sight, and round again
  const middle = bank(true, 65).map(([r, o]) => new THREE.Vector3(-r, WATER, o));
  const course = new THREE.CatmullRomCurve3(middle.slice(8, -6), false, 'centripetal');
  const long = course.getLength();
  const spot = new THREE.Vector3();
  const way = new THREE.Vector3();
  const sail = (time: number) => {
    const u = ((time * 3.2 + long * 0.36) % long) / long;
    course.getPointAt(u, spot);
    course.getTangentAt(u, way);
    [boat, wetBoat].forEach((b) => {
      b.position.copy(spot);
      // The front of it's at -x
      b.rotation.y = Math.atan2(way.z, -way.x);
    });
  };

  const bright = ({ r, g, b }: THREE.Color) => r * 0.2126 + g * 0.7152 + b * 0.0722;
  const blend = (to: THREE.Color, night: readonly [number, number, number], day: readonly [number, number, number], dusk: readonly [number, number, number], light: number, late: number) =>
    to.setRGB(
      THREE.MathUtils.lerp(night[0], THREE.MathUtils.lerp(day[0], dusk[0], late), light),
      THREE.MathUtils.lerp(night[1], THREE.MathUtils.lerp(day[1], dusk[1], late), light),
      THREE.MathUtils.lerp(night[2], THREE.MathUtils.lerp(day[2], dusk[2], late), light)
    );
  const NIGHT_AMB = [0.032, 0.044, 0.078] as const;
  const DAY_AMB = [0.44, 0.5, 0.6] as const;
  const DUSK_AMB = [0.25, 0.19, 0.24] as const;
  const NIGHT_SUN = [0.03, 0.04, 0.062] as const;
  const DAY_SUN = [1.02, 0.92, 0.75] as const;
  const DUSK_SUN = [0.7, 0.3, 0.13] as const;

  let lastLamps = -1;
  let lastLight = -1;
  let lastLate = -1;
  let lastDistantTick = -1;
  let lastAmbientTick = -1;
  let seededInitial = false;

  return {
    group,
    colliders: [
      ...spots.map(({ r, o, w, d }) => ({ r, o, halfW: w / 2, halfD: d / 2 })),
      ...town.taken.map(([r, o, halfW, halfD]) => ({ r, o, halfW, halfD })),
      ...transit.colliders,
      ...airportTerminal.colliders,
      ...airportAirfield.colliders,
      // Curbside parked traffic is solid too, and exempt from the street
      // carve (it sits in the street by design)
      ...traffic.parkedColliders.map((c) => ({ ...c, noCarve: true })),
      // Highways bring none: containment is boundary-based, decks must not block streets below
      ...highways.colliders,
    ],
    trafficSolidsNear: (x, z, yAboveStreet) => traffic.solidsNear(x, z, yAboveStreet),
    setSky: (over, horizon, player, focus, sunDir) => {
      uniforms.top.value.copy(over);
      uniforms.horizon.value.copy(horizon);
      // City shading follows the same sun the discs/light use, so lit
      // faces agree with the shadows instead of a fixed guess
      if (sunDir && sunDir.lengthSq() > 1e-6) {
        uniforms.sunway.value.copy(sunDir).normalize();
      }
      const light = THREE.MathUtils.smoothstep(bright(horizon), 0.05, 0.3);
      const late = 1 - THREE.MathUtils.smoothstep(bright(over), 0.03, 0.3);
      const lamps = Math.max(1 - light, late * 0.86);
      const lightingChanged =
        !seededInitial ||
        Math.abs(lamps - lastLamps) > 0.003 ||
        Math.abs(light - lastLight) > 0.003 ||
        Math.abs(late - lastLate) > 0.003;
      if (lightingChanged) {
        lastLamps = lamps;
        lastLight = light;
        lastLate = late;
        blend(uniforms.ambient.value, NIGHT_AMB, DAY_AMB, DUSK_AMB, light, late);
        blend(uniforms.sunlight.value, NIGHT_SUN, DAY_SUN, DUSK_SUN, light, late);
        uniforms.lamps.value = lamps;
        airportAirfield.update(lamps);
        foliage.update(lamps, uniforms.sunlight.value, uniforms.ambient.value);
        highways.update(lamps);
      }

      const now = performance.now() / 1000;
      uniforms.time.value = now;
      // Landmark radius follows Biggs: filler buildings, trees and street
      // detail outside it don't render; key landmarks (Town mesh, bridges,
      // highways, signs) always do, so the telescope still reads Nashville.
      if (focus) {
        uniforms.focus.value.set(-focus.x, focus.z);
        uniforms.cullRadius.value = focus.radius;
        const bnaNear = Math.hypot(-focus.x - 1150, focus.z + 270) < focus.radius + 500;
        airportTerminal.group.visible = bnaNear;
        airportAirfield.group.visible = bnaNear;
        // Mirrored city under the river: only drawn when Biggs is anywhere
        // near the water. Driving inland it was pure vertex cost.
        below.visible = riverDist(focus.x, focus.z) < 1500;
      }

      if (!seededInitial) {
        seededInitial = true;
        lastDistantTick = now;
        lastAmbientTick = now;
        sail(now);
        transit.update(now);
        traffic.update(now, uniforms.lamps.value, player, focus);
        streetscape.update(now, uniforms.lamps.value);
        return;
      }

      // Up at the villa / roof looking out over Nashville: pace distant city sims at ~15Hz
      // until the player descends to city level.
      if (!player) {
        if (now - lastDistantTick >= 0.066) {
          lastDistantTick = now;
          sail(now);
          transit.update(now);
          traffic.update(now, uniforms.lamps.value, null, focus);
          streetscape.update(now, uniforms.lamps.value);
        }
        return;
      }

      // Driving or walking in Nashville: keep nearby street/highway traffic at full frame rate
      traffic.update(now, uniforms.lamps.value, player, focus);

      // Pace distant transit/boat (~20Hz on mobile)
      if (!isMobileBuild || now - lastAmbientTick >= 0.05) {
        lastAmbientTick = now;
        sail(now);
        transit.update(now);
        streetscape.update(now, uniforms.lamps.value);
      }
    },
    dispose: disposeAll,
  };
}
