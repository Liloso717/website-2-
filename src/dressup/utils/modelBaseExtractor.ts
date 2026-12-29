import { MEDIA_ASSETS } from '../data/wardrobe';
import {
  copySourceFrame,
  renderTransparentImageToCanvas,
  scaleSourceFrame,
} from './chromaKey';
import { isMobileOrLowMemDevice, releaseCanvas } from './mobilePerf';
import base1ShadesFrontImg from '../../assets/images/base1_shades_front_1796833496100.webp';
import base1ShadesSideImg from '../../assets/images/base1_shades_side_1796833495898.webp';
import base1NoGlassesFrontImg from '../../assets/images/base1_noglasses_front_1796833529813.webp';
import base1NoGlassesSideImg from '../../assets/images/base1_noglasses_side_1796833530435.webp';
import base1RelaxedBackImg from '../../assets/images/base1_relaxed_back_1796833502917.webp';
import base3IcedFrontImg from '../../assets/images/base3_iced_front_1796835591688.webp';
import base3IcedSideImg from '../../assets/images/base3_iced_side_1796835592222.webp';
import base3IcedBackImg from '../../assets/images/base3_iced_back_1796835592658.webp';
import base3IcedZoomImg from '../../assets/images/base3_iced_zoom_1796835594008.webp';

export type AvatarModelBaseId =
  | 'base-1'
  | 'base-1-shades'
  | 'base-2'
  | 'base-2-amber'
  | 'base-3'
  | 'base-4'
  | 'base-5'
  | 'base-5-sky';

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

const MODEL_BASE2_CRIMSON_TURNAROUND_SRC =
  '/assets/aistudio/IMG_4142_01a650e4.webp';
const MODEL_BASE2_CRIMSON_TURNAROUND_MOBILE_SRC =
  '/assets/aistudio/base2_crimson_mobile.webp';
const MODEL_BASE2_AMBER_FRONT_SRC = '/assets/aistudio/IMG_4119_8535ec5c.webp';
const MODEL_BASE2_AMBER_FRONT_MOBILE_SRC =
  '/assets/aistudio/base2_amber_front_mobile.webp';
const MODEL_BASE2_AMBER_TURNAROUND_SRC =
  '/assets/aistudio/IMG_4118_24603455.webp';
const MODEL_BASE2_AMBER_TURNAROUND_MOBILE_SRC =
  '/assets/aistudio/base2_amber_sheet_mobile.webp';
const MODEL_BASE3_TPOSE_SRC = '/assets/aistudio/IMG_4084_0f926a39.webp';
const MODEL_BASE4_TIGER_TURNAROUND_SRC =
  '/assets/aistudio/IMG_4188_0d42fc60.webp';
const MODEL_BASE4_TIGER_TURNAROUND_MOBILE_SRC =
  '/assets/aistudio/base4_tiger_mobile.webp';
const MODEL_BASE5_NAVY_TURNAROUND_SRC =
  '/assets/aistudio/IMG_4242_e734cefc.webp';
const MODEL_BASE5_NAVY_TURNAROUND_MOBILE_SRC =
  '/assets/aistudio/base5_navy_mobile.webp';
const MODEL_BASE5_SKY_TURNAROUND_SRC =
  '/assets/aistudio/IMG_4241_7c657464.webp';
const MODEL_BASE5_SKY_TURNAROUND_MOBILE_SRC =
  '/assets/aistudio/base5_sky_mobile.webp';

function pickSheetSrc(desktopSrc: string, mobileSrc: string): string {
  return isMobileOrLowMemDevice() ? mobileSrc : desktopSrc;
}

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

/**
 * Pixel-aligned 3:4 upper-body portrait crops for Base #2 Crimson (left panel of
 * 3-view turnaround sheet 2720x1530) and Brown & Orange (standalone front 2048x1144)
 * so toggling Crimson / Brown & Orange in Zoom Specs flips with zero shift.
 */
const BASE2_CRIMSON_ZOOM_CROP_RECT: NormalizedClearRect = {
  x0: 0.126,
  y0: 0.104,
  x1: 0.317,
  y1: 0.558,
};

const BASE2_AMBER_ZOOM_CROP_RECT: NormalizedClearRect = {
  x0: 0.395,
  y0: 0.055,
  x1: 0.605,
  y1: 0.555,
};

const BASE4_ZOOM_CROP_RECT: NormalizedClearRect = {
  x0: 0.12,
  y0: 0.104,
  x1: 0.314,
  y1: 0.562,
};

const BASE5_ZOOM_CROP_RECT: NormalizedClearRect = {
  x0: 0.124,
  y0: 0.104,
  x1: 0.318,
  y1: 0.562,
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
    editionTitle: 'Crimson Tartan Knit Edition',
    portraitSrc: MODEL_BASE2_CRIMSON_TURNAROUND_SRC,
    cropRect: BASE2_CRIMSON_ZOOM_CROP_RECT,
    specs: [
      { label: 'Shades', value: 'Crimson Wrap', focusX: 50, focusY: 21 },
      { label: 'Grillz', value: 'Iced VVS Set', focusX: 50, focusY: 29 },
      { label: 'Chain', value: 'Iced Locs Medallion', focusX: 50, focusY: 56 },
      { label: 'Knit', value: 'Crimson Stripe', focusX: 50, focusY: 82 },
    ],
    anchors: {
      hat: { x: 50, y: 11.0, widthPct: 52 },
      eyewear: { x: 50, y: 20.5, widthPct: 30 },
      chain: { x: 50, y: 56.0, widthPct: 48 },
    },
    altLook: {
      defaultToggleLabel: 'Crimson',
      toggleLabel: 'Brown / Orange',
      editionTitle: 'Espresso & Burnt Orange Edition',
      portraitSrc: MODEL_BASE2_AMBER_FRONT_SRC,
      cropRect: BASE2_AMBER_ZOOM_CROP_RECT,
      specs: [
        { label: 'Shades', value: 'Crimson Wrap', focusX: 50, focusY: 21 },
        { label: 'Grillz', value: 'Iced VVS Set', focusX: 50, focusY: 29 },
        { label: 'Chain', value: 'Iced Locs Medallion', focusX: 50, focusY: 56 },
        { label: 'Knit', value: 'Espresso & Orange', focusX: 50, focusY: 82 },
      ],
      anchors: {
        hat: { x: 50, y: 11.0, widthPct: 52 },
        eyewear: { x: 50, y: 20.5, widthPct: 30 },
        chain: { x: 50, y: 56.0, widthPct: 48 },
      },
    },
  },
  'base-2-amber': {
    id: 'base-2-amber',
    label: 'Base #2',
    editionTitle: 'Espresso & Burnt Orange Edition',
    portraitSrc: MODEL_BASE2_AMBER_FRONT_SRC,
    cropRect: BASE2_AMBER_ZOOM_CROP_RECT,
    specs: [
      { label: 'Shades', value: 'Crimson Wrap', focusX: 50, focusY: 21 },
      { label: 'Grillz', value: 'Iced VVS Set', focusX: 50, focusY: 29 },
      { label: 'Chain', value: 'Iced Locs Medallion', focusX: 50, focusY: 56 },
      { label: 'Knit', value: 'Espresso & Orange', focusX: 50, focusY: 82 },
    ],
    anchors: {
      hat: { x: 50, y: 11.0, widthPct: 52 },
      eyewear: { x: 50, y: 20.5, widthPct: 30 },
      chain: { x: 50, y: 56.0, widthPct: 48 },
    },
    altLook: {
      defaultToggleLabel: 'Brown / Orange',
      toggleLabel: 'Crimson',
      editionTitle: 'Crimson Tartan Knit Edition',
      portraitSrc: MODEL_BASE2_CRIMSON_TURNAROUND_SRC,
      cropRect: BASE2_CRIMSON_ZOOM_CROP_RECT,
      specs: [
        { label: 'Shades', value: 'Crimson Wrap', focusX: 50, focusY: 21 },
        { label: 'Grillz', value: 'Iced VVS Set', focusX: 50, focusY: 29 },
        { label: 'Chain', value: 'Iced Locs Medallion', focusX: 50, focusY: 56 },
        { label: 'Knit', value: 'Crimson Stripe', focusX: 50, focusY: 82 },
      ],
      anchors: {
        hat: { x: 50, y: 11.0, widthPct: 52 },
        eyewear: { x: 50, y: 20.5, widthPct: 30 },
        chain: { x: 50, y: 56.0, widthPct: 48 },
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
  'base-4': {
    id: 'base-4',
    label: 'Base #4',
    editionTitle: 'TSU 615 Tiger Tracksuit Edition',
    portraitSrc: MODEL_BASE4_TIGER_TURNAROUND_SRC,
    cropRect: BASE4_ZOOM_CROP_RECT,
    specs: [
      { label: 'Cap', value: '615 Tiger Snapback', focusX: 50, focusY: 11 },
      { label: 'Shades', value: 'Crimson Wrap', focusX: 50, focusY: 20 },
      { label: 'Grillz', value: 'Iced VVS Set', focusX: 50, focusY: 27 },
      { label: 'Jersey', value: 'TSU 615 Tiger', focusX: 50, focusY: 52 },
      { label: 'Chain', value: 'Iced Locs Medallion', focusX: 50, focusY: 74 },
    ],
    anchors: {
      hat: { x: 50, y: 11.0, widthPct: 52 },
      eyewear: { x: 50, y: 20.5, widthPct: 30 },
      chain: { x: 50, y: 58.0, widthPct: 48 },
    },
  },
  'base-5': {
    id: 'base-5',
    label: 'Base #5',
    editionTitle: 'Titan Up 615 & Navy Flame Edition',
    portraitSrc: MODEL_BASE5_NAVY_TURNAROUND_SRC,
    cropRect: BASE5_ZOOM_CROP_RECT,
    specs: [
      { label: 'Shades', value: 'Crimson Wrap', focusX: 50, focusY: 20 },
      { label: 'Grillz', value: 'Iced VVS Set', focusX: 50, focusY: 27 },
      { label: 'Chain', value: 'Iced Locs Medallion', focusX: 50, focusY: 54 },
      { label: 'Jersey', value: 'White Titan Up 615', focusX: 50, focusY: 76 },
    ],
    anchors: {
      hat: { x: 50, y: 11.0, widthPct: 52 },
      eyewear: { x: 50, y: 20.5, widthPct: 30 },
      chain: { x: 50, y: 56.0, widthPct: 48 },
    },
    altLook: {
      defaultToggleLabel: 'Navy',
      toggleLabel: 'Sky Blue',
      editionTitle: 'Titan Up 615 & Sky Blue Flame Edition',
      portraitSrc: MODEL_BASE5_SKY_TURNAROUND_SRC,
      cropRect: BASE5_ZOOM_CROP_RECT,
      specs: [
        { label: 'Shades', value: 'Crimson Wrap', focusX: 50, focusY: 20 },
        { label: 'Grillz', value: 'Iced VVS Set', focusX: 50, focusY: 27 },
        { label: 'Chain', value: 'Iced Locs Medallion', focusX: 50, focusY: 54 },
        { label: 'Jersey', value: 'White Titan Up 615', focusX: 50, focusY: 76 },
      ],
      anchors: {
        hat: { x: 50, y: 11.0, widthPct: 52 },
        eyewear: { x: 50, y: 20.5, widthPct: 30 },
        chain: { x: 50, y: 56.0, widthPct: 48 },
      },
    },
  },
  'base-5-sky': {
    id: 'base-5-sky',
    label: 'Base #5',
    editionTitle: 'Titan Up 615 & Sky Blue Flame Edition',
    portraitSrc: MODEL_BASE5_SKY_TURNAROUND_SRC,
    cropRect: BASE5_ZOOM_CROP_RECT,
    specs: [
      { label: 'Shades', value: 'Crimson Wrap', focusX: 50, focusY: 20 },
      { label: 'Grillz', value: 'Iced VVS Set', focusX: 50, focusY: 27 },
      { label: 'Chain', value: 'Iced Locs Medallion', focusX: 50, focusY: 54 },
      { label: 'Jersey', value: 'White Titan Up 615', focusX: 50, focusY: 76 },
    ],
    anchors: {
      hat: { x: 50, y: 11.0, widthPct: 52 },
      eyewear: { x: 50, y: 20.5, widthPct: 30 },
      chain: { x: 50, y: 56.0, widthPct: 48 },
    },
    altLook: {
      defaultToggleLabel: 'Sky Blue',
      toggleLabel: 'Navy',
      editionTitle: 'Titan Up 615 & Navy Flame Edition',
      portraitSrc: MODEL_BASE5_NAVY_TURNAROUND_SRC,
      cropRect: BASE5_ZOOM_CROP_RECT,
      specs: [
        { label: 'Shades', value: 'Crimson Wrap', focusX: 50, focusY: 20 },
        { label: 'Grillz', value: 'Iced VVS Set', focusX: 50, focusY: 27 },
        { label: 'Chain', value: 'Iced Locs Medallion', focusX: 50, focusY: 54 },
        { label: 'Jersey', value: 'White Titan Up 615', focusX: 50, focusY: 76 },
      ],
      anchors: {
        hat: { x: 50, y: 11.0, widthPct: 52 },
        eyewear: { x: 50, y: 20.5, widthPct: 30 },
        chain: { x: 50, y: 56.0, widthPct: 48 },
      },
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

const BASE2_TURNAROUND_FRONT_SPEC: TurnaroundCropSpec = {
  angle: 'front',
  x0: 0.005,
  x1: 0.439,
};

const BASE2_TURNAROUND_SIDE_LEFT_SPEC: TurnaroundCropSpec = {
  angle: 'side-left',
  x0: 0.44,
  x1: 0.562,
};

const BASE2_TURNAROUND_BACK_SPEC: TurnaroundCropSpec = {
  angle: 'back',
  x0: 0.565,
  x1: 0.996,
};

const BASE3_TPOSE_FRONT_SPEC: TurnaroundCropSpec = {
  angle: 'front',
  x0: 0.005,
  x1: 0.398,
  clearRects: [{ x0: 0.365, y0: 0.385, x1: 0.405, y1: 1.0 }],
};

const BASE4_TURNAROUND_FRONT_SPEC: TurnaroundCropSpec = {
  angle: 'front',
  x0: 0.005,
  x1: 0.436,
};

const BASE4_TURNAROUND_SIDE_LEFT_SPEC: TurnaroundCropSpec = {
  angle: 'side-left',
  x0: 0.437,
  x1: 0.562,
};

const BASE4_TURNAROUND_BACK_SPEC: TurnaroundCropSpec = {
  angle: 'back',
  x0: 0.563,
  x1: 0.996,
};

const BASE5_TURNAROUND_FRONT_SPEC: TurnaroundCropSpec = {
  angle: 'front',
  x0: 0.005,
  x1: 0.434,
};

const BASE5_TURNAROUND_SIDE_LEFT_SPEC: TurnaroundCropSpec = {
  angle: 'side-left',
  x0: 0.435,
  x1: 0.562,
};

const BASE5_TURNAROUND_BACK_SPEC: TurnaroundCropSpec = {
  angle: 'back',
  x0: 0.563,
  x1: 0.996,
};

const angleCanvasCache = new Map<string, HTMLCanvasElement>();
const loadedSheetCache = new Map<string, HTMLImageElement>();
const extractFrontPromises = new Map<AvatarModelBaseId, Promise<void>>();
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

function normalizeCanvasToHeight(
  src: HTMLCanvasElement,
  targetHeight: number
): HTMLCanvasElement {
  if (src.width < 2 || src.height < 2 || src.height === targetHeight) {
    return src;
  }
  const scale = targetHeight / src.height;
  const outW = Math.max(2, Math.round(src.width * scale));
  const out = document.createElement('canvas');
  out.width = outW;
  out.height = targetHeight;
  const ctx = out.getContext('2d');
  if (!ctx) return src;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, src.width, src.height, 0, 0, outW, targetHeight);
  scaleSourceFrame(src, out, scale);
  releaseCanvas(src);
  return out;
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
  return normalizeCanvasToHeight(outCanvas, targetHeight);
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
  return normalizeCanvasToHeight(outCanvas, targetHeight);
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

/**
 * Shifts crimson red garment & sneaker pixels on Base #2 turnaround angles
 * into the matching Espresso Brown & Burnt Orange colorway while preserving
 * skin tones, locs, white socks, gold watch, and iced medallion.
 */
function recolorCrimsonGarmentsToAmber(
  src: HTMLCanvasElement
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = src.width;
  out.height = src.height;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  if (!ctx) return out;
  ctx.drawImage(src, 0, 0);

  const w = out.width;
  const h = out.height;
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const minGarmentY = Math.floor(h * 0.215);
  const shoeZoneY = Math.floor(h * 0.78);

  for (let y = minGarmentY; y < h; y++) {
    const isShoeZone = y >= shoeZoneY;
    const rowOffset = y * w * 4;
    for (let x = 0; x < w; x++) {
      const i = rowOffset + x * 4;
      const a = d[i + 3];
      if (a < 10) continue;

      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const maxGB = g > b ? g : b;
      const redExcess = r - maxGB;

      // Skip non-red pixels, white socks, dark soles, gold watch, and warm brown skin
      if (redExcess < 24 || r < 52) continue;
      const rgRatio = r / (g + 1);
      const rbRatio = r / (b + 1);
      // Warm skin has g roughly 0.58-0.75 * r and noticeably warmer g than b
      if (g > 55 && rgRatio < 1.72 && g - b > 14) continue;
      if (rgRatio < 1.45 || rbRatio < 1.45) continue;

      // Keep pure crimson hue range (close to red, not yellow-gold)
      const chroma = r - (g < b ? g : b);
      if (chroma < 28) continue;
      const hueWarmth = (g - b) / chroma; // ~0 for pure crimson, >0.45 for orange/gold
      if (hueWarmth > 0.34) continue;

      if (isShoeZone) {
        // Glossy crimson Foamposites -> warm metallic copper/burnt-orange
        const bright = Math.max(0, Math.min(1, (r - 95) / 115));
        const newR = Math.min(255, Math.round(r * (0.76 + 0.25 * bright)));
        const newG = Math.min(
          255,
          Math.round(r * (0.34 + 0.16 * bright) + g * 0.28)
        );
        const newB = Math.min(255, Math.round(r * 0.1 + b * 0.22));
        d[i] = newR;
        d[i + 1] = newG;
        d[i + 2] = newB;
      } else {
        // Dark crimson sweater torso & dark plaid -> Espresso Brown
        // Bright crimson stripes & bright plaid highlights -> Burnt Orange
        const t = Math.max(0, Math.min(1, (r - 134) / 56));
        const smoothT = t * t * (3 - 2 * t);
        const espressoR = r * 0.58;
        const espressoG = r * 0.33 + g * 0.18;
        const espressoB = r * 0.18 + b * 0.15;

        const orangeR = r * 0.99;
        const orangeG = r * 0.45 + g * 0.2;
        const orangeB = r * 0.1 + b * 0.18;

        d[i] = Math.min(
          255,
          Math.round(espressoR + (orangeR - espressoR) * smoothT)
        );
        d[i + 1] = Math.min(
          255,
          Math.round(espressoG + (orangeG - espressoG) * smoothT)
        );
        d[i + 2] = Math.min(
          255,
          Math.round(espressoB + (orangeB - espressoB) * smoothT)
        );
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  copySourceFrame(src, out);
  return out;
}

async function loadCachedSheet(src: string): Promise<HTMLImageElement | null> {
  const cached = loadedSheetCache.get(src);
  if (cached) return cached;
  const img = await loadImage(src);
  if (img && img.naturalWidth > 0) {
    loadedSheetCache.set(src, img);
    return img;
  }
  return null;
}

function getBaseSheetAndSpecs(baseId: AvatarModelBaseId): {
  sheetSrc: string;
  frontSpec: TurnaroundCropSpec;
  sideLeftSpec: TurnaroundCropSpec;
  backSpec: TurnaroundCropSpec;
} | null {
  if (baseId === 'base-2') {
    return {
      sheetSrc: pickSheetSrc(
        MODEL_BASE2_CRIMSON_TURNAROUND_SRC,
        MODEL_BASE2_CRIMSON_TURNAROUND_MOBILE_SRC
      ),
      frontSpec: BASE2_TURNAROUND_FRONT_SPEC,
      sideLeftSpec: BASE2_TURNAROUND_SIDE_LEFT_SPEC,
      backSpec: BASE2_TURNAROUND_BACK_SPEC,
    };
  }
  if (baseId === 'base-4') {
    return {
      sheetSrc: pickSheetSrc(
        MODEL_BASE4_TIGER_TURNAROUND_SRC,
        MODEL_BASE4_TIGER_TURNAROUND_MOBILE_SRC
      ),
      frontSpec: BASE4_TURNAROUND_FRONT_SPEC,
      sideLeftSpec: BASE4_TURNAROUND_SIDE_LEFT_SPEC,
      backSpec: BASE4_TURNAROUND_BACK_SPEC,
    };
  }
  if (baseId === 'base-5' || baseId === 'base-5-sky') {
    return {
      sheetSrc:
        baseId === 'base-5-sky'
          ? pickSheetSrc(
              MODEL_BASE5_SKY_TURNAROUND_SRC,
              MODEL_BASE5_SKY_TURNAROUND_MOBILE_SRC
            )
          : pickSheetSrc(
              MODEL_BASE5_NAVY_TURNAROUND_SRC,
              MODEL_BASE5_NAVY_TURNAROUND_MOBILE_SRC
            ),
      frontSpec: BASE5_TURNAROUND_FRONT_SPEC,
      sideLeftSpec: BASE5_TURNAROUND_SIDE_LEFT_SPEC,
      backSpec: BASE5_TURNAROUND_BACK_SPEC,
    };
  }
  return null;
}

function getStandaloneAngleSources(baseId: AvatarModelBaseId): {
  front: string;
  sideLeft: string;
  back: string;
} {
  if (baseId === 'base-3') {
    return {
      front: base3IcedFrontImg,
      sideLeft: base3IcedSideImg,
      back: base3IcedBackImg,
    };
  }
  if (baseId === 'base-1-shades') {
    return {
      front: base1ShadesFrontImg,
      sideLeft: base1ShadesSideImg,
      back: base1RelaxedBackImg,
    };
  }
  return {
    front: base1NoGlassesFrontImg,
    sideLeft: base1NoGlassesSideImg,
    back: base1RelaxedBackImg,
  };
}

function scheduleSecondaryAngleWarmup(
  baseId: AvatarModelBaseId,
  targetHeight: number
): void {
  if (extractAllPromises.has(baseId) || typeof window === 'undefined') return;
  const run = () => {
    void ensureAllAnglesExtracted(baseId, targetHeight);
  };
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(run, { timeout: 1600 });
  } else {
    window.setTimeout(run, 180);
  }
}

/**
 * Extracts ONLY the front pose first so mobile & desktop paint the hero avatar
 * immediately without blocking the main thread on side/back poses.
 */
async function ensureFrontAngleExtracted(
  baseId: AvatarModelBaseId = 'base-1',
  targetHeight = isMobileOrLowMemDevice() ? 480 : 760
): Promise<void> {
  if (angleCanvasCache.has(cacheKey(baseId, 'front'))) return;
  const existing = extractFrontPromises.get(baseId);
  if (existing) return existing;

  const task = (async () => {
    const sheetInfo = getBaseSheetAndSpecs(baseId);
    if (sheetInfo) {
      const turnaroundSheet = await loadCachedSheet(sheetInfo.sheetSrc);
      if (turnaroundSheet) {
        const front = cropPoseToTransparentCanvas(
          turnaroundSheet,
          sheetInfo.frontSpec,
          targetHeight,
          true
        );
        angleCanvasCache.set(cacheKey(baseId, 'front'), front);
      }
      if (!angleCanvasCache.has(cacheKey(baseId, 'front'))) {
        extractFrontPromises.delete(baseId);
      }
      return;
    }

    if (baseId === 'base-2-amber') {
      const frontImg = await loadImage(
        pickSheetSrc(
          MODEL_BASE2_AMBER_FRONT_SRC,
          MODEL_BASE2_AMBER_FRONT_MOBILE_SRC
        )
      );
      if (frontImg && frontImg.naturalWidth > 0) {
        angleCanvasCache.set(
          cacheKey(baseId, 'front'),
          renderFullPoseToTransparentCanvas(frontImg, targetHeight, true)
        );
      }
      if (!angleCanvasCache.has(cacheKey(baseId, 'front'))) {
        extractFrontPromises.delete(baseId);
      }
      return;
    }

    const angleSources = getStandaloneAngleSources(baseId);
    const frontImg = await loadImage(angleSources.front);
    if (frontImg && frontImg.naturalWidth > 0) {
      angleCanvasCache.set(
        cacheKey(baseId, 'front'),
        renderFullPoseToTransparentCanvas(frontImg, targetHeight, true)
      );
    }
    if (!angleCanvasCache.has(cacheKey(baseId, 'front'))) {
      extractFrontPromises.delete(baseId);
    }
  })();

  extractFrontPromises.set(baseId, task);
  return task;
}

async function ensureAllAnglesExtracted(
  baseId: AvatarModelBaseId = 'base-1',
  targetHeight = isMobileOrLowMemDevice() ? 480 : 760
): Promise<void> {
  const existing = extractAllPromises.get(baseId);
  if (existing) return existing;

  const task = (async () => {
    await ensureFrontAngleExtracted(baseId, targetHeight);

    const sheetInfo = getBaseSheetAndSpecs(baseId);
    if (sheetInfo) {
      const turnaroundSheet = await loadCachedSheet(sheetInfo.sheetSrc);
      if (turnaroundSheet) {
        const sideLeft = cropPoseToTransparentCanvas(
          turnaroundSheet,
          sheetInfo.sideLeftSpec,
          targetHeight,
          true
        );
        const back = cropPoseToTransparentCanvas(
          turnaroundSheet,
          sheetInfo.backSpec,
          targetHeight,
          true
        );
        const sideRight = mirrorCanvasHorizontally(sideLeft);

        angleCanvasCache.set(cacheKey(baseId, 'back'), back);
        angleCanvasCache.set(cacheKey(baseId, 'side-left'), sideLeft);
        angleCanvasCache.set(cacheKey(baseId, 'three-quarter-left'), sideLeft);
        angleCanvasCache.set(cacheKey(baseId, 'side-right'), sideRight);
        angleCanvasCache.set(cacheKey(baseId, 'three-quarter-right'), sideRight);
      }

      if (!angleCanvasCache.has(cacheKey(baseId, 'back'))) {
        extractAllPromises.delete(baseId);
      }
      return;
    }

    if (baseId === 'base-2-amber') {
      const turnaroundSheet = await loadCachedSheet(
        pickSheetSrc(
          MODEL_BASE2_AMBER_TURNAROUND_SRC,
          MODEL_BASE2_AMBER_TURNAROUND_MOBILE_SRC
        )
      );

      if (turnaroundSheet) {
        const rawSideLeft = cropPoseToTransparentCanvas(
          turnaroundSheet,
          BASE2_TURNAROUND_SIDE_LEFT_SPEC,
          targetHeight,
          true
        );
        const rawBack = cropPoseToTransparentCanvas(
          turnaroundSheet,
          BASE2_TURNAROUND_BACK_SPEC,
          targetHeight,
          true
        );

        const sideLeft = recolorCrimsonGarmentsToAmber(rawSideLeft);
        const back = recolorCrimsonGarmentsToAmber(rawBack);
        releaseCanvas(rawSideLeft);
        releaseCanvas(rawBack);

        const sideRight = mirrorCanvasHorizontally(sideLeft);
        angleCanvasCache.set(cacheKey(baseId, 'back'), back);
        angleCanvasCache.set(cacheKey(baseId, 'side-left'), sideLeft);
        angleCanvasCache.set(cacheKey(baseId, 'three-quarter-left'), sideLeft);
        angleCanvasCache.set(cacheKey(baseId, 'side-right'), sideRight);
        angleCanvasCache.set(cacheKey(baseId, 'three-quarter-right'), sideRight);
      }

      if (!angleCanvasCache.has(cacheKey(baseId, 'back'))) {
        extractAllPromises.delete(baseId);
      }
      return;
    }

    const angleSources = getStandaloneAngleSources(baseId);
    const [sideLeftImg, backImg] = await Promise.all([
      loadImage(angleSources.sideLeft),
      loadImage(angleSources.back),
    ]);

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

    if (!angleCanvasCache.has(cacheKey(baseId, 'back'))) {
      extractAllPromises.delete(baseId);
    }
  })();

  extractAllPromises.set(baseId, task);
  return task;
}

export function preloadModelBaseAngles(
  baseId: AvatarModelBaseId = 'base-1'
): void {
  const targetHeight = isMobileOrLowMemDevice() ? 480 : 760;
  void ensureFrontAngleExtracted(baseId, targetHeight).then(() => {
    if (!isMobileOrLowMemDevice()) {
      scheduleSecondaryAngleWarmup(baseId, targetHeight);
    }
  });
}

export async function getModelBaseAngleCanvas(
  angle: ModelAngle = 'front',
  baseId: AvatarModelBaseId = 'base-1'
): Promise<HTMLCanvasElement | null> {
  const targetHeight = isMobileOrLowMemDevice() ? 480 : 760;
  if (angle === 'front') {
    await ensureFrontAngleExtracted(baseId, targetHeight);
    if (!isMobileOrLowMemDevice()) {
      scheduleSecondaryAngleWarmup(baseId, targetHeight);
    }
    return angleCanvasCache.get(cacheKey(baseId, 'front')) ?? null;
  }
  await ensureAllAnglesExtracted(baseId, targetHeight);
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
    const sheetInfo = getBaseSheetAndSpecs(baseId);
    if (sheetInfo) {
      const sheet = await loadCachedSheet(sheetInfo.sheetSrc);
      if (sheet) {
        const out = cropPoseToTransparentCanvas(
          sheet,
          sheetInfo.frontSpec,
          targetHeight,
          true
        );
        tPoseFrontCache.set(baseId, out);
        return out;
      }
      tPoseFrontPromises.delete(baseId);
      return null;
    }

    if (baseId === 'base-2-amber') {
      const img = await loadImage(
        pickSheetSrc(
          MODEL_BASE2_AMBER_FRONT_SRC,
          MODEL_BASE2_AMBER_FRONT_MOBILE_SRC
        )
      );
      if (img && img.naturalWidth > 0) {
        const out = renderFullPoseToTransparentCanvas(img, targetHeight, true);
        tPoseFrontCache.set('base-2-amber', out);
        return out;
      }
      tPoseFrontPromises.delete('base-2-amber');
      return null;
    }

    if (baseId === 'base-3') {
      const sheet = await loadCachedSheet(MODEL_BASE3_TPOSE_SRC);
      if (sheet) {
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
