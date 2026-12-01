import { RackOrderCard } from '../data/rackOrders';
import { getItemById } from '../data/wardrobe';
import { get3DItemThumbnail } from '../three/thumbnailRenderer3D';
import {
  getCachedFlatLayPiece,
  getFlatLayPieceDataUrl,
  isFlatLayPiece,
} from './flatLayExtractor';
import { SuitColorwayId } from '../types/wardrobe';

export const BRAND_MASCOT_LOGO_SRC = '/assets/aistudio/thewclubbiggs_logo.webp';

const SUIT_PALETTES: Record<
  SuitColorwayId,
  {
    jacketMain: string;
    jacketDark: string;
    jacketLight: string;
    lapel: string;
    shirtMain: string;
    shirtShadow: string;
    trouserMain: string;
    trouserDark: string;
    button: string;
    stitch: string;
  }
> = {
  chocolate: {
    jacketMain: '#5C3822',
    jacketDark: '#361E10',
    jacketLight: '#7D4E32',
    lapel: '#472917',
    shirtMain: '#F2E4CE',
    shirtShadow: '#D7C2A3',
    trouserMain: '#8A5A3A',
    trouserDark: '#59361F',
    button: '#D9A84E',
    stitch: '#C89B6E',
  },
  onyx: {
    jacketMain: '#23262E',
    jacketDark: '#101217',
    jacketLight: '#3B404D',
    lapel: '#181B22',
    shirtMain: '#F4F6FA',
    shirtShadow: '#CBD5E1',
    trouserMain: '#1E2128',
    trouserDark: '#0F1116',
    button: '#CBD5E1',
    stitch: '#64748B',
  },
  emerald: {
    jacketMain: '#1B5E42',
    jacketDark: '#0D3826',
    jacketLight: '#2E7D5B',
    lapel: '#144933',
    shirtMain: '#F7F3E7',
    shirtShadow: '#D9D0BA',
    trouserMain: '#174F38',
    trouserDark: '#0B2C1E',
    button: '#EAB308',
    stitch: '#6EE7B7',
  },
  platinum: {
    jacketMain: '#A8B3C2',
    jacketDark: '#737F91',
    jacketLight: '#D4DCE6',
    lapel: '#8C98A8',
    shirtMain: '#FFFFFF',
    shirtShadow: '#DCE4EF',
    trouserMain: '#8D98A8',
    trouserDark: '#5E6878',
    button: '#1E293B',
    stitch: '#E2E8F0',
  },
  maroon: {
    jacketMain: '#6E1D30',
    jacketDark: '#420E1B',
    jacketLight: '#942C45',
    lapel: '#561524',
    shirtMain: '#FAF0E6',
    shirtShadow: '#DFCEBF',
    trouserMain: '#591627',
    trouserDark: '#340A15',
    button: '#FACC15',
    stitch: '#FDA4AF',
  },
  gold: {
    jacketMain: '#B88928',
    jacketDark: '#7C5712',
    jacketLight: '#E6BD5A',
    lapel: '#966B1A',
    shirtMain: '#FFFBEB',
    shirtShadow: '#FDE68A',
    trouserMain: '#9B7220',
    trouserDark: '#63450D',
    button: '#FFF7CC',
    stitch: '#FEF08A',
  },
};

let mascotCanvasCache: HTMLCanvasElement | null = null;
let mascotPromise: Promise<HTMLCanvasElement | null> | null = null;
const itemImageCache = new Map<string, HTMLImageElement>();
const itemImagePending = new Map<string, Promise<HTMLImageElement | null>>();

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Loads the background-removed TheWclubbiggs mascot PNG onto an offscreen canvas
 * so it screen-prints cleanly onto the translucent clear plastic dry-cleaner sleeve.
 */
export function loadKeyedBrandMascotLogo(): Promise<HTMLCanvasElement | null> {
  if (mascotCanvasCache) return Promise.resolve(mascotCanvasCache);
  if (mascotPromise) return mascotPromise;

  mascotPromise = (async () => {
    const img = await loadImage(BRAND_MASCOT_LOGO_SRC);
    if (!img || !img.naturalWidth || !img.naturalHeight) return null;

    const maxDim = 540;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(2, Math.round(img.naturalWidth * scale));
    const h = Math.max(2, Math.round(img.naturalHeight * scale));

    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0, w, h);
    mascotCanvasCache = out;
    return out;
  })();

  return mascotPromise;
}

export function getCachedBrandMascotLogo(): HTMLCanvasElement | null {
  return mascotCanvasCache;
}

/**
 * Loads the transparent visual for any wardrobe item (either photorealistic
 * extracted flat-lay clothing PNG or 3D PBR studio render thumbnail).
 */
export async function loadWardrobeItemImage(
  itemId: string
): Promise<HTMLImageElement | null> {
  const cached = itemImageCache.get(itemId);
  if (cached) return cached;

  const inflight = itemImagePending.get(itemId);
  if (inflight) return inflight;

  const task = (async () => {
    let dataUrl: string | null = null;
    if (isFlatLayPiece(itemId)) {
      dataUrl = getCachedFlatLayPiece(itemId) || (await getFlatLayPieceDataUrl(itemId));
    } else {
      dataUrl = get3DItemThumbnail(itemId);
    }
    if (!dataUrl) return null;
    const img = await loadImage(dataUrl);
    if (img) {
      itemImageCache.set(itemId, img);
    }
    return img;
  })();

  itemImagePending.set(itemId, task);
  const res = await task;
  itemImagePending.delete(itemId);
  return res;
}

export function getCachedWardrobeItemImage(
  itemId: string
): HTMLImageElement | null {
  return itemImageCache.get(itemId) ?? null;
}

/**
 * Helper tracing the authentic sloped-shoulder dry-cleaner garment bag silhouette
 * in logical 768x1024 coordinates.
 */
function traceGarmentSleevePath(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  inset = 0
) {
  const topY = 18 + inset;
  const shoulderY = 156 + inset * 0.65;
  const neckHalfW = 46;
  const leftX = 24 + inset;
  const rightX = w - 24 - inset;
  const bottomY = h - 22 - inset;
  const cornerR = 16;

  ctx.beginPath();
  ctx.moveTo(w / 2 - neckHalfW, topY);
  ctx.quadraticCurveTo(w / 2, topY + 12, w / 2 + neckHalfW, topY);
  ctx.lineTo(rightX - 18, shoulderY - 12);
  ctx.quadraticCurveTo(rightX, shoulderY, rightX, shoulderY + 26);
  ctx.lineTo(rightX, bottomY - cornerR);
  ctx.quadraticCurveTo(rightX, bottomY, rightX - cornerR, bottomY);
  ctx.lineTo(leftX + cornerR, bottomY);
  ctx.quadraticCurveTo(leftX, bottomY, leftX, bottomY - cornerR);
  ctx.lineTo(leftX, shoulderY + 26);
  ctx.quadraticCurveTo(leftX, shoulderY, leftX + 18, shoulderY - 12);
  ctx.closePath();
}

function drawContainedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | HTMLCanvasElement,
  cx: number,
  cy: number,
  maxW: number,
  maxH: number,
  shadow = true
) {
  const nw = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
  const nh = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
  if (!nw || !nh) return;
  const scale = Math.min(maxW / nw, maxH / nh);
  const dw = nw * scale;
  const dh = nh * scale;
  ctx.save();
  if (shadow) {
    ctx.shadowColor = 'rgba(15, 23, 42, 0.24)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 8;
  }
  ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
  ctx.restore();
}

/**
 * Draws a richly tailored pressed dress shirt + suit jacket + folded trousers
 * on the hanger inside the garment sleeve so every bag looks authentically full
 * of real pressed luxury garments matching the order's colorway.
 */
function drawPressedSuitOnHanger(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  colorwayId: SuitColorwayId,
  hasRealOuter: boolean,
  hasRealShirt: boolean,
  hasRealTrousers: boolean
) {
  const pal = SUIT_PALETTES[colorwayId] ?? SUIT_PALETTES.chocolate;

  // 1. Pressed trousers hanging cleanly below the jacket over the lower hanger bar
  if (!hasRealTrousers) {
    ctx.save();
    const legGrad = ctx.createLinearGradient(w * 0.28, 560, w * 0.72, 955);
    legGrad.addColorStop(0, pal.trouserMain);
    legGrad.addColorStop(0.5, pal.trouserDark);
    legGrad.addColorStop(1, pal.trouserMain);

    ctx.fillStyle = legGrad;
    ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;

    // Left pant leg
    ctx.beginPath();
    ctx.moveTo(w * 0.26, 565);
    ctx.lineTo(w * 0.49, 565);
    ctx.lineTo(w * 0.47, 940);
    ctx.lineTo(w * 0.24, 940);
    ctx.closePath();
    ctx.fill();

    // Right pant leg
    ctx.beginPath();
    ctx.moveTo(w * 0.51, 565);
    ctx.lineTo(w * 0.74, 565);
    ctx.lineTo(w * 0.76, 940);
    ctx.lineTo(w * 0.53, 940);
    ctx.closePath();
    ctx.fill();

    // Crisp dry-cleaner vertical press creases
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.365, 580);
    ctx.lineTo(w * 0.355, 932);
    ctx.moveTo(w * 0.635, 580);
    ctx.lineTo(w * 0.645, 932);
    ctx.stroke();

    // Bottom hem stitching
    ctx.strokeStyle = pal.stitch;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(w * 0.245, 926);
    ctx.lineTo(w * 0.468, 926);
    ctx.moveTo(w * 0.532, 926);
    ctx.lineTo(w * 0.755, 926);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Crisp collared dress shirt underneath (collar + placket visible at neck V)
  if (!hasRealShirt) {
    ctx.save();
    const shirtGrad = ctx.createLinearGradient(w * 0.34, 65, w * 0.66, 460);
    shirtGrad.addColorStop(0, pal.shirtMain);
    shirtGrad.addColorStop(1, pal.shirtShadow);

    ctx.fillStyle = shirtGrad;
    ctx.beginPath();
    ctx.moveTo(w * 0.38, 86);
    ctx.quadraticCurveTo(w * 0.5, 62, w * 0.62, 86);
    ctx.lineTo(w * 0.68, 430);
    ctx.lineTo(w * 0.32, 430);
    ctx.closePath();
    ctx.fill();

    // Inner back collar hollow
    ctx.fillStyle = pal.shirtShadow;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, 94, 66, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Woven house neck label inside collar
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(w * 0.5 - 42, 84, 84, 24);
    ctx.fillStyle = '#FACC15';
    ctx.font = '700 10px "Space Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('THEWCLUBBIGGS', w * 0.5, 96);

    // Spread shirt collar wings
    ctx.fillStyle = pal.shirtMain;
    ctx.strokeStyle = 'rgba(15,23,42,0.18)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - 66, 94);
    ctx.lineTo(w * 0.5 - 10, 134);
    ctx.lineTo(w * 0.5 - 52, 168);
    ctx.lineTo(w * 0.5 - 92, 118);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(w * 0.5 + 66, 94);
    ctx.lineTo(w * 0.5 + 10, 134);
    ctx.lineTo(w * 0.5 + 52, 168);
    ctx.lineTo(w * 0.5 + 92, 118);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Center placket & buttons
    ctx.strokeStyle = 'rgba(15,23,42,0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 138);
    ctx.lineTo(w * 0.5, 420);
    ctx.stroke();
    [172, 226, 280].forEach((by) => {
      ctx.beginPath();
      ctx.arc(w * 0.5, by, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.stroke();
    });
    ctx.restore();
  }

  // 3. Tailored Suit Jacket draped over the hanger shoulders
  if (!hasRealOuter) {
    ctx.save();
    const jacketGrad = ctx.createLinearGradient(w * 0.1, 110, w * 0.9, 640);
    jacketGrad.addColorStop(0, pal.jacketLight);
    jacketGrad.addColorStop(0.28, pal.jacketMain);
    jacketGrad.addColorStop(0.72, pal.jacketDark);
    jacketGrad.addColorStop(1, pal.jacketMain);

    ctx.shadowColor = 'rgba(15, 23, 42, 0.34)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 10;

    // Left & Right hanging sleeves + structured torso silhouette
    ctx.fillStyle = jacketGrad;
    ctx.beginPath();
    ctx.moveTo(w * 0.37, 98);
    ctx.lineTo(w * 0.13, 174);
    ctx.quadraticCurveTo(w * 0.08, 194, w * 0.075, 250);
    ctx.lineTo(w * 0.068, 650);
    ctx.lineTo(w * 0.195, 654);
    ctx.lineTo(w * 0.22, 370);
    ctx.lineTo(w * 0.22, 695);
    ctx.quadraticCurveTo(w * 0.35, 718, w * 0.495, 704);
    ctx.lineTo(w * 0.505, 704);
    ctx.quadraticCurveTo(w * 0.65, 718, w * 0.78, 695);
    ctx.lineTo(w * 0.78, 370);
    ctx.lineTo(w * 0.805, 654);
    ctx.lineTo(w * 0.932, 650);
    ctx.lineTo(w * 0.925, 250);
    ctx.quadraticCurveTo(w * 0.92, 194, w * 0.87, 174);
    ctx.lineTo(w * 0.63, 98);
    ctx.lineTo(w * 0.5, 345);
    ctx.closePath();
    ctx.fill();

    // Subtle fabric texture diagonal twill / embossed sheen
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 3;
    for (let y = 170; y < 680; y += 28) {
      ctx.beginPath();
      ctx.moveTo(w * 0.1, y);
      ctx.lineTo(w * 0.9, y + 18);
      ctx.stroke();
    }

    // Left & Right tailored notched lapels
    ctx.fillStyle = pal.lapel;
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 3;

    // Left lapel
    ctx.beginPath();
    ctx.moveTo(w * 0.37, 98);
    ctx.lineTo(w * 0.31, 215);
    ctx.lineTo(w * 0.36, 232);
    ctx.lineTo(w * 0.325, 258);
    ctx.lineTo(w * 0.495, 365);
    ctx.lineTo(w * 0.495, 338);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Right lapel
    ctx.beginPath();
    ctx.moveTo(w * 0.63, 98);
    ctx.lineTo(w * 0.69, 215);
    ctx.lineTo(w * 0.64, 232);
    ctx.lineTo(w * 0.675, 258);
    ctx.lineTo(w * 0.505, 365);
    ctx.lineTo(w * 0.505, 338);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Center closure seam + gold/metal buttons
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 355);
    ctx.lineTo(w * 0.5, 704);
    ctx.stroke();

    [418, 502].forEach((by) => {
      ctx.beginPath();
      ctx.arc(w * 0.5 - 18, by, 10, 0, Math.PI * 2);
      ctx.fillStyle = pal.button;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.stroke();
    });

    // Chest pocket welt + hip flap pockets
    ctx.strokeStyle = pal.stitch;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.58, 286);
    ctx.lineTo(w * 0.71, 278);
    ctx.stroke();

    ctx.fillStyle = pal.jacketDark;
    ctx.globalAlpha = 0.65;
    ctx.fillRect(w * 0.255, 530, 118, 22);
    ctx.fillRect(w * 0.59, 530, 118, 22);

    // Sleeve cuff buttons
    ctx.globalAlpha = 0.9;
    [606, 622, 638].forEach((cy) => {
      ctx.beginPath();
      ctx.arc(w * 0.105, cy, 4.5, 0, Math.PI * 2);
      ctx.arc(w * 0.895, cy, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = pal.button;
      ctx.fill();
    });
    ctx.restore();
  }
}

/**
 * Paints the order's actual purchased clothing & accessories hanging INSIDE the
 * clear garment sleeve onto a transparent canvas texture.
 */
export function paintGarmentInteriorCanvas(
  canvas: HTMLCanvasElement,
  order: RackOrderCard,
  itemImages: Map<string, HTMLImageElement>
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = 768;
  const h = 1024;
  ctx.save();
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Clip everything neatly inside the sloped-shoulder garment sleeve bounds
  traceGarmentSleevePath(ctx, w, h, 8);
  ctx.clip();

  // Classify purchased items by slot so every piece hangs where it belongs IRL
  const purchasedMetas = order.itemIds
    .map((id) => ({ id, meta: getItemById(id), img: itemImages.get(id) ?? null }))
    .filter((entry) => Boolean(entry.meta));

  const outerItem = purchasedMetas.find(
    (p) => p.id === 'croc-blazer' && p.img
  );
  const shirtItem = purchasedMetas.find(
    (p) => p.id === 'tan-silk-shirt' && p.img
  );
  const trouserItem = purchasedMetas.find(
    (p) => p.id === 'croc-trousers' && p.img
  );
  const shoeItem = purchasedMetas.find(
    (p) => p.meta?.slot === 'shoes' && p.img
  );
  const chainItem = purchasedMetas.find(
    (p) => p.meta?.slot === 'chain' && p.img
  );
  const eyewearItem = purchasedMetas.find(
    (p) => p.meta?.slot === 'eyewear' && p.img
  );
  const hatItem = purchasedMetas.find((p) => p.meta?.slot === 'hat' && p.img);

  const placedIds = new Set<string>();
  if (outerItem) placedIds.add(outerItem.id);
  if (shirtItem) placedIds.add(shirtItem.id);
  if (trouserItem) placedIds.add(trouserItem.id);
  if (shoeItem) placedIds.add(shoeItem.id);
  if (chainItem) placedIds.add(chainItem.id);
  if (eyewearItem) placedIds.add(eyewearItem.id);
  if (hatItem) placedIds.add(hatItem.id);

  // 1. Base pressed suit / shirt / trousers on hanger (always provides authentic silhouette behind accessories)
  drawPressedSuitOnHanger(
    ctx,
    w,
    h,
    order.colorwayId,
    Boolean(outerItem),
    Boolean(shirtItem),
    Boolean(trouserItem)
  );

  // 2. Real extracted photorealistic trousers draped over lower hanger bar
  if (trouserItem?.img) {
    drawContainedImage(ctx, trouserItem.img, w * 0.5, 760, 440, 490, true);
  }

  // 3. Real extracted photorealistic dress shirt centered on hanger collar
  if (shirtItem?.img) {
    drawContainedImage(ctx, shirtItem.img, w * 0.5, 325, 360, 400, true);
  }

  // 4. Real extracted photorealistic blazer draped over hanger shoulders
  if (outerItem?.img) {
    drawContainedImage(ctx, outerItem.img, w * 0.5, 375, 670, 560, true);
  }

  // 5. Real draped chain hanging right around the collar neckline
  if (chainItem?.img) {
    drawContainedImage(ctx, chainItem.img, w * 0.5, 250, 210, 230, true);
  }

  // 6. Eyewear hooked neatly at the upper chest lapel / pocket
  if (eyewearItem?.img) {
    ctx.save();
    ctx.translate(w * 0.34, 305);
    ctx.rotate(-0.14);
    drawContainedImage(ctx, eyewearItem.img, 0, 0, 175, 110, true);
    ctx.restore();
  }

  // 7. Hat / Headwear tucked visibly inside the upper left shoulder corner of the sleeve
  if (hatItem?.img) {
    ctx.save();
    ctx.translate(w * 0.25, 180);
    ctx.rotate(-0.12);
    drawContainedImage(ctx, hatItem.img, 0, 0, 200, 145, true);
    ctx.restore();
  }

  // 8. Remaining purchased pieces (watches, rings, fur stole, wings, bags, boombox, cash props)
  // packed visibly inside a clear inner garment zip-pouch near the lower portion of the bag
  const extraItems = purchasedMetas.filter(
    (p) => !placedIds.has(p.id) && p.img
  );

  // If fur-stole or chrome-wings is in extras, drape it right across the shoulders!
  const shoulderExtra = extraItems.find(
    (p) => p.id === 'fur-stole' || p.id === 'chrome-wings'
  );
  if (shoulderExtra?.img) {
    drawContainedImage(
      ctx,
      shoulderExtra.img,
      w * 0.5,
      shoulderExtra.id === 'fur-stole' ? 215 : 310,
      shoulderExtra.id === 'fur-stole' ? 540 : 620,
      280,
      true
    );
  }

  const pouchItems = [
    ...extraItems.filter((p) => p !== shoulderExtra),
    ...(shoeItem ? [shoeItem] : []),
  ].slice(0, 4);

  if (pouchItems.length > 0) {
    // Translucent inner zip-pouch compartment at lower hem of the clear garment sleeve
    const pouchY = 678;
    const pouchH = 212;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(62, pouchY, w - 124, pouchH, 16);
    ctx.fill();
    ctx.stroke();

    // Inner zip track line
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(78, pouchY + 18);
    ctx.lineTo(w - 78, pouchY + 18);
    ctx.stroke();
    ctx.setLineDash([]);

    const slotW = (w - 160) / pouchItems.length;
    pouchItems.forEach((entry, idx) => {
      if (!entry.img) return;
      const cx = 80 + slotW * (idx + 0.5);
      drawContainedImage(
        ctx,
        entry.img,
        cx,
        pouchY + pouchH * 0.54,
        Math.min(200, slotW - 14),
        162,
        true
      );
    });
    ctx.restore();
  }

  // 9. Clean lower inside-sleeve item manifest strip so purchased pieces are unmistakable
  const itemNames = purchasedMetas
    .map((p) => p.meta?.name)
    .filter((n): n is string => Boolean(n));
  if (itemNames.length > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(248, 252, 255, 0.86)';
    ctx.fillRect(54, h - 98, w - 108, 52);
    ctx.strokeStyle = 'rgba(7, 34, 107, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(54, h - 98, w - 108, 52);

    ctx.fillStyle = '#07226B';
    ctx.font = '700 16px "Space Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const manifestText = `INSIDE (${itemNames.length}): ${itemNames
      .slice(0, 3)
      .join(' · ')}`.slice(0, 48);
    ctx.fillText(manifestText.toUpperCase(), w / 2, h - 72);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Paints the IRL clear plastic dry-cleaner garment sleeve front film:
 * - Authentic sloped-shoulder poly bag outline & heat-sealed seams
 * - Pinched hanger-neck gathers & diagonal glossy specular plastic crinkles
 * - Screen-printed frosted translucent chest brand band featuring the user's
 *   exact TheWclubbiggs mascot logo + classic dry-cleaners green typography
 *   inspired by IMG_3802_fb9974d2.jpeg.
 */
export function paintPolySleeveFrontCanvas(
  canvas: HTMLCanvasElement,
  mascotLogo: HTMLCanvasElement | null
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = 768;
  const h = 1024;
  ctx.save();
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1. Base clear translucent polythene bag film (edge-bright Fresnel look)
  ctx.save();
  traceGarmentSleevePath(ctx, w, h, 0);
  ctx.clip();

  const bodyGrad = ctx.createLinearGradient(0, 0, w, 0);
  bodyGrad.addColorStop(0, 'rgba(245, 250, 255, 0.42)');
  bodyGrad.addColorStop(0.08, 'rgba(232, 243, 255, 0.16)');
  bodyGrad.addColorStop(0.5, 'rgba(240, 248, 255, 0.08)');
  bodyGrad.addColorStop(0.92, 'rgba(232, 243, 255, 0.16)');
  bodyGrad.addColorStop(1, 'rgba(245, 250, 255, 0.42)');
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle top shoulder gather translucency
  const topGrad = ctx.createLinearGradient(0, 18, 0, 220);
  topGrad.addColorStop(0, 'rgba(255, 255, 255, 0.44)');
  topGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 18, w, 202);

  // 2. IRL Clear Plastic Dry-Cleaner Brand Print Band across upper chest
  //    (Frosted semi-translucent ink panel with TheWclubbiggs mascot + emerald Cleaners motif)
  const bandX = 68;
  const bandY = 232;
  const bandW = w - 136;
  const bandH = 264;

  ctx.save();
  // Translucent matte white poly ink backing so clothing subtly shows behind it
  const bandGrad = ctx.createLinearGradient(bandX, bandY, bandX + bandW, bandY + bandH);
  bandGrad.addColorStop(0, 'rgba(250, 252, 250, 0.72)');
  bandGrad.addColorStop(0.5, 'rgba(245, 249, 246, 0.66)');
  bandGrad.addColorStop(1, 'rgba(248, 251, 249, 0.74)');
  ctx.fillStyle = bandGrad;
  ctx.fillRect(bandX, bandY, bandW, bandH);

  // Subtle woven linen/poly print grain lines inside the band
  ctx.strokeStyle = 'rgba(20, 83, 45, 0.05)';
  ctx.lineWidth = 1;
  for (let gx = bandX + 6; gx < bandX + bandW; gx += 8) {
    ctx.beginPath();
    ctx.moveTo(gx, bandY);
    ctx.lineTo(gx, bandY + bandH);
    ctx.stroke();
  }

  // Crisp top & bottom green hairline accents
  ctx.strokeStyle = 'rgba(22, 163, 74, 0.42)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(bandX + 2, bandY + 2, bandW - 4, bandH - 4);

  // Classic Emerald-Green Dry-Cleaner Header Script ("TheWclubbiggs")
  ctx.fillStyle = '#15803D';
  ctx.font = '800 54px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TheWclubbiggs', w / 2, bandY + 46);

  // Left & Right Classic Cleaners Copy Flanking the Mascot Logo
  ctx.fillStyle = '#166534';
  ctx.font = '800 18px "Space Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('LUXURY', bandX + 104, bandY + 114);
  ctx.fillText('TAILORING', bandX + 104, bandY + 136);
  ctx.fillStyle = '#07226B';
  ctx.font = '700 14px "Space Mono", monospace';
  ctx.fillText('CROC & SILK', bandX + 104, bandY + 168);
  ctx.fillText('EXPERTS', bandX + 104, bandY + 186);

  ctx.fillStyle = '#166534';
  ctx.font = '800 18px "Space Mono", monospace';
  ctx.fillText('GARMENT', bandX + bandW - 104, bandY + 114);
  ctx.fillText('ARCHIVE', bandX + bandW - 104, bandY + 136);
  ctx.fillStyle = '#07226B';
  ctx.font = '700 14px "Space Mono", monospace';
  ctx.fillText('VERIFIED', bandX + bandW - 104, bandY + 168);
  ctx.fillText('IRL FIT', bandX + bandW - 104, bandY + 186);

  // Center User-Uploaded TheWclubbiggs Mascot Logo (clean transparent cutout!)
  if (mascotLogo) {
    drawContainedImage(ctx, mascotLogo, w / 2, bandY + 152, 200, 170, false);
  }

  // Classic Dry-Cleaners Bottom Tagline ("QUALITY AND DRIP YOU CAN TRUST")
  ctx.fillStyle = '#15803D';
  ctx.font = 'italic 800 17px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('QUALITY & DRIP YOU CAN TRUST', w / 2, bandY + bandH - 22);
  ctx.restore();

  // 3. Realistic Specular Plastic Crinkle Streaks & Diagonal Poly Folds OVER the entire bag
  ctx.save();
  // Diagonal specular ribbons from hanger neck radiating across shoulders & torso
  const crinkles: Array<[number, number, number, number, number, number]> = [
    [w * 0.45, 24, w * 0.14, 340, 26, 0.34],
    [w * 0.55, 24, w * 0.88, 310, 22, 0.32],
    [w * 0.48, 30, w * 0.24, 720, 18, 0.24],
    [w * 0.52, 28, w * 0.78, 760, 20, 0.22],
    [w * 0.11, 210, w * 0.16, 980, 16, 0.32],
    [w * 0.89, 210, w * 0.84, 980, 16, 0.30],
    [w * 0.32, 460, w * 0.58, 960, 28, 0.18],
    [w * 0.70, 420, w * 0.38, 970, 22, 0.16],
  ];

  crinkles.forEach(([x1, y1, x2, y2, widthPx, alpha]) => {
    const g = ctx.createLinearGradient(x1, y1, x2, y2);
    g.addColorStop(0, `rgba(255,255,255,${alpha * 0.9})`);
    g.addColorStop(0.45, `rgba(255,255,255,${alpha * 0.35})`);
    g.addColorStop(0.75, `rgba(255,255,255,${alpha * 0.8})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.strokeStyle = g;
    ctx.lineWidth = widthPx;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(
      (x1 + x2) / 2 + (x2 > x1 ? 24 : -24),
      (y1 + y2) / 2,
      x2,
      y2
    );
    ctx.stroke();

    // Fine razor-sharp specular crease ridge
    ctx.strokeStyle = `rgba(255,255,255,${alpha * 1.15})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(
      (x1 + x2) / 2 + (x2 > x1 ? 24 : -24),
      (y1 + y2) / 2,
      x2,
      y2
    );
    ctx.stroke();
  });

  // Soft shadow creases next to specular highlights for 3D plastic crinkle depth
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w * 0.44, 34);
  ctx.quadraticCurveTo(w * 0.25, 240, w * 0.16, 480);
  ctx.moveTo(w * 0.56, 34);
  ctx.quadraticCurveTo(w * 0.74, 260, w * 0.84, 520);
  ctx.stroke();
  ctx.restore();

  ctx.restore(); // end clip

  // 4. Crisp Poly Bag Outer Heat-Sealed Seam Rim + Neck Opening Collar
  ctx.save();
  traceGarmentSleevePath(ctx, w, h, 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 7;
  ctx.stroke();

  traceGarmentSleevePath(ctx, w, h, 1);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Subtle bottom open hem double lip
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(42, h - 32);
  ctx.lineTo(w - 42, h - 32);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/**
 * Paints the translucent milky-clear rear layer of the sloped-shoulder plastic
 * garment sleeve so hanging outfits have real front-and-back poly bag depth.
 */
export function paintPolySleeveBackCanvas(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = 768;
  const h = 1024;
  ctx.save();
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  ctx.clearRect(0, 0, w, h);

  traceGarmentSleevePath(ctx, w, h, 0);
  const backGrad = ctx.createLinearGradient(0, 0, 0, h);
  backGrad.addColorStop(0, 'rgba(241, 247, 255, 0.58)');
  backGrad.addColorStop(0.5, 'rgba(229, 239, 252, 0.44)');
  backGrad.addColorStop(1, 'rgba(236, 244, 255, 0.52)');
  ctx.fillStyle = backGrad;
  ctx.fill();

  ctx.strokeStyle = 'rgba(203, 213, 225, 0.72)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();
}

