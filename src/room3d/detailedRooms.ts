/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { createGltfLoader } from '../utils/gltfLoader';
import { isMobileOrLowMemDevice } from '../dressup/utils/mobilePerf';
import { useRichGraphics } from './graphicsDetail';
import { DEEPER } from './houseSize';
import { lightForGallery } from './galleryLight';
import { extractDetailedCars, type DetailedDriveCar } from './detailedCars';
import { joinPieces, TAP_ONLY_LAYER, type JoinedPieces } from './staticBatch';

// Modelled in Blender, packed by the scripts in scripts/house. Bump ?v= whenever one is rebuilt.
// Queue order is priority order on mobile: the room Biggs starts in first,
// detailed cars (outside) next, loft only when he heads upstairs.
const FILES = {
  showroom: '/assets/villa/showroom.glb?v=8',
  outside: '/assets/villa/outside.glb?v=5',
  loft: '/assets/villa/furniture.glb?v=4',
  studio: '/assets/villa/studio.glb?v=9',
  museum: '/assets/villa/museum.glb?v=3',
};
export type DetailArea = keyof typeof FILES;
export const DETAIL_AREAS = Object.keys(FILES) as DetailArea[];

/** How much of its own color a room's pieces give off, so they sit well with that room's glowing walls */
const GLOW: Partial<Record<DetailArea, number>> = { showroom: 0.05, studio: 0.16, museum: 0.08 };

/** Marks simple pieces that make way for the detailed ones of an area. Live parts (screens, glass) stay unmarked. */
export function standIn<T extends THREE.Object3D>(area: DetailArea, ...pieces: T[]): T {
  pieces.forEach((piece) => {
    piece.userData.standInFor = area;
  });
  return pieces[0];
}

/** Everything marked under `root`, by area. A marked group counts as one. */
export function findStandIns(root: THREE.Object3D): Map<DetailArea, THREE.Object3D[]> {
  const found = new Map<DetailArea, THREE.Object3D[]>();
  const look = (o: THREE.Object3D) => {
    const area = o.userData.standInFor as DetailArea | undefined;
    if (area) found.set(area, [...(found.get(area) ?? []), o]);
    else o.children.forEach(look);
  };
  look(root);
  return found;
}

export interface DetailedRoomsOptions {
  parent: THREE.Object3D;
  /** The simple pieces of each area, and what they hang from */
  standIns: { root: THREE.Object3D; pieces: Map<DetailArea, THREE.Object3D[]> }[];
  /** The scene's own materials for car lights, dark glass and lit lamps, by the name they have in the files */
  shared: Record<string, THREE.Material>;
  /** An area is up for the first time */
  onReady: (materials: THREE.MeshStandardMaterial[]) => void;
  /**
   * Cars whose detailed bodies are packed into the outside file. They are lifted out of it
   * onto their car groups when it loads, so the detailed car itself can be driven anywhere
   * instead of falling back to its simple shape. See detailedCars.ts.
   */
  driveCars?: DetailedDriveCar[];
}

export interface DetailedRoomsHandle {
  /** Says which areas are being looked at. An area's file is only fetched the first time it's needed. */
  show: (near: Record<DetailArea, boolean>) => void;
  /** Moves the plants outside. `amount` is how strong the wind is. */
  sway: (elapsed: number, amount: number) => void;
  dispose: () => void;
}

/**
 * Swaps the simple shapes the house is built from for the ones modelled in Blender. The simple ones are
 * joined per area, and are what you see until the file is in, from far away, and if it can't be loaded.
 * They always take the taps, which is far quicker to check.
 */

/**
 * Rich detail for the modelled plants (topiary, shrubs, potted trees): grows small leaf cards out of the
 * leaf surface, so the stacked clumps get a leafy, broken-up outline instead of smooth blobs.
 * Cards go into the same geometry, so there's no extra draw call. Only on capable devices and phones.
 */
function addLeafTufts(mesh: THREE.Mesh): void {
  const geo = mesh.geometry as THREE.BufferGeometry;
  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const col = geo.getAttribute('color');
  if (!pos || !nor || geo.getAttribute('uv')) return;
  // The packed files store positions as whole numbers and scale the node down to metres
  mesh.updateWorldMatrix(true, false);
  const unit = mesh.getWorldScale(new THREE.Vector3()).x || 1;
  const index = geo.getIndex();
  const triCount = Math.floor((index ? index.count : pos.count) / 3);
  if (!triCount) return;
  const stride = Math.max(1, Math.floor(triCount / 2600));
  const extra = Math.ceil(triCount / stride);
  const newPos = new Float32Array((pos.count + extra * 3) * 3);
  const newNor = new Float32Array((pos.count + extra * 3) * 3);
  const itemSize = col ? col.itemSize : 0;
  const newCol = col ? new Float32Array((pos.count + extra * 3) * itemSize) : null;
  for (let i = 0; i < pos.count; i++) {
    newPos[i * 3] = pos.getX(i);
    newPos[i * 3 + 1] = pos.getY(i);
    newPos[i * 3 + 2] = pos.getZ(i);
    newNor[i * 3] = nor.getX(i);
    newNor[i * 3 + 1] = nor.getY(i);
    newNor[i * 3 + 2] = nor.getZ(i);
    if (col && newCol) for (let k = 0; k < itemSize; k++) newCol[i * itemSize + k] = col.getComponent(i, k);
  }
  const oldIndex = index ? Array.from(index.getArray()) : Array.from({ length: pos.count }, (_, i) => i);
  const newIndex = oldIndex.slice();
  let rand = 1337;
  const next = () => ((rand = (rand * 16807) % 2147483647) / 2147483647);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const centre = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const side = new THREE.Vector3();
  const tip = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  let at = pos.count;
  for (let t = 0; t < triCount; t += stride) {
    const ia = index ? index.getX(t * 3) : t * 3;
    const ib = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const ic = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    a.fromBufferAttribute(pos, ia);
    b.fromBufferAttribute(pos, ib);
    c.fromBufferAttribute(pos, ic);
    centre.copy(a).add(b).add(c).multiplyScalar(1 / 3);
    normal.fromBufferAttribute(nor, ia).add(b.fromBufferAttribute(nor, ib)).add(c.fromBufferAttribute(nor, ic));
    if (normal.lengthSq() < 1e-8) continue;
    normal.normalize();
    // Leaves point out and a little up or down, turned differently each time
    tip.copy(normal).addScaledVector(up, (next() - 0.35) * 0.9);
    side.set(next() - 0.5, next() - 0.5, next() - 0.5).cross(tip);
    if (side.lengthSq() < 1e-8) side.crossVectors(tip, up);
    side.normalize();
    tip.normalize();
    const len = (0.045 + next() * 0.04) / unit;
    const wide = len * (0.22 + next() * 0.1);
    centre.addScaledVector(normal, 0.004 / unit);
    const mid = centre.clone().addScaledVector(tip, len * 0.5);
    const end = centre.clone().addScaledVector(tip, len);
    const l = mid.clone().addScaledVector(side, wide);
    const r = mid.clone().addScaledVector(side, -wide);
    const shade = 0.86 + next() * 0.34;
    [centre, l, end, centre, end, r].forEach((q, k) => {
      const o = (at + k) * 3;
      newPos[o] = q.x;
      newPos[o + 1] = q.y;
      newPos[o + 2] = q.z;
      newNor[o] = normal.x;
      newNor[o + 1] = normal.y + 0.25;
      newNor[o + 2] = normal.z;
      if (col && newCol) for (let j = 0; j < itemSize; j++) newCol[(at + k) * itemSize + j] = Math.min(1, col.getComponent(ia, j) * shade * (j === 1 ? 1.04 : 1));
    });
    newIndex.push(at, at + 1, at + 2, at + 3, at + 4, at + 5);
    at += 6;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(newPos.subarray(0, at * 3), 3));
  out.setAttribute('normal', new THREE.BufferAttribute(newNor.subarray(0, at * 3), 3));
  if (newCol) out.setAttribute('color', new THREE.BufferAttribute(newCol.subarray(0, at * itemSize), itemSize, col!.normalized));
  out.setIndex(newIndex);
  mesh.geometry = out;
  geo.dispose();
}

export function detailedRooms({ parent, standIns, shared, onReady, driveCars }: DetailedRoomsOptions): DetailedRoomsHandle {
  const isMobile = isMobileOrLowMemDevice();
  const rich = useRichGraphics();
  const anisotropy = isMobile ? 4 : 8;
  let disposed = false;
  let mobileLoading = false;
  const mobileQueue: (typeof areas)[number][] = [];
  const wind = { time: { value: 0 }, amount: { value: 0 } };
  const owned = new Set<THREE.Material>();
  // The detailed cars, once lifted out of the outside file onto their car groups. From then
  // on their simple shapes never draw again, wherever the car is parked or driven.
  const liftedCarGroups = new Set<THREE.Object3D>();
  let liftedGroups: THREE.Group[] = [];

  const areas = DETAIL_AREAS.map((area) => ({
    area,
    asked: false,
    want: false,
    detailed: false,
    // When this area last stopped being wanted (mobile unload grace, below)
    hiddenSince: 0,
    scene: null as THREE.Object3D | null,
    simple: standIns.flatMap(({ root, pieces }) => {
      const mine = pieces.get(area);
      if (!mine) return [];
      // A drivable car's pieces join under the car itself, so its simple body travels with it
      const byRoot = new Map<THREE.Object3D, THREE.Object3D[]>();
      mine.forEach((piece) => {
        let at: THREE.Object3D | null = piece;
        while (at && !at.userData.driveVehicle) at = at.parent;
        const joinRoot = at ?? root;
        byRoot.set(joinRoot, [...(byRoot.get(joinRoot) ?? []), piece]);
      });
      return [...byRoot.entries()].map(([joinRoot, group]) => ({ root: joinRoot, ...joinPieces(joinRoot, group) }));
    }) as (JoinedPieces & { root: THREE.Object3D })[],
  }));

  const paint = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    // More metal than this and the sky washes the paint out
    roughness: 0.24,
    metalness: 0.48,
    clearcoat: 1.0,
    clearcoatRoughness: 0.035,
    envMapIntensity: 1.28,
  });
  owned.add(paint);

  /** A little light of its own for a room's pieces, and wind for the plants outside */
  const dress = (mat: THREE.Material, area: DetailArea) => {
    const glow = GLOW[area] ?? 0;
    const sways = area === 'outside' && mat.name === 'leaf';
    // Rich detail: leaf clumps get mottled light and shade, furniture fabrics a soft cloth sheen
    const richLeaf = rich && mat.name === 'leaf';
    const richCloth = rich && ['plush', 'satin', 'leather', 'velvet', 'linen', 'throw', 'cloth'].includes(mat.name);
    const richMetal = rich && ['metal', 'gold', 'chrome'].includes(mat.name);
    if (richMetal) {
      const m = mat as THREE.MeshStandardMaterial;
      m.envMapIntensity = Math.max(m.envMapIntensity ?? 1, 2.0);
      m.roughness = Math.min(m.roughness ?? 0.26, 0.12);
    }
    if (!glow && !sways && !richLeaf && !richCloth) return;
    mat.customProgramCacheKey = () => `detail-${glow}-${sways}${richLeaf ? '-leaf' : ''}${richCloth ? '-cloth' : ''}`;
    mat.onBeforeCompile = (shader: any) => {
      if (richLeaf) {
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vLeafAt;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vLeafAt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLeafAt;');
      }
      if (glow) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * ${glow.toFixed(3)};`
        );
      }
      if (richLeaf) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
  {
    vec3 leafP = (vec4(vLeafAt, 1.0)).xyz;
    float mottle = sin(leafP.x * 37.0 + leafP.y * 11.0) * sin(leafP.z * 31.0 - leafP.y * 23.0) * 0.5 + 0.5;
    float fine = sin(leafP.x * 91.0 + leafP.z * 67.0) * sin(leafP.y * 83.0 + leafP.x * 29.0) * 0.5 + 0.5;
    diffuseColor.rgb *= 0.78 + 0.34 * mottle + 0.12 * fine;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 1.18, 0.72), smoothstep(0.62, 0.95, mottle) * 0.5);
  }`
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
  {
    float leafRim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
    reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.9, 1.15, 0.45) * leafRim * 0.35;
  }`
        );
      }
      if (richCloth) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
  {
    float clothRim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.2);
    reflectedLight.indirectSpecular += diffuseColor.rgb * clothRim * 0.28 + vec3(0.04) * clothRim;
  }`
        );
      }
      if (sways) {
        shader.uniforms.windTime = wind.time;
        shader.uniforms.windAmount = wind.amount;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float windTime;\nuniform float windAmount;')
          .replace(
            '#include <begin_vertex>',
            // Tufts bend from the ground, and the ones by the door from the top of their pots
            `#include <begin_vertex>
  vec3 leafAt = (modelMatrix * vec4(transformed, 1.0)).xyz;
  float leafUp = leafAt.y > 0.78 ? leafAt.y - 0.78 : max(0.0, leafAt.y - 0.06);
  float bend = sin(windTime * 2.2 + leafAt.x * 1.9 + leafAt.z * 1.3) * windAmount * leafUp * 1.6;
  transformed.x += bend / length(modelMatrix[0].xyz);`
          );
      }
    };
  };

  const drop = (scene: THREE.Object3D) => {
    scene.removeFromParent();
    const materials = new Set<THREE.Material>();
    scene.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return;
      (o as THREE.Mesh).geometry.dispose();
      materials.add((o as THREE.Mesh).material as THREE.Material);
    });
    const kept = new Set(Object.values(shared));
    const pictures = new Set<THREE.Texture>();
    materials.forEach((mat) => {
      if (kept.has(mat)) return;
      const sm = mat as THREE.MeshStandardMaterial;
      [sm.map, sm.normalMap, sm.roughnessMap, sm.metalnessMap, sm.aoMap, sm.emissiveMap].forEach(
        (tex) => tex && pictures.add(tex)
      );
      mat.dispose();
    });
    pictures.forEach((tex) => {
      // Phones only give the memory back once the picture itself is closed
      (tex.image as Partial<ImageBitmap> | undefined)?.close?.();
      tex.dispose();
    });
  };

  const swap = (entry: (typeof areas)[number], detailed: boolean, force = false) => {
    // `force` on first load: entry.detailed starts false, so a file that
    // lands while its area is not wanted would otherwise never apply the
    // swap — for the outside file that left the lifted detailed cars
    // drawing ON TOP of their simple shapes (double car pop-in).
    if (!entry.scene || (entry.detailed === detailed && !force)) return;
    entry.detailed = detailed;
    entry.scene.visible = detailed;
    entry.simple.forEach(({ root, joined, loose }) => {
      // A lifted detailed car travels with its group, so its simple shape stays hidden
      // even when the rest of the outside is shown simple. A car whose detailed body
      // never lifted (extraction found nothing for it) is the opposite: its detailed
      // shape stays parked in the outside file, so its simple shape must always draw
      // and travel with it — hiding it here is what made a driven car vanish.
      const carDrawn = liftedCarGroups.has(root);
      const unliftedCar = Boolean(root.userData.driveVehicle) && !carDrawn;
      joined.forEach((mesh) => {
        mesh.visible = unliftedCar || (!detailed && !carDrawn);
      });
      loose.forEach((mesh) => mesh.layers.set(!unliftedCar && (detailed || carDrawn) ? TAP_ONLY_LAYER : 0));
    });
  };

  const finishMobileLoad = () => {
    if (!isMobile) return;
    mobileLoading = false;
    while (mobileQueue.length > 0 && !disposed) {
      const next = mobileQueue.shift()!;
      if (next.scene) continue;
      if (!next.want) {
        next.asked = false;
        continue;
      }
      startFetch(next);
      return;
    }
  };

  const startFetch = (entry: (typeof areas)[number]) => {
    if (isMobile) mobileLoading = true;
    createGltfLoader().load(
      FILES[entry.area],
      (gltf) => {
        if (disposed) {
          drop(gltf.scene);
          entry.asked = false;
          finishMobileLoad();
          return;
        }
        // Arriving after the camera already moved on is fine: it stays hidden
        // under the unload grace below instead of being dropped and re-parsed
        // (0.6–1.3MB of GLB plus its textures) on the way back.
        // The detailed cars come out of the outside file first, while its finishes still
        // have their packed names, and are dressed below like everything else in it.
        const lifted =
          entry.area === 'outside' && driveCars?.length ? extractDetailedCars(gltf.scene, driveCars) : null;
        if (lifted) {
          lifted.lifted.forEach((g) => liftedCarGroups.add(g));
          liftedGroups = lifted.groups;
        }
        const materials = new Set<THREE.MeshStandardMaterial>();
        const dressedMats = new Set<THREE.Material>();
        const disposedMats = new Set<THREE.Material>();
        const toDress: THREE.Mesh[] = [...(lifted?.meshes ?? [])];
        gltf.scene.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) toDress.push(o as THREE.Mesh);
        });
        toDress.forEach((mesh) => {
          const own = mesh.material as THREE.MeshStandardMaterial;
          const other = own.name === 'paint' ? paint : shared[own.name];
          if (other) {
            if (!disposedMats.has(own)) {
              disposedMats.add(own);
              own.dispose();
            }
            mesh.material = other;
          } else if (!dressedMats.has(own)) {
            dressedMats.add(own);
            const mapAniso = isMobile ? 2 : anisotropy;
            if (own.map) own.map.anisotropy = anisotropy;
            if (own.normalMap) own.normalMap.anisotropy = mapAniso;
            if (own.roughnessMap) own.roughnessMap.anisotropy = mapAniso;
            if (own.metalnessMap) own.metalnessMap.anisotropy = mapAniso;
            if (own.aoMap) own.aoMap.anisotropy = mapAniso;
            if (own.name === 'gloss') {
              own.roughness = Math.min(own.roughness ?? 0.2, 0.1);
              own.envMapIntensity = 1.35;
            } else if (own.name === 'metal' || own.name === 'gold' || own.name === 'chrome') {
              own.roughness = Math.min(own.roughness ?? 0.26, 0.14);
              own.envMapIntensity = 1.65;
            }
            dress(own, entry.area);
            if (entry.area === 'museum') lightForGallery(own);
          }
          if (!shared[own.name]) materials.add(mesh.material as THREE.MeshStandardMaterial);
          if (rich && own.name === 'leaf') addLeafTufts(mesh);
          mesh.castShadow = !isMobile && own.name !== 'lamp';
          mesh.receiveShadow = true;
          mesh.raycast = () => {};
        });
        gltf.scene.visible = false;
        // Everything outside is at the front, and that has moved
        if (entry.area === 'outside') gltf.scene.position.z = DEEPER;
        parent.add(gltf.scene);
        gltf.scene.updateMatrixWorld(true);
        if (entry.area === 'showroom') {
          // The showroom mirror is the blank room doorway now: drop the detailed
          // file's old mirror frame triangles out of the opening (text-only fix,
          // the GLB itself is unchanged).
          const v = new THREE.Vector3();
          gltf.scene.traverse((o) => {
            const mesh = o as THREE.Mesh;
            if (!mesh.isMesh) return;
            const geo = mesh.geometry as THREE.BufferGeometry;
            const pos = geo.getAttribute('position');
            if (!pos) return;
            const index = geo.getIndex();
            const triCount = Math.floor((index ? index.count : pos.count) / 3);
            const keep: number[] = [];
            let dropped = 0;
            for (let tri = 0; tri < triCount; tri++) {
              let cx = 0, cy = 0, cz = 0;
              for (let k = 0; k < 3; k++) {
                const vi = index ? index.getX(tri * 3 + k) : tri * 3 + k;
                v.fromBufferAttribute(pos, vi).applyMatrix4(mesh.matrixWorld);
                cx += v.x / 3; cy += v.y / 3; cz += v.z / 3;
              }
              if (cx > 2.0 && cx < 3.1 && cy > 0.15 && cy < 2.4 && cz > -3.7 && cz < -3.4) dropped++;
              else for (let k = 0; k < 3; k++) keep.push(index ? index.getX(tri * 3 + k) : tri * 3 + k);
            }
            if (dropped) geo.setIndex(keep);
          });
        }
        gltf.scene.traverse((o) => {
          o.matrixAutoUpdate = false;
        });
        entry.scene = gltf.scene;
        if (!entry.want) entry.hiddenSince = performance.now();
        swap(entry, entry.want, true);
        onReady([...materials]);
        finishMobileLoad();
      },
      undefined,
      () => {
        entry.asked = false;
        finishMobileLoad();
      }
    );
  };

  const fetchArea = (entry: (typeof areas)[number]) => {
    entry.asked = true;
    // One GLB parse at a time on mobile, outside included: parallel meshopt
    // decodes + texture uploads were a boot hitch. Queue order (showroom,
    // outside, loft…) keeps detailed cars second, still detailed on arrival.
    if (isMobile && mobileLoading) {
      if (!mobileQueue.includes(entry)) mobileQueue.push(entry);
      return;
    }
    startFetch(entry);
  };

  // The detailed cars live in the outside file and are on show from the
  // first frame (driveway, garage, chase view), so start that fetch now,
  // while the scene is still being built, instead of on the first
  // rendered frame's show() — every head start is less time the simple
  // stand-in cars are seen before the detailed ones swap in.
  let outsideBootTimer = 0;
  if (driveCars?.length) {
    const outside = areas.find((entry) => entry.area === 'outside');
    if (outside && !outside.asked) {
      if (isMobile) {
        // Let the first frame & base textures finish uploading before parsing outside.glb on mobile
        outsideBootTimer = window.setTimeout(() => {
          if (!disposed && !outside.asked) fetchArea(outside);
        }, 500);
      } else {
        fetchArea(outside);
      }
    }
  }

  return {
    show: (near) => {
      const now = performance.now();
      areas.forEach((entry) => {
        const want = Boolean(near[entry.area]);
        entry.want = want;
        if (want) entry.hiddenSince = 0;
        else if (!entry.hiddenSince) entry.hiddenSince = now;
        if (want && !entry.asked) fetchArea(entry);
        swap(entry, want);
      });
      if (!isMobile) return;
      // On mobile, unload hidden indoor GLBs (closing their ImageBitmaps) so all 5 Blender scenes
      // never stack in RAM. Keep `outside` resident once loaded because lifted drivable cars share
      // its materials. But dropping the instant an area leaves view meant stepping across the
      // studio/museum boundary — or driving to Nashville and back — re-fetched and re-parsed
      // 0.6–3.4MB of GLB every time. So a hidden area gets a 20s grace, and at most one hidden
      // area stays resident (the most recently seen); the rest unload as before.
      const hidden = areas
        .filter((entry) => !entry.want && entry.scene && entry.area !== 'outside')
        .sort((a, b) => b.hiddenSince - a.hiddenSince);
      hidden.forEach((entry, i) => {
        if (i === 0 && now - entry.hiddenSince < 5000) return;
        drop(entry.scene!);
        entry.scene = null;
        entry.asked = false;
        entry.detailed = false;
      });
    },
    sway: (elapsed, amount) => {
      wind.time.value = elapsed;
      wind.amount.value = amount;
    },
    dispose: () => {
      disposed = true;
      window.clearTimeout(outsideBootTimer);
      mobileQueue.length = 0;
      areas.forEach(({ scene }) => scene && drop(scene));
      // Lifted car geometry; its materials are the outside file's, dropped with it above
      liftedGroups.forEach((group) => {
        group.removeFromParent();
        group.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose();
        });
      });
      liftedGroups = [];
      owned.forEach((mat) => mat.dispose());
    },
  };
}
