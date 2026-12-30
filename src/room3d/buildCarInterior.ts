/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { softBox } from './softBox';
import { batchStatic, TAP_ONLY_LAYER } from './staticBatch';
import { BODY, drawnSurface, fitText, HEADING, type DrawnSurface } from './wallPictures';
import { drawMiniMap, type MiniMapCar } from './miniMapDraw';
import { formatNavDistance, type NavRoute } from './cityNav';

export type CarInteriorKind = 'Lifted Dually' | 'Maybach Two-Tone' | 'Turquoise Supercar';

export interface CarNavScreenState {
  route: NavRoute;
  instruction: string;
  instructionIn: number;
  remaining: number;
  turn: -1 | 0 | 1;
  x: number;
  z: number;
  y: number;
  yaw: number;
  cars: MiniMapCar[];
}

export interface CarInteriorUpdateState {
  mph: number;
  rpm: number;
  stationName: string | null;
  stationDial?: string;
  stationColor?: string;
  radioPlaying: boolean;
  isNight: boolean;
  /** GPS route for the centre screen, like a newer car's nav; null shows the radio */
  nav?: CarNavScreenState | null;
}

export interface CarInteriorHandle {
  group: THREE.Group;
  steeringWheel: THREE.Group;
  radioScreen: THREE.Mesh;
  driverEye: { x: number; y: number; z: number };
  seat: { x: number; y: number; z: number; scale: number };
  update: (state: CarInteriorUpdateState) => void;
}

interface InteriorLayout {
  driverEye: { x: number; y: number; z: number };
  seat: { x: number; y: number; z: number; scale: number };
  driverX: number;
  halfWidth: number;
  floorY: number;
  floorZMin: number;
  floorZMax: number;
  dashY: number;
  dashHeight: number;
  dashZBack: number;
  dashZFront: number;
  dashWidth: number;
  clusterCenter: [number, number, number];
  clusterSize: [number, number];
  wheelCenter: [number, number, number];
  wheelRadius: number;
  wheelTiltX: number;
  radioCenter: [number, number, number];
  radioSize: [number, number];
  radioYawTowardDriver: number;
  consoleY: number;
  consoleWidth: number;
  consoleZMin: number;
  consoleZMax: number;
  shifterZ: number;
  seatBackZ: number;
  seatTopY: number;
  headrestY: number;
  pillarBottom: [number, number, number];
  pillarTop: [number, number, number];
  pillarRadius: number;
  headerY: number;
  headerZ: number;
  headerWidth: number;
  mirrorPos: [number, number, number];
  doorCardX: number;
  doorCardY: number;
  doorCardZMin: number;
  doorCardZMax: number;
  maxMph: number;
  maxRpm: number;
  badgeText: string;
  accentHex: string;
  accentSecondaryHex: string;
  palette: {
    dashPrimary: number;
    dashUpper: number;
    trim: number;
    trimRoughness: number;
    trimMetalness: number;
    metal: number;
    darkPlastic: number;
    floor: number;
    seatPrimary: number;
    seatBolster: number;
    led: number;
    marker: number;
    headliner: number;
  };
}

const LAYOUTS: Record<CarInteriorKind, InteriorLayout> = {
  'Lifted Dually': {
    driverEye: { x: 0.26, y: 1.5, z: 0.02 },
    seat: { x: 0.26, y: 0.8, z: -0.01, scale: 0.55 },
    driverX: 0.26,
    halfWidth: 0.48,
    floorY: 1.208,
    floorZMin: -0.44,
    floorZMax: 0.72,
    dashY: 1.255,
    dashHeight: 0.095,
    dashZBack: 0.48,
    dashZFront: 0.66,
    dashWidth: 0.88,
    clusterCenter: [0.26, 1.35, 0.53],
    clusterSize: [0.23, 0.082],
    wheelCenter: [0.26, 1.335, 0.41],
    wheelRadius: 0.102,
    wheelTiltX: 0.34,
    radioCenter: [0.0, 1.33, 0.505],
    radioSize: [0.185, 0.105],
    radioYawTowardDriver: 0.16,
    consoleY: 1.245,
    consoleWidth: 0.2,
    consoleZMin: -0.34,
    consoleZMax: 0.47,
    shifterZ: 0.26,
    seatBackZ: -0.17,
    seatTopY: 1.43,
    headrestY: 1.505,
    pillarBottom: [0.455, 1.24, 0.64],
    pillarTop: [0.435, 1.59, 0.46],
    pillarRadius: 0.015,
    headerY: 1.605,
    headerZ: 0.455,
    headerWidth: 0.86,
    mirrorPos: [0.0, 1.555, 0.415],
    doorCardX: 0.46,
    doorCardY: 1.255,
    doorCardZMin: -0.36,
    doorCardZMax: 0.52,
    maxMph: 120,
    maxRpm: 6500,
    badgeText: 'WCLUB 717 · DUALLY',
    accentHex: '#19C5BE',
    accentSecondaryHex: '#D8B15A',
    palette: {
      dashPrimary: 0x1d2228,
      dashUpper: 0x171b20,
      trim: 0xd8b15a,
      trimRoughness: 0.28,
      trimMetalness: 0.82,
      metal: 0xdce4ec,
      darkPlastic: 0x121519,
      floor: 0x15181c,
      seatPrimary: 0x22272e,
      seatBolster: 0x171b20,
      led: 0x19c5be,
      marker: 0xd8b15a,
      headliner: 0x262a30,
    },
  },
  'Maybach Two-Tone': {
    driverEye: { x: 0.22, y: 0.88, z: -0.1 },
    // Head clearance: seated head top is seat.y + scale * 1.45 (see
    // BIGGS_SEATED_HEAD_TOP) = 0.91, under the detailed roof at 1.04.
    // At y 0.25 / scale 0.55 his hair sat at 1.05, through the roof.
    seat: { x: 0.22, y: 0.16, z: -0.13, scale: 0.52 },
    driverX: 0.22,
    halfWidth: 0.4,
    floorY: 0.555,
    floorZMin: -0.42,
    floorZMax: 0.46,
    dashY: 0.63,
    dashHeight: 0.095,
    dashZBack: 0.30,
    dashZFront: 0.45,
    dashWidth: 0.78,
    clusterCenter: [0.22, 0.71, 0.355],
    clusterSize: [0.205, 0.072],
    wheelCenter: [0.22, 0.715, 0.225],
    wheelRadius: 0.092,
    wheelTiltX: 0.3,
    radioCenter: [0.0, 0.695, 0.335],
    radioSize: [0.165, 0.094],
    radioYawTowardDriver: 0.14,
    consoleY: 0.605,
    consoleWidth: 0.175,
    consoleZMin: -0.36,
    consoleZMax: 0.30,
    shifterZ: 0.12,
    seatBackZ: -0.29,
    seatTopY: 0.78,
    headrestY: 0.85,
    pillarBottom: [0.39, 0.645, 0.41],
    pillarTop: [0.315, 0.895, 0.14],
    pillarRadius: 0.013,
    headerY: 0.91,
    headerZ: 0.135,
    headerWidth: 0.61,
    mirrorPos: [0.0, 0.875, 0.18],
    doorCardX: 0.405,
    doorCardY: 0.625,
    doorCardZMin: -0.36,
    doorCardZMax: 0.34,
    maxMph: 160,
    maxRpm: 7000,
    badgeText: 'MAYBACH · WCLUB',
    accentHex: '#F3C77C',
    accentSecondaryHex: '#C98A6B',
    palette: {
      dashPrimary: 0xe6d8c5,
      dashUpper: 0x3b2820,
      trim: 0x9b644a,
      trimRoughness: 0.2,
      trimMetalness: 0.68,
      metal: 0xe8edf2,
      darkPlastic: 0x1b1716,
      floor: 0x2a221d,
      seatPrimary: 0xeadcc9,
      seatBolster: 0xd8c3a8,
      led: 0xf6c878,
      marker: 0xc98a6b,
      headliner: 0xdfd3c2,
    },
  },
  'Turquoise Supercar': {
    driverEye: { x: 0.21, y: 0.70, z: -0.10 },
    // Head clearance: seat.y + scale * 1.45 = 0.78, under the detailed
    // canopy top at 0.84. At y -0.06 / scale 0.76 his head sat at 1.04,
    // ~20cm through the canopy in chase view.
    seat: { x: 0.21, y: 0, z: -0.08, scale: 0.54 },
    driverX: 0.21,
    halfWidth: 0.385,
    floorY: 0.415,
    floorZMin: -0.38,
    floorZMax: 0.41,
    dashY: 0.49,
    dashHeight: 0.084,
    dashZBack: 0.245,
    dashZFront: 0.39,
    dashWidth: 0.74,
    clusterCenter: [0.21, 0.562, 0.295],
    clusterSize: [0.195, 0.066],
    wheelCenter: [0.21, 0.568, 0.185],
    wheelRadius: 0.084,
    wheelTiltX: 0.26,
    radioCenter: [0.0, 0.548, 0.285],
    radioSize: [0.15, 0.086],
    radioYawTowardDriver: 0.22,
    consoleY: 0.47,
    consoleWidth: 0.16,
    consoleZMin: -0.33,
    consoleZMax: 0.25,
    shifterZ: 0.09,
    seatBackZ: -0.28,
    seatTopY: 0.635,
    headrestY: 0.685,
    pillarBottom: [0.375, 0.505, 0.335],
    pillarTop: [0.295, 0.705, 0.055],
    pillarRadius: 0.012,
    headerY: 0.72,
    headerZ: 0.055,
    headerWidth: 0.56,
    mirrorPos: [0.0, 0.708, 0.095],
    doorCardX: 0.39,
    doorCardY: 0.485,
    doorCardZMin: -0.32,
    doorCardZMax: 0.28,
    maxMph: 210,
    maxRpm: 9000,
    badgeText: 'EXOTIC · 717 GT',
    accentHex: '#1CE3F5',
    accentSecondaryHex: '#FF4B5C',
    palette: {
      dashPrimary: 0x161a20,
      dashUpper: 0x12151a,
      trim: 0x19c9dc,
      trimRoughness: 0.26,
      trimMetalness: 0.62,
      metal: 0xd0dae2,
      darkPlastic: 0x0e1116,
      floor: 0x101318,
      seatPrimary: 0x181c23,
      seatBolster: 0x12161c,
      led: 0x1ce3f5,
      marker: 0x1ce3f5,
      headliner: 0x1a1e24,
    },
  },
};

/**
 * Top of Biggs's hair in the seated 'work' driving pose, unscaled, above
 * his root: pelvis 0.555 + torso/head offsets + hair cap ≈ 1.45. A car's
 * seat must keep seat.y + seat.scale * this under its roof/canopy top.
 */
export const BIGGS_SEATED_HEAD_TOP = 1.45;

/** The seat placement for a car kind, for headless clearance checks */
export const carSeatFor = (kind: CarInteriorKind): { x: number; y: number; z: number; scale: number } => ({
  ...LAYOUTS[kind].seat,
});

function prepPart(obj: THREE.Object3D) {
  if ((obj as THREE.Mesh).isMesh) {
    obj.castShadow = false;
    obj.receiveShadow = false;
  }
}

function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
  prepPart(mesh);
  parent.add(mesh);
  return mesh;
}

/** Cylinder connecting two exact 3D points (used for sleek A-pillars & stalks). */
function addStrut(
  parent: THREE.Object3D,
  a: [number, number, number],
  b: [number, number, number],
  rBottom: number,
  rTop: number,
  mat: THREE.Material,
  radialSegments = 8
): THREE.Mesh {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const dir = new THREE.Vector3().subVectors(vb, va);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(rTop, rBottom, len, radialSegments);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(va).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  prepPart(mesh);
  parent.add(mesh);
  return mesh;
}

/** Paints the steering wheel center boss W Club emblem once. */
function makeWheelEmblemSurface(kind: CarInteriorKind, layout: InteriorLayout): DrawnSurface {
  const surf = drawnSurface(128, 128);
  surf.paint((ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const bg = ctx.createRadialGradient(cx, cy - 10, 6, cx, cy, w * 0.48);
    if (kind === 'Maybach Two-Tone') {
      bg.addColorStop(0, '#4a3126');
      bg.addColorStop(1, '#1d1410');
    } else if (kind === 'Turquoise Supercar') {
      bg.addColorStop(0, '#13262c');
      bg.addColorStop(1, '#0a0f14');
    } else {
      bg.addColorStop(0, '#103437');
      bg.addColorStop(1, '#0b1518');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = layout.accentSecondaryHex;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.42, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = layout.accentHex;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.34, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = `800 44px ${HEADING}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('W', cx, cy - 4);

    ctx.fillStyle = layout.accentHex;
    ctx.font = `700 16px ${BODY}`;
    ctx.fillText('717', cx, cy + 28);
  });
  return surf;
}

/** Paints the live dual-dial instrument cluster (speedo + tach + digital MPH + gear). */
function paintCluster(
  surf: DrawnSurface,
  kind: CarInteriorKind,
  layout: InteriorLayout,
  mph: number,
  rpm: number,
  gear: string,
  isNight: boolean
) {
  surf.paint((ctx, w, h) => {
    // Rich dark instrument backing
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    if (kind === 'Maybach Two-Tone') {
      bg.addColorStop(0, isNight ? '#120d0a' : '#1b1410');
      bg.addColorStop(1, '#090706');
    } else if (kind === 'Turquoise Supercar') {
      bg.addColorStop(0, isNight ? '#061116' : '#0b161c');
      bg.addColorStop(1, '#05080c');
    } else {
      bg.addColorStop(0, isNight ? '#081719' : '#101d20');
      bg.addColorStop(1, '#070b0e');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle top accent hairline
    ctx.fillStyle = layout.accentHex;
    ctx.globalAlpha = isNight ? 0.9 : 0.65;
    ctx.fillRect(14, 6, w - 28, 3);
    ctx.globalAlpha = 1;

    const absMph = Math.min(layout.maxMph, Math.max(0, Math.abs(mph)));
    const clampedRpm = Math.min(layout.maxRpm, Math.max(600, rpm));
    const speedRatio = absMph / layout.maxMph;
    const rpmRatio = clampedRpm / layout.maxRpm;

    const startA = Math.PI * 0.78;
    const endA = Math.PI * 2.22;
    const sweep = endA - startA;

    const drawDial = (
      cx: number,
      cy: number,
      r: number,
      ratio: number,
      label: string,
      valueText: string,
      accent: string,
      redlineStart?: number
    ) => {
      // Outer metallic bezel ring
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      // Track arc
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, r - 9, startA, endA);
      ctx.stroke();

      // Redline zone on tachometer
      if (redlineStart !== undefined) {
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.72)';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(cx, cy, r - 9, startA + sweep * redlineStart, endA);
        ctx.stroke();
      }

      // Active glowing sweep arc
      if (ratio > 0.01) {
        ctx.strokeStyle = accent;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(cx, cy, r - 9, startA, startA + sweep * ratio);
        ctx.stroke();
      }

      // Tick marks
      const ticks = 8;
      for (let i = 0; i <= ticks; i++) {
        const a = startA + (i / ticks) * sweep;
        const inner = r - 18;
        const outer = r - 5;
        ctx.strokeStyle = redlineStart !== undefined && i / ticks >= redlineStart ? '#ff5c6c' : 'rgba(255,255,255,0.68)';
        ctx.lineWidth = i % 2 === 0 ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
        ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
        ctx.stroke();
      }

      // Glowing needle
      const na = startA + sweep * ratio;
      ctx.strokeStyle = kind === 'Maybach Two-Tone' ? '#F6C878' : '#FF4D5A';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(na) * 8, cy - Math.sin(na) * 8);
      ctx.lineTo(cx + Math.cos(na) * (r - 14), cy + Math.sin(na) * (r - 14));
      ctx.stroke();

      // Hub cap
      ctx.fillStyle = '#e5ebf0';
      ctx.beginPath();
      ctx.arc(cx, cy, 6, 0, Math.PI * 2);
      ctx.fill();

      // Readout under hub
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.font = `700 12px ${BODY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, cy + 22);

      ctx.fillStyle = '#ffffff';
      ctx.font = `800 16px ${HEADING}`;
      ctx.fillText(valueText, cx, cy + 38);
    };

    // Left dial: Speedometer, Right dial: Tachometer
    const dialR = 54;
    const dialY = h * 0.54;
    drawDial(78, dialY, dialR, speedRatio, 'MPH', `${Math.round(absMph)}`, layout.accentHex);
    drawDial(
      w - 78,
      dialY,
      dialR,
      rpmRatio,
      'RPM',
      `${(clampedRpm / 1000).toFixed(1)}k`,
      layout.accentSecondaryHex,
      0.8
    );

    // Center digital telemetry display
    const midX = w / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(midX - 54, 22, 108, h - 36);
    ctx.strokeStyle = isNight ? layout.accentHex : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(midX - 54, 22, 108, h - 36);

    // Shift-light LED bar on Supercar
    if (kind === 'Turquoise Supercar') {
      const bars = 6;
      const lit = Math.round(rpmRatio * bars);
      for (let i = 0; i < bars; i++) {
        ctx.fillStyle = i < lit ? (i >= 4 ? '#ff4b5c' : '#1ce3f5') : 'rgba(255,255,255,0.12)';
        ctx.fillRect(midX - 44 + i * 15, 29, 11, 6);
      }
    } else {
      ctx.fillStyle = layout.accentSecondaryHex;
      ctx.font = `700 10px ${BODY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(layout.badgeText, midX, 34);
    }

    // Crisp central digital MPH
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 42px ${HEADING}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(absMph)}`, midX, 78);

    ctx.fillStyle = layout.accentHex;
    ctx.font = `700 11px ${BODY}`;
    ctx.fillText('MPH', midX, 104);

    // Gear badge pill
    const pillW = 46;
    const pillH = 22;
    ctx.fillStyle = gear === 'D' ? layout.accentHex : gear === 'R' ? '#ef4444' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.roundRect(midX - pillW / 2, 116, pillW, pillH, 6);
    ctx.fill();

    ctx.fillStyle = gear === 'P' ? '#ffffff' : '#081014';
    ctx.font = `800 14px ${HEADING}`;
    ctx.fillText(gear, midX, 128);
  });
}

/** Paints the center infotainment / WCLUB 717 FM car radio head unit screen. */
function paintRadioScreen(
  surf: DrawnSurface,
  kind: CarInteriorKind,
  layout: InteriorLayout,
  stationName: string | null,
  stationDial: string | undefined,
  stationColor: string | undefined,
  radioPlaying: boolean,
  isNight: boolean
) {
  surf.paint((ctx, w, h) => {
    const accent = stationColor || layout.accentHex;

    // Deep glossy infotainment backdrop
    const bg = ctx.createLinearGradient(0, 0, w, h);
    if (kind === 'Maybach Two-Tone') {
      bg.addColorStop(0, isNight ? '#19110d' : '#241812');
      bg.addColorStop(1, '#0b0807');
    } else if (kind === 'Turquoise Supercar') {
      bg.addColorStop(0, isNight ? '#07161c' : '#0c1f26');
      bg.addColorStop(1, '#05090d');
    } else {
      bg.addColorStop(0, isNight ? '#0a2528' : '#0e3034');
      bg.addColorStop(1, '#071215');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle radial glow behind station card
    const glow = ctx.createRadialGradient(w * 0.25, h * 0.45, 10, w * 0.3, h * 0.45, w * 0.65);
    glow.addColorStop(0, `${accent}44`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Top status bar
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(0, 0, w, 36);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 35, w, 2.5);

    ctx.fillStyle = '#D8B15A';
    ctx.font = `800 16px ${HEADING}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('WCLUB 717 FM', 16, 19);

    // Live / Standby status pill top-right
    const statusLabel = radioPlaying ? 'ON AIR' : stationName ? 'PAUSED' : 'FM READY';
    const pillColor = radioPlaying ? '#10b981' : stationName ? '#d8b15a' : 'rgba(255,255,255,0.22)';
    ctx.fillStyle = pillColor;
    ctx.beginPath();
    ctx.roundRect(w - 102, 7, 88, 22, 11);
    ctx.fill();
    ctx.fillStyle = radioPlaying || stationName ? '#061214' : '#ffffff';
    ctx.font = `800 12px ${BODY}`;
    ctx.textAlign = 'center';
    ctx.fillText(statusLabel, w - 58, 19);

    // Main station display card
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.beginPath();
    ctx.roundRect(14, 48, w - 28, 114, 14);
    ctx.fill();
    ctx.strokeStyle = `${accent}99`;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Left vertical accent color bar
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(22, 58, 8, 94, 4);
    ctx.fill();

    // Frequency / dial badge
    const dialText = stationDial ? `${stationDial} FM` : stationName ? '717.0 FM' : 'NASHVILLE FM';
    ctx.fillStyle = accent;
    ctx.font = `800 15px ${BODY}`;
    ctx.textAlign = 'left';
    ctx.fillText(dialText, 42, 76);

    // Active station title
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 26px ${HEADING}`;
    const title = fitText(ctx, stationName || 'Tap Radio to Tune', w - 74);
    ctx.fillText(title, 42, 108);

    // Styled equalizer bars + subline
    const eqY = 148;
    const eqHeights = radioPlaying ? [14, 24, 18, 28, 16, 22, 12, 20, 15] : [5, 5, 5, 5, 5, 5, 5, 5, 5];
    eqHeights.forEach((eh, idx) => {
      ctx.fillStyle = radioPlaying ? (idx % 2 === 0 ? accent : '#ffffff') : 'rgba(255,255,255,0.28)';
      ctx.fillRect(42 + idx * 10, eqY - eh, 6, eh);
    });

    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.font = `600 13px ${BODY}`;
    ctx.textAlign = 'right';
    ctx.fillText(radioPlaying ? 'STEREO · LIVE' : 'CAR AUDIO', w - 26, 140);

    // Bottom tactile touch strip
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.roundRect(14, 174, w - 28, 36, 10);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `700 14px ${BODY}`;
    ctx.textAlign = 'center';
    ctx.fillText('◀  PREV      ●  TUNER      NEXT  ▶', w / 2, 193);
  });
}


/** Paints the centre screen as a GPS nav, like a newer car: map, route, next turn. */
function paintNavScreen(
  surf: DrawnSurface,
  layout: InteriorLayout,
  nav: CarNavScreenState,
  stationName: string | null,
  radioPlaying: boolean,
  isNight: boolean
) {
  surf.paint((ctx, w, h) => {
    // Map fills the screen, heading-up
    drawMiniMap(ctx, w, h, {
      x: nav.x,
      z: nav.z,
      y: nav.y,
      yaw: nav.yaw,
      route: nav.route,
      cars: nav.cars,
      night: isNight,
      span: nav.y < -10 ? 340 : undefined,
      labels: true,
    });
    // Next-turn banner across the top
    ctx.fillStyle = isNight ? 'rgba(6,20,24,0.92)' : 'rgba(12,58,61,0.94)';
    ctx.beginPath();
    ctx.roundRect(8, 8, w - 16, 52, 12);
    ctx.fill();
    ctx.strokeStyle = layout.accentHex;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Turn arrow
    ctx.save();
    ctx.translate(38, 34);
    ctx.strokeStyle = '#f4d482';
    ctx.fillStyle = '#f4d482';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (nav.turn === 0) {
      ctx.moveTo(0, 14);
      ctx.lineTo(0, -10);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(-8, -6);
      ctx.lineTo(8, -6);
      ctx.closePath();
      ctx.fill();
    } else {
      const dir = nav.turn;
      ctx.moveTo(-dir * 10, 14);
      ctx.lineTo(-dir * 10, -4);
      ctx.quadraticCurveTo(-dir * 10, -12, -dir * 2, -12);
      ctx.lineTo(dir * 8, -12);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(dir * 17, -12);
      ctx.lineTo(dir * 6, -19);
      ctx.lineTo(dir * 6, -5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f4d482';
    ctx.font = `800 17px ${BODY}`;
    ctx.fillText(formatNavDistance(nav.instructionIn), 64, 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 19px ${HEADING}`;
    ctx.fillText(fitText(ctx, nav.instruction, w - 150), 64, 45);
    // Destination + radio strip along the bottom
    ctx.fillStyle = isNight ? 'rgba(6,20,24,0.9)' : 'rgba(12,58,61,0.92)';
    ctx.beginPath();
    ctx.roundRect(8, h - 40, w - 16, 32, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 15px ${BODY}`;
    ctx.fillText(fitText(ctx, nav.route.destination.name, w - 190), 18, h - 24);
    ctx.fillStyle = '#f4d482';
    ctx.textAlign = 'right';
    ctx.fillText(formatNavDistance(nav.remaining), w - 118, h - 24);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `700 12px ${BODY}`;
    ctx.fillText(radioPlaying && stationName ? `♪ ${fitText(ctx, stationName, 86)}` : 'GPS · 717', w - 16, h - 24);
    ctx.textAlign = 'left';
  });
}

/**
 * Builds a complete, bespoke 3D cockpit interior for one of the 3 drivable cars.
 * Every part stays strictly inside the car's exterior body/greenhouse envelope,
 * faces `-Z` toward the driver (`+X` left US driver side), and uses lightweight
 * primitives + cached CanvasTextures with zero per-frame allocations.
 */
export function buildCarInterior(kind: CarInteriorKind): CarInteriorHandle {
  const layout = LAYOUTS[kind];
  const p = layout.palette;

  const group = new THREE.Group();
  group.name = `${kind} Interior`;
  prepPart(group);

  // Shared materials per car interior (lean GPU state)
  const dashMat = new THREE.MeshStandardMaterial({
    color: p.dashPrimary,
    roughness: 0.72,
    metalness: 0.08,
  });
  const dashUpperMat = new THREE.MeshStandardMaterial({
    color: p.dashUpper,
    roughness: 0.64,
    metalness: 0.1,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: p.trim,
    roughness: p.trimRoughness,
    metalness: p.trimMetalness,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: p.metal,
    roughness: 0.22,
    metalness: 0.88,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: p.darkPlastic,
    roughness: 0.78,
    metalness: 0.14,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    color: p.floor,
    roughness: 0.92,
    metalness: 0.04,
  });
  const seatMat = new THREE.MeshStandardMaterial({
    color: p.seatPrimary,
    roughness: 0.68,
    metalness: 0.06,
  });
  const bolsterMat = new THREE.MeshStandardMaterial({
    color: p.seatBolster,
    roughness: 0.62,
    metalness: 0.08,
  });
  const headlinerMat = new THREE.MeshStandardMaterial({
    color: p.headliner,
    roughness: 0.85,
    metalness: 0.04,
  });
  const ledMat = new THREE.MeshStandardMaterial({
    color: p.led,
    emissive: p.led,
    emissiveIntensity: 0.75,
    roughness: 0.25,
    metalness: 0.1,
  });
  const markerMat = new THREE.MeshStandardMaterial({
    color: p.marker,
    emissive: p.marker,
    emissiveIntensity: kind === 'Turquoise Supercar' ? 0.65 : 0.2,
    roughness: 0.3,
    metalness: 0.5,
  });
  const mirrorGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a2430,
    roughness: 0.06,
    metalness: 0.88,
    clearcoat: 1.0,
  });

  // =========================================================
  // 1. CABIN FLOOR TUB & LOWER FIREWALL (seals bottom from inside POV)
  // =========================================================
  const floorDepth = layout.floorZMax - layout.floorZMin;
  const floorZCenter = (layout.floorZMax + layout.floorZMin) / 2;
  addPart(
    group,
    new THREE.BoxGeometry(layout.halfWidth * 2, 0.014, floorDepth),
    floorMat,
    0,
    layout.floorY,
    floorZCenter
  );

  // =========================================================
  // 2. SCULPTED DASHBOARD, UPPER COWL, VENTS & AMBIENT LED STRIP
  // =========================================================
  const dashDepth = layout.dashZFront - layout.dashZBack;
  const dashZCenter = (layout.dashZFront + layout.dashZBack) / 2;

  // Lower main dashboard slab
  addPart(
    group,
    softBox(layout.dashWidth, layout.dashHeight, dashDepth, 0.022, 2),
    dashMat,
    0,
    layout.dashY,
    dashZCenter
  );

  // Sculpted upper cowl pad (slightly inset in width & forward Z so outer corners clear curved glass)
  const dashTopY = layout.dashY + layout.dashHeight / 2;
  addPart(
    group,
    softBox(layout.dashWidth * 0.96, 0.026, dashDepth * 0.92, 0.012, 2),
    dashUpperMat,
    0,
    dashTopY + 0.008,
    dashZCenter + 0.004
  );

  // Contrast trim inlay sweeping across the dash face (facing -Z toward cabin)
  addPart(
    group,
    softBox(layout.dashWidth * 0.92, 0.02, 0.014, 0.005, 1),
    trimMat,
    0,
    layout.dashY + 0.012,
    layout.dashZBack - 0.004
  );

  // Ambient interior LED light strip tucked right under the upper dash lip
  addPart(
    group,
    new THREE.BoxGeometry(layout.dashWidth * 0.88, 0.006, 0.008),
    ledMat,
    0,
    layout.dashY + 0.027,
    layout.dashZBack - 0.006
  );

  // Passenger-side sculpted glovebox seam & accent trim
  addPart(
    group,
    softBox(0.24, 0.044, 0.012, 0.005, 1),
    dashUpperMat,
    -layout.driverX,
    layout.dashY - 0.018,
    layout.dashZBack - 0.003
  );
  addPart(
    group,
    new THREE.BoxGeometry(0.065, 0.007, 0.012),
    metalMat,
    -layout.driverX + 0.05,
    layout.dashY - 0.002,
    layout.dashZBack - 0.007
  );

  // Air vents tailored to each car
  const ventXOuter = layout.dashWidth * 0.41;
  const ventXInner = layout.radioSize[0] * 0.62;
  const ventY = layout.dashY + 0.018;
  const ventZ = layout.dashZBack - 0.005;

  if (kind === 'Maybach Two-Tone') {
    // Iconic twin-turbine circular chrome vents
    [-ventXOuter, -ventXInner, ventXInner, ventXOuter].forEach((vx) => {
      if (Math.abs(vx - layout.driverX) < 0.07) return;
      addPart(group, new THREE.CylinderGeometry(0.02, 0.02, 0.014, 14), metalMat, vx, ventY, ventZ, Math.PI / 2, 0, 0);
      addPart(group, new THREE.CylinderGeometry(0.015, 0.015, 0.016, 12), darkMat, vx, ventY, ventZ - 0.001, Math.PI / 2, 0, 0);
      addPart(group, new THREE.CylinderGeometry(0.005, 0.005, 0.019, 8), metalMat, vx, ventY, ventZ - 0.002, Math.PI / 2, 0, 0);
    });
  } else if (kind === 'Lifted Dually') {
    // Chunky vertical chrome truck vents with dark slats
    [-ventXOuter, -ventXInner, ventXInner, ventXOuter].forEach((vx) => {
      if (Math.abs(vx - layout.driverX) < 0.09) return;
      addPart(group, softBox(0.042, 0.056, 0.014, 0.006, 1), metalMat, vx, ventY, ventZ);
      addPart(group, new THREE.BoxGeometry(0.032, 0.044, 0.016), darkMat, vx, ventY, ventZ - 0.001);
      for (let s = -1; s <= 1; s++) {
        addPart(group, new THREE.BoxGeometry(0.03, 0.004, 0.018), metalMat, vx, ventY + s * 0.012, ventZ - 0.002);
      }
    });
  } else {
    // Low-profile fighter-jet carbon & turquoise vents
    [-ventXOuter, -ventXInner, ventXInner, ventXOuter].forEach((vx) => {
      if (Math.abs(vx - layout.driverX) < 0.08) return;
      addPart(group, softBox(0.046, 0.026, 0.014, 0.005, 1), darkMat, vx, ventY, ventZ);
      addPart(group, new THREE.BoxGeometry(0.042, 0.004, 0.016), trimMat, vx, ventY, ventZ - 0.002);
    });
  }

  // =========================================================
  // 3. LIVE INSTRUMENT CLUSTER (Hooded binnacle + CanvasTexture gauges)
  // =========================================================
  const [clX, clY, clZ] = layout.clusterCenter;
  const [clW, clH] = layout.clusterSize;

  const clusterGroup = new THREE.Group();
  clusterGroup.position.set(clX, clY, clZ);
  prepPart(clusterGroup);
  group.add(clusterGroup);

  // Hooded instrument binnacle brow + side cheeks
  addPart(clusterGroup, softBox(clW + 0.036, 0.018, 0.08, 0.008, 2), dashUpperMat, 0, clH / 2 + 0.01, -0.01);
  addPart(clusterGroup, softBox(0.018, clH + 0.018, 0.072, 0.006, 1), dashUpperMat, -(clW / 2 + 0.012), 0, -0.008);
  addPart(clusterGroup, softBox(0.018, clH + 0.018, 0.072, 0.006, 1), dashUpperMat, clW / 2 + 0.012, 0, -0.008);
  // Subtle metallic trim lip along binnacle hood
  addPart(clusterGroup, new THREE.BoxGeometry(clW + 0.024, 0.005, 0.008), trimMat, 0, clH / 2 + 0.012, -0.048);

  // Recessed dark backing behind display
  addPart(clusterGroup, new THREE.BoxGeometry(clW + 0.01, clH + 0.01, 0.012), darkMat, 0, 0, 0.008);

  // Live glowing gauge CanvasTexture plane facing `-Z` toward driver eye
  const clusterSurface = drawnSurface(384, 160);
  const clusterMesh = new THREE.Mesh(new THREE.PlaneGeometry(clW, clH), clusterSurface.material);
  clusterMesh.name = 'instrumentCluster';
  clusterMesh.rotation.order = 'YXZ';
  clusterMesh.rotation.y = Math.PI;
  clusterMesh.rotation.x = -0.14;
  clusterMesh.position.set(0, 0, -0.002);
  prepPart(clusterMesh);
  clusterGroup.add(clusterMesh);

  // =========================================================
  // 4. INTERACTIVE CENTER INFOTAINMENT / CAR RADIO HEAD UNIT
  // =========================================================
  const [radX, radY, radZ] = layout.radioCenter;
  const [radW, radH] = layout.radioSize;

  const radioUnit = new THREE.Group();
  radioUnit.position.set(radX, radY, radZ);
  radioUnit.rotation.order = 'YXZ';
  // Face -Z and angle slightly toward the driver (+X) and up (+Y)
  radioUnit.rotation.y = Math.PI - layout.radioYawTowardDriver;
  radioUnit.rotation.x = -0.15;
  prepPart(radioUnit);
  group.add(radioUnit);

  // Outer metallic housing + glossy black screen bezel
  addPart(radioUnit, softBox(radW + 0.022, radH + 0.022, 0.022, 0.007, 2), trimMat, 0, 0, -0.012);
  addPart(radioUnit, softBox(radW + 0.012, radH + 0.012, 0.014, 0.004, 1), darkMat, 0, 0, -0.004);

  // Live WCLUB 717 FM infotainment screen (local +Z faces driver because radioUnit.rotation.y ≈ Math.PI!)
  const radioSurface = drawnSurface(384, 224);
  const radioScreen = new THREE.Mesh(new THREE.PlaneGeometry(radW, radH), radioSurface.material);
  radioScreen.name = 'carRadioScreen';
  radioScreen.position.set(0, 0, 0.005);
  prepPart(radioScreen);
  radioScreen.userData.carRadioScreen = true;
  radioUnit.add(radioScreen);

  // Physical HVAC / Radio control bar right below the screen
  const ctrlY = -(radH / 2 + 0.024);
  addPart(radioUnit, softBox(radW + 0.014, 0.026, 0.02, 0.005, 1), darkMat, 0, ctrlY, -0.006);
  // Left (Volume) & Right (Tune) knurled metallic rotary knobs
  [-radW * 0.36, radW * 0.36].forEach((kx) => {
    addPart(radioUnit, new THREE.CylinderGeometry(0.01, 0.011, 0.014, 12), metalMat, kx, ctrlY, 0.008, Math.PI / 2, 0, 0);
    addPart(radioUnit, new THREE.CylinderGeometry(0.007, 0.007, 0.016, 10), darkMat, kx, ctrlY, 0.009, Math.PI / 2, 0, 0);
  });
  // Center tactile toggle switches / media preset buttons
  for (let b = -1; b <= 1; b++) {
    addPart(radioUnit, new THREE.BoxGeometry(0.016, 0.009, 0.008), metalMat, b * 0.024, ctrlY, 0.006);
  }

  // =========================================================
  // 5. STEERING COLUMN, STALKS & ROTATING STEERING WHEEL
  // =========================================================
  const [swX, swY, swZ] = layout.wheelCenter;
  const swR = layout.wheelRadius;

  // Stationary steering column & stalks behind wheel (does NOT rotate with steeringWheel!)
  const columnGroup = new THREE.Group();
  columnGroup.position.set(swX, swY, swZ);
  columnGroup.rotation.x = layout.wheelTiltX;
  prepPart(columnGroup);
  group.add(columnGroup);

  addPart(columnGroup, new THREE.CylinderGeometry(0.028, 0.034, 0.14, 12), darkMat, 0, 0, 0.075, Math.PI / 2, 0, 0);
  // Turn-signal stalk (left, +X) & wiper stalk (right, -X)
  addStrut(columnGroup, [0.024, 0.008, 0.035], [swR * 0.88, 0.024, 0.026], 0.0055, 0.007, darkMat, 8);
  addStrut(columnGroup, [-0.024, 0.008, 0.035], [-swR * 0.84, 0.022, 0.026], 0.0055, 0.007, darkMat, 8);

  // Rotating steering wheel group (`userData.steeringWheel = true`, spins around local Z!)
  const steeringWheel = new THREE.Group();
  steeringWheel.name = 'steeringWheel';
  steeringWheel.position.set(swX, swY, swZ);
  steeringWheel.rotation.x = layout.wheelTiltX;
  prepPart(steeringWheel);
  steeringWheel.userData.steeringWheel = true;
  group.add(steeringWheel);

  const rimTube = swR * 0.125;
  const rimMat = kind === 'Maybach Two-Tone' ? seatMat : dashUpperMat;
  addPart(steeringWheel, new THREE.TorusGeometry(swR, rimTube, 10, 28), rimMat, 0, 0, 0);

  // Top 12-o'clock center marker ring
  addPart(
    steeringWheel,
    new THREE.TorusGeometry(rimTube * 1.08, rimTube * 0.24, 8, 14),
    markerMat,
    0,
    swR,
    0,
    0,
    Math.PI / 2,
    0
  );

  // On Maybach, rose-copper wood top-arc inlay; on Supercar, turquoise thumb grip bands
  if (kind === 'Maybach Two-Tone') {
    addPart(
      steeringWheel,
      new THREE.TorusGeometry(swR, rimTube * 1.04, 8, 16, Math.PI * 0.45),
      trimMat,
      0,
      0,
      0,
      0,
      0,
      Math.PI * 0.275
    );
  } else if (kind === 'Turquoise Supercar') {
    // Sporty shift paddles behind left & right spokes
    [-swR * 0.62, swR * 0.62].forEach((px) => {
      addPart(steeringWheel, softBox(0.018, 0.044, 0.005, 0.002, 1), metalMat, px, 0.012, 0.018);
    });
  }

  // 3 sculpted spokes (left, right, split bottom spoke)
  const spokeLen = swR - 0.022;
  addPart(steeringWheel, softBox(spokeLen, 0.018, 0.012, 0.004, 1), darkMat, spokeLen * 0.5, -0.004, 0.002);
  addPart(steeringWheel, softBox(spokeLen, 0.018, 0.012, 0.004, 1), darkMat, -spokeLen * 0.5, -0.004, 0.002);
  // Metallic spoke inlays & thumb control pods
  [-1, 1].forEach((dir) => {
    addPart(steeringWheel, new THREE.BoxGeometry(spokeLen * 0.62, 0.006, 0.014), metalMat, dir * spokeLen * 0.52, -0.004, 0.001);
    addPart(steeringWheel, softBox(0.022, 0.016, 0.014, 0.003, 1), darkMat, dir * spokeLen * 0.68, 0.002, -0.003);
  });
  // Sculpted bottom twin-spoke
  addPart(steeringWheel, softBox(0.022, spokeLen * 0.92, 0.012, 0.004, 1), metalMat, 0, -spokeLen * 0.52, 0.002);
  addPart(steeringWheel, new THREE.BoxGeometry(0.009, spokeLen * 0.62, 0.015), darkMat, 0, -spokeLen * 0.54, 0.002);

  // Center airbag boss + metallic bezel + W Club emblem facing `-Z`
  const bossR = swR * 0.34;
  addPart(steeringWheel, new THREE.CylinderGeometry(bossR, bossR * 1.06, 0.024, 16), dashUpperMat, 0, 0, 0.004, Math.PI / 2, 0, 0);
  addPart(steeringWheel, new THREE.TorusGeometry(bossR * 0.86, 0.003, 8, 20), trimMat, 0, 0, -0.009);
  const emblemSurface = makeWheelEmblemSurface(kind, layout);
  const emblemMesh = new THREE.Mesh(new THREE.CircleGeometry(bossR * 0.78, 18), emblemSurface.material);
  emblemMesh.position.set(0, 0, -0.0105);
  emblemMesh.rotation.y = Math.PI;
  prepPart(emblemMesh);
  steeringWheel.add(emblemMesh);

  // =========================================================
  // 6. CENTER CONSOLE TUNNEL, GEAR SHIFTER, CUPHOLDERS & ARMREST
  // =========================================================
  const consoleLen = layout.consoleZMax - layout.consoleZMin;
  const consoleZMid = (layout.consoleZMax + layout.consoleZMin) / 2;
  const consoleH = Math.max(0.04, (layout.consoleY - layout.floorY) * 1.45);

  // Main console body
  addPart(
    group,
    softBox(layout.consoleWidth, consoleH, consoleLen, 0.016, 2),
    dashMat,
    0,
    layout.consoleY - consoleH * 0.28,
    consoleZMid
  );
  // Glossy top deck plate
  const consoleTopY = layout.consoleY + consoleH * 0.22;
  addPart(
    group,
    softBox(layout.consoleWidth * 0.84, 0.01, consoleLen * 0.92, 0.004, 1),
    dashUpperMat,
    0,
    consoleTopY,
    consoleZMid
  );
  // Left & right metallic trim rails along console
  [-1, 1].forEach((side) => {
    addPart(
      group,
      new THREE.BoxGeometry(0.008, 0.008, consoleLen * 0.88),
      trimMat,
      side * (layout.consoleWidth * 0.43),
      consoleTopY + 0.003,
      consoleZMid
    );
  });

  // Gear shifter assembly
  const shZ = layout.shifterZ;
  addPart(group, softBox(0.068, 0.012, 0.082, 0.005, 1), metalMat, 0, consoleTopY + 0.006, shZ);
  addPart(group, new THREE.CylinderGeometry(0.014, 0.026, 0.032, 10), darkMat, 0, consoleTopY + 0.022, shZ);
  if (kind === 'Lifted Dually') {
    // Chunky chrome T-handle truck shifter
    addPart(group, new THREE.CylinderGeometry(0.007, 0.007, 0.052, 10), metalMat, 0, consoleTopY + 0.05, shZ);
    addPart(group, softBox(0.056, 0.022, 0.024, 0.008, 2), trimMat, 0, consoleTopY + 0.076, shZ);
  } else if (kind === 'Maybach Two-Tone') {
    // Sleek crystal/chrome rotary controller + sculpted toggle
    addPart(group, new THREE.CylinderGeometry(0.022, 0.024, 0.016, 16), metalMat, 0, consoleTopY + 0.024, shZ - 0.02);
    addPart(group, new THREE.CylinderGeometry(0.016, 0.016, 0.018, 14), trimMat, 0, consoleTopY + 0.026, shZ - 0.02);
    addPart(group, softBox(0.026, 0.034, 0.016, 0.006, 1), metalMat, 0, consoleTopY + 0.036, shZ + 0.042, -0.22, 0, 0);
  } else {
    // Exotic gated sport shifter + red engine push-start cap
    addPart(group, new THREE.CylinderGeometry(0.006, 0.006, 0.046, 10), metalMat, 0, consoleTopY + 0.044, shZ);
    addPart(group, new THREE.SphereGeometry(0.016, 12, 10), metalMat, 0, consoleTopY + 0.07, shZ);
    const redStartMat = new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      emissive: 0xef4444,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.25,
    });
    addPart(group, new THREE.CylinderGeometry(0.012, 0.013, 0.009, 12), redStartMat, 0, consoleTopY + 0.011, shZ + 0.068);
  }

  // Twin recessed cupholders behind shifter
  const cupZ = shZ - 0.115;
  [-0.034, 0.034].forEach((cx) => {
    addPart(group, new THREE.TorusGeometry(0.022, 0.0032, 8, 16), metalMat, cx, consoleTopY + 0.007, cupZ, Math.PI / 2, 0, 0);
    addPart(group, new THREE.CylinderGeometry(0.02, 0.02, 0.006, 12), darkMat, cx, consoleTopY + 0.005, cupZ);
  });

  // Padded center armrest lid behind cupholders
  const armZ = layout.consoleZMin + 0.12;
  addPart(
    group,
    softBox(layout.consoleWidth * 0.92, 0.034, 0.2, 0.012, 2),
    seatMat,
    0,
    consoleTopY + 0.018,
    armZ
  );

  // =========================================================
  // 7. CONTOURED DRIVER & PASSENGER SEATS (safely behind driverEye.z!)
  // =========================================================
  const buildSeat = (sx: number) => {
    const sg = new THREE.Group();
    sg.position.set(sx, 0, 0);
    prepPart(sg);
    group.add(sg);

    const cushionH = 0.042;
    const cushionY = layout.floorY + cushionH * 0.65;
    const cushionZ = layout.seatBackZ + 0.14;
    const seatW = kind === 'Lifted Dually' ? 0.29 : 0.25;

    // Seat base cushion + side thigh bolsters
    addPart(sg, softBox(seatW, cushionH, 0.26, 0.016, 2), seatMat, 0, cushionY, cushionZ);
    [-1, 1].forEach((side) => {
      addPart(sg, softBox(0.042, cushionH * 1.25, 0.25, 0.014, 1), bolsterMat, side * (seatW * 0.45), cushionY + 0.01, cushionZ);
    });

    // Reclined backrest + side lumbar bolsters
    const backH = Math.max(0.14, layout.seatTopY - cushionY);
    const backY = cushionY + backH * 0.5;
    const backTilt = -0.18; // leans gently backward (-Z) at top
    addPart(sg, softBox(seatW * 0.92, backH, 0.056, 0.018, 2), seatMat, 0, backY, layout.seatBackZ, backTilt, 0, 0);
    [-1, 1].forEach((side) => {
      addPart(
        sg,
        softBox(0.045, backH * 0.9, 0.068, 0.016, 1),
        bolsterMat,
        side * (seatW * 0.44),
        backY,
        layout.seatBackZ + 0.012,
        backTilt,
        0,
        0
      );
    });

    // Metallic headrest posts + sculpted headrest
    const headZ = layout.seatBackZ - 0.032;
    const postH = Math.max(0.025, layout.headrestY - layout.seatTopY);
    [-0.036, 0.036].forEach((px) => {
      addPart(sg, new THREE.CylinderGeometry(0.005, 0.005, postH + 0.02, 8), metalMat, px, layout.seatTopY + postH * 0.3, headZ + 0.006);
    });
    const hrW = kind === 'Turquoise Supercar' ? 0.125 : 0.15;
    const hrH = kind === 'Turquoise Supercar' ? 0.062 : 0.072;
    addPart(sg, softBox(hrW, hrH, 0.052, 0.018, 2), seatMat, 0, layout.headrestY, headZ, -0.1, 0, 0);

    // Subtle accent stripe across upper backrest
    addPart(sg, new THREE.BoxGeometry(seatW * 0.72, 0.009, 0.012), trimMat, 0, layout.seatTopY - 0.04, layout.seatBackZ + 0.022, backTilt, 0, 0);
  };

  buildSeat(layout.driverX);
  buildSeat(-layout.driverX);

  // =========================================================
  // 8. A-PILLARS, WINDSHIELD HEADER, SUN VISORS & REARVIEW MIRROR
  // =========================================================
  const [pbX, pbY, pbZ] = layout.pillarBottom;
  const [ptX, ptY, ptZ] = layout.pillarTop;
  // Thin, clean interior A-pillars framing left & right windshield edges
  addStrut(group, [pbX, pbY, pbZ], [ptX, ptY, ptZ], layout.pillarRadius, layout.pillarRadius * 0.85, headlinerMat, 8);
  addStrut(group, [-pbX, pbY, pbZ], [-ptX, ptY, ptZ], layout.pillarRadius, layout.pillarRadius * 0.85, headlinerMat, 8);

  // Upper windshield header beam
  addPart(
    group,
    softBox(layout.headerWidth, 0.02, 0.044, 0.008, 1),
    headlinerMat,
    0,
    layout.headerY,
    layout.headerZ
  );

  // Folded driver & passenger sun visors tucked cleanly against the header
  const visorW = layout.headerWidth * 0.34;
  [-1, 1].forEach((side) => {
    addPart(
      group,
      softBox(visorW, 0.012, 0.052, 0.005, 1),
      headlinerMat,
      side * (layout.headerWidth * 0.25),
      layout.headerY - 0.012,
      layout.headerZ - 0.016,
      0.16,
      0,
      0
    );
  });

  // Hanging rearview mirror with metallic stalk + dark reflective glass facing `-Z`
  const [mX, mY, mZ] = layout.mirrorPos;
  addStrut(group, [0, layout.headerY - 0.006, layout.headerZ - 0.004], [mX, mY + 0.012, mZ + 0.008], 0.0045, 0.0045, darkMat, 6);
  const mirrorW = kind === 'Lifted Dually' ? 0.145 : 0.12;
  const mirrorH = kind === 'Lifted Dually' ? 0.036 : 0.03;
  addPart(group, softBox(mirrorW, mirrorH, 0.016, 0.006, 1), darkMat, mX, mY, mZ);
  addPart(group, new THREE.PlaneGeometry(mirrorW - 0.01, mirrorH - 0.008), mirrorGlassMat, mX, mY, mZ - 0.0085, 0, Math.PI, 0);

  // =========================================================
  // 9. SCULPTED INNER DOOR CARDS (Armrests, handles, speakers, LEDs)
  // =========================================================
  const doorLen = layout.doorCardZMax - layout.doorCardZMin;
  const doorZMid = (layout.doorCardZMax + layout.doorCardZMin) / 2;
  const doorH = Math.max(0.06, (layout.doorCardY - layout.floorY) * 1.55);

  [-1, 1].forEach((side) => {
    const dx = side * layout.doorCardX;
    const inward = -side; // points toward cabin center (0)

    // Main sculpted door panel
    addPart(group, softBox(0.022, doorH, doorLen, 0.008, 1), dashMat, dx, layout.doorCardY - 0.012, doorZMid);
    // Upper door beltline cap
    addPart(group, softBox(0.026, 0.018, doorLen * 0.96, 0.007, 1), dashUpperMat, dx + inward * 0.004, layout.doorCardY + doorH * 0.42, doorZMid);
    // Ambient door LED accent strip
    addPart(group, new THREE.BoxGeometry(0.006, 0.006, doorLen * 0.72), ledMat, dx + inward * 0.013, layout.doorCardY + doorH * 0.25, doorZMid + 0.02);
    // Padded door armrest
    addPart(group, softBox(0.034, 0.02, doorLen * 0.46, 0.008, 1), seatMat, dx + inward * 0.016, layout.doorCardY - 0.004, doorZMid - 0.03);
    // Chrome interior door release handle
    addPart(group, softBox(0.012, 0.012, 0.056, 0.004, 1), metalMat, dx + inward * 0.014, layout.doorCardY + doorH * 0.16, doorZMid + doorLen * 0.22);
    // Circular metallic speaker grille near lower front of door
    addPart(
      group,
      new THREE.CylinderGeometry(0.032, 0.032, 0.008, 14),
      metalMat,
      dx + inward * 0.011,
      layout.floorY + 0.042,
      doorZMid + doorLen * 0.24,
      0,
      0,
      Math.PI / 2
    );
    addPart(
      group,
      new THREE.CylinderGeometry(0.026, 0.026, 0.01, 12),
      darkMat,
      dx + inward * 0.012,
      layout.floorY + 0.042,
      doorZMid + doorLen * 0.24,
      0,
      0,
      Math.PI / 2
    );
  });

  // =========================================================
  // 9B. INTERNAL STATIC BATCHING (Phone-light draw calls!)
  // =========================================================
  // Merge static cockpit parts by shared material while preserving independent
  // steeringWheel, clickable radioScreen, and live instrument cluster mesh.
  batchStatic(group, [steeringWheel, radioScreen, clusterMesh]);
  batchStatic(steeringWheel, [emblemMesh]);

  // Prune superseded TAP_ONLY_LAYER originals so memory & pointer raycasts stay feather-light
  const superseded: THREE.Mesh[] = [];
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.layers.mask === 1 << TAP_ONLY_LAYER) {
      superseded.push(mesh);
    }
  });
  superseded.forEach((mesh) => {
    mesh.removeFromParent();
    mesh.geometry.dispose();
  });

  // Tag the entire interior hierarchy as noJoin (so outer car batchStatic skips it)
  // and ensure shadows stay off on all interior meshes.
  group.traverse((obj) => {
    obj.userData.noJoin = true;
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = false;
      obj.receiveShadow = false;
    }
  });

  // =========================================================
  // 10. LIVE STATE UPDATER (Dirty-checked — zero per-frame canvas thrashing)
  // =========================================================
  let lastClusterKey = '';
  let lastRadioKey = '';
  let lastNight: boolean | null = null;

  const update = (state: CarInteriorUpdateState) => {
    const roundedMph = Math.round(state.mph);
    const quantRpm = Math.round(Math.max(600, Math.min(layout.maxRpm, state.rpm)) / 25) * 25;
    const gear = state.mph < -0.5 ? 'R' : Math.abs(state.mph) < 0.5 ? 'P' : 'D';
    const nightFlag = state.isNight ? 1 : 0;

    const clusterKey = `${roundedMph}|${quantRpm}|${gear}|${nightFlag}`;
    if (clusterKey !== lastClusterKey) {
      lastClusterKey = clusterKey;
      paintCluster(clusterSurface, kind, layout, roundedMph, quantRpm, gear, state.isNight);
    }

    const nav = state.nav ?? null;
    const radioKey = nav
      ? `nav|${nav.route.destination.id}|${nav.instruction}|${Math.round(nav.instructionIn / 10)}|${Math.round(nav.remaining / 25)}|${Math.round(nav.x / 6)}|${Math.round(nav.z / 6)}|${Math.round(nav.yaw / 0.12)}|${state.stationName ?? ''}|${state.radioPlaying ? 1 : 0}|${nightFlag}`
      : `${state.stationName ?? ''}|${state.stationDial ?? ''}|${state.stationColor ?? ''}|${state.radioPlaying ? 1 : 0}|${nightFlag}`;
    if (radioKey !== lastRadioKey) {
      lastRadioKey = radioKey;
      if (nav) {
        paintNavScreen(radioSurface, layout, nav, state.stationName, state.radioPlaying, state.isNight);
      } else paintRadioScreen(
        radioSurface,
        kind,
        layout,
        state.stationName,
        state.stationDial,
        state.stationColor,
        state.radioPlaying,
        state.isNight
      );
    }

    if (lastNight !== state.isNight) {
      lastNight = state.isNight;
      ledMat.emissiveIntensity = state.isNight ? 1.45 : 0.65;
    }
  };

  // Paint crisp initial state immediately so the cockpit looks alive even before driving
  update({
    mph: 0,
    rpm: 800,
    stationName: null,
    radioPlaying: false,
    isNight: false,
  });

  return {
    group,
    steeringWheel,
    radioScreen,
    driverEye: { ...layout.driverEye },
    seat: { ...layout.seat },
    update,
  };
}
