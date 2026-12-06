/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback, useMemo, Suspense } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  Check,
  X,
  Gamepad2,
  Mail,
  Map as MapIcon,
  Menu,
  Search,
  Wifi,
  ArrowLeft,
  Link2,
  MessageCircle,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ScanSearch,
} from 'lucide-react';
import { playIpodSound } from './utils/ipodSounds';
import {
  auth,
  db,
  testConnection,
  handleFirestoreError,
  OperationType,
  getCachedAccessToken,
  isOwnerAdminUser,
  signInWithGoogleCalendar,
  signInWithGoogleCommunity,
  signOutUser,
  ensureGuestAuth,
} from './firebase';
import {
  createGoogleCalendarEvent,
  GoogleCalendarEvent,
} from './services/calendar';
import {
  ACHIEVEMENT_DEFINITIONS,
  BIZ_CONTACT,
  CLUB_QUESTS,
  DAILY_ENGAGEMENT_POINTS_CAP,
  ENGAGEMENT_POINT_REWARDS,
  LISTENER_TASKS,
  castBattleVote,
  computeLevelInfo,
  computeTopTrackFromMap,
  computeXpScore,
  createNewProfileId,
  ensureAndSubscribeMusicBattles,
  evaluateUnlockedAchievements,
  fetchDailySiteStatsHistory,
  fetchListenerProfileById,
  getOrCreateVisitorSessionId,
  getTodayDayKey,
  getTodayEngagementPointsEarned,
  getYesterdayDayKey,
  hasCheckedInToday,
  incrementMentionsSentCount,
  likeTop10List,
  loadDailyActivityMap,
  loadLikedTop10Ids,
  loadLocalListenerProfile,
  loadLocalMemberProfile,
  loadSongRatings,
  loadTop10ListById,
  loadTrackListenMap,
  loadVotedBattleIds,
  markAllMentionsRead,
  markDailyCheckInToday,
  markMentionNotificationRead,
  mergeDailyActivityMaps,
  recordClubExplorerVisit,
  recordSiteVisitOnce,
  recordTodayEngagementPoints,
  recordTodayListenActivity,
  removeActivePresence,
  saveDailyActivityMap,
  saveLikedTop10Ids,
  saveLocalListenerProfile,
  saveSongRating,
  saveTop10ListToFirestore,
  saveTrackListenMap,
  saveVotedBattleIds,
  subscribeActivePresenceRecords,
  subscribeAdminBookings,
  subscribeAdminInquiries,
  subscribeCommunitySuggestions,
  subscribeLeaderboard,
  subscribeMentionNotifications,
  fetchListenerProfileByHandle,
  subscribeRadioAdSlots,
  subscribeRecentTop10Lists,
  subscribeSiteSponsors,
  subscribeSiteVisitStats,
  subscribeTodayDailySiteStats,
  subscribeTourCityRequests,
  upsertActivePresence,
  upsertListenerProfileInFirestore,
} from './services/community';
import {
  normalizeProfileSlug,
  parseProfileSlugFromLocation,
} from './services/profileLinks';
import {
  onAuthStateChanged,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
} from 'firebase/firestore';
import {
  SOUNDCLOUD_ALL_109_TRACKS,
  SoundCloudTrackItem,
} from './data/soundcloudPlaylist';
import { loadFullCatalogTracks } from './data/catalogLoader';
import { subscribeTalentPortfolioItems } from './services/talent';
import { subscribeProfileReviews } from './services/profileReviews';
import { subscribeUgcBookings } from './services/ugcMarketplace';
import { buildReferralCode } from './utils/coreMetrics';
import {
  ActivePresenceRecord,
  AdminBookingRecord,
  AdminInquiryRecord,
  CommunitySuggestion,
  DailySiteVisitPoint,
  ListenerProfile,
  MemberEnrollment,
  MentionNotification,
  ModalType,
  MusicBattle,
  PendingBooking,
  PlatformFilter,
  ProfileReview,
  ProfileSocialLinks,
  RadioAdSlot,
  ReactionKey,
  SiteSponsor,
  SongRatingMap,
  TalentPortfolioItem,
  Top10Ranking,
  TourCityRequest,
  UgcBooking,
  WheelSpinResult,
} from './types';
import { TopHeader } from './components/TopHeader';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SiteSponsorFrameSlot } from './components/SiteSponsorFrameSlot';
import {
  addBonusWsToVirtualWallet,
  computeAvailableWs,
  formatAdFreeRemaining,
  grantAdFreePassHours,
  isAdFreeActive,
  loadVirtualWallet,
  spendWsForAdSkip,
  subscribeVirtualWallet,
  VirtualWalletState,
} from './dressup/utils/virtualWallet';
import {
  computeLoyaltyStatus,
  createRewardRedemptionInFirestore,
  generateVoucherCode,
  isTierUnlocked,
  LoyaltyRedemptionRecord,
  LoyaltyRewardItem,
  saveLocalRedemption,
} from './services/loyaltyRewards';

import { GlassStarLoader } from './components/GlassStarLoader';
import { dismissAllStudioTooltips } from './dressup/components/StudioTooltip';
import type {
  ChatBookingDraft,
  ChatSuggestedAction,
} from './components/FanBookingChatWidget';
import { HeroTurntableStage, HERO_START_ANGLE_DEG } from './components/HeroTurntableStage';
import { HeroPaparazziOverlay } from './components/HeroPaparazziOverlay';
import { GooeyMenu } from './components/dissolve/gooey-menu';
import { ToyTone } from './components/ToyIconPlate';
import { ModalContentReveal } from './components/ModalStagger';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import type { ClubSubTab } from './components/ListenerClubModal';
import type { AnalyticsSubTab } from './components/SiteAnalyticsModal';
import { MODAL_TO_VIEW_SLUG, parseModalFromUrl } from './app/urlRouting';
import {
  ClassicIpodPlayer,
  FeedbackFloatingDialog,
  PublicProfileCardModal,
  SocialWallModal,
  ListenerClubModal,
  LookbookModal,
  MusicPlayerModal,
  TourModal,
  CollabsModal,
  ContactModal,
  AdminInboxModal,
  CalendarConfirmDialog,
  MerchShopModal,
  SiteAnalyticsModal,
  TalentMarketplaceModal,
  LiveCalendarModal,
  MemberHubModal,
  SiteSearchModal,
  SiteIndexModal,
  LoyaltyRewardsModal,
  FanBookingChatWidget,
  TipArtistDialog,
} from './app/lazyComponents';
import {
  getSoundCloudTrackApiUrl,
  getSoundCloudEmbedPlayerUrl,
  ensureSoundCloudWidgetApi,
  getInitialTrackIndexFromUrl,
} from './app/soundcloud';
import { HeroRunway } from './components/home/HeroRunway';
import { SiteFooter } from './components/home/SiteFooter';
import { HERO_FRONT_OFFSET } from './hero/heroConstants';
import { useHeroStageState } from './hero/useHeroStageState';
import { useHeroVideoVisibility } from './hero/useHeroVideoVisibility';
import { useHeroTurntable } from './hero/useHeroTurntable';
import { useHeroGestures } from './hero/useHeroGestures';

export default function App() {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [isTabVisible, setIsTabVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : !document.hidden
  );

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      const onChange = () => setPrefersReducedMotion(mq.matches);
      onChange();
      mq.addEventListener?.('change', onChange);
      const onVis = () => setIsTabVisible(!document.hidden);
      document.addEventListener('visibilitychange', onVis);
      return () => {
        mq.removeEventListener?.('change', onChange);
        document.removeEventListener('visibilitychange', onVis);
      };
    }
    const onVis = () => setIsTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  const mainContainerRef = useRef<HTMLDivElement | null>(null);

  // Hero stage refs, state and zoom controls (src/hero/useHeroStageState.ts)
  const hero = useHeroStageState();
  const {
    heroSectionRef,
    heroStageRef,
    heroScrimRef,
    heroForegroundRef,
    videoRef,
    isHeroInViewport,
    videoActive,
    setVideoActive,
    videoActiveRef,
    heroScrollOpacity,
    heroZoom,
    isMobileScreen,
    setIsMobileScreen,
    isMobileScreenRef,
    resetHeroZoom,
    focusHeroSpecsZoom,
    stepHeroZoom,
  } = hero;

  const [isLowBandwidthMode, setIsLowBandwidthMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const conn = (navigator as any)?.connection;
      const slowConn = Boolean(
        conn?.saveData || ['slow-2g', '2g'].includes(conn?.effectiveType || '')
      );
      return slowConn;
    } catch {
      return false;
    }
  });
  const [forcePosterMode, setForcePosterMode] = useState<boolean | null>(null);
  const effectivePosterOnly = forcePosterMode ?? isLowBandwidthMode;
  const effectivePosterOnlyRef = useRef<boolean>(effectivePosterOnly);
  useEffect(() => {
    effectivePosterOnlyRef.current = effectivePosterOnly;
    if (effectivePosterOnly) {
      videoActiveRef.current = false;
      setVideoActive(false);
    }
  }, [effectivePosterOnly]);

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 768;
      isMobileScreenRef.current = mobile;
      setIsMobileScreen(mobile);
    };
    window.addEventListener('resize', handleResize, { passive: true });
    const conn = (navigator as any)?.connection;
    const handleConnectionChange = () => {
      try {
        const slowConn = Boolean(
          conn?.saveData || ['slow-2g', '2g'].includes(conn?.effectiveType || '')
        );
        const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        setIsLowBandwidthMode(slowConn || Boolean(reducedMotion));
      } catch {}
    };
    if (conn && typeof conn.addEventListener === 'function') {
      conn.addEventListener('change', handleConnectionChange);
    }
    return () => {
      window.removeEventListener('resize', handleResize);
      if (conn && typeof conn.removeEventListener === 'function') {
        conn.removeEventListener('change', handleConnectionChange);
      }
    };
  }, []);

  const touchTargetTimeRef = useRef<number>(HERO_FRONT_OFFSET);
  const touchVelocityRef = useRef<number>(0);
  const smoothedVelocityRef = useRef<number>(0);
  const lastRotationSourceRef = useRef<'scroll' | 'manual'>('manual');
  const videoUnlockedRef = useRef<boolean>(false);
  const isUnlockingVideoRef = useRef<boolean>(false);
  const lastUserInteractionRef = useRef<number>(0);
  const lastHapticTimeRef = useRef<number>(0);
  const lastHapticDetentRef = useRef<number>(-1);
  const musicSwipeStartXRef = useRef<number | null>(null);
  const musicSwipeStartYRef = useRef<number | null>(null);

  const triggerHaptic = useCallback((pattern: number | number[] = 8, minIntervalMs = 55) => {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    const now = performance.now();
    if (now - lastHapticTimeRef.current < minIntervalMs) return;
    lastHapticTimeRef.current = now;
    try {
      navigator.vibrate(pattern);
    } catch (_) {}
  }, []);

  const triggerRotationDetentHaptic = useCallback(
    (currentVideoTime: number, duration: number) => {
      if (!duration || duration <= 0) return;
      const DETENT_COUNT = 20;
      const normalized = ((currentVideoTime % duration) + duration) % duration;
      const detentIndex = Math.floor((normalized / duration) * DETENT_COUNT);
      if (lastHapticDetentRef.current === -1) {
        lastHapticDetentRef.current = detentIndex;
        return;
      }
      if (detentIndex !== lastHapticDetentRef.current) {
        lastHapticDetentRef.current = detentIndex;
        triggerHaptic(6, 52);
      }
    },
    [triggerHaptic]
  );

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [gooeyMenuOpen, setGooeyMenuOpen] = useState(false);
  const [fanChatOpen, setFanChatOpen] = useState(false);
  const [siteSearchOpen, setSiteSearchOpen] = useState(false);
  const [memberProfile, setMemberProfile] = useState<MemberEnrollment | null>(() =>
    loadLocalMemberProfile()
  );
  const [ipodBringUpSeq, setIpodBringUpSeq] = useState(0);
  const [ipodExpandSeq, setIpodExpandSeq] = useState(0);
  const [openBagDrawerOnShop, setOpenBagDrawerOnShop] = useState(false);

  useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSiteSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, []);
  const [pillsVisible, setPillsVisible] = useState(false);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const copyToClipboard = useCallback((text: string, key: string, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const triggerFeedback = () => {
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
      setCopiedKey(key);
      copyTimeoutRef.current = setTimeout(() => {
        setCopiedKey(null);
        copyTimeoutRef.current = null;
      }, 2400);
    };
    navigator.clipboard.writeText(text).then(triggerFeedback).catch(triggerFeedback);
  }, []);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  const [activeModal, setActiveModal] = useState<ModalType>(() => {
    if (typeof window === 'undefined') return null;
    const parsed = parseModalFromUrl(window.location.search, window.location.hash).modal;
    return parsed === 'profile' ? 'club' : parsed;
  });
  const [shopFullscreen, setShopFullscreen] = useState(false);
  const [bookingInitialSubView, setBookingInitialSubView] = useState<
    | 'menu'
    | 'book-me'
    | 'tickets'
    | 'billboard'
    | 'commercial'
    | 'collab'
    | 'sponsor'
    | 'radio-ads'
    | 'virtual-ambassador'
    | 'irl-ambassador'
  >('menu');
  const [calendarInitialDateKey, setCalendarInitialDateKey] = useState<string | undefined>(
    undefined
  );
  const [siteSponsors, setSiteSponsors] = useState<SiteSponsor[]>([]);
  const [radioAdSlots, setRadioAdSlots] = useState<RadioAdSlot[]>([]);
  const [virtualWallet, setVirtualWallet] = useState<VirtualWalletState>(() =>
    loadVirtualWallet()
  );
  const [sponsorAdSkippedThisSession, setSponsorAdSkippedThisSession] =
    useState<boolean>(false);
  const [tipDialogOpen, setTipDialogOpen] = useState<boolean>(false);
  const [activeOutfitId, setActiveOutfitId] = useState<string>('copper-royale');
  const [ipodDeferredReady, setIpodDeferredReady] = useState<boolean>(false);

  useEffect(() => {
    return subscribeVirtualWallet(() => {
      setVirtualWallet(loadVirtualWallet());
    });
  }, []);

  useEffect(() => {
    if (!isTabVisible) return;
    let unsubSponsors: (() => void) | null = null;
    let unsubRadioAds: (() => void) | null = null;
    const attach = () => {
      unsubSponsors = subscribeSiteSponsors(
        (list) => setSiteSponsors(list),
        () => {}
      );
      unsubRadioAds = subscribeRadioAdSlots(
        (list) => setRadioAdSlots(list),
        () => {}
      );
    };
    const isNarrowMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(attach, { timeout: isNarrowMobile ? 1600 : 600 });
      return () => {
        w.cancelIdleCallback?.(id);
        unsubSponsors?.();
        unsubRadioAds?.();
      };
    }
    const timer = window.setTimeout(attach, isNarrowMobile ? 1100 : 250);
    return () => {
      window.clearTimeout(timer);
      unsubSponsors?.();
      unsubRadioAds?.();
    };
  }, [isTabVisible]);

  useEffect(() => {
    if (activeModal === 'ad-slots') {
      setBookingInitialSubView((prev) => (prev === 'billboard' ? 'billboard' : 'radio-ads'));
    } else if (activeModal === 'sponsorships') {
      setBookingInitialSubView('sponsor');
    } else if (activeModal === 'brand collabs') {
      setBookingInitialSubView((prev) => (prev === 'commercial' ? 'commercial' : 'collab'));
    } else if (activeModal !== 'tour') {
      setBookingInitialSubView('menu');
    }
    if (activeModal !== 'shop') {
      setShopFullscreen(false);
    }
  }, [activeModal]);
  useEffect(() => {
    dismissAllStudioTooltips();
  }, [activeModal]);

  const [clubInitialTab, setClubInitialTab] = useState<ClubSubTab>(() => {
    if (typeof window === 'undefined') return 'profile';
    return parseModalFromUrl(window.location.search, window.location.hash).tab || 'profile';
  });
  const [analyticsInitialTab, setAnalyticsInitialTab] = useState<AnalyticsSubTab>('growth');
  const [wallInitialTab, setWallInitialTab] = useState<
    | 'chat'
    | 'profile'
    | 'deals'
    | 'leaderboard'
    | 'analytics'
    | 'notes'
    | 'forum'
    | 'battles'
    | 'mentions'
    | 'suggestions'
  >(() => {
    if (typeof window === 'undefined') return 'chat';
    const parsed = parseModalFromUrl(window.location.search, window.location.hash);
    return parsed.modal === 'profile' ? 'profile' : 'chat';
  });
  const [wallTabNavNonce, setWallTabNavNonce] = useState<number>(0);
  const [siteIndexOpen, setSiteIndexOpen] = useState<boolean>(false);

  // Shareable Deep Links (?view=...&tab=...) + Native Browser / Mobile Back-Button Support
  const isPopStateNavRef = useRef<boolean>(false);
  const prevSyncedModalRef = useRef<ModalType>(activeModal);
  const modalHistoryRef = useRef<Exclude<ModalType, null>[]>([]);
  const isModalBackNavRef = useRef<boolean>(false);

  const handleModalBack = useCallback(() => {
    playIpodSound('menu');
    triggerHaptic(8);
    if (modalHistoryRef.current.length > 0) {
      const previousModal = modalHistoryRef.current.pop()!;
      isModalBackNavRef.current = true;
      setActiveModal(previousModal);
    } else {
      setActiveModal(null);
    }
  }, [triggerHaptic]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      isPopStateNavRef.current = true;
      const parsed = parseModalFromUrl(window.location.search, window.location.hash);
      if (parsed.tab) {
        setClubInitialTab(parsed.tab);
      }
      if (parsed.modal === 'profile') {
        setWallInitialTab('profile');
        setWallTabNavNonce((n) => n + 1);
        setActiveModal('club');
      } else {
        setActiveModal(parsed.modal);
      }
      const nextProfileSlug = parseProfileSlugFromLocation(window.location.pathname, window.location.search);
      setSharedProfileSlug(nextProfileSlug);
      if (!nextProfileSlug) {
        setSharedPublicProfile(null);
      }
      setMobileMenuOpen(false);
      setGooeyMenuOpen(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (isPopStateNavRef.current) {
      isPopStateNavRef.current = false;
      prevSyncedModalRef.current = activeModal;
      return;
    }

    const url = new URL(window.location.href);
    const prevModal = prevSyncedModalRef.current;

    if (!activeModal) {
      modalHistoryRef.current = [];
      isModalBackNavRef.current = false;
    } else if (isModalBackNavRef.current) {
      isModalBackNavRef.current = false;
    } else if (prevModal && prevModal !== activeModal) {
      const stack = modalHistoryRef.current;
      if (stack[stack.length - 1] !== prevModal) {
        stack.push(prevModal);
        if (stack.length > 10) stack.shift();
      }
    }

    if (activeModal) {
      const slug = MODAL_TO_VIEW_SLUG[activeModal];
      url.searchParams.set('view', slug);
      if (
        (activeModal === 'profile' || activeModal === 'games') &&
        clubInitialTab !== 'profile'
      ) {
        url.searchParams.set('tab', clubInitialTab);
      } else {
        url.searchParams.delete('tab');
      }
      url.hash = '';
      const nextUrl = `${url.pathname}${url.search}`;
      if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
        if (prevModal === null || prevModal !== activeModal) {
          window.history.pushState({ wcbModal: activeModal, tab: clubInitialTab }, '', nextUrl);
        } else {
          window.history.replaceState({ wcbModal: activeModal, tab: clubInitialTab }, '', nextUrl);
        }
      }
    } else if (prevModal !== null) {
      url.searchParams.delete('view');
      url.searchParams.delete('tab');
      url.hash = '';
      const cleanUrl = `${url.pathname}${url.search}`;
      if (window.history.state && window.history.state.wcbModal) {
        window.history.replaceState(null, '', cleanUrl);
      } else if (`${window.location.pathname}${window.location.search}` !== cleanUrl) {
        window.history.replaceState(null, '', cleanUrl);
      }
    }

    prevSyncedModalRef.current = activeModal;
  }, [activeModal, clubInitialTab]);
  const [catalogTracks, setCatalogTracks] = useState<SoundCloudTrackItem[]>(
    SOUNDCLOUD_ALL_109_TRACKS
  );
  const catalogTracksRef = useRef<SoundCloudTrackItem[]>(SOUNDCLOUD_ALL_109_TRACKS);
  const [appleAlbums, setAppleAlbums] = useState<string[]>([]);
  const [catalogLoading, setCatalogLoading] = useState<boolean>(false);
  const catalogLoadedRef = useRef<boolean>(false);

  const ensureFullCatalogLoaded = useCallback(() => {
    if (catalogLoadedRef.current) return;
    catalogLoadedRef.current = true;
    setCatalogLoading(true);
    loadFullCatalogTracks()
      .then((loaded) => {
        catalogTracksRef.current = loaded.tracks;
        setCatalogTracks(loaded.tracks);
        setAppleAlbums(loaded.appleAlbums);
      })
      .catch(() => {
        catalogLoadedRef.current = false;
      })
      .finally(() => {
        setCatalogLoading(false);
      });
  }, []);

  // Lazy-load full Apple Music catalog on demand (and on desktop idle only; on mobile keep strictly on-demand to save 165KB)
  useEffect(() => {
    if (
      activeModal === 'music' ||
      activeModal === 'analytics' ||
      activeModal === 'club' ||
      activeModal === 'games' ||
      activeModal === 'profile' ||
      siteSearchOpen
    ) {
      ensureFullCatalogLoaded();
    }
  }, [activeModal, siteSearchOpen, ensureFullCatalogLoaded]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isMobileViewport = window.innerWidth < 768;
    const conn = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } })
      .connection;
    if (isMobileViewport || conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === '3g') {
      return;
    }
    const schedule = () => {
      const win = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      };
      if (typeof win.requestIdleCallback === 'function') {
        const id = win.requestIdleCallback(() => ensureFullCatalogLoaded(), { timeout: 4000 });
        return () => win.cancelIdleCallback?.(id);
      }
      const timer = setTimeout(() => ensureFullCatalogLoaded(), 3200);
      return () => clearTimeout(timer);
    };
    if (document.readyState === 'complete') {
      return schedule();
    }
    let cleanup: (() => void) | undefined;
    const onLoad = () => {
      cleanup = schedule();
    };
    window.addEventListener('load', onLoad, { once: true });
    return () => {
      window.removeEventListener('load', onLoad);
      cleanup?.();
    };
  }, [ensureFullCatalogLoaded]);

  const musicQueueLoading = false;
  const tourDatesLoading = false;

  // Keep mobile hero video unloaded until user scrolls/drags/rotates to save ~900KB on initial mobile load
  const [mobileVideoReady, setMobileVideoReady] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth >= 768;
  });
  const activateVideoOnce = useCallback(() => {
    setMobileVideoReady(true);
    if (!videoActiveRef.current) {
      videoActiveRef.current = true;
      setVideoActive(true);
    }
  }, []);

  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);

  const [calendarLoading, setCalendarLoading] = useState(false);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const [calendarSuccessEvent, setCalendarSuccessEvent] = useState<GoogleCalendarEvent | null>(null);
  const [pendingBooking, setPendingBooking] = useState<PendingBooking | null>(null);
  const [confirmedCalendarSummary, setConfirmedCalendarSummary] = useState<{
    event: GoogleCalendarEvent;
    booking: PendingBooking;
  } | null>(null);

  const [tourBookingForm, setTourBookingForm] = useState({
    city: '',
    venue: '',
    date: new Date(Date.now() + 86400000 * 14).toISOString().split('T')[0],
    time: '20:00',
    type: 'Music Feature',
    notes: '',
  });

  const [meetingForm, setMeetingForm] = useState({
    name: '',
    email: '',
    topic: 'Brand Collab & Partnership',
    date: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
    timeSlot: '14:00',
    notes: '',
  });

  const [socialWallFilter, setSocialWallFilter] = useState<PlatformFilter>('all');

  const [wallReactions, setWallReactions] = useState<Record<string, ReactionKey | ''>>({
    'wall-x-1': 'fire',
    'wall-ig-1': 'highlight',
    'wall-tt-1': 'verified',
    'wall-yt-1': 'like',
    'wall-x-2': 'crown',
    'wall-ig-2': 'fire',
  });

  const [checkedInToday, setCheckedInToday] = useState<boolean>(() => hasCheckedInToday());
  const awardEngagementRef = useRef<
    (actionKey: string, label: string, points: number) => Promise<void>
  >(async () => {});

  const toggleWallReaction = (msgId: string, reaction: ReactionKey) => {
    const isAdding = wallReactions[msgId] !== reaction;
    setWallReactions((prev) => ({
      ...prev,
      [msgId]: prev[msgId] === reaction ? '' : reaction,
    }));
    if (isAdding) {
      awardEngagementRef.current(
        'wall_reaction',
        'Social Wall Reaction',
        ENGAGEMENT_POINT_REWARDS.wallReaction
      ).catch(() => {});
    }
  };

  const handleNativeOrSocialShare = async (
    title: string,
    text: string,
    url: string,
    copyKey = 'site-share'
  ) => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (_) {}
    }
    copyToClipboard(`${text} ${url}`, copyKey);
  };

  const activeModalRef = useRef<ModalType>(null);
  const pendingBookingRef = useRef<boolean>(false);
  useEffect(() => {
    activeModalRef.current = activeModal;
  }, [activeModal]);
  useEffect(() => {
    pendingBookingRef.current = Boolean(pendingBooking);
  }, [pendingBooking]);

  const [collabForm, setCollabForm] = useState({
    name: '',
    email: '',
    company: '',
    projectType: 'Brand Collab',
    budget: '',
    message: '',
  });
  const [collabSubmitted, setCollabSubmitted] = useState(false);
  const [submittingCollab, setSubmittingCollab] = useState(false);

  const [newsletterForm, setNewsletterForm] = useState({
    email: '',
    name: '',
    interests: 'All Updates & Drops',
  });
  const [newsletterSubmitted, setNewsletterSubmitted] = useState(false);
  const [submittingNewsletter, setSubmittingNewsletter] = useState(false);

  const initialTrackState = useRef(getInitialTrackIndexFromUrl());

  const [isPlaying, setIsPlaying] = useState(false);
  const isPlayingRef = useRef(false);

  // Load the docked Classic iPod player lazily after the first screen appears (or immediately if opened/playing)
  useEffect(() => {
    if (ipodDeferredReady) return;
    if (ipodExpandSeq > 0 || ipodBringUpSeq > 0 || isPlaying || activeModal === 'music') {
      setIpodDeferredReady(true);
      return;
    }
    if (typeof window === 'undefined') return;
    const isNarrowMobile = window.innerWidth < 768;
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(() => setIpodDeferredReady(true), {
        timeout: isNarrowMobile ? 3200 : 1800,
      });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(
      () => setIpodDeferredReady(true),
      isNarrowMobile ? 2400 : 900
    );
    return () => window.clearTimeout(timer);
  }, [ipodDeferredReady, ipodExpandSeq, ipodBringUpSeq, isPlaying, activeModal]);
  const userPausedMusicRef = useRef(false);
  const userTappedPlayRef = useRef(false);
  const [currentTrackIndex, setCurrentTrackIndex] = useState<number>(
    initialTrackState.current.index
  );
  const currentTrackIndexRef = useRef<number>(initialTrackState.current.index);
  const [showShareSongBox, setShowShareSongBox] = useState<boolean>(false);
  const [autoAdvanceQueue, setAutoAdvanceQueue] = useState(true);
  const autoAdvanceQueueRef = useRef(true);
  const [shuffleMode, setShuffleMode] = useState(true);
  const shuffleModeRef = useRef(true);
  const [queueSearch, setQueueSearch] = useState('');
  const [queueFilter, setQueueFilter] = useState<
    'all' | 'soundcloud' | 'mrbiggs' | 'liloso' | 'agentmdg007' | 'popular' | 'favorites'
  >('all');
  const [savedTrackIds, setSavedTrackIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('biggs_saved_tracks_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [playbackProgress, setPlaybackProgress] = useState<{
    currentMs: number;
    durationMs: number;
    percent: number;
  }>({
    currentMs: 0,
    durationMs: SOUNDCLOUD_ALL_109_TRACKS[initialTrackState.current.index]?.audioPreviewUrl
      ? 30000
      : SOUNDCLOUD_ALL_109_TRACKS[initialTrackState.current.index]?.durationMs || 120000,
    percent: 0,
  });
  const [playerVolume, setPlayerVolume] = useState<number>(90);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const playerVolumeRef = useRef<number>(90);
  const isMutedRef = useRef<boolean>(false);
  const [tracksPlayedCount, setTracksPlayedCount] = useState<number>(1);
  const activeTrackRowRef = useRef<HTMLDivElement | null>(null);

  // Stable single gold accent theme (no periodic DOM theme-cycling repaints)
  useEffect(() => {
    try {
      document.documentElement.setAttribute('data-theme', 'gold');
    } catch {}
  }, []);

  const [feedbackDialogOpen, setFeedbackDialogOpen] = useState<boolean>(false);

  const [musicToast, setMusicToast] = useState<{ message: string; sub?: string } | null>(null);
  const musicToastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showMusicToast = useCallback((message: string, sub?: string) => {
    if (musicToastTimeoutRef.current) {
      clearTimeout(musicToastTimeoutRef.current);
    }
    setMusicToast({ message, sub });
    musicToastTimeoutRef.current = setTimeout(() => {
      setMusicToast(null);
    }, 2800);
  }, []);

  // Private Owner Bookings, Contact, Feedback & Tour Requests Inbox (Only active when signed in as Vtro6tv@gmail.com or biggs717o@gmail.com)
  const isOwnerAdmin = useMemo(() => isOwnerAdminUser(currentUser), [currentUser]);
  const [ownerBookings, setOwnerBookings] = useState<AdminBookingRecord[]>([]);
  const [ownerInquiries, setOwnerInquiries] = useState<AdminInquiryRecord[]>([]);
  const [ownerFeedback, setOwnerFeedback] = useState<CommunitySuggestion[]>([]);
  const [ownerTourRequests, setOwnerTourRequests] = useState<TourCityRequest[]>([]);
  const [ownerInboxLoading, setOwnerInboxLoading] = useState<boolean>(false);
  const [ownerLastSeenAt, setOwnerLastSeenAt] = useState<string>(() => {
    try {
      return localStorage.getItem('biggs_owner_inbox_last_seen_v1') || '';
    } catch {
      return '';
    }
  });
  const ownerKnownBookingIdsRef = useRef<Set<string> | null>(null);
  const ownerKnownInquiryIdsRef = useRef<Set<string> | null>(null);
  const ownerKnownFeedbackIdsRef = useRef<Set<string> | null>(null);
  const ownerKnownTourIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!isOwnerAdmin) {
      setOwnerBookings([]);
      setOwnerInquiries([]);
      setOwnerFeedback([]);
      setOwnerTourRequests([]);
      setOwnerInboxLoading(false);
      ownerKnownBookingIdsRef.current = null;
      ownerKnownInquiryIdsRef.current = null;
      ownerKnownFeedbackIdsRef.current = null;
      ownerKnownTourIdsRef.current = null;
      return;
    }

    setOwnerInboxLoading(true);
    const unsubBookings = subscribeAdminBookings(
      (list) => {
        setOwnerBookings(list);
        setOwnerInboxLoading(false);
        if (ownerKnownBookingIdsRef.current === null) {
          ownerKnownBookingIdsRef.current = new Set(list.map((item) => item.id));
        } else {
          const newest = list.find((item) => !ownerKnownBookingIdsRef.current?.has(item.id));
          if (newest) {
            list.forEach((item) => ownerKnownBookingIdsRef.current?.add(item.id));
            playIpodSound('confirm');
            showMusicToast(
              'New Booking Received!',
              `${newest.fullName} · ${newest.eventTitle}`
            );
          }
        }
      },
      () => {
        setOwnerInboxLoading(false);
      }
    );

    const unsubInquiries = subscribeAdminInquiries(
      (list) => {
        setOwnerInquiries(list);
        if (ownerKnownInquiryIdsRef.current === null) {
          ownerKnownInquiryIdsRef.current = new Set(list.map((item) => item.id));
        } else {
          const newest = list.find((item) => !ownerKnownInquiryIdsRef.current?.has(item.id));
          if (newest) {
            list.forEach((item) => ownerKnownInquiryIdsRef.current?.add(item.id));
            playIpodSound('confirm');
            showMusicToast(
              'New Contact Message!',
              `${newest.name} · ${newest.projectType || 'Contact'}`
            );
          }
        }
      },
      () => {}
    );

    const unsubFeedback = subscribeCommunitySuggestions(
      (list) => {
        const sortedByNewest = [...list].sort((a, b) =>
          (b.createdAt || '').localeCompare(a.createdAt || '')
        );
        setOwnerFeedback(sortedByNewest);
        if (ownerKnownFeedbackIdsRef.current === null) {
          ownerKnownFeedbackIdsRef.current = new Set(sortedByNewest.map((item) => item.id));
        } else {
          const newest = sortedByNewest.find(
            (item) => !ownerKnownFeedbackIdsRef.current?.has(item.id)
          );
          if (newest) {
            sortedByNewest.forEach((item) => ownerKnownFeedbackIdsRef.current?.add(item.id));
            playIpodSound('confirm');
            showMusicToast(
              'New Feedback Received!',
              `${newest.authorName} · ${newest.title}`
            );
          }
        }
      },
      () => {}
    );

    const unsubTourRequests = subscribeTourCityRequests(
      (list) => {
        setOwnerTourRequests(list);
        if (ownerKnownTourIdsRef.current === null) {
          ownerKnownTourIdsRef.current = new Set(list.map((item) => item.requestId));
        } else {
          const newest = list.find((item) => !ownerKnownTourIdsRef.current?.has(item.requestId));
          if (newest) {
            list.forEach((item) => ownerKnownTourIdsRef.current?.add(item.requestId));
            playIpodSound('confirm');
            showMusicToast(
              'New Tour Request!',
              `${newest.city}${newest.stateOrCountry ? `, ${newest.stateOrCountry}` : ''} · ${newest.songTitle}`
            );
          }
        }
      },
      () => {}
    );

    return () => {
      unsubBookings?.();
      unsubInquiries?.();
      unsubFeedback?.();
      unsubTourRequests?.();
    };
  }, [isOwnerAdmin, showMusicToast]);

  const unreadBookingsCount = useMemo(() => {
    if (!isOwnerAdmin) return 0;
    const isUnread = (createdAt?: string) =>
      !ownerLastSeenAt || Boolean(createdAt && createdAt > ownerLastSeenAt);
    const bookingNew = ownerBookings.filter((item) => isUnread(item.createdAt)).length;
    const inquiryNew = ownerInquiries.filter((item) => isUnread(item.createdAt)).length;
    const feedbackNew = ownerFeedback.filter((item) => isUnread(item.createdAt)).length;
    const tourNew = ownerTourRequests.filter((item) => isUnread(item.createdAt)).length;
    return bookingNew + inquiryNew + feedbackNew + tourNew;
  }, [isOwnerAdmin, ownerBookings, ownerInquiries, ownerFeedback, ownerTourRequests, ownerLastSeenAt]);

  const markOwnerInboxRead = useCallback(() => {
    const nowIso = new Date().toISOString();
    setOwnerLastSeenAt(nowIso);
    try {
      localStorage.setItem('biggs_owner_inbox_last_seen_v1', nowIso);
    } catch {}
  }, []);

  // Zero-Auth Listener Profile, Wrapped Stats, Wins, Streaks, Tasks, Levels & Live Leaderboard
  const [listenerProfile, setListenerProfile] = useState<ListenerProfile | null>(() => {
    const saved = loadLocalListenerProfile();
    if (!saved) return null;
    const today = getTodayDayKey();
    const yesterday = getYesterdayDayKey();
    if (saved.lastActiveDay === today) return saved;
    const nextStreak = saved.lastActiveDay === yesterday ? saved.streakDays + 1 : 1;
    const qp = saved.quizPoints || 0;
    const rc = saved.reviewsCount || 0;
    const sc = saved.suggestionsCount || 0;
    const ws = saved.wheelSpins || 0;
    const bv = saved.battlesVoted || 0;
    const t10 = saved.top10SharedCount || 0;
    const baseAch = saved.unlockedAchievementIds || [];
    const preXp = computeXpScore(
      saved.totalListenSeconds,
      saved.tracksPlayed,
      nextStreak,
      saved.winsCount,
      qp,
      rc,
      sc,
      baseAch.length,
      ws,
      bv,
      t10
    );
    const nextAch = evaluateUnlockedAchievements({
      completedTaskIds: saved.completedTaskIds,
      totalListenSeconds: saved.totalListenSeconds,
      streakDays: nextStreak,
      quizPoints: qp,
      reviewsCount: rc,
      suggestionsCount: sc,
      xpScore: preXp,
      wheelSpins: ws,
      battlesVoted: bv,
      top10SharedCount: t10,
      existingIds: baseAch,
    });
    const finalXp = computeXpScore(
      saved.totalListenSeconds,
      saved.tracksPlayed,
      nextStreak,
      saved.winsCount,
      qp,
      rc,
      sc,
      nextAch.length,
      ws,
      bv,
      t10
    );
    const updated: ListenerProfile = {
      ...saved,
      streakDays: nextStreak,
      lastActiveDay: today,
      unlockedAchievementIds: nextAch,
      quizPoints: qp,
      reviewsCount: rc,
      suggestionsCount: sc,
      wheelSpins: ws,
      battlesVoted: bv,
      top10SharedCount: t10,
      xpScore: finalXp,
      updatedAt: new Date().toISOString(),
    };
    saveLocalListenerProfile(updated);
    return updated;
  });
  const listenerProfileRef = useRef<ListenerProfile | null>(listenerProfile);
  useEffect(() => {
    listenerProfileRef.current = listenerProfile;
  }, [listenerProfile]);

  const availableWs = useMemo(
    () => computeAvailableWs(virtualWallet, listenerProfile?.winsCount ?? 0),
    [virtualWallet, listenerProfile?.winsCount]
  );
  const adFreeActive = isAdFreeActive(virtualWallet);
  const adFreeRemainingLabel = formatAdFreeRemaining(virtualWallet);

  const handleSpendWsSkipAd = useCallback(
    (mode: 'single' | '24h', source: 'sponsor' | 'radio'): boolean => {
      const res = spendWsForAdSkip(listenerProfile?.winsCount ?? 0, mode);
      if (!res.ok) {
        triggerHaptic(12);
        showMusicToast(
          "Not Enough W's",
          `Need ${res.cost} W's (Balance: ${res.availableAfter.toLocaleString()} W's). Earn W's in Games & Quests.`
        );
        return false;
      }
      setVirtualWallet(res.wallet);
      if (source === 'sponsor' || mode === '24h') {
        setSponsorAdSkippedThisSession(true);
      }
      triggerHaptic(8);
      playIpodSound('select');
      showMusicToast(
        mode === '24h' ? '24h Ad-Free Unlocked' : 'Ad Skipped',
        mode === '24h'
          ? `Spent ${res.cost} W's · All site & radio ads hidden for 24h (${res.availableAfter.toLocaleString()} W's left).`
          : `Spent ${res.cost} W's · Ad skipped (${res.availableAfter.toLocaleString()} W's left).`
      );
      return true;
    },
    [listenerProfile?.winsCount, showMusicToast, triggerHaptic]
  );

  const [leaderboard, setLeaderboard] = useState<ListenerProfile[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState<boolean>(true);
  const [ugcBookings, setUgcBookings] = useState<UgcBooking[]>([]);
  const trackListenMapRef = useRef(loadTrackListenMap());
  const [liveListenSeconds, setLiveListenSeconds] = useState<number>(() => {
    const saved = loadLocalListenerProfile();
    if (saved?.totalListenSeconds) return saved.totalListenSeconds;
    return Object.values(loadTrackListenMap()).reduce((acc, item) => acc + (item.seconds || 0), 0);
  });
  const liveListenSecondsRef = useRef<number>(liveListenSeconds);
  const tracksPlayedCountRef = useRef<number>(tracksPlayedCount);
  useEffect(() => {
    tracksPlayedCountRef.current = tracksPlayedCount;
  }, [tracksPlayedCount]);

  // Additional Ecosystem States: Ratings, Top10s, Battles, Redemptions, Traffic, Presence & @Mentions
  const [songRatings, setSongRatings] = useState<SongRatingMap>(() => loadSongRatings());
  const [votedBattleIds, setVotedBattleIds] = useState<string[]>(() => loadVotedBattleIds());
  const [likedTop10Ids, setLikedTop10Ids] = useState<string[]>(() => loadLikedTop10Ids());
  const [musicBattles, setMusicBattles] = useState<MusicBattle[]>([]);
  const [recentTop10Lists, setRecentTop10Lists] = useState<Top10Ranking[]>([]);
  const [featuredSharedList, setFeaturedSharedList] = useState<Top10Ranking | null>(null);
  const [talentPortfolioItems, setTalentPortfolioItems] = useState<TalentPortfolioItem[]>([]);
  const [profileReviews, setProfileReviews] = useState<ProfileReview[]>([]);
  const [sharedPublicProfile, setSharedPublicProfile] = useState<ListenerProfile | null>(null);
  const [sharedProfileSlug, setSharedProfileSlug] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return parseProfileSlugFromLocation(window.location.pathname, window.location.search);
  });
  const [sharedProfileLoading, setSharedProfileLoading] = useState<boolean>(false);

  const [totalSiteVisits, setTotalSiteVisits] = useState<number>(1);
  const [dailyVisitHistory, setDailyVisitHistory] = useState<DailySiteVisitPoint[]>([]);
  const [activePresenceRecords, setActivePresenceRecords] = useState<ActivePresenceRecord[]>([]);
  const [mentionNotifications, setMentionNotifications] = useState<MentionNotification[]>([]);
  const seenMentionIdsRef = useRef<Set<string>>(new Set());
  const visitorSessionIdRef = useRef<string>(getOrCreateVisitorSessionId());

  const activeHereNow = useMemo(() => {
    const now = Date.now();
    const active = activePresenceRecords.filter((r) => now - (r.lastSeenMs || 0) <= 95000);
    return Math.max(1, active.length);
  }, [activePresenceRecords]);

  const unreadMentionCount = useMemo(
    () => mentionNotifications.filter((n) => !n.isRead).length,
    [mentionNotifications]
  );

  const leaderboardHandles = useMemo(() => {
    const set = new Set<string>(['@mrbiggs717o', '@thewclubbiggs', '@agentmdg007']);
    for (const p of leaderboard) {
      if (p.handle) set.add(p.handle);
    }
    return Array.from(set);
  }, [leaderboard]);

  // Gate heavy real-time Firestore subscriptions until user opens a community/profile/club/games/analytics/talent modal
  // so initial hero load and 360° scroll rotation have zero background listener re-renders.
  const needsCommunityLiveSync =
    activeModal === 'club' ||
    activeModal === 'profile' ||
    activeModal === 'games' ||
    activeModal === 'media' ||
    activeModal === 'analytics' ||
    activeModal === 'talent' ||
    siteSearchOpen;

  const needsTalentPortfolioSync =
    activeModal === 'profile' ||
    activeModal === 'talent' ||
    activeModal === 'club' ||
    siteSearchOpen ||
    Boolean(sharedProfileSlug) ||
    Boolean(sharedPublicProfile);

  useEffect(() => {
    if (!needsCommunityLiveSync) return;
    const unsub = subscribeLeaderboard(
      (list) => {
        setLeaderboard(list);
        setLeaderboardLoading(false);
      },
      () => {
        setLeaderboardLoading(false);
      }
    );
    return () => unsub();
  }, [needsCommunityLiveSync]);

  useEffect(() => {
    if (!needsTalentPortfolioSync) return;
    const unsubWorks = subscribeTalentPortfolioItems((items) => {
      setTalentPortfolioItems(items);
    });
    const unsubReviews = subscribeProfileReviews((items) => {
      setProfileReviews(items);
    });
    const unsubBookings = subscribeUgcBookings((items) => {
      setUgcBookings(items);
    });
    return () => {
      unsubWorks();
      unsubReviews();
      unsubBookings();
    };
  }, [needsTalentPortfolioSync]);

  // Load ?top10=<listId> and ?share=<feature> shared deep links on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const params = new URLSearchParams(window.location.search);
      const top10Id = params.get('top10');
      if (top10Id) {
        loadTop10ListById(top10Id)
          .then((list) => {
            if (list) {
              setFeaturedSharedList(list);
              setClubInitialTab('top10');
              setActiveModal('games');
              showMusicToast('Shared Top 10 Loaded', `${list.title} by ${list.authorHandle}`);
            }
          })
          .catch(() => {});
        return;
      }

      const sharedFeature = params.get('share');
      if (sharedFeature) {
        switch (sharedFeature) {
          case 'sponsored-outfit':
            setActiveModal('shop');
            showMusicToast('Shared Fitcheck Outfit', 'Opened Sponsored Outfits in Fitcheck.');
            break;
          case 'event-ticket':
            setActiveModal('tour');
            showMusicToast('Shared Live Event', 'Opened W Club Events & Show Tickets.');
            break;
          case 'featured-listing':
          case 'collab-bundle':
          case 'marketplace':
          case 'ugc-booking':
            setClubInitialTab('talentMarket');
            setActiveModal('club');
            showMusicToast('Shared Marketplace Feature', 'Opened Talent Market inside WClub VIP.');
            break;
          case 'quick-facts':
            setWallInitialTab('chat');
            setWallTabNavNonce((n) => n + 1);
            setClubInitialTab('socialWall');
            setActiveModal('club');
            showMusicToast('Shared Quick Facts', 'Opened Live Chat Social Feed Profile.');
            break;
          case 'book-me':
          case 'campaign-bundle':
          case 'shoutout':
          case 'creator-subscription':
            setWallInitialTab('profile');
            setWallTabNavNonce((n) => n + 1);
            setClubInitialTab('profile');
            setActiveModal('club');
            showMusicToast('Shared Creator Feature', 'Opened your Profile inside WClub Social.');
            break;
          default:
            break;
        }
      }
    } catch {}
  }, [showMusicToast]);

  // Resolve TheWclubbiggs branded profile links (?profile=handle or /@handle)
  useEffect(() => {
    if (!sharedProfileSlug) return;
    if (
      sharedPublicProfile &&
      normalizeProfileSlug(sharedPublicProfile.handle, sharedPublicProfile.displayName).toLowerCase() ===
        sharedProfileSlug.toLowerCase()
    ) {
      return;
    }
    const targetLower = sharedProfileSlug.toLowerCase();
    const localSelf = listenerProfileRef.current;
    if (
      localSelf &&
      normalizeProfileSlug(localSelf.handle, localSelf.displayName).toLowerCase() === targetLower
    ) {
      setSharedPublicProfile(localSelf);
      setSharedProfileLoading(false);
      return;
    }
    const fromBoard = leaderboard.find(
      (p) => normalizeProfileSlug(p.handle, p.displayName).toLowerCase() === targetLower
    );
    if (fromBoard) {
      setSharedPublicProfile(fromBoard);
      setSharedProfileLoading(false);
      return;
    }

    let cancelled = false;
    setSharedProfileLoading(true);
    fetchListenerProfileByHandle(sharedProfileSlug)
      .then((found) => {
        if (cancelled) return;
        setSharedPublicProfile(found);
      })
      .catch(() => {
        if (!cancelled) setSharedPublicProfile(null);
      })
      .finally(() => {
        if (!cancelled) setSharedProfileLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sharedProfileSlug, sharedPublicProfile, leaderboard]);

  const handleCloseSharedPublicProfile = useCallback(() => {
    setSharedPublicProfile(null);
    setSharedProfileSlug(null);
    setSharedProfileLoading(false);
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('profile');
        url.searchParams.delete('u');
        const cleanPath = /^\/@[a-zA-Z0-9._-]+\/?$/.test(url.pathname) ? '/' : url.pathname;
        window.history.replaceState(window.history.state, '', `${cleanPath}${url.search}`);
      } catch {}
    }
  }, []);

  const handlePreviewPublicProfile = useCallback((target: ListenerProfile) => {
    setSharedPublicProfile(target);
    setSharedProfileSlug(normalizeProfileSlug(target.handle, target.displayName));
    setSharedProfileLoading(false);
  }, []);

  // Defer one-time site visit ping after hero first paint (gentler delay on mobile)
  useEffect(() => {
    const isNarrowMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const timer = window.setTimeout(() => {
      recordSiteVisitOnce().catch(() => {});
    }, isNarrowMobile ? 2400 : 1200);
    return () => window.clearTimeout(timer);
  }, []);

  // Lightweight live visitor & total site visits subscriptions for the top-of-page strip
  useEffect(() => {
    if (!isTabVisible) return;
    const isNarrowMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    let unsubVisits: (() => void) | null = null;
    let unsubPresence: (() => void) | null = null;
    const attachTimer = window.setTimeout(() => {
      unsubVisits = subscribeSiteVisitStats(
        (total) => {
          setTotalSiteVisits(total);
        },
        () => {}
      );
      unsubPresence = subscribeActivePresenceRecords((recs) =>
        setActivePresenceRecords(recs)
      );
    }, isNarrowMobile ? 1400 : 350);

    return () => {
      window.clearTimeout(attachTimer);
      unsubVisits?.();
      unsubPresence?.();
    };
  }, [isTabVisible]);

  // Daily visit history, music battles, and recent Top 10s subscriptions
  // Only attached when community / analytics / profile / games modals are open.
  useEffect(() => {
    if (!needsCommunityLiveSync) return;
    fetchDailySiteStatsHistory(30)
      .then((history) => setDailyVisitHistory(history))
      .catch(() => {});
    const unsubTodayDaily = subscribeTodayDailySiteStats((todayPt) => {
      setDailyVisitHistory((prev) => {
        if (prev.length === 0) return [todayPt];
        const idx = prev.findIndex((p) => p.dateKey === todayPt.dateKey);
        if (idx === -1) return [...prev.slice(-29), todayPt];
        const next = [...prev];
        next[idx] = todayPt;
        return next;
      });
    });
    const unsubBattles = ensureAndSubscribeMusicBattles((battles) => setMusicBattles(battles));
    const unsubTop10 = subscribeRecentTop10Lists((lists) => setRecentTop10Lists(lists));

    return () => {
      unsubTodayDaily();
      unsubBattles();
      unsubTop10();
    };
  }, [needsCommunityLiveSync]);

  // Battery-friendly presence heartbeat (deferred initial beat after hero paint, 90s interval, paused when hidden)
  useEffect(() => {
    const sessId = visitorSessionIdRef.current;
    let lastBeatAt = 0;
    const beat = (force = false) => {
      if (typeof document !== 'undefined' && document.hidden) return;
      const now = Date.now();
      if (!force && now - lastBeatAt < 25000) return;
      lastBeatAt = now;
      upsertActivePresence({
        sessionId: sessId,
        handle: listenerProfileRef.current?.handle,
        activeView: activeModalRef.current || 'hero',
      }).catch(() => {});
    };
    const isNarrowMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const initialBeatTimer = window.setTimeout(() => beat(true), isNarrowMobile ? 2800 : 1400);
    const timer = setInterval(() => beat(false), 90000);
    const onVisibilityChange = () => {
      if (!document.hidden) beat(false);
    };
    const onUnload = () => {
      removeActivePresence(sessId).catch(() => {});
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.clearTimeout(initialBeatTimer);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [listenerProfile?.handle]);

  // Track Club Explorer visit when user opens club / music / social wall
  useEffect(() => {
    if (activeModal === 'club' || activeModal === 'music' || activeModal === 'media') {
      recordClubExplorerVisit().catch(() => {});
    }
  }, [activeModal]);

  // Subscribe @Mention notifications & Point Redemptions (deferred after initial hero paint)
  useEffect(() => {
    if (!listenerProfile?.handle) {
      setMentionNotifications([]);
      return;
    }
    if (!isTabVisible) return;
    let unsubMentions: (() => void) | null = null;
    const attachTimer = window.setTimeout(() => {
      unsubMentions = subscribeMentionNotifications(listenerProfile.handle, (notifs) => {
        setMentionNotifications(notifs);
        for (const n of notifs) {
          if (!n.isRead && !seenMentionIdsRef.current.has(n.id)) {
            seenMentionIdsRef.current.add(n.id);
            if (seenMentionIdsRef.current.size > 1) {
              showMusicToast(`@${n.fromHandle.replace(/^@/, '')} mentioned you`, n.snippet);
            }
          } else {
            seenMentionIdsRef.current.add(n.id);
          }
        }
      });
    }, needsCommunityLiveSync ? 0 : 3500);
    return () => {
      window.clearTimeout(attachTimer);
      unsubMentions?.();
    };
  }, [listenerProfile?.handle, listenerProfile?.profileId, needsCommunityLiveSync, showMusicToast, isTabVisible]);

  // Hydrate & merge remote 30-day Daily Activity from Firestore across devices after initial hero paint
  useEffect(() => {
    const localProfile = listenerProfileRef.current;
    if (!localProfile) return;

    let cancelled = false;
    const hydrateTimer = window.setTimeout(() => {
      fetchListenerProfileById(localProfile.profileId)
        .then((remoteProfile) => {
          if (cancelled) return;
          const mergedActivity = mergeDailyActivityMaps(
            loadDailyActivityMap(),
            remoteProfile?.dailyActivityMap || localProfile.dailyActivityMap
          );
          saveDailyActivityMap(mergedActivity);

          const hydrated: ListenerProfile = {
            ...localProfile,
            totalListenSeconds: Math.max(
              localProfile.totalListenSeconds,
              remoteProfile?.totalListenSeconds || 0
            ),
            tracksPlayed: Math.max(localProfile.tracksPlayed, remoteProfile?.tracksPlayed || 0),
            streakDays: Math.max(localProfile.streakDays || 1, remoteProfile?.streakDays || 1),
            dailyActivityMap: mergedActivity,
          };
          listenerProfileRef.current = hydrated;
          setListenerProfile(hydrated);
          saveLocalListenerProfile(hydrated);
          if (hydrated.totalListenSeconds > liveListenSecondsRef.current) {
            liveListenSecondsRef.current = hydrated.totalListenSeconds;
            setLiveListenSeconds(hydrated.totalListenSeconds);
          }
          upsertListenerProfileInFirestore(hydrated).catch(() => {});
        })
        .catch(() => {
          if (!cancelled && listenerProfileRef.current) {
            upsertListenerProfileInFirestore(listenerProfileRef.current).catch(() => {});
          }
        });
    }, 3000);

    return () => {
      cancelled = true;
      window.clearTimeout(hydrateTimer);
    };
  }, []);

  const finalizeAndSyncProfile = useCallback(
    async (draft: ListenerProfile, toast?: { title: string; subtitle?: string }) => {
      const prev = listenerProfileRef.current;
      const prevAch = prev?.unlockedAchievementIds || [];
      const prevLevel = computeLevelInfo(prev?.xpScore || 0).level;

      const qp = draft.quizPoints || 0;
      const rc = draft.reviewsCount || 0;
      const sc = draft.suggestionsCount || 0;
      const ws = draft.wheelSpins || 0;
      const bv = draft.battlesVoted || 0;
      const t10 = draft.top10SharedCount || 0;

      const pass1Xp = computeXpScore(
        draft.totalListenSeconds,
        draft.tracksPlayed,
        draft.streakDays,
        draft.winsCount,
        qp,
        rc,
        sc,
        (draft.unlockedAchievementIds || []).length,
        ws,
        bv,
        t10
      );
      const nextAch = evaluateUnlockedAchievements({
        completedTaskIds: draft.completedTaskIds,
        totalListenSeconds: draft.totalListenSeconds,
        streakDays: draft.streakDays,
        quizPoints: qp,
        reviewsCount: rc,
        suggestionsCount: sc,
        xpScore: pass1Xp,
        wheelSpins: ws,
        battlesVoted: bv,
        top10SharedCount: t10,
        existingIds: draft.unlockedAchievementIds || prevAch,
      });
      const finalXp = computeXpScore(
        draft.totalListenSeconds,
        draft.tracksPlayed,
        draft.streakDays,
        draft.winsCount,
        qp,
        rc,
        sc,
        nextAch.length,
        ws,
        bv,
        t10
      );
      const finalAch = evaluateUnlockedAchievements({
        completedTaskIds: draft.completedTaskIds,
        totalListenSeconds: draft.totalListenSeconds,
        streakDays: draft.streakDays,
        quizPoints: qp,
        reviewsCount: rc,
        suggestionsCount: sc,
        xpScore: finalXp,
        wheelSpins: ws,
        battlesVoted: bv,
        top10SharedCount: t10,
        existingIds: nextAch,
      });

      const finalProfile: ListenerProfile = {
        ...draft,
        city: draft.city || '',
        socialHandle: draft.socialHandle || '',
        talentHeadline: draft.talentHeadline ?? prev?.talentHeadline ?? '',
        primaryTalent: draft.primaryTalent ?? prev?.primaryTalent ?? '',
        secondaryTalent: draft.secondaryTalent ?? prev?.secondaryTalent ?? '',
        skills: draft.skills ?? prev?.skills ?? [],
        availableForHire: draft.availableForHire ?? prev?.availableForHire ?? false,
        rateLabel: draft.rateLabel ?? prev?.rateLabel ?? '',
        preferredSplitPct:
          draft.preferredSplitPct !== undefined
            ? Math.max(0, Math.min(95, Math.round(draft.preferredSplitPct)))
            : prev?.preferredSplitPct ?? 0,
        socialLinks: draft.socialLinks ?? prev?.socialLinks ?? {},
        completedBookingsCount:
          draft.completedBookingsCount ?? prev?.completedBookingsCount ?? 0,
        marketplaceValueGenerated:
          draft.marketplaceValueGenerated ?? prev?.marketplaceValueGenerated ?? 0,
        referralCode:
          draft.referralCode ||
          prev?.referralCode ||
          buildReferralCode(draft.handle, draft.profileId),
        referredBy: draft.referredBy ?? prev?.referredBy ?? '',
        referralCount: draft.referralCount ?? prev?.referralCount ?? 0,
        profileCouponClaimed:
          draft.profileCouponClaimed ?? prev?.profileCouponClaimed ?? true,
        quizPoints: qp,
        reviewsCount: rc,
        suggestionsCount: sc,
        clubPoints: draft.clubPoints ?? Math.max(150, Math.round(finalXp * 1.25)),
        pointsSpent: draft.pointsSpent ?? 0,
        completedQuestIds: draft.completedQuestIds ?? [],
        redeemedRewardIds: draft.redeemedRewardIds ?? [],
        wheelSpins: ws,
        battlesVoted: bv,
        top10SharedCount: t10,
        top10TrackIds: draft.top10TrackIds ?? [],
        dailyActivityMap: mergeDailyActivityMaps(loadDailyActivityMap(), draft.dailyActivityMap),
        unlockedAchievementIds: finalAch,
        xpScore: finalXp,
        updatedAt: new Date().toISOString(),
      };

      listenerProfileRef.current = finalProfile;
      setListenerProfile(finalProfile);
      saveLocalListenerProfile(finalProfile);

      const newBadgeId = finalAch.find((id) => !prevAch.includes(id));
      const nextLevelInfo = computeLevelInfo(finalXp);
      if (nextLevelInfo.level > prevLevel) {
        showMusicToast(
          `Level Up! Lvl ${nextLevelInfo.level}`,
          `${nextLevelInfo.title} · ${finalXp.toLocaleString()} Pts`
        );
      } else if (newBadgeId) {
        const badge = ACHIEVEMENT_DEFINITIONS.find((a) => a.id === newBadgeId);
        showMusicToast(
          `Badge Unlocked: ${badge?.title || 'Achievement'}`,
          toast?.subtitle || toast?.title || `+${badge?.xpBonus || 75} Pts`
        );
      } else if (toast) {
        showMusicToast(toast.title, toast.subtitle);
      }

      await upsertListenerProfileInFirestore(finalProfile);
    },
    [showMusicToast]
  );

  const handleAwardEngagementPoints = useCallback(
    async (_actionKey: string, label: string, points: number) => {
      const current = listenerProfileRef.current;
      if (!current || points <= 0) return;

      const earnedToday = getTodayEngagementPointsEarned();
      const remaining = Math.max(0, DAILY_ENGAGEMENT_POINTS_CAP - earnedToday);
      const grant = Math.min(points, remaining);
      if (grant <= 0) return;

      recordTodayEngagementPoints(grant);
      const nextPoints = (current.clubPoints ?? 0) + grant;
      const topInfo = computeTopTrackFromMap(trackListenMapRef.current);
      const nextListenSec = Math.max(current.totalListenSeconds, liveListenSecondsRef.current);
      const nextTracks = Math.max(current.tracksPlayed, tracksPlayedCountRef.current);

      await finalizeAndSyncProfile(
        {
          ...current,
          ...topInfo,
          totalListenSeconds: nextListenSec,
          tracksPlayed: nextTracks,
          clubPoints: nextPoints,
        },
        {
          title: `${label} (+${grant} Club Pts)`,
          subtitle: `Balance: ${nextPoints.toLocaleString()} Club Pts`,
        }
      );
    },
    [finalizeAndSyncProfile]
  );

  useEffect(() => {
    awardEngagementRef.current = handleAwardEngagementPoints;
  }, [handleAwardEngagementPoints]);

  const handleDailyCheckIn = useCallback(async () => {
    if (hasCheckedInToday()) {
      setCheckedInToday(true);
      showMusicToast('Already Checked In Today', 'Come back tomorrow to extend your streak!');
      return;
    }
    const current = listenerProfileRef.current;
    if (!current) {
      showMusicToast('Claim Your Free Profile First', 'Create a handle to collect Daily Check-In Points');
      return;
    }

    const today = getTodayDayKey();
    const yesterday = getYesterdayDayKey();
    const nextStreak =
      current.lastActiveDay === today
        ? Math.max(1, current.streakDays || 1)
        : current.lastActiveDay === yesterday
        ? (current.streakDays || 1) + 1
        : 1;
    const streakBonus = Math.min(
      ENGAGEMENT_POINT_REWARDS.dailyCheckInStreakCap,
      nextStreak * ENGAGEMENT_POINT_REWARDS.dailyCheckInStreakStep
    );
    const totalGrant = ENGAGEMENT_POINT_REWARDS.dailyCheckInBase + streakBonus;
    const nextPoints = (current.clubPoints ?? 0) + totalGrant;
    const topInfo = computeTopTrackFromMap(trackListenMapRef.current);
    const nextListenSec = Math.max(current.totalListenSeconds, liveListenSecondsRef.current);
    const nextTracks = Math.max(current.tracksPlayed, tracksPlayedCountRef.current);

    markDailyCheckInToday();
    recordTodayListenActivity(0, 0, nextStreak);
    setCheckedInToday(true);
    triggerHaptic([10, 22, 12]);

    await finalizeAndSyncProfile(
      {
        ...current,
        ...topInfo,
        totalListenSeconds: nextListenSec,
        tracksPlayed: nextTracks,
        streakDays: nextStreak,
        lastActiveDay: today,
        clubPoints: nextPoints,
        winsCount: current.winsCount + 1,
      },
      {
        title: `Daily Check-In Claimed (+${totalGrant} Club Pts · +1 Win)`,
        subtitle: `Day ${nextStreak} Streak · Balance: ${nextPoints.toLocaleString()} Pts`,
      }
    );
  }, [finalizeAndSyncProfile, showMusicToast, triggerHaptic]);

  const unlockListenerTask = useCallback(
    async (taskId: string) => {
      const current = listenerProfileRef.current;
      if (!current) return;
      if (current.completedTaskIds.includes(taskId)) return;
      const taskDef = LISTENER_TASKS.find((t) => t.id === taskId);
      if (!taskDef) return;

      const nextTaskIds = [...current.completedTaskIds, taskId];
      const nextWins = current.winsCount + taskDef.winReward;
      const nextPoints = (current.clubPoints ?? 0) + 100;
      const nextListenSec = Math.max(current.totalListenSeconds, liveListenSecondsRef.current);
      const nextTracks = Math.max(current.tracksPlayed, tracksPlayedCountRef.current);
      const topInfo = computeTopTrackFromMap(trackListenMapRef.current);

      await finalizeAndSyncProfile(
        {
          ...current,
          ...topInfo,
          totalListenSeconds: nextListenSec,
          tracksPlayed: nextTracks,
          winsCount: nextWins,
          clubPoints: nextPoints,
          completedTaskIds: nextTaskIds,
        },
        {
          title: `W Unlocked (+${taskDef.winReward} W · +100 Pts)`,
          subtitle: `${taskDef.title} · +${taskDef.xpReward} Rank Pts`,
        }
      );
    },
    [finalizeAndSyncProfile]
  );

  const handleAddQuizPoints = useCallback(
    async (points: number, sourceLabel: string) => {
      const current = listenerProfileRef.current;
      if (!current || points <= 0) return;

      const nextQuizPoints = (current.quizPoints || 0) + points;
      const nextClubPoints = (current.clubPoints ?? 0) + points * 2;
      const topInfo = computeTopTrackFromMap(trackListenMapRef.current);
      const nextListenSec = Math.max(current.totalListenSeconds, liveListenSecondsRef.current);
      const nextTracks = Math.max(current.tracksPlayed, tracksPlayedCountRef.current);

      let nextTasks = current.completedTaskIds;
      let nextWins = current.winsCount;
      if (nextQuizPoints >= 15 && !nextTasks.includes('trivia_100')) {
        nextTasks = [...nextTasks, 'trivia_100'];
        nextWins += 1;
      }

      await finalizeAndSyncProfile(
        {
          ...current,
          ...topInfo,
          totalListenSeconds: nextListenSec,
          tracksPlayed: nextTracks,
          quizPoints: nextQuizPoints,
          clubPoints: nextClubPoints,
          completedTaskIds: nextTasks,
          winsCount: nextWins,
        },
        {
          title: `${sourceLabel} (+${points} Rank · +${points * 2} Club Pts)`,
          subtitle: `Balance: ${nextClubPoints.toLocaleString()} Club Pts`,
        }
      );
    },
    [finalizeAndSyncProfile]
  );

  const handleRecordReviewSubmitted = useCallback(async () => {
    const current = listenerProfileRef.current;
    if (!current) return;

    const nextReviewsCount = (current.reviewsCount || 0) + 1;
    const nextClubPoints = (current.clubPoints ?? 0) + 200;
    const topInfo = computeTopTrackFromMap(trackListenMapRef.current);
    const nextListenSec = Math.max(current.totalListenSeconds, liveListenSecondsRef.current);
    const nextTracks = Math.max(current.tracksPlayed, tracksPlayedCountRef.current);

    let nextTasks = current.completedTaskIds;
    let nextWins = current.winsCount + 1;
    if (!nextTasks.includes('submit_review')) {
      nextTasks = [...nextTasks, 'submit_review'];
      nextWins += 1;
    }

    await finalizeAndSyncProfile(
      {
        ...current,
        ...topInfo,
        totalListenSeconds: nextListenSec,
        tracksPlayed: nextTracks,
        reviewsCount: nextReviewsCount,
        clubPoints: nextClubPoints,
        completedTaskIds: nextTasks,
        winsCount: nextWins,
      },
      {
        title: 'Review Reward Claimed (+150 Rank · +200 Pts)',
        subtitle: "+1 W added to your Listener Club profile",
      }
    );
  }, [finalizeAndSyncProfile]);

  const handleRecordSuggestionCreated = useCallback(async () => {
    const current = listenerProfileRef.current;
    if (!current) return;

    const nextSuggestionsCount = (current.suggestionsCount || 0) + 1;
    const nextClubPoints = (current.clubPoints ?? 0) + 150;
    const topInfo = computeTopTrackFromMap(trackListenMapRef.current);
    const nextListenSec = Math.max(current.totalListenSeconds, liveListenSecondsRef.current);
    const nextTracks = Math.max(current.tracksPlayed, tracksPlayedCountRef.current);

    let nextTasks = current.completedTaskIds;
    let nextWins = current.winsCount;
    if (!nextTasks.includes('submit_suggestion')) {
      nextTasks = [...nextTasks, 'submit_suggestion'];
      nextWins += 1;
    }

    await finalizeAndSyncProfile(
      {
        ...current,
        ...topInfo,
        totalListenSeconds: nextListenSec,
        tracksPlayed: nextTracks,
        suggestionsCount: nextSuggestionsCount,
        clubPoints: nextClubPoints,
        completedTaskIds: nextTasks,
        winsCount: nextWins,
      },
      {
        title: 'Feedback Submitted (+90 Rank · +150 Pts)',
        subtitle: 'Community can now upvote your suggestion',
      }
    );
  }, [finalizeAndSyncProfile]);

  const handleSaveListenerProfile = useCallback(
    async (input: {
      displayName: string;
      handle: string;
      avatarTone: ToyTone;
      avatarDataUrl?: string;
      tagline: string;
      city: string;
      socialHandle: string;
      talentHeadline?: string;
      primaryTalent?: string;
      secondaryTalent?: string;
      availableForHire?: boolean;
      preferredSplitPct?: number;
      socialLinks?: ProfileSocialLinks;
    }) => {
      const existing = listenerProfileRef.current;
      const today = getTodayDayKey();
      const nowIso = new Date().toISOString();
      const topInfo = computeTopTrackFromMap(trackListenMapRef.current);
      const currentTrack = catalogTracksRef.current[currentTrackIndexRef.current];
      const baseTasks = existing?.completedTaskIds || [];
      const hasClaim = baseTasks.includes('claim_profile');
      const nextTasks = hasClaim ? baseTasks : [...baseTasks, 'claim_profile'];
      const nextWins = (existing?.winsCount || 0) + (hasClaim ? 0 : 1);
      const nextListenSec = Math.max(
        existing?.totalListenSeconds || 0,
        liveListenSecondsRef.current
      );
      const nextTracks = Math.max(
        existing?.tracksPlayed || 0,
        tracksPlayedCountRef.current
      );
      const streak = existing?.streakDays || 1;
      const starterClubPts = existing ? existing.clubPoints ?? 200 : 250;

      await finalizeAndSyncProfile(
        {
          profileId: existing?.profileId || createNewProfileId(),
          handle: input.handle,
          displayName: input.displayName,
          avatarTone: input.avatarTone,
          avatarDataUrl:
            input.avatarDataUrl !== undefined
              ? input.avatarDataUrl
              : existing?.avatarDataUrl || '',
          tagline: input.tagline,
          city: input.city,
          socialHandle: input.socialHandle,
          talentHeadline:
            input.talentHeadline !== undefined
              ? input.talentHeadline
              : existing?.talentHeadline || '',
          primaryTalent:
            input.primaryTalent !== undefined
              ? input.primaryTalent
              : existing?.primaryTalent || '',
          secondaryTalent:
            input.secondaryTalent !== undefined
              ? input.secondaryTalent
              : existing?.secondaryTalent || '',
          skills: existing?.skills || [],
          availableForHire:
            input.availableForHire !== undefined
              ? input.availableForHire
              : existing?.availableForHire || false,
          rateLabel: existing?.rateLabel || '',
          preferredSplitPct:
            input.preferredSplitPct !== undefined
              ? Math.max(0, Math.min(95, Math.round(input.preferredSplitPct)))
              : existing?.preferredSplitPct ?? 0,
          socialLinks:
            input.socialLinks !== undefined
              ? input.socialLinks
              : existing?.socialLinks || {},
          totalListenSeconds: nextListenSec,
          tracksPlayed: nextTracks,
          topTrackTitle: topInfo.topTrackTitle || currentTrack?.title || '',
          topArtist: topInfo.topArtist || currentTrack?.artist || '',
          topGenre: topInfo.topGenre || currentTrack?.genre || '',
          streakDays: streak,
          lastActiveDay: today,
          winsCount: nextWins,
          completedTaskIds: nextTasks,
          unlockedAchievementIds: existing?.unlockedAchievementIds || [],
          quizPoints: existing?.quizPoints || 0,
          reviewsCount: existing?.reviewsCount || 0,
          suggestionsCount: existing?.suggestionsCount || 0,
          clubPoints: starterClubPts,
          pointsSpent: existing?.pointsSpent || 0,
          completedQuestIds: existing?.completedQuestIds || [],
          redeemedRewardIds: existing?.redeemedRewardIds || [],
          wheelSpins: existing?.wheelSpins || 0,
          battlesVoted: existing?.battlesVoted || 0,
          top10SharedCount: existing?.top10SharedCount || 0,
          top10TrackIds: existing?.top10TrackIds || [],
          completedBookingsCount: existing?.completedBookingsCount || 0,
          marketplaceValueGenerated: existing?.marketplaceValueGenerated || 0,
          referralCode:
            existing?.referralCode ||
            buildReferralCode(input.handle, existing?.profileId || 'wcb'),
          referredBy: existing?.referredBy || '',
          referralCount: existing?.referralCount || 0,
          profileCouponClaimed: true,
          xpScore: existing?.xpScore || 0,
          createdAt: existing?.createdAt || nowIso,
          updatedAt: nowIso,
        },
        {
          title: existing
            ? 'Listener Profile Updated'
            : 'Profile Active (+250 Pts · Coupon WCLUB15)',
          subtitle: `${input.displayName} (${input.handle})`,
        }
      );
    },
    [finalizeAndSyncProfile]
  );

  const handleClaimReferralCode = useCallback(
    async (rawCode: string): Promise<boolean> => {
      const current = listenerProfileRef.current;
      const cleaned = rawCode.trim().toUpperCase();
      if (!current || !cleaned) return false;
      const ownCode = (
        current.referralCode || buildReferralCode(current.handle, current.profileId)
      ).toUpperCase();
      if (cleaned === ownCode || current.referredBy) return false;

      await finalizeAndSyncProfile(
        {
          ...current,
          referredBy: cleaned,
          referralCount: (current.referralCount || 0) + 1,
          clubPoints: (current.clubPoints ?? 0) + 250,
          xpScore: (current.xpScore ?? 0) + 250,
        },
        {
          title: 'Referral Applied (+250 Points)',
          subtitle: `Code ${cleaned} credited to ${current.handle}`,
        }
      );
      return true;
    },
    [finalizeAndSyncProfile]
  );

  const handleRedeemLoyaltyReward = useCallback(
    async (reward: LoyaltyRewardItem): Promise<LoyaltyRedemptionRecord | null> => {
      const current = listenerProfileRef.current;
      if (!current) {
        showMusicToast('Create Free Loyalty Card First', 'Enter your name above to claim 250 starter points.');
        return null;
      }

      const loyaltyStatus = computeLoyaltyStatus(current);
      if (!isTierUnlocked(loyaltyStatus.currentTier.id, reward.minTier)) {
        triggerHaptic(12);
        showMusicToast('Higher Tier Required', `Earn more Club Points to unlock ${reward.title}.`);
        return null;
      }

      if (loyaltyStatus.availablePoints < reward.pointsCost) {
        triggerHaptic(12);
        showMusicToast(
          'Not Enough Club Points',
          `Need ${reward.pointsCost.toLocaleString()} pts (Balance: ${loyaltyStatus.availablePoints.toLocaleString()} pts).`
        );
        return null;
      }

      const existingRedeemed = current.redeemedRewardIds || [];
      if (!reward.repeatable && existingRedeemed.includes(reward.id)) {
        showMusicToast('Already Claimed', 'This one-time reward is already in your My Vouchers vault.');
        return null;
      }

      const nowIso = new Date().toISOString();
      const voucherCode = generateVoucherCode(reward.voucherPrefix);
      const redemptionId = `red_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const record: LoyaltyRedemptionRecord = {
        redemptionId,
        profileId: current.profileId,
        holderName: current.displayName || 'W Club Member',
        holderHandle: current.handle || '@member',
        rewardId: reward.id,
        rewardTitle: reward.title,
        pointsCost: reward.pointsCost,
        voucherCode,
        note: reward.fulfillmentNote,
        createdAt: nowIso,
      };

      const nextAvailablePoints = Math.max(0, loyaltyStatus.availablePoints - reward.pointsCost);
      const nextPointsSpent = (current.pointsSpent || 0) + reward.pointsCost;
      const nextRedeemedIds = existingRedeemed.includes(reward.id)
        ? existingRedeemed
        : [...existingRedeemed, reward.id].slice(-30);

      await finalizeAndSyncProfile(
        {
          ...current,
          clubPoints: nextAvailablePoints,
          pointsSpent: nextPointsSpent,
          redeemedRewardIds: nextRedeemedIds,
        },
        undefined
      );

      saveLocalRedemption(record);
      try {
        await createRewardRedemptionInFirestore(record);
      } catch {
        // Local voucher cache already persisted even if offline
      }

      if (reward.instantWsGrant && reward.instantWsGrant > 0) {
        const nextWallet = addBonusWsToVirtualWallet(reward.instantWsGrant);
        setVirtualWallet(nextWallet);
      }

      if (reward.instantAdFreeHours && reward.instantAdFreeHours > 0) {
        const nextWallet = grantAdFreePassHours(reward.instantAdFreeHours);
        setVirtualWallet(nextWallet);
        setSponsorAdSkippedThisSession(true);
      }

      playIpodSound('select');
      triggerHaptic([10, 18, 12]);
      showMusicToast(
        `Redeemed: ${reward.title}`,
        `Voucher ${voucherCode} saved · ${nextAvailablePoints.toLocaleString()} Club Pts left`
      );
      return record;
    },
    [finalizeAndSyncProfile, showMusicToast, triggerHaptic]
  );

  const handleUgcBookingCompleted = useCallback(
    async (booking: UgcBooking) => {
      const current = listenerProfileRef.current;
      if (!current) return;
      const handleLower = current.handle.toLowerCase();
      const isParticipant =
        current.profileId === booking.creatorProfileId ||
        current.profileId === booking.ownerProfileId ||
        handleLower === booking.creatorHandle.toLowerCase() ||
        (booking.ownerHandle && handleLower === booking.ownerHandle.toLowerCase());
      if (!isParticipant) return;

      const addedValue = Math.max(0, Number(booking.estimatedValueUsd || 0));
      await finalizeAndSyncProfile(
        {
          ...current,
          completedBookingsCount: (current.completedBookingsCount || 0) + 1,
          winsCount: (current.winsCount || 0) + 1,
          marketplaceValueGenerated:
            Math.round(((current.marketplaceValueGenerated || 0) + addedValue) * 100) / 100,
          clubPoints: (current.clubPoints ?? 0) + 200,
          xpScore: (current.xpScore ?? 0) + 200,
        },
        {
          title: 'Booking Completed (+1 W · +200 Pts)',
          subtitle: `${booking.campaignTitle} added to your W's & Marketplace Volume`,
        }
      );
    },
    [finalizeAndSyncProfile]
  );

  const handleSetVisitorCity = useCallback(
    async (city: string) => {
      const cleanCity = city.trim().slice(0, 60);
      if (!cleanCity) return;
      const current = listenerProfileRef.current;
      if (current) {
        await finalizeAndSyncProfile(
          {
            ...current,
            city: cleanCity,
          },
          {
            title: `City Updated: ${cleanCity}`,
            subtitle: 'Included in live city stream intelligence',
          }
        );
      } else {
        showMusicToast(`Listening from ${cleanCity}`, 'Tracked in live city analytics');
      }
    },
    [finalizeAndSyncProfile, showMusicToast]
  );

  const handleVoteBattle = useCallback(
    async (battleId: string, side: 'A' | 'B') => {
      if (votedBattleIds.includes(battleId)) return;
      await castBattleVote(battleId, side);
      const nextVoted = [...votedBattleIds, battleId];
      setVotedBattleIds(nextVoted);
      saveVotedBattleIds(nextVoted);

      const current = listenerProfileRef.current;
      if (current) {
        const nextTasks = current.completedTaskIds.includes('vote_battle')
          ? current.completedTaskIds
          : [...current.completedTaskIds, 'vote_battle'];
        const addedWin = current.completedTaskIds.includes('vote_battle') ? 0 : 1;
        await finalizeAndSyncProfile(
          {
            ...current,
            battlesVoted: (current.battlesVoted || 0) + 1,
            clubPoints: (current.clubPoints ?? 0) + 150,
            completedTaskIds: nextTasks,
            winsCount: current.winsCount + addedWin,
          },
          {
            title: 'Battle Vote Counted (+75 Rank · +150 Pts)',
            subtitle: 'Thanks for judging the Social Wall battle',
          }
        );
      } else {
        showMusicToast('Vote Counted!', 'Claim a free handle to earn +75 Rank & +150 Pts');
      }
    },
    [votedBattleIds, finalizeAndSyncProfile, showMusicToast]
  );

  const handleRateSong = useCallback(
    (trackId: string, rating: number) => {
      const alreadyRated = Boolean(songRatings[trackId]);
      const next = saveSongRating(trackId, rating);
      setSongRatings(next);
      triggerHaptic(8);
      if (!alreadyRated) {
        handleAwardEngagementPoints(
          'rate_song',
          'Track Rating Bonus',
          ENGAGEMENT_POINT_REWARDS.rateSong
        ).catch(() => {});
      }
    },
    [songRatings, triggerHaptic, handleAwardEngagementPoints]
  );

  const handlePublishTop10 = useCallback(
    async (title: string, trackIds: string[], avgRating?: number): Promise<Top10Ranking | null> => {
      const current = listenerProfileRef.current;
      if (!current) {
        showMusicToast('Create a Handle First', 'Set your free listener handle to publish Top 10s');
        return null;
      }
      const created = await saveTop10ListToFirestore({
        profile: current,
        title,
        trackIds,
        avgRating,
      });
      const nextTasks = current.completedTaskIds.includes('share_top10')
        ? current.completedTaskIds
        : [...current.completedTaskIds, 'share_top10'];
      const addedWin = current.completedTaskIds.includes('share_top10') ? 0 : 1;
      await finalizeAndSyncProfile(
        {
          ...current,
          top10SharedCount: (current.top10SharedCount || 0) + 1,
          top10TrackIds: trackIds.slice(0, 10),
          clubPoints: (current.clubPoints ?? 0) + 200,
          completedTaskIds: nextTasks,
          winsCount: current.winsCount + addedWin,
        },
        {
          title: 'Top 10 Published (+120 Rank · +200 Pts)',
          subtitle: 'Copy your ?top10= link to share & earn upvotes',
        }
      );
      return created;
    },
    [finalizeAndSyncProfile, showMusicToast]
  );

  const handleCopyTop10Share = useCallback(
    (listId: string, title: string) => {
      const url =
        typeof window !== 'undefined'
          ? `${window.location.origin}/?top10=${encodeURIComponent(listId)}`
          : `/?top10=${encodeURIComponent(listId)}`;
      copyToClipboard(url, `top10-${listId}`);
      showMusicToast('Top 10 Link Copied', `${title} ready to share`);
    },
    [copyToClipboard, showMusicToast]
  );

  const handleLikeTop10 = useCallback(
    async (listId: string) => {
      if (likedTop10Ids.includes(listId)) return;
      await likeTop10List(listId);
      const next = [...likedTop10Ids, listId];
      setLikedTop10Ids(next);
      saveLikedTop10Ids(next);
      handleAwardEngagementPoints(
        'like_top10',
        'Top 10 Upvote Bonus',
        ENGAGEMENT_POINT_REWARDS.likeTop10
      ).catch(() => {});
    },
    [likedTop10Ids, handleAwardEngagementPoints]
  );

  const handleClaimQuest = useCallback(
    async (questId: string) => {
      const current = listenerProfileRef.current;
      if (!current) return;
      if ((current.completedQuestIds || []).includes(questId)) return;
      const quest = CLUB_QUESTS.find((q) => q.id === questId);
      if (!quest) return;

      const extraXpViaQuiz = Math.max(0, quest.xpReward - 120);
      await finalizeAndSyncProfile(
        {
          ...current,
          completedQuestIds: [...(current.completedQuestIds || []), questId],
          winsCount: current.winsCount + 1,
          quizPoints: (current.quizPoints || 0) + extraXpViaQuiz,
          clubPoints: (current.clubPoints ?? 0) + quest.pointsReward,
        },
        {
          title: `Quest Claimed: +${quest.pointsReward} Club Pts`,
          subtitle: `${quest.title} · +${quest.xpReward} Rank Pts`,
        }
      );
    },
    [finalizeAndSyncProfile]
  );

  const handleMentionDispatched = useCallback(
    (count: number) => {
      incrementMentionsSentCount(count);
      unlockListenerTask('mention_friend').catch(() => {});
      handleAwardEngagementPoints(
        'mention_friend',
        'Tagged a Friend (@Mention)',
        ENGAGEMENT_POINT_REWARDS.mentionFriend
      ).catch(() => {});
    },
    [unlockListenerTask, handleAwardEngagementPoints]
  );

  // Battery-friendly playback listening tracker (batches state & localStorage writes every 5s, Firestore every 30s)
  useEffect(() => {
    if (!isPlaying) return;
    let tickCount = 0;
    let pendingLocalSeconds = 0;
    let unlocked1m = liveListenSecondsRef.current >= 60;
    let unlocked5m = liveListenSecondsRef.current >= 300;

    const flushPendingListenBatch = () => {
      if (pendingLocalSeconds > 0) {
        recordTodayListenActivity(
          pendingLocalSeconds,
          0,
          listenerProfileRef.current?.streakDays || 1
        );
        pendingLocalSeconds = 0;
      }
      saveTrackListenMap(trackListenMapRef.current);
    };

    const timer = setInterval(() => {
      tickCount += 1;
      pendingLocalSeconds += 1;
      const track = catalogTracksRef.current[currentTrackIndexRef.current];
      const nextSec = liveListenSecondsRef.current + 1;
      liveListenSecondsRef.current = nextSec;

      if (track) {
        const prevEntry = trackListenMapRef.current[track.id] || {
          seconds: 0,
          title: track.title,
          artist: track.artist,
          genre: track.genre,
        };
        trackListenMapRef.current[track.id] = {
          seconds: prevEntry.seconds + 1,
          title: track.title,
          artist: track.artist,
          genre: track.genre,
        };
      }

      // Only trigger React state + disk write every 5s (or 2s when stats modal is open) and skip UI renders in hidden tabs
      const isStatsModalOpen =
        activeModalRef.current === 'profile' ||
        activeModalRef.current === 'club' ||
        activeModalRef.current === 'games';
      if (tickCount % 5 === 0) {
        flushPendingListenBatch();
        if (typeof document === 'undefined' || !document.hidden) {
          setLiveListenSeconds(nextSec);
        }
      } else if (isStatsModalOpen && !document.hidden) {
        setLiveListenSeconds(nextSec);
      }

      if (!unlocked1m && nextSec >= 5) {
        unlocked1m = true;
        unlockListenerTask('listen_1m').catch(() => {});
      }
      if (!unlocked5m && nextSec >= 9) {
        unlocked5m = true;
        unlockListenerTask('listen_5m').catch(() => {});
      }

      if (tickCount % 30 === 0 && listenerProfileRef.current) {
        const cur = listenerProfileRef.current;
        const topInfo = computeTopTrackFromMap(trackListenMapRef.current);
        const nextTracks = Math.max(cur.tracksPlayed, tracksPlayedCountRef.current);
        const qp = cur.quizPoints || 0;
        const rc = cur.reviewsCount || 0;
        const sc = cur.suggestionsCount || 0;
        const ach = cur.unlockedAchievementIds || [];
        const ws = cur.wheelSpins || 0;
        const bv = cur.battlesVoted || 0;
        const t10 = cur.top10SharedCount || 0;
        const synced: ListenerProfile = {
          ...cur,
          ...topInfo,
          totalListenSeconds: nextSec,
          tracksPlayed: nextTracks,
          dailyActivityMap: mergeDailyActivityMaps(loadDailyActivityMap(), cur.dailyActivityMap),
          clubPoints: (cur.clubPoints ?? 0) + 30,
          xpScore: computeXpScore(
            nextSec,
            nextTracks,
            cur.streakDays,
            cur.winsCount,
            qp,
            rc,
            sc,
            ach.length,
            ws,
            bv,
            t10
          ),
          updatedAt: new Date().toISOString(),
        };
        listenerProfileRef.current = synced;
        setListenerProfile(synced);
        saveLocalListenerProfile(synced);
        upsertListenerProfileInFirestore(synced).catch(() => {});
      }
    }, 1000);

    return () => {
      clearInterval(timer);
      flushPendingListenBatch();
      setLiveListenSeconds(liveListenSecondsRef.current);
    };
  }, [isPlaying, unlockListenerTask]);

  const initialTrackObj =
    SOUNDCLOUD_ALL_109_TRACKS[initialTrackState.current.index] || SOUNDCLOUD_ALL_109_TRACKS[0];
  const [trackInfo, setTrackInfo] = useState<{
    title: string;
    artist: string;
    artwork: string;
    permalink: string;
    durationFormatted: string;
    genre: string;
    plays: number;
  }>({
    title: initialTrackObj.title,
    artist: initialTrackObj.artist,
    artwork: initialTrackObj.artwork,
    permalink: initialTrackObj.permalink,
    durationFormatted: initialTrackObj.durationFormatted,
    genre: initialTrackObj.genre,
    plays: initialTrackObj.plays,
  });
  const scWidgetRef = useRef<any>(null);
  const scWidgetReadyRef = useRef<boolean>(false);
  const scBgIframeRef = useRef<HTMLIFrameElement | null>(null);
  const scLoadedTrackUrlRef = useRef<string>('');
  const scPlaybackCheckTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scErrorFallbackTriedRef = useRef<Set<string>>(new Set());
  const [scPlaybackBlocked, setScPlaybackBlocked] = useState<boolean>(false);
  const appleAudioARef = useRef<HTMLAudioElement | null>(null);
  const scDurationMsRef = useRef<number>(initialTrackObj.durationMs || 120000);
  const trackPlayTokenRef = useRef<number>(0);
  const selectSoundCloudTrackRef = useRef<
    (index: number, shouldAutoPlay?: boolean) => void
  >(() => {});
  const wakeTurntableLoopRef = useRef<() => void>(() => {});

  const clearScPlaybackWatchdog = useCallback(() => {
    if (scPlaybackCheckTimerRef.current) {
      clearTimeout(scPlaybackCheckTimerRef.current);
      scPlaybackCheckTimerRef.current = null;
    }
  }, []);

  const armScPlaybackWatchdog = useCallback(() => {
    clearScPlaybackWatchdog();
    setScPlaybackBlocked(false);
    const tokenSnapshot = trackPlayTokenRef.current;
    scPlaybackCheckTimerRef.current = setTimeout(() => {
      if (
        trackPlayTokenRef.current !== tokenSnapshot ||
        userPausedMusicRef.current ||
        catalogTracksRef.current[currentTrackIndexRef.current]?.audioPreviewUrl
      ) {
        return;
      }
      if (!scWidgetRef.current) {
        setScPlaybackBlocked(true);
        return;
      }
      try {
        scWidgetRef.current.isPaused((paused: boolean) => {
          if (
            paused &&
            trackPlayTokenRef.current === tokenSnapshot &&
            !userPausedMusicRef.current
          ) {
            setScPlaybackBlocked(true);
          }
        });
      } catch {
        setScPlaybackBlocked(true);
      }
    }, 2200);
  }, [clearScPlaybackWatchdog]);

  const getActiveAppleAudio = useCallback(() => appleAudioARef.current, []);

  const getTargetVolumeFraction = useCallback(() => {
    if (isMutedRef.current) return 0;
    return Math.max(0, Math.min(1, playerVolumeRef.current / 100));
  }, []);

  const getNextQueueIndex = useCallback(() => {
    const len = catalogTracksRef.current.length;
    if (len <= 1) return 0;
    if (shuffleModeRef.current) {
      let nextIdx = currentTrackIndexRef.current;
      let guard = 0;
      while (nextIdx === currentTrackIndexRef.current && guard < 8) {
        nextIdx = Math.floor(Math.random() * len);
        guard += 1;
      }
      return nextIdx;
    }
    return (currentTrackIndexRef.current + 1) % len;
  }, []);

  useEffect(() => {
    return () => {
      clearScPlaybackWatchdog();
    };
  }, [clearScPlaybackWatchdog]);

  const [scIframeSrc, setScIframeSrc] = useState<string | undefined>(() => {
    if (initialTrackState.current.fromShareLink && !initialTrackObj.audioPreviewUrl) {
      scLoadedTrackUrlRef.current = getSoundCloudTrackApiUrl(initialTrackObj);
      return getSoundCloudEmbedPlayerUrl(initialTrackObj, false);
    }
    return undefined;
  });

  // Pre-warm the SoundCloud Widget API + iframe smoothly on idle or immediately when Music opens,
  // so clicking Play runs synchronously inside the user's click gesture without autoplay friction.
  useEffect(() => {
    if (scIframeSrc) return;
    const warmSoundCloud = () => {
      void ensureSoundCloudWidgetApi();
      const targetTrack =
        catalogTracksRef.current[currentTrackIndexRef.current] || initialTrackObj;
      scLoadedTrackUrlRef.current = getSoundCloudTrackApiUrl(targetTrack);
      setScIframeSrc(getSoundCloudEmbedPlayerUrl(targetTrack, false));
    };

    if (activeModal === 'music') {
      warmSoundCloud();
      return;
    }

    const timer = window.setTimeout(warmSoundCloud, 750);
    return () => window.clearTimeout(timer);
  }, [scIframeSrc, activeModal, initialTrackObj]);

  const getSongShareUrl = useCallback(
    (trackIdx: number = currentTrackIndex) => {
      const tracks = catalogTracksRef.current;
      const track = tracks[trackIdx] || tracks[0];
      if (typeof window === 'undefined') {
        return `/?track=${track.index}`;
      }
      const url = new URL(window.location.href);
      url.searchParams.set('track', String(track.index));
      url.hash = '';
      return url.toString();
    },
    [currentTrackIndex]
  );

  const getSongSocialShareText = useCallback(
    (trackIdx: number = currentTrackIndex) => {
      const tracks = catalogTracksRef.current;
      const track = tracks[trackIdx] || tracks[0];
      const shareUrl = getSongShareUrl(trackIdx);
      return `Listening to "${track.title}" by ${track.artist} (Track #${track.index}/${tracks.length}) on Thewclubbiggs® — ${shareUrl}`;
    },
    [currentTrackIndex, getSongShareUrl]
  );

  const handleShareTrack = useCallback(
    (
      trackIdx: number = currentTrackIndex,
      mode: 'link' | 'social' = 'link',
      e?: React.MouseEvent
    ) => {
      if (e) {
        e.stopPropagation();
      }
      const tracks = catalogTracksRef.current;
      const track = tracks[trackIdx] || tracks[0];
      const textToCopy =
        mode === 'social' ? getSongSocialShareText(trackIdx) : getSongShareUrl(trackIdx);
      const copyKey = mode === 'social' ? `share-social-${track.id}` : `share-link-${track.id}`;

      copyToClipboard(textToCopy, copyKey);
      setShowShareSongBox(true);
      showMusicToast(
        mode === 'social' ? 'Social Post Copied' : 'Song Link Copied',
        `"${track.title}" ready to paste & share`
      );
    },
    [copyToClipboard, currentTrackIndex, getSongShareUrl, getSongSocialShareText, showMusicToast]
  );

  useEffect(() => {
    if (initialTrackState.current.fromShareLink) {
      const sharedTrack = SOUNDCLOUD_ALL_109_TRACKS[initialTrackState.current.index];
      setActiveModal('music');
      if (sharedTrack) {
        showMusicToast(
          `Shared Track #${sharedTrack.index} Loaded`,
          `${sharedTrack.title} · Tap Play to listen`
        );
      }
    }
  }, [showMusicToast]);

  const toggleSaveTrack = useCallback(
    (trackId: string, e?: React.MouseEvent) => {
      if (e) {
        e.stopPropagation();
      }
      setSavedTrackIds((prev) => {
        const exists = prev.includes(trackId);
        const next = exists ? prev.filter((id) => id !== trackId) : [...prev, trackId];
        if (!exists) {
          unlockListenerTask('save_track').catch(() => {});
        }
        try {
          localStorage.setItem('biggs_saved_tracks_v1', JSON.stringify(next));
        } catch {}
        return next;
      });
    },
    [unlockListenerTask]
  );

  const selectSoundCloudTrack = useCallback(
    (index: number, shouldAutoPlay = true) => {
      const tracks = catalogTracksRef.current;
      const normalizedIdx = ((index % tracks.length) + tracks.length) % tracks.length;
      const targetTrack = tracks[normalizedIdx];
      const isAppleTrack = Boolean(targetTrack.audioPreviewUrl);

      trackPlayTokenRef.current += 1;
      const myToken = trackPlayTokenRef.current;

      currentTrackIndexRef.current = normalizedIdx;
      setCurrentTrackIndex(normalizedIdx);
      const initialDurationMs = isAppleTrack ? 30000 : targetTrack.durationMs || 120000;
      scDurationMsRef.current = initialDurationMs;
      setPlaybackProgress({
        currentMs: 0,
        durationMs: initialDurationMs,
        percent: 0,
      });
      userPausedMusicRef.current = !shouldAutoPlay;
      if (shouldAutoPlay) {
        userTappedPlayRef.current = true;
        isPlayingRef.current = true;
        setIsPlaying(true);
        setTracksPlayedCount((c) => c + 1);
        if (isAppleTrack) {
          unlockListenerTask('apple_preview').catch(() => {});
        }
        triggerHaptic([10, 24, 14], 40);
        showMusicToast(
          isAppleTrack
            ? `Apple Music Preview · Track #${targetTrack.index}`
            : `Track #${targetTrack.index} of ${tracks.length}`,
          `${targetTrack.title} · ${targetTrack.artist}`
        );
      }

      setTrackInfo({
        title: targetTrack.title,
        artist: targetTrack.artist,
        artwork: targetTrack.artwork || '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.jpeg',
        permalink: targetTrack.permalink,
        durationFormatted: targetTrack.durationFormatted,
        genre: targetTrack.genre,
        plays: targetTrack.plays,
      });

      // CASE A: Incoming track is an HTML5 Audio (Apple Music preview)
      if (isAppleTrack && targetTrack.audioPreviewUrl) {
        if (scWidgetRef.current) {
          try {
            scWidgetRef.current.pause();
          } catch {}
        }

        const deck = getActiveAppleAudio();
        if (deck) {
          try {
            if (deck.src !== targetTrack.audioPreviewUrl) {
              deck.src = targetTrack.audioPreviewUrl;
            }
            deck.currentTime = 0;
            deck.volume = getTargetVolumeFraction();
            if (shouldAutoPlay) {
              const playPromise = deck.play();
              if (playPromise && typeof playPromise.catch === 'function') {
                playPromise.catch(() => {
                  isPlayingRef.current = false;
                  setIsPlaying(false);
                });
              }
            } else {
              deck.pause();
            }
          } catch {}
        }
        return;
      }

      // CASE B: Incoming track is SoundCloud
      const activeApple = getActiveAppleAudio();
      if (activeApple) {
        try {
          activeApple.pause();
        } catch {}
      }

      const trackApiUrl = getSoundCloudTrackApiUrl(targetTrack);
      void ensureSoundCloudWidgetApi();

      if (shouldAutoPlay) {
        armScPlaybackWatchdog();
      } else {
        clearScPlaybackWatchdog();
        setScPlaybackBlocked(false);
      }

      if (scWidgetRef.current && scWidgetReadyRef.current) {
        try {
          scLoadedTrackUrlRef.current = trackApiUrl;
          scWidgetRef.current.load(trackApiUrl, {
            auto_play: shouldAutoPlay,
            visual: false,
            show_artwork: false,
            hide_related: true,
            show_comments: false,
            show_user: false,
            show_reposts: false,
            show_teaser: false,
            color: '#ff5500',
            callback: () => {
              if (!scWidgetRef.current || trackPlayTokenRef.current !== myToken) return;
              if (catalogTracksRef.current[currentTrackIndexRef.current]?.audioPreviewUrl) {
                return;
              }
              try {
                scWidgetRef.current.getDuration((dur: number) => {
                  if (dur && dur > 0) {
                    scDurationMsRef.current = dur;
                    setPlaybackProgress((prev) => ({ ...prev, durationMs: dur }));
                  }
                });
                if (shouldAutoPlay) {
                  scWidgetRef.current.setVolume(
                    isMutedRef.current ? 0 : playerVolumeRef.current
                  );
                  scWidgetRef.current.play();
                  setIsPlaying(true);
                  isPlayingRef.current = true;
                }
              } catch {}
            },
          });
        } catch {
          scWidgetReadyRef.current = false;
          scLoadedTrackUrlRef.current = trackApiUrl;
          const embedUrl = getSoundCloudEmbedPlayerUrl(targetTrack, shouldAutoPlay);
          setScIframeSrc(embedUrl);
        }
      } else {
        scWidgetReadyRef.current = false;
        scLoadedTrackUrlRef.current = trackApiUrl;
        const embedUrl = getSoundCloudEmbedPlayerUrl(targetTrack, shouldAutoPlay);
        setScIframeSrc(embedUrl);
      }
    },
    [
      armScPlaybackWatchdog,
      clearScPlaybackWatchdog,
      getActiveAppleAudio,
      getTargetVolumeFraction,
      showMusicToast,
      triggerHaptic,
      unlockListenerTask,
    ]
  );

  selectSoundCloudTrackRef.current = selectSoundCloudTrack;

  const bindSoundCloudWidget = useCallback(() => {
    const iframe = scBgIframeRef.current;
    const scGlobal = (window as any).SC;
    const currentSrc = iframe?.getAttribute('src');
    if (!iframe || !currentSrc || currentSrc === 'about:blank' || !scGlobal || !scGlobal.Widget) {
      return false;
    }

    try {
      const widget = scGlobal.Widget(iframe);
      scWidgetRef.current = widget;

      // Clear any previous listeners before binding so onLoad + effect never duplicate callbacks
      try {
        widget.unbind(scGlobal.Widget.Events.READY);
        widget.unbind(scGlobal.Widget.Events.PLAY);
        widget.unbind(scGlobal.Widget.Events.PLAY_PROGRESS);
        widget.unbind(scGlobal.Widget.Events.PAUSE);
        widget.unbind(scGlobal.Widget.Events.FINISH);
        if (scGlobal.Widget.Events.ERROR) {
          widget.unbind(scGlobal.Widget.Events.ERROR);
        }
      } catch {}

      widget.bind(scGlobal.Widget.Events.READY, () => {
        scWidgetReadyRef.current = true;
        const activeTrack = catalogTracksRef.current[currentTrackIndexRef.current];
        if (!activeTrack || activeTrack.audioPreviewUrl) {
          return;
        }
        const desiredUrl = getSoundCloudTrackApiUrl(activeTrack);
        const shouldStartNow = userTappedPlayRef.current && !userPausedMusicRef.current;

        if (scLoadedTrackUrlRef.current && scLoadedTrackUrlRef.current !== desiredUrl) {
          scLoadedTrackUrlRef.current = desiredUrl;
          try {
            widget.load(desiredUrl, {
              auto_play: shouldStartNow,
              visual: false,
              show_artwork: false,
              hide_related: true,
              show_comments: false,
              show_user: false,
              show_reposts: false,
              show_teaser: false,
              color: '#ff5500',
              callback: () => {
                if (shouldStartNow) {
                  try {
                    widget.setVolume(isMutedRef.current ? 0 : playerVolumeRef.current);
                    widget.play();
                  } catch {}
                }
              },
            });
          } catch {}
          return;
        }

        try {
          widget.setVolume(isMutedRef.current ? 0 : playerVolumeRef.current);
          widget.getDuration((dur: number) => {
            if (dur && dur > 0) {
              scDurationMsRef.current = dur;
              setPlaybackProgress((prev) => ({ ...prev, durationMs: dur }));
            }
          });
        } catch {}

        if (shouldStartNow) {
          try {
            widget.play();
            isPlayingRef.current = true;
            setIsPlaying(true);
          } catch {}
        }
      });

      widget.bind(scGlobal.Widget.Events.PLAY, () => {
        scWidgetReadyRef.current = true;
        clearScPlaybackWatchdog();
        setScPlaybackBlocked(false);
        if (catalogTracksRef.current[currentTrackIndexRef.current]?.audioPreviewUrl) {
          try {
            widget.pause();
          } catch {}
          return;
        }
        isPlayingRef.current = true;
        setIsPlaying(true);
        try {
          widget.setVolume(isMutedRef.current ? 0 : playerVolumeRef.current);
          widget.getDuration((dur: number) => {
            if (dur && dur > 0) {
              scDurationMsRef.current = dur;
              setPlaybackProgress((prev) => ({ ...prev, durationMs: dur }));
            }
          });
        } catch {}
      });

      if (scGlobal.Widget.Events.ERROR) {
        widget.bind(scGlobal.Widget.Events.ERROR, () => {
          const activeTrack = catalogTracksRef.current[currentTrackIndexRef.current];
          if (!activeTrack || activeTrack.audioPreviewUrl) return;
          if (
            activeTrack.streamUrl &&
            !scErrorFallbackTriedRef.current.has(activeTrack.id)
          ) {
            scErrorFallbackTriedRef.current.add(activeTrack.id);
            scLoadedTrackUrlRef.current = activeTrack.streamUrl;
            try {
              widget.load(activeTrack.streamUrl, {
                auto_play: userTappedPlayRef.current && !userPausedMusicRef.current,
                visual: false,
                show_artwork: false,
                hide_related: true,
                show_comments: false,
                show_user: false,
                show_reposts: false,
                show_teaser: false,
                color: '#ff5500',
              });
              return;
            } catch {}
          }
          if (!userPausedMusicRef.current && autoAdvanceQueueRef.current) {
            selectSoundCloudTrackRef.current(getNextQueueIndex(), true);
          }
        });
      }

      widget.bind(scGlobal.Widget.Events.PLAY_PROGRESS, (e: any) => {
        if (catalogTracksRef.current[currentTrackIndexRef.current]?.audioPreviewUrl) {
          return;
        }
        if (typeof document !== 'undefined' && document.hidden) {
          return;
        }
        if (e && typeof e.currentPosition === 'number') {
          const activeTrack = catalogTracksRef.current[currentTrackIndexRef.current];
          const dur = scDurationMsRef.current || activeTrack?.durationMs || 120000;

          setPlaybackProgress((prev) => {
            const resolvedDur = prev.durationMs || dur;
            const pct = Math.min(
              100,
              Math.max(0, (e.relativePosition || e.currentPosition / resolvedDur) * 100)
            );
            const isMusicModalOpen = activeModalRef.current === 'music';
            const secChanged =
              Math.floor(e.currentPosition / 1000) !== Math.floor(prev.currentMs / 1000);
            if (!secChanged && (!isMusicModalOpen || Math.abs(pct - prev.percent) < 0.8)) {
              return prev;
            }
            return {
              currentMs: e.currentPosition,
              durationMs: resolvedDur,
              percent: pct,
            };
          });
        }
      });

      widget.bind(scGlobal.Widget.Events.PAUSE, () => {
        if (catalogTracksRef.current[currentTrackIndexRef.current]?.audioPreviewUrl) {
          return;
        }
        isPlayingRef.current = false;
        setIsPlaying(false);
      });

      widget.bind(scGlobal.Widget.Events.FINISH, () => {
        if (catalogTracksRef.current[currentTrackIndexRef.current]?.audioPreviewUrl) {
          return;
        }
        if (!userPausedMusicRef.current) {
          if (autoAdvanceQueueRef.current) {
            selectSoundCloudTrack(getNextQueueIndex(), true);
          } else {
            try {
              widget.seekTo(0);
              widget.play();
            } catch {
              isPlayingRef.current = false;
              setIsPlaying(false);
            }
          }
        } else {
          isPlayingRef.current = false;
          setIsPlaying(false);
        }
      });

      return true;
    } catch {
      return false;
    }
  }, [clearScPlaybackWatchdog, getNextQueueIndex, selectSoundCloudTrack]);

  useEffect(() => {
    if (!scIframeSrc) return;
    if (bindSoundCloudWidget()) return;

    let cancelled = false;
    void ensureSoundCloudWidgetApi().then((loaded) => {
      if (!cancelled && loaded) {
        bindSoundCloudWidget();
      }
    });

    let attempts = 0;
    const checkInterval = setInterval(() => {
      attempts++;
      if (bindSoundCloudWidget() || attempts > 50) {
        clearInterval(checkInterval);
      }
    }, 150);

    return () => {
      cancelled = true;
      clearInterval(checkInterval);
    };
  }, [bindSoundCloudWidget, scIframeSrc]);

  const togglePlayMusic = useCallback(
    (e?: React.MouseEvent | React.TouchEvent) => {
      if (e && 'stopPropagation' in e) {
        e.stopPropagation();
      }

      userTappedPlayRef.current = true;

      if (isPlayingRef.current) {
        userPausedMusicRef.current = true;
        clearScPlaybackWatchdog();
        if (appleAudioARef.current) {
          try {
            appleAudioARef.current.pause();
          } catch {}
        }
        if (scWidgetRef.current) {
          try {
            scWidgetRef.current.pause();
          } catch {}
        }
        isPlayingRef.current = false;
        setIsPlaying(false);
        showMusicToast('Music Paused', trackInfo.title);
        return;
      }

      userPausedMusicRef.current = false;
      const tracks = catalogTracksRef.current;
      const currentTrack = tracks[currentTrackIndexRef.current] || tracks[0];

      const activeApple = getActiveAppleAudio();
      if (currentTrack?.audioPreviewUrl && activeApple) {
        if (scWidgetRef.current) {
          try {
            scWidgetRef.current.pause();
          } catch {}
        }
        try {
          if (activeApple.src !== currentTrack.audioPreviewUrl) {
            activeApple.src = currentTrack.audioPreviewUrl;
          }
          activeApple.volume = getTargetVolumeFraction();
          const playPromise = activeApple.play();
          isPlayingRef.current = true;
          setIsPlaying(true);
          unlockListenerTask('apple_preview').catch(() => {});
          showMusicToast(
            `Apple Music Preview · Track #${currentTrack.index}`,
            `${currentTrack.title} · ${currentTrack.artist}`
          );
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
              isPlayingRef.current = false;
              setIsPlaying(false);
            });
          }
        } catch {}
        return;
      }

      if (appleAudioARef.current) {
        try {
          appleAudioARef.current.pause();
        } catch {}
      }

      void ensureSoundCloudWidgetApi();
      const desiredScUrl = getSoundCloudTrackApiUrl(currentTrack);
      armScPlaybackWatchdog();

      if (scWidgetRef.current && scWidgetReadyRef.current) {
        try {
          if (scLoadedTrackUrlRef.current !== desiredScUrl) {
            scLoadedTrackUrlRef.current = desiredScUrl;
            scWidgetRef.current.load(desiredScUrl, {
              auto_play: true,
              visual: false,
              show_artwork: false,
              hide_related: true,
              show_comments: false,
              show_user: false,
              show_reposts: false,
              show_teaser: false,
              color: '#ff5500',
              callback: () => {
                try {
                  scWidgetRef.current?.setVolume(isMutedRef.current ? 0 : playerVolumeRef.current);
                  scWidgetRef.current?.play();
                } catch {}
              },
            });
          } else {
            scWidgetRef.current.setVolume(isMutedRef.current ? 0 : playerVolumeRef.current);
            scWidgetRef.current.play();
          }
          isPlayingRef.current = true;
          setIsPlaying(true);
          showMusicToast(
            `Track #${currentTrack.index} of ${tracks.length}`,
            `${currentTrack.title} · ${currentTrack.artist}`
          );
        } catch {
          scWidgetReadyRef.current = false;
          scLoadedTrackUrlRef.current = desiredScUrl;
          const embedUrl = getSoundCloudEmbedPlayerUrl(currentTrack, true);
          setScIframeSrc(embedUrl);
        }
      } else {
        scWidgetReadyRef.current = false;
        scLoadedTrackUrlRef.current = desiredScUrl;
        const embedUrl = getSoundCloudEmbedPlayerUrl(currentTrack, true);
        setScIframeSrc(embedUrl);
        isPlayingRef.current = true;
        setIsPlaying(true);
        showMusicToast(
          `Track #${currentTrack.index} of ${tracks.length}`,
          `${currentTrack.title} · ${currentTrack.artist}`
        );
      }
    },
    [
      armScPlaybackWatchdog,
      clearScPlaybackWatchdog,
      getActiveAppleAudio,
      getTargetVolumeFraction,
      showMusicToast,
      trackInfo.title,
      unlockListenerTask,
    ]
  );

  const nextTrack = (e?: React.MouseEvent | React.TouchEvent) => {
    if (e && 'stopPropagation' in e) {
      e.stopPropagation();
    }
    triggerHaptic([10, 22, 14], 35);
    selectSoundCloudTrack(getNextQueueIndex(), true);
  };

  const prevTrack = (e?: React.MouseEvent | React.TouchEvent) => {
    if (e && 'stopPropagation' in e) {
      e.stopPropagation();
    }
    triggerHaptic([10, 22, 14], 35);
    const len = catalogTracksRef.current.length;
    const prevIdx = (currentTrackIndexRef.current - 1 + len) % len;
    selectSoundCloudTrack(prevIdx, true);
  };

  const handleMusicTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length > 0) {
      musicSwipeStartXRef.current = e.touches[0].clientX;
      musicSwipeStartYRef.current = e.touches[0].clientY;
    }
  };

  const handleMusicTouchEnd = (e: React.TouchEvent) => {
    if (
      musicSwipeStartXRef.current === null ||
      musicSwipeStartYRef.current === null ||
      e.changedTouches.length === 0
    ) {
      return;
    }
    const deltaX = e.changedTouches[0].clientX - musicSwipeStartXRef.current;
    const deltaY = e.changedTouches[0].clientY - musicSwipeStartYRef.current;
    musicSwipeStartXRef.current = null;
    musicSwipeStartYRef.current = null;

    if (Math.abs(deltaX) > 36 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
      e.stopPropagation();
      if (deltaX < 0) {
        nextTrack(e);
      } else {
        prevTrack(e);
      }
    }
  };

  const toggleShuffleMode = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    triggerHaptic(10, 40);
    setShuffleMode((prev) => {
      const next = !prev;
      shuffleModeRef.current = next;
      showMusicToast(
        next ? 'Shuffle Enabled' : 'Shuffle Off',
        next ? `Randomizing all ${catalogTracksRef.current.length} tracks` : 'Playing in playlist order'
      );
      return next;
    });
  };

  const triggerShufflePlayAll = () => {
    shuffleModeRef.current = true;
    setShuffleMode(true);
    const randomIdx = Math.floor(Math.random() * catalogTracksRef.current.length);
    selectSoundCloudTrack(randomIdx, true);
  };

  const toggleAutoAdvanceQueue = () => {
    setAutoAdvanceQueue((prev) => {
      const nextVal = !prev;
      autoAdvanceQueueRef.current = nextVal;
      return nextVal;
    });
  };

  const handleSeekBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const ratio = rect.width > 0 ? clickX / rect.width : 0;
    const activeTrack = catalogTracksRef.current[currentTrackIndexRef.current];

    const activeApple = getActiveAppleAudio();
    if (activeTrack?.audioPreviewUrl && activeApple) {
      const duration =
        Number.isFinite(activeApple.duration) && activeApple.duration > 0
          ? activeApple.duration * 1000
          : playbackProgress.durationMs || 30000;
      const targetMs = Math.round(ratio * duration);
      try {
        activeApple.currentTime = targetMs / 1000;
      } catch {}
      setPlaybackProgress({
        currentMs: targetMs,
        durationMs: duration,
        percent: ratio * 100,
      });
      if (!isPlayingRef.current) {
        togglePlayMusic();
      }
      return;
    }

    const duration = playbackProgress.durationMs || activeTrack?.durationMs || 120000;
    const targetMs = Math.round(ratio * duration);
    setPlaybackProgress({
      currentMs: targetMs,
      durationMs: duration,
      percent: ratio * 100,
    });
    if (scWidgetRef.current && scWidgetReadyRef.current) {
      try {
        scWidgetRef.current.seekTo(targetMs);
        if (!isPlayingRef.current) {
          userTappedPlayRef.current = true;
          userPausedMusicRef.current = false;
          scWidgetRef.current.play();
          isPlayingRef.current = true;
          setIsPlaying(true);
        }
      } catch {}
    } else if (!isPlayingRef.current) {
      togglePlayMusic();
    }
  };

  const handleVolumeChange = (newVol: number) => {
    const clamped = Math.max(0, Math.min(100, newVol));
    playerVolumeRef.current = clamped;
    isMutedRef.current = clamped === 0;
    setPlayerVolume(clamped);
    setIsMuted(clamped === 0);
    if (scWidgetRef.current) {
      try {
        scWidgetRef.current.setVolume(Math.round(clamped));
      } catch {}
    }
    const activeApple = getActiveAppleAudio();
    if (activeApple) {
      try {
        activeApple.volume = clamped / 100;
      } catch {}
    }
  };

  const toggleMuteVolume = () => {
    if (isMuted) {
      const restored = playerVolume > 0 ? playerVolume : 85;
      playerVolumeRef.current = restored;
      isMutedRef.current = false;
      setIsMuted(false);
      setPlayerVolume(restored);
      try {
        scWidgetRef.current?.setVolume(Math.round(restored));
      } catch {}
      const activeApple = getActiveAppleAudio();
      if (activeApple) {
        try {
          activeApple.volume = restored / 100;
        } catch {}
      }
    } else {
      isMutedRef.current = true;
      setIsMuted(true);
      try {
        scWidgetRef.current?.setVolume(0);
      } catch {}
      if (appleAudioARef.current) {
        try {
          appleAudioARef.current.volume = 0;
        } catch {}
      }
    }
  };

  const filteredQueueTracks = useMemo(() => {
    return catalogTracks.filter((item) => {
      if (
        queueFilter === 'mrbiggs' &&
        (item.source === 'apple_music' ||
          (!item.artist.toLowerCase().includes('biggs') &&
            !item.artistHandle.toLowerCase().includes('mike-morris')))
      )
        return false;
      if (queueFilter === 'liloso' && item.artist !== '00') return false;
      if (
        queueFilter === 'soundcloud' &&
        (item.source === 'apple_music' || Boolean(item.appleMusicUrl))
      )
        return false;
      if (
        queueFilter === 'agentmdg007' &&
        !item.artist.toLowerCase().includes('agentmdg007') &&
        !item.appleMusicUrl
      )
        return false;
      if (queueFilter === 'favorites' && !savedTrackIds.includes(item.id)) return false;
      if (!queueSearch.trim()) return true;
      const q = queueSearch.toLowerCase().trim();
      return (
        item.title.toLowerCase().includes(q) ||
        item.artist.toLowerCase().includes(q) ||
        item.artistHandle.toLowerCase().includes(q) ||
        (item.album ? item.album.toLowerCase().includes(q) : false) ||
        String(item.index) === q.replace('#', '')
      );
    }).sort((a, b) => {
      if (queueFilter === 'popular') return b.plays - a.plays;
      return a.index - b.index;
    });
  }, [catalogTracks, queueFilter, queueSearch, savedTrackIds]);

  const heroPrompt = 'Glad you stopped in. check me out just hit me up if you need me anytime ';

  // Lightweight post-load idle prefetch of only the two most frequently opened lightweight modals
  // so initial load stays ultra-fast and Three.js / heavy modals only load on demand.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const navConn = (navigator as unknown as { connection?: { saveData?: boolean } }).connection;
    if (navConn?.saveData) return;
    const prefetchLightweightModals = () => {
      void import('./components/MusicPlayerModal');
      void import('./components/ContactModal');
    };
    const schedulePrefetch = () => {
      const w = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      };
      if (typeof w.requestIdleCallback === 'function') {
        const id = w.requestIdleCallback(prefetchLightweightModals, { timeout: 3000 });
        return () => w.cancelIdleCallback?.(id);
      }
      const timer = window.setTimeout(prefetchLightweightModals, 2200);
      return () => window.clearTimeout(timer);
    };
    if (document.readyState === 'complete') {
      return schedulePrefetch();
    }
    let cleanup: (() => void) | undefined;
    const onLoad = () => {
      cleanup = schedulePrefetch();
    };
    window.addEventListener('load', onLoad, { once: true });
    return () => {
      window.removeEventListener('load', onLoad);
      cleanup?.();
    };
  }, []);

  // Hero video priming + viewport visibility (src/hero/useHeroVideoVisibility.ts)
  useHeroVideoVisibility(hero, {
    effectivePosterOnly,
    mobileVideoReady,
    smoothedVelocityRef,
    touchVelocityRef,
  });

  useEffect(() => {
    let unsubscribe: (() => void) | null = null;
    let connTimer: number | null = null;
    let idleId: number | null = null;
    let startTimer: number | null = null;

    const startFirebaseSession = () => {
      connTimer = window.setTimeout(() => {
        testConnection();
      }, 1800);

      unsubscribe = onAuthStateChanged(auth, async (authUser) => {
        // Guest (anonymous) accounts are only for database ownership checks;
        // to the rest of the app they still count as "not signed in".
        const user = authUser && !authUser.isAnonymous ? authUser : null;
        setCurrentUser(user);
        if (!authUser) void ensureGuestAuth();

        if (user) {
          setMeetingForm((prev) => ({
            ...prev,
            name: prev.name || user.displayName || '',
            email: prev.email || user.email || '',
          }));
          setNewsletterForm((prev) => ({
            ...prev,
            name: prev.name || user.displayName || '',
            email: prev.email || user.email || '',
          }));

          try {
            const userRef = doc(db, 'users', user.uid);
            const existingSnap = await getDoc(userRef);
            const existingCreatedAt = existingSnap.exists()
              ? existingSnap.data()?.createdAt
              : undefined;
            await setDoc(
              userRef,
              {
                email: user.email || '',
                displayName: user.displayName || 'Club Biggs Member',
                photoURL: user.photoURL || '',
                createdAt: existingCreatedAt || new Date().toISOString(),
              },
              { merge: true }
            );
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
          }
        }
      });
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(startFirebaseSession, { timeout: 1200 });
    } else {
      startTimer = window.setTimeout(startFirebaseSession, 350);
    }

    return () => {
      if (idleId !== null) win.cancelIdleCallback?.(idleId);
      if (startTimer !== null) window.clearTimeout(startTimer);
      if (connTimer !== null) window.clearTimeout(connTimer);
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPillsVisible(true);
    }, 60);
    return () => clearTimeout(timer);
  }, []);

  // Hero turntable engine: video seeking, rotation, auto-spin, paparazzi flashes (src/hero/useHeroTurntable.ts)
  const {
    attemptSeek,
    autoSpin360Ref,
    autoSpinResumeAtRef,
    handleHeroVideoMetadata,
    handleHeroVideoPlaying,
    handleHeroVideoReady,
    handleSeeked,
    isDraggingHeroRef,
    isRotatingHeroMobile,
    paparazziEnabled,
    paparazziRef,
    pulseMobileHeroRotation,
    rotateSubject,
    setHeroAngleDegrees,
    setPaparazziEnabled,
    syncHeroAngleImmediate,
    toggleAutoSpin360,
    unlockVideoDecoder,
  } = useHeroTurntable(hero, {
    activateVideoOnce,
    activeModal,
    activeModalRef,
    effectivePosterOnlyRef,
    isUnlockingVideoRef,
    lastRotationSourceRef,
    lastUserInteractionRef,
    pendingBooking,
    pendingBookingRef,
    prefersReducedMotion,
    smoothedVelocityRef,
    touchTargetTimeRef,
    touchVelocityRef,
    triggerHaptic,
    triggerRotationDetentHaptic,
    unlockListenerTask,
    videoUnlockedRef,
    wakeTurntableLoopRef,
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (
          e.defaultPrevented ||
          document.querySelector('[data-dressup-submodal="true"]')
        ) {
          return;
        }
        setActiveModal(null);
        setMobileMenuOpen(false);
        return;
      }
      if (!activeModalRef.current && !pendingBookingRef.current) {
        const activeTag = document.activeElement?.tagName;
        if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
        if (e.key === 'ArrowLeft') {
          rotateSubject(-1.8);
        } else if (e.key === 'ArrowRight') {
          rotateSubject(1.8);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [rotateSubject]);

  // Hero zoom reset, drag/pinch/wheel gestures and scroll-driven spin (src/hero/useHeroGestures.ts)
  useHeroGestures(hero, {
    activateVideoOnce,
    activeModal,
    activeModalRef,
    attemptSeek,
    autoSpin360Ref,
    autoSpinResumeAtRef,
    isDraggingHeroRef,
    lastRotationSourceRef,
    lastUserInteractionRef,
    mainContainerRef,
    pendingBookingRef,
    pulseMobileHeroRotation,
    smoothedVelocityRef,
    syncHeroAngleImmediate,
    touchVelocityRef,
    unlockListenerTask,
    unlockVideoDecoder,
    wakeTurntableLoopRef,
  });

  const copyEmail = (e?: React.MouseEvent) =>
    copyToClipboard(BIZ_CONTACT.email, 'email', e);

  const handleWheelDiscover = useCallback(
    async (trackIdx: number, result: WheelSpinResult) => {
      selectSoundCloudTrack(trackIdx, true);
      const current = listenerProfileRef.current;
      if (current) {
        const nextTasks = current.completedTaskIds.includes('spin_wheel')
          ? current.completedTaskIds
          : [...current.completedTaskIds, 'spin_wheel'];
        const addedWin = current.completedTaskIds.includes('spin_wheel') ? 0 : 1;
        await finalizeAndSyncProfile(
          {
            ...current,
            wheelSpins: (current.wheelSpins || 0) + 1,
            clubPoints: (current.clubPoints ?? 0) + 80,
            completedTaskIds: nextTasks,
            winsCount: current.winsCount + addedWin,
          },
          {
            title: `Wheel Spun: ${result.title}`,
            subtitle: `+40 Rank · +80 Club Pts (${result.mode})`,
          }
        );
      } else {
        showMusicToast(`Wheel Pick: ${result.title}`, `${result.artist} · Claim a handle for +80 Pts`);
      }
    },
    [selectSoundCloudTrack, finalizeAndSyncProfile, showMusicToast]
  );

  const handleQuickDropSignup = useCallback(
    async (email: string) => {
      const cleanEmail = email.trim().slice(0, 150);
      if (!cleanEmail) return;
      const subId = `sub_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      await setDoc(doc(db, 'newsletter_subscribers', subId), {
        email: cleanEmail,
        name: listenerProfileRef.current?.displayName || 'Player Drop Fan',
        interests: 'First Access to Drops (Music Player)',
        createdAt: new Date().toISOString(),
      });
      showMusicToast('Drop Access Unlocked', `${cleanEmail} subscribed for first access`);
    },
    [showMusicToast]
  );

  const handleConfirmCalendarBooking = async () => {
    if (!pendingBooking) return;
    setCalendarLoading(true);
    setCalendarError(null);

    try {
      let token = getCachedAccessToken();
      if (!token) {
        const authResult = await signInWithGoogleCalendar();
        token = authResult?.accessToken || getCachedAccessToken();
        if (authResult?.user) {
          setCurrentUser(authResult.user);
        }
      }

      if (!token) {
        throw new Error(
          'Please sign in and grant Google Calendar permissions to schedule the booking.'
        );
      }

      const created = await createGoogleCalendarEvent(token, {
        summary: pendingBooking.summary,
        description: pendingBooking.description,
        location: pendingBooking.location,
        startDateTime: pendingBooking.startDateTime,
        endDateTime: pendingBooking.endDateTime,
        attendeeEmail: pendingBooking.attendeeEmail || currentUser?.email || undefined,
      });

      playIpodSound('confirm');
      triggerHaptic([12, 24, 16]);
      setCalendarSuccessEvent(created);
      setConfirmedCalendarSummary({ event: created, booking: pendingBooking });
      setPendingBooking(null);
      showMusicToast(
        'Booking Confirmed',
        `${pendingBooking.summary} · ${pendingBooking.displayDate}`
      );
    } catch (err: any) {
      setCalendarError(
        err.message ||
          'Failed to add event to Google Calendar. Please ensure permissions are granted.'
      );
    } finally {
      setCalendarLoading(false);
    }
  };

  const openModalView = useCallback(
    (sectionName: Exclude<ModalType, null>) => {
      if (sectionName === 'media' || sectionName === 'club') {
        setWallInitialTab('chat');
        setWallTabNavNonce((n) => n + 1);
        setClubInitialTab('socialWall');
        setActiveModal('club');
      } else if (sectionName === 'profile') {
        setWallInitialTab('profile');
        setWallTabNavNonce((n) => n + 1);
        setClubInitialTab('profile');
        setActiveModal('club');
      } else if (sectionName === 'analytics') {
        setWallInitialTab('analytics');
        setWallTabNavNonce((n) => n + 1);
        setClubInitialTab('socialWall');
        setActiveModal('club');
      } else if (sectionName === 'talent') {
        setWallInitialTab('deals');
        setWallTabNavNonce((n) => n + 1);
        setClubInitialTab('socialWall');
        setActiveModal('club');
      } else {
        setActiveModal(sectionName);
      }
      setMobileMenuOpen(false);
      triggerHaptic(8);
    },
    [triggerHaptic]
  );

  const handleNavClick = openModalView;

  const openFeedbackVotesBoard = useCallback(() => {
    setFeedbackDialogOpen(false);
    setWallInitialTab('suggestions');
    setWallTabNavNonce((n) => n + 1);
    openModalView('media');
  }, [openModalView]);

  const handleCollabSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collabForm.name || !collabForm.email || !collabForm.message || submittingCollab) return;

    setSubmittingCollab(true);
    try {
      const inquiryId = `inq_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const rawBudget = collabForm.budget.trim();
      const formattedBudget = rawBudget
        ? /^\d/.test(rawBudget)
          ? `$${rawBudget}`
          : rawBudget
        : '';
      const combinedMessage = formattedBudget
        ? `Budget: ${formattedBudget}\n${collabForm.message.trim()}`
        : collabForm.message.trim();
      await setDoc(doc(db, 'inquiries', inquiryId), {
        name: collabForm.name.trim().slice(0, 100),
        email: collabForm.email.trim().slice(0, 150),
        company: (collabForm.company.trim() || 'Independent').slice(0, 100),
        projectType: collabForm.projectType.slice(0, 50),
        message: combinedMessage.slice(0, 1000),
        createdAt: new Date().toISOString(),
      });
      setCollabSubmitted(true);
      setCollabForm({
        name: '',
        email: '',
        company: '',
        projectType: 'Brand Collab',
        budget: '',
        message: '',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'inquiries');
    } finally {
      setSubmittingCollab(false);
    }
  };

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailVal = (newsletterForm.email || currentUser?.email || '').trim().slice(0, 150);
    if (!emailVal || submittingNewsletter) return;

    setSubmittingNewsletter(true);
    try {
      const subId = `sub_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      await setDoc(doc(db, 'newsletter_subscribers', subId), {
        email: emailVal,
        name: (newsletterForm.name || currentUser?.displayName || '').trim().slice(0, 100),
        interests: newsletterForm.interests.slice(0, 100),
        createdAt: new Date().toISOString(),
      });
      setNewsletterSubmitted(true);
      setNewsletterForm({
        email: '',
        name: '',
        interests: 'All Updates & Drops',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'newsletter_subscribers');
    } finally {
      setSubmittingNewsletter(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
    <div
      ref={mainContainerRef}
      className="relative w-screen h-[100dvh] bg-black text-white overflow-y-auto overflow-x-hidden select-none"
      style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
    >
      {/* FULL 360° 1080p HD HERO TURNTABLE STAGE (LIVE FRONT ARC VIDEO + LEFT/BACK/RIGHT STUDIO ARTIFACTS) */}
      <HeroTurntableStage
        ref={heroStageRef}
        videoRef={videoRef}
        effectivePosterOnly={effectivePosterOnly}
        isMobileScreen={isMobileScreen}
        mobileVideoReady={mobileVideoReady}
        videoActive={videoActive}
        initialAngleDeg={HERO_START_ANGLE_DEG}
        zoomScale={heroZoom}
        onSeeked={handleSeeked}
        onVideoMetadata={handleHeroVideoMetadata}
        onVideoReady={handleHeroVideoReady}
        onVideoPlaying={handleHeroVideoPlaying}
      />

      {/* VOLUMETRIC STUDIO KEY-LIGHT RIG */}
      <div
        className="fixed inset-0 pointer-events-none lighting-luxe"
        style={{ zIndex: 0 }}
      />

      {/* SUBTLE EDITORIAL VIGNETTE */}
      <div className="fixed inset-0 pointer-events-none editorial-vignette" style={{ zIndex: 0 }} />

      {/* PAPARAZZI CAM FLASHING LIGHTS & MECHANICAL SHUTTER ON HERO */}
      <HeroPaparazziOverlay
        ref={paparazziRef}
        enabled={paparazziEnabled}
        onToggleEnabled={() => setPaparazziEnabled((prev) => !prev)}
        active={Boolean(
          !activeModal &&
            !pendingBooking &&
            !mobileMenuOpen &&
            !feedbackDialogOpen &&
            !fanChatOpen &&
            isHeroInViewport
        )}
        uiOpacity={heroScrollOpacity}
        reducedMotion={Boolean(prefersReducedMotion)}
        hasTopRightOffset={Boolean(isLowBandwidthMode || forcePosterMode !== null)}
        onTriggerHaptic={triggerHaptic}
      />

      {/* Editorial Left Vertical Monograph Index */}
      <div
        className="hidden lg:flex fixed left-6 top-1/2 -translate-y-1/2 z-10 pointer-events-none flex-col items-center gap-3 transition-opacity duration-200"
        style={{ opacity: heroScrollOpacity * 0.65 }}
      >
        <div className="w-[1px] h-12 bg-gradient-to-b from-transparent via-amber-200/50 to-white/20" />
        <span
          className="text-[9px] font-mono uppercase tracking-[0.32em] text-white/60"
          style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
        >
          PHOTO AND VIDEOS · THEWCLUBBIGGS®
        </span>
        <div className="w-[1px] h-12 bg-gradient-to-b from-white/20 via-amber-200/50 to-transparent" />
      </div>

      {/* PERSISTENT BACKGROUND AUDIO ENGINES (SOUNDCLOUD + APPLE MUSIC PREVIEWS) */}
      <div
        className="fixed bottom-0 left-0 w-[320px] h-[166px] opacity-[0.004] pointer-events-none z-0"
        aria-hidden="true"
      >
        <iframe
          ref={scBgIframeRef}
          width="320"
          height="166"
          scrolling="no"
          frameBorder="no"
          allow="autoplay *; encrypted-media *; fullscreen *"
          src={scIframeSrc}
          onLoad={() => bindSoundCloudWidget()}
          title="Thewclubbiggs In-Site Audio Engine"
        />
        <audio
          ref={appleAudioARef}
          preload="none"
          onLoadedMetadata={(e) => {
            if (!catalogTracksRef.current[currentTrackIndexRef.current]?.audioPreviewUrl) return;
            const durSec = e.currentTarget.duration;
            if (Number.isFinite(durSec) && durSec > 0) {
              setPlaybackProgress((prev) => ({ ...prev, durationMs: Math.round(durSec * 1000) }));
            }
          }}
          onTimeUpdate={(e) => {
            if (!catalogTracksRef.current[currentTrackIndexRef.current]?.audioPreviewUrl) return;
            if (typeof document !== 'undefined' && document.hidden) return;
            const audio = e.currentTarget;
            const curMs = Math.round(audio.currentTime * 1000);
            const durMs =
              Number.isFinite(audio.duration) && audio.duration > 0
                ? Math.round(audio.duration * 1000)
                : 30000;
            const pct = durMs > 0 ? Math.min(100, Math.max(0, (curMs / durMs) * 100)) : 0;
            setPlaybackProgress((prev) => {
              const secChanged = Math.floor(curMs / 1000) !== Math.floor(prev.currentMs / 1000);
              const pctThreshold = activeModalRef.current === 'music' ? 0.35 : 1.0;
              if (!secChanged && Math.abs(pct - prev.percent) < pctThreshold) return prev;
              return { currentMs: curMs, durationMs: durMs, percent: pct };
            });
          }}
          onPlay={() => {
            if (!catalogTracksRef.current[currentTrackIndexRef.current]?.audioPreviewUrl) return;
            isPlayingRef.current = true;
            setIsPlaying(true);
          }}
          onPause={(e) => {
            if (!catalogTracksRef.current[currentTrackIndexRef.current]?.audioPreviewUrl) return;
            if (e.currentTarget.ended) return;
            isPlayingRef.current = false;
            setIsPlaying(false);
          }}
          onEnded={(e) => {
            if (!catalogTracksRef.current[currentTrackIndexRef.current]?.audioPreviewUrl) return;
            if (!userPausedMusicRef.current) {
              if (autoAdvanceQueueRef.current) {
                selectSoundCloudTrackRef.current(getNextQueueIndex(), true);
              } else {
                try {
                  e.currentTarget.currentTime = 0;
                  e.currentTarget.play().catch(() => {
                    isPlayingRef.current = false;
                    setIsPlaying(false);
                  });
                } catch {
                  isPlayingRef.current = false;
                  setIsPlaying(false);
                }
              }
            } else {
              isPlayingRef.current = false;
              setIsPlaying(false);
            }
          }}
        />
      </div>

      {/* TOP HEADER & MOBILE DRAWER */}
      <TopHeader
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
        heroScrollOpacity={heroScrollOpacity}
        totalCatalogTracks={catalogTracks.length}
        profileAvatarUrl={listenerProfile?.avatarDataUrl}
        profileDisplayName={listenerProfile?.displayName}
        isOfficialMember={Boolean(memberProfile)}
        isOwnerAdmin={isOwnerAdmin}
        unreadBookingsCount={unreadBookingsCount}
        onNavigate={(modal) => {
          setOpenBagDrawerOnShop(false);
          handleNavClick(modal);
        }}
        onOpenBag={() => {
          setOpenBagDrawerOnShop(true);
          handleNavClick('shop');
        }}
        onOpenIndex={() => setSiteIndexOpen(true)}
        onOpenFeedback={openFeedbackVotesBoard}
        onOpenOwnerInbox={() => openModalView('inbox')}
        onTriggerHaptic={triggerHaptic}
      />

      {/* MAIN PAGE TOP FRAME SLOT — OFFICIAL SITE SPONSORS */}
      <SiteSponsorFrameSlot
        sponsors={siteSponsors}
        heroScrollOpacity={heroScrollOpacity}
        hidden={Boolean(activeModal || pendingBooking || confirmedCalendarSummary || mobileMenuOpen || siteSearchOpen)}
        totalSiteVisits={totalSiteVisits}
        availableWs={availableWs}
        adFreeActive={adFreeActive || sponsorAdSkippedThisSession}
        adFreeRemainingLabel={adFreeActive ? adFreeRemainingLabel : 'Skipped'}
        onSkipSingleAd={() => handleSpendWsSkipAd('single', 'sponsor')}
        onActivateAdFreePass={() => handleSpendWsSkipAd('24h', 'sponsor')}
        onBookSponsorSlot={() => {
          triggerHaptic(8);
          playIpodSound('select');
          setBookingInitialSubView('sponsor');
          openModalView('tour');
        }}
      />

      {/* LOW-BANDWIDTH DATA SAVER TOGGLE (Only shown when slow connection / reduced motion detected) */}
      {!activeModal && !pendingBooking && (isLowBandwidthMode || forcePosterMode !== null) && (
        <div
          className="fixed top-[54px] right-4 sm:right-6 z-10 pointer-events-none transition-all duration-200"
          style={{
            opacity: mobileMenuOpen ? 0 : heroScrollOpacity,
            transform: `translateY(${(1 - heroScrollOpacity) * -16}px)`,
            pointerEvents: !mobileMenuOpen && heroScrollOpacity >= 0.2 ? 'auto' : 'none',
          }}
        >
          <button
            type="button"
            onClick={() => {
              setForcePosterMode((prev) => !(prev ?? isLowBandwidthMode));
              triggerHaptic(8);
            }}
            className="h-7 px-2.5 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 text-[10px] font-mono text-white/80 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
            title="Switch between Static Poster (Data Saver) and 360° Video"
          >
            <Wifi className="w-3 h-3" strokeWidth={2.2} />
            <span>{effectivePosterOnly ? 'Poster' : '360°'}</span>
          </button>
        </div>
      )}

      {/* MINIMIZED 1080p HD HERO SPECS ZOOM PILL (Compact at 1.0×, expands mini controls when zoomed) */}
      {!activeModal && !pendingBooking && !mobileMenuOpen && !siteSearchOpen && (
        <div
          data-no-scrub
          className="fixed right-3 sm:right-5 z-20 transition-all duration-200"
          style={{
            top: isLowBandwidthMode || forcePosterMode !== null ? '136px' : '106px',
            opacity: heroZoom > 1.05 ? 1 : isHeroInViewport ? 0.9 : 0,
            pointerEvents: heroZoom > 1.05 || isHeroInViewport ? 'auto' : 'none',
          }}
        >
          {heroZoom <= 1.05 ? (
            <button
              type="button"
              onClick={() => {
                focusHeroSpecsZoom();
                triggerHaptic(8);
              }}
              aria-label="Zoom in on 1080p hero specs"
              title="Zoom in on 1080p Specs (or double-tap / pinch)"
              className="crystal-mini-bar h-7 px-2 rounded-full text-[10px] font-bold tracking-tight text-slate-800 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer hover:scale-[1.04] active:scale-[0.96] transition-transform"
            >
              <ScanSearch className="w-3 h-3 text-[#E8531E] shrink-0" strokeWidth={2.3} />
              <span>Specs</span>
            </button>
          ) : (
            <div className="crystal-mini-bar inline-flex items-center gap-0.5 p-0.5 rounded-full">
              <button
                type="button"
                onClick={() => {
                  stepHeroZoom(-0.5);
                  triggerHaptic(6);
                }}
                disabled={heroZoom <= 1.01}
                aria-label="Zoom out hero view"
                title="Zoom Out"
                className="w-6 h-6 rounded-full inline-flex items-center justify-center text-slate-700 hover:bg-white/80 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
              >
                <ZoomOut className="w-3 h-3" strokeWidth={2.3} />
              </button>

              <button
                type="button"
                onClick={() => {
                  focusHeroSpecsZoom();
                  triggerHaptic(8);
                }}
                aria-label="Reset hero zoom"
                title="Tap to reset to 1.0× (drag to pan)"
                className="crystal-btn-orange text-white h-6 px-2 rounded-full text-[10px] font-bold tracking-tight inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{heroZoom.toFixed(1)}×</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  stepHeroZoom(0.5);
                  triggerHaptic(6);
                }}
                disabled={heroZoom >= 3.45}
                aria-label="Zoom in hero view"
                title="Zoom In (up to 3.5×)"
                className="w-6 h-6 rounded-full inline-flex items-center justify-center text-slate-700 hover:bg-white/80 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
              >
                <ZoomIn className="w-3 h-3" strokeWidth={2.3} />
              </button>

              <button
                type="button"
                onClick={() => {
                  playIpodSound('menu');
                  resetHeroZoom();
                  triggerHaptic(6);
                }}
                aria-label="Reset hero zoom to 1x"
                title="Reset Zoom"
                className="w-6 h-6 rounded-full inline-flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-white/80 transition-colors cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3 h-3" strokeWidth={2.3} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Floating Tap-To-Play & Booking Confirmation Feedback Toast (Prismatic Crystal Toast) */}
      <AnimatePresence>
        {musicToast && (
          <motion.div
            key={`${musicToast.message}-${musicToast.sub || ''}`}
            initial={{ opacity: 0, y: -16, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className="fixed top-[58px] sm:top-20 left-1/2 -translate-x-1/2 z-[70] pointer-events-none max-w-[calc(100vw-24px)]"
          >
            <div className="crystal-toast flex items-center gap-2 px-4 py-2 rounded-full max-w-full">
              <span className="text-xs font-semibold text-[#E8531E] whitespace-nowrap shrink-0">
                {musicToast.message}
              </span>
              {musicToast.sub && (
                <>
                  <span className="text-slate-300 shrink-0">·</span>
                  <span className="text-xs text-slate-600 font-medium max-w-[160px] sm:max-w-[230px] truncate">
                    {musicToast.sub}
                  </span>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* HERO SECTION — INTERACTIVE 360° DRAG & SCROLL-DRIVEN TURNTABLE RUNWAY */}
      <HeroRunway
        copiedKey={copiedKey}
        handleNavClick={handleNavClick}
        heroForegroundRef={heroForegroundRef}
        heroPrompt={heroPrompt}
        heroScrimRef={heroScrimRef}
        heroScrollOpacity={heroScrollOpacity}
        heroSectionRef={heroSectionRef}
        heroZoom={heroZoom}
        isMobileScreen={isMobileScreen}
        isRotatingHeroMobile={isRotatingHeroMobile}
        pillsVisible={pillsVisible}
        setOpenBagDrawerOnShop={setOpenBagDrawerOnShop}
      />

      {/* QUIET, SPACIOUS OFFICIAL BUSINESS FOOTER */}
      <SiteFooter
        copiedKey={copiedKey}
        copyEmail={copyEmail}
        openFeedbackVotesBoard={openFeedbackVotesBoard}
        triggerHaptic={triggerHaptic}
      />

      {/* INTERACTIVE MODAL DIALOGS */}
      <AnimatePresence>
        {activeModal && (
          <motion.div
            key="editorial-modal-backdrop"
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className={`fixed inset-0 z-50 flex ${
              activeModal === 'shop' && !shopFullscreen
                ? 'items-start pt-1.5 px-1 sm:items-center sm:p-6'
                : activeModal === 'shop' && shopFullscreen
                ? 'items-center p-0'
                : 'items-end sm:items-center p-0 sm:p-6'
            } justify-center bg-black/80`}
            onClick={() => {
              setActiveModal(null);
              triggerHaptic(8);
            }}
          >
            <motion.div
              key="editorial-modal-surface"
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: 22, scale: 0.975 }
              }
              animate={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : { opacity: 1, y: 0, scale: 1 }
              }
              exit={
                prefersReducedMotion
                  ? { opacity: 0, transition: { duration: 0.1 } }
                  : {
                      opacity: 0,
                      y: 16,
                      scale: 0.98,
                      transition: { duration: 0.14, ease: 'easeIn' },
                    }
              }
              transition={
                prefersReducedMotion
                  ? { duration: 0.1 }
                  : { type: 'spring', stiffness: 390, damping: 32 }
              }
              className={`origin-bottom sm:origin-center relative w-full ${
                activeModal === 'shop' && shopFullscreen
                  ? 'max-w-none h-[100dvh] max-h-[100dvh] rounded-none border-0 p-0 overflow-hidden'
                  : `${
                      activeModal === 'shop'
                        ? 'max-w-6xl p-2 sm:p-4 rounded-[22px] sm:rounded-[28px] max-h-[97dvh] sm:max-h-[94dvh] [-webkit-overflow-scrolling:touch] touch-pan-y md:overflow-hidden'
                        : activeModal === 'Lookbook' || activeModal === 'talent'
                        ? 'max-w-5xl p-4 sm:p-7 rounded-t-[28px] sm:rounded-[28px] max-h-[95dvh] sm:max-h-[90dvh]'
                        : activeModal === 'profile' ||
                          activeModal === 'games' ||
                          activeModal === 'rewards' ||
                          activeModal === 'club'
                        ? 'max-w-4xl p-4 sm:p-7 rounded-t-[28px] sm:rounded-[28px] max-h-[95dvh] sm:max-h-[90dvh]'
                        : 'max-w-3xl p-4 sm:p-7 rounded-t-[28px] sm:rounded-[28px] max-h-[95dvh] sm:max-h-[90dvh]'
                    } border-b-0 sm:border-b overflow-y-auto overscroll-y-contain pb-safe`
              } ${
                activeModal === 'music'
                  ? 'crystal-modal-surface border text-[#161D2A]'
                  : activeModal === 'calendar'
                  ? 'lg-calendar-modal border text-[#11151E]'
                  : activeModal === 'profile' ||
                    activeModal === 'games' ||
                    activeModal === 'rewards' ||
                    activeModal === 'talent'
                  ? 'profile-3d-modal border text-[#0F172A]'
                  : activeModal === 'club'
                  ? 'vip-lifeos-modal border text-[#18181B]'
                  : activeModal === 'Lookbook'
                  ? 'visuals-3d-modal border text-[#181A2C]'
                  : activeModal === 'bio'
                  ? 'chrome-bio-modal border text-[#F4F7FC]'
                  : 'editorial-modal-surface border border-[#D4AF37]/40 text-white shadow-[0_-16px_40px_rgba(0,0,0,0.8)]'
              }`}
              onClick={(e) => e.stopPropagation()}
            >
            {!(activeModal === 'shop' && shopFullscreen) && activeModal !== 'shop' && (
            <div
              className={`w-12 h-1 rounded-full mx-auto mb-3 sm:hidden shrink-0 ${
                activeModal === 'music' ||
                activeModal === 'calendar' ||
                activeModal === 'profile' ||
                activeModal === 'games' ||
                activeModal === 'rewards' ||
                activeModal === 'talent' ||
                activeModal === 'club' ||
                activeModal === 'Lookbook'
                  ? 'bg-slate-500/45'
                  : activeModal === 'bio'
                  ? 'bg-slate-200/55'
                  : 'bg-white/40'
              }`}
            />
            )}
            {activeModal !== 'music' &&
              activeModal !== 'calendar' &&
              activeModal !== 'profile' &&
              activeModal !== 'games' &&
              activeModal !== 'rewards' &&
              activeModal !== 'talent' &&
              activeModal !== 'club' &&
              activeModal !== 'Lookbook' && (
              <div
                className={`pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-2/3 h-[1px] ${
                  activeModal === 'bio'
                    ? 'bg-gradient-to-r from-transparent via-white/90 to-transparent'
                    : 'bg-gradient-to-r from-transparent via-[#D4AF37]/75 to-transparent'
                }`}
              />
            )}

            {/* STICKY COMPACT MODAL HEADER BAR (EASY-TO-READ CLOSE & NAVIGATION) */}
            {!(activeModal === 'shop' && shopFullscreen) && (
            <div
              className={`sticky ${
                activeModal === 'shop'
                  ? '-top-2 sm:-top-5 -mx-2 sm:-mx-5 -mt-2 sm:-mt-5 mb-1.5 sm:mb-3 px-3 sm:px-5 py-1.5 sm:py-2'
                  : '-top-4 sm:-top-7 -mx-4 sm:-mx-7 -mt-4 sm:-mt-7 mb-4 px-3.5 sm:px-5 py-2.5'
              } z-30 ${
                activeModal === 'music'
                  ? 'crystal-header-bar'
                  : activeModal === 'calendar'
                  ? 'lg-calendar-header'
                  : activeModal === 'profile' ||
                    activeModal === 'games' ||
                    activeModal === 'rewards' ||
                    activeModal === 'talent'
                  ? 'profile-3d-header'
                  : activeModal === 'club'
                  ? 'vip-lifeos-header'
                  : activeModal === 'Lookbook'
                  ? 'visuals-3d-header'
                  : activeModal === 'bio'
                  ? 'chrome-bio-header'
                  : 'bg-[#14110E] border-b border-[#E5C158]/35 text-white shadow-[0_6px_20px_rgba(0,0,0,0.55)]'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={handleModalBack}
                    aria-label="Go back"
                    title="Back"
                    className={
                      activeModal === 'calendar'
                        ? 'lg-pill lg-obsidian px-2 sm:pl-2.5 sm:pr-3.5 py-1.5 min-w-[36px] min-h-[36px] sm:min-h-[40px] text-xs font-semibold whitespace-nowrap cursor-pointer inline-flex items-center justify-center gap-1.5 shrink-0'
                        : activeModal === 'music' ||
                          activeModal === 'profile' ||
                          activeModal === 'games' ||
                          activeModal === 'rewards' ||
                          activeModal === 'talent' ||
                          activeModal === 'club' ||
                          activeModal === 'Lookbook'
                        ? 'px-2 sm:pl-2.5 sm:pr-3.5 py-1.5 min-w-[36px] min-h-[36px] sm:min-h-[40px] rounded-full bg-white hover:bg-slate-100 text-[#0F172A] border border-slate-200 shadow-xs text-xs font-bold whitespace-nowrap cursor-pointer inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors'
                        : 'px-2 sm:pl-2.5 sm:pr-3.5 py-1.5 min-w-[36px] min-h-[36px] sm:min-h-[40px] rounded-full bg-[#FAF7F0] hover:bg-white text-[#111318] border border-[#E5C158]/80 shadow-[0_3px_12px_rgba(0,0,0,0.4)] text-xs font-extrabold whitespace-nowrap cursor-pointer inline-flex items-center justify-center gap-1.5 shrink-0 active:scale-95 transition-transform'
                    }
                  >
                    <ArrowLeft className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} />
                    <span className="hidden min-[460px]:inline">Back</span>
                  </button>

                  <button
                    type="button"
                    aria-expanded={mobileMenuOpen}
                    aria-label="Open navigation menu"
                    title="Menu"
                    onClick={() => {
                      setMobileMenuOpen(true);
                      triggerHaptic(8);
                    }}
                    className={
                      activeModal === 'calendar'
                        ? 'lg-pill lg-cyan px-2 sm:pl-3 sm:pr-3.5 py-1.5 min-w-[36px] min-h-[36px] sm:min-w-[40px] sm:min-h-[40px] text-xs font-semibold whitespace-nowrap cursor-pointer inline-flex items-center justify-center gap-1.5 shrink-0'
                        : activeModal === 'music' ||
                          activeModal === 'profile' ||
                          activeModal === 'games' ||
                          activeModal === 'rewards' ||
                          activeModal === 'talent' ||
                          activeModal === 'club' ||
                          activeModal === 'Lookbook'
                        ? 'px-2 sm:pl-3 sm:pr-3.5 py-1.5 min-w-[36px] min-h-[36px] sm:min-w-[40px] sm:min-h-[40px] rounded-full bg-white hover:bg-slate-100 text-[#0F172A] border border-slate-200 shadow-xs text-xs font-bold whitespace-nowrap cursor-pointer inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors'
                        : 'toy-btn toy-tan px-2 sm:pl-2.5 sm:pr-3.5 py-1.5 min-w-[36px] min-h-[36px] sm:min-w-[40px] sm:min-h-[40px] rounded-full text-xs font-extrabold whitespace-nowrap cursor-pointer inline-flex items-center justify-center gap-1.5 shrink-0'
                    }
                  >
                    <Menu className="w-3.5 h-3.5 shrink-0" strokeWidth={2.4} />
                    <span className="hidden sm:inline">Menu</span>
                  </button>

                  <span
                    className={`text-[13.5px] sm:text-base font-bold tracking-tight truncate min-w-0 ${
                      activeModal === 'music' ||
                      activeModal === 'calendar' ||
                      activeModal === 'profile' ||
                      activeModal === 'games' ||
                      activeModal === 'rewards' ||
                      activeModal === 'talent' ||
                      activeModal === 'club' ||
                      activeModal === 'Lookbook'
                        ? 'text-[#11151E]'
                        : 'text-white'
                    }`}
                  >
                    {activeModal === 'music' ? (
                      'Stream Music'
                    ) : activeModal === 'games' ? (
                      'Games & Quests'
                    ) : activeModal === 'rewards' ? (
                      'Loyalty Rewards'
                    ) : activeModal === 'profile' ? (
                      'User Profile'
                    ) : activeModal === 'talent' ? (
                      <>
                        Talent Market
                        <span className="hidden sm:inline"> · Talent &amp; Cities</span>
                      </>
                    ) : activeModal === 'member' ? (
                      memberProfile ? 'Member Vault' : 'Member Sign Up'
                    ) : activeModal === 'club' ? (
                      <>
                        <span className="sm:hidden">WClub VIP</span>
                        <span className="hidden sm:inline">The WClub Biggs VIP</span>
                      </>
                    ) : activeModal === 'calendar' ? (
                      <>
                        Live Calendar
                        <span className="hidden sm:inline"> &amp; 3D Tour Map</span>
                      </>
                    ) : activeModal === 'tour' ||
                      activeModal === 'ad-slots' ||
                      activeModal === 'sponsorships' ||
                      activeModal === 'brand collabs' ? (
                      <>
                        Book Me
                        <span className="hidden sm:inline">
                          {' '}
                          · Ads, Sponsors, Partnerships &amp; Collabs
                        </span>
                      </>
                    ) : activeModal === 'Lookbook' ? (
                      'Photo & Visuals'
                    ) : activeModal === 'shop' ? (
                      <>
                        <span className="sm:hidden">Merch &amp; Fitcheck</span>
                        <span className="hidden sm:inline">Merch · Dress-Up Studio</span>
                      </>
                    ) : activeModal === 'bio' ? (
                      'Artist Bio'
                    ) : activeModal === 'inbox' ? (
                      'Owner Inbox'
                    ) : (
                      'Contact & Info'
                    )}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSiteIndexOpen(true);
                      triggerHaptic(8);
                    }}
                    className={
                      activeModal === 'calendar'
                        ? 'lg-pill lg-obsidian min-w-[36px] min-h-[36px] sm:min-h-[40px] px-2 sm:px-3 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0'
                        : activeModal === 'music' ||
                          activeModal === 'profile' ||
                          activeModal === 'games' ||
                          activeModal === 'rewards' ||
                          activeModal === 'talent' ||
                          activeModal === 'club' ||
                          activeModal === 'Lookbook'
                        ? 'min-w-[36px] min-h-[36px] sm:min-h-[40px] px-2 sm:px-3 rounded-full bg-white hover:bg-slate-100 border border-slate-200 text-[#11151E] shadow-xs text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors'
                        : 'min-w-[36px] min-h-[36px] sm:min-h-[40px] px-2 sm:px-3 rounded-full bg-white/14 hover:bg-white/22 border border-white/25 text-[#FAF7F0] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors'
                    }
                    aria-label="Open Site Map"
                    title="Site Map"
                  >
                    <MapIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} />
                    <span className="hidden min-[520px]:inline">Map</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      const shareUrl = `${window.location.origin}${window.location.pathname}${window.location.search}`;
                      copyToClipboard(shareUrl, 'modal-link', e);
                      triggerHaptic(8);
                      showMusicToast('Direct Link Copied', shareUrl);
                    }}
                    className={
                      activeModal === 'calendar'
                        ? 'lg-pill lg-obsidian hidden min-[400px]:flex w-9 h-9 sm:w-10 sm:h-10 items-center justify-center cursor-pointer'
                        : activeModal === 'music' ||
                          activeModal === 'profile' ||
                          activeModal === 'games' ||
                          activeModal === 'rewards' ||
                          activeModal === 'talent' ||
                          activeModal === 'club' ||
                          activeModal === 'Lookbook'
                        ? 'hidden min-[400px]:flex w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white hover:bg-slate-100 border border-slate-200 shadow-xs items-center justify-center cursor-pointer transition-colors'
                        : 'toy-btn toy-plate toy-navy hidden min-[400px]:flex w-9 h-9 sm:w-10 sm:h-10 items-center justify-center cursor-pointer'
                    }
                    aria-label="Copy shareable link to this view"
                    title="Copy direct link"
                  >
                    {copiedKey === 'modal-link' ? (
                      <Check
                        className={`w-4 h-4 ${
                          activeModal === 'music' ||
                          activeModal === 'profile' ||
                          activeModal === 'games' ||
                          activeModal === 'rewards' ||
                          activeModal === 'talent' ||
                          activeModal === 'club' ||
                          activeModal === 'Lookbook'
                            ? 'text-[#10B981]'
                            : 'text-[#35C8C2]'
                        }`}
                        strokeWidth={2.6}
                      />
                    ) : (
                      <Link2
                        className={`w-4 h-4 ${
                          activeModal === 'music' ||
                          activeModal === 'profile' ||
                          activeModal === 'games' ||
                          activeModal === 'rewards' ||
                          activeModal === 'talent' ||
                          activeModal === 'club' ||
                          activeModal === 'Lookbook'
                            ? 'text-[#1B2332]'
                            : 'text-[#FAF7F0]'
                        }`}
                        strokeWidth={2.3}
                      />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveModal(null);
                      triggerHaptic(8);
                    }}
                    className={
                      activeModal === 'calendar'
                        ? 'lg-pill lg-sunset min-h-[36px] sm:min-h-[40px] px-2.5 sm:px-3.5 font-semibold text-xs inline-flex items-center justify-center gap-1 cursor-pointer shrink-0'
                        : activeModal === 'music' ||
                          activeModal === 'profile' ||
                          activeModal === 'games' ||
                          activeModal === 'rewards' ||
                          activeModal === 'talent' ||
                          activeModal === 'club'
                        ? 'min-h-[36px] sm:min-h-[40px] px-2.5 sm:px-3.5 rounded-full bg-[#0F172A] hover:bg-slate-800 text-white shadow-sm font-bold text-xs inline-flex items-center justify-center gap-1 cursor-pointer shrink-0 transition-colors'
                        : 'min-h-[36px] sm:min-h-[40px] px-2.5 sm:px-3.5 rounded-full bg-[#FAF7F0] hover:bg-white text-[#111318] border-2 border-[#E5C158] shadow-[0_4px_16px_rgba(0,0,0,0.55)] font-extrabold text-xs tracking-wide inline-flex items-center justify-center gap-1 cursor-pointer shrink-0 active:scale-95 transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C158]'
                    }
                    aria-label="Close page and go back"
                    title="Close (Esc)"
                  >
                    <X
                      className={`w-4 h-4 ${
                        activeModal === 'calendar' ||
                        activeModal === 'music' ||
                        activeModal === 'profile' ||
                        activeModal === 'games' ||
                        activeModal === 'rewards' ||
                        activeModal === 'talent' ||
                        activeModal === 'club'
                          ? 'text-white'
                          : 'text-[#111318]'
                      }`}
                      strokeWidth={2.6}
                    />
                    <span className="hidden min-[360px]:inline">Close</span>
                  </button>
                </div>
              </div>
            </div>
            )}

            <ModalContentReveal key={activeModal}>
            <AppErrorBoundary compact key={`err-${activeModal}`} onReset={() => setActiveModal(null)}>
            <Suspense
              fallback={
                <div className="py-16 flex flex-col items-center justify-center">
                  <GlassStarLoader
                    size="lg"
                    tone={
                      activeModal === 'music' ||
                      activeModal === 'calendar' ||
                      activeModal === 'profile' ||
                      activeModal === 'games' ||
                      activeModal === 'rewards' ||
                      activeModal === 'talent' ||
                      activeModal === 'club' ||
                      activeModal === 'Lookbook'
                        ? 'light'
                        : 'dark'
                    }
                    label="Loading"
                  />
                </div>
              }
            >
              {activeModal === 'calendar' && (
                <LiveCalendarModal
                  currentUser={currentUser}
                  isOwnerAdmin={isOwnerAdmin}
                  initialDateKey={calendarInitialDateKey}
                  setPendingBooking={setPendingBooking}
                  onTriggerHaptic={triggerHaptic}
                  onOpenBookMeWithDate={(dateKey, city) => {
                    setTourBookingForm((prev) => ({
                      ...prev,
                      date: dateKey,
                      city: city || prev.city,
                    }));
                    setBookingInitialSubView('book-me');
                    setActiveModal('tour');
                  }}
                />
              )}

              {activeModal === 'shop' && (
                <MerchShopModal
                  activeOutfitId={activeOutfitId}
                  onSelectOutfit={setActiveOutfitId}
                  onNavigateModal={openModalView}
                  onTriggerHaptic={() => triggerHaptic(8)}
                  onQuickDropSignup={handleQuickDropSignup}
                  initialBagOpen={openBagDrawerOnShop}
                  isStudioFullscreen={shopFullscreen}
                  onToggleStudioFullscreen={setShopFullscreen}
                  hasProfile={Boolean(listenerProfile)}
                  isVipMember={Boolean(memberProfile)}
                  defaultCustomerName={listenerProfile?.displayName || currentUser?.displayName || ''}
                  defaultCustomerEmail={memberProfile?.email || currentUser?.email || ''}
                  currentUser={currentUser}
                  memberHandle={listenerProfile?.handle}
                  profileWinsCount={listenerProfile?.winsCount ?? 0}
                  onSignInGoogle={async () => {
                    const user = await signInWithGoogleCommunity();
                    if (user && !user.isAnonymous) {
                      setCurrentUser(user);
                    }
                  }}
                  onAdvertiseBrand={() => {
                    setShopFullscreen(false);
                    setTourBookingForm((prev) => ({
                      ...prev,
                      type: 'Virtual Brand Ambassador',
                    }));
                    setBookingInitialSubView('virtual-ambassador');
                    openModalView('tour');
                  }}
                />
              )}

              {(activeModal === 'profile' || activeModal === 'games' || activeModal === 'club') && (
                <ListenerClubModal
                  viewMode={
                    activeModal === 'profile'
                      ? 'profile'
                      : activeModal === 'games'
                      ? 'games'
                      : 'vip'
                  }
                  profile={listenerProfile}
                  leaderboard={leaderboard}
                  leaderboardLoading={leaderboardLoading}
                  liveListenSeconds={liveListenSeconds}
                  liveTracksPlayed={tracksPlayedCount}
                  savedTrackCount={savedTrackIds.length}
                  currentTrackTitle={trackInfo.title}
                  currentTrackArtist={trackInfo.artist}
                  copiedKey={copiedKey}
                  onSaveProfile={handleSaveListenerProfile}
                  onAddQuizPoints={handleAddQuizPoints}
                  onRecordReviewSubmitted={handleRecordReviewSubmitted}
                  onShareWrapped={(text) =>
                    handleNativeOrSocialShare(
                      'My Thewclubbiggs® Wrapped',
                      text,
                      window.location.origin,
                      'wrapped-share'
                    )
                  }
                  onNavigateModal={openModalView}
                  onTriggerHaptic={triggerHaptic}
                  initialTab={clubInitialTab}
                  songRatings={songRatings}
                  recentTop10Lists={recentTop10Lists}
                  featuredSharedList={featuredSharedList}
                  likedTop10Ids={likedTop10Ids}
                  onRateSong={handleRateSong}
                  onPublishTop10={handlePublishTop10}
                  onLikeTop10={handleLikeTop10}
                  onPlayTrackIndex={(idx) => {
                    selectSoundCloudTrack(idx, true);
                    setActiveModal('music');
                  }}
                  onCopyTop10Share={handleCopyTop10Share}
                  dailyVisitHistory={dailyVisitHistory}
                  totalSiteVisits={totalSiteVisits}
                  activeHereNow={activeHereNow}
                  onClaimQuest={handleClaimQuest}
                  savedTrackIds={savedTrackIds}
                  catalogTracks={catalogTracks}
                  unreadMentionCount={unreadMentionCount}
                  trackListenMap={trackListenMapRef.current}
                  checkedInToday={checkedInToday}
                  onDailyCheckIn={handleDailyCheckIn}
                  isOfficialMember={Boolean(memberProfile)}
                  memberTier={memberProfile?.tier}
                  portfolioItems={talentPortfolioItems}
                  profileReviews={profileReviews}
                  ugcBookings={ugcBookings}
                  onClaimReferralCode={handleClaimReferralCode}
                  onShowToast={showMusicToast}
                  onPreviewPublicProfile={handlePreviewPublicProfile}
                  renderSocialWall={
                    activeModal === 'club'
                      ? ({
                          leaderboardSlot,
                          analyticsSlot: innerAnalyticsSlot,
                          profileSlot,
                          leaderboardCount,
                        }) => (
                          <SocialWallModal
                            embeddedInVip
                            activePlatformFilter={socialWallFilter}
                            onSelectPlatformFilter={setSocialWallFilter}
                            reactions={wallReactions}
                            onToggleReaction={toggleWallReaction}
                            onNavigateModal={openModalView}
                            onTriggerHaptic={triggerHaptic}
                            listenerProfile={listenerProfile}
                            liveListenSeconds={liveListenSeconds}
                            liveTracksPlayed={tracksPlayedCount}
                            currentTrackTitle={trackInfo.title}
                            onSaveProfile={handleSaveListenerProfile}
                            onRecordCommunityAction={unlockListenerTask}
                            onAwardEngagementPoints={handleAwardEngagementPoints}
                            onRecordSuggestionCreated={handleRecordSuggestionCreated}
                            leaderboardHandles={leaderboardHandles}
                            leaderboardProfiles={leaderboard}
                            profileReviews={profileReviews}
                            ugcBookings={ugcBookings}
                            onSelectProfile={handlePreviewPublicProfile}
                            mentionNotifications={mentionNotifications}
                            unreadMentionCount={unreadMentionCount}
                            musicBattles={musicBattles}
                            votedBattleIds={votedBattleIds}
                            onVoteBattle={handleVoteBattle}
                            onMarkMentionRead={markMentionNotificationRead}
                            onMarkAllMentionsRead={markAllMentionsRead}
                            onMentionDispatched={handleMentionDispatched}
                            initialSectionTab={wallInitialTab}
                            initialSectionTabKey={wallTabNavNonce}
                            leaderboardSlot={leaderboardSlot}
                            analyticsSlot={innerAnalyticsSlot}
                            profileSlot={profileSlot}
                            leaderboardCount={leaderboardCount}
                            totalSiteVisits={totalSiteVisits}
                            activeHereNow={activeHereNow}
                            talentMarketSlot={
                              <TalentMarketplaceModal
                                currentProfile={listenerProfile}
                                profiles={leaderboard}
                                portfolioItems={talentPortfolioItems}
                                profileReviews={profileReviews}
                                ugcBookings={ugcBookings}
                                isVipMember={Boolean(memberProfile)}
                                onBookingCompleted={handleUgcBookingCompleted}
                                onNavigateModal={openModalView}
                                onTriggerHaptic={triggerHaptic}
                                onShowToast={showMusicToast}
                              />
                            }
                          />
                        )
                      : undefined
                  }
                  analyticsSlot={
                    activeModal === 'club' ? (
                      <SiteAnalyticsModal
                        embeddedInVip
                        totalSiteVisits={totalSiteVisits}
                        activeHereNow={activeHereNow}
                        activePresenceRecords={activePresenceRecords}
                        dailyVisitHistory={dailyVisitHistory}
                        leaderboard={leaderboard}
                        recentTop10Lists={recentTop10Lists}
                        songRatings={songRatings}
                        musicBattles={musicBattles}
                        listenerProfile={listenerProfile}
                        liveListenSeconds={liveListenSeconds}
                        liveTracksPlayed={tracksPlayedCount}
                        currentTrackIndex={currentTrackIndex}
                        catalogTracks={catalogTracks}
                        initialTab={analyticsInitialTab}
                        onPlayTrackIndex={(idx) => {
                          selectSoundCloudTrack(idx, true);
                          setActiveModal('music');
                        }}
                        onSetVisitorCity={handleSetVisitorCity}
                        onOpenListenerAnalytics={() => {
                          setClubInitialTab('stats');
                          setWallInitialTab('profile');
                          setWallTabNavNonce((n) => n + 1);
                          setActiveModal('club');
                        }}
                        onNavigateModal={openModalView}
                        onTriggerHaptic={triggerHaptic}
                      />
                    ) : undefined
                  }
                  talentMarketSlot={
                    activeModal === 'club' ? (
                      <TalentMarketplaceModal
                        currentProfile={listenerProfile}
                        profiles={leaderboard}
                        portfolioItems={talentPortfolioItems}
                        profileReviews={profileReviews}
                        ugcBookings={ugcBookings}
                        isVipMember={Boolean(memberProfile)}
                        onBookingCompleted={handleUgcBookingCompleted}
                        onNavigateModal={openModalView}
                        onTriggerHaptic={triggerHaptic}
                        onShowToast={showMusicToast}
                      />
                    ) : undefined
                  }
                />
              )}

              {activeModal === 'Lookbook' && (
                <LookbookModal
                  activeOutfitId={activeOutfitId}
                  isPlayingMusic={isPlaying}
                  currentTrackTitle={trackInfo.title}
                  onSelectOutfit={setActiveOutfitId}
                  onPlayTrackIndex={(idx) => {
                    selectSoundCloudTrack(idx, true);
                    setActiveModal(null);
                    setIpodBringUpSeq((n) => n + 1);
                  }}
                  onCloseModal={() => setActiveModal(null)}
                  onSetAngle={setHeroAngleDegrees}
                  onToggleAutoSpin={toggleAutoSpin360}
                  onRotate={rotateSubject}
                  onNavigateModal={openModalView}
                  onTriggerHaptic={triggerHaptic}
                  isOfficialMember={Boolean(memberProfile)}
                  onOpenMemberSignUp={() => openModalView('member')}
                />
              )}

              {activeModal === 'rewards' && (
                <LoyaltyRewardsModal
                  profile={listenerProfile}
                  availableWs={availableWs}
                  adFreeActive={adFreeActive}
                  adFreeRemainingLabel={adFreeRemainingLabel}
                  checkedInToday={checkedInToday}
                  onDailyCheckIn={handleDailyCheckIn}
                  onRedeemReward={handleRedeemLoyaltyReward}
                  onQuickCreateProfile={async (displayName, handle) => {
                    await handleSaveListenerProfile({
                      displayName,
                      handle,
                      avatarTone: 'orange',
                      tagline: 'W Club Loyalty Member',
                      city: '',
                      socialHandle: handle,
                    });
                  }}
                  onNavigateModal={openModalView}
                  onCopyText={(text, label) => {
                    copyToClipboard(text, 'loyalty-code');
                    showMusicToast(label || 'Copied', text);
                  }}
                  onTriggerHaptic={triggerHaptic}
                />
              )}

              {activeModal === 'member' && (
                <MemberHubModal
                  memberProfile={memberProfile}
                  firebaseUser={currentUser}
                  freeProfileHandle={listenerProfile?.handle}
                  onMemberEnrolled={(enrolled) => {
                    setMemberProfile(enrolled);
                    triggerHaptic([12, 24, 16]);
                    showMusicToast('Official Member Unlocked', 'Courses, Music Videos & Exclusive IRL Vids active');
                  }}
                  onMemberSignOut={() => {
                    setMemberProfile(null);
                    triggerHaptic(8);
                  }}
                  onSignInWithGoogle={async () => {
                    try {
                      await signInWithGoogleCalendar();
                    } catch {}
                  }}
                  onOpenFreeProfile={() => openModalView('profile')}
                  onOpenVisuals={() => openModalView('Lookbook')}
                />
              )}

              {activeModal === 'music' && (
                <MusicPlayerModal
                  isPlaying={isPlaying}
                  tracksPlayedCount={tracksPlayedCount}
                  currentTrackIndex={currentTrackIndex}
                  trackInfo={trackInfo}
                  playbackProgress={playbackProgress}
                  savedTrackIds={savedTrackIds}
                  copiedKey={copiedKey}
                  shuffleMode={shuffleMode}
                  autoAdvanceQueue={autoAdvanceQueue}
                  isMuted={isMuted}
                  playerVolume={playerVolume}
                  showShareSongBox={showShareSongBox}
                  queueSearch={queueSearch}
                  queueFilter={queueFilter}
                  filteredQueueTracks={filteredQueueTracks}
                  musicQueueLoading={musicQueueLoading}
                  activeThemeBadgeBg="bg-[var(--scheme-surface)]"
                  activeTrackRowRef={activeTrackRowRef}
                  onRotate={rotateSubject}
                  onListenInBackground={() => {
                    setActiveModal(null);
                    showMusicToast(
                      'Playing in Background',
                      `${trackInfo.title} · Swipe or scroll to rotate model`
                    );
                  }}
                  onMusicTouchStart={handleMusicTouchStart}
                  onMusicTouchEnd={handleMusicTouchEnd}
                  onTogglePlayMusic={togglePlayMusic}
                  onToggleSaveTrack={toggleSaveTrack}
                  onShareTrack={handleShareTrack}
                  onSeekBarClick={handleSeekBarClick}
                  onToggleShuffleMode={toggleShuffleMode}
                  onPrevTrack={prevTrack}
                  onNextTrack={nextTrack}
                  onToggleAutoAdvanceQueue={toggleAutoAdvanceQueue}
                  onToggleMuteVolume={toggleMuteVolume}
                  onVolumeChange={handleVolumeChange}
                  getSongShareUrl={getSongShareUrl}
                  setQueueSearch={setQueueSearch}
                  setQueueFilter={setQueueFilter}
                  onTriggerShufflePlayAll={triggerShufflePlayAll}
                  onSelectTrack={(idx, autoPlay) => {
                    selectSoundCloudTrack(idx, autoPlay);
                    showMusicToast(
                      'Playing in Background',
                      `${catalogTracksRef.current[idx]?.title || ''} · Scroll & browse freely`
                    );
                  }}
                  onLocateActiveTrack={() => {
                    setQueueFilter('all');
                    setQueueSearch('');
                    setTimeout(() => {
                      activeTrackRowRef.current?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'center',
                      });
                    }, 60);
                  }}
                  wheelSpins={listenerProfile?.wheelSpins || 0}
                  songRatings={songRatings}
                  onWheelDiscover={handleWheelDiscover}
                  onRateSong={handleRateSong}
                  onQuickDropSignup={handleQuickDropSignup}
                  catalogTracks={catalogTracks}
                  appleAlbums={appleAlbums}
                  catalogLoading={catalogLoading}
                  onOpenCharts={() => {
                    setAnalyticsInitialTab('international');
                    openModalView('analytics');
                  }}
                  onBringUpIpod={() => {
                    setIpodBringUpSeq((n) => n + 1);
                    triggerHaptic(10);
                  }}
                  onExpandIpodWidget={() => {
                    setIpodExpandSeq((n) => n + 1);
                    triggerHaptic(10);
                  }}
                  radioAdSlots={radioAdSlots}
                  onOpenRadioAdSlots={() => {
                    setBookingInitialSubView('radio-ads');
                    openModalView('tour');
                  }}
                  availableWs={availableWs}
                  adFreeActive={adFreeActive}
                  adFreeRemainingLabel={adFreeRemainingLabel}
                  onSkipRadioAd={() => handleSpendWsSkipAd('single', 'radio')}
                  onActivateAdFreePass={() => handleSpendWsSkipAd('24h', 'radio')}
                  scPlaybackBlocked={scPlaybackBlocked}
                  onPauseBackgroundAudio={() => {
                    if (scWidgetRef.current) {
                      try {
                        scWidgetRef.current.pause();
                      } catch {}
                    }
                    isPlayingRef.current = false;
                    setIsPlaying(false);
                  }}
                />
              )}

              {(activeModal === 'tour' ||
                activeModal === 'ad-slots' ||
                activeModal === 'sponsorships' ||
                activeModal === 'brand collabs') && (
                <TourModal
                  currentUser={currentUser}
                  calendarSuccessEvent={calendarSuccessEvent}
                  setCalendarSuccessEvent={setCalendarSuccessEvent}
                  tourDatesLoading={tourDatesLoading}
                  tourBookingForm={tourBookingForm}
                  setTourBookingForm={setTourBookingForm}
                  setPendingBooking={setPendingBooking}
                  onSignInCalendar={async () => {
                    try {
                      await signInWithGoogleCalendar();
                    } catch {}
                  }}
                  onCopyEmail={copyEmail}
                  onOpenCalendar={(dateKey) => {
                    setCalendarInitialDateKey(dateKey);
                    setActiveModal('calendar');
                  }}
                  onOpenMusicPlayer={() => openModalView('music')}
                  onCloseModal={() => setActiveModal(null)}
                  onSponsorPublished={(sponsor) =>
                    setSiteSponsors((prev) => [
                      sponsor,
                      ...prev.filter((item) => item.sponsorId !== sponsor.sponsorId),
                    ])
                  }
                  onRadioAdPublished={(slot) =>
                    setRadioAdSlots((prev) => [
                      slot,
                      ...prev.filter((item) => item.slotId !== slot.slotId),
                    ])
                  }
                  initialSubView={bookingInitialSubView}
                  isOwnerAdmin={isOwnerAdmin}
                  hasProfile={Boolean(listenerProfile)}
                  isVipMember={Boolean(memberProfile)}
                  onOpenProfile={() => openModalView('profile')}
                  onOpenVipUpgrade={() => openModalView('member')}
                  renderCollabsStudio={(tab) => (
                    <CollabsModal
                      collabForm={collabForm}
                      setCollabForm={setCollabForm}
                      collabSubmitted={collabSubmitted}
                      setCollabSubmitted={setCollabSubmitted}
                      submittingCollab={submittingCollab}
                      onSubmitCollab={handleCollabSubmit}
                      onCopyEmail={copyEmail}
                      initialTab={tab}
                      hideModeSwitcher
                    />
                  )}
                />
              )}

              {(activeModal === 'bio' ||
                activeModal === 'Get in touch' ||
                activeModal === 'newsletter') && (
                <ContactModal
                  mode={activeModal}
                  currentUser={currentUser}
                  calendarSuccessEvent={calendarSuccessEvent}
                  setCalendarSuccessEvent={setCalendarSuccessEvent}
                  copiedKey={copiedKey}
                  meetingForm={meetingForm}
                  setMeetingForm={setMeetingForm}
                  newsletterForm={newsletterForm}
                  setNewsletterForm={setNewsletterForm}
                  newsletterSubmitted={newsletterSubmitted}
                  setNewsletterSubmitted={setNewsletterSubmitted}
                  submittingNewsletter={submittingNewsletter}
                  onSubmitNewsletter={handleNewsletterSubmit}
                  setPendingBooking={setPendingBooking}
                  onSignInCalendar={async () => {
                    try {
                      await signInWithGoogleCalendar();
                    } catch {}
                  }}
                  onCopyEmail={copyEmail}
                  onNavigateModal={openModalView}
                  onOpenTip={() => {
                    playIpodSound('select');
                    triggerHaptic(8);
                    setTipDialogOpen(true);
                  }}
                  onShareSite={() =>
                    handleNativeOrSocialShare(
                      'Thewclubbiggs® · mrbiggs717o',
                      `Connect with mrbiggs717o & Thewclubbiggs® — ${catalogTracks.length}-track stream & Lookbook:`,
                      window.location.origin,
                      'site-share'
                    )
                  }
                />
              )}
              {activeModal === 'inbox' && (
                <AdminInboxModal
                  currentUser={currentUser}
                  isOwnerAdmin={isOwnerAdmin}
                  bookings={ownerBookings}
                  inquiries={ownerInquiries}
                  feedbackItems={ownerFeedback}
                  tourRequests={ownerTourRequests}
                  radioAdSlots={radioAdSlots}
                  siteSponsors={siteSponsors}
                  lastSeenAt={ownerLastSeenAt}
                  unreadCount={unreadBookingsCount}
                  loading={ownerInboxLoading}
                  onMarkAllRead={markOwnerInboxRead}
                  onSignInOwner={async () => {
                    await signInWithGoogleCommunity();
                  }}
                  onSignOutOwner={async () => {
                    await signOutUser();
                  }}
                  onScheduleCalendarHold={(booking) => {
                    setPendingBooking(booking);
                  }}
                  onNotify={(title, sub) => showMusicToast(title, sub)}
                />
              )}
            </Suspense>
            </AppErrorBoundary>
            </ModalContentReveal>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* GOOGLE CALENDAR CONFIRMATION & BOOKING CONFIRMED DIALOG */}
      <AnimatePresence>
        {(pendingBooking || confirmedCalendarSummary) && (
          <Suspense fallback={null}>
            <CalendarConfirmDialog
              pendingBooking={pendingBooking}
              confirmedSummary={confirmedCalendarSummary}
              calendarLoading={calendarLoading}
              calendarError={calendarError}
              onClose={() => {
                setPendingBooking(null);
                setConfirmedCalendarSummary(null);
                setCalendarError(null);
                triggerHaptic(8);
              }}
              onConfirm={handleConfirmCalendarBooking}
            />
          </Suspense>
        )}
      </AnimatePresence>

      {/* TIP ARTIST DIALOG (Lazy-loaded on open from Header & Hero Tip buttons) */}
      {tipDialogOpen && (
        <Suspense fallback={null}>
          <TipArtistDialog
            open={tipDialogOpen}
            onClose={() => setTipDialogOpen(false)}
            defaultName={listenerProfile?.displayName}
            defaultHandle={listenerProfile?.handle}
            defaultEmail={currentUser?.email || undefined}
            onTriggerHaptic={triggerHaptic}
          />
        </Suspense>
      )}

      {/* BRANDED THEWCLUBBIGGS PUBLIC PROFILE CARD MODAL (?profile=handle or /@handle) */}
      {(sharedProfileSlug || sharedPublicProfile) && (
        <Suspense fallback={null}>
          <PublicProfileCardModal
            targetProfile={sharedPublicProfile}
            loading={sharedProfileLoading}
            notFoundSlug={sharedProfileSlug}
            currentProfile={listenerProfile}
            portfolioItems={talentPortfolioItems}
            profileReviews={profileReviews}
            ugcBookings={ugcBookings}
            isVipMember={Boolean(memberProfile)}
            onClose={handleCloseSharedPublicProfile}
            onRequestCreateProfile={() => {
              handleCloseSharedPublicProfile();
              openModalView('profile');
            }}
            onTriggerHaptic={triggerHaptic}
            onShowToast={showMusicToast}
          />
        </Suspense>
      )}

      {/* SUGGEST IMPROVEMENTS DIALOG (Lazy-loaded strictly when opened via Menu Drawer & Footer) */}
      {feedbackDialogOpen && (
        <Suspense fallback={null}>
          <FeedbackFloatingDialog
            listenerProfile={listenerProfile}
            heroScrollOpacity={heroScrollOpacity}
            isModalOpen={Boolean(activeModal || pendingBooking || sharedProfileSlug || sharedPublicProfile)}
            mobileMenuOpen={mobileMenuOpen}
            externalOpen={feedbackDialogOpen}
            onExternalOpenChange={setFeedbackDialogOpen}
            onRecordSuggestionCreated={handleRecordSuggestionCreated}
            onOpenFeedbackBoard={openFeedbackVotesBoard}
            onTriggerHaptic={triggerHaptic}
          />
        </Suspense>
      )}
      {/* FAN CHAT & BOOKING HYBRID WIDGET (Lazy-loaded on open from GooeyMenu) */}
      {fanChatOpen && (
        <Suspense fallback={null}>
          <FanBookingChatWidget
            open={fanChatOpen}
            onOpenChange={setFanChatOpen}
            hidden={Boolean(activeModal || pendingBooking || sharedProfileSlug || sharedPublicProfile || mobileMenuOpen || feedbackDialogOpen)}
            currentTrackTitle={trackInfo.title}
            totalTracks={catalogTracks.length}
            copiedKey={copiedKey}
            onCopyEmail={copyEmail}
            onApplyBookingDraft={(draft: ChatBookingDraft) => {
              setTourBookingForm((prev) => ({
                ...prev,
                type: draft.bookingType || prev.type,
                city: draft.city || prev.city,
                venue: draft.venue || prev.venue,
                date: draft.date || prev.date,
                notes: draft.notes || prev.notes,
              }));
              setBookingInitialSubView(draft.subView || 'book-me');
              setActiveModal('tour');
              showMusicToast('Booking Form Ready', draft.bookingType);
            }}
            onExecuteAction={(action: ChatSuggestedAction) => {
              switch (action.type) {
                case 'search_song':
                  setQueueFilter('all');
                  setQueueSearch(action.query || '');
                  openModalView('music');
                  break;
                case 'open_music':
                  openModalView('music');
                  break;
                case 'open_booking':
                  setBookingInitialSubView('menu');
                  openModalView('tour');
                  break;
                case 'open_calendar':
                  openModalView('calendar');
                  break;
                case 'open_vip':
                  openModalView('club');
                  break;
                case 'open_merch':
                  openModalView('shop');
                  break;
                case 'open_lookbook':
                  openModalView('Lookbook');
                  break;
                case 'open_contact':
                  openModalView('Get in touch');
                  break;
              }
            }}
            onTriggerHaptic={triggerHaptic}
          />
        </Suspense>
      )}
      {/* GLOBAL WEBSITE SEARCH MODAL (Lazy-loaded on open from Header, GooeyMenu & Cmd/Ctrl+K) */}
      {siteSearchOpen && (
        <Suspense fallback={null}>
          <SiteSearchModal
            open={siteSearchOpen}
            tracks={catalogTracks}
            profiles={leaderboard}
            profileReviews={profileReviews}
            ugcBookings={ugcBookings}
            onClose={() => setSiteSearchOpen(false)}
            onSelectProfile={(target) => {
              setSiteSearchOpen(false);
              handlePreviewPublicProfile(target);
            }}
            onNavigateModal={(target) => {
              if (target) openModalView(target);
            }}
            onOpenBookingPreset={(preset) => {
              setTourBookingForm((prev) => ({ ...prev, type: preset }));
              setBookingInitialSubView(
                preset === 'Billboards'
                  ? 'billboard'
                  : preset === 'Commercial'
                  ? 'commercial'
                  : preset === 'Brand Collabs'
                  ? 'collab'
                  : preset === 'Radio Ad Slots'
                  ? 'radio-ads'
                  : preset === 'Virtual Brand Ambassador'
                  ? 'virtual-ambassador'
                  : preset === 'IRL Brand Ambassador'
                  ? 'irl-ambassador'
                  : preset === 'IRL Sponsors' || preset.includes('Sponsor')
                  ? 'sponsor'
                  : 'book-me'
              );
              openModalView('tour');
            }}
            onPlayTrackAndOpenIpod={(trackIndex) => {
              selectSoundCloudTrack(trackIndex, true);
              setActiveModal(null);
              setIpodBringUpSeq((n) => n + 1);
              triggerHaptic(10);
            }}
          />
        </Suspense>
      )}

      {/* SITE-WIDE MAP MODAL (Lazy-loaded strictly when opened from anywhere on site) */}
      {siteIndexOpen && (
        <Suspense fallback={null}>
          <SiteIndexModal
            open={siteIndexOpen}
            onClose={() => setSiteIndexOpen(false)}
            onNavigate={(target) => openModalView(target)}
            onTriggerHaptic={triggerHaptic}
          />
        </Suspense>
      )}

      {/* STREAMLINED DISSOLVE GOOEY MENU — SORTED CORE ACTIONS + EXPLORE ALL DIRECTORY ABOVE */}
      <GooeyMenu
        open={gooeyMenuOpen}
        onOpenChange={setGooeyMenuOpen}
        hidden={Boolean(activeModal || pendingBooking || sharedProfileSlug || sharedPublicProfile || mobileMenuOpen || feedbackDialogOpen || fanChatOpen || siteSearchOpen || siteIndexOpen)}
        buttonSize={44}
        itemSize={34}
        onTriggerHaptic={triggerHaptic}
        exploreAllAction={{
          label: 'Explore',
          activeLabel: 'Close',
          toggleMenu: true,
        }}
        items={[
          {
            icon: <Search className="w-3.5 h-3.5" strokeWidth={2.3} />,
            label: 'Search',
            tone: 'brown',
            onPress: () => setSiteSearchOpen(true),
          },
          {
            icon: <Gamepad2 className="w-3.5 h-3.5" strokeWidth={2.3} />,
            label: 'Games & Quests',
            tone: 'copper',
            onPress: () => handleNavClick('games'),
          },
          {
            icon: <Mail className="w-3.5 h-3.5" strokeWidth={2.3} />,
            label: 'Newsletter',
            tone: 'tan',
            onPress: () => handleNavClick('newsletter'),
          },
          {
            icon: <MessageCircle className="w-3.5 h-3.5" strokeWidth={2.3} />,
            label: 'AI Chat',
            tone: 'teal',
            onPress: () => setFanChatOpen(true),
          },
          {
            icon: <Menu className="w-3.5 h-3.5" strokeWidth={2.4} />,
            label: 'Menu',
            tone: 'orange',
            onPress: () => setMobileMenuOpen(true),
          },
        ]}
      />
      {/* FLOATING CLASSIC IPOD PLAYER PINNED TO BOTTOM OF SCREEN (LAZY-LOADED AFTER FIRST SCREEN) */}
      {ipodDeferredReady && (
        <React.Suspense fallback={null}>
          <ClassicIpodPlayer
            tracks={catalogTracks}
            currentTrackIndex={currentTrackIndex}
            trackTitle={trackInfo.title}
            trackArtist={trackInfo.artist}
            trackArtwork={trackInfo.artwork}
            isPlaying={isPlaying}
            playbackPercent={playbackProgress.percent}
            currentMs={playbackProgress.currentMs}
            durationMs={playbackProgress.durationMs}
            isMuted={isMuted}
            playerVolume={playerVolume}
            heroScrollOpacity={heroScrollOpacity}
            mobileMenuOpen={mobileMenuOpen}
            hidden={Boolean(pendingBooking || mobileMenuOpen || siteSearchOpen)}
            isModalOpen={Boolean(activeModal)}
            isMusicModalOpen={activeModal === 'music'}
            bringUpTrigger={ipodBringUpSeq}
            expandWidgetTrigger={ipodExpandSeq}
            savedTrackIds={savedTrackIds}
            copiedKey={copiedKey}
            shuffleMode={shuffleMode}
            autoAdvanceQueue={autoAdvanceQueue}
            songRatings={songRatings}
            onToggleSaveTrack={toggleSaveTrack}
            onShareTrack={handleShareTrack}
            onToggleShuffleMode={toggleShuffleMode}
            onToggleAutoAdvanceQueue={toggleAutoAdvanceQueue}
            onRateSong={handleRateSong}
            onWheelDiscover={handleWheelDiscover}
            onScrollToTop={() => {
              triggerHaptic(8);
              mainContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onPrevTrack={() => {
              prevTrack();
              triggerHaptic(8);
            }}
            onNextTrack={() => {
              nextTrack();
              triggerHaptic(10);
            }}
            onTogglePlay={(e) => {
              togglePlayMusic(e);
              triggerHaptic(10);
            }}
            onSelectTrack={(idx) => {
              selectSoundCloudTrack(idx, true);
              triggerHaptic(10);
            }}
            onSeekBarClick={handleSeekBarClick}
            onToggleMute={() => {
              toggleMuteVolume();
              triggerHaptic(8);
            }}
            onVolumeChange={handleVolumeChange}
            onTriggerHaptic={triggerHaptic}
            onOpenFullPlayer={() => {
              setActiveModal('music');
              triggerHaptic(8);
            }}
            onMusicTouchStart={handleMusicTouchStart}
            onMusicTouchEnd={handleMusicTouchEnd}
          />
        </React.Suspense>
      )}
      <OfflineIndicator />
    </div>
    </MotionConfig>
  );
}
