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
  return `$${amount.toLocaleString('en-US')}`;
}

export const RunwayLineupStage: React.FC<RunwayLineupStageProps> = ({
  looks,
  activeIndex,
  onSelectLookIndex,
  onStepLook,
  servedHeroCanvasRef,
  digitalTwin = null,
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
  const [isPieceListExpandedMobile, setIsPieceListExpandedMobile] =
    useState(false);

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
        phaseLabel: 'Inspecting 360°',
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
        phaseLabel: 'Walking Runway',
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
        phaseLabel: isPlaying ? 'At the Mark' : 'Paused at Mark',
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
        phaseLabel: '360° Turnaround',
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
      phaseLabel: 'Returning Backstage',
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
        // Pause cleanly at the front mark so customer can inspect the look clearly
        cycleMsRef.current = MARK_REST_MS;
        setCycleMs(MARK_REST_MS);
        return false;
      }
      // Resume walking from the runway arch if currently parked at mark
      if (cycleMsRef.current >= APPROACH_MS && cycleMsRef.current < APPROACH_MS + MARK_MS) {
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
        // Replay this model's walk from the top of the runway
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
  const lookNumberLabel = `${String(activeIndex + 1).padStart(2, '0')} / ${String(
    looks.length
  ).padStart(2, '0')}`;

  return (
    <div className="relative w-full h-full flex flex-col md:flex-row bg-[#0B0C10] text-white overflow-hidden select-none">
      {/* LEFT / PRIMARY: LIVE PERSPECTIVE RUNWAY CATWALK STAGE */}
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
        className="relative flex-1 min-w-0 min-h-[300px] sm:min-h-[340px] md:min-h-0 flex flex-col justify-between overflow-hidden bg-gradient-to-b from-[#090A0E] via-[#11131A] to-[#0B0C10]"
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

          {/* Venue Backdrop */}
          <rect width="1000" height="700" fill="url(#rw-hall-wall)" />

          {/* Architectural vertical stage ribs */}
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

          {/* Backstage Lit Entrance Arch (Where Models Emerge) */}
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
          {/* Inner backlit entrance portal sheen */}
          <rect
            x="434"
            y="108"
            width="132"
            height="262"
            fill="url(#rw-arch-glow)"
            opacity="0.28"
          />

          {/* Side Front-Row Seating Terraces (Subtle depth) */}
          <polygon
            points="0,370 408,370 120,700 0,700"
            fill="#090A0E"
          />
          <polygon
            points="1000,370 592,370 880,700 1000,700"
            fill="#090A0E"
          />

          {/* Perspective Catwalk Deck */}
          <polygon
            points="408,370 592,370 882,700 118,700"
            fill="url(#rw-catwalk-surface)"
          />

          {/* Specular Center Reflection Strip */}
          <polygon
            points="466,370 534,370 676,700 324,700"
            fill="url(#rw-center-sheen)"
          />

          {/* Subtle Catwalk Panel Seams (Perspective Depth Lines) */}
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

          {/* Illuminated Warm Champagne Catwalk Edge Strips */}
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

          {/* Overhead Spotlight Beam Cone */}
          <polygon
            points="465,0 535,0 745,660 255,660"
            fill="url(#rw-beam-cone)"
          />

          {/* Front Camera Pose Mark Spotlight Pool */}
          <ellipse cx="500" cy="605" rx="235" ry="52" fill="url(#rw-front-spot)" />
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

        {/* Top Runway Header Bar */}
        <div className="relative z-30 flex items-center justify-between gap-2 px-3.5 sm:px-5 pt-3 sm:pt-4">
          <div className="flex flex-col min-w-0">
            <span className="font-display font-bold text-[12px] sm:text-xs tracking-[0.22em] text-[#F5E4BC] uppercase truncate">
              &lt;THEWCLUBBIGGS&gt; RUNWAY
            </span>
            <div className="flex items-center gap-2 mt-0.5 text-[13px] sm:text-[13px] text-white/70">
              <span className="font-mono-tabular font-semibold text-white">
                LOOK {lookNumberLabel}
              </span>
              <span aria-hidden="true" className="text-white/30">
                /
              </span>
              <span className="uppercase tracking-[0.12em] text-[12px] font-semibold text-[#F5E4BC]/90 truncate">
                {walkState.phaseLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleManualSpin}
              aria-label="Rotate model 360 degrees"
              title="Rotate model angle"
              className="h-9 px-2.5 sm:px-3 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[13px] font-semibold inline-flex items-center gap-1.5 backdrop-blur-sm transition-colors cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">360°</span>
            </button>
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? 'Pause runway walk' : 'Play runway walk'}
              className="h-9 px-3 sm:px-3.5 rounded-full bg-[#FAF3E1] hover:bg-white text-[#1B1815] text-[13px] font-extrabold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5 fill-current" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Walk</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* CENTER: WALKING MODEL ON THE PERSPECTIVE CATWALK */}
        <div className="relative flex-1 min-h-0 flex items-end justify-center pointer-events-none z-20 pb-2 sm:pb-3">
          {/* Interactive tap target on the walking model (click to pause/rotate) */}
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
            className="relative h-[84%] sm:h-[88%] aspect-[3/5] max-w-[74%] flex items-end justify-center pointer-events-auto cursor-pointer"
          >
            {/* Dynamic Grounded Footstep Shadow */}
            <div
              aria-hidden="true"
              style={{
                transform: `translateX(-50%) scale(${walkState.shadowScale})`,
              }}
              className="absolute -bottom-1.5 left-1/2 w-[56%] h-4 sm:h-5 rounded-full bg-black/75 blur-md pointer-events-none"
            />

            <VirtualTryOnHeroCanvas
              canvasRef={servedHeroCanvasRef}
              equippedItems={activeLook.equippedItems}
              colorwayId={activeLook.colorwayId}
              digitalTwin={activeLook.isUserLive ? digitalTwin : null}
              angle={walkState.angle}
              poseId={walkState.poseId}
              alt={`${activeLook.name} walking the runway`}
              className="relative z-10 h-full w-full drop-shadow-[0_14px_24px_rgba(0,0,0,0.55)]"
            />

            {/* Accessory / Non-Flat-Lay Overlays (shown on front & 3/4 poses) */}
            {walkState.angle !== 'back' &&
              activeLook.equippedItems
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
        </div>

        {/* BOTTOM OF CATWALK: RUNWAY PROGRESS + MODEL QUEUE LINEUP STRIP */}
        <div className="relative z-30 px-3 sm:px-4 pb-2.5 sm:pb-3 pt-1 bg-gradient-to-t from-[#090A0E] via-[#090A0E]/85 to-transparent">
          {/* Hairline Walk Cycle Progress Bar */}
          <div className="w-full h-[2px] bg-white/12 rounded-full overflow-hidden mb-2">
            <div
              style={{ width: `${cycleProgressPct}%` }}
              className="h-full bg-[#F5E4BC] transition-[width] duration-75"
            />
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => onStepLook(-1)}
              aria-label="Previous runway look"
              className="w-9 h-9 rounded-full border border-white/15 bg-white/8 hover:bg-white/20 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {/* Clickable Model Queue — Tap any model to send them down the runway */}
            <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar touch-pan-x py-0.5">
              {looks.map((look, idx) => {
                const isCurrent = idx === activeIndex;
                return (
                  <button
                    key={look.id}
                    type="button"
                    onClick={() => handleJumpLook(idx)}
                    aria-current={isCurrent ? 'true' : undefined}
                    title={`Watch ${look.name} walk the runway`}
                    className={`group shrink-0 h-11 pl-1.5 pr-2.5 rounded-xl border inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                      isCurrent
                        ? 'bg-[#FAF3E1] text-[#1B1815] border-[#F5E4BC] shadow-sm'
                        : 'bg-white/6 hover:bg-white/14 text-white/80 hover:text-white border-white/12'
                    }`}
                  >
                    <div className="w-6 h-9 shrink-0 flex items-end justify-center overflow-hidden">
                      <LookbookFigureThumb
                        equippedItems={look.equippedItems}
                        colorwayId={look.colorwayId}
                        digitalTwin={look.isUserLive ? digitalTwin : null}
                        angle="front"
                        poseId="relaxed-stand"
                        alt={look.name}
                      />
                    </div>
                    <div className="text-left leading-tight">
                      <div className="font-mono-tabular text-[12px] font-extrabold tracking-tight">
                        {String(idx + 1).padStart(2, '0')}
                      </div>
                      <div className="text-[12px] font-semibold max-w-[74px] truncate opacity-85">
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
              className="w-9 h-9 rounded-full border border-white/15 bg-white/8 hover:bg-white/20 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* RIGHT (DESKTOP) / BOTTOM (MOBILE): SHOP THIS RUNWAY OUTFIT PANEL */}
      <aside
        aria-label="Shop the walking outfit"
        className="w-full md:w-[316px] lg:w-[356px] shrink-0 bg-[#FAF6EC] text-[#1B1815] border-t md:border-t-0 md:border-l border-[#1B1815]/15 flex flex-col max-h-[46%] md:max-h-none md:h-full"
      >
        {/* Active Look Title & Total */}
        <div className="px-3.5 sm:px-4 pt-3 pb-2.5 border-b border-[#1B1815]/10 flex items-start justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[12px] font-extrabold uppercase tracking-[0.14em] text-[#0D2F8A]">
              <span>Shop the Runway</span>
              <span aria-hidden="true" className="text-[#1B1815]/25">
                ·
              </span>
              <span className="font-mono-tabular text-[#6D5F4D]">
                Look {String(activeIndex + 1).padStart(2, '0')}
              </span>
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.h2
                key={activeLook.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="font-display font-extrabold text-sm sm:text-base tracking-tight text-[#1B1815] truncate mt-0.5"
              >
                {activeLook.name}
              </motion.h2>
            </AnimatePresence>
            <p className="text-[13px] text-[#5E5242] truncate">
              {colorway.name} Base · {wornPieces.length}{' '}
              {wornPieces.length === 1 ? 'piece' : 'pieces'} worn
            </p>
          </div>

          <div className="text-right shrink-0">
            <div className="text-[12px] font-bold uppercase tracking-wider text-[#6D5F4D]">
              Outfit Total
            </div>
            <div className="font-mono-tabular font-extrabold text-sm sm:text-base text-[#1B1815]">
              {outfitTotalPrice > 0 ? formatPrice(outfitTotalPrice) : 'Base Fit'}
            </div>
            <button
              type="button"
              onClick={() => setIsPieceListExpandedMobile((v) => !v)}
              className="md:hidden mt-0.5 text-[12px] font-extrabold text-[#0D2F8A] underline underline-offset-2 cursor-pointer"
            >
              {isPieceListExpandedMobile ? 'Compact' : `View ${wornPieces.length} pieces`}
            </button>
          </div>
        </div>

        {/* Itemized Garments Worn on the Walking Model */}
        <div
          className={`flex-1 min-h-0 overflow-y-auto sims4-scroll px-3 sm:px-3.5 py-2.5 ${
            isPieceListExpandedMobile ? 'block' : 'hidden md:block'
          }`}
        >
          {wornPieces.length === 0 ? (
            <div className="rounded-2xl border border-[#1B1815]/12 bg-white/80 p-4 text-center space-y-2">
              <p className="text-xs font-bold text-[#1B1815]">
                Clean {colorway.name} silhouette on the runway
              </p>
              <p className="text-[13px] text-[#5E5242] leading-relaxed">
                Switch to Turntable or pick another runway look to shop full
                curated outfits.
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {wornPieces.map((item) => {
                const isFav = favoriteIds.includes(item.id);
                return (
                  <li
                    key={item.id}
                    className="rounded-xl border border-[#1B1815]/12 bg-white px-2.5 py-2 flex items-center gap-2.5 shadow-[0_1px_2px_rgba(27,24,21,0.04)]"
                  >
                    <div className="w-11 h-11 rounded-lg bg-[#F4EFE2] border border-[#1B1815]/8 flex items-center justify-center p-1 shrink-0 overflow-hidden">
                      <ItemArtwork
                        itemId={item.id}
                        className="max-w-full max-h-full object-contain"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-extrabold text-[#1B1815] truncate">
                        {item.name}
                      </div>
                      <div className="text-[12px] text-[#6D5F4D] truncate">
                        {item.brand ?? item.retailer ?? item.tagline}
                      </div>
                      <div className="font-mono-tabular text-[13px] font-extrabold text-[#0D2F8A] mt-0.5">
                        {formatPrice(item.price)}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onTickSound();
                          onToggleFavorite(item.id);
                        }}
                        aria-label={
                          isFav
                            ? `Remove ${item.name} from favorites`
                            : `Save ${item.name} to favorites`
                        }
                        className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                          isFav
                            ? 'bg-[#FFE4E6] border-[#FB7185]/40 text-[#E11D48]'
                            : 'bg-[#FAF6EC] border-[#1B1815]/12 text-[#6D5F4D] hover:text-[#1B1815]'
                        }`}
                      >
                        <Heart
                          className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => onTryPieceOnTurntable(item, activeLook)}
                        title={`Try ${item.name} on Turntable`}
                        className="h-8 px-2.5 rounded-lg bg-[#EFE5CB] hover:bg-[#E4D5B0] text-[#1B1815] text-[13px] font-extrabold transition-colors cursor-pointer"
                      >
                        Try
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Mobile Compact Horizontal Garment Strip (when not expanded) */}
        {!isPieceListExpandedMobile && wornPieces.length > 0 && (
          <div className="md:hidden px-3 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar touch-pan-x border-b border-[#1B1815]/8">
            {wornPieces.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onTryPieceOnTurntable(item, activeLook)}
                className="shrink-0 rounded-xl border border-[#1B1815]/12 bg-white pl-1.5 pr-2.5 py-1.5 inline-flex items-center gap-2 cursor-pointer"
              >
                <div className="w-8 h-8 rounded-md bg-[#F4EFE2] flex items-center justify-center p-0.5 shrink-0">
                  <ItemArtwork
                    itemId={item.id}
                    className="max-w-full max-h-full object-contain"
                  />
                </div>
                <div className="text-left leading-tight">
                  <div className="text-[13px] font-bold text-[#1B1815] max-w-[100px] truncate">
                    {item.name}
                  </div>
                  <div className="font-mono-tabular text-[12px] font-extrabold text-[#0D2F8A]">
                    {formatPrice(item.price)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Sticky Shop Outfit & Style CTAs */}
        <div className="px-3.5 sm:px-4 py-2.5 sm:py-3 border-t border-[#1B1815]/10 bg-[#F4ECE0]/90 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onShopLook(activeLook)}
            className="flex-1 h-11 px-4 rounded-xl bg-[#0D2F8A] hover:bg-[#092166] text-[#FFFDF7] font-display font-extrabold text-xs sm:text-sm tracking-tight inline-flex items-center justify-center gap-2 shadow-[0_6px_16px_rgba(13,47,138,0.24)] transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span>Shop This Outfit</span>
          </button>

          <button
            type="button"
            onClick={() => onStyleLookOnTurntable(activeLook)}
            title="Load this runway look onto the 360° Turntable to customize"
            className="h-11 px-3.5 rounded-xl border border-[#1B1815]/20 bg-white hover:bg-[#EFE5CB] text-[#1B1815] font-bold text-xs inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            <span>Style</span>
          </button>
        </div>
      </aside>
    </div>
  );
};

export default RunwayLineupStage;
