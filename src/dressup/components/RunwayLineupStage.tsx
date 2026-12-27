import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Heart,
  Pause,
  Play,
  RotateCw,
  ShoppingBag,
  SlidersHorizontal,
  X,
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
import { isPaintedOnModel } from '../utils/merchOnModel';
import {
  AvatarModelBaseId,
  MODEL_TURNTABLE_ANGLES,
  ModelAngle,
} from '../utils/modelBaseExtractor';
import { DigitalTwinConfig } from '../utils/virtualTryOnEngine';
import { VirtualTryOnHeroCanvas } from './VirtualTryOnHeroCanvas';
import { ItemArtwork } from './ItemArtwork';
import { LookbookFigureThumb } from './LookbookFigureThumb';
import { pieceMotionClass, stridePieceStyle } from '../utils/pieceMotion';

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

const APPROACH_MS = 4000;
const MARK_MS = 1900;
const TURN_MS = 4200;
const EXIT_MS = 2600;
const TOTAL_CYCLE_MS = APPROACH_MS + MARK_MS + TURN_MS + EXIT_MS;
const MARK_AT = APPROACH_MS;
const TURN_AT = MARK_AT + MARK_MS;
const EXIT_AT = TURN_AT + TURN_MS;
const MARK_REST_MS = APPROACH_MS + 520;

const TURN_ANGLES: ModelAngle[] = [
  'three-quarter-right',
  'side-right',
  'back',
  'side-left',
  'three-quarter-left',
  'front',
];

const RUNWAY_MARK_POSES: ModelPoseId[] = [
  'hip-pop',
  'chain-flex',
  'shades-adjust',
  'bboy-cross',
  'relaxed-stand',
];

interface WalkSample {
  phase: WalkPhase;
  phaseLabel: string;
  scale: number;
  yPct: number;
  opacity: number;
  strideBobPx: number;
  hipSwayDeg: number;
  hipShiftPx: number;
  shadowScale: number;
  spotlightBloom: number;
  angle: ModelAngle;
  poseId: ModelPoseId;
}

function clamp01(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

/** Zero speed at both ends so the walk accelerates and settles instead of lunging. */
function smootherstep(t: number): number {
  const c = clamp01(t);
  return c * c * c * (c * (c * 6 - 15) + 10);
}

function smoothstep(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

/** Shared stride clock. bob is 0 between steps and -1 on each footfall. */
function strideCycle(ms: number): { sway: number; follow: number; bob: number } {
  const phase = (ms / 1000) * 2.05 * Math.PI;
  return {
    sway: Math.sin(phase),
    follow: Math.sin(phase - 0.42),
    bob: (Math.cos(phase * 2) - 1) * 0.5,
  };
}

/**
 * Stride size across the whole show. Values meet at each phase boundary
 * so the hips don't pop when the pose or the turn starts.
 */
function gaitAmp(ms: number): number {
  if (ms < MARK_AT) {
    const u = ms / APPROACH_MS;
    const cruise = 0.28 + 0.72 * (1 - smoothstep((u - 0.66) / 0.34));
    return smoothstep(u / 0.14) * cruise;
  }
  if (ms < TURN_AT) {
    const u = (ms - MARK_AT) / MARK_MS;
    return 0.18 * (1 - smoothstep(u / 0.42)) + 0.1;
  }
  if (ms < EXIT_AT) return 0.1;
  const u = (ms - EXIT_AT) / EXIT_MS;
  const rise = smoothstep(u / 0.16);
  const fall = 1 - smoothstep((u - 0.58) / 0.42);
  return 0.1 * (1 - smoothstep((u - 0.5) / 0.5)) + rise * 0.9 * fall;
}

function sampleWalk(
  ms: number,
  lookIndex: number,
  playing: boolean,
  manualAngle: ModelAngle | null
): WalkSample {
  if (manualAngle) {
    return {
      phase: 'mark',
      phaseLabel: '360° INSPECT',
      scale: 1,
      yPct: 0,
      opacity: 1,
      strideBobPx: 0,
      hipSwayDeg: 0,
      hipShiftPx: 0,
      shadowScale: 1,
      spotlightBloom: 0.5,
      angle: manualAngle,
      poseId: 'default',
    };
  }

  const t = Math.max(0, Math.min(TOTAL_CYCLE_MS, ms));
  const stride = strideCycle(t);
  const amp = gaitAmp(t);
  const bobPx = stride.bob * 10 * amp;
  const swayDeg = stride.follow * 4.6 * amp;
  const shiftPx = stride.sway * 7.2 * amp;
  const shadowLift = 1 + (stride.bob + 1) * -0.07 * Math.max(amp, 0.15);

  if (t < MARK_AT) {
    const travel = smootherstep(t / APPROACH_MS);
    return {
      phase: 'approach',
      phaseLabel: 'WALKING RUNWAY',
      scale: 0.4 + travel * 0.6,
      yPct: -34 * (1 - travel),
      opacity: smootherstep(t / 640),
      strideBobPx: bobPx,
      hipSwayDeg: swayDeg,
      hipShiftPx: shiftPx,
      shadowScale: (0.46 + travel * 0.54) * shadowLift,
      spotlightBloom: 0.12 + travel * 0.5,
      angle: 'front',
      poseId: 'relaxed-stand',
    };
  }

  if (t < TURN_AT) {
    const local = t - MARK_AT;
    const breath = Math.sin((local / 1000) * Math.PI * 0.7);
    const flash = local < 480 ? 1 - smoothstep(local / 480) : 0;
    return {
      phase: 'mark',
      phaseLabel: playing ? 'AT THE MARK' : 'PAUSED AT MARK',
      scale: 1 + breath * 0.006,
      yPct: breath * -0.35,
      opacity: 1,
      strideBobPx: bobPx + breath * 1.4,
      hipSwayDeg: swayDeg + breath * 0.55,
      hipShiftPx: shiftPx + breath * 2.2,
      shadowScale: shadowLift,
      spotlightBloom: 0.58 + flash * 0.34 + breath * 0.04,
      angle: 'front',
      poseId: RUNWAY_MARK_POSES[lookIndex % RUNWAY_MARK_POSES.length],
    };
  }

  if (t < EXIT_AT) {
    const local = t - TURN_AT;
    const slotF = (local / TURN_MS) * TURN_ANGLES.length;
    const slot = Math.min(TURN_ANGLES.length - 1, Math.floor(slotF));
    const frac = slotF - slot;
    const step = Math.sin(frac * Math.PI);
    const dir = slot % 2 === 0 ? 1 : -1;
    return {
      phase: 'turn',
      phaseLabel: '360° TURNAROUND',
      scale: 1 + step * 0.014,
      yPct: (Math.cos(frac * Math.PI * 2) - 1) * 0.8,
      opacity: 1,
      strideBobPx: bobPx + (Math.cos(frac * Math.PI * 2) - 1) * 1.6,
      hipSwayDeg: swayDeg + step * 2.6 * dir,
      hipShiftPx: shiftPx + step * 6 * dir,
      shadowScale: 0.98 * shadowLift,
      spotlightBloom: 0.56 + step * 0.08,
      angle: TURN_ANGLES[slot],
      poseId: 'default',
    };
  }

  const local = t - EXIT_AT;
  const travel = smootherstep(local / EXIT_MS);
  const fade = travel > 0.74 ? 1 - smoothstep((travel - 0.74) / 0.26) : 1;
  return {
    phase: 'exit',
    phaseLabel: 'WALK OFF',
    scale: 1 - travel * 0.58,
    yPct: -34 * travel,
    opacity: fade,
    strideBobPx: bobPx,
    hipSwayDeg: swayDeg,
    hipShiftPx: shiftPx,
    shadowScale: (1 - travel * 0.5) * shadowLift,
    spotlightBloom: Math.max(0.08, 0.52 - travel * 0.42),
    angle: 'front',
    poseId: 'default',
  };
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
const TheWearsToggleMark: React.FC<{ compact?: boolean; on?: boolean }> = ({ compact, on = true }) => (
  <span
    aria-hidden="true"
    className={`inline-flex items-center rounded-full border-[1.5px] border-[#0E0E0E] shrink-0 ${
      on ? 'justify-end bg-[#0E0E0E]' : 'justify-start bg-[#0E0E0E]/35'
    } ${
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
  const [manualAngleIdx, setManualAngleIdx] = useState<number | null>(null);
  // "The Wears" outfit breakdown: side column on wide desktop only; starts hidden below lg
  // so the catwalk and walking model stay completely unobstructed until toggled.
  const [wearsOpen, setWearsOpen] = useState(
    () => typeof window !== 'undefined' && window.innerWidth >= 1024
  );
  // Collapsible bottom outfits selector: starts compact (1-line prev/next + Outfits button)
  // so the outfits strip never stacks over or blocks the walking runway model.
  const [outfitsOpen, setOutfitsOpen] = useState(false);
  const activeLookBtnRef = useRef<HTMLButtonElement | null>(null);
  const [figure, setFigure] = useState(() => {
    const start = sampleWalk(
      reducedMotion ? MARK_REST_MS : 0,
      activeIndex,
      !reducedMotion,
      null
    );
    return { angle: start.angle, poseId: start.poseId, showPieces: true };
  });

  const cycleMsRef = useRef(reducedMotion ? MARK_REST_MS : 0);
  const playingRef = useRef(isPlaying);
  playingRef.current = isPlaying;
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;
  const manualIdxRef = useRef(manualAngleIdx);
  manualIdxRef.current = manualAngleIdx;
  const figureKeyRef = useRef(`${figure.angle}|${figure.poseId}`);

  const walkerRef = useRef<HTMLDivElement | null>(null);
  const torsoRef = useRef<HTMLDivElement | null>(null);
  const piecesRef = useRef<HTMLDivElement | null>(null);
  const shadowRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const phaseDeskRef = useRef<HTMLSpanElement | null>(null);
  const phaseStageRef = useRef<HTMLDivElement | null>(null);
  const spotCoreRef = useRef<SVGStopElement | null>(null);
  const spotMidRef = useRef<SVGStopElement | null>(null);
  const beamRef = useRef<SVGStopElement | null>(null);
  const spotRingRef = useRef<SVGEllipseElement | null>(null);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const onStepLookRef = useRef(onStepLook);
  onStepLookRef.current = onStepLook;

  const activeLook = looks[activeIndex] ?? looks[0];
  const colorway = getColorwayById(activeLook.colorwayId);

  const paintWalk = useCallback((ms: number) => {
    const manual =
      manualIdxRef.current === null
        ? null
        : MODEL_TURNTABLE_ANGLES[manualIdxRef.current];
    const sample = sampleWalk(
      ms,
      activeIndexRef.current,
      playingRef.current,
      manual
    );
    const walker = walkerRef.current;
    if (walker) {
      walker.style.opacity = String(sample.opacity);
      walker.style.transform = `translate3d(${sample.hipShiftPx}px, calc(${sample.yPct}% + ${sample.strideBobPx}px), 0) scale(${sample.scale}) rotate(${sample.hipSwayDeg}deg)`;
    }
    const shadow = shadowRef.current;
    if (shadow) {
      shadow.style.transform = `translateX(-50%) scale(${sample.shadowScale})`;
    }
    const torso = torsoRef.current;
    if (torso) {
      torso.style.transform = `rotate(${(-sample.hipSwayDeg * 0.42).toFixed(2)}deg)`;
    }
    const pieceStride = sample.hipSwayDeg / 4.6;
    const pieceNodes = piecesRef.current?.querySelectorAll<HTMLElement>('[data-piece]');
    if (pieceNodes) {
      pieceNodes.forEach((node) => {
        const motion = manual ? undefined : stridePieceStyle(node.dataset.piece || '', pieceStride);
        if (!motion) {
          node.style.animation = manual ? 'none' : '';
          node.style.transform = '';
          node.style.transformOrigin = '';
          return;
        }
        node.style.animation = 'none';
        node.style.transform = motion.transform;
        node.style.transformOrigin = motion.transformOrigin;
      });
    }
    const bar = progressRef.current;
    if (bar) {
      bar.style.width = `${Math.min(100, (ms / TOTAL_CYCLE_MS) * 100)}%`;
    }
    if (phaseDeskRef.current && phaseDeskRef.current.textContent !== sample.phaseLabel) {
      phaseDeskRef.current.textContent = sample.phaseLabel;
    }
    if (phaseStageRef.current && phaseStageRef.current.textContent !== sample.phaseLabel) {
      phaseStageRef.current.textContent = sample.phaseLabel;
    }
    const bloom = sample.spotlightBloom;
    spotCoreRef.current?.setAttribute('stop-opacity', (0.28 + bloom * 0.22).toFixed(3));
    spotMidRef.current?.setAttribute('stop-opacity', (0.07 + bloom * 0.06).toFixed(3));
    beamRef.current?.setAttribute('stop-opacity', (0.14 + bloom * 0.14).toFixed(3));
    spotRingRef.current?.setAttribute(
      'stroke-opacity',
      (0.28 + bloom * 0.25).toFixed(3)
    );

    const key = `${sample.angle}|${sample.poseId}`;
    if (key !== figureKeyRef.current) {
      figureKeyRef.current = key;
      const showPieces =
        sample.angle === 'front' || sample.angle.startsWith('three-quarter');
      setFigure({ angle: sample.angle, poseId: sample.poseId, showPieces });
    }
  }, []);

  // Reset walk cycle whenever the active look changes
  useEffect(() => {
    setManualAngleIdx(null);
    manualIdxRef.current = null;
    const startMs = !playingRef.current || reducedMotion ? MARK_REST_MS : 0;
    cycleMsRef.current = startMs;
    paintWalk(startMs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, reducedMotion, paintWalk]);

  // The walk writes straight to the DOM. React only hears about a new photo angle.
  useEffect(() => {
    if (!isPlaying || reducedMotion) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      rafId = 0;
      if (document.hidden) return;
      const dt = Math.min(48, Math.max(0, now - lastTs));
      lastTs = now;
      const nextMs = cycleMsRef.current + dt;

      if (nextMs >= TOTAL_CYCLE_MS) {
        cycleMsRef.current = 0;
        paintWalk(0);
        if (looks.length > 1) onStepLookRef.current(1);
      } else {
        cycleMsRef.current = nextMs;
        paintWalk(nextMs);
      }

      rafId = requestAnimationFrame(tick);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (rafId === 0) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    if (!document.hidden) {
      rafId = requestAnimationFrame(tick);
    }
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isPlaying, reducedMotion, looks.length, paintWalk]);

  useLayoutEffect(() => {
    paintWalk(cycleMsRef.current);
  }, [paintWalk, isPlaying, manualAngleIdx, activeIndex]);

  useEffect(() => {
    if (!outfitsOpen) return;
    activeLookBtnRef.current?.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [activeIndex, outfitsOpen, reducedMotion]);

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
    manualIdxRef.current = null;
    setIsPlaying((prev) => {
      if (prev) {
        cycleMsRef.current = MARK_REST_MS;
        playingRef.current = false;
        return false;
      }
      if (
        cycleMsRef.current >= MARK_AT &&
        cycleMsRef.current < TURN_AT
      ) {
        cycleMsRef.current = TURN_AT;
      }
      playingRef.current = true;
      return true;
    });
  }, [onTickSound]);

  const handleManualSpin = useCallback(() => {
    onTickSound();
    playingRef.current = false;
    setIsPlaying(false);
    cycleMsRef.current = MARK_REST_MS;
    setManualAngleIdx((prev) => {
      const next = prev === null ? 1 : (prev + 1) % MODEL_TURNTABLE_ANGLES.length;
      manualIdxRef.current = next;
      return next;
    });
  }, [onTickSound]);

  const handleJumpLook = useCallback(
    (idx: number) => {
      onTickSound();
      setManualAngleIdx(null);
      manualIdxRef.current = null;
      setOutfitsOpen(false);
      if (idx === activeIndex) {
        cycleMsRef.current = 0;
        playingRef.current = true;
        setIsPlaying(true);
        return;
      }
      onSelectLookIndex(idx);
    },
    [activeIndex, onSelectLookIndex, onTickSound]
  );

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
            LOOK {lookIndexPadded} / {lookCountPadded} ·{' '}
            <span ref={phaseDeskRef}>WALKING RUNWAY</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setWearsOpen((v) => !v)}
            aria-pressed={wearsOpen}
            aria-label={wearsOpen ? 'Hide the outfit breakdown' : 'Show the outfit breakdown'}
            className={`inline-flex items-center gap-1.5 cursor-pointer ${wearsOpen ? '' : 'opacity-60'}`}
          >
            <span className="font-display font-black text-[11px] sm:text-[15px] uppercase tracking-[-0.02em] text-[#0E0E0E]">
              THE WEARS
            </span>
            <TheWearsToggleMark compact on={wearsOpen} />
          </button>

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
        {wearsOpen && (
        <aside
          aria-label="The Wears runway outfit breakdown"
          className="max-sm:absolute max-sm:left-0 max-sm:top-9 max-sm:bottom-0 max-sm:z-40 max-sm:shadow-[6px_0_18px_rgba(0,0,0,0.35)] w-[168px] sm:w-[228px] md:w-[268px] lg:w-[292px] shrink-0 border-r-[1.5px] border-[#0E0E0E] bg-[#F5F4F0]/95 flex flex-col min-h-0 z-20"
        >
          {/* Bold Condensed Headline + THE WEARS Toggle Subheader */}
          <div className="px-2 sm:px-3 pt-2 pb-1.5 sm:pt-2.5 sm:pb-2 shrink-0">
            <div className="flex items-start justify-between gap-1.5">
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
              <button
                type="button"
                onClick={() => setWearsOpen(false)}
                aria-label="Hide outfit breakdown"
                className="w-7 h-7 shrink-0 border border-[#0E0E0E]/25 bg-white hover:bg-[#0E0E0E] hover:text-white text-[#0E0E0E] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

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
        )}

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
                  ref={spotCoreRef}
                  offset="0%"
                  stopColor="#FFF4D6"
                  stopOpacity="0.31"
                />
                <stop
                  ref={spotMidRef}
                  offset="55%"
                  stopColor="#C7D2FE"
                  stopOpacity="0.08"
                />
                <stop offset="100%" stopColor="#0B0C10" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="rw-beam-cone" x1="0.5" y1="0" x2="0.5" y2="1">
                <stop
                  ref={beamRef}
                  offset="0%"
                  stopColor="#FFF8E7"
                  stopOpacity="0.16"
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
              ref={spotRingRef}
              cx="500"
              cy="610"
              rx="118"
              ry="20"
              fill="none"
              stroke="#F5E4BC"
              strokeOpacity="0.32"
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
              <div ref={phaseStageRef} className="font-mono-tabular text-[9.5px] sm:text-[10px] font-bold uppercase tracking-[0.1em] text-[#F5E4BC]/85 mt-0.5">
                WALKING RUNWAY
              </div>
            </div>
            <div className="font-mono-tabular text-[10px] font-black uppercase tracking-[0.1em] text-white/75">
              AW26
            </div>
          </div>

          {/* CENTER: WALKING MODEL ON THE PERSPECTIVE CATWALK */}
          <div className="relative flex-1 min-h-0 flex items-end justify-center pointer-events-none z-20 pb-2 sm:pb-3">
            <div
              ref={walkerRef}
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
                transformOrigin: 'center bottom',
                willChange: 'transform, opacity',
              }}
              className="relative h-[92%] sm:h-[94%] w-[96%] max-w-[560px] flex items-end justify-center pointer-events-auto cursor-pointer"
            >
              {/* Dynamic Grounded Footstep Shadow */}
              <div
                ref={shadowRef}
                aria-hidden="true"
                className="absolute -bottom-1.5 left-1/2 w-[42%] max-w-[210px] h-4 sm:h-5 rounded-full bg-black/75 blur-md pointer-events-none"
              />

              <div
                ref={torsoRef}
                className="relative h-full w-full flex items-end justify-center"
                style={{ transformOrigin: '50% 22%' }}
              >
              <VirtualTryOnHeroCanvas
                canvasRef={servedHeroCanvasRef}
                equippedItems={activeLook.equippedItems}
                colorwayId={activeLook.colorwayId}
                digitalTwin={activeLook.isUserLive ? digitalTwin : null}
                modelBaseId={modelBaseId}
                angle={figure.angle}
                poseId={figure.poseId}
                alt={`${activeLook.name} walking the runway`}
                className="relative z-10 h-full w-full drop-shadow-[0_14px_24px_rgba(0,0,0,0.55)]"
              />

              {/* Accessory / Non-Flat-Lay Overlays. Hidden on pure side and back photos. */}
              {figure.showPieces && (
                <div
                  ref={piecesRef}
                  className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 aspect-[3/5] z-20"
                >
                  {activeLook.equippedItems
                    .filter((eq) => !isPaintedOnModel(eq.itemId, activeLook.equippedItems))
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
                          <div
                            data-piece={eq.itemId}
                            className={pieceMotionClass(eq.itemId)}
                          >
                            <ItemArtwork
                              itemId={eq.itemId}
                              className="w-full h-auto block"
                            />
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
              </div>
            </div>
          </div>

          {/* BOTTOM OF CATWALK: SLIM PROGRESS RULE + COLLAPSIBLE SINGLE-ROW OUTFITS SELECTOR */}
          <div className="relative z-30 shrink-0 px-2 sm:px-3.5 pb-1.5 sm:pb-2 pt-1 bg-gradient-to-t from-[#090A0E] via-[#090A0E]/88 to-transparent">
            <div className="w-full h-[2px] bg-white/15 overflow-hidden mb-1.5">
              <div
                ref={progressRef}
                className="h-full bg-[#F5F4F0]"
              />
            </div>

            {outfitsOpen && (
              <div className="mb-1.5 flex items-center gap-1.5 overflow-x-auto overscroll-x-contain no-scrollbar pb-0.5">
                {looks.map((look, idx) => {
                  const isCurrent = idx === activeIndex;
                  return (
                    <button
                      key={look.id}
                      ref={isCurrent ? activeLookBtnRef : null}
                      type="button"
                      onClick={() => handleJumpLook(idx)}
                      aria-current={isCurrent ? 'true' : undefined}
                      title={`Watch ${look.name} walk the runway`}
                      className={`group shrink-0 h-9 sm:h-10 pl-1 pr-2 border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#F5F4F0] text-[#0E0E0E] border-[#F5F4F0]'
                          : 'bg-black/60 hover:bg-white/15 text-white/85 hover:text-white border-white/25'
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
                        <div className="text-[9px] sm:text-[10px] font-extrabold uppercase max-w-[68px] sm:max-w-[84px] truncate mt-0.5">
                          {look.name}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={() => onStepLook(-1)}
                aria-label="Previous runway look"
                className="w-8 h-8 sm:w-9 sm:h-9 border border-white/25 bg-black/50 hover:bg-[#F5F4F0] hover:text-[#0E0E0E] text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  onTickSound();
                  setOutfitsOpen((v) => !v);
                }}
                aria-expanded={outfitsOpen}
                aria-label={outfitsOpen ? 'Hide outfits selector' : 'Browse runway outfits'}
                className="flex-1 min-w-0 max-w-[320px] h-8 sm:h-9 px-2.5 border border-white/25 bg-black/55 hover:bg-white/15 text-white flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <span className="font-mono-tabular text-[10px] font-black text-[#F5E4BC] shrink-0">
                    {lookIndexPadded}/{lookCountPadded}
                  </span>
                  <span className="text-[10.5px] sm:text-[11px] font-extrabold uppercase tracking-wide truncate">
                    {activeLook.name}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 text-[9.5px] sm:text-[10px] font-black uppercase tracking-wider text-[#F5E4BC] shrink-0">
                  <span>{outfitsOpen ? 'Hide' : 'Outfits'}</span>
                  {outfitsOpen ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronUp className="w-3.5 h-3.5" />
                  )}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onStepLook(1)}
                aria-label="Next runway look"
                className="w-8 h-8 sm:w-9 sm:h-9 border border-white/25 bg-black/50 hover:bg-[#F5F4F0] hover:text-[#0E0E0E] text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RunwayLineupStage;
