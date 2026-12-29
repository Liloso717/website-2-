import { createKeyerBuffers } from './chromaKey';
import { hasAnyFitLayer } from '../data/fitLayers';
import { getProductArtUrl } from '../data/productArt';
import { isMobileOrLowMemDevice, releaseCanvas } from './mobilePerf';
import stripeHalfZipRelaxedImg from '../../assets/images/stripe_halfzip_relaxed_1796826571929.jpg';
import stripeHalfZipTPoseImg from '../../assets/images/stripe_halfzip_top_1796826173374.jpg';
import plaidShortsImg from '../../assets/images/plaid_shorts_bottoms_1796826176684.jpg';
import whiteHightopsImg from '../../assets/images/white_hightop_sneakers_1796826175025.jpg';
import amberWrapShadesImg from '../../assets/images/amber_wrap_shades_1796826175398.jpg';

export const CLOTHING_FLAT_LAY_SRC = '/assets/aistudio/IMG_3787_d65c0f84.webp';
export const ICED_BREAKDOWN_SHEET_SRC = '/assets/aistudio/IMG_4085_075f4ebc.jpeg';

export interface NormalizedClearRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface FlatLayRegion {
  /** Normalized crop bounds [0..1] on the source flat-lay sheet */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Optional custom source flat-lay sheet URL (defaults to CLOTHING_FLAT_LAY_SRC) */
  sourceSrc?: string;
  /** Optional normalized sheet rects to white-out before keying (e.g. callout leader lines) */
  clearRects?: NormalizedClearRect[];
  /** Output max dimension in pixels */
  maxDim?: number;
  /** Preserve bright white fabric/leather/laces/socks by keying only pure outer studio white */
  preserveLightGarments?: boolean;
  /** Source is already a transparent cut-out: skip white keying so diamond highlights stay solid */
  preKeyed?: boolean;
}

/**
 * Exact non-overlapping crop coordinates for every luxury piece in
 * /assets/aistudio/IMG_3787_d65c0f84.webp, the 6-piece Iced Medallion breakdown
 * sheet (/assets/aistudio/IMG_4085_075f4ebc.jpeg), plus dedicated studio-isolated
 * garments added via HD_PIECE_OVERRIDES.
 */
export const FLAT_LAY_REGIONS: Record<string, FlatLayRegion> = {
  // ICED MEDALLION BREAKDOWN PIECES (IMG_4085_075f4ebc.jpeg, 1792x1008)
  'navy-ny-cap': {
    sourceSrc: ICED_BREAKDOWN_SHEET_SRC,
    x: 0.046,
    y: 0.025,
    w: 0.1375,
    h: 0.185,
    maxDim: 520,
  },
  'iced-gold-pendant': {
    sourceSrc: ICED_BREAKDOWN_SHEET_SRC,
    x: 0.088,
    y: 0.42,
    w: 0.0748,
    h: 0.262,
    maxDim: 620,
  },
  'gold-diamond-watch': {
    sourceSrc: ICED_BREAKDOWN_SHEET_SRC,
    x: 0.07,
    y: 0.68,
    w: 0.106,
    h: 0.312,
    maxDim: 480,
  },
  'grey-zip-sweatshirt': {
    sourceSrc: ICED_BREAKDOWN_SHEET_SRC,
    x: 0.628,
    y: 0.014,
    w: 0.236,
    h: 0.386,
    maxDim: 760,
    clearRects: [{ x0: 0.849, y0: 0.186, x1: 0.87, y1: 0.199 }],
  },
  'green-plaid-shorts': {
    sourceSrc: ICED_BREAKDOWN_SHEET_SRC,
    x: 0.648,
    y: 0.388,
    w: 0.2,
    h: 0.314,
    maxDim: 680,
    preserveLightGarments: true,
    clearRects: [{ x0: 0.8375, y0: 0.551, x1: 0.855, y1: 0.565 }],
  },
  'white-af1-sneakers': {
    sourceSrc: ICED_BREAKDOWN_SHEET_SRC,
    x: 0.622,
    y: 0.718,
    w: 0.198,
    h: 0.245,
    maxDim: 640,
    preserveLightGarments: true,
    clearRects: [{ x0: 0.812, y0: 0.83, x1: 0.83, y1: 0.843 }],
  },
  'stripe-halfzip': { x: 0, y: 0, w: 1, h: 1, maxDim: 760 },
  'stripe-halfzip-tpose': { x: 0, y: 0, w: 1, h: 1, maxDim: 820 },
  'plaid-shorts': { x: 0, y: 0, w: 1, h: 1, maxDim: 680, preserveLightGarments: true },
  'white-hightops': { x: 0, y: 0, w: 1, h: 1, maxDim: 640, preserveLightGarments: true },
  'amber-wrap-shades': { x: 0, y: 0, w: 1, h: 1, maxDim: 480 },
  'croc-fedora': { x: 0.02, y: 0.02, w: 0.25, h: 0.225, maxDim: 520 },
  'wayfarer-shades': { x: 0.275, y: 0.09, w: 0.16, h: 0.125, maxDim: 440 },
  'tan-silk-shirt': { x: 0.455, y: 0.03, w: 0.23, h: 0.37, maxDim: 560 },
  'croc-trousers': { x: 0.685, y: 0.03, w: 0.295, h: 0.625, maxDim: 680 },
  'croc-blazer': { x: 0.02, y: 0.248, w: 0.428, h: 0.568, maxDim: 680 },
  'mrbiggs-bust-chain': { x: 0.455, y: 0.405, w: 0.2, h: 0.57, maxDim: 620 },
  'chrono-watch': { x: 0.658, y: 0.685, w: 0.088, h: 0.185, maxDim: 420 },
  'signet-ring': { x: 0.355, y: 0.835, w: 0.08, h: 0.095, maxDim: 320 },
  'croc-loafers': { x: 0.765, y: 0.665, w: 0.215, h: 0.305, maxDim: 520 },
  // Transparent iced pendant cut-outs (public/assets/dressup-hd)
  'iced-jesus-piece': {
    sourceSrc: '/assets/dressup-hd/iced-jesus-piece.webp',
    x: 0,
    y: 0,
    w: 1,
    h: 1,
    maxDim: 620,
    preKeyed: true,
  },
  'crystal-locs-medallion': {
    sourceSrc: '/assets/dressup-hd/crystal-locs-medallion.webp',
    x: 0,
    y: 0,
    w: 1,
    h: 1,
    maxDim: 620,
    preKeyed: true,
  },
};

export function isFlatLayPiece(itemId: string): boolean {
  return (
    Object.prototype.hasOwnProperty.call(FLAT_LAY_REGIONS, itemId) ||
    hasAnyFitLayer(itemId) ||
    Boolean(getProductArtUrl(itemId))
  );
}

/**
 * Optional high-detail renders that provide standalone studio-white garment assets.
 */
export const HD_PIECE_OVERRIDES: Record<string, string> = {
  'stripe-halfzip': stripeHalfZipRelaxedImg,
  'stripe-halfzip-tpose': stripeHalfZipTPoseImg,
  'plaid-shorts': plaidShortsImg,
  'white-hightops': whiteHightopsImg,
  'amber-wrap-shades': amberWrapShadesImg,
};

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img.naturalWidth ? img : null);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

const pieceCache = new Map<string, string>();
const sheetPromises = new Map<string, Promise<HTMLImageElement | null>>();
const pendingPiecePromises = new Map<string, Promise<string | null>>();

function loadFlatLaySheet(src: string = CLOTHING_FLAT_LAY_SRC): Promise<HTMLImageElement | null> {
  const existing = sheetPromises.get(src);
  if (existing) return existing;
  const task = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      sheetPromises.delete(src);
      resolve(null);
    };
    img.src = src;
  });
  sheetPromises.set(src, task);
  return task;
}

/**
 * Exterior-connected flood-fill studio white & soft drop-shadow removal
 * tuned for flat-lay garments & silver/diamond jewelry so bright metallic
 * interior highlights (watch dial, platinum ring, VVS chain) stay 100% solid.
 */
function keyOutFlatLayWhite(
  imageData: ImageData,
  preserveLightGarments = false
): void {
  const { width, height, data } = imageData;
  const buffers = createKeyerBuffers(width, height);
  const { visited, queue, isBg } = buffers;
  const total = width * height;

  let qHead = 0;
  let qTail = 0;

  const isBgPixel = (idx: number): boolean => {
    const o = idx * 4;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const max = r > g ? (r > b ? r : b) : g > b ? g : b;
    const min = r < g ? (r < b ? r : b) : g < b ? g : b;
    const sat = max - min;
    const luma = (r * 77 + g * 150 + b * 29) >> 8;

    if (preserveLightGarments) {
      // Strictly strip pure studio-white exterior while keeping white leather, laces, socks & drawstrings solid
      if (luma >= 245 && sat <= 10) return true;
      return false;
    }

    // Pure white studio surface & soft neutral drop shadows connected to border
    if (luma >= 224 && sat <= 24) return true;
    if (luma >= 198 && sat <= 13) return true;
    return false;
  };

  const trySeed = (x: number, y: number) => {
    const idx = y * width + x;
    if (visited[idx]) return;
    if (isBgPixel(idx)) {
      visited[idx] = 1;
      isBg[idx] = 1;
      queue[qTail++] = idx;
    }
  };

  for (let x = 0; x < width; x++) {
    trySeed(x, 0);
    trySeed(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    trySeed(0, y);
    trySeed(width - 1, y);
  }

  // Also seed pure studio white inside open loops (like inside the Cuban chain neck hole or ring hole)
  if (!preserveLightGarments) {
    for (let y = 4; y < height - 4; y += 3) {
      for (let x = 4; x < width - 4; x += 3) {
        const idx = y * width + x;
        if (visited[idx]) continue;
        const o = idx * 4;
        const r = data[o];
        const g = data[o + 1];
        const b = data[o + 2];
        if (r >= 247 && g >= 247 && b >= 247) {
          visited[idx] = 1;
          isBg[idx] = 1;
          queue[qTail++] = idx;
        }
      }
    }
  }

  while (qHead < qTail) {
    const idx = queue[qHead++];
    const x = idx % width;
    const y = (idx - x) / width;

    if (x > 0) {
      const n = idx - 1;
      if (!visited[n] && isBgPixel(n)) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[qTail++] = n;
      }
    }
    if (x < width - 1) {
      const n = idx + 1;
      if (!visited[n] && isBgPixel(n)) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[qTail++] = n;
      }
    }
    if (y > 0) {
      const n = idx - width;
      if (!visited[n] && isBgPixel(n)) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[qTail++] = n;
      }
    }
    if (y < height - 1) {
      const n = idx + width;
      if (!visited[n] && isBgPixel(n)) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[qTail++] = n;
      }
    }
  }

  for (let i = 0; i < total; i++) {
    if (isBg[i]) {
      data[i * 4 + 3] = 0;
    }
  }

  // 1px anti-aliased edge defringing
  for (let y = 1; y < height - 1; y++) {
    const rowOffset = y * width;
    for (let x = 1; x < width - 1; x++) {
      const idx = rowOffset + x;
      if (isBg[idx]) continue;

      let bgNeighbors = 0;
      if (isBg[idx - 1]) bgNeighbors++;
      if (isBg[idx + 1]) bgNeighbors++;
      if (isBg[idx - width]) bgNeighbors++;
      if (isBg[idx + width]) bgNeighbors++;
      if (bgNeighbors === 0) continue;

      const o = idx * 4;
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      const max = r > g ? (r > b ? r : b) : g > b ? g : b;
      const min = r < g ? (r < b ? r : b) : g < b ? g : b;
      const sat = max - min;
      const luma = (r * 77 + g * 150 + b * 29) >> 8;

      const fringeLuma = preserveLightGarments ? 236 : 180;
      const fringeSat = preserveLightGarments ? 12 : 36;
      if (luma > fringeLuma && sat < fringeSat) {
        const alpha = preserveLightGarments
          ? Math.max(0.2, 1 - ((luma - 234) / 22) * 0.72)
          : Math.max(0.12, 1 - ((luma - 175) / 78) * 0.85);
        data[o + 3] = Math.round(alpha * 255);
      }
    }
  }
}

/**
 * Extracts, white-keys, and tightly trims a single clothing/jewelry piece from
 * the uploaded studio flat-lay photo into a cached transparent PNG data URL.
 */
export async function getFlatLayPieceDataUrl(
  itemId: string
): Promise<string | null> {
  const cached = pieceCache.get(itemId);
  if (cached) return cached;

  const region = FLAT_LAY_REGIONS[itemId];
  if (!region) {
    return getProductArtUrl(itemId) ?? null;
  }

  const inflight = pendingPiecePromises.get(itemId);
  if (inflight) return inflight;

  const task = (async (): Promise<string | null> => {
    try {
      // Prefer the high-detail render when it has been uploaded
      const hdSrc = HD_PIECE_OVERRIDES[itemId];
      const hdImg = hdSrc ? await loadImage(hdSrc) : null;

      const sheet =
        hdImg ?? (await loadFlatLaySheet(region.sourceSrc ?? CLOTHING_FLAT_LAY_SRC));
      if (!sheet || !sheet.naturalWidth) return null;

      const sx = hdImg ? 0 : Math.round(region.x * sheet.naturalWidth);
      const sy = hdImg ? 0 : Math.round(region.y * sheet.naturalHeight);
      const sw = hdImg
        ? sheet.naturalWidth
        : Math.max(2, Math.round(region.w * sheet.naturalWidth));
      const sh = hdImg
        ? sheet.naturalHeight
        : Math.max(2, Math.round(region.h * sheet.naturalHeight));

      const mobileScale = isMobileOrLowMemDevice() ? 0.62 : 1;
      // HD renders get ~35% more pixels so the extra detail survives on retina screens
      const hdBoost = hdImg ? 1.35 : 1;
      const maxDim = Math.round((region.maxDim ?? 560) * mobileScale * hdBoost);
      const scale = Math.min(1, maxDim / Math.max(sw, sh));
      const w = Math.max(2, Math.round(sw * scale));
      const h = Math.max(2, Math.round(sh * scale));

      const workCanvas = document.createElement('canvas');
      workCanvas.width = w;
      workCanvas.height = h;
      const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        releaseCanvas(workCanvas);
        return null;
      }

      ctx.drawImage(sheet, sx, sy, sw, sh, 0, 0, w, h);
      if (!hdImg && region.clearRects && region.clearRects.length > 0) {
        ctx.fillStyle = '#FFFFFF';
        for (const rect of region.clearRects) {
          const rx0 = ((rect.x0 * sheet.naturalWidth - sx) / sw) * w;
          const ry0 = ((rect.y0 * sheet.naturalHeight - sy) / sh) * h;
          const rx1 = ((rect.x1 * sheet.naturalWidth - sx) / sw) * w;
          const ry1 = ((rect.y1 * sheet.naturalHeight - sy) / sh) * h;
          const cx0 = Math.max(0, Math.floor(rx0));
          const cy0 = Math.max(0, Math.floor(ry0));
          const cx1 = Math.min(w, Math.ceil(rx1));
          const cy1 = Math.min(h, Math.ceil(ry1));
          if (cx1 > cx0 && cy1 > cy0) {
            ctx.fillRect(cx0, cy0, cx1 - cx0, cy1 - cy0);
          }
        }
      }
      const imgData = ctx.getImageData(0, 0, w, h);
      if (!region.preKeyed) {
        keyOutFlatLayWhite(imgData, Boolean(region.preserveLightGarments));
        ctx.putImageData(imgData, 0, 0);
      }

      // Find tight non-transparent bounding box so piece centers cleanly in UI & on hero
      const d = imgData.data;
      let minX = w;
      let minY = h;
      let maxX = 0;
      let maxY = 0;
      for (let y = 0; y < h; y++) {
        const row = y * w;
        for (let x = 0; x < w; x++) {
          if (d[(row + x) * 4 + 3] > 28) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      if (maxX <= minX || maxY <= minY) {
        const url = workCanvas.toDataURL('image/png');
        releaseCanvas(workCanvas);
        pieceCache.set(itemId, url);
        return url;
      }

      const pad = 6;
      const tx = Math.max(0, minX - pad);
      const ty = Math.max(0, minY - pad);
      const tw = Math.min(w - tx, maxX - minX + 1 + pad * 2);
      const th = Math.min(h - ty, maxY - minY + 1 + pad * 2);

      const outCanvas = document.createElement('canvas');
      outCanvas.width = tw;
      outCanvas.height = th;
      const outCtx = outCanvas.getContext('2d');
      if (!outCtx) {
        releaseCanvas(workCanvas);
        releaseCanvas(outCanvas);
        return null;
      }
      outCtx.drawImage(workCanvas, tx, ty, tw, th, 0, 0, tw, th);
      releaseCanvas(workCanvas);

      const dataUrl = outCanvas.toDataURL('image/png');
      releaseCanvas(outCanvas);
      pieceCache.set(itemId, dataUrl);
      return dataUrl;
    } catch {
      return null;
    }
  })();

  pendingPiecePromises.set(itemId, task);
  const res = await task;
  pendingPiecePromises.delete(itemId);
  return res;
}

export function getCachedFlatLayPiece(itemId: string): string | null {
  return pieceCache.get(itemId) ?? getProductArtUrl(itemId) ?? null;
}

const standaloneCutoutCache = new Map<string, string>();
const pendingStandalonePromises = new Map<string, Promise<string | null>>();

export function getCachedStandaloneCutout(key: string): string | null {
  return standaloneCutoutCache.get(key) ?? null;
}

/**
 * Keys pure outer studio white from a standalone physical product photo
 * (preserving interior white text/highlights) and trims to a tight transparent PNG.
 */
export async function getStandaloneCutoutDataUrl(
  key: string,
  src: string,
  maxDimBase = 680
): Promise<string | null> {
  const cached = standaloneCutoutCache.get(key);
  if (cached) return cached;

  const inflight = pendingStandalonePromises.get(key);
  if (inflight) return inflight;

  const task = (async (): Promise<string | null> => {
    try {
      const img = await loadImage(src);
      if (!img || !img.naturalWidth) return null;

      const mobileScale = isMobileOrLowMemDevice() ? 0.65 : 1;
      const maxDim = Math.round(maxDimBase * mobileScale);
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(2, Math.round(img.naturalWidth * scale));
      const h = Math.max(2, Math.round(img.naturalHeight * scale));

      const workCanvas = document.createElement('canvas');
      workCanvas.width = w;
      workCanvas.height = h;
      const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        releaseCanvas(workCanvas);
        return null;
      }

      ctx.drawImage(img, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h);
      keyOutFlatLayWhite(imgData, true);
      ctx.putImageData(imgData, 0, 0);

      const d = imgData.data;
      let minX = w;
      let minY = h;
      let maxX = 0;
      let maxY = 0;
      for (let y = 0; y < h; y++) {
        const row = y * w;
        for (let x = 0; x < w; x++) {
          if (d[(row + x) * 4 + 3] > 28) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      if (maxX <= minX || maxY <= minY) {
        const url = workCanvas.toDataURL('image/png');
        releaseCanvas(workCanvas);
        standaloneCutoutCache.set(key, url);
        return url;
      }

      const pad = 6;
      const tx = Math.max(0, minX - pad);
      const ty = Math.max(0, minY - pad);
      const tw = Math.min(w - tx, maxX - minX + 1 + pad * 2);
      const th = Math.min(h - ty, maxY - minY + 1 + pad * 2);

      const outCanvas = document.createElement('canvas');
      outCanvas.width = tw;
      outCanvas.height = th;
      const outCtx = outCanvas.getContext('2d');
      if (!outCtx) {
        releaseCanvas(workCanvas);
        releaseCanvas(outCanvas);
        return null;
      }
      outCtx.drawImage(workCanvas, tx, ty, tw, th, 0, 0, tw, th);
      releaseCanvas(workCanvas);

      const dataUrl = outCanvas.toDataURL('image/png');
      releaseCanvas(outCanvas);
      standaloneCutoutCache.set(key, dataUrl);
      return dataUrl;
    } catch {
      return null;
    }
  })();

  pendingStandalonePromises.set(key, task);
  const res = await task;
  pendingStandalonePromises.delete(key);
  return res;
}

let preloadingStarted = false;

/** Pre-extracts signature pieces sequentially in background without spiking mobile memory */
export function preloadAllFlatLayPieces(): void {
  if (preloadingStarted || isMobileOrLowMemDevice()) return;
  preloadingStarted = true;
  const ids = Object.keys(FLAT_LAY_REGIONS);
  let idx = 0;
  const step = () => {
    if (idx >= ids.length) return;
    const id = ids[idx++];
    void getFlatLayPieceDataUrl(id).finally(() => {
      window.setTimeout(step, 40);
    });
  };
  step();
}
