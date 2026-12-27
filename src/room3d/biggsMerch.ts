import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getShopCatalog, type ShopProduct } from '../services/shopifyShop';
import type { BiggsBody, BodyArea } from './biggsBody';

/**
 * Official Shopify merch as real 3D clothes on Biggs. The shapes (public/assets/biggs-3d/merch.glb) are made by
 * scripts/character/make_merch_clothes.py, one per Printful blank. The product's own front and back photos go on
 * top. Shopify photo file names say which blank they show, so a new product on a known blank needs no code change.
 */

// Bump ?v= whenever merch.glb is rebuilt, so phones skip the cached copy.
const CLOTHES_URL = '/assets/biggs-3d/merch.glb?v=2';
const PHOTO_SIZE = 1024;
const SAVED_FIT = 'biggs-3d-merch';
const FIT_CHANGED = 'biggs-merch-fit';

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
  const photos = (product.images ?? [])
    .map((img) => readPhoto(img.url, `${img.proxyUrl}${img.proxyUrl.includes('?') ? '&' : '?'}w=${PHOTO_SIZE}`))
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
let shapes: Promise<Map<string, THREE.SkinnedMesh>> | null = null;
const plain = (name: string) => name.replace(/[^a-z0-9]/gi, '').toLowerCase();

function loadShapes(): Promise<Map<string, THREE.SkinnedMesh>> {
  shapes ??= new Promise<Map<string, THREE.SkinnedMesh>>((resolve, reject) => {
    new GLTFLoader().load(
      CLOTHES_URL,
      (gltf) => {
        const found = new Map<string, THREE.SkinnedMesh>();
        gltf.scene.traverse((o) => {
          if ((o as THREE.SkinnedMesh).isSkinnedMesh) found.set(plain(o.name), o as THREE.SkinnedMesh);
        });
        resolve(found);
      },
      undefined,
      reject
    );
  }).catch((error) => {
    shapes = null; // try again next time
    throw error;
  });
  return shapes;
}

interface Photo {
  canvas: HTMLCanvasElement;
  /** How far down the picture the product starts, 0 to 1 */
  top: number;
}

async function loadPhoto(src: string): Promise<Photo> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.decoding = 'async';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Photo unavailable'));
    el.src = src;
  });
  const canvas = document.createElement('canvas');
  canvas.width = PHOTO_SIZE;
  canvas.height = PHOTO_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No canvas');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE);
  ctx.drawImage(img, 0, 0, PHOTO_SIZE, PHOTO_SIZE);

  const small = document.createElement('canvas');
  small.width = small.height = 60;
  let top = 0;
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

  const drop = (meshes: THREE.SkinnedMesh[]) => {
    meshes.forEach((mesh) => {
      mesh.removeFromParent();
      const mat = mesh.material as THREE.Material;
      mat.map?.dispose();
      mat.dispose();
      mesh.skeleton.dispose();
    });
  };

  const build = async (item: WearableMerch): Promise<THREE.SkinnedMesh[]> => {
    const same = item.photos.front.src === item.photos.back.src;
    const [found, front, back] = await Promise.all([
      loadShapes(),
      loadPhoto(item.photos.front.src),
      same ? null : loadPhoto(item.photos.back.src),
    ]);
    return (['front', 'back'] as Face[]).map((face) => {
      const { blank, view } = item.photos[face];
      const photo = (face === 'back' && back) || front;
      // This blank is photographed two ways: worn, or laid flat lower in the picture
      const flat = item.piece === 'football' && photo.top > 0.1 ? '-flat' : '';
      const shape = found.get(plain(`${item.piece}|${blank}${flat}:${same ? face : view}`));
      if (!shape) throw new Error(`No shape for ${blank} ${view}`);
      const map = new THREE.CanvasTexture(photo.canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.flipY = false;
      map.anisotropy = 4;
      const mesh = new THREE.SkinnedMesh(
        shape.geometry,
        new THREE.MeshStandardMaterial({
          map,
          // The folds are baked with the shape, so every product cut the same way gets them
          normalMap: (shape.material as THREE.Material).normalMap ?? null,
          normalScale: new THREE.Vector2(1.15, -1.15),
          aoMap: (shape.material as THREE.Material).aoMap ?? null,
          roughness: 0.84,
          side: THREE.DoubleSide,
        })
      );
      mesh.name = `Merch ${item.itemId} ${face}`;
      mesh.bind(new THREE.Skeleton(body.bones, shape.skeleton.boneInverses), new THREE.Matrix4());
      mesh.boundingSphere = reach;
      mesh.castShadow = true;
      mesh.raycast = () => {};
      return mesh;
    });
  };

  return {
    wear: async (items) => {
      const mine = ++turn;
      // One piece per part, and no boxers over or under shorts
      const byPart = new Map<MerchPart, WearableMerch>();
      items.forEach((item) => byPart.set(item.part, item));
      if (byPart.has('bottom')) byPart.delete('under');
      const chosen = [...byPart.values()];
      const built = await Promise.all(
        chosen.map((item) => build(item).then((meshes) => ({ item, meshes })).catch(() => null))
      );
      const ready = built.filter((b): b is { item: WearableMerch; meshes: THREE.SkinnedMesh[] } => b !== null);
      if (mine !== turn) {
        ready.forEach((b) => drop(b.meshes));
        return [];
      }
      drop(worn);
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
      drop(worn);
      worn = [];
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
