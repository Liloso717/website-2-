import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Camera, ChevronDown, Flame, Glasses, Layers, Lightbulb, RotateCw, ShoppingBag, Sparkles, ZoomIn, ZoomOut } from 'lucide-react';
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
  AvatarModelBaseId,
  MODEL_TURNTABLE_ANGLES,
  ModelAngle,
  preloadModelBaseAngles,
  preloadModelBaseZoom,
} from '../utils/modelBaseExtractor';
import { EditStylePanel } from './EditStylePanel';
import { VirtualTryOnHeroCanvas } from './VirtualTryOnHeroCanvas';
import { ModelBaseZoomStage } from './ModelBaseZoomStage';
import { FitPieceBreakdownStage } from './FitPieceBreakdownStage';
import { FloatingJadeEmerald } from './FloatingJadeEmerald';
import { CarStageBackdrop } from './CarStageBackdrop';
import { isMobileOrLowMemDevice } from '../utils/mobilePerf';
import {
  PIECE_DROP_EVENT,
  PIECE_HOVER_EVENT,
  shouldSuppressPieceClick,
  startPresetDrag,
  type PieceDropDetail,
  type PieceHoverDetail,
} from '../utils/pieceDrag';
import { DigitalTwinConfig } from '../utils/virtualTryOnEngine';
import { HangTagRail } from './HangTagRail';
import { WardrobeTray } from './WardrobeTray';
import { StudioTooltip } from './StudioTooltip';
import { DripStats } from '../utils/dripMeter';
import type { RunwayQueueLook } from './RunwayLineupStage';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import {
  loadLocalVotedPieceIds,
  saveLocalVotedPieceIds,
  subscribePieceRankings,
  togglePieceVote,
  type PieceVoteTotalsMap,
} from '../../utils/pieceRankings';

const Stage3DItemsOverlay = lazyWithRetry(() =>
  import('./Stage3DItemsOverlay').then((m) => ({
    default: m.Stage3DItemsOverlay,
  }))
);

const ThreeDressUpStage = lazyWithRetry(() =>
  import('./ThreeDressUpStage').then((m) => ({
    default: m.ThreeDressUpStage,
  }))
);

const Biggs3DStage = lazyWithRetry(() =>
  import('./Biggs3DStage').then((m) => ({ default: m.Biggs3DStage }))
);

const RunwayLineupStage = lazyWithRetry(() =>
  import('./RunwayLineupStage').then((m) => ({ default: m.RunwayLineupStage }))
);
import { IRL_MODEL_LOOKS } from '../data/irlModels';
import { IrlModelDressedPhoto } from './IrlModelDressedPhoto';
import { IrlMerchPanel } from './IrlMerchPanel';
import { isOfficialMerchItem, isRealIrlProduct } from '../data/productArt';
import type { IrlCheckoutSelection } from './IrlModelStage';
import {
  applyStudioLightPreset,
  captureStudioPhotoDataUrl,
  createInitialStudioLighting,
  DEFAULT_PHOTO_MODE_SETTINGS,
  PHOTO_GRADE_OPTIONS,
  PhotoModeSettings,
  StudioLightingState,
} from '../utils/studioLighting';
import { useShopCatalog } from '../../services/shopifyShop';
import { getClashingMerch } from '../../room3d/biggsMerch';
import { snapFigure } from '../utils/figureSnapshot';
import {
  PhotoModeBottomDock,
  PhotoModeStageFrame,
  PhotoModeTopBar,
  StudioLightControlsBar,
  StudioLightFrontWashAndHandles,
  StudioLightStageBackdropLayer,
} from './StudioLightOverlay';

export type StageFormation = 'queue' | 'rollcall';
export type ModelViewMode = 'avatar' | 'irl';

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
    basePreset?: PresetLook,
    replacedIds?: string[]
  ) => void;
  onLoadPresetToStudio: (preset: PresetLook, openDressUp: boolean) => void;
  onTickSound: () => void;
  isWardrobeOpen: boolean;
  /** Closes the wardrobe (used by the phone bottom sheet's scrim and handle) */
  onCloseWardrobe?: () => void;
  resetSignal?: number;
  onSharePiece?: (item: WardrobeItem) => void;
  digitalTwin?: DigitalTwinConfig | null;
  dripStats?: DripStats;
  totalPrice?: number;
  onAdvertiseBrand?: () => void;
  onOpenShopFit?: () => void;
  onShopRunwayLook?: (look: RunwayQueueLook) => void;
  modelViewMode: ModelViewMode;
  onChangeModelViewMode: (next: ModelViewMode) => void;
  avatarModelBaseId?: AvatarModelBaseId;
  onChangeAvatarModelBaseId?: (next: AvatarModelBaseId) => void;
  activeIrlLookId: string;
  onSelectIrlLookId: (lookId: string) => void;
  onBuyIrlItems: (selection: IrlCheckoutSelection) => void;
  onTryIrlLookOnAvatar: (itemIds: string[]) => void;
  availableWs?: number;
  avatarFitWCost?: number;
  ownedAvatarItemIds?: string[];
  lockerItemIds?: string[];
  onAddSomeSmoothToBag?: () => void;
  onSomeSmoothStageCheckout?: () => void;
  onOpenSocialShare?: () => void;
  onPhotoModeChange?: (active: boolean) => void;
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

/** Floats "+6 drip" over the meter when a piece raises the score. */
const DripGain: React.FC<{ score: number }> = ({ score }) => {
  const prev = useRef(score);
  const [gain, setGain] = useState<{ amount: number; id: number } | null>(null);
  useEffect(() => {
    const amount = Math.round(score - prev.current);
    prev.current = score;
    if (amount > 0) setGain((g) => ({ amount, id: (g?.id ?? 0) + 1 }));
  }, [score]);
  if (!gain) return null;
  return (
    <span
      key={gain.id}
      aria-hidden="true"
      onAnimationEnd={() => setGain(null)}
      className="career-float pointer-events-none absolute -top-7 left-0 z-10 px-2 py-0.5 rounded-full bg-[#FFD23F] border-2 border-[#1E1B18] text-[13px] font-extrabold text-[#1B1815] whitespace-nowrap"
    >
      +{gain.amount} drip
    </span>
  );
};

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
  onEquipItemOnLive: equipOnLive,
  onLoadPresetToStudio,
  onTickSound,
  isWardrobeOpen,
  onCloseWardrobe,
  resetSignal = 0,
  onSharePiece,
  digitalTwin = null,
  dripStats,
  totalPrice,
  onAdvertiseBrand,
  onOpenShopFit,
  onShopRunwayLook,
  modelViewMode,
  onChangeModelViewMode,
  avatarModelBaseId = 'base-1',
  onChangeAvatarModelBaseId,
  activeIrlLookId,
  onSelectIrlLookId,
  onBuyIrlItems,
  onTryIrlLookOnAvatar: _onTryIrlLookOnAvatar,
  availableWs = 0,
  avatarFitWCost = 0,
  ownedAvatarItemIds = [],
  lockerItemIds = [],
  onAddSomeSmoothToBag,
  onSomeSmoothStageCheckout,
  onOpenSocialShare,
  onPhotoModeChange,
}) => {
  const [queuePos, setQueuePos] = useState(0);
  const [isDraggingLine, setIsDraggingLine] = useState(false);
  const [isDraggingPedestal, setIsDraggingPedestal] = useState(false);
  const [isDropTarget, setIsDropTarget] = useState(false);
  const [dropHoverLabel, setDropHoverLabel] = useState<string | null>(null);
  const [dropFlashKey, setDropFlashKey] = useState(0);
  const [isEditStyleOpen, setIsEditStyleOpen] = useState(false);
  const [railDriftPx, setRailDriftPx] = useState(0);
  const [isZoomSpecsOpen, setIsZoomSpecsOpen] = useState(false);
  const [isBreakdownOpen, setIsBreakdownOpen] = useState(false);
  const [studioLighting, setStudioLighting] = useState<StudioLightingState>(() =>
    createInitialStudioLighting()
  );
  const [isLightingPanelOpen, setIsLightingPanelOpen] = useState(false);
  const [isPhotoMode, setIsPhotoMode] = useState(false);
  const [photoSettings, setPhotoSettings] = useState<PhotoModeSettings>(() => ({
    ...DEFAULT_PHOTO_MODE_SETTINGS,
  }));
  const [capturedShots, setCapturedShots] = useState<string[]>([]);
  const [activePreviewShot, setActivePreviewShot] = useState<string | null>(null);
  const [isCapturingPhoto, setIsCapturingPhoto] = useState(false);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [showSponsorInfo, setShowSponsorInfo] = useState(false);
  const [threeStageFailed, setThreeStageFailed] = useState<boolean>(() =>
    isMobileOrLowMemDevice()
  );
  // Biggs in real 3D, wearing the shop's merch. The flat bases (#1 to #5) stay one tap away
  const [biggs3DOn, setBiggs3DOn] = useState(true);
  const [biggs3DFailed, setBiggs3DFailed] = useState(false);
  const [biggsCloseUp, setBiggsCloseUp] = useState(false);
  const handleBiggs3DUnavailable = useCallback(() => setBiggs3DFailed(true), []);
  const [cloudPieceVotes, setCloudPieceVotes] = useState<PieceVoteTotalsMap>({});
  const [optimisticPieceVoteDeltas, setOptimisticPieceVoteDeltas] =
    useState<PieceVoteTotalsMap>({});
  const [votedPieceIds, setVotedPieceIds] = useState<string[]>(() =>
    loadLocalVotedPieceIds()
  );
  const [pendingPieceVoteId, setPendingPieceVoteId] = useState<string | null>(
    null
  );

  useEffect(() => {
    const unsubscribe = subscribePieceRankings((totals) => {
      setCloudPieceVotes(totals);
    });
    return () => unsubscribe();
  }, []);

  const effectivePieceVoteTotals = useMemo(() => {
    const merged: PieceVoteTotalsMap = { ...cloudPieceVotes };
    for (const [id, delta] of Object.entries(optimisticPieceVoteDeltas)) {
      const next = Math.max(0, (merged[id] ?? 0) + delta);
      if (next > 0) merged[id] = next;
      else delete merged[id];
    }
    return merged;
  }, [cloudPieceVotes, optimisticPieceVoteDeltas]);

  const handleTogglePieceVote = useCallback(
    async (itemId: string) => {
      if (pendingPieceVoteId === itemId) return;
      setPendingPieceVoteId(itemId);

      const wasVoted = votedPieceIds.includes(itemId);
      const prevVotedIds = votedPieceIds;
      const nextVotedIds = wasVoted
        ? prevVotedIds.filter((id) => id !== itemId)
        : Array.from(new Set([...prevVotedIds, itemId]));

      setVotedPieceIds(nextVotedIds);
      saveLocalVotedPieceIds(nextVotedIds);
      setOptimisticPieceVoteDeltas((prev) => ({
        ...prev,
        [itemId]: (prev[itemId] ?? 0) + (wasVoted ? -1 : 1),
      }));

      try {
        const res = await togglePieceVote(itemId);
        const syncedVotedIds = res.voted
          ? Array.from(new Set([...prevVotedIds, itemId]))
          : prevVotedIds.filter((id) => id !== itemId);
        setVotedPieceIds(syncedVotedIds);
        saveLocalVotedPieceIds(syncedVotedIds);
        setCloudPieceVotes((prev) => ({
          ...prev,
          [itemId]: res.votes,
        }));
        setOptimisticPieceVoteDeltas((prev) => {
          const next = { ...prev };
          delete next[itemId];
          return next;
        });
      } catch {
        setVotedPieceIds(prevVotedIds);
        saveLocalVotedPieceIds(prevVotedIds);
        setOptimisticPieceVoteDeltas((prev) => {
          const next = { ...prev };
          delete next[itemId];
          return next;
        });
      } finally {
        setPendingPieceVoteId((cur) => (cur === itemId ? null : cur));
      }
    },
    [pendingPieceVoteId, votedPieceIds]
  );

  const handleThreeStageUnavailable = useCallback(() => {
    setThreeStageFailed(true);
  }, []);

  useEffect(() => {
    onPhotoModeChange?.(isPhotoMode);
  }, [isPhotoMode, onPhotoModeChange]);

  useEffect(() => {
    return () => {
      onPhotoModeChange?.(false);
    };
  }, [onPhotoModeChange]);

  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const servedHeroCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const webglStageCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Shop merch is worn from its store photo; the WebGL stage has no model for it and
  // would show a sparkle, so those fits use the photo stage instead.
  const usePhotoStage =
    threeStageFailed || liveEquippedItems.some((eq) => isOfficialMerchItem(eq.itemId));
  const isBiggs3D =
    biggs3DOn &&
    !biggs3DFailed &&
    formation === 'queue' &&
    modelViewMode === 'avatar' &&
    !isZoomSpecsOpen &&
    !isBreakdownOpen;
  const { products: shopProducts } = useShopCatalog();
  const onEquipItemOnLive: typeof equipOnLive = (item, overridePos, basePreset) =>
    equipOnLive(
      item,
      overridePos,
      basePreset,
      // In 3D he wears one top, one bottom and one hat, so nothing hides under another piece
      isBiggs3D ? getClashingMerch(item.id, liveEquippedItems.map((eq) => eq.itemId), shopProducts) : undefined
    );
  const useThreeStage =
    !isBiggs3D &&
    formation === 'queue' &&
    modelViewMode === 'avatar' &&
    !isZoomSpecsOpen &&
    !isBreakdownOpen &&
    !usePhotoStage;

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
    startStep: number;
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
  const pedestalDeg = turntableStep * (360 / MODEL_TURNTABLE_ANGLES.length);

  const lastBase1VariantRef = useRef<'base-1' | 'base-1-shades'>(
    avatarModelBaseId === 'base-1' ? 'base-1' : 'base-1-shades'
  );
  const lastBase2VariantRef = useRef<'base-2' | 'base-2-amber'>(
    avatarModelBaseId === 'base-2-amber' ? 'base-2-amber' : 'base-2'
  );
  const lastBase5VariantRef = useRef<'base-5' | 'base-5-sky'>(
    avatarModelBaseId === 'base-5-sky' ? 'base-5-sky' : 'base-5'
  );
  useEffect(() => {
    if (avatarModelBaseId === 'base-1' || avatarModelBaseId === 'base-1-shades') {
      lastBase1VariantRef.current = avatarModelBaseId;
    }
    if (avatarModelBaseId === 'base-2' || avatarModelBaseId === 'base-2-amber') {
      lastBase2VariantRef.current = avatarModelBaseId;
    }
    if (avatarModelBaseId === 'base-5' || avatarModelBaseId === 'base-5-sky') {
      lastBase5VariantRef.current = avatarModelBaseId;
    }
  }, [avatarModelBaseId]);

  // Pre-extract clothing pieces + turnaround Model Base angles on desktop;
  // on mobile load strictly on-demand so we never spike WebKit canvas memory.
  useEffect(() => {
    if (isMobileOrLowMemDevice()) return;
    preloadAllFlatLayPieces();
    preloadModelBaseAngles(avatarModelBaseId);
    preloadModelBaseZoom(avatarModelBaseId);
    if (avatarModelBaseId === 'base-1' || avatarModelBaseId === 'base-1-shades') {
      const alt: AvatarModelBaseId =
        avatarModelBaseId === 'base-1' ? 'base-1-shades' : 'base-1';
      preloadModelBaseAngles(alt);
      preloadModelBaseZoom(alt);
    } else if (
      avatarModelBaseId === 'base-2' ||
      avatarModelBaseId === 'base-2-amber'
    ) {
      const alt: AvatarModelBaseId =
        avatarModelBaseId === 'base-2' ? 'base-2-amber' : 'base-2';
      preloadModelBaseAngles(alt);
      preloadModelBaseZoom(alt);
    } else if (
      avatarModelBaseId === 'base-5' ||
      avatarModelBaseId === 'base-5-sky'
    ) {
      const alt: AvatarModelBaseId =
        avatarModelBaseId === 'base-5' ? 'base-5-sky' : 'base-5';
      preloadModelBaseAngles(alt);
      preloadModelBaseZoom(alt);
    }
  }, [avatarModelBaseId]);

  useEffect(() => {
    if (modelViewMode !== 'avatar' || formation === 'rollcall') {
      setIsZoomSpecsOpen(false);
      setIsBreakdownOpen(false);
    }
  }, [modelViewMode, formation]);

  const wakePhysicsRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (isWardrobeOpen) {
      onFormationChange('queue');
      velRef.current = 0;
      targetPosRef.current = 0;
      wakePhysicsRef.current();
    }
  }, [isWardrobeOpen, onFormationChange]);

  useEffect(() => {
    if (resetSignal > 0) {
      onFormationChange('queue');
      velRef.current = 0;
      targetPosRef.current = 0;
      wakePhysicsRef.current();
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
  const activeIrlLook = useMemo(
    () =>
      IRL_MODEL_LOOKS.find((look) => look.id === activeIrlLookId) ??
      IRL_MODEL_LOOKS[0],
    [activeIrlLookId]
  );
  // The IRL model only wears / sells real products (Printful merch + Some Smooth)
  const irlEquippedItems = useMemo(
    () => liveEquippedItems.filter((eq) => isRealIrlProduct(eq.itemId)),
    [liveEquippedItems]
  );

  const irlCheckoutItemIds = useMemo(() => {
    const equippedMetas = irlEquippedItems
      .map((eq) => getItemById(eq.itemId))
      .filter((m): m is WardrobeItem => Boolean(m && m.availability !== 'sold_out'));

    if (equippedMetas.length === 0) {
      return activeIrlLook.hotspots.map((h) => h.itemId);
    }

    const occupiedSlots = new Set(
      equippedMetas.filter((m) => m.slot !== 'free').map((m) => m.slot)
    );
    const merged: string[] = [];
    const seen = new Set<string>();

    // When viewing a product showcase (e.g. Some Smooth), keep the showcase item first
    if (activeIrlLook.isProductShowcase) {
      for (const h of activeIrlLook.hotspots) {
        if (!seen.has(h.itemId)) {
          seen.add(h.itemId);
          merged.push(h.itemId);
        }
      }
    }

    // Include the user's selected pieces on the IRL model
    for (const m of equippedMetas) {
      if (!seen.has(m.id)) {
        seen.add(m.id);
        merged.push(m.id);
      }
    }
    // Keep remaining Broadway IRL base pieces whose slots weren't replaced
    for (const h of activeIrlLook.hotspots) {
      if (seen.has(h.itemId)) continue;
      const baseMeta = getItemById(h.itemId);
      if (baseMeta && baseMeta.slot !== 'free' && occupiedSlots.has(baseMeta.slot)) {
        continue;
      }
      seen.add(h.itemId);
      merged.push(h.itemId);
    }
    return merged;
  }, [irlEquippedItems, activeIrlLook]);
  const irlCheckoutTotalUsd = useMemo(
    () =>
      irlCheckoutItemIds.reduce((sum, id) => {
        const meta = getItemById(id);
        return sum + (meta?.price ?? 0);
      }, 0),
    [irlCheckoutItemIds]
  );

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

  // Demand-driven spring & inertia physics for dragging the runway lineup carousel (sleeps at 0% CPU when settled)
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      rafId = 0;
      if (document.hidden || isDraggingLine) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      let stillMoving = false;

      if (targetPosRef.current !== null) {
        const diff = targetPosRef.current - posRef.current;
        if (Math.abs(diff) < 0.002) {
          posRef.current = targetPosRef.current;
          targetPosRef.current = null;
        } else {
          posRef.current += diff * Math.min(1, dt * 11);
          stillMoving = true;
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
          stillMoving = true;
        } else {
          stillMoving = true;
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

      if (stillMoving) {
        rafId = requestAnimationFrame(step);
      }
    };

    const wake = () => {
      if (document.hidden || isDraggingLine) return;
      if (
        rafId === 0 &&
        (targetPosRef.current !== null || Math.abs(velRef.current) > 0.02)
      ) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(step);
      }
    };
    wakePhysicsRef.current = wake;

    const onVisibilityChange = () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden) {
        wake();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    wake();

    return () => {
      wakePhysicsRef.current = () => {};
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (rafId) cancelAnimationFrame(rafId);
    };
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
        wakePhysicsRef.current();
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

  // Drag open stage horizontally:
  // - While dressing up (isWardrobeOpen), spins the 360° model base instead of swapping onto random preset outfits.
  // - When browsing the full runway queue (wardrobe closed), slides smoothly through the lineup carousel.
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (formation === 'rollcall') return;
    if ((e.target as HTMLElement).closest('button, [data-turntable="true"]')) {
      return;
    }
    velRef.current = 0;
    targetPosRef.current = isWardrobeOpen ? 0 : null;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastTime: performance.now(),
      moved: false,
      axisLocked: null,
      startStep: turntableStep,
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
        if (!isWardrobeOpen) {
          setIsDraggingLine(true);
        }
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture errors on touch devices
        }
      } else {
        return;
      }
    }

    // In active dress-up mode, dragging horizontally spins the 360° avatar without attaching preset clothes
    if (isWardrobeOpen) {
      if (modelViewMode === 'avatar' && !isZoomSpecsOpen && !isBreakdownOpen) {
        const totalDx = e.clientX - drag.startX;
        const stepDelta = Math.round(totalDx / 75);
        const len = MODEL_TURNTABLE_ANGLES.length;
        const nextStep = (((drag.startStep + stepDelta) % len) + len) % len;
        if (nextStep !== turntableStep) {
          if (activePoseId !== 'default') onSelectPose('default');
          onChangeTurntableStep(nextStep);
          onTickSound();
        }
      }
      drag.lastX = e.clientX;
      drag.lastTime = performance.now();
      return;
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
      wakePhysicsRef.current();
    }
  };

  const rollCallWheelAtRef = useRef(0);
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
      if (isWardrobeOpen && formation === 'queue') {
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
  }, [stepActiveLook, isWardrobeOpen, formation]);

  const handleStageWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    // Never switch onto preset outfits while actively dressing up the live model
    if (isWardrobeOpen && formation === 'queue') return;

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
    wakePhysicsRef.current();
  };

  // Scrolling the bottom hang-tag rail only scrolls the rail — never swaps the model onto a preset outfit
  const handleRailScrollDelta = (deltaPx: number) => {
    setRailDriftPx((prev) => prev + deltaPx);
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
    onEquipItemOnLive(item);
    if (!activeLook.isUserLive) serveLookAt(0);
  };

  // Touch & mouse drag & drop from the Fits & Pieces sidebar (see utils/pieceDrag.ts)
  const equipDroppedRef = useRef<(detail: PieceDropDetail) => void>(() => {});
  equipDroppedRef.current = (detail: PieceDropDetail) => {
    if (detail.presetId) {
      const preset = PRESET_LOOKS.find((p) => p.id === detail.presetId);
      if (!preset) return;
      onLoadPresetToStudio(preset, false);
      serveLookAt(0);
      setDropFlashKey((k) => k + 1);
      return;
    }
    if (!detail.itemId) return;
    const item = getItemById(detail.itemId);
    if (!item) return;
    onEquipItemOnLive(item);
    if (!activeLook.isUserLive) serveLookAt(0);
    setDropFlashKey((k) => k + 1);
  };
  useEffect(() => {
    const onHover = (e: Event) => {
      const detail = (e as CustomEvent<PieceHoverDetail>).detail;
      const over = !!detail?.over;
      setIsDropTarget(over);
      setDropHoverLabel(over ? detail?.label ?? null : null);
    };
    const onDrop = (e: Event) => {
      setIsDropTarget(false);
      setDropHoverLabel(null);
      const detail = (e as CustomEvent<PieceDropDetail>).detail;
      if (detail?.itemId || detail?.presetId) {
        equipDroppedRef.current(detail);
      }
    };
    window.addEventListener(PIECE_HOVER_EVENT, onHover);
    window.addEventListener(PIECE_DROP_EVENT, onDrop);
    return () => {
      window.removeEventListener(PIECE_HOVER_EVENT, onHover);
      window.removeEventListener(PIECE_DROP_EVENT, onDrop);
    };
  }, []);

  const handleRailEquip = (item: WardrobeItem) => {
    onEquipItemOnLive(item);
    if (
      isZoomSpecsOpen &&
      item.slot !== 'hat' &&
      item.slot !== 'eyewear' &&
      item.slot !== 'face' &&
      item.slot !== 'chain'
    ) {
      setIsZoomSpecsOpen(false);
    }
    if (
      modelViewMode === 'irl' &&
      activeIrlLook.isProductShowcase &&
      item.id !== 'wcb-some-smooth'
    ) {
      const wearableLook = IRL_MODEL_LOOKS.find((l) => !l.isProductShowcase);
      if (wearableLook) {
        onSelectIrlLookId(wearableLook.id);
      }
    }
    if (!activeLook.isUserLive) {
      if (isWardrobeOpen) {
        velRef.current = 0;
        targetPosRef.current = null;
        posRef.current = 0;
        lastSnappedIndexRef.current = 0;
        setQueuePos(0);
      } else {
        serveLookAt(0);
      }
    }
  };

  const activeBackdropOption = getBackdropById(activeLook.backdropId);
  const isCarBackdrop = Boolean(
    formation !== 'rollcall' &&
      activeBackdropOption.isCar &&
      activeBackdropOption.imageSrc
  );

  const activeStageBackdropClass =
    formation !== 'rollcall' && activeLook.backdropId !== 'studio'
      ? activeBackdropOption.stageClass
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

  /**
   * Top Horizontal Axis: Strictly Model Identity controls (Avatar/IRL + Base #1-#5 + active variant).
   * Fits cleanly with zero horizontal scrolling on mobile and desktop.
   */
  const renderStageToolbar = () => (
    <div className="shrink-0 relative z-20 w-full max-w-full flex flex-wrap items-center justify-between gap-1 sm:gap-1.5 px-0.5 overflow-x-hidden">
      <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 min-w-0 max-w-full">
        <div
          role="group"
          aria-label="Switch between Avatar mode and IRL Model mode"
          className="p-0.5 rounded-full bg-white/95 border border-[#1B1815]/15 inline-flex items-center gap-0.5 shrink-0"
        >
          <button
            type="button"
            onClick={() => {
              if (modelViewMode !== 'avatar') {
                onTickSound();
                onChangeModelViewMode('avatar');
              }
            }}
            aria-pressed={modelViewMode === 'avatar'}
            className={`h-7 sm:h-8 px-2 sm:px-3 rounded-full inline-flex items-center gap-1 text-[11px] sm:text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              modelViewMode === 'avatar'
                ? 'bg-[#111111] text-white'
                : 'text-[#3F3A34] hover:text-[#111111]'
            }`}
          >
            <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span>Avatar</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (modelViewMode !== 'irl') {
                onTickSound();
                onChangeModelViewMode('irl');
              }
            }}
            aria-pressed={modelViewMode === 'irl'}
            className={`h-7 sm:h-8 px-2 sm:px-3 rounded-full inline-flex items-center gap-1 text-[11px] sm:text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              modelViewMode === 'irl'
                ? 'bg-[#111111] text-white'
                : 'text-[#3F3A34] hover:text-[#111111]'
            }`}
          >
            <Camera className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span>IRL</span>
          </button>
        </div>

        {modelViewMode === 'avatar' && onChangeAvatarModelBaseId && (
          <div
            role="group"
            aria-label="Select dress-up avatar model base"
            className="p-0.5 rounded-full bg-white/95 border border-[#1B1815]/15 inline-flex flex-wrap items-center gap-0.5 max-w-full"
          >
            {!biggs3DFailed && (
              <button
                type="button"
                onClick={() => {
                  if (!biggs3DOn) {
                    onTickSound();
                    setBiggs3DOn(true);
                  }
                }}
                aria-pressed={biggs3DOn}
                aria-label="Biggs in 3D"
                className={`h-7 sm:h-8 px-2 sm:px-2.5 rounded-full inline-flex items-center text-[11px] sm:text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  biggs3DOn ? 'bg-[#0F766E] text-white' : 'text-[#3F3A34] hover:text-[#111111]'
                }`}
              >
                3D
              </button>
            )}
            {(
              [
                {
                  id: 'base-1' as const,
                  active:
                    avatarModelBaseId === 'base-1' ||
                    avatarModelBaseId === 'base-1-shades',
                  short: '#1',
                  full: 'Base #1',
                },
                {
                  id: 'base-2' as const,
                  active:
                    avatarModelBaseId === 'base-2' ||
                    avatarModelBaseId === 'base-2-amber',
                  short: '#2',
                  full: 'Base #2',
                },
                {
                  id: 'base-3' as const,
                  active: avatarModelBaseId === 'base-3',
                  short: '#3',
                  full: 'Base #3',
                },
                {
                  id: 'base-4' as const,
                  active: avatarModelBaseId === 'base-4',
                  short: '#4',
                  full: 'Base #4',
                },
                {
                  id: 'base-5' as const,
                  active:
                    avatarModelBaseId === 'base-5' ||
                    avatarModelBaseId === 'base-5-sky',
                  short: '#5',
                  full: 'Base #5',
                },
              ]
            ).map((base) => ({ ...base, active: base.active && (!biggs3DOn || biggs3DFailed), chosen: base.active })).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  if (biggs3DOn) {
                    setBiggs3DOn(false);
                    if (opt.chosen) onTickSound();
                  }
                  if (!opt.chosen) {
                    onTickSound();
                    onChangeAvatarModelBaseId(
                      opt.id === 'base-1'
                        ? lastBase1VariantRef.current
                        : opt.id === 'base-2'
                        ? lastBase2VariantRef.current
                        : opt.id === 'base-5'
                        ? lastBase5VariantRef.current
                        : opt.id
                    );
                  }
                }}
                aria-pressed={opt.active}
                aria-label={opt.full}
                className={`h-7 sm:h-8 px-1.5 sm:px-2.5 rounded-full inline-flex items-center text-[11px] sm:text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  opt.active
                    ? 'bg-[#111111] text-white'
                    : 'text-[#3F3A34] hover:text-[#111111]'
                }`}
              >
                <span className="lg:hidden">{opt.short}</span>
                <span className="hidden lg:inline">{opt.full}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Right Side of Horizontal Top Strip: Active Model Variant or IRL Look Switcher */}
      <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 min-w-0 max-w-full">
        {modelViewMode === 'avatar' &&
          (!biggs3DOn || biggs3DFailed) &&
          onChangeAvatarModelBaseId &&
          (avatarModelBaseId === 'base-1' ||
            avatarModelBaseId === 'base-1-shades') && (
            <button
              type="button"
              onClick={() => {
                onTickSound();
                onChangeAvatarModelBaseId(
                  avatarModelBaseId === 'base-1-shades'
                    ? 'base-1'
                    : 'base-1-shades'
                );
              }}
              aria-pressed={avatarModelBaseId === 'base-1-shades'}
              aria-label={
                avatarModelBaseId === 'base-1-shades'
                  ? 'Switch base model to without glasses'
                  : 'Switch base model to with glasses'
              }
              title={
                avatarModelBaseId === 'base-1-shades'
                  ? 'With Glasses · Tap to remove'
                  : 'Without Glasses · Tap to add'
              }
              className={`h-7 sm:h-8 px-2 sm:px-2.5 rounded-full border inline-flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                avatarModelBaseId === 'base-1-shades'
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-white/95 text-[#111111] border-[#1B1815]/15 hover:bg-white'
              }`}
            >
              <Glasses className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">
                {avatarModelBaseId === 'base-1-shades'
                  ? 'Glasses'
                  : 'No Glasses'}
              </span>
            </button>
          )}

        {modelViewMode === 'avatar' &&
          onChangeAvatarModelBaseId &&
          (avatarModelBaseId === 'base-2' ||
            avatarModelBaseId === 'base-2-amber') && (
            <div
              role="group"
              aria-label="Select Base #2 outfit color"
              className="p-0.5 rounded-full bg-white/95 border border-[#1B1815]/15 inline-flex items-center gap-0.5 shrink-0"
            >
              {(
                [
                  {
                    id: 'base-2' as const,
                    label: 'Crimson',
                    swatch: 'bg-[#B91C1C]',
                  },
                  {
                    id: 'base-2-amber' as const,
                    label: 'Orange',
                    swatch: 'bg-gradient-to-tr from-[#5C3317] to-[#EA580C]',
                  },
                ]
              ).map((colorOpt) => {
                const active = avatarModelBaseId === colorOpt.id;
                return (
                  <button
                    key={colorOpt.id}
                    type="button"
                    onClick={() => {
                      if (!active) {
                        onTickSound();
                        onChangeAvatarModelBaseId(colorOpt.id);
                      }
                    }}
                    aria-pressed={active}
                    aria-label={`Switch Base #2 outfit color to ${colorOpt.label}`}
                    title={`${colorOpt.label} colorway`}
                    className={`h-7 sm:h-8 px-2 sm:px-2.5 rounded-full inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#111111] text-white'
                        : 'text-[#3F3A34] hover:text-[#111111]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`w-3 h-3 rounded-full shrink-0 ring-1 ${
                        active ? 'ring-white/80' : 'ring-black/20'
                      } ${colorOpt.swatch}`}
                    />
                    <span className="hidden sm:inline">
                      {colorOpt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

        {modelViewMode === 'avatar' &&
          onChangeAvatarModelBaseId &&
          (avatarModelBaseId === 'base-5' ||
            avatarModelBaseId === 'base-5-sky') && (
            <div
              role="group"
              aria-label="Select Base #5 flame pants color"
              className="p-0.5 rounded-full bg-white/95 border border-[#1B1815]/15 inline-flex items-center gap-0.5 shrink-0"
            >
              {(
                [
                  {
                    id: 'base-5' as const,
                    label: 'Navy',
                    swatch: 'bg-[#1D2D50]',
                  },
                  {
                    id: 'base-5-sky' as const,
                    label: 'Sky Blue',
                    swatch: 'bg-[#4B9CD3]',
                  },
                ]
              ).map((colorOpt) => {
                const active = avatarModelBaseId === colorOpt.id;
                return (
                  <button
                    key={colorOpt.id}
                    type="button"
                    onClick={() => {
                      if (!active) {
                        onTickSound();
                        onChangeAvatarModelBaseId(colorOpt.id);
                      }
                    }}
                    aria-pressed={active}
                    aria-label={`Switch Base #5 flame pants color to ${colorOpt.label}`}
                    title={`${colorOpt.label} colorway`}
                    className={`h-7 sm:h-8 px-2 sm:px-2.5 rounded-full inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#111111] text-white'
                        : 'text-[#3F3A34] hover:text-[#111111]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`w-3 h-3 rounded-full shrink-0 ring-1 ${
                        active ? 'ring-white/80' : 'ring-black/20'
                      } ${colorOpt.swatch}`}
                    />
                    <span className="hidden sm:inline">
                      {colorOpt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

        {modelViewMode === 'irl' &&
          formation !== 'rollcall' &&
          IRL_MODEL_LOOKS.length > 1 && (
            <div
              role="tablist"
              aria-label="Select IRL model photo"
              className="inline-flex flex-wrap items-center gap-0.5 p-0.5 rounded-2xl sm:rounded-full bg-white/95 border border-[#1B1815]/15 max-w-full"
            >
              {IRL_MODEL_LOOKS.map((look) => {
                const active = look.id === activeIrlLook.id;
                return (
                  <button
                    key={look.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      onTickSound();
                      onSelectIrlLookId(look.id);
                      if (look.id === 'some-smooth-wellness') {
                        onAddSomeSmoothToBag?.();
                      }
                    }}
                    className={`h-7 sm:h-8 px-2 sm:px-2.5 rounded-full text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#111111] text-white'
                        : 'text-[#4F4840] hover:text-[#111111]'
                    }`}
                  >
                    {look.shortLabel}
                  </button>
                );
              })}
            </div>
          )}
      </div>
    </div>
  );

  /**
   * Left Vertical Axis Tool Rail: Sits strictly OUTSIDE the left edge of the model stage
   * with Turn, Pieces, Zoom, Lights, and Photo cleanly aligned vertically.
   */
  const renderLeftStageToolRail = () => {
    const isZoomed = isBiggs3D ? biggsCloseUp : isZoomSpecsOpen;
    if (formation === 'rollcall' || isPhotoMode) return null;

    const btnBase =
      'w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer shadow-[0_2px_8px_rgba(27,24,21,0.06)]';
    const btnIdle =
      'bg-[#FFFDF7]/95 text-[#1B1815] border-[#1B1815]/15 hover:bg-white hover:border-[#1B1815]/30';
    const btnActive = 'bg-[#111111] text-white border-[#111111] shadow-md';

    return (
      <aside
        aria-label="Stage view and studio tools"
        className="shrink-0 flex flex-col items-center justify-center gap-2 sm:gap-2.5 py-1 select-none"
      >
        {modelViewMode === 'avatar' && (
          <>
            <StudioTooltip
              label="Rotate Model 90°"
              hint="Spin turntable to inspect front, side & back"
              placement="right"
            >
              <button
                type="button"
                onClick={() => {
                  onTickSound();
                  if (activePoseId !== 'default') {
                    onSelectPose('default');
                  }
                  onChangeTurntableStep(
                    (turntableStep + 1) % MODEL_TURNTABLE_ANGLES.length
                  );
                }}
                aria-label="Rotate model 90 degrees"
                className={`${btnBase} ${btnIdle}`}
              >
                <RotateCw className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="hidden sm:block text-[9px] font-extrabold leading-none tracking-tight">
                  Turn
                </span>
              </button>
            </StudioTooltip>

            {!isBiggs3D && (
            <StudioTooltip
              label={isBreakdownOpen ? 'Back to 360°' : 'Piece Breakdown'}
              hint="Inspect individual outfit pieces around the model"
              placement="right"
            >
              <button
                type="button"
                onClick={() => {
                  onTickSound();
                  setIsBreakdownOpen((prev) => {
                    const next = !prev;
                    if (next) setIsZoomSpecsOpen(false);
                    return next;
                  });
                }}
                aria-pressed={isBreakdownOpen}
                aria-label={
                  isBreakdownOpen
                    ? 'Exit piece breakdown view'
                    : 'View piece breakdown around model'
                }
                className={`${btnBase} ${isBreakdownOpen ? btnActive : btnIdle}`}
              >
                <Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="hidden sm:block text-[9px] font-extrabold leading-none tracking-tight">
                  Pieces
                </span>
              </button>
            </StudioTooltip>
            )}

            <StudioTooltip
              label={isZoomed ? 'Back to Full Body' : 'Close-Up Zoom'}
              hint="Zoom in to inspect character detail specs"
              placement="right"
            >
              <button
                type="button"
                onClick={() => {
                  onTickSound();
                  if (isBiggs3D) {
                    setBiggsCloseUp((prev) => !prev);
                    return;
                  }
                  setIsZoomSpecsOpen((prev) => {
                    const next = !prev;
                    if (next) setIsBreakdownOpen(false);
                    return next;
                  });
                }}
                aria-pressed={isZoomed}
                aria-label={
                  isZoomed
                    ? 'Zoom out to full body model'
                    : 'Zoom in for close-up character detail specs'
                }
                className={`${btnBase} ${isZoomed ? btnActive : btnIdle}`}
              >
                {isZoomed ? (
                  <ZoomOut className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                ) : (
                  <ZoomIn className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                )}
                <span className="hidden sm:block text-[9px] font-extrabold leading-none tracking-tight">
                  {isZoomed ? 'Full' : 'Zoom'}
                </span>
              </button>
            </StudioTooltip>

            <div
              aria-hidden="true"
              className="w-5 h-px bg-[#1B1815]/15 my-0.5"
            />
          </>
        )}

        {!isBiggs3D && (
        <StudioTooltip
          label="Studio Lighting"
          hint="Drag key & rim lights around the model"
          placement="right"
        >
          <button
            type="button"
            onClick={() => {
              onTickSound();
              setIsLightingPanelOpen((prev) => {
                const next = !prev;
                if (next && !studioLighting.enabled) {
                  setStudioLighting((curr) =>
                    applyStudioLightPreset('editorial', curr)
                  );
                }
                return next;
              });
            }}
            aria-pressed={isLightingPanelOpen || studioLighting.enabled}
            aria-label="Toggle draggable studio lighting"
            className={`${btnBase} ${
              isLightingPanelOpen || studioLighting.enabled
                ? 'bg-[#111111] text-[#FFC37A] border-[#111111] shadow-md'
                : btnIdle
            }`}
          >
            <Lightbulb className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="hidden sm:block text-[9px] font-extrabold leading-none tracking-tight">
              Lights
            </span>
          </button>
        </StudioTooltip>
        )}

        <StudioTooltip
          label="Studio Photo Mode"
          hint="Frame shots, apply film grades & save PNG"
          placement="right"
        >
          <button
            type="button"
            onClick={() => {
              onTickSound();
              setIsZoomSpecsOpen(false);
              setIsBreakdownOpen(false);
              setIsLightingPanelOpen(false);
              setIsPhotoMode(true);
            }}
            aria-label="Open Studio Photo Mode"
            className={`${btnBase} ${btnIdle} hover:bg-[#111111] hover:text-white hover:border-[#111111]`}
          >
            <Camera className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="hidden sm:block text-[9px] font-extrabold leading-none tracking-tight">
              Photo
            </span>
          </button>
        </StudioTooltip>
      </aside>
    );
  };

  /**
   * Bottom Horizontal Axis Strictly BELOW the Hero Model (Zero Hero Overlap):
   * Houses both the compact Exclusive Sponsored Ad Slot and the Drip/Aura/Shop Fit dock.
   */
  const renderUnderModelDock = () => {
    if (formation === 'rollcall') return null;
    const isIrl = modelViewMode === 'irl';
    const exclusiveSponsor = PRESET_LOOKS.find((p) => p.sponsored);

    return (
      <div className="relative z-[30] shrink-0 flex flex-col gap-1 min-w-0">
        <div className="flex flex-col xl:flex-row items-stretch gap-1.5 min-w-0">
          {/* Drip · Aura · Shop Fit Dock (Auto-wraps when narrow so Shop Fit NEVER overlaps Aura) */}
          <div className="flex-1 min-w-0 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-2xl bg-[#FFFDF7]/95 border border-[#1B1815]/15 shadow-[0_4px_14px_rgba(27,24,21,0.08)] flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1">
            {dripStats ? (
              <div className="relative flex-1 min-w-0 basis-[118px] max-w-full">
                <DripGain score={dripStats.score} />
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs font-mono-tabular font-extrabold leading-tight">
                  <span className="inline-flex items-center gap-1 text-[#1B1815] whitespace-nowrap shrink-0">
                    <Flame className="hidden sm:block w-3.5 h-3.5 text-[#FF6B57] shrink-0" />
                    <span>
                      DRIP {dripStats.score >= 95 ? 'MAX' : dripStats.score}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#0D2F8A] whitespace-nowrap shrink-0">
                    <Sparkles className="hidden sm:block w-3.5 h-3.5 text-[#34C786] shrink-0" />
                    <span>
                      AURA {dripStats.aura >= 95 ? 'MAX' : dripStats.aura}
                    </span>
                  </span>
                  {!isIrl && (
                    <span className="hidden 2xl:inline text-[#6D5F4D] font-bold whitespace-nowrap shrink-0">
                      {availableWs.toLocaleString()} W&apos;s
                    </span>
                  )}
                </div>
                <div className="mt-1 w-full h-1.5 rounded-full bg-[#E7DEC8] overflow-hidden">
                  <div
                    className="h-full rounded-full sims4-meter-fill transition-all duration-300"
                    style={{ width: `${Math.max(10, dripStats.score)}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="flex-1 min-w-0" />
            )}

            <div className="shrink-0 ml-auto flex items-center gap-1.5">
              {isIrl ? (
                <StudioTooltip
                  label="Buy IRL Fit (USD)"
                  hint="Purchase real physical clothing items in USD"
                  placement="top"
                >
                  <button
                    type="button"
                    disabled={irlCheckoutItemIds.length === 0}
                    onClick={() =>
                      onBuyIrlItems({
                        look: activeIrlLook,
                        itemIds: irlCheckoutItemIds,
                      })
                    }
                    className="sims4-btn-confirm h-7 sm:h-8 px-2.5 sm:px-3.5 rounded-full inline-flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-display font-extrabold tracking-tight cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <ShoppingBag className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />
                    <span>
                      {irlCheckoutItemIds.length === 0
                        ? 'Wear merch to shop'
                        : `Shop · $${irlCheckoutTotalUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })}`}
                    </span>
                  </button>
                </StudioTooltip>
              ) : onOpenShopFit ? (
                <StudioTooltip
                  label="Shop Fit (Virtual W's)"
                  hint="Unlock equipped Avatar pieces using your virtual W's balance"
                  placement="top"
                >
                  <button
                    type="button"
                    onClick={onOpenShopFit}
                    className="sims4-btn-confirm h-7 sm:h-8 px-2.5 sm:px-3.5 rounded-full inline-flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-display font-extrabold tracking-tight cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <ShoppingBag className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />
                    <span>
                      {avatarFitWCost > 0
                        ? `Shop · ${avatarFitWCost.toLocaleString()} W's`
                        : 'Shop Fit'}
                    </span>
                  </button>
                </StudioTooltip>
              ) : null}
            </div>
          </div>

          {/* Exclusive Single-Brand Sponsored Ad Slot (Hidden on narrow mobile so the hero model gets maximum stage height) */}
          {exclusiveSponsor && (
            <div className="hidden md:flex xl:w-[320px] 2xl:w-[360px] shrink-0 relative overflow-hidden rounded-2xl border border-[#C9A24A] bg-gradient-to-r from-[#2A1F14] via-[#4A3220] to-[#1B140D] shadow-[0_4px_14px_rgba(42,31,20,0.22)] px-2.5 py-1 flex-col justify-center gap-0.5 min-w-0">
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 opacity-25 bg-[radial-gradient(circle_at_85%_15%,#F3D48A_0%,transparent_55%)]"
              />

              {/* Row 1: Unobstructed Brand Placement + Info Toggle */}
              <div className="relative flex items-center justify-between gap-1.5 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="px-1.5 py-0.5 rounded-md bg-[#C9A24A] text-[9px] font-black uppercase tracking-[0.12em] text-[#1B140D] shrink-0">
                    Ad
                  </span>
                  <span className="text-[12px] sm:text-[13px] leading-tight font-black text-white tracking-tight truncate">
                    {exclusiveSponsor.sponsorBrand || exclusiveSponsor.name}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowSponsorInfo((prev) => !prev)}
                  onPointerDown={(e) => e.stopPropagation()}
                  aria-expanded={showSponsorInfo}
                  aria-label="Sponsored slot info"
                  className="shrink-0 h-5 px-1.5 rounded-full text-[10px] font-bold text-[#E9D3A0] hover:text-white inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                >
                  <span>{showSponsorInfo ? 'Close' : 'Info'}</span>
                  <ChevronDown
                    className={`w-3 h-3 transition-transform ${
                      showSponsorInfo ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>

              {/* Row 2: Subtitle + Separate Try Fit Action Pill */}
              <div className="relative flex items-center justify-between gap-2 min-w-0">
                <span className="text-[10.5px] sm:text-[11px] text-[#E9D3A0]/90 leading-tight truncate min-w-0 flex-1">
                  {exclusiveSponsor.subtitle}
                </span>
                <button
                  type="button"
                  onPointerDown={(e) =>
                    startPresetDrag(
                      e,
                      exclusiveSponsor.id,
                      exclusiveSponsor.sponsorBrand || exclusiveSponsor.name
                    )
                  }
                  onContextMenu={(e) => e.preventDefault()}
                  onClick={() => {
                    if (shouldSuppressPieceClick()) return;
                    onTickSound();
                    onLoadPresetToStudio(exclusiveSponsor, false);
                    serveLookAt(0);
                  }}
                  title={`Try ${exclusiveSponsor.sponsorBrand || exclusiveSponsor.name} fit`}
                  style={{
                    WebkitTouchCallout: 'none',
                    WebkitUserSelect: 'none',
                    userSelect: 'none',
                  }}
                  className="shrink-0 inline-flex items-center gap-1 h-6 px-2.5 rounded-full bg-white hover:bg-[#F3D48A] text-[10.5px] font-extrabold text-[#1B140D] transition-colors whitespace-nowrap cursor-grab active:cursor-grabbing"
                >
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span>Try fit</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Expandable Sponsor Placement Info Drawer (Strictly Below Hero) */}
        {exclusiveSponsor && showSponsorInfo && (
          <div className="rounded-xl bg-[#FFFDF7] border border-[#1E1B18]/15 px-3 py-2 text-[11.5px] text-[#3B332A] flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-xs">
            <p className="leading-snug text-[#5E5242]">
              <strong className="text-[#1B1815]">
                Exclusive 1-Brand Outfit Placement:
              </strong>{' '}
              Only one brand holds this featured dress-up slot at a time. Approved
              partners rotate in by priority bid.
            </p>
            {onAdvertiseBrand && (
              <button
                type="button"
                onClick={() => {
                  setShowSponsorInfo(false);
                  onAdvertiseBrand();
                }}
                className="shrink-0 inline-flex items-center gap-1 text-[11.5px] font-extrabold text-[#0D2F8A] hover:underline cursor-pointer whitespace-nowrap"
              >
                <span>Apply for Sponsored Slot</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  const activePhotoGradeCss = useMemo(() => {
    if (!isPhotoMode) return undefined;
    const g = PHOTO_GRADE_OPTIONS.find((opt) => opt.id === photoSettings.grade);
    return g && g.cssFilter !== 'none' ? g.cssFilter : undefined;
  }, [isPhotoMode, photoSettings.grade]);

  const handleSnapStudioPhoto = useCallback(async () => {
    if (isCapturingPhoto) return;
    setIsCapturingPhoto(true);
    onTickSound();
    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 180);

    try {
      const dataUrl = await captureStudioPhotoDataUrl({
        modelViewMode,
        avatarCanvas: isBiggs3D
          ? snapFigure(servedHeroCanvasRef.current)
          : servedHeroCanvasRef.current,
        webglStageCanvas: useThreeStage ? webglStageCanvasRef.current : null,
        irlPhotoSrc: activeIrlLook.photoSrc,
        isIrlProductShowcase: Boolean(activeIrlLook.isProductShowcase),
        backdrop: activeBackdropOption,
        lighting: studioLighting,
        photoSettings,
        lookTitle:
          modelViewMode === 'irl' ? activeIrlLook.title : activeLook.name,
      });
      if (dataUrl) {
        setCapturedShots((prev) => [dataUrl, ...prev].slice(0, 12));
        setActivePreviewShot(dataUrl);
      }
    } finally {
      setIsCapturingPhoto(false);
    }
  }, [
    isCapturingPhoto,
    onTickSound,
    modelViewMode,
    isBiggs3D,
    useThreeStage,
    activeIrlLook,
    activeBackdropOption,
    studioLighting,
    photoSettings,
    activeLook.name,
  ]);

  const handleDownloadStudioPhoto = useCallback((dataUrl: string) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `wclub-studio-${Date.now().toString(36)}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, []);

  return (
    <div className="flex-1 min-h-0 flex flex-col justify-between gap-1.5">
      {/* Top Horizontal Axis: Identity Strip OR Exterior Photo Mode Top Bar (Zero Model Overlap) */}
      {isPhotoMode && formation === 'queue' ? (
        <PhotoModeTopBar
          settings={photoSettings}
          onChangeSettings={setPhotoSettings}
          lighting={studioLighting}
          showLightTray={isLightingPanelOpen}
          onToggleLightTray={() => {
            setIsLightingPanelOpen((prev) => {
              const next = !prev;
              if (next && !studioLighting.enabled) {
                setStudioLighting((curr) =>
                  applyStudioLightPreset('editorial', curr)
                );
              }
              return next;
            });
          }}
          onExitPhotoMode={() => {
            setActivePreviewShot(null);
            setIsLightingPanelOpen(false);
            setIsPhotoMode(false);
          }}
          onTickSound={onTickSound}
        />
      ) : (
        renderStageToolbar()
      )}

      {/* Dual-Axis Studio Workspace: [Left Vertical Tool Rail] | [100% Unobstructed Hero Stage] | [Right Wardrobe Drawer] */}
      <div className="relative flex-1 min-h-0 flex flex-row gap-1.5 sm:gap-2.5 overflow-hidden">
        {renderLeftStageToolRail()}
        <div className="flex-1 h-full min-h-0 min-w-0 flex flex-col gap-1.5">
        <div
          ref={stageContainerRef}
          data-dress-drop-zone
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
          className={`relative flex-1 h-full min-h-0 min-w-0 rounded-2xl sm:rounded-3xl overflow-hidden select-none ${
            formation === 'rollcall'
              ? 'touch-pan-y bg-[#0B0C10] shadow-[0_18px_48px_rgba(15,23,42,0.28)]'
              : `touch-pan-y ${activeStageBackdropClass}`
          } ${isDropTarget ? 'ring-4 ring-[#2DD4BF] bg-[#E6FFFA]/40' : ''} ${
            formation === 'rollcall'
              ? ''
              : isDraggingLine
              ? 'cursor-grabbing'
              : 'cursor-grab'
          }`}
        >
          {/* Studio Lighting Backdrop Wash + Dynamic Floor Shadow (2D fallback & IRL Mode; Three.js renders real 3D lights) */}
          {formation === 'queue' && !useThreeStage && (
            <StudioLightStageBackdropLayer lighting={studioLighting} />
          )}

          {/* Photo Mode Film Grade & Camera Zoom/Pan Subject Wrapper */}
          <div
            style={
              isPhotoMode
                ? {
                    filter: activePhotoGradeCss,
                    transform: `scale(${photoSettings.zoom}) translateY(${photoSettings.panY * 0.6}%)`,
                    transformOrigin: '50% 60%',
                  }
                : undefined
            }
            className="relative w-full h-full transition-transform duration-150"
          >
          {/* Drag & drop feedback: "Drop to wear" hint while hovering, burst when a piece lands */}
          {isDropTarget && (
            <div className="pointer-events-none absolute inset-0 z-30 flex items-start justify-center pt-3 sm:pt-4 px-2">
              <span className="max-w-full truncate px-3 py-1.5 rounded-full bg-[#0F766E] text-white text-[12px] sm:text-[13px] font-extrabold shadow-lg border border-[#99F6E4] animate-pulse">
                {dropHoverLabel ? `Drop ${dropHoverLabel}` : 'Drop to wear'}
              </span>
            </div>
          )}
          <AnimatePresence>
            {dropFlashKey > 0 && (
              <motion.div
                key={dropFlashKey}
                className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
                initial={{ opacity: 1 }}
                animate={{ opacity: 0 }}
                transition={{ duration: 0.7, ease: 'easeOut' }}
              >
                <motion.div
                  className="w-40 h-40 rounded-full border-4 border-[#2DD4BF]"
                  initial={{ scale: 0.3, opacity: 0.9 }}
                  animate={{ scale: 2.2, opacity: 0 }}
                  transition={{ duration: 0.6, ease: 'easeOut' }}
                />
                <motion.span
                  className="absolute px-3 py-1.5 rounded-full bg-white/95 text-[#0F766E] text-[14px] font-black shadow-lg"
                  initial={{ y: 10, scale: 0.8 }}
                  animate={{ y: -24, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 18 }}
                >
                  Equipped!
                </motion.span>
              </motion.div>
            )}
          </AnimatePresence>
          {/* RUNWAY CAROUSEL MODE: Full-Priority Center Hero (Virtual Avatar or IRL Model with live dressed clothing) */}
          {formation === 'queue' && modelViewMode === 'irl' && (
            <>
            <IrlModelDressedPhoto
              look={activeIrlLook}
              equippedItems={irlEquippedItems}
              inBag={
                lockerItemIds.includes('wcb-some-smooth') ||
                liveEquippedItems.some((eq) => eq.itemId === 'wcb-some-smooth')
              }
              onProductShowcaseClick={(clickedLook) => {
                if (clickedLook.id === 'some-smooth-wellness') {
                  onSomeSmoothStageCheckout?.();
                } else {
                  onBuyIrlItems({
                    look: clickedLook,
                    itemIds: irlCheckoutItemIds,
                  });
                }
              }}
            />
            {!isPhotoMode && (
            <IrlMerchPanel
              look={activeIrlLook}
              wornItemIds={irlEquippedItems.map((eq) => eq.itemId)}
              onBuyIrlItems={onBuyIrlItems}
              onWear={(item) => onEquipItemOnLive(item)}
              onTickSound={onTickSound}
            />
            )}
            </>
          )}

          {formation === 'queue' && modelViewMode === 'avatar' && (
            <>
              {isZoomSpecsOpen ? (
                <ModelBaseZoomStage
                  modelBaseId={avatarModelBaseId}
                  equippedItems={activeLook.equippedItems}
                  onExitZoom={() => {
                    onTickSound();
                    setIsZoomSpecsOpen(false);
                  }}
                />
              ) : isBreakdownOpen ? (
                <FitPieceBreakdownStage
                  modelBaseId={avatarModelBaseId}
                  equippedItems={liveEquippedItems}
                  colorwayId={liveColorwayId}
                  poseId={activePoseId}
                  digitalTwin={digitalTwin}
                  pieceVoteTotals={effectivePieceVoteTotals}
                  votedPieceIds={votedPieceIds}
                  pendingPieceVoteId={pendingPieceVoteId}
                  onTogglePieceVote={handleTogglePieceVote}
                  onTogglePiece={(item) => {
                    onTickSound();
                    onEquipItemOnLive(item);
                  }}
                  onEquipFullSet={(preset) => {
                    onTickSound();
                    onLoadPresetToStudio(preset, false);
                  }}
                  onExitBreakdown={() => {
                    onTickSound();
                    setIsBreakdownOpen(false);
                  }}
                />
              ) : (
                <>

              {/* Selected Car Collection Background (Full-Fit Uncropped Behind Dress-Up Model) */}
              <AnimatePresence mode="wait">
                {isCarBackdrop && activeBackdropOption.imageSrc && (
                  <motion.div
                    key={activeBackdropOption.id}
                    aria-hidden="true"
                    initial={{ opacity: 0, scale: 1.02 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.99 }}
                    transition={{ duration: 0.32, ease: 'easeOut' }}
                    className="pointer-events-none absolute inset-0 z-[4] overflow-hidden"
                  >
                    <CarStageBackdrop backdrop={activeBackdropOption} />
                  </motion.div>
                )}
              </AnimatePresence>

              {isBiggs3D ? (
                <div className="relative z-[15] w-full h-full">
                  <Suspense fallback={null}>
                    <Biggs3DStage
                      equippedItems={activeLook.equippedItems}
                      turntableStep={turntableStep}
                      stepsPerTurn={MODEL_TURNTABLE_ANGLES.length}
                      closeUp={biggsCloseUp}
                      prefersReducedMotion={prefersReducedMotion}
                      canvasRef={servedHeroCanvasRef}
                      onUnavailable={handleBiggs3DUnavailable}
                    />
                  </Suspense>
                </div>
              ) : !usePhotoStage ? (
                <div className="relative z-[15] w-full h-full">
                  <Suspense fallback={null}>
                    <ThreeDressUpStage
                      equippedItems={activeLook.equippedItems}
                      colorwayId={activeLook.colorwayId}
                      digitalTwin={activeLook.isUserLive ? digitalTwin : null}
                      modelBaseId={avatarModelBaseId}
                      activeAngle={activeAngle}
                      poseId={activePoseId}
                      pedestalDeg={pedestalDeg}
                      turntableStep={turntableStep}
                      onChangeTurntableStep={onChangeTurntableStep}
                      backdropId={activeLook.backdropId}
                      isCarBackdrop={isCarBackdrop}
                      studioLighting={studioLighting}
                      auraGlowCss={dripStats?.auraGlowCss}
                      equipPulse={equipPulse}
                      posePulse={posePulse}
                      isWardrobeOpen={isWardrobeOpen}
                      prefersReducedMotion={prefersReducedMotion}
                      webglCanvasRef={webglStageCanvasRef}
                      avatarCanvasRef={servedHeroCanvasRef}
                      onWebGLUnavailable={handleThreeStageUnavailable}
                      onTickSound={onTickSound}
                      onResetPose={() => {
                        if (activePoseId !== 'default') onSelectPose('default');
                      }}
                    />
                  </Suspense>
                  {equipPulse > 0 && !prefersReducedMotion && (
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
                </div>
              ) : (
                <>
              {/* Soft Studio Spotlight & Ambient Aura Halo (2D Fallback) */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 z-[5] flex items-center justify-center transition-opacity duration-300 ${
                  isCarBackdrop ? 'opacity-25' : 'opacity-100'
                }`}
              >
                <div
                  className="w-[340px] sm:w-[480px] h-[340px] sm:h-[480px] rounded-full blur-3xl transition-all duration-500"
                  style={{
                    background:
                      dripStats?.auraGlowCss ?? 'rgba(255, 255, 255, 0.35)',
                  }}
                />
              </div>

              {/* Interactive Brushed-Chrome Turntable Pedestal (2D Fallback) */}
              <div
                data-turntable="true"
                onPointerDown={handlePedestalPointerDown}
                onPointerMove={handlePedestalPointerMove}
                onPointerUp={handlePedestalPointerUp}
                onPointerCancel={handlePedestalPointerUp}
                title="Drag or tap turntable to rotate model base"
                className={`touch-none absolute bottom-0 sm:bottom-1 left-1/2 -translate-x-1/2 w-[132px] max-w-[82%] sm:w-[220px] md:w-[270px] z-[25] flex flex-col items-center ${
                  isDraggingPedestal ? 'cursor-grabbing' : 'cursor-ew-resize'
                }`}
              >
                    <div className="relative w-full h-5 sm:h-8 rounded-[50%] sims4-pedestal-top sims4-pedestal-active z-10 overflow-hidden flex items-center justify-center">
                      <svg
                        viewBox="0 0 120 120"
                        className="w-16 h-16 sm:w-24 sm:h-24 opacity-75 transition-transform duration-200"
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
                    <div className="w-[94%] h-3 sm:h-4 -mt-2.5 sm:-mt-3.5 rounded-b-[48%] sims4-pedestal-base" />
                  </div>

                  {/* Commanding Center Hero + Quiet Left/Right Background Flankers (2D Fallback) */}
                  {queueLooks.map((look, idx) => {
                    const rel = idx - queuePos;
                    const isServed = Math.abs(rel) < 0.45;
                    if (
                      (isWardrobeOpen || isMobileOrLowMemDevice() || isCarBackdrop) &&
                      !isServed
                    )
                      return null;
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
                    const bottomPx = isServed ? 2 : 16;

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
                          height: isServed ? 'calc(100% - 2px)' : 'calc(78% - 8px)',
                          zIndex,
                          opacity,
                          transform: `translateX(-50%) scale(${scale})`,
                          transformOrigin: 'bottom center',
                        }}
                        className={`absolute ${
                          isServed
                            ? 'w-full max-w-[920px]'
                            : 'aspect-[3/5]'
                        } flex flex-col items-center justify-end transition-[opacity] duration-200 ${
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

                        {/* Compact floating emerald crystal hovering cleanly above the model's head */}
                        {isServed && (
                          <div className="pointer-events-none shrink-0 z-30 pt-0.5 pb-1 flex items-center justify-center">
                            <FloatingJadeEmerald size="sm" />
                          </div>
                        )}

                        <div
                          ref={isServed ? servedFigureRef : undefined}
                          className={`relative flex-1 min-h-0 w-full flex items-end justify-center pointer-events-none ${
                            isServed ? 'dressup-idle-sway' : ''
                          }`}
                        >
                          <VirtualTryOnHeroCanvas
                            canvasRef={isServed ? servedHeroCanvasRef : undefined}
                            equippedItems={look.equippedItems}
                            colorwayId={look.colorwayId}
                            digitalTwin={look.isUserLive ? digitalTwin : null}
                            modelBaseId={avatarModelBaseId}
                            angle={lookAngle}
                            poseId={isServed ? activePoseId : 'default'}
                            enableNedo3D={isServed}
                            turntableDeg={isServed ? pedestalDeg : 0}
                            settlePulse={isServed ? equipPulse + posePulse : 0}
                            alt={
                              look.isUserLive && digitalTwin
                                ? `${digitalTwin.name} virtual try-on`
                                : look.name
                            }
                            className="relative z-10 h-full w-full"
                            overlayBehind={
                              isServed && activeBehindItems.length > 0 ? (
                                <div className="pointer-events-none absolute inset-y-0 h-full left-1/2 -translate-x-1/2 aspect-[3/5] z-[5]">
                                  <Suspense fallback={null}>
                                    <Stage3DItemsOverlay
                                      items={activeBehindItems}
                                      heroAngleDeg={pedestalDeg}
                                      layer="behind"
                                    />
                                  </Suspense>
                                </div>
                              ) : undefined
                            }
                            overlayFront={
                              isServed ? (
                                <>
                                  {equipPulse > 0 && !prefersReducedMotion && (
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
                                  {activeFrontItems.some(
                                    (eq) => !isFlatLayPiece(eq.itemId)
                                  ) && (
                                    <div className="pointer-events-none absolute inset-y-0 h-full left-1/2 -translate-x-1/2 aspect-[3/5] z-[24]">
                                      <Suspense fallback={null}>
                                        <Stage3DItemsOverlay
                                          items={activeFrontItems}
                                          heroAngleDeg={pedestalDeg}
                                          layer="front"
                                        />
                                      </Suspense>
                                    </div>
                                  )}
                                </>
                              ) : undefined
                            }
                          />
                    </div>
                  </div>
                );
              })}
                </>
              )}
                </>
              )}
            </>
          )}

          {/* LIVE RUNWAY LINEUP MODE: Watch Models Walk the Catwalk & Shop Outfits Directly */}
          {formation === 'rollcall' && (
            <Suspense
              fallback={
                <div className="w-full h-full flex items-center justify-center bg-[#0B0C10] text-xs font-bold text-[#F5E4BC]/85">
                  Opening Live Runway…
                </div>
              }
            >
              <RunwayLineupStage
                looks={queueLooks}
                activeIndex={activeIndex}
                onSelectLookIndex={(idx) => serveLookAt(idx)}
                onStepLook={(delta) => stepActiveLook(delta)}
                servedHeroCanvasRef={servedHeroCanvasRef}
                digitalTwin={digitalTwin}
                modelBaseId={avatarModelBaseId}
                favoriteIds={favoriteIds}
                onToggleFavorite={onToggleFavorite}
                onShopLook={(look) => {
                  onTickSound();
                  if (onShopRunwayLook) {
                    onShopRunwayLook(look);
                  } else {
                    if (look.preset) {
                      onLoadPresetToStudio(look.preset, false);
                    }
                    onOpenShopFit?.();
                  }
                }}
                onStyleLookOnTurntable={(look) => {
                  onTickSound();
                  if (look.preset) {
                    onLoadPresetToStudio(look.preset, true);
                    serveLookAt(0);
                  }
                  onFormationChange('queue');
                }}
                onTryPieceOnTurntable={(item, baseLook) => {
                  onTickSound();
                  onEquipItemOnLive(item, undefined, baseLook.preset);
                  serveLookAt(0);
                  onFormationChange('queue');
                }}
                onTickSound={onTickSound}
              />
            </Suspense>
          )}
          </div>

          {/* Directional Specular Sheen + Draggable Key/Rim Studio Light Handles */}
          {formation === 'queue' && (
            <StudioLightFrontWashAndHandles
              lighting={studioLighting}
              onChangeLighting={setStudioLighting}
              interactiveHandles={isLightingPanelOpen || isPhotoMode}
              stageContainerRef={stageContainerRef}
              handlesOnly={useThreeStage}
            />
          )}

          {/* Non-Blocking Hairline Photo Mode Viewfinder Brackets & Captured Preview Sheet */}
          {formation === 'queue' && isPhotoMode && (
            <PhotoModeStageFrame
              settings={photoSettings}
              flashPulse={shutterFlash}
              capturedShots={capturedShots}
              activePreviewShot={activePreviewShot}
              onSelectPreviewShot={setActivePreviewShot}
              onDownloadShot={handleDownloadStudioPhoto}
              onShareShot={onOpenSocialShare}
            />
          )}
        </div>

        {/* Bottom Horizontal Axis Strictly BELOW the Model Stage (Zero Overlap!) */}
        {formation === 'queue' && isLightingPanelOpen && (
          <StudioLightControlsBar
            lighting={studioLighting}
            onChangeLighting={setStudioLighting}
            onClose={() => setIsLightingPanelOpen(false)}
            onTickSound={onTickSound}
          />
        )}

        {formation === 'queue' && isPhotoMode ? (
          <PhotoModeBottomDock
            settings={photoSettings}
            onChangeSettings={setPhotoSettings}
            canRotateAvatar={modelViewMode === 'avatar'}
            onRotateAvatar={() => {
              if (activePoseId !== 'default') {
                onSelectPose('default');
              }
              onChangeTurntableStep(
                (turntableStep + 1) % MODEL_TURNTABLE_ANGLES.length
              );
            }}
            onSnapPhoto={handleSnapStudioPhoto}
            isCapturing={isCapturingPhoto}
            capturedShots={capturedShots}
            onSelectPreviewShot={setActivePreviewShot}
            onTickSound={onTickSound}
          />
        ) : (
          !isLightingPanelOpen && renderUnderModelDock()
        )}
        </div>

        {/* Docked Side-by-Side Fits & Pieces Sidebar (Right Section on Mobile & Desktop; hidden on live Runway) */}
        <AnimatePresence initial={false}>
          {isWardrobeOpen && !isPhotoMode && formation !== 'rollcall' && (
            <motion.aside
              key="wardrobe-drawer"
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              aria-label="Fits and pieces"
              className="w-[46%] min-w-[152px] max-w-[205px] sm:w-[218px] sm:min-w-0 sm:max-w-none md:w-[272px] lg:w-[304px] shrink-0 flex-none min-h-0 h-full flex flex-col"
            >
              <WardrobeTray
                activeCategory={activeCategory}
                onSelectCategory={onSelectCategory}
                activePoseId={activePoseId}
                onSelectPose={onSelectPose}
                equippedItems={liveEquippedItems}
                onEquipItem={handleRailEquip}
                onOpenEditStyle={isBiggs3D ? undefined : () => setIsEditStyleOpen(true)}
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
                availableWs={availableWs}
                avatarFitWCost={avatarFitWCost}
                ownedAvatarItemIds={ownedAvatarItemIds}
                pricingMode={modelViewMode === 'irl' ? 'usd' : 'ws'}
                shopMerchOnly={isBiggs3D}
                activeIrlLook={modelViewMode === 'irl' ? activeIrlLook : null}
                lockerItemIds={lockerItemIds}
                pieceVoteTotals={effectivePieceVoteTotals}
                votedPieceIds={votedPieceIds}
                pendingPieceVoteId={pendingPieceVoteId}
                onTogglePieceVote={handleTogglePieceVote}
              />
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      {/* Compact Garment Rail Strictly Below the Turntable Hero (Hidden on narrow mobile where Wardrobe bottom-sheet opens, or when Wardrobe/Photo/Runway is active) */}
      {!isWardrobeOpen && !isPhotoMode && formation !== 'rollcall' && (
        <div className="hidden sm:block shrink-0">
          <HangTagRail
            items={railItems}
            equippedIds={activeEquippedIdSet}
            favoriteIds={favoriteIds}
            onToggleFavorite={onToggleFavorite}
            pieceVoteTotals={effectivePieceVoteTotals}
            votedPieceIds={votedPieceIds}
            pendingPieceVoteId={pendingPieceVoteId}
            onTogglePieceVote={handleTogglePieceVote}
            lockstepOffsetPx={lockstepRailPx}
            onRailScrollDelta={handleRailScrollDelta}
            onEquipItem={handleRailEquip}
            compact
          />
        </div>
      )}

      <EditStylePanel
        open={isEditStyleOpen}
        onClose={() => setIsEditStyleOpen(false)}
        equippedItems={liveEquippedItems}
        onEquipItem={handleRailEquip}
        modelBaseId={avatarModelBaseId}
      />
    </div>
  );
};
