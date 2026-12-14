import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EquippedItem, ModelPoseId, SuitColorwayId } from '../types/wardrobe';
import { getItemById } from '../data/wardrobe';
import {
  DigitalTwinConfig,
  renderVirtualTryOnCanvas,
} from '../utils/virtualTryOnEngine';
import {
  AvatarModelBaseId,
  MODEL_TURNTABLE_ANGLES,
  ModelAngle,
} from '../utils/modelBaseExtractor';
import {
  build3DWardrobeItem,
  disposeObject3D,
  ITEM_3D_ANATOMY,
} from '../three/itemModels3D';
import { preloadBlenderPieces } from '../three/blenderPieces';
import {
  applyAvatarReliefToGeometry,
  AvatarReliefData,
  buildAvatarReliefFromCanvas,
  createAvatarPBRReliefMaterial,
} from '../three/avatarReliefGeometry';
import { isFlatLayPiece } from '../utils/flatLayExtractor';
import { isMobileOrLowMemDevice, releaseCanvas } from '../utils/mobilePerf';
import { StudioLightingState } from '../utils/studioLighting';
import {
  motionPhase,
  PIECE_MOTION,
  PIECE_MOTION_3D,
} from '../utils/pieceMotion';
import {
  createPendulum,
  createRigState,
  fallbackLandmarks,
  measureLandmarksFromAlpha,
  nudgeRig,
  Pendulum,
  pokeRig,
  RigLandmarks,
  stepPendulum,
  stepRig,
  warpPoint,
} from '../utils/liveRig';

export interface ThreeDressUpStageProps {
  equippedItems: EquippedItem[];
  colorwayId: SuitColorwayId;
  digitalTwin?: DigitalTwinConfig | null;
  modelBaseId: AvatarModelBaseId;
  activeAngle: ModelAngle;
  poseId: ModelPoseId;
  pedestalDeg: number;
  turntableStep: number;
  onChangeTurntableStep: (step: number) => void;
  backdropId: string;
  isCarBackdrop: boolean;
  studioLighting: StudioLightingState;
  auraGlowCss?: string;
  equipPulse: number;
  posePulse: number;
  isWardrobeOpen: boolean;
  prefersReducedMotion?: boolean;
  webglCanvasRef?: React.MutableRefObject<HTMLCanvasElement | null>;
  avatarCanvasRef?: React.MutableRefObject<HTMLCanvasElement | null>;
  onWebGLUnavailable?: () => void;
  onTickSound?: () => void;
  onResetPose?: () => void;
  className?: string;
}

interface Mounted3DEntry {
  itemId: string;
  pivot: THREE.Group;
  model: THREE.Group;
  normScale: number;
}

interface BackdropPalette {
  topHex: string;
  midHex: string;
  floorHex: string;
  horizonGlowHex: string;
  fogHex: string;
  moteHex: string;
  ambientHex: string;
  ambientIntensity: number;
  isDark: boolean;
  showGrid: boolean;
}

const BACKDROP_PALETTES: Record<string, BackdropPalette> = {
  studio: {
    topHex: '#EAE3D7',
    midHex: '#F4EFE6',
    floorHex: '#DCD3C3',
    horizonGlowHex: '#FFFBF3',
    fogHex: '#E8E0D2',
    moteHex: '#FFE9B8',
    ambientHex: '#FFF9F0',
    ambientIntensity: 0.72,
    isDark: false,
    showGrid: false,
  },
  'chrome-grid': {
    topHex: '#D8CDBB',
    midHex: '#E8DFCF',
    floorHex: '#CFC2AC',
    horizonGlowHex: '#F9F3E6',
    fogHex: '#DDD2C0',
    moteHex: '#BAE6FD',
    ambientHex: '#F8FAFC',
    ambientIntensity: 0.7,
    isDark: false,
    showGrid: true,
  },
  magazine: {
    topHex: '#F1E3E8',
    midHex: '#FAF0F3',
    floorHex: '#E2D0D8',
    horizonGlowHex: '#FFF8FA',
    fogHex: '#EFE0E6',
    moteHex: '#FBCFE8',
    ambientHex: '#FFF5F8',
    ambientIntensity: 0.72,
    isDark: false,
    showGrid: false,
  },
  airbrush: {
    topHex: '#D6CCEE',
    midHex: '#EFE2EA',
    floorHex: '#D5C7DF',
    horizonGlowHex: '#FFE8D8',
    fogHex: '#DFD2E8',
    moteHex: '#FDE68A',
    ambientHex: '#FFF6FB',
    ambientIntensity: 0.7,
    isDark: false,
    showGrid: false,
  },
  spotlight: {
    topHex: '#0A0D16',
    midHex: '#121828',
    floorHex: '#090C14',
    horizonGlowHex: '#1E2A45',
    fogHex: '#0A0E18',
    moteHex: '#8CF7BE',
    ambientHex: '#CBD5E1',
    ambientIntensity: 0.44,
    isDark: true,
    showGrid: false,
  },
};

function getBackdropPalette(backdropId: string): BackdropPalette {
  return BACKDROP_PALETTES[backdropId] ?? BACKDROP_PALETTES.studio;
}

const FLOOR_Y = -0.32;
const DECK_TOP_Y = -0.11;
const SNEAKER_CLEARANCE = 0.022;
const AVATAR_WORLD_H = 2.74;
const AVATAR_RELIEF_DEPTH = 0.21;
const CAMERA_BASE_Y = 1.34;
const CAMERA_BASE_Z = 7.55;
const CAMERA_LOOK_Y = 1.24;

// Scratch objects (zero per-frame allocations)
const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();
const _tmpColor = new THREE.Color();

let _cachedSoftwareWebGL: boolean | null = null;

function detectSoftwareWebGL(): boolean {
  if (_cachedSoftwareWebGL !== null) return _cachedSoftwareWebGL;
  try {
    const probeCanvas = document.createElement('canvas');
    const probeGl =
      probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!probeGl) {
      _cachedSoftwareWebGL = true;
      return true;
    }
    const ext = probeGl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext
      ? String(probeGl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '')
      : '';
    probeGl.getExtension('WEBGL_lose_context')?.loseContext();
    _cachedSoftwareWebGL =
      /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
    return _cachedSoftwareWebGL;
  } catch {
    _cachedSoftwareWebGL = true;
    return true;
  }
}

function buildCycloramaGeometry(): THREE.PlaneGeometry {
  const segX = 24;
  const segY = 56;
  const geo = new THREE.PlaneGeometry(24, 16, segX, segY);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  // Map plane Y from [-8..+8] into a smooth infinity studio floor + curved cove + back wall
  for (let i = 0; i < pos.count; i++) {
    const v = uv.getY(i); // 0 = near camera floor edge, 1 = top of back cyclorama wall
    let y = FLOOR_Y;
    let z = 0;

    if (v <= 0.44) {
      // Flat perspective floor extending from z = +4.8 back to z = -2.2
      const t = v / 0.44;
      z = 4.8 - t * 7.0;
      y = FLOOR_Y;
    } else if (v <= 0.68) {
      // Smooth quarter-circle infinity cove (radius = 3.1)
      const t = (v - 0.44) / 0.24;
      const theta = t * (Math.PI * 0.5);
      const R = 3.1;
      z = -2.2 - Math.sin(theta) * R;
      y = FLOOR_Y + R - Math.cos(theta) * R;
    } else {
      // Rising vertical studio wall behind the cove
      const t = (v - 0.68) / 0.32;
      z = -5.3;
      y = FLOOR_Y + 3.1 + t * 6.8;
    }

    pos.setY(i, y);
    pos.setZ(i, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

const CYCLORAMA_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const CYCLORAMA_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uTopColor;
  uniform vec3 uMidColor;
  uniform vec3 uFloorColor;
  uniform vec3 uHorizonGlow;
  uniform vec3 uKeyColor;
  uniform vec2 uKeyPos;
  uniform float uKeyStrength;
  uniform vec3 uRimColor;
  uniform vec2 uRimPos;
  uniform float uRimStrength;
  uniform float uStudioDim;
  uniform float uShowGrid;
  uniform float uIsDark;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    // Seamless vertical infinity gradient across floor -> cove -> studio wall
    float coveMix = smoothstep(0.32, 0.62, vUv.y);
    float wallMix = smoothstep(0.60, 0.96, vUv.y);
    vec3 col = mix(uFloorColor, uMidColor, coveMix);
    col = mix(col, uTopColor, wallMix);

    // Subtle soft studio center glow right behind the avatar silhouette
    float radialBack = length(vec2(vWorldPos.x * 0.24, (vWorldPos.y - 1.35) * 0.32));
    float centerGlow = exp(-radialBack * radialBack * 1.45);
    col = mix(col, uHorizonGlow, centerGlow * (uIsDark > 0.5 ? 0.55 : 0.42));

    // Soft radial infinity floor fade toward outer studio edges
    float floorMask = 1.0 - smoothstep(0.40, 0.58, vUv.y);
    float floorDist = length(vec2(vWorldPos.x * 0.18, (vWorldPos.z + 0.1) * 0.21));
    float floorPool = exp(-floorDist * floorDist * 1.45);
    col = mix(col, uHorizonGlow, floorMask * floorPool * (uIsDark > 0.5 ? 0.24 : 0.30));

    // Subtle edge studio vignette so the center podium & avatar command attention
    float edgeVig = smoothstep(0.24, 1.22, length(vec2(vWorldPos.x * 0.17, (vWorldPos.y - 1.35) * 0.16)));
    col *= 1.0 - edgeVig * (uIsDark > 0.5 ? 0.44 : 0.18);

    // Optional Y2K perspective grid on the infinity floor for chrome-grid backdrop
    if (uShowGrid > 0.5 && floorMask > 0.02) {
      vec2 gridUv = vWorldPos.xz * 1.65;
      vec2 gridLine = abs(fract(gridUv - 0.5) - 0.5) / max(vec2(0.001), fwidth(gridUv));
      float line = 1.0 - min(min(gridLine.x, gridLine.y), 1.0);
      float gridFade = exp(-floorDist * floorDist * 1.15) * floorMask;
      col = mix(col, vec3(0.46, 0.42, 0.36), line * gridFade * 0.28);
    }

    // Dim ambient cyclorama into a sleek atmospheric studio tone when Studio Lights are enabled
    col *= mix(vec3(1.0), vec3(0.28, 0.30, 0.36), uStudioDim);

    // Live 3D studio gel pools projected onto the cyclorama wall & floor
    if (uKeyStrength > 0.001) {
      vec2 dKey = vec2(vWorldPos.x - uKeyPos.x, (vWorldPos.y - uKeyPos.y) * 0.82);
      float kGlow = exp(-dot(dKey, dKey) * 0.095) * uKeyStrength;
      col += uKeyColor * kGlow * (uIsDark > 0.5 ? 0.82 : 0.62);
    }
    if (uRimStrength > 0.001) {
      vec2 dRim = vec2(vWorldPos.x - uRimPos.x, (vWorldPos.y - uRimPos.y) * 0.82);
      float rGlow = exp(-dot(dRim, dRim) * 0.11) * uRimStrength;
      col += uRimColor * rGlow * (uIsDark > 0.5 ? 0.74 : 0.56);
    }

    gl_FragColor = vec4(col, 1.0);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function createSoftCircleTexture(
  innerColor: string,
  outerColor: string,
  size = 128
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      size * 0.04,
      size * 0.5,
      size * 0.5,
      size * 0.5
    );
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.45, outerColor);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Two soft overlapping shoe contact shadows plus soft under-stance AO pool
    const drawFootShadow = (cx: number, cy: number, rx: number, ry: number, alpha: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      const g = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
      g.addColorStop(0, `rgba(6, 10, 18, ${alpha})`);
      g.addColorStop(0.55, `rgba(6, 10, 18, ${alpha * 0.42})`);
      g.addColorStop(1, 'rgba(6, 10, 18, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawFootShadow(128, 64, 112, 46, 0.34);
    drawFootShadow(98, 66, 44, 22, 0.42);
    drawFootShadow(158, 66, 44, 22, 0.42);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function buildTurntablePodium(): {
  root: THREE.Group;
  rotor: THREE.Group;
  emeraldRimLight: THREE.PointLight;
  contactShadow: THREE.Mesh;
} {
  const root = new THREE.Group();
  const rotor = new THREE.Group();
  root.add(rotor);

  // 1. Lower dark anodized plinth resting directly on FLOOR_Y
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x161920,
    metalness: 0.72,
    roughness: 0.34,
  });
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(1.13, 1.2, 0.11, 64),
    plinthMat
  );
  plinth.position.y = FLOOR_Y + 0.055;
  root.add(plinth);

  // Subtle floor ground shadow ring around the outer plinth base
  const plinthShadowTex = createSoftCircleTexture(
    'rgba(5, 8, 16, 0.46)',
    'rgba(5, 8, 16, 0.16)',
    192
  );
  const plinthShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.35, 3.35),
    new THREE.MeshBasicMaterial({
      map: plinthShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    })
  );
  plinthShadow.rotation.x = -Math.PI / 2;
  plinthShadow.position.y = FLOOR_Y + 0.002;
  root.add(plinthShadow);

  // 2. Glowing emerald under-rim nestled cleanly between plinth and deck
  const emeraldRimMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 1.9,
    roughness: 0.18,
    metalness: 0.15,
  });
  const emeraldRim = new THREE.Mesh(
    new THREE.TorusGeometry(1.125, 0.016, 14, 80),
    emeraldRimMat
  );
  emeraldRim.rotation.x = Math.PI / 2;
  emeraldRim.position.y = FLOOR_Y + 0.112;
  root.add(emeraldRim);

  // Subtle soft jade floor reflection halo around the plinth
  const jadeHaloTex = createSoftCircleTexture(
    'rgba(16, 185, 129, 0.24)',
    'rgba(16, 185, 129, 0.08)',
    128
  );
  const jadeHalo = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 3.0),
    new THREE.MeshBasicMaterial({
      map: jadeHaloTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.65,
    })
  );
  jadeHalo.rotation.x = -Math.PI / 2;
  jadeHalo.position.y = FLOOR_Y + 0.004;
  root.add(jadeHalo);

  const emeraldRimLight = new THREE.PointLight(0x34d399, 0.55, 3.2);
  emeraldRimLight.position.set(0, FLOOR_Y + 0.16, 0.9);
  root.add(emeraldRimLight);

  // 3. Rotating Obsidian-Glass Top Deck
  const obsidianMat = new THREE.MeshPhysicalMaterial({
    color: 0x090b10,
    metalness: 0.14,
    roughness: 0.16,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
    reflectivity: 0.72,
    envMapIntensity: 0.34,
  });
  const topDeck = new THREE.Mesh(
    new THREE.CylinderGeometry(1.03, 1.09, 0.1, 64),
    obsidianMat
  );
  topDeck.position.y = DECK_TOP_Y - 0.05;
  rotor.add(topDeck);

  // 4. Brushed-Gold Outer Bevel Collar & Inner Trim Ring
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd9b36c,
    metalness: 0.9,
    roughness: 0.24,
  });
  const outerBevel = new THREE.Mesh(
    new THREE.TorusGeometry(1.035, 0.024, 16, 80),
    goldMat
  );
  outerBevel.rotation.x = Math.PI / 2;
  outerBevel.position.y = DECK_TOP_Y - 0.006;
  rotor.add(outerBevel);

  const innerRing = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 0.768, 72),
    new THREE.MeshStandardMaterial({
      color: 0xe6c786,
      metalness: 0.88,
      roughness: 0.22,
      side: THREE.DoubleSide,
    })
  );
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = DECK_TOP_Y + 0.002;
  rotor.add(innerRing);

  // 5. Precision Machined Degree Ticks around the top obsidian perimeter
  const tickCount = 48;
  const tickGeoMajor = new THREE.BoxGeometry(0.015, 0.004, 0.075);
  const tickGeoMinor = new THREE.BoxGeometry(0.009, 0.003, 0.042);
  const tickMat = new THREE.MeshStandardMaterial({
    color: 0xe8c987,
    metalness: 0.92,
    roughness: 0.2,
  });

  for (let i = 0; i < tickCount; i++) {
    const isMajor = i % 6 === 0;
    const angle = (i / tickCount) * Math.PI * 2;
    const radius = isMajor ? 0.915 : 0.935;
    const tick = new THREE.Mesh(isMajor ? tickGeoMajor : tickGeoMinor, tickMat);
    tick.position.set(
      Math.sin(angle) * radius,
      DECK_TOP_Y + 0.0025,
      Math.cos(angle) * radius
    );
    tick.rotation.y = angle;
    rotor.add(tick);
  }

  // 6. Dynamic Grounded Contact Shadow directly beneath the avatar's sneakers
  const contactTex = createContactShadowTexture();
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.22, 0.68),
    new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, DECK_TOP_Y + 0.005, 0.04);
  root.add(contactShadow);

  return { root, rotor, emeraldRimLight, contactShadow };
}

function buildEmeraldCrystal(): {
  group: THREE.Group;
  crystal: THREE.Mesh;
  core: THREE.Mesh;
  light: THREE.PointLight;
} {
  const group = new THREE.Group();

  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0x059669,
    emissive: 0x047857,
    emissiveIntensity: 0.34,
    metalness: 0.08,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 1.0,
    flatShading: true,
    transparent: true,
    opacity: 0.95,
  });

  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.138, 0), crystalMat);
  crystal.scale.set(0.74, 1.44, 0.74);
  group.add(crystal);

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0x6ee7b7,
    transparent: true,
    opacity: 0.48,
  });
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.072, 0), coreMat);
  core.scale.set(0.68, 1.28, 0.68);
  group.add(core);

  const haloTex = createSoftCircleTexture(
    'rgba(110, 231, 183, 0.42)',
    'rgba(16, 185, 129, 0.12)',
    128
  );
  const haloSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: haloTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.58,
    })
  );
  haloSprite.scale.set(0.6, 0.76, 1);
  group.add(haloSprite);

  const light = new THREE.PointLight(0x34d399, 0.65, 2.4);
  light.position.set(0, -0.05, 0.18);
  group.add(light);

  return { group, crystal, core, light };
}

function createSoftboxDiffuserTexture(
  innerColor: string,
  midColor: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 80, 12, 128, 80, 124);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.55, midColor);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 160);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildStudioSoftboxes(): THREE.Group {
  const group = new THREE.Group();

  const makeSoftPanel = (
    x: number,
    y: number,
    z: number,
    rotY: number,
    rotX: number,
    innerColor: string,
    midColor: string
  ) => {
    const tex = createSoftboxDiffuserTexture(innerColor, midColor);
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(3.1, 1.85),
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    panel.position.set(x, y, z);
    panel.rotation.set(rotX, rotY, 0);
    return panel;
  };

  // Subtle feathered overhead-flanking studio diffuser pools (zero dark floating boxes)
  group.add(
    makeSoftPanel(
      -3.3,
      3.15,
      -4.6,
      0.42,
      0.16,
      'rgba(255, 249, 238, 0.72)',
      'rgba(255, 240, 214, 0.24)'
    )
  );
  group.add(
    makeSoftPanel(
      3.3,
      3.05,
      -4.6,
      -0.42,
      0.16,
      'rgba(232, 246, 255, 0.65)',
      'rgba(186, 230, 253, 0.20)'
    )
  );
  return group;
}

function buildBokehMotes(): {
  points: THREE.Points;
  material: THREE.PointsMaterial;
  basePositions: Float32Array;
} {
  const count = 34;
  const positions = new Float32Array(count * 3);
  const basePositions = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (i % 5) * 0.4;
    const radius = 1.65 + ((i * 37) % 100) / 100 * 2.8;
    const x = Math.cos(angle) * radius;
    const y = 0.05 + ((i * 53) % 100) / 100 * 3.15;
    const z = -1.25 - ((i * 29) % 100) / 100 * 2.8;
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    basePositions[i * 3] = x;
    basePositions[i * 3 + 1] = y;
    basePositions[i * 3 + 2] = z;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));

  const moteTex = createSoftCircleTexture(
    'rgba(255, 255, 255, 0.9)',
    'rgba(255, 255, 255, 0.28)',
    64
  );

  const material = new THREE.PointsMaterial({
    color: 0xffe9b8,
    size: 0.16,
    map: moteTex,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, material);
  return { points, material, basePositions };
}

/**
 * Unified Real Three.js 3D Dress-Up Studio Stage.
 *
 * Replaces the flat 2D paper stage and CSS oval pedestal with a single
 * ACESFilmic-calibrated WebGLRenderer housing:
 * - Curved 3D infinity cyclorama, architectural softboxes & bokeh depth motes
 * - Multi-tier brushed-gold & obsidian-glass 3D turntable podium with glowing emerald rim
 * - Real 3D faceted emerald crystal hovering above the avatar
 * - Sculpted 3D volumetric relief avatar + shaded back-shell with PBR normal/specular lighting
 * - All equipped 3D Blender (pieces.glb) and procedural wardrobe meshes in the same lit scene
 * - Live Key & Rim Three.js studio lights synced to the draggable light orbs
 */
export const ThreeDressUpStage: React.FC<ThreeDressUpStageProps> = ({
  equippedItems,
  colorwayId,
  digitalTwin = null,
  modelBaseId,
  activeAngle,
  poseId,
  pedestalDeg,
  turntableStep,
  onChangeTurntableStep,
  backdropId,
  isCarBackdrop,
  studioLighting,
  equipPulse,
  posePulse,
  isWardrobeOpen,
  prefersReducedMotion = false,
  webglCanvasRef,
  avatarCanvasRef,
  onWebGLUnavailable,
  onTickSound,
  onResetPose,
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [avatarReady, setAvatarReady] = useState(false);

  // Latest prop mirrors read inside the WebGL render loop with zero restarts
  const itemsRef = useRef<EquippedItem[]>(equippedItems);
  const lightingRef = useRef<StudioLightingState>(studioLighting);
  const backdropIdRef = useRef<string>(backdropId);
  const isCarBackdropRef = useRef<boolean>(isCarBackdrop);
  const pedestalDegRef = useRef<number>(pedestalDeg);
  const turntableStepRef = useRef<number>(turntableStep);
  const reducedMotionRef = useRef<boolean>(prefersReducedMotion);
  const isWardrobeOpenRef = useRef<boolean>(isWardrobeOpen);

  itemsRef.current = equippedItems;
  // Last time the outfit changed: the stage draws at full speed for a few seconds after.
  const lastOutfitChangeRef = useRef(0);
  useEffect(() => {
    lastOutfitChangeRef.current = performance.now();
  }, [equippedItems]);
  lightingRef.current = studioLighting;
  backdropIdRef.current = backdropId;
  isCarBackdropRef.current = isCarBackdrop;
  pedestalDegRef.current = pedestalDeg;
  turntableStepRef.current = turntableStep;
  reducedMotionRef.current = prefersReducedMotion;
  isWardrobeOpenRef.current = isWardrobeOpen;

  // Interactive 360° drag-to-orbit + pointer parallax refs
  const pointerNormRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragOrbitRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startDeg: number;
    moved: boolean;
  } | null>(null);
  const targetOrbitDegRef = useRef<number>(pedestalDeg);
  const currentOrbitDegRef = useRef<number>(pedestalDeg);
  const settleEnergyRef = useRef<number>(0);

  // Live model motion (Live2D-style): the avatar mesh breathes, leans and looks
  // toward the pointer, bounces on tap, and hanging chains swing on springs.
  const liveRigRef = useRef(createRigState());
  const pointerMovedAtRef = useRef<number>(-1e9);
  const pendulumsRef = useRef<Map<string, Pendulum>>(new Map());

  // Sync external pedestalDeg step changes smoothly when user is not dragging the podium
  useEffect(() => {
    if (!dragOrbitRef.current?.active) {
      targetOrbitDegRef.current = pedestalDeg;
    }
  }, [pedestalDeg]);

  // Trigger a subtle tactile settle bounce on garment equip or pose change
  useEffect(() => {
    if (equipPulse > 0 || posePulse > 0) {
      settleEnergyRef.current = 1.0;
      nudgeRig(liveRigRef.current);
    }
  }, [equipPulse, posePulse]);

  // Scene object refs updated from React effects
  const sceneRef = useRef<THREE.Scene | null>(null);
  const itemsGroupRef = useRef<THREE.Group | null>(null);
  const entriesRef = useRef<Map<string, Mounted3DEntry>>(new Map());

  // Avatar mesh/texture/relief refs
  const avatarMeshRef = useRef<THREE.Mesh | null>(null);
  const avatarBackMeshRef = useRef<THREE.Mesh | null>(null);
  const avatarMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const avatarBackMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const avatarAlbedoTexRef = useRef<THREE.CanvasTexture | null>(null);
  const avatarOffscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const avatarReliefRef = useRef<AvatarReliefData | null>(null);
  const avatarPlaneDimsRef = useRef<{
    w: number;
    h: number;
    centerY: number;
    headTopY: number;
  }>({
    w: AVATAR_WORLD_H * 0.56,
    h: AVATAR_WORLD_H,
    centerY: DECK_TOP_Y + SNEAKER_CLEARANCE + AVATAR_WORLD_H * 0.5,
    headTopY: DECK_TOP_Y + SNEAKER_CLEARANCE + AVATAR_WORLD_H * 0.96,
  });

  const blenderPreloadTriggeredRef = useRef(false);
  const sceneDisposedRef = useRef(false);

  // Reconcile equipped 3D wardrobe items inside the unified scene
  const syncWardrobeMeshes = () => {
    const itemsGroup = itemsGroupRef.current;
    if (!itemsGroup) return;
    const entries = entriesRef.current;
    const nonFlatItems = itemsRef.current.filter((i) => !isFlatLayPiece(i.itemId));
    const activeIds = new Set(nonFlatItems.map((i) => i.instanceId));

    if (nonFlatItems.length > 0 && !blenderPreloadTriggeredRef.current) {
      blenderPreloadTriggeredRef.current = true;
      preloadBlenderPieces()
        .then(() => {
          if (sceneDisposedRef.current || !itemsGroupRef.current) return;
          for (const entry of entriesRef.current.values()) {
            itemsGroupRef.current.remove(entry.pivot);
            disposeObject3D(entry.pivot);
          }
          entriesRef.current.clear();
          syncWardrobeMeshes();
        })
        .catch(() => {});
    }

    for (const [instanceId, entry] of entries.entries()) {
      if (!activeIds.has(instanceId)) {
        itemsGroup.remove(entry.pivot);
        disposeObject3D(entry.pivot);
        entries.delete(instanceId);
      }
    }

    for (const eq of nonFlatItems) {
      const existing = entries.get(eq.instanceId);
      if (existing && existing.itemId === eq.itemId) continue;
      if (existing) {
        itemsGroup.remove(existing.pivot);
        disposeObject3D(existing.pivot);
        entries.delete(eq.instanceId);
      }

      const pivot = new THREE.Group();
      const model = build3DWardrobeItem(eq.itemId);

      _box.setFromObject(model);
      _box.getCenter(_center);
      _box.getSize(_size);
      model.position.set(-_center.x, -_center.y, -_center.z);

      const refSpan = Math.max(_size.x, _size.y * 0.72, 0.45);
      const normScale = 1.0 / refSpan;

      pivot.add(model);
      itemsGroup.add(pivot);

      entries.set(eq.instanceId, {
        itemId: eq.itemId,
        pivot,
        model,
        normScale,
      });
    }
  };

  useEffect(() => {
    syncWardrobeMeshes();
  }, [equippedItems]);

  // Render the composited virtual try-on avatar and build its 3D volumetric relief map
  const twinKey = digitalTwin
    ? `${digitalTwin.id}:${digitalTwin.removeBg ? 'cut' : 'full'}:${digitalTwin.fitProfile}:${poseId}`
    : `mrbiggs:${modelBaseId}:${activeAngle}:${poseId}`;

  const fitSignature = `${twinKey}::${colorwayId}::${equippedItems
    .map((i) => i.itemId)
    .sort()
    .join(',')}`;

  useEffect(() => {
    let active = true;

    renderVirtualTryOnCanvas(
      equippedItems,
      colorwayId,
      digitalTwin,
      activeAngle,
      poseId,
      modelBaseId
    )
      .then((rendered) => {
        if (!active || !rendered) return;

        let offscreen = avatarOffscreenCanvasRef.current;
        if (!offscreen) {
          offscreen = document.createElement('canvas');
          avatarOffscreenCanvasRef.current = offscreen;
        }
        if (
          offscreen.width !== rendered.width ||
          offscreen.height !== rendered.height
        ) {
          offscreen.width = rendered.width;
          offscreen.height = rendered.height;
        }
        const ctx = offscreen.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, offscreen.width, offscreen.height);
        ctx.drawImage(rendered, 0, 0);

        if (avatarCanvasRef) {
          avatarCanvasRef.current = offscreen;
        }

        const relief = buildAvatarReliefFromCanvas(offscreen);
        const prevRelief = avatarReliefRef.current;
        avatarReliefRef.current = relief;

        // Always allocate a fresh CanvasTexture so WebGL2 immutable texStorage2D
        // never mismatches stride/dimensions when turnaround angles change canvas width
        const prevAlbedoTex = avatarAlbedoTexRef.current;
        const albedoTex = new THREE.CanvasTexture(offscreen);
        albedoTex.colorSpace = THREE.SRGBColorSpace;
        albedoTex.wrapS = THREE.ClampToEdgeWrapping;
        albedoTex.wrapT = THREE.ClampToEdgeWrapping;
        albedoTex.minFilter = THREE.LinearFilter;
        albedoTex.magFilter = THREE.LinearFilter;
        albedoTex.generateMipmaps = false;
        albedoTex.needsUpdate = true;
        avatarAlbedoTexRef.current = albedoTex;

        // Resize avatar mesh aspect to match composited canvas proportions while
        // keeping the opaque figure height consistent and sneakers grounded on deck
        const aspect = rendered.width / Math.max(1, rendered.height);
        const targetPlaneH = AVATAR_WORLD_H / Math.max(0.72, relief.contentHeightRatio);
        const clampedPlaneH = Math.min(3.15, Math.max(2.62, targetPlaneH));
        const planeW = clampedPlaneH * aspect;

        const frontMesh = avatarMeshRef.current;
        const backMesh = avatarBackMeshRef.current;
        const frontMat = avatarMatRef.current;
        const backMat = avatarBackMatRef.current;

        if (frontMesh && backMesh && frontMat && backMat) {
          const segX = isMobileOrLowMemDevice() ? 36 : 56;
          const segY = isMobileOrLowMemDevice() ? 56 : 84;

          const frontGeo = new THREE.PlaneGeometry(planeW, clampedPlaneH, segX, segY);
          applyAvatarReliefToGeometry(frontGeo, relief, AVATAR_RELIEF_DEPTH);

          const backGeo = new THREE.PlaneGeometry(planeW, clampedPlaneH, segX, segY);
          applyAvatarReliefToGeometry(backGeo, relief, -AVATAR_RELIEF_DEPTH * 0.42);

          frontMesh.geometry?.dispose?.();
          backMesh.geometry?.dispose?.();
          frontMesh.geometry = frontGeo;
          backMesh.geometry = backGeo;

          // Ground exact sneaker bottoms cleanly above the turntable shadow
          const bottomY =
            DECK_TOP_Y + SNEAKER_CLEARANCE - relief.bottomUv * clampedPlaneH;
          const centerY = bottomY + clampedPlaneH * 0.5;
          const headTopY = bottomY + relief.topUv * clampedPlaneH;

          frontMesh.position.y = centerY;
          backMesh.position.y = centerY;
          frontMesh.visible = true;
          backMesh.visible = true;

          avatarPlaneDimsRef.current = {
            w: planeW,
            h: clampedPlaneH,
            centerY,
            headTopY,
          };

          frontMat.uniforms.uAlbedoMap.value = albedoTex;
          frontMat.uniforms.uNormalSpecMap.value = relief.normalSpecTexture;
          frontMat.uniforms.uBottomUv.value = relief.bottomUv;

          backMat.uniforms.uAlbedoMap.value = albedoTex;
          backMat.uniforms.uNormalSpecMap.value = relief.normalSpecTexture;
          backMat.uniforms.uBottomUv.value = relief.bottomUv;
        }

        if (prevAlbedoTex && prevAlbedoTex !== albedoTex) {
          prevAlbedoTex.dispose();
        }
        if (prevRelief && prevRelief.normalSpecTexture !== relief.normalSpecTexture) {
          prevRelief.normalSpecTexture.dispose();
        }
        setAvatarReady(true);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [
    fitSignature,
    equippedItems,
    colorwayId,
    digitalTwin,
    activeAngle,
    poseId,
    modelBaseId,
    avatarCanvasRef,
  ]);

  // Main unified Three.js scene & animation lifecycle
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const isMobile = isMobileOrLowMemDevice();
    const isLowPowerGl = isSoftwareGl || isMobile;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isLowPowerGl,
        preserveDrawingBuffer: true,
        powerPreference: isMobile ? 'default' : 'high-performance',
      });
    } catch {
      onWebGLUnavailable?.();
      return;
    }

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      onWebGLUnavailable?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    renderer.setPixelRatio(
      isSoftwareGl
        ? 1
        : isMobile
        ? Math.min(window.devicePixelRatio || 1, 1.35)
        : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    if (webglCanvasRef) {
      webglCanvasRef.current = renderer.domElement;
    }

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // RoomEnvironment PMREM studio IBL for gold, chrome, VVS diamonds, emerald & obsidian
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(30, 0.75, 0.1, 60);
    camera.position.set(0, CAMERA_BASE_Y, CAMERA_BASE_Z);
    camera.lookAt(0, CAMERA_LOOK_Y, 0);

    // 1. Curved Infinity Studio Cyclorama + Softboxes + Bokeh Depth Motes
    const initPalette = getBackdropPalette(backdropIdRef.current);
    const cycloramaGeo = buildCycloramaGeometry();
    const cycloramaMat = new THREE.ShaderMaterial({
      uniforms: {
        uTopColor: { value: new THREE.Color(initPalette.topHex) },
        uMidColor: { value: new THREE.Color(initPalette.midHex) },
        uFloorColor: { value: new THREE.Color(initPalette.floorHex) },
        uHorizonGlow: { value: new THREE.Color(initPalette.horizonGlowHex) },
        uKeyColor: { value: new THREE.Color('#FFC37A') },
        uKeyPos: { value: new THREE.Vector2(-1.6, 2.2) },
        uKeyStrength: { value: 0.0 },
        uRimColor: { value: new THREE.Color('#38BDF8') },
        uRimPos: { value: new THREE.Vector2(1.8, 1.7) },
        uRimStrength: { value: 0.0 },
        uStudioDim: { value: 0.0 },
        uShowGrid: { value: initPalette.showGrid ? 1.0 : 0.0 },
        uIsDark: { value: initPalette.isDark ? 1.0 : 0.0 },
      },
      vertexShader: CYCLORAMA_VERTEX_SHADER,
      fragmentShader: CYCLORAMA_FRAGMENT_SHADER,
      side: THREE.FrontSide,
    });
    const cycloramaMesh = new THREE.Mesh(cycloramaGeo, cycloramaMat);
    cycloramaMesh.visible = !isCarBackdropRef.current;
    scene.add(cycloramaMesh);

    const softboxes = buildStudioSoftboxes();
    softboxes.visible = !isCarBackdropRef.current;
    scene.add(softboxes);

    const bokeh = buildBokehMotes();
    bokeh.points.visible = !isCarBackdropRef.current;
    scene.add(bokeh.points);

    // 2. Real Three.js Studio Lighting Rig (connected live to draggable Key & Rim orbs)
    const hemiLight = new THREE.HemisphereLight(0xfff9f0, 0x94a3b8, 0.88);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.95);
    keyLight.position.set(3.8, 5.2, 6.2);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xcfe8ff, 1.15);
    rimLight.position.set(-4.5, 3.2, -3.8);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xffffff, 0.55);
    fillLight.position.set(-2.4, 1.2, 4.8);
    scene.add(fillLight);

    // 3. Multi-Tier Brushed-Gold & Obsidian-Glass 3D Turntable Podium
    const podium = buildTurntablePodium();
    scene.add(podium.root);

    // 4. Sculpted Volumetric Avatar + Shaded Back-Shell Group
    const avatarRig = new THREE.Group();
    scene.add(avatarRig);

    const placeholderTex = new THREE.DataTexture(
      new Uint8Array([0, 0, 0, 0]),
      1,
      1,
      THREE.RGBAFormat,
      THREE.UnsignedByteType
    );
    placeholderTex.needsUpdate = true;

    const placeholderNormal = new THREE.DataTexture(
      new Uint8Array([128, 128, 255, 64]),
      1,
      1,
      THREE.RGBAFormat,
      THREE.UnsignedByteType
    );
    placeholderNormal.colorSpace = THREE.NoColorSpace;
    placeholderNormal.needsUpdate = true;

    const frontMat = createAvatarPBRReliefMaterial({
      albedoMap: avatarAlbedoTexRef.current ?? placeholderTex,
      normalSpecMap: avatarReliefRef.current?.normalSpecTexture ?? placeholderNormal,
      isBackShell: false,
    });
    const backMat = createAvatarPBRReliefMaterial({
      albedoMap: avatarAlbedoTexRef.current ?? placeholderTex,
      normalSpecMap: avatarReliefRef.current?.normalSpecTexture ?? placeholderNormal,
      isBackShell: true,
    });
    avatarMatRef.current = frontMat;
    avatarBackMatRef.current = backMat;

    const initialGeo = new THREE.PlaneGeometry(1.5, AVATAR_WORLD_H, 2, 2);
    const backMesh = new THREE.Mesh(initialGeo.clone(), backMat);
    backMesh.visible = false;
    backMesh.renderOrder = 1;
    avatarRig.add(backMesh);

    const frontMesh = new THREE.Mesh(initialGeo, frontMat);
    frontMesh.visible = false;
    frontMesh.renderOrder = 2;
    avatarRig.add(frontMesh);

    avatarMeshRef.current = frontMesh;
    avatarBackMeshRef.current = backMesh;

    // If the avatar canvas already rendered before this mount, apply it immediately
    if (avatarOffscreenCanvasRef.current && avatarReliefRef.current && avatarAlbedoTexRef.current) {
      const offscreen = avatarOffscreenCanvasRef.current;
      const relief = avatarReliefRef.current;
      const aspect = offscreen.width / Math.max(1, offscreen.height);
      const targetPlaneH = AVATAR_WORLD_H / Math.max(0.72, relief.contentHeightRatio);
      const clampedPlaneH = Math.min(3.15, Math.max(2.62, targetPlaneH));
      const planeW = clampedPlaneH * aspect;
      const segX = isMobile ? 36 : 56;
      const segY = isMobile ? 56 : 84;
      const fg = new THREE.PlaneGeometry(planeW, clampedPlaneH, segX, segY);
      applyAvatarReliefToGeometry(fg, relief, AVATAR_RELIEF_DEPTH);
      const bg = new THREE.PlaneGeometry(planeW, clampedPlaneH, segX, segY);
      applyAvatarReliefToGeometry(bg, relief, -AVATAR_RELIEF_DEPTH * 0.42);
      frontMesh.geometry.dispose();
      backMesh.geometry.dispose();
      frontMesh.geometry = fg;
      backMesh.geometry = bg;
      const bottomY = DECK_TOP_Y + SNEAKER_CLEARANCE - relief.bottomUv * clampedPlaneH;
      const centerY = bottomY + clampedPlaneH * 0.5;
      frontMesh.position.y = centerY;
      backMesh.position.y = centerY;
      frontMesh.visible = true;
      backMesh.visible = true;
      frontMat.uniforms.uBottomUv.value = relief.bottomUv;
      backMat.uniforms.uBottomUv.value = relief.bottomUv;
      avatarPlaneDimsRef.current = {
        w: planeW,
        h: clampedPlaneH,
        centerY,
        headTopY: bottomY + relief.topUv * clampedPlaneH,
      };
    }

    // 5. Real 3D Faceted Emerald Crystal hovering over the avatar's head
    const emerald = buildEmeraldCrystal();
    emerald.group.position.set(0, 2.86, 0.08);
    scene.add(emerald.group);

    // 6. Unified 3D Wardrobe Items Group (pieces.glb + procedural 3D meshes)
    const itemsGroup = new THREE.Group();
    scene.add(itemsGroup);
    itemsGroupRef.current = itemsGroup;
    syncWardrobeMeshes();

    let disposed = false;
    sceneDisposedRef.current = false;

    const updateSize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      // Gently pull camera back slightly on narrow portrait screens so the full podium fits cleanly
      const narrowBoost = camera.aspect < 0.72 ? (0.72 - camera.aspect) * 2.2 : 0;
      camera.position.z = CAMERA_BASE_Z + narrowBoost;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    updateSize();

    const ro = new ResizeObserver(updateSize);
    ro.observe(container);

    let rafId = 0;
    let timerId: number | null = null;
    const startTime = performance.now();
    let lastFrameTime = startTime;

    const glCtx = renderer.getContext();
    const isWebGL2 =
      typeof WebGL2RenderingContext !== 'undefined' &&
      glCtx instanceof WebGL2RenderingContext;

    const scheduleNext = (fn: () => void) => {
      if (disposed) return;
      if (!isSoftwareGl) {
        rafId = requestAnimationFrame(fn);
        return;
      }

      const wait = () => {
        if (disposed) return;
        timerId = window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(fn);
        }, 65);
      };

      if (isWebGL2) {
        const gl2 = glCtx as WebGL2RenderingContext;
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          gl2.flush();
          const poll = () => {
            if (disposed) {
              gl2.deleteSync(sync);
              return;
            }
            const status = gl2.clientWaitSync(sync, 0, 0);
            if (status === gl2.TIMEOUT_EXPIRED) {
              timerId = window.setTimeout(poll, 16);
            } else {
              gl2.deleteSync(sync);
              wait();
            }
          };
          poll();
          return;
        }
      }
      wait();
    };

    let smoothCamX = 0;
    let smoothCamY = CAMERA_BASE_Y;

    // Phones: draw at most ~30 frames a second while someone is touching the
    // stage, drop to ~15 when it's left alone, and stop drawing while it's
    // scrolled off screen, so the page stays light and the phone stays cool.
    const activeFrameMs = isMobile ? 1000 / 30 : 0;
    const idleFrameMs = isMobile ? 1000 / 15 : 0;
    const IDLE_AFTER_MS = 4000;
    let lastInteractAt = performance.now();
    const markInteract = () => {
      lastInteractAt = performance.now();
    };
    container.addEventListener('pointerdown', markInteract, { passive: true });
    container.addEventListener('pointermove', markInteract, { passive: true });
    let lastDrawAt = 0;
    let stageOnScreen = true;
    const visibilityObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              stageOnScreen = entries.some((e) => e.isIntersecting);
            },
            { threshold: 0.05 }
          )
        : null;
    visibilityObserver?.observe(container);

    // Live model motion state for this scene
    const warpCache: {
      front: THREE.BufferGeometry | null;
      back: THREE.BufferGeometry | null;
      frontRest: Float32Array;
      backRest: Float32Array;
      w: number;
      h: number;
      aspect: number;
      lm: RigLandmarks | null;
      warped: boolean;
    } = {
      front: null,
      back: null,
      frontRest: new Float32Array(0),
      backRest: new Float32Array(0),
      w: 1,
      h: 1,
      aspect: 1,
      lm: null,
      warped: false,
    };
    const warpTmp = { u: 0, v: 0, angle: 0 };
    const warpMesh = (
      geo: THREE.BufferGeometry,
      rest: Float32Array,
      lm: RigLandmarks
    ) => {
      const pos = geo.attributes.position;
      const uv = geo.attributes.uv;
      if (!pos || !uv || rest.length !== pos.array.length) return;
      const arr = pos.array as Float32Array;
      const st = liveRigRef.current;
      for (let i = 0; i < pos.count; i++) {
        const u = uv.getX(i);
        const v = 1 - uv.getY(i);
        warpPoint(u, v, lm, st, warpCache.aspect, warpTmp);
        const i3 = i * 3;
        arr[i3] = rest[i3] + (warpTmp.u - u) * warpCache.w;
        arr[i3 + 1] = rest[i3 + 1] - (warpTmp.v - v) * warpCache.h;
      }
      pos.needsUpdate = true;
    };
    const restoreMesh = (geo: THREE.BufferGeometry | null, rest: Float32Array) => {
      const pos = geo?.attributes.position;
      if (!pos || rest.length !== pos.array.length) return;
      (pos.array as Float32Array).set(rest);
      pos.needsUpdate = true;
    };

    const renderFrame = () => {
      if (disposed) return;
      if (!stageOnScreen) {
        timerId = window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(renderFrame);
        }, 250);
        return;
      }
      const lastActivity = Math.max(lastInteractAt, lastOutfitChangeRef.current);
      const minFrameMs =
        performance.now() - lastActivity > IDLE_AFTER_MS ? idleFrameMs : activeFrameMs;
      if (minFrameMs > 0) {
        const t = performance.now();
        if (t - lastDrawAt < minFrameMs - 2) {
          rafId = requestAnimationFrame(renderFrame);
          return;
        }
        lastDrawAt = t;
      }
      if (document.hidden) {
        timerId = window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(renderFrame);
        }, 250);
        return;
      }

      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.004, (now - lastFrameTime) * 0.001));
      lastFrameTime = now;
      const elapsed = (now - startTime) * 0.001;
      const reduced = reducedMotionRef.current;

      // Smooth spring-damped continuous 360° turntable angle
      const angleDiff = targetOrbitDegRef.current - currentOrbitDegRef.current;
      currentOrbitDegRef.current += angleDiff * Math.min(1, dt * 11.5);
      const orbitDeg = currentOrbitDegRef.current;
      const orbitRad = (orbitDeg * Math.PI) / 180;

      // Subtle tactile settle bounce on outfit equip / pose change
      if (settleEnergyRef.current > 0.002) {
        settleEnergyRef.current *= Math.exp(-dt * 7.5);
      } else {
        settleEnergyRef.current = 0;
      }
      const settlePop =
        !reduced && settleEnergyRef.current > 0
          ? Math.sin(settleEnergyRef.current * Math.PI * 2.2) *
            0.032 *
            settleEnergyRef.current
          : 0;

      // Update cyclorama backdrop palette & Car backdrop transparency
      const isCar = isCarBackdropRef.current;
      cycloramaMesh.visible = !isCar;
      softboxes.visible = !isCar;
      bokeh.points.visible = !isCar && !reduced;

      const palette = getBackdropPalette(backdropIdRef.current);
      const lerpFactor = Math.min(1, dt * 6);
      cycloramaMat.uniforms.uTopColor.value.lerp(
        _tmpColor.set(palette.topHex),
        lerpFactor
      );
      cycloramaMat.uniforms.uMidColor.value.lerp(
        _tmpColor.set(palette.midHex),
        lerpFactor
      );
      cycloramaMat.uniforms.uFloorColor.value.lerp(
        _tmpColor.set(palette.floorHex),
        lerpFactor
      );
      cycloramaMat.uniforms.uHorizonGlow.value.lerp(
        _tmpColor.set(palette.horizonGlowHex),
        lerpFactor
      );
      cycloramaMat.uniforms.uShowGrid.value = palette.showGrid ? 1.0 : 0.0;
      cycloramaMat.uniforms.uIsDark.value = palette.isDark ? 1.0 : 0.0;
      bokeh.material.color.lerp(_tmpColor.set(palette.moteHex), lerpFactor);

      // Update live 3D Studio Lights (Key & Rim orbs -> Three.js lights + shader uniforms)
      const lighting = lightingRef.current;
      const keyNode = lighting.lights[0];
      const rimNode = lighting.lights[1];
      const studioActive = lighting.enabled;

      cycloramaMat.uniforms.uStudioDim.value +=
        ((studioActive ? 1.0 : 0.0) - cycloramaMat.uniforms.uStudioDim.value) *
        Math.min(1, dt * 8);

      if (studioActive) {
        const kx = (keyNode.x / 100 - 0.5) * 6.8;
        const ky = (0.5 - keyNode.y / 100) * 4.4 + 1.45;
        const kInt = keyNode.enabled ? keyNode.intensity / 100 : 0;

        const rx = (rimNode.x / 100 - 0.5) * 6.8;
        const ry = (0.5 - rimNode.y / 100) * 4.4 + 1.45;
        const rInt = rimNode.enabled ? rimNode.intensity / 100 : 0;

        keyLight.color.set(keyNode.color);
        keyLight.intensity = 0.35 + kInt * 2.95;
        keyLight.position.set(kx * 1.45, Math.max(0.4, ky * 1.55), 4.8);

        rimLight.color.set(rimNode.color);
        rimLight.intensity = 0.15 + rInt * 2.55;
        rimLight.position.set(rx * 1.5, Math.max(0.3, ry * 1.45), -3.2);

        hemiLight.intensity = 0.42;
        fillLight.intensity = 0.28;

        cycloramaMat.uniforms.uKeyColor.value.set(keyNode.color);
        cycloramaMat.uniforms.uKeyPos.value.set(kx, ky);
        cycloramaMat.uniforms.uKeyStrength.value = kInt;

        cycloramaMat.uniforms.uRimColor.value.set(rimNode.color);
        cycloramaMat.uniforms.uRimPos.value.set(rx, ry);
        cycloramaMat.uniforms.uRimStrength.value = rInt;

        // Sync Avatar PBR Relief Shader uniforms directly to the live studio lights
        const applyAvatarLights = (mat: THREE.ShaderMaterial) => {
          mat.uniforms.uKeyLightDir.value.set(kx, ky - 1.25, 3.2).normalize();
          mat.uniforms.uKeyLightColor.value.set(keyNode.color);
          mat.uniforms.uKeyLightIntensity.value = 0.18 + kInt * 0.85;
          mat.uniforms.uRimLightDir.value.set(rx, ry - 1.2, -1.5).normalize();
          mat.uniforms.uRimLightColor.value.set(rimNode.color);
          mat.uniforms.uRimLightIntensity.value = 0.14 + rInt * 0.92;
          mat.uniforms.uAmbientColor.value.set(palette.ambientHex);
          mat.uniforms.uAmbientIntensity.value = 0.42;
          mat.uniforms.uStudioLightActive.value = 1.0;
          mat.uniforms.uRimFalloff.value = 2.45;
        };
        applyAvatarLights(frontMat);
        applyAvatarLights(backMat);

        // Shift grounded contact shadow gently opposite the Key Light X position
        const shadowShiftX = keyNode.enabled ? ((50 - keyNode.x) / 50) * 0.24 : 0;
        podium.contactShadow.position.x = shadowShiftX;
      } else {
        keyLight.color.set('#FFF6E8');
        keyLight.intensity = palette.isDark ? 2.15 : 1.85;
        keyLight.position.set(3.8, 5.2, 6.2);

        rimLight.color.set(palette.isDark ? '#60A5FA' : '#DCEEFF');
        rimLight.intensity = palette.isDark ? 1.55 : 1.05;
        rimLight.position.set(-4.5, 3.2, -3.8);

        hemiLight.intensity = palette.isDark ? 0.56 : 0.92;
        fillLight.intensity = palette.isDark ? 0.35 : 0.58;

        cycloramaMat.uniforms.uKeyStrength.value = 0.0;
        cycloramaMat.uniforms.uRimStrength.value = 0.0;

        const applyDefaultLights = (mat: THREE.ShaderMaterial) => {
          mat.uniforms.uKeyLightDir.value.set(0.42, 0.54, 0.73).normalize();
          mat.uniforms.uKeyLightColor.value.set('#FFF7EA');
          mat.uniforms.uKeyLightIntensity.value = palette.isDark ? 0.58 : 0.46;
          mat.uniforms.uRimLightDir.value.set(-0.68, 0.36, -0.35).normalize();
          mat.uniforms.uRimLightColor.value.set(palette.isDark ? '#7DD3FC' : '#E2F1FF');
          mat.uniforms.uRimLightIntensity.value = palette.isDark ? 0.48 : 0.28;
          mat.uniforms.uAmbientColor.value.set(palette.ambientHex);
          mat.uniforms.uAmbientIntensity.value = palette.ambientIntensity;
          mat.uniforms.uStudioLightActive.value = 0.0;
          mat.uniforms.uRimFalloff.value = 3.05;
        };
        applyDefaultLights(frontMat);
        applyDefaultLights(backMat);

        podium.contactShadow.position.x = 0;
      }

      // Spin brushed-gold & obsidian turntable rotor smoothly with continuous orbit
      podium.rotor.rotation.y = orbitRad;

      // Subtle 3D sculptural yaw on the avatar rig between turnaround step swaps
      // plus gentle idle breathing sway
      const snappedDeg =
        turntableStepRef.current * (360 / MODEL_TURNTABLE_ANGLES.length);
      const localDeltaDeg = ((orbitDeg - snappedDeg + 540) % 360) - 180;
      const clampedAvatarYaw =
        (Math.max(-24, Math.min(24, localDeltaDeg * 0.55)) * Math.PI) / 180;
      const idleSway = reduced ? 0 : Math.sin(elapsed * 1.45) * 0.022;
      const idleBreathY = reduced ? 0 : Math.sin(elapsed * 1.9) * 0.008;

      avatarRig.rotation.y = clampedAvatarYaw + idleSway;
      avatarRig.position.y = idleBreathY;
      avatarRig.scale.set(1 + settlePop * 0.45, 1 + settlePop, 1);

      // Live model motion: bend the avatar's own mesh (both shells) every frame.
      const rigFront = avatarMeshRef.current;
      const rigBack = avatarBackMeshRef.current;
      const rigGeo = rigFront?.geometry as THREE.PlaneGeometry | undefined;
      if (rigFront && rigBack && rigGeo && rigFront.visible && rigGeo !== warpCache.front) {
        // New picture: remember the resting mesh and find the figure's outline
        const params = rigGeo.parameters;
        const relief = avatarReliefRef.current;
        const offscreen = avatarOffscreenCanvasRef.current;
        warpCache.front = rigGeo;
        warpCache.back = rigBack.geometry as THREE.BufferGeometry;
        warpCache.frontRest = new Float32Array(
          rigGeo.attributes.position.array as ArrayLike<number>
        );
        warpCache.backRest = new Float32Array(
          warpCache.back.attributes.position.array as ArrayLike<number>
        );
        warpCache.w = params?.width ?? 1;
        warpCache.h = params?.height ?? 1;
        warpCache.aspect = warpCache.w / Math.max(0.01, warpCache.h);
        warpCache.lm = offscreen
          ? measureLandmarksFromAlpha(offscreen)
          : fallbackLandmarks(
              relief ? 1 - relief.topUv : undefined,
              relief ? 1 - relief.bottomUv : undefined
            );
        warpCache.warped = false;
      }
      const rigLm = warpCache.lm;
      const rigOn =
        !reduced &&
        !!rigLm &&
        rigLm.hasAlpha &&
        !!warpCache.front &&
        rigGeo === warpCache.front;
      const rig = liveRigRef.current;
      if (rigOn && rigLm && warpCache.front) {
        const pn = pointerNormRef.current;
        stepRig(
          rig,
          {
            // The figure fills roughly the middle of the stage
            x: Math.max(-1, Math.min(1, pn.x * 1.8)),
            y: Math.max(-1, Math.min(1, (pn.y - 0.25) * 1.5)),
            active: now - pointerMovedAtRef.current < 1400,
          },
          dt
        );
        warpMesh(warpCache.front, warpCache.frontRest, rigLm);
        if (warpCache.back) warpMesh(warpCache.back, warpCache.backRest, rigLm);
        warpCache.warped = true;
      } else if (warpCache.warped) {
        // Reduced motion turned on: put the mesh back at rest
        restoreMesh(warpCache.front, warpCache.frontRest);
        restoreMesh(warpCache.back, warpCache.backRest);
        warpCache.warped = false;
      }

      // Animate real 3D faceted emerald crystal hovering above the avatar's head
      const headTopY = avatarPlaneDimsRef.current.headTopY;
      const bobY = reduced ? 0 : Math.sin(elapsed * 2.15) * 0.048;
      emerald.group.position.set(0, Math.min(2.96, headTopY + 0.27) + bobY, 0.08);
      if (!reduced) {
        emerald.crystal.rotation.y = elapsed * 1.25;
        emerald.core.rotation.y = -elapsed * 0.9;
        emerald.light.intensity = 0.58 + Math.sin(elapsed * 3.1) * 0.14;
      }

      // Drift subtle 3D bokeh depth motes in background space
      if (!isCar && !reduced) {
        const posAttr = bokeh.points.geometry.attributes.position;
        const base = bokeh.basePositions;
        for (let i = 0; i < posAttr.count; i++) {
          const i3 = i * 3;
          posAttr.setXYZ(
            i,
            base[i3] + Math.sin(elapsed * 0.35 + i * 1.1) * 0.16,
            base[i3 + 1] + Math.cos(elapsed * 0.28 + i * 0.8) * 0.12,
            base[i3 + 2]
          );
        }
        posAttr.needsUpdate = true;
      }

      // Position & animate all equipped 3D wardrobe items in the exact same lit scene
      const dims = avatarPlaneDimsRef.current;
      const overlayWorldH = dims.h;
      const overlayWorldW = dims.h * 0.6;
      const cosA = Math.cos(orbitRad);
      const sinA = Math.sin(orbitRad);

      for (const eq of itemsRef.current) {
        const entry = entriesRef.current.get(eq.instanceId);
        if (!entry) continue;
        const meta = getItemById(eq.itemId);
        if (!meta) continue;

        const anatomy = ITEM_3D_ANATOMY[eq.itemId] ?? {
          depthOffset: 0.2,
          stageScale: 0.92,
          thumbDistance: 2.5,
          thumbRotation: [0.16, -0.34, 0] as [number, number, number],
        };

        const isWorn = meta.slot !== 'free';
        const isHeadwear = meta.category === 'headwear';
        const isBehind = meta.zLayer === 'behind';

        let visible = true;
        if (isWorn && !isBehind && !isHeadwear && cosA < -0.28) {
          visible = false;
        }
        entry.pivot.visible = visible;
        if (!visible) continue;

        const anchorX = (eq.x / 100 - 0.5) * overlayWorldW;
        const anchorY = dims.centerY + (0.5 - eq.y / 100) * overlayWorldH;
        const radialDepth = anatomy.depthOffset * (overlayWorldW / 4.8);
        const reliefClearance = isBehind
          ? -AVATAR_RELIEF_DEPTH * 0.65
          : AVATAR_RELIEF_DEPTH * 0.85;

        let posX = anchorX;
        let posY = anchorY + idleBreathY;
        let posZ = reliefClearance;

        let bodyAngle = 0;
        let swing = 0;
        if (isWorn) {
          posX = anchorX + sinA * radialDepth;
          posZ = cosA * radialDepth + reliefClearance;
          if (rigOn && rigLm) {
            // Ride along with the bending body so pieces stay glued on
            const u = 0.5 + ((eq.x / 100 - 0.5) * 0.6) / warpCache.aspect;
            const v = eq.y / 100;
            warpPoint(u, v, rigLm, rig, warpCache.aspect, warpTmp);
            posX += (warpTmp.u - u) * warpCache.w;
            posY -= (warpTmp.v - v) * warpCache.h;
            bodyAngle = warpTmp.angle;
            if (PIECE_MOTION[eq.itemId] === 'sway') {
              let pend = pendulumsRef.current.get(eq.instanceId);
              if (!pend) {
                pend = createPendulum();
                pendulumsRef.current.set(eq.instanceId, pend);
              }
              swing = stepPendulum(pend, warpTmp.u * warpCache.aspect, dt, bodyAngle);
            }
          }
          entry.pivot.rotation.set(
            0.05,
            orbitRad,
            -(eq.rotation * Math.PI) / 180 - bodyAngle
          );
        } else {
          posY =
            anchorY + (reduced ? 0 : Math.sin(elapsed * 2.1 + eq.zIndex) * 0.045);
          posZ = 0.34;
          entry.pivot.rotation.set(
            0.12,
            (reduced ? 0 : Math.sin(elapsed * 1.15 + eq.zIndex * 0.9) * 0.34) +
              orbitRad * 0.12,
            -(eq.rotation * Math.PI) / 180
          );
        }

        const targetWorldW =
          (meta.baseWidthPct / 100) * overlayWorldW * eq.scale * anatomy.stageScale;
        const s = targetWorldW * entry.normScale * (1 + settlePop * 0.4);

        entry.pivot.position.set(posX, posY, posZ + eq.zIndex * 0.008);
        entry.pivot.scale.set(eq.flipped ? -s : s, s, s);

        // Live 3D micro-animations (spinning $ medallion, wings, sparkles, float)
        if (!reduced) {
          const ud = entry.model.userData;
          if (ud.spinPart && ud.spinPart instanceof THREE.Object3D) {
            ud.spinPart.rotation.z = elapsed * 2.6;
          }
          if (ud.wingLeft && ud.wingLeft instanceof THREE.Object3D) {
            ud.wingLeft.rotation.y = 0.18 + Math.sin(elapsed * 2.2) * 0.14;
          }
          if (ud.wingRight && ud.wingRight instanceof THREE.Object3D) {
            ud.wingRight.rotation.y = -0.18 - Math.sin(elapsed * 2.2) * 0.14;
          }
          if (ud.twinkle) {
            const pulse = 0.88 + Math.sin(elapsed * 4.5) * 0.16;
            entry.model.scale.setScalar(pulse);
            entry.model.rotation.y = elapsed * 1.3;
          } else {
            const kind = PIECE_MOTION[eq.itemId];
            if (kind) {
              const spec = PIECE_MOTION_3D[kind];
              const damp = isWorn ? 0.5 : 1;
              const t = elapsed * spec.speed + motionPhase(eq.instanceId);
              entry.model.rotation.set(
                Math.sin(t) * spec.rx * damp,
                Math.sin(t * 0.73 + 0.4) * spec.ry * damp,
                Math.cos(t) * spec.rz * damp
              );
              entry.model.scale.setScalar(
                spec.breathe ? 1 + Math.sin(t) * spec.breathe * damp : 1
              );
            }
          }
          if (swing !== 0) {
            // Chains and pendants hang and swing with the body's movement
            entry.model.rotation.z += -swing * (eq.flipped ? -1 : 1);
          }
        }
      }
      if (pendulumsRef.current.size > itemsRef.current.length + 12) {
        pendulumsRef.current.clear();
      }

      // Smooth pointer camera parallax so the studio feels unmistakably 3D on hover
      const parallaxScale = reduced || isMobile ? 0 : 1;
      const targetCamX = pointerNormRef.current.x * 0.24 * parallaxScale;
      const targetCamY =
        CAMERA_BASE_Y + pointerNormRef.current.y * 0.11 * parallaxScale;
      smoothCamX += (targetCamX - smoothCamX) * Math.min(1, dt * 5.5);
      smoothCamY += (targetCamY - smoothCamY) * Math.min(1, dt * 5.5);
      camera.position.x = smoothCamX;
      camera.position.y = smoothCamY;
      camera.lookAt(0, CAMERA_LOOK_Y, 0);

      renderer.render(scene, camera);
      scheduleNext(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      disposed = true;
      visibilityObserver?.disconnect();
      container.removeEventListener('pointerdown', markInteract);
      container.removeEventListener('pointermove', markInteract);
      sceneDisposedRef.current = true;
      cancelAnimationFrame(rafId);
      if (timerId !== null) clearTimeout(timerId);
      ro.disconnect();

      for (const entry of entriesRef.current.values()) {
        itemsGroup.remove(entry.pivot);
        disposeObject3D(entry.pivot);
      }
      entriesRef.current.clear();
      itemsGroupRef.current = null;
      sceneRef.current = null;

      avatarMeshRef.current = null;
      avatarBackMeshRef.current = null;
      avatarMatRef.current = null;
      avatarBackMatRef.current = null;

      disposeObject3D(podium.root);
      disposeObject3D(emerald.group);
      disposeObject3D(softboxes);
      disposeObject3D(avatarRig);
      cycloramaGeo.dispose();
      cycloramaMat.dispose();
      bokeh.points.geometry.dispose();
      bokeh.material.map?.dispose?.();
      bokeh.material.dispose();
      placeholderTex.dispose();
      placeholderNormal.dispose();
      avatarAlbedoTexRef.current?.dispose();
      avatarAlbedoTexRef.current = null;
      avatarReliefRef.current?.normalSpecTexture.dispose();
      avatarReliefRef.current = null;
      releaseCanvas(avatarOffscreenCanvasRef.current);
      avatarOffscreenCanvasRef.current = null;

      envTarget.dispose();
      const glCanvas = renderer.domElement;
      glCanvas.removeEventListener('webglcontextlost', handleContextLost);
      if (webglCanvasRef && webglCanvasRef.current === glCanvas) {
        webglCanvasRef.current = null;
      }
      renderer.dispose();
      releaseCanvas(glCanvas);
      if (glCanvas.parentNode === container) {
        container.removeChild(glCanvas);
      }
    };
  }, [onWebGLUnavailable, webglCanvasRef]);

  // Pointer parallax tracker on the stage container
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = mountRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointerNormRef.current.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    pointerNormRef.current.y = (0.5 - (e.clientY - rect.top) / rect.height) * 2;
    pointerMovedAtRef.current = performance.now();
  };

  // A tap on the model gives it a springy bounce away from the finger
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = mountRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const y = (0.5 - (e.clientY - rect.top) / rect.height) * 2;
    pointerNormRef.current.x = x;
    pointerNormRef.current.y = y;
    pointerMovedAtRef.current = performance.now();
    if (Math.abs(x) < 0.45 && y > -0.7 && !reducedMotionRef.current) {
      pokeRig(liveRigRef.current, x);
    }
  };

  const handlePointerLeave = () => {
    pointerNormRef.current.x = 0;
    pointerNormRef.current.y = 0;
  };

  // Interactive continuous 360° drag-to-orbit on the 3D turntable podium hit-zone
  const handlePodiumPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    dragOrbitRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startDeg: currentOrbitDegRef.current,
      moved: false,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }
  };

  const handlePodiumPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragOrbitRef.current;
    if (!drag || !drag.active) return;
    e.stopPropagation();
    const dx = e.clientX - drag.startX;
    if (Math.abs(dx) > 5) drag.moved = true;

    const nextDeg = drag.startDeg + dx * 0.95;
    targetOrbitDegRef.current = nextDeg;

    const len = MODEL_TURNTABLE_ANGLES.length;
    const degPerStep = 360 / len;
    const rawStep = Math.round(nextDeg / degPerStep);
    const wrappedStep = ((rawStep % len) + len) % len;
    if (wrappedStep !== turntableStepRef.current) {
      onResetPose?.();
      onChangeTurntableStep(wrappedStep);
      onTickSound?.();
    }
  };

  const handlePodiumPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragOrbitRef.current;
    if (!drag || !drag.active) return;
    e.stopPropagation();
    const wasTap = !drag.moved && Math.abs(e.clientX - drag.startX) < 6;
    dragOrbitRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const len = MODEL_TURNTABLE_ANGLES.length;
    const degPerStep = 360 / len;

    if (wasTap) {
      onResetPose?.();
      const nextStep = (turntableStepRef.current + 1) % len;
      targetOrbitDegRef.current =
        Math.round(currentOrbitDegRef.current / degPerStep) * degPerStep +
        degPerStep;
      onChangeTurntableStep(nextStep);
      onTickSound?.();
    } else {
      // Settle smoothly onto the nearest 90° turnaround stop
      targetOrbitDegRef.current =
        Math.round(targetOrbitDegRef.current / degPerStep) * degPerStep;
    }
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerDown={handleStagePointerDown}
      onPointerLeave={handlePointerLeave}
      className={`relative w-full h-full overflow-hidden ${className}`}
    >
      <div
        ref={mountRef}
        className="w-full h-full transition-opacity duration-300"
        style={{ opacity: avatarReady ? 1 : 0.96 }}
      />

      {/* Interactive 360° Drag-to-Orbit Hit Zone over the 3D Turntable Podium */}
      <div
        data-turntable="true"
        role="slider"
        aria-label="Drag or tap 3D turntable podium to rotate 360 degrees"
        aria-valuetext={`${Math.round(((pedestalDeg % 360) + 360) % 360)} degrees`}
        onPointerDown={handlePodiumPointerDown}
        onPointerMove={handlePodiumPointerMove}
        onPointerUp={handlePodiumPointerUp}
        onPointerCancel={handlePodiumPointerUp}
        title="Drag or tap turntable podium to orbit 360°"
        className="touch-none absolute bottom-1 sm:bottom-2 left-1/2 -translate-x-1/2 w-[56%] max-w-[340px] h-[16%] min-h-[48px] max-h-[86px] z-[26] cursor-ew-resize active:cursor-grabbing rounded-full"
      />
    </div>
  );
};
