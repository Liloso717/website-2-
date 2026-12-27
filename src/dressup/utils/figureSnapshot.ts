/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { releaseCanvas } from './mobilePerf';

/** Marks a canvas that holds 3D Biggs, so photos and share cards know to use it as is */
export const BIGGS_3D_CANVAS = 'biggs3d';

/** The picture on the canvas with the empty space around him cut away */
export function snapFigure(source: HTMLCanvasElement | null): HTMLCanvasElement | null {
  if (!source || !source.width || !source.height) return null;
  // The edges are found on a small copy: quick, and close enough with a little margin
  const k = Math.min(1, 240 / Math.max(source.width, source.height));
  const w = Math.max(1, Math.round(source.width * k));
  const h = Math.max(1, Math.round(source.height * k));
  const small = document.createElement('canvas');
  small.width = w;
  small.height = h;
  try {
    const sctx = small.getContext('2d', { willReadFrequently: true });
    if (!sctx) return null;
    sctx.drawImage(source, 0, 0, w, h);
    const px = sctx.getImageData(0, 0, w, h).data;
    let [x0, y0, x1, y1] = [w, h, -1, -1];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (px[(y * w + x) * 4 + 3] < 24) continue;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
    }
    if (x1 < 0) return null;
    const left = Math.max(0, Math.floor((x0 - 2) / k));
    const top = Math.max(0, Math.floor((y0 - 2) / k));
    const out = document.createElement('canvas');
    out.width = Math.min(source.width, Math.ceil((x1 + 3) / k)) - left;
    out.height = Math.min(source.height, Math.ceil((y1 + 3) / k)) - top;
    out.getContext('2d')?.drawImage(source, -left, -top);
    return out;
  } catch {
    return null;
  } finally {
    releaseCanvas(small);
  }
}

/** 3D Biggs on this stage as a picture for the share card, or null when another figure is up */
export function getBiggs3DPicture(stage: HTMLElement | null): string | null {
  const canvas = stage?.querySelector<HTMLCanvasElement>(`canvas[data-${BIGGS_3D_CANVAS}]`) ?? null;
  const snapped = snapFigure(canvas);
  if (!snapped) return null;
  try {
    return snapped.toDataURL('image/png');
  } finally {
    releaseCanvas(snapped);
  }
}
