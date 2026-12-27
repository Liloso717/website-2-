/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { EquippedItem } from '../types/wardrobe';
import { getItemById } from '../data/wardrobe';
import { getMerchProxyPhotoUrl, isOfficialMerchItem } from '../data/productArt';
import { isFlatLayPiece } from './flatLayExtractor';
import { getMerchCutout } from './merchCutouts';
import { ANKLE_HEIGHT, getMerchViews, WAIST_HEIGHT, type MerchViewAngle, type MerchViews } from './merchViews';
import { releaseCanvas } from './mobilePerf';
import { fitBody, wholeModel, type BareModel } from './bareModel';
import type { AvatarModelBaseId, ModelAngle } from './modelBaseExtractor';

/**
 * Puts shop shorts, pants and boxers on the flat model pictures (#1 to #5), wrapped round him from every side.
 */

type Point = [x: number, y: number];

/** Where a pair sits on one picture. Everything is measured on a picture 480 tall. */
interface Seat {
  /** Middle of his hips, and the top of the waistband */
  x: number;
  waist: number;
  /** Pixels per metre, across and down */
  across: number;
  down: number;
  /** Where long pants end */
  ankle: number;
  /** What he's wearing up top: its lower edge from left to right, which covers the waistband */
  hem?: Point[];
  /** Hands and arms hanging in front */
  hands?: Point[][];
}

type View = 'front' | 'side' | 'back' | 'tpose';
/** The cut-out pictures of him are 760 tall */
const K = 480 / 760;

const BASE1_SIDE_ARM: Point[] = [
  [30, 170], [36, 183], [40, 200], [45, 212], [50, 222], [51.5, 229], [50.5, 237], [50.5, 247], [52, 258], [53, 267], [55, 272.5],
  [58, 272], [59.5, 267], [61, 276], [63, 279.5], [65.5, 278], [67, 272], [68.5, 280], [71, 282], [74, 280], [75, 270], [76.5, 277],
  [79, 279], [81.5, 277], [81, 262], [85, 260], [86, 256], [83.5, 246], [80, 238], [75.5, 229], [71, 221], [67, 209], [65, 197], [64, 170],
];
const BASE3_SIDE_HAND: Point[] = [
  [42, 220], [43, 240], [43.5, 251], [45, 263], [46, 274], [48, 280.5], [50.5, 280], [51.5, 274], [53, 283], [56, 285.5], [58.5, 283],
  [60, 286], [63, 288], [65.5, 285], [67, 279], [68.5, 285.5], [71, 283.5], [72.5, 271], [74, 267.5], [76.5, 267], [76, 260], [73.5, 251],
  [71, 243], [67.5, 234], [66, 220],
];
const BASE4_SIDE_HANDS: Point[][] = [
  [[49, 240], [50, 256], [52, 264], [55, 272], [58, 279], [62, 280], [66, 278], [71, 280], [76, 277], [77.5, 266], [80, 258], [80, 240]],
  [[81, 180], [116, 180], [116, 272], [88, 270], [82, 262]],
];
/** The big chain hangs lower than his sweater */
const chainHem = (x: number): Point[] => [
  [0, 229], [x - 46, 229], [x - 42, 231], [x - 41, 240], [x - 46.5, 257], [x - 45, 267], [x - 35, 270.5], [x - 25, 274.5], [x - 12, 277],
  [x + 2, 277.5], [x + 15, 275.5], [x + 28, 272], [x + 34, 268], [x + 39, 262], [x + 44, 252], [x + 39, 240], [x + 38, 231], [x + 46, 229], [500, 229],
];

const SEATS: Partial<Record<AvatarModelBaseId, Record<View, Seat>>> = {
  'base-1': {
    front: { x: 87.5, waist: 199, across: 273, down: 273, ankle: 440, hands: [[[0, 150], [32.5, 150], [32.5, 286], [0, 286]], [[142, 150], [180, 150], [180, 286], [142, 286]]] },
    side: { x: 50.5, waist: 196.5, across: 258, down: 273, ankle: 440, hands: [BASE1_SIDE_ARM] },
    back: { x: 88.5, waist: 197, across: 273, down: 273, ankle: 440, hands: [[[0, 150], [33, 150], [33, 286], [0, 286]], [[144, 150], [180, 150], [180, 286], [144, 286]]] },
    tpose: { x: 215, waist: 198.5, across: 273, down: 273, ankle: 440 },
  },
  'base-2': {
    front: { x: 217.5, waist: 214, across: 292, down: 306, ankle: 462, hem: [[165, 222], [190, 225.5], [215, 227], [240, 226.5], [264, 222]] },
    side: { x: 46, waist: 212, across: 290, down: 312, ankle: 460, hem: [[10, 222.5], [50, 224], [90, 225]] },
    back: { x: 215, waist: 214, across: 296, down: 306, ankle: 462, hem: [[165, 223], [215, 224.5], [265, 223]] },
    tpose: { x: 217.5, waist: 214, across: 292, down: 306, ankle: 462, hem: [[165, 222], [190, 225.5], [215, 227], [240, 226.5], [264, 222]] },
  },
  'base-3': {
    front: { x: 93, waist: 216, across: 286, down: 280, ankle: 450, hem: chainHem(92), hands: [[[0, 180], [33, 180], [33, 295], [0, 295]], [[153, 180], [190, 180], [190, 295], [153, 295]]] },
    side: { x: 46.5, waist: 214, across: 268, down: 282, ankle: 450, hem: [[0, 226], [15, 226], [60, 228], [85, 229], [85.6, 256], [97, 276], [122, 292]], hands: [BASE3_SIDE_HAND] },
    back: { x: 93, waist: 216, across: 286, down: 280, ankle: 450, hem: [[0, 228], [187, 228.5]], hands: [[[0, 180], [34, 180], [34, 295], [0, 295]], [[151, 180], [190, 180], [190, 295], [151, 295]]] },
    tpose: { x: 210, waist: 216, across: 286, down: 280, ankle: 450, hem: chainHem(209) },
  },
  'base-4': {
    front: { x: 211, waist: 228, across: 288, down: 280, ankle: 466, hem: [[158, 254], [172, 254], [180, 259], [188, 261], [200, 263.5], [212, 265], [225, 263], [235, 259], [241, 256], [247, 254], [264, 254]] },
    side: { x: 48, waist: 228, across: 262, down: 280, ankle: 462, hem: [[0, 254.5], [115, 254.5]], hands: BASE4_SIDE_HANDS },
    back: { x: 210, waist: 228, across: 290, down: 280, ankle: 466, hem: [[147, 256.5], [175, 259], [210, 259.5], [240, 258.5], [263, 257]] },
    tpose: { x: 211, waist: 228, across: 288, down: 280, ankle: 466, hem: [[158, 254], [172, 254], [180, 259], [188, 261], [200, 263.5], [212, 265], [225, 263], [235, 259], [241, 256], [247, 254], [264, 254]] },
  },
  'base-5': {
    front: { x: 217.5, waist: 222, across: 304, down: 285, ankle: 466, hem: [[165, 232], [180, 237], [200, 241.5], [217, 242.5], [240, 241.5], [255, 238], [270, 232]] },
    side: { x: 47.5, waist: 220, across: 278, down: 285, ankle: 462, hem: [[12, 242], [25, 238], [40, 235], [60, 236.5], [75, 238], [92, 239]] },
    back: { x: 215.5, waist: 222, across: 304, down: 285, ankle: 466, hem: [[163, 232], [175, 239], [195, 243.5], [215, 245], [235, 244], [255, 239], [268, 232]] },
    tpose: { x: 217.5, waist: 222, across: 304, down: 285, ankle: 466, hem: [[165, 232], [180, 237], [200, 241.5], [217, 242.5], [240, 241.5], [255, 238], [270, 232]] },
  },
};
const amberFront: Seat = { x: 249.5, waist: 219, across: 304, down: 302, ankle: 462, hem: [[195, 226], [225, 231], [250, 232.5], [275, 231.5], [300, 226]] };
SEATS['base-1-shades'] = SEATS['base-1'];
SEATS['base-2-amber'] = { ...SEATS['base-2']!, front: amberFront, tpose: amberFront };
SEATS['base-5-sky'] = SEATS['base-5'];

/** Where a metre of shirt goes on the body of #1, on a picture 760 tall. The rest are fitted from it (see bareModel) */
const TOP_SEATS: Record<View, { x: number; waist: number; across: number; down: number }> = {
  front: { x: 138.5, waist: 315, across: 432, down: 432 },
  side: { x: 80, waist: 313, across: 420, down: 432 },
  back: { x: 140, waist: 313, across: 432, down: 432 },
  tpose: { x: 340, waist: 315, across: 432, down: 432 },
};

/** The parts of a body picture this needs, for someone's own uploaded photo */
interface BodyMarks {
  width: number;
  height: number;
  cx: number;
  isTPose: boolean;
  headTopY: number;
  feetBottomY: number;
  waistY: number;
  crotchY: number;
  torsoHalfW: number;
}

export interface ModelPicture {
  canvas: HTMLCanvasElement;
  marks: BodyMarks;
  /** Null for an uploaded photo */
  baseId: AvatarModelBaseId | null;
  angle: ModelAngle;
  /** The arms-out picture the poses are made from */
  tpose: boolean;
  /** When his own top has been taken off for a shop shirt */
  bare?: BareModel | null;
}

function isMerchBottom(itemId: string): boolean {
  const item = getItemById(itemId);
  return Boolean(item && isOfficialMerchItem(itemId) && item.category === 'bottoms');
}

function isMerchTop(itemId: string): boolean {
  const item = getItemById(itemId);
  return Boolean(item && isOfficialMerchItem(itemId) && item.category === 'tops' && (item.slot === 'shirt' || item.slot === 'outer'));
}

/** Shop shirts to paint on this model, the inner one first */
export function pickMerchTops(itemIds: string[]): string[] {
  const rank = (id: string) => (getItemById(id)?.slot === 'outer' ? 1 : 0);
  return itemIds.filter(isMerchTop).sort((a, b) => rank(a) - rank(b));
}

/** Shop shorts, pants or boxers to paint on this model. Only one pair shows, and shorts go over boxers. */
export function pickMerchBottom(itemIds: string[], baseId: AvatarModelBaseId | null): string | null {
  const pairs = itemIds.filter(isMerchBottom);
  const outer = pairs.filter((id) => getItemById(id)?.merchCategory !== 'underwear').pop();
  if (outer) return outer;
  // The other models already have pants on, so boxers wouldn't show
  return baseId === null || baseId === 'base-1' || baseId === 'base-1-shades' ? pairs.pop() ?? null : null;
}

/** Pieces that are painted onto the model picture itself, so nothing should lay another picture of them on top */
export function isPaintedOnModel(itemId: string, worn: Pick<EquippedItem, 'itemId'>[]): boolean {
  if (isFlatLayPiece(itemId)) return true;
  if (isMerchTop(itemId)) return true;
  if (!isMerchBottom(itemId)) return false;
  // Boxers under pants keep their waistband showing on top
  return getItemById(itemId)?.merchCategory !== 'underwear' || !worn.some(({ itemId: id }) => getItemById(id)?.slot === 'bottoms');
}

function seatFor({ baseId, angle, tpose, marks, bare }: ModelPicture): { seat: Seat; view: MerchViewAngle; mirrored: boolean } {
  const view: MerchViewAngle =
    angle === 'back' ? 'back' : angle.endsWith('right') ? 'side-right' : angle.endsWith('left') ? 'side-left' : 'front';
  const side = view === 'side-right' || view === 'side-left';
  const seat = baseId ? SEATS[baseId]?.[tpose ? 'tpose' : side ? 'side' : (view as 'front' | 'back')] : undefined;
  if (seat && bare) {
    // His own top is off, so nothing hangs over the waistband, and his arms are the bare ones
    const arms = SEATS['base-1']?.[tpose ? 'tpose' : side ? 'side' : (view as 'front' | 'back')].hands;
    const place = (points: Point[]) => points.map(([x, y]) => fitBody(bare, x / K, y / K).map((v) => v * K) as Point);
    return {
      seat: { ...seat, x: seat.x - bare.dx * K, hem: undefined, hands: arms?.map(place) },
      view: tpose ? 'front' : view,
      mirrored: view === 'side-left',
    };
  }
  if (seat) return { seat, view: tpose ? 'front' : view, mirrored: view === 'side-left' };
  // Someone's own photo: go by where their waist and legs were found
  const k = 480 / marks.height;
  const down = Math.min(330, Math.max(230, ((marks.crotchY - marks.waistY) * k) / 0.2));
  return {
    seat: { x: marks.cx * k, waist: marks.waistY * k - 4, across: Math.max(down * 0.9, (marks.torsoHalfW * k) / 0.165), down, ankle: marks.waistY * k + down * 0.88 },
    view,
    mirrored: false,
  };
}

function drawFrom3D(ctx: CanvasRenderingContext2D, views: MerchViews, seat: Seat, view: MerchViewAngle, k: number) {
  const long = views.piece === 'wide-pants';
  const down = long ? (seat.ankle - seat.waist) / (WAIST_HEIGHT - ANKLE_HEIGHT) : seat.down;
  const w = views.half * 2 * seat.across;
  const top = seat.waist - (views.top - WAIST_HEIGHT) * down;
  ctx.drawImage(views.pictures[view]!, (seat.x - w / 2) * k, top * k, w * k, (views.top - views.bottom) * down * k);
}

const loadPicture = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth ? img : null);
    img.onerror = () => resolve(null);
    img.src = src;
  });

/** For a pair with no 3D shape, or when 3D won't start: its cut-out photo, at least in the right place */
async function drawFromPhoto(ctx: CanvasRenderingContext2D, itemId: string, seat: Seat, view: MerchViewAngle, k: number): Promise<boolean> {
  const src = getMerchProxyPhotoUrl(itemId);
  const cut = src ? await getMerchCutout(itemId, src).catch(() => null) : null;
  const img = cut ? await loadPicture(cut) : null;
  if (!img) return false;
  const kind = getItemById(itemId)?.merchCategory;
  const side = view === 'side-left' || view === 'side-right';
  const w = seat.across * (side ? 0.3 : kind === 'underwear' ? 0.42 : 0.5);
  const h = kind === 'pants' ? seat.ankle - seat.waist : seat.down * (kind === 'underwear' ? 0.39 : 0.49);
  ctx.drawImage(img, (seat.x - w / 2) * k, seat.waist * k, w * k, h * k);
  return true;
}

const trace = (ctx: CanvasRenderingContext2D, points: Point[], k: number) => {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x * k, y * k) : ctx.moveTo(x * k, y * k)));
  ctx.closePath();
};

/**
 * Paints a pair onto the model picture on `ctx`. Resolves to false if it isn't the real thing yet, so the
 * picture shouldn't be kept.
 */
export async function drawMerchBottom(ctx: CanvasRenderingContext2D, model: ModelPicture, itemId: string): Promise<boolean> {
  const { width, height } = model.marks;
  const k = height / 480;
  const found = seatFor(model);
  const flip = (points: Point[]) => points.map(([x, y]): Point => [found.mirrored ? width / k - x : x, y]);
  const seat = found.mirrored ? { ...found.seat, x: width / k - found.seat.x } : found.seat;
  const views = await getMerchViews(itemId);

  const layer = document.createElement('canvas');
  layer.width = width;
  layer.height = height;
  const lctx = layer.getContext('2d');
  if (!lctx) return false;
  lctx.imageSmoothingQuality = 'high';
  if (views) drawFrom3D(lctx, views, seat, found.view, k);
  else await drawFromPhoto(lctx, itemId, seat, found.view, k);

  // Tucked under his shirt and behind his hands
  lctx.globalCompositeOperation = 'destination-out';
  if (seat.hem) {
    const hem = flip(seat.hem).sort((a, b) => a[0] - b[0]);
    trace(lctx, [[-60, -10], [-60, hem[0][1]], ...hem, [700, hem[hem.length - 1][1]], [700, -10]], k);
    lctx.fill();
  }
  seat.hands?.forEach((hand) => {
    lctx.save();
    trace(lctx, flip(hand), k);
    lctx.clip();
    lctx.drawImage(model.canvas, 0, 0);
    lctx.restore();
  });

  ctx.save();
  ctx.shadowColor = 'rgba(15, 12, 10, 0.32)';
  ctx.shadowBlur = 5 * k;
  ctx.shadowOffsetY = 2.5 * k;
  // Only on him, never as a glow around him
  ctx.globalCompositeOperation = 'source-atop';
  ctx.drawImage(layer, 0, 0);
  ctx.restore();
  ctx.drawImage(layer, 0, 0);
  releaseCanvas(layer);
  return views !== null;
}

/**
 * Puts shop shirts on him: over his body, and with his near arm in the sleeve from the side.
 * Resolves to false if one isn't the real thing yet.
 */
export async function drawMerchTops(ctx: CanvasRenderingContext2D, model: ModelPicture, itemIds: string[]): Promise<boolean> {
  const { bare, marks, angle, tpose } = model;
  const { width, height } = marks;
  const k = height / 760;
  const view: MerchViewAngle =
    angle === 'back' ? 'back' : angle.endsWith('right') ? 'side-right' : angle.endsWith('left') ? 'side-left' : 'front';
  const side = view === 'side-right' || view === 'side-left';
  const mirrored = view === 'side-left';
  // Where 1 metre on him goes, on a picture 760 tall
  const armsOut = tpose || (!bare && marks.isTPose && view === 'front');
  const seat = TOP_SEATS[armsOut ? 'tpose' : side ? 'side' : (view as 'front' | 'back')];
  let place: { x: number; across: number; waist: number; down: number };
  const fit = bare ?? (model.baseId && wholeModel(model.baseId, armsOut ? 'tpose' : side ? 'side-right' : (view as 'front' | 'back')));
  if (fit) {
    const [x, waist] = fitBody(fit, seat.x, seat.waist);
    place = { x, waist, across: seat.across * fit.sx, down: seat.down * fit.sy };
  } else {
    // Someone's own photo: go by how tall they are, with the proportions of #1
    const tall = (marks.feetBottomY - marks.headTopY) / k;
    place = { x: marks.cx / k, waist: marks.headTopY / k + tall * 0.418, across: tall * 0.576, down: tall * 0.576 };
  }
  if (mirrored) place.x = width / k - place.x;

  const layer = document.createElement('canvas');
  layer.width = width;
  layer.height = height;
  const lctx = layer.getContext('2d');
  if (!lctx) return false;
  lctx.imageSmoothingQuality = 'high';
  let complete = Boolean(bare) || model.baseId === null;
  for (const itemId of itemIds) {
    const views = await getMerchViews(itemId);
    const picture = views?.pictures[armsOut ? 'tpose' : view];
    if (views && picture) {
      const half = armsOut ? views.tposeHalf : views.half;
      const put = (img: HTMLCanvasElement) =>
        lctx.drawImage(
          img,
          (place.x - half * place.across) * k,
          (place.waist - (views.top - WAIST_HEIGHT) * place.down) * k,
          half * 2 * place.across * k,
          (views.top - views.bottom) * place.down * k
        );
      put(picture);
      const sleeve = side ? views.sleeves[view as 'side-right' | 'side-left'] : undefined;
      if (sleeve && bare?.arm) {
        bare.drawArm(lctx, k, width, views.piece === 'basketball' ? 0 : 218);
        put(sleeve);
      }
    } else {
      complete = false;
      const src = getMerchProxyPhotoUrl(itemId);
      const cut = src ? await getMerchCutout(itemId, src).catch(() => null) : null;
      const img = cut ? await loadPicture(cut) : null;
      const w = place.across * (side ? 0.42 : 0.64);
      if (img) lctx.drawImage(img, (place.x - w / 2) * k, (place.waist - 0.45 * place.down) * k, w * k, 0.52 * place.down * k);
    }
  }

  ctx.save();
  ctx.shadowColor = 'rgba(15, 12, 10, 0.34)';
  ctx.shadowBlur = 6 * (height / 480);
  ctx.shadowOffsetY = 3 * (height / 480);
  // Only on him, never as a glow around him
  ctx.globalCompositeOperation = 'source-atop';
  ctx.drawImage(layer, 0, 0);
  ctx.restore();
  ctx.drawImage(layer, 0, 0);
  releaseCanvas(layer);
  return complete;
}

/** Puts his head back on: his dreads fall over the shirt, with a little shadow on it */
export function drawHeadOver(ctx: CanvasRenderingContext2D, bare: BareModel) {
  const { width, height } = ctx.canvas;
  const k = height / 760;
  ctx.save();
  ctx.shadowColor = 'rgba(12, 8, 6, 0.42)';
  ctx.shadowBlur = 4 * (height / 480);
  ctx.shadowOffsetY = 1.5 * (height / 480);
  ctx.globalCompositeOperation = 'source-atop';
  bare.drawHead(ctx, k, width);
  ctx.restore();
  bare.drawHead(ctx, k, width);
}
