import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, MotionConfig, useDragControls } from 'motion/react';
import {
  BookmarkPlus,
  Crown,
  Dices,
  HelpCircle,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  RotateCcw,
  RotateCw,
  Share2,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trophy,
  Undo2,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  BackdropId,
  CategoryId,
  EquippedItem,
  ModelPoseId,
  PresetLook,
  StageViewMode,
  SuitColorwayId,
  WardrobeItem,
} from './types/wardrobe';
import {
  BASE_FIGURE_PRICE,
  getBackdropById,
  getColorwayById,
  getItemById,
  SUIT_COLORWAYS,
  BACKDROPS,
  WARDROBE_ITEMS,
} from './data/wardrobe';
import {
  INITIAL_RACK_ORDERS,
  LogisticsStage,
  normalizeLogisticsStage,
  RackOrderCard,
  sortOrdersByLogisticsStage,
} from './data/rackOrders';
import {
  CLOSET_LOOKS_UPDATED_EVENT,
  consumeOpenClosetRequest,
  loadSavedClosetLooks,
  OPEN_CLOSET_DRAWER_EVENT,
  SavedCustomLook,
} from './data/lookbook';
import type { CompletedReceiptPayload } from './components/OutfitReceiptPrinter';
import type { ModelViewMode, StageFormation } from './components/FitQueueStage';
import type { IrlCheckoutSelection } from './components/IrlModelStage';
import { IRL_MODEL_LOOKS, IrlModelLook } from './data/irlModels';
import { CrayonSvgDefs, CrayonTileButton } from './components/CrayonTileButton';
import { StudioTooltip, dismissAllStudioTooltips } from './components/StudioTooltip';
import { ContextNavTip } from './components/ContextNavTip';
import { shopProductToWardrobeItem, useShopProducts } from '../services/shopifyShop';
import { getSavedFit } from '../room3d/biggsMerch';
import { soundEngine } from './utils/sound';
import { useHaptics } from './hooks/useHaptics';
import {
  addWardrobeItemToStorefrontBag,
  getUnifiedBagCount,
  STOREFRONT_BAG_UPDATED_EVENT,
} from './utils/storefrontBag';
import { LOCKER_UPDATED_EVENT, loadLockerItemIds } from '../utils/shopLater';
import { isRealIrlProduct } from './data/productArt';
import { calculateDripStats } from './utils/dripMeter';
import { decodeFitFromSearch, encodeFitToUrl } from './utils/fitShareLink';
import {
  AvatarModelBaseId,
  MODEL_TURNTABLE_ANGLES,
} from './utils/modelBaseExtractor';
import { isMobileOrLowMemDevice } from './utils/mobilePerf';
import { getBiggs3DPicture } from './utils/figureSnapshot';
import {
  computeAvailableWs,
  formatAdFreeRemaining,
  getColorwayWCost,
  getItemWCost,
  isAdFreeActive,
  loadVirtualWallet,
  saveVirtualWallet,
  spendWsForAdSkip,
  addBonusWsToVirtualWallet,
  grantItemsToVirtualWallet,
  subscribeVirtualWallet,
  VirtualWalletState,
} from './utils/virtualWallet';
import {
  evaluateRunwayReportCard,
  evaluateWardrobeGpa,
  saveBestRunwayReportCard,
} from './utils/runwayReportCard';
import { recordDailyFitcheckGrade } from './utils/dailyFitcheck';
import {
  CAREER_QUESTS,
  CAREER_UPDATED_EVENT,
  FAME_DROPS,
  ENERGY_REFILL_COST_WS,
  buyUpgrade,
  claimFameDrop,
  claimQuest,
  doJob,
  energyCap,
  fitKey,
  formatFans,
  formatMoney,
  levelFromXp,
  loadCareer,
  msToNextBolt,
  refillEnergy,
  regenEnergy,
  rollDay,
  saveCareer,
  type CareerJob,
  type CareerState,
  type JobResult,
  type LadderTierId,
  type UpgradeId,
} from './career/careerMode';
import {
  recordCareerJobActivity,
  recordCareerQuestActivity,
} from './career/careerNotifications';
import { CareerShowtime } from './components/career/CareerShowtime';
import { JobOutfitPicker } from './components/career/JobOutfitPicker';
import { isTopGrade, type JobFit } from './career/jobFits';
import { LookbookFigureThumb } from './components/LookbookFigureThumb';
import { CareerHud } from './components/career/CareerHud';
import { CareerSheet, type CareerTab } from './components/career/CareerSheet';
import { publishCareerToBoard } from '../services/careerLeaderboard';
import { isOfficialMerchItem } from './data/productArt';
import { lazyWithRetry } from '../utils/lazyWithRetry';

const DryCleaningRackStudio = lazyWithRetry(() =>
  import('./components/DryCleaningRackStudio').then((m) => ({
    default: m.DryCleaningRackStudio,
  }))
);
const FitQueueStage = lazyWithRetry(() =>
  import('./components/FitQueueStage').then((m) => ({ default: m.FitQueueStage }))
);
const LookbookStudio = lazyWithRetry(() =>
  import('./components/LookbookStudio').then((m) => ({ default: m.LookbookStudio }))
);
const PresentModal = lazyWithRetry(() =>
  import('./components/PresentModal').then((m) => ({ default: m.PresentModal }))
);
const SocialShareModal = lazyWithRetry(() =>
  import('./components/SocialShareModal').then((m) => ({ default: m.SocialShareModal }))
);
const SaveLookModal = lazyWithRetry(() =>
  import('./components/SaveLookModal').then((m) => ({ default: m.SaveLookModal }))
);
const SiteNavTipsModal = lazyWithRetry(() =>
  import('./components/SiteNavTipsModal').then((m) => ({ default: m.SiteNavTipsModal }))
);
const PiecePopularityRanking = lazyWithRetry(() =>
  import('../components/PiecePopularityRanking').then((m) => ({
    default: m.PiecePopularityRanking,
  }))
);

interface HistorySnapshot {
  equippedItems: EquippedItem[];
  colorwayId: SuitColorwayId;
  backdropId: BackdropId;
  poseId: ModelPoseId;
}

function makeInstanceId() {
  return `eq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function getAnchorForMode(item: WardrobeItem, viewMode: StageViewMode) {
  if (viewMode === 'hero' || viewMode === 'spin360') return item.heroAnchor;
  return item.profileAnchor;
}

function buildEquippedItem(
  item: WardrobeItem,
  viewMode: StageViewMode,
  zIndex: number,
  overridePos?: { x: number; y: number }
): EquippedItem {
  const anchor = getAnchorForMode(item, viewMode);
  return {
    instanceId: makeInstanceId(),
    itemId: item.id,
    x: overridePos ? overridePos.x : anchor.x,
    y: overridePos ? overridePos.y : anchor.y,
    scale: anchor.scale,
    rotation: anchor.rotation ?? 0,
    flipped: false,
    zIndex,
  };
}

export interface DressUpStudioProps {
  initialMode?: 'rack' | 'queue' | 'lookbook';
  initialLookbookTab?: 'voting' | 'closet' | 'locker';
  bagOpenSeq?: number;
  initialTryOnItemId?: string | null;
  tryOnSeq?: number;
  isFullscreen?: boolean;
  onFullscreenChange?: (fullscreen: boolean) => void;
  onAdvertiseBrand?: () => void;
  onOpenSocialApp?: () => void;
  currentUser?: { uid: string; displayName?: string | null } | null;
  memberDisplayName?: string;
  memberEmail?: string;
  memberHandle?: string;
  onSignInGoogle?: () => Promise<void>;
  profileWinsCount?: number;
}

export function DressUpStudio({
  initialMode,
  initialLookbookTab,
  bagOpenSeq = 0,
  initialTryOnItemId = null,
  tryOnSeq = 0,
  isFullscreen: controlledFullscreen,
  onFullscreenChange,
  onAdvertiseBrand,
  onOpenSocialApp,
  currentUser,
  memberDisplayName,
  memberEmail,
  memberHandle,
  profileWinsCount = 0,
}: DressUpStudioProps = {}) {
  const liveShopProducts = useShopProducts();
  const appliedTryOnKeyRef = useRef<string>('');
  const initialSharedFit = useMemo(() => {
    if (typeof window === 'undefined') return null;
    return decodeFitFromSearch(window.location.search);
  }, []);

  const [localFullscreen, setLocalFullscreen] = useState(false);
  const isFullscreen =
    controlledFullscreen !== undefined ? controlledFullscreen : localFullscreen;
  const setIsFullscreen = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const resolved =
        typeof next === 'function' ? next(isFullscreen) : next;
      if (onFullscreenChange) {
        onFullscreenChange(resolved);
      } else {
        setLocalFullscreen(resolved);
      }
    },
    [isFullscreen, onFullscreenChange]
  );
  const [studioMode, setStudioMode] = useState<'rack' | 'queue' | 'lookbook' | 'rankings'>(
    () => (initialSharedFit ? 'queue' : initialMode ?? 'queue')
  );

  useEffect(() => {
    if (initialMode && !initialSharedFit) {
      setStudioMode(initialMode);
    }
  }, [initialMode, initialSharedFit]);

  // Lookbook lives in a drawer inside Dress Up Fit Check (no separate screen).
  // null = closed; otherwise the tab it opens on.
  const [lookbookDrawerTab, setLookbookDrawerTab] = useState<'closet' | 'locker' | null>(null);
  const openLookbookDrawer = useCallback((tab: 'closet' | 'locker' = 'closet') => {
    setStudioMode('queue');
    setLookbookDrawerTab(tab);
  }, []);
  const closeLookbookDrawer = useCallback(() => setLookbookDrawerTab(null), []);
  const lookbookDragControls = useDragControls();
  const careerDragControls = useDragControls();

  // Old routes into the Lookbook screen (header bag button, cart links, tips map)
  // land in Fit Check with the drawer open instead.
  useEffect(() => {
    if (studioMode === 'lookbook') {
      openLookbookDrawer(initialLookbookTab === 'locker' ? 'locker' : 'closet');
    }
  }, [studioMode, initialLookbookTab, openLookbookDrawer]);

  useEffect(() => {
    if (bagOpenSeq > 0) {
      openLookbookDrawer('locker');
    }
  }, [bagOpenSeq, openLookbookDrawer]);

  // Honor requests from WClub Social ("Open Closet" after bookmarking a fit)
  useEffect(() => {
    if (consumeOpenClosetRequest()) {
      openLookbookDrawer('closet');
    }
    const handleOpenCloset = () => {
      consumeOpenClosetRequest();
      openLookbookDrawer('closet');
    };
    window.addEventListener(OPEN_CLOSET_DRAWER_EVENT, handleOpenCloset);
    return () => window.removeEventListener(OPEN_CLOSET_DRAWER_EVENT, handleOpenCloset);
  }, [openLookbookDrawer]);

  // Escape closes the drawer first
  useEffect(() => {
    if (!lookbookDrawerTab) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('[data-dressup-submodal="true"]')) return;
      e.preventDefault();
      e.stopPropagation();
      setLookbookDrawerTab(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [lookbookDrawerTab]);
  const [sharedFitBanner, setSharedFitBanner] = useState<string | null>(() =>
    initialSharedFit
      ? initialSharedFit.name || 'Shared Fit Link Loaded'
      : null
  );
  // Keep Fits & Pieces docked in the right section on both mobile and desktop
  const [isWardrobeOpen, setIsWardrobeOpen] = useState(true);
  const [stageFormation, setStageFormation] = useState<StageFormation>('queue');
  const [modelViewMode, setModelViewMode] = useState<ModelViewMode>('avatar');
  const [avatarModelBaseId, setAvatarModelBaseId] = useState<AvatarModelBaseId>(
    () => initialSharedFit?.modelBaseId ?? 'base-1'
  );
  const [activeIrlLookId, setActiveIrlLookId] = useState<string>(
    () => IRL_MODEL_LOOKS[0].id
  );
  const [presentIrlContext, setPresentIrlContext] = useState<{
    look: IrlModelLook;
    items: EquippedItem[];
    totalPrice: number;
    sizes?: Record<string, string>;
  } | null>(null);
  const [turntableStep, setTurntableStep] = useState(0);
  const [activePoseId, setActivePoseId] = useState<ModelPoseId>('default');
  const [resetOutfitSignal, setResetOutfitSignal] = useState(0);
  const [viewMode] = useState<StageViewMode>('spin360');
  const [activeCategory, setActiveCategory] = useState<CategoryId>('tops');
  const [colorwayId, setColorwayId] = useState<SuitColorwayId>(
    () => initialSharedFit?.colorwayId ?? 'chocolate'
  );
  const [backdropId, setBackdropId] = useState<BackdropId>(
    () => initialSharedFit?.backdropId ?? 'studio'
  );
  const [equippedItems, setEquippedItems] = useState<EquippedItem[]>(() => {
    if (!initialSharedFit) return [];
    return initialSharedFit.itemIds
      .map((id, idx) => {
        const meta = getItemById(id);
        return meta ? buildEquippedItem(meta, 'spin360', idx + 1) : null;
      })
      .filter((x): x is EquippedItem => x !== null);
  });
  const [history, setHistory] = useState<HistorySnapshot[]>([]);
  const [muted, setMuted] = useState(false);
  const [isPresentOpen, setIsPresentOpen] = useState(() =>
    Boolean(initialSharedFit?.autoShop)
  );
  const [isSaveLookOpen, setIsSaveLookOpen] = useState(false);
  const [isSocialShareOpen, setIsSocialShareOpen] = useState(false);
  const [socialSharePiece, setSocialSharePiece] = useState<WardrobeItem | null>(
    null
  );
  const [isNavTipsOpen, setIsNavTipsOpen] = useState(false);
  const [isToolsMenuOpen, setIsToolsMenuOpen] = useState(false);
  const [isStagePhotoMode, setIsStagePhotoMode] = useState(false);
  const toolsMenuRef = useRef<HTMLDivElement>(null);
  const [showNavTipBar, setShowNavTipBar] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('webstepper_show_nav_tips_v1');
      if (saved === '1') return true;
    } catch {
      // Ignore storage access errors
    }
    return false;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'webstepper_show_nav_tips_v1',
        showNavTipBar ? '1' : '0'
      );
    } catch {
      // Ignore storage write errors
    }
  }, [showNavTipBar]);

  // Global keyboard shortcuts: 1 / 2 / 3 switch studio modes, ? toggles Navigation & Tips guide, Esc exits fullscreen
  useEffect(() => {
    const hasSubModalOpen =
      isPresentOpen ||
      isSaveLookOpen ||
      isSocialShareOpen ||
      isNavTipsOpen;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isToolsMenuOpen) {
          e.preventDefault();
          e.stopPropagation();
          setIsToolsMenuOpen(false);
          return;
        }
        if (isNavTipsOpen) {
          e.preventDefault();
          e.stopPropagation();
          setIsNavTipsOpen(false);
          return;
        }
        if (isSocialShareOpen) {
          e.preventDefault();
          e.stopPropagation();
          setIsSocialShareOpen(false);
          return;
        }
        if (isSaveLookOpen) {
          e.preventDefault();
          e.stopPropagation();
          setIsSaveLookOpen(false);
          return;
        }
        if (isPresentOpen) {
          e.preventDefault();
          e.stopPropagation();
          setIsPresentOpen(false);
          return;
        }
        if (isFullscreen) {
          e.preventDefault();
          e.stopPropagation();
          setIsFullscreen(false);
          return;
        }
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

      if (e.key === '?') {
        if (isNavTipsOpen) {
          e.preventDefault();
          soundEngine.playTick();
          setIsNavTipsOpen(false);
          return;
        }
        if (!hasSubModalOpen) {
          e.preventDefault();
          soundEngine.playTick();
          setIsNavTipsOpen(true);
        }
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey || hasSubModalOpen) {
        return;
      }

      if (e.key === '1') {
        e.preventDefault();
        soundEngine.playTick();
        setStudioMode('rack');
      } else if (e.key === '2') {
        e.preventDefault();
        soundEngine.playTick();
        setStudioMode('queue');
        setStageFormation('queue');
        setIsWardrobeOpen(true);
      } else if (e.key === '3') {
        e.preventDefault();
        soundEngine.playTick();
        openLookbookDrawer('closet');
      } else if (e.key === '4') {
        e.preventDefault();
        soundEngine.playTick();
        setStudioMode('rankings');
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    isFullscreen,
    isNavTipsOpen,
    isPresentOpen,
    isSaveLookOpen,
    isSocialShareOpen,
    isToolsMenuOpen,
  ]);

  useEffect(() => {
    if (!isToolsMenuOpen) return;
    dismissAllStudioTooltips();
    const handlePointerDown = (e: PointerEvent) => {
      if (
        toolsMenuRef.current &&
        !toolsMenuRef.current.contains(e.target as Node)
      ) {
        setIsToolsMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isToolsMenuOpen]);

  // Saved Closet Custom Looks (persisted locally)
  const [savedLooks, setSavedLooks] = useState<SavedCustomLook[]>(() => {
    try {
      const saved = window.localStorage.getItem('webstepper_saved_looks_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed as SavedCustomLook[];
      }
    } catch {
      // Ignore storage access errors
    }
    return [];
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'webstepper_saved_looks_v1',
        JSON.stringify(savedLooks)
      );
    } catch {
      // Ignore storage write errors
    }
  }, [savedLooks]);

  // Keep Closet in sync when fits are bookmarked/removed from WClub Social
  useEffect(() => {
    const syncSavedLooks = () => {
      const next = loadSavedClosetLooks();
      setSavedLooks((prev) =>
        prev.length === next.length && prev.every((l, i) => l.id === next[i]?.id)
          ? prev
          : next
      );
    };
    window.addEventListener(CLOSET_LOOKS_UPDATED_EVENT, syncSavedLooks);
    return () => window.removeEventListener(CLOSET_LOOKS_UPDATED_EVENT, syncSavedLooks);
  }, []);

  // Lookbook Community Voting IDs (persisted locally)
  const [votedLookIds, setVotedLookIds] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem('webstepper_lookbook_votes_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((id): id is string => typeof id === 'string');
        }
      }
    } catch {
      // Ignore storage access errors
    }
    return [];
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'webstepper_lookbook_votes_v1',
        JSON.stringify(votedLookIds)
      );
    } catch {
      // Ignore storage write errors
    }
  }, [votedLookIds]);

  const [rackOrders, setRackOrders] = useState<RackOrderCard[]>(() => {
    try {
      const savedV9 = window.localStorage.getItem('webstepper_rack_ledger_v9');
      if (savedV9) {
        const parsed = JSON.parse(savedV9);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const normalized = parsed.map(
            (o: Partial<RackOrderCard>, idx: number) => {
              const fallback =
                INITIAL_RACK_ORDERS[idx % INITIAL_RACK_ORDERS.length];
              return {
                ...fallback,
                ...o,
                logisticsStage: normalizeLogisticsStage(
                  o.logisticsStage || fallback.logisticsStage
                ),
                customerName: o.customerName || fallback.customerName,
                orderDate: o.orderDate || fallback.orderDate,
                sizeSpec: o.sizeSpec || fallback.sizeSpec,
                shippingDestination:
                  o.shippingDestination || fallback.shippingDestination,
                shippingCarrier: o.shippingCarrier || fallback.shippingCarrier,
                trackingCode: o.trackingCode || fallback.trackingCode,
                shippingStatus: o.shippingStatus || fallback.shippingStatus,
                eta: o.eta || fallback.eta,
              } as RackOrderCard;
            }
          );
          return sortOrdersByLogisticsStage(normalized);
        }
      }
      // Preserve any custom user-placed site orders from v8 alongside upgraded IRL clothing orders
      const savedV8 = window.localStorage.getItem('webstepper_rack_ledger_v8');
      if (savedV8) {
        const parsed = JSON.parse(savedV8);
        if (Array.isArray(parsed)) {
          const customUserOrders = parsed.filter(
            (o: Partial<RackOrderCard>) =>
              typeof o?.id === 'string' && o.id.startsWith('ord-site-')
          ) as RackOrderCard[];
          if (customUserOrders.length > 0) {
            return sortOrdersByLogisticsStage([
              ...customUserOrders,
              ...INITIAL_RACK_ORDERS,
            ]);
          }
        }
      }
    } catch {
      // Ignore storage access errors
    }
    return INITIAL_RACK_ORDERS;
  });
  const [activeRackOrderId, setActiveRackOrderId] = useState<string>(
    () => rackOrders[0]?.id ?? INITIAL_RACK_ORDERS[0].id
  );
  const [rackRoarSignal, setRackRoarSignal] = useState(0);
  const [rackFocusTargetId, setRackFocusTargetId] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'webstepper_rack_ledger_v9',
        JSON.stringify(rackOrders)
      );
    } catch {
      // Ignore storage write errors
    }
  }, [rackOrders]);

  // Avatar Mode Virtual W's Wallet (Avatar model shop uses virtual W's balance; IRL Model mode uses real USD)
  // Fame career mode (jobs, energy, level, ladder, quests)
  const [career, setCareer] = useState<CareerState>(() => loadCareer());
  const [careerTab, setCareerTab] = useState<CareerTab | null>(null);
  /** The job being played; `run` changes on "Again" to restart the mini-game */
  const [showtime, setShowtime] = useState<{ job: CareerJob; run: number; fit: JobFit } | null>(null);
  /** The job waiting on an outfit */
  const [jobToDress, setJobToDress] = useState<CareerJob | null>(null);
  const [careerNotice, setCareerNotice] = useState<string | null>(null);
  const [careerNow, setCareerNow] = useState(() => Date.now());
  useEffect(() => {
    const sync = () => setCareer(loadCareer());
    window.addEventListener(CAREER_UPDATED_EVENT, sync);
    return () => window.removeEventListener(CAREER_UPDATED_EVENT, sync);
  }, []);
  const careerLive = useMemo(
    () => rollDay(regenEnergy(career, careerNow), careerNow),
    [career, careerNow]
  );
  const careerEnergyCap = energyCap(careerLive);
  // Tick once a second only while the refill countdown matters
  useEffect(() => {
    if (careerLive.energy >= careerEnergyCap && !careerTab) return;
    const id = window.setInterval(() => setCareerNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [careerLive.energy, careerEnergyCap, careerTab]);

  const [virtualWallet, setVirtualWallet] = useState<VirtualWalletState>(() =>
    loadVirtualWallet()
  );

  useEffect(() => {
    return subscribeVirtualWallet(() => {
      setVirtualWallet(loadVirtualWallet());
    });
  }, []);

  const availableWs = useMemo(
    () => computeAvailableWs(virtualWallet, profileWinsCount),
    [virtualWallet, profileWinsCount]
  );

  const adFreeActive = isAdFreeActive(virtualWallet);
  const adFreeRemainingLabel = formatAdFreeRemaining(virtualWallet);

  const ownedAvatarItemSet = useMemo(
    () => new Set(virtualWallet.ownedItemIds),
    [virtualWallet.ownedItemIds]
  );

  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem('webstepper_favorite_ids');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((id): id is string => typeof id === 'string');
        }
      }
    } catch {
      // Ignore storage access errors
    }
    return [];
  });

  useEffect(() => {
    try {
      window.localStorage.setItem('webstepper_favorite_ids', JSON.stringify(favoriteIds));
    } catch {
      // Ignore storage write errors
    }
  }, [favoriteIds]);

  const [lockerItemIds, setLockerItemIds] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem('webstepper_saved_locker_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((id): id is string => typeof id === 'string');
        }
      }
    } catch {
      // Ignore storage access errors
    }
    return [];
  });

  useEffect(() => {
    try {
      const nextSerialized = JSON.stringify(lockerItemIds);
      if (window.localStorage.getItem('webstepper_saved_locker_v1') !== nextSerialized) {
        window.localStorage.setItem('webstepper_saved_locker_v1', nextSerialized);
        window.dispatchEvent(new CustomEvent(LOCKER_UPDATED_EVENT));
      }
    } catch {
      // Ignore storage write errors
    }
  }, [lockerItemIds]);

  // Pieces added from a WClub Social "Shop Later" cart link land here
  useEffect(() => {
    const syncFromStorage = () => {
      const next = loadLockerItemIds();
      setLockerItemIds((prev) =>
        prev.length === next.length && prev.every((id, i) => id === next[i]) ? prev : next
      );
    };
    window.addEventListener(LOCKER_UPDATED_EVENT, syncFromStorage);
    return () => window.removeEventListener(LOCKER_UPDATED_EVENT, syncFromStorage);
  }, []);

  const [unifiedBagCount, setUnifiedBagCount] = useState<number>(() => getUnifiedBagCount());
  useEffect(() => {
    const syncUnified = () => setUnifiedBagCount(getUnifiedBagCount());
    syncUnified();
    window.addEventListener(STOREFRONT_BAG_UPDATED_EVENT, syncUnified);
    window.addEventListener(LOCKER_UPDATED_EVENT, syncUnified);
    window.addEventListener('storage', syncUnified);
    return () => {
      window.removeEventListener(STOREFRONT_BAG_UPDATED_EVENT, syncUnified);
      window.removeEventListener(LOCKER_UPDATED_EVENT, syncUnified);
      window.removeEventListener('storage', syncUnified);
    };
  }, [lockerItemIds]);

  const haptics = useHaptics();

  const handleToggleFavorite = useCallback((itemId: string) => {
    setFavoriteIds((prev) => {
      const exists = prev.includes(itemId);
      const next = exists ? prev.filter((id) => id !== itemId) : [...prev, itemId];
      // Keep Fit Check saved/favorited pieces synced with Saved Locker for Lookbook
      setLockerItemIds((lockerPrev) => {
        if (exists) return lockerPrev.filter((id) => id !== itemId);
        return lockerPrev.includes(itemId) ? lockerPrev : [...lockerPrev, itemId];
      });
      return next;
    });
    soundEngine.playTick();
    haptics.triggerTap();
  }, [haptics]);

  const handleToggleLockerItem = useCallback((itemId: string) => {
    setLockerItemIds((prev) => {
      const exists = prev.includes(itemId);
      setFavoriteIds((favPrev) =>
        exists
          ? favPrev.filter((id) => id !== itemId)
          : favPrev.includes(itemId)
            ? favPrev
            : [...favPrev, itemId]
      );
      return exists ? prev.filter((id) => id !== itemId) : [...prev, itemId];
    });
    soundEngine.playTick();
    haptics.triggerTap();
  }, [haptics]);

  const handleAddItemsToLocker = useCallback((itemIds: string[]) => {
    if (itemIds.length === 0) return;
    setLockerItemIds((prev) => {
      const merged = new Set(prev);
      for (const id of itemIds) {
        if (getItemById(id)) merged.add(id);
      }
      return Array.from(merged);
    });
    soundEngine.playBling();
    haptics.triggerEquip();
  }, [haptics]);

  const handleClearLocker = useCallback(() => {
    setLockerItemIds([]);
    soundEngine.playTick();
    haptics.triggerTap();
  }, [haptics]);

  const [irlBagToast, setIrlBagToast] = useState<{
    label: string;
    price: number;
  } | null>(null);

  useEffect(() => {
    if (!irlBagToast) return;
    const timer = window.setTimeout(() => setIrlBagToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [irlBagToast]);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const mediaRef = useRef<HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | null>(null);
  // 3D Biggs as he stands right now, so the share card shows him and not the flat figure
  const sharedFigure = useMemo(
    () => (isSocialShareOpen ? getBiggs3DPicture(stageRef.current) : null),
    [isSocialShareOpen]
  );

  const colorway = useMemo(() => getColorwayById(colorwayId), [colorwayId]);
  const backdrop = useMemo(() => getBackdropById(backdropId), [backdropId]);

  const totalPrice = useMemo(() => {
    const itemsSum = equippedItems.reduce((sum, eq) => {
      const meta = getItemById(eq.itemId);
      return sum + (meta?.price ?? 0);
    }, 0);
    if (equippedItems.length > 0) {
      return itemsSum + colorway.price + backdrop.price;
    }
    return BASE_FIGURE_PRICE + colorway.price + backdrop.price;
  }, [equippedItems, colorway.price, backdrop.price]);

  const avatarFitWCost = useMemo(() => {
    const uniqueIds = new Set<string>();
    let sum = 0;
    for (const eq of equippedItems) {
      if (uniqueIds.has(eq.itemId)) continue;
      uniqueIds.add(eq.itemId);
      if (ownedAvatarItemSet.has(eq.itemId)) continue;
      const meta = getItemById(eq.itemId);
      if (meta) sum += getItemWCost(meta);
    }
    const cwKey = `cw:${colorway.id}`;
    if (colorway.price > 0 && !ownedAvatarItemSet.has(cwKey)) {
      sum += getColorwayWCost(colorway.price);
    }
    return sum;
  }, [equippedItems, ownedAvatarItemSet, colorway.id, colorway.price]);

  const handleUnlockAvatarItems = useCallback(
    (itemIds: string[], totalCostWs: number): boolean => {
      const normalizedCost = Math.max(0, Math.round(totalCostWs));
      const latest = loadVirtualWallet();
      const latestAvailable = computeAvailableWs(latest, profileWinsCount);
      if (normalizedCost > latestAvailable) {
        return false;
      }
      const merged = new Set(latest.ownedItemIds);
      for (const id of itemIds) {
        merged.add(id);
      }
      const nextWallet: VirtualWalletState = {
        ...latest,
        spentWs: latest.spentWs + normalizedCost,
        ownedItemIds: Array.from(merged),
      };
      saveVirtualWallet(nextWallet);
      setVirtualWallet(nextWallet);
      soundEngine.playBling();
      haptics.triggerBuy();
      return true;
    },
    [profileWinsCount, haptics]
  );

  const handleClaimBonusWs = useCallback(() => {
    const latest = loadVirtualWallet();
    const nextWallet: VirtualWalletState = {
      ...latest,
      bonusWs: latest.bonusWs + 150,
    };
    saveVirtualWallet(nextWallet);
    setVirtualWallet(nextWallet);
    soundEngine.playBling();
    haptics.triggerEquip();
  }, [haptics]);

  const handleSpendWsSkipAdInStudio = useCallback(
    (mode: 'single' | '24h'): boolean => {
      const res = spendWsForAdSkip(profileWinsCount, mode);
      if (res.ok) {
        setVirtualWallet(res.wallet);
        soundEngine.playBling();
        haptics.triggerBuy();
      }
      return res.ok;
    },
    [profileWinsCount, haptics]
  );

  const dripStats = useMemo(
    () => calculateDripStats(equippedItems, colorwayId, backdropId, totalPrice),
    [equippedItems, colorwayId, backdropId, totalPrice]
  );

  const prevTierRef = useRef(dripStats.tierIndex);
  useEffect(() => {
    if (dripStats.tierIndex > prevTierRef.current) {
      soundEngine.playBling();
    }
    prevTierRef.current = dripStats.tierIndex;
  }, [dripStats.tierIndex]);

  const pushHistory = useCallback(() => {
    setHistory((prev) => [
      ...prev.slice(-19),
      { equippedItems, colorwayId, backdropId, poseId: activePoseId },
    ]);
  }, [equippedItems, colorwayId, backdropId, activePoseId]);

  const handleUndo = () => {
    if (history.length === 0) return;
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setEquippedItems(last.equippedItems);
    setColorwayId(last.colorwayId);
    setBackdropId(last.backdropId);
    setActivePoseId(last.poseId);
    soundEngine.playTick();
    haptics.triggerTap();
  };

  const canResetOutfit =
    equippedItems.length > 0 ||
    colorwayId !== 'chocolate' ||
    backdropId !== 'studio' ||
    activePoseId !== 'default';

  const handleResetOutfit = () => {
    if (!canResetOutfit) return;
    pushHistory();
    setEquippedItems([]);
    setColorwayId('chocolate');
    setBackdropId('studio');
    setTurntableStep(0);
    setActivePoseId('default');
    setResetOutfitSignal((n) => n + 1);
    soundEngine.playRemove();
    haptics.triggerRemove();
  };

  const handleSelectPose = useCallback(
    (nextPoseId: ModelPoseId) => {
      if (nextPoseId === activePoseId) return;
      pushHistory();
      setActivePoseId(nextPoseId);
      soundEngine.playTick();
      haptics.triggerTap();
    },
    [activePoseId, pushHistory, haptics]
  );

  const handleToggleMute = () => {
    haptics.triggerTap();
    setMuted((prev) => {
      const next = !prev;
      soundEngine.muted = next;
      if (!next) soundEngine.playTick();
      return next;
    });
  };

  const addSomeSmoothToIrlBag = useCallback(
    (openCheckout = false) => {
      const someSmooth = getItemById('wcb-some-smooth');
      if (!someSmooth) return;

      // Ensure Some Smooth is equipped once on the IRL model so Shop · $X includes it
      setEquippedItems((prev) => {
        if (prev.some((eq) => eq.itemId === someSmooth.id)) return prev;
        const maxZ = prev.reduce((m, i) => Math.max(m, i.zIndex), 0);
        return [...prev, buildEquippedItem(someSmooth, viewMode, maxZ + 1)];
      });

      // Sync into Saved Locker Bag (TopHeader "Bag") & Storefront Checkout Bag
      setLockerItemIds((prev) =>
        prev.includes(someSmooth.id) ? prev : [someSmooth.id, ...prev]
      );
      addWardrobeItemToStorefrontBag(someSmooth, '12 oz');

      setIrlBagToast({ label: someSmooth.name, price: someSmooth.price });
      haptics.triggerEquip();
      soundEngine.playBling();

      if (openCheckout) {
        const targetLook =
          IRL_MODEL_LOOKS.find((l) => l.id === activeIrlLookId) ??
          IRL_MODEL_LOOKS.find((l) => l.id === 'some-smooth-wellness') ??
          IRL_MODEL_LOOKS[0];
        const mergedIds: string[] = [someSmooth.id];
        const seen = new Set<string>([someSmooth.id]);
        for (const eq of equippedItems) {
          if (!seen.has(eq.itemId)) {
            seen.add(eq.itemId);
            mergedIds.push(eq.itemId);
          }
        }
        for (const h of targetLook.hotspots) {
          if (!seen.has(h.itemId)) {
            seen.add(h.itemId);
            mergedIds.push(h.itemId);
          }
        }
        const builtItems = mergedIds
          .map((id, idx) => {
            const meta = getItemById(id);
            return meta ? buildEquippedItem(meta, viewMode, idx + 1) : null;
          })
          .filter((x): x is EquippedItem => x !== null);
        const sum = builtItems.reduce((acc, eq) => {
          const meta = getItemById(eq.itemId);
          return acc + (meta?.price ?? 0);
        }, 0);
        setPresentIrlContext({
          look: targetLook,
          items: builtItems,
          totalPrice: sum,
        });
        setIsPresentOpen(true);
        haptics.triggerBuy();
        soundEngine.playPresentFanfare();
      }
    },
    [activeIrlLookId, equippedItems, haptics, viewMode]
  );

  const handleEquipItem = (
    item: WardrobeItem,
    overridePos?: { x: number; y: number },
    basePreset?: PresetLook,
    /** Given when he wears one piece per spot (3D): what comes off for this one */
    replacedIds?: string[]
  ) => {
    // In IRL Dress-Up mode, clicking "Some Smooth" puts it straight into the checkout bag like normal
    if (modelViewMode === 'irl' && item.id === 'wcb-some-smooth') {
      pushHistory();
      addSomeSmoothToIrlBag(false);
      return;
    }

    pushHistory();

    // If styling directly on top of a viewed preset look, seed the live outfit atomically first
    let workingItems = equippedItems;
    if (basePreset) {
      setColorwayId(basePreset.colorway);
      setBackdropId(basePreset.backdrop);
      workingItems = basePreset.itemIds
        .map((id, idx) => {
          const meta = getItemById(id);
          return meta ? buildEquippedItem(meta, viewMode, idx + 1) : null;
        })
        .filter((x): x is EquippedItem => x !== null);
    }

    const maxZ = workingItems.reduce((m, i) => Math.max(m, i.zIndex), 0);

    if ((item.slot !== 'free' || replacedIds) && !overridePos) {
      const existingExact = workingItems.find((eq) => eq.itemId === item.id);
      if (existingExact) {
        setEquippedItems(
          workingItems.filter((eq) => eq.instanceId !== existingExact.instanceId)
        );
        soundEngine.playRemove();
        haptics.triggerEquip();
        return;
      }

      const filtered = workingItems.filter((eq) => {
        const meta = getItemById(eq.itemId);
        if (replacedIds?.includes(eq.itemId)) return false;
        return item.slot === 'free' || meta?.slot !== item.slot;
      });
      const added = buildEquippedItem(item, viewMode, maxZ + 1);
      setEquippedItems([...filtered, added]);
    } else {
      const sameCount = workingItems.filter((eq) => eq.itemId === item.id).length;
      const baseAnchor = getAnchorForMode(item, viewMode);
      const offsetPos = overridePos
        ? overridePos
        : sameCount > 0
        ? {
            x: Math.min(88, baseAnchor.x + sameCount * 4),
            y: Math.min(88, baseAnchor.y + sameCount * 4),
          }
        : undefined;
      const added = buildEquippedItem(item, viewMode, maxZ + 1, offsetPos);
      setEquippedItems([...workingItems, added]);
    }

    haptics.triggerEquip();
    if (item.category === 'bling' || item.id === 'iced-crown' || item.id === 'vvs-grillz') {
      soundEngine.playBling();
    } else {
      soundEngine.playEquip();
    }
  };

  // Biggs starts in what he has on in his house. Read once, before anything here changes it
  const houseFitRef = useRef<string[]>(initialSharedFit ? [] : getSavedFit());
  useEffect(() => {
    const worn: string[] = houseFitRef.current;
    if (worn.length === 0 || liveShopProducts.length === 0) return;
    houseFitRef.current = [];
    const items = worn.flatMap((id) => {
      const product = liveShopProducts.find((p) => p.itemId === id);
      return product ? getItemById(id) ?? shopProductToWardrobeItem(product) : [];
    });
    setEquippedItems((prev) => (prev.length > 0 ? prev : items.map((item, idx) => buildEquippedItem(item, 'spin360', idx + 1))));
  }, [liveShopProducts]);

  // Auto-equip an item handed off from the 1F Villa Showroom ("Full Dress-Up")
  useEffect(() => {
    if (!initialTryOnItemId || tryOnSeq <= 0) return;
    const key = `${tryOnSeq}:${initialTryOnItemId}`;
    if (appliedTryOnKeyRef.current === key) return;

    const matchedShop = liveShopProducts.find((p) => p.itemId === initialTryOnItemId);
    const resolvedItem =
      getItemById(initialTryOnItemId) ??
      (matchedShop ? shopProductToWardrobeItem(matchedShop) : undefined);
    if (!resolvedItem) return;

    appliedTryOnKeyRef.current = key;
    setStudioMode('queue');
    setLookbookDrawerTab(null);
    setEquippedItems((prev) => {
      if (prev.some((eq) => eq.itemId === resolvedItem.id)) return prev;
      const maxZ = prev.reduce((m, i) => Math.max(m, i.zIndex), 0);
      const filtered =
        resolvedItem.slot !== 'free'
          ? prev.filter((eq) => {
              const meta = getItemById(eq.itemId);
              return meta?.slot !== resolvedItem.slot;
            })
          : prev;
      return [...filtered, buildEquippedItem(resolvedItem, viewMode, maxZ + 1)];
    });
    soundEngine.playEquip();
    haptics.triggerEquip();
  }, [initialTryOnItemId, tryOnSeq, liveShopProducts, viewMode, haptics]);

  const handleApplyPreset = (preset: PresetLook) => {
    pushHistory();
    setColorwayId(preset.colorway);
    setBackdropId(preset.backdrop);
    const built = preset.itemIds
      .map((id, idx) => {
        const meta = getItemById(id);
        return meta ? buildEquippedItem(meta, viewMode, idx + 1) : null;
      })
      .filter((x): x is EquippedItem => x !== null);
    setEquippedItems(built);
    haptics.triggerEquip();
    soundEngine.playShuffle();
  };

  const handleShuffleFit = () => {
    pushHistory();
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const shirts = WARDROBE_ITEMS.filter((i) => i.slot === 'shirt');
    const bottoms = WARDROBE_ITEMS.filter((i) => i.slot === 'bottoms');
    const shoes = WARDROBE_ITEMS.filter((i) => i.slot === 'shoes');
    const outers = WARDROBE_ITEMS.filter((i) => i.slot === 'outer');
    const hats = WARDROBE_ITEMS.filter((i) => i.slot === 'hat');
    const shades = WARDROBE_ITEMS.filter((i) => i.slot === 'eyewear');
    const chains = WARDROBE_ITEMS.filter((i) => i.slot === 'chain');
    const wrists = WARDROBE_ITEMS.filter((i) => i.slot === 'wrist');
    const rings = WARDROBE_ITEMS.filter((i) => i.slot === 'ring');

    const chosen: WardrobeItem[] = [
      ...(shoes.length ? [pick(shoes)] : []),
      ...(bottoms.length ? [pick(bottoms)] : []),
      ...(shirts.length ? [pick(shirts)] : []),
      ...(outers.length ? [pick(outers)] : []),
      ...(chains.length ? [pick(chains)] : []),
      ...(wrists.length ? [pick(wrists)] : []),
      ...(rings.length && Math.random() > 0.35 ? [pick(rings)] : []),
      ...(shades.length ? [pick(shades)] : []),
      ...(hats.length ? [pick(hats)] : []),
    ];

    setColorwayId(pick(SUIT_COLORWAYS).id);
    setBackdropId(pick(BACKDROPS).id);
    setEquippedItems(
      chosen.map((item, idx) => buildEquippedItem(item, viewMode, idx + 1))
    );
    haptics.triggerEquip();
    soundEngine.playShuffle();
  };

  const handleOpenPresent = () => {
    if (modelViewMode === 'irl') {
      const activeLook =
        IRL_MODEL_LOOKS.find((l) => l.id === activeIrlLookId) ??
        IRL_MODEL_LOOKS[0];
      const equippedMetas = equippedItems
        .filter((eq) => isRealIrlProduct(eq.itemId))
        .map((eq) => getItemById(eq.itemId))
        .filter((m): m is WardrobeItem => Boolean(m && m.availability !== 'sold_out'));
      const seen = new Set<string>();
      const merged: string[] = [];
      if (activeLook.isProductShowcase) {
        for (const h of activeLook.hotspots) {
          if (!seen.has(h.itemId)) {
            seen.add(h.itemId);
            merged.push(h.itemId);
          }
        }
      }
      const occupiedSlots = new Set(
        equippedMetas.filter((m) => m.slot !== 'free').map((m) => m.slot)
      );
      for (const m of equippedMetas) {
        if (!seen.has(m.id)) {
          seen.add(m.id);
          merged.push(m.id);
        }
      }
      for (const h of activeLook.hotspots) {
        if (seen.has(h.itemId)) continue;
        const baseMeta = getItemById(h.itemId);
        if (baseMeta && baseMeta.slot !== 'free' && occupiedSlots.has(baseMeta.slot)) {
          continue;
        }
        seen.add(h.itemId);
        merged.push(h.itemId);
      }
      const irlItemIds = merged.length > 0 ? merged : activeLook.hotspots.map((h) => h.itemId);
      if (irlItemIds.length === 0) return; // nothing real to buy yet
      handleBuyIrlItems({
        look: activeLook,
        itemIds: irlItemIds,
      });
      return;
    }
    setPresentIrlContext(null);
    setIsPresentOpen(true);
    haptics.triggerBuy();
    soundEngine.playPresentFanfare();
  };

  const handleBuyIrlItems = useCallback(
    (selection: IrlCheckoutSelection) => {
      const builtItems = selection.itemIds
        .map((id, idx) => {
          const meta = getItemById(id);
          return meta ? buildEquippedItem(meta, viewMode, idx + 1) : null;
        })
        .filter((x): x is EquippedItem => x !== null);
      const sum = builtItems.reduce((acc, eq) => {
        const meta = getItemById(eq.itemId);
        return acc + (meta?.price ?? 0);
      }, 0);
      setActiveIrlLookId(selection.look.id);
      setPresentIrlContext({
        look: selection.look,
        items: builtItems,
        totalPrice: sum,
        sizes: selection.sizes,
      });
      setIsPresentOpen(true);
      haptics.triggerBuy();
      soundEngine.playPresentFanfare();
    },
    [haptics, viewMode]
  );

  const handleSwitchPresentIrlLook = useCallback(
    (nextLook: IrlModelLook) => {
      setActiveIrlLookId(nextLook.id);
      const builtItems = nextLook.hotspots
        .map((h, idx) => {
          const meta = getItemById(h.itemId);
          return meta ? buildEquippedItem(meta, viewMode, idx + 1) : null;
        })
        .filter((x): x is EquippedItem => x !== null);
      const sum = builtItems.reduce((acc, eq) => {
        const meta = getItemById(eq.itemId);
        return acc + (meta?.price ?? 0);
      }, 0);
      setPresentIrlContext({
        look: nextLook,
        items: builtItems,
        totalPrice: sum,
      });
    },
    [viewMode]
  );

  const handleTryIrlLookOnAvatar = useCallback(
    (itemIds: string[]) => {
      pushHistory();
      const built = itemIds
        .map((id, idx) => {
          const meta = getItemById(id);
          return meta ? buildEquippedItem(meta, viewMode, idx + 1) : null;
        })
        .filter((x): x is EquippedItem => x !== null);
      setEquippedItems(built);
      setModelViewMode('avatar');
      setStageFormation('queue');
      setIsWardrobeOpen(true);
      haptics.triggerEquip();
      soundEngine.playShuffle();
    },
    [haptics, pushHistory, viewMode]
  );

  const handleLoadOrderToDressUp = useCallback(
    (order: RackOrderCard) => {
      pushHistory();
      setColorwayId(order.colorwayId);
      setBackdropId(order.backdropId);
      const built = order.itemIds
        .map((id, idx) => {
          const meta = getItemById(id);
          return meta ? buildEquippedItem(meta, viewMode, idx + 1) : null;
        })
        .filter((x): x is EquippedItem => x !== null);
      setEquippedItems(built);
      setStudioMode('queue');
      setIsWardrobeOpen(true);
      soundEngine.playShuffle();
    },
    [pushHistory, viewMode]
  );

  /**
   * Automatically posts any purchased site order (single piece or paired outfit)
   * onto the 3D Order Rack at the initial Order Placed logistics stage.
   */
  const handleOrderPlaced = useCallback(
    (payload: CompletedReceiptPayload): string => {
      const nextTicketNum = payload.receiptNo.slice(-4);
      const newOrderId = `ord-site-${Date.now().toString(36)}`;
      const isSinglePiece = payload.purchasedItemNames.length === 1;

      const newCard: RackOrderCard = {
        id: newOrderId,
        ticketNo: nextTicketNum,
        receiptNo: payload.receiptNo,
        title: isSinglePiece
          ? payload.purchasedItemNames[0]
          : `${colorway.name} Outfit`,
        subtitle:
          payload.purchasedItemNames.slice(0, 2).join(' + ') ||
          `${colorway.name} Site Order`,
        lotCode: 'STAGE 01',
        price: payload.totalAmount,
        logisticsStage: 'placed_processed',
        customerName: payload.customerName,
        orderDate: payload.orderDate,
        sizeSpec: isSinglePiece
          ? '1 Piece · Site Order'
          : `${payload.purchasedItemNames.length} Pcs · Outfit Order`,
        shippingDestination: payload.shippingDestination,
        shippingCarrier: payload.shippingCarrier,
        trackingCode: payload.trackingCode,
        shippingStatus: 'Placed & processing',
        eta: 'Est. 2–3 Days',
        stampTilt: rackOrders.length % 2 === 0 ? -0.07 : 0.06,
        itemIds: payload.purchasedItemIds,
        colorwayId,
        backdropId,
        careNote: `Receipt #${payload.receiptNo} · Signed`,
        signatureText: payload.signatureText,
        signatureDataUrl: payload.signatureDataUrl,
      };

      setRackOrders((prev) =>
        sortOrdersByLogisticsStage([newCard, ...prev.slice(0, 15)])
      );
      setActiveRackOrderId(newOrderId);
      setRackFocusTargetId(newOrderId);
      setRackRoarSignal((n) => n + 1);
      return newOrderId;
    },
    [rackOrders.length, colorway.name, colorwayId, backdropId]
  );

  const handleViewOrderOnRack = useCallback((orderId: string) => {
    setActiveRackOrderId(orderId);
    setRackFocusTargetId(orderId);
    setRackRoarSignal((n) => n + 1);
    setIsPresentOpen(false);
    setStudioMode('rack');
    soundEngine.playRackRoar();
  }, []);

  const handleUpdateOrderStage = useCallback(
    (orderId: string, nextStage: LogisticsStage) => {
      const stageUpdates: Record<
        LogisticsStage,
        { lotCode: string; shippingStatus: string; eta: string }
      > = {
        placed_processed: {
          lotCode: 'STAGE 01',
          shippingStatus: 'Placed & processing',
          eta: 'Est. 2–3 Days',
        },
        shipped_transit: {
          lotCode: 'STAGE 02',
          shippingStatus: 'In air transit',
          eta: 'Arrives Tomorrow',
        },
        delivery_delivered: {
          lotCode: 'STAGE 03',
          shippingStatus: 'Delivered & signed',
          eta: 'Delivered',
        },
      };

      const patch = stageUpdates[nextStage];
      setRackOrders((prev) =>
        sortOrdersByLogisticsStage(
          prev.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  logisticsStage: nextStage,
                  lotCode: patch.lotCode,
                  shippingStatus: patch.shippingStatus,
                  eta: patch.eta,
                }
              : o
          )
        )
      );
      setActiveRackOrderId(orderId);
      setRackFocusTargetId(orderId);
      soundEngine.playEquip();
    },
    []
  );

  const applyLookToStudio = useCallback(
    (
      look: {
        colorwayId: SuitColorwayId;
        backdropId: BackdropId;
        modelBaseId?: AvatarModelBaseId;
        itemIds: string[];
        poseId?: ModelPoseId;
      },
      options?: { openPresent?: boolean; openSocial?: boolean }
    ) => {
      pushHistory();
      setColorwayId(look.colorwayId);
      setBackdropId(look.backdropId);
      if (look.modelBaseId) {
        setAvatarModelBaseId(look.modelBaseId);
      }
      setActivePoseId(look.poseId ?? 'default');
      const built = look.itemIds
        .map((id, idx) => {
          const meta = getItemById(id);
          return meta ? buildEquippedItem(meta, viewMode, idx + 1) : null;
        })
        .filter((x): x is EquippedItem => x !== null);
      setEquippedItems(built);
      setResetOutfitSignal((n) => n + 1);
      setStudioMode('queue');
      setStageFormation('queue');
      setIsWardrobeOpen(true);
      if (options?.openPresent) {
        setIsPresentOpen(true);
        soundEngine.playPresentFanfare();
      } else if (options?.openSocial) {
        setSocialSharePiece(null);
        setIsSocialShareOpen(true);
        soundEngine.playTick();
      } else {
        soundEngine.playShuffle();
      }
    },
    [pushHistory, viewMode]
  );

  const handleSaveCurrentLook = useCallback(
    (name: string, publishToVoting: boolean) => {
      const todayLabel = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      });
      const newLook: SavedCustomLook = {
        id: `look-${Date.now().toString(36)}`,
        name: name.trim() || `${colorway.name} Custom Fit`,
        colorwayId,
        backdropId,
        itemIds: equippedItems.map((eq) => eq.itemId),
        createdAt: todayLabel,
        publishedToVoting: publishToVoting,
      };
      setSavedLooks((prev) => [newLook, ...prev.slice(0, 23)]);
      soundEngine.playBling();
    },
    [colorway.name, colorwayId, backdropId, equippedItems]
  );

  const handleDeleteSavedLook = useCallback((lookId: string) => {
    setSavedLooks((prev) => prev.filter((l) => l.id !== lookId));
    soundEngine.playRemove();
  }, []);

  const handleTogglePublishLook = useCallback((lookId: string) => {
    setSavedLooks((prev) =>
      prev.map((l) =>
        l.id === lookId ? { ...l, publishedToVoting: !l.publishedToVoting } : l
      )
    );
    soundEngine.playTick();
  }, []);

  const handleToggleVote = useCallback((entryId: string) => {
    setVotedLookIds((prev) =>
      prev.includes(entryId)
        ? prev.filter((id) => id !== entryId)
        : [...prev, entryId]
    );
    soundEngine.playBling();
  }, []);

  const editionTitle =
    equippedItems.length === 0
      ? 'The Signature TheWclubbiggs'
      : totalPrice >= 25000
      ? 'The Platinum Edition Mrbiggs717o'
      : 'The all new TheWclubbiggs';

  const currentFitShareUrl = useMemo(
    () =>
      encodeFitToUrl({
        colorwayId,
        backdropId,
        modelBaseId: avatarModelBaseId,
        itemIds: equippedItems.map((i) => i.itemId),
        name: editionTitle,
      }),
    [colorwayId, backdropId, avatarModelBaseId, equippedItems, editionTitle]
  );

  const handleOpenSocialShare = useCallback((piece?: WardrobeItem | null) => {
    soundEngine.playTick();
    setSocialSharePiece(piece ?? null);
    setIsSocialShareOpen(true);
  }, []);

  const liveFitReport = useMemo(
    () =>
      evaluateRunwayReportCard({
        equippedItems,
        colorwayId,
        backdropId,
        poseId: activePoseId,
        dripStats,
        editionTitle,
      }),
    [equippedItems, colorwayId, backdropId, activePoseId, dripStats, editionTitle]
  );

  // ---- Career mode actions ----
  const wearingOfficialMerch = useMemo(
    () => equippedItems.some((eq) => isOfficialMerchItem(eq.itemId)),
    [equippedItems]
  );
  const currentFitKey = useMemo(
    () => fitKey(equippedItems.map((eq) => eq.itemId), colorwayId),
    [equippedItems, colorwayId]
  );
  const commitCareer = useCallback((next: CareerState) => {
    setCareer(next);
    setCareerNow(Date.now());
    saveCareer(next);
  }, []);
  const handleCareerJob = useCallback(
    (job: CareerJob, poseHits: number, fit: JobFit): JobResult | null => {
      const res = doJob(careerLive, job, fit.score, fit.merch, fit.key, isTopGrade(fit.grade), Date.now(), poseHits);
      if (!res) {
        setCareerNotice('Not enough energy for that job yet.');
        return null;
      }
      commitCareer(res.state);
      if (res.payout.ws > 0) setVirtualWallet(addBonusWsToVirtualWallet(res.payout.ws));
      haptics.triggerBuy();
      const level = levelFromXp(res.state.xp).level;
      recordCareerJobActivity({
        job,
        followersGained: res.payout.fans,
        pay: res.payout.pay,
        xp: res.payout.xp,
        ws: res.payout.ws,
        fitGrade: fit.grade,
        leveledUp: res.leveledUp,
        levelAfter: level,
        newTier: res.newTier,
        maxEnergy: energyCap(res.state),
        fitSnapshot: {
          colorwayId: fit.colorwayId,
          backdropId: fit.backdropId,
          modelBaseId: fit.modelBaseId,
          itemIds: fit.equippedItems.map((eq) => eq.itemId),
        },
      });
      setCareerNotice(
        res.newTier
          ? `You made the ${res.newTier.name}! Level ${level}. Free outfit waiting in Ladder.`
          : res.leveledUp
          ? `Level up! You're Level ${level}.`
          : `${job.title}: +${formatMoney(res.payout.pay)}, +${formatFans(res.payout.fans)} followers, +${res.payout.xp} XP, +${res.payout.ws} W's${res.payout.freshFit ? ' · Fresh fit!' : ''}`
      );
      return res;
    },
    [
      careerLive,
      commitCareer,
      haptics,
    ]
  );
  /** What the avatar has on now, as the first choice for a job */
  const wornJobFit = useMemo<JobFit | null>(
    () =>
      equippedItems.length === 0
        ? null
        : {
            id: 'worn',
            name: "What I'm wearing",
            equippedItems,
            colorwayId,
            backdropId,
            modelBaseId: avatarModelBaseId,
            score: liveFitReport.totalScore,
            grade: liveFitReport.grade,
            merch: wearingOfficialMerch,
            key: currentFitKey,
          },
    [equippedItems, colorwayId, backdropId, avatarModelBaseId, liveFitReport, wearingOfficialMerch, currentFitKey]
  );
  const closeJobPicker = useCallback(() => setJobToDress(null), []);
  /** Puts the picked outfit on the avatar (Undo restores the old one) and takes the stage. */
  const handleStartJob = (job: CareerJob, fit: JobFit) => {
    if (fit.id !== 'worn') {
      pushHistory();
      setModelViewMode('avatar');
      setAvatarModelBaseId(fit.modelBaseId);
      setColorwayId(fit.colorwayId);
      setBackdropId(fit.backdropId);
      setEquippedItems(
        fit.equippedItems
          .map((eq) => getItemById(eq.itemId))
          .filter((item): item is WardrobeItem => Boolean(item))
          .map((item, i) => buildEquippedItem(item, viewMode, i + 1))
      );
    }
    haptics.triggerEquip();
    setJobToDress(null);
    setShowtime({ job, run: 0, fit });
  };
  const closeShowtime = useCallback(() => setShowtime(null), []);
  const handleCareerRefill = useCallback(() => {
    if (availableWs < ENERGY_REFILL_COST_WS) {
      setCareerNotice(`You need ${ENERGY_REFILL_COST_WS} W's to refill energy.`);
      return;
    }
    const nextWallet = { ...virtualWallet, spentWs: virtualWallet.spentWs + ENERGY_REFILL_COST_WS };
    saveVirtualWallet(nextWallet);
    setVirtualWallet(nextWallet);
    commitCareer(refillEnergy(careerLive));
    haptics.triggerTap();
    setCareerNotice('Energy refilled.');
  }, [availableWs, virtualWallet, careerLive, commitCareer, haptics]);
  const handleClaimCareerQuest = useCallback(
    (questId: string) => {
      const quest = CAREER_QUESTS.find((q) => q.id === questId);
      const res = claimQuest(careerLive, questId);
      if (!res) return;
      commitCareer(res.state);
      if (res.ws > 0) setVirtualWallet(addBonusWsToVirtualWallet(res.ws));
      haptics.triggerBuy();
      const levelAfter = levelFromXp(res.state.xp).level;
      if (quest) {
        recordCareerQuestActivity({
          quest,
          levelAfter,
          leveledUp: res.leveledUp,
        });
      }
      setCareerNotice(
        res.leveledUp ? `Quest done. Level up! You're Level ${levelAfter}.` : 'Quest reward claimed.'
      );
    },
    [careerLive, commitCareer, haptics]
  );

  const handleBuyUpgrade = useCallback(
    (id: UpgradeId) => {
      const res = buyUpgrade(careerLive, id);
      if (!res) {
        setCareerNotice('Not enough cash for that yet.');
        return;
      }
      commitCareer(res.state);
      haptics.triggerBuy();
      setCareerNotice(`${res.bought.name} is yours: ${res.line.bonusText(res.bought.bonus)}.`);
    },
    [careerLive, commitCareer, haptics]
  );

  const handleClaimFameDrop = useCallback(
    (id: LadderTierId) => {
      const res = claimFameDrop(careerLive, id);
      if (!res) return;
      const items = res.itemIds.map(getItemById).filter((x): x is WardrobeItem => Boolean(x));
      const { wallet, refundedWs } = grantItemsToVirtualWallet(items);
      setVirtualWallet(wallet);
      commitCareer(res.state);
      haptics.triggerBuy();
      setCareerNotice(
        `${res.name} is yours.${refundedWs > 0 ? ` +${refundedWs} W's back for pieces you already owned.` : ''}`
      );
    },
    [careerLive, commitCareer, haptics]
  );
  /** Dresses the avatar in a claimed drop, on the plain body so nothing shows underneath. Undo restores. */
  const handleWearFameDrop = (id: LadderTierId) => {
    const items = FAME_DROPS[id].itemIds.map(getItemById).filter((x): x is WardrobeItem => Boolean(x));
    pushHistory();
    setModelViewMode('avatar');
    setAvatarModelBaseId('base-1');
    setEquippedItems(items.map((item, i) => buildEquippedItem(item, viewMode, i + 1)));
    haptics.triggerEquip();
    setCareerTab(null);
  };

  // Put this player's career on the Top 100 (needs a WClub Social profile).
  // Saves a few seconds after changes and never more often than every 6s,
  // matching the database rules.
  const lastBoardSaveRef = useRef(0);
  const lastBoardKeyRef = useRef('');
  useEffect(() => {
    const handle = memberHandle?.trim();
    if (!handle || career.jobsDone === 0) return;
    const key = `${handle}|${career.fans}|${career.xp}|${career.money}|${career.jobsDone}`;
    if (key === lastBoardKeyRef.current) return;
    const wait = Math.max(3000, 6500 - (Date.now() - lastBoardSaveRef.current));
    const t = window.setTimeout(() => {
      lastBoardSaveRef.current = Date.now();
      void publishCareerToBoard(
        { handle, displayName: memberDisplayName?.trim() || handle },
        { fans: career.fans, xp: career.xp, money: career.money, jobsDone: career.jobsDone }
      ).then((ok) => {
        if (ok) lastBoardKeyRef.current = key;
      });
    }, wait);
    return () => window.clearTimeout(t);
  }, [career.fans, career.xp, career.money, career.jobsDone, memberHandle, memberDisplayName]);

  const wardrobeGpa = useMemo(
    () =>
      evaluateWardrobeGpa({
        savedLooks,
        lockerItemIds,
        equippedItemIds: equippedItems.map((eq) => eq.itemId),
        currentFitReport: liveFitReport,
      }),
    [savedLooks, lockerItemIds, equippedItems, liveFitReport]
  );

  useEffect(() => {
    if (studioMode === 'rankings') {
      saveBestRunwayReportCard(liveFitReport);
      recordDailyFitcheckGrade(liveFitReport);
    }
  }, [studioMode, liveFitReport]);

  const hasAnyPortalModalOpen =
    isSaveLookOpen ||
    isSocialShareOpen ||
    isNavTipsOpen;
  const hasAnySubModalOpen = isPresentOpen || hasAnyPortalModalOpen;

  useEffect(() => {
    if (hasAnySubModalOpen) {
      dismissAllStudioTooltips();
    }
  }, [hasAnySubModalOpen]);

  useEffect(() => {
    dismissAllStudioTooltips();
  }, [studioMode]);

  const subModals = hasAnyPortalModalOpen ? (
    <div
      data-dressup-submodal="true"
      className="dressup-studio-root relative z-[110] text-[#1B1815]"
    >
      <Suspense fallback={null}>
        {isSaveLookOpen && (
          <SaveLookModal
            isOpen={isSaveLookOpen}
            onClose={() => setIsSaveLookOpen(false)}
            colorway={colorway}
            equippedItems={equippedItems}
            totalPrice={totalPrice}
            fitShareUrl={currentFitShareUrl}
            onSaveLook={handleSaveCurrentLook}
            onOpenLookbook={() => {
              setIsSaveLookOpen(false);
              openLookbookDrawer('closet');
            }}
            onShopFit={() => {
              setIsSaveLookOpen(false);
              handleOpenPresent();
            }}
            onShareToSocial={() => {
              setIsSaveLookOpen(false);
              handleOpenSocialShare(null);
            }}
          />
        )}

        {isSocialShareOpen && (
          <SocialShareModal
            isOpen={isSocialShareOpen}
            onClose={() => setIsSocialShareOpen(false)}
            initialPiece={socialSharePiece}
            characterMedia={mediaRef.current}
            figurineOverrideDataUrl={sharedFigure}
            colorway={colorway}
            backdrop={backdrop}
            equippedItems={equippedItems}
            totalPrice={totalPrice}
            editionTitle={editionTitle}
            dripScore={dripStats.score}
            dripTier={dripStats.tierLabel}
            fitShareUrl={currentFitShareUrl}
            angle={
              MODEL_TURNTABLE_ANGLES[
                turntableStep % MODEL_TURNTABLE_ANGLES.length
              ]
            }
            poseId={activePoseId}
            modelBaseId={avatarModelBaseId}
            onShopFit={() => {
              setIsSocialShareOpen(false);
              handleOpenPresent();
            }}
            onPostToWClubSocial={
              onOpenSocialApp
                ? () => {
                    setIsSocialShareOpen(false);
                    onOpenSocialApp();
                  }
                : undefined
            }
          />
        )}

        {isNavTipsOpen && (
          <SiteNavTipsModal
            isOpen={isNavTipsOpen}
            onClose={() => setIsNavTipsOpen(false)}
            currentMode={studioMode === 'rankings' ? 'lookbook' : studioMode}
            onNavigateMode={setStudioMode}
            showTipBar={showNavTipBar}
            onToggleTipBar={() => setShowNavTipBar((prev) => !prev)}
          />
        )}
      </Suspense>
    </div>
  ) : null;

  return (
    <MotionConfig
      reducedMotion="user"
      transition={{ type: 'spring', stiffness: 380, damping: 32, mass: 0.9 }}
    >
      <div
        className={`dressup-studio-root ${
          isFullscreen
            ? studioMode === 'queue'
              ? 'relative w-full h-[100dvh] rounded-none border-0 safe-area-pt safe-area-pb overflow-hidden'
              : 'relative w-full h-[100dvh] rounded-none border-0 safe-area-pt safe-area-pb overflow-x-hidden overflow-y-auto md:overflow-hidden sims4-scroll'
            : studioMode === 'queue'
            ? 'relative w-full h-[90dvh] min-h-[600px] max-h-[960px] md:h-[90dvh] md:min-h-[660px] md:max-h-[980px] rounded-2xl border-2 border-[#E5C158]/55 shadow-[0_18px_48px_rgba(0,0,0,0.55)] overflow-hidden'
            : 'relative w-full h-auto min-h-[480px] md:h-[86dvh] md:min-h-[620px] md:max-h-[940px] rounded-2xl border-2 border-[#E5C158]/55 shadow-[0_18px_48px_rgba(0,0,0,0.55)] overflow-x-hidden md:overflow-hidden'
        } flex flex-col transition-colors duration-500 topographic-paper-bg text-[#1B1815]`}
      >
      <CrayonSvgDefs />

      {/* CAREER SHEET — jobs, quests, Glow Up shop and fame ladder */}
      <AnimatePresence>
      {careerTab && (
        <motion.div
          key="career-scrim"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          aria-hidden="true"
          onClick={() => setCareerTab(null)}
          className="absolute inset-0 z-[72] bg-[#1B1815]/35"
        />
      )}
      {careerTab && (
        <motion.div
          key="career-sheet"
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', stiffness: 360, damping: 36, mass: 0.9 }}
          drag="y"
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0, bottom: 0.4 }}
          dragListener={false}
          dragControls={careerDragControls}
          onDragEnd={(_, info) => {
            if (info.offset.y > 120 || info.velocity.y > 600) setCareerTab(null);
          }}
          className="absolute inset-x-0 bottom-0 z-[73] h-[88%]"
        >
          <CareerSheet
            onDragHandle={(e) => careerDragControls.start(e)}
            tab={careerTab}
            onTab={(t) => setCareerTab(t)}
            onClose={() => setCareerTab(null)}
            career={careerLive}
            availableWs={availableWs}
            msToBolt={msToNextBolt(careerLive, careerNow)}
            fitScore={liveFitReport.totalScore}
            fitGrade={liveFitReport.grade}
            wearingOfficialMerch={wearingOfficialMerch}
            currentFitKey={currentFitKey}
            notice={careerNotice}
            onDoJob={(job) => {
              haptics.triggerTap();
              setJobToDress(job);
            }}
            onRefill={handleCareerRefill}
            onClaimQuest={handleClaimCareerQuest}
            onBuyUpgrade={handleBuyUpgrade}
            onClaimDrop={handleClaimFameDrop}
            onWearDrop={handleWearFameDrop}
            onOpenWardrobe={() => {
              setCareerTab(null);
              setIsWardrobeOpen(true);
            }}
            hasSocialProfile={Boolean(memberHandle?.trim())}
            onOpenSocialApp={onOpenSocialApp}
          />
        </motion.div>
      )}
      </AnimatePresence>
      {jobToDress && (
        <JobOutfitPicker
          job={jobToDress}
          career={careerLive}
          current={wornJobFit}
          savedLooks={savedLooks}
          onStart={(fit) => handleStartJob(jobToDress, fit)}
          onOpenCloset={() => {
            haptics.triggerTap();
            setJobToDress(null);
            setCareerTab(null);
            setIsWardrobeOpen(true);
          }}
          onTap={() => haptics.triggerTap()}
          onClose={closeJobPicker}
        />
      )}
      {showtime && (
        <CareerShowtime
          key={`${showtime.job.id}-${showtime.run}`}
          job={showtime.job}
          figure={
            <LookbookFigureThumb
              equippedItems={showtime.fit.equippedItems}
              colorwayId={showtime.fit.colorwayId}
              modelBaseId={showtime.fit.modelBaseId}
              renderHeight={900}
              alt="Your avatar on stage"
            />
          }
          onFinish={(poseHits) => handleCareerJob(showtime.job, poseHits, showtime.fit)}
          onTapFeedback={(hit) => (hit ? haptics.triggerPose() : haptics.triggerRemove())}
          onAgain={() => setShowtime((prev) => prev && { ...prev, run: prev.run + 1 })}
          onClose={closeShowtime}
        />
      )}

      {/* LOOKBOOK DRAWER — slides up over Dress Up Fit Check */}
      <AnimatePresence>
        {lookbookDrawerTab && (
          <>
            <motion.div
              key="lookbook-drawer-scrim"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={closeLookbookDrawer}
              aria-hidden="true"
              className="absolute inset-0 z-[70] bg-[#1B1815]/35"
            />
            <motion.section
              key="lookbook-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Lookbook and bag"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 36, mass: 0.9 }}
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.4 }}
              dragListener={false}
              dragControls={lookbookDragControls}
              onDragEnd={(_, info) => {
                if (info.offset.y > 120 || info.velocity.y > 600) closeLookbookDrawer();
              }}
              className="absolute inset-x-0 bottom-0 z-[71] h-[88%] flex flex-col rounded-t-2xl bg-[#F4EEE0] border-t-2 border-x-2 border-[#E5C158] shadow-[0_-12px_32px_rgba(27,24,21,0.28)] overflow-hidden"
            >
              <div
                onPointerDown={(e) => lookbookDragControls.start(e)}
                className="shrink-0 touch-none cursor-grab active:cursor-grabbing px-3 sm:px-4 pt-1.5 pb-2 border-b border-[#E5C158]/60"
              >
                <div aria-hidden="true" className="mx-auto mb-1.5 h-1.5 w-10 rounded-full bg-[#1B1815]/20" />
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="font-display font-extrabold text-base sm:text-lg text-[#1B1815] leading-tight truncate">
                      Lookbook
                    </h2>
                    <p className="text-[12px] font-semibold text-[#1B1815]/65 leading-tight truncate">
                      Saved fits · AW26 looks · your bag
                      {unifiedBagCount > 0 ? ` (${unifiedBagCount})` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playTick();
                      haptics.triggerTap();
                      closeLookbookDrawer();
                    }}
                    aria-label="Close Lookbook and back to Fit Check"
                    className="shrink-0 inline-flex items-center gap-1 h-10 px-3 rounded-full bg-white border-2 border-[#1B1815] text-[13px] font-extrabold text-[#1B1815] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                    <span>Back to Fit</span>
                  </button>
                </div>
              </div>
              <div className="flex-1 min-h-0 flex flex-col overflow-y-auto overscroll-contain">
                  <Suspense
                    fallback={
                      <div className="flex-1 flex items-center justify-center text-xs font-bold text-[#1B1815]/70">
                        Loading Lookbook…
                      </div>
                    }
                  >
                    <LookbookStudio
                      initialTab={lookbookDrawerTab ?? 'closet'}
                      savedLooks={savedLooks}
                      votedIds={votedLookIds}
                      lockerItemIds={lockerItemIds}
                      currentColorwayId={colorwayId}
                      currentBackdropId={backdropId}
                      currentEquippedItems={equippedItems}
                      onSaveCurrentLook={handleSaveCurrentLook}
                      onDeleteSavedLook={handleDeleteSavedLook}
                      onTogglePublishLook={handleTogglePublishLook}
                      onToggleVote={handleToggleVote}
                      onToggleLockerItem={handleToggleLockerItem}
                      onAddItemsToLocker={handleAddItemsToLocker}
                      onClearLocker={handleClearLocker}
                      onTryLockerItem={(item) => {
                        closeLookbookDrawer();
                        handleEquipItem(item);
                        setStudioMode('queue');
                        setStageFormation('queue');
                        setIsWardrobeOpen(false);
                      }}
                      onEquipLockerBag={() => {
                        if (lockerItemIds.length === 0) return;
                        closeLookbookDrawer();
                        applyLookToStudio({
                          colorwayId,
                          backdropId,
                          itemIds: lockerItemIds,
                        });
                      }}
                      onCheckoutLockerBag={() => {
                        if (lockerItemIds.length === 0) return;
                        const preferredLook =
                          lockerItemIds.length === 1 &&
                          lockerItemIds[0] === 'wcb-some-smooth'
                            ? IRL_MODEL_LOOKS.find((l) => l.id === 'some-smooth-wellness') ??
                              IRL_MODEL_LOOKS[0]
                            : IRL_MODEL_LOOKS.find((l) => l.id === activeIrlLookId) ??
                              IRL_MODEL_LOOKS[0];
                        handleBuyIrlItems({
                          look: preferredLook,
                          itemIds: lockerItemIds,
                        });
                      }}
                      onSaveLockerAsOutfit={(name) => {
                        if (lockerItemIds.length === 0) return;
                        const created: SavedCustomLook = {
                          id: `look_${Date.now().toString(36)}`,
                          name: name.trim() || `Saved Pieces Fit (${lockerItemIds.length})`,
                          colorwayId,
                          backdropId,
                          itemIds: [...lockerItemIds],
                          createdAt: new Date().toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                          }),
                          publishedToVoting: true,
                        };
                        setSavedLooks((prev) => [created, ...prev]);
                        soundEngine.playBling();
                        haptics.triggerEquip();
                      }}
                      onOpenFitCheck={() => {
                        closeLookbookDrawer();
                        soundEngine.playTick();
                        haptics.triggerTap();
                        setStudioMode('queue');
                        setStageFormation('queue');
                        setIsWardrobeOpen(true);
                      }}
                      onLoadLookToDressUp={(look) => {
                        closeLookbookDrawer();
                        applyLookToStudio(look);
                      }}
                      onShareLookToSocial={(look) => {
                        closeLookbookDrawer();
                        applyLookToStudio(look, { openSocial: true });
                      }}
                      onTickSound={() => soundEngine.playTick()}
                      modelBaseId={avatarModelBaseId}
                    />
                  </Suspense>
              </div>
            </motion.section>
          </>
        )}
      </AnimatePresence>

      {/* Main Studio Canvas */}
      <div className="flex-1 min-h-0 w-full max-w-[1440px] mx-auto px-2 sm:px-4 lg:px-5 pt-1.5 pb-1.5 sm:pt-2.5 sm:pb-2.5 flex flex-col justify-between gap-1 sm:gap-1.5">
        {/* Top Bar: Brand Mascot Logo + Wordmark | Unified Landing Page Crayon Mode Switcher | Tips + Audio */}
        <header className="flex items-center justify-between gap-1.5 sm:gap-3 shrink-0 z-30 min-w-0">
          <div className="hidden sm:flex items-center gap-1.5 sm:gap-2 shrink-0 min-w-0">
            <img
              src="/assets/aistudio/thewclubbiggs_logo.webp"
              alt="TheWclubbiggs mascot logo"
              draggable={false}
              className="w-7 h-7 sm:w-9 sm:h-9 object-contain shrink-0 select-none drop-shadow-[0_1px_1px_rgba(27,24,21,0.18)]"
            />
            <h1 className="font-display font-extrabold text-base sm:text-xl tracking-tight whitespace-nowrap truncate hidden sm:block text-[#1B1815]">
              TheWclubbiggs
            </h1>
          </div>

          {/* Center Studio Mode Switcher (Unified Landing Page Crayon Tiles across all modes) */}
          <nav
            aria-label="Studio mode"
            className="flex-1 min-w-0 flex items-center justify-between sm:justify-center gap-1 sm:gap-2 py-1 px-0.5"
          >
            <StudioTooltip
              label="3D Order Rack"
              hint="Inspect garment sleeves, hang-tags & live shipping"
              shortcut="1"
              placement="bottom"
            >
              <CrayonTileButton
                tileColor="yellow"
                wobbleIndex={0}
                compact
                active={studioMode === 'rack'}
                onClick={() => {
                  soundEngine.playTick();
                  haptics.triggerTap();
                  setStudioMode('rack');
                }}
              >
                <Tag className="hidden sm:block w-3.5 h-3.5" />
                <span className="sm:hidden">Rack</span>
                <span className="hidden sm:inline">Order Rack</span>
              </CrayonTileButton>
            </StudioTooltip>
            <StudioTooltip
              label="Dress Up Fit Check"
              hint="Style your digital twin & preview 360° fits"
              shortcut="2"
              placement="bottom"
            >
              <CrayonTileButton
                tileColor="mint"
                wobbleIndex={1}
                compact
                active={studioMode === 'queue'}
                onClick={() => {
                  soundEngine.playTick();
                  haptics.triggerTap();
                  setStudioMode('queue');
                  setStageFormation('queue');
                  setIsWardrobeOpen(true);
                }}
              >
                <Sparkles className="hidden sm:block w-3.5 h-3.5" />
                <span className="sm:hidden">Fit Check</span>
                <span className="hidden sm:inline">Dress Up Fit Check</span>
              </CrayonTileButton>
            </StudioTooltip>
            <StudioTooltip
              label="Lookbook & Bag"
              hint="Opens over Fit Check: saved fits, AW26 looks & your bag"
              shortcut="3"
              placement="bottom"
            >
              <CrayonTileButton
                tileColor="cobalt"
                wobbleIndex={2}
                compact
                active={Boolean(lookbookDrawerTab)}
                onClick={() => {
                  soundEngine.playTick();
                  haptics.triggerTap();
                  if (lookbookDrawerTab) closeLookbookDrawer();
                  else openLookbookDrawer('closet');
                }}
              >
                <Trophy className="hidden sm:block w-3.5 h-3.5" />
                <span>Lookbook</span>
                {unifiedBagCount > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-white/25 text-[12px] font-mono-tabular font-bold">
                    {unifiedBagCount}
                  </span>
                )}
              </CrayonTileButton>
            </StudioTooltip>
            <StudioTooltip
              label="Report Card & Ranked Pieces"
              hint="View your 3-judge fit report card & vote on the live #1–#3 piece podium"
              shortcut="4"
              placement="bottom"
            >
              <CrayonTileButton
                tileColor="yellow"
                wobbleIndex={0}
                compact
                active={studioMode === 'rankings'}
                onClick={() => {
                  soundEngine.playTick();
                  haptics.triggerTap();
                  saveBestRunwayReportCard(liveFitReport);
                  recordDailyFitcheckGrade(liveFitReport);
                  setStudioMode('rankings');
                }}
              >
                <Crown className="hidden sm:block w-3.5 h-3.5" />
                <span className="sm:hidden">Report</span>
                <span className="hidden sm:inline">Report Card &amp; Ranked Pieces</span>
              </CrayonTileButton>
            </StudioTooltip>
          </nav>

          {/* Single Fullscreen Toggle in Top Bar (Tips & Sound live inside Tools menu to keep top bar clean) */}
          <div className="flex items-center shrink-0 py-1">
            <StudioTooltip
              label={isFullscreen ? 'Exit Fullscreen Studio' : 'Expand Fullscreen Studio'}
              hint={isFullscreen ? 'Return to Merch modal' : 'Full-bleed 3D studio'}
              placement="bottom"
            >
              <CrayonTileButton
                tileColor="cream"
                wobbleIndex={0}
                compact
                active={isFullscreen}
                onClick={() => {
                  soundEngine.playTick();
                  haptics.triggerTap();
                  setIsFullscreen((prev) => !prev);
                }}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Expand fullscreen'}
              >
                {isFullscreen ? (
                  <Minimize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                )}
              </CrayonTileButton>
            </StudioTooltip>
          </div>
        </header>

        {studioMode === 'queue' && (
          <CareerHud
            career={careerLive}
            availableWs={availableWs}
            msToBolt={msToNextBolt(careerLive, careerNow)}
            onOpen={(tab) => {
              haptics.triggerTap();
              setLookbookDrawerTab(null);
              setCareerNotice(null);
              setCareerTab(tab);
            }}
          />
        )}

        {/* Whisper-Quiet Dismissible Contextual Navigation Tip Bar (Hidden in Fit Check so the model commands maximum focus) */}
        {showNavTipBar && studioMode !== 'queue' && studioMode !== 'rankings' && (
          <div className="hidden sm:block shrink-0">
            <ContextNavTip
              studioMode={studioMode}
              stageFormation={stageFormation}
              isWardrobeOpen={isWardrobeOpen}
              onOpenGuide={() => {
                soundEngine.playTick();
                haptics.triggerTap();
                setIsNavTipsOpen(true);
              }}
              onDismiss={() => {
                soundEngine.playTick();
                haptics.triggerTap();
                setShowNavTipBar(false);
              }}
            />
          </div>
        )}

        {/* Quiet Dismissible Banner when Arriving from a Direct Shareable Fit Link */}
        {sharedFitBanner && studioMode === 'queue' && (
          <div className="shrink-0 mx-auto inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#FAF3E1] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-extrabold text-[#1B1815]">
            <span className="truncate max-w-[220px] sm:max-w-none">
              Loaded fit: {sharedFitBanner}
            </span>
            <button
              type="button"
              onClick={() => {
                setSharedFitBanner(null);
                handleOpenPresent();
              }}
              className="px-2 py-0.5 rounded-md bg-[#34C786] hover:bg-[#23B574] text-[#151916] border border-[#1E1B18] text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
            >
              Shop Fit
            </button>
            <button
              type="button"
              onClick={() => setSharedFitBanner(null)}
              aria-label="Dismiss shared fit notice"
              className="w-5 h-5 rounded-md bg-[#FFFDF7] hover:bg-[#FFD23F] border border-[#1E1B18]/25 text-[#1B1815] flex items-center justify-center cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Crisp Bag Confirmation Banner when Adding Some Smooth in IRL Mode */}
        {irlBagToast && studioMode === 'queue' && (
          <div className="shrink-0 mx-auto inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111111] text-white text-xs font-bold shadow-md">
            <ShoppingBag className="w-3.5 h-3.5 text-[#8CF7BE] shrink-0" />
            <span className="truncate">
              {irlBagToast.label} (${irlBagToast.price}) added to bag
            </span>
            <button
              type="button"
              onClick={() => {
                setIrlBagToast(null);
                handleOpenPresent();
              }}
              className="px-2.5 py-0.5 rounded-full bg-[#8CF7BE] hover:bg-[#6EE7A8] text-[#0A1F18] text-[11px] font-extrabold uppercase tracking-wider cursor-pointer whitespace-nowrap"
            >
              Checkout
            </button>
            <button
              type="button"
              onClick={() => setIrlBagToast(null)}
              aria-label="Dismiss bag confirmation"
              className="w-4 h-4 rounded-full text-white/70 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Main Interactive Workspace: 3D Order Rack | Dress Up Fit Check | Lookbook & Saved Closet */}
        <AnimatePresence mode="wait" initial={false}>
          {studioMode === 'rack' ? (
            <motion.main
              key="workspace-rack"
              initial={{ opacity: 0, y: 8, scale: 0.992 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.992 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="flex-1 min-h-0 flex flex-col"
            >
              <Suspense
                fallback={
                  <div className="flex-1 flex items-center justify-center text-xs font-bold text-[#1B1815]/70">
                    Loading 3D Order Rack…
                  </div>
                }
              >
                <DryCleaningRackStudio
                  orders={rackOrders}
                  activeOrderId={activeRackOrderId}
                  onSelectOrder={setActiveRackOrderId}
                  onUpdateOrderStage={handleUpdateOrderStage}
                  onLoadOrderToDressUp={handleLoadOrderToDressUp}
                  roarSignal={rackRoarSignal}
                  focusTargetId={rackFocusTargetId}
                  onFocusSettled={() => setRackFocusTargetId(null)}
                  onOpenBag={() => openLookbookDrawer('locker')}
                  onTickSound={() => soundEngine.playTick()}
                />
              </Suspense>
            </motion.main>
          ) : studioMode === 'rankings' ? (
            <motion.main
              key="workspace-rankings"
              initial={{ opacity: 0, y: 10, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.992 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="flex-1 min-h-0 flex flex-col"
            >
              <Suspense
                fallback={
                  <div className="flex-1 flex items-center justify-center text-xs font-bold text-[#1B1815]/70">
                    Loading Piece Rankings…
                  </div>
                }
              >
                <PiecePopularityRanking
                  variant="studio"
                  fitReport={liveFitReport}
                  wardrobeGpa={wardrobeGpa}
                  onTryPiece={(item) => {
                    handleEquipItem(item);
                    setStudioMode('queue');
                    setStageFormation('queue');
                    setIsWardrobeOpen(false);
                  }}
                  onSaveLook={() => {
                    soundEngine.playTick();
                    setIsSaveLookOpen(true);
                  }}
                  onShareFit={() => handleOpenSocialShare(null)}
                  onBackToStudio={() => {
                    soundEngine.playTick();
                    setStudioMode('queue');
                  }}
                  onTryFit={(fit) => {
                    setAvatarModelBaseId(fit.modelBaseId);
                    applyLookToStudio({
                      colorwayId: fit.colorwayId,
                      backdropId: fit.backdropId,
                      itemIds: fit.itemIds,
                      poseId: fit.poseId,
                    });
                    setStudioMode('queue');
                    setStageFormation('queue');
                    setIsWardrobeOpen(false);
                  }}
                  onTriggerHaptic={() => haptics.triggerTap()}
                />
              </Suspense>
            </motion.main>
          ) : (
            <motion.main
              key="workspace-queue"
              initial={{ opacity: 0, y: 8, scale: 0.992 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.992 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="flex-1 min-h-0 flex flex-col"
            >
              <Suspense
                fallback={
                  <div className="flex-1 flex items-center justify-center text-xs font-bold text-[#1B1815]/70">
                    Loading Fit Check Stage…
                  </div>
                }
              >
                <FitQueueStage
                  stageRef={stageRef}
                  mediaRef={mediaRef}
                  formation={stageFormation}
                  onFormationChange={setStageFormation}
                  turntableStep={turntableStep}
                  onChangeTurntableStep={setTurntableStep}
                  activePoseId={activePoseId}
                  onSelectPose={handleSelectPose}
                  liveEquippedItems={equippedItems}
                  liveColorwayId={colorwayId}
                  liveBackdropId={backdropId}
                  activeCategory={activeCategory}
                  onSelectCategory={setActiveCategory}
                  onSelectColorway={(id) => {
                    pushHistory();
                    setColorwayId(id);
                    haptics.triggerEquip();
                    soundEngine.playTick();
                  }}
                  onSelectBackdrop={(id) => {
                    pushHistory();
                    setBackdropId(id);
                    haptics.triggerTap();
                    soundEngine.playTick();
                  }}
                  favoriteIds={favoriteIds}
                  onToggleFavorite={handleToggleFavorite}
                  onEquipItemOnLive={(item, overridePos, basePreset, replacedIds) =>
                    handleEquipItem(item, overridePos, basePreset, replacedIds)
                  }
                  onLoadPresetToStudio={(preset, openDressUp) => {
                    handleApplyPreset(preset);
                    if (openDressUp) setIsWardrobeOpen(true);
                  }}
                  onTickSound={() => soundEngine.playTick()}
                  isWardrobeOpen={isWardrobeOpen}
                  onCloseWardrobe={() => setIsWardrobeOpen(false)}
                  resetSignal={resetOutfitSignal}
                  onSharePiece={(item) => handleOpenSocialShare(item)}
                  dripStats={dripStats}
                  totalPrice={totalPrice}
                  onAdvertiseBrand={onAdvertiseBrand}
                  onOpenShopFit={() => {
                    setIsToolsMenuOpen(false);
                    handleOpenPresent();
                  }}
                  onShopRunwayLook={(look) => {
                    setIsToolsMenuOpen(false);
                    if (look.preset) {
                      handleApplyPreset(look.preset);
                    }
                    handleOpenPresent();
                  }}
                  modelViewMode={modelViewMode}
                  onChangeModelViewMode={(next) => {
                    setIsToolsMenuOpen(false);
                    setModelViewMode(next);
                    if (next === 'irl') {
                      setStageFormation('queue');
                      if (activeCategory === 'poses' || activeCategory === 'stage') {
                        setActiveCategory('tops');
                      }
                    }
                  }}
                  avatarModelBaseId={avatarModelBaseId}
                  onChangeAvatarModelBaseId={(next) => {
                    setAvatarModelBaseId(next);
                    haptics.triggerTap();
                  }}
                  activeIrlLookId={activeIrlLookId}
                  onSelectIrlLookId={setActiveIrlLookId}
                  onBuyIrlItems={handleBuyIrlItems}
                  onTryIrlLookOnAvatar={handleTryIrlLookOnAvatar}
                  availableWs={availableWs}
                  avatarFitWCost={avatarFitWCost}
                  ownedAvatarItemIds={virtualWallet.ownedItemIds}
                  lockerItemIds={lockerItemIds}
                  onAddSomeSmoothToBag={() => addSomeSmoothToIrlBag(false)}
                  onSomeSmoothStageCheckout={() => addSomeSmoothToIrlBag(true)}
                  onOpenSocialShare={() => handleOpenSocialShare(null)}
                  onPhotoModeChange={setIsStagePhotoMode}
                />
              </Suspense>
            </motion.main>
          )}
        </AnimatePresence>

        {/* Unified Dress-Up Bottom Action Bar: Wardrobe | Reset | Tools | Save | Post Fit | Shop Fit */}
        {studioMode === 'queue' && !isStagePhotoMode && (
          <footer className="relative flex items-center justify-between gap-1.5 sm:gap-2 pt-0.5 shrink-0 min-w-0">
            {/* Bottom-Left: Wardrobe Toggle + Direct Reset Fit Button */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playTick();
                  haptics.triggerTap();
                  setIsToolsMenuOpen(false);
                  if (stageFormation === 'rollcall') {
                    setStageFormation('queue');
                    setIsWardrobeOpen(true);
                  } else {
                    setIsWardrobeOpen((prev) => !prev);
                  }
                }}
                aria-pressed={stageFormation === 'queue' && isWardrobeOpen}
                className={`h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-lg border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] inline-flex items-center gap-1.5 text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer active:translate-y-[1px] ${
                  stageFormation === 'queue' && isWardrobeOpen
                    ? 'bg-[#34C786] text-[#151916]'
                    : 'bg-[#FFFDF7] hover:bg-[#FAF3E1] text-[#1B1815]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                <span>Wardrobe</span>
              </button>

              <StudioTooltip
                label="Reset Fit"
                hint="Clear equipped pieces and return to clean base look"
                placement="top"
              >
                <button
                  type="button"
                  onClick={() => {
                    setIsToolsMenuOpen(false);
                    handleResetOutfit();
                  }}
                  disabled={!canResetOutfit}
                  className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-lg bg-[#FFFDF7] hover:bg-[#FAF3E1] border-2 border-[#1E1B18]/80 shadow-[2px_2px_0_rgba(30,27,24,0.8)] inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1B1815] whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer active:translate-y-[1px]"
                  aria-label="Reset fit"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden md:inline">Reset</span>
                </button>
              </StudioTooltip>
            </div>

            {/* Bottom-Right: Tools | Save | Post to Social (Blue) | Shop Fit (Yellow) */}
            <div className="flex items-center gap-1.5 shrink-0">
              <div ref={toolsMenuRef} className="relative shrink-0">
                <StudioTooltip
                  label="Studio Tools"
                  hint="Lineup, Rotate 360°, Shuffle, Undo, Share & Audio"
                  placement="top"
                  disabled={isToolsMenuOpen}
                >
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playTick();
                      haptics.triggerTap();
                      setIsToolsMenuOpen((prev) => !prev);
                    }}
                    className={`relative h-8 sm:h-9 w-8 sm:w-auto sm:px-2.5 rounded-lg border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] inline-flex items-center justify-center gap-1.5 text-xs font-extrabold shrink-0 transition-all cursor-pointer active:translate-y-[1px] ${
                      isToolsMenuOpen
                        ? 'bg-[#FFD23F] text-[#1B1815]'
                        : 'bg-[#FFFDF7] hover:bg-[#FAF3E1] text-[#1B1815]'
                    }`}
                    aria-label="Studio tools"
                    aria-expanded={isToolsMenuOpen}
                    aria-haspopup="menu"
                  >
                    <MoreHorizontal className="w-4 h-4 shrink-0" />
                    <span className="hidden lg:inline">Tools</span>
                  </button>
                </StudioTooltip>

                <AnimatePresence>
                  {isToolsMenuOpen && (
                    <motion.div
                      role="menu"
                      aria-label="Studio tools"
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      transition={{ duration: 0.14 }}
                      className="absolute right-0 bottom-full mb-2.5 z-[65] w-60 rounded-2xl border-2 border-[#1B1815] bg-[#FAF3E1] text-[#1B1815] shadow-[4px_6px_0_rgba(30,27,24,0.22)] p-2.5 space-y-2"
                    >
                      {/* Stage View Switcher */}
                      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EFE5CB] border border-[#1B1815]/15">
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playTick();
                            haptics.triggerTap();
                            setStageFormation('queue');
                            setIsToolsMenuOpen(false);
                          }}
                          className={`h-8 rounded-lg text-[13px] font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                            stageFormation === 'queue'
                              ? 'bg-[#FFD23F] text-[#1B1815] border border-[#1E1B18] shadow-xs'
                              : 'text-[#1B1815]/75 hover:text-[#1B1815]'
                          }`}
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                          <span>Stage</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playTick();
                            haptics.triggerTap();
                            setIsWardrobeOpen(false);
                            setStageFormation('rollcall');
                            setIsToolsMenuOpen(false);
                          }}
                          className={`h-8 rounded-lg text-[13px] font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                            stageFormation === 'rollcall'
                              ? 'bg-[#34C786] text-[#151916] border border-[#1E1B18] shadow-xs'
                              : 'text-[#1B1815]/75 hover:text-[#1B1815]'
                          }`}
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>Lineup</span>
                        </button>
                      </div>

                      {/* Primary Styling Actions */}
                      <div className="space-y-1">
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playTick();
                            haptics.triggerTap();
                            if (activePoseId !== 'default') {
                              setActivePoseId('default');
                            }
                            setTurntableStep(
                              (s) => (s + 1) % MODEL_TURNTABLE_ANGLES.length
                            );
                          }}
                          className="w-full h-9 px-2.5 rounded-xl hover:bg-[#EFE5CB] flex items-center justify-between text-xs font-bold transition-colors cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-2">
                            <RotateCw className="w-3.5 h-3.5 text-[#1B1815]" />
                            <span>Rotate 360°</span>
                          </span>
                          <span className="text-[12px] font-extrabold text-[#6D5F4D] tabular-nums">
                            {MODEL_TURNTABLE_ANGLES[turntableStep]}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            handleShuffleFit();
                            setIsToolsMenuOpen(false);
                          }}
                          className="w-full h-9 px-2.5 rounded-xl hover:bg-[#EFE5CB] flex items-center gap-2 text-xs font-bold transition-colors cursor-pointer"
                        >
                          <Dices className="w-3.5 h-3.5 text-[#1B1815]" />
                          <span>Shuffle Random Fit</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            haptics.triggerTap();
                            setIsToolsMenuOpen(false);
                            handleOpenSocialShare(null);
                          }}
                          className="w-full h-9 px-2.5 rounded-xl hover:bg-[#EFE5CB] flex items-center gap-2 text-xs font-bold transition-colors cursor-pointer"
                        >
                          <Share2 className="w-3.5 h-3.5 text-[#1B1815]" />
                          <span>Export &amp; Post to Social</span>
                        </button>
                      </div>

                      {/* Undo & Help Row (dress-up has no sound effects) */}
                      <div className="pt-1.5 border-t border-[#1B1815]/12 grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            handleUndo();
                          }}
                          disabled={history.length === 0}
                          className="h-8 rounded-xl bg-white/80 hover:bg-white border border-[#1B1815]/20 inline-flex items-center justify-center gap-1 text-[12px] font-bold text-[#1B1815] disabled:opacity-35 cursor-pointer"
                        >
                          <Undo2 className="w-3.5 h-3.5" />
                          <span>Undo</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playTick();
                            haptics.triggerTap();
                            setIsToolsMenuOpen(false);
                            setIsNavTipsOpen(true);
                          }}
                          className="h-8 rounded-xl bg-white/80 hover:bg-white border border-[#1B1815]/20 inline-flex items-center justify-center gap-1 text-[12px] font-bold text-[#1B1815] cursor-pointer"
                        >
                          <HelpCircle className="w-3.5 h-3.5" />
                          <span>Tips</span>
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <StudioTooltip
                label="Save Fit to Lookbook"
                hint="Archive this Fit Check outfit into your Lookbook"
                placement="top"
              >
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playTick();
                    haptics.triggerTap();
                    setIsToolsMenuOpen(false);
                    setIsSaveLookOpen(true);
                  }}
                  className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-lg bg-[#FFFDF7] hover:bg-[#FAF3E1] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] inline-flex items-center justify-center gap-1.5 text-xs font-extrabold text-[#1B1815] whitespace-nowrap cursor-pointer active:translate-y-[1px]"
                  aria-label="Save fit to lookbook"
                >
                  <BookmarkPlus className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden md:inline">Save</span>
                </button>
              </StudioTooltip>

              <StudioTooltip
                label="Post Fit to WClub Social"
                hint="Share this fit to the WClub Social feed or export a card"
                placement="top"
              >
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playTick();
                    haptics.triggerTap();
                    setIsToolsMenuOpen(false);
                    handleOpenSocialShare(null);
                  }}
                  className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-lg bg-[#5EA2FF] hover:bg-[#428FFF] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] inline-flex items-center justify-center gap-1.5 text-xs font-extrabold text-[#14171F] whitespace-nowrap cursor-pointer transition-all active:translate-y-[1px]"
                  aria-label="Post fit to social"
                >
                  <Share2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Post Fit</span>
                </button>
              </StudioTooltip>
            </div>
          </footer>
        )}
      </div>

      {/* Dress-Up checkout (Storefront · Receipt · Order Details) lives inside the Shop window */}
      <Suspense fallback={null}>
        {isPresentOpen && (
          <PresentModal
            embedded
            isOpen={isPresentOpen}
            onClose={() => {
              setIsPresentOpen(false);
              setPresentIrlContext(null);
            }}
            viewMode={viewMode}
            colorway={colorway}
            backdrop={backdrop}
            equippedItems={presentIrlContext ? presentIrlContext.items : equippedItems}
            totalPrice={presentIrlContext ? presentIrlContext.totalPrice : totalPrice}
            dripStats={dripStats}
            muted={muted}
            onToggleMute={handleToggleMute}
            onOpenSocialShare={() => handleOpenSocialShare(null)}
            onOrderPlaced={handleOrderPlaced}
            onViewOnRack={handleViewOrderOnRack}
            initialAngle={
              MODEL_TURNTABLE_ANGLES[
                turntableStep % MODEL_TURNTABLE_ANGLES.length
              ]
            }
            activePoseId={activePoseId}
            onSelectPose={handleSelectPose}
            modelBaseId={avatarModelBaseId}
            irlModelLook={presentIrlContext ? presentIrlContext.look : null}
            initialSizes={presentIrlContext?.sizes}
            onSelectIrlLook={handleSwitchPresentIrlLook}
            memberDisplayName={memberDisplayName}
            availableWs={availableWs}
            ownedAvatarItemIds={virtualWallet.ownedItemIds}
            onUnlockAvatarItems={handleUnlockAvatarItems}
            onClaimBonusWs={handleClaimBonusWs}
            adFreeActive={adFreeActive}
            adFreeRemainingLabel={adFreeRemainingLabel}
            onActivateAdFreePass={() => handleSpendWsSkipAdInStudio('24h')}
          />
        )}
      </Suspense>

      {typeof document !== 'undefined'
        ? createPortal(subModals, document.body)
        : subModals}
      </div>
    </MotionConfig>
  );
}

export default DressUpStudio;
