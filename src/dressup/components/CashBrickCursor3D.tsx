import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { releaseCanvas, safeAddMediaQueryListener } from '../utils/mobilePerf';
import { createAfterDraw } from '../../utils/glFrameSync';

interface CashBrickCursor3DProps {
  enabled?: boolean;
}

const CURSOR_CANVAS_SIZE = 116;

let _cachedCursorSoftwareGl: boolean | null = null;

function detectSoftwareWebGL(): boolean {
  if (_cachedCursorSoftwareGl !== null) return _cachedCursorSoftwareGl;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) {
      _cachedCursorSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(
      gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''
    );
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    _cachedCursorSoftwareGl =
      /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return _cachedCursorSoftwareGl;
  } catch {
    _cachedCursorSoftwareGl = true;
    return true;
  }
}

function createBillFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Authentic crisp archival $100 currency paper stock
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, '#DCE8CE');
    grad.addColorStop(0.5, '#CFE0BE');
    grad.addColorStop(1, '#DCE7CD');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Subtle paper fiber lines
    ctx.strokeStyle = 'rgba(40, 82, 48, 0.1)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 65; i++) {
      const x = (i * 47) % 512;
      const y = (i * 29) % 256;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 10, y + 3);
      ctx.stroke();
    }

    // Engraved double outer guilloche border
    ctx.strokeStyle = '#1E4627';
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, 484, 228);

    ctx.strokeStyle = '#3B6E44';
    ctx.lineWidth = 3;
    ctx.strokeRect(26, 26, 460, 204);

    // Subtle inner lattice corners
    ctx.strokeStyle = 'rgba(30, 70, 39, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 36, 440, 184);

    // Center portrait oval medallion
    ctx.fillStyle = '#244D2D';
    ctx.beginPath();
    ctx.ellipse(256, 128, 62, 74, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#E6F0D8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(256, 128, 54, 66, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Stylized silhouette portrait emblem inside medallion
    ctx.fillStyle = '#D5E5C6';
    ctx.beginPath();
    ctx.arc(256, 114, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1C3C23';
    ctx.fillRect(240, 108, 32, 9); // shades
    ctx.fillStyle = '#D5E5C6';
    ctx.beginPath();
    ctx.ellipse(256, 154, 30, 20, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    // Treasury header & footer inscriptions
    ctx.fillStyle = '#193D22';
    ctx.font = '700 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('THEWCLUBBIGGS TREASURY NOTE', 256, 44);
    ctx.fillText('ONE HUNDRED DOLLARS · MRBIGGS', 256, 212);

    // Bold corner "100" denominations
    ctx.fillStyle = '#183C20';
    ctx.font = '900 42px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('100', 40, 70);
    ctx.fillText('100', 40, 190);
    ctx.textAlign = 'right';
    ctx.fillText('100', 472, 70);
    ctx.fillText('100', 472, 190);

    // Green serial numbers & treasury seal
    ctx.fillStyle = '#15803D';
    ctx.font = '700 16px "Space Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('WC 717000100 M', 52, 124);
    ctx.textAlign = 'right';
    ctx.fillText('MB 717000100 W', 460, 140);

    ctx.strokeStyle = '#15803D';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(152, 148, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#15803D';
    ctx.font = '800 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('$', 152, 149);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createBillEdgeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#D7E2C9';
    ctx.fillRect(0, 0, 256, 128);
    // 48 stacked individual crisp bill sheet edges
    for (let y = 0; y < 128; y += 3) {
      ctx.fillStyle =
        y % 6 === 0
          ? 'rgba(30, 68, 38, 0.34)'
          : 'rgba(255, 252, 240, 0.65)';
      ctx.fillRect(0, y, 256, 1.4);
    }
    // Subtle corner ink bleed along stacked edges
    ctx.fillStyle = 'rgba(26, 66, 36, 0.16)';
    ctx.fillRect(0, 0, 26, 128);
    ctx.fillRect(230, 0, 26, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createBrandedBandTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich mustard-gold bank currency strap paper
    const grad = ctx.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, '#E8B730');
    grad.addColorStop(0.5, '#F9D663');
    grad.addColorStop(1, '#DFA922');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Crisp black ink framing stripes along band edges
    ctx.fillStyle = '#1A1612';
    ctx.fillRect(0, 16, 512, 14);
    ctx.fillRect(0, 482, 512, 14);
    ctx.fillRect(0, 38, 512, 4);
    ctx.fillRect(0, 470, 512, 4);

    // Repeat branded lockup cleanly across the band wrap
    const drawBrandBlock = (cy: number) => {
      ctx.fillStyle = '#1A1612';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font = '900 52px "Space Mono", monospace';
      ctx.fillText('$100 × 100', 256, cy - 72);

      // Bold dark ribbon behind brand name
      ctx.fillStyle = '#1A1612';
      ctx.fillRect(28, cy - 28, 456, 68);
      ctx.fillStyle = '#FFE484';
      ctx.font = '800 54px "Bricolage Grotesque", sans-serif';
      ctx.fillText('Mrbiggs', 256, cy + 7);

      ctx.fillStyle = '#1A1612';
      ctx.font = '800 44px "Bricolage Grotesque", sans-serif';
      ctx.fillText('TheWclubbiggs', 256, cy + 78);
    };

    drawBrandBlock(256);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Custom 3D cursor: a physically rendered brick of custom $100 bills with
 * "Mrbiggs TheWclubbiggs" branded across the gold currency strap, rotating
 * smoothly through a continuous 3D orbit as it follows the pointer.
 */
export const CashBrickCursor3D: React.FC<CashBrickCursor3DProps> = ({
  enabled = true,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [finePointer, setFinePointer] = useState(false);
  const [pointerVisible, setPointerVisible] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  const clickBoostRef = useRef(0);
  const pointerPosRef = useRef({ x: -200, y: -200, targetX: -200, targetY: -200 });
  const visibleRef = useRef(false);
  const lastActivityRef = useRef(0);
  const wakeLoopRef = useRef<() => void>(() => {});

  // Detect desktop fine pointer so touch devices never get stuck with a floating cursor
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(pointer: fine)');
    const update = () => setFinePointer(mq.matches);
    update();
    return safeAddMediaQueryListener(mq, update);
  }, []);

  const active = enabled && finePointer && !webglFailed;

  // Toggle body cursor-none class cleanly when active
  useEffect(() => {
    if (!active) {
      document.documentElement.classList.remove('cash-cursor-active');
      return;
    }
    document.documentElement.classList.add('cash-cursor-active');
    return () => {
      document.documentElement.classList.remove('cash-cursor-active');
    };
  }, [active]);

  // Global pointer tracking (compositor-only transforms, zero React re-renders per move)
  useEffect(() => {
    if (!active) return;

    const onPointerMove = (e: PointerEvent) => {
      pointerPosRef.current.targetX = e.clientX;
      pointerPosRef.current.targetY = e.clientY;
      lastActivityRef.current = performance.now();
      if (!visibleRef.current) {
        pointerPosRef.current.x = e.clientX;
        pointerPosRef.current.y = e.clientY;
        visibleRef.current = true;
        setPointerVisible(true);
      }
      if (wrapperRef.current) {
        const half = CURSOR_CANVAS_SIZE / 2;
        wrapperRef.current.style.transform = `translate3d(${
          e.clientX - half + 14
        }px, ${e.clientY - half + 14}px, 0)`;
      }
      wakeLoopRef.current();
    };

    const onPointerDown = () => {
      clickBoostRef.current = 1.0;
      lastActivityRef.current = performance.now();
      wakeLoopRef.current();
    };

    const onMouseLeave = () => {
      visibleRef.current = false;
      setPointerVisible(false);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('mouseleave', onMouseLeave);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('mouseleave', onMouseLeave);
    };
  }, [active]);

  // Lightweight dedicated Three.js WebGL renderer for the orbiting $100 brick (low-power & idle-sleeping)
  useEffect(() => {
    if (!active) return;
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isSoftwareGl,
        powerPreference: 'low-power',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)
    );
    renderer.setSize(CURSOR_CANVAS_SIZE, CURSOR_CANVAS_SIZE, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.width = `${CURSOR_CANVAS_SIZE}px`;
    renderer.domElement.style.height = `${CURSOR_CANVAS_SIZE}px`;
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xfffbeb, 0x94a3b8, 0.95);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff6e5, 2.1);
    key.position.set(3.5, 4.8, 5.2);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x7dd3fc, 1.15);
    rim.position.set(-4.0, -2.5, -3.0);
    scene.add(rim);

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
    camera.position.set(0, 0.35, 3.6);
    camera.lookAt(0, 0, 0);

    // Build multi-part 3D $100 Cash Brick (stacked bills + slightly fanned top sheet + branded currency band + gold seal)
    const brickGroup = new THREE.Group();

    const faceTex = createBillFaceTexture();
    const edgeTex = createBillEdgeTexture();
    const bandTex = createBrandedBandTexture();

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    faceTex.anisotropy = maxAniso;
    edgeTex.anisotropy = maxAniso;
    bandTex.anisotropy = maxAniso;

    const edgeMat = new THREE.MeshStandardMaterial({
      map: edgeTex,
      roughness: 0.78,
      metalness: 0.04,
    });
    const faceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.58,
      metalness: 0.08,
    });

    // 1. Primary thick $100 bill brick body
    const brickGeo = new THREE.BoxGeometry(1.56, 0.52, 0.76);
    const brickMesh = new THREE.Mesh(brickGeo, [
      edgeMat,
      edgeMat,
      faceMat,
      faceMat,
      edgeMat,
      edgeMat,
    ]);
    brickGroup.add(brickMesh);

    // 2. Slightly proud top crisp bill sheet for realistic silhouette edge
    const topSheetGeo = new THREE.BoxGeometry(1.58, 0.025, 0.775);
    const topSheetMesh = new THREE.Mesh(topSheetGeo, [
      edgeMat,
      edgeMat,
      faceMat,
      faceMat,
      edgeMat,
      edgeMat,
    ]);
    topSheetMesh.position.y = 0.268;
    topSheetMesh.rotation.y = 0.015;
    brickGroup.add(topSheetMesh);

    // 3. Branded Mrbiggs TheWclubbiggs currency strap wrapping tightly around the middle
    const bandMat = new THREE.MeshStandardMaterial({
      map: bandTex,
      roughness: 0.38,
      metalness: 0.26,
    });
    const bandSideMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.35,
      metalness: 0.3,
    });
    const bandGeo = new THREE.BoxGeometry(0.46, 0.568, 0.805);
    const bandMesh = new THREE.Mesh(bandGeo, [
      bandSideMat,
      bandSideMat,
      bandMat,
      bandMat,
      bandMat,
      bandMat,
    ]);
    brickGroup.add(bandMesh);

    // 4. Twin thin metallic gold trim rails flanking the branded currency band
    const trimGeo = new THREE.BoxGeometry(0.022, 0.576, 0.812);
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.18,
      metalness: 0.92,
    });
    const leftTrim = new THREE.Mesh(trimGeo, trimMat);
    leftTrim.position.x = -0.232;
    const rightTrim = new THREE.Mesh(trimGeo, trimMat);
    rightTrim.position.x = 0.232;
    brickGroup.add(leftTrim, rightTrim);

    // Pivot inside an orbital tilt holder so it orbits gracefully in 3D space
    const orbitRig = new THREE.Group();
    orbitRig.add(brickGroup);
    scene.add(orbitRig);

    const reducedMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    let disposed = false;
    let rafId = 0;
    let timerId: number | null = null;
    let lastTs = performance.now();
    let lastRenderAt = 0;
    let orbitAngle = 0.55;
    const CURSOR_FRAME_INTERVAL_MS = 32; // ~30fps keeps the tiny cursor buttery at half the GPU cost
    const IDLE_SLEEP_MS = 3200;

    const afterDraw = createAfterDraw(
      renderer.getContext(),
      () => disposed,
      (id) => {
        timerId = id;
      }
    );

    const tick = () => {
      rafId = 0;
      if (disposed || document.hidden || !visibleRef.current) return;

      const now = performance.now();
      const idleElapsed = now - lastActivityRef.current;

      // Throttle to ~30fps when smoothly orbiting (instant on clicks)
      if (
        !isSoftwareGl &&
        clickBoostRef.current < 0.05 &&
        now - lastRenderAt < CURSOR_FRAME_INTERVAL_MS
      ) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      lastRenderAt = now;

      // Decay click spin boost smoothly
      clickBoostRef.current = THREE.MathUtils.damp(
        clickBoostRef.current,
        0,
        7.5,
        dt
      );

      if (!reducedMotion) {
        orbitAngle += dt * (1.75 + clickBoostRef.current * 6.5);
        brickGroup.rotation.y = orbitAngle;
        brickGroup.rotation.x = 0.44 + Math.sin(orbitAngle * 0.72) * 0.28;
        brickGroup.rotation.z = -0.22 + Math.cos(orbitAngle * 0.55) * 0.18;

        orbitRig.position.x = Math.cos(orbitAngle * 0.85) * 0.08;
        orbitRig.position.y = Math.sin(orbitAngle * 1.15) * 0.06;
      } else {
        brickGroup.rotation.set(0.42, 0.52, -0.18);
      }

      const scalePop = 1 + clickBoostRef.current * 0.16;
      orbitRig.scale.setScalar(scalePop);

      renderer.render(scene, camera);

      // Sleep cleanly when pointer is stationary or reduced motion is enabled (wakes on next pointermove/down)
      if (
        (reducedMotion && clickBoostRef.current < 0.01) ||
        (idleElapsed > IDLE_SLEEP_MS && clickBoostRef.current < 0.01)
      ) {
        return;
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    const wakeLoop = () => {
      if (disposed || document.hidden || !visibleRef.current) return;
      if (rafId === 0 && timerId === null) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };
    wakeLoopRef.current = wakeLoop;

    const onVisibilityChange = () => {
      if (disposed) return;
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        if (timerId !== null) {
          clearTimeout(timerId);
          timerId = null;
        }
      } else if (visibleRef.current) {
        lastActivityRef.current = performance.now();
        wakeLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    // Render one initial frame so the canvas is crisp the instant the pointer enters
    brickGroup.rotation.set(0.44, orbitAngle, -0.22);
    renderer.render(scene, camera);
    if (visibleRef.current) {
      lastActivityRef.current = performance.now();
      wakeLoop();
    }

    return () => {
      disposed = true;
      wakeLoopRef.current = () => {};
      document.removeEventListener('visibilitychange', onVisibilityChange);
      cancelAnimationFrame(rafId);
      if (timerId !== null) clearTimeout(timerId);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      brickGeo.dispose();
      topSheetGeo.dispose();
      bandGeo.dispose();
      trimGeo.dispose();
      edgeMat.dispose();
      faceMat.dispose();
      bandMat.dispose();
      bandSideMat.dispose();
      trimMat.dispose();
      faceTex.dispose();
      edgeTex.dispose();
      bandTex.dispose();
      envTarget.dispose();
      const glCanvas = renderer.domElement;
      renderer.dispose();
      releaseCanvas(glCanvas);
      if (glCanvas.parentNode === container) {
        container.removeChild(glCanvas);
      }
    };
  }, [active]);

  if (!active) return null;

  return (
    <div
      ref={wrapperRef}
      aria-hidden="true"
      style={{
        width: CURSOR_CANVAS_SIZE,
        height: CURSOR_CANVAS_SIZE,
        opacity: pointerVisible ? 1 : 0,
        transform: 'translate3d(-200px, -200px, 0)',
      }}
      className="pointer-events-none fixed top-0 left-0 z-[9999] transition-opacity duration-150 will-change-transform"
    >
      {/* Tiny crisp ink aim reticle right at the actual click point (top-left of orbiting cash brick) */}
      <span
        className="pointer-events-none absolute top-[41px] left-[41px] w-2.5 h-2.5 rounded-full border-2 border-[#1B1815] bg-[#FFD23F] shadow-xs"
      />
      <div ref={mountRef} className="w-full h-full" />
    </div>
  );
};
