import React, { useContext, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EquippedItem } from '../types/wardrobe';
import { getItemById } from '../data/wardrobe';
import {
  build3DWardrobeItem,
  disposeObject3D,
  ITEM_3D_ANATOMY,
} from '../three/itemModels3D';
import { preloadBlenderPieces } from '../three/blenderPieces';
import { isFlatLayPiece } from '../utils/flatLayExtractor';
import { isMobileOrLowMemDevice, releaseCanvas } from '../utils/mobilePerf';
import { ItemArtwork } from './ItemArtwork';
import {
  motionPhase,
  PIECE_MOTION,
  PIECE_MOTION_3D,
  pieceMotionClass,
} from '../utils/pieceMotion';
import { LiveRigContext, rigDisplaceBoxPoint } from './LiveModelRig';
import { createPendulum, Pendulum, stepPendulum } from '../utils/liveRig';

interface Stage3DItemsOverlayProps {
  items: EquippedItem[];
  heroAngleDeg: number;
  layer: 'behind' | 'front';
  className?: string;
}

interface Mounted3DEntry {
  itemId: string;
  pivot: THREE.Group;
  model: THREE.Group;
  normScale: number;
  pendulum: Pendulum;
}

// Reusable scratch objects at module scope (zero per-frame GC allocations)
const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();

const CAMERA_FOV = 28;
const CAMERA_Z = 16;
const HALF_TAN_FOV = Math.tan((CAMERA_FOV * Math.PI) / 360);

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

/**
 * Live transparent overlay that renders equipped non-flat-lay wardrobe assets
 * on the hero model. Uses real 3D PBR Three.js meshes on capable desktops and
 * crisp positioned 2D artwork overlays on mobile/low-memory devices (or whenever
 * WebGL is unavailable/lost) so equipped pieces always pop onto the model instantly.
 */
export const Stage3DItemsOverlay: React.FC<Stage3DItemsOverlayProps> = ({
  items,
  heroAngleDeg,
  layer,
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const itemsRef = useRef<EquippedItem[]>(items);
  const angleRef = useRef<number>(heroAngleDeg);
  const layerRef = useRef<'behind' | 'front'>(layer);
  const [use2DFallback, setUse2DFallback] = useState<boolean>(() =>
    isMobileOrLowMemDevice()
  );
  // When the model is alive (breathing, leaning), pieces ride the same motion
  // and hanging chains swing on springs instead of a fixed loop.
  const rig = useContext(LiveRigContext);
  const rigRef = useRef(rig);
  rigRef.current = rig;
  const motionRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const swingRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const pendulums2DRef = useRef<Map<string, Pendulum>>(new Map());

  const overlayItems = items.filter((i) => !isFlatLayPiece(i.itemId));
  const has3DItems = overlayItems.length > 0;

  itemsRef.current = items;
  angleRef.current = heroAngleDeg;
  layerRef.current = layer;

  const sceneRef = useRef<THREE.Scene | null>(null);
  const entriesRef = useRef<Map<string, Mounted3DEntry>>(new Map());

  // Reconcile equipped 3D meshes whenever items array changes (without recreating WebGL context)
  const syncMeshes = () => {
    const scene = sceneRef.current;
    if (!scene) return;
    const entries = entriesRef.current;
    const activeIds = new Set(
      itemsRef.current
        .filter((i) => !isFlatLayPiece(i.itemId))
        .map((i) => i.instanceId)
    );

    // Remove unequipped meshes
    for (const [instanceId, entry] of entries.entries()) {
      if (!activeIds.has(instanceId)) {
        scene.remove(entry.pivot);
        disposeObject3D(entry.pivot);
        entries.delete(instanceId);
      }
    }

    // Add newly equipped meshes (or replace if itemId changed)
    for (const eq of itemsRef.current) {
      if (isFlatLayPiece(eq.itemId)) continue;
      const existing = entries.get(eq.instanceId);
      if (existing && existing.itemId === eq.itemId) continue;
      if (existing) {
        scene.remove(existing.pivot);
        disposeObject3D(existing.pivot);
        entries.delete(eq.instanceId);
      }

      const pivot = new THREE.Group();
      const model = build3DWardrobeItem(eq.itemId);

      // Center the raw geometry on the pivot's local origin and compute width normalization
      _box.setFromObject(model);
      _box.getCenter(_center);
      _box.getSize(_size);
      model.position.set(-_center.x, -_center.y, -_center.z);

      const refSpan = Math.max(_size.x, _size.y * 0.72, 0.45);
      const normScale = 1.0 / refSpan;

      pivot.add(model);
      scene.add(pivot);

      entries.set(eq.instanceId, {
        itemId: eq.itemId,
        pivot,
        model,
        normScale,
        pendulum: createPendulum(),
      });
    }
  };

  useEffect(() => {
    if (!use2DFallback) {
      syncMeshes();
    }
  }, [items, use2DFallback]);

  useEffect(() => {
    if (!has3DItems || use2DFallback) return;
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
        preserveDrawingBuffer: !isMobile,
        powerPreference: isMobile ? 'default' : 'high-performance',
      });
    } catch {
      setUse2DFallback(true);
      return;
    }

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      setUse2DFallback(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    renderer.setPixelRatio(
      isSoftwareGl
        ? 1
        : isMobile
        ? Math.min(window.devicePixelRatio || 1, 1.25)
        : Math.min(window.devicePixelRatio || 1, 1.75)
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.pointerEvents = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // Procedural studio HDRI environment so gold, chrome & VVS diamonds gleam realistically
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    // Balanced Sims 4 bright sky-studio three-point rig
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x94a3b8, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.25);
    keyLight.position.set(4.5, 6.5, 8.0);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.45);
    rimLight.position.set(-5.0, 3.5, -4.5);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xffffff, 0.7);
    fillLight.position.set(-3.0, -2.0, 5.0);
    scene.add(fillLight);

    const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 0.75, 0.1, 60);
    camera.position.set(0, 0, CAMERA_Z);
    camera.lookAt(0, 0, 0);

    const updateSize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    updateSize();

    const ro = new ResizeObserver(updateSize);
    ro.observe(container);

    let disposed = false;
    let rafId = 0;
    let timerId: number | null = null;

    // Mount initial items immediately, then swap in Blender meshes once the GLB arrives.
    syncMeshes();
    preloadBlenderPieces()
      .then(() => {
        if (disposed) return;
        for (const entry of entriesRef.current.values()) {
          scene.remove(entry.pivot);
          disposeObject3D(entry.pivot);
        }
        entriesRef.current.clear();
        syncMeshes();
      })
      .catch(() => {});
    const startTime = performance.now();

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

      // Software GL pacing with WebGL2 fenceSync so the main thread stays buttery responsive
      const wait = () => {
        if (disposed) return;
        timerId = window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(fn);
        }, 80);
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

    let clearedWhenEmpty = false;

    const renderFrame = () => {
      if (disposed) return;
      if (document.hidden) {
        timerId = window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(renderFrame);
        }, 300);
        return;
      }

      if (itemsRef.current.length === 0) {
        if (!clearedWhenEmpty) {
          renderer.clear();
          clearedWhenEmpty = true;
        }
        timerId = window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(renderFrame);
        }, 180);
        return;
      }
      clearedWhenEmpty = false;

      const elapsed = (performance.now() - startTime) * 0.001;
      const worldH = 2 * CAMERA_Z * HALF_TAN_FOV;
      const worldW = worldH * camera.aspect;
      const heroRad = (angleRef.current * Math.PI) / 180;
      const cosA = Math.cos(heroRad);
      const sinA = Math.sin(heroRad);

      const entries = entriesRef.current;

      for (const eq of itemsRef.current) {
        const entry = entries.get(eq.instanceId);
        if (!entry) continue;
        const meta = getItemById(eq.itemId);
        if (!meta) continue;

        const anatomy = ITEM_3D_ANATOMY[eq.itemId] ?? {
          depthOffset: 0.2,
          stageScale: 0.92,
          thumbDistance: 2.5,
          thumbRotation: [0.16, -0.34, 0] as [number, number, number],
        };

        const anchorX = (eq.x / 100 - 0.5) * worldW;
        const anchorY = (0.5 - eq.y / 100) * worldH;

        const isWorn = meta.slot !== 'free';
        const isHeadwear = meta.category === 'headwear';
        const isBehind = layerRef.current === 'behind';

        // Calibrated 3D depth orbit around the hero's vertical spine axis
        const radialDepth = anatomy.depthOffset * (worldW / 4.8);
        let posX = anchorX;
        let posY = anchorY;
        let posZ = 0;

        const liveRig = rigRef.current;
        const rigMove =
          liveRig && liveRig.enabled && isWorn
            ? rigDisplaceBoxPoint(liveRig, eq.x, eq.y)
            : null;

        if (isWorn) {
          posX = anchorX + sinA * radialDepth;
          posZ = cosA * radialDepth;
          if (rigMove) {
            posX += rigMove.dx * worldH;
            posY -= rigMove.dy * worldH;
          }
          entry.pivot.rotation.set(
            0.05,
            heroRad,
            -(eq.rotation * Math.PI) / 180 - (rigMove ? rigMove.angle : 0)
          );
        } else {
          // Floating 3D props get a lively hover bob & showcase yaw
          posY = anchorY + Math.sin(elapsed * 2.1 + eq.zIndex) * 0.045;
          posZ = 0.25;
          entry.pivot.rotation.set(
            0.12,
            Math.sin(elapsed * 1.15 + eq.zIndex * 0.9) * 0.34 + heroRad * 0.12,
            -(eq.rotation * Math.PI) / 180
          );
        }

        // Front torso/face worn items cleanly hide when turned behind the hero's back
        // Headwear & back wings stay visible through full 360° rotation!
        let visible = true;
        if (isWorn && !isBehind && !isHeadwear && cosA < -0.28) {
          visible = false;
        }
        entry.pivot.visible = visible;
        if (!visible) continue;

        const targetWorldW =
          (meta.baseWidthPct / 100) * worldW * eq.scale * anatomy.stageScale;
        const s = targetWorldW * entry.normScale;

        entry.pivot.position.set(posX, posY, posZ + eq.zIndex * 0.015);
        entry.pivot.scale.set(eq.flipped ? -s : s, s, s);

        // Live 3D procedural micro-animations built into itemModels3D.ts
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
          if (kind === 'sway' && rigMove && liveRig) {
            // Hangs from the body and swings when the body moves.
            const swing = stepPendulum(
              entry.pendulum,
              posX / worldH,
              liveRig.lastDt,
              rigMove.angle
            );
            entry.model.rotation.set(0, 0, -swing * (eq.flipped ? -1 : 1));
            entry.model.scale.setScalar(1);
          } else if (kind) {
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
      }

      renderer.render(scene, camera);
      scheduleNext(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (timerId !== null) clearTimeout(timerId);
      ro.disconnect();

      for (const entry of entriesRef.current.values()) {
        scene.remove(entry.pivot);
        disposeObject3D(entry.pivot);
      }
      entriesRef.current.clear();
      sceneRef.current = null;

      envTarget.dispose();
      const glCanvas = renderer.domElement;
      glCanvas.removeEventListener('webglcontextlost', handleContextLost);
      renderer.dispose();
      releaseCanvas(glCanvas);
      if (glCanvas.parentNode === container) {
        container.removeChild(glCanvas);
      }
    };
  }, [has3DItems, use2DFallback]);

  // 2D pieces: follow the live model every frame it draws.
  useEffect(() => {
    if (!rig || !use2DFallback) return;
    const pendulums = pendulums2DRef.current;
    const unsubscribe = rig.subscribe((dt) => {
      if (!rig.enabled) return;
      for (const [id, el] of motionRefs.current) {
        const root = el.parentElement;
        if (!root) continue;
        const h = root.clientHeight;
        if (h < 2) continue;
        if (el.dataset.worn !== '1') {
          el.style.transform = '';
          continue;
        }
        const x = Number(el.dataset.anchorX);
        const y = Number(el.dataset.anchorY);
        const move = rigDisplaceBoxPoint(rig, x, y);
        el.style.transform = `translate(${(move.dx * h).toFixed(2)}px, ${(
          move.dy * h
        ).toFixed(2)}px) rotate(${move.angle.toFixed(4)}rad)`;

        const swingEl = swingRefs.current.get(id);
        if (!swingEl) continue;
        if (el.dataset.swing === '1') {
          let p = pendulums.get(id);
          if (!p) {
            p = createPendulum();
            pendulums.set(id, p);
          }
          const hangX = ((x / 100) * root.clientWidth) / h + move.dx;
          const swing = stepPendulum(p, hangX, dt, move.angle);
          const flip = Number(el.dataset.flip) || 1;
          swingEl.style.transform = `rotate(${(swing * flip).toFixed(4)}rad)`;
        } else if (swingEl.style.transform) {
          swingEl.style.transform = '';
        }
      }
      for (const id of pendulums.keys()) {
        if (!motionRefs.current.has(id)) pendulums.delete(id);
      }
    });
    return () => {
      unsubscribe();
      for (const el of motionRefs.current.values()) el.style.transform = '';
      for (const el of swingRefs.current.values()) el.style.transform = '';
    };
  }, [rig, use2DFallback]);

  if (!has3DItems) return null;

  if (use2DFallback) {
    const heroRad = (heroAngleDeg * Math.PI) / 180;
    const cosA = Math.cos(heroRad);
    const sinA = Math.sin(heroRad);

    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 overflow-visible ${className}`}
      >
        {overlayItems.map((eq) => {
          const meta = getItemById(eq.itemId);
          if (!meta) return null;

          const isWorn = meta.slot !== 'free';
          const isHeadwear = meta.category === 'headwear';
          const isBehind = layer === 'behind';

          if (isWorn && !isBehind && !isHeadwear && cosA < -0.28) {
            return null;
          }

          const shiftX = isWorn ? sinA * 6 : 0;
          const zIndex = isBehind ? 5 : 22 + eq.zIndex;
          const physicsSwing =
            Boolean(rig) && isWorn && PIECE_MOTION[eq.itemId] === 'sway';
          const artworkClass = physicsSwing ? '' : pieceMotionClass(eq.itemId);

          return (
            <div
              key={eq.instanceId}
              ref={(node) => {
                if (node) motionRefs.current.set(eq.instanceId, node);
                else motionRefs.current.delete(eq.instanceId);
              }}
              data-anchor-x={eq.x + shiftX}
              data-anchor-y={eq.y}
              data-worn={isWorn ? '1' : '0'}
              data-flip={eq.flipped ? '-1' : '1'}
              data-swing={physicsSwing ? '1' : '0'}
              style={{
                zIndex,
                transformOrigin: `${eq.x + shiftX}% ${eq.y}%`,
              }}
              className="absolute inset-0 pointer-events-none"
            >
              <div
                style={{
                  left: `${eq.x + shiftX}%`,
                  top: `${eq.y}%`,
                  width: `${meta.baseWidthPct}%`,
                  transform: `translate(-50%, -50%) scale(${eq.scale}) rotate(${
                    eq.rotation
                  }deg) scaleX(${eq.flipped ? -1 : 1})`,
                }}
                className="absolute pointer-events-none drop-shadow-[0_4px_8px_rgba(15,23,42,0.22)]"
              >
                <div
                  ref={(node) => {
                    if (node) swingRefs.current.set(eq.instanceId, node);
                    else swingRefs.current.delete(eq.instanceId);
                  }}
                  style={{ transformOrigin: '50% 0%' }}
                >
                  <ItemArtwork
                    itemId={eq.itemId}
                    className={`w-full h-auto block ${artworkClass}`}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    />
  );
};
