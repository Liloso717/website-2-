import { releaseBareModel, takeTopOff, type BareModel } from './bareModel';
import { drawHeadOver, drawMerchBottom, drawMerchTops, pickMerchBottom, pickMerchTops } from './merchOnModel';
import { EquippedItem, ModelPoseId, SlotKey, SuitColorwayId } from '../types/wardrobe';
import { getColorwayById, getItemById, MEDIA_ASSETS } from '../data/wardrobe';
import { getPoseById } from '../data/poses';
import { copySourceFrame, getSourceFrame, renderTransparentImageToCanvas } from './chromaKey';
import { FIT_LAYER_SLOT_ORDER, FIT_LAYER_UNDER_SLOTS, getFitLayerUrl } from '../data/fitLayers';
import { getProductArtUrl } from '../data/productArt';
import {
  CLOTHING_FLAT_LAY_SRC,
  getFlatLayPieceDataUrl,
} from './flatLayExtractor';
import {
  AvatarModelBaseId,
  getModelBaseAngleCanvas,
  getModelBaseTPoseFrontCanvas,
  ModelAngle,
} from './modelBaseExtractor';
import { composePosedTryOnCanvas, type PoseParts } from './poseComposer';
import { isMobileOrLowMemDevice, releaseCanvas } from './mobilePerf';

export type TwinFitProfile = 'slim' | 'athletic' | 'relaxed';

export interface DigitalTwinConfig {
  id: string;
  name: string;
  imageDataUrl: string;
  removeBg: boolean;
  fitProfile: TwinFitProfile;
  preserveLightGarments?: boolean;
  waistRatio?: number;
}

export interface BodyAnatomy {
  width: number;
  height: number;
  cx: number;
  isTPose: boolean;
  hasAlphaCutout: boolean;
  headTopY: number;
  eyeY: number;
  mouthY: number;
  neckY: number;
  armTopY: number;
  armMidY: number;
  armBottomY: number;
  waistY: number;
  crotchY: number;
  ankleY: number;
  feetBottomY: number;
  headWidth: number;
  torsoHalfW: number;
  leftWristX: number;
  rightWristX: number;
  leftArmThickness: number;
  rightArmThickness: number;
  rowMinX: Int16Array;
  rowMaxX: Int16Array;
  leftLegMinX: Int16Array;
  leftLegMaxX: Int16Array;
  rightLegMinX: Int16Array;
  rightLegMaxX: Int16Array;
}

interface FabricSwatches {
  blazerTile: HTMLCanvasElement;
  trouserTile: HTMLCanvasElement;
  shirtTile: HTMLCanvasElement;
  loaferTile: HTMLCanvasElement;
}

interface BaseModelAssets {
  canvas: HTMLCanvasElement;
  alpha: Uint8Array;
  luma: Uint8Array;
  anatomy: BodyAnatomy;
}

const WORK_HEIGHT = isMobileOrLowMemDevice() ? 480 : 760;

const baseAssetsCache = new Map<string, Promise<BaseModelAssets | null>>();
let swatchesPromise: Promise<FabricSwatches | null> | null = null;
const accessoryImgCache = new Map<string, HTMLImageElement>();
const decodedImageCache = new Map<string, Promise<HTMLImageElement | null>>();
const tryOnResultCache = new Map<string, HTMLCanvasElement>();
const inFlightTryOnMap = new Map<string, Promise<HTMLCanvasElement | null>>();

const MAX_DECODED_IMAGE_CACHE = isMobileOrLowMemDevice() ? 28 : 64;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.decoding = 'async';
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(() => resolve(img));
      } else {
        resolve(img);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function loadCachedImage(src: string): Promise<HTMLImageElement | null> {
  const existing = decodedImageCache.get(src);
  if (existing) return existing;

  if (decodedImageCache.size >= MAX_DECODED_IMAGE_CACHE) {
    const oldestKey = decodedImageCache.keys().next().value;
    if (oldestKey) decodedImageCache.delete(oldestKey);
  }

  const promise = loadImage(src).then((img) => {
    if (!img) decodedImageCache.delete(src);
    return img;
  });
  decodedImageCache.set(src, promise);
  return promise;
}

/**
 * Quietly preloads & decodes fit-layer URLs so switching colorways renders with zero latency.
 */
export function prefetchFitLayerUrls(urls: string[]): void {
  if (typeof window === 'undefined') return;
  for (const url of urls) {
    if (url && !decodedImageCache.has(url)) {
      void loadCachedImage(url);
    }
  }
}

function createMirroredTile(
  sheet: HTMLImageElement,
  nx: number,
  ny: number,
  nw: number,
  nh: number,
  tileSize: number
): HTMLCanvasElement {
  const sx = Math.round(nx * sheet.naturalWidth);
  const sy = Math.round(ny * sheet.naturalHeight);
  const sw = Math.max(4, Math.round(nw * sheet.naturalWidth));
  const sh = Math.max(4, Math.round(nh * sheet.naturalHeight));

  const half = Math.max(16, Math.round(tileSize / 2));
  const tile = document.createElement('canvas');
  tile.width = half * 2;
  tile.height = half * 2;
  const ctx = tile.getContext('2d');
  if (!ctx) return tile;

  ctx.drawImage(sheet, sx, sy, sw, sh, 0, 0, half, half);

  ctx.save();
  ctx.translate(half * 2, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(sheet, sx, sy, sw, sh, 0, 0, half, half);
  ctx.restore();

  ctx.save();
  ctx.translate(0, half * 2);
  ctx.scale(1, -1);
  ctx.drawImage(sheet, sx, sy, sw, sh, 0, 0, half, half);
  ctx.restore();

  ctx.save();
  ctx.translate(half * 2, half * 2);
  ctx.scale(-1, -1);
  ctx.drawImage(sheet, sx, sy, sw, sh, 0, 0, half, half);
  ctx.restore();

  return tile;
}

async function getFabricSwatches(): Promise<FabricSwatches | null> {
  if (swatchesPromise) return swatchesPromise;
  swatchesPromise = (async () => {
    const sheet = await loadImage(CLOTHING_FLAT_LAY_SRC);
    if (!sheet || !sheet.naturalWidth) {
      swatchesPromise = null;
      return null;
    }
    return {
      blazerTile: createMirroredTile(sheet, 0.118, 0.42, 0.068, 0.22, 136),
      trouserTile: createMirroredTile(sheet, 0.855, 0.15, 0.056, 0.28, 132),
      shirtTile: createMirroredTile(sheet, 0.50, 0.16, 0.055, 0.17, 128),
      loaferTile: createMirroredTile(sheet, 0.798, 0.715, 0.044, 0.11, 88),
    };
  })();
  return swatchesPromise;
}

/**
 * Analyzes either a cleanly keyed T-pose model (Mrbiggs717o) OR a user-uploaded
 * Digital Twin standing photo to map head, eyes, neck, arms, torso, waist, legs & feet.
 */
function detectBodyAnatomy(
  alpha: Uint8Array,
  luma: Uint8Array,
  w: number,
  h: number,
  hasAlphaCutout: boolean,
  waistRatioOverride?: number
): BodyAnatomy {
  const rowMinX = new Int16Array(h);
  const rowMaxX = new Int16Array(h);
  const leftLegMinX = new Int16Array(h);
  const leftLegMaxX = new Int16Array(h);
  const rightLegMinX = new Int16Array(h);
  const rightLegMaxX = new Int16Array(h);

  rowMinX.fill(-1);
  rowMaxX.fill(-1);
  leftLegMinX.fill(-1);
  leftLegMaxX.fill(-1);
  rightLegMinX.fill(-1);
  rightLegMaxX.fill(-1);

  if (!hasAlphaCutout) {
    // Full-frame user photo (keeps natural background): compute anatomical standing proportions
    const cx = Math.round(w * 0.5);
    const headTopY = Math.round(h * 0.05);
    const feetBottomY = Math.round(h * 0.96);
    const figureH = feetBottomY - headTopY;
    const headWidth = Math.round(Math.min(w * 0.26, figureH * 0.16));
    const torsoHalfW = Math.round(Math.min(w * 0.24, figureH * 0.145));
    const neckY = Math.round(headTopY + figureH * 0.195);
    const armTopY = Math.round(headTopY + figureH * 0.22);
    const armBottomY = Math.round(headTopY + figureH * 0.51);
    const armMidY = Math.round((armTopY + armBottomY) * 0.5);
    const waistY = Math.round(headTopY + figureH * 0.475);
    const crotchY = Math.round(headTopY + figureH * 0.585);
    const ankleY = Math.round(headTopY + figureH * 0.91);

    for (let y = headTopY; y <= feetBottomY; y++) {
      const t = (y - headTopY) / Math.max(1, figureH);
      let halfW = torsoHalfW;
      if (t < 0.2) {
        halfW = Math.round(headWidth * 0.5);
      } else if (t < 0.32) {
        halfW = Math.round(torsoHalfW * 1.15);
      } else if (t < 0.52) {
        halfW = Math.round(torsoHalfW * 0.94);
      } else {
        halfW = Math.round(torsoHalfW * (0.92 - (t - 0.52) * 0.22));
      }
      rowMinX[y] = Math.max(0, cx - halfW);
      rowMaxX[y] = Math.min(w - 1, cx + halfW);

      if (y >= waistY) {
        const legGap = y > crotchY ? Math.round(Math.max(4, torsoHalfW * 0.12)) : 0;
        leftLegMinX[y] = rowMinX[y];
        leftLegMaxX[y] = Math.max(rowMinX[y] + 4, cx - legGap);
        rightLegMinX[y] = Math.min(rowMaxX[y] - 4, cx + legGap);
        rightLegMaxX[y] = rowMaxX[y];
      }
    }

    return {
      width: w,
      height: h,
      cx,
      isTPose: false,
      hasAlphaCutout: false,
      headTopY,
      eyeY: Math.round(headTopY + figureH * 0.105),
      mouthY: Math.round(headTopY + figureH * 0.15),
      neckY,
      armTopY,
      armMidY,
      armBottomY,
      waistY,
      crotchY,
      ankleY,
      feetBottomY,
      headWidth,
      torsoHalfW,
      leftWristX: Math.max(6, cx - Math.round(torsoHalfW * 1.08)),
      rightWristX: Math.min(w - 6, cx + Math.round(torsoHalfW * 1.08)),
      leftArmThickness: Math.max(20, Math.round(torsoHalfW * 0.34)),
      rightArmThickness: Math.max(20, Math.round(torsoHalfW * 0.34)),
      rowMinX,
      rowMaxX,
      leftLegMinX,
      leftLegMaxX,
      rightLegMinX,
      rightLegMaxX,
    };
  }

  let headTopY = h - 1;
  let feetBottomY = 0;

  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    let minX = -1;
    let maxX = -1;
    for (let x = 0; x < w; x++) {
      if (alpha[rowOff + x] > 45) {
        if (minX === -1) minX = x;
        maxX = x;
      }
    }
    rowMinX[y] = minX;
    rowMaxX[y] = maxX;
    if (minX !== -1) {
      if (y < headTopY) headTopY = y;
      if (y > feetBottomY) feetBottomY = y;
    }
  }

  const figureH = Math.max(10, feetBottomY - headTopY);

  // Spine centerline from torso rows (36%..48% height)
  let cxSum = 0;
  let cxCount = 0;
  let torsoWidthSum = 0;
  for (
    let y = Math.round(headTopY + figureH * 0.36);
    y <= Math.round(headTopY + figureH * 0.48);
    y++
  ) {
    if (y >= 0 && y < h && rowMinX[y] >= 0) {
      cxSum += (rowMinX[y] + rowMaxX[y]) * 0.5;
      torsoWidthSum += rowMaxX[y] - rowMinX[y];
      cxCount++;
    }
  }
  const cx = cxCount > 0 ? Math.round(cxSum / cxCount) : Math.round(w / 2);
  const torsoHalfW =
    cxCount > 0 ? Math.round((torsoWidthSum / cxCount) * 0.5) : Math.round(w * 0.12);

  // Detect whether subject is in a horizontal T-pose vs standing pose
  let armTopY = Math.round(headTopY + figureH * 0.25);
  let armBottomY = Math.round(headTopY + figureH * 0.35);
  let maxUpperSpan = 0;
  let foundTPose = false;

  for (
    let y = Math.round(headTopY + figureH * 0.18);
    y <= Math.round(headTopY + figureH * 0.44);
    y++
  ) {
    if (y >= 0 && y < h && rowMinX[y] >= 0) {
      const span = rowMaxX[y] - rowMinX[y];
      if (span > maxUpperSpan) maxUpperSpan = span;
      if (span > Math.max(w * 0.52, torsoHalfW * 2.55)) {
        if (!foundTPose) {
          armTopY = y;
          foundTPose = true;
        }
        armBottomY = y;
      }
    }
  }
  const isTPose = foundTPose && maxUpperSpan > figureH * 0.62;
  const armMidY = isTPose
    ? Math.round((armTopY + armBottomY) * 0.5)
    : Math.round(headTopY + figureH * 0.44);

  const neckY = isTPose
    ? Math.max(
        headTopY + Math.round(figureH * 0.19),
        armTopY - Math.round(figureH * 0.03)
      )
    : Math.round(headTopY + figureH * 0.195);

  const headCheckY = Math.round(headTopY + figureH * 0.11);
  const headWidth =
    headCheckY < h && rowMinX[headCheckY] >= 0
      ? rowMaxX[headCheckY] - rowMinX[headCheckY]
      : Math.round(w * 0.15);

  // Locate bright grillz / mouth & eye line
  let mouthY = Math.round(headTopY + figureH * 0.155);
  let bestBright = 0;
  for (
    let y = Math.round(headTopY + figureH * 0.115);
    y <= Math.round(headTopY + figureH * 0.19);
    y++
  ) {
    let brightCount = 0;
    for (
      let x = cx - Math.round(w * 0.025);
      x <= cx + Math.round(w * 0.025);
      x++
    ) {
      if (x >= 0 && x < w && alpha[y * w + x] > 180 && luma[y * w + x] > 205) {
        brightCount++;
      }
    }
    if (brightCount > bestBright) {
      bestBright = brightCount;
      mouthY = y;
    }
  }
  const eyeY = Math.max(
    headTopY + Math.round(figureH * 0.085),
    mouthY - Math.round(figureH * 0.044)
  );

  // Detect exact top waistband (or calibrated waist ratio on clothed Avatar / NFT models)
  let waistY = Math.round(headTopY + figureH * (waistRatioOverride ?? 0.468));
  if (waistRatioOverride === undefined) {
    for (
      let y = Math.round(headTopY + figureH * 0.41);
      y <= Math.round(headTopY + figureH * 0.53);
      y++
    ) {
      let darkPixels = 0;
      const sampleHalf = Math.round(w * 0.045);
      for (let x = cx - sampleHalf; x <= cx + sampleHalf; x++) {
        if (x >= 0 && x < w && alpha[y * w + x] > 180 && luma[y * w + x] < 54) {
          darkPixels++;
        }
      }
      if (darkPixels > sampleHalf * 1.15) {
        waistY = y;
        break;
      }
    }
  }

  let crotchY = Math.round(headTopY + figureH * 0.605);
  let foundCrotch = false;
  const handExclusionBottomY = Math.round(waistY + figureH * 0.22);

  for (let y = waistY; y <= feetBottomY; y++) {
    const rowOff = y * w;
    let lMin = -1;
    let lMax = -1;
    let rMin = -1;
    let rMax = -1;

    if (!isTPose && y <= handExclusionBottomY) {
      // On straight-arm standing models, scan outward from inner thigh/hip core to stop
      // at the transparent vertical gap before the hanging hands/fingers so trousers never
      // paint over relaxed hands hanging by the hips.
      const maxHipReach = Math.round(torsoHalfW * 1.18);
      for (let x = cx; x >= Math.max(0, cx - maxHipReach); x--) {
        if (alpha[rowOff + x] > 45) {
          if (lMax === -1) lMax = x;
          lMin = x;
        } else if (lMin !== -1) {
          break;
        }
      }
      for (let x = cx; x <= Math.min(w - 1, cx + maxHipReach); x++) {
        if (alpha[rowOff + x] > 45) {
          if (rMin === -1) rMin = x;
          rMax = x;
        } else if (rMax !== -1) {
          break;
        }
      }
    } else {
      for (let x = 0; x < cx; x++) {
        if (alpha[rowOff + x] > 45) {
          if (lMin === -1) lMin = x;
          lMax = x;
        }
      }
      for (let x = cx; x < w; x++) {
        if (alpha[rowOff + x] > 45) {
          if (rMin === -1) rMin = x;
          rMax = x;
        }
      }
    }
    leftLegMinX[y] = lMin;
    leftLegMaxX[y] = lMax;
    rightLegMinX[y] = rMin;
    rightLegMaxX[y] = rMax;

    if (
      !foundCrotch &&
      y > waistY + figureH * 0.08 &&
      alpha[rowOff + cx] < 30 &&
      lMax >= 0 &&
      rMin >= 0 &&
      rMin - lMax >= 2
    ) {
      crotchY = y;
      foundCrotch = true;
    }
  }

  const ankleY = Math.round(headTopY + figureH * 0.922);

  let leftWristX: number;
  let rightWristX: number;
  let leftArmThickness: number;
  let rightArmThickness: number;

  if (isTPose) {
    const measureArmThicknessAtX = (x: number): number => {
      let top = -1;
      let bot = -1;
      const y0 = Math.max(0, armTopY - 8);
      const y1 = Math.min(h - 1, armBottomY + 8);
      for (let y = y0; y <= y1; y++) {
        if (alpha[y * w + x] > 60) {
          if (top === -1) top = y;
          bot = y;
        }
      }
      return top === -1 ? 0 : bot - top + 1;
    };

    const leftTipX = Math.max(0, rowMinX[armMidY] >= 0 ? rowMinX[armMidY] : 0);
    const rightTipX = Math.min(
      w - 1,
      rowMaxX[armMidY] >= 0 ? rowMaxX[armMidY] : w - 1
    );
    const totalArmSpan = Math.max(20, rightTipX - leftTipX);

    leftWristX = Math.round(leftTipX + totalArmSpan * 0.135);
    rightWristX = Math.round(rightTipX - totalArmSpan * 0.135);
    leftArmThickness = Math.max(18, measureArmThicknessAtX(leftWristX));
    rightArmThickness = Math.max(18, measureArmThicknessAtX(rightWristX));
  } else {
    leftWristX =
      rowMinX[waistY] >= 0 ? rowMinX[waistY] + 8 : Math.max(8, cx - torsoHalfW);
    rightWristX =
      rowMaxX[waistY] >= 0
        ? rowMaxX[waistY] - 8
        : Math.min(w - 8, cx + torsoHalfW);
    leftArmThickness = Math.max(22, Math.round(torsoHalfW * 0.34));
    rightArmThickness = Math.max(22, Math.round(torsoHalfW * 0.34));
  }

  return {
    width: w,
    height: h,
    cx,
    isTPose,
    hasAlphaCutout: true,
    headTopY,
    eyeY,
    mouthY,
    neckY,
    armTopY,
    armMidY,
    armBottomY,
    waistY,
    crotchY,
    ankleY,
    feetBottomY,
    headWidth,
    torsoHalfW,
    leftWristX,
    rightWristX,
    leftArmThickness,
    rightArmThickness,
    rowMinX,
    rowMaxX,
    leftLegMinX,
    leftLegMaxX,
    rightLegMinX,
    rightLegMaxX,
  };
}

/** Finds his head, arms, waist and legs in a picture of him */
function readModel(
  canvas: HTMLCanvasElement,
  hasAlphaCutout: boolean,
  twin: DigitalTwinConfig | null | undefined,
  modelBaseId: AvatarModelBaseId
): BaseModelAssets | null {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const w = canvas.width;
  const h = canvas.height;
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const total = w * h;
  const alpha = new Uint8Array(total);
  const luma = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const o = i * 4;
    alpha[i] = d[o + 3];
    luma[i] = (d[o] * 77 + d[o + 1] * 150 + d[o + 2] * 29) >> 8;
  }

  const waistOverride =
    twin?.waistRatio ??
    (modelBaseId === 'base-2' ||
    modelBaseId === 'base-2-amber' ||
    modelBaseId === 'base-3' ||
    modelBaseId === 'base-4' ||
    modelBaseId === 'base-5' ||
    modelBaseId === 'base-5-sky'
      ? 0.5
      : undefined);
  const anatomy = detectBodyAnatomy(
    alpha,
    luma,
    w,
    h,
    hasAlphaCutout,
    waistOverride
  );
  return { canvas, alpha, luma, anatomy };
}

async function getBaseModelAssets(
  twin?: DigitalTwinConfig | null,
  angle: ModelAngle = 'front',
  useArticulatedTPose = false,
  modelBaseId: AvatarModelBaseId = 'base-1'
): Promise<BaseModelAssets | null> {
  const key = twin
    ? `twin:${twin.id}:${twin.removeBg ? 'cut' : 'full'}`
    : useArticulatedTPose
    ? `mrbiggs-tpose-front:${modelBaseId}`
    : `mrbiggs-base:${modelBaseId}:${angle}`;
  const existing = baseAssetsCache.get(key);
  if (existing) return existing;

  const task = (async (): Promise<BaseModelAssets | null> => {
    const canvas = document.createElement('canvas');
    let hasAlphaCutout = !twin || twin.removeBg;

    if (!twin) {
      const baseAngleCanvas = useArticulatedTPose
        ? (await getModelBaseTPoseFrontCanvas(modelBaseId)) ||
          (await getModelBaseAngleCanvas(angle, modelBaseId))
        : await getModelBaseAngleCanvas(angle, modelBaseId);
      if (baseAngleCanvas && baseAngleCanvas.width > 0) {
        canvas.width = baseAngleCanvas.width;
        canvas.height = baseAngleCanvas.height;
        const bCtx = canvas.getContext('2d', { willReadFrequently: true });
        if (!bCtx) return null;
        bCtx.drawImage(baseAngleCanvas, 0, 0);
        copySourceFrame(baseAngleCanvas, canvas);
        hasAlphaCutout = true;
      } else {
        const img = await loadImage(MEDIA_ASSETS.shirtlessHeroImage);
        if (!img || !img.naturalWidth) return null;
        renderTransparentImageToCanvas(img, canvas, WORK_HEIGHT, true);
        hasAlphaCutout = true;
      }
    } else {
      const img = await loadImage(twin.imageDataUrl);
      if (!img || !img.naturalWidth) return null;

      if (hasAlphaCutout) {
        renderTransparentImageToCanvas(
          img,
          canvas,
          WORK_HEIGHT,
          true,
          Boolean(twin.preserveLightGarments)
        );
        const probeCtx = canvas.getContext('2d', { willReadFrequently: true });
        if (probeCtx) {
          const pData = probeCtx.getImageData(0, 0, canvas.width, canvas.height).data;
          let opaque = 0;
          const total = canvas.width * canvas.height;
          for (let i = 3; i < pData.length; i += 4) {
            if (pData[i] > 40) opaque++;
          }
          if (opaque / Math.max(1, total) < 0.14 || opaque / Math.max(1, total) > 0.96) {
            hasAlphaCutout = false;
          }
        }
      }

      if (!hasAlphaCutout) {
        const scale = Math.min(1, WORK_HEIGHT / img.naturalHeight);
        const w = Math.max(2, Math.round(img.naturalWidth * scale));
        const h = Math.max(2, Math.round(img.naturalHeight * scale));
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return null;
        const r = Math.round(Math.min(w, h) * 0.06);
        ctx.beginPath();
        ctx.moveTo(r, 0);
        ctx.arcTo(w, 0, w, h, r);
        ctx.arcTo(w, h, 0, h, r);
        ctx.arcTo(0, h, 0, 0, r);
        ctx.arcTo(0, 0, w, 0, r);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(img, 0, 0, w, h);
      }
    }

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    return readModel(canvas, hasAlphaCutout, twin, modelBaseId);
  })();

  if (baseAssetsCache.size > 12) {
    const first = baseAssetsCache.keys().next().value;
    if (first && !first.startsWith('mrbiggs-base:')) baseAssetsCache.delete(first);
  }
  baseAssetsCache.set(key, task);
  task.then((res) => {
    if (!res) baseAssetsCache.delete(key);
  });
  return task;
}

async function getAccessoryImage(
  itemId: string
): Promise<HTMLImageElement | null> {
  const cached = accessoryImgCache.get(itemId);
  if (cached) return cached;
  const dataUrl = await getFlatLayPieceDataUrl(itemId);
  if (!dataUrl) return null;
  const img = await loadImage(dataUrl);
  if (img) accessoryImgCache.set(itemId, img);
  return img;
}

function dilateMask(
  src: Uint8Array,
  w: number,
  h: number,
  rx: number,
  ry: number
): Uint8Array {
  const tmp = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let best = 0;
      const x0 = Math.max(0, x - rx);
      const x1 = Math.min(w - 1, x + rx);
      for (let k = x0; k <= x1; k++) {
        if (src[row + k] > best) best = src[row + k];
        if (best === 255) break;
      }
      tmp[row + x] = best;
    }
  }

  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - ry);
    const y1 = Math.min(h - 1, y + ry);
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let best = 0;
      for (let k = y0; k <= y1; k++) {
        if (tmp[k * w + x] > best) best = tmp[k * w + x];
        if (best === 255) break;
      }
      out[row + x] = best;
    }
  }
  return out;
}

function maskToCanvas(
  mask: Uint8Array,
  w: number,
  h: number
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const imgData = ctx.createImageData(w, h);
  const d = imgData.data;
  for (let i = 0; i < w * h; i++) {
    const a = mask[i];
    if (a > 0) {
      const o = i * 4;
      d[o] = 255;
      d[o + 1] = 255;
      d[o + 2] = 255;
      d[o + 3] = a;
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return c;
}

function buildTexturedGarmentLayer(
  mask: Uint8Array,
  base: BaseModelAssets,
  tile: HTMLCanvasElement,
  patternScale: number,
  options: {
    colorwayFilter: string;
    bodyShadeStrength: number;
    edgeDarkenStrength: number;
    drawDetails?: (ctx: CanvasRenderingContext2D, a: BodyAnatomy) => void;
  }
): HTMLCanvasElement {
  const { width: w, height: h } = base.anatomy;
  const layer = document.createElement('canvas');
  layer.width = w;
  layer.height = h;
  const ctx = layer.getContext('2d');
  if (!ctx) return layer;

  const maskCanvas = maskToCanvas(mask, w, h);
  ctx.drawImage(maskCanvas, 0, 0);
  releaseCanvas(maskCanvas);

  ctx.globalCompositeOperation = 'source-in';
  const pattern = ctx.createPattern(tile, 'repeat');
  if (pattern) {
    ctx.save();
    if (options.colorwayFilter !== 'none') {
      ctx.filter = options.colorwayFilter;
    }
    ctx.scale(patternScale, patternScale);
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, w / patternScale, h / patternScale);
    ctx.restore();
  }

  ctx.globalCompositeOperation = 'source-atop';
  if (options.bodyShadeStrength > 0) {
    const shadeCanvas = document.createElement('canvas');
    shadeCanvas.width = w;
    shadeCanvas.height = h;
    const sCtx = shadeCanvas.getContext('2d');
    if (sCtx) {
      const sData = sCtx.createImageData(w, h);
      const sd = sData.data;
      const luma = base.luma;
      const alpha = base.alpha;
      for (let i = 0; i < w * h; i++) {
        if (mask[i] > 0) {
          const o = i * 4;
          const rawL = alpha[i] > 40 ? luma[i] : 138;
          const lifted =
            rawL < 65 ? 148 : Math.min(242, Math.max(96, rawL * 1.22 + 34));
          sd[o] = lifted;
          sd[o + 1] = lifted;
          sd[o + 2] = lifted;
          sd[o + 3] = Math.round(options.bodyShadeStrength * 255);
        }
      }
      sCtx.putImageData(sData, 0, 0);
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(shadeCanvas, 0, 0);
      ctx.restore();
    }
    releaseCanvas(shadeCanvas);
  }

  ctx.globalCompositeOperation = 'source-atop';
  const cylGrad = ctx.createLinearGradient(w * 0.25, 0, w * 0.78, 0);
  cylGrad.addColorStop(0, `rgba(15, 20, 30, ${options.edgeDarkenStrength})`);
  cylGrad.addColorStop(0.28, 'rgba(255, 252, 245, 0.14)');
  cylGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.08)');
  cylGrad.addColorStop(0.75, 'rgba(20, 15, 10, 0.06)');
  cylGrad.addColorStop(
    1,
    `rgba(15, 20, 30, ${options.edgeDarkenStrength * 1.15})`
  );
  ctx.fillStyle = cylGrad;
  ctx.fillRect(0, 0, w, h);

  if (options.drawDetails) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    options.drawDetails(ctx, base.anatomy);
    ctx.restore();
  }

  ctx.globalCompositeOperation = 'source-over';
  return layer;
}

function getEaseOffset(fitProfile: TwinFitProfile): number {
  if (fitProfile === 'slim') return -1;
  if (fitProfile === 'relaxed') return 3;
  return 0;
}

function renderTrousersLayer(
  base: BaseModelAssets,
  tile: HTMLCanvasElement,
  colorwayFilter: string,
  fitProfile: TwinFitProfile,
  angle: ModelAngle
): HTMLCanvasElement {
  const a = base.anatomy;
  const { width: w, height: h, waistY, crotchY, ankleY } = a;
  const rawMask = new Uint8Array(w * h);
  const ease = getEaseOffset(fitProfile);
  const isSideProfile =
    angle === 'side-left' ||
    angle === 'side-right' ||
    angle === 'three-quarter-left' ||
    angle === 'three-quarter-right';

  const startY = Math.max(0, waistY - 4);
  const endY = Math.min(h - 1, ankleY + 4);

  for (let y = startY; y <= endY; y++) {
    const rowOff = y * w;
    if (isSideProfile || y <= crotchY + 4) {
      const minX = a.rowMinX[y];
      const maxX = a.rowMaxX[y];
      if (minX >= 0 && maxX >= minX) {
        const progress =
          y > crotchY ? (y - crotchY) / Math.max(1, endY - crotchY) : 0;
        const sidePad = Math.max(1, Math.round(2 + progress * 2 + Math.max(0, ease)));
        const x0 = Math.max(0, minX - sidePad);
        const x1 = Math.min(w - 1, maxX + sidePad);
        for (let x = x0; x <= x1; x++) {
          if (!a.hasAlphaCutout || base.alpha[rowOff + x] > 35 || y <= crotchY + 4) {
            rawMask[rowOff + x] = 255;
          }
        }
      }
    } else {
      const progress = (y - crotchY) / Math.max(1, endY - crotchY);
      const flareEase = Math.max(1, Math.round(2 + progress * 3 + ease));

      const lMin = a.leftLegMinX[y];
      const lMax = a.leftLegMaxX[y];
      if (lMin >= 0 && lMax >= lMin) {
        const x0 = Math.max(0, lMin - flareEase);
        const x1 = Math.min(a.cx - 2, lMax + Math.min(3, flareEase));
        for (let x = x0; x <= x1; x++) rawMask[rowOff + x] = 255;
      }

      const rMin = a.rightLegMinX[y];
      const rMax = a.rightLegMaxX[y];
      if (rMin >= 0 && rMax >= rMin) {
        const x0 = Math.max(a.cx + 2, rMin - Math.min(3, flareEase));
        const x1 = Math.min(w - 1, rMax + flareEase);
        for (let x = x0; x <= x1; x++) rawMask[rowOff + x] = 255;
      }
    }
  }

  const mask = dilateMask(rawMask, w, h, Math.max(1, 2 + ease), 1);

  return buildTexturedGarmentLayer(mask, base, tile, 0.72, {
    colorwayFilter,
    bodyShadeStrength: 0.34,
    edgeDarkenStrength: 0.22,
    drawDetails: (ctx, an) => {
      const safeWaistY = Math.max(0, Math.min(an.height - 1, an.waistY));
      const wMin =
        an.rowMinX[safeWaistY] >= 0 ? an.rowMinX[safeWaistY] : an.cx - 60;
      const wMax =
        an.rowMaxX[safeWaistY] >= 0 ? an.rowMaxX[safeWaistY] : an.cx + 60;
      const waistBandH = Math.max(10, Math.round(an.height * 0.022));

      ctx.fillStyle = 'rgba(20, 12, 6, 0.22)';
      ctx.fillRect(wMin - 10, startY, wMax - wMin + 20, waistBandH);
      ctx.strokeStyle = 'rgba(255, 240, 215, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(wMin - 10, startY + waistBandH);
      ctx.lineTo(wMax + 10, startY + waistBandH);
      ctx.stroke();

      if (angle === 'front') {
        ctx.fillStyle = '#3B2314';
        ctx.beginPath();
        ctx.arc(an.cx + 4, startY + waistBandH * 0.52, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 235, 200, 0.45)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.strokeStyle = 'rgba(22, 12, 6, 0.36)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(an.cx, startY + waistBandH);
        ctx.lineTo(an.cx, an.crotchY + 4);
        ctx.stroke();
      } else if (angle === 'back') {
        // Tailored back seam + welt pockets
        ctx.strokeStyle = 'rgba(22, 12, 6, 0.38)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(an.cx, startY + waistBandH);
        ctx.lineTo(an.cx, an.crotchY + 6);
        ctx.stroke();
        const bpY = startY + waistBandH + Math.round(an.height * 0.036);
        for (const side of [-1, 1] as const) {
          const px = an.cx + side * Math.round(an.torsoHalfW * 0.45);
          ctx.fillStyle = 'rgba(20, 10, 5, 0.34)';
          ctx.fillRect(px - 13, bpY, 26, 4.5);
        }
      }

      if (!isSideProfile) {
        const drawCrease = (legMin: Int16Array, legMax: Int16Array) => {
          ctx.beginPath();
          let started = false;
          for (let y = an.waistY + waistBandH + 6; y <= an.ankleY; y += 6) {
            if (legMin[y] >= 0 && legMax[y] >= legMin[y]) {
              const mx = (legMin[y] + legMax[y]) * 0.5;
              if (!started) {
                ctx.moveTo(mx, y);
                started = true;
              } else {
                ctx.lineTo(mx, y);
              }
            }
          }
          ctx.strokeStyle = 'rgba(255, 246, 232, 0.24)';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(30, 16, 8, 0.22)';
          ctx.lineWidth = 1;
          ctx.stroke();
        };
        drawCrease(an.leftLegMinX, an.leftLegMaxX);
        drawCrease(an.rightLegMinX, an.rightLegMaxX);
      }

      const hemGrad = ctx.createLinearGradient(0, endY - 14, 0, endY + 2);
      hemGrad.addColorStop(0, 'rgba(0,0,0,0)');
      hemGrad.addColorStop(1, 'rgba(15, 10, 6, 0.38)');
      ctx.fillStyle = hemGrad;
      ctx.fillRect(0, endY - 14, w, 18);
    },
  });
}

function renderSilkShirtLayer(
  base: BaseModelAssets,
  tile: HTMLCanvasElement,
  colorwayFilter: string,
  fitProfile: TwinFitProfile,
  angle: ModelAngle
): HTMLCanvasElement {
  const a = base.anatomy;
  const { width: w, height: h, cx, neckY, armTopY, armBottomY, waistY } = a;
  const rawMask = new Uint8Array(w * h);
  const ease = getEaseOffset(fitProfile);
  const hasFrontVNeck = angle === 'front';

  const hemY = Math.min(h - 1, waistY + Math.round(h * 0.032));
  const vNeckTopY = neckY;
  const vNeckBottomY = neckY + Math.round(h * 0.088);
  const vNeckHalfW = Math.round(a.headWidth * 0.36);

  for (let y = Math.max(0, neckY - 2); y <= hemY; y++) {
    const rowOff = y * w;
    const xStart = a.isTPose
      ? a.leftWristX
      : Math.max(0, (a.rowMinX[y] >= 0 ? a.rowMinX[y] : cx - a.torsoHalfW) - Math.max(0, ease));
    const xEnd = a.isTPose
      ? a.rightWristX
      : Math.min(w - 1, (a.rowMaxX[y] >= 0 ? a.rowMaxX[y] : cx + a.torsoHalfW) + Math.max(0, ease));

    for (let x = xStart; x <= xEnd; x++) {
      const insideBody = a.hasAlphaCutout ? base.alpha[rowOff + x] > 45 : true;
      if (!insideBody) continue;
      if (hasFrontVNeck && y >= vNeckTopY && y <= vNeckBottomY) {
        const t = (y - vNeckTopY) / Math.max(1, vNeckBottomY - vNeckTopY);
        const halfOpen = vNeckHalfW * (1 - t);
        if (Math.abs(x - cx) < halfOpen) continue;
      }
      rawMask[rowOff + x] = 255;
    }
  }

  const rad = Math.max(1, 2 + ease);
  const mask = dilateMask(rawMask, w, h, rad, rad);

  if (hasFrontVNeck) {
    for (
      let y = Math.max(0, vNeckTopY);
      y <= Math.min(h - 1, vNeckBottomY);
      y++
    ) {
      const t = (y - vNeckTopY) / Math.max(1, vNeckBottomY - vNeckTopY);
      const halfOpen = Math.max(0, vNeckHalfW * (1 - t) - 1);
      const rowOff = y * w;
      for (
        let x = Math.round(cx - halfOpen);
        x <= Math.round(cx + halfOpen);
        x++
      ) {
        if (x >= 0 && x < w) mask[rowOff + x] = 0;
      }
    }
  }

  return buildTexturedGarmentLayer(mask, base, tile, 0.78, {
    colorwayFilter,
    bodyShadeStrength: 0.28,
    edgeDarkenStrength: 0.16,
    drawDetails: (ctx, an) => {
      if (hasFrontVNeck) {
        const placketW = Math.max(7, Math.round(w * 0.015));
        ctx.fillStyle = 'rgba(70, 48, 28, 0.12)';
        ctx.fillRect(
          cx - placketW / 2,
          vNeckBottomY,
          placketW,
          hemY - vNeckBottomY
        );
        ctx.strokeStyle = 'rgba(75, 52, 30, 0.28)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx - placketW / 2, vNeckBottomY);
        ctx.lineTo(cx - placketW / 2, hemY);
        ctx.moveTo(cx + placketW / 2, vNeckBottomY);
        ctx.lineTo(cx + placketW / 2, hemY);
        ctx.stroke();

        const btnCount = 4;
        for (let i = 0; i < btnCount; i++) {
          const by =
            vNeckBottomY +
            14 +
            ((hemY - vNeckBottomY - 26) * i) / Math.max(1, btnCount - 1);
          ctx.fillStyle = '#F6ECDF';
          ctx.beginPath();
          ctx.arc(cx, by, 2.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(92, 66, 40, 0.55)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        ctx.fillStyle = 'rgba(232, 206, 178, 0.62)';
        ctx.strokeStyle = 'rgba(85, 58, 34, 0.42)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx - vNeckHalfW - 4, vNeckTopY);
        ctx.lineTo(cx - vNeckHalfW - 15, vNeckTopY + 18);
        ctx.lineTo(cx - 2, vNeckBottomY + 2);
        ctx.lineTo(cx - vNeckHalfW + 1, vNeckTopY + 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(cx + vNeckHalfW + 4, vNeckTopY);
        ctx.lineTo(cx + vNeckHalfW + 15, vNeckTopY + 18);
        ctx.lineTo(cx + 2, vNeckBottomY + 2);
        ctx.lineTo(cx + vNeckHalfW - 1, vNeckTopY + 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (angle === 'back') {
        // Subtle tailored shirt back yoke seam
        const yokeY = neckY + Math.round(h * 0.055);
        ctx.strokeStyle = 'rgba(75, 52, 30, 0.25)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx - an.torsoHalfW * 1.15, yokeY);
        ctx.lineTo(cx + an.torsoHalfW * 1.15, yokeY);
        ctx.stroke();
      }

      if (an.isTPose) {
        const cuffW = Math.max(8, Math.round(w * 0.016));
        ctx.fillStyle = 'rgba(70, 48, 28, 0.16)';
        ctx.strokeStyle = 'rgba(70, 48, 28, 0.35)';
        ctx.lineWidth = 1.4;
        ctx.fillRect(
          an.leftWristX - 1,
          armTopY - 4,
          cuffW,
          armBottomY - armTopY + 10
        );
        ctx.strokeRect(
          an.leftWristX - 1,
          armTopY - 4,
          cuffW,
          armBottomY - armTopY + 10
        );
        ctx.fillRect(
          an.rightWristX - cuffW + 1,
          armTopY - 4,
          cuffW,
          armBottomY - armTopY + 10
        );
        ctx.strokeRect(
          an.rightWristX - cuffW + 1,
          armTopY - 4,
          cuffW,
          armBottomY - armTopY + 10
        );
      }

      const foldGrad = ctx.createLinearGradient(0, hemY - 18, 0, hemY);
      foldGrad.addColorStop(0, 'rgba(0,0,0,0)');
      foldGrad.addColorStop(1, 'rgba(65, 42, 22, 0.25)');
      ctx.fillStyle = foldGrad;
      ctx.fillRect(0, hemY - 18, w, 20);
    },
  });
}

function renderCrocBlazerLayer(
  base: BaseModelAssets,
  tile: HTMLCanvasElement,
  colorwayFilter: string,
  fitProfile: TwinFitProfile,
  angle: ModelAngle
): HTMLCanvasElement {
  const a = base.anatomy;
  const { width: w, height: h, cx, neckY, armTopY, armBottomY, waistY } = a;
  const rawMask = new Uint8Array(w * h);
  const ease = getEaseOffset(fitProfile);
  const hasFrontOpening = angle === 'front';

  const hemY = Math.min(h - 1, waistY + Math.round(h * 0.095));
  const vFrontTopY = neckY - 3;
  const buttonY = waistY - Math.round(h * 0.025);
  const vTopHalfW = Math.round(a.headWidth * 0.44);
  const sleeveLeftX = a.isTPose ? a.leftWristX + 7 : 0;
  const sleeveRightX = a.isTPose ? a.rightWristX - 7 : w - 1;

  const safeWaistY = Math.max(0, Math.min(h - 1, waistY));
  const waistMinX =
    a.rowMinX[safeWaistY] >= 0 ? a.rowMinX[safeWaistY] : cx - a.torsoHalfW;
  const waistMaxX =
    a.rowMaxX[safeWaistY] >= 0 ? a.rowMaxX[safeWaistY] : cx + a.torsoHalfW;

  for (let y = Math.max(0, vFrontTopY); y <= hemY; y++) {
    const rowOff = y * w;
    const xStart = a.isTPose
      ? sleeveLeftX
      : Math.max(
          0,
          (a.rowMinX[y] >= 0 ? a.rowMinX[y] : waistMinX) - 4 - Math.max(0, ease)
        );
    const xEnd = a.isTPose
      ? sleeveRightX
      : Math.min(
          w - 1,
          (a.rowMaxX[y] >= 0 ? a.rowMaxX[y] : waistMaxX) + 4 + Math.max(0, ease)
        );

    for (let x = xStart; x <= xEnd; x++) {
      const inBody = a.hasAlphaCutout ? base.alpha[rowOff + x] > 45 : true;
      const inStructuredTorso =
        a.isTPose &&
        y > armBottomY &&
        y <= hemY &&
        x >= waistMinX - 5 &&
        x <= waistMaxX + 5;

      if (!inBody && !inStructuredTorso) continue;

      if (hasFrontOpening && y >= vFrontTopY && y <= buttonY) {
        const t = (y - vFrontTopY) / Math.max(1, buttonY - vFrontTopY);
        const halfOpen = vTopHalfW * (1 - t * 0.88);
        if (Math.abs(x - cx) < halfOpen) continue;
      }

      if (hasFrontOpening && y > buttonY + Math.round(h * 0.045) && y <= hemY) {
        const t =
          (y - (buttonY + Math.round(h * 0.045))) /
          Math.max(1, hemY - (buttonY + Math.round(h * 0.045)));
        const bottomGap = t * 14;
        if (Math.abs(x - cx) < bottomGap) continue;
      }

      rawMask[rowOff + x] = 255;
    }
  }

  const rad = Math.max(2, 4 + ease);
  const mask = dilateMask(rawMask, w, h, rad, rad);

  if (hasFrontOpening) {
    for (let y = Math.max(0, vFrontTopY); y <= Math.min(h - 1, buttonY); y++) {
      const t = (y - vFrontTopY) / Math.max(1, buttonY - vFrontTopY);
      const halfOpen = Math.max(1, vTopHalfW * (1 - t * 0.88) - 2);
      const rowOff = y * w;
      for (
        let x = Math.round(cx - halfOpen);
        x <= Math.round(cx + halfOpen);
        x++
      ) {
        if (x >= 0 && x < w) mask[rowOff + x] = 0;
      }
    }
    for (let y = buttonY + Math.round(h * 0.05); y <= hemY + 4 && y < h; y++) {
      const t =
        (y - (buttonY + Math.round(h * 0.05))) /
        Math.max(1, hemY - (buttonY + Math.round(h * 0.05)));
      const bottomGap = t * 12;
      const rowOff = y * w;
      for (
        let x = Math.round(cx - bottomGap);
        x <= Math.round(cx + bottomGap);
        x++
      ) {
        if (x >= 0 && x < w) mask[rowOff + x] = 0;
      }
    }
  }

  return buildTexturedGarmentLayer(mask, base, tile, 0.72, {
    colorwayFilter,
    bodyShadeStrength: 0.36,
    edgeDarkenStrength: 0.28,
    drawDetails: (ctx, an) => {
      if (hasFrontOpening) {
        const drawLapel = (side: -1 | 1) => {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(cx + side * (vTopHalfW + 1), vFrontTopY + 2);
          ctx.lineTo(cx + side * (vTopHalfW + 22), vFrontTopY + 30);
          ctx.lineTo(cx + side * (vTopHalfW + 14), vFrontTopY + 38);
          ctx.lineTo(cx + side * (vTopHalfW + 24), vFrontTopY + 48);
          ctx.lineTo(cx + side * 4, buttonY + 2);
          ctx.lineTo(cx + side * 1, buttonY);
          ctx.closePath();

          ctx.fillStyle = 'rgba(255, 224, 188, 0.14)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(24, 11, 5, 0.65)';
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(cx + side * (vTopHalfW + 1), vFrontTopY + 2);
          ctx.lineTo(cx + side * 2, buttonY + 2);
          ctx.strokeStyle = 'rgba(18, 8, 4, 0.72)';
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.restore();
        };
        drawLapel(-1);
        drawLapel(1);

        const pocketX = cx + Math.round(an.torsoHalfW * 0.42);
        const pocketY = Math.round(neckY + (waistY - neckY) * 0.38);
        ctx.save();
        ctx.translate(pocketX, pocketY);
        ctx.rotate(-0.08);
        ctx.fillStyle = 'rgba(20, 9, 4, 0.45)';
        ctx.fillRect(-13, 0, 26, 4.5);
        ctx.strokeStyle = 'rgba(255, 220, 180, 0.25)';
        ctx.lineWidth = 1;
        ctx.strokeRect(-13, 0, 26, 4.5);
        ctx.restore();

        const hipPocketY = waistY + Math.round(h * 0.03);
        for (const side of [-1, 1] as const) {
          const px = cx + side * Math.round(an.torsoHalfW * 0.62);
          ctx.fillStyle = 'rgba(20, 9, 4, 0.36)';
          ctx.fillRect(px - 15, hipPocketY, 30, 8);
          ctx.strokeStyle = 'rgba(255, 220, 180, 0.22)';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(px - 15, hipPocketY, 30, 8);
        }

        for (const dy of [0, 20]) {
          ctx.fillStyle = '#2B160B';
          ctx.beginPath();
          ctx.arc(cx + 3, buttonY + 4 + dy, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 214, 165, 0.55)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      } else if (angle === 'back') {
        // Tailored center back seam + vent slit
        ctx.strokeStyle = 'rgba(20, 9, 4, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, vFrontTopY + 6);
        ctx.lineTo(cx, hemY);
        ctx.stroke();
        // Side princess seams
        for (const side of [-1, 1] as const) {
          ctx.strokeStyle = 'rgba(20, 9, 4, 0.32)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(cx + side * Math.round(an.torsoHalfW * 0.62), armTopY);
          ctx.quadraticCurveTo(
            cx + side * Math.round(an.torsoHalfW * 0.48),
            waistY,
            cx + side * Math.round(an.torsoHalfW * 0.54),
            hemY
          );
          ctx.stroke();
        }
      }

      if (an.isTPose) {
        ctx.strokeStyle = 'rgba(22, 10, 4, 0.38)';
        ctx.lineWidth = 1.6;
        const cuffLineOff = 14;
        ctx.beginPath();
        ctx.moveTo(sleeveLeftX + cuffLineOff, armTopY - 5);
        ctx.lineTo(sleeveLeftX + cuffLineOff, armBottomY + 5);
        ctx.moveTo(sleeveRightX - cuffLineOff, armTopY - 5);
        ctx.lineTo(sleeveRightX - cuffLineOff, armBottomY + 5);
        ctx.stroke();
      }

      const hemGrad = ctx.createLinearGradient(0, hemY - 12, 0, hemY + 4);
      hemGrad.addColorStop(0, 'rgba(0,0,0,0)');
      hemGrad.addColorStop(1, 'rgba(15, 7, 3, 0.44)');
      ctx.fillStyle = hemGrad;
      ctx.fillRect(0, hemY - 12, w, 16);
    },
  });
}

function renderLoafersLayer(
  base: BaseModelAssets,
  tile: HTMLCanvasElement,
  colorwayFilter: string
): HTMLCanvasElement {
  const a = base.anatomy;
  const { width: w, height: h, ankleY, feetBottomY } = a;
  const rawMask = new Uint8Array(w * h);

  const startY = Math.max(0, ankleY - 2);
  const endY = Math.min(h - 1, feetBottomY);

  for (let y = startY; y <= endY; y++) {
    const rowOff = y * w;
    if (a.hasAlphaCutout) {
      for (let x = 0; x < w; x++) {
        if (base.alpha[rowOff + x] > 35) {
          rawMask[rowOff + x] = 255;
        }
      }
    } else {
      const lMin = a.leftLegMinX[y];
      const lMax = a.leftLegMaxX[y];
      if (lMin >= 0 && lMax >= lMin) {
        for (let x = lMin; x <= lMax; x++) rawMask[rowOff + x] = 255;
      }
      const rMin = a.rightLegMinX[y];
      const rMax = a.rightLegMaxX[y];
      if (rMin >= 0 && rMax >= rMin) {
        for (let x = rMin; x <= rMax; x++) rawMask[rowOff + x] = 255;
      }
    }
  }

  const mask = dilateMask(rawMask, w, h, 3, 2);

  return buildTexturedGarmentLayer(mask, base, tile, 0.65, {
    colorwayFilter,
    bodyShadeStrength: 0.22,
    edgeDarkenStrength: 0.32,
    drawDetails: (ctx, an) => {
      const soleGrad = ctx.createLinearGradient(0, endY - 9, 0, endY + 2);
      soleGrad.addColorStop(0, 'rgba(0,0,0,0)');
      soleGrad.addColorStop(0.55, 'rgba(20, 10, 5, 0.58)');
      soleGrad.addColorStop(1, 'rgba(12, 6, 3, 0.92)');
      ctx.fillStyle = soleGrad;
      ctx.fillRect(0, endY - 9, w, 12);

      const midFootY = Math.max(
        0,
        Math.min(h - 1, Math.round(startY + (endY - startY) * 0.58))
      );
      const drawFootDetail = (
        minX: number | undefined,
        maxX: number | undefined
      ) => {
        if (
          typeof minX !== 'number' ||
          typeof maxX !== 'number' ||
          !Number.isFinite(minX) ||
          !Number.isFinite(maxX) ||
          minX < 0 ||
          maxX <= minX + 2
        ) {
          return;
        }
        const fx = (minX + maxX) * 0.5;
        const fw = maxX - minX;
        ctx.strokeStyle = 'rgba(18, 9, 4, 0.72)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const ly = startY + 8 + i * 5;
          ctx.beginPath();
          ctx.moveTo(fx - fw * 0.18, ly);
          ctx.lineTo(fx + fw * 0.18, ly);
          ctx.stroke();
        }
        const shineOuterR = Math.max(2, fw * 0.42);
        const shineY = Math.max(0, endY - 12);
        const shine = ctx.createRadialGradient(
          fx,
          shineY,
          1,
          fx,
          shineY,
          shineOuterR
        );
        shine.addColorStop(0, 'rgba(255, 238, 214, 0.42)');
        shine.addColorStop(1, 'rgba(255, 238, 214, 0)');
        ctx.fillStyle = shine;
        ctx.beginPath();
        ctx.ellipse(fx, shineY, Math.max(1, fw * 0.36), 9, 0, 0, Math.PI * 2);
        ctx.fill();
      };
      drawFootDetail(an.leftLegMinX[midFootY], an.leftLegMaxX[midFootY]);
      drawFootDetail(an.rightLegMinX[midFootY], an.rightLegMaxX[midFootY]);
    },
  });
}

function copyCanvas(from: HTMLCanvasElement): HTMLCanvasElement {
  const copy = document.createElement('canvas');
  copy.width = from.width;
  copy.height = from.height;
  copy.getContext('2d', { willReadFrequently: true })?.drawImage(from, 0, 0);
  return copy;
}

function withHead(bare: BareModel): HTMLCanvasElement {
  const whole = copyCanvas(bare.canvas);
  const ctx = whole.getContext('2d');
  if (ctx) bare.drawHead(ctx, whole.height / 760, whole.width);
  return whole;
}

/** The finished picture as his head and dreads, and everything else with nothing missing behind them */
function splitHead(whole: HTMLCanvasElement, headless: HTMLCanvasElement, bare: BareModel): PoseParts | null {
  const { width, height } = whole;
  const head = document.createElement('canvas');
  const body = copyCanvas(headless);
  const patch = copyCanvas(whole);
  head.width = width;
  head.height = height;
  const hctx = head.getContext('2d');
  const bctx = body.getContext('2d');
  const pctx = patch.getContext('2d');
  if (!hctx || !bctx || !pctx) return null;
  bare.drawHead(hctx, height / 760, width);
  // Whatever went on after his head did, like a jacket or a watch, everywhere but behind it
  pctx.globalCompositeOperation = 'destination-out';
  pctx.drawImage(head, 0, 0);
  bctx.drawImage(patch, 0, 0);
  releaseCanvas(patch);
  hctx.globalCompositeOperation = 'source-in';
  hctx.drawImage(whole, 0, 0);
  return { head, body };
}

async function synthesizeDressedTryOnCanvas(
  equippedItems: EquippedItem[],
  colorwayId: SuitColorwayId,
  digitalTwin: DigitalTwinConfig | null | undefined,
  effectiveAngle: ModelAngle,
  useArticulatedTPose: boolean,
  modelBaseId: AvatarModelBaseId = 'base-1'
): Promise<{ canvas: HTMLCanvasElement; anatomy: BodyAnatomy; complete: boolean; parts: PoseParts | null } | null> {
  const itemIds = equippedItems.map((e) => e.itemId);
  const fitProfile: TwinFitProfile = digitalTwin?.fitProfile ?? 'athletic';
  const needsCrocSwatches = itemIds.some(
    (id) =>
      id === 'croc-loafers' ||
      id === 'croc-trousers' ||
      id === 'tan-silk-shirt' ||
      id === 'croc-blazer'
  );
  const [ownBase, swatches] = await Promise.all([
    getBaseModelAssets(digitalTwin, effectiveAngle, useArticulatedTPose, modelBaseId),
    needsCrocSwatches ? getFabricSwatches() : Promise.resolve(null),
  ]);
  if (!ownBase) return null;

  // Shop shirts go on his body, so his own top comes off first
  const merchTops = pickMerchTops(itemIds);
  const bare =
    merchTops.length && !digitalTwin
      ? await takeTopOff(ownBase.canvas, modelBaseId, effectiveAngle, useArticulatedTPose)
      : null;
  const base = (bare && readModel(withHead(bare), true, null, modelBaseId)) || ownBase;
  const a = base.anatomy;
  const { width: w, height: h, cx } = a;
  const cw = getColorwayById(colorwayId);
  const colorwayFilter = cw.cssFilter;

  // Fitted layers: full-canvas PNGs/WebPs authored on this base's front image.
  const frame = getSourceFrame(ownBase.canvas);
  const canUseFitLayers =
    !digitalTwin && !useArticulatedTPose && effectiveAngle === 'front' && !!frame;
  const fitLayerItems = canUseFitLayers
    ? itemIds
        .map((id) => ({ id, url: getFitLayerUrl(id, modelBaseId), slot: getItemById(id)?.slot ?? 'free' }))
        .filter((l): l is { id: string; url: string; slot: SlotKey } => !!l.url)
        .sort((x, y) => FIT_LAYER_SLOT_ORDER.indexOf(x.slot) - FIT_LAYER_SLOT_ORDER.indexOf(y.slot))
    : [];
  const fitLayerImgs = await Promise.all(fitLayerItems.map((l) => loadCachedImage(l.url)));
  const fitIds = new Set<string>();
  fitLayerItems.forEach((l, i) => {
    const img = fitLayerImgs[i];
    if (img && img.naturalWidth > 0) fitIds.add(l.id);
  });
  const activeSet = new Set(itemIds.filter((id) => !fitIds.has(id) && !merchTops.includes(id)));

  // Fallback product-art items (e.g. Tiger Jersey, Titan 615 Jersey, Biggs Shorts across all bases & angles)
  const fallbackArtItems = itemIds
    .filter((id) => activeSet.has(id))
    .map((id) => {
      const meta = getItemById(id);
      const slot = (meta?.slot ?? 'free') as SlotKey;
      const tposeUrl =
        a.isTPose && (slot === 'shirt' || slot === 'outer')
          ? getProductArtUrl(`${id}-tpose`)
          : undefined;
      const backUrl =
        effectiveAngle === 'back' ? getProductArtUrl(`${id}-back`) : undefined;
      const url = tposeUrl ?? backUrl ?? getProductArtUrl(id);
      return {
        id,
        url,
        slot,
        isTPoseArt: Boolean(tposeUrl),
        isShorts: meta?.merchCategory === 'shorts' || id.includes('shorts'),
      };
    })
    .filter(
      (
        l
      ): l is {
        id: string;
        url: string;
        slot: SlotKey;
        isTPoseArt: boolean;
        isShorts: boolean;
      } => !!l.url
    )
    .sort((x, y) => FIT_LAYER_SLOT_ORDER.indexOf(x.slot) - FIT_LAYER_SLOT_ORDER.indexOf(y.slot));
  const fallbackArtImgs = await Promise.all(
    fallbackArtItems.map((l) => loadCachedImage(l.url))
  );

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx) return null;

  const drawFitLayersByPhase = (phase: 'under' | 'shirt' | 'over') => {
    if (!frame) return;
    fitLayerItems.forEach((l, i) => {
      const img = fitLayerImgs[i];
      if (!img || !img.naturalWidth) return;
      const isShirt = l.slot === 'shirt';
      const isUnder = !isShirt && FIT_LAYER_UNDER_SLOTS.has(l.slot);
      const itemPhase = isShirt ? 'shirt' : isUnder ? 'under' : 'over';
      if (itemPhase !== phase) return;
      ctx.drawImage(img, -frame.tx, -frame.ty, frame.fullW, frame.fullH);
    });
  };

  const drawFallbackProductArtByPhase = (
    phase: 'under' | 'shirt' | 'over',
    sideProfile: boolean
  ) => {
    fallbackArtItems.forEach((l, i) => {
      const img = fallbackArtImgs[i];
      if (!img || !img.naturalWidth) return;
      const isShirt = l.slot === 'shirt';
      const isUnder = !isShirt && FIT_LAYER_UNDER_SLOTS.has(l.slot);
      const itemPhase = isShirt ? 'shirt' : isUnder ? 'under' : 'over';
      if (itemPhase !== phase) return;

      const torsoH = Math.max(40, a.waistY - a.neckY);

      if (l.slot === 'shirt' || l.slot === 'outer') {
        const topY = Math.max(0, a.neckY - Math.round(torsoH * 0.13));
        const botY = Math.min(h - 1, a.waistY + Math.round(torsoH * 0.24));
        const drawH = Math.max(40, botY - topY);

        if (sideProfile) {
          const rawMask = new Uint8Array(w * h);
          const sideBotY = Math.min(h - 1, a.waistY + Math.round(torsoH * 0.2));
          for (let y = Math.max(0, a.neckY - 4); y <= sideBotY; y++) {
            const rowOff = y * w;
            const minX = a.rowMinX[y];
            const maxX = a.rowMaxX[y];
            if (minX >= 0 && maxX >= minX) {
              const x0 = Math.max(0, minX - 3);
              const x1 = Math.min(w - 1, maxX + 3);
              for (let x = x0; x <= x1; x++) {
                if (!a.hasAlphaCutout || base.alpha[rowOff + x] > 40) {
                  rawMask[rowOff + x] = 255;
                }
              }
            }
          }
          const fabricTile = createMirroredTile(img, 0.24, 0.56, 0.5, 0.34, 124);
          const mask = dilateMask(rawMask, w, h, 3, 2);
          const sideLayer = buildTexturedGarmentLayer(mask, base, fabricTile, 0.82, {
            colorwayFilter: 'none',
            bodyShadeStrength: 0.3,
            edgeDarkenStrength: 0.2,
          });
          ctx.drawImage(sideLayer, 0, 0);
          releaseCanvas(sideLayer);
          releaseCanvas(fabricTile);
        } else if (l.isTPoseArt && a.isTPose) {
          const spanLeft = Math.max(0, a.leftWristX - 8);
          const spanRight = Math.min(w - 1, a.rightWristX + 8);
          const drawW = Math.max(a.torsoHalfW * 3, spanRight - spanLeft);
          const drawX = Math.round((spanLeft + spanRight) * 0.5 - drawW * 0.5);
          const tposeBotY = Math.min(h - 1, a.waistY + Math.round(torsoH * 0.16));
          const tposeDrawH = Math.max(40, tposeBotY - topY);

          ctx.save();
          ctx.shadowColor = 'rgba(18, 10, 4, 0.28)';
          ctx.shadowBlur = 8;
          ctx.shadowOffsetY = 3;
          ctx.drawImage(img, drawX, topY, drawW, tposeDrawH);
          ctx.restore();
        } else {
          let minArmX = w;
          let maxArmX = 0;
          const scanStart = Math.max(0, a.neckY + Math.round(torsoH * 0.12));
          const scanEnd = Math.min(h - 1, a.waistY + Math.round(torsoH * 0.05));
          for (let y = scanStart; y <= scanEnd; y++) {
            if (a.rowMinX[y] >= 0 && a.rowMinX[y] < minArmX) minArmX = a.rowMinX[y];
            if (a.rowMaxX[y] >= 0 && a.rowMaxX[y] > maxArmX) maxArmX = a.rowMaxX[y];
          }
          const spanW =
            maxArmX > minArmX ? maxArmX - minArmX : Math.round(a.torsoHalfW * 2.4);
          const drawW = a.isTPose
            ? Math.round(a.torsoHalfW * 2.55)
            : Math.round(spanW * 1.04);
          const drawX = Math.round(cx - drawW * 0.5);

          ctx.save();
          ctx.shadowColor = 'rgba(18, 10, 4, 0.26)';
          ctx.shadowBlur = 8;
          ctx.shadowOffsetY = 3;
          ctx.drawImage(img, drawX, topY, drawW, drawH);
          ctx.restore();
        }
        return;
      }

      if (l.slot === 'bottoms') {
        const topY = Math.max(0, a.waistY - 5);
        const botY = l.isShorts
          ? Math.min(h - 1, Math.round(a.crotchY + (a.ankleY - a.crotchY) * 0.48))
          : Math.min(h - 1, Math.max(a.ankleY + 12, a.feetBottomY - 12));
        const drawH = Math.max(28, botY - topY);

        if (sideProfile) {
          const rawMask = new Uint8Array(w * h);
          for (let y = topY; y <= botY; y++) {
            const rowOff = y * w;
            const minX = a.rowMinX[y];
            const maxX = a.rowMaxX[y];
            if (minX >= 0 && maxX >= minX) {
              const pad = 4;
              const x0 = Math.max(0, minX - pad);
              const x1 = Math.min(w - 1, maxX + pad);
              for (let x = x0; x <= x1; x++) rawMask[rowOff + x] = 255;
            }
          }
          const pantsTile = l.isShorts
            ? createMirroredTile(img, 0.14, 0.46, 0.24, 0.34, 120)
            : createMirroredTile(img, 0.14, 0.2, 0.24, 0.44, 128);
          const mask = dilateMask(rawMask, w, h, 2, 1);
          const pantsLayer = buildTexturedGarmentLayer(mask, base, pantsTile, 0.8, {
            colorwayFilter: 'none',
            bodyShadeStrength: 0.28,
            edgeDarkenStrength: 0.2,
          });
          ctx.drawImage(pantsLayer, 0, 0);
          releaseCanvas(pantsLayer);
          releaseCanvas(pantsTile);
        } else {
          let legSpan = a.torsoHalfW * 2;
          const spanEndY = l.isShorts ? Math.min(h - 1, a.crotchY + 8) : botY;
          for (let y = a.waistY; y <= spanEndY && y < h; y++) {
            if (a.rowMinX[y] >= 0 && a.rowMaxX[y] > a.rowMinX[y]) {
              legSpan = Math.max(legSpan, a.rowMaxX[y] - a.rowMinX[y]);
            }
          }
          const aspectW = Math.round((img.naturalWidth / Math.max(1, img.naturalHeight)) * drawH);
          const drawW = l.isShorts
            ? Math.max(Math.round(legSpan * 1.24), Math.round(aspectW * 0.98))
            : Math.max(Math.round(legSpan * 1.18), Math.round(aspectW * 0.94));
          ctx.save();
          ctx.shadowColor = 'rgba(15, 23, 42, 0.24)';
          ctx.shadowBlur = 7;
          ctx.shadowOffsetY = 3;
          ctx.drawImage(img, Math.round(cx - drawW * 0.5), topY, drawW, drawH);
          ctx.restore();
        }
        return;
      }

      if (l.slot === 'shoes') {
        const isPairArt = img.naturalWidth > img.naturalHeight * 1.6;
        const shoeBotY = Math.min(h - 1, a.feetBottomY + 4);
        const shoeTopY = Math.max(a.crotchY + 8, a.ankleY - 6);
        const drawH = Math.max(22, shoeBotY - shoeTopY);

        if (isPairArt) {
          const halfSrcW = Math.floor(img.naturalWidth / 2);
          const singleAspect = halfSrcW / Math.max(1, img.naturalHeight);
          const drawSingle = (srcX: number, minX: number, maxX: number) => {
            if (minX < 0 || maxX <= minX) return;
            const footCx = (minX + maxX) * 0.5;
            const footW = maxX - minX;
            const targetW = Math.max(Math.round(footW * 1.4), Math.round(drawH * singleAspect * 0.92));
            const targetH = Math.max(18, Math.round(targetW / Math.max(0.5, singleAspect)));
            ctx.save();
            ctx.shadowColor = 'rgba(15, 23, 42, 0.24)';
            ctx.shadowBlur = 6;
            ctx.shadowOffsetY = 3;
            ctx.drawImage(
              img,
              srcX,
              0,
              halfSrcW,
              img.naturalHeight,
              Math.round(footCx - targetW / 2),
              Math.round(shoeBotY - targetH),
              targetW,
              targetH
            );
            ctx.restore();
          };

          const footSampleY = Math.min(
            h - 1,
            Math.max(0, Math.round(a.ankleY + (a.feetBottomY - a.ankleY) * 0.55))
          );
          if (sideProfile) {
            const minX = a.rowMinX[footSampleY];
            const maxX = a.rowMaxX[footSampleY];
            const isFacingLeft =
              effectiveAngle === 'side-left' ||
              effectiveAngle === 'three-quarter-left';
            drawSingle(
              isFacingLeft ? 0 : halfSrcW,
              minX >= 0 ? minX : cx - 28,
              maxX >= 0 ? maxX : cx + 28
            );
          } else {
            let lMin = w;
            let lMax = -1;
            let rMin = w;
            let rMax = -1;
            for (let y = a.ankleY; y <= a.feetBottomY && y < h; y++) {
              if (a.leftLegMinX[y] >= 0) {
                if (a.leftLegMinX[y] < lMin) lMin = a.leftLegMinX[y];
                if (a.leftLegMaxX[y] > lMax) lMax = a.leftLegMaxX[y];
              }
              if (a.rightLegMinX[y] >= 0) {
                if (a.rightLegMinX[y] < rMin) rMin = a.rightLegMinX[y];
                if (a.rightLegMaxX[y] > rMax) rMax = a.rightLegMaxX[y];
              }
            }
            if (lMax > lMin) drawSingle(0, lMin, lMax);
            if (rMax > rMin) drawSingle(halfSrcW, rMin, rMax);
          }
        } else {
          const drawW = Math.round(a.torsoHalfW * 2.1);
          ctx.drawImage(img, Math.round(cx - drawW * 0.5), shoeTopY, drawW, drawH);
        }
        return;
      }

      if (l.slot === 'hat') {
        const drawW = Math.round(a.headWidth * 1.28);
        const drawH = Math.round((img.naturalHeight / img.naturalWidth) * drawW);
        const fy = a.headTopY + Math.round(drawH * 0.34);
        const flipForSideRight =
          effectiveAngle === 'side-right' || effectiveAngle === 'three-quarter-right';
        ctx.save();
        ctx.translate(cx, fy);
        if (flipForSideRight) ctx.scale(-1, 1);
        ctx.rotate((-2 * Math.PI) / 180);
        ctx.shadowColor = 'rgba(15, 23, 42, 0.32)';
        ctx.shadowBlur = 9;
        ctx.shadowOffsetY = 4;
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();
        return;
      }

      if (l.slot === 'eyewear' && !sideProfile && effectiveAngle !== 'back') {
        const drawW = Math.round(a.headWidth * 0.74);
        const drawH = Math.round((img.naturalHeight / img.naturalWidth) * drawW);
        ctx.drawImage(
          img,
          Math.round(cx - drawW * 0.5),
          Math.round(a.eyeY - drawH * 0.5),
          drawW,
          drawH
        );
      }
    });
  };

  // 1. Base Model / Digital Twin (natural skin tone preserved)
  ctx.drawImage(bare?.canvas ?? base.canvas, 0, 0);

  // 1a. Shop shorts, pants and boxers, wrapped round him from this side
  let complete = true;
  const merchBottom = pickMerchBottom(itemIds, digitalTwin ? null : modelBaseId);
  const modelPicture = {
    canvas: base.canvas,
    marks: a,
    baseId: digitalTwin ? null : modelBaseId,
    angle: effectiveAngle,
    tpose: useArticulatedTPose,
    bare,
  };
  if (merchBottom) complete = await drawMerchBottom(ctx, modelPicture, merchBottom);

  const isSideProfile =
    effectiveAngle === 'side-left' ||
    effectiveAngle === 'side-right' ||
    effectiveAngle === 'three-quarter-left' ||
    effectiveAngle === 'three-quarter-right';

  // 1b. Fitted layers that sit on the body (tattoos, socks, pants, shoes)
  drawFitLayersByPhase('under');
  drawFallbackProductArtByPhase('under', isSideProfile);

  // 2. Fitted Croc Dress Loafers
  if (swatches && activeSet.has('croc-loafers')) {
    const loafers = renderLoafersLayer(base, swatches.loaferTile, colorwayFilter);
    ctx.drawImage(loafers, 0, 0);
    releaseCanvas(loafers);
  }

  // 2b. Fitted White Strap High-Tops & White AF1 Sneakers + Crew Socks
  const activeSneakerId = activeSet.has('white-af1-sneakers')
    ? 'white-af1-sneakers'
    : activeSet.has('white-hightops')
    ? 'white-hightops'
    : null;
  if (activeSneakerId) {
    const shoesImg = await getAccessoryImage(activeSneakerId);
    if (shoesImg && shoesImg.naturalWidth > 0) {
      const sockTopY = Math.max(
        a.crotchY + 8,
        Math.round(a.ankleY - (a.ankleY - a.crotchY) * 0.28)
      );
      const shoeBotY = Math.min(h - 1, a.feetBottomY + 4);
      const drawH = Math.max(24, shoeBotY - sockTopY);
      const halfSrcW = Math.floor(shoesImg.naturalWidth / 2);
      const singleAspect = halfSrcW / Math.max(1, shoesImg.naturalHeight);

      const drawSingleShoe = (
        srcX: number,
        minX: number,
        maxX: number,
        flipX = false
      ) => {
        if (minX < 0 || maxX <= minX) return;
        const footCx = (minX + maxX) * 0.5;
        const footW = maxX - minX;
        const drawW = Math.max(
          Math.round(footW * 1.48),
          Math.round(drawH * singleAspect * 1.04)
        );
        ctx.save();
        ctx.translate(footCx, sockTopY + drawH * 0.5);
        if (flipX) ctx.scale(-1, 1);
        ctx.shadowColor = 'rgba(15, 23, 42, 0.24)';
        ctx.shadowBlur = 6;
        ctx.shadowOffsetY = 3;
        ctx.drawImage(
          shoesImg,
          srcX,
          0,
          halfSrcW,
          shoesImg.naturalHeight,
          -drawW / 2,
          -drawH / 2,
          drawW,
          drawH
        );
        ctx.restore();
      };

      const footSampleY = Math.min(
        h - 1,
        Math.max(0, Math.round(a.ankleY + (a.feetBottomY - a.ankleY) * 0.55))
      );

      if (isSideProfile) {
        const minX = a.rowMinX[footSampleY];
        const maxX = a.rowMaxX[footSampleY];
        const isFacingLeft =
          effectiveAngle === 'side-left' ||
          effectiveAngle === 'three-quarter-left';
        drawSingleShoe(
          isFacingLeft ? 0 : halfSrcW,
          minX >= 0 ? minX : cx - 28,
          maxX >= 0 ? maxX : cx + 28,
          false
        );
      } else {
        let lMin = w;
        let lMax = -1;
        let rMin = w;
        let rMax = -1;
        for (let y = a.ankleY; y <= a.feetBottomY && y < h; y++) {
          if (a.leftLegMinX[y] >= 0) {
            if (a.leftLegMinX[y] < lMin) lMin = a.leftLegMinX[y];
            if (a.leftLegMaxX[y] > lMax) lMax = a.leftLegMaxX[y];
          }
          if (a.rightLegMinX[y] >= 0) {
            if (a.rightLegMinX[y] < rMin) rMin = a.rightLegMinX[y];
            if (a.rightLegMaxX[y] > rMax) rMax = a.rightLegMaxX[y];
          }
        }
        if (lMax > lMin) drawSingleShoe(0, lMin, lMax);
        if (rMax > rMin) drawSingleShoe(halfSrcW, rMin, rMax);
      }
    }
  }

  // 3. Fitted Caramel Croc Trousers
  if (swatches && activeSet.has('croc-trousers')) {
    const trousers = renderTrousersLayer(
      base,
      swatches.trouserTile,
      colorwayFilter,
      fitProfile,
      effectiveAngle
    );
    ctx.drawImage(trousers, 0, 0);
    releaseCanvas(trousers);
  }

  // 3b. Fitted Timber Plaid Shorts & Green Tartan Plaid Shorts
  const activePlaidShortsId = activeSet.has('green-plaid-shorts')
    ? 'green-plaid-shorts'
    : activeSet.has('plaid-shorts')
    ? 'plaid-shorts'
    : null;
  if (activePlaidShortsId) {
    const shortsImg = await getAccessoryImage(activePlaidShortsId);
    if (shortsImg && shortsImg.naturalWidth > 0) {
      const shortsTopY = Math.max(0, a.waistY - 5);
      const kneeY = Math.min(
        h - 1,
        Math.round(a.crotchY + (a.ankleY - a.crotchY) * 0.44)
      );
      const drawH = Math.max(24, kneeY - shortsTopY);

      if (isSideProfile) {
        const rawMask = new Uint8Array(w * h);
        for (let y = shortsTopY; y <= kneeY; y++) {
          const rowOff = y * w;
          const minX = a.rowMinX[y];
          const maxX = a.rowMaxX[y];
          if (minX >= 0 && maxX >= minX) {
            const pad = 4;
            const x0 = Math.max(0, minX - pad);
            const x1 = Math.min(w - 1, maxX + pad);
            for (let x = x0; x <= x1; x++) rawMask[rowOff + x] = 255;
          }
        }
        const plaidTile = createMirroredTile(
          shortsImg,
          0.18,
          0.42,
          0.22,
          0.28,
          120
        );
        const mask = dilateMask(rawMask, w, h, 2, 1);
        const shortsLayer = buildTexturedGarmentLayer(mask, base, plaidTile, 0.75, {
          colorwayFilter,
          bodyShadeStrength: 0.3,
          edgeDarkenStrength: 0.22,
        });
        ctx.drawImage(shortsLayer, 0, 0);
        releaseCanvas(shortsLayer);
        releaseCanvas(plaidTile);
      } else {
        let hipSpan = a.torsoHalfW * 2;
        for (let y = a.waistY; y <= a.crotchY && y < h; y++) {
          if (a.rowMinX[y] >= 0 && a.rowMaxX[y] > a.rowMinX[y]) {
            hipSpan = Math.max(hipSpan, a.rowMaxX[y] - a.rowMinX[y]);
          }
        }
        const drawW = Math.round(hipSpan * 1.24);
        ctx.save();
        if (colorwayFilter !== 'none') ctx.filter = colorwayFilter;
        ctx.shadowColor = 'rgba(18, 10, 4, 0.28)';
        ctx.shadowBlur = 7;
        ctx.shadowOffsetY = 3;
        ctx.drawImage(shortsImg, cx - drawW / 2, shortsTopY, drawW, drawH);

        // On back view, cleanly cover front white drawstrings with matching plaid swatch
        if (effectiveAngle === 'back') {
          const patchW = Math.round(drawW * 0.22);
          const patchH = Math.round(drawH * 0.42);
          const patchY = shortsTopY + Math.round(drawH * 0.08);
          ctx.drawImage(
            shortsImg,
            Math.round(shortsImg.naturalWidth * 0.14),
            Math.round(shortsImg.naturalHeight * 0.22),
            Math.round(shortsImg.naturalWidth * 0.2),
            Math.round(shortsImg.naturalHeight * 0.36),
            cx - patchW / 2,
            patchY,
            patchW,
            patchH
          );
        }
        ctx.restore();
      }
    }
  }

  // 4. Fitted Sand Silk Shirt
  if (swatches && activeSet.has('tan-silk-shirt')) {
    const shirt = renderSilkShirtLayer(
      base,
      swatches.shirtTile,
      colorwayFilter,
      fitProfile,
      effectiveAngle
    );
    ctx.drawImage(shirt, 0, 0);
    releaseCanvas(shirt);
  }

  // 4b. Fitted shirt/jersey layers (draped over bottoms & under jackets/chains)
  drawFitLayersByPhase('shirt');
  drawFallbackProductArtByPhase('shirt', isSideProfile);
  if (merchTops.length) {
    complete = (await drawMerchTops(ctx, modelPicture, merchTops)) && complete;
  }
  // For a pose his arms are cut out of the picture, so they need one without his dreads across them
  let headless: HTMLCanvasElement | null = null;
  if (bare) {
    if (useArticulatedTPose) headless = copyCanvas(out);
    drawHeadOver(ctx, bare);
  }

  // 5. Fitted Espresso Croc Blazer
  if (swatches && activeSet.has('croc-blazer')) {
    const blazer = renderCrocBlazerLayer(
      base,
      swatches.blazerTile,
      colorwayFilter,
      fitProfile,
      effectiveAngle
    );
    ctx.drawImage(blazer, 0, 0);
    releaseCanvas(blazer);
  }

  // 5b. Fitted Half-Zip Pullovers (Espresso Stripe & Heather Grey Zip Sweatshirt)
  const activeHalfZipId = activeSet.has('grey-zip-sweatshirt')
    ? 'grey-zip-sweatshirt'
    : activeSet.has('stripe-halfzip')
    ? 'stripe-halfzip'
    : null;
  if (activeHalfZipId) {
    const topAssetId =
      activeHalfZipId === 'stripe-halfzip' && a.isTPose
        ? 'stripe-halfzip-tpose'
        : activeHalfZipId;
    const topImg = await getAccessoryImage(topAssetId);
    if (topImg && topImg.naturalWidth > 0) {
      const torsoH = Math.max(40, a.waistY - a.neckY);
      const topY = Math.max(0, a.neckY - Math.round(torsoH * 0.14));
      const botY = Math.min(h - 1, a.waistY + Math.round(torsoH * 0.15));
      const drawH = Math.max(36, botY - topY);

      if (a.isTPose && !isSideProfile) {
        const spanLeft = Math.max(0, a.leftWristX - 8);
        const spanRight = Math.min(w - 1, a.rightWristX + 8);
        const drawW = Math.max(a.torsoHalfW * 3, spanRight - spanLeft);
        const drawX = Math.round((spanLeft + spanRight) * 0.5 - drawW * 0.5);

        ctx.save();
        if (colorwayFilter !== 'none') ctx.filter = colorwayFilter;
        ctx.shadowColor = 'rgba(18, 10, 4, 0.28)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
        ctx.drawImage(topImg, drawX, topY, drawW, drawH);

        if (effectiveAngle === 'back') {
          const zipPatchW = Math.max(12, Math.round(a.torsoHalfW * 0.34));
          const zipPatchH = Math.round(drawH * 0.42);
          ctx.drawImage(
            topImg,
            Math.round(topImg.naturalWidth * 0.42),
            Math.round(topImg.naturalHeight * 0.54),
            Math.round(topImg.naturalWidth * 0.14),
            Math.round(topImg.naturalHeight * 0.28),
            cx - zipPatchW / 2,
            topY + Math.round(drawH * 0.06),
            zipPatchW,
            zipPatchH
          );
        }
        ctx.restore();
      } else if (!isSideProfile) {
        // Relaxed-arms standing Front & Back: fit relaxed long-sleeve pullover across shoulders & hanging arms
        let minArmX = w;
        let maxArmX = 0;
        const scanStart = Math.max(0, a.neckY + Math.round(torsoH * 0.12));
        const scanEnd = Math.min(h - 1, a.waistY + Math.round(torsoH * 0.05));
        for (let y = scanStart; y <= scanEnd; y++) {
          if (a.rowMinX[y] >= 0 && a.rowMinX[y] < minArmX) minArmX = a.rowMinX[y];
          if (a.rowMaxX[y] >= 0 && a.rowMaxX[y] > maxArmX) maxArmX = a.rowMaxX[y];
        }
        const spanW =
          maxArmX > minArmX ? maxArmX - minArmX : Math.round(a.torsoHalfW * 2.4);
        const drawW = Math.round(spanW * 1.04);
        const relaxedBotY = Math.min(h - 1, a.waistY + Math.round(torsoH * 0.24));
        const relaxedDrawH = Math.max(40, relaxedBotY - topY);
        const drawX = Math.round(cx - drawW * 0.5);

        ctx.save();
        if (colorwayFilter !== 'none') ctx.filter = colorwayFilter;
        ctx.shadowColor = 'rgba(18, 10, 4, 0.28)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
        ctx.drawImage(topImg, drawX, topY, drawW, relaxedDrawH);

        // On back view, smoothly cover front silver zipper with matching espresso knit
        if (effectiveAngle === 'back') {
          const zipPatchW = Math.max(14, Math.round(drawW * 0.18));
          const zipPatchH = Math.round(relaxedDrawH * 0.36);
          ctx.drawImage(
            topImg,
            Math.round(topImg.naturalWidth * 0.34),
            Math.round(topImg.naturalHeight * 0.52),
            Math.round(topImg.naturalWidth * 0.24),
            Math.round(topImg.naturalHeight * 0.28),
            cx - zipPatchW / 2,
            topY + Math.round(relaxedDrawH * 0.05),
            zipPatchW,
            zipPatchH
          );
        }
        ctx.restore();
      } else {
        // Side profiles: drape espresso fleece + striped sleeve knit over side torso & arm silhouette
        const rawMask = new Uint8Array(w * h);
        const sideBotY = Math.min(h - 1, a.waistY + Math.round(torsoH * 0.2));
        for (let y = Math.max(0, a.neckY - 4); y <= sideBotY; y++) {
          const rowOff = y * w;
          const minX = a.rowMinX[y];
          const maxX = a.rowMaxX[y];
          if (minX >= 0 && maxX >= minX) {
            const x0 = Math.max(0, minX - 3);
            const x1 = Math.min(w - 1, maxX + 3);
            for (let x = x0; x <= x1; x++) {
              if (!a.hasAlphaCutout || base.alpha[rowOff + x] > 40) {
                rawMask[rowOff + x] = 255;
              }
            }
          }
        }
        const sleeveTile = createMirroredTile(
          topImg,
          0.08,
          0.42,
          0.11,
          0.26,
          110
        );
        const mask = dilateMask(rawMask, w, h, 3, 2);
        const topLayer = buildTexturedGarmentLayer(mask, base, sleeveTile, 0.78, {
          colorwayFilter,
          bodyShadeStrength: 0.34,
          edgeDarkenStrength: 0.24,
        });
        ctx.drawImage(topLayer, 0, 0);
        releaseCanvas(topLayer);
        releaseCanvas(sleeveTile);
      }
    }
  }

  const isFrontVisible =
    effectiveAngle === 'front' ||
    effectiveAngle === 'three-quarter-left' ||
    effectiveAngle === 'three-quarter-right';
  const facingShiftX =
    effectiveAngle === 'three-quarter-right'
      ? Math.round(a.torsoHalfW * 0.24)
      : effectiveAngle === 'three-quarter-left'
      ? -Math.round(a.torsoHalfW * 0.24)
      : 0;

  // 6. Fitted Custom Chains (photo cut-out pendants drawn onto the chest)
  const FITTED_CHAINS: Record<string, { widthRatio: number; topShift: number }> = {
    'iced-gold-pendant': { widthRatio: 1.24, topShift: -0.05 },
    'mrbiggs-bust-chain': { widthRatio: 1.15, topShift: -0.05 },
    'iced-jesus-piece': { widthRatio: 1.22, topShift: -0.04 },
    // No chain on this cut-out, so hang the bail lower on the chest
    'crystal-locs-medallion': { widthRatio: 0.92, topShift: 0.22 },
  };
  const activeChainId =
    Object.keys(FITTED_CHAINS).find((id) => activeSet.has(id)) ?? null;
  if (isFrontVisible && activeChainId) {
    const chainImg = await getAccessoryImage(activeChainId);
    if (chainImg && chainImg.naturalWidth > 0) {
      const widthScale = effectiveAngle === 'front' ? 1 : 0.78;
      const { widthRatio, topShift } = FITTED_CHAINS[activeChainId];
      const drawW = Math.round(
        Math.min(w * 0.28, a.torsoHalfW * widthRatio) * widthScale
      );
      const drawH = Math.round(
        (chainImg.naturalHeight / chainImg.naturalWidth) * drawW
      );
      const topY = a.neckY + Math.round(drawH * topShift);

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, a.neckY - 2, w, h - (a.neckY - 2));
      ctx.clip();
      ctx.shadowColor = 'rgba(15, 20, 32, 0.36)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 5;
      ctx.drawImage(
        chainImg,
        cx + facingShiftX - drawW / 2,
        topY,
        drawW,
        drawH
      );
      ctx.restore();
    }
  }

  // 7. Fitted Watches (Iced Chrono Watch & Gold Diamond Watch)
  const activeWatchId = activeSet.has('gold-diamond-watch')
    ? 'gold-diamond-watch'
    : activeSet.has('chrono-watch')
    ? 'chrono-watch'
    : null;
  if (
    (effectiveAngle === 'front' || effectiveAngle === 'back') &&
    activeWatchId
  ) {
    const watchImg = await getAccessoryImage(activeWatchId);
    if (watchImg && watchImg.naturalWidth > 0) {
      const drawH = Math.round(a.leftArmThickness * 1.48);
      const drawW = Math.round(
        (watchImg.naturalWidth / watchImg.naturalHeight) * drawH
      );
      const wx =
        effectiveAngle === 'back'
          ? a.rightWristX - 4
          : a.isTPose
          ? a.leftWristX + 4
          : a.leftWristX;
      const wy = a.isTPose ? a.armMidY : a.waistY + 6;
      const angleDeg = a.isTPose ? -88 : 0;

      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate((angleDeg * Math.PI) / 180);
      ctx.shadowColor = 'rgba(15, 23, 42, 0.38)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 2;
      ctx.drawImage(watchImg, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    }
  }

  // 8. Fitted Platinum Signet Ring (visible on front & back T-pose hands)
  if (
    (effectiveAngle === 'front' || effectiveAngle === 'back') &&
    activeSet.has('signet-ring')
  ) {
    const ringImg = await getAccessoryImage('signet-ring');
    if (ringImg && ringImg.naturalWidth > 0) {
      const drawW = Math.max(16, Math.round(a.rightArmThickness * 0.72));
      const drawH = Math.round(
        (ringImg.naturalHeight / ringImg.naturalWidth) * drawW
      );
      const rx =
        effectiveAngle === 'back'
          ? Math.max(drawW / 2 + 4, a.leftWristX - Math.round(w * 0.068))
          : a.isTPose
          ? Math.min(w - drawW / 2 - 4, a.rightWristX + Math.round(w * 0.068))
          : a.rightWristX;
      const ry = a.isTPose ? a.armMidY + 1 : a.waistY + 18;

      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.35)';
      ctx.shadowBlur = 5;
      ctx.shadowOffsetY = 2;
      ctx.drawImage(ringImg, rx - drawW / 2, ry - drawH / 2, drawW, drawH);
      ctx.restore();
    }
  }

  // 9. Fitted Obsidian Wayfarers & Amber Wrap Shades (front & 3/4 views only)
  const activeShadesId = activeSet.has('amber-wrap-shades')
    ? 'amber-wrap-shades'
    : activeSet.has('wayfarer-shades')
    ? 'wayfarer-shades'
    : null;
  if (isFrontVisible && activeShadesId) {
    const shadesImg = await getAccessoryImage(activeShadesId);
    if (shadesImg && shadesImg.naturalWidth > 0) {
      const widthScale = effectiveAngle === 'front' ? 0.74 : 0.52;
      const drawW = Math.round(a.headWidth * widthScale);
      const drawH = Math.round(
        (shadesImg.naturalHeight / shadesImg.naturalWidth) * drawW
      );
      const eyeShiftX =
        effectiveAngle === 'three-quarter-right'
          ? Math.round(a.headWidth * 0.22)
          : effectiveAngle === 'three-quarter-left'
          ? -Math.round(a.headWidth * 0.22)
          : 0;
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.42)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 3;
      ctx.drawImage(
        shadesImg,
        cx + eyeShiftX - drawW / 2,
        a.eyeY - drawH / 2,
        drawW,
        drawH
      );
      ctx.restore();
    }
  }

  // 10. Fitted Headwear (Brown Croc Fedora & Navy NY Cap)
  const activeHatId = activeSet.has('navy-ny-cap')
    ? 'navy-ny-cap'
    : activeSet.has('croc-fedora')
    ? 'croc-fedora'
    : null;
  if (activeHatId) {
    const hatImg = await getAccessoryImage(activeHatId);
    if (hatImg && hatImg.naturalWidth > 0) {
      const isCap = activeHatId === 'navy-ny-cap';
      const drawW = Math.round(a.headWidth * (isCap ? 1.24 : 1.38));
      const drawH = Math.round(
        (hatImg.naturalHeight / hatImg.naturalWidth) * drawW
      );
      const fy = a.headTopY + Math.round(drawH * (isCap ? 0.34 : 0.36));

      ctx.save();
      const brimShadowY = a.headTopY + Math.round(drawH * 0.56);
      const brimOuterR = Math.max(6, a.headWidth * 0.55);
      const brimShadow = ctx.createRadialGradient(
        cx,
        brimShadowY,
        4,
        cx,
        brimShadowY,
        brimOuterR
      );
      brimShadow.addColorStop(0, 'rgba(18, 10, 4, 0.34)');
      brimShadow.addColorStop(1, 'rgba(18, 10, 4, 0)');
      ctx.fillStyle = brimShadow;
      ctx.beginPath();
      ctx.ellipse(
        cx,
        brimShadowY,
        Math.max(4, a.headWidth * 0.48),
        10,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(cx, fy);
      ctx.rotate(((isCap ? -2 : -3) * Math.PI) / 180);
      if (!isCap && colorwayFilter !== 'none') {
        ctx.filter = colorwayFilter;
      }
      ctx.shadowColor = 'rgba(15, 23, 42, 0.34)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 5;
      ctx.drawImage(hatImg, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    }
  }

  // Final: fitted layers that go over everything (jackets, belts, chains, glasses, hats)
  drawFitLayersByPhase('over');
  drawFallbackProductArtByPhase('over', isSideProfile);

  const parts = headless && bare ? splitHead(out, headless, bare) : null;
  releaseCanvas(headless);
  if (bare) {
    releaseBareModel(bare);
    if (base !== ownBase) releaseCanvas(base.canvas);
  }
  return { canvas: out, anatomy: a, complete, parts };
}

function buildTryOnCacheKey(
  equippedItems: EquippedItem[],
  colorwayId: SuitColorwayId,
  digitalTwin: DigitalTwinConfig | null | undefined,
  angle: ModelAngle,
  poseId: ModelPoseId,
  modelBaseId: AvatarModelBaseId
): { cacheKey: string; effectiveAngle: ModelAngle; pose: ReturnType<typeof getPoseById> } {
  const pose = getPoseById(poseId);
  const effectiveAngle: ModelAngle = digitalTwin
    ? 'front'
    : pose.id !== 'default' && pose.sourceAngle
    ? pose.sourceAngle
    : angle;
  const itemIds = equippedItems.map((e) => e.itemId);
  const fitProfile: TwinFitProfile = digitalTwin?.fitProfile ?? 'athletic';
  const twinKey = digitalTwin
    ? `${digitalTwin.id}:${digitalTwin.removeBg ? 'cut' : 'full'}:${fitProfile}:${pose.id}`
    : `mrbiggs:${modelBaseId}:${effectiveAngle}:${pose.id}`;
  const cacheKey = `${twinKey}::${colorwayId}::${[...itemIds].sort().join(',')}`;
  return { cacheKey, effectiveAngle, pose };
}

/**
 * Synchronous cache lookup so previously rendered outfits and colorways paint
 * onto the stage canvas on the very same frame with zero async latency.
 */
export function getCachedVirtualTryOnCanvas(
  equippedItems: EquippedItem[],
  colorwayId: SuitColorwayId,
  digitalTwin?: DigitalTwinConfig | null,
  angle: ModelAngle = 'front',
  poseId: ModelPoseId = 'default',
  modelBaseId: AvatarModelBaseId = 'base-1'
): HTMLCanvasElement | null {
  const { cacheKey } = buildTryOnCacheKey(
    equippedItems,
    colorwayId,
    digitalTwin,
    angle,
    poseId,
    modelBaseId
  );
  return tryOnResultCache.get(cacheKey) ?? null;
}

/**
 * Generates a unified transparent Virtual Try-On canvas on either the shirtless
 * Mrbiggs717o base model OR the user's custom uploaded Digital Twin.
 */
export async function renderVirtualTryOnCanvas(
  equippedItems: EquippedItem[],
  colorwayId: SuitColorwayId,
  digitalTwin?: DigitalTwinConfig | null,
  angle: ModelAngle = 'front',
  poseId: ModelPoseId = 'default',
  modelBaseId: AvatarModelBaseId = 'base-1'
): Promise<HTMLCanvasElement | null> {
  const { cacheKey, effectiveAngle, pose } = buildTryOnCacheKey(
    equippedItems,
    colorwayId,
    digitalTwin,
    angle,
    poseId,
    modelBaseId
  );
  const cached = tryOnResultCache.get(cacheKey);
  if (cached) return cached;

  const existingInFlight = inFlightTryOnMap.get(cacheKey);
  if (existingInFlight) return existingInFlight;

  const task = (async (): Promise<HTMLCanvasElement | null> => {
    const useArticulatedTPose = Boolean(
      !digitalTwin && pose.id !== 'default' && pose.rig
    );
    const synthesized = await synthesizeDressedTryOnCanvas(
      equippedItems,
      colorwayId,
      digitalTwin,
      effectiveAngle,
      useArticulatedTPose,
      modelBaseId
    );
    if (!synthesized) return null;

    const { canvas: out, anatomy: a, complete, parts } = synthesized;
    const finalCanvas =
      pose.id !== 'default' || (!digitalTwin && a.isTPose)
        ? composePosedTryOnCanvas(out, a, pose, parts)
        : out;
    releaseCanvas(parts?.body);
    releaseCanvas(parts?.head);
    if (finalCanvas !== out) {
      releaseCanvas(out);
    }

    // A piece that couldn't load gets another go next time
    if (!complete) return finalCanvas;

    const maxCacheSize = isMobileOrLowMemDevice() ? 10 : 28;
    while (tryOnResultCache.size >= maxCacheSize) {
      const firstKey = tryOnResultCache.keys().next().value;
      if (!firstKey) break;
      const evicted = tryOnResultCache.get(firstKey);
      tryOnResultCache.delete(firstKey);
      releaseCanvas(evicted);
    }
    tryOnResultCache.set(cacheKey, finalCanvas);
    return finalCanvas;
  })().finally(() => {
    inFlightTryOnMap.delete(cacheKey);
  });

  inFlightTryOnMap.set(cacheKey, task);
  return task;
}
