import React, { useEffect, useState } from 'react';
import { EquippedItem, ModelPoseId, SuitColorwayId } from '../types/wardrobe';
import { getItemById } from '../data/wardrobe';
import { isPaintedOnModel } from '../utils/merchOnModel';
import {
  DigitalTwinConfig,
  renderVirtualTryOnCanvas,
} from '../utils/virtualTryOnEngine';
import { AvatarModelBaseId, ModelAngle } from '../utils/modelBaseExtractor';
import { ItemArtwork } from './ItemArtwork';
import { isMobileOrLowMemDevice, releaseCanvas } from '../utils/mobilePerf';

const thumbDataUrlCache = new Map<string, string>();
const inflightThumbPromises = new Map<string, Promise<string | null>>();
let thumbRenderChain: Promise<unknown> = Promise.resolve();

async function renderCachedThumbDataUrl(
  cacheKey: string,
  equippedItems: EquippedItem[],
  colorwayId: SuitColorwayId,
  digitalTwin: DigitalTwinConfig | null,
  angle: ModelAngle,
  poseId: ModelPoseId,
  modelBaseId: AvatarModelBaseId,
  renderHeight?: number
): Promise<string | null> {
  const existing = thumbDataUrlCache.get(cacheKey);
  if (existing) return existing;

  const inflight = inflightThumbPromises.get(cacheKey);
  if (inflight) return inflight;

  const runWork = async (): Promise<string | null> => {
    const rendered = await renderVirtualTryOnCanvas(
      equippedItems,
      colorwayId,
      digitalTwin,
      angle,
      poseId,
      modelBaseId
    );
    if (!rendered || !rendered.width || !rendered.height) return null;

    // Downscale cleanly to crisp editorial thumbnail dimensions for instant grid rendering
    const maxH = renderHeight ?? (isMobileOrLowMemDevice() ? 280 : 440);
    const scale = Math.min(1, maxH / rendered.height);
    const outW = Math.max(2, Math.round(rendered.width * scale));
    const outH = Math.max(2, Math.round(rendered.height * scale));
    const out = document.createElement('canvas');
    out.width = outW;
    out.height = outH;
    const ctx = out.getContext('2d');
    if (!ctx) {
      releaseCanvas(out);
      return null;
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(rendered, 0, 0, outW, outH);

    const url = out.toDataURL('image/png');
    releaseCanvas(out);
    thumbDataUrlCache.set(cacheKey, url);
    return url;
  };

  // Serialize thumbnail canvas synthesis so 12 Lookbook cards never spike mobile RAM concurrently
  const task = thumbRenderChain.then(runWork, runWork);
  thumbRenderChain = task.catch(() => {});

  inflightThumbPromises.set(cacheKey, task);
  const res = await task;
  inflightThumbPromises.delete(cacheKey);
  return res;
}

interface LookbookFigureThumbProps {
  equippedItems: EquippedItem[];
  colorwayId: SuitColorwayId;
  digitalTwin?: DigitalTwinConfig | null;
  angle?: ModelAngle;
  poseId?: ModelPoseId;
  modelBaseId?: AvatarModelBaseId;
  alt: string;
  className?: string;
  /** Pixel height to render at, for showing the figure larger than a thumbnail */
  renderHeight?: number;
}

/**
 * Lightweight cached full-body dressed figure renderer for luxury editorial
 * contact sheets (Lookbook right-page 4x3 grid & WClub Social 3D Looks Grid).
 */
export const LookbookFigureThumb: React.FC<LookbookFigureThumbProps> = ({
  equippedItems,
  colorwayId,
  digitalTwin = null,
  angle = 'front',
  poseId = 'relaxed-stand',
  modelBaseId = 'base-1',
  alt,
  className = '',
  renderHeight,
}) => {
  const twinKey = digitalTwin
    ? `${digitalTwin.id}:${digitalTwin.removeBg ? 'cut' : 'full'}:${digitalTwin.fitProfile}`
    : `mrbiggs:${modelBaseId}`;
  const cacheKey = `${renderHeight ? `h${renderHeight}:` : ''}${twinKey}:${angle}:${poseId}:${colorwayId}:${equippedItems
    .map((e) => e.itemId)
    .sort()
    .join(',')}`;

  const [src, setSrc] = useState<string | null>(
    () => thumbDataUrlCache.get(cacheKey) ?? null
  );

  useEffect(() => {
    const cached = thumbDataUrlCache.get(cacheKey);
    if (cached) {
      setSrc(cached);
      return;
    }
    let active = true;
    renderCachedThumbDataUrl(
      cacheKey,
      equippedItems,
      colorwayId,
      digitalTwin,
      angle,
      poseId,
      modelBaseId,
      renderHeight
    ).then((url) => {
      if (active && url) setSrc(url);
    });
    return () => {
      active = false;
    };
  }, [cacheKey, equippedItems, colorwayId, digitalTwin, angle, poseId, modelBaseId, renderHeight]);

  const extraAccessories = equippedItems.filter(
    (eq) => !isPaintedOnModel(eq.itemId, equippedItems)
  );

  return (
    <div
      className={`relative h-full w-full flex items-end justify-center select-none pointer-events-none ${className}`}
    >
      {src ? (
        <div className="relative h-full aspect-[3/5] max-w-full flex items-end justify-center">
          <img
            src={src}
            alt={alt}
            draggable={false}
            className="h-full w-auto max-w-full object-contain"
          />
          {extraAccessories.map((eq) => {
            const meta = getItemById(eq.itemId);
            if (!meta) return null;
            return (
              <div
                key={eq.instanceId}
                style={{
                  left: `${eq.x}%`,
                  top: `${eq.y}%`,
                  width: `${meta.baseWidthPct}%`,
                  zIndex: meta.zLayer === 'behind' ? 2 : 12 + eq.zIndex,
                  transform: `translate(-50%, -50%) scale(${eq.scale}) rotate(${
                    eq.rotation
                  }deg) scaleX(${eq.flipped ? -1 : 1})`,
                }}
                className="absolute pointer-events-none"
              >
                <ItemArtwork itemId={eq.itemId} onBody className="w-full h-auto block" />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="h-[78%] w-10 rounded-full bg-neutral-100 animate-pulse" />
      )}
    </div>
  );
};
