import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { EquippedItem } from '../types/wardrobe';
import { getItemById } from '../data/wardrobe';
import {
  AvatarModelBaseId,
  getModelBaseZoomCanvas,
  MODEL_BASE_ZOOM_SPECS,
} from '../utils/modelBaseExtractor';
import { releaseCanvas } from '../utils/mobilePerf';
import { ItemArtwork } from './ItemArtwork';

interface ModelBaseZoomStageProps {
  modelBaseId: AvatarModelBaseId;
  equippedItems: EquippedItem[];
  onExitZoom?: () => void;
  compact?: boolean;
}

const ZOOM_VISIBLE_SLOTS = new Set(['hat', 'eyewear', 'chain']);

export const ModelBaseZoomStage: React.FC<ModelBaseZoomStageProps> = ({
  modelBaseId,
  equippedItems,
  onExitZoom,
  compact = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);
  const [isMacroZoom, setIsMacroZoom] = useState(false);
  const [focusOrigin, setFocusOrigin] = useState<{ x: number; y: number }>({
    x: 50,
    y: 38,
  });
  const [activeSpecIdx, setActiveSpecIdx] = useState<number | null>(null);

  const [showAltLook, setShowAltLook] = useState(false);
  const baseConfig = MODEL_BASE_ZOOM_SPECS[modelBaseId];
  const altLook = baseConfig.altLook;
  const usingAlt = showAltLook && !!altLook;
  const config = usingAlt
    ? {
        ...baseConfig,
        editionTitle: altLook!.editionTitle,
        specs: altLook!.specs,
        anchors: altLook!.anchors,
      }
    : baseConfig;

  useEffect(() => {
    setShowAltLook(false);
  }, [modelBaseId]);

  useEffect(() => {
    let active = true;
    setReady(false);
    setActiveSpecIdx(null);

    getModelBaseZoomCanvas(modelBaseId, undefined, usingAlt)
      .then((rendered) => {
        if (!active || !rendered || !canvasRef.current) return;
        const target = canvasRef.current;
        if (target.width !== rendered.width || target.height !== rendered.height) {
          target.width = rendered.width;
          target.height = rendered.height;
        }
        const ctx = target.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, target.width, target.height);
        ctx.drawImage(rendered, 0, 0);
        setReady(true);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [modelBaseId, usingAlt]);

  useEffect(() => {
    const canvas = canvasRef.current;
    return () => {
      releaseCanvas(canvas);
    };
  }, []);

  useEffect(() => {
    if (!onExitZoom) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isMacroZoom) {
          setIsMacroZoom(false);
          setActiveSpecIdx(null);
        } else {
          onExitZoom();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onExitZoom, isMacroZoom]);

  const zoomAccessories = useMemo(() => {
    return equippedItems
      .map((eq) => {
        const meta = getItemById(eq.itemId);
        if (!meta || !ZOOM_VISIBLE_SLOTS.has(meta.slot)) return null;
        const slotKey = meta.slot as 'hat' | 'eyewear' | 'chain';
        const anchor = config.anchors[slotKey];
        return { eq, meta, anchor };
      })
      .filter(
        (
          entry
        ): entry is {
          eq: EquippedItem;
          meta: NonNullable<ReturnType<typeof getItemById>>;
          anchor: { x: number; y: number; widthPct: number };
        } => entry !== null
      );
  }, [equippedItems, config]);

  const specCells = useMemo(() => {
    const liveOverrides = new Map<string, string>();
    for (const { meta } of zoomAccessories) {
      if (meta.slot === 'hat') liveOverrides.set('Cap', meta.name);
      if (meta.slot === 'eyewear') liveOverrides.set('Shades', meta.name);
      if (meta.slot === 'chain') liveOverrides.set('Bling', meta.name);
    }

    return config.specs.map((spec) => {
      if (spec.label === 'Cap' && liveOverrides.has('Cap')) {
        return { ...spec, label: 'Headwear', value: liveOverrides.get('Cap')! };
      }
      if (
        (spec.label === 'Shades' ||
          spec.label === 'Eyes' ||
          spec.label === 'Glasses') &&
        liveOverrides.has('Shades')
      ) {
        return { ...spec, label: 'Shades', value: liveOverrides.get('Shades')! };
      }
      if (
        (spec.label === 'Build' || spec.label === 'Knit') &&
        liveOverrides.has('Bling')
      ) {
        return { ...spec, label: 'Bling', value: liveOverrides.get('Bling')! };
      }
      return spec;
    });
  }, [config.specs, zoomAccessories]);

  const handlePortraitPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isMacroZoom || !frameRef.current) return;
    const rect = frameRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.max(12, Math.min(88, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(10, Math.min(90, ((e.clientY - rect.top) / rect.height) * 100));
    setFocusOrigin({ x, y });
  };

  const handlePortraitClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (frameRef.current && !isMacroZoom) {
      const rect = frameRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const x = Math.max(15, Math.min(85, ((e.clientX - rect.left) / rect.width) * 100));
        const y = Math.max(12, Math.min(88, ((e.clientY - rect.top) / rect.height) * 100));
        setFocusOrigin({ x, y });
      }
    }
    setActiveSpecIdx(null);
    setIsMacroZoom((prev) => !prev);
  };

  return (
    <motion.div
      key={modelBaseId}
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      onPointerDown={(e) => e.stopPropagation()}
      className="relative w-full h-full flex flex-col items-center justify-end overflow-hidden select-none"
    >
      {/* Subtle Studio Rim Halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <div className="w-[340px] sm:w-[480px] h-[340px] sm:h-[480px] rounded-full bg-white/45 blur-3xl" />
      </div>

      {/* Full-Height Unobstructed 3:4 Up-Close Character Detail Portrait */}
      <div
        ref={frameRef}
        onClick={handlePortraitClick}
        onPointerMove={handlePortraitPointerMove}
        title={isMacroZoom ? 'Click to reset 1x portrait' : 'Click to inspect 1.6x macro detail'}
        className={`relative z-10 w-full flex-1 min-h-0 flex items-end justify-center overflow-hidden ${
          isMacroZoom ? 'cursor-zoom-out' : 'cursor-zoom-in'
        }`}
      >
        <div
          style={{
            transform: isMacroZoom ? 'scale(1.62)' : 'scale(1)',
            transformOrigin: `${focusOrigin.x}% ${focusOrigin.y}%`,
          }}
          className="relative h-full max-w-full aspect-[3/4] flex items-end justify-center transition-transform duration-200 ease-out will-change-transform"
        >
          <canvas
            ref={canvasRef}
            role="img"
            aria-label={`${config.label} ${config.editionTitle} up-close character detail`}
            style={{ opacity: ready ? 1 : 0 }}
            className="relative z-10 h-full w-full object-contain transition-opacity duration-200 drop-shadow-[0_14px_24px_rgba(24,38,68,0.18)]"
          />

          {/* Live Equipped Headwear, Shades & Bling anchored to close-up portrait */}
          {zoomAccessories.map(({ eq, meta, anchor }) => (
            <div
              key={eq.instanceId}
              style={{
                left: `${anchor.x}%`,
                top: `${anchor.y}%`,
                width: `${anchor.widthPct * Math.max(0.8, Math.min(1.25, eq.scale))}%`,
                zIndex: meta.slot === 'hat' ? 24 : meta.slot === 'eyewear' ? 22 : 18,
                transform: `translate(-50%, -50%) rotate(${eq.rotation}deg) scaleX(${
                  eq.flipped ? -1 : 1
                })`,
              }}
              className="pointer-events-none absolute"
            >
              <ItemArtwork
                itemId={eq.itemId}
                onBody
                className="w-full h-auto block drop-shadow-[0_8px_14px_rgba(0,0,0,0.28)]"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Slim Single-Row Character Detail Strip Strictly Below Portrait (Zero Overlap) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative z-20 w-full shrink-0 border-t border-[#1B1815]/10 bg-white/90 backdrop-blur-sm ${
          compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
        }`}
      >
        {/* One swipeable row (no wrapping) so the portrait keeps its height;
            the close-up look switch lives here instead of over the head. */}
        <div className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {altLook && (
            <div
              role="group"
              aria-label="Switch close-up look"
              className="shrink-0 p-0.5 rounded-full bg-white border border-[#1B1815]/15 inline-flex items-center gap-0.5"
            >
              {[
                { alt: false, label: altLook.defaultToggleLabel },
                { alt: true, label: altLook.toggleLabel },
              ].map((opt) => {
                const active = usingAlt === opt.alt;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      if (active) return;
                      setIsMacroZoom(false);
                      setActiveSpecIdx(null);
                      setShowAltLook(opt.alt);
                    }}
                    className={`h-7 px-2.5 rounded-full text-[11px] font-extrabold whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#111111] text-white'
                        : 'text-[#3F3A34] hover:text-[#111111]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}
          {specCells.map((cell, idx) => {
            const isSelected = activeSpecIdx === idx && isMacroZoom;
            return (
              <button
                key={cell.label}
                type="button"
                onClick={() => {
                  if (isSelected) {
                    setIsMacroZoom(false);
                    setActiveSpecIdx(null);
                  } else {
                    setFocusOrigin({ x: cell.focusX, y: cell.focusY });
                    setIsMacroZoom(true);
                    setActiveSpecIdx(idx);
                  }
                }}
                aria-pressed={isSelected}
                className={`h-7 px-2.5 rounded-full inline-flex items-center gap-1 text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#111111] text-white'
                    : 'bg-[#1B1815]/5 hover:bg-[#1B1815]/10 text-[#111111]'
                }`}
              >
                <span className={isSelected ? 'text-white/75' : 'text-[#6B6258]'}>
                  {cell.label}
                </span>
                <span aria-hidden="true">·</span>
                <span>{cell.value}</span>
              </button>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
};
