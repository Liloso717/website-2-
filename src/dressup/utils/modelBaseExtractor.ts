import { MEDIA_ASSETS } from '../data/wardrobe';
import { renderTransparentImageToCanvas } from './chromaKey';
import { isMobileOrLowMemDevice, releaseCanvas } from './mobilePerf';

export type ModelAngle =
  | 'front'
  | 'three-quarter-right'
  | 'side-right'
  | 'back'
  | 'side-left'
  | 'three-quarter-left';

export const MODEL_TURNTABLE_ANGLES: ModelAngle[] = [
  'front',
  'three-quarter-right',
  'side-right',
  'back',
  'side-left',
  'three-quarter-left',
];

const angleCanvasCache = new Map<ModelAngle, HTMLCanvasElement>();
let extractAllPromise: Promise<void> | null = null;
let tPoseFrontCanvas: HTMLCanvasElement | null = null;
let tPoseFrontPromise: Promise<HTMLCanvasElement | null> | null = null;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Automatically finds the exact horizontal [minX, maxX] bounding spans of each
 * pose on a studio-white orthographic turnaround sheet using column non-white density.
 */
function detectHorizontalPoseSpans(
  img: HTMLImageElement,
  expectedCount: number,
  fallbackFractions: [number, number][]
): [number, number][] {
  const maxProbeW = isMobileOrLowMemDevice() ? 688 : 1376;
  const probeW = Math.min(maxProbeW, img.naturalWidth);
  const scale = probeW / img.naturalWidth;
  const probeH = Math.max(1, Math.round(img.naturalHeight * scale));

  const c = document.createElement('canvas');
  c.width = probeW;
  c.height = probeH;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    releaseCanvas(c);
    return fallbackFractions.map(([a, b]) => [
      Math.round(a * img.naturalWidth),
      Math.round(b * img.naturalWidth),
    ]);
  }

  ctx.drawImage(img, 0, 0, probeW, probeH);
  const data = ctx.getImageData(0, 0, probeW, probeH).data;
  releaseCanvas(c);

  // Count non-white foreground pixels in each column (skip extreme top/bottom shadow edges)
  const colCounts = new Uint16Array(probeW);
  const yStart = Math.round(probeH * 0.04);
  const yEnd = Math.round(probeH * 0.94);

  for (let y = yStart; y < yEnd; y++) {
    const rowOff = y * probeW * 4;
    for (let x = 0; x < probeW; x++) {
      const o = rowOff + x * 4;
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      // Strictly non-white studio pixel
      if (r < 236 || g < 236 || b < 236) {
        colCounts[x]++;
      }
    }
  }

  // Group contiguous columns with >= 4 foreground pixels into pose segments
  const rawSegments: [number, number][] = [];
  let inSeg = false;
  let segStart = 0;
  const minWidthPx = Math.round(probeW * 0.045);

  for (let x = 0; x < probeW; x++) {
    const active = colCounts[x] >= 4;
    if (active && !inSeg) {
      inSeg = true;
      segStart = x;
    } else if (!active && inSeg) {
      inSeg = false;
      if (x - segStart >= minWidthPx) {
        rawSegments.push([segStart, x - 1]);
      }
    }
  }
  if (inSeg && probeW - segStart >= minWidthPx) {
    rawSegments.push([segStart, probeW - 1]);
  }

  if (rawSegments.length === expectedCount) {
    const pad = Math.round(img.naturalWidth * 0.004);
    return rawSegments.map(([s, e]) => [
      Math.max(0, Math.round(s / scale) - pad),
      Math.min(img.naturalWidth, Math.round(e / scale) + pad),
    ]);
  }

  return fallbackFractions.map(([a, b]) => [
    Math.round(a * img.naturalWidth),
    Math.round(b * img.naturalWidth),
  ]);
}

function cropPoseToTransparentCanvas(
  sheet: HTMLImageElement,
  sx: number,
  ex: number,
  targetHeight: number
): HTMLCanvasElement {
  const sw = Math.max(8, ex - sx);
  const sh = sheet.naturalHeight;

  const cropCanvas = document.createElement('canvas');
  cropCanvas.width = sw;
  cropCanvas.height = sh;
  const cropCtx = cropCanvas.getContext('2d');
  if (cropCtx) {
    cropCtx.fillStyle = '#FFFFFF';
    cropCtx.fillRect(0, 0, sw, sh);
    cropCtx.drawImage(sheet, sx, 0, sw, sh, 0, 0, sw, sh);
  }

  const outCanvas = document.createElement('canvas');
  renderTransparentImageToCanvas(cropCanvas, outCanvas, targetHeight, true);
  releaseCanvas(cropCanvas);
  return outCanvas;
}

async function ensureAllAnglesExtracted(
  targetHeight = isMobileOrLowMemDevice() ? 480 : 760
): Promise<void> {
  if (extractAllPromise) return extractAllPromise;

  extractAllPromise = (async () => {
    const isMobile = isMobileOrLowMemDevice();
    let sheet4: HTMLImageElement | null = null;
    let sheet3: HTMLImageElement | null = null;
    if (isMobile) {
      sheet4 = await loadImage(MEDIA_ASSETS.modelBaseTurnaroundSheet);
      sheet3 = await loadImage(MEDIA_ASSETS.modelBaseThreeQuarterSheet);
    } else {
      [sheet4, sheet3] = await Promise.all([
        loadImage(MEDIA_ASSETS.modelBaseTurnaroundSheet),
        loadImage(MEDIA_ASSETS.modelBaseThreeQuarterSheet),
      ]);
    }

    if (sheet4 && sheet4.naturalWidth > 0) {
      // 4-view orthographic straight-arm standing sheet: Front, Left Side, Back, Right Side
      const spans4 = detectHorizontalPoseSpans(sheet4, 4, [
        [0.09, 0.33],
        [0.36, 0.51],
        [0.54, 0.77],
        [0.80, 0.96],
      ]);
      const order4: ModelAngle[] = ['front', 'side-left', 'back', 'side-right'];
      order4.forEach((angle, idx) => {
        const [sx, ex] = spans4[idx];
        angleCanvasCache.set(
          angle,
          cropPoseToTransparentCanvas(sheet4, sx, ex, targetHeight)
        );
      });
    }

    if (sheet3 && sheet3.naturalWidth > 0) {
      // 3-view straight-arm standing sheet: 3/4 Right (facing right), Back, 3/4 Left (facing left)
      const spans3 = detectHorizontalPoseSpans(sheet3, 3, [
        [0.08, 0.29],
        [0.38, 0.62],
        [0.72, 0.93],
      ]);
      angleCanvasCache.set(
        'three-quarter-right',
        cropPoseToTransparentCanvas(sheet3, spans3[0][0], spans3[0][1], targetHeight)
      );
      angleCanvasCache.set(
        'three-quarter-left',
        cropPoseToTransparentCanvas(sheet3, spans3[2][0], spans3[2][1], targetHeight)
      );
      if (!angleCanvasCache.has('back')) {
        angleCanvasCache.set(
          'back',
          cropPoseToTransparentCanvas(sheet3, spans3[1][0], spans3[1][1], targetHeight)
        );
      }
    }

    // Fallback to standalone front image if sheet failed
    if (!angleCanvasCache.has('front')) {
      const solo = await loadImage(MEDIA_ASSETS.shirtlessHeroImage);
      if (solo && solo.naturalWidth > 0) {
        const out = document.createElement('canvas');
        renderTransparentImageToCanvas(solo, out, targetHeight, true);
        angleCanvasCache.set('front', out);
      }
    }

    if (angleCanvasCache.size === 0) {
      extractAllPromise = null;
    }
  })();

  return extractAllPromise;
}

export function preloadModelBaseAngles(): void {
  void ensureAllAnglesExtracted();
}

export async function getModelBaseAngleCanvas(
  angle: ModelAngle = 'front'
): Promise<HTMLCanvasElement | null> {
  await ensureAllAnglesExtracted();
  return (
    angleCanvasCache.get(angle) ??
    angleCanvasCache.get('front') ??
    null
  );
}

/**
 * Loads the legacy T-pose front base strictly on demand for Pose Library presets
 * that perform 2D skeletal bent-arm articulation (e.g. arms crossed, hands on hips).
 */
export async function getModelBaseTPoseFrontCanvas(
  targetHeight = isMobileOrLowMemDevice() ? 480 : 760
): Promise<HTMLCanvasElement | null> {
  if (tPoseFrontCanvas) return tPoseFrontCanvas;
  if (tPoseFrontPromise) return tPoseFrontPromise;

  tPoseFrontPromise = (async () => {
    const sheet = await loadImage(MEDIA_ASSETS.modelBaseTPoseSheet);
    if (sheet && sheet.naturalWidth > 0) {
      const spans4 = detectHorizontalPoseSpans(sheet, 4, [
        [0.0, 0.365],
        [0.362, 0.478],
        [0.476, 0.828],
        [0.826, 0.99],
      ]);
      const [sx, ex] = spans4[0];
      tPoseFrontCanvas = cropPoseToTransparentCanvas(sheet, sx, ex, targetHeight);
      return tPoseFrontCanvas;
    }
    tPoseFrontPromise = null;
    return null;
  })();

  return tPoseFrontPromise;
}
