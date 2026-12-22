import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FolderOpen,
  RotateCcw,
  SlidersHorizontal,
  SmilePlus,
  User,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  EquippedItem,
  ModelPoseId,
  SlotKey,
  SuitColorwayId,
} from '../types/wardrobe';
import { getItemById } from '../data/wardrobe';
import {
  build3DWardrobeItem,
  disposeObject3D,
  ITEM_3D_ANATOMY,
} from '../three/itemModels3D';
import { preloadBlenderPieces } from '../three/blenderPieces';
import {
  getFlatLayPieceDataUrl,
  isFlatLayPiece,
} from '../utils/flatLayExtractor';
import { isMobileOrLowMemDevice, releaseCanvas } from '../utils/mobilePerf';
import type { StudioLightingState } from '../utils/studioLighting';
import {
  createProceduralGnmRig,
  DEFAULT_GNM_CONFIG,
  GNM_EXPRESSION_PRESETS,
  GNM_SKIN_TONES,
  loadGnmAvatarConfig,
  loadImportedGnmGlb,
  saveGnmAvatarConfig,
  type GnmAvatarConfig,
  type GnmExpressionPresetId,
  type GnmHairStyleId,
  type GnmRigController,
  type ImportedGnmGlbDriver,
  type ImportedGnmGlbInfo,
} from '../three/gnmParametricAvatar';

export interface GnmThreeStageProps {
  equippedItems: EquippedItem[];
  colorwayId: SuitColorwayId;
  poseId: ModelPoseId;
  pedestalDeg: number;
  backdropId: string;
  isCarBackdrop: boolean;
  studioLighting: StudioLightingState;
  equipPulse: number;
  posePulse: number;
  isPhotoMode?: boolean;
  prefersReducedMotion?: boolean;
  webglCanvasRef?: React.MutableRefObject<HTMLCanvasElement | null>;
  onWebGLUnavailable?: () => void;
  onTickSound?: () => void;
  className?: string;
}

interface BackdropPalette {
  topHex: string;
  midHex: string;
  floorHex: string;
  horizonGlowHex: string;
  ambientHex: string;
  isDark: boolean;
  showGrid: boolean;
}

const BACKDROP_PALETTES: Record<string, BackdropPalette> = {
  studio: {
    topHex: '#EAE3D7',
    midHex: '#F4EFE6',
    floorHex: '#DCD3C3',
    horizonGlowHex: '#FFFBF3',
    ambientHex: '#FFF9F0',
    isDark: false,
    showGrid: false,
  },
  'chrome-grid': {
    topHex: '#D8CDBB',
    midHex: '#E8DFCF',
    floorHex: '#CFC2AC',
    horizonGlowHex: '#F9F3E6',
    ambientHex: '#F8FAFC',
    isDark: false,
    showGrid: true,
  },
  magazine: {
    topHex: '#F1E3E8',
    midHex: '#FAF0F3',
    floorHex: '#E2D0D8',
    horizonGlowHex: '#FFF8FA',
    ambientHex: '#FFF5F8',
    isDark: false,
    showGrid: false,
  },
  airbrush: {
    topHex: '#D6CCEE',
    midHex: '#EFE2EA',
    floorHex: '#D5C7DF',
    horizonGlowHex: '#FFE8D8',
    ambientHex: '#FFF6FB',
    isDark: false,
    showGrid: false,
  },
  spotlight: {
    topHex: '#0A0D16',
    midHex: '#121828',
    floorHex: '#090C14',
    horizonGlowHex: '#1E2A45',
    ambientHex: '#CBD5E1',
    isDark: true,
    showGrid: false,
  },
};

const FLOOR_Y = -0.34;
const DECK_TOP_Y = -0.15;
const SNEAKER_CLEARANCE = 0.012;

const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();

let _cachedSoftwareGl: boolean | null = null;
function detectSoftwareWebGL(): boolean {
  if (_cachedSoftwareGl !== null) return _cachedSoftwareGl;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) {
      _cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    _cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return _cachedSoftwareGl;
  } catch {
    _cachedSoftwareGl = true;
    return true;
  }
}

function buildCycloramaGeometry(): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(24, 16, 20, 48);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const v = uv.getY(i);
    let y = FLOOR_Y;
    let z = 0;
    if (v <= 0.44) {
      const t = v / 0.44;
      z = 4.8 - t * 7.0;
      y = FLOOR_Y;
    } else if (v <= 0.68) {
      const t = (v - 0.44) / 0.24;
      const theta = t * (Math.PI * 0.5);
      const R = 3.1;
      z = -2.2 - Math.sin(theta) * R;
      y = FLOOR_Y + R - Math.cos(theta) * R;
    } else {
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

const CYC_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const CYC_FRAG = /* glsl */ `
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

  void main() {
    float coveMix = smoothstep(0.32, 0.62, vUv.y);
    float wallMix = smoothstep(0.60, 0.96, vUv.y);
    vec3 col = mix(uFloorColor, uMidColor, coveMix);
    col = mix(col, uTopColor, wallMix);

    float radialBack = length(vec2(vWorldPos.x * 0.24, (vWorldPos.y - 1.35) * 0.32));
    float centerGlow = exp(-radialBack * radialBack * 1.45);
    col = mix(col, uHorizonGlow, centerGlow * (uIsDark > 0.5 ? 0.55 : 0.42));

    float floorMask = 1.0 - smoothstep(0.40, 0.58, vUv.y);
    float floorDist = length(vec2(vWorldPos.x * 0.18, (vWorldPos.z + 0.1) * 0.21));
    float edgeVig = smoothstep(0.24, 1.22, length(vec2(vWorldPos.x * 0.17, (vWorldPos.y - 1.35) * 0.16)));
    col *= 1.0 - edgeVig * (uIsDark > 0.5 ? 0.44 : 0.18);

    if (uShowGrid > 0.5 && floorMask > 0.02) {
      vec2 gridUv = vWorldPos.xz * 1.65;
      vec2 gridLine = abs(fract(gridUv - 0.5) - 0.5) / max(vec2(0.001), fwidth(gridUv));
      float line = 1.0 - min(min(gridLine.x, gridLine.y), 1.0);
      float gridFade = exp(-floorDist * floorDist * 1.15) * floorMask;
      col = mix(col, vec3(0.46, 0.42, 0.36), line * gridFade * 0.28);
    }

    col *= mix(vec3(1.0), vec3(0.28, 0.30, 0.36), uStudioDim);

    if (uKeyStrength > 0.001) {
      vec2 dKey = vec2(vWorldPos.x - uKeyPos.x, (vWorldPos.y - uKeyPos.y) * 0.82);
      col += uKeyColor * exp(-dot(dKey, dKey) * 0.095) * uKeyStrength * (uIsDark > 0.5 ? 0.82 : 0.62);
    }
    if (uRimStrength > 0.001) {
      vec2 dRim = vec2(vWorldPos.x - uRimPos.x, (vWorldPos.y - uRimPos.y) * 0.82);
      col += uRimColor * exp(-dot(dRim, dRim) * 0.11) * uRimStrength * (uIsDark > 0.5 ? 0.74 : 0.56);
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
      size * 0.05,
      size * 0.5,
      size * 0.5,
      size * 0.5
    );
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.5, outerColor);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildTurntablePodium(): {
  root: THREE.Group;
  rotor: THREE.Group;
  contactShadow: THREE.Mesh;
} {
  const root = new THREE.Group();
  const rotor = new THREE.Group();
  root.add(rotor);

  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.94, 1.01, 0.095, 56),
    new THREE.MeshStandardMaterial({
      color: 0x161920,
      metalness: 0.72,
      roughness: 0.34,
    })
  );
  plinth.position.y = FLOOR_Y + 0.048;
  root.add(plinth);

  const emeraldRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.935, 0.015, 12, 72),
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.75,
      roughness: 0.2,
      metalness: 0.15,
    })
  );
  emeraldRim.rotation.x = Math.PI / 2;
  emeraldRim.position.y = FLOOR_Y + 0.098;
  root.add(emeraldRim);

  const topDeck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.86, 0.92, 0.095, 56),
    new THREE.MeshPhysicalMaterial({
      color: 0x090b10,
      metalness: 0.14,
      roughness: 0.16,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
    })
  );
  topDeck.position.y = DECK_TOP_Y - 0.048;
  rotor.add(topDeck);

  const goldBevel = new THREE.Mesh(
    new THREE.TorusGeometry(0.865, 0.022, 14, 72),
    new THREE.MeshStandardMaterial({
      color: 0xd9b36c,
      metalness: 0.9,
      roughness: 0.22,
    })
  );
  goldBevel.rotation.x = Math.PI / 2;
  goldBevel.position.y = DECK_TOP_Y - 0.006;
  rotor.add(goldBevel);

  const innerRing = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.638, 64),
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

  const shadowTex = createSoftCircleTexture(
    'rgba(5, 8, 16, 0.45)',
    'rgba(5, 8, 16, 0.14)',
    128
  );
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 0.72),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, DECK_TOP_Y + 0.005, 0.02);
  root.add(contactShadow);

  return { root, rotor, contactShadow };
}

function buildEmeraldCrystal(): {
  group: THREE.Group;
  crystal: THREE.Mesh;
  core: THREE.Mesh;
} {
  const group = new THREE.Group();
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.105, 0),
    new THREE.MeshPhysicalMaterial({
      color: 0x059669,
      emissive: 0x047857,
      emissiveIntensity: 0.36,
      metalness: 0.08,
      roughness: 0.08,
      clearcoat: 1.0,
      flatShading: true,
      transparent: true,
      opacity: 0.94,
    })
  );
  crystal.scale.set(0.74, 1.44, 0.74);
  group.add(crystal);

  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.055, 0),
    new THREE.MeshBasicMaterial({
      color: 0x6ee7b7,
      transparent: true,
      opacity: 0.46,
    })
  );
  core.scale.set(0.68, 1.28, 0.68);
  group.add(core);
  return { group, crystal, core };
}

/**
 * Builds a contoured 3D curved garment shell from a transparent 2D flat-lay PNG
 * so every jersey, hoodie, tee, pants, shorts, or flat-lay piece in the Dress-Up
 * Game wraps cleanly around the 3D GNM body in 360°.
 */
function buildFlatLayWrapMesh(
  slot: SlotKey,
  texture: THREE.Texture
): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.14,
    roughness: 0.78,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  if (slot === 'shirt' || slot === 'outer') {
    const r = slot === 'outer' ? 0.305 : 0.285;
    const h = slot === 'outer' ? 0.84 : 0.76;
    const frontArc = new THREE.CylinderGeometry(
      r,
      r * 0.9,
      h,
      24,
      1,
      true,
      -Math.PI * 0.48,
      Math.PI * 0.96
    );
    const frontMesh = new THREE.Mesh(frontArc, mat);
    frontMesh.scale.set(1.06, 1, 0.66);
    group.add(frontMesh);

    const backArc = new THREE.CylinderGeometry(
      r * 0.98,
      r * 0.88,
      h,
      24,
      1,
      true,
      Math.PI * 0.52,
      Math.PI * 0.96
    );
    const backMat = mat.clone();
    backMat.color.set('#d4d4d8');
    const backMesh = new THREE.Mesh(backArc, backMat);
    backMesh.scale.set(1.06, 1, 0.66);
    group.add(backMesh);
  } else if (slot === 'bottoms' || slot === 'belt') {
    const r = slot === 'belt' ? 0.24 : 0.255;
    const h = slot === 'belt' ? 0.16 : 1.05;
    const frontArc = new THREE.CylinderGeometry(
      r,
      r * 0.96,
      h,
      22,
      1,
      true,
      -Math.PI * 0.46,
      Math.PI * 0.92
    );
    const frontMesh = new THREE.Mesh(frontArc, mat);
    frontMesh.scale.set(1.08, 1, 0.78);
    if (slot === 'bottoms') frontMesh.position.y = -0.44;
    group.add(frontMesh);

    const backArc = new THREE.CylinderGeometry(
      r * 0.98,
      r * 0.94,
      h,
      22,
      1,
      true,
      Math.PI * 0.54,
      Math.PI * 0.92
    );
    const backMat = mat.clone();
    backMat.color.set('#d4d4d8');
    const backMesh = new THREE.Mesh(backArc, backMat);
    backMesh.scale.set(1.08, 1, 0.78);
    if (slot === 'bottoms') backMesh.position.y = -0.44;
    group.add(backMesh);
  } else {
    const sizeW = slot === 'hat' ? 0.42 : slot === 'shoes' ? 0.28 : 0.36;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(sizeW, sizeW), mat);
    group.add(plane);
  }

  return group;
}

interface MountedWardrobeNode {
  instanceId: string;
  itemId: string;
  parent: THREE.Object3D;
  pivot: THREE.Group;
  model: THREE.Group;
  isFreeProp: boolean;
  zIndex: number;
}

type DockTab = 'body' | 'face' | 'glb';

export const GnmThreeStage: React.FC<GnmThreeStageProps> = ({
  equippedItems,
  colorwayId,
  poseId,
  pedestalDeg,
  backdropId,
  isCarBackdrop,
  studioLighting,
  equipPulse,
  posePulse,
  isPhotoMode = false,
  prefersReducedMotion = false,
  webglCanvasRef,
  onWebGLUnavailable,
  onTickSound,
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [config, setConfig] = useState<GnmAvatarConfig>(() =>
    loadGnmAvatarConfig()
  );
  const [cameraFocus, setCameraFocus] = useState<'full' | 'head'>('full');
  const [dockOpen, setDockOpen] = useState(true);
  const [dockTab, setDockTab] = useState<DockTab>('body');
  const [importedGlbInfo, setImportedGlbInfo] =
    useState<ImportedGnmGlbInfo | null>(null);
  const [glbError, setGlbError] = useState<string | null>(null);
  const [glbLoading, setGlbLoading] = useState(false);

  // Persist GNM avatar configuration locally
  useEffect(() => {
    saveGnmAvatarConfig(config);
  }, [config]);

  // Live prop/state refs for zero-restart Three.js loop
  const configRef = useRef(config);
  configRef.current = config;
  const poseIdRef = useRef(poseId);
  poseIdRef.current = poseId;
  const colorwayIdRef = useRef(colorwayId);
  colorwayIdRef.current = colorwayId;
  const itemsRef = useRef(equippedItems);
  itemsRef.current = equippedItems;
  const lightingRef = useRef(studioLighting);
  lightingRef.current = studioLighting;
  const backdropIdRef = useRef(backdropId);
  backdropIdRef.current = backdropId;
  const isCarRef = useRef(isCarBackdrop);
  isCarRef.current = isCarBackdrop;
  const reducedRef = useRef(prefersReducedMotion);
  reducedRef.current = prefersReducedMotion;
  const cameraFocusRef = useRef(cameraFocus);
  cameraFocusRef.current = cameraFocus;

  // Orbit & pitch interaction refs
  const targetOrbitDegRef = useRef(pedestalDeg);
  const currentOrbitDegRef = useRef(pedestalDeg);
  const targetPitchRef = useRef(0.02);
  const currentPitchRef = useRef(0.02);
  const settleEnergyRef = useRef(0);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    startDeg: number;
    startPitch: number;
    lastX: number;
    lastAt: number;
    velDegPerMs: number;
  } | null>(null);

  useEffect(() => {
    if (!dragRef.current?.active) {
      targetOrbitDegRef.current = pedestalDeg;
    }
  }, [pedestalDeg]);

  useEffect(() => {
    if (equipPulse > 0 || posePulse > 0) {
      settleEnergyRef.current = 1.0;
    }
  }, [equipPulse, posePulse]);

  // Three.js scene & avatar rig refs
  const avatarStageGroupRef = useRef<THREE.Group | null>(null);
  const proceduralRigRef = useRef<GnmRigController | null>(null);
  const importedDriverRef = useRef<ImportedGnmGlbDriver | null>(null);
  const freePropsGroupRef = useRef<THREE.Group | null>(null);
  const mountedWardrobeRef = useRef<Map<string, MountedWardrobeNode>>(new Map());
  const disposedRef = useRef(false);
  const syncWardrobeRef = useRef<() => void>(() => {});

  const getActiveMounts = () =>
    importedDriverRef.current?.mounts ?? proceduralRigRef.current?.mounts ?? null;

  // Mount all equipped wardrobe pieces (both 3D pieces AND flat-lay garments) onto GNM anatomical mounts
  const reconcileWardrobeOnGnm = () => {
    const mounts = getActiveMounts();
    const freeGroup = freePropsGroupRef.current;
    if (!mounts || !freeGroup || disposedRef.current) return;

    const existingMap = mountedWardrobeRef.current;
    const activeIds = new Set(itemsRef.current.map((i) => i.instanceId));

    // Remove unequipped pieces
    for (const [id, node] of existingMap.entries()) {
      if (!activeIds.has(id)) {
        node.parent.remove(node.pivot);
        disposeObject3D(node.pivot);
        existingMap.delete(id);
      }
    }

    // Add newly equipped pieces
    for (const eq of itemsRef.current) {
      const existing = existingMap.get(eq.instanceId);
      if (existing && existing.itemId === eq.itemId) continue;
      if (existing) {
        existing.parent.remove(existing.pivot);
        disposeObject3D(existing.pivot);
        existingMap.delete(eq.instanceId);
      }

      const meta = getItemById(eq.itemId);
      if (!meta) continue;

      const isFlat = isFlatLayPiece(eq.itemId);
      const pivot = new THREE.Group();
      pivot.name = `gnm_item_${eq.itemId}`;

      // Select anatomical mount based on wardrobe slot
      let parent: THREE.Object3D = freeGroup;
      let isFreeProp = false;
      let targetWidth = 0.45;
      const offset = new THREE.Vector3(0, 0, 0);

      switch (meta.slot) {
        case 'hat':
          parent = mounts.headMount;
          targetWidth = 0.38;
          offset.set(0, 0.04, 0.02);
          break;
        case 'eyewear':
          parent = mounts.faceMount;
          targetWidth = 0.25;
          offset.set(0, 0.015, 0.025);
          break;
        case 'face':
          parent = mounts.faceMount;
          targetWidth = 0.14;
          offset.set(0, -0.095, 0.015);
          break;
        case 'chain':
          parent = mounts.chestMount;
          targetWidth = 0.34;
          offset.set(0, -0.02, 0.03);
          break;
        case 'wrist':
        case 'ring':
          parent = mounts.leftWristMount;
          targetWidth = 0.15;
          offset.set(0, 0, 0);
          break;
        case 'wings':
          parent = mounts.backMount;
          targetWidth = 1.35;
          offset.set(0, 0.08, -0.05);
          break;
        case 'shirt':
        case 'outer':
          parent = mounts.torsoMount;
          targetWidth = meta.slot === 'outer' ? 0.68 : 0.62;
          offset.set(0, 0.0, 0.0);
          break;
        case 'bottoms':
        case 'belt':
          parent = mounts.hipsMount;
          targetWidth = meta.slot === 'belt' ? 0.48 : 0.56;
          offset.set(0, meta.slot === 'belt' ? 0.05 : -0.45, 0.0);
          break;
        case 'shoes':
        case 'socks':
          parent = mounts.leftFootMount;
          targetWidth = 0.24;
          offset.set(0, 0.02, 0.02);
          break;
        case 'bag':
          parent = mounts.hipsMount;
          targetWidth = 0.36;
          offset.set(0.32, -0.1, 0.04);
          break;
        default:
          parent = freeGroup;
          isFreeProp = true;
          targetWidth = 0.48;
          offset.set(
            (eq.x / 100 - 0.5) * 1.65,
            DECK_TOP_Y + 0.15 + (1 - eq.y / 100) * 2.55,
            0.32
          );
          break;
      }

      if (!isFlat) {
        const model = build3DWardrobeItem(eq.itemId);
        _box.setFromObject(model);
        _box.getCenter(_center);
        _box.getSize(_size);
        model.position.set(-_center.x, -_center.y, -_center.z);
        const span = Math.max(_size.x, _size.y * 0.72, 0.35);
        const anatomy = ITEM_3D_ANATOMY[eq.itemId];
        const s =
          (targetWidth / span) *
          (anatomy ? anatomy.stageScale : 0.94) *
          Math.max(0.7, Math.min(1.35, eq.scale));
        pivot.position.copy(offset);
        pivot.scale.set(eq.flipped ? -s : s, s, s);
        pivot.rotation.z = -(eq.rotation * Math.PI) / 180;
        pivot.add(model);
        parent.add(pivot);
        existingMap.set(eq.instanceId, {
          instanceId: eq.instanceId,
          itemId: eq.itemId,
          parent,
          pivot,
          model,
          isFreeProp,
          zIndex: eq.zIndex,
        });
      } else {
        // Flat-lay 2D apparel/merch -> load PNG onto curved 3D garment wrap shell
        const placeholderGroup = new THREE.Group();
        pivot.position.copy(offset);
        pivot.add(placeholderGroup);
        parent.add(pivot);
        const node: MountedWardrobeNode = {
          instanceId: eq.instanceId,
          itemId: eq.itemId,
          parent,
          pivot,
          model: placeholderGroup,
          isFreeProp,
          zIndex: eq.zIndex,
        };
        existingMap.set(eq.instanceId, node);

        const targetId = eq.instanceId;
        getFlatLayPieceDataUrl(eq.itemId)
          .then((dataUrl) => {
            if (!dataUrl || disposedRef.current) return;
            const currentNode = mountedWardrobeRef.current.get(targetId);
            if (!currentNode || currentNode.itemId !== eq.itemId) return;
            const img = new Image();
            img.onload = () => {
              if (disposedRef.current) return;
              const stillActive = mountedWardrobeRef.current.get(targetId);
              if (!stillActive || stillActive.itemId !== eq.itemId) return;
              const off = document.createElement('canvas');
              off.width = Math.max(2, img.naturalWidth || 256);
              off.height = Math.max(2, img.naturalHeight || 256);
              const ctx = off.getContext('2d');
              if (!ctx) return;
              ctx.drawImage(img, 0, 0, off.width, off.height);
              const tex = new THREE.CanvasTexture(off);
              tex.colorSpace = THREE.SRGBColorSpace;
              tex.needsUpdate = true;
              const wrap = buildFlatLayWrapMesh(meta.slot, tex);
              stillActive.pivot.remove(stillActive.model);
              disposeObject3D(stillActive.model);
              stillActive.pivot.add(wrap);
              stillActive.model = wrap;
            };
            img.src = dataUrl;
          })
          .catch(() => {});
      }
    }
  };

  syncWardrobeRef.current = reconcileWardrobeOnGnm;

  useEffect(() => {
    reconcileWardrobeOnGnm();
  }, [equippedItems, importedGlbInfo]);

  // Main unified WebGL studio lifecycle
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const isMobile = isMobileOrLowMemDevice();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !(isSoftwareGl || isMobile),
        preserveDrawingBuffer: true,
        powerPreference: isMobile ? 'default' : 'high-performance',
      });
    } catch {
      onWebGLUnavailable?.();
      return;
    }

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      onWebGLUnavailable?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2)
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    if (webglCanvasRef) {
      webglCanvasRef.current = renderer.domElement;
    }

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(34, 0.75, 0.08, 60);
    camera.position.set(0, 1.48, 5.6);
    camera.lookAt(0, 1.42, 0);

    // 1. Studio Cyclorama
    const initPal = BACKDROP_PALETTES[backdropIdRef.current] ?? BACKDROP_PALETTES.studio;
    const cycGeo = buildCycloramaGeometry();
    const cycMat = new THREE.ShaderMaterial({
      uniforms: {
        uTopColor: { value: new THREE.Color(initPal.topHex) },
        uMidColor: { value: new THREE.Color(initPal.midHex) },
        uFloorColor: { value: new THREE.Color(initPal.floorHex) },
        uHorizonGlow: { value: new THREE.Color(initPal.horizonGlowHex) },
        uKeyColor: { value: new THREE.Color('#FFC37A') },
        uKeyPos: { value: new THREE.Vector2(-1.6, 2.2) },
        uKeyStrength: { value: 0 },
        uRimColor: { value: new THREE.Color('#38BDF8') },
        uRimPos: { value: new THREE.Vector2(1.8, 1.7) },
        uRimStrength: { value: 0 },
        uStudioDim: { value: 0 },
        uShowGrid: { value: initPal.showGrid ? 1 : 0 },
        uIsDark: { value: initPal.isDark ? 1 : 0 },
      },
      vertexShader: CYC_VERT,
      fragmentShader: CYC_FRAG,
      side: THREE.FrontSide,
    });
    const cycMesh = new THREE.Mesh(cycGeo, cycMat);
    cycMesh.visible = !isCarRef.current;
    scene.add(cycMesh);

    // 2. Three-Point Studio Lighting Rig (warm key, cool hemisphere fill, crisp rim)
    const hemiLight = new THREE.HemisphereLight(0xfff9f0, 0x94a3b8, 0.92);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.05);
    keyLight.position.set(3.4, 5.0, 5.6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xcfe8ff, 1.25);
    rimLight.position.set(-4.2, 3.4, -3.8);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xffffff, 0.55);
    fillLight.position.set(-2.5, 1.4, 4.4);
    scene.add(fillLight);

    // 3. Turntable Podium
    const podium = buildTurntablePodium();
    scene.add(podium.root);

    // 4. Avatar Stage Group (rotates 360° smoothly with the turntable)
    const avatarStageGroup = new THREE.Group();
    avatarStageGroup.position.set(0, DECK_TOP_Y + SNEAKER_CLEARANCE, 0);
    scene.add(avatarStageGroup);
    avatarStageGroupRef.current = avatarStageGroup;

    const procRig = createProceduralGnmRig();
    avatarStageGroup.add(procRig.root);
    proceduralRigRef.current = procRig;

    // 5. Free Props Group
    const freePropsGroup = new THREE.Group();
    scene.add(freePropsGroup);
    freePropsGroupRef.current = freePropsGroup;

    // 6. Faceted Emerald Crystal hovering cleanly above the GNM avatar
    const emerald = buildEmeraldCrystal();
    emerald.group.position.set(0, 3.05, 0.04);
    scene.add(emerald.group);

    disposedRef.current = false;

    // Preload Blender wardrobe pieces and mount current outfit
    preloadBlenderPieces()
      .then(() => {
        if (!disposedRef.current) {
          for (const node of mountedWardrobeRef.current.values()) {
            node.parent.remove(node.pivot);
            disposeObject3D(node.pivot);
          }
          mountedWardrobeRef.current.clear();
          syncWardrobeRef.current();
        }
      })
      .catch(() => {});
    syncWardrobeRef.current();

    const updateSize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    updateSize();

    if (!isSoftwareGl) {
      try {
        renderer.compile(scene, camera);
      } catch {
        // Ignore pre-warm errors
      }
    }

    const ro = new ResizeObserver(updateSize);
    ro.observe(container);

    let rafId = 0;
    let timerId: number | null = null;
    const startTime = performance.now();
    let lastFrameTime = startTime;

    let smoothCamY = 1.48;
    let smoothCamZ = 5.6;
    let smoothLookY = 1.42;

    const glCtx = renderer.getContext();
    const isWebGL2 =
      typeof WebGL2RenderingContext !== 'undefined' &&
      glCtx instanceof WebGL2RenderingContext;

    const scheduleNext = (fn: () => void) => {
      if (disposedRef.current) return;
      if (!isSoftwareGl) {
        rafId = requestAnimationFrame(fn);
        return;
      }
      const wait = () => {
        if (disposedRef.current) return;
        timerId = window.setTimeout(() => {
          if (!disposedRef.current) rafId = requestAnimationFrame(fn);
        }, 80);
      };
      if (isWebGL2) {
        const gl2 = glCtx as WebGL2RenderingContext;
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          gl2.flush();
          const poll = () => {
            if (disposedRef.current) {
              gl2.deleteSync(sync);
              return;
            }
            const status = gl2.getSyncParameter(sync, gl2.SYNC_STATUS);
            if (status === gl2.UNSIGNALED) {
              timerId = window.setTimeout(poll, 10);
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

    const _targetTop = new THREE.Color();
    const _targetMid = new THREE.Color();
    const _targetFloor = new THREE.Color();
    const _targetHorizon = new THREE.Color();

    const tick = () => {
      if (disposedRef.current) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.002, (now - lastFrameTime) * 0.001));
      lastFrameTime = now;
      const elapsed = (now - startTime) * 0.001;
      const reduced = reducedRef.current;

      // Damped 360° orbit + camera pitch
      currentOrbitDegRef.current = THREE.MathUtils.damp(
        currentOrbitDegRef.current,
        targetOrbitDegRef.current,
        11.5,
        dt
      );
      currentPitchRef.current = THREE.MathUtils.damp(
        currentPitchRef.current,
        targetPitchRef.current,
        10.5,
        dt
      );

      const orbitRad = (currentOrbitDegRef.current * Math.PI) / 180;
      podium.rotor.rotation.y = orbitRad;
      avatarStageGroup.rotation.y = orbitRad;

      // Subtle equip/pose settle bounce
      if (settleEnergyRef.current > 0.002) {
        settleEnergyRef.current *= Math.exp(-dt * 7.5);
      } else {
        settleEnergyRef.current = 0;
      }
      const settlePop =
        !reduced && settleEnergyRef.current > 0
          ? Math.sin(settleEnergyRef.current * Math.PI * 2.1) *
            0.025 *
            settleEnergyRef.current
          : 0;
      avatarStageGroup.scale.set(1 + settlePop * 0.4, 1 + settlePop, 1 + settlePop * 0.4);

      // Update active GNM avatar (imported .glb or built-in procedural parametric rig)
      const activeImported = importedDriverRef.current;
      if (activeImported) {
        procRig.root.visible = false;
        activeImported.update(
          configRef.current,
          poseIdRef.current,
          dt,
          elapsed,
          reduced
        );
      } else {
        procRig.root.visible = true;
        procRig.update(
          configRef.current,
          poseIdRef.current,
          colorwayIdRef.current,
          dt,
          elapsed,
          reduced
        );
      }

      // Hover emerald crystal cleanly above GNM head
      const activeMounts = activeImported?.mounts ?? procRig.mounts;
      const headTopY = activeMounts.getHeadTopWorldY();
      const bobY = reduced ? 0 : Math.sin(elapsed * 2.1) * 0.032;
      emerald.group.position.set(0, Math.min(3.32, headTopY + 0.24) + bobY, 0.04);
      emerald.group.visible = cameraFocusRef.current !== 'head';
      if (!reduced) {
        emerald.crystal.rotation.y = elapsed * 1.2;
        emerald.core.rotation.y = -elapsed * 0.9;
      }

      // Animate free-floating props & spinning medallions
      if (!reduced) {
        for (const node of mountedWardrobeRef.current.values()) {
          const ud = node.model.userData;
          if (ud?.spinPart && ud.spinPart instanceof THREE.Object3D) {
            ud.spinPart.rotation.z = elapsed * 2.6;
          }
          if (node.isFreeProp) {
            node.pivot.rotation.y = Math.sin(elapsed * 1.15 + node.zIndex) * 0.35;
          }
        }
      }

      // Sync cyclorama palette & Car backdrop
      const isCar = isCarRef.current;
      cycMesh.visible = !isCar;
      const pal = BACKDROP_PALETTES[backdropIdRef.current] ?? BACKDROP_PALETTES.studio;
      _targetTop.set(pal.topHex);
      _targetMid.set(pal.midHex);
      _targetFloor.set(pal.floorHex);
      _targetHorizon.set(pal.horizonGlowHex);
      const cLerp = 1 - Math.exp(-7 * dt);
      cycMat.uniforms.uTopColor.value.lerp(_targetTop, cLerp);
      cycMat.uniforms.uMidColor.value.lerp(_targetMid, cLerp);
      cycMat.uniforms.uFloorColor.value.lerp(_targetFloor, cLerp);
      cycMat.uniforms.uHorizonGlow.value.lerp(_targetHorizon, cLerp);
      cycMat.uniforms.uShowGrid.value = pal.showGrid ? 1 : 0;
      cycMat.uniforms.uIsDark.value = pal.isDark ? 1 : 0;

      // Sync studio lights
      const lighting = lightingRef.current;
      const studioOn = lighting.enabled;
      cycMat.uniforms.uStudioDim.value = THREE.MathUtils.damp(
        cycMat.uniforms.uStudioDim.value,
        studioOn ? 1 : 0,
        8.5,
        dt
      );
      if (studioOn) {
        const kNode = lighting.lights[0];
        const rNode = lighting.lights[1];
        const kx = (kNode.x / 100 - 0.5) * 6.8;
        const ky = (0.5 - kNode.y / 100) * 4.4 + 1.45;
        const kInt = kNode.enabled ? kNode.intensity / 100 : 0;
        const rx = (rNode.x / 100 - 0.5) * 6.8;
        const ry = (0.5 - rNode.y / 100) * 4.4 + 1.45;
        const rInt = rNode.enabled ? rNode.intensity / 100 : 0;

        keyLight.color.set(kNode.color);
        keyLight.intensity = 0.4 + kInt * 3.0;
        keyLight.position.set(kx * 1.4, Math.max(0.5, ky * 1.5), 4.6);
        rimLight.color.set(rNode.color);
        rimLight.intensity = 0.2 + rInt * 2.5;
        rimLight.position.set(rx * 1.5, Math.max(0.4, ry * 1.4), -3.2);
        hemiLight.intensity = 0.44;
        fillLight.intensity = 0.28;
        cycMat.uniforms.uKeyColor.value.set(kNode.color);
        cycMat.uniforms.uKeyPos.value.set(kx, ky);
        cycMat.uniforms.uKeyStrength.value = kInt;
        cycMat.uniforms.uRimColor.value.set(rNode.color);
        cycMat.uniforms.uRimPos.value.set(rx, ry);
        cycMat.uniforms.uRimStrength.value = rInt;
      } else {
        keyLight.color.set('#FFF6E8');
        keyLight.intensity = pal.isDark ? 2.2 : 1.95;
        keyLight.position.set(3.4, 5.0, 5.6);
        rimLight.color.set(pal.isDark ? '#60A5FA' : '#DCEEFF');
        rimLight.intensity = pal.isDark ? 1.55 : 1.15;
        rimLight.position.set(-4.2, 3.4, -3.8);
        hemiLight.intensity = pal.isDark ? 0.56 : 0.92;
        fillLight.intensity = pal.isDark ? 0.36 : 0.56;
        cycMat.uniforms.uKeyStrength.value = 0;
        cycMat.uniforms.uRimStrength.value = 0;
      }

      // Smoothly damp camera between Full Body and GNM Head Close-Up
      const isHead = cameraFocusRef.current === 'head';
      const narrowBoost = camera.aspect < 0.58 ? (0.58 - camera.aspect) * 1.4 : 0;
      const headRefY = Math.max(1.5, headTopY - 0.34);
      const goalCamZ = isHead ? 1.65 + narrowBoost * 0.4 : 5.75 + narrowBoost;
      const goalLookY = isHead ? headRefY : 1.38;
      const goalCamY = goalLookY + Math.sin(currentPitchRef.current) * goalCamZ * 0.42;

      smoothCamZ = THREE.MathUtils.damp(smoothCamZ, goalCamZ, 8.5, dt);
      smoothLookY = THREE.MathUtils.damp(smoothLookY, goalLookY, 8.5, dt);
      smoothCamY = THREE.MathUtils.damp(smoothCamY, goalCamY, 8.5, dt);

      camera.position.set(0, smoothCamY, smoothCamZ);
      camera.lookAt(0, smoothLookY, 0);

      renderer.render(scene, camera);
      scheduleNext(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposedRef.current = true;
      cancelAnimationFrame(rafId);
      if (timerId !== null) clearTimeout(timerId);
      ro.disconnect();

      for (const node of mountedWardrobeRef.current.values()) {
        node.parent.remove(node.pivot);
        disposeObject3D(node.pivot);
      }
      mountedWardrobeRef.current.clear();

      if (importedDriverRef.current) {
        avatarStageGroup.remove(importedDriverRef.current.root);
        importedDriverRef.current.dispose();
        importedDriverRef.current = null;
      }
      procRig.dispose();
      proceduralRigRef.current = null;
      avatarStageGroupRef.current = null;
      freePropsGroupRef.current = null;

      disposeObject3D(podium.root);
      disposeObject3D(emerald.group);
      cycGeo.dispose();
      cycMat.dispose();
      envTarget.dispose();

      const glCanvas = renderer.domElement;
      glCanvas.removeEventListener('webglcontextlost', onContextLost);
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

  // Pointer 360° Free Orbit Handlers
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startDeg: currentOrbitDegRef.current,
      startPitch: targetPitchRef.current,
      lastX: e.clientX,
      lastAt: performance.now(),
      velDegPerMs: 0,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || !drag.active) return;
    const now = performance.now();
    const stepDx = e.clientX - drag.lastX;
    const dtMs = Math.max(8, now - drag.lastAt);
    drag.lastX = e.clientX;
    drag.lastAt = now;
    drag.velDegPerMs = drag.velDegPerMs * 0.55 + ((stepDx * 0.85) / dtMs) * 0.45;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    targetOrbitDegRef.current = drag.startDeg + dx * 0.85;
    targetPitchRef.current = Math.max(
      -0.25,
      Math.min(0.42, drag.startPitch + dy * 0.0028)
    );
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || !drag.active) return;
    const holdMs = performance.now() - drag.lastAt;
    const releaseVel = holdMs > 110 ? 0 : drag.velDegPerMs;
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    targetOrbitDegRef.current += Math.max(-75, Math.min(75, releaseVel * 95));
  };

  // Client-side Google GNM .glb import handler
  const handleGlbFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setGlbError(null);
    setGlbLoading(true);
    try {
      const buffer = await file.arrayBuffer();
      const driver = await loadImportedGnmGlb(buffer, file.name);
      const stageGroup = avatarStageGroupRef.current;
      if (!stageGroup || disposedRef.current) {
        driver.dispose();
        return;
      }

      // Clear wardrobe nodes mounted on previous rig before swapping
      for (const node of mountedWardrobeRef.current.values()) {
        node.parent.remove(node.pivot);
        disposeObject3D(node.pivot);
      }
      mountedWardrobeRef.current.clear();

      if (importedDriverRef.current) {
        stageGroup.remove(importedDriverRef.current.root);
        importedDriverRef.current.dispose();
      }

      importedDriverRef.current = driver;
      stageGroup.add(driver.root);
      setImportedGlbInfo(driver.info);
      if (driver.info.isHeadOnly) {
        setCameraFocus('head');
      }
      onTickSound?.();
      syncWardrobeRef.current();
    } catch {
      setGlbError('Could not load this .glb file. Export a GLTF 2.0 .glb from google/GNM.');
    } finally {
      setGlbLoading(false);
    }
  };

  const handleClearImportedGlb = () => {
    const stageGroup = avatarStageGroupRef.current;
    for (const node of mountedWardrobeRef.current.values()) {
      node.parent.remove(node.pivot);
      disposeObject3D(node.pivot);
    }
    mountedWardrobeRef.current.clear();

    if (importedDriverRef.current && stageGroup) {
      stageGroup.remove(importedDriverRef.current.root);
      importedDriverRef.current.dispose();
      importedDriverRef.current = null;
    }
    setImportedGlbInfo(null);
    setGlbError(null);
    setCameraFocus('full');
    onTickSound?.();
    syncWardrobeRef.current();
  };

  const updateShape = <K extends keyof GnmAvatarConfig['shape']>(
    key: K,
    value: GnmAvatarConfig['shape'][K]
  ) => {
    setConfig((prev) => ({
      ...prev,
      shape: { ...prev.shape, [key]: value },
    }));
  };

  const updateExpression = <K extends keyof GnmAvatarConfig['expression']>(
    key: K,
    value: number
  ) => {
    setConfig((prev) => ({
      ...prev,
      expressionPreset: 'custom',
      expression: { ...prev.expression, [key]: value },
    }));
  };

  const applyPreset = (presetId: GnmExpressionPresetId) => {
    onTickSound?.();
    setConfig((prev) => ({
      ...prev,
      expressionPreset: presetId,
      expression: { ...GNM_EXPRESSION_PRESETS[presetId].values },
    }));
  };

  const handleResetGnm = () => {
    onTickSound?.();
    setConfig(DEFAULT_GNM_CONFIG);
    targetOrbitDegRef.current = 0;
    targetPitchRef.current = 0.02;
    setCameraFocus('full');
  };

  return (
    <div className={`relative w-full h-full overflow-hidden select-none ${className}`}>
      {/* Isolated WebGL Mount Container */}
      <div
        ref={mountRef}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        className="touch-none w-full h-full cursor-grab active:cursor-grabbing"
      />

      {/* Hidden GNM .glb File Picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".glb,.gltf"
        onChange={handleGlbFileChange}
        className="hidden"
      />

      {/* Unified Collapsible Bottom Control Dock (Zero Mid-Viewport Occlusion, Solid Paper Surface Over WebGL) */}
      {!isPhotoMode && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-2 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-16px)] max-w-[540px] flex flex-col items-center pointer-events-none"
        >
          {/* Compact Top-Edge Toggle Handle + Head/Full Camera Switch */}
          <div className="pointer-events-auto inline-flex items-center gap-1 mb-1">
            <button
              type="button"
              onClick={() => {
                onTickSound?.();
                setDockOpen((prev) => !prev);
              }}
              aria-expanded={dockOpen}
              className="h-7 px-3 rounded-full bg-[#FFFDF7] text-[#111111] border border-[#1B1815]/20 shadow-sm inline-flex items-center gap-1.5 text-[11px] font-extrabold whitespace-nowrap cursor-pointer hover:bg-white transition-colors"
            >
              <SlidersHorizontal className="w-3 h-3 shrink-0" />
              <span>{dockOpen ? 'Hide GNM' : 'GNM Studio'}</span>
              {dockOpen ? (
                <ChevronDown className="w-3 h-3 shrink-0" />
              ) : (
                <ChevronUp className="w-3 h-3 shrink-0" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onTickSound?.();
                setCameraFocus((prev) => (prev === 'full' ? 'head' : 'full'));
              }}
              aria-pressed={cameraFocus === 'head'}
              className={`h-7 px-2.5 rounded-full border shadow-sm inline-flex items-center gap-1 text-[11px] font-extrabold whitespace-nowrap cursor-pointer transition-colors ${
                cameraFocus === 'head'
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-[#FFFDF7] text-[#111111] border-[#1B1815]/20 hover:bg-white'
              }`}
            >
              {cameraFocus === 'head' ? (
                <ZoomOut className="w-3 h-3 shrink-0" />
              ) : (
                <ZoomIn className="w-3 h-3 shrink-0" />
              )}
              <span>{cameraFocus === 'head' ? 'Full Body' : 'Head Zoom'}</span>
            </button>
          </div>

          {/* Collapsible Drawer Surface (No backdrop-filter over WebGL) */}
          {dockOpen && (
            <div className="pointer-events-auto w-full rounded-2xl bg-[#FFFDF7] border border-[#1B1815]/20 shadow-[0_10px_28px_rgba(27,24,21,0.16)] px-3 py-2.5 text-[#1B1815]">
              {/* Tab Strip & Quick Reset */}
              <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[#1B1815]/10">
                <div
                  role="tablist"
                  aria-label="GNM 3D controls"
                  className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#F1ECE0]"
                >
                  {(
                    [
                      { id: 'body' as const, label: 'Body β', Icon: User },
                      { id: 'face' as const, label: 'Face φ', Icon: SmilePlus },
                      { id: 'glb' as const, label: 'GNM .glb', Icon: FolderOpen },
                    ]
                  ).map(({ id, label, Icon }) => {
                    const active = dockTab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          onTickSound?.();
                          setDockTab(id);
                          if (id === 'face' && cameraFocus === 'full') {
                            setCameraFocus('head');
                          }
                        }}
                        className={`h-7 px-2.5 rounded-md inline-flex items-center gap-1.5 text-[11px] font-extrabold whitespace-nowrap cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#111111] text-white'
                            : 'text-[#4F4840] hover:text-[#111111]'
                        }`}
                      >
                        <Icon className="w-3 h-3 shrink-0" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onTickSound?.();
                      setConfig((prev) => ({
                        ...prev,
                        wireframeOverlay: !prev.wireframeOverlay,
                      }));
                    }}
                    aria-pressed={config.wireframeOverlay}
                    className={`h-7 px-2 rounded-md border text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                      config.wireframeOverlay
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-white text-[#4F4840] border-[#1B1815]/15 hover:text-[#111111]'
                    }`}
                  >
                    Mesh
                  </button>
                  <button
                    type="button"
                    onClick={handleResetGnm}
                    title="Reset GNM parameters"
                    aria-label="Reset GNM parameters"
                    className="h-7 w-7 rounded-md border border-[#1B1815]/15 bg-white text-[#4F4840] hover:text-[#111111] inline-flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* TAB 1: GNM BODY (BETA ANTHROPOMETRIC SHAPE) */}
              {dockTab === 'body' && (
                <div className="space-y-2">
                  {/* Skin Tone & Hair Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-bold text-[#6E655B]">
                        Tone
                      </span>
                      <div className="flex items-center gap-1">
                        {GNM_SKIN_TONES.map((tone) => {
                          const selected = config.shape.skinToneId === tone.id;
                          return (
                            <button
                              key={tone.id}
                              type="button"
                              title={tone.label}
                              aria-label={`Skin tone ${tone.label}`}
                              aria-pressed={selected}
                              onClick={() => {
                                onTickSound?.();
                                updateShape('skinToneId', tone.id);
                              }}
                              style={{ backgroundColor: tone.hex }}
                              className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                                selected
                                  ? 'ring-2 ring-offset-1 ring-[#111111] scale-110'
                                  : 'ring-1 ring-black/20 hover:scale-105'
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      {(
                        [
                          { id: 'locs' as GnmHairStyleId, label: 'Locs' },
                          { id: 'fade' as GnmHairStyleId, label: 'Fade' },
                          { id: 'braids' as GnmHairStyleId, label: 'Braids' },
                          { id: 'waves' as GnmHairStyleId, label: 'Waves' },
                          { id: 'none' as GnmHairStyleId, label: 'Bare' },
                        ]
                      ).map((h) => {
                        const active = config.shape.hairStyle === h.id;
                        return (
                          <button
                            key={h.id}
                            type="button"
                            onClick={() => {
                              onTickSound?.();
                              updateShape('hairStyle', h.id);
                            }}
                            aria-pressed={active}
                            className={`h-6 px-2 rounded-md text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#111111] text-white'
                                : 'bg-[#F1ECE0] text-[#4F4840] hover:text-[#111111]'
                            }`}
                          >
                            {h.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Anthropometric Sliders */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1.5">
                    {(
                      [
                        { key: 'height' as const, label: 'Height' },
                        { key: 'build' as const, label: 'Build' },
                        { key: 'shoulders' as const, label: 'Shoulders' },
                        { key: 'waist' as const, label: 'Waist' },
                      ]
                    ).map(({ key, label }) => (
                      <label
                        key={key}
                        className="flex flex-col gap-0.5 text-[11px] font-bold text-[#4F4840]"
                      >
                        <div className="flex items-center justify-between">
                          <span>{label}</span>
                          <span className="tabular-nums text-[10px] text-[#7A7166]">
                            {config.shape[key] >= 0 ? '+' : ''}
                            {Math.round(config.shape[key] * 100)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-1}
                          max={1}
                          step={0.05}
                          value={config.shape[key]}
                          onChange={(e) =>
                            updateShape(key, parseFloat(e.target.value))
                          }
                          className="w-full h-1.5 accent-[#111111] cursor-pointer"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 2: GNM HEAD (PHI OPENXR BLENDSHAPES) */}
              {dockTab === 'face' && (
                <div className="space-y-2">
                  {/* Expression Presets */}
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                    {(
                      Object.keys(GNM_EXPRESSION_PRESETS) as GnmExpressionPresetId[]
                    ).map((presetId) => {
                      const active = config.expressionPreset === presetId;
                      return (
                        <button
                          key={presetId}
                          type="button"
                          onClick={() => applyPreset(presetId)}
                          aria-pressed={active}
                          className={`h-6 px-2.5 rounded-md text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#111111] text-white'
                              : 'bg-[#F1ECE0] text-[#4F4840] hover:text-[#111111]'
                          }`}
                        >
                          {GNM_EXPRESSION_PRESETS[presetId].label}
                        </button>
                      );
                    })}
                  </div>

                  {/* OpenXR Facial Blendshape Sliders */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1.5">
                    {(
                      [
                        { key: 'smile' as const, label: 'Smile', min: 0, max: 1 },
                        { key: 'jawOpen' as const, label: 'Jaw Open', min: 0, max: 1 },
                        { key: 'browRaise' as const, label: 'Brow Raise', min: 0, max: 1 },
                        { key: 'browFurrow' as const, label: 'Brow Furrow', min: 0, max: 1 },
                        { key: 'squint' as const, label: 'Squint', min: 0, max: 1 },
                        { key: 'eyeGazeX' as const, label: 'Eye Gaze', min: -1, max: 1 },
                      ]
                    ).map(({ key, label, min, max }) => (
                      <label
                        key={key}
                        className="flex flex-col gap-0.5 text-[11px] font-bold text-[#4F4840]"
                      >
                        <div className="flex items-center justify-between">
                          <span>{label}</span>
                          <span className="tabular-nums text-[10px] text-[#7A7166]">
                            {Math.round(config.expression[key] * 100)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={min}
                          max={max}
                          step={0.04}
                          value={config.expression[key]}
                          onChange={(e) =>
                            updateExpression(key, parseFloat(e.target.value))
                          }
                          className="w-full h-1.5 accent-[#111111] cursor-pointer"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 3: IMPORT REAL GOOGLE/GNM .GLB MODEL */}
              {dockTab === 'glb' && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    {importedGlbInfo ? (
                      <div className="space-y-0.5">
                        <div className="text-xs font-extrabold text-[#111111] truncate">
                          {importedGlbInfo.fileName}
                        </div>
                        <div className="text-[11px] text-[#6E655B] tabular-nums">
                          {importedGlbInfo.morphTargetCount} blendshapes ·{' '}
                          {importedGlbInfo.matchedOpenXrShapes.length} OpenXR bound ·{' '}
                          {importedGlbInfo.boneCount} bones
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-0.5">
                        <div className="text-xs font-extrabold text-[#111111]">
                          Load Exported Google GNM Model (.glb)
                        </div>
                        <div className="text-[11px] text-[#6E655B]">
                          Supports rigged GNM Head &amp; Body GLB files with OpenXR
                          blendshapes.
                        </div>
                      </div>
                    )}
                    {glbError && (
                      <div className="text-[11px] font-bold text-[#B91C1C] mt-1">
                        {glbError}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={glbLoading}
                      onClick={() => fileInputRef.current?.click()}
                      className="h-8 px-3 rounded-lg bg-[#111111] text-white text-xs font-extrabold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#2A2622] transition-colors disabled:opacity-50"
                    >
                      <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                      <span>{glbLoading ? 'Loading…' : 'Import .glb'}</span>
                    </button>
                    {importedGlbInfo && (
                      <button
                        type="button"
                        onClick={handleClearImportedGlb}
                        className="h-8 px-2.5 rounded-lg border border-[#1B1815]/20 bg-white text-[#111111] text-xs font-bold whitespace-nowrap cursor-pointer hover:bg-[#F6F1E6] transition-colors"
                      >
                        Built-In Rig
                      </button>
                    )}
                    <a
                      href="https://github.com/google/GNM"
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open google/GNM repository"
                      aria-label="Open google/GNM repository"
                      className="h-8 w-8 rounded-lg border border-[#1B1815]/20 bg-white text-[#4F4840] hover:text-[#111111] inline-flex items-center justify-center transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
