/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  Briefcase,
  ChevronDown,
  ChevronRight,
  Coins,
  Crown,
  Disc3,
  Gift,
  Music,
  Play,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  DailyActivityEntry,
  ListenerProfile,
  ModalType,
  ProfileReview,
  ProfileSocialLinks,
  SongRatingMap,
  TalentPortfolioItem,
  Top10Ranking,
  UgcBooking,
  formatListenDuration,
} from '../types';
import { ACHIEVEMENT_DEFINITIONS } from '../services/community';
import { computeProfileRatingStats } from '../services/profileReviews';
import {
  computeMarketplaceProfileStats,
  computeProfileCoreMetrics,
  formatUsd,
  getBookingGrossValueUsd,
} from '../utils/coreMetrics';
import { SoundCloudTrackItem } from '../data/soundcloudPlaylist';
import { InteractiveProfileCard } from './InteractiveProfileCard';
import { ProfileTalentPortfolioSection } from './ProfileTalentPortfolioSection';
import { ProfileReviewsSection } from './ProfileReviewsSection';
import { ProfileProgressPhotoBox } from './ProfileProgressPhotoBox';
import { CreatorServicesAndSubsSection } from './CreatorServicesAndSubsSection';
import { UserUgcAnalyticsDashboard } from './UserUgcAnalyticsDashboard';
import { ProfileQuickOnboarding } from './ProfileQuickOnboarding';
import { setProfileAge } from '../utils/profileAgeStorage';
import { ToyTone } from './ToyIconPlate';

type ProfileDomain = 'ugc' | 'music';
type UgcCategoryTab = 'overview' | 'analytics' | 'portfolio' | 'reviews' | 'tracker';

export type ProfileDetailSubSection =
  | 'wrapped'
  | 'achievements'
  | 'stats';

interface LevelInfoShape {
  level: number;
  title: string;
  tone: ToyTone;
  percent: number;
  xpToNext: number;
  nextLevel: number | null;
  nextTitle: string | null;
}

interface UserProfileTwoStepProps {
  profile: ListenerProfile | null;
  levelInfo: LevelInfoShape;
  xpScore: number;
  clubPoints: number;
  quizPoints: number;
  reviewsCount: number;
  effectiveListenSeconds: number;
  effectiveTracksPlayed: number;
  savedTrackCount: number;
  savedTrackIds: string[];
  unlockedAchievementIds: string[];
  userRank: number | null;
  dailyActivityData: DailyActivityEntry[];
  thirtyDayActivityData: DailyActivityEntry[];
  activityDays: 7 | 14 | 30;
  onChangeActivityDays: (days: 7 | 14 | 30) => void;
  songRatings: SongRatingMap;
  recentTop10Lists: Top10Ranking[];
  allCatalog: SoundCloudTrackItem[];
  trackListenMap?: Record<string, { seconds: number; title: string; artist: string; genre: string }>;
  currentTrackTitle: string;
  checkedInToday: boolean;
  onDailyCheckIn?: () => Promise<void>;
  isOfficialMember: boolean;
  memberTier?: string;
  portfolioItems?: TalentPortfolioItem[];
  profileReviews?: ProfileReview[];
  allProfiles?: ListenerProfile[];
  ugcBookings?: UgcBooking[];
  onClaimReferralCode?: (code: string) => Promise<boolean>;
  onSaveProfile: (input: {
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
  }) => Promise<void>;
  onOpenSection: (section: ProfileDetailSubSection) => void;
  onNavigateModal: (modal: Exclude<ModalType, null>) => void;
  onPlayTrackIndex?: (trackIdx: number) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onShowToast?: (title: string, subtitle?: string) => void;
  onPreviewPublicProfile?: (profile: ListenerProfile) => void;
  embeddedInSocial?: boolean;
  onOpenSocialFeed?: () => void;
}

function buildSmoothSplinePath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const curr = pts[i];
    const next = pts[i + 1];
    const midX = (curr.x + next.x) / 2;
    const midY = (curr.y + next.y) / 2;
    if (i === 0) {
      d += ` Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}, ${midX.toFixed(1)} ${midY.toFixed(1)}`;
    } else {
      d += ` T ${midX.toFixed(1)} ${midY.toFixed(1)}`;
    }
  }
  const last = pts[pts.length - 1];
  d += ` T ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

export function UserProfileTwoStep({
  profile,
  levelInfo,
  xpScore,
  clubPoints,
  effectiveListenSeconds,
  effectiveTracksPlayed,
  savedTrackCount,
  savedTrackIds,
  unlockedAchievementIds,
  userRank,
  dailyActivityData,
  thirtyDayActivityData,
  activityDays,
  onChangeActivityDays,
  songRatings,
  allCatalog,
  trackListenMap,
  currentTrackTitle,
  isOfficialMember,
  memberTier,
  portfolioItems = [],
  profileReviews = [],
  allProfiles = [],
  ugcBookings = [],
  onClaimReferralCode,
  onSaveProfile,
  onOpenSection,
  onNavigateModal,
  onPlayTrackIndex,
  onTriggerHaptic,
  onShowToast,
  onPreviewPublicProfile,
  embeddedInSocial = false,
  onOpenSocialFeed,
}: UserProfileTwoStepProps) {
  const [activeDomain, setActiveDomain] = useState<ProfileDomain>('ugc');
  const [activeUgcTab, setActiveUgcTab] = useState<UgcCategoryTab>('overview');
  const [selectedPointIdx, setSelectedPointIdx] = useState<number | null>(null);
  const [selectedHabitDayKey, setSelectedHabitDayKey] = useState<string | null>(null);
  const [showQuickSetup, setShowQuickSetup] = useState<boolean>(() => !profile);
  const [showCreatorTools, setShowCreatorTools] = useState<boolean>(() => !embeddedInSocial);
  const pendingAgeRef = useRef<string>('');
  const profileCardRef = useRef<HTMLDivElement | null>(null);
  const habitSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (profile?.profileId && pendingAgeRef.current) {
      setProfileAge(profile.profileId, pendingAgeRef.current);
      pendingAgeRef.current = '';
    }
  }, [profile?.profileId]);

  const scrollToProfileCard = () => {
    onTriggerHaptic(6);
    profileCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const myWorksCount = useMemo(() => {
    if (!profile) return 0;
    return portfolioItems.filter((item) => item.profileId === profile.profileId).length;
  }, [portfolioItems, profile]);

  const myRatingStats = useMemo(() => {
    if (!profile) return { count: 0, average: 0 };
    return computeProfileRatingStats(profileReviews, profile.profileId);
  }, [profileReviews, profile]);

  const habitDaysList = useMemo(() => thirtyDayActivityData.slice(-30), [thirtyDayActivityData]);

  // 30-Day UGC Tracker: Creator & Brand Collab Activity from ugcBookings
  const myUgcBookings = useMemo(() => {
    if (!profile) return ugcBookings;
    const pid = profile.profileId || '';
    const handleLower = (profile.handle || '').replace(/^@+/, '').toLowerCase();
    return ugcBookings.filter((b) => {
      const cHandle = (b.creatorHandle || '').replace(/^@+/, '').toLowerCase();
      const oHandle = (b.ownerHandle || '').replace(/^@+/, '').toLowerCase();
      return (
        (pid && (b.creatorProfileId === pid || b.ownerProfileId === pid)) ||
        (handleLower && (cHandle === handleLower || oHandle === handleLower))
      );
    });
  }, [profile, ugcBookings]);

  const ugcTrackerTotals = useMemo(() => {
    if (profile) {
      return computeMarketplaceProfileStats(profile, ugcBookings);
    }
    let creatorCollabsCount = 0;
    let brandCollabsCount = 0;
    let marketplaceVolumeUsd = 0;
    let highestDealUsd = 0;
    for (const b of myUgcBookings) {
      if (b.bookingRole === 'brand_to_creator') brandCollabsCount += 1;
      else creatorCollabsCount += 1;
      const val = getBookingGrossValueUsd(b);
      marketplaceVolumeUsd += val;
      if (val > highestDealUsd) highestDealUsd = val;
    }
    return {
      creatorCollabsCount,
      brandCollabsCount,
      totalCollabsCount: creatorCollabsCount + brandCollabsCount,
      completedCollabsCount: myUgcBookings.filter((b) => b.status === 'completed').length,
      marketplaceVolumeUsd,
      highestDealUsd,
      highestDealTitle: '',
      highestDealPartner: '',
    };
  }, [profile, ugcBookings, myUgcBookings]);

  const ugcTrackerDays = useMemo(() => {
    return habitDaysList.map((day) => {
      const dayBookings = myUgcBookings.filter((b) => {
        const createdDay = (b.createdAt || '').slice(0, 10);
        const eventDay = (b.eventDate || '').slice(0, 10);
        const completedDay = (b.completedAt || '').slice(0, 10);
        return (
          createdDay === day.dateKey ||
          eventDay === day.dateKey ||
          completedDay === day.dateKey
        );
      });
      const creatorCollabs = dayBookings.filter((b) => b.bookingRole !== 'brand_to_creator').length;
      const brandCollabs = dayBookings.filter((b) => b.bookingRole === 'brand_to_creator').length;
      const volumeUsd = dayBookings.reduce((sum, b) => sum + getBookingGrossValueUsd(b), 0);
      return {
        ...day,
        creatorCollabs,
        brandCollabs,
        totalCollabs: dayBookings.length,
        volumeUsd,
        campaigns: dayBookings.map((b) => b.campaignTitle || 'UGC Collab'),
      };
    });
  }, [habitDaysList, myUgcBookings]);

  const activeUgcDaysCount = useMemo(
    () => ugcTrackerDays.filter((d) => d.totalCollabs > 0).length,
    [ugcTrackerDays]
  );

  const selectedUgcDay = useMemo(() => {
    if (ugcTrackerDays.length === 0) return null;
    if (selectedHabitDayKey) {
      return (
        ugcTrackerDays.find((d) => d.dateKey === selectedHabitDayKey) ||
        ugcTrackerDays[ugcTrackerDays.length - 1]
      );
    }
    return ugcTrackerDays[ugcTrackerDays.length - 1];
  }, [ugcTrackerDays, selectedHabitDayKey]);

  const coreMetrics = useMemo(
    () =>
      computeProfileCoreMetrics({
        profile,
        profileReviews,
        bookings: ugcBookings,
      }),
    [profile, profileReviews, ugcBookings]
  );
  const totalCorePoints = Math.max(coreMetrics.points, xpScore);
  const targetScore = coreMetrics.score;

  const prefersReducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    []
  );

  const [loadStage, setLoadStage] = useState<number>(prefersReducedMotion ? 5 : 0);

  // Staged blank-to-loaded screen reveal on mount
  useEffect(() => {
    if (prefersReducedMotion) {
      setLoadStage(5);
      return;
    }
    const timers: number[] = [
      window.setTimeout(() => setLoadStage(1), 60),
      window.setTimeout(() => setLoadStage(2), 180),
      window.setTimeout(() => setLoadStage(5), 320),
    ];
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [prefersReducedMotion]);

  const chartPoints = useMemo(() => {
    const source = dailyActivityData.slice(-7);
    const values = source.map((d) =>
      Math.max(2, Math.round(d.listenMinutes * 2 + d.tracksPlayed * 5))
    );
    const maxVal = Math.max(10, ...values);
    const w = 360;
    const h = 112;
    const padX = 16;
    const padY = 16;
    return source.map((d, idx) => {
      const val = values[idx];
      const x =
        source.length <= 1
          ? w / 2
          : padX + (idx / (source.length - 1)) * (w - padX * 2);
      const y = h - padY - (val / maxVal) * (h - padY * 2);
      return {
        x,
        y,
        val,
        label: d.label.slice(0, 6),
        minutes: Math.round(d.listenMinutes),
        tracks: d.tracksPlayed,
      };
    });
  }, [dailyActivityData]);

  const activeIdx =
    selectedPointIdx !== null && selectedPointIdx < chartPoints.length
      ? selectedPointIdx
      : Math.max(0, chartPoints.length - 1);

  const splinePath = useMemo(() => buildSmoothSplinePath(chartPoints), [chartPoints]);
  const splineAreaPath = useMemo(() => {
    if (chartPoints.length === 0) return '';
    const first = chartPoints[0];
    const last = chartPoints[chartPoints.length - 1];
    return `${splinePath} L ${last.x.toFixed(1)} 118 L ${first.x.toFixed(1)} 118 Z`;
  }, [splinePath, chartPoints]);

  // Top 3 recent activity items
  const recentActivityItems = useMemo(() => {
    const items: {
      id: string;
      title: string;
      subtitle: string;
      value: string;
      colorClass: string;
      kind: 'track' | 'badge' | 'reward';
      trackIdx?: number;
    }[] = [];

    if (trackListenMap) {
      const topTracks = Object.entries(trackListenMap)
        .sort((a, b) => b[1].seconds - a[1].seconds)
        .slice(0, 2);
      for (const [id, info] of topTracks) {
        const found = allCatalog.find((t) => t.id === id || t.title === info.title);
        items.push({
          id: `trk-${id}`,
          title: info.title,
          subtitle: info.artist || 'mrbiggs717o',
          value: formatListenDuration(info.seconds),
          colorClass: 'from-[#3B82F6] to-[#1D4ED8]',
          kind: 'track',
          trackIdx: found ? found.index - 1 : undefined,
        });
      }
    }

    if (items.length === 0) {
      const savedFirst = savedTrackIds
        .map((id) => allCatalog.find((t) => t.id === id))
        .find((t): t is SoundCloudTrackItem => Boolean(t));
      items.push({
        id: 'now-spinning',
        title: savedFirst?.title || currentTrackTitle || 'Just Heat',
        subtitle: savedFirst ? 'Saved Track' : 'Current Rotation',
        value: formatListenDuration(effectiveListenSeconds),
        colorClass: 'from-[#3B82F6] to-[#1D4ED8]',
        kind: 'track',
        trackIdx: savedFirst ? savedFirst.index - 1 : 0,
      });
    }

    const latestBadge = ACHIEVEMENT_DEFINITIONS.find((a) =>
      unlockedAchievementIds.includes(a.id)
    );
    if (latestBadge) {
      items.push({
        id: `badge-${latestBadge.id}`,
        title: latestBadge.title,
        subtitle: 'Badge Unlocked',
        value: `+${latestBadge.xpBonus} Pts`,
        colorClass: 'from-[#10B981] to-[#059669]',
        kind: 'badge',
      });
    }

    return items.slice(0, 3);
  }, [
    trackListenMap,
    allCatalog,
    savedTrackIds,
    currentTrackTitle,
    effectiveListenSeconds,
    unlockedAchievementIds,
  ]);

  const badgeFraction = unlockedAchievementIds.length / Math.max(1, ACHIEVEMENT_DEFINITIONS.length);

  const revealClass = (minStage: number, yOffset = 'translate-y-3') =>
    `transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
      loadStage >= minStage ? 'opacity-100 translate-y-0 scale-100' : `opacity-0 ${yOffset} scale-[0.985]`
    }`;

  return (
    <div
      className={`space-y-4 text-[#0F172A] transition-opacity duration-300 ${
        loadStage >= 1 ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* ORIENTATION BAR — Compact single-row when embedded in WClub Social */}
      {embeddedInSocial ? (
        profile ? (
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#111111] truncate">
                Edit Profile &amp; Creator Hub
              </div>
              <p className="text-xs text-neutral-500 truncate">
                Update your card, UGC stats, and music profile.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowQuickSetup((prev) => !prev);
                onTriggerHaptic(6);
              }}
              className={`min-h-[36px] px-3.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors border ${
                showQuickSetup
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-white hover:bg-neutral-100 text-[#111111] border-neutral-200'
              }`}
            >
              {showQuickSetup ? 'Hide Setup' : 'Quick Setup'}
            </button>
          </div>
        ) : null
      ) : (
        <div className="rounded-2xl bg-slate-50 border border-slate-200/85 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900">
              {profile ? `Welcome back, ${profile.displayName}` : 'Set up your WClub Profile in 30 seconds'}
            </div>
            <p className="text-[13px] text-slate-600 leading-snug">
              Your card appears in WClub Social, Talent &amp; Deals, and Leaderboards — edit inline below or use Quick Setup.
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowQuickSetup((prev) => !prev);
                onTriggerHaptic(6);
              }}
              className={`h-8 px-3 rounded-xl text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors border ${
                showQuickSetup
                  ? 'bg-[#0F172A] text-white border-[#0F172A]'
                  : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-200'
              }`}
            >
              <Sparkles className="w-3 h-3 text-teal-500" />
              <span>{showQuickSetup ? 'Hide Setup' : 'Quick Setup'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(8);
                onNavigateModal('club');
              }}
              className="h-8 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-[13px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>WClub Social</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* EASY 3-STEP PROFILE ONBOARDING WIZARD */}
      {showQuickSetup && (
        <div className={revealClass(1, 'translate-y-2')}>
          <ProfileQuickOnboarding
            profile={profile}
            embeddedInSocial={embeddedInSocial}
            onSaveProfile={onSaveProfile}
            onAgePendingSave={(nextAge) => {
              pendingAgeRef.current = nextAge;
            }}
            onDone={(goToVipSocial) => {
              setShowQuickSetup(false);
              if (goToVipSocial) {
                if (onOpenSocialFeed) {
                  onOpenSocialFeed();
                } else {
                  onNavigateModal('club');
                }
              }
            }}
            onSkip={() => setShowQuickSetup(false)}
            onTriggerHaptic={onTriggerHaptic}
            onShowToast={onShowToast}
          />
        </div>
      )}

      {/* Hide heavy hub cards during initial embedded onboarding until profile is created or setup skipped */}
      {(!embeddedInSocial || Boolean(profile) || !showQuickSetup) && (
      <>
      {/* ===================================================================== */}
      {/* INTERACTIVE PROFILE CARD — EDIT DIRECTLY ON THE CARD (ZERO BOXES)     */}
      {/* ===================================================================== */}
      <div ref={profileCardRef} className={revealClass(1, 'translate-y-2')}>
        <InteractiveProfileCard
          profile={profile}
          clubScore={targetScore}
          userRank={userRank}
          averageRating={myRatingStats.average}
          reviewCount={myRatingStats.count}
          profileReviews={profileReviews}
          allProfiles={allProfiles}
          coreMetrics={coreMetrics}
          totalPoints={totalCorePoints}
          ugcBookings={ugcBookings}
          portfolioItems={portfolioItems}
          onPreviewPublicProfile={onPreviewPublicProfile}
          onReviewOtherProfiles={() => onNavigateModal('talent')}
          onOpenMarketplace={() => onNavigateModal('talent')}
          onShowToast={onShowToast}
          onSaveProfile={onSaveProfile}
          onTriggerHaptic={onTriggerHaptic}
        />
      </div>

      {/* ===================================================================== */}
      {/* PRIMARY PROFILE DIVIDER — UGC & COLLABS vs. MUSIC                     */}
      {/* ===================================================================== */}
      <div
        role="tablist"
        aria-label="Profile workspace divider"
        className={`grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[#0F172A] border border-slate-800 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.45)] ${revealClass(
          1,
          'translate-y-2'
        )}`}
      >

        <button
          type="button"
          role="tab"
          aria-selected={activeDomain === 'ugc'}
          onClick={() => {
            setActiveDomain('ugc');
            onTriggerHaptic(6);
          }}
          className={`min-h-[46px] px-2.5 sm:px-3.5 py-2 rounded-xl flex items-center justify-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-extrabold cursor-pointer transition-all whitespace-nowrap ${
            activeDomain === 'ugc'
              ? 'bg-white text-[#0F172A] shadow-sm'
              : 'text-slate-300 hover:text-white hover:bg-white/5'
          }`}
        >
          <Briefcase
            className={`w-4 h-4 shrink-0 ${
              activeDomain === 'ugc' ? 'text-[#2563EB]' : 'text-slate-400'
            }`}
            strokeWidth={2.4}
          />
          <span className="sm:hidden">UGC</span>
          <span className="hidden sm:inline">UGC &amp; Collabs</span>
          <span
            className={`hidden sm:inline text-[12px] font-bold tabular-nums px-1.5 py-0.5 rounded-md ${
              activeDomain === 'ugc'
                ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                : 'bg-white/10 text-slate-300'
            }`}
          >
            {ugcTrackerTotals.totalCollabsCount}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeDomain === 'music'}
          onClick={() => {
            setActiveDomain('music');
            onTriggerHaptic(6);
          }}
          className={`min-h-[46px] px-2.5 sm:px-3.5 py-2 rounded-xl flex items-center justify-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-extrabold cursor-pointer transition-all whitespace-nowrap ${
            activeDomain === 'music'
              ? 'bg-white text-[#0F172A] shadow-sm'
              : 'text-slate-300 hover:text-white hover:bg-white/5'
          }`}
        >
          <Music
            className={`w-4 h-4 shrink-0 ${
              activeDomain === 'music' ? 'text-[#0284C7]' : 'text-slate-400'
            }`}
            strokeWidth={2.4}
          />
          <span>Music</span>
          <span
            className={`hidden sm:inline text-[12px] font-bold tabular-nums px-1.5 py-0.5 rounded-md ${
              activeDomain === 'music'
                ? 'bg-[#E0F2FE] text-[#0369A1]'
                : 'bg-white/10 text-slate-300'
            }`}
          >
            {formatListenDuration(effectiveListenSeconds)}
          </span>
        </button>
      </div>

      {/* ===================================================================== */}
      {/* DOMAIN 1: UGC & COLLABS (ZERO MUSIC STATS BLENDED IN)                 */}
      {/* ===================================================================== */}
      {activeDomain === 'ugc' && (
        <div className="space-y-4 animate-fadeIn">
          {/* UGC Sub-Navigation Tabs */}
          <div
            role="tablist"
            aria-label="UGC & Collabs sections"
            className="flex items-center gap-1 p-1.5 rounded-2xl bg-[#EEF3FC] border border-[#DCE8FC] overflow-x-auto no-scrollbar"
          >
            {(
              [
                { id: 'overview', label: 'Overview', count: null },
                { id: 'analytics', label: 'UGC Analytics', count: null },
                { id: 'portfolio', label: 'Portfolio', count: myWorksCount > 0 ? myWorksCount : null },
                {
                  id: 'reviews',
                  label: 'Reviews',
                  count: myRatingStats.count > 0 ? myRatingStats.count : null,
                },
                {
                  id: 'tracker',
                  label: 'UGC Tracker',
                  count: ugcTrackerTotals.totalCollabsCount > 0 ? ugcTrackerTotals.totalCollabsCount : null,
                },
              ] as const
            ).map((tab) => {
              const isActive = activeUgcTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setActiveUgcTab(tab.id);
                    onTriggerHaptic(4);
                  }}
                  className={`flex-1 min-h-[38px] px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums ${
                    isActive
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count !== null && (
                    <span className={`ml-1.5 ${isActive ? 'text-[#2563EB]' : 'text-slate-400'}`}>
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* UGC SUB-TAB 1: OVERVIEW */}
          {activeUgcTab === 'overview' && (
            <div className="space-y-4">
              {/* Clean 3-Action UGC Tray */}
              <div
                className={`rounded-[24px] bg-white border border-[#DCE8FC] text-[#0F172A] px-4 py-3.5 shadow-[0_12px_32px_-14px_rgba(29,78,216,0.12)] ${revealClass(
                  2,
                  'translate-y-2'
                )}`}
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onTriggerHaptic(6);
                      setActiveUgcTab('analytics');
                    }}
                    className="rounded-2xl bg-[#0F172A] hover:bg-[#1E293B] border border-slate-800 px-3 py-2.5 min-h-[48px] flex items-center gap-2.5 text-left shadow-xs cursor-pointer transition-transform active:scale-[0.98]"
                  >
                    <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#38BDF8] to-[#2563EB] text-white flex items-center justify-center shrink-0">
                      <BarChart3 className="w-4 h-4" strokeWidth={2.4} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-white truncate">
                        UGC Analytics
                      </div>
                      <div className="text-[12px] text-slate-300 truncate tabular-nums">
                        Score {coreMetrics.score}/100 · {formatUsd(coreMetrics.marketplaceVolumeUsd, false)}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onTriggerHaptic(8);
                      onNavigateModal('talent');
                    }}
                    className="rounded-2xl bg-[#F8FAFF] hover:bg-blue-50/70 border border-slate-200/80 px-3 py-2.5 min-h-[48px] flex items-center gap-2.5 text-left shadow-xs cursor-pointer transition-transform active:scale-[0.98]"
                  >
                    <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white flex items-center justify-center shrink-0">
                      <Briefcase className="w-4 h-4" strokeWidth={2.4} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 truncate">
                        UGC Marketplace
                      </div>
                      <div className="text-[12px] text-slate-500 truncate">
                        Book creators &amp; brand deals
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onTriggerHaptic(6);
                      setActiveUgcTab('tracker');
                    }}
                    className="rounded-2xl bg-[#F8FAFF] hover:bg-blue-50/70 border border-slate-200/80 px-3 py-2.5 min-h-[48px] flex items-center gap-2.5 text-left shadow-xs cursor-pointer transition-transform active:scale-[0.98]"
                  >
                    <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#10B981] to-[#059669] text-white flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4" strokeWidth={2.4} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 truncate">
                        30-Day UGC Tracker
                      </div>
                      <div className="text-[12px] text-slate-500 truncate tabular-nums">
                        {ugcTrackerTotals.creatorCollabsCount} Creator · {ugcTrackerTotals.brandCollabsCount} Brand
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {/* UNIFIED LOYALTY REWARDS MEMBERSHIP CARD (Being a Member = Loyalty Rewards) */}
              <div
                className={`rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 ${
                  embeddedInSocial
                    ? 'bg-[#111111] text-white'
                    : 'bg-[#0F172A] text-white border border-slate-800 shadow-xs'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-300/25 flex items-center justify-center shrink-0">
                    {isOfficialMember ? (
                      <Crown className="w-4 h-4 text-amber-300" />
                    ) : (
                      <Gift className="w-4 h-4 text-amber-300" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-xs sm:text-[13px] font-extrabold text-white truncate">
                        {isOfficialMember
                          ? `Loyalty Rewards Member · ${memberTier || 'All-Access'}`
                          : 'Loyalty Rewards Membership'}
                      </span>
                    </div>
                    <div className="text-[13px] text-white/70 truncate tabular-nums mt-0.5">
                      {clubPoints.toLocaleString()} Club Pts available ·{' '}
                      {isOfficialMember ? 'Member perks & vault active' : 'Lower UGC fees, tiers & vault perks'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onTriggerHaptic(8);
                      onNavigateModal('rewards');
                    }}
                    className="px-3 py-2 min-h-[36px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                  >
                    <span>Rewards &amp; Tiers</span>
                    <ChevronRight className="w-3.5 h-3.5" strokeWidth={2.6} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onTriggerHaptic(8);
                      onNavigateModal('member');
                    }}
                    className="px-3 py-2 min-h-[36px] rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                  >
                    <span>{isOfficialMember ? 'Vault' : 'Join'}</span>
                  </button>
                </div>
              </div>

              {/* COLLAPSIBLE SERVICES, SUBSCRIPTIONS & REFERRAL HUB WHEN EMBEDDED */}
              {embeddedInSocial && (
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(5);
                    setShowCreatorTools((prev) => !prev);
                  }}
                  className="w-full min-h-[42px] px-4 py-2.5 rounded-2xl bg-white hover:bg-neutral-50 border border-neutral-200/80 text-xs font-bold text-[#111111] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                >
                  <span>Referrals &amp; UGC Planner</span>
                  <span className="text-neutral-500 font-semibold">
                    {showCreatorTools ? 'Hide' : 'Manage'}
                  </span>
                </button>
              )}

              {showCreatorTools && (
                <>
                  {/* BOOK ME SERVICES & CREATOR SUBSCRIPTIONS (not shown inside WClub Social) */}
                  {profile && !embeddedInSocial && (
                    <CreatorServicesAndSubsSection
                      targetProfile={profile}
                      currentProfile={profile}
                      isOwner
                      isVipMember={isOfficialMember}
                      onTriggerHaptic={onTriggerHaptic}
                      onShowToast={onShowToast}
                    />
                  )}

                  {/* UGC BOOKING PLANNER & REFERRAL HUB */}
                  <ProfileProgressPhotoBox
                    profile={profile}
                    profileReviews={profileReviews}
                    portfolioItems={portfolioItems}
                    ugcBookings={ugcBookings}
                    isOfficialMember={isOfficialMember}
                    onClaimReferralCode={onClaimReferralCode}
                    onNavigateModal={onNavigateModal}
                    onTriggerHaptic={onTriggerHaptic}
                    onShowToast={onShowToast}
                  />
                </>
              )}
            </div>
          )}

          {/* UGC SUB-TAB 2: DEDICATED USER PROFILE UGC ANALYTICS DASHBOARD */}
          {activeUgcTab === 'analytics' && (
            <UserUgcAnalyticsDashboard
              profile={profile}
              coreMetrics={coreMetrics}
              ugcBookings={ugcBookings}
              portfolioItems={portfolioItems}
              profileReviews={profileReviews}
              onOpenMarketplace={() => onNavigateModal('talent')}
              onOpenTracker={() => setActiveUgcTab('tracker')}
              onOpenPortfolio={() => setActiveUgcTab('portfolio')}
              onTriggerHaptic={onTriggerHaptic}
            />
          )}

          {/* UGC SUB-TAB 3: PORTFOLIO — TALENT & WORK PROOF SHOWCASE */}
          {activeUgcTab === 'portfolio' && (
            <div>
              <ProfileTalentPortfolioSection
                profile={profile}
                portfolioItems={portfolioItems}
                onEditTalentProfile={scrollToProfileCard}
                onOpenMarketplace={() => {
                  onTriggerHaptic(8);
                  onNavigateModal('talent');
                }}
                onTriggerHaptic={onTriggerHaptic}
              />
            </div>
          )}

          {/* UGC SUB-TAB 3: REVIEWS — PEER & CLIENT REVIEWS */}
          {activeUgcTab === 'reviews' && (
            <div className="rounded-[26px] bg-white border border-[#DCE8FC] p-4 sm:p-5 shadow-[0_14px_34px_-14px_rgba(29,78,216,0.12)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3
                    className="text-base sm:text-lg font-extrabold tracking-tight text-[#0F172A] leading-tight"
                    style={{ fontFamily: 'var(--font-heading)' }}
                  >
                    Your Profile Reviews
                  </h3>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    Reviews brands &amp; creators leave on your profile &amp; collab work.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(8);
                    onNavigateModal('talent');
                  }}
                  className="px-3.5 py-2 min-h-[38px] rounded-xl bg-[#F4F8FF] hover:bg-[#E8F1FF] border border-[#DCE8FC] text-[#1D4ED8] text-xs font-bold cursor-pointer whitespace-nowrap transition-colors"
                >
                  Review Other Profiles
                </button>
              </div>

              {profile ? (
                <ProfileReviewsSection
                  targetProfileId={profile.profileId}
                  targetName={profile.displayName}
                  targetHandle={profile.handle}
                  currentProfile={profile}
                  reviews={profileReviews}
                  theme="light"
                  onTriggerHaptic={onTriggerHaptic}
                />
              ) : (
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-500">
                    Save your profile card above so brands &amp; creators can rate and review your work.
                  </p>
                  <button
                    type="button"
                    onClick={scrollToProfileCard}
                    className="px-3.5 py-2 min-h-[36px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Edit Profile Card
                  </button>
                </div>
              )}
            </div>
          )}

          {/* UGC SUB-TAB 4: 30-DAY UGC TRACKER (CREATOR & BRAND COLLABS ONLY) */}
          {activeUgcTab === 'tracker' && (
            <div
              ref={habitSectionRef}
              id="profile-glass-habit-tracker"
              className="relative rounded-[26px] overflow-hidden border border-white/85 bg-gradient-to-br from-white/75 via-[#EFF6FF]/65 to-[#E0F2FE]/55 backdrop-blur-xl p-4 sm:p-5 shadow-[0_18px_42px_-16px_rgba(37,99,235,0.18),inset_0_1px_0_rgba(255,255,255,0.92)]"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-16 -right-12 w-48 h-48 rounded-full bg-[#38BDF8]/18 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-20 -left-10 w-44 h-44 rounded-full bg-[#2563EB]/12 blur-3xl"
              />

              <div className="relative z-10 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3
                      className="text-base sm:text-lg font-extrabold tracking-tight text-[#0F172A] leading-tight"
                      style={{ fontFamily: 'var(--font-heading)' }}
                    >
                      30-Day UGC Tracker
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600 font-semibold mt-0.5 tabular-nums">
                      <span>{ugcTrackerTotals.creatorCollabsCount} Creator Collabs</span>
                      <span aria-hidden="true">·</span>
                      <span>{ugcTrackerTotals.brandCollabsCount} Brand Collabs</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeUgcDaysCount} / 30 collab days</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatUsd(ugcTrackerTotals.marketplaceVolumeUsd, false)} UGC volume</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="rounded-2xl bg-white/75 backdrop-blur-md border border-white/90 px-3 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] flex items-center gap-2">
                      <Users className="w-4 h-4 text-[#2563EB] shrink-0" strokeWidth={2.4} />
                      <div className="leading-tight">
                        <div className="text-[12px] font-semibold text-slate-500">Deals</div>
                        <div className="text-sm font-extrabold text-[#0F172A] tabular-nums">
                          {ugcTrackerTotals.totalCollabsCount} Total
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onTriggerHaptic(8);
                        onNavigateModal('talent');
                      }}
                      className="px-3.5 py-2 min-h-[40px] rounded-2xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 shadow-sm"
                    >
                      + Book Collab
                    </button>
                  </div>
                </div>

                {/* Creator vs Brand Collab Legend */}
                <div className="flex flex-wrap items-center gap-3 text-[13px] font-semibold text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB]" />
                    <span>Creator Collab</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    <span>Brand Deal</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-violet-500" />
                    <span>Creator + Brand</span>
                  </span>
                </div>

                {/* 30-Day Frosted Glass UGC Collab Grid */}
                <div className="grid grid-cols-6 sm:grid-cols-10 gap-1.5 sm:gap-2">
                  {ugcTrackerDays.map((day, index) => {
                    const hasCreator = day.creatorCollabs > 0;
                    const hasBrand = day.brandCollabs > 0;
                    const hasBoth = hasCreator && hasBrand;
                    const isSelected = selectedUgcDay?.dateKey === day.dateKey;
                    const dayNum = index + 1;

                    return (
                      <button
                        key={day.dateKey}
                        type="button"
                        onClick={() => {
                          setSelectedHabitDayKey(day.dateKey);
                          onTriggerHaptic(4);
                        }}
                        aria-label={`Day ${dayNum}, ${day.label}, ${
                          day.totalCollabs > 0
                            ? `${day.creatorCollabs} creator collabs, ${day.brandCollabs} brand collabs`
                            : 'No UGC collabs logged'
                        }`}
                        className={`relative min-h-[40px] rounded-xl border backdrop-blur-md flex flex-col items-center justify-center transition-all duration-150 cursor-pointer tabular-nums ${
                          day.isToday
                            ? 'bg-gradient-to-br from-[#2563EB]/90 to-[#0284C7]/85 border-white text-white shadow-[0_8px_18px_rgba(37,99,235,0.28)]'
                            : hasBoth
                            ? 'bg-gradient-to-br from-violet-500/25 to-blue-500/20 border-violet-300 text-[#0F172A] shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]'
                            : hasBrand
                            ? 'bg-gradient-to-br from-emerald-400/28 to-teal-400/20 border-emerald-300 text-[#0F172A] shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]'
                            : hasCreator
                            ? 'bg-gradient-to-br from-[#38BDF8]/30 to-[#3B82F6]/20 border-[#93C5FD]/80 text-[#0F172A] shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]'
                            : 'bg-white/50 border-white/80 text-slate-400 hover:bg-white/75 hover:text-slate-600'
                        } ${isSelected ? 'ring-2 ring-[#2563EB]/60 scale-[1.03]' : ''}`}
                      >
                        <span className="text-[13px] font-extrabold leading-none">{dayNum}</span>
                        <span
                          className={`text-[11px] font-bold leading-none mt-1 ${
                            day.isToday
                              ? 'text-blue-100'
                              : hasBoth
                              ? 'text-violet-700'
                              : hasBrand
                              ? 'text-emerald-700'
                              : hasCreator
                              ? 'text-[#0369A1]'
                              : 'text-slate-400'
                          }`}
                        >
                          {day.isToday
                            ? day.totalCollabs > 0
                              ? `${day.totalCollabs} UGC`
                              : 'Today'
                            : day.totalCollabs > 0
                            ? `${day.totalCollabs} UGC`
                            : '·'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Day UGC Collab Summary Strip */}
                {selectedUgcDay && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/75 text-xs">
                    <div className="flex flex-wrap items-center gap-2 text-slate-700 font-semibold tabular-nums">
                      <span className="text-[#0F172A] font-extrabold">{selectedUgcDay.label}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {selectedUgcDay.totalCollabs > 0
                          ? `${selectedUgcDay.creatorCollabs} Creator · ${selectedUgcDay.brandCollabs} Brand (${formatUsd(selectedUgcDay.volumeUsd, false)})`
                          : 'No collabs logged on this day'}
                      </span>
                    </div>
                    <div className="text-slate-600 font-semibold tabular-nums">
                      Highest deal:{' '}
                      <span className="text-[#0F172A] font-extrabold">
                        {formatUsd(ugcTrackerTotals.highestDealUsd, false)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* DOMAIN 2: MUSIC (DEDICATED LISTENING, WRAPPED & BADGES — ZERO UGC)    */}
      {/* ===================================================================== */}
      {activeDomain === 'music' && (
        <div className="space-y-4 animate-fadeIn">
          {/* Music Summary Strip + Wrapped Card Action */}
          <div className="rounded-[24px] bg-white border border-[#DCE8FC] p-4 shadow-[0_12px_32px_-14px_rgba(29,78,216,0.12)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3
                  className="text-base sm:text-lg font-extrabold tracking-tight text-[#0F172A] leading-tight"
                  style={{ fontFamily: 'var(--font-heading)' }}
                >
                  Music &amp; Listening
                </h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Your listening history, favorite tracks, Wrapped Card &amp; badges.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenSection('wrapped')}
                className="rounded-xl bg-gradient-to-r from-[#0284C7] to-[#2563EB] hover:brightness-105 text-white px-3.5 py-2 min-h-[38px] text-xs font-extrabold inline-flex items-center gap-2 shadow-xs cursor-pointer transition-all whitespace-nowrap shrink-0"
              >
                <Disc3 className="w-4 h-4 shrink-0" strokeWidth={2.4} />
                <span>Wrapped Card</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl bg-[#F8FAFF] border border-[#DCE8FC] px-3 py-2.5">
                <div className="text-[12px] font-bold uppercase tracking-wider text-slate-500">
                  Listen Time
                </div>
                <div className="text-sm sm:text-base font-black text-[#0F172A] tabular-nums mt-0.5">
                  {formatListenDuration(effectiveListenSeconds)}
                </div>
              </div>
              <div className="rounded-2xl bg-[#F8FAFF] border border-[#DCE8FC] px-3 py-2.5">
                <div className="text-[12px] font-bold uppercase tracking-wider text-slate-500">
                  Tracks Played
                </div>
                <div className="text-sm sm:text-base font-black text-[#0F172A] tabular-nums mt-0.5">
                  {effectiveTracksPlayed.toLocaleString()}
                </div>
              </div>
              <div className="rounded-2xl bg-[#F8FAFF] border border-[#DCE8FC] px-3 py-2.5">
                <div className="text-[12px] font-bold uppercase tracking-wider text-slate-500">
                  Saved &amp; Rated
                </div>
                <div className="text-sm sm:text-base font-black text-[#0F172A] tabular-nums mt-0.5">
                  {(savedTrackCount + Object.keys(songRatings).length).toLocaleString()}
                </div>
              </div>
            </div>
          </div>

          {/* Listening Analytics Spline Chart + Recent Listening */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
            {/* Left: Listening Analytics Spline Chart */}
            <div className="lg:col-span-7 rounded-[24px] bg-white border border-slate-200/80 p-4 shadow-[0_10px_28px_rgba(15,23,42,0.05)] flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Listening Analytics</h3>
                  <p className="text-[13px] text-slate-500">Minutes &amp; tracks logged</p>
                </div>
                <div className="relative">
                  <select
                    aria-label="Analytics timeframe"
                    value={activityDays}
                    onChange={(e) => onChangeActivityDays(Number(e.target.value) as 7 | 14 | 30)}
                    className="appearance-none bg-[#F1F5FA] border border-slate-200 text-slate-700 text-[13px] font-bold rounded-xl pl-3 pr-7 py-1.5 cursor-pointer focus:outline-none focus:border-blue-400"
                  >
                    <option value={7}>7 Days</option>
                    <option value={14}>14 Days</option>
                    <option value={30}>30 Days</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div className="relative w-full h-[150px]">
                <svg
                  viewBox="0 0 360 136"
                  className="w-full h-full overflow-visible"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <linearGradient id="blended-analytics-area" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.2" />
                      <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>
                  {[22, 52, 82, 110].map((gy) => (
                    <line
                      key={gy}
                      x1="8"
                      x2="352"
                      y1={gy}
                      y2={gy}
                      stroke="#E2E8F0"
                      strokeWidth="1"
                    />
                  ))}
                  {splineAreaPath && <path d={splineAreaPath} fill="url(#blended-analytics-area)" />}
                  {splinePath && (
                    <path
                      d={splinePath}
                      fill="none"
                      stroke="#2563EB"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  )}
                  {chartPoints.map((pt, idx) => {
                    const isSel = idx === activeIdx;
                    return (
                      <g
                        key={`bl-${pt.label}-${idx}`}
                        className="cursor-pointer"
                        onClick={() => setSelectedPointIdx(idx)}
                      >
                        {isSel && (
                          <>
                            <rect
                              x={Math.min(296, Math.max(8, pt.x - 28))}
                              y={Math.max(0, pt.y - 30)}
                              width="56"
                              height="22"
                              rx="9"
                              fill="#FFFFFF"
                              stroke="#CBD5E1"
                              strokeWidth="1"
                            />
                            <text
                              x={Math.min(324, Math.max(36, pt.x))}
                              y={Math.max(14, pt.y - 16)}
                              textAnchor="middle"
                              fill="#0F172A"
                              fontSize="9.5"
                              fontWeight="800"
                            >
                              {pt.minutes}m · {pt.tracks}t
                            </text>
                          </>
                        )}
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isSel ? 5.5 : 3}
                          fill={isSel ? '#FFFFFF' : '#2563EB'}
                          stroke="#2563EB"
                          strokeWidth={isSel ? 3 : 0}
                        />
                        <text
                          x={pt.x}
                          y="130"
                          textAnchor="middle"
                          fill="#64748B"
                          fontSize="9.5"
                          fontWeight="600"
                        >
                          {pt.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            {/* Right: Recent Music Activity */}
            <div className="lg:col-span-5 rounded-[24px] bg-white border border-slate-200/80 p-4 shadow-[0_10px_28px_rgba(15,23,42,0.05)] flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <h3 className="text-sm font-extrabold text-slate-900">Recent Listening</h3>
                <span className="text-[13px] font-semibold text-slate-500 tabular-nums">
                  {savedTrackCount + Object.keys(songRatings).length} saved
                </span>
              </div>

              <div className="space-y-2.5 flex-1 flex flex-col justify-center">
                {recentActivityItems.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-xl bg-gradient-to-br ${item.colorClass} text-white flex items-center justify-center shrink-0`}
                      >
                        {item.kind === 'track' ? (
                          <Music className="w-3.5 h-3.5" />
                        ) : item.kind === 'badge' ? (
                          <Award className="w-3.5 h-3.5" />
                        ) : (
                          <Coins className="w-3.5 h-3.5" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-800 truncate">{item.title}</div>
                        <div className="text-[12px] text-slate-400 truncate">{item.subtitle}</div>
                      </div>
                    </div>
                    {item.kind === 'track' && item.trackIdx !== undefined && onPlayTrackIndex ? (
                      <button
                        type="button"
                        onClick={() => onPlayTrackIndex(item.trackIdx!)}
                        className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-[12px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 tabular-nums"
                      >
                        <Play className="w-2.5 h-2.5 fill-current" />
                        <span>{item.value}</span>
                      </button>
                    ) : (
                      <span className="text-[13px] font-extrabold text-blue-600 tabular-nums shrink-0">
                        {item.value}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Music Explore Row: Top Genres & Tracks + Levels & Badges */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onOpenSection('stats')}
              className="rounded-[20px] bg-white hover:bg-slate-50 border border-slate-200/80 p-3.5 text-left shadow-xs cursor-pointer transition-colors flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-slate-500">Listening Breakdown</div>
                <div className="text-base font-extrabold text-slate-900 mt-0.5">
                  Top Genres &amp; Tracks
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onOpenSection('achievements')}
              className="rounded-[20px] bg-white hover:bg-slate-50 border border-slate-200/80 p-3.5 text-left shadow-xs cursor-pointer transition-colors flex items-center gap-3"
            >
              <div className="relative w-10 h-10 shrink-0">
                <svg viewBox="0 0 44 44" className="w-full h-full -rotate-90">
                  <circle cx="22" cy="22" r="17" fill="none" stroke="#E2E8F0" strokeWidth="4.5" />
                  <circle
                    cx="22"
                    cy="22"
                    r="17"
                    fill="none"
                    stroke="#007AFF"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 17}
                    strokeDashoffset={2 * Math.PI * 17 * (1 - badgeFraction)}
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-[13px] font-extrabold text-slate-900 tabular-nums">
                  {unlockedAchievementIds.length}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-semibold text-slate-500">Music Badges</div>
                <div className="text-sm font-extrabold text-slate-900 tabular-nums">
                  {unlockedAchievementIds.length} / {ACHIEVEMENT_DEFINITIONS.length}
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
}
