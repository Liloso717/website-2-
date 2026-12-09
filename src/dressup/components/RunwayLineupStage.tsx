import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  Pause,
  Play,
  RotateCw,
  ShoppingBag,
  SlidersHorizontal,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BackdropId,
  EquippedItem,
  ModelPoseId,
  PresetLook,
  SuitColorwayId,
  WardrobeItem,
} from '../types/wardrobe';
import { getColorwayById, getItemById } from '../data/wardrobe';
import { isFlatLayPiece } from '../utils/flatLayExtractor';
import {
  AvatarModelBaseId,
  MODEL_TURNTABLE_ANGLES,
  ModelAngle,
} from '../utils/modelBaseExtractor';
import { DigitalTwinConfig } from '../utils/virtualTryOnEngine';
import { VirtualTryOnHeroCanvas } from './VirtualTryOnHeroCanvas';
import { ItemArtwork } from './ItemArtwork';
import { LookbookFigureThumb } from './LookbookFigureThumb';

export interface RunwayQueueLook {
  id: string;
  name: string;
  colorwayId: SuitColorwayId;
  backdropId: BackdropId;
  itemIds: string[];
  equippedItems: EquippedItem[];
  isUserLive: boolean;
  preset?: PresetLook;
}

interface RunwayLineupStageProps {
  looks: RunwayQueueLook[];
  activeIndex: number;
  onSelectLookIndex: (index: number) => void;
  onStepLook: (delta: -1 | 1) => void;
  servedHeroCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  digitalTwin?: DigitalTwinConfig | null;
  modelBaseId?: AvatarModelBaseId;
  favoriteIds: string[];
  onToggleFavorite: (itemId: string) => void;
  onShopLook: (look: RunwayQueueLook) => void;
  onStyleLookOnTurntable: (look: RunwayQueueLook) => void;
  onTryPieceOnTurntable: (item: WardrobeItem, baseLook: RunwayQueueLook) => void;
  onTickSound: () => void;
}

type WalkPhase = 'approach' | 'mark' | 'turn' | 'exit';

const APPROACH_MS = 3100;
const MARK_MS = 2100;
const TURN_MS = 2400;
const EXIT_MS = 1800;
const TOTAL_CYCLE_MS = APPROACH_MS + MARK_MS + TURN_MS + EXIT_MS; // 9400ms
const MARK_REST_MS = APPROACH_MS + 450; // Clean pose frame when paused

const RUNWAY_MARK_POSES: ModelPoseId[] = [
  'hip-pop',
  'chain-flex',
  'shades-adjust',
  'bboy-cross',
  'relaxed-stand',
];

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function easeInCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * c;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function formatPrice(amount: number): string {
  if (!amount || amount <= 0) return 'N/A';
  return `$${amount.toLocaleString('en-US')}`;
}

/** Subtle SVG paper grain data URI for the tactile "THE WEARS" editorial left spread */
const PAPER_GRAIN_BG =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160' viewBox='0 0 160 160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='0.055'/%3E%3C/svg%3E\")";

/** Iconic "THE WEARS" toggle emblem from editorial streetwear fit breakdowns */
const TheWearsToggleMark: React.FC<{ compact?: boolean }> = ({ compact }) => (
  <span
    aria-hidden="true"
    className={`inline-flex items-center rounded-full bg-[#0E0E0E] border-[1.5px] border-[#0E0E0E] shrink-0 ${
      compact ? 'w-6 h-3.5 p-[2px]' : 'w-8 h-4.5 p-[2px]'
    }`}
  >
    <span
      className={`rounded-full bg-[#F5F4F0] block ${
        compact ? 'w-2 h-2' : 'w-3 h-3'
      }`}
    />
  </span>
);

export const RunwayLineupStage: React.FC<RunwayLineupStageProps> = ({
  looks,
  activeIndex,
  onSelectLookIndex,
  onStepLook,
  servedHeroCanvasRef,
  digitalTwin = null,
  modelBaseId = 'base-1',
  favoriteIds,
  onToggleFavorite,
  onShopLook,
  onStyleLookOnTurntable,
  onTryPieceOnTurntable,
  onTickSound,
}) => {
  const reducedMotion = useMemo(() => prefersReducedMotion(), []);
  const [isPlaying, setIsPlaying] = useState(!reducedMotion);
  const [cycleMs, setCycleMs] = useState(reducedMotion ? MARK_REST_MS : 0);
  const [manualAngleIdx, setManualAngleIdx] = useState<number | null>(null);

  const cycleMsRef = useRef(cycleMs);
  cycleMsRef.current = cycleMs;

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const onStepLookRef = useRef(onStepLook);
  onStepLookRef.current = onStepLook;

  const activeLook = looks[activeIndex] ?? looks[0];
  const colorway = getColorwayById(activeLook.colorwayId);

  // Reset walk cycle whenever the active look changes
  useEffect(() => {
    setManualAngleIdx(null);
    const startMs = !isPlaying || reducedMotion ? MARK_REST_MS : 0;
    cycleMsRef.current = startMs;
    setCycleMs(startMs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, reducedMotion]);

  // Live runway walk loop
  useEffect(() => {
    if (!isPlaying || reducedMotion) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(64, Math.max(0, now - lastTs));
      lastTs = now;
      const nextMs = cycleMsRef.current + dt;

      if (nextMs >= TOTAL_CYCLE_MS) {
        cycleMsRef.current = 0;
        setCycleMs(0);
        if (looks.length > 1) {
          onStepLookRef.current(1);
        }
      } else {
        cycleMsRef.current = nextMs;
        setCycleMs(nextMs);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, reducedMotion, looks.length]);

  // Compute walking model kinematics, pose, and angle from cycleMs
  const walkState = useMemo(() => {
    if (manualAngleIdx !== null) {
      return {
        phase: 'mark' as WalkPhase,
        phaseLabel: '360° INSPECT',
        scale: 1,
        yPct: 0,
        opacity: 1,
        strideBobPx: 0,
        hipSwayDeg: 0,
        hipShiftPx: 0,
        shadowScale: 1,
        spotlightBloom: 0.45,
        angle: MODEL_TURNTABLE_ANGLES[manualAngleIdx] as ModelAngle,
        poseId: 'default' as ModelPoseId,
      };
    }

    const t = cycleMs;

    if (t < APPROACH_MS) {
      const p = easeOutCubic(t / APPROACH_MS);
      const stepRad = (t / 1000) * 1.95 * Math.PI;
      const stride = Math.sin(stepRad);
      const lift = Math.abs(stride);
      const settle = p > 0.88 ? Math.max(0, 1 - (p - 0.88) / 0.12) : 1;
      return {
        phase: 'approach' as WalkPhase,
        phaseLabel: 'WALKING RUNWAY',
        scale: 0.44 + p * 0.56,
        yPct: -29 * (1 - p),
        opacity: Math.min(1, 0.22 + (t / 700) * 0.78),
        strideBobPx: -lift * (4.5 + p * 4.5) * settle,
        hipSwayDeg: stride * 1.75 * settle,
        hipShiftPx: stride * (1.8 + p * 2.6) * settle,
        shadowScale: 0.52 + p * 0.48 - lift * 0.05 * settle,
        spotlightBloom: 0.12 + p * 0.48,
        angle: 'front' as ModelAngle,
        poseId: 'relaxed-stand' as ModelPoseId,
      };
    }

    if (t < APPROACH_MS + MARK_MS) {
      const local = t - APPROACH_MS;
      const flash = local < 420 ? 1 - local / 420 : 0;
      const poseForLook =
        RUNWAY_MARK_POSES[activeIndex % RUNWAY_MARK_POSES.length];
      return {
        phase: 'mark' as WalkPhase,
        phaseLabel: isPlaying ? 'AT THE MARK' : 'PAUSED AT MARK',
        scale: 1,
        yPct: 0,
        opacity: 1,
        strideBobPx: 0,
        hipSwayDeg: 0,
        hipShiftPx: 0,
        shadowScale: 1,
        spotlightBloom: 0.55 + flash * 0.45,
        angle: 'front' as ModelAngle,
        poseId: poseForLook,
      };
    }

    if (t < APPROACH_MS + MARK_MS + TURN_MS) {
      const local = t - (APPROACH_MS + MARK_MS);
      let angle: ModelAngle = 'three-quarter-right';
      if (local >= 1600) {
        angle = 'three-quarter-left';
      } else if (local >= 780) {
        angle = 'back';
      }
      return {
        phase: 'turn' as WalkPhase,
        phaseLabel: '360° TURNAROUND',
        scale: 1,
        yPct: 0,
        opacity: 1,
        strideBobPx: 0,
        hipSwayDeg: 0,
        hipShiftPx: 0,
        shadowScale: 0.98,
        spotlightBloom: 0.52,
        angle,
        poseId: 'default' as ModelPoseId,
      };
    }

    // Exit walk back down the runway
    const local = Math.max(0, t - (APPROACH_MS + MARK_MS + TURN_MS));
    const p = easeInCubic(local / EXIT_MS);
    const stepRad = (local / 1000) * 2.05 * Math.PI;
    const stride = Math.sin(stepRad);
    const lift = Math.abs(stride);
    return {
      phase: 'exit' as WalkPhase,
      phaseLabel: 'BACKSTAGE EXIT',
      scale: 1 - p * 0.56,
      yPct: -29 * p,
      opacity: p > 0.72 ? Math.max(0.06, 1 - (p - 0.72) / 0.28) : 1,
      strideBobPx: -lift * (4.5 + (1 - p) * 4),
      hipSwayDeg: stride * 1.5,
      hipShiftPx: stride * (1.6 + (1 - p) * 2.2),
      shadowScale: 1 - p * 0.48,
      spotlightBloom: Math.max(0.1, 0.5 - p * 0.4),
      angle: 'back' as ModelAngle,
      poseId: 'default' as ModelPoseId,
    };
  }, [cycleMs, manualAngleIdx, activeIndex, isPlaying]);

  // Itemized garments worn by the active walking model
  const wornPieces = useMemo(() => {
    const seen = new Set<string>();
    const list: WardrobeItem[] = [];
    for (const id of activeLook.itemIds) {
      if (seen.has(id)) continue;
      seen.add(id);
      const meta = getItemById(id);
      if (meta) list.push(meta);
    }
    return list;
  }, [activeLook.itemIds]);

  const outfitTotalPrice = useMemo(
    () => wornPieces.reduce((sum, item) => sum + item.price, 0),
    [wornPieces]
  );

  const handleTogglePlay = useCallback(() => {
    onTickSound();
    setManualAngleIdx(null);
    setIsPlaying((prev) => {
      if (prev) {
        cycleMsRef.current = MARK_REST_MS;
        setCycleMs(MARK_REST_MS);
        return false;
      }
      if (
        cycleMsRef.current >= APPROACH_MS &&
        cycleMsRef.current < APPROACH_MS + MARK_MS
      ) {
        cycleMsRef.current = APPROACH_MS + MARK_MS;
        setCycleMs(APPROACH_MS + MARK_MS);
      }
      return true;
    });
  }, [onTickSound]);

  const handleManualSpin = useCallback(() => {
    onTickSound();
    setIsPlaying(false);
    cycleMsRef.current = MARK_REST_MS;
    setCycleMs(MARK_REST_MS);
    setManualAngleIdx((prev) =>
      prev === null ? 1 : (prev + 1) % MODEL_TURNTABLE_ANGLES.length
    );
  }, [onTickSound]);

  const handleJumpLook = useCallback(
    (idx: number) => {
      onTickSound();
      setManualAngleIdx(null);
      if (idx === activeIndex) {
        cycleMsRef.current = 0;
        setCycleMs(0);
        setIsPlaying(true);
        return;
      }
      onSelectLookIndex(idx);
    },
    [activeIndex, onSelectLookIndex, onTickSound]
  );

  const cycleProgressPct = Math.min(100, (cycleMs / TOTAL_CYCLE_MS) * 100);
  const lookIndexPadded = String(activeIndex + 1).padStart(2, '0');
  const lookCountPadded = String(looks.length).padStart(2, '0');

  return (
    <div
      style={{ backgroundImage: PAPER_GRAIN_BG }}
      className="relative w-full h-full flex flex-col bg-[#F5F4F0] text-[#0E0E0E] overflow-hidden select-none"
    >
      {/* TOP EDITORIAL ARCHIVE MASTHEAD BAR (Kanye West / Archive Fits Reference Strip) */}
      <div className="shrink-0 h-9 sm:h-11 px-2.5 sm:px-4 border-b-[1.5px] border-[#0E0E0E] bg-[#F5F4F0] flex items-center justify-between gap-2 z-30">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-display font-black text-[12px] sm:text-[15px] uppercase tracking-[-0.02em] text-[#0E0E0E] whitespace-nowrap">
            ARCHIVE FITS
          </span>
          <span
            aria-hidden="true"
            className="hidden sm:inline-block w-[1.5px] h-3.5 bg-[#0E0E0E]/25"
          />
          <span className="hidden sm:inline font-mono-tabular text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#0E0E0E]/70 truncate">
            LOOK {lookIndexPadded} / {lookCountPadded} · {walkState.phaseLabel}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <div className="hidden min-[460px]:inline-flex items-center gap-1.5">
            <span className="font-display font-black text-[12px] sm:text-[15px] uppercase tracking-[-0.02em] text-[#0E0E0E]">
              THE WEARS
            </span>
            <TheWearsToggleMark compact />
          </div>

          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={handleManualSpin}
              aria-label="Rotate model 360 degrees"
              title="Rotate model angle"
              className="h-6 sm:h-7 px-2 border-[1.5px] border-[#0E0E0E] bg-white hover:bg-[#0E0E0E] hover:text-white text-[#0E0E0E] text-[10px] sm:text-[11px] font-black uppercase tracking-wider inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <RotateCw className="w-3 h-3" />
              <span className="hidden sm:inline">360°</span>
            </button>
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? 'Pause runway walk' : 'Play runway walk'}
              className="h-6 sm:h-7 px-2.5 border-[1.5px] border-[#0E0E0E] bg-[#0E0E0E] hover:bg-[#262626] text-[#F5F4F0] text-[10px] sm:text-[11px] font-black uppercase tracking-wider inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3 h-3 fill-current" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3 fill-current" />
                  <span>Walk</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* MAIN SPLIT SPREAD: LEFT "THE WEARS" EDITORIAL COLUMN | RIGHT LIVE RUNWAY CATWALK */}
      <div className="flex-1 min-h-0 flex flex-row overflow-hidden">
        {/* OPTIONAL FAR-LEFT VERTICAL EDITORIAL SPINE (Desktop lg+) */}
        <div
          aria-hidden="true"
          className="hidden lg:flex w-8 shrink-0 border-r-[1.5px] border-[#0E0E0E] bg-[#F5F4F0] items-center justify-center py-3 overflow-hidden"
        >
          <span
            style={{ writingMode: 'vertical-rl' }}
            className="rotate-180 font-display font-black text-[18px] uppercase tracking-[0.06em] text-[#0E0E0E] whitespace-nowrap truncate"
          >
            MRBIGGS717O · {activeLook.name}
          </span>
        </div>

        {/* LEFT EDITORIAL "THE WEARS" FIT BREAKDOWN RAIL */}
        <aside
          aria-label="The Wears runway outfit breakdown"
          className="w-[146px] min-[400px]:w-[164px] sm:w-[228px] md:w-[268px] lg:w-[292px] shrink-0 border-r-[1.5px] border-[#0E0E0E] bg-[#F5F4F0]/95 flex flex-col min-h-0 z-20"
        >
          {/* Bold Condensed Headline + THE WEARS Toggle Subheader */}
          <div className="px-2 sm:px-3 pt-2 pb-1.5 sm:pt-2.5 sm:pb-2 shrink-0">
            <AnimatePresence mode="wait" initial={false}>
              <motion.h2
                key={activeLook.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14 }}
                className="font-display font-black text-[17px] min-[400px]:text-[19px] sm:text-[26px] md:text-[30px] leading-[0.88] uppercase tracking-[-0.04em] text-[#0E0E0E] break-words line-clamp-2"
              >
                {activeLook.isUserLive ? 'MRBIGGS717O' : activeLook.name}
              </motion.h2>
            </AnimatePresence>

            <div className="mt-1 sm:mt-1.5 flex items-center justify-between gap-1">
              <div className="inline-flex items-center gap-1 sm:gap-1.5">
                <span className="font-display font-black text-[10px] sm:text-[13px] uppercase tracking-[0.02em] text-[#0E0E0E]">
                  THE WEARS
                </span>
                <TheWearsToggleMark compact />
              </div>
              <span className="font-mono-tabular text-[9px] sm:text-[10px] font-black uppercase text-[#0E0E0E]/65">
                {lookIndexPadded}/{lookCountPadded}
              </span>
            </div>
          </div>

          {/* Crisp 1.5px Black-Bordered Stacked Garment Breakdown Cells */}
          <div className="flex-1 min-h-0 px-2 sm:px-3 pb-1.5 flex flex-col">
            <div className="flex-1 min-h-0 border-[1.5px] border-[#0E0E0E] bg-[#FAF9F6] overflow-y-auto sims4-scroll divide-y-[1.5px] divide-[#0E0E0E] flex flex-col">
              {wornPieces.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center p-3 text-center gap-2">
                  <span className="font-display font-black text-xs sm:text-sm uppercase tracking-tight text-[#0E0E0E]">
                    {colorway.name} BASE
                  </span>
                  <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.03em] text-[#3A3A3A] leading-snug">
                    Clean base silhouette. Pick another runway look or style pieces.
                  </p>
                  <button
                    type="button"
                    onClick={() => onStyleLookOnTurntable(activeLook)}
                    className="mt-1 px-3 py-1.5 border-[1.5px] border-[#0E0E0E] bg-[#0E0E0E] text-white text-[10px] font-black uppercase tracking-wider cursor-pointer hover:bg-[#262626] transition-colors"
                  >
                    Dress Fit
                  </button>
                </div>
              ) : (
                wornPieces.map((item) => {
                  const isFav = favoriteIds.includes(item.id);
                  const brandHeading = (item.brand ?? item.name).toUpperCase();
                  const subSpec = item.brand
                    ? item.name.toUpperCase()
                    : (item.retailer ?? item.tagline).toUpperCase();

                  return (
                    <div
                      key={item.id}
                      onClick={() => onTryPieceOnTurntable(item, activeLook)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onTryPieceOnTurntable(item, activeLook);
                        }
                      }}
                      title={`Try ${item.name} on Turntable`}
                      className="group relative flex-1 min-h-[112px] sm:min-h-[138px] px-2 sm:px-2.5 pt-2 pb-1.5 flex flex-col justify-between bg-[#FAF9F6] hover:bg-white transition-colors cursor-pointer"
                    >
                      {/* Subtle Favorite Toggle in Top-Right */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onTickSound();
                          onToggleFavorite(item.id);
                        }}
                        aria-label={
                          isFav
                            ? `Remove ${item.name} from favorites`
                            : `Save ${item.name} to favorites`
                        }
                        className={`absolute top-1.5 right-1.5 w-6 h-6 flex items-center justify-center transition-colors cursor-pointer z-10 ${
                          isFav
                            ? 'text-[#DC2626]'
                            : 'text-[#0E0E0E]/30 hover:text-[#0E0E0E]'
                        }`}
                      >
                        <Heart
                          className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`}
                        />
                      </button>

                      {/* Centered Crisp Garment Visual */}
                      <div className="flex-1 min-h-[48px] sm:min-h-[68px] flex items-center justify-center py-0.5 px-2">
                        <ItemArtwork
                          itemId={item.id}
                          className="max-h-[54px] sm:max-h-[76px] max-w-full w-auto object-contain transition-transform duration-200 group-hover:scale-105"
                        />
                      </div>

                      {/* Centered Editorial Brand & Spec Copy */}
                      <div className="text-center mt-1 leading-tight">
                        <div className="font-display font-black text-[10px] sm:text-[12px] uppercase tracking-[-0.01em] text-[#0E0E0E] truncate">
                          {brandHeading}
                        </div>
                        <div className="text-[8px] sm:text-[9.5px] font-bold uppercase tracking-[0.03em] text-[#2B2B2B] line-clamp-2 mt-0.5 leading-[1.15]">
                          {subSpec}
                        </div>
                      </div>

                      {/* Bottom-Right Price Stamp + Subtle Try Tag */}
                      <div className="mt-1 flex items-end justify-between gap-1">
                        <span className="text-[8px] sm:text-[9px] font-black uppercase tracking-[0.08em] text-[#0E0E0E]/45 group-hover:text-[#0E0E0E] transition-colors">
                          TRY ↗
                        </span>
                        <span className="font-mono-tabular font-black text-[10px] sm:text-[12px] text-[#0E0E0E] leading-none">
                          {formatPrice(item.price)}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Editorial Footer Credit + High-Contrast Shop & Style Bar */}
          <div className="px-2 sm:px-3 pb-2 pt-0.5 shrink-0 space-y-1.5">
            <div className="border-t-[1.5px] border-[#0E0E0E] pt-1 flex items-center justify-between gap-1 text-[8.5px] sm:text-[10px] font-black uppercase tracking-[0.04em] text-[#0E0E0E]">
              <span className="truncate">
                {wornPieces.length} {wornPieces.length === 1 ? 'PIECE' : 'PIECES'}
              </span>
              <span className="font-mono-tabular shrink-0">
                TOTAL {outfitTotalPrice > 0 ? formatPrice(outfitTotalPrice) : 'BASE'}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onShopLook(activeLook)}
                className="flex-1 h-8 sm:h-9 px-2 bg-[#0E0E0E] hover:bg-[#262626] text-[#FAF9F6] font-display font-black text-[10px] sm:text-[11px] uppercase tracking-[0.06em] inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
              >
                <ShoppingBag className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="truncate">Shop Fit</span>
              </button>
              <button
                type="button"
                onClick={() => onStyleLookOnTurntable(activeLook)}
                title="Load this runway look onto the Turntable to customize"
                className="h-8 sm:h-9 px-2 sm:px-2.5 border-[1.5px] border-[#0E0E0E] bg-white hover:bg-[#0E0E0E] hover:text-white text-[#0E0E0E] font-display font-black text-[10px] sm:text-[11px] uppercase tracking-[0.05em] inline-flex items-center justify-center gap-1 shrink-0 transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-3 h-3 shrink-0" />
                <span className="hidden sm:inline">Style</span>
              </button>
            </div>

            <div className="hidden sm:flex items-center justify-between text-[8.5px] font-extrabold uppercase tracking-[0.06em] text-[#0E0E0E]/65">
              <span>FIND PIECES &amp; MORE FITS</span>
              <span>THEWCLUBBIGGS.COM</span>
            </div>
          </div>
        </aside>

        {/* RIGHT COMMANDING FULL-BLEED LIVE PERSPECTIVE RUNWAY CATWALK */}
        <div
          onTouchStart={(e) => {
            const t = e.touches[0];
            if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchEnd={(e) => {
            const start = touchStartRef.current;
            touchStartRef.current = null;
            const t = e.changedTouches[0];
            if (!start || !t) return;
            const dx = t.clientX - start.x;
            const dy = t.clientY - start.y;
            if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.35) {
              onStepLook(dx < 0 ? 1 : -1);
            }
          }}
          className="relative flex-1 min-w-0 h-full flex flex-col justify-between overflow-hidden bg-gradient-to-b from-[#090A0E] via-[#11131A] to-[#0B0C10] text-white"
        >
          {/* Architectural Runway Venue Backdrop & Perspective Catwalk Floor */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1000 700"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <defs>
              <linearGradient id="rw-hall-wall" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#090A0F" />
                <stop offset="52%" stopColor="#141722" />
                <stop offset="100%" stopColor="#0C0E14" />
              </linearGradient>
              <linearGradient id="rw-arch-glow" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFF7E2" stopOpacity="0.92" />
                <stop offset="55%" stopColor="#E6DCC4" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#E6DCC4" stopOpacity="0.06" />
              </linearGradient>
              <linearGradient id="rw-catwalk-surface" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#262936" />
                <stop offset="28%" stopColor="#1C1F2A" />
                <stop offset="72%" stopColor="#2A2D38" />
                <stop offset="100%" stopColor="#3B3E4A" />
              </linearGradient>
              <linearGradient id="rw-center-sheen" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFF7E2" stopOpacity="0.32" />
                <stop offset="45%" stopColor="#FFF7E2" stopOpacity="0.09" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.22" />
              </linearGradient>
              <radialGradient id="rw-front-spot" cx="50%" cy="82%" r="42%">
                <stop
                  offset="0%"
                  stopColor="#FFF4D6"
                  stopOpacity={0.28 + walkState.spotlightBloom * 0.22}
                />
                <stop
                  offset="55%"
                  stopColor="#C7D2FE"
                  stopOpacity={0.07 + walkState.spotlightBloom * 0.06}
                />
                <stop offset="100%" stopColor="#0B0C10" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="rw-beam-cone" x1="0.5" y1="0" x2="0.5" y2="1">
                <stop
                  offset="0%"
                  stopColor="#FFF8E7"
                  stopOpacity={0.14 + walkState.spotlightBloom * 0.14}
                />
                <stop offset="100%" stopColor="#FFF8E7" stopOpacity="0" />
              </linearGradient>
            </defs>

            <rect width="1000" height="700" fill="url(#rw-hall-wall)" />

            {[140, 240, 760, 860].map((x) => (
              <line
                key={x}
                x1={x}
                y1="0"
                x2={x}
                y2="375"
                stroke="rgba(255,255,255,0.045)"
                strokeWidth="1.5"
              />
            ))}

            <rect
              x="412"
              y="88"
              width="176"
              height="282"
              rx="4"
              fill="url(#rw-arch-glow)"
            />
            <rect
              x="420"
              y="96"
              width="160"
              height="274"
              rx="2"
              fill="#0F1119"
              opacity="0.72"
            />
            <rect
              x="434"
              y="108"
              width="132"
              height="262"
              fill="url(#rw-arch-glow)"
              opacity="0.28"
            />

            <polygon points="0,370 408,370 120,700 0,700" fill="#090A0E" />
            <polygon points="1000,370 592,370 880,700 1000,700" fill="#090A0E" />

            <polygon
              points="408,370 592,370 882,700 118,700"
              fill="url(#rw-catwalk-surface)"
            />

            <polygon
              points="466,370 534,370 676,700 324,700"
              fill="url(#rw-center-sheen)"
            />

            {[410, 462, 526, 604].map((y, idx) => {
              const frac = (y - 370) / 330;
              const leftX = 408 - frac * 290;
              const rightX = 592 + frac * 290;
              return (
                <line
                  key={idx}
                  x1={leftX}
                  y1={y}
                  x2={rightX}
                  y2={y}
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="1"
                />
              );
            })}

            <line
              x1="408"
              y1="370"
              x2="118"
              y2="700"
              stroke="#F5E4BC"
              strokeOpacity="0.65"
              strokeWidth="2.5"
            />
            <line
              x1="592"
              y1="370"
              x2="882"
              y2="700"
              stroke="#F5E4BC"
              strokeOpacity="0.65"
              strokeWidth="2.5"
            />

            <polygon
              points="465,0 535,0 745,660 255,660"
              fill="url(#rw-beam-cone)"
            />

            <ellipse
              cx="500"
              cy="605"
              rx="235"
              ry="52"
              fill="url(#rw-front-spot)"
            />
            <ellipse
              cx="500"
              cy="610"
              rx="118"
              ry="20"
              fill="none"
              stroke="#F5E4BC"
              strokeOpacity={0.28 + walkState.spotlightBloom * 0.25}
              strokeWidth="1.4"
              strokeDasharray="6 6"
            />
          </svg>

          {/* Subtle Editorial Corner Stamp on Catwalk Photo (matches Reference 3 top-left credit) */}
          <div className="relative z-30 flex items-start justify-between gap-2 px-3 sm:px-4 pt-2.5 sm:pt-3 pointer-events-none">
            <div className="leading-tight">
              <div className="font-display font-black text-[10px] sm:text-[11px] uppercase tracking-[0.08em] text-white/90 drop-shadow">
                THEWCLUBBIGGS RUNWAY
              </div>
              <div className="font-mono-tabular text-[9.5px] sm:text-[10px] font-bold uppercase tracking-[0.1em] text-[#F5E4BC]/85 mt-0.5">
                {walkState.phaseLabel}
              </div>
            </div>
            <div className="font-mono-tabular text-[10px] font-black uppercase tracking-[0.1em] text-white/75">
              AW26
            </div>
          </div>

          {/* CENTER: WALKING MODEL ON THE PERSPECTIVE CATWALK */}
          <div className="relative flex-1 min-h-0 flex items-end justify-center pointer-events-none z-20 pb-2 sm:pb-3">
            <div
              onClick={handleManualSpin}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleManualSpin();
                }
              }}
              aria-label={`${activeLook.name} walking runway — tap to turn 360 degrees`}
              style={{
                opacity: walkState.opacity,
                transform: `translate3d(${walkState.hipShiftPx}px, calc(${walkState.yPct}% + ${walkState.strideBobPx}px), 0) scale(${walkState.scale}) rotate(${walkState.hipSwayDeg}deg)`,
                transformOrigin: 'center bottom',
                willChange: 'transform, opacity',
              }}
              className="relative h-[86%] sm:h-[90%] w-[96%] max-w-[560px] flex items-end justify-center pointer-events-auto cursor-pointer"
            >
              {/* Dynamic Grounded Footstep Shadow */}
              <div
                aria-hidden="true"
                style={{
                  transform: `translateX(-50%) scale(${walkState.shadowScale})`,
                }}
                className="absolute -bottom-1.5 left-1/2 w-[42%] max-w-[210px] h-4 sm:h-5 rounded-full bg-black/75 blur-md pointer-events-none"
              />

              <VirtualTryOnHeroCanvas
                canvasRef={servedHeroCanvasRef}
                equippedItems={activeLook.equippedItems}
                colorwayId={activeLook.colorwayId}
                digitalTwin={activeLook.isUserLive ? digitalTwin : null}
                modelBaseId={modelBaseId}
                angle={walkState.angle}
                poseId={walkState.poseId}
                alt={`${activeLook.name} walking the runway`}
                className="relative z-10 h-full w-full drop-shadow-[0_14px_24px_rgba(0,0,0,0.55)]"
              />

              {/* Accessory / Non-Flat-Lay Overlays */}
              {walkState.angle !== 'back' && (
                <div className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 aspect-[3/5] z-20">
                  {activeLook.equippedItems
                    .filter((eq) => !isFlatLayPiece(eq.itemId))
                    .map((eq) => {
                      const meta = getItemById(eq.itemId);
                      if (!meta) return null;
                      return (
                        <div
                          key={eq.instanceId}
                          style={{
                            left: `${eq.x}%`,
                            top: `${eq.y}%`,
                            width: `${meta.baseWidthPct}%`,
                            zIndex: meta.zLayer === 'behind' ? 5 : 22 + eq.zIndex,
                            transform: `translate(-50%, -50%) scale(${eq.scale}) rotate(${
                              eq.rotation
                            }deg) scaleX(${eq.flipped ? -1 : 1})`,
                          }}
                          className="absolute pointer-events-none"
                        >
                          <ItemArtwork
                            itemId={eq.itemId}
                            className="w-full h-auto block"
                          />
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </div>

          {/* BOTTOM OF CATWALK: EDITORIAL PROGRESS RULE + CLICKABLE LOOK LINEUP STRIP */}
          <div className="relative z-30 px-2 sm:px-3.5 pb-2 sm:pb-2.5 pt-1 bg-gradient-to-t from-[#090A0E] via-[#090A0E]/90 to-transparent">
            <div className="w-full h-[2px] bg-white/15 overflow-hidden mb-2">
              <div
                style={{ width: `${cycleProgressPct}%` }}
                className="h-full bg-[#F5F4F0] transition-[width] duration-75"
              />
            </div>

            <div className="flex items-center gap-1 sm:gap-1.5">
              <button
                type="button"
                onClick={() => onStepLook(-1)}
                aria-label="Previous runway look"
                className="w-7 h-8 sm:w-8 sm:h-9 border border-white/25 bg-black/40 hover:bg-[#F5F4F0] hover:text-[#0E0E0E] text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              <div className="flex-1 min-w-0 flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar touch-pan-x">
                {looks.map((look, idx) => {
                  const isCurrent = idx === activeIndex;
                  return (
                    <button
                      key={look.id}
                      type="button"
                      onClick={() => handleJumpLook(idx)}
                      aria-current={isCurrent ? 'true' : undefined}
                      title={`Watch ${look.name} walk the runway`}
                      className={`group shrink-0 h-8 sm:h-10 pl-1 pr-2 border inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                        isCurrent
                          ? 'bg-[#F5F4F0] text-[#0E0E0E] border-[#F5F4F0]'
                          : 'bg-black/45 hover:bg-white/15 text-white/85 hover:text-white border-white/20'
                      }`}
                    >
                      <div className="w-5 h-7 sm:w-6 sm:h-8 shrink-0 flex items-end justify-center overflow-hidden">
                        <LookbookFigureThumb
                          equippedItems={look.equippedItems}
                          colorwayId={look.colorwayId}
                          digitalTwin={look.isUserLive ? digitalTwin : null}
                          angle="front"
                          poseId="relaxed-stand"
                          alt={look.name}
                        />
                      </div>
                      <div className="text-left leading-none">
                        <div className="font-mono-tabular text-[9px] sm:text-[10px] font-black tracking-tight">
                          {String(idx + 1).padStart(2, '0')}
                        </div>
                        <div className="text-[9px] sm:text-[10px] font-extrabold uppercase max-w-[54px] sm:max-w-[74px] truncate mt-0.5">
                          {look.name}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onStepLook(1)}
                aria-label="Next runway look"
                className="w-7 h-8 sm:w-8 sm:h-9 border border-white/25 bg-black/40 hover:bg-[#F5F4F0] hover:text-[#0E0E0E] text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RunwayLineupStage;
