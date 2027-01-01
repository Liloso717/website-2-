import * as THREE from 'three';
import { createGltfLoader } from '../utils/gltfLoader';
import { extractCanvasRgbaAndRelease, isMobileOrLowMemDevice, releaseCanvas } from '../dressup/utils/mobilePerf';

/**
 * Biggs's sculpted 3D body, made from his own picture and fitted to the joints in buildCharacter.ts by
 * scripts/character/fit_biggs_body.py. It wears the tank and tiger shorts.
 */

// Bump ?v= whenever body.glb is rebuilt, so phones skip the cached copy.
const BODY_URL = '/assets/biggs-3d/body.glb?v=5';

export type BodyArea = 'Belly' | 'Chest' | 'Deltoid' | 'Arm' | 'Shorts' | 'Leg' | 'Shoe';

export interface LoadBiggsBodyOptions {
  /** Cap texture width/height in px to keep GPU RAM low on mobile/tablet devices. */
  maxTextureSize?: number;
}

export interface BiggsBody {
  /** Face, locs and shades */
  head: THREE.Object3D;
  hands: THREE.Object3D;
  /** With his chain and pendant */
  neck: THREE.Object3D;
  /** Everything else, his tank and shorts included */
  outfit: THREE.Object3D;
  /** The joints, in the order his clothes expect them */
  bones: THREE.Object3D[];
  /** Leaves out the parts of him that clothes cover */
  cover: (areas: BodyArea[]) => void;
  /** Rests his locs, chain and pendant on top of a shirt. 0 = no shirt, 1 = a tee */
  setShirtRoom: (room: number) => void;
  /** 0 = his big grin, 1 = lips together */
  setMouth: (closed: number) => void;
  dispose: () => void;
}

function disposeTextureBacking(tex: THREE.Texture | null | undefined): void {
  if (!tex) return;
  const img = tex.image as (HTMLCanvasElement | ImageBitmap | undefined);
  if (img && typeof HTMLCanvasElement !== 'undefined' && img instanceof HTMLCanvasElement) {
    releaseCanvas(img);
  } else if (img && typeof (img as ImageBitmap).close === 'function') {
    try {
      (img as ImageBitmap).close();
    } catch {
      // Ignore already-closed ImageBitmap
    }
  }
  tex.dispose();
}

function shrinkTextureIfNeeded(
  tex: THREE.Texture | null | undefined,
  maxSize: number,
  anisotropy: number,
  isMobile: boolean,
  createdCanvases: HTMLCanvasElement[]
): THREE.Texture | null | undefined {
  if (!tex) return tex;
  tex.anisotropy = Math.min(tex.anisotropy || anisotropy, anisotropy);
  const img = tex.image as (HTMLImageElement | ImageBitmap | HTMLCanvasElement | undefined);
  if (!img) return tex;
  const w = (img as HTMLImageElement).naturalWidth || img.width || 0;
  const h = (img as HTMLImageElement).naturalHeight || img.height || 0;
  const largest = Math.max(w, h);
  if (!largest || largest <= maxSize) return tex;
  const scale = maxSize / largest;
  const nw = Math.max(1, Math.round(w * scale));
  const nh = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement('canvas');
  canvas.width = nw;
  canvas.height = nh;
  const ctx = canvas.getContext('2d', isMobile ? { willReadFrequently: true } : undefined) || canvas.getContext('2d');
  if (!ctx) {
    releaseCanvas(canvas);
    return tex;
  }
  try {
    ctx.drawImage(img as CanvasImageSource, 0, 0, nw, nh);
  } catch {
    releaseCanvas(canvas);
    return tex;
  }
  if (isMobile) {
    const baked = extractCanvasRgbaAndRelease(canvas);
    if (baked) {
      const dt = new THREE.DataTexture(baked.data, baked.width, baked.height, THREE.RGBAFormat, THREE.UnsignedByteType);
      dt.colorSpace = tex.colorSpace;
      dt.channel = tex.channel;
      dt.flipY = tex.flipY;
      dt.wrapS = tex.wrapS;
      dt.wrapT = tex.wrapT;
      dt.repeat.copy(tex.repeat);
      dt.offset.copy(tex.offset);
      dt.rotation = tex.rotation;
      dt.center.copy(tex.center);
      dt.generateMipmaps = true;
      dt.minFilter = THREE.LinearMipmapLinearFilter;
      dt.magFilter = THREE.LinearFilter;
      dt.anisotropy = anisotropy;
      dt.needsUpdate = true;
      return dt;
    }
    return tex;
  }
  if (typeof (img as ImageBitmap).close === 'function') {
    try {
      (img as ImageBitmap).close();
    } catch {
      // Ignore already-closed ImageBitmap
    }
  }
  tex.image = canvas;
  tex.needsUpdate = true;
  createdCanvases.push(canvas);
  return tex;
}

function collectMaterialTextures(mat: THREE.Material): (THREE.Texture | null | undefined)[] {
  const m = mat as THREE.MeshStandardMaterial;
  return [m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.aoMap, m.emissiveMap];
}

/** Hangs the body on `joints` (by name) under `root`. Null if it can't be loaded, so the simple Biggs stays. */
export function loadBiggsBody(
  root: THREE.Object3D,
  joints: Record<string, THREE.Object3D>,
  options?: LoadBiggsBodyOptions
): Promise<BiggsBody | null> {
  const isMobile = isMobileOrLowMemDevice();
  const maxColorSize = options?.maxTextureSize ?? (isMobile ? 1024 : 2048);
  const maxDataSize = Math.min(maxColorSize, isMobile ? 512 : 1024);
  const anisotropy = isMobile ? 4 : 8;

  return new Promise((resolve) => {
    createGltfLoader().load(
      BODY_URL,
      (gltf) => {
        const createdCanvases: HTMLCanvasElement[] = [];
        const found: THREE.SkinnedMesh[] = [];
        const cleanupAll = () => {
          found.forEach((mesh) => {
            mesh.removeFromParent();
            mesh.geometry?.dispose();
            mesh.skeleton?.dispose();
          });
          const seenMats = new Set<THREE.Material>();
          gltf.scene.traverse((o) => {
            const m = o as THREE.Mesh;
            if (m.isMesh) {
              m.geometry?.dispose();
              if (Array.isArray(m.material)) m.material.forEach((mat) => seenMats.add(mat));
              else if (m.material) seenMats.add(m.material as THREE.Material);
            }
          });
          found.forEach((mesh) => {
            if (Array.isArray(mesh.material)) mesh.material.forEach((mat) => seenMats.add(mat));
            else if (mesh.material) seenMats.add(mesh.material as THREE.Material);
          });
          const seenTex = new Set<THREE.Texture>();
          seenMats.forEach((mat) => {
            collectMaterialTextures(mat).forEach((tex) => {
              if (tex) seenTex.add(tex);
            });
            mat.dispose();
          });
          seenTex.forEach((tex) => disposeTextureBacking(tex));
          createdCanvases.forEach((c) => releaseCanvas(c));
          createdCanvases.length = 0;
        };

        try {
          const parts: Record<string, THREE.Object3D> = {};
          gltf.scene.traverse((o) => {
            if ((o as THREE.SkinnedMesh).isSkinnedMesh) found.push(o as THREE.SkinnedMesh);
          });
          // Keep color albedo sharp while capping secondary normal/AO/roughness maps so GPU RAM stays lean.
          // Map original -> resized texture so shared ORM textures (roughnessMap/metalnessMap/aoMap on BiggsHead)
          // are resized ONCE and never drawn from a closed ImageBitmap.
          const remappedTextures = new Map<THREE.Texture, THREE.Texture>();
          const retiredTextures = new Set<THREE.Texture>();
          const seenMaterials = new Set<THREE.Material>();
          const resizeSlot = (
            sm: THREE.MeshStandardMaterial,
            slot: 'map' | 'normalMap' | 'roughnessMap' | 'metalnessMap' | 'aoMap' | 'emissiveMap',
            limit: number
          ) => {
            const orig = sm[slot];
            if (!orig) return;
            const existing = remappedTextures.get(orig);
            if (existing) {
              sm[slot] = existing;
              return;
            }
            const nextTex = shrinkTextureIfNeeded(orig, limit, anisotropy, isMobile, createdCanvases) || orig;
            remappedTextures.set(orig, nextTex);
            sm[slot] = nextTex;
            if (nextTex !== orig) {
              retiredTextures.add(orig);
            }
          };

          found.forEach((mesh) => {
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            mats.forEach((mat) => {
              if (!mat || seenMaterials.has(mat)) return;
              seenMaterials.add(mat);
              const sm = mat as THREE.MeshStandardMaterial;
              if (sm.name === 'BiggsGold') {
                sm.envMapIntensity = 1.85;
              } else if (sm.name === 'BiggsHead') {
                sm.envMapIntensity = 1.0;
                // BiggsHead's baked AO averages ~0.58 vs ~0.84 on the body texture;
                // soften aoMapIntensity so his face, neck, and locs match his shoulders and never turn dark.
                sm.aoMapIntensity = 0.42;
              }
              resizeSlot(sm, 'map', maxColorSize);
              (['normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'] as const).forEach((slot) => {
                resizeSlot(sm, slot, maxDataSize);
              });
            });
          });
          // Dispose replaced textures/bitmaps only after every material slot has been swapped
          retiredTextures.forEach((tex) => disposeTextureBacking(tex));

          // Big enough for any pose, so it never drops out of view
          const reach = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.7);
          found.forEach((mesh) => {
            const { bones, boneInverses } = mesh.skeleton;
            const mine = bones.map((bone) => {
              const joint = joints[bone.name];
              if (!joint) throw new Error(`Missing joint ${bone.name}`);
              return joint;
            });
            mesh.removeFromParent();
            mesh.position.set(0, 0, 0);
            mesh.bind(new THREE.Skeleton(mine, boneInverses), new THREE.Matrix4());
            mesh.boundingSphere = reach;
            mesh.castShadow = !isMobile || mesh.name === 'BiggsBody' || mesh.name === 'BiggsHead';
            mesh.receiveShadow = true;
            // Taps land on the simple shapes underneath, which are far quicker to check
            mesh.raycast = () => {};
            parts[mesh.name] = mesh;
          });
          const { BiggsHead: head, BiggsHands: hands, BiggsNeck: neck, BiggsBody: outfit, BiggsChain: chain } = parts;
          if (!head || !hands || !neck || !outfit || !chain) throw new Error('Part missing');
          chain.visible = false;
          root.add(head, hands, neck, outfit, chain);
          const skin = outfit as THREE.SkinnedMesh;
          const all = skin.geometry.index ? skin.geometry.index.array.slice() : null;
          const areas = (skin.userData.areas ?? {}) as Record<BodyArea, [number, number]>;
          resolve({
            head,
            hands,
            neck,
            outfit,
            bones: skin.skeleton.bones,
            cover: (covered) => {
              if (!all) return;
              const kept = (Object.keys(areas) as BodyArea[])
                .filter((area) => !covered.includes(area) && Array.isArray(areas[area]))
                .map((area) => all.slice(areas[area][0], areas[area][0] + areas[area][1]));
              const IndexArrayCtor = all.constructor as new (length: number) => Uint16Array | Uint32Array;
              const next = new IndexArrayCtor(kept.reduce((n, run) => n + run.length, 0));
              let at = 0;
              kept.forEach((run) => {
                next.set(run, at);
                at += run.length;
              });
              skin.geometry.setIndex(new THREE.BufferAttribute(next, 1));
            },
            setShirtRoom: (room) => {
              chain.visible = room > 0;
              [head, neck, chain].forEach((o) => {
                if (o.morphTargetInfluences) o.morphTargetInfluences[0] = room;
              });
            },
            setMouth: (closed) => {
              if (head.morphTargetInfluences) head.morphTargetInfluences[1] = closed;
            },
            dispose: cleanupAll,
          });
        } catch {
          cleanupAll();
          resolve(null);
        }
      },
      undefined,
      () => resolve(null)
    );
  });
}

/**
 * What his mouth is doing: he grins, eases off, and grins again. With music on he mouths along,
 * and asleep his lips stay together.
 */
export function mouthAt(seconds: number, mood: 'calm' | 'music' | 'asleep' = 'calm'): number {
  if (mood === 'asleep') return 1;
  if (mood === 'music') {
    const beat = Math.sin(seconds * 9.2) * Math.sin(seconds * 3.1 + 0.6);
    return 0.42 + beat * 0.38 + Math.sin(seconds * 14.7) * 0.08;
  }
  // Two slow waves that never line up, so it doesn't look like a loop
  const wave = Math.sin(seconds * 0.55 - 1.4) + 0.55 * Math.sin(seconds * 0.23 + 0.9);
  const eased = Math.min(1, Math.max(0, wave * 0.9 + 0.35));
  return eased * eased * (3 - 2 * eased) * 0.94;
}

/** Just his joints, in the same places as in the villa, for scenes that only need him standing */
export function buildBiggsJoints(): { root: THREE.Group; joints: Record<string, THREE.Object3D> } {
  const root = new THREE.Group();
  const joints: Record<string, THREE.Object3D> = {};
  const joint = (name: string, parent: THREE.Object3D, x: number, y: number, z: number) => {
    const o = new THREE.Group();
    o.position.set(x, y, z);
    parent.add(o);
    joints[name] = o;
    return o;
  };
  const pelvis = joint('Pelvis', root, 0, 0.82, 0);
  const torso = joint('Torso', pelvis, 0, 0.08, 0);
  const head = joint('Head', torso, 0, 0.49, 0);
  joint('Locs', head, 0, 0.18, 0);
  ([['L', -1], ['R', 1]] as [string, number][]).forEach(([S, side]) => {
    const arm = joint(`Arm${S}`, torso, side * 0.225, 0.39, 0);
    const forearm = joint(`Forearm${S}`, arm, 0, -0.24, 0);
    const palm = joint(`Palm${S}`, joint(`Wrist${S}`, forearm, 0, -0.215, 0), 0, -0.024, 0);
    const thumb = joint(`ThumbBase${S}`, palm, -side * 0.014, -0.026, 0.034);
    joint(`ThumbTip${S}`, thumb, 0, -0.03, 0.016);
    ([['Index', 0.024, 0.036], ['Middle', 0.008, 0.04], ['Ring', -0.009, 0.037], ['Pinky', -0.025, 0.029]] as [string, number, number][]).forEach(
      ([finger, z, length]) => joint(`${finger}Mid${S}`, joint(`${finger}Base${S}`, palm, 0, -0.068, z), 0, -length, 0)
    );
    const leg = joint(`Leg${S}`, pelvis, side * 0.105, -0.02, 0);
    joints[`Foot${S}`] = joint(`Shin${S}`, leg, 0, -0.36, 0);
  });
  return { root, joints };
}
