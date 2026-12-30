/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import {
  formatShopPrice,
  getShopCatalog,
  shopProductToWardrobeItem,
  type ShopProduct,
} from '../services/shopifyShop';
import { getMerchCutout } from '../dressup/utils/merchCutouts';
import {
  extractCanvasRgbaAndRelease,
  isMobileOrLowMemDevice,
  releaseCanvas,
} from '../dressup/utils/mobilePerf';

/**
 * Boutique shopping rack for the villa's 1F showroom: a chrome rail with wooden
 * hangers holding real Shopify merch. Each piece is its store photo wrapped onto a
 * softly padded cloth shape, on both sides so it can be browsed from inside too.
 * Plain tees hang there until the photos arrive.
 */

export interface MerchRackHandle {
  group: THREE.Group;
  /** Hangs the store's pieces. Straight away in the shop, and when he first goes upstairs for the closet */
  load: () => void;
  /** Lets the clothes sway; call once per frame. */
  update: (elapsed: number) => void;
  dispose: () => void;
}

interface RackOptions {
  /** Half as long as the rail */
  half: number;
  tops: number;
  bottoms: number;
  /** Pieces to leave for the other rack, so the two don't hang the same ones */
  skipTops: number;
  skipBottoms: number;
  /** Largest side of each picture, in pixels */
  px: number;
  /** Just the rail, for inside a closet */
  bare: boolean;
}
const SHOP_RACK: RackOptions = { half: 0.64, tops: 3, bottoms: 2, skipTops: 0, skipBottoms: 0, px: 512, bare: false };
export const CLOSET_RAIL: RackOptions = { half: 0.86, tops: 4, bottoms: 3, skipTops: 3, skipBottoms: 2, px: 320, bare: true };

const RAIL_Y = 1.84;
/** Clothes are turned towards the front so the prints can be seen, like a rack being browsed. */
const BROWSE_ANGLE = -0.32;
const COLS = 12;
const ROWS = 14;

/** Largest width and height, in metres, for each kind of clothing. */
const MAX_SIZE: Record<string, [number, number]> = {
  pants: [0.64, 1.36],
  shorts: [0.62, 0.72],
  underwear: [0.54, 0.5],
};
const TOP_SIZE: [number, number] = [0.86, 1.0];

type Artwork = HTMLImageElement | HTMLCanvasElement;

/** For each row of the picture, where the cloth starts and ends (0 to 1), or null if empty. */
function readOutline(art: Artwork): ([number, number] | null)[] {
  const w = 64;
  const h = ROWS + 1;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    releaseCanvas(c);
    return Array.from({ length: h }, () => [0, 1]);
  }
  ctx.drawImage(art, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data;
  releaseCanvas(c);
  return Array.from({ length: h }, (_, y) => {
    let from = -1;
    let to = -1;
    for (let x = 0; x < w; x++) {
      if (px[(y * w + x) * 4 + 3] > 90) {
        if (from < 0) from = x;
        to = x;
      }
    }
    return from < 0 ? null : [from / w, (to + 1) / w];
  });
}

/** Cloth panel that is fullest in the middle, closes at the outline and folds more towards the hem. */
function clothGeometry(
  width: number,
  height: number,
  outline: ([number, number] | null)[],
  side: 1 | -1,
  seed: number
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, COLS, ROWS);
  const pos = geo.getAttribute('position');
  for (let row = 0; row <= ROWS; row++) {
    const edge = outline[row];
    const down = row / ROWS;
    for (let col = 0; col <= COLS; col++) {
      const i = row * (COLS + 1) + col;
      const u = col / COLS;
      let full = 0;
      if (edge) {
        const t = (u - (edge[0] + edge[1]) / 2) / Math.max(0.05, (edge[1] - edge[0]) / 2);
        full = Math.sqrt(Math.max(0, 1 - t * t));
      }
      const fold = Math.sin(u * 17 + seed * 2.1 + down * 1.4) * 0.013 * (0.25 + down) * full;
      pos.setZ(i, side * full * 0.05 + fold);
    }
  }
  // Hang from the top edge
  geo.translate(0, -height / 2, 0);
  geo.computeVertexNormals();
  return geo;
}

/** The same picture for the far side, flipped so prints read the right way round from behind. */
function farSideArtwork(art: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = art.width;
  c.height = art.height;
  const ctx = c.getContext('2d');
  if (!ctx) return art;
  ctx.translate(c.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(art, 0, 0);
  return c;
}

/** Simple tee silhouette shown before (or instead of) a store photo. */
function plainTee(color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 240;
  c.height = 270;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(88, 6);
  ctx.quadraticCurveTo(120, 34, 152, 6);
  ctx.lineTo(186, 20);
  ctx.quadraticCurveTo(216, 36, 236, 96);
  ctx.lineTo(192, 114);
  ctx.lineTo(184, 92);
  ctx.lineTo(188, 262);
  ctx.quadraticCurveTo(120, 270, 52, 262);
  ctx.lineTo(56, 92);
  ctx.lineTo(48, 114);
  ctx.lineTo(4, 96);
  ctx.quadraticCurveTo(24, 36, 54, 20);
  ctx.closePath();
  ctx.fill();
  return c;
}

function loadArtwork(src: string, px: number): Promise<HTMLCanvasElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, px / Math.max(img.naturalWidth, img.naturalHeight, 1));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * scale));
      c.height = Math.max(1, Math.round(img.naturalHeight * scale));
      c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
      resolve(c);
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Tops first, then bottoms, skipping sold-out pieces and repeats of the same name. */
function choosePieces(products: ShopProduct[], { tops: topSpots, bottoms: bottomSpots, skipTops, skipBottoms }: RackOptions): { tops: ShopProduct[]; bottoms: ShopProduct[] } {
  const seen = new Set<string>();
  const tops: ShopProduct[] = [];
  const bottoms: ShopProduct[] = [];
  const spares: ShopProduct[] = [];
  for (const p of products) {
    if (!p.variants.some((v) => v.available)) continue;
    const kind = shopProductToWardrobeItem(p);
    const list =
      kind.category === 'bottoms'
        ? bottoms
        : kind.category === 'tops' && kind.merchCategory !== 'scarves'
        ? tops
        : null;
    if (!list) continue;
    const name = p.title.trim().toLowerCase();
    if (seen.has(name)) spares.push(p);
    else {
      seen.add(name);
      list.push(p);
    }
  }
  for (const p of spares) {
    (shopProductToWardrobeItem(p).category === 'bottoms' ? bottoms : tops).push(p);
  }
  // Round to the start again if the store runs out
  const take = (list: ShopProduct[], skip: number, count: number) => [...list.slice(skip), ...list.slice(0, skip)].slice(0, count);
  return { tops: take(tops, skipTops, topSpots), bottoms: take(bottoms, skipBottoms, bottomSpots) };
}

function priceText(p: ShopProduct): string {
  const live = p.variants.filter((v) => v.available);
  const low = Math.min(...live.map((v) => v.price));
  const label = formatShopPrice(low, live[0].currency);
  return live.some((v) => v.price > low) ? `from ${label}` : label;
}

export function buildMerchRack(options: RackOptions = SHOP_RACK): MerchRackHandle {
  const isMobile = isMobileOrLowMemDevice();
  const { half: HALF_WIDTH, bare } = options;
  const px = isMobile ? Math.min(options.px, 256) : options.px;
  const SPOTS = options.tops + options.bottoms;
  const group = new THREE.Group();
  const textures: THREE.Texture[] = [];
  let disposed = false;

  const chrome = new THREE.MeshStandardMaterial({ color: 0xdfe5ea, roughness: 0.2, metalness: 0.85 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x9a6233, roughness: 0.55 });
  const oak = new THREE.MeshStandardMaterial({ color: 0xc89a63, roughness: 0.6 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x1b1f26, roughness: 0.6 });

  const canvasTexture = (c: HTMLCanvasElement): THREE.Texture => {
    let t: THREE.Texture;
    if (isMobile) {
      const baked = extractCanvasRgbaAndRelease(c);
      if (baked) {
        const dt = new THREE.DataTexture(baked.data, baked.width, baked.height, THREE.RGBAFormat, THREE.UnsignedByteType);
        dt.flipY = true;
        dt.generateMipmaps = true;
        dt.minFilter = THREE.LinearMipmapLinearFilter;
        dt.magFilter = THREE.LinearFilter;
        t = dt;
      } else {
        t = new THREE.CanvasTexture(c);
      }
    } else {
      t = new THREE.CanvasTexture(c);
    }
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = isMobile ? 2 : 4;
    t.needsUpdate = true;
    textures.push(t);
    return t;
  };
  const add = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    shadow = true
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    parent.add(m);
    return m;
  };

  // ---------- Frame ----------
  const rail = add(group, new THREE.CylinderGeometry(0.019, 0.019, HALF_WIDTH * 2 + 0.14, 14), chrome, 0, RAIL_Y, 0);
  rail.rotation.z = Math.PI / 2;
  [-1, 1].forEach((s) => {
    add(group, new THREE.SphereGeometry(0.03, 14, 10), chrome, s * (HALF_WIDTH + 0.07), RAIL_Y, 0);
    if (bare) {
      add(group, new THREE.CylinderGeometry(0.009, 0.009, 0.2, 8), chrome, s * (HALF_WIDTH - 0.1), RAIL_Y + 0.1, 0); // up to the shelf
      return;
    }
    add(group, new THREE.CylinderGeometry(0.019, 0.019, RAIL_Y - 0.1, 14), chrome, s * HALF_WIDTH, (RAIL_Y + 0.1) / 2, 0);
    const foot = add(group, new THREE.CylinderGeometry(0.019, 0.019, 0.56, 12), chrome, s * HALF_WIDTH, 0.1, 0);
    foot.rotation.x = Math.PI / 2;
    [-0.26, 0.26].forEach((z) => {
      const wheel = add(group, new THREE.CylinderGeometry(0.042, 0.042, 0.03, 14), rubber, s * HALF_WIDTH, 0.042, z);
      wheel.rotation.z = Math.PI / 2;
    });
  });
  if (!bare) add(group, new THREE.BoxGeometry(HALF_WIDTH * 2, 0.03, 0.4), oak, 0, 0.135, 0);

  // ---------- Shopping bags on the shelf ----------
  const bag = (x: number, turn: number, w: number, h: number, color: string, ink: string) => {
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = Math.round((160 * h) / w);
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      ctx.font = '800 92px Syne, Arial, sans-serif';
      ctx.fillText('W', 80, c.height / 2 + 24);
      ctx.font = '700 20px Syne, Arial, sans-serif';
      ctx.fillText('CLUB BIGGS', 80, c.height / 2 + 56);
    }
    const front = new THREE.MeshStandardMaterial({ map: canvasTexture(c), roughness: 0.75 });
    const plain = new THREE.MeshStandardMaterial({ color, roughness: 0.75 });
    const b = new THREE.Group();
    b.position.set(x, 0.15, 0.03);
    b.rotation.y = turn;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.45), [plain, plain, plain, plain, front, front]);
    body.position.y = h / 2;
    body.castShadow = true;
    b.add(body);
    [-1, 1].forEach((s) => {
      add(b, new THREE.TorusGeometry(w * 0.2, 0.006, 6, 16, Math.PI), rubber, 0, h, s * w * 0.18, false);
    });
    group.add(b);
  };
  if (!bare) {
    bag(0.28, -0.18, 0.22, 0.27, '#17757a', '#ffffff');
    bag(0.50, 0.16, 0.18, 0.21, '#f4f1ea', '#17757a');
    buildSign();
  }

  // ---------- Sign on top ----------
  function buildSign() {
  const sign = document.createElement('canvas');
  sign.width = 512;
  sign.height = 150;
  const sctx = sign.getContext('2d');
  if (sctx) {
    sctx.fillStyle = '#0c3a3d';
    sctx.fillRect(0, 0, 512, 150);
    sctx.fillStyle = '#ffffff';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.font = '800 62px Syne, Arial, sans-serif';
    sctx.fillText('W Club merch', 256, 79, 470);
  }
  add(group, new THREE.CylinderGeometry(0.01, 0.01, 0.12, 8), chrome, 0, RAIL_Y + 0.07, 0);
  add(group, new THREE.BoxGeometry(0.74, 0.232, 0.018), chrome, 0, RAIL_Y + 0.235, 0);
  const signMat = new THREE.MeshBasicMaterial({ map: canvasTexture(sign) });
  [1, -1].forEach((side) => {
    const face = add(group, new THREE.PlaneGeometry(0.71, 0.208), signMat, 0, RAIL_Y + 0.235, side * 0.0105, false);
    if (side < 0) face.rotation.y = Math.PI;
  });
  }

  // ---------- Hangers and clothes ----------
  const hookGeo = new THREE.TorusGeometry(0.027, 0.0045, 6, 18, Math.PI * 1.35);
  hookGeo.rotateZ(-Math.PI * 0.35);
  const stemGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 0.05, 6);
  const shoulderGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.25, -0.075, 0),
      new THREE.Vector3(-0.1, -0.022, 0),
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.1, -0.022, 0),
      new THREE.Vector3(0.25, -0.075, 0),
    ]),
    18,
    0.013,
    8
  );
  const barGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.34, 8);
  const clipGeo = new THREE.BoxGeometry(0.026, 0.055, 0.03);

  interface Spot {
    hanger: THREE.Group;
    cloth: THREE.Group;
  }

  const clearCloth = (spot: Spot) => {
    [...spot.cloth.children].forEach((m) => {
      m.geometry?.dispose?.();
      if (!m.userData.shared) {
        const tex = m.material?.map as THREE.Texture | undefined;
        const img = tex?.image as HTMLCanvasElement | undefined;
        tex?.dispose?.();
        if (img && typeof HTMLCanvasElement !== 'undefined' && img instanceof HTMLCanvasElement) {
          releaseCanvas(img);
        }
        m.material?.dispose?.();
      }
      spot.cloth.remove(m);
    });
  };

  const dress = (spot: Spot, seed: number, art: HTMLCanvasElement, max: [number, number], clipped: boolean) => {
    clearCloth(spot);
    const scale = Math.min(max[0] / art.width, max[1] / art.height);
    const w = art.width * scale;
    const h = art.height * scale;
    const top = clipped ? -0.125 : -0.075;
    // Build far-side flipped copy BEFORE canvasTexture(art) releases `art` on mobile
    const backArt = farSideArtwork(art);
    const frontOutline = readOutline(art);
    const backOutline = readOutline(backArt);
    ([1, -1] as const).forEach((side) => {
      const picture = side === 1 ? art : backArt;
      const outline = side === 1 ? frontOutline : backOutline;
      const map = canvasTexture(picture);
      const mat = new THREE.MeshStandardMaterial({
        map,
        emissive: 0xffffff,
        emissiveMap: map,
        emissiveIntensity: 0.16,
        roughness: 0.86,
        alphaTest: 0.5,
        side: side === 1 ? THREE.FrontSide : THREE.BackSide,
      });
      add(spot.cloth, clothGeometry(w, h, outline, side, seed), mat, 0, top, 0);
    });
    if (clipped) {
      const bar = add(spot.cloth, barGeo.clone(), chrome, 0, -0.075, 0);
      bar.rotation.z = Math.PI / 2;
      bar.userData.shared = true;
      [-1, 1].forEach((s) => {
        const clip = add(spot.cloth, clipGeo.clone(), chrome, s * Math.min(0.13, w * 0.32), -0.105, 0);
        clip.userData.shared = true;
      });
    } else {
      const shoulders = add(spot.cloth, shoulderGeo.clone(), wood, 0, -0.07, 0);
      shoulders.userData.shared = true;
    }
  };

  const teeColors = ['#2f9f9f', '#f1eee6', '#1d4f86', '#17757a', '#f1eee6', '#2f9f9f', '#1d4f86'];
  const gap = (HALF_WIDTH * 2 - 0.46) / (SPOTS - 1);
  const spots: Spot[] = Array.from({ length: SPOTS }, (_, i) => {
    const hanger = new THREE.Group();
    hanger.position.set(-HALF_WIDTH + 0.23 + i * gap, RAIL_Y, 0);
    hanger.rotation.y = BROWSE_ANGLE + Math.sin(i * 2.7) * 0.05;
    const hook = add(hanger, hookGeo, chrome, 0, 0, 0, false);
    // The hook swivels: it stays square to the rail while the clothes turn
    hook.rotation.y = Math.PI / 2 - hanger.rotation.y;
    add(hanger, stemGeo, chrome, 0, -0.05, 0, false);
    const cloth = new THREE.Group();
    hanger.add(cloth);
    group.add(hanger);
    const spot = { hanger, cloth };
    // In the closet the rail stays bare until the real pieces are in
    if (bare) hanger.visible = false;
    else dress(spot, i, plainTee(teeColors[i % teeColors.length]), TOP_SIZE, false);
    return spot;
  });

  const hang = async (product: ShopProduct, index: number) => {
    const spot = spots[index];
    const kind = shopProductToWardrobeItem(product);
    const isBottom = kind.category === 'bottoms';
    spot.hanger.userData.merchLabel = `${product.title}, ${priceText(product)}`;
    spot.hanger.userData.merchItemId = product.itemId;
    spot.hanger.userData.merchSlotIndex = index;
    const imgWidth = isMobile ? 360 : 720;
    const cut = await getMerchCutout(
      product.itemId,
      `/api/shop/image/${encodeURIComponent(product.itemId)}?index=0&w=${imgWidth}`
    );
    const art = cut ? await loadArtwork(cut, px) : null;
    if (disposed || !art) {
      releaseCanvas(art);
      return;
    }
    spot.hanger.visible = true;
    const max = isBottom ? MAX_SIZE[kind.merchCategory ?? ''] ?? MAX_SIZE.shorts : TOP_SIZE;
    dress(spot, index, art, max, isBottom);
  };

  let asked = false;
  const load = () => {
    if (asked) return;
    asked = true;
    void getShopCatalog()
    .then(async ({ products }) => {
      if (disposed) return;
      const { tops, bottoms } = choosePieces(products, options);
      // One at a time, so a phone isn't cutting out seven photos at once
      for (const [i, p] of [...tops, ...bottoms].entries()) {
        if (disposed) return;
        await hang(p, i).catch(() => undefined);
      }
    })
    .catch(() => undefined);
  };
  if (!bare) load();

  return {
    group,
    load,
    update: (elapsed) => {
      spots.forEach((s, i) => {
        s.cloth.rotation.x = Math.sin(elapsed * 1.1 + i * 0.9) * 0.012;
      });
    },
    dispose: () => {
      disposed = true;
      textures.forEach((t) => {
        const img = t.image as HTMLCanvasElement | undefined;
        t.dispose();
        if (img && typeof HTMLCanvasElement !== 'undefined' && img instanceof HTMLCanvasElement) {
          releaseCanvas(img);
        }
      });
    },
  };
}
