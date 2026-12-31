/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { extractCanvasRgbaAndRelease, isMobileOrLowMemDevice, releaseCanvas } from '../dressup/utils/mobilePerf';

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

/** Cuts a line of text to fit, with an ellipsis */
export function fitText(ctx: CanvasRenderingContext2D, text: string, width: number): string {
  if (ctx.measureText(text).width <= width) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > width) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

/** Breaks words over as many lines as they need, and stops at `most` */
export function wrapText(ctx: CanvasRenderingContext2D, words: string, width: number, most: number): string[] {
  const lines: string[] = [];
  let line = '';
  words.split(' ').forEach((word) => {
    const longer = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(longer).width > width) {
      lines.push(line);
      line = word;
    } else line = longer;
  });
  if (line) lines.push(line);
  if (lines.length > most) {
    lines.length = most;
    lines[most - 1] = `${lines[most - 1].replace(/[\s,.:&-]+$/, '')}…`;
  }
  return lines;
}

export interface DrawnSurface {
  material: THREE.MeshBasicMaterial;
  /** Repaints the surface. Does nothing once the scene is gone. */
  paint: (draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void) => void;
}

/** A flat surface painted on a canvas: signs, screens and title cards. Reads the same in any light. */
export function drawnSurface(width: number, height: number, transparent = false): DrawnSurface {
  const isMobile = isMobileOrLowMemDevice();
  const maxDim = isMobile ? 768 : 2048;
  const largest = Math.max(width, height);
  const scale = largest > maxDim ? maxDim / largest : 1;
  const targetW = Math.max(1, Math.round(width * scale));
  const targetH = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement('canvas');
  let activeMap: THREE.Texture;
  let desktopCtx: CanvasRenderingContext2D | null = null;

  if (isMobile) {
    // Tiny 1x1 placeholder DataTexture until first paint(); zero live 2D canvas IOSurface kept on iPhone
    const placeholder = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
    placeholder.colorSpace = THREE.SRGBColorSpace;
    placeholder.flipY = true;
    placeholder.needsUpdate = true;
    activeMap = placeholder;
  } else {
    canvas.width = targetW;
    canvas.height = targetH;
    desktopCtx = canvas.getContext('2d');
    const ctex = new THREE.CanvasTexture(canvas);
    ctex.colorSpace = THREE.SRGBColorSpace;
    ctex.anisotropy = 8;
    activeMap = ctex;
  }

  const material = new THREE.MeshBasicMaterial({ map: activeMap, transparent, toneMapped: false });
  let gone = false;
  material.addEventListener('dispose', () => {
    gone = true;
    activeMap.dispose();
    releaseCanvas(canvas);
  });
  return {
    material,
    paint: (draw) => {
      if (gone) return;
      if (isMobile) {
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d', { willReadFrequently: true }) || canvas.getContext('2d');
        if (!ctx) {
          releaseCanvas(canvas);
          return;
        }
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        ctx.clearRect(0, 0, width, height);
        ctx.save();
        draw(ctx, width, height);
        ctx.restore();
        const baked = extractCanvasRgbaAndRelease(canvas);
        if (!baked) return;
        // Reuse the existing DataTexture buffer in-place on repaints (gauges, nav, clock)
        // to avoid GPU texture allocation/disposal thrashing and material recompilation.
        if (
          activeMap instanceof THREE.DataTexture &&
          activeMap.image &&
          activeMap.image.width === baked.width &&
          activeMap.image.height === baked.height &&
          activeMap.image.data &&
          activeMap.image.data.length === baked.data.length
        ) {
          activeMap.image.data.set(baked.data);
          activeMap.needsUpdate = true;
          return;
        }
        const nextMap = new THREE.DataTexture(
          baked.data,
          baked.width,
          baked.height,
          THREE.RGBAFormat,
          THREE.UnsignedByteType
        );
        nextMap.colorSpace = THREE.SRGBColorSpace;
        nextMap.flipY = true;
        nextMap.generateMipmaps = true;
        nextMap.minFilter = THREE.LinearMipmapLinearFilter;
        nextMap.magFilter = THREE.LinearFilter;
        nextMap.anisotropy = 4;
        nextMap.needsUpdate = true;
        const prevMap = activeMap;
        activeMap = nextMap;
        material.map = nextMap;
        material.needsUpdate = true;
        prevMap.dispose();
        return;
      }
      if (!desktopCtx) return;
      desktopCtx.setTransform(scale, 0, 0, scale, 0, 0);
      desktopCtx.clearRect(0, 0, width, height);
      desktopCtx.save();
      draw(desktopCtx, width, height);
      desktopCtx.restore();
      activeMap.needsUpdate = true;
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
