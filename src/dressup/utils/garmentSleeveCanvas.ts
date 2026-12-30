import { RackOrderCard } from '../data/rackOrders';
import { getItemById } from '../data/wardrobe';
import {
  getMerchProxyPhotoUrl,
  getProductArtUrl,
  isOfficialMerchItem,
} from '../data/productArt';
import { getCachedMerchCutout, getMerchCutout } from './merchCutouts';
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
    const proxiedMerch = getMerchProxyPhotoUrl(itemId);
    if (proxiedMerch) {
      dataUrl =
        getCachedMerchCutout(itemId) ||
        (await getMerchCutout(itemId, proxiedMerch)) ||
        proxiedMerch;
    } else if (getProductArtUrl(itemId)) {
      dataUrl = getProductArtUrl(itemId) ?? null;
    } else if (isFlatLayPiece(itemId)) {
      dataUrl = getCachedFlatLayPiece(itemId) || (await getFlatLayPieceDataUrl(itemId));
    } else {
      const { get3DItemThumbnail } = await import('../three/thumbnailRenderer3D');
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
  _h: number,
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
 * Draws realistic physical IRL streetwear & archival garments on the dry-cleaner hanger
 * (Washed Stone Zip Hoodie, Waffle Knit Crew, Heavyweight Boxy Tee, Imprint Long Sleeve,
 * Archive Leather Bomber, Light-Wash Bootcut Jeans, Studio Mesh Shorts, Cashmere Scarf,
 * Suede Work Boots, W717 High-Tops, Paisley Bandana, Chestnut Leather Belt).
 */
function drawIrlBottomsOnHanger(
  ctx: CanvasRenderingContext2D,
  w: number,
  itemId: string
) {
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.24)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;

  if (itemId === 'irl-lightwash-denim') {
    const denimGrad = ctx.createLinearGradient(w * 0.24, 520, w * 0.76, 955);
    denimGrad.addColorStop(0, '#9EC0DF');
    denimGrad.addColorStop(0.45, '#7EA4CA');
    denimGrad.addColorStop(0.75, '#B2CCE4');
    denimGrad.addColorStop(1, '#6C90B6');
    ctx.fillStyle = denimGrad;

    // Waistband + left & right bootcut legs
    ctx.beginPath();
    ctx.moveTo(w * 0.27, 520);
    ctx.lineTo(w * 0.73, 520);
    ctx.lineTo(w * 0.78, 945);
    ctx.lineTo(w * 0.54, 945);
    ctx.lineTo(w * 0.5, 650);
    ctx.lineTo(w * 0.46, 945);
    ctx.lineTo(w * 0.22, 945);
    ctx.closePath();
    ctx.fill();

    // Denim contrast stitching, fly, pockets & thigh fade
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.ellipse(w * 0.36, 710, 44, 120, 0.05, 0, Math.PI * 2);
    ctx.ellipse(w * 0.64, 710, 44, 120, -0.05, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#C99658';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(w * 0.275, 546);
    ctx.lineTo(w * 0.725, 546);
    ctx.moveTo(w * 0.5, 546);
    ctx.lineTo(w * 0.5, 636);
    ctx.moveTo(w * 0.23, 932);
    ctx.lineTo(w * 0.455, 932);
    ctx.moveTo(w * 0.545, 932);
    ctx.lineTo(w * 0.77, 932);
    ctx.stroke();
    ctx.setLineDash([]);

    // Front pocket scoops & rivets
    ctx.strokeStyle = 'rgba(54, 82, 114, 0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.28, 566);
    ctx.quadraticCurveTo(w * 0.34, 608, w * 0.41, 550);
    ctx.moveTo(w * 0.72, 566);
    ctx.quadraticCurveTo(w * 0.66, 608, w * 0.59, 550);
    ctx.stroke();
  } else if (itemId === 'wcb-mesh-shorts') {
    const shortGrad = ctx.createLinearGradient(w * 0.24, 535, w * 0.76, 815);
    shortGrad.addColorStop(0, '#272930');
    shortGrad.addColorStop(0.55, '#14161B');
    shortGrad.addColorStop(1, '#2D3038');
    ctx.fillStyle = shortGrad;

    ctx.beginPath();
    ctx.moveTo(w * 0.26, 535);
    ctx.lineTo(w * 0.74, 535);
    ctx.lineTo(w * 0.78, 805);
    ctx.lineTo(w * 0.53, 805);
    ctx.lineTo(w * 0.5, 680);
    ctx.lineTo(w * 0.47, 805);
    ctx.lineTo(w * 0.22, 805);
    ctx.closePath();
    ctx.fill();

    // Ribbed athletic waistband & gold drawcord + side stripe
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#3A3D46';
    ctx.fillRect(w * 0.26, 535, w * 0.48, 34);
    ctx.strokeStyle = '#E5C158';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(w * 0.47, 555);
    ctx.lineTo(w * 0.44, 635);
    ctx.moveTo(w * 0.53, 555);
    ctx.lineTo(w * 0.56, 635);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(229, 193, 88, 0.55)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(w * 0.265, 576);
    ctx.lineTo(w * 0.232, 798);
    ctx.moveTo(w * 0.735, 576);
    ctx.lineTo(w * 0.768, 798);
    ctx.stroke();
  }
  ctx.restore();
}

function drawIrlTopOnHanger(
  ctx: CanvasRenderingContext2D,
  w: number,
  itemId: string
) {
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 9;

  if (itemId === 'irl-waffle-knit-top') {
    const knitGrad = ctx.createLinearGradient(w * 0.14, 110, w * 0.86, 620);
    knitGrad.addColorStop(0, '#C7BEB2');
    knitGrad.addColorStop(0.5, '#ADA294');
    knitGrad.addColorStop(1, '#988D7F');
    ctx.fillStyle = knitGrad;

    ctx.beginPath();
    ctx.moveTo(w * 0.37, 102);
    ctx.quadraticCurveTo(w * 0.5, 134, w * 0.63, 102);
    ctx.lineTo(w * 0.88, 174);
    ctx.lineTo(w * 0.92, 595);
    ctx.lineTo(w * 0.79, 600);
    ctx.lineTo(w * 0.76, 330);
    ctx.lineTo(w * 0.75, 625);
    ctx.lineTo(w * 0.25, 625);
    ctx.lineTo(w * 0.24, 330);
    ctx.lineTo(w * 0.21, 600);
    ctx.lineTo(w * 0.08, 595);
    ctx.lineTo(w * 0.12, 174);
    ctx.closePath();
    ctx.fill();

    // Subtle waffle knit grid texture & ribbed collar/hem
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(72, 62, 52, 0.12)';
    ctx.lineWidth = 2;
    for (let y = 160; y < 610; y += 20) {
      ctx.beginPath();
      ctx.moveTo(w * 0.25, y);
      ctx.lineTo(w * 0.75, y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#6D6255';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(w * 0.37, 106);
    ctx.quadraticCurveTo(w * 0.5, 140, w * 0.63, 106);
    ctx.stroke();
    ctx.fillStyle = '#8F8476';
    ctx.fillRect(w * 0.25, 600, w * 0.5, 25);
  } else if (itemId === 'wcb-heavy-tee') {
    const teeGrad = ctx.createLinearGradient(w * 0.14, 105, w * 0.86, 615);
    teeGrad.addColorStop(0, '#2B2826');
    teeGrad.addColorStop(0.5, '#1B1918');
    teeGrad.addColorStop(1, '#262321');
    ctx.fillStyle = teeGrad;

    // Boxy heavyweight short-sleeve tee
    ctx.beginPath();
    ctx.moveTo(w * 0.37, 102);
    ctx.quadraticCurveTo(w * 0.5, 136, w * 0.63, 102);
    ctx.lineTo(w * 0.9, 182);
    ctx.lineTo(w * 0.84, 355);
    ctx.lineTo(w * 0.74, 336);
    ctx.lineTo(w * 0.74, 622);
    ctx.lineTo(w * 0.26, 622);
    ctx.lineTo(w * 0.26, 336);
    ctx.lineTo(w * 0.16, 355);
    ctx.lineTo(w * 0.1, 182);
    ctx.closePath();
    ctx.fill();

    // Chest crest graphic print
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#E5C158';
    ctx.lineWidth = 4;
    ctx.strokeRect(w * 0.36, 232, w * 0.28, 128);
    ctx.fillStyle = '#F5E4BC';
    ctx.font = '800 32px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('W CLUB', w * 0.5, 282);
    ctx.font = '700 15px "Space Mono", monospace';
    ctx.fillStyle = '#E5C158';
    ctx.fillText('717 HEAVY 300GSM', w * 0.5, 324);
  } else if (itemId === 'wcb-long-sleeve') {
    const lsGrad = ctx.createLinearGradient(w * 0.1, 105, w * 0.9, 625);
    lsGrad.addColorStop(0, '#EAE3D5');
    lsGrad.addColorStop(0.5, '#DDD4C3');
    lsGrad.addColorStop(1, '#CFC5B3');
    ctx.fillStyle = lsGrad;

    ctx.beginPath();
    ctx.moveTo(w * 0.37, 102);
    ctx.quadraticCurveTo(w * 0.5, 134, w * 0.63, 102);
    ctx.lineTo(w * 0.88, 174);
    ctx.lineTo(w * 0.92, 608);
    ctx.lineTo(w * 0.8, 612);
    ctx.lineTo(w * 0.76, 336);
    ctx.lineTo(w * 0.75, 628);
    ctx.lineTo(w * 0.25, 628);
    ctx.lineTo(w * 0.24, 336);
    ctx.lineTo(w * 0.2, 612);
    ctx.lineTo(w * 0.08, 608);
    ctx.lineTo(w * 0.12, 174);
    ctx.closePath();
    ctx.fill();

    // Cultural Imprint chest + sleeve typography
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#1B1815';
    ctx.font = '800 22px "Space Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CULTURAL IMPRINT', w * 0.5, 290);
    ctx.fillStyle = '#8F6A2E';
    ctx.font = '700 13px "Space Mono", monospace';
    ctx.fillText('NASHVILLE · ARCHIVE RUN', w * 0.5, 318);
  }
  ctx.restore();
}

function drawIrlOuterOnHanger(
  ctx: CanvasRenderingContext2D,
  w: number,
  itemId: string
) {
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.34)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;

  if (itemId === 'irl-stone-zip-hoodie') {
    const hoodieGrad = ctx.createLinearGradient(w * 0.08, 90, w * 0.92, 650);
    hoodieGrad.addColorStop(0, '#9E978E');
    hoodieGrad.addColorStop(0.42, '#7D766D');
    hoodieGrad.addColorStop(0.75, '#666058');
    hoodieGrad.addColorStop(1, '#827B72');
    ctx.fillStyle = hoodieGrad;

    // Hood behind collar
    ctx.beginPath();
    ctx.ellipse(w * 0.5, 118, 128, 56, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    // Heavyweight drop-shoulder hoodie torso + full sleeves
    ctx.beginPath();
    ctx.moveTo(w * 0.36, 100);
    ctx.lineTo(w * 0.11, 174);
    ctx.quadraticCurveTo(w * 0.07, 198, w * 0.068, 256);
    ctx.lineTo(w * 0.064, 636);
    ctx.lineTo(w * 0.2, 640);
    ctx.lineTo(w * 0.225, 365);
    ctx.lineTo(w * 0.22, 668);
    ctx.lineTo(w * 0.78, 668);
    ctx.lineTo(w * 0.775, 365);
    ctx.lineTo(w * 0.8, 640);
    ctx.lineTo(w * 0.936, 636);
    ctx.lineTo(w * 0.932, 256);
    ctx.quadraticCurveTo(w * 0.93, 198, w * 0.89, 174);
    ctx.lineTo(w * 0.64, 100);
    ctx.closePath();
    ctx.fill();

    // Metal full-zip track, drawstrings, kangaroo pockets & ribbed cuffs/hem
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#5B554E';
    ctx.fillRect(w * 0.22, 634, w * 0.56, 34);
    ctx.fillRect(w * 0.064, 604, w * 0.136, 34);
    ctx.fillRect(w * 0.8, 604, w * 0.136, 34);

    // Brushed metal center zipper
    ctx.strokeStyle = '#D5D8DC';
    ctx.lineWidth = 6;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 138);
    ctx.lineTo(w * 0.5, 664);
    ctx.stroke();
    ctx.setLineDash([]);

    // Split kangaroo pockets
    ctx.fillStyle = 'rgba(42, 38, 34, 0.28)';
    ctx.beginPath();
    ctx.roundRect(w * 0.26, 470, w * 0.21, 132, 12);
    ctx.roundRect(w * 0.53, 470, w * 0.21, 132, 12);
    ctx.fill();

    // Cotton hood drawstrings
    ctx.strokeStyle = '#DDD6CC';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.45, 134);
    ctx.lineTo(w * 0.44, 245);
    ctx.moveTo(w * 0.55, 134);
    ctx.lineTo(w * 0.56, 245);
    ctx.stroke();
  } else if (itemId === 'wcb-archive-bomber') {
    const bomberGrad = ctx.createLinearGradient(w * 0.08, 100, w * 0.92, 650);
    bomberGrad.addColorStop(0, '#2C2B30');
    bomberGrad.addColorStop(0.4, '#151518');
    bomberGrad.addColorStop(0.75, '#0D0D10');
    bomberGrad.addColorStop(1, '#26252B');
    ctx.fillStyle = bomberGrad;

    ctx.beginPath();
    ctx.moveTo(w * 0.37, 106);
    ctx.lineTo(w * 0.12, 176);
    ctx.quadraticCurveTo(w * 0.075, 200, w * 0.072, 260);
    ctx.lineTo(w * 0.072, 628);
    ctx.lineTo(w * 0.205, 632);
    ctx.lineTo(w * 0.23, 360);
    ctx.lineTo(w * 0.225, 646);
    ctx.lineTo(w * 0.775, 646);
    ctx.lineTo(w * 0.77, 360);
    ctx.lineTo(w * 0.795, 632);
    ctx.lineTo(w * 0.928, 628);
    ctx.lineTo(w * 0.928, 260);
    ctx.quadraticCurveTo(w * 0.925, 200, w * 0.88, 176);
    ctx.lineTo(w * 0.63, 106);
    ctx.closePath();
    ctx.fill();

    // Ribbed bomber collar, gold zipper, leather sheen & chest W crest
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#3F3D45';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(w * 0.37, 112);
    ctx.quadraticCurveTo(w * 0.5, 146, w * 0.63, 112);
    ctx.stroke();

    ctx.strokeStyle = '#E5C158';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 134);
    ctx.lineTo(w * 0.5, 640);
    ctx.stroke();

    ctx.fillStyle = '#E5C158';
    ctx.font = '800 34px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('W', w * 0.64, 286);
  } else if (itemId === 'wcb-cashmere-scarf') {
    const scarfGrad = ctx.createLinearGradient(w * 0.3, 120, w * 0.7, 680);
    scarfGrad.addColorStop(0, '#6B4429');
    scarfGrad.addColorStop(0.5, '#4A2D18');
    scarfGrad.addColorStop(1, '#784E30');
    ctx.fillStyle = scarfGrad;

    // Draped cashmere scarf over collar shoulders
    ctx.beginPath();
    ctx.roundRect(w * 0.33, 120, 126, 470, 18);
    ctx.roundRect(w * 0.51, 120, 126, 440, 18);
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(229, 193, 88, 0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(w * 0.35, 480, 96, 66);
    ctx.fillStyle = '#F5E4BC';
    ctx.font = '800 22px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WCB', w * 0.35 + 48, 520);
  }
  ctx.restore();
}

function drawIrlPouchItemIcon(
  ctx: CanvasRenderingContext2D,
  itemId: string,
  cx: number,
  cy: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  if (itemId === 'irl-suede-boots') {
    // Rugged weathered suede pull-on boot silhouette
    ctx.fillStyle = '#7A5638';
    ctx.beginPath();
    ctx.roundRect(-42, -56, 54, 82, 10);
    ctx.roundRect(-42, 4, 96, 40, 14);
    ctx.fill();
    ctx.fillStyle = '#2B1F16';
    ctx.fillRect(-44, 34, 100, 16);
  } else if (itemId === 'wcb-hoop-shoes') {
    // High-top court sneaker silhouette
    ctx.fillStyle = '#1B1815';
    ctx.beginPath();
    ctx.roundRect(-46, -50, 56, 76, 10);
    ctx.roundRect(-46, 0, 102, 38, 14);
    ctx.fill();
    ctx.fillStyle = '#E5C158';
    ctx.fillRect(-28, -22, 34, 12);
    ctx.fillStyle = '#F8F5EE';
    ctx.fillRect(-48, 30, 106, 14);
  } else if (itemId === 'irl-broadway-bandana') {
    // Folded earth-tone paisley bandana
    ctx.fillStyle = '#7D4E34';
    ctx.beginPath();
    ctx.roundRect(-52, -32, 104, 64, 10);
    ctx.fill();
    ctx.strokeStyle = '#F3E5D0';
    ctx.lineWidth = 3;
    ctx.strokeRect(-42, -22, 84, 44);
    ctx.fillStyle = '#F3E5D0';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
  } else if (itemId === 'irl-leather-belt') {
    // Coiled chestnut leather belt + steel buckle
    ctx.strokeStyle = '#6D3E20';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.ellipse(0, 4, 44, 24, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(28, -12, 24, 30);
  } else if (itemId === 'wcb-ribbed-socks') {
    // Pair of ribbed crew socks
    ctx.fillStyle = '#F5F0E6';
    ctx.beginPath();
    ctx.roundRect(-34, -48, 28, 72, 8);
    ctx.roundRect(-34, 12, 46, 22, 10);
    ctx.roundRect(6, -42, 28, 72, 8);
    ctx.roundRect(6, 18, 46, 22, 10);
    ctx.fill();
    ctx.strokeStyle = '#1B1815';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-34, -30);
    ctx.lineTo(-6, -30);
    ctx.moveTo(6, -24);
    ctx.lineTo(34, -24);
    ctx.stroke();
  } else if (itemId === 'wcb-some-smooth') {
    // Some Smooth magenta berry wellness bottle + golden yellow ribbed cap
    ctx.fillStyle = '#D90B5C';
    ctx.beginPath();
    ctx.roundRect(-24, -36, 48, 86, 14);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.roundRect(-18, -54, 36, 20, 5);
    ctx.fill();
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(-18, -2, 36, 14);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(-20, 26, 40, 8);
  }
  ctx.restore();
}

const IRL_VECTOR_OUTERS = new Set([
  'irl-stone-zip-hoodie',
  'wcb-archive-bomber',
  'wcb-cashmere-scarf',
]);
const IRL_VECTOR_TOPS = new Set([
  'irl-waffle-knit-top',
  'wcb-heavy-tee',
  'wcb-long-sleeve',
]);
const IRL_VECTOR_BOTTOMS = new Set(['irl-lightwash-denim', 'wcb-mesh-shorts']);
const IRL_VECTOR_POUCH_ITEMS = new Set([
  'irl-suede-boots',
  'wcb-hoop-shoes',
  'irl-broadway-bandana',
  'irl-leather-belt',
  'wcb-ribbed-socks',
  'wcb-some-smooth',
]);

/**
 * Paints the order's actual purchased IRL clothing & accessories hanging INSIDE the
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

  // Classify purchased IRL items by slot so every garment hangs where it belongs IRL
  const purchasedMetas = order.itemIds
    .map((id) => ({ id, meta: getItemById(id), img: itemImages.get(id) ?? null }))
    .filter((entry) => Boolean(entry.meta));

  // Check for official Shopify merch pieces so they hang front-and-center inside the sleeve
  const officialMerchEntries = purchasedMetas.filter((p) => isOfficialMerchItem(p.id));
  const officialMerchTop = officialMerchEntries.find(
    (p) => p.meta?.merchCategory === 'long-sleeve-shirts' || p.meta?.category === 'tops'
  );
  const officialMerchOthers = officialMerchEntries.filter((p) => p !== officialMerchTop);
  const isOfficialMerchOrder = officialMerchEntries.length > 0;

  const outerItem = purchasedMetas.find(
    (p) => p.id === 'croc-blazer' && p.img
  );
  const shirtItem = purchasedMetas.find(
    (p) => p.id === 'tan-silk-shirt' && p.img
  );
  const trouserItem = purchasedMetas.find(
    (p) => p.id === 'croc-trousers' && p.img
  );

  const irlVectorOuter = purchasedMetas.find((p) => IRL_VECTOR_OUTERS.has(p.id));
  const irlVectorTop = purchasedMetas.find((p) => IRL_VECTOR_TOPS.has(p.id));
  const irlVectorBottoms = purchasedMetas.find((p) =>
    IRL_VECTOR_BOTTOMS.has(p.id)
  );

  const shoeItem = purchasedMetas.find(
    (p) => p.meta?.slot === 'shoes' && (p.img || IRL_VECTOR_POUCH_ITEMS.has(p.id))
  );
  const chainItem = purchasedMetas.find(
    (p) => p.meta?.slot === 'chain' && p.img
  );
  const eyewearItem = purchasedMetas.find(
    (p) => p.meta?.slot === 'eyewear' && p.img
  );
  const hatItem = purchasedMetas.find((p) => p.meta?.slot === 'hat' && p.img);

  const placedIds = new Set<string>();
  if (officialMerchTop) placedIds.add(officialMerchTop.id);
  if (isOfficialMerchOrder && !officialMerchTop) {
    officialMerchOthers.slice(0, 2).forEach((p) => placedIds.add(p.id));
  }
  if (outerItem) placedIds.add(outerItem.id);
  if (shirtItem) placedIds.add(shirtItem.id);
  if (trouserItem) placedIds.add(trouserItem.id);
  if (irlVectorOuter) placedIds.add(irlVectorOuter.id);
  if (irlVectorTop) placedIds.add(irlVectorTop.id);
  if (irlVectorBottoms) placedIds.add(irlVectorBottoms.id);
  if (shoeItem) placedIds.add(shoeItem.id);
  if (chainItem) placedIds.add(chainItem.id);
  if (eyewearItem) placedIds.add(eyewearItem.id);
  if (hatItem) placedIds.add(hatItem.id);

  const hasCustomOuter = Boolean(outerItem || irlVectorOuter);
  const hasCustomTop = Boolean(shirtItem || irlVectorTop || officialMerchTop);
  const isCasualIrlOutfit = Boolean(
    isOfficialMerchOrder || irlVectorOuter || irlVectorTop || irlVectorBottoms
  );

  // 1. Base pressed suit / shirt / trousers on hanger only for tailored pieces not already drawn
  if (!isCasualIrlOutfit) {
    drawPressedSuitOnHanger(
      ctx,
      w,
      h,
      order.colorwayId,
      Boolean(outerItem),
      Boolean(shirtItem),
      Boolean(trouserItem)
    );
  } else if (!isOfficialMerchOrder) {
    // If casual IRL order only has bottoms (e.g. boots + jeans), hang a crisp neutral tee above
    if (!hasCustomTop && !hasCustomOuter) {
      drawIrlTopOnHanger(ctx, w, 'irl-waffle-knit-top');
    }
  }

  // 1b. Real Shopify official merch photos hanging inside the dry-cleaner garment sleeve!
  if (officialMerchTop?.img) {
    drawContainedImage(ctx, officialMerchTop.img, w * 0.5, 392, 650, 560, true);
  } else if (isOfficialMerchOrder) {
    // e.g. Boxer Briefs 2-Pack or Bandana-only order: display the real Shopify photos large & centered
    const featured = officialMerchOthers.slice(0, 2);
    if (featured.length === 1 && featured[0].img) {
      drawContainedImage(ctx, featured[0].img, w * 0.5, 445, 540, 540, true);
    } else if (featured.length >= 2) {
      if (featured[0].img) {
        drawContainedImage(ctx, featured[0].img, w * 0.5, 315, 470, 340, true);
      }
      if (featured[1].img) {
        drawContainedImage(ctx, featured[1].img, w * 0.5, 645, 470, 340, true);
      }
    }
  }

  // 2. IRL Bottoms (photorealistic croc trousers OR light-wash bootcut denim / mesh shorts)
  if (trouserItem?.img) {
    drawContainedImage(ctx, trouserItem.img, w * 0.5, 760, 440, 490, true);
  } else if (irlVectorBottoms) {
    drawIrlBottomsOnHanger(ctx, w, irlVectorBottoms.id);
  }

  // 3. IRL Shirts & Knits (photorealistic silk shirt OR waffle knit / heavyweight tee / long sleeve)
  if (shirtItem?.img) {
    drawContainedImage(ctx, shirtItem.img, w * 0.5, 325, 360, 400, true);
  } else if (irlVectorTop) {
    drawIrlTopOnHanger(ctx, w, irlVectorTop.id);
  }

  // 4. IRL Outerwear (photorealistic croc blazer OR washed stone zip hoodie / leather bomber / cashmere scarf)
  if (outerItem?.img) {
    drawContainedImage(ctx, outerItem.img, w * 0.5, 375, 670, 560, true);
  } else if (irlVectorOuter) {
    drawIrlOuterOnHanger(ctx, w, irlVectorOuter.id);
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

  // 8. Remaining IRL pieces (boots, sneakers, loafers, bandana, leather belt, crew socks)
  // packed visibly inside a clear inner garment zip-pouch near the lower portion of the bag
  const extraItems = purchasedMetas.filter(
    (p) => !placedIds.has(p.id) && (p.img || IRL_VECTOR_POUCH_ITEMS.has(p.id))
  );

  const pouchItems = [
    ...extraItems,
    ...(shoeItem ? [shoeItem] : []),
  ].slice(0, 4);

  if (pouchItems.length > 0) {
    const pouchY = 678;
    const pouchH = 212;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(62, pouchY, w - 124, pouchH, 16);
    ctx.fill();
    ctx.stroke();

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
      const cx = 80 + slotW * (idx + 0.5);
      if (entry.img) {
        drawContainedImage(
          ctx,
          entry.img,
          cx,
          pouchY + pouchH * 0.54,
          Math.min(200, slotW - 14),
          162,
          true
        );
      } else if (IRL_VECTOR_POUCH_ITEMS.has(entry.id)) {
        drawIrlPouchItemIcon(ctx, entry.id, cx, pouchY + pouchH * 0.56);
      }
    });
    ctx.restore();
  }

  // 9. Clean lower inside-sleeve item manifest strip so physical IRL clothes are unmistakable
  const itemNames = purchasedMetas
    .map((p) => p.meta?.name)
    .filter((n): n is string => Boolean(n));
  if (itemNames.length > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(248, 252, 255, 0.9)';
    ctx.fillRect(54, h - 98, w - 108, 52);
    ctx.strokeStyle = 'rgba(7, 34, 107, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(54, h - 98, w - 108, 52);

    ctx.fillStyle = '#07226B';
    ctx.font = '700 15px "Space Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const manifestText = `IRL CLOTHES (${itemNames.length}): ${itemNames
      .slice(0, 3)
      .join(' · ')}`.slice(0, 50);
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
  ctx.fillText('IRL CLOTHES', bandX + 104, bandY + 168);
  ctx.fillText('PRESSED FIT', bandX + 104, bandY + 186);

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

