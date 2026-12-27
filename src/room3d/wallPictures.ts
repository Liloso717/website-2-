/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { isMobileOrLowMemDevice, releaseCanvas } from '../dressup/utils/mobilePerf';

export const HEADING = "Syne, 'Plus Jakarta Sans', system-ui, sans-serif";
export const BODY = "'Plus Jakarta Sans', system-ui, sans-serif";

/** Resolves with the picture, or null if it can't load, so a wall never waits on one bad file. */
export function loadPicture(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** Fills a box with a picture, cropping what doesn't fit. `lean` 0 keeps its top, 1 its bottom. */
export function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
  lean = 0.35
) {
  const iw = (img as HTMLVideoElement).videoWidth || img.width;
  const ih = (img as HTMLVideoElement).videoHeight || img.height;
  if (!iw || !ih) return;
  const scale = Math.max(w / iw, h / ih);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) * lean, sw, sh, x, y, w, h);
}

export interface DrawnSurface {
  material: THREE.MeshBasicMaterial;
  /** Repaints the surface. Does nothing once the scene is gone. */
  paint: (draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void) => void;
}

/** A flat surface painted on a canvas: signs, screens and title cards. Reads the same in any light. */
export function drawnSurface(width: number, height: number, transparent = false): DrawnSurface {
  const isMobile = isMobileOrLowMemDevice();
  const maxDim = isMobile ? 1024 : 2048;
  const largest = Math.max(width, height);
  const scale = largest > maxDim ? maxDim / largest : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d');
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = isMobile ? 4 : 8;
  const material = new THREE.MeshBasicMaterial({ map, transparent, toneMapped: false });
  let gone = false;
  material.addEventListener('dispose', () => {
    gone = true;
    map.dispose();
    releaseCanvas(canvas);
  });
  return {
    material,
    paint: (draw) => {
      if (!ctx || gone) return;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      draw(ctx, width, height);
      ctx.restore();
      map.needsUpdate = true;
    },
  };
}

/** Waits for the site's own typefaces, so painted words match the rest of the site. */
export async function siteFonts(): Promise<void> {
  try {
    await Promise.all([
      document.fonts?.load?.("800 64px Syne"),
      document.fonts?.load?.("600 64px 'Plus Jakarta Sans'"),
    ]);
  } catch {
    // The fallback typeface is fine
  }
}
