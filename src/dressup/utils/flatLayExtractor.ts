import { createKeyerBuffers } from './chromaKey';
import { isMobileOrLowMemDevice, releaseCanvas } from './mobilePerf';

export const CLOTHING_FLAT_LAY_SRC = '/assets/aistudio/IMG_3787_d65c0f84.webp';

export interface FlatLayRegion {
  /** Normalized crop bounds [0..1] on the 2400x1792 flat-lay photo */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Output max dimension in pixels */
  maxDim?: number;
}

/**
 * Exact non-overlapping crop coordinates for every luxury piece in
 * /assets/aistudio/IMG_3787_d65c0f84.jpeg (2400x1792).
 */
export const FLAT_LAY_REGIONS: Record<string, FlatLayRegion> = {
  'croc-fedora': { x: 0.02, y: 0.02, w: 0.25, h: 0.225, maxDim: 520 },
  'wayfarer-shades': { x: 0.275, y: 0.09, w: 0.16, h: 0.125, maxDim: 440 },
  'tan-silk-shirt': { x: 0.455, y: 0.03, w: 0.23, h: 0.37, maxDim: 560 },
  'croc-trousers': { x: 0.685, y: 0.03, w: 0.295, h: 0.625, maxDim: 680 },
  'croc-blazer': { x: 0.02, y: 0.248, w: 0.428, h: 0.568, maxDim: 680 },
  'mrbiggs-bust-chain': { x: 0.455, y: 0.405, w: 0.2, h: 0.57, maxDim: 620 },
  'chrono-watch': { x: 0.658, y: 0.685, w: 0.088, h: 0.185, maxDim: 420 },
  'signet-ring': { x: 0.355, y: 0.835, w: 0.08, h: 0.095, maxDim: 320 },
  'croc-loafers': { x: 0.765, y: 0.665, w: 0.215, h: 0.305, maxDim: 520 },
};

export function isFlatLayPiece(itemId: string): boolean {
  return Object.prototype.hasOwnProperty.call(FLAT_LAY_REGIONS, itemId);
}

/**
 * Optional high-detail renders (Higgsfield) that replace the flat-lay crop for
 * a piece. Drop a white-background PNG at the path to upgrade that item; if the
 * file is missing the original flat-lay crop is used automatically.
 */
export const HD_PIECE_OVERRIDES: Record<string, string> = {
  'croc-blazer': '/assets/dressup-hd/croc-blazer.png',
  'mrbiggs-bust-chain': '/assets/dressup-hd/mrbiggs-bust-chain.png',
  'croc-fedora': '/assets/dressup-hd/croc-fedora.png',
  'croc-loafers': '/assets/dressup-hd/croc-loafers.png',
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
let sheetPromise: Promise<HTMLImageElement | null> | null = null;
const pendingPiecePromises = new Map<string, Promise<string | null>>();

function loadFlatLaySheet(): Promise<HTMLImageElement | null> {
  if (sheetPromise) return sheetPromise;
  sheetPromise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      sheetPromise = null;
      resolve(null);
    };
    img.src = CLOTHING_FLAT_LAY_SRC;
  });
  return sheetPromise;
}

/**
 * Exterior-connected flood-fill studio white & soft drop-shadow removal
 * tuned for flat-lay garments & silver/diamond jewelry so bright metallic
 * interior highlights (watch dial, platinum ring, VVS chain) stay 100% solid.
 */
function keyOutFlatLayWhite(imageData: ImageData): void {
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

      if (luma > 180 && sat < 36) {
        const alpha = Math.max(0.12, 1 - ((luma - 175) / 78) * 0.85);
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
  if (!region) return null;

  const inflight = pendingPiecePromises.get(itemId);
  if (inflight) return inflight;

  const task = (async (): Promise<string | null> => {
    try {
      // Prefer the high-detail render when it has been uploaded
      const hdSrc = HD_PIECE_OVERRIDES[itemId];
      const hdImg = hdSrc ? await loadImage(hdSrc) : null;

      const sheet = hdImg ?? (await loadFlatLaySheet());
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
      const imgData = ctx.getImageData(0, 0, w, h);
      keyOutFlatLayWhite(imgData);
      ctx.putImageData(imgData, 0, 0);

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
  return pieceCache.get(itemId) ?? null;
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
