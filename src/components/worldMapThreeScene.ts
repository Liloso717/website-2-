/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createAfterDraw } from '../utils/glFrameSync';
import {
  CONTINENT_POLYGONS,
  STICKY_PALETTES,
  StickyNotePin,
  lonLatToWallXY,
} from './worldMapData';

export type CameraPresetId = 'gallery' | 'front' | 'americas' | 'europe' | 'africa-me' | 'apac';

export interface WorldMap3DController {
  syncNotes: (notes: StickyNotePin[], selectedId: string | null) => void;
  setSelectedId: (selectedId: string | null) => void;
  setCameraPreset: (preset: CameraPresetId) => void;
  focusNote: (note: StickyNotePin) => void;
  zoomBy: (factor: number) => void;
  dispose: () => void;
}

export interface WorldMap3DOptions {
  notes: StickyNotePin[];
  selectedId: string | null;
  onSelectNote: (noteId: string) => void;
  onHoverNote?: (noteId: string | null) => void;
}

interface CameraGoal {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const CAMERA_PRESETS: Record<CameraPresetId, { pos: [number, number, number]; target: [number, number, number] }> = {
  gallery: { pos: [-8.6, 1.35, 15.8], target: [0.35, 0.05, 0.2] },
  front: { pos: [0, 0.25, 19.6], target: [0, 0.1, 0.15] },
  americas: { pos: [-7.4, 1.0, 11.4], target: [-6.4, 0.65, 0.25] },
  europe: { pos: [0.5, 2.25, 9.8], target: [0.95, 2.05, 0.25] },
  'africa-me': { pos: [1.5, -0.5, 11.2], target: [1.9, -0.85, 0.25] },
  apac: { pos: [8.8, 0.15, 11.6], target: [7.6, -0.3, 0.25] },
};

const CONTINENT_DEPTH = 0.44;
const CONTINENT_FRONT_Z = CONTINENT_DEPTH + 0.032;

/** Detect software WebGL (SwiftShader / llvmpipe / Mesa) to scale quality safely */
function detectSoftwareWebGL(): { supported: boolean; isSoftwareGl: boolean } {
  try {
    const probe = document.createElement('canvas');
    const gl =
      (probe.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (probe.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return { supported: false, isSoftwareGl: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|Software Rasterizer|Mesa|Basic Render/i.test(
      rendererStr
    );
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    probe.width = 1;
    probe.height = 1;
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: true };
  }
}

/** Deterministic PRNG so procedural textures look consistent across sessions */
function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Create salt-and-pepper speckled silver-grey felt/cork pinboard texture like the museum map */
function createSpeckledPinboardTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  const cImg = cctx.createImageData(size, size);
  const bImg = bctx.createImageData(size, size);
  const cd = cImg.data;
  const bd = bImg.data;
  const rand = createRng(4010);

  for (let i = 0; i < size * size; i++) {
    const r = rand();
    // Fine salt-and-pepper cork/felt fleck distribution
    let lum: number;
    if (r < 0.22) {
      lum = 92 + Math.floor(rand() * 38); // dark charcoal flecks
    } else if (r < 0.48) {
      lum = 152 + Math.floor(rand() * 30); // mid cool grey fibers
    } else if (r < 0.86) {
      lum = 186 + Math.floor(rand() * 28); // light silver-grey felt
    } else {
      lum = 222 + Math.floor(rand() * 24); // crisp light mineral flecks
    }
    const idx = i * 4;
    // Very slight cool-neutral cast
    cd[idx] = lum;
    cd[idx + 1] = Math.min(255, lum + 1);
    cd[idx + 2] = Math.min(255, lum + 2);
    cd[idx + 3] = 255;

    const bVal = Math.max(0, Math.min(255, Math.round((lum - 90) * 1.6)));
    bd[idx] = bVal;
    bd[idx + 1] = bVal;
    bd[idx + 2] = bVal;
    bd[idx + 3] = 255;
  }

  cctx.putImageData(cImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);

  // Add subtle cross-hatched pinboard fiber specks
  cctx.fillStyle = 'rgba(72, 76, 82, 0.22)';
  for (let i = 0; i < 1200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1 + rand() * 2.2;
    const h = 1 + rand() * 1.8;
    cctx.fillRect(x, y, w, h);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/** Subtle warm matte museum gallery wall plaster micro-texture */
function createGalleryWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = createRng(9912);

  ctx.fillStyle = '#F2F2EE';
  ctx.fillRect(0, 0, size, size);

  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < size * size; i++) {
    const delta = Math.round((rand() - 0.5) * 6);
    const idx = i * 4;
    d[idx] = Math.min(255, Math.max(0, 241 + delta));
    d[idx + 1] = Math.min(255, Math.max(0, 241 + delta));
    d[idx + 2] = Math.min(255, Math.max(0, 237 + delta));
    d[idx + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 5);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Helper to draw wrapped text neatly on a sticky note canvas */
function drawWrappedLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  lines.forEach((line, idx) => {
    let finalLine = line;
    if (idx === maxLines - 1 && words.length > 0) {
      while (finalLine.length > 3 && ctx.measureText(finalLine).width > maxWidth) {
        finalLine = `${finalLine.slice(0, -2)}…`;
      }
    }
    ctx.fillText(finalLine, x, y + idx * lineHeight);
  });

  return y + lines.length * lineHeight;
}

/** Generate a crisp 512x512 pastel Book Me sticky note CanvasTexture */
function createStickyNoteTexture(
  note: StickyNotePin,
  isSelected: boolean,
  isHovered: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const palette = STICKY_PALETTES[note.tone];

  // Base pastel paper fill
  ctx.fillStyle = palette.paperHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle top adhesive strip sheen
  const topGrad = ctx.createLinearGradient(0, 0, 0, 74);
  topGrad.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
  topGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, size, 74);

  // Subtle bottom curl shading
  const bottomGrad = ctx.createLinearGradient(0, size - 95, 0, size);
  bottomGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  bottomGrad.addColorStop(1, 'rgba(0, 0, 0, 0.08)');
  ctx.fillStyle = bottomGrad;
  ctx.fillRect(0, size - 95, size, 95);

  // Fine paper fiber speckles
  const rand = createRng(
    note.id.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7)
  );
  ctx.fillStyle = 'rgba(0, 0, 0, 0.025)';
  for (let i = 0; i < 420; i++) {
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  // Border highlight when selected/hovered
  ctx.strokeStyle = isSelected
    ? '#C82333'
    : isHovered
      ? 'rgba(200, 35, 51, 0.55)'
      : palette.borderHex;
  ctx.lineWidth = isSelected ? 14 : isHovered ? 8 : 3;
  ctx.strokeRect(
    ctx.lineWidth / 2,
    ctx.lineWidth / 2,
    size - ctx.lineWidth,
    size - ctx.lineWidth
  );

  // Subtle top string knot / tiny pinhole dot
  ctx.beginPath();
  ctx.arc(size / 2, 34, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#B81D2B';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(size / 2 - 2.5, 31.5, 3, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fill();

  // Status eyebrow line
  ctx.fillStyle = palette.mutedInkHex;
  ctx.font = '700 22px "Inter", system-ui, -apple-system, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText(palette.label.toUpperCase(), 38, 66);

  // Thin editorial divider rule like the museum note cards in the photo
  ctx.strokeStyle = 'rgba(24, 24, 27, 0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(38, 102);
  ctx.lineTo(size - 38, 102);
  ctx.stroke();

  // Bold City Name
  ctx.fillStyle = palette.inkHex;
  const cityText = note.shortCity;
  const cityFontSize = cityText.length > 11 ? 50 : 60;
  ctx.font = `900 ${cityFontSize}px "Inter", system-ui, -apple-system, sans-serif`;
  ctx.fillText(cityText, 38, 118, size - 76);

  // Country subtitle
  ctx.fillStyle = palette.mutedInkHex;
  ctx.font = '600 25px "Inter", system-ui, -apple-system, sans-serif';
  ctx.fillText(note.country, 38, 192, size - 76);

  // Book Me Service / Headline
  ctx.fillStyle = palette.inkHex;
  ctx.font = '800 32px "Inter", system-ui, -apple-system, sans-serif';
  const afterServiceY = drawWrappedLines(
    ctx,
    note.serviceTag,
    38,
    244,
    size - 76,
    40,
    2
  );

  // Short handwritten-feel detail snippet
  ctx.fillStyle = palette.mutedInkHex;
  ctx.font = '500 24px "Inter", system-ui, -apple-system, sans-serif';
  drawWrappedLines(ctx, note.headline, 38, Math.max(afterServiceY + 10, 314), size - 76, 32, 2);

  // Bottom footer bar: Date / Status on left + tiny gallery grid stamp on bottom-right (matching photo)
  ctx.strokeStyle = 'rgba(24, 24, 27, 0.15)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(38, 418);
  ctx.lineTo(size - 38, 418);
  ctx.stroke();

  ctx.fillStyle = palette.inkHex;
  ctx.font = '800 25px "Inter", system-ui, -apple-system, sans-serif';
  ctx.fillText(note.dateLabel, 38, 438, size - 135);

  // Tiny 3x3 museum stamp mark on bottom right corner
  const stampX = size - 74;
  const stampY = 434;
  ctx.fillStyle = 'rgba(24, 24, 27, 0.52)';
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      if ((row + col) % 2 === 0 || row === 2) {
        ctx.fillRect(stampX + col * 11, stampY + row * 11, 8, 8);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Build a gently curled 3D sticky note plane whose bottom peels off the gallery wall */
function createCurvedStickyGeometry(width = 1.56, height = 1.56): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 6, 10);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // t = 0 at top adhesive edge (flat on wall), t = 1 at bottom free edge (peeled gently forward)
    const t = Math.max(0, Math.min(1, (height * 0.5 - y) / height));
    const nx = x / (width * 0.5);
    const curl = Math.pow(t, 2.2) * 0.14 + Math.pow(t, 3) * (nx * 0.025 + Math.abs(nx) * 0.02);
    pos.setZ(i, curl);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Normalize front-face UVs on ExtrudeGeometry in world units so speckled texture tiles uniformly */
function applyWorldSpaceFrontUVs(geometry: THREE.ExtrudeGeometry, tileSize = 1.85) {
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  if (!pos || !uv) return;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, x / tileSize, y / tileSize);
  }
  uv.needsUpdate = true;
}

interface DynamicNoteHandle {
  note: StickyNotePin;
  noteMesh: THREE.Mesh;
  noteMat: THREE.MeshStandardMaterial;
  noteTex: THREE.CanvasTexture;
  baseZ: number;
  baseTiltRad: number;
  stringMesh: THREE.Mesh;
  stringMat: THREE.MeshStandardMaterial;
  pinGroup: THREE.Group;
  pinHeadMat: THREE.MeshPhysicalMaterial;
  pinHitMesh: THREE.Mesh;
}

/** Subtle tiny pinned paper micro-tags stuck directly onto continents (dense gallery installation texture) */
const MICRO_CONTINENT_TAGS: Array<{ lon: number; lat: number; color: string; rot: number }> = [
  { lon: -102, lat: 41, color: '#F394A7', rot: -0.22 },
  { lon: -94, lat: 37, color: '#F9B478', rot: 0.18 },
  { lon: -81, lat: 38, color: '#81B9E4', rot: -0.15 },
  { lon: -112, lat: 44, color: '#CBE3BE', rot: 0.25 },
  { lon: -70, lat: -14, color: '#F3E99A', rot: -0.19 },
  { lon: -56, lat: -22, color: '#F394A7', rot: 0.14 },
  { lon: 5, lat: 50, color: '#F9B478', rot: -0.28 },
  { lon: 11, lat: 47, color: '#F394A7', rot: 0.2 },
  { lon: 17, lat: 52, color: '#CBE3BE', rot: -0.12 },
  { lon: 22, lat: 44, color: '#F3E99A', rot: 0.24 },
  { lon: -3, lat: 41, color: '#81B9E4', rot: -0.16 },
  { lon: 25, lat: 18, color: '#F394A7', rot: 0.15 },
  { lon: 19, lat: -4, color: '#CBE3BE', rot: -0.21 },
  { lon: 48, lat: 32, color: '#F9B478', rot: 0.19 },
  { lon: 78, lat: 24, color: '#F3E99A', rot: -0.18 },
  { lon: 104, lat: 30, color: '#F394A7', rot: 0.22 },
  { lon: 115, lat: 34, color: '#81B9E4', rot: -0.14 },
  { lon: 103, lat: 14, color: '#F9B478', rot: 0.2 },
  { lon: 134, lat: -24, color: '#F394A7', rot: -0.23 },
];

export function mountWorldMap3DScene(
  container: HTMLDivElement,
  options: WorldMap3DOptions
): WorldMap3DController | null {
  const { supported, isSoftwareGl } = detectSoftwareWebGL();
  if (!supported) return null;

  let disposed = false;
  let rafId = 0;
  let timerId = 0;
  let renderQueued = false;
  let isAnimating = false;
  let lastFrameTime = performance.now();

  const width = Math.max(320, container.clientWidth || 640);
  const height = Math.max(320, container.clientHeight || 460);

  // Renderer
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.touchAction = 'none';
  container.appendChild(renderer.domElement);

  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
  const afterDraw = createAfterDraw(
    renderer.getContext(),
    () => disposed,
    (id) => {
      timerId = id;
    }
  );

  // Scene + Warm Museum Gallery Atmosphere
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#E8E8E4');
  scene.fog = new THREE.Fog('#E8E8E4', 34, 72);

  // Studio IBL via RoomEnvironment
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  // Camera (opens at the iconic angled 3D gallery perspective matching the reference photo)
  const camera = new THREE.PerspectiveCamera(40, width / height, 0.2, 120);
  camera.position.set(...CAMERA_PRESETS.gallery.pos);

  // OrbitControls bounded nicely in front of the gallery wall
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...CAMERA_PRESETS.gallery.target);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.08;
  controls.enablePan = true;
  controls.screenSpacePanning = true;
  controls.minDistance = 5.4;
  controls.maxDistance = 28;
  controls.minAzimuthAngle = -Math.PI * 0.38;
  controls.maxAzimuthAngle = Math.PI * 0.38;
  controls.minPolarAngle = Math.PI * 0.24;
  controls.maxPolarAngle = Math.PI * 0.74;
  controls.rotateSpeed = 0.72;
  controls.zoomSpeed = 0.85;
  controls.panSpeed = 0.75;
  controls.update();

  let cameraGoal: CameraGoal | null = null;
  let hoveredNoteId: string | null = null;
  let currentSelectedId: string | null = options.selectedId;

  // 3-Point Museum Gallery Track Lighting Rig
  const hemiLight = new THREE.HemisphereLight('#F9FBFF', '#D6D2C9', 0.82);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#FFFBF3', 1.55);
  keyLight.position.set(-7.5, 11.5, 13.5);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -16.5;
    keyLight.shadow.camera.right = 16.5;
    keyLight.shadow.camera.top = 10;
    keyLight.shadow.camera.bottom = -10;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 36;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
    keyLight.shadow.radius = 3.2;
  }
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight('#EEF4FF', 0.45);
  fillLight.position.set(12, 3.5, 10);
  scene.add(fillLight);

  // Track static resources for clean unmount disposal
  const staticGeos: THREE.BufferGeometry[] = [];
  const staticMats: THREE.Material[] = [];
  const staticTexs: THREE.Texture[] = [];

  // 1. Matte White Gallery Wall + Baseboard Molding + Subtle Gallery Floor
  const wallTex = createGalleryWallTexture(maxAnisotropy);
  staticTexs.push(wallTex);

  const wallGeo = new THREE.PlaneGeometry(54, 28);
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    color: '#F5F5F1',
    roughness: 0.94,
    metalness: 0.0,
  });
  const wallMesh = new THREE.Mesh(wallGeo, wallMat);
  wallMesh.position.set(0, 1.0, 0);
  wallMesh.receiveShadow = true;
  scene.add(wallMesh);
  staticGeos.push(wallGeo);
  staticMats.push(wallMat);

  // Gallery baseboard molding along bottom of wall (visible when tilting down like the photo)
  const baseboardGeo = new THREE.BoxGeometry(54, 0.72, 0.14);
  const baseboardMat = new THREE.MeshStandardMaterial({
    color: '#EAEAE5',
    roughness: 0.85,
    metalness: 0.02,
  });
  const baseboardMesh = new THREE.Mesh(baseboardGeo, baseboardMat);
  baseboardMesh.position.set(0, -7.25, 0.07);
  baseboardMesh.receiveShadow = true;
  scene.add(baseboardMesh);
  staticGeos.push(baseboardGeo);
  staticMats.push(baseboardMat);

  const floorGeo = new THREE.PlaneGeometry(54, 28);
  const floorMat = new THREE.MeshStandardMaterial({
    color: '#DFDFDA',
    roughness: 0.62,
    metalness: 0.04,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(0, -7.6, 14);
  floorMesh.receiveShadow = true;
  scene.add(floorMesh);
  staticGeos.push(floorGeo);
  staticMats.push(floorMat);

  // 2. Sculpted Raised 3D Extruded Continents (speckled grey pinboard front + crisp white foam sides)
  const { map: pinboardMap, bumpMap: pinboardBump } = createSpeckledPinboardTextures(maxAnisotropy);
  staticTexs.push(pinboardMap, pinboardBump);

  const continentFrontMat = new THREE.MeshStandardMaterial({
    map: pinboardMap,
    bumpMap: pinboardBump,
    bumpScale: 0.028,
    roughness: 0.92,
    metalness: 0.0,
  });
  const continentSideMat = new THREE.MeshStandardMaterial({
    color: '#F7F7F4',
    roughness: 0.86,
    metalness: 0.0,
  });
  staticMats.push(continentFrontMat, continentSideMat);

  const continentsGroup = new THREE.Group();
  CONTINENT_POLYGONS.forEach((poly) => {
    const shape = new THREE.Shape();
    poly.ring.forEach(([lon, lat], idx) => {
      const { x, y } = lonLatToWallXY(lon, lat);
      if (idx === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
    shape.closePath();

    const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
      depth: CONTINENT_DEPTH,
      bevelEnabled: true,
      bevelThickness: 0.032,
      bevelSize: 0.026,
      bevelSegments: 2,
      curveSegments: 4,
    });
    applyWorldSpaceFrontUVs(extrudeGeo, 1.9);
    const mesh = new THREE.Mesh(extrudeGeo, [continentFrontMat, continentSideMat]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    continentsGroup.add(mesh);
    staticGeos.push(extrudeGeo);
  });
  scene.add(continentsGroup);

  // 3. Shared Pushpin & Micro-Tag Geometries
  const needleGeo = new THREE.CylinderGeometry(0.014, 0.008, 0.14, 8);
  needleGeo.rotateX(Math.PI / 2);
  const stemGeo = new THREE.CylinderGeometry(0.032, 0.052, 0.13, 12);
  stemGeo.rotateX(Math.PI / 2);
  const capGeo = new THREE.SphereGeometry(0.072, 16, 12);
  const pinHitGeo = new THREE.SphereGeometry(0.32, 10, 10);
  const stickyGeo = createCurvedStickyGeometry(1.56, 1.56);
  const microTagGeo = new THREE.PlaneGeometry(0.28, 0.42);
  const microPinGeo = new THREE.SphereGeometry(0.034, 8, 8);

  const steelMat = new THREE.MeshStandardMaterial({
    color: '#D4D8DF',
    metalness: 0.9,
    roughness: 0.22,
  });
  const microPinMat = new THREE.MeshStandardMaterial({
    color: '#C82333',
    roughness: 0.35,
    metalness: 0.05,
  });
  const hitInvisibleMat = new THREE.MeshBasicMaterial({
    visible: false,
  });

  staticGeos.push(needleGeo, stemGeo, capGeo, pinHitGeo, stickyGeo, microTagGeo, microPinGeo);
  staticMats.push(steelMat, microPinMat, hitInvisibleMat);

  // Subtle decorative pinned micro-tags right on continent faces (mirrors dense gallery feel in photo)
  const microGroup = new THREE.Group();
  MICRO_CONTINENT_TAGS.forEach((tag) => {
    const { x, y } = lonLatToWallXY(tag.lon, tag.lat);
    const mat = new THREE.MeshStandardMaterial({
      color: tag.color,
      roughness: 0.88,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    staticMats.push(mat);

    const tagMesh = new THREE.Mesh(microTagGeo, mat);
    tagMesh.position.set(x + 0.08, y - 0.12, CONTINENT_FRONT_Z + 0.035);
    tagMesh.rotation.z = tag.rot;
    tagMesh.rotation.x = -0.14;
    tagMesh.castShadow = true;
    microGroup.add(tagMesh);

    const pinDot = new THREE.Mesh(microPinGeo, microPinMat);
    pinDot.position.set(x, y, CONTINENT_FRONT_Z + 0.05);
    microGroup.add(pinDot);
  });
  scene.add(microGroup);

  // 4. Dynamic Group for Sticky Notes, 3D Red Pushpins & Taut Red Threads
  const dynamicGroup = new THREE.Group();
  scene.add(dynamicGroup);

  let noteHandles: DynamicNoteHandle[] = [];
  let interactiveMeshes: THREE.Object3D[] = [];

  const clearDynamicNotes = () => {
    noteHandles.forEach((h) => {
      h.noteTex.dispose();
      h.noteMat.dispose();
      h.stringMesh.geometry.dispose();
      h.stringMat.dispose();
      h.pinHeadMat.dispose();
    });
    noteHandles = [];
    interactiveMeshes = [];
    while (dynamicGroup.children.length > 0) {
      dynamicGroup.remove(dynamicGroup.children[0]);
    }
  };

  const applyHighlightStyles = () => {
    noteHandles.forEach((h) => {
      const isSelected = h.note.id === currentSelectedId;
      const isHovered = h.note.id === hoveredNoteId;
      const emphasized = isSelected || isHovered;

      // Refresh sticky texture border when selection/hover changes
      const prevHighlight = h.noteMesh.userData.highlightState as string | undefined;
      const nextHighlight = isSelected ? 'selected' : isHovered ? 'hovered' : 'idle';
      if (prevHighlight !== nextHighlight) {
        const oldTex = h.noteTex;
        const nextTex = createStickyNoteTexture(h.note, isSelected, isHovered, maxAnisotropy);
        h.noteTex = nextTex;
        h.noteMat.map = nextTex;
        h.noteMat.needsUpdate = true;
        oldTex.dispose();
        h.noteMesh.userData.highlightState = nextHighlight;
      }

      // Gently pop emphasized sticky note off the wall & straighten tilt slightly
      h.noteMesh.position.z = emphasized ? h.baseZ + 0.14 : h.baseZ;
      h.noteMesh.rotation.z = emphasized ? h.baseTiltRad * 0.25 : h.baseTiltRad;
      const scale = isSelected ? 1.09 : isHovered ? 1.045 : 1.0;
      h.noteMesh.scale.set(scale, scale, 1);

      // Brighten crimson thread & pushpin head on focus
      h.stringMat.color.set(isSelected ? '#E11D48' : isHovered ? '#DC2626' : '#B91C2C');
      h.stringMat.emissive.set(isSelected ? '#68081B' : isHovered ? '#450A14' : '#000000');
      h.stringMat.emissiveIntensity = isSelected ? 0.55 : isHovered ? 0.35 : 0;

      h.pinHeadMat.color.set(isSelected ? '#EF233C' : '#C81E2E');
      const pinScale = isSelected ? 1.24 : isHovered ? 1.14 : 1.0;
      h.pinGroup.scale.setScalar(pinScale);
    });
  };

  const rebuildNotes = (notes: StickyNotePin[], selectedId: string | null) => {
    clearDynamicNotes();
    currentSelectedId = selectedId;

    notes.forEach((note, idx) => {
      const { x: pinX, y: pinY } = lonLatToWallXY(note.lon, note.lat);
      const isSelected = note.id === selectedId;
      const isHovered = note.id === hoveredNoteId;

      // A. Composite 3-Part Red Pushpin stuck into the raised continent face
      const pinGroup = new THREE.Group();
      pinGroup.position.set(pinX, pinY, CONTINENT_FRONT_Z);

      const pinHeadMat = new THREE.MeshPhysicalMaterial({
        color: isSelected ? '#EF233C' : '#C81E2E',
        roughness: 0.24,
        metalness: 0.04,
        clearcoat: 0.7,
        clearcoatRoughness: 0.18,
      });

      const needle = new THREE.Mesh(needleGeo, steelMat);
      needle.position.z = 0.04;
      const stem = new THREE.Mesh(stemGeo, pinHeadMat);
      stem.position.z = 0.12;
      stem.castShadow = true;
      const cap = new THREE.Mesh(capGeo, pinHeadMat);
      cap.position.z = 0.2;
      cap.scale.set(1, 1, 0.82);
      cap.castShadow = true;

      const pinHitMesh = new THREE.Mesh(pinHitGeo, hitInvisibleMat);
      pinHitMesh.position.z = 0.15;
      pinHitMesh.userData.noteId = note.id;

      pinGroup.add(needle, stem, cap, pinHitMesh);
      dynamicGroup.add(pinGroup);

      // B. Curved 3D Pastel Sticky Note mounted on the white gallery wall
      const baseZ = 0.028 + (idx % 5) * 0.004;
      const baseTiltRad = THREE.MathUtils.degToRad(note.tiltDeg);
      const noteTex = createStickyNoteTexture(note, isSelected, isHovered, maxAnisotropy);
      const noteMat = new THREE.MeshStandardMaterial({
        map: noteTex,
        roughness: 0.86,
        metalness: 0.0,
        side: THREE.DoubleSide,
      });
      const noteMesh = new THREE.Mesh(stickyGeo, noteMat);
      noteMesh.position.set(note.wallX, note.wallY, baseZ);
      noteMesh.rotation.z = baseTiltRad;
      noteMesh.castShadow = true;
      noteMesh.receiveShadow = true;
      noteMesh.userData.noteId = note.id;
      noteMesh.userData.highlightState = isSelected ? 'selected' : isHovered ? 'hovered' : 'idle';
      dynamicGroup.add(noteMesh);

      // C. Taut 3D Crimson Thread linking pushpin shaft -> sticky note top anchor
      const startPt = new THREE.Vector3(pinX, pinY, CONTINENT_FRONT_Z + 0.13);
      const endPt = new THREE.Vector3(note.wallX, note.wallY + 0.67, baseZ + 0.02);
      const dist = startPt.distanceTo(endPt);
      const midPt = new THREE.Vector3()
        .addVectors(startPt, endPt)
        .multiplyScalar(0.5);
      // Slight physical thread sag downward + arc gently clear of continent edge
      midPt.y -= Math.min(0.42, dist * 0.055);
      midPt.z = Math.max(midPt.z, CONTINENT_FRONT_Z * 0.62);

      const curve = new THREE.QuadraticBezierCurve3(startPt, midPt, endPt);
      const tubeGeo = new THREE.TubeGeometry(curve, 18, 0.0135, 6, false);
      const stringMat = new THREE.MeshStandardMaterial({
        color: '#B91C2C',
        roughness: 0.55,
        metalness: 0.05,
      });
      const stringMesh = new THREE.Mesh(tubeGeo, stringMat);
      stringMesh.castShadow = !isSoftwareGl;
      dynamicGroup.add(stringMesh);

      noteHandles.push({
        note,
        noteMesh,
        noteMat,
        noteTex,
        baseZ,
        baseTiltRad,
        stringMesh,
        stringMat,
        pinGroup,
        pinHeadMat,
        pinHitMesh,
      });
      interactiveMeshes.push(noteMesh, pinHitMesh);
    });

    applyHighlightStyles();
  };

  // Coalesced On-Demand Render Loop (respects software WebGL pacing)
  const renderFrame = (now: number) => {
    if (disposed) return;
    renderQueued = false;

    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    let needsMore = false;

    if (cameraGoal) {
      const lambda = 7.5;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, cameraGoal.position.x, lambda, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, cameraGoal.position.y, lambda, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, cameraGoal.position.z, lambda, dt);

      controls.target.x = THREE.MathUtils.damp(controls.target.x, cameraGoal.target.x, lambda, dt);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, cameraGoal.target.y, lambda, dt);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, cameraGoal.target.z, lambda, dt);

      if (
        camera.position.distanceTo(cameraGoal.position) < 0.02 &&
        controls.target.distanceTo(cameraGoal.target) < 0.02
      ) {
        camera.position.copy(cameraGoal.position);
        controls.target.copy(cameraGoal.target);
        cameraGoal = null;
      } else {
        needsMore = true;
      }
    }

    const dampingChanged = controls.update();
    if (dampingChanged) {
      needsMore = true;
    }

    renderer.render(scene, camera);

    if (needsMore) {
      isAnimating = true;
      if (isSoftwareGl) {
        afterDraw(() => requestRender());
      } else {
        requestRender();
      }
    } else {
      isAnimating = false;
    }
  };

  const requestRender = () => {
    if (disposed || renderQueued) return;
    renderQueued = true;
    rafId = window.requestAnimationFrame(renderFrame);
  };

  // Cancel any scripted camera transition immediately when the user grabs controls
  const onControlStart = () => {
    cameraGoal = null;
  };
  const onControlChange = () => {
    requestRender();
  };
  controls.addEventListener('start', onControlStart);
  controls.addEventListener('change', onControlChange);

  // Pointer Picking & Hover Raycasting (only tests sticky notes & pushpin proxies)
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  let downX = 0;
  let downY = 0;
  let lastMoveCheck = 0;

  const pickNoteId = (clientX: number, clientY: number): string | null => {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(interactiveMeshes, false);
    if (hits.length === 0) return null;
    return (hits[0].object.userData.noteId as string | undefined) || null;
  };

  const onPointerDown = (e: PointerEvent) => {
    downX = e.clientX;
    downY = e.clientY;
  };

  const onPointerMove = (e: PointerEvent) => {
    const now = performance.now();
    if (now - lastMoveCheck < 36) return;
    lastMoveCheck = now;
    if (e.buttons !== 0) return;

    const hitId = pickNoteId(e.clientX, e.clientY);
    if (hitId !== hoveredNoteId) {
      hoveredNoteId = hitId;
      renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
      applyHighlightStyles();
      options.onHoverNote?.(hitId);
      requestRender();
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
    if (dist > 6) return; // User orbited/panned, not a tap/click
    const hitId = pickNoteId(e.clientX, e.clientY);
    if (hitId) {
      options.onSelectNote(hitId);
    }
  };

  const onPointerLeave = () => {
    if (hoveredNoteId !== null) {
      hoveredNoteId = null;
      renderer.domElement.style.cursor = 'grab';
      applyHighlightStyles();
      options.onHoverNote?.(null);
      requestRender();
    }
  };

  renderer.domElement.style.cursor = 'grab';
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('pointerleave', onPointerLeave);

  // Responsive ResizeObserver
  const resizeObserver = new ResizeObserver((entries) => {
    if (disposed) return;
    const entry = entries[0];
    if (!entry) return;
    const w = Math.max(280, Math.floor(entry.contentRect.width));
    const h = Math.max(280, Math.floor(entry.contentRect.height));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    requestRender();
  });
  resizeObserver.observe(container);

  // Initial population & first frame
  rebuildNotes(options.notes, options.selectedId);
  requestRender();

  const moveCameraTo = (pos: THREE.Vector3, target: THREE.Vector3) => {
    if (isSoftwareGl) {
      cameraGoal = null;
      camera.position.copy(pos);
      controls.target.copy(target);
      controls.update();
      requestRender();
      return;
    }
    cameraGoal = { position: pos, target };
    if (!isAnimating) {
      lastFrameTime = performance.now();
    }
    requestRender();
  };

  return {
    syncNotes(notes, selectedId) {
      if (disposed) return;
      rebuildNotes(notes, selectedId);
      requestRender();
    },
    setSelectedId(selectedId) {
      if (disposed) return;
      currentSelectedId = selectedId;
      applyHighlightStyles();
      requestRender();
    },
    setCameraPreset(presetId) {
      if (disposed) return;
      const preset = CAMERA_PRESETS[presetId] || CAMERA_PRESETS.gallery;
      moveCameraTo(new THREE.Vector3(...preset.pos), new THREE.Vector3(...preset.target));
    },
    focusNote(note) {
      if (disposed) return;
      const { x: pinX, y: pinY } = lonLatToWallXY(note.lon, note.lat);
      // Frame midpoint between continent pushpin and its pastel sticky note with gentle gallery angle
      const midX = pinX * 0.45 + note.wallX * 0.55;
      const midY = pinY * 0.45 + note.wallY * 0.55;
      const target = new THREE.Vector3(midX, midY, 0.25);
      const offsetX = midX < 0 ? -1.45 : 1.45;
      const pos = new THREE.Vector3(midX + offsetX, midY + 0.55, 7.6);
      moveCameraTo(pos, target);
    },
    zoomBy(factor) {
      if (disposed) return;
      cameraGoal = null;
      const offset = new THREE.Vector3().subVectors(camera.position, controls.target);
      const nextDist = THREE.MathUtils.clamp(
        offset.length() * factor,
        controls.minDistance,
        controls.maxDistance
      );
      offset.setLength(nextDist);
      const nextPos = new THREE.Vector3().addVectors(controls.target, offset);
      moveCameraTo(nextPos, controls.target.clone());
    },
    dispose() {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (timerId) window.clearTimeout(timerId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();

      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);

      clearDynamicNotes();
      staticGeos.forEach((g) => g.dispose());
      staticMats.forEach((m) => m.dispose());
      staticTexs.forEach((t) => t.dispose());
      envTex.dispose();

      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
