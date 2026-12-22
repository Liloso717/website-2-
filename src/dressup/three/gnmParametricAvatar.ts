import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { ModelPoseId, SuitColorwayId } from '../types/wardrobe';
import { disposeObject3D } from './itemModels3D';

/**
 * Google GNM (Generative Anthropometric Model — github.com/google/GNM)
 * Parametric 3D Body & Head Rig + OpenXR Blendshape & .glb Importer.
 *
 * - Provides a zero-404 sculpted multi-part anatomical 3D body + expressive head
 *   driven by disentangled anthropometric shape parameters (beta), articulated
 *   body pose joints (theta), and OpenXR-compatible facial blendshapes (phi).
 * - Also parses real exported google/GNM .glb models client-side via GLTFLoader
 *   and maps OpenXR / ARKit morph targets and skeletal bones live.
 */

export type GnmSkinToneId =
  | 'espresso'
  | 'chestnut'
  | 'caramel'
  | 'warm-tan'
  | 'olive'
  | 'ivory';

export type GnmHairStyleId = 'locs' | 'fade' | 'braids' | 'waves' | 'none';

export type GnmExpressionPresetId =
  | 'neutral'
  | 'smirk'
  | 'hype'
  | 'stoic'
  | 'side-eye'
  | 'smile';

export interface GnmBodyShapeParams {
  /** -1 (compact) .. +1 (tall) */
  height: number;
  /** -1 (lean) .. +1 (athletic/broad) */
  build: number;
  /** -1 (narrow) .. +1 (broad shoulders) */
  shoulders: number;
  /** -1 (tapered) .. +1 (fuller waist) */
  waist: number;
  /** -1 (compact) .. +1 (bold cranium) */
  headScale: number;
  skinToneId: GnmSkinToneId;
  hairStyle: GnmHairStyleId;
}

export interface GnmExpressionParams {
  /** OpenXR LipCornerPuller L/R (0..1) */
  smile: number;
  /** Asymmetric smirk (0..1) */
  smirk: number;
  /** OpenXR Inner/Outer BrowRaiser (0..1) */
  browRaise: number;
  /** OpenXR BrowLowerer (0..1) */
  browFurrow: number;
  /** OpenXR JawDrop (0..1) */
  jawOpen: number;
  /** OpenXR LidTightener / CheekRaiser (0..1) */
  squint: number;
  /** Horizontal ocular gaze (-1 left .. +1 right) */
  eyeGazeX: number;
  /** Head yaw (-1..+1) */
  headYaw: number;
  /** Head pitch (-1..+1) */
  headPitch: number;
}

export interface GnmAvatarConfig {
  shape: GnmBodyShapeParams;
  expression: GnmExpressionParams;
  expressionPreset: GnmExpressionPresetId | 'custom';
  wireframeOverlay: boolean;
}

export const GNM_SKIN_TONES: {
  id: GnmSkinToneId;
  label: string;
  hex: string;
  sheenHex: string;
  lipHex: string;
  browHex: string;
}[] = [
  {
    id: 'espresso',
    label: 'Espresso',
    hex: '#4A2B1B',
    sheenHex: '#7A4C32',
    lipHex: '#3B2118',
    browHex: '#18100C',
  },
  {
    id: 'chestnut',
    label: 'Chestnut',
    hex: '#6E4229',
    sheenHex: '#9C6644',
    lipHex: '#593224',
    browHex: '#1E140E',
  },
  {
    id: 'caramel',
    label: 'Caramel',
    hex: '#9A6340',
    sheenHex: '#C68C63',
    lipHex: '#7C4B38',
    browHex: '#251811',
  },
  {
    id: 'warm-tan',
    label: 'Warm Tan',
    hex: '#C48F65',
    sheenHex: '#E0B28C',
    lipHex: '#9B6252',
    browHex: '#2C1E15',
  },
  {
    id: 'olive',
    label: 'Olive',
    hex: '#D4AC86',
    sheenHex: '#EAC9A8',
    lipHex: '#AD7265',
    browHex: '#312319',
  },
  {
    id: 'ivory',
    label: 'Ivory',
    hex: '#E6C6AF',
    sheenHex: '#F7DFCE',
    lipHex: '#BA7E74',
    browHex: '#3D2B1F',
  },
];

export const GNM_EXPRESSION_PRESETS: Record<
  GnmExpressionPresetId,
  { label: string; values: GnmExpressionParams }
> = {
  neutral: {
    label: 'Neutral',
    values: {
      smile: 0.08,
      smirk: 0,
      browRaise: 0.04,
      browFurrow: 0,
      jawOpen: 0,
      squint: 0.05,
      eyeGazeX: 0,
      headYaw: 0,
      headPitch: 0,
    },
  },
  smirk: {
    label: 'Smirk',
    values: {
      smile: 0.16,
      smirk: 0.78,
      browRaise: 0.28,
      browFurrow: 0.12,
      jawOpen: 0.04,
      squint: 0.24,
      eyeGazeX: 0.18,
      headYaw: -0.18,
      headPitch: 0.06,
    },
  },
  hype: {
    label: 'Hype',
    values: {
      smile: 0.72,
      smirk: 0,
      browRaise: 0.65,
      browFurrow: 0,
      jawOpen: 0.68,
      squint: 0.18,
      eyeGazeX: 0,
      headYaw: 0.08,
      headPitch: 0.16,
    },
  },
  stoic: {
    label: 'Stoic',
    values: {
      smile: 0,
      smirk: 0,
      browRaise: 0,
      browFurrow: 0.52,
      jawOpen: 0,
      squint: 0.32,
      eyeGazeX: 0,
      headYaw: 0,
      headPitch: -0.1,
    },
  },
  'side-eye': {
    label: 'Side-Eye',
    values: {
      smile: 0.04,
      smirk: 0.34,
      browRaise: 0.22,
      browFurrow: 0.26,
      jawOpen: 0,
      squint: 0.36,
      eyeGazeX: 0.82,
      headYaw: -0.35,
      headPitch: -0.04,
    },
  },
  smile: {
    label: 'Smile',
    values: {
      smile: 0.92,
      smirk: 0,
      browRaise: 0.26,
      browFurrow: 0,
      jawOpen: 0.24,
      squint: 0.34,
      eyeGazeX: 0,
      headYaw: 0.05,
      headPitch: 0.04,
    },
  },
};

export const DEFAULT_GNM_CONFIG: GnmAvatarConfig = {
  shape: {
    height: 0.05,
    build: 0.22,
    shoulders: 0.2,
    waist: -0.1,
    headScale: 0,
    skinToneId: 'chestnut',
    hairStyle: 'locs',
  },
  expression: { ...GNM_EXPRESSION_PRESETS.smirk.values },
  expressionPreset: 'smirk',
  wireframeOverlay: false,
};

const GNM_STORAGE_KEY = 'wclub_gnm_avatar_config_v1';

export function loadGnmAvatarConfig(): GnmAvatarConfig {
  try {
    const raw = localStorage.getItem(GNM_STORAGE_KEY);
    if (!raw) return DEFAULT_GNM_CONFIG;
    const parsed = JSON.parse(raw) as Partial<GnmAvatarConfig>;
    return {
      shape: { ...DEFAULT_GNM_CONFIG.shape, ...(parsed.shape ?? {}) },
      expression: { ...DEFAULT_GNM_CONFIG.expression, ...(parsed.expression ?? {}) },
      expressionPreset: parsed.expressionPreset ?? 'smirk',
      wireframeOverlay: Boolean(parsed.wireframeOverlay),
    };
  } catch {
    return DEFAULT_GNM_CONFIG;
  }
}

export function saveGnmAvatarConfig(config: GnmAvatarConfig): void {
  try {
    localStorage.setItem(GNM_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

const COLORWAY_BASEWEAR_PALETTE: Record<
  SuitColorwayId,
  { top: string; bottom: string; accent: string }
> = {
  chocolate: { top: '#2B1F1A', bottom: '#1E1714', accent: '#D4A373' },
  onyx: { top: '#17191E', bottom: '#111317', accent: '#94A3B8' },
  maroon: { top: '#4C1422', bottom: '#231318', accent: '#E11D48' },
  platinum: { top: '#D5DAE2', bottom: '#3A404B', accent: '#F8FAFC' },
  emerald: { top: '#0D4A38', bottom: '#122620', accent: '#34D399' },
  gold: { top: '#78581C', bottom: '#231C11', accent: '#FACC15' },
};

interface PoseJointTargets {
  pelvisY: number;
  pelvisRotY: number;
  pelvisRotZ: number;
  spineRotX: number;
  spineRotY: number;
  spineRotZ: number;
  neckRotY: number;
  neckRotX: number;
  shoulderL: [number, number, number];
  elbowL: [number, number, number];
  shoulderR: [number, number, number];
  elbowR: [number, number, number];
  hipL: [number, number, number];
  kneeL: number;
  hipR: [number, number, number];
  kneeR: number;
}

const POSE_TARGETS: Record<ModelPoseId, PoseJointTargets> = {
  default: {
    pelvisY: 0,
    pelvisRotY: 0,
    pelvisRotZ: 0,
    spineRotX: 0,
    spineRotY: 0,
    spineRotZ: 0,
    neckRotY: 0,
    neckRotX: 0,
    shoulderL: [0.05, 0, 0.14],
    elbowL: [-0.14, 0, 0],
    shoulderR: [0.05, 0, -0.14],
    elbowR: [-0.14, 0, 0],
    hipL: [-0.03, 0, 0.05],
    kneeL: 0.04,
    hipR: [-0.03, 0, -0.05],
    kneeR: 0.04,
  },
  'relaxed-stand': {
    pelvisY: -0.02,
    pelvisRotY: 0.14,
    pelvisRotZ: -0.04,
    spineRotX: -0.03,
    spineRotY: -0.08,
    spineRotZ: 0.05,
    neckRotY: -0.06,
    neckRotX: 0.03,
    shoulderL: [0.12, 0.08, 0.22],
    elbowL: [-0.28, 0, -0.1],
    shoulderR: [0.04, -0.06, -0.18],
    elbowR: [-0.22, 0, 0.08],
    hipL: [-0.06, 0.08, 0.08],
    kneeL: 0.1,
    hipR: [0.04, -0.06, -0.04],
    kneeR: 0.02,
  },
  'bboy-cross': {
    pelvisY: -0.04,
    pelvisRotY: -0.18,
    pelvisRotZ: 0.03,
    spineRotX: 0.04,
    spineRotY: 0.12,
    spineRotZ: -0.04,
    neckRotY: 0.08,
    neckRotX: -0.05,
    shoulderL: [-0.55, 0.58, 0.34],
    elbowL: [-1.18, 0.25, -0.55],
    shoulderR: [-0.58, -0.56, -0.34],
    elbowR: [-1.22, -0.25, 0.55],
    hipL: [-0.1, 0.12, 0.14],
    kneeL: 0.14,
    hipR: [0.06, -0.14, -0.1],
    kneeR: 0.08,
  },
  'hip-pop': {
    pelvisY: -0.02,
    pelvisRotY: 0.22,
    pelvisRotZ: 0.09,
    spineRotX: -0.02,
    spineRotY: -0.16,
    spineRotZ: -0.1,
    neckRotY: -0.08,
    neckRotX: 0.02,
    shoulderL: [0.08, 0.12, 0.44],
    elbowL: [-0.95, 0.35, -0.68],
    shoulderR: [0.06, -0.08, -0.18],
    elbowR: [-0.18, 0, 0.06],
    hipL: [-0.05, 0.08, 0.04],
    kneeL: 0.04,
    hipR: [-0.12, -0.12, -0.14],
    kneeR: 0.18,
  },
  'chain-flex': {
    pelvisY: -0.01,
    pelvisRotY: -0.1,
    pelvisRotZ: 0,
    spineRotX: -0.06,
    spineRotY: 0.08,
    spineRotZ: 0,
    neckRotY: 0.04,
    neckRotX: 0.06,
    shoulderL: [-0.62, 0.35, 0.22],
    elbowL: [-1.32, 0.18, -0.36],
    shoulderR: [-0.14, -0.08, -0.24],
    elbowR: [-0.36, 0, 0.1],
    hipL: [-0.04, 0.08, 0.1],
    kneeL: 0.06,
    hipR: [0.04, -0.08, -0.08],
    kneeR: 0.05,
  },
  'shades-adjust': {
    pelvisY: 0,
    pelvisRotY: 0.16,
    pelvisRotZ: -0.03,
    spineRotX: -0.02,
    spineRotY: -0.1,
    spineRotZ: 0.04,
    neckRotY: -0.06,
    neckRotX: 0.06,
    shoulderL: [0.08, 0.05, 0.18],
    elbowL: [-0.26, 0, -0.06],
    shoulderR: [-1.18, -0.34, -0.32],
    elbowR: [-1.45, -0.18, 0.44],
    hipL: [-0.05, 0.06, 0.08],
    kneeL: 0.06,
    hipR: [0.03, -0.08, -0.06],
    kneeR: 0.04,
  },
  'hype-throw': {
    pelvisY: -0.05,
    pelvisRotY: 0.1,
    pelvisRotZ: -0.05,
    spineRotX: -0.08,
    spineRotY: -0.08,
    spineRotZ: 0.06,
    neckRotY: 0,
    neckRotX: 0.12,
    shoulderL: [-1.85, 0.2, 0.56],
    elbowL: [-0.52, 0, -0.22],
    shoulderR: [-1.62, -0.22, -0.52],
    elbowR: [-0.66, 0, 0.24],
    hipL: [-0.14, 0.12, 0.16],
    kneeL: 0.22,
    hipR: [-0.08, -0.14, -0.16],
    kneeR: 0.16,
  },
  'cover-three-quarter': {
    pelvisY: -0.01,
    pelvisRotY: -0.36,
    pelvisRotZ: 0.02,
    spineRotX: 0.02,
    spineRotY: 0.22,
    spineRotZ: -0.03,
    neckRotY: 0.22,
    neckRotX: -0.04,
    shoulderL: [-0.24, 0.18, 0.2],
    elbowL: [-0.62, 0, -0.14],
    shoulderR: [0.16, -0.14, -0.2],
    elbowR: [-0.34, 0, 0.08],
    hipL: [-0.12, 0.14, 0.08],
    kneeL: 0.12,
    hipR: [0.12, -0.12, -0.06],
    kneeR: 0.06,
  },
  'lookback-drip': {
    pelvisY: -0.02,
    pelvisRotY: 0.62,
    pelvisRotZ: -0.02,
    spineRotX: 0.03,
    spineRotY: -0.26,
    spineRotZ: 0.03,
    neckRotY: -0.46,
    neckRotX: 0.04,
    shoulderL: [0.12, 0.08, 0.22],
    elbowL: [-0.32, 0, -0.08],
    shoulderR: [-0.26, -0.18, -0.26],
    elbowR: [-0.58, 0, 0.12],
    hipL: [-0.1, 0.1, 0.07],
    kneeL: 0.1,
    hipR: [0.14, -0.1, -0.06],
    kneeR: 0.08,
  },
};

function createFabricTexture(baseHex: string, accentHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 128);
    // Subtle athletic knit weave
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let y = 0; y < 128; y += 4) {
      ctx.fillRect(0, y, 128, 1);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    for (let x = 0; x < 128; x += 6) {
      ctx.fillRect(x, 0, 1, 128);
    }
    ctx.fillStyle = accentHex;
    ctx.globalAlpha = 0.08;
    ctx.fillRect(0, 118, 128, 10);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  return tex;
}

function makeLatheLimb(
  profile: [number, number][],
  radialSegments = 20
): THREE.LatheGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  geo.computeVertexNormals();
  return geo;
}

export interface GnmAnatomicalMounts {
  headMount: THREE.Object3D;
  faceMount: THREE.Object3D;
  chestMount: THREE.Object3D;
  torsoMount: THREE.Object3D;
  hipsMount: THREE.Object3D;
  backMount: THREE.Object3D;
  leftWristMount: THREE.Object3D;
  rightWristMount: THREE.Object3D;
  leftFootMount: THREE.Object3D;
  rightFootMount: THREE.Object3D;
  getHeadTopWorldY: () => number;
}

export interface GnmRigController {
  root: THREE.Group;
  mounts: GnmAnatomicalMounts;
  update: (
    config: GnmAvatarConfig,
    poseId: ModelPoseId,
    colorwayId: SuitColorwayId,
    dt: number,
    elapsed: number,
    reducedMotion: boolean
  ) => void;
  dispose: () => void;
}

/**
 * Builds the procedural sculpted GNM 3D parametric human body + expressive head.
 * Grounded cleanly at y = 0 (sneaker soles flush with turntable deck).
 */
export function createProceduralGnmRig(): GnmRigController {
  const root = new THREE.Group();
  root.name = 'gnm_parametric_body_root';

  const initTone = GNM_SKIN_TONES[1];
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initTone.hex),
    roughness: 0.56,
    metalness: 0.02,
    sheen: 0.32,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(initTone.sheenHex),
    clearcoat: 0.06,
    clearcoatRoughness: 0.65,
  });

  const lipMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initTone.lipHex),
    roughness: 0.36,
    metalness: 0.02,
    clearcoat: 0.24,
    clearcoatRoughness: 0.42,
  });

  const browMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initTone.browHex),
    roughness: 0.85,
    metalness: 0.02,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1B1410'),
    roughness: 0.82,
    metalness: 0.04,
  });

  const copperTipMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#8D4B26'),
    roughness: 0.68,
    metalness: 0.08,
  });

  const scleraMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7f6f2,
    roughness: 0.08,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  const irisMat = new THREE.MeshPhysicalMaterial({
    color: 0x3a2417,
    roughness: 0.12,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x090808 });

  const teethMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f1ea,
    roughness: 0.16,
    metalness: 0.05,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
  });

  const initWear = COLORWAY_BASEWEAR_PALETTE.chocolate;
  let topTex = createFabricTexture(initWear.top, initWear.accent);
  let bottomTex = createFabricTexture(initWear.bottom, initWear.accent);

  const topWearMat = new THREE.MeshStandardMaterial({
    map: topTex,
    roughness: 0.84,
    metalness: 0.03,
  });

  const bottomWearMat = new THREE.MeshStandardMaterial({
    map: bottomTex,
    roughness: 0.86,
    metalness: 0.03,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initWear.accent),
    roughness: 0.42,
    metalness: 0.25,
  });

  const sockMat = new THREE.MeshStandardMaterial({
    color: 0xf1eee8,
    roughness: 0.9,
    metalness: 0.0,
  });

  const sneakerUpperMat = new THREE.MeshPhysicalMaterial({
    color: 0x18191e,
    roughness: 0.42,
    metalness: 0.08,
    clearcoat: 0.2,
    clearcoatRoughness: 0.45,
  });

  const sneakerSoleMat = new THREE.MeshStandardMaterial({
    color: 0xf5f2eb,
    roughness: 0.82,
    metalness: 0.02,
  });

  const sneakerAccentMat = new THREE.MeshStandardMaterial({
    color: 0xd4a853,
    roughness: 0.26,
    metalness: 0.82,
  });

  // Wireframe topology overlay material (classic GNM mesh inspection look)
  const wireMaterials: THREE.Material[] = [
    skinMat,
    topWearMat,
    bottomWearMat,
  ];

  // ── HIERARCHICAL ARTICULATED SKELETON ──
  const scaleWrapper = new THREE.Group();
  root.add(scaleWrapper);

  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.set(0, 1.38, 0);
  scaleWrapper.add(pelvisPivot);

  // Pelvis + Athletic Shorts Block
  const pelvisGeo = makeLatheLimb(
    [
      [0.01, -0.14],
      [0.19, -0.1],
      [0.215, -0.02],
      [0.205, 0.08],
      [0.185, 0.16],
      [0.01, 0.18],
    ],
    26
  );
  const pelvisMesh = new THREE.Mesh(pelvisGeo, bottomWearMat);
  pelvisMesh.scale.set(1.06, 1, 0.72);
  pelvisPivot.add(pelvisMesh);

  // Waistband trim
  const waistBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.195, 0.016, 10, 32),
    trimMat
  );
  waistBand.rotation.x = Math.PI / 2;
  waistBand.scale.set(1.06, 0.72, 1);
  waistBand.position.y = 0.145;
  pelvisPivot.add(waistBand);

  const hipsMount = new THREE.Group();
  hipsMount.position.set(0, 0.08, 0);
  pelvisPivot.add(hipsMount);

  // ── SPINE & TORSO ──
  const spinePivot = new THREE.Group();
  spinePivot.position.set(0, 0.15, 0);
  pelvisPivot.add(spinePivot);

  const torsoGroup = new THREE.Group();
  spinePivot.add(torsoGroup);

  // Sculpted athletic V-taper torso
  const torsoGeo = makeLatheLimb(
    [
      [0.01, -0.04],
      [0.18, 0.0],
      [0.175, 0.14],
      [0.205, 0.3],
      [0.252, 0.48],
      [0.265, 0.58],
      [0.21, 0.68],
      [0.115, 0.74],
      [0.01, 0.76],
    ],
    28
  );
  const torsoMesh = new THREE.Mesh(torsoGeo, topWearMat);
  torsoMesh.scale.set(1.04, 1, 0.64);
  torsoGroup.add(torsoMesh);

  // Subtle sculpted pectoral & shoulder collar definition
  const pecGeo = new THREE.SphereGeometry(0.118, 18, 14);
  const pecL = new THREE.Mesh(pecGeo, topWearMat);
  pecL.scale.set(1.08, 0.78, 0.52);
  pecL.position.set(0.1, 0.5, 0.115);
  torsoGroup.add(pecL);

  const pecR = new THREE.Mesh(pecGeo, topWearMat);
  pecR.scale.set(1.08, 0.78, 0.52);
  pecR.position.set(-0.1, 0.5, 0.115);
  torsoGroup.add(pecR);

  // Collar rib ring
  const collarRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.112, 0.014, 10, 28),
    trimMat
  );
  collarRing.rotation.x = Math.PI / 2 + 0.18;
  collarRing.position.set(0, 0.715, 0.015);
  torsoGroup.add(collarRing);

  // Exposed upper neck / clavicles
  const clavicleGeo = new THREE.CapsuleGeometry(0.05, 0.28, 8, 14);
  const clavicleMesh = new THREE.Mesh(clavicleGeo, skinMat);
  clavicleMesh.rotation.z = Math.PI / 2;
  clavicleMesh.position.set(0, 0.72, 0.01);
  torsoGroup.add(clavicleMesh);

  // Torso / Chest / Back Mounts
  const torsoMount = new THREE.Group();
  torsoMount.position.set(0, 0.38, 0);
  torsoGroup.add(torsoMount);

  const chestMount = new THREE.Group();
  chestMount.position.set(0, 0.58, 0.17);
  torsoGroup.add(chestMount);

  const backMount = new THREE.Group();
  backMount.position.set(0, 0.52, -0.17);
  torsoGroup.add(backMount);

  // ── NECK & GNM ANATOMICAL HEAD ──
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.74, 0.01);
  spinePivot.add(neckPivot);

  const neckGeo = makeLatheLimb(
    [
      [0.095, -0.02],
      [0.078, 0.06],
      [0.074, 0.14],
      [0.082, 0.2],
    ],
    20
  );
  const neckMesh = new THREE.Mesh(neckGeo, skinMat);
  neckMesh.scale.set(0.96, 1, 0.94);
  neckPivot.add(neckMesh);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.21, 0.015);
  neckPivot.add(headPivot);

  const headScaleGroup = new THREE.Group();
  headPivot.add(headScaleGroup);

  // Sculpted cranium (upper head + temples)
  const craniumGeo = makeLatheLimb(
    [
      [0.01, -0.02],
      [0.105, 0.01],
      [0.132, 0.09],
      [0.144, 0.19],
      [0.142, 0.29],
      [0.122, 0.37],
      [0.075, 0.425],
      [0.01, 0.445],
    ],
    32
  );
  const craniumMesh = new THREE.Mesh(craniumGeo, skinMat);
  craniumMesh.scale.set(0.95, 1.0, 1.08);
  craniumMesh.position.set(0, -0.02, -0.01);
  headScaleGroup.add(craniumMesh);

  // Sculpted cheekbones & brow ridge
  const cheekGeo = new THREE.SphereGeometry(0.056, 16, 14);
  const cheekL = new THREE.Mesh(cheekGeo, skinMat);
  cheekL.scale.set(1.0, 0.78, 0.72);
  cheekL.position.set(0.076, 0.16, 0.092);
  headScaleGroup.add(cheekL);

  const cheekR = new THREE.Mesh(cheekGeo, skinMat);
  cheekR.scale.set(1.0, 0.78, 0.72);
  cheekR.position.set(-0.076, 0.16, 0.092);
  headScaleGroup.add(cheekR);

  // Nose bridge & tip
  const noseBridge = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.015, 0.05, 6, 12),
    skinMat
  );
  noseBridge.position.set(0, 0.188, 0.142);
  noseBridge.rotation.x = -0.18;
  headScaleGroup.add(noseBridge);

  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.021, 14, 12), skinMat);
  noseTip.scale.set(1.22, 0.85, 0.92);
  noseTip.position.set(0, 0.158, 0.154);
  headScaleGroup.add(noseTip);

  // Sculpted Left & Right Ears
  const earGeo = new THREE.SphereGeometry(0.036, 12, 12);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.scale.set(0.36, 1.15, 0.68);
  earL.position.set(0.138, 0.185, -0.012);
  earL.rotation.z = -0.12;
  headScaleGroup.add(earL);

  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.scale.set(0.36, 1.15, 0.68);
  earR.position.set(-0.138, 0.185, -0.012);
  earR.rotation.z = 0.12;
  headScaleGroup.add(earR);

  // ── OCULAR RIG (EYES + EYELIDS + EYEBROWS) ──
  const buildEyeUnit = (side: 1 | -1) => {
    const unit = new THREE.Group();
    unit.position.set(side * 0.052, 0.215, 0.118);
    headScaleGroup.add(unit);

    const eyeball = new THREE.Group();
    unit.add(eyeball);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.023, 16, 14), scleraMat);
    eyeball.add(sclera);

    const iris = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.004, 16),
      irisMat
    );
    iris.rotation.x = Math.PI / 2;
    iris.position.z = 0.0215;
    eyeball.add(iris);

    const pupil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0056, 0.0056, 0.0045, 14),
      pupilMat
    );
    pupil.rotation.x = Math.PI / 2;
    pupil.position.z = 0.0222;
    eyeball.add(pupil);

    // Upper & lower articulated eyelids
    const upperLidPivot = new THREE.Group();
    unit.add(upperLidPivot);
    const upperLid = new THREE.Mesh(
      new THREE.SphereGeometry(0.0255, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      skinMat
    );
    upperLidPivot.add(upperLid);
    upperLidPivot.rotation.x = -0.58; // open resting angle

    const lowerLidPivot = new THREE.Group();
    unit.add(lowerLidPivot);
    const lowerLid = new THREE.Mesh(
      new THREE.SphereGeometry(
        0.025,
        16,
        12,
        0,
        Math.PI * 2,
        Math.PI * 0.54,
        Math.PI * 0.46
      ),
      skinMat
    );
    lowerLidPivot.add(lowerLid);
    lowerLidPivot.rotation.x = 0.35;

    // Eyebrow ridge
    const browPivot = new THREE.Group();
    browPivot.position.set(side * 0.054, 0.258, 0.133);
    headScaleGroup.add(browPivot);

    const browMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0085, 0.044, 6, 10),
      browMat
    );
    browMesh.rotation.z = Math.PI / 2 + side * -0.06;
    browMesh.scale.set(1, 1, 0.62);
    browPivot.add(browMesh);

    return { eyeball, upperLidPivot, lowerLidPivot, browPivot };
  };

  const eyeL = buildEyeUnit(1);
  const eyeR = buildEyeUnit(-1);

  // ── ARTICULATED JAW, LIPS & TEETH (OPENXR EXPRESSION TARGETS) ──
  const upperLip = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.011, 0.046, 6, 12),
    lipMat
  );
  upperLip.rotation.z = Math.PI / 2;
  upperLip.scale.set(1, 1, 0.72);
  upperLip.position.set(0, 0.114, 0.139);
  headScaleGroup.add(upperLip);

  // Upper teeth strip (revealed when smiling / jaw open)
  const upperTeeth = new THREE.Mesh(
    new THREE.BoxGeometry(0.052, 0.015, 0.018),
    teethMat
  );
  upperTeeth.position.set(0, 0.104, 0.125);
  headScaleGroup.add(upperTeeth);

  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, 0.11, 0.015);
  headScaleGroup.add(jawPivot);

  const chinMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.072, 18, 16),
    skinMat
  );
  chinMesh.scale.set(1.06, 0.92, 1.02);
  chinMesh.position.set(0, -0.052, 0.064);
  jawPivot.add(chinMesh);

  const lowerLip = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.012, 0.042, 6, 12),
    lipMat
  );
  lowerLip.rotation.z = Math.PI / 2;
  lowerLip.scale.set(1, 1, 0.75);
  lowerLip.position.set(0, -0.016, 0.124);
  jawPivot.add(lowerLip);

  // Sculpted mouth corners for Smile & Smirk animation
  const cornerL = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 10), lipMat);
  cornerL.position.set(0.032, 0.108, 0.132);
  headScaleGroup.add(cornerL);

  const cornerR = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 10), lipMat);
  cornerR.position.set(-0.032, 0.108, 0.132);
  headScaleGroup.add(cornerR);

  // ── HAIR STYLE GROUPS ──
  const hairContainer = new THREE.Group();
  headScaleGroup.add(hairContainer);

  // 1. Copper-Twisted Locs (iconic WClub look)
  const locsGroup = new THREE.Group();
  const locsCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  locsCap.scale.set(0.97, 1.02, 1.1);
  locsCap.position.set(0, 0.255, -0.012);
  locsGroup.add(locsCap);

  const locAngles = [
    -2.6, -2.25, -1.9, -1.55, -1.2, -0.82, -0.45, -0.12, 0.12, 0.45, 0.82, 1.2,
    1.55, 1.9, 2.25, 2.6, 2.95, -2.95,
  ];
  locAngles.forEach((ang, idx) => {
    const isFront = Math.abs(ang) < 0.9;
    const rTop = 0.125;
    const rOut = isFront ? 0.162 : 0.175;
    const dropY = isFront ? 0.19 + (idx % 2) * 0.03 : 0.05 + (idx % 3) * 0.035;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.sin(ang) * rTop * 0.65, 0.39, Math.cos(ang) * rTop * 0.75 - 0.01),
      new THREE.Vector3(Math.sin(ang) * rOut, 0.31, Math.cos(ang) * rOut - 0.01),
      new THREE.Vector3(
        Math.sin(ang) * (rOut + 0.016),
        dropY + 0.07,
        Math.cos(ang) * (rOut + 0.01) - 0.02
      ),
      new THREE.Vector3(
        Math.sin(ang) * (rOut + 0.008),
        dropY,
        Math.cos(ang) * (rOut + 0.004) - 0.024
      ),
    ]);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 10, 0.0185, 8, false),
      hairMat
    );
    locsGroup.add(tube);

    // Copper-dyed tip accent
    const tipPos = curve.getPoint(1);
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.018, 8, 8),
      copperTipMat
    );
    tip.scale.set(1, 1.45, 1);
    tip.position.copy(tipPos);
    locsGroup.add(tip);
  });
  hairContainer.add(locsGroup);

  // 2. Sculpted Taper Fade
  const fadeGroup = new THREE.Group();
  const fadeTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.132, 0.138, 0.12, 24),
    hairMat
  );
  fadeTop.scale.set(0.95, 1, 1.08);
  fadeTop.position.set(0, 0.37, -0.012);
  fadeGroup.add(fadeTop);
  const fadeCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.136, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.45),
    hairMat
  );
  fadeCrown.scale.set(0.95, 0.72, 1.08);
  fadeCrown.position.set(0, 0.395, -0.012);
  fadeGroup.add(fadeCrown);
  fadeGroup.visible = false;
  hairContainer.add(fadeGroup);

  // 3. Swept-Back Braids
  const braidsGroup = new THREE.Group();
  const braidsCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.144, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
    hairMat
  );
  braidsCap.scale.set(0.96, 1.0, 1.09);
  braidsCap.position.set(0, 0.255, -0.012);
  braidsGroup.add(braidsCap);
  for (let i = -3; i <= 3; i++) {
    const xOff = i * 0.036;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(xOff * 0.85, 0.37, 0.1),
      new THREE.Vector3(xOff, 0.435, -0.01),
      new THREE.Vector3(xOff * 1.1, 0.33, -0.155),
      new THREE.Vector3(xOff * 1.15, 0.08, -0.185),
    ]);
    braidsGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.015, 7, false), hairMat)
    );
  }
  braidsGroup.visible = false;
  hairContainer.add(braidsGroup);

  // 4. Close-Cropped Waves Cap
  const wavesGroup = new THREE.Group();
  const wavesMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.146, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hairMat
  );
  wavesMesh.scale.set(0.96, 1.01, 1.09);
  wavesMesh.position.set(0, 0.252, -0.01);
  wavesGroup.add(wavesMesh);
  wavesGroup.visible = false;
  hairContainer.add(wavesGroup);

  // Head & Face Accessory Mounts
  const headMount = new THREE.Group();
  headMount.position.set(0, 0.38, 0.0);
  headScaleGroup.add(headMount);

  const faceMount = new THREE.Group();
  faceMount.position.set(0, 0.205, 0.145);
  headScaleGroup.add(faceMount);

  // ── ARTICULATED ARMS (LEFT + RIGHT) ──
  const buildArm = (side: 1 | -1) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(side * 0.285, 0.62, 0);
    spinePivot.add(shoulderPivot);

    // Deltoid shoulder cap
    const delt = new THREE.Mesh(new THREE.SphereGeometry(0.082, 16, 14), skinMat);
    delt.scale.set(0.95, 1.08, 0.92);
    shoulderPivot.add(delt);

    // Sleeve cuff accent
    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082, 0.075, 0.11, 18),
      topWearMat
    );
    sleeve.position.y = -0.03;
    shoulderPivot.add(sleeve);

    // Upper arm (bicep / tricep)
    const upperArmGeo = makeLatheLimb(
      [
        [0.054, -0.34],
        [0.064, -0.22],
        [0.072, -0.12],
        [0.07, 0.0],
      ],
      18
    );
    const upperArm = new THREE.Mesh(upperArmGeo, skinMat);
    shoulderPivot.add(upperArm);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.34, 0);
    shoulderPivot.add(elbowPivot);

    const elbowCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.054, 14, 12),
      skinMat
    );
    elbowPivot.add(elbowCap);

    // Forearm
    const forearmGeo = makeLatheLimb(
      [
        [0.039, -0.32],
        [0.048, -0.2],
        [0.058, -0.08],
        [0.053, 0.0],
      ],
      18
    );
    const forearm = new THREE.Mesh(forearmGeo, skinMat);
    elbowPivot.add(forearm);

    const wristMount = new THREE.Group();
    wristMount.position.set(0, -0.29, 0);
    elbowPivot.add(wristMount);

    // Sculpted Hand (palm + thumb + fingers)
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.34, 0);
    elbowPivot.add(handGroup);

    const palm = new THREE.Mesh(
      new THREE.BoxGeometry(0.058, 0.095, 0.032),
      skinMat
    );
    palm.position.y = -0.032;
    handGroup.add(palm);

    const thumb = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.011, 0.045, 5, 8),
      skinMat
    );
    thumb.position.set(-side * 0.034, -0.032, 0.015);
    thumb.rotation.z = side * 0.42;
    handGroup.add(thumb);

    for (let f = 0; f < 4; f++) {
      const finger = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.0082, 0.052 - Math.abs(f - 1.5) * 0.006, 4, 8),
        skinMat
      );
      finger.position.set((f - 1.5) * 0.0155, -0.098, 0.004);
      finger.rotation.x = 0.14;
      handGroup.add(finger);
    }

    return { shoulderPivot, elbowPivot, wristMount, upperArm, forearm };
  };

  const armL = buildArm(1);
  const armR = buildArm(-1);

  // ── ARTICULATED LEGS & SCULPTED SNEAKERS (LEFT + RIGHT) ──
  const buildLeg = (side: 1 | -1) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(side * 0.118, -0.08, 0);
    pelvisPivot.add(hipPivot);

    // Athletic shorts leg
    const shortLegGeo = makeLatheLimb(
      [
        [0.108, -0.34],
        [0.116, -0.18],
        [0.122, -0.02],
        [0.115, 0.06],
      ],
      20
    );
    const shortLeg = new THREE.Mesh(shortLegGeo, bottomWearMat);
    hipPivot.add(shortLeg);

    // Lower exposed thigh above knee
    const thighSkinGeo = makeLatheLimb(
      [
        [0.078, -0.58],
        [0.092, -0.44],
        [0.104, -0.28],
      ],
      20
    );
    const thighSkin = new THREE.Mesh(thighSkinGeo, skinMat);
    hipPivot.add(thighSkin);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.58, 0);
    hipPivot.add(kneePivot);

    const kneeCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 14, 12),
      skinMat
    );
    kneePivot.add(kneeCap);

    // Sculpted calf
    const calfGeo = makeLatheLimb(
      [
        [0.048, -0.56],
        [0.056, -0.42],
        [0.078, -0.24],
        [0.075, -0.08],
        [0.072, 0.0],
      ],
      20
    );
    const calf = new THREE.Mesh(calfGeo, skinMat);
    kneePivot.add(calf);

    // Athletic crew sock
    const sock = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.05, 0.17, 18),
      sockMat
    );
    sock.position.y = -0.49;
    kneePivot.add(sock);

    // Foot + Sculpted High-Top Studio Sneaker (sole bottom sits at y = -0.72 from knee -> 1.38 - 0.08 - 0.58 - 0.72 = 0.00!)
    const footMount = new THREE.Group();
    footMount.position.set(0, -0.62, 0.045);
    kneePivot.add(footMount);

    const sneakerGroup = new THREE.Group();
    sneakerGroup.position.set(0, -0.64, 0.04);
    kneePivot.add(sneakerGroup);

    // Cushioned midsole + outsole resting flush at local y = -0.08 (world y = 0)
    const sole = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.056, 0.15, 8, 16),
      sneakerSoleMat
    );
    sole.rotation.x = Math.PI / 2;
    sole.scale.set(1.06, 1.0, 0.62);
    sole.position.set(0, -0.045, 0.015);
    sneakerGroup.add(sole);

    // Sculpted sneaker upper
    const upper = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.052, 0.13, 8, 16),
      sneakerUpperMat
    );
    upper.rotation.x = Math.PI / 2;
    upper.scale.set(1.0, 0.96, 0.88);
    upper.position.set(0, -0.005, 0.005);
    sneakerGroup.add(upper);

    // High-top ankle collar
    const ankleCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.06, 0.095, 18),
      sneakerUpperMat
    );
    ankleCollar.position.set(0, 0.042, -0.036);
    sneakerGroup.add(ankleCollar);

    // Metallic gold/accent heel & lace strap detail
    const accentStrap = new THREE.Mesh(
      new THREE.BoxGeometry(0.072, 0.016, 0.04),
      sneakerAccentMat
    );
    accentStrap.position.set(0, 0.035, 0.042);
    accentStrap.rotation.x = 0.35;
    sneakerGroup.add(accentStrap);

    return { hipPivot, kneePivot, footMount, shortLeg, thighSkin, calf };
  };

  const legL = buildLeg(1);
  const legR = buildLeg(-1);

  // Track current colorway & skin tone to avoid redundant texture rebuilds
  let activeColorway: SuitColorwayId = 'chocolate';
  let activeSkinTone: GnmSkinToneId = 'chestnut';
  let activeHairStyle: GnmHairStyleId = 'locs';
  let activeWireframe = false;

  // Smoothed state
  let curHeight = DEFAULT_GNM_CONFIG.shape.height;
  let curBuild = DEFAULT_GNM_CONFIG.shape.build;
  let curShoulders = DEFAULT_GNM_CONFIG.shape.shoulders;
  let curWaist = DEFAULT_GNM_CONFIG.shape.waist;
  let curHeadScale = DEFAULT_GNM_CONFIG.shape.headScale;

  let curSmile = DEFAULT_GNM_CONFIG.expression.smile;
  let curSmirk = DEFAULT_GNM_CONFIG.expression.smirk;
  let curBrowRaise = DEFAULT_GNM_CONFIG.expression.browRaise;
  let curBrowFurrow = DEFAULT_GNM_CONFIG.expression.browFurrow;
  let curJawOpen = DEFAULT_GNM_CONFIG.expression.jawOpen;
  let curSquint = DEFAULT_GNM_CONFIG.expression.squint;
  let curGazeX = DEFAULT_GNM_CONFIG.expression.eyeGazeX;
  let curHeadYaw = DEFAULT_GNM_CONFIG.expression.headYaw;
  let curHeadPitch = DEFAULT_GNM_CONFIG.expression.headPitch;

  const _headTopVec = new THREE.Vector3();

  const update = (
    config: GnmAvatarConfig,
    poseId: ModelPoseId,
    colorwayId: SuitColorwayId,
    dt: number,
    elapsed: number,
    reducedMotion: boolean
  ) => {
    const lambda = 10.5;

    // 1. Update skin tone materials cleanly on change
    if (config.shape.skinToneId !== activeSkinTone) {
      activeSkinTone = config.shape.skinToneId;
      const tone =
        GNM_SKIN_TONES.find((t) => t.id === activeSkinTone) ?? GNM_SKIN_TONES[1];
      skinMat.color.set(tone.hex);
      skinMat.sheenColor.set(tone.sheenHex);
      lipMat.color.set(tone.lipHex);
      browMat.color.set(tone.browHex);
    }

    // 2. Update basewear colorway on change
    if (colorwayId !== activeColorway) {
      activeColorway = colorwayId;
      const pal =
        COLORWAY_BASEWEAR_PALETTE[colorwayId] ??
        COLORWAY_BASEWEAR_PALETTE.chocolate;
      const nextTop = createFabricTexture(pal.top, pal.accent);
      const nextBottom = createFabricTexture(pal.bottom, pal.accent);
      topWearMat.map = nextTop;
      topWearMat.needsUpdate = true;
      bottomWearMat.map = nextBottom;
      bottomWearMat.needsUpdate = true;
      topTex.dispose();
      bottomTex.dispose();
      topTex = nextTop;
      bottomTex = nextBottom;
      trimMat.color.set(pal.accent);
      sneakerAccentMat.color.set(pal.accent);
    }

    // 3. Hair style visibility toggle
    if (config.shape.hairStyle !== activeHairStyle) {
      activeHairStyle = config.shape.hairStyle;
      locsGroup.visible = activeHairStyle === 'locs';
      fadeGroup.visible = activeHairStyle === 'fade';
      braidsGroup.visible = activeHairStyle === 'braids';
      wavesGroup.visible = activeHairStyle === 'waves';
    }

    // 4. Optional GNM mesh wireframe inspection toggle
    if (config.wireframeOverlay !== activeWireframe) {
      activeWireframe = config.wireframeOverlay;
      for (const m of wireMaterials) {
        if ('wireframe' in m) {
          (m as THREE.MeshStandardMaterial).wireframe = activeWireframe;
        }
      }
    }

    // 5. Damp GNM Body anthropometric shape parameters (beta)
    curHeight = THREE.MathUtils.damp(curHeight, config.shape.height, lambda, dt);
    curBuild = THREE.MathUtils.damp(curBuild, config.shape.build, lambda, dt);
    curShoulders = THREE.MathUtils.damp(
      curShoulders,
      config.shape.shoulders,
      lambda,
      dt
    );
    curWaist = THREE.MathUtils.damp(curWaist, config.shape.waist, lambda, dt);
    curHeadScale = THREE.MathUtils.damp(
      curHeadScale,
      config.shape.headScale,
      lambda,
      dt
    );

    const heightScale = 1 + curHeight * 0.085;
    const widthBuild = 1 + curBuild * 0.16;
    const shoulderSpan = 1 + curShoulders * 0.14;
    const waistFactor = 1 + curWaist * 0.14;
    const headFactor = 1 + curHeadScale * 0.12;

    scaleWrapper.scale.set(1, heightScale, 1);

    torsoGroup.scale.set(
      widthBuild * shoulderSpan,
      1,
      1 + curBuild * 0.15 + curWaist * 0.06
    );
    pelvisMesh.scale.set(1.06 * waistFactor, 1, 0.72 * (1 + curWaist * 0.1));
    waistBand.scale.set(1.06 * waistFactor, 0.72 * (1 + curWaist * 0.1), 1);

    const shoulderX = 0.285 * widthBuild * shoulderSpan;
    armL.shoulderPivot.position.x = shoulderX;
    armR.shoulderPivot.position.x = -shoulderX;
    const armBulk = 1 + curBuild * 0.18;
    armL.upperArm.scale.set(armBulk, 1, armBulk);
    armR.upperArm.scale.set(armBulk, 1, armBulk);
    armL.forearm.scale.set(1 + curBuild * 0.12, 1, 1 + curBuild * 0.12);
    armR.forearm.scale.set(1 + curBuild * 0.12, 1, 1 + curBuild * 0.12);

    const legBulk = 1 + curBuild * 0.14 + curWaist * 0.05;
    legL.shortLeg.scale.set(legBulk, 1, legBulk);
    legR.shortLeg.scale.set(legBulk, 1, legBulk);
    legL.thighSkin.scale.set(legBulk, 1, legBulk);
    legR.thighSkin.scale.set(legBulk, 1, legBulk);
    legL.calf.scale.set(1 + curBuild * 0.11, 1, 1 + curBuild * 0.11);
    legR.calf.scale.set(1 + curBuild * 0.11, 1, 1 + curBuild * 0.11);

    // Keep head proportional even as height scales
    headScaleGroup.scale.set(
      headFactor,
      headFactor / Math.max(0.88, heightScale * 0.96),
      headFactor
    );

    // 6. Damp GNM articulated body pose (theta) + subtle breathing
    const targetPose = POSE_TARGETS[poseId] ?? POSE_TARGETS.default;
    const breath = reducedMotion ? 0 : Math.sin(elapsed * 2.0) * 0.012;
    const poseLambda = 9.0;

    pelvisPivot.position.y = THREE.MathUtils.damp(
      pelvisPivot.position.y,
      1.38 + targetPose.pelvisY + breath * 0.5,
      poseLambda,
      dt
    );
    pelvisPivot.rotation.y = THREE.MathUtils.damp(
      pelvisPivot.rotation.y,
      targetPose.pelvisRotY,
      poseLambda,
      dt
    );
    pelvisPivot.rotation.z = THREE.MathUtils.damp(
      pelvisPivot.rotation.z,
      targetPose.pelvisRotZ,
      poseLambda,
      dt
    );

    spinePivot.rotation.x = THREE.MathUtils.damp(
      spinePivot.rotation.x,
      targetPose.spineRotX + breath * 0.4,
      poseLambda,
      dt
    );
    spinePivot.rotation.y = THREE.MathUtils.damp(
      spinePivot.rotation.y,
      targetPose.spineRotY,
      poseLambda,
      dt
    );
    spinePivot.rotation.z = THREE.MathUtils.damp(
      spinePivot.rotation.z,
      targetPose.spineRotZ,
      poseLambda,
      dt
    );

    const dampEuler = (
      obj: THREE.Object3D,
      t: [number, number, number],
      extraZ = 0
    ) => {
      obj.rotation.x = THREE.MathUtils.damp(obj.rotation.x, t[0], poseLambda, dt);
      obj.rotation.y = THREE.MathUtils.damp(obj.rotation.y, t[1], poseLambda, dt);
      obj.rotation.z = THREE.MathUtils.damp(
        obj.rotation.z,
        t[2] + extraZ,
        poseLambda,
        dt
      );
    };

    dampEuler(armL.shoulderPivot, targetPose.shoulderL, breath * 0.8);
    dampEuler(armL.elbowPivot, targetPose.elbowL);
    dampEuler(armR.shoulderPivot, targetPose.shoulderR, -breath * 0.8);
    dampEuler(armR.elbowPivot, targetPose.elbowR);

    dampEuler(legL.hipPivot, targetPose.hipL);
    legL.kneePivot.rotation.x = THREE.MathUtils.damp(
      legL.kneePivot.rotation.x,
      targetPose.kneeL,
      poseLambda,
      dt
    );
    dampEuler(legR.hipPivot, targetPose.hipR);
    legR.kneePivot.rotation.x = THREE.MathUtils.damp(
      legR.kneePivot.rotation.x,
      targetPose.kneeR,
      poseLambda,
      dt
    );

    // 7. Damp GNM Head OpenXR expression blendshapes (phi)
    curSmile = THREE.MathUtils.damp(curSmile, config.expression.smile, lambda, dt);
    curSmirk = THREE.MathUtils.damp(curSmirk, config.expression.smirk, lambda, dt);
    curBrowRaise = THREE.MathUtils.damp(
      curBrowRaise,
      config.expression.browRaise,
      lambda,
      dt
    );
    curBrowFurrow = THREE.MathUtils.damp(
      curBrowFurrow,
      config.expression.browFurrow,
      lambda,
      dt
    );
    curJawOpen = THREE.MathUtils.damp(
      curJawOpen,
      config.expression.jawOpen,
      lambda,
      dt
    );
    curSquint = THREE.MathUtils.damp(
      curSquint,
      config.expression.squint,
      lambda,
      dt
    );
    curGazeX = THREE.MathUtils.damp(
      curGazeX,
      config.expression.eyeGazeX,
      lambda,
      dt
    );
    curHeadYaw = THREE.MathUtils.damp(
      curHeadYaw,
      config.expression.headYaw,
      lambda,
      dt
    );
    curHeadPitch = THREE.MathUtils.damp(
      curHeadPitch,
      config.expression.headPitch,
      lambda,
      dt
    );

    // Head pose combined with body pose neck rotation
    neckPivot.rotation.y = THREE.MathUtils.damp(
      neckPivot.rotation.y,
      targetPose.neckRotY + curHeadYaw * 0.42,
      poseLambda,
      dt
    );
    neckPivot.rotation.x = THREE.MathUtils.damp(
      neckPivot.rotation.x,
      targetPose.neckRotX - curHeadPitch * 0.28,
      poseLambda,
      dt
    );

    // Natural autonomous blink cycle (~every 4.2s)
    const blinkCycle = elapsed % 4.2;
    const autoBlink =
      !reducedMotion && blinkCycle > 4.02
        ? Math.sin(((blinkCycle - 4.02) / 0.18) * Math.PI)
        : 0;

    // Eye gaze & eyelid aperture
    const gazeYaw = curGazeX * 0.34;
    eyeL.eyeball.rotation.y = gazeYaw;
    eyeR.eyeball.rotation.y = gazeYaw;

    const upperLidClose = autoBlink * 0.72 + curSquint * 0.26;
    const lowerLidRaise = autoBlink * 0.22 + curSquint * 0.28 + curSmile * 0.1;
    eyeL.upperLidPivot.rotation.x = -0.58 + upperLidClose;
    eyeR.upperLidPivot.rotation.x = -0.58 + upperLidClose;
    eyeL.lowerLidPivot.rotation.x = 0.35 - lowerLidRaise;
    eyeR.lowerLidPivot.rotation.x = 0.35 - lowerLidRaise;

    // Brows: raise & furrow (OpenXR BrowRaiser + BrowLowerer)
    const browY = 0.258 + curBrowRaise * 0.018 - curBrowFurrow * 0.014;
    const browTilt = curBrowFurrow * 0.22 - curBrowRaise * 0.08;
    eyeL.browPivot.position.y = browY + curSmirk * 0.008;
    eyeR.browPivot.position.y = browY - curSmirk * 0.003;
    eyeL.browPivot.rotation.z = -browTilt;
    eyeR.browPivot.rotation.z = browTilt;

    // Jaw drop + lips + mouth corners (Smile & Smirk)
    jawPivot.rotation.x = curJawOpen * 0.36;
    upperLip.position.y = 0.114 + curSmile * 0.006 + curJawOpen * 0.004;
    upperLip.scale.y = 1 + curSmile * 0.18 + curSmirk * 0.08;
    upperTeeth.visible = curJawOpen > 0.06 || curSmile > 0.38;

    cornerL.position.set(
      0.032 + curSmile * 0.012 + curSmirk * 0.01,
      0.108 + curSmile * 0.014 + curSmirk * 0.016,
      0.132 - curSmile * 0.006
    );
    cornerR.position.set(
      -0.032 - curSmile * 0.012,
      0.108 + curSmile * 0.014 - curSmirk * 0.004,
      0.132 - curSmile * 0.006
    );
  };

  const mounts: GnmAnatomicalMounts = {
    headMount,
    faceMount,
    chestMount,
    torsoMount,
    hipsMount,
    backMount,
    leftWristMount: armL.wristMount,
    rightWristMount: armR.wristMount,
    leftFootMount: legL.footMount,
    rightFootMount: legR.footMount,
    getHeadTopWorldY: () => {
      headMount.getWorldPosition(_headTopVec);
      return _headTopVec.y + 0.12;
    },
  };

  const dispose = () => {
    disposeObject3D(root);
    topTex.dispose();
    bottomTex.dispose();
    skinMat.dispose();
    lipMat.dispose();
    browMat.dispose();
    hairMat.dispose();
    copperTipMat.dispose();
    scleraMat.dispose();
    irisMat.dispose();
    pupilMat.dispose();
    teethMat.dispose();
    topWearMat.dispose();
    bottomWearMat.dispose();
    trimMat.dispose();
    sockMat.dispose();
    sneakerUpperMat.dispose();
    sneakerSoleMat.dispose();
    sneakerAccentMat.dispose();
  };

  return { root, mounts, update, dispose };
}

/**
 * Custom Imported google/GNM .glb Model Driver
 * Parses any exported GNM Head or GNM Body GLB file client-side, grounds it on
 * the 3D turntable, discovers OpenXR / ARKit morph targets + skeleton bones,
 * and drives them live from the Dress-Up Studio controls.
 */
export interface ImportedGnmGlbInfo {
  fileName: string;
  morphTargetCount: number;
  matchedOpenXrShapes: string[];
  boneCount: number;
  isHeadOnly: boolean;
}

export interface ImportedGnmGlbDriver {
  root: THREE.Group;
  info: ImportedGnmGlbInfo;
  mounts: GnmAnatomicalMounts;
  update: (
    config: GnmAvatarConfig,
    poseId: ModelPoseId,
    dt: number,
    elapsed: number,
    reducedMotion: boolean
  ) => void;
  dispose: () => void;
}

const OPENXR_MORPH_ALIASES: Record<
  keyof Pick<
    GnmExpressionParams,
    'smile' | 'smirk' | 'browRaise' | 'browFurrow' | 'jawOpen' | 'squint'
  > | 'blink',
  RegExp
> = {
  smile: /(lip_?corner_?puller|mouth_?smile|smile)/i,
  smirk: /(lip_?corner_?puller_?l|mouth_?smile_?left|dimpler|smirk)/i,
  browRaise: /(brow_?raiser|brow_?inner_?up|brow_?outer_?up|brow_?up)/i,
  browFurrow: /(brow_?lowerer|brow_?down|furrow)/i,
  jawOpen: /(jaw_?drop|jaw_?open|mouth_?open)/i,
  squint: /(lid_?tightener|eye_?squint|cheek_?raiser|squint)/i,
  blink: /(eyes?_?closed|eye_?blink|blink)/i,
};

export async function loadImportedGnmGlb(
  arrayBuffer: ArrayBuffer,
  fileName: string
): Promise<ImportedGnmGlbDriver> {
  const loader = new GLTFLoader() as unknown as {
    parse: (
      data: ArrayBuffer,
      path: string,
      onLoad: (gltf: { scene: THREE.Group }) => void,
      onError: (err: unknown) => void
    ) => void;
  };
  const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
    loader.parse(
      arrayBuffer,
      '',
      (parsed) => resolve(parsed),
      (err) => reject(err instanceof Error ? err : new Error('Failed to parse .glb'))
    );
  });

  const root = new THREE.Group();
  root.name = 'gnm_imported_glb_root';

  const model = gltf.scene;
  const wrapper = new THREE.Group();
  wrapper.add(model);
  root.add(wrapper);

  // Measure and auto-ground the imported GNM mesh cleanly onto y = 0
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const aspectY = size.y / Math.max(0.001, Math.max(size.x, size.z));
  const isHeadOnly = aspectY < 2.05;

  const targetHeight = isHeadOnly ? 1.55 : 2.86;
  const scale = targetHeight / Math.max(0.001, size.y);
  model.scale.setScalar(scale);
  model.position.set(
    -center.x * scale,
    -box.min.y * scale + (isHeadOnly ? 0.85 : 0),
    -center.z * scale
  );

  // Discover morph-target meshes & skeleton bones
  const morphMeshes: THREE.Mesh[] = [];
  const allMorphNames = new Set<string>();
  const matchedOpenXr = new Set<string>();
  let headBone: THREE.Object3D | null = null;
  let neckBone: THREE.Object3D | null = null;
  let spineBone: THREE.Object3D | null = null;
  let boneCount = 0;

  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
        morphMeshes.push(mesh);
        for (const key of Object.keys(mesh.morphTargetDictionary)) {
          allMorphNames.add(key);
          for (const rx of Object.values(OPENXR_MORPH_ALIASES)) {
            if (rx.test(key)) matchedOpenXr.add(key);
          }
        }
      }
    }
    if ((obj as THREE.Object3D & { isBone?: boolean }).isBone) {
      boneCount++;
      const lower = obj.name.toLowerCase();
      if (!headBone && /head/.test(lower)) headBone = obj;
      else if (!neckBone && /neck/.test(lower)) neckBone = obj;
      else if (!spineBone && /spine/.test(lower)) spineBone = obj;
    }
  });

  // Create normalized anatomical mounts for wardrobe accessories
  const topY = isHeadOnly ? 2.4 : 2.86;
  const makeMount = (x: number, y: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    wrapper.add(g);
    return g;
  };

  const headMount = makeMount(0, topY - 0.12, 0);
  const faceMount = makeMount(0, isHeadOnly ? 1.65 : 2.52, isHeadOnly ? 0.36 : 0.18);
  const chestMount = makeMount(0, isHeadOnly ? 1.05 : 2.08, 0.2);
  const torsoMount = makeMount(0, isHeadOnly ? 0.95 : 1.88, 0);
  const hipsMount = makeMount(0, 1.38, 0);
  const backMount = makeMount(0, 2.0, -0.2);
  const leftWristMount = makeMount(0.36, 1.48, 0.04);
  const rightWristMount = makeMount(-0.36, 1.48, 0.04);
  const leftFootMount = makeMount(0.14, 0.12, 0.06);
  const rightFootMount = makeMount(-0.14, 0.12, 0.06);

  const _topVec = new THREE.Vector3();
  const baseHeadRot = headBone ? (headBone as THREE.Object3D).rotation.clone() : null;
  const baseSpineRot = spineBone ? (spineBone as THREE.Object3D).rotation.clone() : null;

  let curWireframe = false;

  const update = (
    config: GnmAvatarConfig,
    poseId: ModelPoseId,
    dt: number,
    elapsed: number,
    reducedMotion: boolean
  ) => {
    // Shape scale modulation
    const hScale = 1 + config.shape.height * 0.08;
    const wScale = 1 + config.shape.build * 0.12 + config.shape.shoulders * 0.06;
    wrapper.scale.x = THREE.MathUtils.damp(wrapper.scale.x, wScale, 9, dt);
    wrapper.scale.y = THREE.MathUtils.damp(wrapper.scale.y, hScale, 9, dt);
    wrapper.scale.z = THREE.MathUtils.damp(wrapper.scale.z, wScale, 9, dt);

    if (config.wireframeOverlay !== curWireframe) {
      curWireframe = config.wireframeOverlay;
      model.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh || !mesh.material) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((mat) => {
          if ('wireframe' in mat) {
            (mat as THREE.MeshStandardMaterial).wireframe = curWireframe;
          }
        });
      });
    }

    const blinkCycle = elapsed % 4.2;
    const autoBlink =
      !reducedMotion && blinkCycle > 4.02
        ? Math.sin(((blinkCycle - 4.02) / 0.18) * Math.PI)
        : 0;

    // Drive real OpenXR / ARKit morph targets inside the imported GNM .glb
    const values: Record<keyof typeof OPENXR_MORPH_ALIASES, number> = {
      smile: config.expression.smile,
      smirk: config.expression.smirk,
      browRaise: config.expression.browRaise,
      browFurrow: config.expression.browFurrow,
      jawOpen: config.expression.jawOpen,
      squint: config.expression.squint,
      blink: autoBlink,
    };

    for (const mesh of morphMeshes) {
      const dict = mesh.morphTargetDictionary as Record<string, number> | undefined;
      const infl = mesh.morphTargetInfluences as number[] | undefined;
      if (!dict || !infl) continue;
      for (const [name, idx] of Object.entries(dict)) {
        let targetVal: number | null = null;
        for (const [paramKey, rx] of Object.entries(OPENXR_MORPH_ALIASES) as [
          keyof typeof OPENXR_MORPH_ALIASES,
          RegExp,
        ][]) {
          if (rx.test(name)) {
            targetVal = Math.max(targetVal ?? 0, values[paramKey]);
          }
        }
        if (targetVal !== null && typeof idx === 'number') {
          infl[idx] = THREE.MathUtils.damp(infl[idx] ?? 0, targetVal, 10, dt);
        }
      }
    }

    // Drive head/spine bones if present (or gently orient whole head-only bust)
    const targetPose = POSE_TARGETS[poseId] ?? POSE_TARGETS.default;
    if (headBone && baseHeadRot) {
      headBone.rotation.y = THREE.MathUtils.damp(
        headBone.rotation.y,
        baseHeadRot.y + config.expression.headYaw * 0.45 + targetPose.neckRotY,
        9,
        dt
      );
      headBone.rotation.x = THREE.MathUtils.damp(
        headBone.rotation.x,
        baseHeadRot.x - config.expression.headPitch * 0.3 + targetPose.neckRotX,
        9,
        dt
      );
    } else if (isHeadOnly) {
      wrapper.rotation.y = THREE.MathUtils.damp(
        wrapper.rotation.y,
        config.expression.headYaw * 0.48,
        9,
        dt
      );
      wrapper.rotation.x = THREE.MathUtils.damp(
        wrapper.rotation.x,
        -config.expression.headPitch * 0.25,
        9,
        dt
      );
    }

    if (spineBone && baseSpineRot) {
      spineBone.rotation.y = THREE.MathUtils.damp(
        spineBone.rotation.y,
        baseSpineRot.y + targetPose.spineRotY,
        9,
        dt
      );
      spineBone.rotation.x = THREE.MathUtils.damp(
        spineBone.rotation.x,
        baseSpineRot.x + targetPose.spineRotX,
        9,
        dt
      );
    }
  };

  return {
    root,
    info: {
      fileName,
      morphTargetCount: allMorphNames.size,
      matchedOpenXrShapes: Array.from(matchedOpenXr),
      boneCount,
      isHeadOnly,
    },
    mounts: {
      headMount,
      faceMount,
      chestMount,
      torsoMount,
      hipsMount,
      backMount,
      leftWristMount,
      rightWristMount,
      leftFootMount,
      rightFootMount,
      getHeadTopWorldY: () => {
        headMount.getWorldPosition(_topVec);
        return _topVec.y + 0.16;
      },
    },
    update,
    dispose: () => {
      disposeObject3D(root);
    },
  };
}
