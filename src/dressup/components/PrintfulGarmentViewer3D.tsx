/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RotateCcw, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';
import type { WardrobeItem } from '../types/wardrobe';
import { getMerchProxyPhotoUrl, getProductPhotoUrl } from '../data/productArt';
import {
  getCachedMerchBackCutout,
  getCachedMerchCutout,
  getMerchBackCutout,
  getMerchCutout,
} from '../utils/merchCutouts';
import { createAfterDraw } from '../../utils/glFrameSync';
import { isMobileOrLowMemDevice } from '../utils/mobilePerf';
import { createSafeWebGLRenderer } from '../../utils/safeWebGL';

interface PrintfulGarmentViewer3DProps {
  item: WardrobeItem;
  backPhotoUrl?: string;
  onTickSound?: () => void;
}

type AnglePreset = {
  id: string;
  label: string;
  yaw: number;
  pitch: number;
};

const ANGLE_PRESETS: AnglePreset[] = [
  { id: 'front', label: 'Front', yaw: 0, pitch: 0.04 },
  { id: 'three-quarter', label: '3/4', yaw: Math.PI * 0.24, pitch: 0.07 },
  { id: 'side', label: 'Side', yaw: Math.PI * 0.5, pitch: 0.05 },
  { id: 'back', label: 'Back', yaw: Math.PI, pitch: 0.04 },
];

function loadHtmlImage(src: string, crossOrigin?: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = crossOrigin;
    img.decoding = 'async';
    img.onload = () => resolve(img.naturalWidth > 0 ? img : null);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function isSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|Software|Mesa|Microsoft Basic/i.test(renderer);
  } catch {
    return false;
  }
}

/**
 * Generates front and realistic woven-back canvas textures from the transparent
 * Printful cutout image so rotating 360° reveals a convincing cloth reverse side.
 */
function buildGarmentTextures(
  img: HTMLImageElement,
  _item: WardrobeItem,
  backImg?: HTMLImageElement | null
): {
  frontTexture: THREE.CanvasTexture;
  backTexture: THREE.CanvasTexture;
  aspect: number;
} {
  const maxDim = 1024;
  const srcW = Math.max(1, img.naturalWidth);
  const srcH = Math.max(1, img.naturalHeight);
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const w = Math.max(128, Math.round(srcW * scale));
  const h = Math.max(128, Math.round(srcH * scale));

  // Front canvas
  const frontCanvas = document.createElement('canvas');
  frontCanvas.width = w;
  frontCanvas.height = h;
  const fCtx = frontCanvas.getContext('2d');
  if (fCtx) {
    fCtx.clearRect(0, 0, w, h);
    fCtx.drawImage(img, 0, 0, w, h);
  }

  // Back canvas: use the real Shopify back mockup photo when available!
  const backCanvas = document.createElement('canvas');
  backCanvas.width = w;
  backCanvas.height = h;
  const bCtx = backCanvas.getContext('2d');
  if (bCtx) {
    bCtx.clearRect(0, 0, w, h);
    if (backImg && backImg.naturalWidth > 0 && backImg.naturalHeight > 0) {
      // Fit real Shopify back photo centered cleanly onto the matching plane dimensions
      const bScale = Math.min(w / backImg.naturalWidth, h / backImg.naturalHeight);
      const dw = backImg.naturalWidth * bScale;
      const dh = backImg.naturalHeight * bScale;
      bCtx.drawImage(backImg, (w - dw) / 2, (h - dh) / 2, dw, dh);
    } else {
      // Fallback when product only has a front view (e.g. bandana): soft woven reverse echo
      let avgR = 46;
      let avgG = 148;
      let avgB = 152;
      if (fCtx) {
        try {
          const sample = fCtx.getImageData(0, 0, w, h).data;
          let rSum = 0;
          let gSum = 0;
          let bSum = 0;
          let count = 0;
          const step = Math.max(4, Math.floor((w * h) / 4000)) * 4;
          for (let i = 0; i < sample.length; i += step) {
            if (sample[i + 3] > 210) {
              rSum += sample[i];
              gSum += sample[i + 1];
              bSum += sample[i + 2];
              count++;
            }
          }
          if (count > 20) {
            avgR = Math.round(rSum / count);
            avgG = Math.round(gSum / count);
            avgB = Math.round(bSum / count);
          }
        } catch {
          // Fallback to default tint if canvas is tainted
        }
      }

      bCtx.save();
      bCtx.translate(w, 0);
      bCtx.scale(-1, 1);
      bCtx.drawImage(img, 0, 0, w, h);
      bCtx.restore();

      bCtx.save();
      bCtx.globalCompositeOperation = 'source-atop';
      bCtx.fillStyle = `rgba(${Math.max(14, avgR - 14)}, ${Math.max(14, avgG - 14)}, ${Math.max(14, avgB - 14)}, 0.42)`;
      bCtx.fillRect(0, 0, w, h);

      const drapeGrad = bCtx.createLinearGradient(0, 0, w, 0);
      drapeGrad.addColorStop(0, 'rgba(6, 20, 60, 0.20)');
      drapeGrad.addColorStop(0.24, 'rgba(255, 255, 255, 0.06)');
      drapeGrad.addColorStop(0.5, 'rgba(6, 20, 60, 0.08)');
      drapeGrad.addColorStop(0.76, 'rgba(255, 255, 255, 0.05)');
      drapeGrad.addColorStop(1, 'rgba(6, 20, 60, 0.22)');
      bCtx.fillStyle = drapeGrad;
      bCtx.fillRect(0, 0, w, h);
      bCtx.restore();
    }
  }

  const frontTexture = new THREE.CanvasTexture(frontCanvas);
  frontTexture.colorSpace = THREE.SRGBColorSpace;
  frontTexture.needsUpdate = true;

  const backTexture = new THREE.CanvasTexture(backCanvas);
  backTexture.colorSpace = THREE.SRGBColorSpace;
  backTexture.needsUpdate = true;

  return { frontTexture, backTexture, aspect: w / h };
}

/**
 * Creates a subtly sculpted 3D cloth plane (soft cylindrical chest/body curvature
 * + gentle natural hanging pleats) and returns its rest vertex positions for live
 * inertial cloth sway as the user spins the garment.
 */
function createSculptedClothGeometry(
  width: number,
  height: number,
  depthSign: number,
  zOffset: number
): { geometry: THREE.PlaneGeometry; basePositions: Float32Array } {
  const safeW = Number.isFinite(width) && width > 0.01 ? width : 1.5;
  const safeH = Number.isFinite(height) && height > 0.01 ? height : 1.8;
  const segX = 24;
  const segY = 28;
  const geom = new THREE.PlaneGeometry(safeW, safeH, segX, segY);
  const pos = geom.attributes.position;
  const base = new Float32Array(pos.array.length);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // Clamp normalized coords because Float32 vertex positions can slightly exceed ±half-extent
    // (otherwise fromTop becomes tiny negative and Math.pow(fromTop, 1.35) yields NaN).
    const nx = Math.max(-1, Math.min(1, x / (safeW * 0.5))); // -1..1
    const ny = Math.max(0, Math.min(1, (y + safeH * 0.5) / safeH)); // 0 (bottom) .. 1 (top)
    const fromTop = Math.max(0, Math.min(1, 1 - ny)); // 0 at hanger .. 1 at bottom hem

    // Gentle body volume arch (puffier near center/chest, tapering cleanly at edges)
    const arch = Math.cos(nx * Math.PI * 0.48) * 0.14 * depthSign;
    const verticalSwell = Math.sin(ny * Math.PI) * 0.08 * depthSign;
    // Soft vertical drape folds growing toward the bottom hem
    const pleat =
      Math.sin(nx * Math.PI * 2.2) * 0.022 * Math.pow(fromTop, 1.35) * depthSign +
      Math.cos(nx * Math.PI * 3.4) * 0.01 * Math.pow(fromTop, 1.5);

    const rawZ = zOffset + arch + verticalSwell + pleat;
    const z = Number.isFinite(rawZ) ? rawZ : zOffset;
    pos.setZ(i, z);
    base[i * 3] = x;
    base[i * 3 + 1] = y;
    base[i * 3 + 2] = z;
  }

  pos.needsUpdate = true;
  geom.computeVertexNormals();
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return { geometry: geom, basePositions: base };
}

function buildStudioHanger(item: WardrobeItem): THREE.Group {
  const group = new THREE.Group();
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdbe6f5,
    metalness: 0.9,
    roughness: 0.16,
  });

  // Top hook curve
  const hookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.16, 0),
    new THREE.Vector3(0, 0.28, 0),
    new THREE.Vector3(0.08, 0.37, 0),
    new THREE.Vector3(0.11, 0.46, 0),
    new THREE.Vector3(0.03, 0.53, 0),
    new THREE.Vector3(-0.07, 0.47, 0),
  ]);
  const hookMesh = new THREE.Mesh(
    new THREE.TubeGeometry(hookCurve, 22, 0.018, 8, false),
    chromeMat
  );
  group.add(hookMesh);

  // Small chrome collar nut
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.055, 14), chromeMat);
  collar.position.set(0, 0.145, 0);
  group.add(collar);

  const isClipStyle = item.merchCategory === 'underwear' || item.merchCategory === 'scarves';
  if (isClipStyle) {
    // Sleek straight boutique clip bar
    const barW = item.merchCategory === 'scarves' ? 1.1 : 1.25;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, barW, 12), chromeMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.11, 0);
    group.add(bar);

    const clipMat = new THREE.MeshStandardMaterial({
      color: 0x0d2f8a,
      metalness: 0.35,
      roughness: 0.4,
    });
    const clipX = barW * 0.34;
    for (const side of [-1, 1]) {
      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.13, 0.06), clipMat);
      clip.position.set(side * clipX, 0.065, 0);
      group.add(clip);
    }
  } else {
    // Sculpted sloped coat hanger shoulders for sweaters / tops
    const shoulderCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.92, -0.1, 0.02),
      new THREE.Vector3(-0.46, 0.05, 0.01),
      new THREE.Vector3(0, 0.12, 0),
      new THREE.Vector3(0.46, 0.05, 0.01),
      new THREE.Vector3(0.92, -0.1, 0.02),
    ]);
    const shoulder = new THREE.Mesh(
      new THREE.TubeGeometry(shoulderCurve, 28, 0.026, 10, false),
      chromeMat
    );
    group.add(shoulder);
  }

  return group;
}

export const PrintfulGarmentViewer3D: React.FC<PrintfulGarmentViewer3DProps> = ({
  item,
  backPhotoUrl,
  onTickSound,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [cutoutUrl, setCutoutUrl] = useState<string | null>(
    () => getCachedMerchCutout(item.id) ?? getProductPhotoUrl(item.id) ?? null
  );
  const [backCutoutUrl, setBackCutoutUrl] = useState<string | null>(
    () => getCachedMerchBackCutout(item.id) ?? null
  );
  const [isLoadingTexture, setIsLoadingTexture] = useState<boolean>(
    () => !getCachedMerchCutout(item.id)
  );
  const [webglFailed, setWebglFailed] = useState(false);
  const [autoSpin, setAutoSpin] = useState(false);
  const [angleDeg, setAngleDeg] = useState(0);
  const [activePreset, setActivePreset] = useState<string>('front');

  // Shared interactive orbital state owned by refs so pointer drag stays silky
  const orbitRef = useRef({
    yaw: 0.18,
    targetYaw: 0.18,
    pitch: 0.05,
    targetPitch: 0.05,
    zoom: 1,
    targetZoom: 1,
    yawVel: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
    autoSpin: false,
  });

  useEffect(() => {
    orbitRef.current.autoSpin = autoSpin;
  }, [autoSpin]);

  // Resolve transparent cutouts for front & real Shopify back photo
  useEffect(() => {
    let cancelled = false;
    const cached = getCachedMerchCutout(item.id);
    if (cached) {
      setCutoutUrl(cached);
      setIsLoadingTexture(false);
    } else {
      const fallback = getProductPhotoUrl(item.id) ?? null;
      setCutoutUrl(fallback);
      const proxied = getMerchProxyPhotoUrl(item.id);
      if (!proxied) {
        setIsLoadingTexture(false);
      } else {
        setIsLoadingTexture(true);
        getMerchCutout(item.id, proxied)
          .then((url) => {
            if (cancelled) return;
            if (url) setCutoutUrl(url);
            setIsLoadingTexture(false);
          })
          .catch(() => {
            if (!cancelled) setIsLoadingTexture(false);
          });
      }
    }

    // Load real Shopify back-side photo cutout when available
    if (!backPhotoUrl) {
      setBackCutoutUrl(null);
    } else {
      const cachedBack = getCachedMerchBackCutout(item.id);
      if (cachedBack) {
        setBackCutoutUrl(cachedBack);
      } else {
        setBackCutoutUrl(null);
        getMerchBackCutout(item.id, backPhotoUrl)
          .then((url) => {
            if (!cancelled && url) setBackCutoutUrl(url);
          })
          .catch(() => {});
      }
    }

    return () => {
      cancelled = true;
    };
  }, [item.id, backPhotoUrl]);

  // Mount Three.js studio turntable scene
  useEffect(() => {
    const container = stageRef.current;
    if (!container || webglFailed) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isMobile = isMobileOrLowMemDevice();
    const renderer = createSafeWebGLRenderer({
      antialias: !isMobile,
      alpha: true,
      powerPreference: isMobile ? 'default' : 'high-performance',
    });
    if (!renderer) {
      setWebglFailed(true);
      return;
    }

    const glCtx = renderer.getContext();
    if (!glCtx) {
      renderer.dispose();
      setWebglFailed(true);
      return;
    }

    const softwareGL = isSoftwareWebGL(glCtx);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, softwareGL ? 1 : isMobile ? 1.5 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    const rect = container.getBoundingClientRect();
    const initW = Math.max(240, Math.round(rect.width || 420));
    const initH = Math.max(240, Math.round(rect.height || 420));
    renderer.setSize(initW, initH, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Neutral bright studio IBL via RoomEnvironment
    let pmrem: THREE.PMREMGenerator | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    try {
      pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = new RoomEnvironment();
      const rt = pmrem.fromScene(envScene, 0.04);
      envScene.dispose();
      envRT = rt;
      if (rt) scene.environment = rt.texture;
      pmrem.dispose();
      pmrem = null;
    } catch {
      // Ignore if environment generation fails on constrained GL
    }

    const camera = new THREE.PerspectiveCamera(34, initW / initH, 0.1, 30);
    camera.position.set(0, 0.06, 4.7);
    camera.lookAt(0, -0.04, 0);

    // 3-point clean daylight studio lighting
    const hemi = new THREE.HemisphereLight(0xf6faff, 0xc7daf8, 1.05);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.55);
    keyLight.position.set(2.8, 3.6, 4.2);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xbbe8ff, 0.85);
    rimLight.position.set(-3.2, 2.2, -3.4);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xeef5ff, 0.55);
    fillLight.position.set(-2.5, -0.8, 3.0);
    scene.add(fillLight);

    // Subtle soft turntable contact shadow disc under the hanging piece
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 256;
    const sCtx = shadowCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createRadialGradient(128, 128, 10, 128, 128, 122);
      grad.addColorStop(0, 'rgba(6, 29, 92, 0.22)');
      grad.addColorStop(0.55, 'rgba(13, 47, 138, 0.08)');
      grad.addColorStop(1, 'rgba(13, 47, 138, 0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 256, 256);
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(1.45, 36),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.set(0, -1.52, 0);
    scene.add(shadowDisc);

    // Subtle turntable degree ring on the studio floor
    const ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(1.18, 1.21, 56),
      new THREE.MeshBasicMaterial({
        color: 0x93c5fd,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      })
    );
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.set(0, -1.51, 0);
    scene.add(ringMesh);

    // Turntable pivot + garment hanging rig
    const turntable = new THREE.Group();
    scene.add(turntable);

    const hangerPivot = new THREE.Group();
    hangerPivot.position.set(0, 1.25, 0);
    turntable.add(hangerPivot);

    const hangerMesh = buildStudioHanger(item);
    hangerPivot.add(hangerMesh);

    // Cloth meshes will be attached here once the image loads
    const garmentContainer = new THREE.Group();
    hangerPivot.add(garmentContainer);

    let frontClothGeom: THREE.PlaneGeometry | null = null;
    let backClothGeom: THREE.PlaneGeometry | null = null;
    let frontBasePos: Float32Array | null = null;
    let backBasePos: Float32Array | null = null;
    let clothHeight = 2.15;
    let clothWidth = 1.8;
    const texturesToDispose: THREE.Texture[] = [shadowTex];
    const materialsToDispose: THREE.Material[] = [];
    const geometriesToDispose: THREE.BufferGeometry[] = [];

    let disposed = false;

    const mountGarmentFromUrl = async (src: string, backSrc: string | null) => {
      const [img, backImg] = await Promise.all([
        loadHtmlImage(src, src.startsWith('data:') ? undefined : 'anonymous'),
        backSrc ? loadHtmlImage(backSrc, backSrc.startsWith('data:') ? undefined : 'anonymous') : Promise.resolve(null),
      ]);
      if (disposed || !img) return;

      const { frontTexture, backTexture, aspect } = buildGarmentTextures(img, item, backImg);
      texturesToDispose.push(frontTexture, backTexture);

      // Fit garment comfortably into a 2.25-unit tall studio framing box
      const maxH = item.merchCategory === 'underwear' ? 1.82 : item.merchCategory === 'scarves' ? 1.95 : 2.28;
      const maxW = 2.18;
      clothHFromAspect: {
        clothHeight = maxH;
        clothWidth = clothHeight * aspect;
        if (clothWidth > maxW) {
          clothWidth = maxW;
          clothHeight = clothWidth / aspect;
        }
        break clothHFromAspect;
      }

      const frontPack = createSculptedClothGeometry(clothWidth, clothHeight, 1, 0.022);
      const backPack = createSculptedClothGeometry(clothWidth, clothHeight, -1, -0.022);
      frontClothGeom = frontPack.geometry;
      backClothGeom = backPack.geometry;
      frontBasePos = frontPack.basePositions;
      backBasePos = backPack.basePositions;
      geometriesToDispose.push(frontClothGeom, backClothGeom);

      const frontMat = new THREE.MeshStandardMaterial({
        map: frontTexture,
        transparent: true,
        alphaTest: 0.14,
        roughness: 0.84,
        metalness: 0.02,
        side: THREE.FrontSide,
      });

      // Back mesh faces -Z (rotated Y by PI so UVs align with mirrored back texture)
      const backMat = new THREE.MeshStandardMaterial({
        map: backTexture,
        transparent: true,
        alphaTest: 0.14,
        roughness: 0.88,
        metalness: 0.01,
        side: THREE.FrontSide,
      });
      materialsToDispose.push(frontMat, backMat);

      const frontMesh = new THREE.Mesh(frontClothGeom, frontMat);
      const backMesh = new THREE.Mesh(backClothGeom, backMat);
      backMesh.rotation.y = Math.PI;

      // Hang garment directly beneath the studio hanger bar
      const yCenter = -clothHeight * 0.5 + 0.06;
      frontMesh.position.set(0, yCenter, 0);
      backMesh.position.set(0, yCenter, 0);

      garmentContainer.add(frontMesh);
      garmentContainer.add(backMesh);
    };

    if (cutoutUrl) {
      void mountGarmentFromUrl(cutoutUrl, backCutoutUrl);
    }

    // Resize observer
    const handleResize = () => {
      if (disposed || !stageRef.current) return;
      const r = stageRef.current.getBoundingClientRect();
      const nw = Math.max(200, Math.round(r.width));
      const nh = Math.max(200, Math.round(r.height));
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh, false);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    // Animation loop with cloth sway coupled to spin speed
    let rafId = 0;
    let timerId = 0;
    let lastTime = performance.now();
    let lastReportedDeg = -999;

    const afterDraw = softwareGL
      ? createAfterDraw(glCtx, () => disposed, (id) => {
          timerId = id;
        })
      : null;

    const deformCloth = (
      geom: THREE.PlaneGeometry | null,
      base: Float32Array | null,
      t: number,
      spinImpulse: number,
      invertZ: boolean
    ) => {
      if (!geom || !base || prefersReducedMotion) return;
      const pos = geom.attributes.position;
      const safeH = Number.isFinite(clothHeight) && clothHeight > 0.01 ? clothHeight : 1.8;
      const halfH = safeH * 0.5;
      const safeSpin = Number.isFinite(spinImpulse) ? spinImpulse : 0;
      const clampedSpin = Math.max(-1.6, Math.min(1.6, safeSpin));
      const dir = invertZ ? -1 : 1;

      for (let i = 0; i < pos.count; i++) {
        const bx = base[i * 3];
        const by = base[i * 3 + 1];
        const bz = base[i * 3 + 2];
        const fromTop = Math.max(0, Math.min(1, (halfH - by) / safeH));
        const weight = fromTop * fromTop;

        // Subtle studio air current + rotational lag twist at lower hem
        const ambientWave = Math.sin(t * 2.1 + bx * 2.4 - fromTop * 2.6) * 0.016 * weight;
        const spinBillow = clampedSpin * bx * 0.075 * weight * dir;
        const edgeTrail = Math.abs(clampedSpin) * 0.03 * weight * Math.cos(bx * 2.2) * dir;

        const nextZ = bz + ambientWave + spinBillow + edgeTrail;
        pos.setZ(i, Number.isFinite(nextZ) ? nextZ : bz);
      }
      pos.needsUpdate = true;
    };

    const renderFrame = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const orbit = orbitRef.current;

      if (orbit.autoSpin && !orbit.dragging && !prefersReducedMotion) {
        orbit.targetYaw += dt * 0.95;
      } else if (!orbit.dragging && Math.abs(orbit.yawVel) > 0.0005) {
        orbit.targetYaw += orbit.yawVel * dt * 60;
        orbit.yawVel *= Math.pow(0.9, dt * 60);
      }

      const prevYaw = orbit.yaw;
      const smooth = 1 - Math.exp(-dt * 12);
      orbit.yaw += (orbit.targetYaw - orbit.yaw) * smooth;
      orbit.pitch += (orbit.targetPitch - orbit.pitch) * smooth;
      orbit.zoom += (orbit.targetZoom - orbit.zoom) * smooth;

      const angularVelocity = (orbit.yaw - prevYaw) / dt;

      turntable.rotation.y = orbit.yaw;
      turntable.rotation.x = orbit.pitch;

      // Subtle pendulum tilt of the hanger during rapid turning
      if (!prefersReducedMotion) {
        const targetSway = Math.max(-0.14, Math.min(0.14, -angularVelocity * 0.025));
        hangerPivot.rotation.z += (targetSway - hangerPivot.rotation.z) * (1 - Math.exp(-dt * 9));
      }

      const t = now * 0.001;
      deformCloth(frontClothGeom, frontBasePos, t, angularVelocity, false);
      deformCloth(backClothGeom, backBasePos, t, angularVelocity, true);

      if (glCtx.isContextLost()) {
        setWebglFailed(true);
        return;
      }
      camera.position.z = 4.7 / orbit.zoom;
      renderer.render(scene, camera);

      const normDeg = (((Math.round((orbit.yaw * 180) / Math.PI) % 360) + 360) % 360);
      if (Math.abs(normDeg - lastReportedDeg) >= 2) {
        lastReportedDeg = normDeg;
        setAngleDeg(normDeg);
      }

      if (afterDraw) {
        afterDraw(() => {
          if (!disposed) rafId = window.requestAnimationFrame(renderFrame);
        });
      } else {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      ro.disconnect();

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry && typeof mesh.geometry.dispose === 'function') {
            mesh.geometry.dispose();
          }
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else if (mesh.material && typeof mesh.material.dispose === 'function') {
            mesh.material.dispose();
          }
        }
      });

      geometriesToDispose.forEach((g) => g.dispose());
      materialsToDispose.forEach((m) => m.dispose());
      texturesToDispose.forEach((t) => t.dispose());
      envRT?.dispose();
      pmrem?.dispose();
      const glCanvas = renderer.domElement;
      renderer.dispose();
      glCanvas.width = 0;
      glCanvas.height = 0;
      if (glCanvas.parentNode === container) {
        container.removeChild(glCanvas);
      }
    };
  }, [cutoutUrl, backCutoutUrl, item, webglFailed]);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    orbitRef.current.dragging = true;
    orbitRef.current.lastX = e.clientX;
    orbitRef.current.lastY = e.clientY;
    orbitRef.current.yawVel = 0;
    setAutoSpin(false);
    setActivePreset('');
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!orbitRef.current.dragging) return;
    const dx = e.clientX - orbitRef.current.lastX;
    const dy = e.clientY - orbitRef.current.lastY;
    orbitRef.current.lastX = e.clientX;
    orbitRef.current.lastY = e.clientY;

    const deltaYaw = dx * 0.0115;
    orbitRef.current.targetYaw += deltaYaw;
    orbitRef.current.yawVel = deltaYaw * 0.72;
    orbitRef.current.targetPitch = Math.max(
      -0.38,
      Math.min(0.42, orbitRef.current.targetPitch + dy * 0.0055)
    );
  }, []);

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    orbitRef.current.dragging = false;
  }, []);

  const handleWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const step = e.deltaY > 0 ? -0.1 : 0.1;
    orbitRef.current.targetZoom = Math.max(0.8, Math.min(1.65, orbitRef.current.targetZoom + step));
  }, []);

  const jumpToPreset = useCallback(
    (preset: AnglePreset) => {
      onTickSound?.();
      setAutoSpin(false);
      setActivePreset(preset.id);
      // Choose shortest angular path to preset yaw
      const current = orbitRef.current.targetYaw;
      const twoPi = Math.PI * 2;
      let diff = ((preset.yaw - current) % twoPi + twoPi) % twoPi;
      if (diff > Math.PI) diff -= twoPi;
      orbitRef.current.targetYaw = current + diff;
      orbitRef.current.targetPitch = preset.pitch;
      orbitRef.current.yawVel = 0;
    },
    [onTickSound]
  );

  const adjustZoom = useCallback(
    (delta: number) => {
      onTickSound?.();
      orbitRef.current.targetZoom = Math.max(
        0.8,
        Math.min(1.65, orbitRef.current.targetZoom + delta)
      );
    },
    [onTickSound]
  );

  const resetView = useCallback(() => {
    onTickSound?.();
    setAutoSpin(false);
    setActivePreset('front');
    orbitRef.current.targetYaw = 0.18;
    orbitRef.current.targetPitch = 0.05;
    orbitRef.current.targetZoom = 1;
    orbitRef.current.yawVel = 0;
  }, [onTickSound]);

  return (
    <div className="relative flex flex-col h-full w-full bg-gradient-to-b from-[#F4F8FF] via-white to-[#EAF2FF] select-none overflow-hidden">
      {/* Subtle studio top rail bar graphic */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-4 left-8 right-8 h-1.5 rounded-full bg-gradient-to-b from-[#E2ECFA] via-[#94A3B8] to-[#CBD5E1] shadow-[0_2px_6px_rgba(6,29,92,0.12)]"
      />

      {/* Interactive 3D Canvas Stage */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        role="application"
        aria-label={`Interactive 360 degree view of ${item.name}. Drag left or right to turn.`}
        className="relative flex-1 min-h-[270px] sm:min-h-[360px] cursor-grab active:cursor-grabbing touch-none"
      >
        {!webglFailed ? (
          <div ref={stageRef} className="w-full h-full" />
        ) : (
          /* Graceful CSS 3D fallback if WebGL is unavailable */
          <div className="w-full h-full flex items-center justify-center p-8 [perspective:900px]">
            {cutoutUrl && (
              <img
                src={cutoutUrl}
                alt={item.name}
                draggable={false}
                style={{
                  transform: `rotateY(${angleDeg}deg)`,
                }}
                className="max-h-[280px] w-auto object-contain drop-shadow-[0_18px_22px_rgba(6,29,92,0.18)] transition-transform duration-150"
              />
            )}
          </div>
        )}

        {/* Lightweight texture preparing label */}
        {isLoadingTexture && (
          <div className="pointer-events-none absolute top-8 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-md bg-white/95 border border-[#BFDBFE] text-[11px] font-bold text-[#133EA8]">
            Preparing 3D fabric…
          </div>
        )}

        {/* Top-right compact degree readout & drag cue */}
        <div className="pointer-events-none absolute top-8 right-3 flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-[#BFDBFE] text-[11px] font-bold text-[#061D5C]">
          <span className="font-mono-tabular">{angleDeg}°</span>
          <span className="text-[#64748B]">·</span>
          <span className="text-[#1D4ED8]">Drag to turn</span>
        </div>
      </div>

      {/* Bottom angle & studio controls bar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 bg-white border-t border-[#DBEAFE]">
        <div className="flex items-center gap-1">
          {ANGLE_PRESETS.map((preset) => {
            const active = activePreset === preset.id && !autoSpin;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => jumpToPreset(preset)}
                className={`h-8 px-2.5 rounded-lg text-[12px] font-extrabold transition-colors ${
                  active
                    ? 'bg-[#0D2F8A] text-[#8CF7BE]'
                    : 'bg-[#EFF6FF] text-[#061D5C] hover:bg-[#DBEAFE]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              onTickSound?.();
              setAutoSpin((v) => !v);
            }}
            aria-pressed={autoSpin}
            title="Toggle 360° auto-turn"
            className={`h-8 px-2.5 rounded-lg inline-flex items-center gap-1 text-[12px] font-extrabold transition-colors ${
              autoSpin
                ? 'bg-[#0D2F8A] text-[#8CF7BE]'
                : 'bg-[#EFF6FF] text-[#061D5C] hover:bg-[#DBEAFE]'
            }`}
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Turn</span>
          </button>

          <button
            type="button"
            onClick={() => adjustZoom(0.18)}
            aria-label="Zoom in"
            className="w-8 h-8 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#061D5C] inline-flex items-center justify-center transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => adjustZoom(-0.18)}
            aria-label="Zoom out"
            className="w-8 h-8 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#061D5C] inline-flex items-center justify-center transition-colors"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={resetView}
            aria-label="Reset view"
            className="w-8 h-8 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#061D5C] inline-flex items-center justify-center transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
