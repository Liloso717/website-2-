import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ShoppingBag } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BackdropId,
  CategoryId,
  EquippedItem,
  ModelPoseId,
  PresetLook,
  SuitColorwayId,
  WardrobeItem,
} from '../types/wardrobe';
import {
  getBackdropById,
  getItemById,
  PRESET_LOOKS,
  WARDROBE_ITEMS,
} from '../data/wardrobe';
import {
  isFlatLayPiece,
  preloadAllFlatLayPieces,
} from '../utils/flatLayExtractor';
import {
  MODEL_TURNTABLE_ANGLES,
  ModelAngle,
  preloadModelBaseAngles,
} from '../utils/modelBaseExtractor';
import { Stage3DItemsOverlay } from './Stage3DItemsOverlay';
import { VirtualTryOnHeroCanvas } from './VirtualTryOnHeroCanvas';
import { isMobileOrLowMemDevice } from '../utils/mobilePerf';
import { DigitalTwinConfig } from '../utils/virtualTryOnEngine';
import { ItemArtwork } from './ItemArtwork';
import { HangTagRail } from './HangTagRail';
import { WardrobeTray } from './WardrobeTray';
import { LookbookFigureThumb } from './LookbookFigureThumb';
import { RunwaySketchFlourish } from './AtelierIllustrations';
import { StudioTooltip } from './StudioTooltip';
import { DripStats } from '../utils/dripMeter';

export type StageFormation = 'queue' | 'rollcall';

interface QueueLook {
  id: string;
  name: string;
  colorwayId: SuitColorwayId;
  backdropId: BackdropId;
  itemIds: string[];
  equippedItems: EquippedItem[];
  isUserLive: boolean;
  preset?: PresetLook;
}

interface FitQueueStageProps {
  stageRef?: React.RefObject<HTMLDivElement | null>;
  mediaRef?: React.MutableRefObject<
    HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | null
  >;
  formation: StageFormation;
  onFormationChange: (f: StageFormation) => void;
  turntableStep: number;
  onChangeTurntableStep: (nextStep: number) => void;
  activePoseId: ModelPoseId;
  onSelectPose: (poseId: ModelPoseId) => void;
  liveEquippedItems: EquippedItem[];
  liveColorwayId: SuitColorwayId;
  liveBackdropId: BackdropId;
  activeCategory: CategoryId;
  onSelectCategory: (cat: CategoryId) => void;
  onSelectColorway: (id: SuitColorwayId) => void;
  onSelectBackdrop: (id: BackdropId) => void;
  favoriteIds: string[];
  onToggleFavorite: (itemId: string) => void;
  onEquipItemOnLive: (
    item: WardrobeItem,
    overridePos?: { x: number; y: number },
    basePreset?: PresetLook
  ) => void;
  onLoadPresetToStudio: (preset: PresetLook, openDressUp: boolean) => void;
  onTickSound: () => void;
  isWardrobeOpen: boolean;
  resetSignal?: number;
  onSharePiece?: (item: WardrobeItem) => void;
  digitalTwin?: DigitalTwinConfig | null;
  dripStats?: DripStats;
  totalPrice?: number;
  onAdvertiseBrand?: () => void;
  onOpenShopFit?: () => void;
}

function buildPresetEquipped(itemIds: string[]): EquippedItem[] {
  return itemIds
    .map((id, idx) => {
      const meta = getItemById(id);
      if (!meta) return null;
      return {
        instanceId: `q_${id}_${idx}`,
        itemId: id,
        x: meta.heroAnchor.x,
        y: meta.heroAnchor.y,
        scale: meta.heroAnchor.scale,
        rotation: meta.heroAnchor.rotation ?? 0,
        flipped: false,
        zIndex: idx + 1,
      };
    })
    .filter((x): x is EquippedItem => x !== null);
}

/** Sparkle positions (in % of the figure box) for the equip burst */
const SPARKLE_POINTS: { x: number; y: number; delay: number; size: number }[] = [
  { x: 22, y: 18, delay: 0, size: 14 },
  { x: 78, y: 22, delay: 60, size: 11 },
  { x: 50, y: 8, delay: 120, size: 16 },
  { x: 15, y: 48, delay: 90, size: 10 },
  { x: 86, y: 52, delay: 30, size: 13 },
  { x: 38, y: 36, delay: 180, size: 9 },
  { x: 64, y: 40, delay: 150, size: 12 },
  { x: 28, y: 78, delay: 210, size: 10 },
  { x: 72, y: 80, delay: 240, size: 11 },
];

export const FitQueueStage: React.FC<FitQueueStageProps> = ({
  stageRef,
  mediaRef,
  formation,
  onFormationChange,
  turntableStep,
  onChangeTurntableStep,
  activePoseId,
  onSelectPose,
  liveEquippedItems,
  liveColorwayId,
  liveBackdropId,
  activeCategory,
  onSelectCategory,
  onSelectColorway,
  onSelectBackdrop,
  favoriteIds,
  onToggleFavorite,
  onEquipItemOnLive,
  onLoadPresetToStudio,
  onTickSound,
  isWardrobeOpen,
  resetSignal = 0,
  onSharePiece,
  digitalTwin = null,
  dripStats,
  totalPrice,
  onAdvertiseBrand,
  onOpenShopFit,
}) => {
  const [queuePos, setQueuePos] = useState(0);
  const [isDraggingLine, setIsDraggingLine] = useState(false);
  const [isDraggingPedestal, setIsDraggingPedestal] = useState(false);
  const [isDropTarget, setIsDropTarget] = useState(false);
  const [railDriftPx, setRailDriftPx] = useState(0);

  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const servedHeroCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const posRef = useRef(0);
  const targetPosRef = useRef<number | null>(null);
  const velRef = useRef(0);
  const lastSnappedIndexRef = useRef(0);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    lastX: number;
    lastTime: number;
    moved: boolean;
    axisLocked: 'x' | 'y' | null;
  } | null>(null);
  const pedestalDragRef = useRef<{ startX: number; startStep: number } | null>(
    null
  );

  const activeAngle: ModelAngle =
    MODEL_TURNTABLE_ANGLES[
      ((turntableStep % MODEL_TURNTABLE_ANGLES.length) +
        MODEL_TURNTABLE_ANGLES.length) %
        MODEL_TURNTABLE_ANGLES.length
    ];
  const pedestalDeg = turntableStep * 60;

  // Pre-extract clothing pieces + turnaround Model Base angles on desktop;
  // on mobile load strictly on-demand so we never spike WebKit canvas memory.
  useEffect(() => {
    if (isMobileOrLowMemDevice()) return;
    preloadAllFlatLayPieces();
    preloadModelBaseAngles();
  }, []);

  useEffect(() => {
    if (isWardrobeOpen) {
      onFormationChange('queue');
      velRef.current = 0;
      targetPosRef.current = 0;
    }
  }, [isWardrobeOpen, onFormationChange]);

  useEffect(() => {
    if (resetSignal > 0) {
      onFormationChange('queue');
      velRef.current = 0;
      targetPosRef.current = 0;
    }
  }, [resetSignal, onFormationChange]);

  const queueLooks: QueueLook[] = useMemo(() => {
    const liveLook: QueueLook = {
      id: 'live-custom-fit',
      name: 'Your Fit',
      colorwayId: liveColorwayId,
      backdropId: liveBackdropId,
      itemIds: liveEquippedItems.map((i) => i.itemId),
      equippedItems: liveEquippedItems,
      isUserLive: true,
    };

    const presetLooks: QueueLook[] = PRESET_LOOKS.map((preset) => ({
      id: preset.id,
      name: preset.name,
      colorwayId: preset.colorway,
      backdropId: preset.backdrop,
      itemIds: preset.itemIds,
      equippedItems: buildPresetEquipped(preset.itemIds),
      isUserLive: false,
      preset,
    }));

    return [liveLook, ...presetLooks];
  }, [liveEquippedItems, liveColorwayId, liveBackdropId]);

  const maxIndex = queueLooks.length - 1;
  const activeIndex = Math.max(0, Math.min(maxIndex, Math.round(queuePos)));
  const activeLook = queueLooks[activeIndex] ?? queueLooks[0];

  const railItems = useMemo(() => {
    const activeSet = new Set(activeLook.itemIds);
    const onLook = activeLook.itemIds
      .map((id) => getItemById(id))
      .filter((x): x is WardrobeItem => Boolean(x));
    const rest = WARDROBE_ITEMS.filter((item) => !activeSet.has(item.id));
    return [...onLook, ...rest];
  }, [activeLook.itemIds]);

  const activeEquippedIdSet = useMemo(
    () => new Set(activeLook.itemIds),
    [activeLook.itemIds]
  );

  // Sync external refs for Social Share snapshots
  useEffect(() => {
    if (stageRef) stageRef.current = stageContainerRef.current;
    if (mediaRef) mediaRef.current = servedHeroCanvasRef.current;
  }, [
    stageRef,
    mediaRef,
    activeIndex,
    formation,
    isWardrobeOpen,
    digitalTwin,
    activeAngle,
    activePoseId,
  ]);

  // Smooth spring & inertia physics for dragging the runway lineup carousel
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (!isDraggingLine) {
        if (targetPosRef.current !== null) {
          const diff = targetPosRef.current - posRef.current;
          if (Math.abs(diff) < 0.002) {
            posRef.current = targetPosRef.current;
            targetPosRef.current = null;
          } else {
            posRef.current += diff * Math.min(1, dt * 11);
          }
          setQueuePos(posRef.current);
        } else if (Math.abs(velRef.current) > 0.02) {
          posRef.current += velRef.current * dt;
          velRef.current *= Math.pow(0.05, dt);

          if (posRef.current < 0) {
            posRef.current = 0;
            velRef.current = 0;
          } else if (posRef.current > maxIndex) {
            posRef.current = maxIndex;
            velRef.current = 0;
          }
          setQueuePos(posRef.current);

          if (Math.abs(velRef.current) <= 0.14) {
            velRef.current = 0;
            targetPosRef.current = Math.max(
              0,
              Math.min(maxIndex, Math.round(posRef.current))
            );
          }
        }
      }

      const nearest = Math.max(
        0,
        Math.min(maxIndex, Math.round(posRef.current))
      );
      if (nearest !== lastSnappedIndexRef.current) {
        lastSnappedIndexRef.current = nearest;
        onTickSound();
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isDraggingLine, maxIndex, onTickSound]);

  const serveLookAt = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(maxIndex, index));
      velRef.current = 0;
      if (formation === 'rollcall') {
        posRef.current = clamped;
        targetPosRef.current = null;
        lastSnappedIndexRef.current = clamped;
        setQueuePos(clamped);
      } else {
        targetPosRef.current = clamped;
      }
    },
    [maxIndex, formation]
  );

  // Drag directly on the turntable pedestal disc to manually turn the 6-angle Model Base
  const handlePedestalPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    setIsDraggingPedestal(true);
    pedestalDragRef.current = { startX: e.clientX, startStep: turntableStep };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePedestalPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingPedestal || !pedestalDragRef.current) return;
    e.stopPropagation();
    const dx = e.clientX - pedestalDragRef.current.startX;
    const stepDelta = Math.round(dx / 55);
    const len = MODEL_TURNTABLE_ANGLES.length;
    const next =
      (((pedestalDragRef.current.startStep + stepDelta) % len) + len) % len;
    if (next !== turntableStep) {
      if (activePoseId !== 'default') onSelectPose('default');
      onChangeTurntableStep(next);
      onTickSound();
    }
  };

  const handlePedestalPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingPedestal) return;
    e.stopPropagation();
    setIsDraggingPedestal(false);
    const startX = pedestalDragRef.current?.startX ?? e.clientX;
    pedestalDragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    // Single tap on pedestal advances one turnaround angle cleanly
    if (Math.abs(e.clientX - startX) < 6) {
      if (activePoseId !== 'default') onSelectPose('default');
      const next = (turntableStep + 1) % MODEL_TURNTABLE_ANGLES.length;
      onChangeTurntableStep(next);
      onTickSound();
    }
  };

  // Drag open stage horizontally to slide through the runway lineup carousel (axis-locked so vertical scroll never jams on mobile)
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (formation === 'rollcall') return;
    if ((e.target as HTMLElement).closest('button, [data-turntable="true"]')) {
      return;
    }
    velRef.current = 0;
    targetPosRef.current = null;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastTime: performance.now(),
      moved: false,
      axisLocked: null,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;

    if (drag.axisLocked === null) {
      const totalDx = Math.abs(e.clientX - drag.startX);
      const totalDy = Math.abs(e.clientY - drag.startY);
      if (totalDy > 6 && totalDy >= totalDx * 0.85) {
        dragRef.current = null;
        return;
      }
      if (totalDx > 12 && totalDx > totalDy * 1.4) {
        drag.axisLocked = 'x';
        drag.moved = true;
        drag.lastX = e.clientX;
        drag.lastTime = performance.now();
        setIsDraggingLine(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture errors on touch devices
        }
      } else {
        return;
      }
    }

    const now = performance.now();
    const dx = e.clientX - drag.lastX;
    if (Math.abs(dx) > 2) drag.moved = true;
    const dt = Math.max(0.008, (now - drag.lastTime) / 1000);

    const deltaFits = -dx / 230;
    let next = posRef.current + deltaFits;
    if (next < -0.25) next = -0.25;
    if (next > maxIndex + 0.25) next = maxIndex + 0.25;

    posRef.current = next;
    const instVel = deltaFits / dt;
    velRef.current =
      velRef.current * 0.45 + Math.max(-7, Math.min(7, instVel)) * 0.55;
    setQueuePos(next);

    drag.lastX = e.clientX;
    drag.lastTime = now;
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    if (isDraggingLine) {
      setIsDraggingLine(false);
      if (Math.abs(velRef.current) < 0.35) {
        velRef.current = 0;
        targetPosRef.current = Math.max(
          0,
          Math.min(maxIndex, Math.round(posRef.current))
        );
      }
    }
  };

  const rollCallWheelAtRef = useRef(0);
  const rollCallTouchStartRef = useRef<{ x: number; y: number } | null>(null);

  const stepActiveLook = useCallback(
    (delta: -1 | 1) => {
      if (queueLooks.length <= 1) return;
      onTickSound();
      const nextIdx =
        (activeIndex + delta + queueLooks.length) % queueLooks.length;
      serveLookAt(nextIdx);
    },
    [activeIndex, queueLooks.length, onTickSound, serveLookAt]
  );

  // Keyboard ArrowLeft / ArrowRight steps effortlessly through looks in Queue and Roll Call
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepActiveLook(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepActiveLook(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stepActiveLook]);

  const handleStageWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    // Never hijack vertical page/modal scrolling — only scrub the look carousel on horizontal or Shift+wheel gestures
    const isHorizontalGesture = Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey;
    if (!isHorizontalGesture) return;

    const rawDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(rawDelta) < 2) return;

    if (formation === 'rollcall') {
      const now = performance.now();
      if (now - rollCallWheelAtRef.current < 240) return;
      rollCallWheelAtRef.current = now;
      stepActiveLook(rawDelta > 0 ? 1 : -1);
      return;
    }

    velRef.current = 0;
    const next = Math.max(0, Math.min(maxIndex, posRef.current + rawDelta / 360));
    posRef.current = next;
    targetPosRef.current = Math.max(0, Math.min(maxIndex, Math.round(next)));
    setQueuePos(next);
  };

  const handleRailScrollDelta = (deltaPx: number) => {
    setRailDriftPx((prev) => prev + deltaPx * 0.35);
    velRef.current = 0;
    const next = Math.max(
      0,
      Math.min(maxIndex, posRef.current + deltaPx / 420)
    );
    posRef.current = next;
    targetPosRef.current = Math.max(0, Math.min(maxIndex, Math.round(next)));
    setQueuePos(next);
  };

  const ensureLiveLookEditable = useCallback(() => {
    if (!activeLook.isUserLive && activeLook.preset) {
      onLoadPresetToStudio(activeLook.preset, false);
      serveLookAt(0);
    }
  }, [activeLook, onLoadPresetToStudio, serveLookAt]);

  const handleDropPiece = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDropTarget(false);
    const itemId = e.dataTransfer.getData('text/plain');
    const item = getItemById(itemId);
    if (!item) return;
    if (!activeLook.isUserLive && activeLook.preset) {
      onEquipItemOnLive(item, undefined, activeLook.preset);
      serveLookAt(0);
    } else {
      onEquipItemOnLive(item);
    }
  };

  const handleRailEquip = (item: WardrobeItem) => {
    if (!activeLook.isUserLive && activeLook.preset) {
      onEquipItemOnLive(item, undefined, activeLook.preset);
      serveLookAt(0);
    } else {
      onEquipItemOnLive(item);
    }
  };

  const activeStageBackdropClass =
    formation !== 'rollcall' && activeLook.backdropId !== 'studio'
      ? getBackdropById(activeLook.backdropId).stageClass
      : '';

  const lockstepRailPx = queuePos * 310 + railDriftPx;
  const activeBehindItems = activeLook.equippedItems
    .filter((eq) => getItemById(eq.itemId)?.zLayer === 'behind')
    .sort((a, b) => a.zIndex - b.zIndex);
  const activeFrontItems = activeLook.equippedItems
    .filter((eq) => getItemById(eq.itemId)?.zLayer !== 'behind')
    .sort((a, b) => a.zIndex - b.zIndex);

  // ── Motion: re-trigger the equip "pop" + sparkle burst whenever the served
  // look's outfit changes, and a soft settle when the pose changes.
  const equipSignature = activeLook.equippedItems
    .map((eq) => eq.instanceId)
    .join('|');
  const [equipPulse, setEquipPulse] = useState(0);
  const [posePulse, setPosePulse] = useState(0);
  const lastEquipSigRef = useRef(equipSignature);
  const lastEquipLookRef = useRef(activeLook.id);
  const lastPoseRef = useRef(activePoseId);

  useEffect(() => {
    const sameLook = lastEquipLookRef.current === activeLook.id;
    const changed = lastEquipSigRef.current !== equipSignature;
    lastEquipSigRef.current = equipSignature;
    lastEquipLookRef.current = activeLook.id;
    // Only celebrate edits to the current look, not swiping between looks
    if (sameLook && changed) setEquipPulse((n) => n + 1);
  }, [equipSignature, activeLook.id]);

  useEffect(() => {
    if (lastPoseRef.current !== activePoseId) {
      lastPoseRef.current = activePoseId;
      setPosePulse((n) => n + 1);
    }
  }, [activePoseId]);

  // Play the squash-and-stretch with the Web Animations API on a wrapper so the
  // hero canvas never remounts (keeps mobile smooth).
  const servedFigureRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    []
  );

  useEffect(() => {
    const el = servedFigureRef.current;
    if (!el || equipPulse === 0 || prefersReducedMotion || !el.animate) return;
    const anim = el.animate(
      [
        { transform: 'translateY(0) scale(1, 1)' },
        { transform: 'translateY(0.8%) scale(1.035, 0.955)', offset: 0.18 },
        { transform: 'translateY(-2.2%) scale(0.975, 1.03)', offset: 0.45 },
        { transform: 'translateY(0.4%) scale(1.012, 0.99)', offset: 0.72 },
        { transform: 'translateY(0) scale(1, 1)' },
      ],
      { duration: 560, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
    return () => anim.cancel();
  }, [equipPulse, prefersReducedMotion]);

  useEffect(() => {
    const el = servedFigureRef.current;
    if (!el || posePulse === 0 || prefersReducedMotion || !el.animate) return;
    const anim = el.animate(
      [
        { opacity: 0.55, filter: 'blur(3px)', transform: 'translateY(1.5%) rotate(-1.2deg)' },
        { opacity: 1, filter: 'blur(0px)', transform: 'translateY(0) rotate(0deg)' },
      ],
      { duration: 420, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
    );
    return () => anim.cancel();
  }, [posePulse, prefersReducedMotion]);

  return (
    <div className="flex-1 md:min-h-0 flex flex-col justify-between gap-2">
      {/* Pure Hero-First Stage (ZERO HUD buttons, ZERO words blocking hero) + Seamless Non-Overlapping Wardrobe */}
      <div className="relative flex-1 md:min-h-0 flex flex-col md:flex-row gap-2.5 md:overflow-hidden">
        <div
          ref={stageContainerRef}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerUp}
          onWheel={handleStageWheel}
          onDragOver={(e) => {
            e.preventDefault();
            if (!isDropTarget) setIsDropTarget(true);
          }}
          onDragLeave={() => setIsDropTarget(false)}
          onDrop={handleDropPiece}
          className={`relative ${
            isWardrobeOpen
              ? 'h-[300px] sm:h-[360px] shrink-0 md:h-auto md:flex-1'
              : 'h-[360px] sm:h-[420px] shrink-0 md:h-auto md:flex-1'
          } md:min-h-[420px] min-w-0 w-full rounded-2xl sm:rounded-3xl overflow-hidden select-none ${
            formation === 'rollcall'
              ? 'touch-pan-x bg-white shadow-[0_18px_48px_rgba(15,23,42,0.1)]'
              : `touch-pan-y ${activeStageBackdropClass}`
          } ${isDropTarget ? 'ring-3 ring-[#34C786] bg-[#E8FFF3]/35' : ''} ${
            formation === 'rollcall'
              ? ''
              : isDraggingLine
              ? 'cursor-grabbing'
              : 'cursor-grab'
          }`}
        >
          {/* RUNWAY CAROUSEL MODE: Full-Priority Center Hero on Interactive Brushed-Chrome Turntable Pedestal */}
          {formation === 'queue' && (
            <>
              {/* Soft Studio Spotlight & Ambient Aura Halo (Zero Hero Clutter) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
              >
                <div
                  className="w-[340px] sm:w-[480px] h-[340px] sm:h-[480px] rounded-full blur-3xl transition-all duration-500"
                  style={{
                    background:
                      dripStats?.auraGlowCss ?? 'rgba(255, 255, 255, 0.35)',
                  }}
                />
              </div>

              {/* Interactive Brushed-Chrome Turntable Pedestal (Tap or drag pedestal to turn 6-angle Model Base) */}
              <div
                data-turntable="true"
                onPointerDown={handlePedestalPointerDown}
                onPointerMove={handlePedestalPointerMove}
                onPointerUp={handlePedestalPointerUp}
                onPointerCancel={handlePedestalPointerUp}
                title="Drag or tap turntable to rotate model base"
                className={`touch-none absolute bottom-0.5 sm:bottom-1.5 left-1/2 -translate-x-1/2 w-[155px] sm:w-[270px] md:w-[300px] z-[25] flex flex-col items-center ${
                  isDraggingPedestal ? 'cursor-grabbing' : 'cursor-ew-resize'
                }`}
              >
                <div className="relative w-full h-7 sm:h-11 rounded-[50%] sims4-pedestal-top sims4-pedestal-active z-10 overflow-hidden flex items-center justify-center">
                  <svg
                    viewBox="0 0 120 120"
                    className="w-20 h-20 sm:w-32 sm:h-32 opacity-75 transition-transform duration-200"
                    style={{
                      transform: `perspective(240px) rotateX(67deg) rotateZ(${pedestalDeg}deg)`,
                    }}
                  >
                    <path
                      d="M22 60 A38 38 0 0 1 88 34"
                      fill="none"
                      stroke="#0D2F8A"
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                    <polygon points="93,38 89,24 78,34" fill="#0D2F8A" />
                    <path
                      d="M98 60 A38 38 0 0 1 32 86"
                      fill="none"
                      stroke="#0D2F8A"
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                    <polygon points="27,82 31,96 42,86" fill="#0D2F8A" />
                  </svg>
                </div>
                <div className="w-[94%] h-4 sm:h-6 -mt-3.5 sm:-mt-5 rounded-b-[48%] sims4-pedestal-base" />
              </div>

              {/* Commanding Center Hero + Quiet Left/Right Background Flankers (All on Ultra-HD Multi-Angle Model Base) */}
              {queueLooks.map((look, idx) => {
                const rel = idx - queuePos;
                const isServed = Math.abs(rel) < 0.45;
                if ((isWardrobeOpen || isMobileOrLowMemDevice()) && !isServed) return null;
                if (rel < -1.4 || rel > 1.6) return null;

                const leftPct = isServed
                  ? 50
                  : 50 + Math.sign(rel) * (29 + Math.min(1, Math.abs(rel)) * 8);

                const scale = isServed
                  ? 1
                  : Math.max(0.54, 0.65 - Math.abs(rel - Math.sign(rel)) * 0.1);

                const opacity = isServed
                  ? 1
                  : Math.max(0.18, 0.44 - Math.abs(rel - Math.sign(rel)) * 0.18);

                const zIndex = isServed ? 30 : 12;
                const bottomPx = isServed ? 14 : 24;

                const lookAngle: ModelAngle = isServed
                  ? activeAngle
                  : rel > 0
                  ? 'three-quarter-left'
                  : 'three-quarter-right';

                return (
                  <div
                    key={look.id}
                    onClick={() => {
                      if (!isServed && !dragRef.current?.moved) {
                        serveLookAt(idx);
                      }
                    }}
                    style={{
                      left: `${leftPct}%`,
                      bottom: `${bottomPx}px`,
                      height: isServed ? 'calc(100% - 26px)' : 'calc(76% - 14px)',
                      zIndex,
                      opacity,
                      transform: `translateX(-50%) scale(${scale})`,
                      transformOrigin: 'bottom center',
                    }}
                    className={`absolute ${
                      isServed
                        ? 'aspect-square max-w-[96%]'
                        : 'aspect-[3/5]'
                    } flex items-end justify-center transition-[opacity] duration-200 ${
                      isServed
                        ? 'pointer-events-none'
                        : 'cursor-pointer hover:opacity-75'
                    }`}
                  >
                    {/* Grounded Shadow for Background Flanking Fits */}
                    {!isServed && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 w-[54%] h-4 rounded-full bg-slate-900/15 blur-md"
                      />
                    )}

                    <div
                      ref={isServed ? servedFigureRef : undefined}
                      className={`relative h-full w-full flex items-end justify-center pointer-events-none ${
                        isServed ? 'dressup-idle-sway' : ''
                      }`}
                    >
                      {isServed && activeBehindItems.length > 0 && (
                        <div className="pointer-events-none absolute inset-y-0 h-full left-1/2 -translate-x-1/2 aspect-[3/5] z-[5]">
                          <Stage3DItemsOverlay
                            items={activeBehindItems}
                            heroAngleDeg={pedestalDeg}
                            layer="behind"
                          />
                        </div>
                      )}

                      {isServed && equipPulse > 0 && !prefersReducedMotion && (
                        <div
                          key={`sparkle-${equipPulse}`}
                          aria-hidden="true"
                          className="dressup-sparkle-burst pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 aspect-[3/5] z-[40]"
                        >
                          {SPARKLE_POINTS.map((pt, i) => (
                            <span
                              key={i}
                              className="dressup-sparkle"
                              style={
                                {
                                  left: `${pt.x}%`,
                                  top: `${pt.y}%`,
                                  '--sparkle-delay': `${pt.delay}ms`,
                                  '--sparkle-size': `${pt.size}px`,
                                } as React.CSSProperties
                              }
                            />
                          ))}
                        </div>
                      )}

                      <VirtualTryOnHeroCanvas
                        canvasRef={isServed ? servedHeroCanvasRef : undefined}
                        equippedItems={look.equippedItems}
                        colorwayId={look.colorwayId}
                        digitalTwin={look.isUserLive ? digitalTwin : null}
                        angle={lookAngle}
                        poseId={isServed ? activePoseId : 'default'}
                        alt={
                          look.isUserLive && digitalTwin
                            ? `${digitalTwin.name} virtual try-on`
                            : look.name
                        }
                        className="relative z-10 h-full w-full"
                      />

                      {isServed &&
                        activeFrontItems.some(
                          (eq) => !isFlatLayPiece(eq.itemId)
                        ) && (
                          <div className="pointer-events-none absolute inset-y-0 h-full left-1/2 -translate-x-1/2 aspect-[3/5] z-[24]">
                            <Stage3DItemsOverlay
                              items={activeFrontItems}
                              heroAngleDeg={pedestalDeg}
                              layer="front"
                            />
                          </div>
                        )}
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {/* ROLL CALL LINEUP MODE: Editorial Pure-White Composition (Towering Hero + Bottom-Baseline Flanking Looks + Right Vertical Editorial Copy) */}
          {formation === 'rollcall' && (() => {
            const flankingLooks = queueLooks
              .map((look, idx) => ({ look, idx }))
              .filter(({ idx }) => idx !== activeIndex);
            const leftFlank = flankingLooks[0] ?? null;
            const rightFlanks = flankingLooks.slice(1);
            const heroNumLabel = String(activeIndex + 1).padStart(2, '0');

            return (
              <div
                onTouchStart={(e) => {
                  const t = e.touches[0];
                  if (t) rollCallTouchStartRef.current = { x: t.clientX, y: t.clientY };
                }}
                onTouchEnd={(e) => {
                  const start = rollCallTouchStartRef.current;
                  rollCallTouchStartRef.current = null;
                  const t = e.changedTouches[0];
                  if (!start || !t) return;
                  const dx = t.clientX - start.x;
                  const dy = t.clientY - start.y;
                  if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.35) {
                    stepActiveLook(dx < 0 ? 1 : -1);
                  }
                }}
                className="relative w-full h-full bg-white overflow-hidden"
              >
                {/* Top-Right Architectural Brand Header + Vertical Rotated Editorial Copy + Active Look Number & Clean Steppers */}
                <div className="absolute top-4 sm:top-6 right-3 sm:right-6 z-30 flex flex-col items-end">
                  <div className="pointer-events-none font-display font-bold text-xs sm:text-base tracking-[0.14em] text-[#111111] uppercase whitespace-nowrap">
                    &lt;THEWCLUBBIGGS&gt;
                  </div>

                  <div className="mt-3 sm:mt-4 flex flex-col items-end gap-3 sm:gap-4">
                    <p
                      style={{ writingMode: 'vertical-rl' }}
                      className="pointer-events-none hidden sm:block rotate-180 text-[9px] lg:text-[10px] leading-[1.45] tracking-[0.02em] text-neutral-500 max-h-[210px] lg:max-h-[250px] text-left font-normal"
                    >
                      TheWclubbiggs archive combines Y2K luxury tailoring with
                      digital twin styling. {activeLook.name} — curated for
                      clean silhouette presence, high-impact outerwear, and
                      direct IRL storefront acquisition.
                    </p>

                    <div className="pointer-events-none flex items-center gap-2">
                      <RunwaySketchFlourish className="hidden sm:block w-5 h-11 text-neutral-500" />
                      <div className="overflow-hidden h-9 sm:h-11 flex items-center">
                        <AnimatePresence mode="wait" initial={false}>
                          <motion.div
                            key={heroNumLabel}
                            initial={{ y: 16, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            exit={{ y: -16, opacity: 0 }}
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                            className="font-sans font-light text-2xl sm:text-3xl lg:text-4xl tracking-tight text-neutral-500 leading-none"
                          >
                            {heroNumLabel}
                          </motion.div>
                        </AnimatePresence>
                      </div>
                    </div>

                    {queueLooks.length > 1 && (
                      <div className="flex items-center gap-1">
                        <StudioTooltip
                          label="Previous Look"
                          shortcut="←"
                          placement="bottom"
                        >
                          <motion.button
                            whileHover={{ scale: 1.08 }}
                            whileTap={{ scale: 0.9 }}
                            type="button"
                            onClick={() => stepActiveLook(-1)}
                            aria-label="Previous look in roll call"
                            className="w-8 h-8 sm:w-7 sm:h-7 rounded-full border border-neutral-200 hover:border-black bg-white/90 hover:bg-black text-neutral-700 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </motion.button>
                        </StudioTooltip>
                        <StudioTooltip
                          label="Next Look"
                          shortcut="→"
                          placement="bottom"
                        >
                          <motion.button
                            whileHover={{ scale: 1.08 }}
                            whileTap={{ scale: 0.9 }}
                            type="button"
                            onClick={() => stepActiveLook(1)}
                            aria-label="Next look in roll call"
                            className="w-8 h-8 sm:w-7 sm:h-7 rounded-full border border-neutral-200 hover:border-black bg-white/90 hover:bg-black text-neutral-700 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </motion.button>
                        </StudioTooltip>
                      </div>
                    )}
                  </div>
                </div>

                {/* Giant Towering Selected Hero Model (Left-of-Center, Grounded on Floor Baseline) */}
                <button
                  type="button"
                  onClick={() => {
                    onTickSound();
                    onFormationChange('queue');
                  }}
                  title={`${activeLook.name} — Click to style on turntable`}
                  aria-label={`Style ${activeLook.name} on turntable`}
                  className="absolute bottom-4 sm:bottom-5 left-[42%] sm:left-[35%] -translate-x-1/2 h-[calc(100%-30px)] sm:h-[calc(100%-36px)] aspect-[3/5] max-w-[66%] z-20 flex items-end justify-center cursor-pointer group"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={activeLook.id}
                      initial={{ opacity: 0, y: 12, scale: 0.975 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8, scale: 0.985 }}
                      transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                      className="relative h-full w-full flex items-end justify-center pointer-events-none transition-transform duration-300 group-hover:scale-[1.015]"
                    >
                      <VirtualTryOnHeroCanvas
                        canvasRef={servedHeroCanvasRef}
                        equippedItems={activeLook.equippedItems}
                        colorwayId={activeLook.colorwayId}
                        digitalTwin={activeLook.isUserLive ? digitalTwin : null}
                        angle={activeAngle}
                        poseId={activePoseId}
                        alt={activeLook.name}
                        className="h-full w-full"
                      />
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
                                zIndex:
                                  meta.zLayer === 'behind' ? 5 : 22 + eq.zIndex,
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
                    </motion.div>
                  </AnimatePresence>
                </button>

                {/* Bottom-Left Flanking Standing Model (Look 02) */}
                {leftFlank && (
                  <button
                    key={leftFlank.look.id}
                    type="button"
                    onClick={() => {
                      onTickSound();
                      serveLookAt(leftFlank.idx);
                    }}
                    title={`Select ${leftFlank.look.name}`}
                    className="absolute bottom-2 sm:bottom-3 left-1.5 sm:left-4 z-30 h-[36%] sm:h-[42%] w-[21%] sm:w-[15%] max-w-[140px] flex flex-col items-center justify-end cursor-pointer group"
                  >
                    <div className="relative flex-1 w-full min-h-0 flex items-end justify-center transition-transform duration-200 group-hover:scale-105">
                      <LookbookFigureThumb
                        equippedItems={leftFlank.look.equippedItems}
                        colorwayId={leftFlank.look.colorwayId}
                        digitalTwin={
                          leftFlank.look.isUserLive ? digitalTwin : null
                        }
                        angle="front"
                        poseId="relaxed-stand"
                        alt={leftFlank.look.name}
                      />
                    </div>
                    <span className="mt-1 text-[10px] sm:text-xs font-medium tracking-tight text-neutral-800 group-hover:text-black whitespace-nowrap">
                      Look {String(leftFlank.idx + 1).padStart(2, '0')}
                    </span>
                  </button>
                )}

                {/* Bottom-Right Flanking Row of Standing Models (Scrollable if > 3 Looks) */}
                <div className="absolute bottom-2 sm:bottom-3 right-1.5 sm:right-5 z-30 h-[36%] sm:h-[42%] w-[56%] sm:w-[48%] max-w-[480px] flex items-end justify-start sm:justify-end gap-1 sm:gap-2 overflow-x-auto no-scrollbar touch-pan-x px-0.5">
                  {rightFlanks.map(({ look, idx }) => (
                    <button
                      key={look.id}
                      type="button"
                      onClick={() => {
                        onTickSound();
                        serveLookAt(idx);
                      }}
                      title={`Select ${look.name}`}
                      className={`relative h-full ${
                        rightFlanks.length <= 3
                          ? 'flex-1 min-w-[66px]'
                          : 'w-[32%] min-w-[74px] shrink-0'
                      } flex flex-col items-center justify-end cursor-pointer group`}
                    >
                      <div className="relative flex-1 w-full min-h-0 flex items-end justify-center transition-transform duration-200 group-hover:scale-105">
                        <LookbookFigureThumb
                          equippedItems={look.equippedItems}
                          colorwayId={look.colorwayId}
                          digitalTwin={look.isUserLive ? digitalTwin : null}
                          angle="front"
                          poseId="relaxed-stand"
                          alt={look.name}
                        />
                      </div>
                      <span className="mt-1 text-[10px] sm:text-xs font-medium tracking-tight text-neutral-800 group-hover:text-black whitespace-nowrap">
                        Look {String(idx + 1).padStart(2, '0')}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Shop Fit CTA Positioned Right Beside the Dress-Up Model */}
          {onOpenShopFit && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              className={`absolute z-[36] ${
                formation === 'rollcall'
                  ? 'top-2.5 right-2.5 sm:top-4 sm:right-4'
                  : 'bottom-2.5 right-2.5 sm:bottom-4 sm:right-4'
              }`}
            >
              <StudioTooltip
                label="Shop This Fit IRL"
                hint="Partner brand links or signed thermal receipt"
                placement="top"
              >
                <button
                  type="button"
                  onClick={onOpenShopFit}
                  className="sims4-btn-confirm h-9 sm:h-10 px-3.5 sm:px-4 rounded-full inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm font-display font-extrabold tracking-tight cursor-pointer whitespace-nowrap shadow-[0_6px_18px_rgba(27,24,21,0.22)]"
                >
                  <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 stroke-[2.5]" />
                  <span>Shop Fit</span>
                </button>
              </StudioTooltip>
            </div>
          )}
        </div>

        {/* Non-Overlapping Wardrobe Drawer (Beside Hero on Desktop, Spacious Scrollable Bottom Sheet on Mobile) */}
        <AnimatePresence initial={false}>
          {isWardrobeOpen && (
            <motion.aside
              key="wardrobe-drawer"
              initial={{ opacity: 0, x: 24, y: 12 }}
              animate={{ opacity: 1, x: 0, y: 0 }}
              exit={{ opacity: 0, x: 20, y: 10 }}
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              aria-label="Wardrobe"
              className="w-full md:w-[336px] lg:w-[376px] shrink-0 md:flex-none md:min-h-0 md:h-full flex flex-col"
            >
              <WardrobeTray
                activeCategory={activeCategory}
                onSelectCategory={onSelectCategory}
                activePoseId={activePoseId}
                onSelectPose={onSelectPose}
                equippedItems={liveEquippedItems}
                onEquipItem={handleRailEquip}
                favoriteIds={favoriteIds}
                onToggleFavorite={onToggleFavorite}
                activeColorway={liveColorwayId}
                onSelectColorway={(id) => {
                  ensureLiveLookEditable();
                  onSelectColorway(id);
                }}
                activeBackdrop={liveBackdropId}
                onSelectBackdrop={(id) => {
                  ensureLiveLookEditable();
                  onSelectBackdrop(id);
                }}
                onApplyPreset={(preset) => {
                  onLoadPresetToStudio(preset, false);
                  serveLookAt(0);
                }}
                onSharePiece={onSharePiece}
                dripStats={dripStats}
                totalPrice={totalPrice}
                onAdvertiseBrand={onAdvertiseBrand}
              />
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      {/* Compact Garment Rail Strictly Below the Hero (Hidden when Wardrobe is Open) */}
      {!isWardrobeOpen && (
        <div className="shrink-0">
          <HangTagRail
            items={railItems}
            equippedIds={activeEquippedIdSet}
            favoriteIds={favoriteIds}
            onToggleFavorite={onToggleFavorite}
            lockstepOffsetPx={lockstepRailPx}
            onRailScrollDelta={handleRailScrollDelta}
            onEquipItem={handleRailEquip}
            compact
          />
        </div>
      )}
    </div>
  );
};
