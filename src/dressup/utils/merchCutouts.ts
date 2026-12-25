/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Turns official Printful merch photos into wearable virtual pieces, in the browser:
 *
 * 1. The photo is loaded through our own server (/api/printful-image) so the canvas
 *    may read its pixels.
 * 2. getStandaloneCutoutDataUrl keys out the outer white background (keeping white
 *    print details like "The W Club") and trims it to a transparent PNG.
 * 3. For wearing on the model, some pieces get an on-body shape:
 *      - 'waistband'     → only the top strip of the boxers, peeking above the pants
 *      - 'neck-triangle' → the square bandana folded on the diagonal, worn at the neck
 */

import { getStandaloneCutoutDataUrl } from './flatLayExtractor';

export type MerchBodyShape = 'waistband' | 'neck-triangle';

const bodyArtCache = new Map<string, string>();
const pendingBodyArt = new Map<string, Promise<string | null>>();

function loadDataImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img.naturalWidth ? img : null);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function getCachedMerchCutout(itemId: string): string | null {
  return bodyArtCache.get(`${itemId}::cutout`) ?? null;
}

export function getCachedMerchBackCutout(itemId: string): string | null {
  return bodyArtCache.get(`${itemId}::back-cutout`) ?? null;
}

export function getCachedMerchBodyArt(itemId: string, shape: MerchBodyShape): string | null {
  return bodyArtCache.get(`${itemId}::${shape}`) ?? null;
}

/** Transparent cut-out of the whole product front photo. */
export async function getMerchCutout(itemId: string, proxiedSrc: string): Promise<string | null> {
  const key = `${itemId}::cutout`;
  const cached = bodyArtCache.get(key);
  if (cached) return cached;
  const url = await getStandaloneCutoutDataUrl(`merch:${itemId}`, proxiedSrc, 720);
  if (url) bodyArtCache.set(key, url);
  return url;
}

/** Transparent cut-out of the real Shopify product back photo (when available). */
export async function getMerchBackCutout(
  itemId: string,
  proxiedBackSrc: string
): Promise<string | null> {
  const key = `${itemId}::back-cutout`;
  const cached = bodyArtCache.get(key);
  if (cached) return cached;
  const url = await getStandaloneCutoutDataUrl(`merch-back:${itemId}`, proxiedBackSrc, 720);
  if (url) bodyArtCache.set(key, url);
  return url;
}

/** On-body version of the cut-out (waistband strip or folded neck bandana). */
export async function getMerchBodyArt(
  itemId: string,
  proxiedSrc: string,
  shape: MerchBodyShape
): Promise<string | null> {
  const key = `${itemId}::${shape}`;
  const cached = bodyArtCache.get(key);
  if (cached) return cached;
  const inflight = pendingBodyArt.get(key);
  if (inflight) return inflight;

  const task = (async (): Promise<string | null> => {
    const cutout = await getMerchCutout(itemId, proxiedSrc);
    if (!cutout) return null;
    const img = await loadDataImage(cutout);
    if (!img) return null;
    const w = img.naturalWidth;
    const h = img.naturalHeight;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    if (shape === 'waistband') {
      // Top ~21% of the trimmed boxers = the printed waistband
      const stripH = Math.max(4, Math.round(h * 0.21));
      canvas.width = w;
      canvas.height = stripH;
      ctx.drawImage(img, 0, 0, w, stripH, 0, 0, w, stripH);
    } else {
      // Square bandana rotated 45°, keep the lower half → a triangle hanging down
      const diag = Math.round(Math.sqrt(w * w + h * h));
      canvas.width = diag;
      canvas.height = Math.round(diag / 2);
      ctx.translate(diag / 2, 0);
      ctx.rotate(Math.PI / 4);
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
    }

    const url = canvas.toDataURL('image/png');
    canvas.width = 0;
    canvas.height = 0;
    bodyArtCache.set(key, url);
    return url;
  })();

  pendingBodyArt.set(key, task);
  try {
    return await task;
  } finally {
    pendingBodyArt.delete(key);
  }
}
