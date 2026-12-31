import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  build3DWardrobeItem,
  disposeObject3D,
  has3DWardrobeModel,
  ITEM_3D_ANATOMY,
} from './itemModels3D';
import { blenderPiecesReady, preloadBlenderPieces } from './blenderPieces';
import { isMobileOrLowMemDevice, releaseCanvas } from '../utils/mobilePerf';
import { createSafeWebGLRenderer } from '../../utils/safeWebGL';

/**
 * Shared singleton offscreen Three.js Studio Renderer that snapshots each of the
 * 26 real 3D PBR wardrobe models into crisp transparent PNG data URLs.
 * Auto-disposes its WebGL context after a brief idle period so mobile browsers
 * never hit simultaneous WebGL context limits or waste GPU RAM.
 */

const thumbnailCache = new Map<string, string>();
const proceduralThumbCache = new Map<string, string>();

let sharedRenderer: THREE.WebGLRenderer | null = null;
let sharedScene: THREE.Scene | null = null;
let sharedCamera: THREE.PerspectiveCamera | null = null;
let sharedEnvTarget: THREE.WebGLRenderTarget | null = null;
let idleDisposeTimer: number | null = null;

function disposeStudioRenderer(): void {
  if (idleDisposeTimer !== null) {
    window.clearTimeout(idleDisposeTimer);
    idleDisposeTimer = null;
  }
  if (sharedEnvTarget) {
    sharedEnvTarget.dispose();
    sharedEnvTarget = null;
  }
  if (sharedRenderer) {
    const domEl = sharedRenderer.domElement;
    sharedRenderer.dispose();
    releaseCanvas(domEl);
    sharedRenderer = null;
  }
  sharedScene = null;
  sharedCamera = null;
}

function scheduleIdleDispose(): void {
  if (typeof window === 'undefined') return;
  if (idleDisposeTimer !== null) {
    window.clearTimeout(idleDisposeTimer);
  }
  idleDisposeTimer = window.setTimeout(
    disposeStudioRenderer,
    isMobileOrLowMemDevice() ? 2200 : 6000
  );
}

function ensureStudioRenderer(): {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
} | null {
  if (sharedRenderer && sharedScene && sharedCamera) {
    const glCtx = sharedRenderer.getContext();
    if (glCtx && !glCtx.isContextLost()) {
      return { renderer: sharedRenderer, scene: sharedScene, camera: sharedCamera };
    }
    disposeStudioRenderer();
  }

  try {
    const isMobile = isMobileOrLowMemDevice();
    const thumbSize = isMobile ? 160 : 256;
    const renderer = createSafeWebGLRenderer({
      antialias: !isMobile,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'low-power',
    });
    if (!renderer) return null;
    renderer.setSize(thumbSize, thumbSize);
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();

    // Procedural RoomEnvironment IBL so gold, chrome & diamonds gleam
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    const envTarget = pmrem.fromScene(envScene, 0.04);
    envScene.dispose();
    scene.environment = envTarget.texture;
    pmrem.dispose();

    // Warm key + Cool sky/ground hemisphere + bright rim light
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x94a3b8, 0.9);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff5e4, 2.2);
    key.position.set(3.5, 4.5, 5);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x7dd3fc, 1.4);
    rim.position.set(-4, 2.5, -3.5);
    scene.add(rim);

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);

    sharedRenderer = renderer;
    sharedScene = scene;
    sharedCamera = camera;
    sharedEnvTarget = envTarget;
    return { renderer, scene, camera };
  } catch {
    return null;
  }
}

/**
 * Returns a cached crisp transparent 3D PBR studio render data URL for any wardrobe item.
 * On mobile/low-memory devices, returns null so ItemArtwork renders instant crisp vector
 * illustrations without exhausting mobile WebGL context limits or producing blank canvases.
 */
export function get3DItemThumbnail(itemId: string): string | null {
  if (isMobileOrLowMemDevice()) return null;
  if (!has3DWardrobeModel(itemId)) return null;

  const blenderReady = blenderPiecesReady();
  const cached = thumbnailCache.get(itemId);
  if (cached) return cached;
  if (!blenderReady) {
    const procCached = proceduralThumbCache.get(itemId);
    if (procCached) return procCached;
    void preloadBlenderPieces();
  }

  const studio = ensureStudioRenderer();
  if (!studio) return null;

  const { renderer, scene, camera } = studio;
  try {
    if (renderer.getContext().isContextLost()) {
      disposeStudioRenderer();
      return null;
    }

    const anatomy = ITEM_3D_ANATOMY[itemId] ?? {
      depthOffset: 0.2,
      stageScale: 0.9,
      thumbDistance: 2.5,
      thumbRotation: [0.16, -0.34, 0] as [number, number, number],
    };

    const model = build3DWardrobeItem(itemId);
    model.rotation.set(
      anatomy.thumbRotation[0],
      anatomy.thumbRotation[1],
      anatomy.thumbRotation[2]
    );

    // Auto-center & normalize bounding sphere so every 3D asset fills the thumbnail harmoniously
    const box = new THREE.Box3().setFromObject(model);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const normScale = 1.18 / maxDim;
    model.scale.setScalar(normScale);
    model.position.set(-center.x * normScale, -center.y * normScale, -center.z * normScale);

    scene.add(model);
    camera.position.set(0, 0.12, anatomy.thumbDistance);
    camera.lookAt(0, 0, 0);

    renderer.render(scene, camera);
    const lostAfterRender = renderer.getContext().isContextLost();
    const dataUrl = lostAfterRender ? '' : renderer.domElement.toDataURL('image/png');

    scene.remove(model);
    disposeObject3D(model);

    if (!dataUrl || lostAfterRender) {
      disposeStudioRenderer();
      return null;
    }

    if (blenderReady) {
      thumbnailCache.set(itemId, dataUrl);
      proceduralThumbCache.delete(itemId);
    } else {
      proceduralThumbCache.set(itemId, dataUrl);
    }
    scheduleIdleDispose();
    return dataUrl;
  } catch {
    disposeStudioRenderer();
    return null;
  }
}
