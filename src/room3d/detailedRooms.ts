/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { createGltfLoader } from '../utils/gltfLoader';
import { isMobileOrLowMemDevice } from '../dressup/utils/mobilePerf';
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
export function detailedRooms({ parent, standIns, shared, onReady, driveCars }: DetailedRoomsOptions): DetailedRoomsHandle {
  const isMobile = isMobileOrLowMemDevice();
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
    if (!glow && !sways) return;
    mat.customProgramCacheKey = () => `detail-${glow}-${sways}`;
    mat.onBeforeCompile = (shader: any) => {
      if (glow) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * ${glow.toFixed(3)};`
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
          // the GLB itself is unchanged). Pre-filter with Box3 so non-overlapping
          // meshes skip per-triangle checks completely on mobile.
          const doorCutBox = new THREE.Box3(
            new THREE.Vector3(2.0, 0.15, -3.7),
            new THREE.Vector3(3.1, 2.4, -3.4)
          );
          const meshBox = new THREE.Box3();
          const v = new THREE.Vector3();
          gltf.scene.traverse((o) => {
            const mesh = o as THREE.Mesh;
            if (!mesh.isMesh) return;
            const geo = mesh.geometry as THREE.BufferGeometry;
            const pos = geo.getAttribute('position');
            if (!pos) return;
            if (!geo.boundingBox) geo.computeBoundingBox();
            if (geo.boundingBox) {
              meshBox.copy(geo.boundingBox).applyMatrix4(mesh.matrixWorld);
              if (!meshBox.intersectsBox(doorCutBox)) return;
            }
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
        if (entry.area === 'museum') {
          // Excess museum gallery benches and the front-corner giant chainlink statue were removed
          // to make room for the centerpiece King Jumbo Throne: drop all three baked footprints from museum.glb.
          const removedCutBoxes = [
            new THREE.Box3(new THREE.Vector3(-5.9, 3.58, -1.72), new THREE.Vector3(-4.26, 4.24, -0.98)),
            new THREE.Box3(new THREE.Vector3(-2.82, 3.58, -2.1), new THREE.Vector3(-1.42, 4.24, -1.4)),
            new THREE.Box3(new THREE.Vector3(-4.48, 3.58, 0.06), new THREE.Vector3(-3.56, 5.4, 0.94)),
          ];
          const meshBox = new THREE.Box3();
          const v = new THREE.Vector3();
          gltf.scene.traverse((o) => {
            const mesh = o as THREE.Mesh;
            if (!mesh.isMesh) return;
            const geo = mesh.geometry as THREE.BufferGeometry;
            const pos = geo.getAttribute('position');
            if (!pos) return;
            if (!geo.boundingBox) geo.computeBoundingBox();
            if (geo.boundingBox) {
              meshBox.copy(geo.boundingBox).applyMatrix4(mesh.matrixWorld);
              if (!removedCutBoxes.some((b) => meshBox.intersectsBox(b))) return;
            }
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
              const inRemoved =
                (cx > -5.9 && cx < -4.26 && cy > 3.58 && cy < 4.24 && cz > -1.72 && cz < -0.98) ||
                (cx > -2.82 && cx < -1.42 && cy > 3.58 && cy < 4.24 && cz > -2.1 && cz < -1.4) ||
                (cx > -4.48 && cx < -3.56 && cy > 3.58 && cy < 5.4 && cz > 0.06 && cz < 0.94);
              if (inRemoved) dropped++;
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
        // Let showroom.glb, Biggs body.glb, and first frames finish before fetching outside.glb on mobile
        outsideBootTimer = window.setTimeout(() => {
          if (!disposed && !outside.asked) fetchArea(outside);
        }, 1800);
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
