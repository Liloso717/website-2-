/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildBiggsJoints, loadBiggsBody, mouthAt } from '../../room3d/biggsBody';
import { createMerchDresser, getWearableMerch, saveFit, type MerchDresser } from '../../room3d/biggsMerch';
import { useShopCatalog } from '../../services/shopifyShop';
import { BIGGS_3D_CANVAS } from '../utils/figureSnapshot';
import { detectSoftwareWebGL, isMobileOrLowMemDevice, releaseCanvas } from '../utils/mobilePerf';
import { createSafeWebGLRenderer } from '../../utils/safeWebGL';
import { createPoser, type Poser } from '../utils/poses3D';
import type { EquippedItem, ModelPoseId } from '../types/wardrobe';

interface Biggs3DStageProps {
  equippedItems: EquippedItem[];
  /** Which stop the turn button is on, and how many stops make a full turn */
  turntableStep: number;
  stepsPerTurn: number;
  /** Face and chest instead of head to toe */
  closeUp?: boolean;
  poseId?: ModelPoseId;
  prefersReducedMotion?: boolean;
  canvasRef?: React.MutableRefObject<HTMLCanvasElement | null>;
  onUnavailable: () => void;
}

type FigureState = 'loading' | 'ready';

/** Biggs himself in 3D, wearing the shop's own merch. Drag to turn him. */
export const Biggs3DStage: React.FC<Biggs3DStageProps> = ({
  equippedItems,
  turntableStep,
  stepsPerTurn,
  closeUp = false,
  poseId = 'default',
  prefersReducedMotion = false,
  canvasRef,
  onUnavailable,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const dresserRef = useRef<MerchDresser | null>(null);
  const turnRef = useRef({ goal: 0, now: 0, drag: null as null | { id: number; x: number; from: number }, touched: 0 });
  const wakeRef = useRef<() => void>(() => {});
  const poserRef = useRef<Poser | null>(null);
  const poseRef = useRef(poseId);
  poseRef.current = poseId;
  const closeRef = useRef(closeUp);
  closeRef.current = closeUp;
  const reducedRef = useRef(prefersReducedMotion);
  reducedRef.current = prefersReducedMotion;
  const [figure, setFigure] = useState<FigureState>('loading');
  const [dressing, setDressing] = useState(false);
  const [missed, setMissed] = useState(false);
  const { products } = useShopCatalog();

  const wanted = useMemo(
    () =>
      equippedItems
        .map((eq) => products.find((p) => p.itemId === eq.itemId))
        .map((p) => (p ? getWearableMerch(p) : null))
        .filter((m) => m !== null),
    [equippedItems, products]
  );
  const wantedKey = wanted.map((m) => m.itemId).join('|');

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const isMobile = isMobileOrLowMemDevice();
    const isSoftware = detectSoftwareWebGL();
    const renderer = createSafeWebGLRenderer({
      alpha: true,
      antialias: !isSoftware && !isMobile,
      preserveDrawingBuffer: true,
      powerPreference: isMobile ? 'default' : 'high-performance',
    });
    if (!renderer) {
      onUnavailable();
      return;
    }
    let disposed = false;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    // Shadows on desktop hardware GPUs; keep mobile/software GPUs lean to avoid OOM
    renderer.shadowMap.enabled = !isMobile && !isSoftware;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(
      isSoftware ? 1 : Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2)
    );
    const canvas = renderer.domElement;
    canvas.dataset[BIGGS_3D_CANVAS] = '';
    canvas.style.cssText = 'width:100%;height:100%;display:block';
    mount.appendChild(canvas);
    if (canvasRef) canvasRef.current = canvas;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const room = pmrem.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    pmrem.dispose();
    scene.environment = room.texture;
    scene.environmentIntensity = 0.72;
    const key = new THREE.DirectionalLight(0xfff2df, 2.25);
    key.position.set(2.2, 3.6, 4.4);
    key.castShadow = !isMobile && !isSoftware;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -1, right: 1, top: 1.3, bottom: -1.3, near: 1, far: 11 });
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.012;
    key.shadow.radius = 3.2;
    key.target.position.set(0, 0.88, 0);
    const fill = new THREE.DirectionalLight(0xdcebff, 0.62);
    fill.position.set(-2.4, 1.8, 3.2);
    const rim = new THREE.DirectionalLight(0xcbe7ff, 1.55);
    rim.position.set(-2.6, 2.6, -2.8);
    scene.add(key, key.target, fill, rim, new THREE.HemisphereLight(0xfcfdff, 0xa8947a, 0.88));

    // The turntable he stands on (satin travertine deck + teal inlay + brushed-gold trim)
    const deck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.435, 0.035, 64),
      new THREE.MeshPhysicalMaterial({
        color: 0xf4efe6,
        roughness: 0.52,
        metalness: 0.04,
        clearcoat: 0.35,
        clearcoatRoughness: 0.28,
      })
    );
    deck.position.y = -0.0185;
    deck.receiveShadow = true;
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.424, 0.006, 10, 72),
      new THREE.MeshPhysicalMaterial({
        color: 0x149690,
        roughness: 0.28,
        metalness: 0.22,
        clearcoat: 0.5,
        clearcoatRoughness: 0.18,
      })
    );
    band.rotation.x = Math.PI / 2;
    band.position.y = -0.004;
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xdfb85f,
      roughness: 0.18,
      metalness: 0.94,
      clearcoat: 0.45,
      clearcoatRoughness: 0.14,
    });
    const goldRim = new THREE.Mesh(new THREE.TorusGeometry(0.436, 0.0048, 10, 72), goldMat);
    goldRim.rotation.x = Math.PI / 2;
    goldRim.position.y = -0.032;
    const innerGoldRing = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.332, 64), goldMat);
    innerGoldRing.rotation.x = -Math.PI / 2;
    innerGoldRing.position.y = 0.0005;
    const shade = document.createElement('canvas');
    shade.width = shade.height = 128;
    const sctx = shade.getContext('2d');
    if (sctx) {
      const g = sctx.createRadialGradient(64, 64, 6, 64, 64, 64);
      g.addColorStop(0, 'rgba(20,16,12,0.55)');
      g.addColorStop(1, 'rgba(20,16,12,0)');
      sctx.fillStyle = g;
      sctx.fillRect(0, 0, 128, 128);
    }
    const shadowMap = new THREE.CanvasTexture(shade);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.72, 0.5),
      new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0, 0.0012, 0.02);
    const spinner = new THREE.Group();
    spinner.add(deck, band, goldRim, innerGoldRing, shadow);
    scene.add(spinner);

    const { root, joints } = buildBiggsJoints();
    spinner.add(root);
    const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 30);

    let far = 5;
    let near = 2;
    let zoom = closeRef.current ? 1 : 0;
    // Arms up and out need a little more room at the sides
    let wide = 0;
    const aim = (share: number) => {
      wide += ((poseRef.current === 'hype-throw' ? 1 : 0) - wide) * share;
      const half = Math.tan((camera.fov * Math.PI) / 360);
      far = Math.max(0.94 / half, (0.4 + wide * 0.13) / (half * camera.aspect)) + 0.2;
      zoom += ((closeRef.current ? 1 : 0) - zoom) * share;
      const lookY = THREE.MathUtils.lerp(0.85, 1.36, zoom);
      camera.position.set(0, lookY + THREE.MathUtils.lerp(0.1, 0.03, zoom), THREE.MathUtils.lerp(far, near, zoom));
      camera.lookAt(0, lookY, 0);
    };
    const fit = () => {
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Head to toe always fits, and so do his arms on a narrow screen
      const half = Math.tan((camera.fov * Math.PI) / 360);
      near = Math.max(0.36 / half, 0.3 / (half * camera.aspect)) + 0.2;
      camera.updateProjectionMatrix();
      aim(1);
      wakeRef.current();
    };

    let body: Awaited<ReturnType<typeof loadBiggsBody>> = null;
    const poser = createPoser(joints);
    poser.strike(poseRef.current, true);
    poserRef.current = poser;
    let poseTurn = poser.turn();
    let poseSpin = 0;
    const pose = (t: number, dt: number) => {
      const calm = reducedRef.current ? 0 : 1;
      poser.step(dt, t, calm);
      joints.Locs.rotation.z = Math.sin(t * 1.1) * 0.012 * calm;
      body?.setMouth(reducedRef.current ? 0 : mouthAt(t));
      // The whole of him turns into the pose on a spring too, the short way round
      const left = THREE.MathUtils.euclideanModulo(poser.turn() - poseTurn + Math.PI, Math.PI * 2) - Math.PI;
      poseSpin = (poseSpin + left * 42 * dt) / (1 + 12.4 * dt);
      poseTurn += poseSpin * dt;
      return Math.abs(left) + Math.abs(poseSpin) > 0.004;
    };

    let raf = 0;
    let last = 0;
    let shown = true;
    const start = performance.now();
    const frame = (now: number) => {
      raf = 0;
      if (disposed || !shown || document.hidden) return;
      const turn = turnRef.current;
      const moving = turn.drag !== null || Math.abs(turn.goal - turn.now) > 0.002 || now - turn.touched < 900;
      // Smooth while turning, gentle on the battery while he just breathes
      if (moving || now - last > 50) {
        const dt = Math.min(0.06, (now - last) / 1000);
        last = now;
        turn.now = THREE.MathUtils.damp(turn.now, turn.goal, 11, dt);
        if (pose((now - start) / 1000, dt)) turn.touched = now;
        spinner.rotation.y = turn.now + poseTurn;
        aim(1 - Math.exp(-9 * dt));
        try {
          if (!renderer.getContext().isContextLost()) {
            renderer.render(scene, camera);
          }
        } catch {
          onUnavailable();
          return;
        }
      }
      raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      if (!raf && !disposed) raf = requestAnimationFrame(frame);
    };
    wakeRef.current = () => {
      turnRef.current.touched = performance.now();
      wake();
    };
    fit();
    const sizes = new ResizeObserver(fit);
    sizes.observe(mount);
    const seen = new IntersectionObserver((entries) => {
      shown = entries.some((e) => e.isIntersecting);
      if (shown) wake();
    });
    seen.observe(mount);
    document.addEventListener('visibilitychange', wake);
    const lost = (e: Event) => {
      e.preventDefault();
      onUnavailable();
    };
    canvas.addEventListener('webglcontextlost', lost);

    void loadBiggsBody(root, joints, {
      maxTextureSize: isSoftware ? 512 : isMobile ? 1024 : 2048,
    }).then((loaded) => {
      if (disposed) {
        loaded?.dispose();
        return;
      }
      if (!loaded) {
        onUnavailable();
        return;
      }
      body = loaded;
      dresserRef.current = createMerchDresser(root, loaded);
      setFigure('ready');
      wakeRef.current();
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      sizes.disconnect();
      seen.disconnect();
      document.removeEventListener('visibilitychange', wake);
      canvas.removeEventListener('webglcontextlost', lost);
      poserRef.current = null;
      dresserRef.current?.dispose();
      dresserRef.current = null;
      body?.dispose();
      [deck, band, goldRim, innerGoldRing, shadow].forEach((m) => {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      });
      shadowMap.dispose();
      releaseCanvas(shade);
      room.dispose();
      renderer.dispose();
      releaseCanvas(canvas);
      canvas.remove();
      if (canvasRef && canvasRef.current === canvas) canvasRef.current = null;
      wakeRef.current = () => {};
    };
  }, [canvasRef, onUnavailable]);

  // Dress him whenever the fit changes, and remember it for the house
  useEffect(() => {
    const dresser = dresserRef.current;
    if (figure !== 'ready' || !dresser) return;
    let current = true;
    setDressing(wanted.length > 0);
    setMissed(false);
    // Boxers stay off under shorts, so only count what he should end up in
    const parts = new Set(wanted.map((m) => m.part));
    if (parts.has('bottom')) parts.delete('under');
    void dresser.wear(wanted).then((worn) => {
      if (!current) return;
      setDressing(false);
      setMissed(worn.length < parts.size);
      wakeRef.current();
    });
    if (products.length) saveFit(wanted.map((m) => m.itemId));
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [figure, wantedKey, products.length > 0]);

  // Turn buttons take the short way round
  const lastStep = useRef(turntableStep);
  useEffect(() => {
    let by = turntableStep - lastStep.current;
    lastStep.current = turntableStep;
    if (!by) return;
    if (Math.abs(by) > stepsPerTurn / 2) by -= Math.sign(by) * stepsPerTurn;
    turnRef.current.goal += (by * Math.PI * 2) / stepsPerTurn;
    wakeRef.current();
  }, [turntableStep, stepsPerTurn]);

  useEffect(() => wakeRef.current(), [closeUp]);

  useEffect(() => {
    poserRef.current?.strike(poseId, prefersReducedMotion);
    wakeRef.current();
  }, [poseId, prefersReducedMotion]);

  const flatOnly = equippedItems.filter((eq) => !wanted.some((m) => m.itemId === eq.itemId)).length;
  const note =
    figure === 'loading'
      ? 'Getting Biggs ready…'
      : dressing
        ? 'Trying it on…'
        : missed
          ? "Couldn't load that piece. Try it again"
          : flatOnly
          ? `${flatOnly} ${flatOnly === 1 ? 'piece shows' : 'pieces show'} on #1 only`
          : null;

  return (
    <div className="relative w-full h-full">
      <div
        ref={mountRef}
        role="img"
        aria-label="Biggs in 3D. Drag to turn him"
        className="absolute inset-0 touch-none cursor-grab active:cursor-grabbing"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          turnRef.current.drag = { id: e.pointerId, x: e.clientX, from: turnRef.current.goal };
          wakeRef.current();
        }}
        onPointerMove={(e) => {
          const { drag } = turnRef.current;
          if (!drag || drag.id !== e.pointerId) return;
          turnRef.current.goal = drag.from + (e.clientX - drag.x) * 0.013;
          wakeRef.current();
        }}
        onPointerUp={() => {
          turnRef.current.drag = null;
        }}
        onPointerCancel={() => {
          turnRef.current.drag = null;
        }}
      />
      {note && (
        <p
          role="status"
          className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 w-max max-w-[92%] px-3 py-1 rounded-2xl bg-white/95 border border-[#1B1815]/15 text-[12px] leading-tight text-center font-bold text-[#1B1815]"
        >
          {note}
        </p>
      )}
    </div>
  );
};
