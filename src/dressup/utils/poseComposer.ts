import { ModelPoseOption, PoseRigSpec } from '../data/poses';
import type { BodyAnatomy } from './virtualTryOnEngine';

const DEG = Math.PI / 180;

/**
 * Extracts a rectangular region from `src` and applies a custom alpha-mask function
 * so joints have smooth circular capsule caps that rotate without seam cracks.
 */
function extractMaskedSegment(
  src: HTMLCanvasElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  maskFn?: (localX: number, localY: number) => number
): { canvas: HTMLCanvasElement; offsetX: number; offsetY: number } {
  const x0 = Math.max(0, Math.floor(sx));
  const y0 = Math.max(0, Math.floor(sy));
  const x1 = Math.min(src.width, Math.ceil(sx + sw));
  const y1 = Math.min(src.height, Math.ceil(sy + sh));
  const cw = Math.max(2, x1 - x0);
  const ch = Math.max(2, y1 - y0);

  const seg = document.createElement('canvas');
  seg.width = cw;
  seg.height = ch;
  const ctx = seg.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { canvas: seg, offsetX: x0, offsetY: y0 };

  ctx.drawImage(src, x0, y0, cw, ch, 0, 0, cw, ch);

  if (maskFn) {
    const img = ctx.getImageData(0, 0, cw, ch);
    const d = img.data;
    for (let y = 0; y < ch; y++) {
      const row = y * cw;
      for (let x = 0; x < cw; x++) {
        const o = (row + x) * 4;
        if (d[o + 3] === 0) continue;
        const factor = maskFn(x + x0, y + y0);
        if (factor <= 0) {
          d[o + 3] = 0;
        } else if (factor < 1) {
          d[o + 3] = Math.round(d[o + 3] * factor);
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  return { canvas: seg, offsetX: x0, offsetY: y0 };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Computes signed distance to a horizontal line segment (ax..bx at y=cy) and
 * returns a feathered capsule mask weight in [0..1].
 */
function horizontalCapsuleWeight(
  px: number,
  py: number,
  ax: number,
  bx: number,
  cy: number,
  radius: number,
  feather = 7
): number {
  const minX = Math.min(ax, bx);
  const maxX = Math.max(ax, bx);
  const clampedX = Math.max(minX, Math.min(maxX, px));
  const dx = px - clampedX;
  const dy = py - cy;
  const dist = Math.hypot(dx, dy);
  return 1 - smoothstep(radius - feather, radius + feather * 0.4, dist);
}

/**
 * Draws an extracted segment rotated around a world pivot `(pivotX, pivotY)`
 * placed at `(destX, destY)` on the destination canvas.
 */
function drawPivotedSegment(
  ctx: CanvasRenderingContext2D,
  seg: { canvas: HTMLCanvasElement; offsetX: number; offsetY: number },
  pivotX: number,
  pivotY: number,
  destX: number,
  destY: number,
  angleRad: number,
  shadow?: { blur: number; offsetY: number; color: string }
) {
  ctx.save();
  if (shadow) {
    ctx.shadowColor = shadow.color;
    ctx.shadowBlur = shadow.blur;
    ctx.shadowOffsetY = shadow.offsetY;
  }
  ctx.translate(destX, destY);
  ctx.rotate(angleRad);
  ctx.drawImage(seg.canvas, seg.offsetX - pivotX, seg.offsetY - pivotY);
  ctx.restore();
}

function rotatePoint(
  px: number,
  py: number,
  ox: number,
  oy: number,
  rad: number
): [number, number] {
  const dx = px - ox;
  const dy = py - oy;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [ox + dx * c - dy * s, oy + dx * s + dy * c];
}

/**
 * Auto-trims transparent padding around the composed posed figure while preserving
 * a clean vertical scale and anchoring the feet cleanly near the bottom edge.
 */
function trimAndGroundCanvas(
  canvas: HTMLCanvasElement,
  targetHeight: number
): HTMLCanvasElement {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;
  const data = ctx.getImageData(0, 0, w, h).data;

  let minX = w;
  let maxX = -1;
  let minY = h;
  let maxY = -1;

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (data[(row + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) return canvas;

  const padX = 4;
  const padTop = 0;
  const padBottom = 0;
  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;

  const outH = targetHeight;
  const scale = (outH - padTop - padBottom) / Math.max(1, cropH);
  const drawW = Math.round(cropW * scale);
  const drawH = Math.round(cropH * scale);
  const outW = Math.max(drawW + padX * 2, Math.round(outH * 0.36));

  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  const outCtx = out.getContext('2d');
  if (!outCtx) return canvas;

  const dx = Math.round((outW - drawW) * 0.5);
  const dy = outH - padBottom - drawH;
  outCtx.drawImage(canvas, minX, minY, cropW, cropH, dx, dy, drawW, drawH);
  return out;
}

interface ExtractedSegment {
  canvas: HTMLCanvasElement;
  offsetX: number;
  offsetY: number;
}

/** For a picture where his dreads hang over his shoulders, so they don't turn with his arms */
export interface PoseParts {
  /** Everything but his head and dreads */
  body: HTMLCanvasElement;
  /** Just his head and dreads */
  head: HTMLCanvasElement;
}

export interface ArticulatedTPoseRig {
  /** His head and dreads, to go over his shoulders */
  hair: HTMLCanvasElement | null;
  sourceWidth: number;
  sourceHeight: number;
  cx: number;
  hipPivotY: number;
  neckSplitY: number;
  shoulderY: number;
  leftShoulderX: number;
  rightShoulderX: number;
  leftElbowX: number;
  rightElbowX: number;
  leftHipX: number;
  rightHipX: number;
  kneeY: number;
  legSplitY: number;
  feetBottomY: number;
  headTopY: number;
  stageW: number;
  stageH: number;
  ox: number;
  oy: number;
  headSeg: ExtractedSegment;
  torsoSeg: ExtractedSegment;
  torsoFullLegsSeg: ExtractedSegment;
  leftUpperSeg: ExtractedSegment;
  leftForearmSeg: ExtractedSegment;
  rightUpperSeg: ExtractedSegment;
  rightForearmSeg: ExtractedSegment;
  leftThighSeg: ExtractedSegment;
  leftShinSeg: ExtractedSegment;
  rightThighSeg: ExtractedSegment;
  rightShinSeg: ExtractedSegment;
}

/**
 * Extracts all articulated skeletal limb segments ONCE from a dressed T-pose
 * Virtual Try-On canvas so both static poses and 60fps T-pose motion render
 * cleanly with zero per-frame pixel masking overhead.
 */
export function createArticulatedTPoseRig(
  whole: HTMLCanvasElement,
  a: BodyAnatomy,
  parts?: PoseParts | null
): ArticulatedTPoseRig {
  const dressed = parts?.body ?? whole;
  const w = dressed.width;
  const h = dressed.height;
  const cx = a.cx;

  const pitY = Math.min(h - 1, a.armBottomY + 14);
  const pitLeftX =
    a.rowMinX[pitY] >= 0 ? a.rowMinX[pitY] : Math.round(cx - a.torsoHalfW * 1.12);
  const pitRightX =
    a.rowMaxX[pitY] >= 0 ? a.rowMaxX[pitY] : Math.round(cx + a.torsoHalfW * 1.12);

  const armBandH = Math.max(28, a.armBottomY - a.armTopY);
  const armR = Math.max(18, armBandH * 0.62);
  const shoulderY = a.armTopY + armBandH * 0.48;

  const leftShoulderX = pitLeftX - armR * 0.12;
  const rightShoulderX = pitRightX + armR * 0.12;

  const leftElbowX = leftShoulderX + (a.leftWristX - leftShoulderX) * 0.49;
  const rightElbowX = rightShoulderX + (a.rightWristX - rightShoulderX) * 0.49;

  const hipPivotY = a.waistY + Math.round((a.crotchY - a.waistY) * 0.42);
  const leftHipX = cx - Math.round(a.torsoHalfW * 0.48);
  const rightHipX = cx + Math.round(a.torsoHalfW * 0.48);
  const kneeY = Math.round(a.crotchY + (a.ankleY - a.crotchY) * 0.46);
  const legSplitY = a.crotchY + 4;
  const neckSplitY = a.neckY + 4;

  const headSeg = extractMaskedSegment(
    dressed,
    cx - a.headWidth * 1.15,
    0,
    a.headWidth * 2.3,
    neckSplitY + 16,
    (x, y) => {
      const above = 1 - smoothstep(neckSplitY - 5, neckSplitY + 10, y);
      // With his dreads on a picture of their own this is only his neck, not the tops of his shoulders
      if (!parts || y < a.mouthY) return above;
      return above * (1 - smoothstep(a.headWidth * 0.3, a.headWidth * 0.36, Math.abs(x - cx)));
    }
  );

  const buildTorsoSeg = (splitLegs: boolean) => {
    const torsoBottom = splitLegs ? legSplitY + 14 : h;
    return extractMaskedSegment(
      dressed,
      Math.max(0, leftShoulderX - armR * 0.75),
      Math.max(0, neckSplitY - 12),
      rightShoulderX - leftShoulderX + armR * 1.5,
      torsoBottom - Math.max(0, neckSplitY - 12),
      (x, y) => {
        let weight = smoothstep(neckSplitY - 8, neckSplitY + 7, y);
        if (splitLegs) {
          weight *= 1 - smoothstep(legSplitY - 10, legSplitY + 8, y);
        }
        // From the shoulders up too, or puffy sleeves leave a corner behind when the arm comes down
        if (y <= a.armBottomY + 22) {
          if (x < leftShoulderX + armR * 0.2) {
            weight *= smoothstep(leftShoulderX - armR * 0.35, leftShoulderX + armR * 0.18, x);
          }
          if (x > rightShoulderX - armR * 0.2) {
            weight *= 1 - smoothstep(rightShoulderX - armR * 0.18, rightShoulderX + armR * 0.35, x);
          }
        }
        return weight;
      }
    );
  };

  const torsoSeg = buildTorsoSeg(true);
  const torsoFullLegsSeg = buildTorsoSeg(false);

  const leftUpperSeg = extractMaskedSegment(
    dressed,
    leftElbowX - armR * 1.1,
    a.armTopY - 18,
    leftShoulderX - leftElbowX + armR * 2.2,
    armBandH + 36,
    (x, y) =>
      horizontalCapsuleWeight(
        x,
        y,
        leftElbowX,
        leftShoulderX + armR * 0.15,
        shoulderY,
        armR * 1.12,
        7
      )
  );

  const leftForearmSeg = extractMaskedSegment(
    dressed,
    0,
    a.armTopY - 20,
    leftElbowX + armR * 1.1,
    armBandH + 40,
    (x, y) => {
      if (x <= leftElbowX) return 1;
      const d = Math.hypot(x - leftElbowX, y - shoulderY);
      return 1 - smoothstep(armR * 0.65, armR * 1.05, d);
    }
  );

  const rightUpperSeg = extractMaskedSegment(
    dressed,
    rightShoulderX - armR * 1.1,
    a.armTopY - 18,
    rightElbowX - rightShoulderX + armR * 2.2,
    armBandH + 36,
    (x, y) =>
      horizontalCapsuleWeight(
        x,
        y,
        rightShoulderX - armR * 0.15,
        rightElbowX,
        shoulderY,
        armR * 1.12,
        7
      )
  );

  const rightForearmSeg = extractMaskedSegment(
    dressed,
    rightElbowX - armR * 1.1,
    a.armTopY - 20,
    w - (rightElbowX - armR * 1.1),
    armBandH + 40,
    (x, y) => {
      if (x >= rightElbowX) return 1;
      const d = Math.hypot(x - rightElbowX, y - shoulderY);
      return 1 - smoothstep(armR * 0.65, armR * 1.05, d);
    }
  );

  const legPadW = Math.round(a.torsoHalfW * 1.35);
  const leftThighSeg = extractMaskedSegment(
    dressed,
    Math.max(0, cx - legPadW - 14),
    legSplitY - 18,
    legPadW + 18,
    kneeY - (legSplitY - 18) + 20,
    (x, y) => {
      const sideW = 1 - smoothstep(cx - 2, cx + 6, x);
      const topW = smoothstep(legSplitY - 14, legSplitY + 4, y);
      const botW = 1 - smoothstep(kneeY - 4, kneeY + 14, y);
      return sideW * topW * botW;
    }
  );

  const leftShinSeg = extractMaskedSegment(
    dressed,
    Math.max(0, cx - legPadW - 14),
    kneeY - 16,
    legPadW + 18,
    h - (kneeY - 16),
    (x, y) => {
      const sideW = 1 - smoothstep(cx - 2, cx + 6, x);
      const topW = smoothstep(kneeY - 14, kneeY + 4, y);
      return sideW * topW;
    }
  );

  const rightThighSeg = extractMaskedSegment(
    dressed,
    Math.max(0, cx - 4),
    legSplitY - 18,
    legPadW + 18,
    kneeY - (legSplitY - 18) + 20,
    (x, y) => {
      const sideW = smoothstep(cx - 6, cx + 2, x);
      const topW = smoothstep(legSplitY - 14, legSplitY + 4, y);
      const botW = 1 - smoothstep(kneeY - 4, kneeY + 14, y);
      return sideW * topW * botW;
    }
  );

  const rightShinSeg = extractMaskedSegment(
    dressed,
    Math.max(0, cx - 4),
    kneeY - 16,
    legPadW + 18,
    h - (kneeY - 16),
    (x, y) => {
      const sideW = smoothstep(cx - 6, cx + 2, x);
      const topW = smoothstep(kneeY - 14, kneeY + 4, y);
      return sideW * topW;
    }
  );

  const stageW = Math.max(w, h) + 180;
  const stageH = h + 140;
  const ox = Math.round((stageW - w) * 0.5);
  const oy = 70;

  return {
    hair: parts?.head ?? null,
    sourceWidth: w,
    sourceHeight: h,
    cx,
    hipPivotY,
    neckSplitY,
    shoulderY,
    leftShoulderX,
    rightShoulderX,
    leftElbowX,
    rightElbowX,
    leftHipX,
    rightHipX,
    kneeY,
    legSplitY,
    feetBottomY: a.feetBottomY,
    headTopY: a.headTopY,
    stageW,
    stageH,
    ox,
    oy,
    headSeg,
    torsoSeg,
    torsoFullLegsSeg,
    leftUpperSeg,
    leftForearmSeg,
    rightUpperSeg,
    rightForearmSeg,
    leftThighSeg,
    leftShinSeg,
    rightThighSeg,
    rightShinSeg,
  };
}

/**
 * Releases offscreen segment canvases held by an ArticulatedTPoseRig.
 */
export function releaseArticulatedTPoseRig(rigData: ArticulatedTPoseRig | null | undefined) {
  if (!rigData) return;
  const segs = [
    rigData.headSeg,
    rigData.torsoSeg,
    rigData.torsoFullLegsSeg,
    rigData.leftUpperSeg,
    rigData.leftForearmSeg,
    rigData.rightUpperSeg,
    rigData.rightForearmSeg,
    rigData.leftThighSeg,
    rigData.leftShinSeg,
    rigData.rightThighSeg,
    rigData.rightShinSeg,
  ];
  for (const s of segs) {
    s.canvas.width = 0;
    s.canvas.height = 0;
  }
}

/**
 * Draws an articulated T-pose rig into the provided 2D canvas context at the
 * specified joint angles. Used for both single-frame poses and 60fps live T-pose motion.
 */
function compositeRigToContext(
  ctx: CanvasRenderingContext2D,
  rigData: ArticulatedTPoseRig,
  rig: PoseRigSpec,
  ox: number,
  oy: number
) {
  const {
    cx,
    hipPivotY,
    neckSplitY,
    shoulderY,
    leftShoulderX,
    rightShoulderX,
    leftElbowX,
    rightElbowX,
    leftHipX,
    rightHipX,
    kneeY,
    legSplitY,
    hair,
    headSeg,
    torsoSeg,
    torsoFullLegsSeg,
    leftUpperSeg,
    leftForearmSeg,
    rightUpperSeg,
    rightForearmSeg,
    leftThighSeg,
    leftShinSeg,
    rightThighSeg,
    rightShinSeg,
  } = rigData;

  const hasLegPose =
    Math.abs(rig.leftHipDeg) > 0.2 ||
    Math.abs(rig.rightHipDeg) > 0.2 ||
    Math.abs(rig.leftKneeDeg) > 0.2 ||
    Math.abs(rig.rightKneeDeg) > 0.2;

  const torsoRad = rig.torsoLeanDeg * DEG;
  const headRad = torsoRad + rig.headTiltDeg * DEG;
  const hipOriginX = cx + ox;
  const hipOriginY = hipPivotY + oy;

  if (hasLegPose) {
    const lHipRad = rig.leftHipDeg * DEG;
    const lShinRad = lHipRad + rig.leftKneeDeg * DEG;
    const [lkx, lky] = rotatePoint(leftHipX, kneeY, leftHipX, legSplitY, lHipRad);

    drawPivotedSegment(
      ctx,
      leftThighSeg,
      leftHipX,
      legSplitY,
      leftHipX + ox,
      legSplitY + oy,
      lHipRad
    );
    drawPivotedSegment(
      ctx,
      leftShinSeg,
      leftHipX,
      kneeY,
      lkx + ox,
      lky + oy,
      lShinRad
    );

    const rHipRad = rig.rightHipDeg * DEG;
    const rShinRad = rHipRad + rig.rightKneeDeg * DEG;
    const [rkx, rky] = rotatePoint(rightHipX, kneeY, rightHipX, legSplitY, rHipRad);

    drawPivotedSegment(
      ctx,
      rightThighSeg,
      rightHipX,
      legSplitY,
      rightHipX + ox,
      legSplitY + oy,
      rHipRad
    );
    drawPivotedSegment(
      ctx,
      rightShinSeg,
      rightHipX,
      kneeY,
      rkx + ox,
      rky + oy,
      rShinRad
    );
  }

  drawPivotedSegment(
    ctx,
    hasLegPose ? torsoSeg : torsoFullLegsSeg,
    cx,
    hipPivotY,
    hipOriginX,
    hipOriginY,
    torsoRad
  );

  const [neckWorldX, neckWorldY] = rotatePoint(
    cx,
    neckSplitY,
    cx,
    hipPivotY,
    torsoRad
  );
  drawPivotedSegment(
    ctx,
    headSeg,
    cx,
    neckSplitY,
    neckWorldX + ox,
    neckWorldY + oy,
    headRad
  );

  const [lsx, lsy] = rotatePoint(
    leftShoulderX,
    shoulderY,
    cx,
    hipPivotY,
    torsoRad
  );
  const lUpperRad = torsoRad + rig.leftShoulderDeg * DEG;
  const lForearmRad = lUpperRad + rig.leftElbowDeg * DEG;
  const [lex, ley] = rotatePoint(
    leftElbowX,
    shoulderY,
    leftShoulderX,
    shoulderY,
    lUpperRad
  );
  const leftElbowWorldX = lsx + (lex - leftShoulderX);
  const leftElbowWorldY = lsy + (ley - shoulderY);

  const [rsx, rsy] = rotatePoint(
    rightShoulderX,
    shoulderY,
    cx,
    hipPivotY,
    torsoRad
  );
  const rUpperRad = torsoRad + rig.rightShoulderDeg * DEG;
  const rForearmRad = rUpperRad + rig.rightElbowDeg * DEG;
  const [rex, rey] = rotatePoint(
    rightElbowX,
    shoulderY,
    rightShoulderX,
    shoulderY,
    rUpperRad
  );
  const rightElbowWorldX = rsx + (rex - rightShoulderX);
  const rightElbowWorldY = rsy + (rey - shoulderY);

  drawPivotedSegment(
    ctx,
    leftUpperSeg,
    leftShoulderX,
    shoulderY,
    lsx + ox,
    lsy + oy,
    lUpperRad
  );
  drawPivotedSegment(
    ctx,
    rightUpperSeg,
    rightShoulderX,
    shoulderY,
    rsx + ox,
    rsy + oy,
    rUpperRad
  );
  if (hair) {
    drawPivotedSegment(
      ctx,
      { canvas: hair, offsetX: 0, offsetY: 0 },
      cx,
      neckSplitY,
      neckWorldX + ox,
      neckWorldY + oy,
      headRad
    );
  }

  const leftShadow =
    Math.abs(rig.leftElbowDeg) > 40
      ? { blur: 9, offsetY: 4, color: 'rgba(15, 23, 42, 0.25)' }
      : undefined;
  const rightShadow =
    Math.abs(rig.rightElbowDeg) > 40
      ? { blur: 9, offsetY: 4, color: 'rgba(15, 23, 42, 0.25)' }
      : undefined;

  const drawLeftForearm = () =>
    drawPivotedSegment(
      ctx,
      leftForearmSeg,
      leftElbowX,
      shoulderY,
      leftElbowWorldX + ox,
      leftElbowWorldY + oy,
      lForearmRad,
      leftShadow
    );

  const drawRightForearm = () =>
    drawPivotedSegment(
      ctx,
      rightForearmSeg,
      rightElbowX,
      shoulderY,
      rightElbowWorldX + ox,
      rightElbowWorldY + oy,
      rForearmRad,
      rightShadow
    );

  if (rig.topForearm === 'left') {
    drawRightForearm();
    drawLeftForearm();
  } else {
    drawLeftForearm();
    drawRightForearm();
  }
}

/**
 * Applies full 2D skeletal limb articulation on a dressed T-pose Virtual Try-On
 * canvas, seamlessly carrying sleeves, blazer, shirt, watch, ring, chain, trousers,
 * loafers, shades, and hat into static Y2K editorial poses.
 */
function renderArticulatedTPose(
  dressed: HTMLCanvasElement,
  a: BodyAnatomy,
  rig: PoseRigSpec,
  parts?: PoseParts | null
): HTMLCanvasElement {
  const rigData = createArticulatedTPoseRig(dressed, a, parts);
  const stage = document.createElement('canvas');
  stage.width = rigData.stageW;
  stage.height = rigData.stageH;
  const ctx = stage.getContext('2d');
  if (!ctx) {
    releaseArticulatedTPoseRig(rigData);
    return dressed;
  }

  compositeRigToContext(ctx, rigData, rig, rigData.ox, rigData.oy);
  releaseArticulatedTPoseRig(rigData);
  return trimAndGroundCanvas(stage, dressed.height);
}

/**
 * Applies a subtle static editorial framing stance to 3/4, back, or Digital Twin
 * dressed canvases so every pose in the Pose Library works cleanly.
 */
function renderEditorialTilt(
  dressed: HTMLCanvasElement,
  tiltDeg: number
): HTMLCanvasElement {
  if (Math.abs(tiltDeg) < 0.2) return dressed;
  const w = dressed.width;
  const h = dressed.height;
  const pad = 64;
  const stage = document.createElement('canvas');
  stage.width = w + pad * 2;
  stage.height = h + pad * 2;
  const ctx = stage.getContext('2d');
  if (!ctx) return dressed;

  const pivotX = stage.width * 0.5;
  const pivotY = stage.height - pad;
  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(tiltDeg * DEG);
  ctx.drawImage(dressed, -w * 0.5, -h);
  ctx.restore();

  return trimAndGroundCanvas(stage, h);
}

/**
 * Natural relaxed standing rig that lowers wide T-pose arms smoothly to the
 * model's sides so T-pose base models (like Base #2) stand at full portrait
 * height on Front & Back instead of shrinking down to fit their outstretched arms.
 */
export const RELAXED_STANDING_RIG: PoseRigSpec = {
  torsoLeanDeg: 0,
  headTiltDeg: 0,
  leftShoulderDeg: -77,
  leftElbowDeg: -5,
  rightShoulderDeg: 77,
  rightElbowDeg: 5,
  leftHipDeg: 0,
  leftKneeDeg: 0,
  rightHipDeg: 0,
  rightKneeDeg: 0,
};

/**
 * Transforms an already-dressed Virtual Try-On canvas into the chosen static Y2K
 * model pose while preserving 100% of the equipped outfit and accessories.
 */
export function composePosedTryOnCanvas(
  dressed: HTMLCanvasElement,
  anatomy: BodyAnatomy,
  pose: ModelPoseOption,
  parts?: PoseParts | null
): HTMLCanvasElement {
  if (pose.id === 'default') {
    return anatomy.isTPose
      ? renderArticulatedTPose(dressed, anatomy, RELAXED_STANDING_RIG, parts)
      : dressed;
  }

  if (anatomy.isTPose && pose.rig) {
    return renderArticulatedTPose(dressed, anatomy, pose.rig, parts);
  }

  const base = anatomy.isTPose
    ? renderArticulatedTPose(dressed, anatomy, RELAXED_STANDING_RIG, parts)
    : dressed;
  const tilted = renderEditorialTilt(base, pose.editorialTiltDeg ?? 0);
  if (base !== dressed && tilted !== base) {
    base.width = 0;
    base.height = 0;
  }
  return tilted;
}
