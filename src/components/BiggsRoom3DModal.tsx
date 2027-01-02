/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  CupSoda,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  Swords,
  Minus,
  Monitor,
  Armchair,
  Music2,
  Pause,
  Play,
  Plus,
  Shirt,
  ShoppingBag,
  SkipBack,
  SkipForward,
  Smartphone,
  Image as ImageIcon,
  Music,
  Trash2,
  X,
  Zap,
  Crown,
} from 'lucide-react';
import {
  createVillaScene,
  type VillaSceneController,
} from '../room3d/createVillaScene';
import { setWebGLContextBlocked } from '../dressup/utils/mobilePerf';
import type {
  BiggsActivityMode,
  BiggsOutfitId,
  CameraPreset,
  PlayerOverheadScreenAnchor,
  RoomRuntimeSync,
  RoomSceneStateSnapshot,
  ShopTvScreenProjection,
  ShowroomMerchSpec,
  StudioSet,
  VillaPlace,
  VillaView,
  VillaPage,
} from '../room3d/types';
import {
  MUSEUM_PHOTOS,
  type VillaExhibitSelection,
} from '../room3d/museumCatalog';
import { fetchSocialMetrics } from '../services/socialStats';
import { watchLiveSchedule } from '../services/liveSchedule';
import { placeName, tourStops, type StickyNotePin } from './worldMapData';
import { fetchWallVideos, IRL_MUSEUM_VIDEOS, type WallVideo } from '../services/villaMedia';
import { COVER_COUNT } from '../room3d/videoCovers';
import {
  findShopVariant,
  formatShopPrice,
  shopProductToWardrobeItem,
  useShopCourses,
  useShopProducts,
  type ShopLine,
  type ShopProduct,
} from '../services/shopifyShop';
import { VillaPanel } from './room/VillaPanel';
import { VillaTopHud } from './room/VillaTopHud';
import { GameplayHud } from './room/GameplayHud';
import { VillaJoystick } from './room/VillaJoystick';
import { VillaHudDock } from './room/VillaHudDock';
import { LightingRemote } from './room/LightingRemote';
import {
  loadLightingRemote,
  saveLightingRemote,
  type LightingRemoteState,
} from '../room3d/lightingRemote';
import {
  DEFAULT_SHOP_TV_STATE,
  type ShopTvVisualState,
} from '../services/cable99';
import { BiggsMenu, type BiggsMenuChoice } from './room/BiggsMenu';
import { BookingFolderHud } from './room/BookingFolderHud';
import { ArtAlbumHud } from './room/ArtAlbumHud';
import { StudioCamera } from './room/StudioCamera';
import type { VillaSocialDevice } from './room/BiggsSocialDeviceOverlay';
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
import { detectWeakGpu } from '../dressup/utils/mobilePerf';
import type { CareerTab } from '../dressup/components/career/CareerSheet';
import { houseFit, type JobFit } from '../dressup/career/jobFits';
import { wearableShopMerch } from '../dressup/data/shopMerch';
import type { ModelPoseId } from '../dressup/types/wardrobe';
import { getClashingMerch, getSavedFit, getWearableMerch, onFitChange, saveFit, type MerchPart } from '../room3d/biggsMerch';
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
  drinkForEnergy,
  energyCap,
  formatFans,
  formatMoney,
  levelFromXp,
  loadCareer,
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
import { watchVillaAds } from '../services/villaAds';
import { resolveVisibleVillaAds } from '../config/advertise';
import type { VillaAd, VillaAdSpaceId } from '../room3d/adSpaces';
import type { RadioAdSlot, SiteSponsor } from '../types';
import { watchBtcPrice, type BtcPrice } from '../services/btcPrice';
import { CITY_PLACES } from '../room3d/city/places';
import { IPOD_GLASS, VillaIpod } from './room/VillaIpod';
import { useIpodColor } from '../utils/ipodColors';
import type { DriveHudState } from '../room3d/types';
import { fetchBiggsPosts } from '../services/biggsPosts';
import type { HouseMenuId } from '../room3d/houseMenu';
import { loadIpodClickerEnabled, playIpodSound } from '../utils/ipodSounds';
import {
  VillaAudioDeck,
  type VillaAudioControllerProps,
  type VillaAudioDeviceMode,
} from './room/VillaAudioDeck';

const ShopTvRemoteModal = lazyWithRetry(() =>
  import('./room/ShopTvRemoteModal').then((m) => ({ default: m.ShopTvRemoteModal }))
);
const VillaExhibitLightbox = lazyWithRetry(() =>
  import('./room/VillaExhibitLightbox').then((m) => ({ default: m.VillaExhibitLightbox }))
);
const BiggsSocialDeviceOverlay = lazyWithRetry(() =>
  import('./room/BiggsSocialDeviceOverlay').then((m) => ({ default: m.BiggsSocialDeviceOverlay }))
);
const CareerSheet = lazyWithRetry(() =>
  import('../dressup/components/career/CareerSheet').then((m) => ({ default: m.CareerSheet }))
);
const CareerShowtime = lazyWithRetry(() =>
  import('../dressup/components/career/CareerShowtime').then((m) => ({ default: m.CareerShowtime }))
);
const ClosetSheet = lazyWithRetry(() =>
  import('./room/ClosetSheet').then((m) => ({ default: m.ClosetSheet }))
);
const BitcoinTipSheet = lazyWithRetry(() =>
  import('./room/BitcoinTipSheet').then((m) => ({ default: m.BitcoinTipSheet }))
);
const VillaAdSheet = lazyWithRetry(() =>
  import('./room/VillaAdSheet').then((m) => ({ default: m.VillaAdSheet }))
);
const HouseMenuSheet = lazyWithRetry(() =>
  import('./room/HouseMenuSheet').then((m) => ({ default: m.HouseMenuSheet }))
);
const CitySheet = lazyWithRetry(() =>
  import('./room/CitySheet').then((m) => ({ default: m.CitySheet }))
);
const GlobeSheet = lazyWithRetry(() =>
  import('./room/GlobeSheet').then((m) => ({ default: m.GlobeSheet }))
);
const LibrarySheet = lazyWithRetry(() =>
  import('./room/LibrarySheet').then((m) => ({ default: m.LibrarySheet }))
);
const CityMiniMap = lazyWithRetry(() =>
  import('./room/CityMiniMap').then((m) => ({ default: m.CityMiniMap }))
);

const LookbookMagazine = lazyWithRetry(() =>
  import('./LookbookMagazine').then((m) => ({ default: m.LookbookMagazine }))
);
const ArtPhotoBook = lazyWithRetry(() =>
  import('./ArtPhotoBook').then((m) => ({ default: m.ArtPhotoBook }))
);
const LookbookStudio = lazyWithRetry(() =>
  import('../dressup/components/LookbookStudio').then((m) => ({
    default: m.LookbookStudio,
  }))
);

const SquadBattleGame = lazyWithRetry(() =>
  import('./room/SquadBattleGame').then((m) => ({ default: m.SquadBattleGame }))
);

const IronMeridianTv = lazyWithRetry(() =>
  import('./room/IronMeridianTv').then((m) => ({ default: m.IronMeridianTv }))
);

/** The full game, published from its own repo with GitHub Pages */
const IRON_MERIDIAN_URL = 'https://liloso717.github.io/Liloso717-diff/';

type BookDate = (dateKey: string, city?: string) => void;
/** What Quick Booking has filled in when it opens */
type QuickBookingStart = Pick<NonNullable<TourModalProps['quickBookingOnly']>, 'service' | 'city' | 'venue' | 'date'>;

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
    /** Goes straight to the sponsor form with this spot picked */
    sponsorPlacement?: string;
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
  /** How many times the site's been visited, live. Left out until it's known */
  siteVisits?: number;
  onSyncAudioMode?: (mode: 'ipod' | 'radio') => void;
  onRoomAudioActiveChange?: (active: boolean) => void;
  /** Dress up, a booking or a page is open over the villa, down to the bottom of the screen */
  onFullPanelChange?: (open: boolean) => void;
  isIpodWidgetExpanded?: boolean;
  memberHandle?: string;
  memberDisplayName?: string;
  profileWinsCount?: number;
  /** Other ad surfaces, so a $3,000 takeover there suppresses villa ads too. */
  adSiteSponsors?: SiteSponsor[];
  adRadioSlots?: RadioAdSlot[];
}

/** Each page keeps the look it has elsewhere on the site */
const PAGES: Record<VillaPage, { title: string; className: string }> = {
  bio: { title: 'Artist Bio', className: 'chrome-bio-modal text-[#F4F7FC]' },
  media: { title: 'Photo & Visuals', className: 'visuals-3d-modal text-[#181A2C]' },
  calendar: { title: 'Live Calendar', className: 'lg-calendar-modal text-[#11151E]' },
  newsletter: { title: 'Newsletter', className: 'editorial-modal-surface text-white' },
  member: { title: 'TheWclubbiggs VIP', className: 'bg-[#F5F5F7] text-[#111318]' },
};

/** How he shows off each kind of thing he puts on */
const SHOW_OFF: Record<MerchPart, ModelPoseId> = {
  top: 'chain-flex',
  bottom: 'hip-pop',
  under: 'hip-pop',
  head: 'shades-adjust',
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
  siteVisits,
  onSyncAudioMode,
  onRoomAudioActiveChange,
  onFullPanelChange,
  isIpodWidgetExpanded = false,
  memberHandle,
  memberDisplayName,
  profileWinsCount = 0,
  adSiteSponsors,
  adRadioSlots,
}: BiggsRoom3DModalProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<VillaSceneController | null>(null);
  const overheadBadgeRef = useRef<HTMLDivElement | null>(null);
  /** The iPod's screen and wheel, kept on the one in his hand */
  const ipodRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<VillaAudioControllerProps | undefined>(audio);
  audioRef.current = audio;
  const onOpenIpodWidgetRef = useRef<((mode: 'ipod' | 'radio') => void) | undefined>(onOpenIpodWidget);
  onOpenIpodWidgetRef.current = onOpenIpodWidget;
  const onSyncAudioModeRef = useRef<((mode: 'ipod' | 'radio') => void) | undefined>(onSyncAudioMode);
  onSyncAudioModeRef.current = onSyncAudioMode;
  const adContextRef = useRef<{ siteSponsors?: SiteSponsor[]; radioAdSlots?: RadioAdSlot[] }>({});
  adContextRef.current = { siteSponsors: adSiteSponsors, radioAdSlots: adRadioSlots };
  const allVillaAdsRef = useRef<VillaAd[]>([]);
  const [activeAudioDevice, setActiveAudioDevice] = useState<VillaAudioDeviceMode | null>(null);
  const [gpsOpen, setGpsOpen] = useState(false);
  // Map open pauses driving input cleanly; closing resumes
  useEffect(() => {
    if (gpsOpen) controllerRef.current?.setJoystick(0, 0);
  }, [gpsOpen]);
  const driveHudRef = useRef<DriveHudState | null>(null);

  useEffect(() => {
    onRoomAudioActiveChange?.(activeAudioDevice !== null);
    return () => {
      onRoomAudioActiveChange?.(false);
    };
  }, [activeAudioDevice, onRoomAudioActiveChange]);

  useEffect(() => {
    controllerRef.current?.setAudioWidgetOpen?.(isIpodWidgetExpanded);
  }, [isIpodWidgetExpanded]);

  useEffect(() => {
    if (allVillaAdsRef.current.length === 0) return;
    const up = resolveVisibleVillaAds(allVillaAdsRef.current, Date.now(), {
      siteSponsors: adSiteSponsors,
      radioAdSlots: adRadioSlots,
    });
    setVillaAds(up);
    controllerRef.current?.setAds(up);
  }, [adSiteSponsors, adRadioSlots]);

  /** A job being worked, on the runway out back; `run` changes on "Again" to start the mini-game over */
  const [showtime, setShowtime] = useState<{ job: CareerJob; run: number; fit: JobFit } | null>(null);
  // Getting dressed happens in the house: he's at the mirror, with the game's closet along the bottom of the screen
  const [closet, setCloset] = useState<{ job: CareerJob | null } | null>(null);
  const [worn, setWorn] = useState<string[]>(getSavedFit);
  useEffect(() => onFitChange(setWorn), []);
  const [fitsBefore, setFitsBefore] = useState<string[][]>([]);
  const [changing, setChanging] = useState(false);
  const [closetPose, setClosetPose] = useState<ModelPoseId>('relaxed-stand');
  /** What he's just put on, to show off once it's on him */
  const showOffRef = useRef<MerchPart | null>(null);
  /** What he had on until the change that's on its way */
  const fitBeforeRef = useRef<string[] | null>(null);
  useEffect(() => {
    if (!changing) return;
    const timer = window.setTimeout(() => setChanging(false), 9000); // it never came
    return () => window.clearTimeout(timer);
  }, [changing]);
  const changeFit = (next: string[], showOff: MerchPart | null = null) => {
    const now = getSavedFit();
    if (JSON.stringify(now) === JSON.stringify(next)) return;
    onTriggerHaptic?.(8);
    setFitsBefore((before) => [...before.slice(-19), now]);
    fitBeforeRef.current = now;
    showOffRef.current = showOff;
    setChanging(true);
    saveFit(next);
  };
  const merchPart = (itemId: string): MerchPart | null => {
    const product = shopProductsRef.current.find((p) => p.itemId === itemId);
    return (product && getWearableMerch(product)?.part) ?? null;
  };
  /** With one more piece on, and whatever's in its place off */
  const withPiece = (fit: string[], itemId: string) => {
    const off = getClashingMerch(itemId, fit, shopProductsRef.current);
    return [...fit.filter((id) => id !== itemId && !off.includes(id)), itemId];
  };
  /** On if it was off, and off if it was on */
  const wearPiece = (itemId: string) => {
    const now = getSavedFit();
    if (now.includes(itemId)) changeFit(now.filter((id) => id !== itemId));
    else changeFit(withPiece(now, itemId), merchPart(itemId));
  };
  const openCloset = ({ itemId = null, job = null }: { itemId?: string | null; job?: CareerJob | null } = {}) => {
    // The few pieces that only the flat models can wear still open the whole game
    if (itemId && !merchPart(itemId) && renderDressUp) return openDressUp(itemId);
    onTriggerHaptic?.(10);
    setBagDrawerOpen(false);
    setCareerTab(null);
    setLookbookOpen(false);
    setActiveAudioDevice(null);
    setBiggsMenu(null);
    setClothingHudActive(false);
    if (!closet) {
      setFitsBefore([]);
      setClosetPose('relaxed-stand');
    }
    setCloset({ job });
    controllerRef.current?.startDressing();
    if (itemId && !getSavedFit().includes(itemId)) wearPiece(itemId);
  };
  /** A whole look, as far as he can wear it here. When there's nothing in it he can, it opens in the whole game */
  const wearLook = (itemIds: string[]) => {
    const wearable = itemIds.filter(merchPart);
    if (wearable.length === 0 && itemIds.length > 0) return openCloset({ itemId: itemIds[0] });
    if (!closet) openCloset();
    changeFit(wearable.reduce(withPiece, []), 'top');
  };
  const closeCloset = () => {
    onTriggerHaptic?.(8);
    setCloset(null);
    controllerRef.current?.leaveDressing();
  };
  const setDressingRoom = useCallback((room: number | null) => controllerRef.current?.setDressingRoom(room), []);
  /** A blink, for getting somewhere in the house without the walk */
  const [blink, setBlink] = useState(false);
  const cutTo = (there: () => void) => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return there();
    setBlink(true);
    window.setTimeout(() => {
      there();
      window.setTimeout(() => setBlink(false), 80);
    }, 200);
  };

  // The whole Dress-Up Game, with the runway judges, the other models and the lookbook. The villa waits behind it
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
  const [booking, setBooking] = useState<{ folderId: BookMeGroupId; sponsorPlacement?: string } | null>(null);
  /** The billboard or sign that was tapped, and the sponsors' ads that are up */
  const [adSpace, setAdSpace] = useState<VillaAdSpaceId | null>(null);
  /** A bio-wall social plaque that was tapped: shown inside the house first, so leaving is its own explicit tap */
  const [socialLink, setSocialLink] = useState<{ href: string; label: string } | null>(null);
  const [villaAds, setVillaAds] = useState<VillaAd[]>([]);
  const [bitcoinOpen, setBitcoinOpen] = useState(false);
  /** The menu on the rooftop bar */
  const [houseMenuOpen, setHouseMenuOpen] = useState(false);
  /** Which course is open in the library, or null when it's shut */
  const [libraryAt, setLibraryAt] = useState<number | null>(null);
  const courses = useShopCourses();
  const coursesRef = useRef(courses);
  coursesRef.current = courses;
  useEffect(() => {
    controllerRef.current?.setCourses(courses);
  }, [courses]);
  const siteVisitsRef = useRef(siteVisits);
  siteVisitsRef.current = siteVisits;
  useEffect(() => {
    controllerRef.current?.setVisits(siteVisits ?? null);
  }, [siteVisits]);
  /** How many pages the course in his hands has, or null until he's got it open */
  const [bookPages, setBookPages] = useState<number | null>(null);
  const [bookPage, setBookPage] = useState(0);
  const setReadingRoom = useCallback((room: number | null) => controllerRef.current?.setReadingRoom(room), []);
  const closeLibrary = () => {
    onTriggerHaptic?.(6);
    setLibraryAt(null);
    controllerRef.current?.leaveLibrary();
  };
  /** The city the tour globe is turned to, or the tour map on his wall is in on. Empty for the whole map, null when neither's open */
  const [globeAt, setGlobeAt] = useState<string | null>(null);
  const [placesOn, setPlacesOn] = useState<'globe' | 'map'>('globe');
  /** What the telescope on the roof is on, or null when nobody's looking through it */
  const [cityAt, setCityAt] = useState<string | null>(null);
  const [tourPins, setTourPins] = useState<StickyNotePin[]>([]);
  const tourPinsRef = useRef(tourPins);
  tourPinsRef.current = tourPins;
  const setPlacesRoom = useCallback(
    (room: number | null) => {
      if (placesOn === 'map') controllerRef.current?.setMapRoom(room);
      else controllerRef.current?.setGlobeRoom(room);
    },
    [placesOn]
  );
  const pickPlace = (id: string) => {
    onTriggerHaptic?.(8);
    setGlobeAt(id);
    if (placesOn === 'map') controllerRef.current?.showOnMap(id || null);
    else controllerRef.current?.showOnGlobe(id);
  };
  const leaveGlobe = () => {
    onTriggerHaptic?.(6);
    setGlobeAt(null);
    if (placesOn === 'map') controllerRef.current?.leaveMap();
    else controllerRef.current?.leaveGlobe();
  };
  const setCityRoom = useCallback((room: number | null) => controllerRef.current?.setCityRoom(room), []);
  const seeCity = (id: string) => {
    onTriggerHaptic?.(8);
    setCityAt(id);
    controllerRef.current?.seeCity(id);
  };
  const leaveCity = () => {
    onTriggerHaptic?.(6);
    setCityAt(null);
    controllerRef.current?.leaveCity();
  };
  const [btcPrice, setBtcPrice] = useState<BtcPrice | null>(null);
  const openBooking = (folderId: BookMeGroupId, sponsorPlacement?: string) => {
    onTriggerHaptic?.(8);
    playIpodSound('select');
    setBooking({ folderId, sponsorPlacement });
  };
  // The folder's tabs open right under Biggs, so the villa and the camera stay where they are
  const [folderTab, setFolderTab] = useState<BookMeGroupId | null>(null);
  const openFolderTab = (id: BookMeGroupId | null) => {
    setFolderTab(id);
    controllerRef.current?.setFolderTab(id);
  };
  // Quick Booking keeps the villa in view: Biggs writes down each answer as it's typed
  const [quickBooking, setQuickBooking] = useState(false);
  const [quickStart, setQuickStart] = useState<QuickBookingStart>({});
  const quickBookingSentRef = useRef(false);
  const holdingFolderRef = useRef(false);
  /** The sent booking's card, for Biggs to put on his calendar and map once the form is closed */
  const sentCardRef = useRef<string | null>(null);
  const startQuickBooking = (start: QuickBookingStart = {}) => {
    onTriggerHaptic?.(8);
    playIpodSound('select');
    quickBookingSentRef.current = false;
    sentCardRef.current = null;
    quickWaitRef.current = null;
    setQuickStart(start);
    controllerRef.current?.setWriting(true);
    setQuickBooking(true);
  };
  /** What to fill in once he's got the folder out */
  const quickWaitRef = useRef<QuickBookingStart | null>(null);
  const quickWaitTimerRef = useRef<number | null>(null);
  const socialBootTimerRef = useRef<number | null>(null);
  /** From anywhere in the house: Biggs pulls the folder out, and it's straight into Quick Booking */
  const pullOutQuickBooking = (start: QuickBookingStart) => {
    if (holdingFolderRef.current) return startQuickBooking(start);
    quickWaitRef.current = start;
    controllerRef.current?.showBookingFolder();
    if (quickWaitTimerRef.current) window.clearTimeout(quickWaitTimerRef.current);
    // He might be busy with something he can't put down. The form still opens
    quickWaitTimerRef.current = window.setTimeout(() => {
      quickWaitTimerRef.current = null;
      if (quickWaitRef.current === start) startQuickBooking(start);
    }, 9000);
  };
  const quickBookingHandlers = useMemo<NonNullable<TourModalProps['quickBookingOnly']>>(
    () => ({
      ...quickStart,
      onDraftChange: (draft) => {
        quickBookingSentRef.current = draft.sent;
        if (draft.cardId && draft.cardId !== sentCardRef.current) {
          sentCardRef.current = draft.cardId;
          controllerRef.current?.holdBookingCard(draft.cardId);
        }
        controllerRef.current?.setBookingNotes(
          [
            { label: 'What', text: draft.service },
            { label: 'When', text: draft.when },
            { label: 'Budget', text: draft.budget },
            { label: 'Where', text: draft.where },
            { label: 'Name', text: draft.name },
            ...(draft.notes ? [{ label: 'Notes', text: draft.notes }] : []),
          ],
          draft.sent,
          draft.cardHex
        );
      },
      onRoomChange: ({ top, above }) => {
        // iOS scrolls the page up for the keyboard. The villa goes with it, so Biggs is still there to watch
        if (mountRef.current) mountRef.current.style.transform = top ? `translateY(${top}px)` : '';
        controllerRef.current?.setWritingRoom(above);
      },
      onClose: () => {
        if (mountRef.current) mountRef.current.style.transform = '';
        setQuickBooking(false);
        controllerRef.current?.setWriting(false);
        if (!quickBookingSentRef.current) return;
        const card = sentCardRef.current;
        sentCardRef.current = null;
        const taking = card ? controllerRef.current?.pinBookingCard(card) : false;
        if (taking) setCameraPreset('calendar');
        pushToast(taking ? 'Booking sent. Biggs is taking your card to the calendar.' : 'Booking sent. Find it in Book Me.');
      },
    }),
    [quickStart]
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
  const openSocialApp = useCallback(() => {
    onTriggerHaptic?.(8);
    setBagDrawerOpen(false);
    setCareerTab(null);
    setLookbookOpen(false);
    setActiveAudioDevice(null);
    setSocialBooting(true);
    // Boot overlay must never stick if onPhoneReady can't fire (mid-stairs,
    // mid-act, controller not ready): show the phone after 4s regardless.
    if (socialBootTimerRef.current) window.clearTimeout(socialBootTimerRef.current);
    socialBootTimerRef.current = window.setTimeout(() => {
      socialBootTimerRef.current = null;
      setSocialBooting(false);
    }, 4000);
    setSocialDevice('phone');
    onSocialOpenChangeRef.current?.(true);
    controllerRef.current?.takeOutPhone();
  }, [onTriggerHaptic]);
  const onOpenSocialApp = renderSocialApp ? openSocialApp : undefined;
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
  const [activeExhibit, setActiveExhibit] = useState<VillaExhibitSelection | null>(null);
  const [wallVideos, setWallVideos] = useState<WallVideo[]>(IRL_MUSEUM_VIDEOS);
  const [hudHidden, setHudHidden] = useState(false);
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
  const closeExhibit = useCallback(() => {
    onTriggerHaptic?.(6);
    setActiveExhibit(null);
  }, [onTriggerHaptic]);
  const [studioPhotoOpen, setStudioPhotoOpen] = useState(false);
  const [lookbookOpen, setLookbookOpen] = useState(false);
  const [artBookOpen, setArtBookOpen] = useState(false);
  const [artBookPlateIndex, setArtBookPlateIndex] = useState<number | undefined>(undefined);
  /** Orange vs Purple, played out in the backyard */
  const [squadBattleOpen, setSquadBattleOpen] = useState(false);
  /** Iron Meridian on the man cave's TV: 'turning' while the view goes over to the screen */
  const [ironMeridian, setIronMeridian] = useState<'off' | 'turning' | 'on'>('off');
  const ironMeridianOpen = ironMeridian === 'on';
  useEffect(() => {
    if (ironMeridian !== 'turning') return;
    const timer = window.setTimeout(() => setIronMeridian('on'), 750);
    return () => window.clearTimeout(timer);
  }, [ironMeridian]);
  const closeSquadBattle = useCallback(() => {
    onTriggerHaptic?.(6);
    setSquadBattleOpen(false);
  }, [onTriggerHaptic]);
  const isPanelOpen = studioPhotoOpen || closet !== null || showtime !== null || isDressUpOpen || booking !== null || socialOpen || page !== null || activeExhibit !== null || dayNote !== null || adSpace !== null || socialLink !== null || bitcoinOpen || houseMenuOpen || libraryAt !== null || globeAt !== null || cityAt !== null || squadBattleOpen || ironMeridianOpen || artBookOpen;
  const panelOpenRef = useRef(isPanelOpen);
  panelOpenRef.current = isPanelOpen;
  const shopTvOpen = activeExhibit?.kind === 'video' && activeExhibit.source === 'shop-tv';
  // Keep the 3D Villa LIVE behind Biggs's in-hand Phone, 2F Studio PC, and in-room Museum Viewer,
  // while pausing WebGL when full-screen overlays (Dress-Up, Book Me, Lookbook, Art Book, Full TV Remote, Pages) cover the viewport!
  // The site's music bar would sit on top of their last buttons
  const fullPanelOpen = closet !== null || showtime !== null || isDressUpOpen || booking !== null || quickBooking || page !== null || dayNote !== null || adSpace !== null || socialLink !== null || bitcoinOpen || houseMenuOpen || libraryAt !== null || globeAt !== null || cityAt !== null || lookbookOpen || artBookOpen || squadBattleOpen || ironMeridianOpen;
  useEffect(() => {
    onFullPanelChange?.(fullPanelOpen);
    return () => onFullPanelChange?.(false);
  }, [fullPanelOpen, onFullPanelChange]);
  const pauseVillaScene = isDressUpOpen || booking !== null || page !== null || lookbookOpen || artBookOpen || squadBattleOpen || ironMeridianOpen; // TV remote stays live: you watch his thumb press the big square remote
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
  const [outfit] = useState<BiggsOutfitId>('teal-tank');
  const [cutaway, setCutaway] = useState(false);
  const [shopTvState, setShopTvState] = useState<ShopTvVisualState>(DEFAULT_SHOP_TV_STATE);
  const shopTvProjectedElRef = useRef<HTMLDivElement | null>(null);
  const lastShopTvProjRef = useRef<ShopTvScreenProjection>({ visible: false, matrix3d: '' });
  /** Behind the scene, showing through whichever TV it's lined up with. With no TV in sight it waits back there */
  const placeShopTv = useCallback(() => {
    const el = shopTvProjectedElRef.current;
    if (!el || shopTvOpenRef.current) return;
    const { visible, matrix3d } = lastShopTvProjRef.current;
    el.style.transform = visible && matrix3d ? matrix3d : 'scale(0.3)';
  }, []);
  const shopTvOpenRef = useRef(shopTvOpen);
  shopTvOpenRef.current = shopTvOpen;
  useEffect(placeShopTv, [placeShopTv, shopTvOpen]);
  const shopTvPictureRef = useRef(false);
  const handleShopTvPicture = useCallback((on: boolean) => {
    shopTvPictureRef.current = on;
    controllerRef.current?.setTvPicture(on);
  }, []);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('showroom');
  // House lighting remote: lights on/off per room, saved on this device
  const [lighting, setLighting] = useState<LightingRemoteState>(loadLightingRemote);
  const [lightingOpen, setLightingOpen] = useState(false);
  const handleLightingChange = useCallback((next: LightingRemoteState) => {
    setLighting(next);
    saveLightingRemote(next);
    controllerRef.current?.setLightingRemote(next);
  }, []);
  /** Where on screen Biggs was tapped, while his ring of choices is open */
  const [biggsMenu, setBiggsMenu] = useState<{ x: number; y: number } | null>(null);
  /** Closed without choosing: the camera goes back to where it was */
  const dismissBiggsMenu = () => {
    setBiggsMenu(null);
    if (snapshot.povMode === 'third-person') controllerRef.current?.setCameraPreset(cameraPreset);
  };
  const promptRef = useRef<HTMLDivElement | null>(null);
  const lastPromptLabelRef = useRef<string | null>(null);
  const lastPromptUiRef = useRef<string>('');
  const [promptUi, setPromptUi] = useState<{ label: string; secondary: string | null; disabled: boolean; choices: string[] | null } | null>(null);
  const hasPrompt = promptUi !== null;
  const [toast, setToast] = useState<string | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [webglRetrySeq, setWebglRetrySeq] = useState(0);
  const weakGpu = useMemo(() => detectWeakGpu(), []);
  const [sceneStarted, setSceneStarted] = useState(() => !detectWeakGpu());
  const contextLossCountRef = useRef(0);
  const [showHint, setShowHint] = useState(true);

  // Contextual single-piece clothing interaction & on-demand Bag drawer state
  const [clothingHudActive, setClothingHudActive] = useState(false);
  const [bagDrawerOpen, setBagDrawerOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [bagItems, setBagItems] = useState<PersistedStorefrontBagItem[]>(() => readStorefrontBag());

  // Shared Career HUD + Sidequests + Top 100 state (synced live with Dress-Up)
  const [career, setCareer] = useState<CareerState>(() => loadCareer());
  const [careerTab, setCareerTab] = useState<CareerTab | null>(null);
  const [careerNotice, setCareerNotice] = useState<string | null>(null);
  const [virtualWallet, setVirtualWallet] = useState<VirtualWalletState>(() => loadVirtualWallet());

  // Interactive Storefront Lookbook Magazine drawer state (synced with Dress-Up closet & locker)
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
  // Iron Meridian, from the man cave. Only offered once its page is really up, so nobody gets a dead button
  const [ironMeridianUp, setIronMeridianUp] = useState(false);
  const onManCaveSofa = snapshot.studioSet === 'cave';
  useEffect(() => {
    if (!onManCaveSofa || ironMeridianUp) return;
    let gone = false;
    fetch(IRON_MERIDIAN_URL, { method: 'HEAD', cache: 'no-store' })
      .then((r) => !gone && setIronMeridianUp(r.ok))
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, [onManCaveSofa, ironMeridianUp]);
  // The view follows him through the back door, so the room picker does too
  const { inYard } = snapshot;
  useEffect(() => {
    if (inYard) setCameraPreset('patio');
    else setCameraPreset((prev) => (prev === 'backyard' || prev === 'patio' ? 'showroom' : prev));
  }, [inYard]);

  // Live Career computed values
  // Energy display is static — no ticking timer/countdown (Mike 2026-12-31).
  // Regen is only brought up to date when career state changes/loads.
  const careerLive = useMemo(() => regenEnergy(career), [career]);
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

  // Sync career energy ratio into Biggs's 3D hovering emerald crystal (Plumbob)
  useEffect(() => {
    controllerRef.current?.setCareerEnergyRatio?.(careerEnergyRatio);
  }, [careerEnergyRatio]);

  // In a car or out in Nashville: the house TV remote and
  // its sound stay in the house (ShopTvRemoteModal pauses + mutes itself)
  const awayFromHouse = Boolean(snapshot.awayFromHouse || snapshot.driving || snapshot.cityWalk);
  // Remote open = big square remote in his hand, camera in his POV; close pockets it
  // Lighting remote stays in the house: panel closes in the car / Nashville,
  // and the saved room choices re-apply whenever the scene (re)boots.
  useEffect(() => {
    if (awayFromHouse) {
      setLightingOpen(false);
    }
  }, [awayFromHouse]);
  useEffect(() => {
    controllerRef.current?.setLightingRemote(lighting);
  }, [lighting]);
  useEffect(() => {
    if (shopTvOpen && !awayFromHouse) controllerRef.current?.takeOutRemote();
    else controllerRef.current?.putAwayRemote();
  }, [shopTvOpen, awayFromHouse]);
  // A game covering the house unloads the TV player back to Advertise Here —
  // nothing decodes behind Iron Meridian / Star Struck.
  useEffect(() => {
    if (!ironMeridianOpen && !squadBattleOpen) return;
    setShopTvState((prev) => (prev.engaged ? { ...prev, engaged: false, muted: true } : prev));
  }, [ironMeridianOpen, squadBattleOpen]);
  // Iron Meridian never runs in the background (it crashed Mike's phone):
  // the man cave TV shows a standby screen and the game loads only on tap.
  useEffect(() => {
    if (!awayFromHouse) return;
    setActiveExhibit((prev) =>
      prev?.kind === 'video' && prev.source === 'shop-tv' ? null : prev
    );
  }, [awayFromHouse]);

  // Sync House TV state (power, channel, W Club TV mode) onto both 3D Showroom TVs
  const handleShopTvStateChange = useCallback((next: ShopTvVisualState) => {
    setShopTvState(next);
  }, []);

  useEffect(() => {
    controllerRef.current?.setShopTvState(shopTvState);
  }, [shopTvState]);

  const openShopTvRemote = useCallback(() => {
    if (awayFromHouse) return;
    onTriggerHaptic?.(8);
    setBagDrawerOpen(false);
    setCareerTab(null);
    setLookbookOpen(false);
    setActiveAudioDevice(null);
    setActiveExhibit({
      kind: 'video',
      videoId: 'cable99',
      title: 'House TV',
      source: 'shop-tv',
    });
  }, [awayFromHouse, onTriggerHaptic]);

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
    saveCareer(next);
  }, []);

  const closetClothes = useMemo(() => wearableShopMerch(shopProducts), [shopProducts]);
  // What he has on is what the judges see. Until the shop has answered, that's his own clothes
  const fitNow = useMemo(() => houseFit(worn.filter((id) => closetClothes.some((item) => item.id === id))), [worn, closetClothes]);
  /** Just what he's picked, without the chain, shades and sneakers he always has on */
  const fitPieces = useMemo(() => fitNow.equippedItems.filter((eq) => worn.includes(eq.itemId)), [fitNow, worn]);
  /** Up on his own runway, in what he's wearing */
  const startJob = (job: CareerJob) => {
    onTriggerHaptic?.(10);
    cutTo(() => {
      controllerRef.current?.startShow();
      setShowtime({ job, run: 0, fit: fitNow });
    });
  };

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
    if (!sceneStarted) return;
    const container = mountRef.current;
    if (!container) return;

    // Let the loading overlay paint before the synchronous scene build
    // blocks the main thread — on a phone that build is the long pole,
    // and a frozen black screen reads as a crash.
    setSceneReady(false);
    let innerCleanup: (() => void) | undefined;
    let cancelled = false;
    const initScene = async (): Promise<(() => void) | undefined> => {
    setWebglUnavailable(false);
    // Opening the house is an explicit retry: a WebGL-blocked latch from an
    // earlier context loss must not keep the modal dead until page reload.
    setWebGLContextBlocked(false);
    let ctrl: VillaSceneController;
    try {
      ctrl = await createVillaScene({
      container,
      initialOutfit: outfit,
      initialActivity: activityMode,
      initialCutaway: cutaway,
      initialBagCount: getStorefrontBagCount(),
      runtimeSync,
      onStateChange: (next) => {
        setSnapshot(next);
      },
      onToast: (msg) => pushToast(msg),
      onDriveBump: () => onTriggerHaptic?.(28),
      onCarRadioTap: () => {
        onTriggerHaptic?.(8);
        playIpodSound('select', { enabled: loadIpodClickerEnabled() });
        audioRef.current?.onTogglePlay();
      },
      onDrank: (asked) => {
        // Straight from what's saved: a job may have used some since this scene was set up
        const res = drinkForEnergy(loadCareer());
        if (res.gained > 0) {
          saveCareer(res.state);
          onTriggerHaptic?.(12);
          pushToast(`+${res.gained} energy from that Some Smooth`);
        } else if (asked) {
          pushToast(res.waitMs > 0 ? 'Refreshed.' : 'Energy already full');
        }
      },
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
        setArtBookOpen(false);
        setLookbookOnCover(true);
        controllerRef.current?.setAudioInteraction?.(null);
        setLookbookOpen(true);
      },
      onOpenArtBook: () => {
        onTriggerHaptic?.(10);
        playIpodSound('select');
        setBagDrawerOpen(false);
        setCareerTab(null);
        setLookbookOpen(false);
        setActiveExhibit(null);
        setActiveAudioDevice(null);
        setBiggsMenu(null);
        setArtBookOpen(true);
      },
      onOpenPage: (id, item) => {
        onTriggerHaptic?.(10);
        setBagDrawerOpen(false);
        setCareerTab(null);
        setLookbookOpen(false);
        setActiveExhibit(null);
        setActiveAudioDevice(null);
        setPage({ id, item });
      },
      onOpenSquadBattle: () => {
        onTriggerHaptic?.(12);
        setBagDrawerOpen(false);
        setCareerTab(null);
        setLookbookOpen(false);
        setActiveExhibit(null);
        setActiveAudioDevice(null);
        setBiggsMenu(null);
        setSquadBattleOpen(true);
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
      onOpenExhibit: (exhibit) => {
        onTriggerHaptic?.(8);
        setBagDrawerOpen(false);
        setCareerTab(null);
        setLookbookOpen(false);
        setActiveAudioDevice(null);
        if (exhibit.kind === 'photo') {
          setCameraPreset(
            exhibit.from === 'jewelry'
              ? 'jewelry'
              : MUSEUM_PHOTOS.some((photo) => photo.crop && photo.item === exhibit.itemId)
              ? 'art'
              : 'photos'
          );
        } else if (exhibit.source === 'shop-tv') {
          if (!exhibit.inPlace) setCameraPreset('tv');
        } else {
          setCameraPreset('videos');
        }
        setActiveExhibit(exhibit);
      },
      onOpenHouseMenu: () => {
        onTriggerHaptic?.(10);
        playIpodSound('select');
        setBagDrawerOpen(false);
        setCareerTab(null);
        setActiveAudioDevice(null);
        setBiggsMenu(null);
        setHouseMenuOpen(true);
      },
      onOpenLibrary: (index) => {
        onTriggerHaptic?.(8);
        setBagDrawerOpen(false);
        setCareerTab(null);
        setActiveAudioDevice(null);
        setBiggsMenu(null);
        setCameraPreset('library');
        setLibraryAt(index);
      },
      onOpenGlobe: (placeId) => {
        onTriggerHaptic?.(8);
        setBagDrawerOpen(false);
        setCareerTab(null);
        setActiveAudioDevice(null);
        setBiggsMenu(null);
        setCameraPreset('globe');
        const first = placeId ?? tourPinsRef.current[0]?.id ?? '';
        setPlacesOn('globe');
        setGlobeAt(first);
        if (first) controllerRef.current?.showOnGlobe(first);
      },
      onOpenCity: () => {
        setBagDrawerOpen(false);
        setCareerTab(null);
        setActiveAudioDevice(null);
        setBiggsMenu(null);
        seeCity(CITY_PLACES[0].id);
      },
      onOpenMap: (placeId) => {
        onTriggerHaptic?.(8);
        playIpodSound('select');
        setBagDrawerOpen(false);
        setCareerTab(null);
        setActiveAudioDevice(null);
        setBiggsMenu(null);
        setCameraPreset('map');
        setPlacesOn('map');
        setGlobeAt(placeId ?? '');
      },
      onBookOpen: (pages) => {
        setBookPages(pages);
        setBookPage(0);
      },
      onOpenAd: (spaceId) => {
        onTriggerHaptic?.(10);
        setBagDrawerOpen(false);
        setCareerTab(null);
        setLookbookOpen(false);
        setActiveAudioDevice(null);
        if (spaceId !== 'vip-phone') setCameraPreset(spaceId);
        setAdSpace(spaceId);
      },
      onOpenBitcoin: () => {
        onTriggerHaptic?.(10);
        setBagDrawerOpen(false);
        setCareerTab(null);
        setLookbookOpen(false);
        setActiveAudioDevice(null);
        setCameraPreset('bitcoin');
        setBitcoinOpen(true);
      },
      onOpenLink: (href, label) => {
        onTriggerHaptic?.(10);
        // Everything opens inside the house first. A plaque tap only
        // raises this sheet; the link out is a second, labelled tap.
        let url: URL;
        try {
          url = new URL(href);
        } catch {
          return;
        }
        if (url.protocol !== 'https:') return;
        setBagDrawerOpen(false);
        setCareerTab(null);
        setLookbookOpen(false);
        setActiveAudioDevice(null);
        setSocialLink({ href: url.href, label });
      },
      onCardPinned: (part) =>
        pushToast(part === 'calendar' ? 'Your card is on the Live Calendar.' : 'And on the tour map. Tap it to see your request.'),
      onMirrorReached: (heldItemId) => {
        // Something else was opened while he walked over
        if (!panelOpenRef.current) openCloset({ itemId: heldItemId });
      },
      onDressed: (itemIds) => {
        setChanging(false);
        const showOff: MerchPart | null = showOffRef.current;
        const before: string[] | null = fitBeforeRef.current;
        showOffRef.current = null;
        fitBeforeRef.current = null;
        const missing = getSavedFit().some((id) => merchPart(id) && !itemIds.includes(id));
        if (missing && before) {
          // Its photos didn't come, so he's back in what he had on
          setFitsBefore((fits) => (fits[fits.length - 1] === before ? fits.slice(0, -1) : fits));
          saveFit(before);
          pushToast("That didn't load. Try it again");
        } else if (showOff) controllerRef.current?.poseBiggs(SHOW_OFF[showOff], 2.6);
      },
      onBiggsTapped: (at) => {
        onTriggerHaptic?.(10);
        setBiggsMenu(at);
      },
      onDriveHud: (hud) => {
        driveHudRef.current = hud;
      },
      onOpenDestinationPicker: () => {
        setBiggsMenu(null);
        setGpsOpen(true);
      },
      onPromptUpdate: (prompt) => {
        const el = promptRef.current;
        if (el && prompt) {
          const vw = window.innerWidth;
          const vh = window.innerHeight;
          const hasChoices = Boolean(prompt.choices && prompt.choices.length > 0);
          const isMobile = vw < 640;
          const padX = hasChoices ? Math.min(isMobile ? 104 : 140, vw / 2) : Math.min(110, vw / 2);
          let safeX = Math.max(padX, Math.min(vw - padX, prompt.x));
          let safeY = Math.max(176, Math.min(vh - (hasChoices ? 78 : 88), prompt.y));
          // Keep prompts clear of the mobile left HUD rail (minimap + joystick + Jog button)
          if (isMobile) {
            if (hasChoices) {
              const minClearX = Math.min(vw / 2 + 40, 196);
              safeX = Math.max(minClearX, Math.min(vw - 104, safeX));
            } else if (safeX < 186 && safeY > vh - 242) {
              safeY = Math.min(safeY, vh - 242);
            }
          }
          el.style.transform = `translate3d(${safeX.toFixed(1)}px, ${safeY.toFixed(1)}px, 0)`;
        }
        lastPromptLabelRef.current = prompt?.label ?? null;
        const key = prompt ? `${prompt.label}|${prompt.secondary ?? ''}|${prompt.disabled ? 1 : 0}|${(prompt.choices ?? []).join(',')}` : '';
        if (key !== lastPromptUiRef.current) {
          lastPromptUiRef.current = key;
          setPromptUi(
            prompt
              ? { label: prompt.label, secondary: prompt.secondary ?? null, disabled: Boolean(prompt.disabled), choices: prompt.choices ?? null }
              : null
          );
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
            : 'Turn the wheel with your thumb, or tap the screen'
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
      onIpodPlace: (at) => {
        const el = ipodRef.current;
        if (!el) return;
        el.style.visibility = at ? 'visible' : 'hidden';
        if (at) el.style.transform = `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0) scale(${(at.width / IPOD_GLASS.w).toFixed(4)})`;
      },
      onContextLostChange: (lost: boolean) => {
        if (lost) contextLossCountRef.current += 1;
        // ctrl is still in TDZ while createVillaScene is building; never
        // reference it from a callback that can fire during the build.
        if (!cancelled) setWebglUnavailable(lost);
      },
      onShopTvScreenUpdate: (projection: ShopTvScreenProjection) => {
        lastShopTvProjRef.current = projection;
        placeShopTv();
      },
    });
    } catch {
      if (!cancelled) setWebglUnavailable(true);
      return undefined;
    }
    if (cancelled) {
      ctrl.dispose();
      return undefined;
    }
    controllerRef.current = ctrl;
    ctrl.setLightingRemote(loadLightingRemote());
    ctrl.setCareerEnergyRatio?.(careerEnergyRatio);
    ctrl.setCourses(coursesRef.current);
    ctrl.setTvPicture(shopTvPictureRef.current);

    // Populate the 3D Glass Jewelry-Case Lockers strictly with live Shopify jersey cutouts
    if (typeof ctrl.setShowroomCatalog === 'function') {
      ctrl.setShowroomCatalog(lockerJerseySpecsRef.current);
    }
    ctrl.setVisits(siteVisitsRef.current ?? null);
    ctrl.setIpodColor(ipodThemeRef.current);
    ctrl.setRuntimeSync(houseSyncRef.current);
    let feedsActive = true;
    let stopSchedule: (() => void) | null = null;
    let stopAds: (() => void) | null = null;
    let stopPrice: (() => void) | null = null;
    // Defer non-critical background feeds until the 3D scene has booted and painted smoothly
    const feedsTimer = window.setTimeout(() => {
      if (!feedsActive || controllerRef.current !== ctrl) return;
      void fetchSocialMetrics().then((metrics) => {
        if (metrics && controllerRef.current === ctrl) ctrl.setSocialStats(metrics);
      });
      void fetchWallVideos(COVER_COUNT).then((videos) => {
        if (videos.length > 0 && controllerRef.current === ctrl) {
          setWallVideos(videos);
          ctrl.setWallVideos(videos);
        }
      });
      void fetchBiggsPosts().then(({ posts, videos }) => {
        if (controllerRef.current === ctrl) ctrl.setPosts(posts, videos);
      });
      stopSchedule = watchLiveSchedule((schedule) => {
        if (controllerRef.current !== ctrl) return;
        ctrl.setSchedule(schedule);
        setTourPins(tourStops(schedule.pins));
      });
      // Expired ads come down automatically; an active $3,000 takeover owns all spaces with zero competing ads
      stopAds = watchVillaAds((all) => {
        allVillaAdsRef.current = all;
        const up = resolveVisibleVillaAds(all, Date.now(), adContextRef.current);
        setVillaAds(up);
        if (controllerRef.current === ctrl) ctrl.setAds(up);
      });
      stopPrice = watchBtcPrice((price) => {
        setBtcPrice(price);
        if (controllerRef.current === ctrl) ctrl.setBtcPrice(price);
      });
    }, 1200);

    return () => {
      feedsActive = false;
      window.clearTimeout(feedsTimer);
      stopSchedule?.();
      stopAds?.();
      stopPrice?.();
      ctrl.dispose();
      controllerRef.current = null;
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (quickWaitTimerRef.current) window.clearTimeout(quickWaitTimerRef.current);
      if (socialBootTimerRef.current) window.clearTimeout(socialBootTimerRef.current);
    };
    };
    let startTimer = 0;
    const startRaf = window.requestAnimationFrame(() => {
      startTimer = window.setTimeout(() => {
        void initScene()
          .then((cleanup) => {
            if (cancelled) {
              cleanup?.();
              return;
            }
            innerCleanup = cleanup;
            if (!cleanup) return;
            // Reveal right after the first rendered frame paints so mobile opens fast
            requestAnimationFrame(() => {
              if (!cancelled) setSceneReady(true);
            });
          })
          .catch(() => {
            if (!cancelled) setWebglUnavailable(true);
          });
      }, weakGpu ? 40 : 0);
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(startRaf);
      window.clearTimeout(startTimer);
      innerCleanup?.();
    };
    // Mount once (or on explicit retry); subsequent updates flow via controller methods below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglRetrySeq, sceneStarted]);

  // Populate 3D Glass Jewelry-Case Locker bays whenever live Shopify jersey catalog updates
  useEffect(() => {
    controllerRef.current?.setShowroomCatalog?.(lockerJerseySpecs);
  }, [lockerJerseySpecs]);

  // Sync live site runtime status into the 3D scene
  const houseSync = runtimeSync;
  const houseSyncRef = useRef(houseSync);
  houseSyncRef.current = houseSync;
  useEffect(() => {
    controllerRef.current?.setRuntimeSync(houseSync);
  }, [houseSync]);

  // His iPods are the colour of the one on the site
  const ipodTheme = useIpodColor();
  const ipodThemeRef = useRef(ipodTheme);
  ipodThemeRef.current = ipodTheme;
  useEffect(() => {
    controllerRef.current?.setIpodColor(ipodTheme);
  }, [ipodTheme]);

  // One thing with sound at a time. An iPhone stops whichever was first, and the two would keep stopping each other
  const musicOn = houseSync.isPlayingMusic;
  const tvOn = shopTvState.powered && !shopTvState.muted;
  const soundWas = useRef({ music: false, tv: false });
  useEffect(() => {
    const was = soundWas.current;
    soundWas.current = { music: musicOn, tv: tvOn };
    if (!musicOn || !tvOn) return;
    if (!was.music) handleShopTvStateChange({ ...shopTvState, muted: true });
    else audioRef.current?.onTogglePlay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [musicOn, tvOn]);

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

  const holdingFolder = Boolean(snapshot.holdingBookingFolder);
  holdingFolderRef.current = holdingFolder;
  useLayoutEffect(() => {
    if (holdingFolder && quickWaitRef.current) startQuickBooking(quickWaitRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holdingFolder]);
  useEffect(() => {
    if (!holdingFolder) setFolderTab(null);
  }, [holdingFolder]);

  // Keep clothing HUD strictly tied to active clothing interaction.
  // Keep joystick visible while playing radio music so Biggs can keep walking around (only hide for full-hand iPod).
  const joystickShown =
    !hudHidden && !isPanelOpen && !quickBooking && !snapshot.holdingBookingFolder && !biggsMenu && !bagDrawerOpen && !lookbookOpen && !careerTab && activeAudioDevice !== 'ipod' && !snapshot.driving;
  const [jogOn, setJogOn] = useState(false);
  const moveBiggs = useCallback((x: number, y: number) => controllerRef.current?.setJoystick(x, y), []);
  const pickNavDestination = useCallback((id: string | null) => controllerRef.current?.setNavDestination(id), []);
  const dropNavWaypoint = useCallback((at: [number, number] | null) => controllerRef.current?.setNavWaypoint(at), []);
  const grabJoystick = useCallback(() => {
    setShowHint(false);
    setActiveAudioDevice((cur) => (cur === 'radio' ? null : cur));
    onTriggerHaptic?.(8);
  }, [onTriggerHaptic]);
  const toggleJog = useCallback(() => {
    setJogOn((prev) => {
      const next = !prev;
      controllerRef.current?.setJogging(next);
      return next;
    });
    setShowHint(false);
    onTriggerHaptic?.(8);
  }, [onTriggerHaptic]);
  useEffect(() => {
    if (!joystickShown && jogOn) {
      setJogOn(false);
      controllerRef.current?.setJogging(false);
    }
  }, [joystickShown, jogOn]);

  const isClothingHudVisible =
    clothingHudActive &&
    !bagDrawerOpen &&
    Boolean(selectedProduct && selectedSpec) &&
    Boolean(snapshot.holdingItemId);

  const handleOpenShowroomShop = useCallback((tab: 'browse' | 'bag' = 'browse') => {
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onTriggerHaptic, shopProducts, selectedProduct]);

  const openBagFromTopHud = useCallback(() => handleOpenShowroomShop('bag'), [handleOpenShowroomShop]);
  const openCareerTab = useCallback(
    (tab: CareerTab) => {
      onTriggerHaptic?.(8);
      setBagDrawerOpen(false);
      setLookbookOpen(false);
      setCareerNotice(null);
      setCareerTab(tab);
    },
    [onTriggerHaptic]
  );
  const toggleHudHidden = useCallback(() => {
    onTriggerHaptic?.(6);
    setHudHidden((prev) => !prev);
  }, [onTriggerHaptic]);
  const closeFromTopHud = useCallback(() => {
    onTriggerHaptic?.(8);
    onClose();
  }, [onTriggerHaptic, onClose]);
  const handleToggleCutaway = useCallback(() => {
    onTriggerHaptic?.(8);
    const next = !cutaway;
    setCutaway(next);
    controllerRef.current?.setCutaway(next);
    pushToast(next ? 'Walls & roof hidden · Open house view' : 'Walls & roof restored');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cutaway, onTriggerHaptic]);

  const showCamera = (preset: CameraPreset) => {
    // The billboard stands on the roof, so bring the roof back to see it
    if (preset === 'billboard' && cutaway) {
      setCutaway(false);
      controllerRef.current?.setCutaway(false);
    }
    setCameraPreset(preset);
    controllerRef.current?.setCameraPreset(preset);
  };

  const playIronMeridian = () => {
    onTriggerHaptic?.(12);
    if ((snapshot.povMode ?? 'third-person') === 'third-person') showCamera('game-tv');
    setIronMeridian('turning');
  };

  const closeIronMeridian = () => {
    onTriggerHaptic?.(6);
    setIronMeridian('off');
    if ((snapshot.povMode ?? 'third-person') === 'third-person') showCamera('mancave');
  };

  const handleCameraPreset = (preset: CameraPreset) => {
    onTriggerHaptic?.(6);
    showCamera(preset);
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

  const view = snapshot.view ?? 'house';
  const handleSetView = (next: VillaView) => {
    onTriggerHaptic?.(8);
    controllerRef.current?.setView(next);
  };

  /** Picked off the bar's menu: Biggs goes there, or it opens */
  const handleHouseMenu = (id: HouseMenuId) => {
    setHouseMenuOpen(false);
    playIpodSound('select');
    const villa = controllerRef.current;
    const prop: Partial<Record<HouseMenuId, StudioSet>> = {
      cave: 'cave',
      dive: 'dive',
      donut: 'selfie',
      gym: 'treadmill',
      pool: 'pool',
      river: 'swim',
      runway: 'stage',
      daybed: 'daybed',
      fire: 'fire',
    };
    const set = prop[id];
    if (set) {
      onTriggerHaptic?.(8);
      setClothingHudActive(false);
      setActivityMode('showroom');
      villa?.goToStudio(set);
    } else if (id === 'shop' || id === 'closet' || id === 'museum') {
      handleGoTo(id);
    } else if (id === 'library') {
      onTriggerHaptic?.(8);
      setActivityMode('window');
      villa?.goToLibrary();
    } else if (id === 'sofa') {
      villa?.goToRoof('sit');
    } else if (id === 'ledge' || id === 'garage') {
      handleGoTo(id);
    } else if (id === 'blankRoom') {
      setActivityMode('showroom');
      villa?.goToBlankRoom();
    } else if (id === 'clock') {
      setActivityMode('showroom');
      villa?.goToClock();
    } else if (id === 'globe') {
      setActivityMode('window');
      villa?.goToGlobe();
    } else if (id === 'ipod') {
      villa?.playMusic();
    } else if (id === 'radio') {
      villa?.playRadio();
    } else if (id === 'smooth') {
      onTriggerHaptic?.(8);
      villa?.haveADrink();
    } else if (id === 'bookme') {
      villa?.showBookingFolder();
    } else if (id === 'calendar' || id === 'map') {
      handleGoTo(id);
    } else if (id === 'pc') {
      villa?.openStudioPc();
    } else if (id === 'bio' || id === 'newsletter') {
      setPage({ id });
    } else if (id === 'lookbook') {
      setLookbookOnCover(true);
      setLookbookOpen(true);
    } else if (id === 'field') {
      setActivityMode('showroom');
      villa?.playSquadBattle();
    } else if (id === 'billboard') {
      handleCameraPreset('billboard');
      setAdSpace('billboard');
    } else {
      handleCameraPreset('bitcoin');
      setBitcoinOpen(true);
    }
  };

  const handleGoTo = (place: VillaPlace) => {
    onTriggerHaptic?.(8);
    setClothingHudActive(false);
    if (place === 'shop') {
      setActivityMode('showroom');
      setCameraPreset('showroom');
      controllerRef.current?.enterShowroomShop(0);
    } else if (place === 'studio') {
      setActivityMode('showroom');
      setCameraPreset('ugc');
      controllerRef.current?.goToStudio();
    } else if (place === 'garage') {
      setActivityMode('showroom');
      setCameraPreset('truck');
      controllerRef.current?.goToGarage();
    } else if (place === 'yard') {
      setActivityMode('showroom');
      setCameraPreset('patio');
      controllerRef.current?.goToYard();
    } else if (place === 'vip') {
      setActivityMode('lounge');
      setCameraPreset('vip-lounge');
      controllerRef.current?.goToVipLounge();
    } else if (place === 'closet') {
      setActivityMode('window');
      setCameraPreset('closet');
      controllerRef.current?.goToCloset();
    } else if (place === 'calendar' || place === 'map') {
      setActivityMode('window');
      setCameraPreset(place);
      controllerRef.current?.goToSchedule(place);
    } else if (place === 'roof') {
      setActivityMode('window');
      setCameraPreset('roof');
      controllerRef.current?.goToRoof('bar');
    } else if (place === 'ledge') {
      setActivityMode('window');
      setCameraPreset('ledge');
      controllerRef.current?.goToRoof('stand');
    } else if (place === 'front') {
      setActivityMode('showroom');
      setCameraPreset('front-door');
      controllerRef.current?.goToFrontDoor();
    } else if (place === 'museum') {
      setActivityMode('window');
      setCameraPreset('photos');
      controllerRef.current?.goToMuseum();
    } else {
      setActivityMode('window');
      setCameraPreset('upstairs');
      controllerRef.current?.goToFloor('upstairs');
    }
  };

  /** He puts on the piece he's holding, right where he is */
  const handleTryOnSelected = () => {
    if (selectedProduct) openCloset({ itemId: selectedProduct.itemId });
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

  const bagPiece = (product: ShopProduct, size: string) => {
    onTriggerHaptic?.(12);
    const nextBag = addWardrobeItemToStorefrontBag(shopProductToWardrobeItem(product), size, 1);
    setBagItems(nextBag);
    controllerRef.current?.setShoppingBagState(getStorefrontBagCount(nextBag), true);
    pushToast(`Bagged ${product.title} (${formatSizeLabel(product.itemId, size)})`);
  };
  const handleAddSelectedToBag = () => {
    if (!selectedProduct || !activeVariant || !activeVariant.available) return;
    bagPiece(selectedProduct, activeVariant.size);
    setJustAddedId(selectedProduct.itemId);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === selectedProduct.itemId ? null : curr));
    }, 1300);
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
        else if (activeExhibit) closeExhibit();
        else if (page) closePage();
        else if (socialOpen) closeSocial();
        else if (booking) closeBooking();
        else if (socialLink) setSocialLink(null);
        else if (adSpace) setAdSpace(null);
        else if (bitcoinOpen) setBitcoinOpen(false);
        else if (houseMenuOpen) setHouseMenuOpen(false);
        else if (libraryAt !== null) closeLibrary();
        else if (globeAt !== null) leaveGlobe();
        else if (cityAt !== null) leaveCity();
        else if (squadBattleOpen) closeSquadBattle();
        else if (ironMeridianOpen) closeIronMeridian();
        else if (careerTab) setCareerTab(null);
        else if (isDressUpOpen) closeDressUp();
        else if (closet) closeCloset();
      }
      return;
    }
    if (e.key === 'Escape') {
      if (activeAudioDevice) {
        setActiveAudioDevice(null);
        controllerRef.current?.setAudioInteraction?.(null);
        return;
      }
      if (snapshot.holdingBookingFolder) {
        e.preventDefault();
        if (folderTab) openFolderTab(null);
        else controllerRef.current?.putAwayBookingFolder();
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
    const views: VillaView[] = ['behind', 'facing', 'eyes', 'house'];
    if (['1', '2', '3', '4'].includes(e.key)) {
      handleSetView(views[Number(e.key) - 1]);
      return;
    }
    if (e.key.toLowerCase() === 'v') {
      handleSetView(views[(views.indexOf(view) + 1) % views.length]);
      return;
    }
    if (e.key === '+' || e.key === '=') {
      controllerRef.current?.zoomCamera('in');
      return;
    }
    if (e.key === '-' || e.key === '_') {
      controllerRef.current?.zoomCamera('out');
      return;
    }
    if (e.key.toLowerCase() === 'h') {
      setHudHidden((prev) => !prev);
      return;
    }
    if (e.key.toLowerCase() === 'x') {
      handleToggleCutaway();
      return;
    }
    if (lastPromptLabelRef.current && e.key.toLowerCase() === 'e') {
      controllerRef.current?.usePrompt();
      return;
    }
    if (snapshot.driving) {
      const k = e.key.toLowerCase();
      if (k === 'c') {
        onTriggerHaptic?.(6);
        playIpodSound('select', { enabled: loadIpodClickerEnabled() });
        controllerRef.current?.toggleDriverPov();
        return;
      }
      if (e.key === '[' || e.key === ']') {
        onTriggerHaptic?.(6);
        playIpodSound('radioStatic', { enabled: loadIpodClickerEnabled(), dir: e.key === ']' ? 1 : -1 });
        if (e.key === ']') audioRef.current?.onNextTrack();
        else audioRef.current?.onPrevTrack();
        return;
      }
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
      ? [{ id: 'phone', label: 'VIP Phone', icon: Smartphone, onPick: onOpenSocialApp }]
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
      id: 'squads',
      label: 'Star Struck',
      icon: Swords,
      onPick: () => {
        setClothingHudActive(false);
        setActivityMode('showroom');
        setCameraPreset('backyard');
        controllerRef.current?.playSquadBattle();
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
    {
      id: 'studio',
      label: 'TheWclubbiggs VIP',
      icon: Camera,
      onPick: () => {
        setClothingHudActive(false);
        setActivityMode('showroom');
        setCameraPreset('ugc');
        controllerRef.current?.goToStudio();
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
    { id: 'drink', label: 'Some Smooth', icon: CupSoda, onPick: () => controllerRef.current?.haveADrink() },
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
        className="relative z-[1] w-full h-full touch-none cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D Biggs Architectural Villa"
      />

      {sceneStarted && !sceneReady && !webglUnavailable && (
        <div
          role="status"
          aria-label="Loading Biggs's 3D house"
          className="pointer-events-none fixed inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#0B2325] text-white"
        >
          <div aria-hidden="true" className="w-10 h-10 rounded-full border-2 border-white/20 border-t-[#F4D482] animate-spin motion-reduce:animate-none" />
          <p className="text-sm font-bold tracking-wide">Building Biggs&apos;s house…</p>
          <p className="text-xs text-white/60 px-8 text-center">First load pulls the 3D rooms in — a few seconds on phone data.</p>
        </div>
      )}

      {!sceneStarted && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/92 px-6 text-center text-white">
          <div className="max-w-sm rounded-2xl border border-white/15 bg-slate-900 p-6 shadow-2xl space-y-3">
            <h2 className="text-base font-extrabold tracking-tight">Biggs&apos;s 3D House — Light Mode</h2>
            <p className="text-xs text-white/70 leading-relaxed">This computer&apos;s graphics are older, so the house won&apos;t auto-start and freeze the page. Tap below when ready — it loads in light mode.</p>
            <button type="button" onClick={() => setSceneStarted(true)} className="min-h-[44px] px-5 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer">Start 3D House</button>
          </div>
        </div>
      )}
      {webglUnavailable && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/92 px-6 text-center text-white">
          <div className="max-w-sm rounded-2xl border border-white/15 bg-slate-900 p-6 shadow-2xl space-y-3">
            <h2 className="text-base font-extrabold tracking-tight">3D Graphics Paused</h2>
            <p className="text-xs text-white/70 leading-relaxed">
              {contextLossCountRef.current >= 2 ? 'Graphics paused twice on this computer. Refresh the page, or close other tabs and try again — retrying in a loop can freeze it.' : 'Your browser temporarily paused WebGL graphics for this tab. Retry below or refresh to restore Biggs\'s 3D House.'}
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              {contextLossCountRef.current < 2 && (<button
                type="button"
                onClick={() => {
                  setWebGLContextBlocked(false);
                  setWebglRetrySeq((n) => n + 1);
                }}
                className="min-h-[44px] px-4 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer transition-colors"
              >
                Retry 3D View
              </button>)}
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[44px] px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer transition-colors"
              >
                Refresh Page
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Career level & energy live in the top bar; tapping Biggs opens his choices directly without floating clutter over his head */}

      {/* 1ST-PERSON PRECISION FOCUS RETICLE — Subtle dot that highlights interactive props in view */}
      {snapshot.povMode === 'first-person' && !hudHidden && !bagDrawerOpen && !lookbookOpen && !careerTab && !isPanelOpen && (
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

      {!hudHidden && !isPanelOpen && !quickBooking && !bagDrawerOpen && !lookbookOpen && !careerTab && !closet && !showtime && (
        <>
          <Suspense fallback={null}>
            <CityMiniMap
              hudRef={driveHudRef}
              expanded={gpsOpen}
              onExpandedChange={setGpsOpen}
              onPickDestination={pickNavDestination}
              onDropWaypoint={dropNavWaypoint}
              onTriggerHaptic={onTriggerHaptic}
              drivingCarName={snapshot.driving?.name ?? null}
            />
          </Suspense>
          {(snapshot.driving || snapshot.cityWalk) && !gpsOpen && (
            <button
              type="button"
              aria-label="Recenter camera behind you"
              onClick={() => {
                onTriggerHaptic?.(6);
                controllerRef.current?.recenterCamera();
              }}
              className="pointer-events-auto fixed right-3 top-[calc(env(safe-area-inset-top,0px)+216px)] z-20 min-h-[44px] min-w-[44px] rounded-full bg-[#0C3A3D]/92 border border-white/25 text-white text-base font-bold shadow cursor-pointer active:scale-95"
            >
              ◎
            </button>
          )}
        </>
      )}

      {/* GAMEPLAY HUD — portrait/HP/Lv top-left (only level display), Nashville clock top-right */}
      {!hudHidden && !isPanelOpen && !quickBooking && !bagDrawerOpen && !lookbookOpen && !careerTab && !closet && !showtime && (
        <GameplayHud
          level={careerProgress.level}
          tierId={careerTier.id}
          xpPct={careerXpPct}
          energy={careerLive.energy}
          maxEnergy={careerMaxEnergy}
          location={snapshot.statusText}
          skyLabel={snapshot.skyLabel}
          isDarkSky={isDarkSky}
        />
      )}

      {/* WHAT HE CAN DO WHERE HE'S STANDING — sits cleanly above HUD controls */}
      <div
        ref={promptRef}
        className="fixed top-0 left-0 z-[28] pointer-events-none"
        style={{
          willChange: 'transform',
          visibility: hasPrompt && !hudHidden && !biggsMenu && !isPanelOpen && !gpsOpen ? 'visible' : 'hidden',
        }}
      >
        {promptUi && (
          <div key={promptUi.choices ? 'choices' : promptUi.disabled ? 'status' : promptUi.secondary ? 'dual' : 'single'} className="villa-prompt-in flex flex-col items-center gap-1.5 sm:gap-2 w-max max-w-[calc(100vw-24px)] -translate-x-1/2 -translate-y-full">
            {promptUi.choices && (
              <div className="flex flex-wrap justify-center items-center gap-1.5 sm:gap-2">
                {promptUi.choices.map((choice, i) => (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => {
                      onTriggerHaptic?.(10);
                      controllerRef.current?.usePromptChoice(i);
                    }}
                    className="pointer-events-auto min-h-[38px] sm:min-h-[46px] min-w-[72px] sm:min-w-[92px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl bg-[#0C3A3D]/95 text-white text-[11.5px] sm:text-sm font-extrabold whitespace-nowrap shadow-[0_6px_18px_rgba(0,0,0,0.4)] border border-white/25 active:scale-95 transition-transform cursor-pointer"
                  >
                    {choice}
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={promptUi.disabled}
              aria-disabled={promptUi.disabled || undefined}
              onClick={() => {
                onTriggerHaptic?.(8);
                controllerRef.current?.usePrompt();
              }}
              className={`pointer-events-auto min-h-[36px] sm:min-h-[44px] min-w-[44px] px-3 sm:px-3.5 py-1 rounded-xl bg-white/95 text-[#0C3A3D] text-[11px] sm:text-xs font-bold whitespace-nowrap shadow-[0_4px_14px_rgba(0,0,0,0.3)] flex items-center gap-1.5 active:scale-95 transition-transform ${
                promptUi.disabled ? 'opacity-85 cursor-default' : 'cursor-pointer'
              }`}
            >
              {!promptUi.disabled && (
                <kbd className="hidden md:inline-flex w-4 h-4 items-center justify-center rounded bg-[#0C3A3D] text-white text-[10px] font-bold">
                  E
                </kbd>
              )}
              <span>{promptUi.label}</span>
            </button>
            {promptUi.secondary && (
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic?.(8);
                  controllerRef.current?.useSecondaryPrompt();
                }}
                className="pointer-events-auto min-h-[44px] min-w-[44px] px-3 py-1 rounded-xl bg-[#0C3A3D]/90 text-white/95 text-xs font-bold whitespace-nowrap shadow-[0_4px_14px_rgba(0,0,0,0.3)] flex items-center active:scale-95 transition-transform cursor-pointer"
              >
                {promptUi.secondary}
              </button>
            )}
            </div>
          </div>
        )}
      </div>

      {/* BIGGS'S CHOICES — a ring around him when he's tapped */}
      {biggsMenu && !isPanelOpen && (
        <BiggsMenu x={biggsMenu.x} y={biggsMenu.y} choices={biggsChoices} onPicked={() => setBiggsMenu(null)} onClose={dismissBiggsMenu} />
      )}

      {/* TOP BAR — DECLUTTERED MOBILE-FIRST HUD WITH ZEN MODE */}
      {(() => {
        const readyDrops = countReadyDrops(careerLive);
        const formattedWs =
          availableWs >= 10000
            ? `${(availableWs / 1000).toFixed(1).replace(/\.0$/, '')}K`
            : availableWs.toLocaleString();
        if (quickBooking || closet || showtime || cityAt !== null) return null; // these have their own way out, and this would sit on his head
        return (
          <VillaTopHud
            statusText={snapshot.statusText}
            statusSwatchClass={statusDotColor}
            isDarkSky={isDarkSky}
            glassSurface={glassSurface}
            pillIdle={pillIdle}
            skyLabel={snapshot.skyLabel}
            cutaway={cutaway}
            bagCount={bagCount}
            bagDrawerOpen={bagDrawerOpen}
            hudHidden={hudHidden || activeAudioDevice === 'ipod'}
            careerTierId={careerTier.id}
            careerEnergy={careerLive.energy}
            careerMaxEnergy={careerMaxEnergy}
            careerEnergyRatio={careerEnergyRatio}
            careerMoneyText={formatMoney(careerLive.money, true).replace(/^\$/, '')}
            formattedWs={formattedWs}
            readyDrops={readyDrops}
            energyTooltip={`Energy ${careerLive.energy}/${careerMaxEnergy}`}
            onOpenCareer={openCareerTab}
            onToggleCutaway={handleToggleCutaway}
            onOpenBag={openBagFromTopHud}
            onToggleHudHidden={toggleHudHidden}
            onClose={closeFromTopHud}
          />
        );
      })()}

      {/* SUBTLE CENTER FEEDBACK TOAST OR INTERACTION HINT */}
      {!hudHidden && (toast || showHint) && !quickBooking && !isPanelOpen && (
        <div
          className={`pointer-events-none fixed left-1/2 -translate-x-1/2 z-20 px-4 w-max max-w-[90vw] transition-transform ${
            bagDrawerOpen
              ? 'bottom-[280px] md:bottom-[260px]'
              : activeAudioDevice && !onOpenIpodWidget
              ? 'bottom-[250px] md:bottom-[230px]'
              : isClothingHudVisible
              ? 'bottom-[200px] md:bottom-[142px]'
              : activeAudioDevice
              ? 'bottom-[152px] md:bottom-[104px]'
              : joystickShown
              ? 'bottom-[152px] md:bottom-20'
              : 'bottom-[108px] md:bottom-20'
          }`}
        >
          <div
            className={`border rounded-full px-3 py-1 text-[11px] font-medium shadow-md ${glassSurface}`}
          >
            {toast ??
              (snapshot.driving
                ? snapshot.driving.arriving
                  ? `Chauffeur arriving in the ${snapshot.driving.name} · Biggs rides passenger`
                  : snapshot.driving.driverPov
                    ? `${snapshot.driving.name} · Passenger POV · drag to look · C chase`
                    : `Chauffeur has the ${snapshot.driving.name} · Biggs rides passenger · tap map for destination`
                : isClothingHudVisible
                ? 'Press E to Try On · F to Flip · Q to Put Down & Roam'
                : snapshot.povMode === 'first-person'
                ? 'Stick walks, drag to look around, tap up high for choices'
                : snapshot.povMode === 'second-person'
                ? 'Stick walks, drag to look around, tap Biggs or a floating icon'
                : 'Stick walks Biggs · tap him or anything in the house')}
          </div>
        </div>
      )}

      {/* INDEPENDENT BOTTOM-LEFT JOYSTICK + JOG TOGGLE — anchored to corner so bottom action bars never push it over Biggs */}
      {joystickShown && !closet && !showtime && (
        <>
          {!snapshot.readingWall && (
            <button
              type="button"
              onClick={toggleJog}
              aria-pressed={jogOn}
              aria-label={jogOn ? 'Stop jogging' : 'Toggle jog'}
              title="Jog (or hold Shift)"
              className={`pointer-events-auto fixed left-2.5 sm:left-4 bottom-[calc(env(safe-area-inset-bottom,0px)+192px)] sm:bottom-[calc(env(safe-area-inset-bottom,0px)+240px)] z-20 min-w-[64px] h-9 px-3 rounded-full border text-[11px] font-black uppercase tracking-wider select-none cursor-pointer active:scale-95 transition-all whitespace-nowrap ${
                jogOn
                  ? 'bg-[#0C3A3D] text-[#F4D482] border-[#D8B15A] shadow-[0_6px_18px_rgba(0,0,0,0.35)]'
                  : isDarkSky
                  ? 'bg-black/40 text-white border-white/30 hover:bg-black/55'
                  : 'bg-white/80 text-[#0C3A3D] border-slate-900/20 shadow-[0_4px_14px_rgba(0,0,0,0.16)] hover:bg-white/95'
              }`}
            >
              {jogOn ? 'Jog ON' : 'Jog'}
            </button>
          )}
          <VillaJoystick
            isDarkSky={isDarkSky}
            small={snapshot.readingWall}
            onMove={moveBiggs}
            onGrab={grabJoystick}
          />
        </>
      )}

      {/* BOTTOM FLOATING DOCK — CONTEXTUAL AUDIO DECK, SINGLE-PIECE HUD, BAG, OR MINIMAL POV/CAMERA */}
      <div
        className={`pointer-events-none fixed ${
          activeAudioDevice && !isIpodWidgetExpanded ? 'bottom-3 md:bottom-5' : 'bottom-3 md:bottom-4'
        } left-0 right-0 z-20 ${closet || showtime ? 'hidden' : 'flex'} flex-col items-center gap-1.5 pl-[96px] pr-2 sm:pl-[132px] sm:pr-4 pb-[env(safe-area-inset-bottom,0px)]`}
      >
        {activeAudioDevice && onOpenIpodWidget && !isIpodWidgetExpanded && (
          <div
            className={`pointer-events-auto flex items-center gap-1 sm:gap-1.5 border rounded-full pl-2 pr-1 py-0.5 sm:pl-2.5 sm:pr-1.5 sm:py-1 shadow-[0_8px_24px_rgba(0,0,0,0.22)] max-w-full ${glassSurface}`}
          >
            <Music2 className="hidden sm:block w-3.5 h-3.5 text-emerald-400 shrink-0" />
            {activeAudioDevice !== 'ipod' && (
            <div className="hidden sm:block min-w-0 max-w-[140px] leading-tight pr-0.5">
              <div className="text-[11px] font-bold truncate">
                {audio?.trackTitle || (activeAudioDevice === 'radio' ? 'WCLUB 717 FM' : 'Classic iPod')}
              </div>
              <div className={`text-[9.5px] font-semibold truncate ${subText}`}>
                {activeAudioDevice === 'radio' ? 'Radio' : 'iPod'}
              </div>
            </div>
            )}
            {audio && activeAudioDevice === 'radio' && (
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
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center cursor-pointer active:scale-95 transition-transform ${pillIdle}`}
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
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center justify-center cursor-pointer active:scale-95 transition-transform shrink-0"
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
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center cursor-pointer active:scale-95 transition-transform ${pillIdle}`}
                >
                  <SkipForward className="w-3.5 h-3.5 fill-current" />
                </button>
              </div>
            )}
            {activeAudioDevice !== 'ipod' && (
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic?.(8);
                onOpenIpodWidget(activeAudioDevice);
              }}
              className={`min-h-[36px] sm:min-h-[40px] px-2.5 sm:px-3 rounded-full text-[11.5px] sm:text-[12.5px] font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${pillIdle}`}
            >
              <span className="sm:hidden">Player</span>
              <span className="hidden sm:inline">Full player</span>
            </button>
            )}
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic?.(8);
                setActiveAudioDevice(null);
                controllerRef.current?.setAudioInteraction?.(null);
              }}
              className="min-h-[36px] sm:min-h-[40px] px-3 sm:px-3.5 rounded-full text-[11.5px] sm:text-[12.5px] font-bold cursor-pointer whitespace-nowrap shrink-0 bg-[#0C3A3D] hover:bg-[#114a4e] text-white"
            >
              {activeAudioDevice === 'radio' ? 'Done' : 'Put it down'}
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
                className={`min-w-[44px] min-h-[44px] -my-1.5 rounded-lg flex items-center justify-center cursor-pointer ${pillIdle}`}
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
                            className={`w-11 h-11 rounded-lg flex items-center justify-center cursor-pointer ${pillIdle}`}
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
                            className={`w-11 h-11 rounded-lg flex items-center justify-center cursor-pointer ${pillIdle}`}
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setBagItems(removeStorefrontBagItem(entry.key))}
                            className="w-11 h-11 rounded-lg flex items-center justify-center cursor-pointer text-rose-500 hover:bg-rose-500/10"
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
          <div className="pointer-events-auto flex flex-col items-center gap-1.5 sm:gap-2 w-full max-w-full sm:max-w-[560px]">
            {/* Compact Single-Piece Info + Inline Size Bar */}
            <div className="flex items-center gap-1.5 sm:gap-2 px-2 py-1.5 rounded-xl bg-[#071b1d]/95 border border-[#d8b15a]/45 text-white shadow-[0_10px_30px_rgba(0,0,0,0.42)] w-full max-w-full sm:w-auto">
              {shopProducts.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleCycleSinglePiece(-1)}
                  className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-white/8 hover:bg-white/18 active:scale-95 flex items-center justify-center text-[#f4d482] transition-all cursor-pointer shrink-0"
                  aria-label="Previous piece"
                  title="Previous piece (←)"
                >
                  <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              )}

              <div className="w-8 h-8 rounded-lg bg-white/95 overflow-hidden flex items-center justify-center shrink-0">
                <img
                  src={getShopThumbUrl(selectedProduct)}
                  alt={selectedProduct.title}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.dataset.fallbackApplied) return;
                    img.dataset.fallbackApplied = '1';
                    img.src = selectedSpec.frontImageUrl;
                  }}
                  className="w-full h-full object-contain p-0.5"
                />
              </div>

              <div className="min-w-0 flex-1 sm:flex-none sm:max-w-[210px] pr-0.5 sm:pr-1">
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
                <div className="flex items-center gap-0.5 sm:gap-1 pl-1 sm:pl-1.5 border-l border-white/15 overflow-x-auto no-scrollbar max-w-[82px] sm:max-w-none shrink-0">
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
                        className={`min-w-[22px] sm:min-w-[26px] h-6 px-1 sm:px-1.5 rounded-md text-[9.5px] sm:text-[10px] font-extrabold uppercase tracking-wide transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed active:scale-95 ${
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
                  className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-white/8 hover:bg-white/18 active:scale-95 flex items-center justify-center text-[#f4d482] transition-all cursor-pointer shrink-0"
                  aria-label="Next piece"
                  title="Next piece (→)"
                >
                  <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              )}
            </div>

            {/* Tactile Game Action Button Strip */}
            <div className="flex items-center justify-center gap-1 sm:gap-2 flex-wrap max-w-full">
              {/* Primary action: he puts it on */}
              <button
                type="button"
                onClick={handleTryOnSelected}
                className="group flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-[#d8b15a] hover:bg-[#e5c372] active:scale-95 text-[#071b1d] text-[10px] sm:text-[11px] font-black uppercase tracking-wider shadow-[0_6px_20px_rgba(0,0,0,0.38)] transition-all cursor-pointer"
                title="Put it on him (E)"
              >
                <span className="hidden sm:inline-flex items-center justify-center w-4 h-4 rounded bg-[#071b1d]/20 text-[9px] font-black">
                  E
                </span>
                <Shirt className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>Try On</span>
              </button>

              {/* Flip Print (only if reverse print exists & holding) */}
              {selectedSpec.backImageUrl && snapshot.holdingItemId === selectedProduct.itemId && (
                <button
                  type="button"
                  onClick={handleToggleFlip}
                  className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-[#071b1d]/95 hover:bg-[#0e3236] active:scale-95 border border-white/20 text-white text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider shadow-[0_6px_20px_rgba(0,0,0,0.35)] transition-all cursor-pointer"
                  title="Flip front / back print (F)"
                >
                  <span className="hidden sm:inline-flex items-center justify-center w-4 h-4 rounded bg-white/15 text-[#f4d482] text-[9px] font-black">
                    F
                  </span>
                  <FlipIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#f4d482]" />
                  <span>Flip</span>
                </button>
              )}

              {/* Add to Bag */}
              <button
                type="button"
                disabled={!activeVariant?.available}
                onClick={handleAddSelectedToBag}
                className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-teal-700 hover:bg-teal-600 active:scale-95 disabled:opacity-45 border border-teal-400/35 text-white text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider shadow-[0_6px_20px_rgba(0,0,0,0.35)] transition-all cursor-pointer"
                title="Add piece to Bag (B)"
              >
                <span className="hidden sm:inline-flex items-center justify-center w-4 h-4 rounded bg-black/25 text-[9px] font-black">
                  B
                </span>
                {justAddedId === selectedProduct.itemId ? (
                  <>
                    <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                    <span>Bagged</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                    <span>Bag</span>
                  </>
                )}
              </button>

              {/* Put Down / Continue Free Roam (Dismisses HUD) */}
              <button
                type="button"
                onClick={handlePutDownAndRoam}
                className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-[#071b1d]/95 hover:bg-rose-950/90 active:scale-95 border border-white/20 text-white/90 text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider shadow-[0_6px_20px_rgba(0,0,0,0.35)] transition-all cursor-pointer"
                title="Put clothes down and continue free roam (Q)"
              >
                <span className="hidden sm:inline-flex items-center justify-center w-4 h-4 rounded bg-white/15 text-[#f4d482] text-[9px] font-black">
                  Q
                </span>
                <ArrowDown className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>{snapshot.holdingItemId ? 'Put Down' : 'Roam'}</span>
              </button>
            </div>
          </div>
        ) : snapshot.holdingBookingFolder && renderBooking ? (
          <BookingFolderHud
            openTab={folderTab}
            onOpenTab={(id) => {
              onTriggerHaptic?.(8);
              playIpodSound('select');
              openFolderTab(id);
            }}
            onPickService={(service) => startQuickBooking({ service })}
            onQuickBooking={() => startQuickBooking()}
            onPutAway={() => {
              onTriggerHaptic?.(6);
              controllerRef.current?.putAwayBookingFolder();
            }}
          />
        ) : snapshot.holdingArtAlbum ? (
          <ArtAlbumHud
            page={snapshot.artAlbumPage ?? 0}
            closeView={Boolean(snapshot.artAlbumCloseView)}
            onTurn={(nextPage) => {
              onTriggerHaptic?.(6);
              controllerRef.current?.turnArtAlbumPage(nextPage);
            }}
            onToggleView={() => {
              onTriggerHaptic?.(8);
              playIpodSound('select');
              controllerRef.current?.toggleArtAlbumView();
            }}
            onOpenFullBook={(plateIdx) => {
              onTriggerHaptic?.(10);
              playIpodSound('select');
              setArtBookPlateIndex(plateIdx);
              setArtBookOpen(true);
            }}
            onRoom={(room) => controllerRef.current?.setArtAlbumRoom(room)}
            onPutDown={() => {
              onTriggerHaptic?.(6);
              controllerRef.current?.putAwayArtAlbum();
            }}
          />
        ) : !hudHidden && activeAudioDevice !== 'ipod' && cityAt === null ? (
          /* Zone-Grouped Room Navigator + Clean Single-Row POV Dock */
          <>
            {snapshot.studioSet && (
              <StudioCamera
                onShoot={() => controllerRef.current?.takePhoto() ?? Promise.resolve(null)}
                leaveLabel={snapshot.studioSet === 'roof' ? 'Walk around' : undefined}
                onLeave={() => {
                  onTriggerHaptic?.(6);
                  if (snapshot.studioSet === 'roof') controllerRef.current?.walkRoof();
                  else controllerRef.current?.leaveStudioSet();
                }}
                onPhotoOpenChange={setStudioPhotoOpen}
                onToast={pushToast}
              />
            )}
            {(() => {
              const showYardGame = snapshot.inYard && !snapshot.studioSet;
              const showClosetAction = snapshot.place === 'closet' && !snapshot.isMoving;
              const showIronMeridian = onManCaveSofa && ironMeridianUp;
              const showVipLounge = (onManCaveSofa || (snapshot.place === 'vip' && !snapshot.isMoving));
              const showKingThroneBook = Boolean(
                snapshot.onKingThrone && !snapshot.holdingArtAlbum && !snapshot.isMoving
              );
              const showRoofControls =
                snapshot.roamingRoof && !snapshot.sittingDown && !snapshot.isMoving;
              const showSitControl =
                !showRoofControls &&
                (snapshot.sittingDown || (snapshot.canSit && !snapshot.isMoving && !snapshot.readingWall));
              if (!showYardGame && !showClosetAction && !showIronMeridian && !showVipLounge && !showKingThroneBook && !showRoofControls && !showSitControl) {
                return null;
              }
              return (
                <div className="pointer-events-auto self-start flex items-center justify-start gap-1.5 flex-wrap max-w-full">
                  {showKingThroneBook && (
                    <button
                      type="button"
                      onClick={() => {
                        onTriggerHaptic?.(8);
                        playIpodSound('select');
                        controllerRef.current?.openArtAlbum();
                      }}
                      className="h-9 sm:h-10 px-3.5 sm:px-4 rounded-full bg-[#d8b15a] hover:bg-[#e5c372] border border-[#081d1f]/40 text-[#071b1d] text-xs sm:text-sm font-black flex items-center gap-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.34)] cursor-pointer active:scale-95 transition-transform"
                    >
                      <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      Hold Art Album
                    </button>
                  )}
                  {showYardGame && (
                    <button
                      type="button"
                      onClick={() => controllerRef.current?.playSquadBattle()}
                      className="h-9 sm:h-10 px-3.5 sm:px-4 rounded-full bg-[#FF7A1A] hover:bg-[#FF8F3D] border border-white/70 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.3)] cursor-pointer active:scale-95 transition-transform"
                    >
                      <Swords className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      Play Star Struck
                    </button>
                  )}
                  {showClosetAction && (
                    <button
                      type="button"
                      onClick={() => controllerRef.current?.goToCloset()}
                      className="h-9 sm:h-10 px-3.5 sm:px-4 rounded-full bg-[#FF7A1A] hover:bg-[#FF8F3D] border border-white/70 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.3)] cursor-pointer active:scale-95 transition-transform"
                    >
                      <Shirt className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      Dress up
                    </button>
                  )}
                  {showIronMeridian && (
                    <button
                      type="button"
                      onClick={playIronMeridian}
                      className="h-9 sm:h-10 px-3.5 sm:px-4 rounded-full bg-[#FF7A1A] hover:bg-[#FF8F3D] border border-white/70 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.3)] cursor-pointer active:scale-95 transition-transform"
                    >
                      <Gamepad2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      Play Iron Meridian
                    </button>
                  )}
                  {showVipLounge && (
                    <button
                      type="button"
                      onClick={() => {
                        onTriggerHaptic?.(10);
                        playIpodSound('select');
                        setPage({ id: 'member' });
                      }}
                      className="h-9 sm:h-10 px-3.5 sm:px-4 rounded-full bg-[#111318] hover:bg-black border border-amber-300/80 text-amber-200 text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.3)] cursor-pointer active:scale-95 transition-transform"
                    >
                      <Crown className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      VIP Membership
                    </button>
                  )}
                  {showRoofControls && (
                    <div className="flex items-center gap-1 p-1 rounded-full bg-[#0b2a2c]/92 border border-[#D3B062]/45 shadow-[0_6px_18px_rgba(0,0,0,0.3)]">
                      {(
                        [
                          ['Roof sofa', () => controllerRef.current?.goToRoof('sit')],
                          ['Go inside', () => controllerRef.current?.leaveStudioSet()],
                        ] as const
                      ).map(([label, go]) => (
                        <button
                          key={label}
                          type="button"
                          onClick={() => {
                            onTriggerHaptic?.(6);
                            go();
                          }}
                          className="h-7 sm:h-8 px-3 rounded-full bg-white/12 hover:bg-white/20 text-white text-xs font-bold whitespace-nowrap cursor-pointer active:scale-95 transition-transform"
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                  {showSitControl && (
                    <button
                      type="button"
                      onClick={() => {
                        onTriggerHaptic?.(6);
                        controllerRef.current?.sitHere();
                      }}
                      className={`h-9 sm:h-10 pl-3 pr-3.5 rounded-full border text-xs font-bold flex items-center gap-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.2)] cursor-pointer active:scale-95 transition-transform ${glassSurface}`}
                    >
                      <Armchair className="w-3.5 h-3.5" />
                      {snapshot.sittingDown ? 'Get up' : snapshot.sitLabel ?? 'Sit'}
                    </button>
                  )}
                </div>
              );
            })()}
            {lightingOpen && !awayFromHouse && !snapshot.driving && (
              <LightingRemote
                state={lighting}
                glassSurface={glassSurface}
                pillIdle={pillIdle}
                pillActive={pillActive}
                onChange={handleLightingChange}
                onClose={() => setLightingOpen(false)}
                onTriggerHaptic={onTriggerHaptic}
              />
            )}
            {snapshot.driving ? (
              <div className={`pointer-events-auto flex items-center gap-1.5 sm:gap-2 rounded-full border px-2.5 sm:px-3 py-1 text-[11px] sm:text-[12px] font-semibold shadow-md max-w-full ${glassSurface}`}>
                <span className="hidden sm:inline truncate max-w-[150px]">Chauffeur · {snapshot.driving.name}</span>
                <button
                  type="button"
                  className="min-h-[40px] sm:min-h-[44px] rounded-full bg-[#0C3A3D] text-[#F4D482] border border-[#D8B15A]/60 px-3 font-extrabold whitespace-nowrap cursor-pointer active:scale-95 transition-transform"
                  onClick={() => {
                    onTriggerHaptic?.(8);
                    setGpsOpen(true);
                  }}
                >
                  Pick place
                </button>
                <button
                  type="button"
                  className={`min-h-[40px] sm:min-h-[44px] rounded-full px-2.5 sm:px-3 font-bold whitespace-nowrap cursor-pointer active:scale-95 transition-transform ${pillIdle}`}
                  onClick={() => {
                    onTriggerHaptic?.(6);
                    controllerRef.current?.toggleDriverPov();
                  }}
                >
                  {snapshot.driving.driverPov ? 'Chase cam' : 'Passenger POV'}
                </button>
              </div>
            ) : !socialOpen ? (
              <VillaHudDock
                view={view}
                isDarkSky={isDarkSky}
                glassSurface={glassSurface}
                pillIdle={pillIdle}
                pillActive={pillActive}
                onSelectView={handleSetView}
                showLighting={!awayFromHouse}
                lightingOpen={lightingOpen}
                onToggleLighting={() => {
                  onTriggerHaptic?.(6);
                  setLightingOpen((open) => !open);
                }}
              />
            ) : null}
          </>
        ) : null}
      </div>

      {/* GETTING DRESSED — in the house, at the mirror or wherever he is. Whatever's tapped goes straight onto him */}
      {closet && !showtime && (
        <Suspense fallback={null}>
        <ClosetSheet
          away={isDressUpOpen}
          clothes={closetClothes}
          worn={worn}
          changing={changing}
          fit={fitNow}
          career={careerLive}
          availableWs={availableWs}
          job={closet.job}
          looks={savedLooks}
          pose={closetPose}
          bagCount={bagCount}
          notice={toast}
          onWear={wearPiece}
          onWearLook={(look) => wearLook(look.itemIds)}
          onUndo={
            fitsBefore.length > 0
              ? () => {
                  const back = fitsBefore[fitsBefore.length - 1];
                  changeFit(back);
                  setFitsBefore(fitsBefore.slice(0, -1));
                }
              : undefined
          }
          onSaveLook={() => {
            onTriggerHaptic?.(10);
            const look: SavedCustomLook = {
              id: `look_${Date.now().toString(36)}`,
              name: `House look ${savedLooks.filter((l) => l.name.startsWith('House look')).length + 1}`,
              colorwayId: 'emerald',
              backdropId: 'studio',
              itemIds: worn,
              createdAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
              publishedToVoting: false,
            };
            persistSavedLooks([look, ...savedLooks]);
            pushToast('Saved to your looks');
          }}
          onPose={(pose) => {
            onTriggerHaptic?.(6);
            setClosetPose(pose);
            controllerRef.current?.poseBiggs(pose);
          }}
          onTurn={(dx) => controllerRef.current?.turnBiggs(dx)}
          onTurnAround={() => {
            onTriggerHaptic?.(6);
            return controllerRef.current?.turnAround() ?? false;
          }}
          onCloseUp={(close) => controllerRef.current?.setDressingClose(close)}
          onRoom={setDressingRoom}
          camera={
            <StudioCamera
              onShoot={() => controllerRef.current?.takePhoto() ?? Promise.resolve(null)}
              onPhotoOpenChange={setStudioPhotoOpen}
              onToast={pushToast}
            />
          }
          sizesFor={(itemId) => {
            const variants = shopProducts.find((p) => p.itemId === itemId)?.variants ?? [];
            return variants
              .filter((v, i) => variants.findIndex((other) => other.size === v.size) === i)
              .map(({ size, available }) => ({ size, available, label: formatSizeLabel(itemId, size) }));
          }}
          onAddToBag={(itemId, size) => {
            const product = shopProducts.find((p) => p.itemId === itemId);
            if (product) bagPiece(product, size);
          }}
          onOpenBag={() => {
            closeCloset();
            setBagDrawerOpen(true);
          }}
          onStartJob={startJob}
          onOpenCareer={() => {
            onTriggerHaptic?.(8);
            setCareerNotice(null);
            setCareerTab('quests');
          }}
          onFullGame={renderDressUp ? () => openDressUp(null) : undefined}
          onClose={closeCloset}
        />
        </Suspense>
      )}

      {/* THE WHOLE DRESS-UP GAME — the runway judges, the other models and the lookbook */}
      {dressUp && renderDressUp && (
        <VillaPanel
          title="Biggs's closet"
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

      {/* PERSISTENT BACKGROUND SHOP TV + 3D-PROJECTED LIVE SCREEN + FULL REMOTE (Stays playing & synced across all POVs!) */}
      <Suspense fallback={null}>
      <ShopTvRemoteModal
        open={shopTvOpen && !awayFromHouse}
        awayFromHouse={awayFromHouse}
        projectedScreenRef={shopTvProjectedElRef}
        suppressMiniVisual={Boolean(
          awayFromHouse ||
            hudHidden ||
            libraryAt !== null ||
            globeAt !== null ||
            cityAt !== null ||
            closet ||
            showtime ||
            dressUp ||
            booking ||
            quickBooking ||
            snapshot.holdingBookingFolder ||
            snapshot.readingWall ||
            lookbookOpen ||
            careerTab ||
            bagDrawerOpen ||
            activeAudioDevice ||
            studioPhotoOpen ||
            Boolean(page) ||
            (activeExhibit &&
              !(activeExhibit.kind === 'video' && activeExhibit.source === 'shop-tv'))
        )}
        tvState={shopTvState}
        onTvStateChange={handleShopTvStateChange}
        onPicture={handleShopTvPicture}
        onOpen={openShopTvRemote}
        onClose={closeExhibit}
        onTriggerHaptic={onTriggerHaptic}
        onRemotePress={(index) => controllerRef.current?.pressRemoteButton(index)}
        showIronMeridian={onManCaveSofa}
        onPickIronMeridian={() => { closeExhibit(); playIronMeridian(); }}
        onAdvertise={() => {
          closeExhibit();
          setAdSpace('shop-tv');
        }}
      />
      </Suspense>

      <Suspense fallback={null}>
      {activeExhibit &&
        !(activeExhibit.kind === 'video' && activeExhibit.source === 'shop-tv') && (
        /* IN-ROOM MUSEUM PHOTO & VIDEO WALL VIEWER (Keeps 3D villa live behind it!) */
        <VillaExhibitLightbox
          selection={activeExhibit}
          wallVideos={wallVideos}
          onClose={closeExhibit}
          onOpenArtBook={() => {
            setActiveExhibit(null);
            setArtBookOpen(true);
          }}
          onOpenFullVisuals={
            renderPage
              ? (itemId) => {
                  setActiveExhibit(null);
                  setPage({ id: 'media', item: itemId });
                }
              : undefined
          }
          onTriggerHaptic={onTriggerHaptic}
        />
      )}
      {artBookOpen && (
        <ArtPhotoBook
          initialPlateIndex={artBookPlateIndex}
          onClose={() => {
            onTriggerHaptic?.(6);
            setArtBookOpen(false);
            setArtBookPlateIndex(undefined);
          }}
          onTurn={() => {
            onTriggerHaptic?.(6);
            playIpodSound('click');
          }}
        />
      )}

      {/* BIO-WALL SOCIALS — the plaque opens this inside the house; leaving takes the labelled tap below */}
      {socialLink && !booking && (
        <section
          role="dialog"
          aria-label={`${socialLink.label} on the bio wall`}
          className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-lg rounded-t-2xl sm:rounded-2xl sm:bottom-4 border-2 border-[#E5C158] bg-[#0C3A3D] text-white shadow-[0_-12px_40px_rgba(0,0,0,0.35)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-extrabold leading-tight break-words">{socialLink.label}</h2>
              <p className="mt-0.5 text-sm text-white/80 break-all">{socialLink.href.replace(/^https:\/\/(www\.)?/, '')}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic?.(6);
                setSocialLink(null);
              }}
              aria-label="Stay in the house"
              className="w-11 h-11 -mt-1 -mr-1 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 active:scale-95 transition-transform cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="mt-3 flex flex-col sm:flex-row gap-2">
            <a
              href={socialLink.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onTriggerHaptic?.(10)}
              className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#F4D482] hover:bg-[#FFE3A0] text-[#0C3A3D] text-sm font-extrabold flex items-center justify-center gap-2"
            >
              <span>Open {socialLink.label} — leaves the house</span>
              <ArrowUpRight className="w-4 h-4 shrink-0" />
            </a>
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic?.(8);
                setSocialLink(null);
                if (renderPage) setPage({ id: 'bio' });
              }}
              className="flex-1 min-h-[48px] px-4 rounded-xl border-2 border-white/40 hover:bg-white/10 text-sm font-bold cursor-pointer"
            >
              {renderPage ? 'Read his bio in the house' : 'Stay in the house'}
            </button>
          </div>
        </section>
      )}

      {/* AD SPACES — who's on the billboard or sign, and how to rent it */}
      {adSpace && !booking && (
        <VillaAdSheet
          spaceId={adSpace}
          ads={villaAds}
          onSelect={(spaceId) => {
            onTriggerHaptic?.(6);
            setAdSpace(spaceId);
            if (spaceId !== 'vip-phone') handleCameraPreset(spaceId);
          }}
          onVisit={(href) => {
            onTriggerHaptic?.(10);
            // The sheet's button names the destination; only a real web
            // address may leave the house, never a script or app scheme
            let url: URL;
            try {
              url = new URL(href);
            } catch {
              pushToast("That sponsor's website link isn't right.");
              return;
            }
            if (url.protocol !== 'https:' && url.protocol !== 'http:') {
              pushToast("That sponsor's website link isn't right.");
              return;
            }
            window.open(url.href, '_blank', 'noopener,noreferrer');
          }}
          onBook={
            renderBooking
              ? (space) => {
                  setAdSpace(null);
                  pullOutQuickBooking({
                    service: { label: `${space.label} ad`, value: space.placement, detail: space.where, group: 'sponsorships' },
                    city: 'Nashville, TN',
                    venue: 'Biggs house',
                  });
                }
              : undefined
          }
          onSendArtwork={renderBooking ? (placement) => openBooking('sponsorships', placement) : undefined}
          onClose={() => {
            onTriggerHaptic?.(6);
            setAdSpace(null);
          }}
        />
      )}

      {/* BITCOIN TIPS — from the billboard on the lawn */}
      {bitcoinOpen && (
        <BitcoinTipSheet
          price={btcPrice}
          onClose={() => {
            onTriggerHaptic?.(6);
            setBitcoinOpen(false);
          }}
        />
      )}

      {/* THE MENU — from the hydration bar on the roof */}
      {houseMenuOpen && (
        <HouseMenuSheet
          hidden={[
            ...(renderBooking ? [] : (['bookme'] as const)),
            ...(renderDayNote ? [] : (['calendar', 'map'] as const)),
            ...(renderPage ? [] : (['bio', 'newsletter'] as const)),
            ...(renderDressUp ? [] : (['closet'] as const)),
            ...(audio ? [] : (['radio', 'ipod'] as const)),
          ]}
          onPick={handleHouseMenu}
          onClose={() => {
            onTriggerHaptic?.(6);
            setHouseMenuOpen(false);
          }}
        />
      )}

      {/* THE IPOD — its own screen and click wheel, on the one in his hand */}
      {activeAudioDevice === 'ipod' && audio && !isIpodWidgetExpanded && !isPanelOpen && (
        <VillaIpod
          audio={audio}
          placeRef={ipodRef}
          onGesture={(kind) => controllerRef.current?.triggerAudioGesture?.(kind)}
          onTriggerHaptic={onTriggerHaptic}
        />
      )}

      {/* THE LIBRARY — his courses on Shopify, from the bookcase in the museum */}
      {libraryAt !== null && (
        <LibrarySheet
          courses={courses}
          index={libraryAt}
          pages={bookPages}
          page={bookPage}
          onTurn={(page) => {
            onTriggerHaptic?.(5);
            setBookPage(page);
            controllerRef.current?.turnPage(page);
          }}
          onRoom={setReadingRoom}
          onPick={(index) => {
            onTriggerHaptic?.(8);
            setLibraryAt(index);
            controllerRef.current?.readCourse(index);
          }}
          onClose={closeLibrary}
        />
      )}

      {/* THE TOUR GLOBE AND THE TOUR MAP — a city on it, what's on there, and booking it */}
      {globeAt !== null && !dayNote && (
        <GlobeSheet
          on={placesOn}
          places={tourPins}
          placeId={globeAt}
          onPick={pickPlace}
          onSpin={(dx, dy) => (placesOn === 'map' ? controllerRef.current?.moveMap(dx, dy) : controllerRef.current?.spinGlobe(dx, dy))}
          onZoom={placesOn === 'map' ? (factor) => controllerRef.current?.zoomMap(factor) : undefined}
          onTap={(x, y) => {
            const id = placesOn === 'map' ? controllerRef.current?.tapMap(x, y) : controllerRef.current?.tapGlobe(x, y);
            if (id) pickPlace(id);
          }}
          onRoom={setPlacesRoom}
          onBook={
            renderBooking
              ? (place) => {
                  leaveGlobe();
                  pullOutQuickBooking(place ? { city: placeName(place) } : {});
                }
              : undefined
          }
          onShowDate={renderDayNote ? (dateKey) => setDayNote(dateKey) : undefined}
          onClose={leaveGlobe}
        />
      )}

      {/* NASHVILLE — out over the city from the telescope on the roof */}
      {cityAt !== null && (
        <CitySheet
          placeId={cityAt}
          onPick={seeCity}
          onTurn={(dx, dy) => controllerRef.current?.turnCity(dx, dy)}
          onZoom={(factor) => controllerRef.current?.zoomCity(factor)}
          onRoom={setCityRoom}
          onClose={leaveCity}
        />
      )}
      </Suspense>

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
              // He writes it down right there, rather than going off to the calendar's own page
              if (renderBooking) pullOutQuickBooking({ date: dateKey });
              else setPage({ id: 'calendar', item: `date:${dateKey}` });
            },
            onBookDate: bookDate,
          })}
        </Suspense>
      )}

      {/* WCLUBBIGGS VIP SOCIAL — inside Biggs's whole in-hand Phone or 2F Studio PC Monitor */}
      {socialDevice && renderSocialApp && (
        <Suspense fallback={null}>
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
          view={view}
          onSelectView={handleSetView}
          vipPhone={{
            skyLabel: snapshot.skyLabel,
            isDarkSky,
            tierId: careerTier.id,
            xpPct: careerXpPct,
            energy: careerLive.energy,
            maxEnergy: careerMaxEnergy,
            wins: profileWinsCount,
            fans: careerLive.fans,
            jobsDone: careerLive.jobsDone,
            location: snapshot.statusText,
            driving: Boolean(snapshot.driving),
            audio,
            wallVideos,
            sponsorAd: villaAds.find((a) => a.spaceId === 'vip-phone') ?? null,
            onBookSponsor: renderBooking
              ? () => {
                  closeSocial();
                  pullOutQuickBooking({
                    service: { label: 'Biggs VIP Phone ad', value: 'Biggs VIP Phone', detail: "On Biggs's VIP phone home screen, every time he pulls it out in the house.", group: 'sponsorships' },
                    city: 'Nashville, TN',
                    venue: 'Biggs house',
                  });
                }
              : undefined,
            onVisitSponsor: (href) => {
              let url: URL;
              try {
                url = new URL(href);
              } catch {
                pushToast("That sponsor's website link isn't right.");
                return;
              }
              if (url.protocol !== 'https:' && url.protocol !== 'http:') {
                pushToast("That sponsor's website link isn't right.");
                return;
              }
              onTriggerHaptic?.(10);
              window.open(url.href, '_blank', 'noopener,noreferrer');
            },
            onTriggerHaptic,
          }}
        >
          {renderSocialApp()}
        </BiggsSocialDeviceOverlay>
        </Suspense>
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
            <Suspense fallback={null}>
            <CareerSheet
              tab={careerTab}
              onTab={(t) => setCareerTab(t)}
              onClose={() => setCareerTab(null)}
              career={careerLive}
              availableWs={availableWs}
              fitScore={fitNow.score}
              fitGrade={fitNow.grade}
              wearingOfficialMerch={fitNow.merch}
              currentFitKey={fitNow.key}
              onDragHandle={() => {}}
              notice={careerNotice}
              onDoJob={(job) => openCloset({ job })}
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
              onOpenWardrobe={() => openCloset()}
              hasSocialProfile={Boolean(memberHandle?.trim())}
              onOpenSocialApp={() => {
                setCareerTab(null);
                onOpenSocialApp?.();
              }}
            />
            </Suspense>
          </div>
        </div>
      )}

      {/* STAR STRUCK: ORANGE VS PURPLE, OUT IN THE BACKYARD */}
      {squadBattleOpen && (
        <div className="fixed inset-0 z-50">
          <Suspense fallback={<div className="w-full h-full bg-[#2A1B4A]" />}>
            <SquadBattleGame onTriggerHaptic={onTriggerHaptic} onClose={closeSquadBattle} />
          </Suspense>
        </div>
      )}

      {/* IRON MERIDIAN, ON THE MAN CAVE'S TV */}
      {ironMeridianOpen && (
        <div className="fixed inset-0 z-50">
          <Suspense fallback={<div className="w-full h-full bg-black" />}>
            <IronMeridianTv url={IRON_MERIDIAN_URL} onClose={closeIronMeridian} />
          </Suspense>
        </div>
      )}

      {/* A JOB — three poses on his own runway, in what he's wearing */}
      {showtime && (
        <div className="fixed inset-0 z-50">
          <Suspense fallback={null}>
          <CareerShowtime
            key={`${showtime.job.id}-${showtime.run}`}
            job={showtime.job}
            onStrike={(hit) => controllerRef.current?.strikeOnStage(hit)}
            onRoom={setDressingRoom}
            onFinish={(poseHits) => handleCareerJob(showtime.job, poseHits, showtime.fit)}
            onTapFeedback={(hit) => onTriggerHaptic?.(hit ? 10 : 4)}
            onAgain={() =>
              cutTo(() => {
                controllerRef.current?.startShow();
                setShowtime((prev) => prev && { ...prev, run: prev.run + 1 });
              })
            }
            onClose={() =>
              cutTo(() => {
                controllerRef.current?.endShow();
                setCloset({ job: null });
                setShowtime(null);
              })
            }
          />
          </Suspense>
        </div>
      )}
      <div
        aria-hidden="true"
        className={`fixed inset-0 z-[60] bg-[#071B1D] pointer-events-none transition-opacity duration-200 ${blink ? 'opacity-100' : 'opacity-0'}`}
      />

      {/* INTERACTIVE LOOKBOOK MAGAZINE DRAWER — Triggered by tapping the 1F Storefront Shelf Magazine */}
      {lookbookOpen && (
        <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center sm:p-4">
          <div
            aria-hidden="true"
            onClick={() => setLookbookOpen(false)}
            className={`absolute inset-0 ${lookbookOnCover ? 'bg-[#121110]/92' : 'bg-[#1B1815]/55'}`}
          />
          {lookbookOnCover ? (
            <Suspense fallback={null}>
              <LookbookMagazine
                onTurn={() => onTriggerHaptic?.(5)}
                onOpenFanFits={() => {
                  onTriggerHaptic?.(8);
                  setLookbookOnCover(false);
                }}
                onDressUp={() => openCloset()}
                onClose={() => {
                  onTriggerHaptic?.(6);
                  setLookbookOpen(false);
                }}
              />
            </Suspense>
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
                  currentEquippedItems={fitPieces}
                  modelBaseId="base-1"
                  onSaveCurrentLook={(name, publishToVoting) => {
                    const created: SavedCustomLook = {
                      id: `look_${Date.now().toString(36)}`,
                      name: name.trim() || 'House look',
                      colorwayId: 'emerald',
                      backdropId: 'studio',
                      itemIds: worn,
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
                    openCloset({ itemId: item.id });
                  }}
                  onEquipLockerBag={() => {
                    setLookbookOpen(false);
                    wearLook(lockerItemIds);
                  }}
                  onOpenFitCheck={() => openCloset()}
                  onLoadLookToDressUp={(look) => {
                    setLookbookOpen(false);
                    wearLook(look.itemIds);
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
