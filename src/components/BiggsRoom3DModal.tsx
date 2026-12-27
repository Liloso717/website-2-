/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CalendarDays,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Eye,
  Layers,
  Minus,
  Monitor,
  Music2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shirt,
  ShoppingBag,
  SkipBack,
  SkipForward,
  Smartphone,
  Image as ImageIcon,
  Music,
  Sparkles,
  Store,
  Trash2,
  User,
  X,
  Zap,
} from 'lucide-react';
import {
  createVillaScene,
  type VillaSceneController,
} from '../room3d/createVillaScene';
import type {
  BiggsActivityMode,
  BiggsOutfitId,
  CameraPreset,
  PlayerOverheadScreenAnchor,
  RoomRuntimeSync,
  RoomSceneStateSnapshot,
  ShowroomMerchSpec,
  ShowroomPovMode,
  TimeOfDayMode,
  VillaPage,
  WeatherMode,
} from '../room3d/types';
import { fetchSocialMetrics } from '../services/socialStats';
import { watchLiveSchedule } from '../services/liveSchedule';
import { fetchWallVideos } from '../services/villaMedia';
import { COVER_COUNT } from '../room3d/videoCovers';
import {
  findShopVariant,
  formatShopPrice,
  shopProductToWardrobeItem,
  useShopProducts,
  type ShopLine,
  type ShopProduct,
} from '../services/shopifyShop';
import { LookbookCover } from './LookbookCover';
import { VillaPanel } from './room/VillaPanel';
import { BiggsMenu, type BiggsMenuChoice } from './room/BiggsMenu';
import { BookingFolderHud } from './room/BookingFolderHud';
import { BiggsSocialDeviceOverlay, type VillaSocialDevice } from './room/BiggsSocialDeviceOverlay';
import { GlassStarLoader } from './GlassStarLoader';
import type { BookMeGroupId, TourModalProps } from './tour/types';
import { ShopCheckoutButton } from '../dressup/components/ShopCheckoutButton';
import {
  addWardrobeItemToStorefrontBag,
  getStorefrontBagCount,
  readStorefrontBag,
  removeStorefrontBagItem,
  STOREFRONT_BAG_UPDATED_EVENT,
  updateStorefrontBagItemQty,
  type PersistedStorefrontBagItem,
} from '../dressup/utils/storefrontBag';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { CareerSheet, type CareerTab } from '../dressup/components/career/CareerSheet';
import { CareerShowtime } from '../dressup/components/career/CareerShowtime';
import type { JobFit } from '../dressup/career/jobFits';
import {
  CAREER_QUESTS,
  CAREER_UPDATED_EVENT,
  ENERGY_REFILL_COST_WS,
  FAME_DROPS,
  buyUpgrade,
  claimFameDrop,
  claimQuest,
  countReadyDrops,
  doJob,
  energyCap,
  formatCountdown,
  formatFans,
  formatMoney,
  levelFromXp,
  loadCareer,
  msToNextBolt,
  refillEnergy,
  regenEnergy,
  saveCareer,
  tierForLevel,
  type CareerJob,
  type CareerState,
  type JobResult,
  type LadderTierId,
  type UpgradeId,
} from '../dressup/career/careerMode';
import {
  recordCareerJobActivity,
  recordCareerQuestActivity,
} from '../dressup/career/careerNotifications';
import {
  addBonusWsToVirtualWallet,
  computeAvailableWs,
  grantItemsToVirtualWallet,
  loadVirtualWallet,
  saveVirtualWallet,
  subscribeVirtualWallet,
  type VirtualWalletState,
} from '../dressup/utils/virtualWallet';
import { getItemById } from '../dressup/data/wardrobe';
import type { WardrobeItem } from '../dressup/types/wardrobe';
import {
  CLOSET_LOOKS_UPDATED_EVENT,
  loadSavedClosetLooks,
  type SavedCustomLook,
} from '../dressup/data/lookbook';
import {
  LOCKER_STORAGE_KEY,
  LOCKER_UPDATED_EVENT,
  loadLockerItemIds,
} from '../utils/shopLater';
import { publishCareerToBoard } from '../services/careerLeaderboard';
import { playIpodSound } from '../utils/ipodSounds';
import {
  VillaAudioDeck,
  type VillaAudioControllerProps,
  type VillaAudioDeviceMode,
} from './room/VillaAudioDeck';

const LookbookStudio = lazyWithRetry(() =>
  import('../dressup/components/LookbookStudio').then((m) => ({
    default: m.LookbookStudio,
  }))
);

const JobOutfitPicker = lazyWithRetry(() =>
  import('../dressup/components/career/JobOutfitPicker').then((m) => ({
    default: m.JobOutfitPicker,
  }))
);

const LookbookFigureThumb = lazyWithRetry(() =>
  import('../dressup/components/LookbookFigureThumb').then((m) => ({
    default: m.LookbookFigureThumb,
  }))
);

type BookDate = (dateKey: string, city?: string) => void;

export interface BiggsRoom3DModalProps {
  onClose: () => void;
  runtimeSync: RoomRuntimeSync;
  audio?: VillaAudioControllerProps;
  onTriggerHaptic?: (pattern?: number | number[]) => void;
  /** The Dress-Up Game, shown over the villa. `itemId` is the piece to start off wearing. */
  renderDressUp?: (game: {
    itemId: string | null;
    seq: number;
    isFullscreen: boolean;
    onFullscreenChange: (fullscreen: boolean) => void;
  }) => React.ReactNode;
  /** Book Me, shown over the villa: at one of its tabs, or just the Quick Booking form */
  renderBooking?: (start: {
    folderId?: BookMeGroupId;
    quick?: TourModalProps['quickBookingOnly'];
  }) => React.ReactNode;
  /** Part of the site shown over the villa, opened from something on the wall */
  renderPage?: (page: VillaPage, start: { item?: string; onClose: () => void; onBookDate: BookDate }) => React.ReactNode;
  /** One day's sticky note from the Live Calendar, on its own over the villa */
  renderDayNote?: (note: {
    dateKey: string;
    onClose: () => void;
    onDayChange: (dateKey: string) => void;
    onRequestDate: (dateKey: string) => void;
    onBookDate: BookDate;
  }) => React.ReactNode;
  /** Fills in Book Me before Biggs pulls it out for a date */
  onPrefillBooking?: BookDate;
  /** W Club Social, shown on Biggs's phone. `onSocialOpenChange` lets the app load its live data. */
  renderSocialApp?: () => React.ReactNode;
  onSocialOpenChange?: (open: boolean) => void;
  onOpenIpodWidget?: (mode: 'ipod' | 'radio') => void;
  onSyncAudioMode?: (mode: 'ipod' | 'radio') => void;
  onRoomAudioActiveChange?: (active: boolean) => void;
  isIpodWidgetExpanded?: boolean;
  memberHandle?: string;
  memberDisplayName?: string;
  profileWinsCount?: number;
}

const ACTIVITY_ITEMS: { id: BiggsActivityMode; label: string; shortLabel: string; floorHint?: string }[] = [
  { id: 'auto', label: 'Auto', shortLabel: 'Auto' },
  { id: 'window', label: 'Window', shortLabel: 'Window', floorHint: '2F' },
  { id: 'work', label: 'Work', shortLabel: 'Work', floorHint: '2F' },
  { id: 'lounge', label: 'Rest', shortLabel: 'Rest', floorHint: '2F' },
  { id: 'showroom', label: 'Showroom', shortLabel: '1F Shop', floorHint: '1F' },
  { id: 'walk', label: 'Roam', shortLabel: 'Roam' },
  { id: 'sleep', label: 'Sleep', shortLabel: 'Sleep', floorHint: '2F' },
];

const OUTFIT_ITEMS: { id: BiggsOutfitId; label: string; dot: string }[] = [
  { id: 'teal-tank', label: 'Teal Fit', dot: '#1ea99f' },
  { id: 'cream-denim', label: 'Cream Fit', dot: '#e9d8bc' },
  { id: 'biggs-717', label: '717 Set', dot: '#d92838' },
];

const TIME_ORDER: TimeOfDayMode[] = ['live', 'morning', 'afternoon', 'sunset', 'night'];
const TIME_LABELS: Record<TimeOfDayMode, string> = {
  live: 'Live',
  morning: 'Morning',
  afternoon: 'Day',
  sunset: 'Sunset',
  night: 'Night',
};

const WEATHER_ORDER: WeatherMode[] = ['clear', 'cloudy', 'rain'];
const WEATHER_LABELS: Record<WeatherMode, string> = {
  clear: 'Clear',
  cloudy: 'Cloudy',
  rain: 'Rain',
};

const CAMERA_ITEMS: { id: CameraPreset; label: string }[] = [
  { id: 'hero', label: 'Villa' },
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side' },
  { id: 'above', label: 'Above' },
  { id: 'cars', label: 'Cars' },
  { id: 'showroom', label: '1F Shop' },
  { id: 'rack', label: 'Clothes rack' },
  { id: 'lockers', label: 'Lockers' },
  { id: 'tv', label: 'Shop TV' },
  { id: 'upstairs', label: '2F Loft' },
  { id: 'studio', label: 'Studio desk' },
  { id: 'bedroom', label: 'Bedroom' },
  { id: 'bio', label: 'Bio wall' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'map', label: 'Tour map' },
  { id: 'photos', label: 'Museum' },
  { id: 'videos', label: 'Video wall' },
];

/** Each page keeps the look it has elsewhere on the site */
const PAGES: Record<VillaPage, { title: string; className: string }> = {
  bio: { title: 'Artist Bio', className: 'chrome-bio-modal text-[#F4F7FC]' },
  media: { title: 'Photo & Visuals', className: 'visuals-3d-modal text-[#181A2C]' },
  calendar: { title: 'Live Calendar', className: 'lg-calendar-modal text-[#11151E]' },
};

function formatSizeLabel(itemId: string, size: string): string {
  if (itemId === 'wcb-printful-bandana' && size === 'S') return 'S (pet)';
  return /^(DEFAULTTITLE|DEFAULT)$/i.test(size) ? 'One Size' : size;
}

function getShopThumbUrl(product: ShopProduct): string {
  return `/api/shop/image/${encodeURIComponent(product.itemId)}?index=0&w=360`;
}

function toShowroomMerchSpec(product: ShopProduct): ShowroomMerchSpec {
  const wardrobe = shopProductToWardrobeItem(product);
  const category =
    wardrobe.category === 'bottoms'
      ? 'bottoms'
      : wardrobe.category === 'headwear'
      ? 'headwear'
      : 'tops';
  const isLongSleeve = wardrobe.merchCategory === 'long-sleeve-shirts';
  const frontImageUrl = `/api/shop/image/${encodeURIComponent(product.itemId)}?index=0&w=720`;

  const imgs = product.images ?? [];
  let backImageUrl: string | undefined;
  if (imgs.length > 1) {
    const firstIsBack = /back/i.test(imgs[0]?.label ?? '');
    const alternate = firstIsBack
      ? imgs.find((im) => im.index !== 0 && /^front/i.test(im.label ?? '')) ?? imgs[1]
      : imgs.find((im) => im.index !== 0 && /back/i.test(im.label ?? '')) ?? imgs[1];
    if (alternate && typeof alternate.index === 'number') {
      backImageUrl = `/api/shop/image/${encodeURIComponent(product.itemId)}?index=${alternate.index}&w=720`;
    }
  }

  const firstAvail = product.variants.find((v) => v.available) ?? product.variants[0];
  const priceLabel = firstAvail ? formatShopPrice(firstAvail.price, firstAvail.currency) : undefined;

  return {
    itemId: product.itemId,
    title: product.title,
    category,
    isLongSleeve,
    frontImageUrl,
    backImageUrl,
    priceLabel,
  };
}

function isJerseyShopProduct(product: ShopProduct): boolean {
  const hay = `${product.title} ${product.productType ?? ''} ${product.itemId}`.toLowerCase();
  if (!/\bjerseys?\b/.test(hay)) return false;
  if (/\b(pants?|shorts?|boxers?|briefs?|beanies?|hats?|caps?|bandanas?|socks?)\b/.test(hay)) {
    return false;
  }
  return true;
}

function buildLockerJerseySpecs(shopProducts: ShopProduct[]): ShowroomMerchSpec[] {
  return shopProducts
    .filter(isJerseyShopProduct)
    .map(toShowroomMerchSpec)
    .slice(0, 5);
}

function SunIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}

function MoonIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}

function RainIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
      <path d="M8 19v2M12 17v4M16 19v2" />
    </svg>
  );
}

function FlipIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 3v18" />
      <path d="m8 7-5 5 5 5V7Z" />
      <path d="m16 7 5 5-5 5V7Z" />
    </svg>
  );
}

export function BiggsRoom3DModal({
  onClose,
  runtimeSync,
  audio,
  onTriggerHaptic,
  renderDressUp,
  renderBooking,
  renderPage,
  renderDayNote,
  onPrefillBooking,
  renderSocialApp,
  onSocialOpenChange,
  onOpenIpodWidget,
  onSyncAudioMode,
  onRoomAudioActiveChange,
  isIpodWidgetExpanded = false,
  memberHandle,
  memberDisplayName,
  profileWinsCount = 0,
}: BiggsRoom3DModalProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<VillaSceneController | null>(null);
  const overheadBadgeRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<VillaAudioControllerProps | undefined>(audio);
  audioRef.current = audio;
  const onOpenIpodWidgetRef = useRef<((mode: 'ipod' | 'radio') => void) | undefined>(onOpenIpodWidget);
  onOpenIpodWidgetRef.current = onOpenIpodWidget;
  const onSyncAudioModeRef = useRef<((mode: 'ipod' | 'radio') => void) | undefined>(onSyncAudioMode);
  onSyncAudioModeRef.current = onSyncAudioMode;
  const [activeAudioDevice, setActiveAudioDevice] = useState<VillaAudioDeviceMode | null>(null);

  useEffect(() => {
    onRoomAudioActiveChange?.(activeAudioDevice !== null);
    return () => {
      onRoomAudioActiveChange?.(false);
    };
  }, [activeAudioDevice, onRoomAudioActiveChange]);

  useEffect(() => {
    controllerRef.current?.setAudioWidgetOpen?.(isIpodWidgetExpanded);
  }, [isIpodWidgetExpanded]);

  // The Dress-Up Game opens right here at the mirror; the villa waits behind it
  const [dressUp, setDressUp] = useState<{ itemId: string | null; seq: number } | null>(null);
  const [dressUpFullscreen, setDressUpFullscreen] = useState(false);
  const isDressUpOpen = dressUp !== null;
  const openDressUp = (itemId: string | null) =>
    setDressUp((prev) => ({ itemId, seq: (prev?.seq ?? 0) + 1 }));
  const onOpenDressUpWithItem = renderDressUp ? (itemId: string) => openDressUp(itemId) : undefined;
  const closeDressUp = () => {
    onTriggerHaptic?.(8);
    setDressUpFullscreen(false);
    setDressUp(null);
    // Looks saved in the game are ready to wear to a job
    setSavedLooks(loadSavedClosetLooks());
  };
  const [booking, setBooking] = useState<{ folderId: BookMeGroupId } | null>(null);
  const openBooking = (folderId: BookMeGroupId) => {
    onTriggerHaptic?.(8);
    playIpodSound('select');
    setBooking({ folderId });
  };
  // Quick Booking keeps the villa in view: Biggs writes down each answer as it's typed
  const [quickBooking, setQuickBooking] = useState(false);
  const quickBookingSentRef = useRef(false);
  const startQuickBooking = () => {
    onTriggerHaptic?.(8);
    playIpodSound('select');
    quickBookingSentRef.current = false;
    controllerRef.current?.setWriting(true);
    setQuickBooking(true);
  };
  const quickBookingHandlers = useMemo<NonNullable<TourModalProps['quickBookingOnly']>>(
    () => ({
      onDraftChange: (draft) => {
        quickBookingSentRef.current = draft.sent;
        controllerRef.current?.setBookingNotes(
          [
            { label: 'What', text: draft.service },
            { label: 'When', text: draft.when },
            { label: 'Budget', text: draft.budget },
            { label: 'Where', text: draft.where },
            { label: 'Name', text: draft.name },
            ...(draft.notes ? [{ label: 'Notes', text: draft.notes }] : []),
          ],
          draft.sent
        );
      },
      onClose: () => {
        setQuickBooking(false);
        controllerRef.current?.setWriting(false);
        if (quickBookingSentRef.current) pushToast('Booking sent. Find it in Book Me.');
      },
    }),
    []
  );
  const closeBooking = () => {
    onTriggerHaptic?.(8);
    setBooking(null);
  };
  // WClubBiggs VIP Social opens inside Biggs's 3D Phone or his 2F Studio PC monitor
  const [socialDevice, setSocialDevice] = useState<VillaSocialDevice | null>(null);
  const [socialBooting, setSocialBooting] = useState(false);
  const socialOpen = socialDevice !== null;
  const onSocialOpenChangeRef = useRef(onSocialOpenChange);
  onSocialOpenChangeRef.current = onSocialOpenChange;
  const onOpenSocialApp = renderSocialApp
    ? () => {
        onTriggerHaptic?.(8);
        setBagDrawerOpen(false);
        setCareerTab(null);
        setLookbookOpen(false);
        setActiveAudioDevice(null);
        setSocialBooting(true);
        setSocialDevice('phone');
        onSocialOpenChangeRef.current?.(true);
        controllerRef.current?.takeOutPhone();
      }
    : undefined;
  const onOpenStudioPc = renderSocialApp
    ? () => {
        onTriggerHaptic?.(8);
        setCameraPreset('studio');
        controllerRef.current?.openStudioPc();
      }
    : undefined;
  const closeSocial = () => {
    onTriggerHaptic?.(8);
    const prevDevice = socialDevice;
    setSocialBooting(false);
    setSocialDevice(null);
    onSocialOpenChange?.(false);
    if (prevDevice === 'pc') {
      controllerRef.current?.closeStudioPc();
    } else {
      controllerRef.current?.putAwayPhone();
    }
  };
  const [page, setPage] = useState<{ id: VillaPage; item?: string } | null>(null);
  const closePage = () => {
    onTriggerHaptic?.(8);
    setPage(null);
  };
  /** The day whose sticky note is open, from the calendar on his wall */
  const [dayNote, setDayNote] = useState<string | null>(null);
  const closeDayNote = () => {
    onTriggerHaptic?.(8);
    setDayNote(null);
    controllerRef.current?.showScheduleDay(null);
  };
  /** Picking Book Me on a date: he pulls the folder out right there, with the date filled in */
  const bookDate: BookDate = (dateKey, city) => {
    onPrefillBooking?.(dateKey, city);
    setPage(null);
    setDayNote(null);
    controllerRef.current?.showScheduleDay(null);
    controllerRef.current?.showBookingFolder();
  };
  const isPanelOpen = isDressUpOpen || booking !== null || socialOpen || page !== null || dayNote !== null;
  // Keep the 3D Villa LIVE behind Biggs's in-hand Phone & 2F Studio PC so it feels like a real simulation!
  const pauseVillaScene = isDressUpOpen || booking !== null || page !== null;
  useEffect(() => {
    controllerRef.current?.setPaused(pauseVillaScene);
  }, [pauseVillaScene]);

  const shopProducts = useShopProducts();
  const shopProductsRef = useRef<ShopProduct[]>(shopProducts);
  shopProductsRef.current = shopProducts;
  const lockerJerseySpecs = useMemo(() => buildLockerJerseySpecs(shopProducts), [shopProducts]);
  const lockerJerseySpecsRef = useRef<ShowroomMerchSpec[]>(lockerJerseySpecs);
  lockerJerseySpecsRef.current = lockerJerseySpecs;

  const [activityMode, setActivityMode] = useState<BiggsActivityMode>('showroom');
  const [outfit, setOutfit] = useState<BiggsOutfitId>('teal-tank');
  const [timeMode, setTimeMode] = useState<TimeOfDayMode>('afternoon');
  const [weatherMode, setWeatherMode] = useState<WeatherMode>('clear');
  const [cutaway, setCutaway] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('showroom');
  const [anglesOpen, setAnglesOpen] = useState(false);
  /** Where on screen Biggs was tapped, while his ring of choices is open */
  const [biggsMenu, setBiggsMenu] = useState<{ x: number; y: number } | null>(null);
  /** Closed without choosing: the camera goes back to where it was */
  const dismissBiggsMenu = () => {
    setBiggsMenu(null);
    if (snapshot.povMode === 'third-person') controllerRef.current?.setCameraPreset(cameraPreset);
  };
  const promptRef = useRef<HTMLDivElement | null>(null);
  const lastPromptLabelRef = useRef<string | null>(null);
  const [promptLabel, setPromptLabel] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [webglRetrySeq, setWebglRetrySeq] = useState(0);
  const [showHint, setShowHint] = useState(true);
  const [drawerTab, setDrawerTab] = useState<'actions' | 'style' | 'camera'>('actions');

  // Contextual single-piece clothing interaction & on-demand Bag drawer state
  const [clothingHudActive, setClothingHudActive] = useState(false);
  const [bagDrawerOpen, setBagDrawerOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [bagItems, setBagItems] = useState<PersistedStorefrontBagItem[]>(() => readStorefrontBag());

  // Shared Career HUD + Sidequests + Top 100 state (synced live with Dress-Up)
  const [career, setCareer] = useState<CareerState>(() => loadCareer());
  const [careerNow, setCareerNow] = useState(() => Date.now());
  const [careerTab, setCareerTab] = useState<CareerTab | null>(null);
  const [careerNotice, setCareerNotice] = useState<string | null>(null);
  const [showtime, setShowtime] = useState<{ job: CareerJob; run: number; fit: JobFit } | null>(null);
  /** The job waiting on an outfit */
  const [jobToDress, setJobToDress] = useState<CareerJob | null>(null);
  /** The outfit from the last job, offered first for the next one */
  const [lastJobFit, setLastJobFit] = useState<JobFit | null>(null);
  const [virtualWallet, setVirtualWallet] = useState<VirtualWalletState>(() => loadVirtualWallet());

  // Interactive Storefront Lookbook Magazine drawer state (synced with Dress-Up closet & locker)
  const [lookbookOpen, setLookbookOpen] = useState(false);
  /** The magazine shows its front cover first; tapping it opens the pages. */
  const [lookbookOnCover, setLookbookOnCover] = useState(true);
  const [savedLooks, setSavedLooks] = useState<SavedCustomLook[]>(() => loadSavedClosetLooks());
  const [votedLookIds, setVotedLookIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem('webstepper_voted_looks_v1');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [lockerItemIds, setLockerItemIds] = useState<string[]>(() => loadLockerItemIds());

  const [snapshot, setSnapshot] = useState<RoomSceneStateSnapshot>({
    resolvedPose: 'showroom',
    floor: 'downstairs',
    isMoving: false,
    resolvedTimeSlot: 'afternoon',
    statusText: 'Shopping the 1F Glass Lockers',
    shoppingSpotLabel: '1F Glass Lockers',
    baggedCount: getStorefrontBagCount(),
    povMode: 'third-person',
    holdingItemId: null,
    holdingItemFlipped: false,
    tryingOnItemId: null,
  });

  // Live Career computed values
  const careerLive = useMemo(() => regenEnergy(career, careerNow), [career, careerNow]);
  const availableWs = useMemo(
    () => computeAvailableWs(virtualWallet, profileWinsCount),
    [virtualWallet, profileWinsCount]
  );
  const careerProgress = useMemo(() => levelFromXp(careerLive.xp), [careerLive.xp]);
  const careerTier = useMemo(() => tierForLevel(careerProgress.level), [careerProgress.level]);
  const careerXpPct = Math.min(
    100,
    Math.round((careerProgress.intoLevel / Math.max(1, careerProgress.needed)) * 100)
  );
  const careerMaxEnergy = useMemo(() => energyCap(careerLive), [careerLive]);
  const careerEnergyRatio = careerMaxEnergy > 0 ? careerLive.energy / careerMaxEnergy : 1;

  // Keep Career + Virtual Wallet + Saved Lookbook Closet/Locker synced across tabs/modals
  useEffect(() => {
    const syncCareer = () => setCareer(loadCareer());
    const syncWallet = () => setVirtualWallet(loadVirtualWallet());
    const syncCloset = () => setSavedLooks(loadSavedClosetLooks());
    const syncLocker = () => setLockerItemIds(loadLockerItemIds());

    window.addEventListener(CAREER_UPDATED_EVENT, syncCareer);
    window.addEventListener(CLOSET_LOOKS_UPDATED_EVENT, syncCloset);
    window.addEventListener(LOCKER_UPDATED_EVENT, syncLocker);
    const unsubWallet = subscribeVirtualWallet(syncWallet);
    return () => {
      window.removeEventListener(CAREER_UPDATED_EVENT, syncCareer);
      window.removeEventListener(CLOSET_LOOKS_UPDATED_EVENT, syncCloset);
      window.removeEventListener(LOCKER_UPDATED_EVENT, syncLocker);
      unsubWallet();
    };
  }, []);

  // Only tick the 1s energy countdown while energy is regenerating or the Career sheet is open
  const needsCareerTick = careerLive.energy < careerMaxEnergy || Boolean(careerTab);
  useEffect(() => {
    if (!needsCareerTick) return;
    const tick = () => {
      if (!document.hidden) setCareerNow(Date.now());
    };
    const timer = window.setInterval(tick, 1000);
    const onVisibility = () => {
      if (!document.hidden) setCareerNow(Date.now());
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [needsCareerTick]);

  // Sync career energy ratio into Biggs's 3D hovering emerald crystal (Plumbob)
  useEffect(() => {
    controllerRef.current?.setCareerEnergyRatio?.(careerEnergyRatio);
  }, [careerEnergyRatio]);

  // Publish career progress to Top 100 when signed in with a social handle
  const lastBoardKeyRef = useRef('');
  useEffect(() => {
    const handle = memberHandle?.trim();
    if (!handle || career.jobsDone === 0) return;
    const key = `${handle}|${career.fans}|${career.xp}|${career.money}|${career.jobsDone}`;
    if (key === lastBoardKeyRef.current) return;
    const t = window.setTimeout(() => {
      void publishCareerToBoard(
        { handle, displayName: memberDisplayName?.trim() || runtimeSync.userDisplayName || handle },
        { fans: career.fans, xp: career.xp, money: career.money, jobsDone: career.jobsDone }
      ).then((ok) => {
        if (ok) lastBoardKeyRef.current = key;
      });
    }, 3500);
    return () => window.clearTimeout(t);
  }, [career.fans, career.xp, career.money, career.jobsDone, memberHandle, memberDisplayName, runtimeSync.userDisplayName]);

  const commitCareer = useCallback((next: CareerState) => {
    setCareer(next);
    setCareerNow(Date.now());
    saveCareer(next);
  }, []);

  const roomFitScore = lastJobFit
    ? lastJobFit.score
    : snapshot.tryingOnItemId ? 92 : outfit === 'biggs-717' ? 88 : 84;
  const roomFitGrade = lastJobFit ? lastJobFit.grade : roomFitScore >= 90 ? 'S' : 'A';
  const roomWearingOfficialMerch = lastJobFit
    ? lastJobFit.merch
    : Boolean(snapshot.tryingOnItemId || outfit === 'biggs-717');
  const roomFitKey = lastJobFit ? lastJobFit.key : `villa:${outfit}:${snapshot.tryingOnItemId ?? 'base'}`;

  const handleCareerJob = useCallback(
    (job: CareerJob, poseHits: number, fit: JobFit): JobResult | null => {
      const res = doJob(
        careerLive,
        job,
        fit.score,
        fit.merch,
        fit.key,
        ['A', 'S', 'S+'].includes(fit.grade),
        Date.now(),
        poseHits
      );
      if (!res) {
        setCareerNotice('Not enough energy for that job yet.');
        return null;
      }
      commitCareer(res.state);
      if (res.payout.ws > 0) setVirtualWallet(addBonusWsToVirtualWallet(res.payout.ws));
      onTriggerHaptic?.(12);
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
      const msg = res.newTier
        ? `You made the ${res.newTier.name}! Level ${level}.`
        : res.leveledUp
        ? `Level up! You're Level ${level}.`
        : `${job.title}: +${formatMoney(res.payout.pay)}, +${formatFans(res.payout.fans)} followers, +${res.payout.xp} XP`;
      setCareerNotice(msg);
      return res;
    },
    [careerLive, commitCareer, onTriggerHaptic]
  );

  const handleCareerRefill = useCallback(() => {
    if (availableWs < ENERGY_REFILL_COST_WS) {
      setCareerNotice(`You need ${ENERGY_REFILL_COST_WS} W's to refill energy.`);
      return;
    }
    const nextWallet = { ...virtualWallet, spentWs: virtualWallet.spentWs + ENERGY_REFILL_COST_WS };
    saveVirtualWallet(nextWallet);
    setVirtualWallet(nextWallet);
    commitCareer(refillEnergy(careerLive));
    onTriggerHaptic?.(8);
    setCareerNotice('Energy refilled.');
  }, [availableWs, virtualWallet, careerLive, commitCareer, onTriggerHaptic]);

  const handleClaimCareerQuest = useCallback(
    (questId: string) => {
      const quest = CAREER_QUESTS.find((q) => q.id === questId);
      const res = claimQuest(careerLive, questId);
      if (!res) return;
      commitCareer(res.state);
      if (res.ws > 0) setVirtualWallet(addBonusWsToVirtualWallet(res.ws));
      onTriggerHaptic?.(10);
      const levelAfter = levelFromXp(res.state.xp).level;
      if (quest) {
        recordCareerQuestActivity({ quest, levelAfter, leveledUp: res.leveledUp });
      }
      setCareerNotice(res.leveledUp ? `Quest done. Level ${levelAfter}!` : 'Quest reward claimed.');
    },
    [careerLive, commitCareer, onTriggerHaptic]
  );

  const handleBuyUpgrade = useCallback(
    (id: UpgradeId) => {
      const res = buyUpgrade(careerLive, id);
      if (!res) {
        setCareerNotice('Not enough cash for that yet.');
        return;
      }
      commitCareer(res.state);
      onTriggerHaptic?.(10);
      setCareerNotice(`${res.bought.name} unlocked: ${res.line.bonusText(res.bought.bonus)}.`);
    },
    [careerLive, commitCareer, onTriggerHaptic]
  );

  const handleClaimFameDrop = useCallback(
    (id: LadderTierId) => {
      const res = claimFameDrop(careerLive, id);
      if (!res) return;
      const items = res.itemIds.map(getItemById).filter((x): x is WardrobeItem => Boolean(x));
      const { wallet, refundedWs } = grantItemsToVirtualWallet(items);
      setVirtualWallet(wallet);
      commitCareer(res.state);
      onTriggerHaptic?.(12);
      setCareerNotice(
        `${res.name} unlocked!${refundedWs > 0 ? ` +${refundedWs} W's refunded.` : ''}`
      );
    },
    [careerLive, commitCareer, onTriggerHaptic]
  );

  // Lookbook Magazine persistence helpers
  const persistLockerIds = useCallback((next: string[]) => {
    setLockerItemIds(next);
    try {
      window.localStorage.setItem(LOCKER_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(LOCKER_UPDATED_EVENT));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const persistSavedLooks = useCallback((next: SavedCustomLook[]) => {
    setSavedLooks(next);
    try {
      window.localStorage.setItem('webstepper_saved_looks_v1', JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(CLOSET_LOOKS_UPDATED_EVENT));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleToggleLookbookVote = useCallback((entryId: string) => {
    setVotedLookIds((prev) => {
      const next = prev.includes(entryId) ? prev.filter((id) => id !== entryId) : [...prev, entryId];
      try {
        window.localStorage.setItem('webstepper_voted_looks_v1', JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const bagCount = useMemo(() => getStorefrontBagCount(bagItems), [bagItems]);

  const selectedProduct = useMemo<ShopProduct | null>(() => {
    if (shopProducts.length === 0) return null;
    if (selectedProductId) {
      const match = shopProducts.find((p) => p.itemId === selectedProductId);
      if (match) return match;
    }
    return shopProducts[0] ?? null;
  }, [shopProducts, selectedProductId]);

  const selectedSpec = useMemo<ShowroomMerchSpec | null>(() => {
    return selectedProduct ? toShowroomMerchSpec(selectedProduct) : null;
  }, [selectedProduct]);

  const selectedSizes = useMemo(() => {
    if (!selectedProduct) return [];
    const seen = new Set<string>();
    const list: { size: string; available: boolean; price: number; currency: string }[] = [];
    for (const v of selectedProduct.variants) {
      if (seen.has(v.size)) continue;
      seen.add(v.size);
      list.push({
        size: v.size,
        available: v.available,
        price: v.price,
        currency: v.currency,
      });
    }
    return list;
  }, [selectedProduct]);

  const activeVariant = useMemo(() => {
    if (!selectedProduct) return undefined;
    return (
      findShopVariant(shopProducts, selectedProduct.itemId, selectedSize) ??
      selectedProduct.variants.find((v) => v.available) ??
      selectedProduct.variants[0]
    );
  }, [shopProducts, selectedProduct, selectedSize]);

  // Keep selectedSize valid whenever selectedProduct changes
  useEffect(() => {
    if (!selectedProduct) {
      setSelectedSize('');
      return;
    }
    const hasCurrent = selectedProduct.variants.some((v) => v.size === selectedSize && v.available);
    if (!hasCurrent) {
      const firstAvail = selectedProduct.variants.find((v) => v.available) ?? selectedProduct.variants[0];
      setSelectedSize(firstAvail?.size ?? 'One Size');
    }
  }, [selectedProduct, selectedSize]);

  // Keep bagItems synced with the global top-nav Storefront Bag
  useEffect(() => {
    const syncBag = () => {
      const next = readStorefrontBag();
      setBagItems(next);
      controllerRef.current?.setShoppingBagState(getStorefrontBagCount(next), false);
    };
    window.addEventListener(STOREFRONT_BAG_UPDATED_EVENT, syncBag);
    window.addEventListener('storage', syncBag);
    return () => {
      window.removeEventListener(STOREFRONT_BAG_UPDATED_EVENT, syncBag);
      window.removeEventListener('storage', syncBag);
    };
  }, []);

  // Auto-fade subtle control hint
  useEffect(() => {
    const t = window.setTimeout(() => setShowHint(false), 6500);
    return () => window.clearTimeout(t);
  }, []);

  // Toast timer
  const toastTimerRef = useRef<number | null>(null);
  const pushToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  };

  // Initialize Three.js Orthographic Villa Scene
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    setWebglUnavailable(false);
    let ctrl: VillaSceneController;
    try {
      ctrl = createVillaScene({
      container,
      initialOutfit: outfit,
      initialActivity: activityMode,
      initialTime: timeMode,
      initialWeather: weatherMode,
      initialCutaway: cutaway,
      initialBagCount: getStorefrontBagCount(),
      runtimeSync,
      onStateChange: (next) => setSnapshot(next),
      onToast: (msg) => pushToast(msg),
      onOpenShowroomShop: (_spotLabel, lockerBayIndex, merchItemId) => {
        setActivityMode('showroom');
        setCameraPreset('showroom');
        setBagDrawerOpen(false);
        setLookbookOpen(false);
        setCareerTab(null);
        setActiveAudioDevice(null);
        const list = shopProductsRef.current;
        const matchedIdx = merchItemId
          ? list.findIndex((p) => p.itemId === merchItemId)
          : -1;
        if (list.length > 0) {
          const jerseyList = list.filter(isJerseyShopProduct);
          const fallbackJersey =
            typeof lockerBayIndex === 'number' && jerseyList.length > 0
              ? jerseyList[lockerBayIndex % jerseyList.length]
              : null;
          const idx =
            matchedIdx >= 0
              ? matchedIdx
              : fallbackJersey
              ? list.findIndex((p) => p.itemId === fallbackJersey.itemId)
              : typeof lockerBayIndex === 'number'
              ? lockerBayIndex % list.length
              : 0;
          const picked = list[idx];
          if (picked) {
            setSelectedProductId(picked.itemId);
            const firstAvail = picked.variants.find((v) => v.available) ?? picked.variants[0];
            setSelectedSize(firstAvail?.size ?? 'One Size');
            setClothingHudActive(true);
            controllerRef.current?.holdUpShowroomItem(toShowroomMerchSpec(picked), idx);
          }
        }
      },
      onOpenLookbook: () => {
        setBagDrawerOpen(false);
        setCareerTab(null);
        setActiveAudioDevice(null);
        setLookbookOnCover(true);
        controllerRef.current?.setAudioInteraction?.(null);
        setLookbookOpen(true);
      },
      onOpenPage: (id, item) => {
        onTriggerHaptic?.(10);
        setBagDrawerOpen(false);
        setCareerTab(null);
        setLookbookOpen(false);
        setActiveAudioDevice(null);
        setPage({ id, item });
      },
      onOpenDay: (dateKey) => {
        onTriggerHaptic?.(8);
        playIpodSound('select');
        setBagDrawerOpen(false);
        setCareerTab(null);
        controllerRef.current?.showScheduleDay(dateKey);
        setDayNote(dateKey);
      },
      onPageTurn: () => {
        onTriggerHaptic?.(6);
        playIpodSound('click');
      },
      onOpenLink: (href) => {
        onTriggerHaptic?.(10);
        window.open(href, '_blank', 'noopener,noreferrer');
      },
      onMirrorReached: (heldItemId) => {
        onTriggerHaptic?.(10);
        setBagDrawerOpen(false);
        setCareerTab(null);
        setLookbookOpen(false);
        setActiveAudioDevice(null);
        openDressUp(heldItemId);
      },
      onBiggsTapped: (at) => {
        onTriggerHaptic?.(10);
        setAnglesOpen(false);
        setBiggsMenu(at);
      },
      onPromptUpdate: (prompt) => {
        const el = promptRef.current;
        if (el && prompt) el.style.transform = `translate3d(${prompt.x.toFixed(1)}px, ${prompt.y.toFixed(1)}px, 0)`;
        const nextLabel = prompt?.label ?? null;
        if (nextLabel !== lastPromptLabelRef.current) {
          lastPromptLabelRef.current = nextLabel;
          setPromptLabel(nextLabel);
        }
      },
      onPhoneReady: () => {
        playIpodSound('select', { enabled: true });
        setBagDrawerOpen(false);
        setCareerTab(null);
        setLookbookOpen(false);
        setActiveAudioDevice(null);
        onSocialOpenChangeRef.current?.(true);
        setSocialDevice('phone');
        setSocialBooting(false);
      },
      onPcReady: () => {
        playIpodSound('select', { enabled: true });
        setBagDrawerOpen(false);
        setCareerTab(null);
        setLookbookOpen(false);
        setActiveAudioDevice(null);
        onSocialOpenChangeRef.current?.(true);
        setSocialDevice('pc');
        setSocialBooting(false);
      },
      onOpenAudioDevice: (device) => {
        onTriggerHaptic?.(10);
        playIpodSound(device === 'radio' ? 'radioPowerUp' : 'select', { enabled: true });
        setBagDrawerOpen(false);
        setCareerTab(null);
        setLookbookOpen(false);
        setClothingHudActive(false);
        setActiveAudioDevice(device);
        // Sync widget mode quietly & keep the full widget collapsed so Biggs interacting with the 3D iPod/Radio stays completely unobstructed
        onSyncAudioModeRef.current?.(device);
        const liveAudio = audioRef.current;
        if (liveAudio && !liveAudio.isPlaying) {
          liveAudio.onTogglePlay();
        }
        pushToast(
          device === 'radio'
            ? 'Biggs is tuning WCLUB 717 FM Radio'
            : 'Biggs picked up his Classic iPod · Use controls below'
        );
      },
      onPlayerOverheadUpdate: (anchor: PlayerOverheadScreenAnchor) => {
        const el = overheadBadgeRef.current;
        if (!el) return;
        if (!anchor.visible) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }
        el.style.transform = `translate3d(${anchor.x.toFixed(1)}px, ${anchor.y.toFixed(1)}px, 0)`;
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
      },
    });
    } catch {
      setWebglUnavailable(true);
      return;
    }
    controllerRef.current = ctrl;
    ctrl.setCareerEnergyRatio?.(careerEnergyRatio);

    // Populate the 3D Glass Jewelry-Case Lockers strictly with live Shopify jersey cutouts
    if (typeof ctrl.setShowroomCatalog === 'function') {
      ctrl.setShowroomCatalog(lockerJerseySpecsRef.current);
    }
    void fetchSocialMetrics().then((metrics) => {
      if (metrics && controllerRef.current === ctrl) ctrl.setSocialStats(metrics);
    });
    void fetchWallVideos(COVER_COUNT).then((videos) => {
      if (videos.length > 0 && controllerRef.current === ctrl) ctrl.setWallVideos(videos);
    });

    const stopSchedule = watchLiveSchedule((schedule) => {
      if (controllerRef.current === ctrl) ctrl.setSchedule(schedule);
    });

    return () => {
      stopSchedule();
      ctrl.dispose();
      controllerRef.current = null;
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
    // Mount once (or on explicit retry); subsequent updates flow via controller methods below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglRetrySeq]);

  // Populate 3D Glass Jewelry-Case Locker bays whenever live Shopify jersey catalog updates
  useEffect(() => {
    controllerRef.current?.setShowroomCatalog?.(lockerJerseySpecs);
  }, [lockerJerseySpecs]);

  // Sync live site runtime status into the 3D scene
  useEffect(() => {
    controllerRef.current?.setRuntimeSync(runtimeSync);
  }, [runtimeSync]);

  // Forward website ClassicIpodPlayer button clicks into Biggs's 3D human hand & radio knob animations
  useEffect(() => {
    const onGesture = (event: Event) => {
      const detail = (event as CustomEvent<'scroll' | 'press' | 'tune'>).detail;
      if (detail === 'scroll' || detail === 'press' || detail === 'tune') {
        controllerRef.current?.triggerAudioGesture?.(detail);
      }
    };
    window.addEventListener('wclub-room-audio-gesture', onGesture);
    return () => window.removeEventListener('wclub-room-audio-gesture', onGesture);
  }, []);

  // Keep clothing HUD strictly tied to active clothing interaction
  const isClothingHudVisible =
    clothingHudActive &&
    !bagDrawerOpen &&
    Boolean(selectedProduct && selectedSpec) &&
    Boolean(snapshot.holdingItemId);

  const handleOpenShowroomShop = (tab: 'browse' | 'bag' = 'browse') => {
    onTriggerHaptic?.(8);
    setActivityMode('showroom');
    setCameraPreset('showroom');
    if (tab === 'bag') {
      setBagDrawerOpen((prev) => !prev);
      return;
    }
    setBagDrawerOpen(false);
    if (shopProducts.length > 0) {
      const target = selectedProduct ?? shopProducts[0];
      const idx = Math.max(0, shopProducts.findIndex((p) => p.itemId === target.itemId));
      setSelectedProductId(target.itemId);
      setClothingHudActive(true);
      controllerRef.current?.holdUpShowroomItem(toShowroomMerchSpec(target), idx);
    } else {
      controllerRef.current?.enterShowroomShop(0);
    }
  };

  const handleSelectActivity = (mode: BiggsActivityMode) => {
    onTriggerHaptic?.(8);
    setActivityMode(mode);
    setBagDrawerOpen(false);
    if (mode === 'showroom') {
      setCameraPreset('showroom');
      controllerRef.current?.enterShowroomShop(0);
      return;
    }
    setClothingHudActive(false);
    controllerRef.current?.setActivityMode(mode);
    if (mode === 'window' || mode === 'work' || mode === 'lounge' || mode === 'sleep') {
      setCameraPreset('upstairs');
      controllerRef.current?.setCameraPreset('upstairs');
    }
  };

  const handleSelectOutfit = (id: BiggsOutfitId) => {
    onTriggerHaptic?.(8);
    setOutfit(id);
    controllerRef.current?.setOutfit(id);
    const label = OUTFIT_ITEMS.find((o) => o.id === id)?.label ?? id;
    pushToast(`Switched outfit to ${label}`);
  };

  const handleCycleTime = () => {
    onTriggerHaptic?.(6);
    const next = TIME_ORDER[(TIME_ORDER.indexOf(timeMode) + 1) % TIME_ORDER.length];
    setTimeMode(next);
    controllerRef.current?.setTimeOfDay(next);
  };

  const handleCycleWeather = () => {
    onTriggerHaptic?.(6);
    const next = WEATHER_ORDER[(WEATHER_ORDER.indexOf(weatherMode) + 1) % WEATHER_ORDER.length];
    setWeatherMode(next);
    controllerRef.current?.setWeather(next);
  };

  const handleToggleCutaway = () => {
    onTriggerHaptic?.(8);
    const next = !cutaway;
    setCutaway(next);
    controllerRef.current?.setCutaway(next);
    pushToast(next ? 'Roof Cutaway On · Open Interior View' : 'Full Architectural Glass Villa');
  };

  const handleCameraPreset = (preset: CameraPreset) => {
    onTriggerHaptic?.(6);
    setCameraPreset(preset);
    controllerRef.current?.setCameraPreset(preset);
  };

  const handleFloorToggle = () => {
    onTriggerHaptic?.(8);
    const targetFloor = snapshot.floor === 'downstairs' ? 'upstairs' : 'downstairs';
    setBagDrawerOpen(false);
    if (targetFloor === 'downstairs') {
      setActivityMode('showroom');
      setCameraPreset('showroom');
      controllerRef.current?.enterShowroomShop(0);
      pushToast('1F Glass-Locker Showroom · Tap any locker or rack to inspect a piece');
    } else {
      setClothingHudActive(false);
      setActivityMode('window');
      setCameraPreset('upstairs');
      controllerRef.current?.goToFloor('upstairs');
      controllerRef.current?.setCameraPreset('upstairs');
    }
  };

  const handleCycleSinglePiece = (delta: -1 | 1) => {
    if (shopProducts.length === 0) return;
    onTriggerHaptic?.(6);
    const currIdx = selectedProduct
      ? Math.max(0, shopProducts.findIndex((p) => p.itemId === selectedProduct.itemId))
      : 0;
    const nextIdx = (currIdx + delta + shopProducts.length) % shopProducts.length;
    const nextProduct = shopProducts[nextIdx];
    setSelectedProductId(nextProduct.itemId);
    const firstAvail = nextProduct.variants.find((v) => v.available) ?? nextProduct.variants[0];
    setSelectedSize(firstAvail?.size ?? 'One Size');
    setActivityMode('showroom');
    setCameraPreset('showroom');
    setClothingHudActive(true);
    controllerRef.current?.holdUpShowroomItem(toShowroomMerchSpec(nextProduct), nextIdx);
  };

  const handleSetPovMode = (mode: ShowroomPovMode) => {
    onTriggerHaptic?.(8);
    if (mode === 'first-person' || mode === 'second-person') {
      controllerRef.current?.setPovMode(mode);
      pushToast(
        mode === 'first-person'
          ? '1st-Person 360° POV · Drag to look 360° · WASD to walk'
          : '2nd-Person 360° POV · Drag to orbit 360° around Biggs'
      );
    } else {
      controllerRef.current?.setPovMode('third-person');
      pushToast('3rd-Person 360° Villa View');
    }
  };

  /** Trying on happens in the Dress-Up Game, wearing the piece Biggs is holding. */
  const handleTryOnSelected = () => {
    if (!selectedProduct || !onOpenDressUpWithItem) return;
    onTriggerHaptic?.(10);
    onOpenDressUpWithItem(selectedProduct.itemId);
  };

  const handlePutDownAndRoam = () => {
    onTriggerHaptic?.(8);
    setClothingHudActive(false);
    setBagDrawerOpen(false);
    setActivityMode('showroom');
    controllerRef.current?.putDownShowroomItem();
    pushToast(
      snapshot.holdingItemId
        ? 'Put piece down · Free roaming'
        : 'Free roaming 1F Showroom'
    );
  };

  const handleToggleFlip = () => {
    onTriggerHaptic?.(6);
    controllerRef.current?.toggleHeldItemFlip();
  };

  const handleAddSelectedToBag = () => {
    if (!selectedProduct || !activeVariant || !activeVariant.available) return;
    onTriggerHaptic?.(12);
    const wardrobeItem = shopProductToWardrobeItem(selectedProduct);
    const nextBag = addWardrobeItemToStorefrontBag(wardrobeItem, activeVariant.size, 1);
    setBagItems(nextBag);
    const totalCount = getStorefrontBagCount(nextBag);
    controllerRef.current?.setShoppingBagState(totalCount, true);
    setJustAddedId(selectedProduct.itemId);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === selectedProduct.itemId ? null : curr));
    }, 1300);
    pushToast(`Bagged ${selectedProduct.title} (${formatSizeLabel(selectedProduct.itemId, activeVariant.size)})`);
  };

  // Game-style keyboard shortcuts (1/2/3 POV, E Try On, F Flip, Q Put Down & Roam, ←/→ Cycle Piece, Esc Close)
  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyHandlerRef.current = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
      return;
    }
    if (quickBooking) return; // the form handles its own keys
    if (isPanelOpen) {
      // The page on top has its own shortcuts; Escape steps back into the villa
      // An enlarged photo closes itself first
      if (document.querySelector('[data-villa-submodal="true"]')) return;
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault();
        if (dayNote) closeDayNote();
        else if (page) closePage();
        else if (socialOpen) closeSocial();
        else if (booking) closeBooking();
        else closeDressUp();
      }
      return;
    }
    if (e.key === 'Escape') {
      if (anglesOpen) {
        e.preventDefault();
        setAnglesOpen(false);
        return;
      }
      if (activeAudioDevice) {
        setActiveAudioDevice(null);
        controllerRef.current?.setAudioInteraction?.(null);
        return;
      }
      if (snapshot.holdingBookingFolder) {
        e.preventDefault();
        controllerRef.current?.putAwayBookingFolder();
        return;
      }
      if (bagDrawerOpen) {
        setBagDrawerOpen(false);
        return;
      }
      if (isClothingHudVisible) {
        handlePutDownAndRoam();
        return;
      }
      onClose();
      return;
    }
    if (e.key === '1') {
      handleSetPovMode('first-person');
      return;
    }
    if (e.key === '2') {
      handleSetPovMode('second-person');
      return;
    }
    if (e.key === '3') {
      handleSetPovMode('third-person');
      return;
    }
    if (promptLabel && e.key.toLowerCase() === 'e') {
      controllerRef.current?.usePrompt();
      return;
    }
    if (!isClothingHudVisible || !selectedProduct || !selectedSpec) return;
    const lower = e.key.toLowerCase();
    if (lower === 'e') {
      handleTryOnSelected();
    } else if (lower === 'f' && selectedSpec.backImageUrl && snapshot.holdingItemId === selectedProduct.itemId) {
      handleToggleFlip();
    } else if (lower === 'q') {
      handlePutDownAndRoam();
    } else if (lower === 'b') {
      handleAddSelectedToBag();
    } else if (e.key === 'ArrowLeft') {
      handleCycleSinglePiece(-1);
    } else if (e.key === 'ArrowRight') {
      handleCycleSinglePiece(1);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyHandlerRef.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const checkoutLines = useMemo<ShopLine[]>(() => {
    return bagItems
      .filter((entry) => Boolean(findShopVariant(shopProducts, entry.itemId, entry.size)))
      .map((entry) => ({
        itemId: entry.itemId,
        size: entry.size,
        qty: entry.qty,
      }));
  }, [bagItems, shopProducts]);

  const biggsChoices: BiggsMenuChoice[] = [
    ...(onOpenSocialApp
      ? [{ id: 'phone', label: 'iPhone VIP', icon: Smartphone, onPick: onOpenSocialApp }]
      : []),
    ...(onOpenStudioPc
      ? [{ id: 'pc', label: 'Studio PC', icon: Monitor, onPick: onOpenStudioPc }]
      : []),
    ...(renderBooking
      ? [
          {
            id: 'booking',
            label: 'Book Me',
            icon: BookOpen,
            onPick: () => controllerRef.current?.showBookingFolder(),
          },
        ]
      : []),
    {
      id: 'job',
      label: 'Do a job',
      icon: Zap,
      onPick: () => {
        setBagDrawerOpen(false);
        setLookbookOpen(false);
        setCareerNotice(null);
        setCareerTab('jobs');
      },
    },
    {
      id: 'floor',
      label: snapshot.floor === 'upstairs' ? 'Go downstairs' : 'Go upstairs',
      icon: ArrowDown,
      onPick: handleFloorToggle,
    },
    {
      id: 'museum',
      label: 'Museum',
      icon: ImageIcon,
      onPick: () => {
        setClothingHudActive(false);
        setActivityMode('window');
        setCameraPreset('photos');
        controllerRef.current?.goToMuseum();
      },
    },
    ...(renderDayNote
      ? [
          {
            id: 'calendar',
            label: 'Calendar',
            icon: CalendarDays,
            onPick: () => {
              setClothingHudActive(false);
              setActivityMode('window');
              setCameraPreset('calendar');
              controllerRef.current?.goToSchedule('calendar');
            },
          },
        ]
      : []),
    { id: 'music', label: 'Play music', icon: Music, onPick: () => controllerRef.current?.playMusic() },
    ...(renderDressUp
      ? [{ id: 'dress', label: 'Dress up', icon: Shirt, onPick: () => controllerRef.current?.goToMirror() }]
      : []),
  ];

  const isDarkSky = snapshot.resolvedTimeSlot === 'night' || snapshot.resolvedTimeSlot === 'sunset';
  const glassSurface = isDarkSky
    ? 'bg-slate-950/90 text-white border-white/15'
    : 'bg-white/92 text-slate-900 border-slate-900/12';
  const panelSurface = isDarkSky
    ? 'bg-slate-950/95 text-white border-white/15'
    : 'bg-white/96 text-slate-900 border-slate-900/14';
  const subText = isDarkSky ? 'text-white/65' : 'text-slate-500';
  const pillIdle = isDarkSky
    ? 'text-white/75 hover:bg-white/12 hover:text-white'
    : 'text-slate-600 hover:bg-slate-900/8 hover:text-slate-950';
  const pillActive = isDarkSky
    ? 'bg-white text-slate-950 shadow-sm'
    : 'bg-slate-900 text-white shadow-sm';

  const statusDotColor =
    snapshot.resolvedPose === 'sleep'
      ? 'bg-indigo-400'
      : snapshot.floor === 'stairs' || snapshot.isMoving
      ? 'bg-sky-400'
      : snapshot.resolvedPose === 'showroom'
      ? 'bg-teal-400'
      : runtimeSync.isPlayingMusic || snapshot.resolvedPose === 'work'
      ? 'bg-emerald-400'
      : 'bg-amber-400';

  return (
    <div
      className="relative w-full h-[100dvh] overflow-hidden select-none"
      style={{ fontFamily: 'var(--font-sans, system-ui, -apple-system, sans-serif)' }}
    >
      {/* Full-bleed Interactive Three.js Orthographic Canvas */}
      <div
        ref={mountRef}
        className="w-full h-full touch-none cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D Biggs Architectural Villa"
      />

      {webglUnavailable && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/92 px-6 text-center text-white">
          <div className="max-w-sm rounded-2xl border border-white/15 bg-slate-900 p-6 shadow-2xl space-y-3">
            <h2 className="text-base font-extrabold tracking-tight">3D Graphics Paused</h2>
            <p className="text-xs text-white/70 leading-relaxed">
              Your browser temporarily paused WebGL graphics for this tab. Retry below or refresh to restore Biggs&apos;s 3D House.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setWebglRetrySeq((n) => n + 1)}
                className="px-4 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer transition-colors"
              >
                Retry 3D View
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer transition-colors"
              >
                Refresh Page
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FLOATING WORLD-ANCHORED SIMS-STYLE OVERHEAD BADGE ABOVE 3D BIGGS */}
      <div
        ref={overheadBadgeRef}
        style={{ opacity: 0, pointerEvents: 'none', willChange: 'transform, opacity' }}
        className="fixed top-0 left-0 z-20 transition-opacity duration-150"
      >
        <button
          type="button"
          onClick={() => controllerRef.current?.openChoices()}
          title="What should Biggs do?"
          className={`-translate-x-1/2 -translate-y-full flex flex-col items-center gap-0.5 px-2 py-0.5 rounded-full border shadow-[0_6px_18px_rgba(0,0,0,0.18)] active:scale-95 transition-transform cursor-pointer ${
            isDarkSky
              ? 'bg-slate-950/85 text-white border-emerald-400/35 hover:bg-slate-900/95'
              : 'bg-white/88 text-slate-900 border-emerald-600/25 hover:bg-white'
          }`}
        >
          <div className="flex items-center gap-1.5 text-[10px] font-bold leading-none whitespace-nowrap tabular-nums">
            <span
              aria-hidden="true"
              className={`w-1.5 h-1.5 rotate-45 shrink-0 ${
                careerEnergyRatio >= 0.5
                  ? 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.85)]'
                  : careerEnergyRatio > 0
                  ? 'bg-amber-400'
                  : 'bg-orange-500'
              }`}
            />
            <span>
              {careerTier.id}-List · Lv{careerProgress.level}
            </span>
            <span
              className={`inline-flex items-center gap-0.5 ${
                careerLive.energy === 0
                  ? 'text-orange-500'
                  : isDarkSky
                  ? 'text-emerald-300'
                  : 'text-emerald-700'
              }`}
            >
              <Zap className="w-2.5 h-2.5 fill-current" />
              {careerLive.energy}/{careerMaxEnergy}
            </span>
          </div>
          <span
            aria-hidden="true"
            className={`w-full h-[2px] rounded-full overflow-hidden ${
              isDarkSky ? 'bg-white/15' : 'bg-slate-900/10'
            }`}
          >
            <span
              className="block h-full rounded-full bg-emerald-500 transition-[width] duration-500"
              style={{ width: `${Math.max(8, careerXpPct)}%` }}
            />
          </span>
        </button>
      </div>

      {/* 1ST-PERSON PRECISION FOCUS RETICLE — Subtle dot that highlights interactive props in view */}
      {snapshot.povMode === 'first-person' && !bagDrawerOpen && !lookbookOpen && !careerTab && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-[14] flex flex-col items-center gap-2"
        >
          <span
            className={`rounded-full transition-all duration-150 ${
              snapshot.focusedPropLabel
                ? 'w-3.5 h-3.5 border-2 border-emerald-400 bg-emerald-400/25 shadow-[0_0_12px_rgba(16,185,129,0.7)] scale-110'
                : 'w-1.5 h-1.5 bg-white/75 shadow-[0_0_6px_rgba(0,0,0,0.65)]'
            }`}
          />
          {snapshot.focusedPropLabel && (
            <span className="px-2.5 py-0.5 rounded-full bg-slate-950/80 border border-white/15 text-white text-[10px] font-bold tracking-wide whitespace-nowrap shadow-[0_4px_14px_rgba(0,0,0,0.45)]">
              {snapshot.focusedPropLabel}
            </span>
          )}
        </div>
      )}

      {/* WHAT HE CAN DO WHERE HE'S STANDING — sits right on the thing itself */}
      <div
        ref={promptRef}
        className="fixed top-0 left-0 z-20 pointer-events-none"
        style={{ willChange: 'transform', visibility: promptLabel && !biggsMenu && !isPanelOpen ? 'visible' : 'hidden' }}
      >
        <button
          type="button"
          onClick={() => {
            onTriggerHaptic?.(8);
            controllerRef.current?.usePrompt();
          }}
          className="pointer-events-auto -translate-x-1/2 translate-y-[17px] px-2.5 py-1 rounded-lg bg-white/95 text-[#0C3A3D] text-xs font-bold whitespace-nowrap shadow-[0_4px_14px_rgba(0,0,0,0.3)] flex items-center gap-1.5 cursor-pointer"
        >
          <kbd className="hidden md:inline-flex w-4 h-4 items-center justify-center rounded bg-[#0C3A3D] text-white text-[10px] font-bold">
            E
          </kbd>
          {promptLabel}
        </button>
      </div>

      {/* BIGGS'S CHOICES — a ring around him when he's tapped */}
      {biggsMenu && !isPanelOpen && (
        <BiggsMenu x={biggsMenu.x} y={biggsMenu.y} choices={biggsChoices} onPicked={() => setBiggsMenu(null)} onClose={dismissBiggsMenu} />
      )}

      {/* TOP BAR — MINIMAL SIMS-STYLE HUD (Status · Level · Energy · Money · Wins · Sidequests | Weather · Close) */}
      {(() => {
        const readyDrops = countReadyDrops(careerLive);
        const isEnergyFull = careerLive.energy >= careerMaxEnergy;
        const boltMs = msToNextBolt(careerLive, careerNow);
        const formattedWs =
          availableWs >= 10000
            ? `${(availableWs / 1000).toFixed(1).replace(/\.0$/, '')}K`
            : availableWs.toLocaleString();
        const dividerCls = isDarkSky ? 'bg-white/15' : 'bg-slate-900/12';
        const openCareer = (tab: CareerTab) => {
          onTriggerHaptic?.(8);
          setBagDrawerOpen(false);
          setLookbookOpen(false);
          setCareerNotice(null);
          setCareerTab(tab);
        };

        return (
          <div className="pointer-events-none fixed top-0 left-0 right-0 z-20 flex items-center justify-between gap-2 px-2.5 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] sm:px-3.5 sm:pb-3.5 sm:pt-[max(0.875rem,env(safe-area-inset-top))]">
            {/* Single Blended Status + Career Pill */}
            <div
              role="group"
              aria-label="Status, stats, and sidequests"
              className={`pointer-events-auto min-w-0 border rounded-full px-1.5 py-1 shadow-[0_6px_22px_rgba(0,0,0,0.14)] flex items-center gap-0.5 sm:gap-1 overflow-x-auto no-scrollbar ${glassSurface}`}
            >
              {/* Status */}
              <div
                className="flex items-center gap-1.5 pl-2 pr-1.5 py-0.5 shrink-0"
                title={snapshot.statusText}
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${statusDotColor}`} />
                <span className="text-[11px] font-semibold truncate max-w-[92px] sm:max-w-[155px] leading-none">
                  {snapshot.statusText}
                </span>
              </div>

              <span className={`w-px h-3.5 shrink-0 ${dividerCls}`} />

              {/* Level + Plumbob XP */}
              <button
                type="button"
                onClick={() => openCareer('ladder')}
                title={`${careerTier.id}-List · Level ${careerProgress.level} (${careerXpPct}% XP)`}
                className={`relative flex items-center gap-1.5 px-2 py-1 rounded-full transition-colors cursor-pointer shrink-0 ${pillIdle}`}
              >
                <span
                  aria-hidden="true"
                  className={`w-2 h-2 rotate-45 shrink-0 ${
                    careerEnergyRatio >= 0.5
                      ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.75)]'
                      : careerEnergyRatio > 0
                      ? 'bg-amber-400'
                      : 'bg-orange-500'
                  }`}
                />
                <div className="flex flex-col items-start leading-none gap-0.5">
                  <span className="text-[10.5px] font-extrabold whitespace-nowrap tabular-nums">
                    Lv{careerProgress.level}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`w-9 h-[2.5px] rounded-full overflow-hidden ${
                      isDarkSky ? 'bg-white/15' : 'bg-slate-900/12'
                    }`}
                  >
                    <span
                      className="block h-full rounded-full bg-emerald-500 transition-[width] duration-500"
                      style={{ width: `${Math.max(8, careerXpPct)}%` }}
                    />
                  </span>
                </div>
                {readyDrops > 0 && (
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" title="Free fit ready!" />
                )}
              </button>

              {/* Energy */}
              <button
                type="button"
                onClick={() => openCareer('jobs')}
                title={
                  isEnergyFull
                    ? `Energy ${careerLive.energy}/${careerMaxEnergy}`
                    : `Energy ${careerLive.energy}/${careerMaxEnergy} · +1 in ${formatCountdown(boltMs)}`
                }
                className={`px-2 py-1 rounded-full flex items-center gap-0.5 text-[11px] font-bold whitespace-nowrap tabular-nums transition-colors cursor-pointer shrink-0 ${pillIdle}`}
              >
                <Zap
                  className={`w-3 h-3 fill-current shrink-0 ${
                    careerLive.energy === 0 ? 'text-orange-500' : 'text-emerald-500'
                  }`}
                />
                <span>
                  {careerLive.energy}/{careerMaxEnergy}
                </span>
              </button>

              {/* Money */}
              <button
                type="button"
                onClick={() => openCareer('shop')}
                title="Money · Open Glow Up Shop"
                className={`px-2 py-1 rounded-full flex items-center gap-0.5 text-[11px] font-bold whitespace-nowrap tabular-nums transition-colors cursor-pointer shrink-0 ${pillIdle}`}
              >
                <span className="text-emerald-500 font-extrabold">$</span>
                <span>{formatMoney(careerLive.money, true).replace(/^\$/, '')}</span>
              </button>

              {/* Wins (W's) */}
              <button
                type="button"
                onClick={() => openCareer('jobs')}
                title="Wins"
                className={`px-2 py-1 rounded-full flex items-center gap-0.5 text-[11px] font-bold whitespace-nowrap tabular-nums transition-colors cursor-pointer shrink-0 ${pillIdle}`}
              >
                <span className="text-amber-500 font-extrabold">W</span>
                <span>{formattedWs}</span>
              </button>

              {/* Sidequests */}
              <button
                type="button"
                onClick={() => openCareer('jobs')}
                className="ml-0.5 px-2.5 py-1 rounded-full bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 text-[10.5px] font-extrabold tracking-tight whitespace-nowrap transition-all cursor-pointer shrink-0 shadow-[0_2px_10px_rgba(16,185,129,0.35)]"
              >
                Sidequests
              </button>
            </div>

            {/* Top-Right: Weather Toggle (+ Bag only if items inside) + Close */}
            <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleCycleWeather}
                className={`border rounded-full min-h-[36px] min-w-[36px] px-2.5 py-1.5 text-[11px] font-semibold flex items-center justify-center gap-1.5 shadow-[0_6px_20px_rgba(0,0,0,0.12)] transition-all cursor-pointer ${glassSurface}`}
                title={`Weather: ${WEATHER_LABELS[weatherMode]}`}
              >
                {weatherMode === 'rain' ? (
                  <RainIcon className="w-3.5 h-3.5 text-sky-400" />
                ) : weatherMode === 'cloudy' ? (
                  <Cloud className="w-3.5 h-3.5 text-slate-400" />
                ) : (
                  <SunIcon className="w-3.5 h-3.5 text-amber-400" />
                )}
                <span className="hidden sm:inline">{WEATHER_LABELS[weatherMode]}</span>
              </button>

              {bagCount > 0 && (
                <button
                  type="button"
                  onClick={() => handleOpenShowroomShop('bag')}
                  className={`border rounded-full min-h-[36px] min-w-[36px] px-2.5 py-1.5 text-[11px] font-semibold flex items-center justify-center gap-1 shadow-[0_6px_20px_rgba(0,0,0,0.12)] transition-all cursor-pointer ${
                    bagDrawerOpen
                      ? 'bg-emerald-600 text-white border-emerald-500'
                      : glassSurface
                  }`}
                  title="Open Shopping Bag"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span className="inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-amber-400 text-slate-950 text-[9.5px] font-extrabold leading-none">
                    {bagCount}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic?.(8);
                  onClose();
                }}
                className={`border rounded-full min-h-[36px] min-w-[36px] p-2 flex items-center justify-center shadow-[0_6px_20px_rgba(0,0,0,0.12)] transition-all cursor-pointer ${glassSurface}`}
                aria-label="Close 3D Room"
                title="Close 3D Room"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })()}

      {/* SUBTLE CENTER FEEDBACK TOAST OR INTERACTION HINT */}
      {(toast || showHint) && !quickBooking && (
        <div
          className={`pointer-events-none fixed left-1/2 -translate-x-1/2 z-20 px-4 w-max max-w-[90vw] transition-all ${
            bagDrawerOpen
              ? 'bottom-[280px] md:bottom-[260px]'
              : activeAudioDevice && !onOpenIpodWidget
              ? 'bottom-[250px] md:bottom-[230px]'
              : isClothingHudVisible
              ? 'bottom-[200px] md:bottom-[142px]'
              : activeAudioDevice
              ? 'bottom-[152px] md:bottom-[104px]'
              : 'bottom-[118px] md:bottom-20'
          }`}
        >
          <div
            className={`border rounded-full px-3.5 py-1.5 text-[11px] font-medium shadow-md ${glassSurface}`}
          >
            {toast ??
              (isClothingHudVisible
                ? 'Press E to Try On · F to Flip · Q to Put Down & Roam'
                : snapshot.povMode === 'first-person'
                ? 'Drag to look, tap the floor to walk, tap up high for choices'
                : snapshot.povMode === 'second-person'
                ? 'Drag to look around, tap Biggs or a floating icon'
                : 'Tap Biggs, tap the floor to walk, or tap a floating icon')}
          </div>
        </div>
      )}

      {/* BOTTOM FLOATING DOCK — CONTEXTUAL AUDIO DECK, SINGLE-PIECE HUD, BAG, OR MINIMAL POV/CAMERA */}
      <div
        className={`pointer-events-none fixed ${
          activeAudioDevice && !isIpodWidgetExpanded ? 'bottom-3 md:bottom-5' : 'bottom-[64px] md:bottom-5'
        } left-0 right-0 z-20 flex flex-col items-center gap-2 px-2.5 sm:px-4 pb-[env(safe-area-inset-bottom,0px)]`}
      >
        {activeAudioDevice && onOpenIpodWidget && !isIpodWidgetExpanded && (
          <div
            className={`pointer-events-auto flex items-center gap-1 sm:gap-1.5 border rounded-full pl-2.5 pr-1.5 py-1 shadow-[0_8px_24px_rgba(0,0,0,0.22)] max-w-[96vw] ${glassSurface}`}
          >
            <Music2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <div className="min-w-0 max-w-[104px] sm:max-w-[155px] leading-tight pr-0.5">
              <div className="text-[11px] font-bold truncate">
                {audio?.trackTitle || (activeAudioDevice === 'radio' ? 'WCLUB 717 FM' : 'Classic iPod')}
              </div>
              <div className={`text-[9.5px] font-semibold truncate ${subText}`}>
                {activeAudioDevice === 'radio' ? 'Tuning Radio' : 'Holding iPod'}
              </div>
            </div>
            {audio && (
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic?.(6);
                    playIpodSound(activeAudioDevice === 'radio' ? 'radioStatic' : 'click', { enabled: true });
                    audio.onPrevTrack();
                    controllerRef.current?.triggerAudioGesture?.(
                      activeAudioDevice === 'radio' ? 'tune' : 'scroll'
                    );
                  }}
                  aria-label="Previous track"
                  className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer active:scale-95 transition-transform ${pillIdle}`}
                >
                  <SkipBack className="w-3.5 h-3.5 fill-current" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic?.(8);
                    playIpodSound('select', { enabled: true });
                    audio.onTogglePlay();
                    controllerRef.current?.triggerAudioGesture?.('press');
                  }}
                  aria-label={audio.isPlaying ? 'Pause music' : 'Play music'}
                  className="w-9 h-9 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center justify-center cursor-pointer active:scale-95 transition-transform shrink-0"
                >
                  {audio.isPlaying ? (
                    <Pause className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic?.(6);
                    playIpodSound(activeAudioDevice === 'radio' ? 'radioStatic' : 'click', { enabled: true });
                    audio.onNextTrack();
                    controllerRef.current?.triggerAudioGesture?.(
                      activeAudioDevice === 'radio' ? 'tune' : 'scroll'
                    );
                  }}
                  aria-label="Next track"
                  className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer active:scale-95 transition-transform ${pillIdle}`}
                >
                  <SkipForward className="w-3.5 h-3.5 fill-current" />
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic?.(8);
                onOpenIpodWidget(activeAudioDevice);
              }}
              className="min-h-[36px] px-2.5 rounded-full bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-400 text-[10.5px] font-extrabold uppercase tracking-wider cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              Widget
            </button>
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic?.(8);
                setActiveAudioDevice(null);
                controllerRef.current?.setAudioInteraction?.(null);
              }}
              className={`min-h-[36px] px-2.5 rounded-full text-[10.5px] font-extrabold uppercase tracking-wider cursor-pointer transition-colors whitespace-nowrap shrink-0 ${pillIdle}`}
            >
              {activeAudioDevice === 'radio' ? 'Done' : 'Put Down'}
            </button>
          </div>
        )}
        {quickBooking ? null : activeAudioDevice && audio && !onOpenIpodWidget ? (
          <VillaAudioDeck
            {...audio}
            mode={activeAudioDevice}
            onSwitchMode={(next) => {
              setActiveAudioDevice(next);
              controllerRef.current?.setAudioInteraction?.(next);
            }}
            onClose={() => {
              setActiveAudioDevice(null);
              controllerRef.current?.setAudioInteraction?.(null);
            }}
            onInteractionGesture={(kind) => {
              controllerRef.current?.triggerAudioGesture?.(kind);
            }}
          />
        ) : bagDrawerOpen ? (
          /* On-Demand Compact Bag & Shopify Checkout Overlay */
          <div
            className={`pointer-events-auto w-full max-w-md border rounded-2xl shadow-[0_14px_42px_rgba(0,0,0,0.32)] overflow-hidden ${panelSurface}`}
          >
            <div
              className={`flex items-center justify-between gap-2 px-3.5 py-2.5 border-b ${
                isDarkSky ? 'border-white/10' : 'border-slate-900/10'
              }`}
            >
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-3.5 h-3.5 text-teal-600" />
                <span className="text-xs font-bold tracking-tight">
                  Showroom Bag · {bagCount} {bagCount === 1 ? 'piece' : 'pieces'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setBagDrawerOpen(false)}
                className={`p-1 rounded-lg cursor-pointer ${pillIdle}`}
                aria-label="Close bag"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-3 flex flex-col gap-2.5 max-h-[220px] overflow-y-auto">
              {bagItems.length === 0 ? (
                <div className="py-4 text-center flex flex-col items-center gap-2">
                  <span className={`text-xs ${subText}`}>
                    Bag is empty. Tap any glass locker or rack in the 1F Showroom to pick up a piece!
                  </span>
                  <button
                    type="button"
                    onClick={() => setBagDrawerOpen(false)}
                    className="px-3.5 py-1.5 rounded-xl bg-[#0c3a3d] text-[#f4d482] text-xs font-bold cursor-pointer"
                  >
                    Back to Showroom
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex flex-col gap-1.5">
                    {bagItems.map((entry) => (
                      <div
                        key={entry.key}
                        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border ${
                          isDarkSky ? 'border-white/10 bg-white/5' : 'border-slate-900/10 bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate">{entry.name}</div>
                          <div className={`text-[10px] ${subText}`}>
                            Size {formatSizeLabel(entry.itemId, entry.size)} · ${entry.price.toFixed(2)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setBagItems(updateStorefrontBagItemQty(entry.key, -1))}
                            className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer ${pillIdle}`}
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-xs font-bold w-5 text-center tabular-nums">
                            {entry.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => setBagItems(updateStorefrontBagItemQty(entry.key, 1))}
                            className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer ${pillIdle}`}
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setBagItems(removeStorefrontBagItem(entry.key))}
                            className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer text-rose-500 hover:bg-rose-500/10"
                            aria-label="Remove item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {checkoutLines.length > 0 && (
                    <ShopCheckoutButton
                      products={shopProducts}
                      lines={checkoutLines}
                      captionClassName={subText}
                    />
                  )}
                </>
              )}
            </div>
          </div>
        ) : isClothingHudVisible && selectedProduct && selectedSpec ? (
          /* GAME-STYLE SINGLE-PIECE INTERACTION BUTTON HUD (Only visible while interacting with a single clothing piece) */
          <div className="pointer-events-auto flex flex-col items-center gap-2 max-w-[96vw]">
            {/* Compact Single-Piece Info + Inline Size Bar */}
            <div className="flex items-center gap-1.5 sm:gap-2 px-2 py-1.5 rounded-xl bg-[#071b1d]/95 border border-[#d8b15a]/45 text-white shadow-[0_10px_30px_rgba(0,0,0,0.42)] max-w-full">
              {shopProducts.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleCycleSinglePiece(-1)}
                  className="w-7 h-7 rounded-lg bg-white/8 hover:bg-white/18 active:scale-95 flex items-center justify-center text-[#f4d482] transition-all cursor-pointer shrink-0"
                  aria-label="Previous piece"
                  title="Previous piece (←)"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              )}

              <div className="w-8 h-8 rounded-lg bg-white/95 overflow-hidden flex items-center justify-center shrink-0">
                <img
                  src={getShopThumbUrl(selectedProduct)}
                  alt={selectedProduct.title}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-contain p-0.5"
                />
              </div>

              <div className="min-w-0 max-w-[155px] sm:max-w-[210px] pr-1">
                <div className="text-[11px] sm:text-xs font-bold leading-tight truncate text-white">
                  {selectedProduct.title}
                </div>
                <div className="text-[10px] font-semibold text-[#f4d482] tabular-nums truncate">
                  {activeVariant
                    ? formatShopPrice(activeVariant.price, activeVariant.currency)
                    : selectedSpec.priceLabel ?? ''}
                  {' · Holding'}
                </div>
              </div>

              {selectedSizes.length > 0 && (
                <div className="flex items-center gap-1 pl-1.5 border-l border-white/15 overflow-x-auto no-scrollbar max-w-[110px] sm:max-w-none">
                  {selectedSizes.map((entry) => {
                    const active = activeVariant?.size === entry.size;
                    return (
                      <button
                        key={entry.size}
                        type="button"
                        disabled={!entry.available}
                        onClick={() => {
                          onTriggerHaptic?.(5);
                          setSelectedSize(entry.size);
                        }}
                        className={`min-w-[26px] h-6 px-1.5 rounded-md text-[10px] font-extrabold uppercase tracking-wide transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed active:scale-95 ${
                          active
                            ? 'bg-[#d8b15a] text-[#071b1d]'
                            : 'bg-white/8 text-white/80 hover:bg-white/18'
                        }`}
                      >
                        {formatSizeLabel(selectedProduct.itemId, entry.size)}
                      </button>
                    );
                  })}
                </div>
              )}

              {shopProducts.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleCycleSinglePiece(1)}
                  className="w-7 h-7 rounded-lg bg-white/8 hover:bg-white/18 active:scale-95 flex items-center justify-center text-[#f4d482] transition-all cursor-pointer shrink-0"
                  aria-label="Next piece"
                  title="Next piece (→)"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Tactile Game Action Button Strip */}
            <div className="flex items-center justify-center gap-1.5 sm:gap-2 flex-wrap">
              {/* Primary action: wear it in the Dress-Up Game */}
              {onOpenDressUpWithItem && (
                <button
                  type="button"
                  onClick={handleTryOnSelected}
                  className="group flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#d8b15a] hover:bg-[#e5c372] active:scale-95 text-[#071b1d] text-[11px] font-black uppercase tracking-wider shadow-[0_6px_20px_rgba(0,0,0,0.38)] transition-all cursor-pointer"
                  title="Try it on in the Dress-Up Game (E)"
                >
                  <span className="hidden sm:inline-flex items-center justify-center w-4 h-4 rounded bg-[#071b1d]/20 text-[9px] font-black">
                    E
                  </span>
                  <Shirt className="w-3.5 h-3.5" />
                  <span>Try On</span>
                </button>
              )}

              {/* Flip Print (only if reverse print exists & holding) */}
              {selectedSpec.backImageUrl && snapshot.holdingItemId === selectedProduct.itemId && (
                <button
                  type="button"
                  onClick={handleToggleFlip}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#071b1d]/95 hover:bg-[#0e3236] active:scale-95 border border-white/20 text-white text-[11px] font-extrabold uppercase tracking-wider shadow-[0_6px_20px_rgba(0,0,0,0.35)] transition-all cursor-pointer"
                  title="Flip front / back print (F)"
                >
                  <span className="hidden sm:inline-flex items-center justify-center w-4 h-4 rounded bg-white/15 text-[#f4d482] text-[9px] font-black">
                    F
                  </span>
                  <FlipIcon className="w-3.5 h-3.5 text-[#f4d482]" />
                  <span>{snapshot.holdingItemFlipped ? 'Front' : 'Flip'}</span>
                </button>
              )}

              {/* Add to Bag */}
              <button
                type="button"
                disabled={!activeVariant?.available}
                onClick={handleAddSelectedToBag}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 active:scale-95 disabled:opacity-45 border border-teal-400/35 text-white text-[11px] font-extrabold uppercase tracking-wider shadow-[0_6px_20px_rgba(0,0,0,0.35)] transition-all cursor-pointer"
                title="Add piece to Bag (B)"
              >
                <span className="hidden sm:inline-flex items-center justify-center w-4 h-4 rounded bg-black/25 text-[9px] font-black">
                  B
                </span>
                {justAddedId === selectedProduct.itemId ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Bagged</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Bag</span>
                  </>
                )}
              </button>

              {/* Put Down / Continue Free Roam (Dismisses HUD) */}
              <button
                type="button"
                onClick={handlePutDownAndRoam}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#071b1d]/95 hover:bg-rose-950/90 active:scale-95 border border-white/20 text-white/90 text-[11px] font-extrabold uppercase tracking-wider shadow-[0_6px_20px_rgba(0,0,0,0.35)] transition-all cursor-pointer"
                title="Put clothes down and continue free roam (Q)"
              >
                <span className="hidden sm:inline-flex items-center justify-center w-4 h-4 rounded bg-white/15 text-[9px] font-black">
                  Q
                </span>
                <ArrowDown className="w-3.5 h-3.5" />
                <span>{snapshot.holdingItemId ? 'Put Down' : 'Roam'}</span>
              </button>
            </div>
          </div>
        ) : snapshot.holdingBookingFolder && renderBooking ? (
          <BookingFolderHud
            onOpenTab={openBooking}
            onQuickBooking={startQuickBooking}
            onPutAway={() => {
              onTriggerHaptic?.(6);
              controllerRef.current?.putAwayBookingFolder();
            }}
          />
        ) : (
          /* Minimal Single-Row Bottom Dock: POV Toggle + Camera Angles */
          <>
          {anglesOpen && (
            <div
              role="group"
              aria-label="Camera angles"
              className={`pointer-events-auto w-full max-w-[360px] grid grid-cols-3 gap-1 p-1.5 rounded-2xl border shadow-[0_10px_32px_rgba(0,0,0,0.18)] ${glassSurface}`}
            >
              {CAMERA_ITEMS.map((c) => {
                const active = cameraPreset === c.id && snapshot.povMode === 'third-person';
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      if (snapshot.povMode !== 'third-person') {
                        controllerRef.current?.setPovMode('third-person');
                      }
                      handleCameraPreset(c.id);
                      setAnglesOpen(false);
                    }}
                    className={`min-h-[40px] px-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      active ? pillActive : pillIdle
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          )}
          <div
            className={`pointer-events-auto flex items-center gap-1 border rounded-full px-1.5 py-1 shadow-[0_10px_32px_rgba(0,0,0,0.18)] max-w-full overflow-x-auto no-scrollbar ${glassSurface}`}
          >
            {/* POV Toggle */}
            <div
              className="flex items-center gap-0.5 shrink-0"
              role="group"
              aria-label="Camera Point of View"
            >
              <button
                type="button"
                onClick={() => handleSetPovMode('third-person')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                  snapshot.povMode === 'third-person'
                    ? 'bg-emerald-600 text-white'
                    : pillIdle
                }`}
                title="Third-Person View"
              >
                <User className="w-3 h-3" />
                <span>3rd</span>
              </button>
              <button
                type="button"
                onClick={() => handleSetPovMode('second-person')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                  snapshot.povMode === 'second-person'
                    ? 'bg-emerald-600 text-white'
                    : pillIdle
                }`}
                title="Second-Person Mirror View"
              >
                <Camera className="w-3 h-3" />
                <span>2nd</span>
              </button>
              <button
                type="button"
                onClick={() => handleSetPovMode('first-person')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                  snapshot.povMode === 'first-person'
                    ? 'bg-emerald-600 text-white'
                    : pillIdle
                }`}
                title="First-Person POV"
              >
                <Eye className="w-3 h-3" />
                <span>1st</span>
              </button>
            </div>

            <span className={`w-px h-4 mx-0.5 shrink-0 ${isDarkSky ? 'bg-white/15' : 'bg-slate-900/12'}`} />

            {/* Camera Angles */}
            <button
              type="button"
              aria-expanded={anglesOpen}
              onClick={() => {
                onTriggerHaptic?.(6);
                setAnglesOpen((open) => !open);
              }}
              className={`min-h-[32px] px-3 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                anglesOpen ? pillActive : pillIdle
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>
                {snapshot.povMode === 'third-person'
                  ? CAMERA_ITEMS.find((c) => c.id === cameraPreset)?.label
                  : 'Angles'}
              </span>
              <ChevronRight className={`w-3.5 h-3.5 transition-transform ${anglesOpen ? 'rotate-90' : '-rotate-90'}`} />
            </button>
          </div>
          </>
        )}
      </div>

      {/* DRESS-UP GAME — opens on the spot at the showroom mirror, or from Try On at the rack */}
      {dressUp && renderDressUp && (
        <VillaPanel
          title="Dress up at the mirror"
          label="Dress-Up Game"
          fullscreen={dressUpFullscreen}
          onClose={closeDressUp}
        >
          <Suspense
            fallback={
              <div className="py-16 flex items-center justify-center">
                <GlassStarLoader size="lg" tone="light" label="Loading Dress-Up" />
              </div>
            }
          >
            {renderDressUp({
              ...dressUp,
              isFullscreen: dressUpFullscreen,
              onFullscreenChange: setDressUpFullscreen,
            })}
          </Suspense>
        </VillaPanel>
      )}

      {/* QUICK BOOKING — the real form, with Biggs taking notes above it */}
      {quickBooking && (
        <Suspense fallback={null}>
          {renderBooking?.({ quick: quickBookingHandlers })}
        </Suspense>
      )}

      {/* BOOK ME — the real booking pages, opened from the folder Biggs is holding */}
      {booking && renderBooking && (
        <VillaPanel
          title="Book Me"
          label="Book Me"
          bodyClassName="editorial-modal-surface text-white"
          onClose={closeBooking}
        >
          <Suspense
            fallback={
              <div className="py-16 flex items-center justify-center">
                <GlassStarLoader size="lg" tone="dark" label="Loading Book Me" />
              </div>
            }
          >
            {renderBooking(booking)}
          </Suspense>
        </VillaPanel>
      )}

      {/* PART OF THE SITE — opened from the wall it hangs on */}
      {page && renderPage && (
        <VillaPanel
          title={PAGES[page.id].title}
          label={PAGES[page.id].title}
          bodyClassName={PAGES[page.id].className}
          onClose={closePage}
        >
          <Suspense fallback={null}>
            {renderPage(page.id, { item: page.item, onClose: closePage, onBookDate: bookDate })}
          </Suspense>
        </VillaPanel>
      )}

      {/* A DAY'S STICKY NOTE — lifted off the calendar on his wall */}
      {dayNote && renderDayNote && (
        <Suspense fallback={null}>
          {renderDayNote({
            dateKey: dayNote,
            onClose: closeDayNote,
            onDayChange: (dateKey) => controllerRef.current?.showScheduleDay(dateKey),
            onRequestDate: (dateKey) => {
              setDayNote(null);
              controllerRef.current?.showScheduleDay(null);
              setPage({ id: 'calendar', item: `date:${dateKey}` });
            },
            onBookDate: bookDate,
          })}
        </Suspense>
      )}

      {/* WCLUBBIGGS VIP SOCIAL — inside Biggs's whole in-hand Phone or 2F Studio PC Monitor */}
      {socialDevice && renderSocialApp && (
        <BiggsSocialDeviceOverlay
          device={socialDevice}
          booting={socialBooting}
          onClose={closeSocial}
          onSwitchDevice={(next) => {
            setSocialBooting(true);
            setSocialDevice(next);
            if (next === 'pc') {
              setCameraPreset('studio');
              controllerRef.current?.openStudioPc();
            } else {
              controllerRef.current?.takeOutPhone();
            }
          }}
          onTriggerHaptic={onTriggerHaptic}
        >
          {renderSocialApp()}
        </BiggsSocialDeviceOverlay>
      )}

      {/* CAREER SHEET OVERLAY — Sidequests, Quests, Glow Up Shop, Fame Ladder & Top 100 */}
      {careerTab && (
        <div className="fixed inset-0 z-40 flex items-end justify-center">
          <div
            aria-hidden="true"
            onClick={() => setCareerTab(null)}
            className="absolute inset-0 bg-[#1B1815]/45"
          />
          <div className="relative z-10 w-full max-w-3xl h-[86dvh] max-h-[820px]">
            <CareerSheet
              tab={careerTab}
              onTab={(t) => setCareerTab(t)}
              onClose={() => setCareerTab(null)}
              career={careerLive}
              availableWs={availableWs}
              msToBolt={msToNextBolt(careerLive, careerNow)}
              fitScore={roomFitScore}
              fitGrade={roomFitGrade}
              wearingOfficialMerch={roomWearingOfficialMerch}
              currentFitKey={roomFitKey}
              onDragHandle={() => {}}
              notice={careerNotice}
              onDoJob={(job) => {
                onTriggerHaptic?.(8);
                setJobToDress(job);
              }}
              onRefill={handleCareerRefill}
              onClaimQuest={handleClaimCareerQuest}
              onBuyUpgrade={handleBuyUpgrade}
              onClaimDrop={handleClaimFameDrop}
              onWearDrop={(tierId) => {
                setCareerTab(null);
                const drop = FAME_DROPS[tierId];
                const firstId = drop?.itemIds[0];
                if (firstId && onOpenDressUpWithItem) {
                  onOpenDressUpWithItem(firstId);
                } else {
                  pushToast(`${drop?.name ?? 'Fame drop'} ready in Dress-Up!`);
                }
              }}
              onOpenWardrobe={() => {
                setCareerTab(null);
                if (selectedProduct) {
                  onOpenDressUpWithItem?.(selectedProduct.itemId);
                } else if (shopProducts[0]) {
                  onOpenDressUpWithItem?.(shopProducts[0].itemId);
                }
              }}
              hasSocialProfile={Boolean(memberHandle?.trim())}
              onOpenSocialApp={() => {
                setCareerTab(null);
                onOpenSocialApp?.();
              }}
            />
          </div>
        </div>
      )}

      {/* PICK AN OUTFIT BEFORE THE JOB */}
      {jobToDress && (
        <div className="fixed inset-0 z-50">
          <Suspense fallback={<div className="w-full h-full bg-[#1C1033]" />}>
            <JobOutfitPicker
              job={jobToDress}
              career={careerLive}
              current={lastJobFit}
              savedLooks={savedLooks}
              onStart={(fit) => {
                onTriggerHaptic?.(10);
                setLastJobFit(fit);
                setJobToDress(null);
                setShowtime({ job: jobToDress, run: 0, fit });
              }}
              onOpenCloset={() => {
                setJobToDress(null);
                setCareerTab(null);
                openDressUp(null);
              }}
              onTap={() => onTriggerHaptic?.(6)}
              onClose={() => setJobToDress(null)}
            />
          </Suspense>
        </div>
      )}

      {/* CAREER SIDEQUEST SHOWTIME MINI-GAME */}
      {showtime && (
        <div className="fixed inset-0 z-50">
          <CareerShowtime
            key={`${showtime.job.id}-${showtime.run}`}
            job={showtime.job}
            figure={
              <Suspense
                fallback={
                  <div className="w-full h-full flex items-center justify-center text-xs font-bold text-white/80">
                    Taking the stage…
                  </div>
                }
              >
                <LookbookFigureThumb
                  equippedItems={showtime.fit.equippedItems}
                  colorwayId={showtime.fit.colorwayId}
                  modelBaseId={showtime.fit.modelBaseId}
                  renderHeight={900}
                  alt="Biggs on stage"
                />
              </Suspense>
            }
            onFinish={(poseHits) => handleCareerJob(showtime.job, poseHits, showtime.fit)}
            onTapFeedback={(hit) => onTriggerHaptic?.(hit ? 10 : 4)}
            onAgain={() => setShowtime((prev) => prev && { ...prev, run: prev.run + 1 })}
            onClose={() => setShowtime(null)}
          />
        </div>
      )}

      {/* INTERACTIVE LOOKBOOK MAGAZINE DRAWER — Triggered by tapping the 1F Storefront Shelf Magazine */}
      {lookbookOpen && (
        <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center sm:p-4">
          <div
            aria-hidden="true"
            onClick={() => setLookbookOpen(false)}
            className={`absolute inset-0 ${lookbookOnCover ? 'bg-[#1B1815]/80' : 'bg-[#1B1815]/55'}`}
          />
          {lookbookOnCover ? (
            <LookbookCover
              onOpenInside={() => {
                onTriggerHaptic?.(8);
                setLookbookOnCover(false);
              }}
              onClose={() => {
                onTriggerHaptic?.(6);
                setLookbookOpen(false);
              }}
            />
          ) : (
          <section
            role="dialog"
            aria-modal="true"
            aria-label="WCLUB Lookbook Magazine"
            className="relative z-10 w-full max-w-5xl h-[88dvh] sm:h-[86dvh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[#F4EEE0] border-2 border-[#E5C158] shadow-[0_20px_56px_rgba(0,0,0,0.48)] overflow-hidden"
          >
            <div className="shrink-0 px-3.5 sm:px-5 py-2.5 border-b border-[#E5C158]/60 bg-[#FAF3E1] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-[#0C3A3D] text-[#F4D482] border border-[#D8B15A]/60 flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-display font-extrabold text-sm sm:text-base text-[#1B1815] leading-tight truncate">
                    WCLUB Lookbook Magazine · AW26
                  </h2>
                  <p className="text-[11px] font-semibold text-[#5C5346] leading-tight truncate">
                    1F Storefront Shelf Edition · Flip through saved fits, editorial looks &amp; bag
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic?.(6);
                  setLookbookOpen(false);
                }}
                aria-label="Close Lookbook Magazine"
                className="shrink-0 inline-flex items-center gap-1 h-9 px-3 rounded-full bg-white hover:bg-[#FFF8E6] border-2 border-[#1B1815] text-xs font-extrabold text-[#1B1815] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Back to Villa</span>
              </button>
            </div>
            <div className="flex-1 min-h-0 flex flex-col overflow-y-auto overscroll-contain">
              <Suspense
                fallback={
                  <div className="flex-1 flex items-center justify-center text-xs font-bold text-[#1B1815]/70">
                    Opening Lookbook Magazine…
                  </div>
                }
              >
                <LookbookStudio
                  initialTab="voting"
                  savedLooks={savedLooks}
                  votedIds={votedLookIds}
                  lockerItemIds={lockerItemIds}
                  currentColorwayId="emerald"
                  currentBackdropId="studio"
                  currentEquippedItems={[]}
                  modelBaseId="base-1"
                  onSaveCurrentLook={(name, publishToVoting) => {
                    const created: SavedCustomLook = {
                      id: `look_${Date.now().toString(36)}`,
                      name: name.trim() || `Showroom Fit (${outfit})`,
                      colorwayId: 'emerald',
                      backdropId: 'studio',
                      itemIds: snapshot.tryingOnItemId ? [snapshot.tryingOnItemId] : [],
                      createdAt: new Date().toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                      }),
                      publishedToVoting: publishToVoting,
                    };
                    persistSavedLooks([created, ...savedLooks]);
                    pushToast(`Saved "${created.name}" to Lookbook`);
                  }}
                  onDeleteSavedLook={(lookId) => {
                    persistSavedLooks(savedLooks.filter((l) => l.id !== lookId));
                  }}
                  onTogglePublishLook={(lookId) => {
                    persistSavedLooks(
                      savedLooks.map((l) =>
                        l.id === lookId ? { ...l, publishedToVoting: !l.publishedToVoting } : l
                      )
                    );
                  }}
                  onToggleVote={handleToggleLookbookVote}
                  onToggleLockerItem={(itemId) => {
                    const next = lockerItemIds.includes(itemId)
                      ? lockerItemIds.filter((id) => id !== itemId)
                      : [...lockerItemIds, itemId];
                    persistLockerIds(next);
                  }}
                  onAddItemsToLocker={(itemIds) => {
                    const next = Array.from(new Set([...lockerItemIds, ...itemIds]));
                    persistLockerIds(next);
                    pushToast(`Added ${itemIds.length} piece${itemIds.length === 1 ? '' : 's'} to bag`);
                  }}
                  onClearLocker={() => persistLockerIds([])}
                  onTryLockerItem={(item) => {
                    setLookbookOpen(false);
                    const matchIdx = shopProducts.findIndex((p) => p.itemId === item.id);
                    if (matchIdx >= 0) {
                      const prod = shopProducts[matchIdx];
                      setSelectedProductId(prod.itemId);
                      setClothingHudActive(true);
                      controllerRef.current?.holdUpShowroomItem(
                        toShowroomMerchSpec(prod),
                        matchIdx
                      );
                      pushToast(`Biggs picked up ${prod.title}`);
                    } else if (onOpenDressUpWithItem) {
                      onOpenDressUpWithItem(item.id);
                    }
                  }}
                  onEquipLockerBag={() => {
                    setLookbookOpen(false);
                    const firstId = lockerItemIds[0];
                    if (firstId && onOpenDressUpWithItem) {
                      onOpenDressUpWithItem(firstId);
                    } else {
                      pushToast('Head to Dress-Up to wear your full bag');
                    }
                  }}
                  onOpenFitCheck={() => {
                    setLookbookOpen(false);
                    if (selectedProduct) {
                      onOpenDressUpWithItem?.(selectedProduct.itemId);
                    } else if (shopProducts[0]) {
                      onOpenDressUpWithItem?.(shopProducts[0].itemId);
                    }
                  }}
                  onLoadLookToDressUp={(look) => {
                    setLookbookOpen(false);
                    const wearId =
                      look.itemIds.find((id) => shopProducts.some((p) => p.itemId === id)) ??
                      look.itemIds[0];
                    if (wearId) onOpenDressUpWithItem?.(wearId);
                  }}
                  onShareLookToSocial={(look) => {
                    setLookbookOpen(false);
                    if (look.itemIds[0] && onOpenDressUpWithItem) {
                      onOpenDressUpWithItem(look.itemIds[0]);
                    } else {
                      onOpenSocialApp?.();
                    }
                  }}
                  onTickSound={() => onTriggerHaptic?.(5)}
                />
              </Suspense>
            </div>
          </section>
          )}
        </div>
      )}
    </div>
  );
}
