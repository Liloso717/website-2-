import { MEDIA_ASSETS } from '../data/wardrobe';
import { renderTransparentImageToCanvas } from './chromaKey';
import { isMobileOrLowMemDevice, releaseCanvas } from './mobilePerf';
import base1ShadesFrontImg from '../../assets/images/base1_shades_front_1796833496100.jpg';
import base1ShadesSideImg from '../../assets/images/base1_shades_side_1796833495898.jpg';
import base1NoGlassesFrontImg from '../../assets/images/base1_noglasses_front_1796833529813.jpg';
import base1NoGlassesSideImg from '../../assets/images/base1_noglasses_side_1796833530435.jpg';
import base1RelaxedBackImg from '../../assets/images/base1_relaxed_back_1796833502917.jpg';
import modelBase2FrontImg from '../../assets/images/model_base2_front_1796828599993.jpg';
import modelBase2SideLeftImg from '../../assets/images/model_base2_side_left_1796828600956.jpg';
import modelBase2BackImg from '../../assets/images/model_base2_back_1796828601558.jpg';
import modelBase2ZoomDetailImg from '../../assets/images/model_base2_zoom_detail_1796830262673.jpg';
import base3IcedFrontImg from '../../assets/images/base3_iced_front_1796835591688.jpg';
import base3IcedSideImg from '../../assets/images/base3_iced_side_1796835592222.jpg';
import base3IcedBackImg from '../../assets/images/base3_iced_back_1796835592658.jpg';
import base3IcedZoomImg from '../../assets/images/base3_iced_zoom_1796835594008.jpg';
import base2IcedNoCapZoomImg from '../../assets/images/base2_iced_nocap_zoom_1797000000000.jpg';

export type AvatarModelBaseId = 'base-1' | 'base-1-shades' | 'base-2' | 'base-3';

export type ModelAngle =
  | 'front'
  | 'three-quarter-right'
  | 'side-right'
  | 'back'
  | 'side-left'
  | 'three-quarter-left';

export const MODEL_TURNTABLE_ANGLES: ModelAngle[] = [
  'front',
  'side-right',
  'back',
  'side-left',
];

const MODEL_BASE2_TPOSE_SRC = '/assets/aistudio/IMG_4064_cdcd2925.webp';
const MODEL_BASE3_TPOSE_SRC = '/assets/aistudio/IMG_4084_0f926a39.jpeg';

export interface ModelBaseZoomSpecItem {
  label: string;
  value: string;
  /** Normalized focus point [0..100] inside the 3:4 portrait when inspecting this spec up close */
  focusX: number;
  focusY: number;
}

export interface ModelBaseZoomAnchor {
  x: number;
  y: number;
  widthPct: number;
}

interface NormalizedClearRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Alternate up-close portrait for the same base (e.g. Base #2 with no cap + iced chain). */
export interface ModelBaseZoomAltLook {
  /** Short toggle label for the default portrait */
  defaultToggleLabel: string;
  /** Short toggle label for this alternate portrait */
  toggleLabel: string;
  editionTitle: string;
  portraitSrc: string;
  cropRect?: NormalizedClearRect;
  specs: ModelBaseZoomSpecItem[];
  anchors: {
    hat: ModelBaseZoomAnchor;
    eyewear: ModelBaseZoomAnchor;
    chain: ModelBaseZoomAnchor;
  };
}

export interface ModelBaseZoomConfig {
  id: AvatarModelBaseId;
  label: string;
  editionTitle: string;
  portraitSrc: string;
  /** Optional normalized 3:4 portrait crop inside a full-body render */
  cropRect?: NormalizedClearRect;
  specs: ModelBaseZoomSpecItem[];
  anchors: {
    hat: ModelBaseZoomAnchor;
    eyewear: ModelBaseZoomAnchor;
    chain: ModelBaseZoomAnchor;
  };
  altLook?: ModelBaseZoomAltLook;
}

/**
 * Pixel-aligned 3:4 upper-body portrait crop on both relaxed-arms Base #1 renders
 * (848x1264) so toggling Glasses On / Off in Zoom Specs flips with zero shift.
 */
const BASE1_ZOOM_CROP_RECT: NormalizedClearRect = {
  x0: 0.265,
  y0: 0.02,
  x1: 0.735,
  y1: 0.44,
};

export const MODEL_BASE_ZOOM_SPECS: Record<
  AvatarModelBaseId,
  ModelBaseZoomConfig
> = {
  'base-1': {
    id: 'base-1',
    label: 'Base #1',
    editionTitle: 'Athletic Studio Base (No Glasses)',
    portraitSrc: base1NoGlassesFrontImg,
    cropRect: BASE1_ZOOM_CROP_RECT,
    specs: [
      { label: 'Locs', value: 'Copper-Twisted', focusX: 50, focusY: 14 },
      { label: 'Eyes', value: 'No Glasses', focusX: 50, focusY: 21 },
      { label: 'Grillz', value: 'Iced VVS Set', focusX: 50, focusY: 30 },
      { label: 'Build', value: 'Athletic Base', focusX: 50, focusY: 70 },
    ],
    anchors: {
      hat: { x: 50, y: 11.0, widthPct: 50 },
      eyewear: { x: 50, y: 20.5, widthPct: 28 },
      chain: { x: 50, y: 58.0, widthPct: 46 },
    },
  },
  'base-1-shades': {
    id: 'base-1-shades',
    label: 'Base #1',
    editionTitle: 'Athletic Studio Base (With Glasses)',
    portraitSrc: base1ShadesFrontImg,
    cropRect: BASE1_ZOOM_CROP_RECT,
    specs: [
      { label: 'Locs', value: 'Copper-Twisted', focusX: 50, focusY: 14 },
      { label: 'Glasses', value: 'Crimson Shades', focusX: 50, focusY: 21 },
      { label: 'Grillz', value: 'Iced VVS Set', focusX: 50, focusY: 30 },
      { label: 'Build', value: 'Athletic Base', focusX: 50, focusY: 70 },
    ],
    anchors: {
      hat: { x: 50, y: 11.0, widthPct: 50 },
      eyewear: { x: 50, y: 20.5, widthPct: 28 },
      chain: { x: 50, y: 58.0, widthPct: 46 },
    },
  },
  'base-2': {
    id: 'base-2',
    label: 'Base #2',
    editionTitle: 'Street Edition Base',
    portraitSrc: modelBase2ZoomDetailImg,
    specs: [
      { label: 'Cap', value: 'Crest Snapback', focusX: 46, focusY: 16 },
      { label: 'Shades', value: 'Crimson Wrap', focusX: 50, focusY: 34 },
      { label: 'Grillz', value: 'Iced VVS Set', focusX: 50, focusY: 48 },
      { label: 'Knit', value: 'Espresso Stripe Zip', focusX: 50, focusY: 78 },
    ],
    anchors: {
      hat: { x: 50, y: 15.0, widthPct: 62 },
      eyewear: { x: 50, y: 34.5, widthPct: 38 },
      chain: { x: 50, y: 76, widthPct: 54 },
    },
    altLook: {
      defaultToggleLabel: 'Cap',
      toggleLabel: 'No Cap',
      editionTitle: 'Street Edition Base (No Cap · Iced)',
      portraitSrc: base2IcedNoCapZoomImg,
      specs: [
        { label: 'Locs', value: 'Copper-Twisted', focusX: 50, focusY: 14 },
        { label: 'Shades', value: 'Crimson Wrap', focusX: 50, focusY: 22 },
        { label: 'Grillz', value: 'Gold & Chrome Fangs', focusX: 50, focusY: 35 },
        { label: 'Chain', value: 'Iced Locs Medallion', focusX: 48, focusY: 80 },
      ],
      anchors: {
        hat: { x: 50, y: 10.0, widthPct: 58 },
        eyewear: { x: 50, y: 22.0, widthPct: 33 },
        chain: { x: 50, y: 66.0, widthPct: 54 },
      },
    },
  },
  'base-3': {
    id: 'base-3',
    label: 'Base #3',
    editionTitle: 'Iced Medallion Edition',
    portraitSrc: base3IcedZoomImg,
    specs: [
      { label: 'Cap', value: 'Navy Fitted Cap', focusX: 48, focusY: 14 },
      { label: 'Shades', value: 'Crimson Wrap', focusX: 50, focusY: 26 },
      { label: 'Grillz', value: 'Iced VVS Set', focusX: 50, focusY: 37 },
      { label: 'Chain', value: 'Iced Locs Medallion', focusX: 50, focusY: 79 },
    ],
    anchors: {
      hat: { x: 49, y: 12.0, widthPct: 58 },
      eyewear: { x: 50, y: 26.5, widthPct: 33 },
      chain: { x: 50, y: 66.0, widthPct: 54 },
    },
  },
};

interface TurnaroundCropSpec {
  angle: ModelAngle;
  x0: number;
  x1: number;
  clearRects?: NormalizedClearRect[];
}

/**
 * T-pose front crop on IMG_4075 (with glasses) & IMG_4076 (without glasses),
 * used strictly on demand by the 2D skeletal Pose Library rig.
 */
const BASE1_TPOSE_FRONT_SPEC: TurnaroundCropSpec = {
  angle: 'front',
  x0: 0.005,
  x1: 0.3985,
  clearRects: [{ x0: 0.365, y0: 0.8, x1: 0.405, y1: 1.0 }],
};

const BASE3_TPOSE_FRONT_SPEC: TurnaroundCropSpec = {
  angle: 'front',
  x0: 0.005,
  x1: 0.398,
  clearRects: [{ x0: 0.365, y0: 0.385, x1: 0.405, y1: 1.0 }],
};

const angleCanvasCache = new Map<string, HTMLCanvasElement>();
const extractAllPromises = new Map<AvatarModelBaseId, Promise<void>>();
const tPoseFrontCache = new Map<AvatarModelBaseId, HTMLCanvasElement>();
const tPoseFrontPromises = new Map<
  AvatarModelBaseId,
  Promise<HTMLCanvasElement | null>
>();
const zoomPortraitCache = new Map<string, HTMLCanvasElement>();
const zoomPortraitPromises = new Map<
  string,
  Promise<HTMLCanvasElement | null>
>();

function cacheKey(baseId: AvatarModelBaseId, angle: ModelAngle): string {
  return `${baseId}:${angle}`;
}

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

function cropPoseToTransparentCanvas(
  sheet: HTMLImageElement,
  spec: TurnaroundCropSpec,
  targetHeight: number,
  preserveLightGarments = true
): HTMLCanvasElement {
  const natW = sheet.naturalWidth;
  const natH = sheet.naturalHeight;
  const sx = Math.max(0, Math.floor(spec.x0 * natW));
  const ex = Math.min(natW, Math.ceil(spec.x1 * natW));
  const sw = Math.max(8, ex - sx);
  const sh = natH;

  const cropCanvas = document.createElement('canvas');
  cropCanvas.width = sw;
  cropCanvas.height = sh;
  const cropCtx = cropCanvas.getContext('2d');
  if (cropCtx) {
    cropCtx.fillStyle = '#FFFFFF';
    cropCtx.fillRect(0, 0, sw, sh);
    cropCtx.drawImage(sheet, sx, 0, sw, sh, 0, 0, sw, sh);

    if (spec.clearRects) {
      cropCtx.fillStyle = '#FFFFFF';
      for (const rect of spec.clearRects) {
        const rx0 = Math.max(0, Math.floor(rect.x0 * natW) - sx);
        const rx1 = Math.min(sw, Math.ceil(rect.x1 * natW) - sx);
        const ry0 = Math.max(0, Math.floor(rect.y0 * natH));
        const ry1 = Math.min(sh, Math.ceil(rect.y1 * natH));
        if (rx1 > rx0 && ry1 > ry0) {
          cropCtx.fillRect(rx0, ry0, rx1 - rx0, ry1 - ry0);
        }
      }
    }
  }

  const outCanvas = document.createElement('canvas');
  renderTransparentImageToCanvas(
    cropCanvas,
    outCanvas,
    targetHeight,
    true,
    preserveLightGarments
  );
  releaseCanvas(cropCanvas);
  return outCanvas;
}

function renderFullPoseToTransparentCanvas(
  img: HTMLImageElement,
  targetHeight: number,
  preserveLightGarments = true
): HTMLCanvasElement {
  const outCanvas = document.createElement('canvas');
  renderTransparentImageToCanvas(
    img,
    outCanvas,
    targetHeight,
    true,
    preserveLightGarments
  );
  return outCanvas;
}

function mirrorCanvasHorizontally(src: HTMLCanvasElement): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = src.width;
  out.height = src.height;
  const ctx = out.getContext('2d');
  if (ctx) {
    ctx.translate(out.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(src, 0, 0);
  }
  return out;
}

async function ensureAllAnglesExtracted(
  baseId: AvatarModelBaseId = 'base-1',
  targetHeight = isMobileOrLowMemDevice() ? 480 : 760
): Promise<void> {
  const existing = extractAllPromises.get(baseId);
  if (existing) return existing;

  const task = (async () => {
    const angleSources =
      baseId === 'base-3'
        ? {
            front: base3IcedFrontImg,
            sideLeft: base3IcedSideImg,
            back: base3IcedBackImg,
          }
        : baseId === 'base-2'
        ? {
            front: modelBase2FrontImg,
            sideLeft: modelBase2SideLeftImg,
            back: modelBase2BackImg,
          }
        : baseId === 'base-1-shades'
        ? {
            front: base1ShadesFrontImg,
            sideLeft: base1ShadesSideImg,
            back: base1RelaxedBackImg,
          }
        : {
            front: base1NoGlassesFrontImg,
            sideLeft: base1NoGlassesSideImg,
            back: base1RelaxedBackImg,
          };

    const [frontImg, sideLeftImg, backImg] = await Promise.all([
      loadImage(angleSources.front),
      loadImage(angleSources.sideLeft),
      loadImage(angleSources.back),
    ]);

    if (frontImg && frontImg.naturalWidth > 0) {
      angleCanvasCache.set(
        cacheKey(baseId, 'front'),
        renderFullPoseToTransparentCanvas(frontImg, targetHeight, true)
      );
    }
    if (backImg && backImg.naturalWidth > 0) {
      angleCanvasCache.set(
        cacheKey(baseId, 'back'),
        renderFullPoseToTransparentCanvas(backImg, targetHeight, true)
      );
    }
    if (sideLeftImg && sideLeftImg.naturalWidth > 0) {
      const sideLeft = renderFullPoseToTransparentCanvas(
        sideLeftImg,
        targetHeight,
        true
      );
      const sideRight = mirrorCanvasHorizontally(sideLeft);
      angleCanvasCache.set(cacheKey(baseId, 'side-left'), sideLeft);
      angleCanvasCache.set(cacheKey(baseId, 'three-quarter-left'), sideLeft);
      angleCanvasCache.set(cacheKey(baseId, 'side-right'), sideRight);
      angleCanvasCache.set(cacheKey(baseId, 'three-quarter-right'), sideRight);
    }

    if (!angleCanvasCache.has(cacheKey(baseId, 'front'))) {
      extractAllPromises.delete(baseId);
    }
  })();

  extractAllPromises.set(baseId, task);
  return task;
}

export function preloadModelBaseAngles(
  baseId: AvatarModelBaseId = 'base-1'
): void {
  void ensureAllAnglesExtracted(baseId);
}

export async function getModelBaseAngleCanvas(
  angle: ModelAngle = 'front',
  baseId: AvatarModelBaseId = 'base-1'
): Promise<HTMLCanvasElement | null> {
  await ensureAllAnglesExtracted(baseId);
  return (
    angleCanvasCache.get(cacheKey(baseId, angle)) ??
    angleCanvasCache.get(cacheKey(baseId, 'front')) ??
    null
  );
}

/**
 * Loads the T-pose front base strictly on demand for Pose Library presets
 * that perform 2D skeletal bent-arm articulation (arms crossed, hands on hips, etc.).
 */
export async function getModelBaseTPoseFrontCanvas(
  baseId: AvatarModelBaseId = 'base-1',
  targetHeight = isMobileOrLowMemDevice() ? 480 : 760
): Promise<HTMLCanvasElement | null> {
  const cached = tPoseFrontCache.get(baseId);
  if (cached) return cached;
  const inflight = tPoseFrontPromises.get(baseId);
  if (inflight) return inflight;

  const task = (async (): Promise<HTMLCanvasElement | null> => {
    if (baseId === 'base-2') {
      const img = await loadImage(MODEL_BASE2_TPOSE_SRC);
      if (img && img.naturalWidth > 0) {
        const out = renderFullPoseToTransparentCanvas(img, targetHeight, true);
        tPoseFrontCache.set('base-2', out);
        return out;
      }
      tPoseFrontPromises.delete('base-2');
      return null;
    }

    if (baseId === 'base-3') {
      const sheet = await loadImage(MODEL_BASE3_TPOSE_SRC);
      if (sheet && sheet.naturalWidth > 0) {
        const out = cropPoseToTransparentCanvas(
          sheet,
          BASE3_TPOSE_FRONT_SPEC,
          targetHeight,
          true
        );
        tPoseFrontCache.set('base-3', out);
        return out;
      }
      tPoseFrontPromises.delete('base-3');
      return null;
    }

    const sheetSrc =
      baseId === 'base-1-shades'
        ? MEDIA_ASSETS.modelBaseWithGlassesSheet
        : MEDIA_ASSETS.modelBaseNoGlassesSheet;
    const sheet = await loadImage(sheetSrc);
    if (sheet && sheet.naturalWidth > 0) {
      const out = cropPoseToTransparentCanvas(
        sheet,
        BASE1_TPOSE_FRONT_SPEC,
        targetHeight,
        true
      );
      tPoseFrontCache.set(baseId, out);
      return out;
    }
    tPoseFrontPromises.delete(baseId);
    return null;
  })();

  tPoseFrontPromises.set(baseId, task);
  return task;
}

/**
 * Loads & keys the 3:4 close-up character detail portrait for Base #1 (with or without
 * glasses) or Base #2, preserving white VVS grillz and bright highlights.
 */
export async function getModelBaseZoomCanvas(
  baseId: AvatarModelBaseId = 'base-1',
  targetHeight = isMobileOrLowMemDevice() ? 640 : 1080,
  useAltLook = false
): Promise<HTMLCanvasElement | null> {
  const baseConfig = MODEL_BASE_ZOOM_SPECS[baseId];
  const alt = useAltLook ? baseConfig.altLook : undefined;
  const zoomKey = alt ? `${baseId}:alt` : baseId;
  const cached = zoomPortraitCache.get(zoomKey);
  if (cached) return cached;
  const inflight = zoomPortraitPromises.get(zoomKey);
  if (inflight) return inflight;

  const task = (async (): Promise<HTMLCanvasElement | null> => {
    const config = alt
      ? { portraitSrc: alt.portraitSrc, cropRect: alt.cropRect }
      : baseConfig;
    const img = await loadImage(config.portraitSrc);
    if (img && img.naturalWidth > 0) {
      const out = document.createElement('canvas');
      if (config.cropRect) {
        const natW = img.naturalWidth;
        const natH = img.naturalHeight;
        const sx = Math.max(0, Math.floor(config.cropRect.x0 * natW));
        const sy = Math.max(0, Math.floor(config.cropRect.y0 * natH));
        const sw = Math.max(
          8,
          Math.min(
            natW - sx,
            Math.ceil((config.cropRect.x1 - config.cropRect.x0) * natW)
          )
        );
        const sh = Math.max(
          8,
          Math.min(
            natH - sy,
            Math.ceil((config.cropRect.y1 - config.cropRect.y0) * natH)
          )
        );
        const cropCanvas = document.createElement('canvas');
        cropCanvas.width = sw;
        cropCanvas.height = sh;
        const cropCtx = cropCanvas.getContext('2d');
        if (cropCtx) {
          cropCtx.fillStyle = '#FFFFFF';
          cropCtx.fillRect(0, 0, sw, sh);
          cropCtx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
        }
        renderTransparentImageToCanvas(cropCanvas, out, targetHeight, false, true);
        releaseCanvas(cropCanvas);
      } else {
        renderTransparentImageToCanvas(img, out, targetHeight, false, true);
      }
      zoomPortraitCache.set(zoomKey, out);
      return out;
    }
    zoomPortraitPromises.delete(zoomKey);
    return null;
  })();

  zoomPortraitPromises.set(zoomKey, task);
  return task;
}

export function preloadModelBaseZoom(
  baseId: AvatarModelBaseId = 'base-1'
): void {
  void getModelBaseZoomCanvas(baseId);
}
