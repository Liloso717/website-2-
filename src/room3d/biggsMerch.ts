import * as THREE from 'three';
import { createGltfLoader } from '../utils/gltfLoader';
import { getShopCatalog, type ShopProduct } from '../services/shopifyShop';
import {
  extractCanvasRgbaAndRelease,
  isMobileOrLowMemDevice,
  releaseCanvas,
} from '../dressup/utils/mobilePerf';
import type { BiggsBody, BodyArea } from './biggsBody';

/**
 * Official Shopify merch as real 3D clothes on Biggs. The shapes (public/assets/biggs-3d/merch.glb) are made by
 * scripts/character/make_merch_clothes.py, one per Printful blank. The product's own front and back photos go on
 * top. Shopify photo file names say which blank they show, so a new product on a known blank needs no code change.
 */

// Bump ?v= whenever merch.glb is rebuilt, so phones skip the cached copy.
const CLOTHES_URL = '/assets/biggs-3d/merch.glb?v=3';
const SAVED_FIT = 'biggs-3d-merch';
const FIT_CHANGED = 'biggs-merch-fit';

function getPhotoSize(): number {
  return isMobileOrLowMemDevice() ? 768 : 1024;
}

export type MerchPart = 'top' | 'bottom' | 'under' | 'head';
type Face = 'front' | 'back';

interface Piece {
  part: MerchPart;
  covers: BodyArea[];
  /** How far his locs and chain lift to rest on it. 1 = a tee */
  room?: number;
}

const PIECES: Record<string, Piece> = {
  tee: { part: 'top', covers: ['Belly', 'Chest', 'Deltoid'], room: 1 },
  football: { part: 'top', covers: ['Belly', 'Chest', 'Deltoid'], room: 1.3 },
  basketball: { part: 'top', covers: ['Belly'], room: 0.95 },
  'fitted-long': { part: 'top', covers: ['Belly', 'Chest', 'Deltoid', 'Arm'], room: 0.75 },
  'quarter-zip': { part: 'top', covers: ['Belly', 'Chest', 'Deltoid', 'Arm'], room: 1.05 },
  hockey: { part: 'top', covers: ['Belly', 'Chest', 'Deltoid', 'Arm'], room: 1.35 },
  'athletic-shorts': { part: 'bottom', covers: ['Shorts'] },
  'mesh-shorts': { part: 'bottom', covers: ['Shorts'] },
  'wide-pants': { part: 'bottom', covers: ['Shorts', 'Leg'] },
  boxers: { part: 'under', covers: ['Shorts'] },
  beanie: { part: 'head', covers: [] },
  bandana: { part: 'head', covers: [] },
};

/** Photo file names start with one of these. Longest first, so the closest match wins */
const BLANKS: [name: string, piece: string][] = [
  ['all-over-print-unisex-athletic-long-shorts', 'athletic-shorts'],
  ['all-over-print-recycled-unisex-mesh-shorts', 'mesh-shorts'],
  ['all-over-print-recycled-hockey-fan-jersey', 'hockey'],
  ['all-over-print-premium-basketball-jersey', 'basketball'],
  ['unisex-knitted-quarter-zip-sweater', 'quarter-zip'],
  ['all-over-print-boxy-football-jersey', 'football'],
  ['all-over-print-unisex-wide-leg-pants', 'wide-pants'],
  ['all-over-print-boxer-briefs', 'boxers'],
  ['mens-fitted-long-sleeve-shirt', 'fitted-long'],
  ['all-over-print-bandana', 'bandana'],
  ['all-over-print-beanie', 'beanie'],
  ['unisex-classic-tee', 'tee'],
];

const VIEWS: Record<Face, string[]> = {
  front: ['front', 'right-front', 'left-front'],
  back: ['back', 'left-back', 'right-back'],
};
/** The views each blank has a fit for, when it isn't simply front and back */
const TURNED: Record<string, string[]> = {
  hockey: ['right-front', 'left-back'],
  'mesh-shorts': ['front', 'back', 'left-front', 'right-back'],
};

interface MerchPhoto {
  blank: string;
  view: string;
  src: string;
}

export interface WearableMerch {
  itemId: string;
  piece: string;
  part: MerchPart;
  photos: Record<Face, MerchPhoto>;
}

/** Shopify names look like `<blank>-<color>-<view>-<code>.jpg` */
function readPhoto(url: string, src: string): (MerchPhoto & { piece: string }) | null {
  let file: string;
  try {
    file = new URL(url).pathname.split('/').pop() ?? '';
  } catch {
    return null;
  }
  const name = file.toLowerCase().replace(/\.[a-z]+$/, '').replace(/-[0-9a-f]{8,}(_.*)?$/, '');
  const blank = BLANKS.find(([start]) => name.startsWith(start));
  const view = name.match(/-((?:left|right)-(?:front|back)|front|back)$/)?.[1];
  return blank && view ? { blank: blank[0], piece: blank[1], view, src } : null;
}

/** How this product is worn in 3D, or null if its blank has no 3D shape yet */
export function getWearableMerch(product: ShopProduct): WearableMerch | null {
  const photoSize = getPhotoSize();
  const photos = (product.images ?? [])
    .map((img) => (img.url && img.proxyUrl ? readPhoto(img.url, `${img.proxyUrl}${img.proxyUrl.includes('?') ? '&' : '?'}w=${photoSize}`) : null))
    .filter((p): p is MerchPhoto & { piece: string } => p !== null);
  if (!photos.length) return null;
  const { piece } = photos[0];
  const views = TURNED[piece] ?? ['front', 'back'];
  const find = (face: Face) => {
    for (const view of VIEWS[face]) {
      if (!views.includes(view)) continue;
      const hit = photos.find((p) => p.piece === piece && p.view === view);
      if (hit) return hit;
    }
    return null;
  };
  const front = find('front');
  const back = find('back');
  // One-sided prints, like the bandana, use the same photo all round
  const spare = front ?? back;
  if (!spare || (PIECES[piece].part !== 'head' && (!front || !back))) return null;
  return { itemId: product.itemId, piece, part: PIECES[piece].part, photos: { front: front ?? spare, back: back ?? spare } };
}

// ---------------------------------------------------------------- shapes and photos
// Cache ONLY the raw compressed GLB bytes (~1.3 MB) — never share live Three.js
// geometries/textures across separate WebGLRenderer contexts or hold all 48 maps in GPU RAM.
let clothesBuffer: Promise<ArrayBuffer> | null = null;
const plain = (name: string) => name.replace(/[^a-z0-9]/gi, '').toLowerCase();

function loadClothesBuffer(): Promise<ArrayBuffer> {
  clothesBuffer ??= fetch(CLOTHES_URL)
    .then((res) => {
      if (!res.ok) throw new Error(`Failed to fetch merch shapes (${res.status})`);
      return res.arrayBuffer();
    })
    .catch((error) => {
      clothesBuffer = null; // try again next time
      throw error;
    });
  return clothesBuffer;
}

function disposeTextureAndBacking(tex: THREE.Texture | null | undefined): void {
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

function shrinkMap(tex: THREE.Texture | null | undefined, maxSize: number, anisotropy: number): void {
  if (!tex) return;
  tex.anisotropy = Math.min(tex.anisotropy || anisotropy, anisotropy);
  const img = tex.image as (HTMLImageElement | ImageBitmap | HTMLCanvasElement | undefined);
  if (!img) return;
  const w = (img as HTMLImageElement).naturalWidth || img.width || 0;
  const h = (img as HTMLImageElement).naturalHeight || img.height || 0;
  const largest = Math.max(w, h);
  if (!largest || largest <= maxSize) return;
  const scale = maxSize / largest;
  const nw = Math.max(1, Math.round(w * scale));
  const nh = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement('canvas');
  canvas.width = nw;
  canvas.height = nh;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    releaseCanvas(canvas);
    return;
  }
  ctx.drawImage(img as CanvasImageSource, 0, 0, nw, nh);
  if (typeof (img as ImageBitmap).close === 'function') {
    try {
      (img as ImageBitmap).close();
    } catch {
      // Ignore already-closed ImageBitmap
    }
  }
  tex.image = canvas;
  tex.needsUpdate = true;
}

interface ExtractedShape {
  geometry: THREE.BufferGeometry;
  /** Names of the joints it hangs from, in the order its points refer to them */
  bones: string[];
  boneInverses: THREE.Matrix4[];
  normalMap: THREE.Texture | null;
  aoMap: THREE.Texture | null;
}

/**
 * Parses merch.glb for ONLY the requested garment keys so each WebGL context owns
 * its own isolated GPU resources and immediately disposes the ~44 unused textures.
 */
async function extractShapes(wantedKeys: Set<string>): Promise<Map<string, ExtractedShape>> {
  const buf = await loadClothesBuffer();
  const isMobile = isMobileOrLowMemDevice();
  const maxMapSize = isMobile ? 512 : 768;
  const anisotropy = isMobile ? 4 : 8;

  return new Promise<Map<string, ExtractedShape>>((resolve, reject) => {
    createGltfLoader().parse(
      buf.slice(0),
      '',
      (gltf) => {
        const picked = new Map<string, ExtractedShape>();
        const keptGeos = new Set<THREE.BufferGeometry>();
        const keptTex = new Set<THREE.Texture>();
        const allMeshes: THREE.Mesh[] = [];

        gltf.scene.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) allMeshes.push(o as THREE.Mesh);
        });

        for (const m of allMeshes) {
          if ((m as THREE.SkinnedMesh).isSkinnedMesh) {
            const sm = m as THREE.SkinnedMesh;
            const key = plain(sm.name);
            if (wantedKeys.has(key) && !picked.has(key)) {
              const mat = sm.material as THREE.MeshStandardMaterial;
              const normalMap = (mat?.normalMap as THREE.Texture | null) ?? null;
              const aoMap = (mat?.aoMap as THREE.Texture | null) ?? null;
              shrinkMap(normalMap, maxMapSize, anisotropy);
              shrinkMap(aoMap, maxMapSize, anisotropy);
              keptGeos.add(sm.geometry);
              if (normalMap) keptTex.add(normalMap);
              if (aoMap) keptTex.add(aoMap);
              picked.set(key, {
                geometry: sm.geometry,
                bones: sm.skeleton.bones.map((bone) => bone.name),
                boneInverses: sm.skeleton.boneInverses,
                normalMap,
                aoMap,
              });
            }
          }
        }

        // Immediately dispose every unused geometry, material, skeleton, and texture
        const seenMats = new Set<THREE.Material>();
        for (const m of allMeshes) {
          if (!keptGeos.has(m.geometry)) m.geometry?.dispose();
          if ((m as THREE.SkinnedMesh).isSkinnedMesh) {
            (m as THREE.SkinnedMesh).skeleton?.dispose();
          }
          if (Array.isArray(m.material)) m.material.forEach((mat) => seenMats.add(mat));
          else if (m.material) seenMats.add(m.material as THREE.Material);
        }
        const unusedTex = new Set<THREE.Texture>();
        seenMats.forEach((mat) => {
          const sm = mat as THREE.MeshStandardMaterial;
          [sm.map, sm.normalMap, sm.roughnessMap, sm.metalnessMap, sm.aoMap, sm.emissiveMap].forEach((tex) => {
            if (tex && !keptTex.has(tex)) unusedTex.add(tex);
          });
          mat.dispose();
        });
        unusedTex.forEach((tex) => disposeTextureAndBacking(tex));

        resolve(picked);
      },
      reject
    );
  });
}

interface Photo {
  canvas: HTMLCanvasElement;
  /** How far down the picture the product starts, 0 to 1 */
  top: number;
  texture?: THREE.Texture;
}

async function loadPhoto(src: string): Promise<Photo> {
  const size = getPhotoSize();
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.decoding = 'async';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Photo unavailable'));
    el.src = src;
  });
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: isMobileOrLowMemDevice() }) || canvas.getContext('2d');
  if (!ctx) {
    img.src = '';
    releaseCanvas(canvas);
    throw new Error('No canvas');
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, 0, 0, size, size);
  img.src = '';

  const small = document.createElement('canvas');
  small.width = small.height = 60;
  let top = 0;
  try {
    const look = small.getContext('2d', { willReadFrequently: true });
    if (look) {
      look.drawImage(canvas, 0, 0, 60, 60);
      const { data } = look.getImageData(0, 0, 60, 60);
      const differs = (i: number) => Math.abs(data[i] - data[0]) + Math.abs(data[i + 1] - data[1]) + Math.abs(data[i + 2] - data[2]) > 40;
      for (let y = 0; y < 60; y++) {
        let n = 0;
        for (let x = 0; x < 60; x++) if (differs((y * 60 + x) * 4)) n++;
        if (n >= 3) {
          top = y / 60;
          break;
        }
      }
    }
  } finally {
    releaseCanvas(small);
  }
  return { canvas, top };
}

// ---------------------------------------------------------------- wearing it
/** The live pieces that have to come off before this one goes on: one top, one bottom, one hat */
export function getClashingMerch(itemId: string, wornIds: string[], products: ShopProduct[]): string[] {
  const areaOf = (id: string) => {
    const product = products.find((p) => p.itemId === id);
    const part = product ? getWearableMerch(product)?.part : undefined;
    return part === 'under' ? 'bottom' : part;
  };
  const area = areaOf(itemId);
  return area ? wornIds.filter((id) => id !== itemId && areaOf(id) === area) : [];
}

interface PhotographedMerch {
  item: WearableMerch;
  front: Photo;
  back: Photo | null;
  keys: { face: Face; photo: Photo; key: string }[];
}

/** Loads a product's photos and works out which shapes they go on. Null if a photo is missing */
async function photographMerch(item: WearableMerch): Promise<PhotographedMerch | null> {
  const same = item.photos.front.src === item.photos.back.src;
  try {
    const [front, back] = await Promise.all([
      loadPhoto(item.photos.front.src),
      same ? Promise.resolve(null) : loadPhoto(item.photos.back.src),
    ]);
    const keys = (['front', 'back'] as Face[]).map((face) => {
      const { blank, view } = item.photos[face];
      const photo = (face === 'back' && back) || front;
      const flat = item.piece === 'football' && photo.top > 0.1 ? '-flat' : '';
      return { face, photo, key: plain(`${item.piece}|${blank}${flat}:${same ? face : view}`) };
    });
    return { item, front, back, keys };
  } catch {
    return null;
  }
}

/** One side of a piece, with the product photo on it */
function sewMerch(itemId: string, face: Face, photo: Photo, shape: ExtractedShape, bones: THREE.Object3D[]): THREE.SkinnedMesh {
  const isMobile = isMobileOrLowMemDevice();
  let map = photo.texture;
  if (!map) {
    if (isMobile) {
      const baked = extractCanvasRgbaAndRelease(photo.canvas);
      if (baked) {
        const dt = new THREE.DataTexture(
          baked.data,
          baked.width,
          baked.height,
          THREE.RGBAFormat,
          THREE.UnsignedByteType
        );
        dt.generateMipmaps = true;
        dt.minFilter = THREE.LinearMipmapLinearFilter;
        dt.magFilter = THREE.LinearFilter;
        map = dt;
      } else {
        map = new THREE.CanvasTexture(photo.canvas);
      }
    } else {
      map = new THREE.CanvasTexture(photo.canvas);
    }
    map.colorSpace = THREE.SRGBColorSpace;
    map.flipY = false;
    map.anisotropy = isMobile ? 4 : 8;
    map.needsUpdate = true;
    photo.texture = map;
  }
  const mesh = new THREE.SkinnedMesh(
    shape.geometry,
    new THREE.MeshStandardMaterial({
      map,
      // The folds are baked with the shape, so every product cut the same way gets them
      normalMap: shape.normalMap,
      normalScale: new THREE.Vector2(1.15, -1.15),
      aoMap: shape.aoMap,
      roughness: 0.84,
      side: THREE.DoubleSide,
    })
  );
  mesh.name = `Merch ${itemId} ${face}`;
  mesh.bind(new THREE.Skeleton(bones, shape.boneInverses), new THREE.Matrix4());
  mesh.raycast = () => {};
  return mesh;
}

function dropMerch(meshes: THREE.SkinnedMesh[]) {
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenTex = new Set<THREE.Texture>();
  meshes.forEach((mesh) => {
    mesh.removeFromParent();
    if (mesh.geometry) seenGeo.add(mesh.geometry);
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if (mat) {
      [mat.map, mat.normalMap, mat.aoMap].forEach((tex) => {
        if (tex) seenTex.add(tex);
      });
      mat.dispose();
    }
    mesh.skeleton?.dispose();
  });
  seenGeo.forEach((geo) => geo.dispose());
  seenTex.forEach((tex) => disposeTextureAndBacking(tex));
}

export interface LooseMerch {
  meshes: THREE.SkinnedMesh[];
  dispose: () => void;
}

/** One piece on its own, hung from `joints` (by name), for a picture of it without him in it. Null if it can't be made */
export async function makeLooseMerch(item: WearableMerch, joints: Record<string, THREE.Object3D>): Promise<LooseMerch | null> {
  const entry = await photographMerch(item);
  if (!entry) return null;
  const giveUp = () => {
    releaseCanvas(entry.front.canvas);
    if (entry.back) releaseCanvas(entry.back.canvas);
    return null;
  };
  let shapes: Map<string, ExtractedShape>;
  try {
    shapes = await extractShapes(new Set(entry.keys.map((k) => k.key)));
  } catch {
    return giveUp();
  }
  const meshes: THREE.SkinnedMesh[] = [];
  for (const { face, photo, key } of entry.keys) {
    const shape = shapes.get(key);
    const bones = shape?.bones.map((name) => joints[name]);
    if (!shape || !bones || bones.some((bone) => !bone)) {
      dropMerch(meshes);
      shapes.forEach((s) => s.geometry.dispose());
      return giveUp();
    }
    meshes.push(sewMerch(item.itemId, face, photo, shape, bones));
  }
  return { meshes, dispose: () => dropMerch(meshes) };
}

export interface MerchDresser {
  /** Puts on exactly these pieces. Resolves to the item ids he ended up in */
  wear: (items: WearableMerch[]) => Promise<string[]>;
  isWearing: () => boolean;
  dispose: () => void;
}

/** Dresses a body that hangs under `root` */
export function createMerchDresser(root: THREE.Object3D, body: BiggsBody): MerchDresser {
  let turn = 0;
  let worn: THREE.SkinnedMesh[] = [];
  let count = 0;
  const reach = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.7);

  return {
    wear: async (items) => {
      const mine = ++turn;
      // One piece per part, and no boxers over or under shorts
      const byPart = new Map<MerchPart, WearableMerch>();
      items.forEach((item) => byPart.set(item.part, item));
      if (byPart.has('bottom')) byPart.delete('under');
      const chosen = [...byPart.values()];

      if (chosen.length === 0) {
        dropMerch(worn);
        worn = [];
        count = 0;
        body.cover([]);
        body.setShirtRoom(0);
        return [];
      }

      // 1. Load photos first so we know exact flat/worn shape keys needed
      const loadedItems = await Promise.all(chosen.map(photographMerch));

      const valid = loadedItems.filter((x): x is NonNullable<typeof x> => x !== null);
      const releaseLoadedPhotos = (list: typeof valid) => {
        list.forEach((entry) => {
          releaseCanvas(entry.front.canvas);
          if (entry.back) releaseCanvas(entry.back.canvas);
        });
      };

      if (mine !== turn || valid.length === 0) {
        releaseLoadedPhotos(valid);
        if (mine === turn) {
          dropMerch(worn);
          worn = [];
          count = 0;
          body.cover([]);
          body.setShirtRoom(0);
        }
        return [];
      }

      // 2. Parse merch.glb once for ONLY the shapes needed by this outfit
      const wantedKeys = new Set<string>();
      valid.forEach((entry) => entry.keys.forEach((k) => wantedKeys.add(k.key)));

      let extracted: Map<string, ExtractedShape>;
      try {
        extracted = await extractShapes(wantedKeys);
      } catch {
        releaseLoadedPhotos(valid);
        return [];
      }

      const disposeExtracted = (usedKeys: Set<string>) => {
        extracted.forEach((shape, key) => {
          if (usedKeys.has(key)) return;
          shape.geometry.dispose();
          disposeTextureAndBacking(shape.normalMap);
          disposeTextureAndBacking(shape.aoMap);
        });
      };

      if (mine !== turn) {
        releaseLoadedPhotos(valid);
        disposeExtracted(new Set());
        return [];
      }

      const usedShapeKeys = new Set<string>();
      const ready: { item: WearableMerch; meshes: THREE.SkinnedMesh[] }[] = [];

      for (const entry of valid) {
        const missing = entry.keys.some((k) => !extracted.has(k.key));
        if (missing) {
          releaseCanvas(entry.front.canvas);
          if (entry.back) releaseCanvas(entry.back.canvas);
          continue;
        }
        const meshes = entry.keys.map(({ face, photo, key }) => {
          const shape = extracted.get(key)!;
          usedShapeKeys.add(key);
          const mesh = sewMerch(entry.item.itemId, face, photo, shape, body.bones);
          mesh.boundingSphere = reach;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          return mesh;
        });
        ready.push({ item: entry.item, meshes });
      }

      disposeExtracted(usedShapeKeys);

      dropMerch(worn);
      worn = ready.flatMap((b) => b.meshes);
      count = ready.length;
      if (worn.length) root.add(...worn);
      body.cover(ready.flatMap((b) => PIECES[b.item.piece].covers));
      body.setShirtRoom(Math.max(0, ...ready.map((b) => PIECES[b.item.piece].room ?? 0)));
      return ready.map((b) => b.item.itemId);
    },
    isWearing: () => count > 0,
    dispose: () => {
      turn++;
      dropMerch(worn);
      worn = [];
      count = 0;
    },
  };
}

// ---------------------------------------------------------------- the fit he wears around the site
export function getSavedFit(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(SAVED_FIT) ?? '[]');
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string').slice(0, 6) : [];
  } catch {
    return [];
  }
}

/** Remembers the fit from the dress-up game, so he wears it in the house too */
export function saveFit(itemIds: string[]): void {
  if (JSON.stringify(itemIds) === JSON.stringify(getSavedFit())) return;
  try {
    localStorage.setItem(SAVED_FIT, JSON.stringify(itemIds));
  } catch {
    // Private browsing: it still applies until the page closes
  }
  window.dispatchEvent(new CustomEvent(FIT_CHANGED, { detail: itemIds }));
}

export function onFitChange(listener: (itemIds: string[]) => void): () => void {
  const handle = (e: Event) => listener((e as CustomEvent<string[]>).detail);
  window.addEventListener(FIT_CHANGED, handle);
  return () => window.removeEventListener(FIT_CHANGED, handle);
}

/** Looks up saved items in the live shop. Anything no longer sold is skipped */
export async function findWearable(itemIds: string[]): Promise<WearableMerch[]> {
  if (!itemIds.length) return [];
  const { products } = await getShopCatalog();
  return itemIds
    .map((id) => products.find((p) => p.itemId === id))
    .map((p) => (p ? getWearableMerch(p) : null))
    .filter((m): m is WearableMerch => m !== null);
}
