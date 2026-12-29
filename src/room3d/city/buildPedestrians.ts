/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { seeded } from '../../squads/shapes';
import { CITY_STREET_Y, cityGroundY } from '../cityDrive';
import { DEEPER } from '../houseSize';
import { BROADWAY, JEFFERSON } from './river';

export interface CityPedestriansHandle {
  group: THREE.Group;
  update: (
    time: number,
    player?: { x: number; y: number; z: number } | null
  ) => void;
  dispose: () => void;
}

/**
 * Palette of jacket/shirt colors applied per-instance via `InstancedMesh.setColorAt`.
 * Upper-body vertices carry `aTintMask = 1` with neutral white base color so these
 * hues read crisply, while skin, hair, shoes, and trousers preserve natural shading.
 */
const OUTFIT_COLORS = [
  0x2a9d8f, // teal
  0xf0e6d2, // cream
  0x8e2438, // burgundy
  0x3b6ea5, // denim
  0xe76f51, // coral
  0xd9a028, // mustard
  0x363c42, // charcoal
  0xe8b931, // gold
  0xf2f3f0, // white
];

interface PartSpec {
  geo: THREE.BufferGeometry;
  color: number;
  tintMask: number;
  shade?: (y: number) => number;
}

/**
 * Builds a single merged, vertex-colored ~1.72m stylized human silhouette facing `+Z`
 * with feet resting at `y = 0`. Carries an `aTintMask` attribute so `instanceColor`
 * tints jackets/shirts brightly without discoloring skin, hair, or shoes.
 */
function buildPedestrianGeometry(): THREE.BufferGeometry {
  const parts: PartSpec[] = [];
  const _color = new THREE.Color();

  const add = (
    geo: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    color: number,
    tintMask: number,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1,
    shade?: (vy: number) => number
  ) => {
    if (sx !== 1 || sy !== 1 || sz !== 1) geo.scale(sx, sy, sz);
    if (rx) geo.rotateX(rx);
    if (ry) geo.rotateY(ry);
    if (rz) geo.rotateZ(rz);
    geo.translate(x, y, z);
    const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
    if (geo.index) geo.dispose();
    parts.push({ geo: nonIndexed, color, tintMask, shade });
  };

  // Shoes (feet resting at y = 0, subtle mid-stride stance)
  add(new THREE.BoxGeometry(0.115, 0.09, 0.23), -0.10, 0.045, 0.06, 0x1e1d1c, 0.0);
  add(new THREE.BoxGeometry(0.115, 0.09, 0.23), 0.10, 0.045, -0.02, 0x1e1d1c, 0.0);

  // Trousers / legs (dark neutral slate with slight outfit-harmony tint)
  const legShade = (vy: number) => 0.82 + 0.22 * THREE.MathUtils.clamp((vy - 0.08) / 0.78, 0, 1);
  add(new THREE.BoxGeometry(0.145, 0.75, 0.165), -0.10, 0.46, 0.03, 0x3b404c, 0.22, -0.09, 0, 0, 1, 1, 1, legShade);
  add(new THREE.BoxGeometry(0.145, 0.75, 0.165), 0.10, 0.46, -0.03, 0x3b404c, 0.22, 0.09, 0, 0, 1, 1, 1, legShade);
  add(new THREE.BoxGeometry(0.36, 0.13, 0.205), 0, 0.84, 0, 0x353a45, 0.22);

  // Torso / jacket & tailored shoulders (white base + full instance color tint)
  const torsoShade = (vy: number) => 0.88 + 0.14 * THREE.MathUtils.clamp((vy - 0.86) / 0.54, 0, 1);
  add(new THREE.BoxGeometry(0.41, 0.50, 0.225), 0, 1.13, 0, 0xffffff, 1.0, 0, 0, 0, 1, 1, 1, torsoShade);
  add(new THREE.BoxGeometry(0.47, 0.12, 0.22), 0, 1.33, 0, 0xf7f7f7, 1.0);

  // Sleeves (counter-swinging slightly opposite the stride)
  add(new THREE.BoxGeometry(0.115, 0.44, 0.12), -0.285, 1.11, -0.02, 0xf2f2f2, 1.0, 0.14);
  add(new THREE.BoxGeometry(0.115, 0.44, 0.12), 0.285, 1.11, 0.03, 0xf2f2f2, 1.0, -0.14);

  // Hands (natural warm skin)
  add(new THREE.BoxGeometry(0.085, 0.10, 0.095), -0.285, 0.86, -0.055, 0xd4a484, 0.0);
  add(new THREE.BoxGeometry(0.085, 0.10, 0.095), 0.285, 0.86, 0.065, 0xd4a484, 0.0);

  // Neck & Head (natural warm skin, top ~1.71m)
  add(new THREE.CylinderGeometry(0.064, 0.074, 0.09, 6), 0, 1.425, 0, 0xc89677, 0.0);
  add(new THREE.IcosahedronGeometry(0.135, 1), 0, 1.57, 0.008, 0xd9aa8a, 0.0, 0, 0, 0, 0.92, 1.06, 0.98);

  // Hair cap (dark espresso, frames head cleanly to ~1.725m)
  add(
    new THREE.SphereGeometry(0.142, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.56),
    0,
    1.585,
    -0.006,
    0x2c2019,
    0.0,
    -0.15,
    0,
    0,
    0.94,
    1.0,
    1.02
  );

  const totalVerts = parts.reduce((sum, p) => sum + p.geo.getAttribute('position').count, 0);
  const pos = new Float32Array(totalVerts * 3);
  const nor = new Float32Array(totalVerts * 3);
  const col = new Float32Array(totalVerts * 3);
  const mask = new Float32Array(totalVerts);

  let offset = 0;
  for (const { geo, color, tintMask, shade } of parts) {
    const p = geo.getAttribute('position');
    const n = geo.getAttribute('normal');
    pos.set(p.array as Float32Array, offset * 3);
    nor.set(n.array as Float32Array, offset * 3);
    _color.set(color);
    for (let i = 0; i < p.count; i += 1) {
      const k = shade ? shade(p.getY(i)) : 1;
      const idx = (offset + i) * 3;
      col[idx] = _color.r * k;
      col[idx + 1] = _color.g * k;
      col[idx + 2] = _color.b * k;
      mask[offset + i] = tintMask;
    }
    offset += p.count;
    geo.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
  merged.setAttribute('aTintMask', new THREE.BufferAttribute(mask, 1));
  return merged;
}

function buildPedestrianMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.04,
  });
  mat.customProgramCacheKey = () => 'city-pedestrians-tint-v1';
  mat.onBeforeCompile = (shader: { vertexShader: string }) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aTintMask;')
      .replace(
        '#include <color_vertex>',
        [
          '#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )',
          '\tvColor = vec4( 1.0 );',
          '#endif',
          '#ifdef USE_COLOR_ALPHA',
          '\tvColor *= color;',
          '#elif defined( USE_COLOR )',
          '\tvColor.rgb *= color;',
          '#endif',
          '#ifdef USE_INSTANCING_COLOR',
          '\tvColor.rgb *= mix( vec3( 1.0 ), instanceColor.rgb, aTintMask );',
          '#endif',
        ].join('\n')
      );
  };
  return mat;
}

interface WalkSegment {
  /** Start point in city [right, out] metres */
  r0: number;
  o0: number;
  /** End point in city [right, out] metres */
  r1: number;
  o1: number;
  /** Half-width of lateral lane spread perpendicular to the segment */
  spread: number;
  /** Whether this segment traverses the Pedestrian Walking Bridge */
  onBridge?: boolean;
  /** Whether to group walkers into small social clusters (pairs/trios) */
  clustered?: boolean;
}

interface Walker {
  r0: number;
  o0: number;
  dr: number;
  do_: number;
  length: number;
  forwardYaw: number;
  speed: number;
  offset: number;
  bobPhase: number;
  scaleXZ: number;
  scaleY: number;
  onBridge: boolean;
  /** Distance round the there-and-back cycle right now (stateful, so they can stop) */
  cycle: number;
  /** 0 stopped .. 1 full walking pace, eased */
  pace: number;
  /** Sideways step-aside offset in scene XZ, eased back to 0 when clear */
  dodgeX: number;
  dodgeZ: number;
}

/**
 * Creates a walking segment offset laterally by `side` metres from centerline `a -> b`.
 */
function offsetSegment(
  ar: number,
  ao: number,
  br: number,
  bo: number,
  side: number,
  spread: number,
  onBridge = false,
  clustered = false
): WalkSegment {
  const dr = br - ar;
  const d0 = bo - ao;
  const len = Math.hypot(dr, d0);
  // Perpendicular unit vector matching bridges.ts `line()` convention: (-d0/len, dr/len)
  const pr = -d0 / len;
  const po = dr / len;
  return {
    r0: ar + pr * side,
    o0: ao + po * side,
    r1: br + pr * side,
    o1: bo + po * side,
    spread,
    onBridge,
    clustered,
  };
}

/**
 * Builds instanced sidewalk and bridge pedestrians across Nashville in a single
 * `InstancedMesh` draw call with zero per-frame allocations.
 */
export function buildCityPedestrians(light = false): CityPedestriansHandle {
  const rand = seeded(61507);
  const walkers: Walker[] = [];
  const colors: THREE.Color[] = [];

  const pickOutfitColor = (): THREE.Color => {
    const hex = OUTFIT_COLORS[Math.floor(rand() * OUTFIT_COLORS.length)];
    return new THREE.Color(hex).multiplyScalar(0.9 + rand() * 0.16);
  };

  const spawnOnSegments = (segments: WalkSegment[], total: number) => {
    const segLengths = segments.map((s) => Math.hypot(s.r1 - s.r0, s.o1 - s.o0));
    const totalLen = segLengths.reduce((a, b) => a + b, 0);

    let remaining = total;
    while (remaining > 0) {
      // Pick segment weighted by length
      let pick = rand() * totalLen;
      let seg = segments[segments.length - 1];
      for (let i = 0; i < segments.length; i += 1) {
        pick -= segLengths[i];
        if (pick <= 0) {
          seg = segments[i];
          break;
        }
      }

      const dr = seg.r1 - seg.r0;
      const do_ = seg.o1 - seg.o0;
      const length = Math.hypot(dr, do_);
      const ur = dr / length;
      const uo = do_ / length;
      const pr = -uo;
      const po = ur;
      // In scene space: x = -r, z = o, so direction is (-dr, do_)
      const forwardYaw = Math.atan2(-dr, do_);

      // Decide cluster size: pairs/trios on bustling sidewalks, mostly solo/pairs elsewhere
      const wantCluster = seg.clustered && remaining >= 2 && rand() < 0.62;
      const clusterSize = wantCluster ? (remaining >= 3 && rand() < 0.34 ? 3 : 2) : 1;

      const baseSpeed = 1.1 + rand() * 0.5; // 1.1 .. 1.6 m/s
      const baseOffset = rand() * (2 * length);
      const baseLat = (rand() * 2 - 1) * Math.max(0, seg.spread - (clusterSize > 1 ? 0.32 : 0));

      for (let m = 0; m < clusterSize; m += 1) {
        const latShift =
          clusterSize === 1
            ? baseLat
            : THREE.MathUtils.clamp(baseLat + (m - (clusterSize - 1) * 0.5) * 0.52, -seg.spread, seg.spread);
        const alongShift = m === 0 ? 0 : (m * 0.65 + rand() * 0.45) * (baseOffset < length ? -1 : 1);
        const r0 = seg.r0 + pr * latShift;
        const o0 = seg.o0 + po * latShift;

        walkers.push({
          r0,
          o0,
          dr,
          do_,
          length,
          forwardYaw,
          speed: baseSpeed,
          offset: ((baseOffset + alongShift) % (2 * length) + 2 * length) % (2 * length),
          bobPhase: rand() * Math.PI * 2,
          scaleXZ: 0.92 + rand() * 0.14,
          scaleY: 0.92 + rand() * 0.15,
          onBridge: Boolean(seg.onBridge),
          cycle: ((baseOffset + alongShift) % (2 * length) + 2 * length) % (2 * length),
          pace: 1,
          dodgeX: 0,
          dodgeZ: 0,
        });
        colors.push(pickOutfitColor());
      }
      remaining -= clusterSize;
    }
  };

  // 1. Lower Broadway sidewalks (east & west, r = -6 ± 10.0..11.4, o = 235..615)
  // Split cleanly between downtown cross-streets (o = 214, 292, 370, 448, 526, 604)
  // so pedestrians stay strictly on sidewalks and never step into live car lanes.
  const broadwayBlocks: [number, number][] = [
    [235, 281],
    [303, 359],
    [381, 437],
    [459, 515],
    [537, 593],
  ];
  const broadwaySegments: WalkSegment[] = [];
  for (const side of [-1, 1]) {
    const rCenter = BROADWAY.right + side * 10.7; // spreads ±0.6 -> 10.1..11.3m off Broadway centerline
    for (const [oA, oB] of broadwayBlocks) {
      broadwaySegments.push({ r0: rCenter, o0: oA, r1: rCenter, o1: oB, spread: 0.6, clustered: true });
    }
  }
  spawnOnSegments(broadwaySegments, light ? 36 : 68);

  // 2. John Seigenthaler Pedestrian Bridge ([50, 26] -> [-62, 228])
  // Edges ±3.8m off centerline (safely inside ±5.4m steel railings & outside center lane)
  const bridgeStartR = 50;
  const bridgeStartO = 26;
  const bridgeEndR = -62;
  const bridgeEndO = 228;
  // Trim 2% at each ramp end so walkers stay cleanly on the bridge approaches
  const br0 = THREE.MathUtils.lerp(bridgeStartR, bridgeEndR, 0.02);
  const bo0 = THREE.MathUtils.lerp(bridgeStartO, bridgeEndO, 0.02);
  const br1 = THREE.MathUtils.lerp(bridgeStartR, bridgeEndR, 0.98);
  const bo1 = THREE.MathUtils.lerp(bridgeStartO, bridgeEndO, 0.98);
  const bridgeSegments: WalkSegment[] = [
    offsetSegment(br0, bo0, br1, bo1, -3.8, 0.35, true, true),
    offsetSegment(br0, bo0, br1, bo1, 3.8, 0.35, true, true),
  ];
  spawnOnSegments(bridgeSegments, light ? 15 : 28);

  // 3. Downtown Riverfront Park, Riverfront Station & Elizabeth Duff Transit Center
  const riverfrontTransitSegments: WalkSegment[] = [
    // Central Riverfront Park promenade along top of the stone steps overlooking the river
    { r0: 7, o0: 202.8, r1: 60, o1: 202.8, spread: 1.1, clustered: true },
    // West Riverfront Park segments (clear of r = -84 avenue, Pedestrian Bridge, and Broadway)
    { r0: -73, o0: 202.5, r1: -57, o1: 202.5, spread: 1.0, clustered: false },
    { r0: -35, o0: 202.5, r1: -18, o1: 202.5, spread: 1.0, clustered: true },
    // East Riverfront Park (east of 1st Ave r = 72, on dry bank)
    { r0: 83, o0: 202.5, r1: 96, o1: 202.5, spread: 0.9, clustered: false },
    // Riverfront Station commuter walkway (south side of WeGo Star station, clear of tracks)
    { r0: 38, o0: 260.2, r1: 61, o1: 260.2, spread: 0.8, clustered: true },
    // Elizabeth Duff Transit Center (WeGo Central) front bus plaza sidewalk
    { r0: 180, o0: 381.8, r1: 217, o1: 381.8, spread: 0.9, clustered: true },
  ];
  spawnOnSegments(riverfrontTransitSegments, light ? 12 : 22);

  // 4. East Bank Riverfront Promenade (o ≈ 32..35, clear of elevator exit, roads & Arts Center)
  const eastBankSegments: WalkSegment[] = [
    // West of r = -6 avenue
    { r0: -28, o0: 33.8, r1: -17, o1: 33.8, spread: 0.8, clustered: false },
    // Main East Bank promenade between elevator exit line (r = 9.28) and Pedestrian Bridge foot
    { r0: 15, o0: 33.8, r1: 39, o1: 33.8, spread: 0.9, clustered: true },
    // East of Performing Arts Center & r = 150 avenue
    { r0: 161, o0: 33.8, r1: 184, o1: 33.8, spread: 0.8, clustered: false },
  ];
  spawnOnSegments(eastBankSegments, light ? 8 : 14);

  // 5. Jefferson Street / Fisk / TSU sidewalks (r = 1008 ± 10.2, o = 880..1360)
  // Split cleanly between cross-streets (o = 916, 994, 1072, 1150, 1228, 1306)
  const jeffersonBlocks: [number, number][] = [
    [880, 905],
    [927, 983],
    [1005, 1061],
    [1083, 1139],
    [1161, 1217],
    [1239, 1295],
    [1317, 1359],
  ];
  const jeffersonSegments: WalkSegment[] = [];
  for (const side of [-1, 1]) {
    const rCenter = JEFFERSON + side * 10.55; // 10.2..10.9m off centerline: clear of 10m bridge ramp & 13m shops
    for (const [oA, oB] of jeffersonBlocks) {
      jeffersonSegments.push({ r0: rCenter, o0: oA, r1: rCenter, o1: oB, spread: 0.35, clustered: true });
    }
  }
  spawnOnSegments(jeffersonSegments, light ? 9 : 18);

  const count = walkers.length;
  const geometry = buildPedestrianGeometry();
  const material = buildPedestrianMaterial();
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;

  for (let i = 0; i < count; i += 1) {
    mesh.setColorAt(i, colors[i]);
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  const group = new THREE.Group();
  group.name = 'cityPedestrians';
  group.add(mesh);

  // Pre-allocated scratch math objects: zero heap allocations per frame
  const _mat = new THREE.Matrix4();
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _scale = new THREE.Vector3();
  const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

  // Stateful walking: each person keeps their place on their route so they can
  // stop and step aside for Biggs's car instead of walking through it. Only
  // the gap since the last update is used, clamped like the traffic.
  let lastTime: number | null = null;
  const update = (
    time: number,
    player?: { x: number; y: number; z: number } | null
  ) => {
    const dt = lastTime === null ? 0 : Math.min(0.1, Math.max(0, time - lastTime));
    lastTime = time;
    for (let i = 0; i < count; i += 1) {
      const w = walkers[i];
      const len = w.length;
      const twoLen = len * 2;

      // Where they are right now, in scene XZ (x = -r, z = o)
      const uNow = w.cycle < len ? w.cycle / len : (twoLen - w.cycle) / len;
      const sceneX = -(w.r0 + w.dr * uNow) + w.dodgeX;
      const sceneZ = w.o0 + w.do_ * uNow + w.dodgeZ;

      let wantPace = 1;
      let wantDodgeX = 0;
      let wantDodgeZ = 0;
      if (player) {
        const groundY = w.onBridge
          ? cityGroundY(-(w.r0 + w.dr * uNow), w.o0 + w.do_ * uNow + DEEPER) - CITY_STREET_Y
          : 0;
        const dx = sceneX - player.x;
        const dz = sceneZ - player.z;
        const dist = Math.hypot(dx, dz);
        if (Math.abs(player.y - groundY) < 3.2 && dist < 6.5) {
          // Ease to a stop well clear of the car, stepping away from it
          wantPace = Math.min(1, Math.max(0, (dist - 2.6) / 2.6));
          if (dist > 0.01 && dist < 4.2) {
            const step = Math.min(0.85, (4.2 - dist) * 0.45);
            wantDodgeX = (dx / dist) * step;
            wantDodgeZ = (dz / dist) * step;
          }
        }
      }
      if (dt > 0) {
        const ease = 1 - Math.exp(-5 * dt);
        w.pace += (wantPace - w.pace) * ease;
        w.dodgeX += (wantDodgeX - w.dodgeX) * ease;
        w.dodgeZ += (wantDodgeZ - w.dodgeZ) * ease;
        w.cycle = (w.cycle + w.speed * w.pace * dt) % twoLen;
      }

      const cycle = w.cycle;
      const forward = cycle < len;
      const u = forward ? cycle / len : (twoLen - cycle) / len;
      const r = w.r0 + w.dr * u;
      const o = w.o0 + w.do_ * u;

      // Smooth direction flip over a short turnaround zone near each segment end
      const turnDist = Math.min(1.2, len * 0.12);
      let yaw: number;
      if (cycle > len - turnDist && cycle < len + turnDist) {
        const k = (cycle - (len - turnDist)) / (2 * turnDist);
        const sm = k * k * (3 - 2 * k);
        yaw = w.forwardYaw + Math.PI * sm;
      } else if (cycle > twoLen - turnDist) {
        const k = (cycle - (twoLen - turnDist)) / (2 * turnDist);
        const sm = k * k * (3 - 2 * k);
        yaw = w.forwardYaw + Math.PI + Math.PI * sm;
      } else if (cycle < turnDist) {
        const k = (cycle + turnDist) / (2 * turnDist);
        const sm = k * k * (3 - 2 * k);
        yaw = w.forwardYaw + Math.PI + Math.PI * sm;
      } else {
        yaw = forward ? w.forwardYaw : w.forwardYaw + Math.PI;
      }

      const groundY = w.onBridge ? cityGroundY(-r, o + DEEPER) - CITY_STREET_Y : 0;
      const phase = time * (w.speed * 3.4) + w.bobPhase;
      const bob = Math.abs(Math.sin(phase)) * 0.055 * w.pace;
      const sway = Math.sin(phase) * 0.042 * w.pace;

      _pos.set(-r + w.dodgeX, groundY + bob, o + w.dodgeZ);
      _euler.set(0, yaw, sway);
      _quat.setFromEuler(_euler);
      _scale.set(w.scaleXZ, w.scaleY, w.scaleXZ);
      _mat.compose(_pos, _quat, _scale);
      mesh.setMatrixAt(i, _mat);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  // Populate initial transforms immediately
  update(0);

  const dispose = () => {
    mesh.dispose();
    geometry.dispose();
    material.dispose();
  };

  return { group, update, dispose };
}
