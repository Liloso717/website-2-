import { isPaintedOnModel } from './merchOnModel';
import {
  BackdropOption,
  EquippedItem,
  ModelPoseId,
  SlotKey,
  SuitColorway,
  WardrobeItem,
} from '../types/wardrobe';
import { CATEGORIES, getItemById } from '../data/wardrobe';
import {
  getFlatLayPieceDataUrl,
  isFlatLayPiece,
} from './flatLayExtractor';
import { ModelAngle } from './modelBaseExtractor';
import {
  DigitalTwinConfig,
  renderVirtualTryOnCanvas,
} from './virtualTryOnEngine';

const EXPORT_SLOT_ORDER: Record<SlotKey, number> = {
  wings: 0,
  'tattoo-chest': 1,
  'tattoo-sleeve': 2,
  'tattoo-neck': 3,
  'tattoo-hand': 4,
  socks: 5,
  shoes: 6,
  bottoms: 7,
  shirt: 8,
  outer: 9,
  belt: 10,
  chain: 11,
  wrist: 12,
  ring: 13,
  face: 14,
  eyewear: 15,
  hat: 16,
  bag: 17,
  free: 18,
};

export type SocialAspectFormat = 'story' | 'square' | 'feed';

export const SOCIAL_FORMATS: {
  id: SocialAspectFormat;
  label: string;
  ratioLabel: string;
  subtitle: string;
  width: number;
  height: number;
}[] = [
  {
    id: 'story',
    label: 'Story / Reels',
    ratioLabel: '9:16',
    subtitle: 'IG Stories, TikTok & Snap',
    width: 1080,
    height: 1920,
  },
  {
    id: 'feed',
    label: 'Portrait Post',
    ratioLabel: '4:5',
    subtitle: 'Instagram & Threads Feed',
    width: 1080,
    height: 1350,
  },
  {
    id: 'square',
    label: 'Square Post',
    ratioLabel: '1:1',
    subtitle: 'X, Feed & Profile Share',
    width: 1080,
    height: 1080,
  },
];

export interface SocialCardOptions {
  format: SocialAspectFormat;
  mode: 'outfit' | 'piece';
  focusPiece?: WardrobeItem | null;
  characterMedia: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | null;
  colorway: SuitColorway;
  backdrop: BackdropOption;
  equippedItems: EquippedItem[];
  totalPrice: number;
  editionTitle: string;
  dripScore?: number;
  dripTier?: string;
  digitalTwin?: DigitalTwinConfig | null;
  figurineOverrideDataUrl?: string | null;
  angle?: ModelAngle;
  poseId?: ModelPoseId;
}

export interface RenderedSocialCard {
  dataUrl: string;
  blob: Blob | null;
  filename: string;
  caption: string;
  width: number;
  height: number;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function paintStudioBackdrop(
  ctx: CanvasRenderingContext2D,
  backdrop: BackdropOption,
  width: number,
  height: number
) {
  if (backdrop.id === 'chrome-grid') {
    ctx.fillStyle = '#E8F1FC';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.14)';
    ctx.lineWidth = 2;
    for (let x = 0; x < width; x += 54) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += 54) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  } else if (backdrop.id === 'airbrush') {
    const grad = ctx.createRadialGradient(
      width / 2,
      height * 0.42,
      70,
      width / 2,
      height * 0.42,
      Math.max(width, height) * 0.65
    );
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.5, '#DBEAFE');
    grad.addColorStop(0.85, '#F3E8FF');
    grad.addColorStop(1, '#DBEAFE');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (backdrop.id === 'spotlight') {
    const grad = ctx.createRadialGradient(
      width / 2,
      height * 0.4,
      80,
      width / 2,
      height * 0.4,
      Math.max(width, height) * 0.65
    );
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.55, '#FEF9EB');
    grad.addColorStop(1, '#FDE68A');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (backdrop.id === 'magazine') {
    ctx.fillStyle = '#EBF2FA';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#0F172A';
    ctx.font = '800 96px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DRIP MONTHLY', width / 2, 162);
    ctx.fillStyle = '#64748B';
    ctx.font = '600 22px "Space Mono", monospace';
    ctx.fillText('ISSUE 00  ·  THEWCLUBBIGGS', width / 2, 204);
  } else if (backdrop.isCar) {
    const carBg = ctx.createLinearGradient(0, 0, 0, height);
    carBg.addColorStop(0, '#EDEEF1');
    carBg.addColorStop(0.55, '#FAFAFB');
    carBg.addColorStop(1, '#F2F2F4');
    ctx.fillStyle = carBg;
    ctx.fillRect(0, 0, width, height);
  } else {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#A5C7F2');
    bgGrad.addColorStop(0.42, '#D8E7FA');
    bgGrad.addColorStop(0.75, '#E7F1FD');
    bgGrad.addColorStop(1, '#B3D0F5');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    const spotGrad = ctx.createRadialGradient(
      width / 2,
      height * 0.45,
      40,
      width / 2,
      height * 0.45,
      width * 0.62
    );
    spotGrad.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
    spotGrad.addColorStop(0.55, 'rgba(240, 247, 255, 0.45)');
    spotGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = spotGrad;
    ctx.fillRect(0, 0, width, height);
  }
}

export function buildSocialCaption(options: SocialCardOptions): string {
  if (options.mode === 'piece' && options.focusPiece) {
    const p = options.focusPiece;
    const catLabel =
      CATEGORIES.find((c) => c.id === p.category)?.label ?? p.category;
    return [
      `${p.name} — $${p.price.toLocaleString()} (${catLabel})`,
      `${p.tagline}`,
      `Styled in Mrbiggs717o Wardrobe · TheWclubbiggs`,
      `#TheWclubbiggs #Mrbiggs717o #FitCheck #Streetwear`,
    ].join('\n');
  }

  const pieceNames = options.equippedItems
    .map((eq) => getItemById(eq.itemId)?.name)
    .filter((n): n is string => Boolean(n));

  const piecesLine =
    pieceNames.length > 0
      ? `Pieces: ${pieceNames.join(' · ')}`
      : `Signature ${options.colorway.name} Suit`;

  const dripLine =
    typeof options.dripScore === 'number' && options.dripTier
      ? `Drip Score: ${options.dripScore}/100 (${options.dripTier}) · `
      : '';

  return [
    `${options.editionTitle} — $${options.totalPrice.toLocaleString()}`,
    piecesLine,
    `${dripLine}${options.colorway.name} Suit`,
    `Styled on TheWclubbiggs #TheWclubbiggs #Mrbiggs717o #FitCheck`,
  ].join('\n');
}

/**
 * Renders a crisp high-resolution social sharing graphic for either an entire
 * styled outfit OR a single spotlight wardrobe piece in 9:16, 4:5, or 1:1.
 */
export async function renderSocialCard(
  options: SocialCardOptions
): Promise<RenderedSocialCard | null> {
  const fmt =
    SOCIAL_FORMATS.find((f) => f.id === options.format) ?? SOCIAL_FORMATS[0];
  const { width, height } = fmt;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  paintStudioBackdrop(ctx, options.backdrop, width, height);

  if (options.mode === 'outfit' && options.backdrop.isCar && options.backdrop.imageSrc) {
    const carImg = await loadImage(options.backdrop.imageSrc);
    if (carImg && carImg.naturalWidth > 0 && carImg.naturalHeight > 0) {
      const carZoneTop = 120;
      const carZoneH = height - 276 - carZoneTop;
      const isTealSupercar = options.backdrop.id === 'car-teal-supercar';
      const maxW = isTealSupercar ? width * 1.18 : width * 0.96;
      const maxH = carZoneH * 0.68;
      const scale = Math.min(maxW / carImg.naturalWidth, maxH / carImg.naturalHeight);
      const drawW = carImg.naturalWidth * scale;
      const drawH = carImg.naturalHeight * scale;
      const drawX = (width - drawW) / 2 - (isTealSupercar ? width * 0.13 : 0);
      const drawY = carZoneTop + carZoneH - drawH - 12;
      ctx.save();
      ctx.drawImage(carImg, drawX, drawY, drawW, drawH);
      ctx.restore();
    }
  }

  // Top editorial studio bar (clean unboxed branding)
  ctx.save();
  ctx.fillStyle = '#07226B';
  ctx.font = '800 34px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('THEWCLUBBIGGS', 60, 74);

  ctx.fillStyle = '#1D4ED8';
  ctx.font = '700 22px "Space Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(
    options.mode === 'piece' ? 'PIECE SPOTLIGHT' : 'DRESS UP FIT CHECK',
    width - 60,
    74
  );
  ctx.restore();

  const cardBottomPad = 56;
  const footerCardH = options.mode === 'piece' ? 210 : 220;
  const footerCardY = height - footerCardH - cardBottomPad;
  const stageTop = 120;
  const stageHeight = footerCardY - stageTop - 24;

  if (options.mode === 'piece' && options.focusPiece) {
    // SINGLE PIECE SPOTLIGHT CARD
    const piece = options.focusPiece;
    const catLabel =
      CATEGORIES.find((c) => c.id === piece.category)?.label ?? piece.category;

    // Soft spotlight pedestal ring behind piece
    ctx.save();
    const glowCenterY = stageTop + stageHeight * 0.5;
    const glowR = Math.min(width * 0.42, stageHeight * 0.42);
    const halo = ctx.createRadialGradient(
      width / 2,
      glowCenterY,
      20,
      width / 2,
      glowCenterY,
      glowR
    );
    halo.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
    halo.addColorStop(0.65, 'rgba(124, 245, 181, 0.32)');
    halo.addColorStop(1, 'rgba(124, 245, 181, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(width / 2, glowCenterY, glowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const pieceSrc = isFlatLayPiece(piece.id)
      ? await getFlatLayPieceDataUrl(piece.id)
      : (await import('../three/thumbnailRenderer3D')).get3DItemThumbnail(piece.id);
    if (pieceSrc) {
      const img = await loadImage(pieceSrc);
      if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
        const maxW = width * 0.72;
        const maxH = stageHeight * 0.78;
        const fitRatio = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
        const drawW = img.naturalWidth * fitRatio;
        const drawH = img.naturalHeight * fitRatio;
        ctx.save();
        ctx.shadowColor = 'rgba(7, 34, 107, 0.22)';
        ctx.shadowBlur = 44;
        ctx.shadowOffsetY = 22;
        ctx.drawImage(
          img,
          (width - drawW) / 2,
          stageTop + (stageHeight - drawH) / 2,
          drawW,
          drawH
        );
        ctx.restore();
      }
    }

    // Crisp site-UI green & royal-blue signature footer card
    ctx.save();
    const cardGrad = ctx.createLinearGradient(0, footerCardY, 0, footerCardY + footerCardH);
    cardGrad.addColorStop(0, '#7CF5B5');
    cardGrad.addColorStop(1, '#32DE84');
    drawRoundedRect(ctx, 56, footerCardY, width - 112, footerCardH, 34);
    ctx.fillStyle = cardGrad;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#07226B';
    ctx.stroke();

    ctx.fillStyle = '#0E38A3';
    ctx.font = '700 22px "Space Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `MRBIGGS717O WARDROBE  ·  ${catLabel.toUpperCase()}`,
      92,
      footerCardY + 48
    );

    ctx.fillStyle = '#051A52';
    ctx.font = '800 48px "Bricolage Grotesque", sans-serif';
    ctx.fillText(piece.name, 92, footerCardY + 104);

    ctx.fillStyle = '#0D3396';
    ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(piece.tagline.slice(0, 50), 92, footerCardY + 158);

    ctx.fillStyle = '#051A52';
    ctx.font = '700 44px "Space Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`$${piece.price.toLocaleString()}`, width - 92, footerCardY + 106);
    ctx.restore();
  } else {
    // FULL OUTFIT SOCIAL CARD (Shirtless Square-Calibrated Hero + Layered Flat-Lay & 3D Pieces)
    const heroBoxSize = Math.min(width * 0.92, stageHeight * 0.96);
    const heroBoxW = heroBoxSize;
    const heroBoxH = heroBoxSize;
    const heroBoxY = stageTop + (stageHeight - heroBoxH) / 2;
    const spineBoxW = heroBoxH * (3 / 5);
    const spineBoxX = (width - spineBoxW) / 2;

    const drawLayerItems = async (layer: 'behind' | 'front') => {
      const items = options.equippedItems
        .filter((eq) => {
          const meta = getItemById(eq.itemId);
          // Flat-lay clothing & jewelry pieces are tailored directly onto the Virtual Try-On hero canvas
          return meta && meta.zLayer === layer && !isPaintedOnModel(eq.itemId, options.equippedItems);
        })
        .sort((a, b) => {
          const metaA = getItemById(a.itemId);
          const metaB = getItemById(b.itemId);
          const orderA = metaA ? EXPORT_SLOT_ORDER[metaA.slot] ?? 10 : 10;
          const orderB = metaB ? EXPORT_SLOT_ORDER[metaB.slot] ?? 10 : 10;
          if (orderA !== orderB) return orderA - orderB;
          return a.zIndex - b.zIndex;
        });

      if (items.length === 0) return;
      const { get3DItemThumbnail } = await import('../three/thumbnailRenderer3D');

      for (const eq of items) {
        const meta = getItemById(eq.itemId);
        if (!meta) continue;
        const assetUrl = get3DItemThumbnail(eq.itemId);
        if (!assetUrl) continue;
        const img = await loadImage(assetUrl);
        if (!img || !img.naturalWidth || !img.naturalHeight) continue;

        ctx.save();
        const targetSize = (meta.baseWidthPct / 100) * spineBoxW * eq.scale * 1.15;
        const cx = spineBoxX + (eq.x / 100) * spineBoxW;
        const cy = heroBoxY + (eq.y / 100) * heroBoxH;
        ctx.translate(cx, cy);
        ctx.rotate((eq.rotation * Math.PI) / 180);
        if (eq.flipped) ctx.scale(-1, 1);
        ctx.drawImage(img, -targetSize / 2, -targetSize / 2, targetSize, targetSize);
        ctx.restore();
      }
    };

    // Subtle grounded pedestal shadow under hero
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.beginPath();
    ctx.ellipse(
      width / 2,
      heroBoxY + heroBoxH - 14,
      spineBoxW * 0.44,
      20,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();

    await drawLayerItems('behind');

    // Render crisp unified Virtual Try-On canvas OR redressed 3D Figurine Try-On look
    let mediaSource:
      | HTMLImageElement
      | HTMLVideoElement
      | HTMLCanvasElement
      | null = options.figurineOverrideDataUrl
      ? await loadImage(options.figurineOverrideDataUrl)
      : await renderVirtualTryOnCanvas(
          options.equippedItems,
          options.colorway.id,
          options.digitalTwin,
          options.angle ?? 'front',
          options.poseId ?? 'default'
        );
    let isTransparentCanvas =
      Boolean(options.figurineOverrideDataUrl) ||
      mediaSource instanceof HTMLCanvasElement;
    if (!mediaSource) {
      mediaSource = options.characterMedia;
      isTransparentCanvas = mediaSource instanceof HTMLCanvasElement;
    }

    if (mediaSource) {
      const mediaW =
        mediaSource instanceof HTMLVideoElement
          ? mediaSource.videoWidth || 600
          : mediaSource instanceof HTMLCanvasElement
          ? mediaSource.width || 600
          : mediaSource.naturalWidth || 600;
      const mediaH =
        mediaSource instanceof HTMLVideoElement
          ? mediaSource.videoHeight || 600
          : mediaSource instanceof HTMLCanvasElement
          ? mediaSource.height || 600
          : mediaSource.naturalHeight || 600;

      const ratio = Math.min(heroBoxW / mediaW, heroBoxH / mediaH);
      const drawW = mediaW * ratio;
      const drawH = mediaH * ratio;
      const drawX = (width - drawW) / 2;
      const drawY = heroBoxY + (heroBoxH - drawH) / 2;

      ctx.save();
      ctx.globalCompositeOperation = isTransparentCanvas ? 'source-over' : 'multiply';
      ctx.drawImage(mediaSource, drawX, drawY, drawW, drawH);
      ctx.restore();
    }

    await drawLayerItems('front');

    // Crisp site-UI green & royal-blue outfit summary card
    ctx.save();
    const cardGrad = ctx.createLinearGradient(0, footerCardY, 0, footerCardY + footerCardH);
    cardGrad.addColorStop(0, '#7CF5B5');
    cardGrad.addColorStop(1, '#32DE84');
    drawRoundedRect(ctx, 56, footerCardY, width - 112, footerCardH, 34);
    ctx.fillStyle = cardGrad;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#07226B';
    ctx.stroke();

    const equippedNames = options.equippedItems
      .map((eq) => getItemById(eq.itemId)?.name)
      .filter((n): n is string => Boolean(n));

    const metaTop = [
      `${options.colorway.name.toUpperCase()} SUIT`,
      typeof options.dripScore === 'number' && options.dripTier
        ? `DRIP ${options.dripScore}/100 · ${options.dripTier.toUpperCase()}`
        : `${Math.max(1, equippedNames.length)} PCS`,
    ].join('  ·  ');

    ctx.fillStyle = '#0E38A3';
    ctx.font = '700 21px "Space Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(metaTop.slice(0, 48), 92, footerCardY + 46);

    ctx.fillStyle = '#051A52';
    ctx.font = '800 42px "Bricolage Grotesque", sans-serif';
    ctx.fillText(options.editionTitle.slice(0, 26), 92, footerCardY + 104);

    ctx.fillStyle = '#0D3396';
    ctx.font = '600 23px "Plus Jakarta Sans", sans-serif';
    const piecesSummary =
      equippedNames.length > 0
        ? equippedNames.slice(0, 4).join(' + ')
        : 'Classic Signature Executive Fit';
    ctx.fillText(piecesSummary.slice(0, 52), 92, footerCardY + 162);

    ctx.fillStyle = '#051A52';
    ctx.font = '700 42px "Space Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(
      `$${options.totalPrice.toLocaleString()}`,
      width - 92,
      footerCardY + 106
    );
    ctx.restore();
  }

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  const slug =
    options.mode === 'piece' && options.focusPiece
      ? options.focusPiece.id
      : 'outfit';
  const filename = `thewclubbiggs-${slug}-${fmt.id}-${Date.now()}.png`;
  const caption = buildSocialCaption(options);

  return { dataUrl, blob, filename, caption, width, height };
}

