/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import {
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Sparkles,
  Upload,
  Wind,
  X,
} from 'lucide-react';
import { SuitColorwayId } from '../types/wardrobe';
import { getColorwayById, SUIT_COLORWAYS } from '../data/wardrobe';
import {
  buildAtelierMannequinRig,
  CLOTH_FABRICS,
  ClothFabricId,
  ClothGarmentId,
  ClothSimulator,
  createContactShadowTexture,
  createFabricTextures,
} from '../three/clothPhysicsEngine';

export interface ClothPhysicsStudioProps {
  colorwayId: SuitColorwayId;
  onSelectColorway: (id: SuitColorwayId) => void;
  onOpenFitCheck: () => void;
  onTickSound?: () => void;
}

const GARMENT_OPTIONS: { id: ClothGarmentId; label: string }[] = [
  { id: 'coat', label: 'Runway Coat' },
  { id: 'drape', label: 'Silk Drape' },
  { id: 'banner', label: 'Studio Hanger' },
];

const FABRIC_OPTIONS: ClothFabricId[] = ['velour', 'silk', 'leather', 'cotton'];

// Pre-allocated scratch math objects (zero allocations during pointer/render loop)
const _raycaster = new THREE.Raycaster();
const _pointer = new THREE.Vector2();
const _dragPlane = new THREE.Plane();
const _dragHit = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _objBox = new THREE.Box3();
const _objSize = new THREE.Vector3();
const _objCenter = new THREE.Vector3();

function disposeObjectTree(
  root: THREE.Object3D,
  skipMaterial?: THREE.Material | null
) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) geometries.add(mesh.geometry);
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => {
          if (m !== skipMaterial) materials.add(m);
        });
      } else if (mesh.material !== skipMaterial) {
        materials.add(mesh.material);
      }
    }
  });
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}

export const ClothPhysicsStudio: React.FC<ClothPhysicsStudioProps> = ({
  colorwayId,
  onSelectColorway,
  onOpenFitCheck,
  onTickSound,
}) => {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [garment, setGarment] = useState<ClothGarmentId>('coat');
  const [fabricId, setFabricId] = useState<ClothFabricId>('velour');
  const [windLevel, setWindLevel] = useState<number>(2.4);
  const [controlsOpen, setControlsOpen] = useState<boolean>(true);
  const [importedName, setImportedName] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [isGrabbing, setIsGrabbing] = useState<boolean>(false);

  // Refs bridging React UI state into the imperative Three.js simulation loop
  const simRef = useRef<ClothSimulator | null>(null);
  const clothMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const clothMeshRef = useRef<THREE.Mesh | null>(null);
  const fabricTexturesRef = useRef<{
    map: THREE.CanvasTexture;
    bumpMap: THREE.CanvasTexture;
  } | null>(null);
  const maxAnisoRef = useRef<number>(4);
  const windRef = useRef<number>(windLevel);
  const garmentRef = useRef<ClothGarmentId>(garment);
  const isSoftwareGlRef = useRef<boolean>(false);
  const mannequinGroupRef = useRef<THREE.Group | null>(null);
  const hangerGroupRef = useRef<THREE.Group | null>(null);
  const importedHostRef = useRef<THREE.Group | null>(null);
  const hasImportedObjRef = useRef<boolean>(false);

  const activeColorway = useMemo(() => getColorwayById(colorwayId), [colorwayId]);
  const activeFabric = CLOTH_FABRICS[fabricId];

  useEffect(() => {
    windRef.current = windLevel;
  }, [windLevel]);

  // Sync garment silhouette changes into the live simulator & mannequin rig
  useEffect(() => {
    garmentRef.current = garment;
    const sim = simRef.current;
    if (sim) {
      sim.setGarment(garment);
    }
    if (!hasImportedObjRef.current) {
      if (mannequinGroupRef.current) {
        mannequinGroupRef.current.visible = garment !== 'banner';
      }
      if (hangerGroupRef.current) {
        hangerGroupRef.current.visible = garment === 'banner';
      }
    }
  }, [garment]);

  // Sync PBR fabric + colorway textures
  const applyFabricMaterial = useCallback(
    (nextFabricId: ClothFabricId, nextColorwayId: SuitColorwayId) => {
      const mat = clothMatRef.current;
      if (!mat) return;
      const spec = CLOTH_FABRICS[nextFabricId];
      const cw = getColorwayById(nextColorwayId);

      const prevTex = fabricTexturesRef.current;
      const nextTex = createFabricTextures(
        nextFabricId,
        cw.swatch,
        cw.swatchAccent,
        maxAnisoRef.current
      );
      fabricTexturesRef.current = nextTex;

      mat.map = nextTex.map;
      mat.bumpMap = nextTex.bumpMap;
      mat.bumpScale =
        nextFabricId === 'leather'
          ? 0.022
          : nextFabricId === 'cotton'
            ? 0.012
            : 0.008;
      mat.roughness = spec.roughness;
      mat.metalness = spec.metalness;
      mat.clearcoat = spec.clearcoat;
      mat.clearcoatRoughness = spec.clearcoatRoughness;
      mat.sheen = spec.sheen;
      mat.sheenRoughness = spec.sheenRoughness;
      mat.sheenColor.set(cw.swatchAccent);
      mat.needsUpdate = true;

      if (prevTex) {
        prevTex.map.dispose();
        prevTex.bumpMap.dispose();
      }
    },
    []
  );

  useEffect(() => {
    simRef.current?.setFabric(fabricId);
    applyFabricMaterial(fabricId, colorwayId);
  }, [fabricId, colorwayId, applyFabricMaterial]);

  // Keyboard shortcuts inside Cloth Lab: H (toggle dock), G (wind gust), R (reset drape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === 'h') {
        e.preventDefault();
        setControlsOpen((prev) => !prev);
      } else if (key === 'g') {
        e.preventDefault();
        simRef.current?.triggerGust(16);
      } else if (key === 'r') {
        e.preventDefault();
        simRef.current?.reset();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Main Three.js WebGL lifecycle
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    // Probe for software rasterizer (SwiftShader / llvmpipe) to keep rendering smooth
    let isSoftwareGl = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (gl) {
        const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
        if (debugInfo) {
          const rendererStr = String(
            gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) ?? ''
          );
          isSoftwareGl =
            /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
        }
      }
    } catch {
      isSoftwareGl = false;
    }
    isSoftwareGlRef.current = isSoftwareGl;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !isSoftwareGl;
    if (!isSoftwareGl) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    const initialW = Math.max(mountEl.clientWidth, 320);
    const initialH = Math.max(mountEl.clientHeight, 240);
    renderer.setSize(initialW, initialH, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    mountEl.appendChild(renderer.domElement);

    const maxAniso = isSoftwareGl
      ? 1
      : Math.min(8, renderer.capabilities.getMaxAnisotropy());
    maxAnisoRef.current = maxAniso;

    // Warm editorial studio scene & horizon fog
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xefe9df);
    scene.fog = new THREE.Fog(0xefe9df, 7.5, 19);

    // PMREM studio environment lighting
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // Camera & OrbitControls
    const camera = new THREE.PerspectiveCamera(38, initialW / initialH, 0.1, 40);
    camera.position.set(0.45, 1.88, 4.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.38, 0);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.0;
    controls.maxDistance = 7.2;
    controls.minPolarAngle = 0.16;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.update();

    // 3-Point Atelier Lighting
    const hemiLight = new THREE.HemisphereLight(0xf6f9ff, 0xd8cbb8, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.25);
    keyLight.position.set(3.4, 5.4, 3.8);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 14;
      const d = 2.8;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.025;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdce8ff, 1.15);
    rimLight.position.set(-3.2, 3.9, -3.6);
    scene.add(rimLight);

    // Seamless matte studio floor at Y = 0
    const floorGeo = new THREE.CircleGeometry(14, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xe7dfd3,
      roughness: 0.92,
      metalness: 0.0,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Grounded contact shadow disc
    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(2.6, 2.6);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.8,
    });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.005;
    scene.add(shadowPlane);

    // Composite tailor mannequin & studio hanger rig
    const rig = buildAtelierMannequinRig();
    rig.mannequinGroup.visible = garmentRef.current !== 'banner';
    rig.hangerGroup.visible = garmentRef.current === 'banner';
    mannequinGroupRef.current = rig.mannequinGroup;
    hangerGroupRef.current = rig.hangerGroup;
    scene.add(rig.root);

    // Live cloth physics simulator & physical PBR material
    const sim = new ClothSimulator(24, 28, garmentRef.current, fabricId);
    simRef.current = sim;

    const initialCw = getColorwayById(colorwayId);
    const initialSpec = CLOTH_FABRICS[fabricId];
    const initTextures = createFabricTextures(
      fabricId,
      initialCw.swatch,
      initialCw.swatchAccent,
      maxAniso
    );
    fabricTexturesRef.current = initTextures;

    const clothMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: initTextures.map,
      bumpMap: initTextures.bumpMap,
      bumpScale: fabricId === 'leather' ? 0.022 : 0.01,
      roughness: initialSpec.roughness,
      metalness: initialSpec.metalness,
      clearcoat: initialSpec.clearcoat,
      clearcoatRoughness: initialSpec.clearcoatRoughness,
      sheen: initialSpec.sheen,
      sheenRoughness: initialSpec.sheenRoughness,
      sheenColor: new THREE.Color(initialCw.swatchAccent),
      side: THREE.DoubleSide,
    });
    clothMatRef.current = clothMat;

    const clothMesh = new THREE.Mesh(sim.geometry, clothMat);
    clothMesh.castShadow = !isSoftwareGl;
    clothMesh.receiveShadow = true;
    clothMeshRef.current = clothMesh;
    scene.add(clothMesh);

    // Host group for optional imported .OBJ cloth meshes (e.g., NeDO exports)
    const importedHost = new THREE.Group();
    importedHost.visible = false;
    importedHostRef.current = importedHost;
    scene.add(importedHost);

    // Pre-settle a few frames so the garment opens with natural drape folds
    for (let i = 0; i < 18; i++) {
      sim.step(1 / 60, windRef.current * 0.4);
    }

    // Direct 3D pointer grab/pull on the live cloth
    let grabbingPointerId: number | null = null;
    const dom = renderer.domElement;

    const setPointerNdc = (e: PointerEvent) => {
      const rect = dom.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (hasImportedObjRef.current) return;

      setPointerNdc(e);
      clothMesh.geometry.computeBoundingSphere();
      _raycaster.setFromCamera(_pointer, camera);
      const hits = _raycaster.intersectObject(clothMesh, false);
      if (hits.length > 0) {
        const hitPoint = hits[0].point;
        if (sim.startGrab(hitPoint)) {
          grabbingPointerId = e.pointerId;
          controls.enabled = false;
          camera.getWorldDirection(_camDir);
          _dragPlane.setFromNormalAndCoplanarPoint(_camDir, hitPoint);
          try {
            dom.setPointerCapture(e.pointerId);
          } catch {
            // ignore synthetic event capture failures
          }
          setIsGrabbing(true);
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (grabbingPointerId === null || e.pointerId !== grabbingPointerId) return;
      setPointerNdc(e);
      _raycaster.setFromCamera(_pointer, camera);
      if (_raycaster.ray.intersectPlane(_dragPlane, _dragHit)) {
        _dragHit.y = Math.max(0.12, Math.min(2.85, _dragHit.y));
        const radialSq = _dragHit.x * _dragHit.x + _dragHit.z * _dragHit.z;
        if (radialSq > 2.4 * 2.4) {
          const s = 2.4 / Math.sqrt(radialSq);
          _dragHit.x *= s;
          _dragHit.z *= s;
        }
        sim.moveGrab(_dragHit);
      }
    };

    const endGrabPointer = (e: PointerEvent) => {
      if (grabbingPointerId === null || e.pointerId !== grabbingPointerId) return;
      grabbingPointerId = null;
      sim.endGrab();
      controls.enabled = true;
      setIsGrabbing(false);
      try {
        if (dom.hasPointerCapture(e.pointerId)) {
          dom.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', endGrabPointer);
    dom.addEventListener('pointercancel', endGrabPointer);

    // Responsive ResizeObserver
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(Math.floor(entry.contentRect.width), 160);
      const h = Math.max(Math.floor(entry.contentRect.height), 160);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(mountEl);

    // Software-GL-safe frame pacing helper
    const glCtx = renderer.getContext();
    let rafId = 0;
    let timerId = 0;
    let disposed = false;
    let contextLost = false;
    let lastTime = performance.now();

    const afterDraw = (next: () => void) => {
      if (disposed || contextLost) return;
      if (!isSoftwareGl) {
        rafId = window.requestAnimationFrame(next);
        return;
      }
      const gl2 =
        typeof WebGL2RenderingContext !== 'undefined' &&
        glCtx instanceof WebGL2RenderingContext
          ? glCtx
          : null;
      const sync = gl2 ? gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync || !gl2) {
        timerId = window.setTimeout(() => {
          if (!disposed && !contextLost) {
            rafId = window.requestAnimationFrame(next);
          }
        }, 80);
        return;
      }
      gl2.flush();
      const poll = () => {
        if (disposed || contextLost) {
          gl2.deleteSync(sync);
          return;
        }
        const status = gl2.clientWaitSync(sync, 0, 0);
        if (status === gl2.ALREADY_SIGNALED || status === gl2.CONDITION_SATISFIED) {
          gl2.deleteSync(sync);
          timerId = window.setTimeout(() => {
            if (!disposed && !contextLost) {
              rafId = window.requestAnimationFrame(next);
            }
          }, 80);
        } else {
          timerId = window.setTimeout(poll, 16);
        }
      };
      poll();
    };

    const tick = () => {
      if (disposed || contextLost) return;
      const now = performance.now();
      const deltaSec = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (!hasImportedObjRef.current) {
        sim.step(deltaSec, windRef.current);
      } else if (importedHost.visible) {
        // Gentle showcase turntable for imported NeDO / external .OBJ garments
        importedHost.rotation.y += deltaSec * 0.25;
      }

      controls.update();
      renderer.render(scene, camera);
      afterDraw(tick);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
    const onContextRestored = () => {
      contextLost = false;
      lastTime = performance.now();
      tick();
    };
    dom.addEventListener('webglcontextlost', onContextLost);
    dom.addEventListener('webglcontextrestored', onContextRestored);

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      resizeObserver.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', endGrabPointer);
      dom.removeEventListener('pointercancel', endGrabPointer);
      dom.removeEventListener('webglcontextlost', onContextLost);
      dom.removeEventListener('webglcontextrestored', onContextRestored);

      controls.dispose();
      sim.dispose();
      simRef.current = null;
      clothMeshRef.current = null;
      clothMatRef.current = null;
      mannequinGroupRef.current = null;
      hangerGroupRef.current = null;
      importedHostRef.current = null;
      hasImportedObjRef.current = false;

      if (fabricTexturesRef.current) {
        fabricTexturesRef.current.map.dispose();
        fabricTexturesRef.current.bumpMap.dispose();
        fabricTexturesRef.current = null;
      }

      disposeObjectTree(rig.root);
      disposeObjectTree(importedHost, clothMat);
      floorGeo.dispose();
      floorMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      clothMat.dispose();
      envTarget.dispose();

      renderer.dispose();
      if (dom.parentNode === mountEl) {
        mountEl.removeChild(dom);
      }
    };
    // Initial scene mount runs once; dynamic garment/fabric/colorway updates go through refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleClearImportedObj = useCallback(() => {
    onTickSound?.();
    const host = importedHostRef.current;
    if (host) {
      while (host.children.length > 0) {
        const child = host.children[0];
        host.remove(child);
        disposeObjectTree(child, clothMatRef.current);
      }
      host.visible = false;
      host.rotation.y = 0;
    }
    hasImportedObjRef.current = false;
    if (clothMeshRef.current) clothMeshRef.current.visible = true;
    if (mannequinGroupRef.current) {
      mannequinGroupRef.current.visible = garmentRef.current !== 'banner';
    }
    if (hangerGroupRef.current) {
      hangerGroupRef.current.visible = garmentRef.current === 'banner';
    }
    setImportedName(null);
    setImportError(null);
  }, [onTickSound]);

  const handleImportObjFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;

      setImportError(null);
      try {
        const text = await file.text();
        if (!text.trim()) {
          setImportError('Selected .OBJ file is empty.');
          return;
        }
        const loader = new OBJLoader();
        const parsed = loader.parse(text);

        let meshCount = 0;
        const activeMat = clothMatRef.current;
        parsed.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh) {
            meshCount++;
            if (!mesh.geometry.attributes.normal) {
              mesh.geometry.computeVertexNormals();
            }
            if (activeMat) {
              mesh.material = activeMat;
            }
            mesh.castShadow = !isSoftwareGlRef.current;
            mesh.receiveShadow = true;
          }
        });

        if (meshCount === 0) {
          setImportError('No 3D mesh geometry was found in that .OBJ file.');
          return;
        }

        // Normalize scale & center cleanly on the atelier stage
        _objBox.setFromObject(parsed);
        _objBox.getSize(_objSize);
        _objBox.getCenter(_objCenter);
        const maxDim = Math.max(_objSize.x, _objSize.y, _objSize.z, 1e-4);
        const scale = 1.85 / maxDim;
        parsed.scale.setScalar(scale);
        parsed.position.set(
          -_objCenter.x * scale,
          0.35 - _objBox.min.y * scale,
          -_objCenter.z * scale
        );

        const host = importedHostRef.current;
        if (!host) return;
        while (host.children.length > 0) {
          const prev = host.children[0];
          host.remove(prev);
          disposeObjectTree(prev, clothMatRef.current);
        }
        host.rotation.y = 0;
        host.add(parsed);
        host.visible = true;

        hasImportedObjRef.current = true;
        if (clothMeshRef.current) clothMeshRef.current.visible = false;
        if (mannequinGroupRef.current) mannequinGroupRef.current.visible = false;
        if (hangerGroupRef.current) hangerGroupRef.current.visible = false;

        setImportedName(file.name);
        onTickSound?.();
      } catch {
        setImportError('Could not parse that .OBJ file. Export a standard triangle .OBJ mesh.');
      }
    },
    [onTickSound]
  );

  return (
    <div className="relative flex-1 min-h-0 w-full rounded-2xl overflow-hidden border border-[#1E1B18]/18 bg-[#EFE9DF] select-none">
      {/* Dedicated WebGL Mount */}
      <div
        ref={canvasMountRef}
        className={`w-full h-full ${isGrabbing ? 'cursor-grabbing' : 'cursor-grab'}`}
      />

      {/* Hidden .OBJ File Picker for NeDO / external cloth mesh exports */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".obj"
        onChange={handleImportObjFile}
        className="hidden"
      />

      {/* Minimal Top-Left Atelier Title Overlay (solid surface, zero backdrop-filter) */}
      <div className="pointer-events-none absolute top-3 left-3 z-10 flex flex-col gap-1.5 max-w-[calc(100%-170px)]">
        <div className="pointer-events-auto inline-flex flex-col px-3.5 py-2 rounded-2xl bg-[#FFFDF7]/95 border border-[#1E1B18]/15 shadow-sm">
          <div className="flex items-center gap-2">
            <Wind className="w-4 h-4 text-[#6B21A8] shrink-0" />
            <span className="font-display font-extrabold text-sm text-[#1B1815] tracking-tight truncate">
              Cloth Physics Lab
            </span>
          </div>
          <span className="text-[11px] font-semibold text-[#5E5242] truncate">
            {importedName
              ? `Mesh: ${importedName} · ${activeFabric.label}`
              : `${activeColorway.name} · ${activeFabric.label}`}
          </span>
        </div>

        <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#FFFDF7]/90 border border-[#1E1B18]/12 text-[11px] font-medium text-[#5E5242] w-fit">
          {importedName
            ? 'Drag to orbit imported .OBJ mesh · Switch fabrics below'
            : 'Drag cloth directly to pull · Drag studio background to orbit'}
        </div>
      </div>

      {/* Top-Right Quick Actions */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            onTickSound?.();
            onOpenFitCheck();
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1B1815] hover:bg-[#0D2F8A] text-[#FFFDF7] text-xs font-bold shadow-sm transition-colors cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Style Fit</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onTickSound?.();
            setControlsOpen((prev) => !prev);
          }}
          aria-expanded={controlsOpen}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FFFDF7]/95 hover:bg-white border border-[#1E1B18]/18 text-[#1B1815] text-xs font-bold shadow-sm transition-colors cursor-pointer"
        >
          {controlsOpen ? (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Hide</span>
            </>
          ) : (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Controls</span>
            </>
          )}
        </button>
      </div>

      {/* Inline Import Error Toast */}
      {importError && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FEF2F2] border border-[#DC2626]/35 text-[#991B1B] text-xs font-semibold shadow-sm max-w-[90%]">
          <span>{importError}</span>
          <button
            type="button"
            onClick={() => setImportError(null)}
            aria-label="Dismiss error"
            className="p-0.5 rounded hover:bg-[#DC2626]/10 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Collapsible Bottom Control Dock */}
      {controlsOpen && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[calc(100%-24px)] max-w-[900px] rounded-2xl bg-[#FFFDF7]/95 border border-[#1E1B18]/18 shadow-[0_14px_34px_rgba(15,23,42,0.14)] px-3.5 py-3 flex flex-col gap-2.5">
          {/* Row 1: Garment Silhouettes + Fabric Presets */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Garment Mode */}
            <div className="flex items-center gap-1 bg-[#F2EBE0] p-1 rounded-xl border border-[#1E1B18]/10">
              {GARMENT_OPTIONS.map((opt) => {
                const active = !importedName && garment === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onTickSound?.();
                      if (importedName) handleClearImportedObj();
                      setGarment(opt.id);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1B1815] text-[#FFFDF7]'
                        : 'text-[#4B4237] hover:bg-white/75'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Fabric Physics & Material Presets */}
            <div className="flex items-center gap-1 flex-wrap">
              {FABRIC_OPTIONS.map((fId) => {
                const spec = CLOTH_FABRICS[fId];
                const active = fabricId === fId;
                return (
                  <button
                    key={fId}
                    type="button"
                    onClick={() => {
                      onTickSound?.();
                      setFabricId(fId);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#6B21A8] text-white border-[#6B21A8]'
                        : 'bg-white text-[#1B1815] border-[#1E1B18]/15 hover:border-[#6B21A8]/50'
                    }`}
                  >
                    {spec.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 2: Colorway Swatches + Wind Controls + NeDO .OBJ Import */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#1E1B18]/10">
            {/* Suit Colorways */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#5E5242] mr-0.5">
                Dye
              </span>
              {SUIT_COLORWAYS.map((cw) => {
                const selected = cw.id === colorwayId;
                return (
                  <button
                    key={cw.id}
                    type="button"
                    title={cw.name}
                    aria-label={`Select ${cw.name} colorway`}
                    onClick={() => {
                      onTickSound?.();
                      onSelectColorway(cw.id);
                    }}
                    className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                      selected
                        ? 'border-[#1B1815] scale-110 ring-2 ring-[#6B21A8]/35'
                        : 'border-white shadow-xs hover:scale-105'
                    }`}
                    style={{
                      background: `linear-gradient(135deg, ${cw.swatch} 55%, ${cw.swatchAccent} 100%)`,
                    }}
                  />
                );
              })}
            </div>

            {/* Wind Slider + Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              {!importedName && (
                <label className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#F2EBE0] border border-[#1E1B18]/10 text-xs font-bold text-[#1B1815]">
                  <Wind className="w-3.5 h-3.5 text-[#6B21A8]" />
                  <span>Wind</span>
                  <input
                    type="range"
                    min={0}
                    max={9}
                    step={0.3}
                    value={windLevel}
                    onChange={(e) => setWindLevel(parseFloat(e.target.value))}
                    className="w-20 sm:w-24 accent-[#6B21A8] cursor-pointer"
                    aria-label="Studio wind fan speed"
                  />
                  <span className="font-mono-tabular text-[11px] text-[#5E5242] w-6 text-right">
                    {windLevel.toFixed(1)}
                  </span>
                </label>
              )}

              {!importedName && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onTickSound?.();
                      simRef.current?.triggerGust(17);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F3E8FF] hover:bg-[#E9D5FF] border border-[#6B21A8]/25 text-[#581C87] text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Wind className="w-3.5 h-3.5" />
                    <span>Gust</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onTickSound?.();
                      simRef.current?.reset();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#F2EBE0] border border-[#1E1B18]/15 text-[#1B1815] text-xs font-bold transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                </>
              )}

              {importedName ? (
                <button
                  type="button"
                  onClick={handleClearImportedObj}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#6B21A8] hover:bg-[#581C87] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Back to Live Sim</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onTickSound?.();
                    fileInputRef.current?.click();
                  }}
                  title="Import an exported .OBJ cloth mesh (e.g. from NeDO / Colab)"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#F2EBE0] border border-[#1E1B18]/18 text-[#1B1815] text-xs font-bold transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import .OBJ</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
