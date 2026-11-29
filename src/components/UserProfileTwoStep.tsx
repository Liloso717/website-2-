/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  ChevronDown,
  ChevronRight,
  Coins,
  Crown,
  Disc3,
  Flame,
  Gamepad2,
  Heart,
  Music,
  Play,
  TrendingUp,
  Trophy,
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
  formatListenDuration,
} from '../types';
import { ACHIEVEMENT_DEFINITIONS, computeClubScoreProgress } from '../services/community';
import { computeProfileRatingStats } from '../services/profileReviews';
import { SoundCloudTrackItem } from '../data/soundcloudPlaylist';
import { InteractiveProfileCard } from './InteractiveProfileCard';
import { ProfileTalentPortfolioSection } from './ProfileTalentPortfolioSection';
import { ProfileReviewsSection } from './ProfileReviewsSection';
import { ToyTone } from './ToyIconPlate';

type ProfileCategoryTab = 'overview' | 'portfolio' | 'reviews' | 'activity';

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
    socialLinks?: ProfileSocialLinks;
  }) => Promise<void>;
  onOpenSection: (section: ProfileDetailSubSection) => void;
  onNavigateModal: (modal: Exclude<ModalType, null>) => void;
  onPlayTrackIndex?: (trackIdx: number) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onShowToast?: (title: string, subtitle?: string) => void;
  onPreviewPublicProfile?: (profile: ListenerProfile) => void;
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

// Blue Arc Gauge SVG geometry (230° open arc spanning 8 o'clock → 12 o'clock → 4 o'clock)
const GAUGE_CX = 140;
const GAUGE_CY = 128;
const GAUGE_R = 96;
const GAUGE_START_DEG = 155;
const GAUGE_SWEEP_DEG = 230;
const GAUGE_ARC_LENGTH = 2 * Math.PI * GAUGE_R * (GAUGE_SWEEP_DEG / 360);

function polarToCartesian(cx: number, cy: number, r: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeGaugeArc(cx: number, cy: number, r: number, startDeg: number, sweepDeg: number) {
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, startDeg + sweepDeg);
  const largeArc = sweepDeg > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

const GAUGE_PATH = describeGaugeArc(
  GAUGE_CX,
  GAUGE_CY,
  GAUGE_R,
  GAUGE_START_DEG,
  GAUGE_SWEEP_DEG
);

const GAUGE_TICKS = Array.from({ length: 19 }, (_, idx) => {
  const frac = idx / 18;
  const deg = GAUGE_START_DEG + GAUGE_SWEEP_DEG * frac;
  const isMajor = idx % 6 === 0;
  const inner = polarToCartesian(GAUGE_CX, GAUGE_CY, GAUGE_R - (isMajor ? 15 : 13), deg);
  const outer = polarToCartesian(GAUGE_CX, GAUGE_CY, GAUGE_R - 9, deg);
  return { x1: inner.x, y1: inner.y, x2: outer.x, y2: outer.y, isMajor };
});

export function UserProfileTwoStep({
  profile,
  levelInfo,
  xpScore,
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
  checkedInToday,
  onDailyCheckIn,
  isOfficialMember,
  memberTier,
  portfolioItems = [],
  profileReviews = [],
  onSaveProfile,
  onOpenSection,
  onNavigateModal,
  onPlayTrackIndex,
  onTriggerHaptic,
  onShowToast,
  onPreviewPublicProfile,
}: UserProfileTwoStepProps) {
  const [activeCategory, setActiveCategory] = useState<ProfileCategoryTab>('overview');
  const [selectedPointIdx, setSelectedPointIdx] = useState<number | null>(null);
  const [selectedHabitDayKey, setSelectedHabitDayKey] = useState<string | null>(null);
  const profileCardRef = useRef<HTMLDivElement | null>(null);
  const habitSectionRef = useRef<HTMLDivElement | null>(null);

  const scrollToProfileCard = () => {
    onTriggerHaptic(6);
    profileCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scrollToHabitTracker = () => {
    onTriggerHaptic(6);
    setActiveCategory('activity');
    window.setTimeout(() => {
      habitSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const myWorksCount = useMemo(() => {
    if (!profile) return 0;
    return portfolioItems.filter((item) => item.profileId === profile.profileId).length;
  }, [portfolioItems, profile]);

  const myRatingStats = useMemo(() => {
    if (!profile) return { count: 0, average: 0 };
    return computeProfileRatingStats(profileReviews, profile.profileId);
  }, [profileReviews, profile]);

  const streakDays = Math.max(1, profile?.streakDays || 1);
  const habitDaysList = useMemo(() => thirtyDayActivityData.slice(-30), [thirtyDayActivityData]);
  const activeHabitDaysCount = useMemo(
    () => habitDaysList.filter((d) => d.listenSeconds > 0 || d.streakDay > 0).length,
    [habitDaysList]
  );
  const selectedHabitDay = useMemo(() => {
    if (habitDaysList.length === 0) return null;
    if (selectedHabitDayKey) {
      return habitDaysList.find((d) => d.dateKey === selectedHabitDayKey) || habitDaysList[habitDaysList.length - 1];
    }
    return habitDaysList[habitDaysList.length - 1];
  }, [habitDaysList, selectedHabitDayKey]);
  const winsCount = Math.max(0, Math.round(profile?.winsCount || 0));
  const clubScoreProgress = useMemo(() => computeClubScoreProgress(xpScore), [xpScore]);
  const targetScore = clubScoreProgress.score;
  const targetPtsToNext = clubScoreProgress.pointsToNextScore;
  const targetArcProgress = useMemo(() => {
    if (targetScore <= 0) return 0;
    return Math.max(0, Math.min(1, targetScore / 100));
  }, [targetScore]);

  // Choreographed blank-to-fully-loaded stages:
  // 0 = completely blank, 1 = shell appears, 2 = pts-to-next + W's populate above gauge,
  // 3 = blue arc & 0-100 score count up, 4 = identity + stat tiles, 5 = actions + analytics + footer
  const prefersReducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    []
  );

  const [loadStage, setLoadStage] = useState<number>(prefersReducedMotion ? 5 : 0);
  const [displayScore, setDisplayScore] = useState<number>(
    prefersReducedMotion ? targetScore : 0
  );
  const [displayArc, setDisplayArc] = useState<number>(
    prefersReducedMotion ? targetArcProgress : 0
  );
  const [displayStreak, setDisplayStreak] = useState<number>(
    prefersReducedMotion ? streakDays : 0
  );
  const [displayXpToNext, setDisplayXpToNext] = useState<number>(
    prefersReducedMotion ? targetPtsToNext : 0
  );

  const prevScoreRef = useRef<number>(prefersReducedMotion ? targetScore : 0);
  const prevArcRef = useRef<number>(prefersReducedMotion ? targetArcProgress : 0);
  const prevStreakRef = useRef<number>(prefersReducedMotion ? streakDays : 0);
  const prevXpToNextRef = useRef<number>(prefersReducedMotion ? targetPtsToNext : 0);

  // Staged blank-to-loaded screen reveal on mount
  useEffect(() => {
    if (prefersReducedMotion) {
      setLoadStage(5);
      return;
    }
    const timers: number[] = [
      window.setTimeout(() => setLoadStage(1), 60),
      window.setTimeout(() => setLoadStage(2), 190),
      window.setTimeout(() => setLoadStage(3), 300),
      window.setTimeout(() => setLoadStage(4), 480),
      window.setTimeout(() => setLoadStage(5), 660),
    ];
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [prefersReducedMotion]);

  // Smooth rAF count-up for streak & points till next score once Stage 2 activates
  useEffect(() => {
    if (loadStage < 2) return;
    if (prefersReducedMotion) {
      setDisplayStreak(streakDays);
      setDisplayXpToNext(targetPtsToNext);
      prevStreakRef.current = streakDays;
      prevXpToNextRef.current = targetPtsToNext;
      return;
    }
    const fromStreak = prevStreakRef.current;
    const fromNext = prevXpToNextRef.current;
    const duration = 620;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayStreak(Math.round(fromStreak + (streakDays - fromStreak) * eased));
      setDisplayXpToNext(Math.round(fromNext + (targetPtsToNext - fromNext) * eased));
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        prevStreakRef.current = streakDays;
        prevXpToNextRef.current = targetPtsToNext;
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [loadStage, streakDays, targetPtsToNext, prefersReducedMotion]);

  // Smooth rAF sweep for the Blue Arc Gauge & 0–100 Club Score counter once Stage 3 activates
  useEffect(() => {
    if (loadStage < 3) return;
    if (prefersReducedMotion) {
      setDisplayScore(targetScore);
      setDisplayArc(targetArcProgress);
      prevScoreRef.current = targetScore;
      prevArcRef.current = targetArcProgress;
      return;
    }
    const fromScore = prevScoreRef.current;
    const fromArc = prevArcRef.current;
    const duration = fromScore === 0 ? 1050 : 680;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // Cubic ease-out for authoritative gauge deceleration
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayScore(Math.round(fromScore + (targetScore - fromScore) * eased));
      setDisplayArc(fromArc + (targetArcProgress - fromArc) * eased);
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        prevScoreRef.current = targetScore;
        prevArcRef.current = targetArcProgress;
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [loadStage, targetScore, targetArcProgress, prefersReducedMotion]);

  const gaugeDashOffset = GAUGE_ARC_LENGTH * (1 - Math.max(0, Math.min(1, displayArc)));
  const gaugeTip = polarToCartesian(
    GAUGE_CX,
    GAUGE_CY,
    GAUGE_R,
    GAUGE_START_DEG + GAUGE_SWEEP_DEG * Math.max(0, Math.min(1, displayArc))
  );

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
          onPreviewPublicProfile={onPreviewPublicProfile}
          onReviewOtherProfiles={() => onNavigateModal('talent')}
          onShowToast={onShowToast}
          onSaveProfile={onSaveProfile}
          onTriggerHaptic={onTriggerHaptic}
        />
      </div>

      {/* ===================================================================== */}
      {/* GROUPED PROFILE CATEGORIES BAR (OVERVIEW · PORTFOLIO · REVIEWS · ACTIVITY) */}
      {/* ===================================================================== */}
      <div
        role="tablist"
        aria-label="Profile categories"
        className={`flex items-center gap-1 p-1.5 rounded-2xl bg-[#EEF3FC] border border-[#DCE8FC] overflow-x-auto no-scrollbar ${revealClass(
          1,
          'translate-y-2'
        )}`}
      >
        {(
          [
            { id: 'overview', label: 'Overview', count: null },
            { id: 'portfolio', label: 'Portfolio', count: myWorksCount > 0 ? myWorksCount : null },
            {
              id: 'reviews',
              label: 'Reviews',
              count: myRatingStats.count > 0 ? myRatingStats.count : null,
            },
            { id: 'activity', label: 'Activity', count: null },
          ] as const
        ).map((tab) => {
          const isActive = activeCategory === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setActiveCategory(tab.id);
                onTriggerHaptic(4);
              }}
              className={`flex-1 min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums ${
                isActive
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              <span>{tab.label}</span>
              {tab.count !== null && (
                <span
                  className={`ml-1.5 ${isActive ? 'text-[#2563EB]' : 'text-slate-400'}`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ===================================================================== */}
      {/* CATEGORY 1: OVERVIEW — CLUB SCORE GAUGE, KEY METRICS & QUICK ACTIONS  */}
      {/* ===================================================================== */}
      {activeCategory === 'overview' && (
        <div className="space-y-4">
          <div
            className={`relative rounded-[28px] overflow-hidden bg-gradient-to-b from-[#FFFFFF] via-[#F7FAFF] to-[#EEF4FF] border border-[#D8E5FB] shadow-[0_20px_48px_-14px_rgba(29,78,216,0.14)] ${revealClass(
              1,
              'translate-y-3'
            )}`}
          >
            {/* Soft studio top ambient blue glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[360px] h-[220px] rounded-full bg-[#3B82F6]/12 blur-3xl"
            />

            <div className="relative z-10 p-4 sm:p-6 space-y-4">
              {/* CENTERPIECE: PTS TILL NEXT + W'S ABOVE BLUE ARC CLUB SCORE */}
              <div className="rounded-[24px] bg-white/95 border border-[#DCE8FC] px-4 pt-4 pb-5 shadow-[0_12px_32px_-12px_rgba(37,99,235,0.12)]">
            {/* Populating Metrics Above the Blue Arc Gauge */}
            <div
              className={`grid grid-cols-2 gap-2.5 max-w-[360px] mx-auto mb-1 ${revealClass(
                2,
                'translate-y-3'
              )}`}
            >
              {/* Points Till Next Score */}
              <div className="rounded-2xl bg-[#F4F8FF] border border-[#DCE8FC] px-3 py-2 flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white flex items-center justify-center shrink-0 shadow-[0_4px_12px_rgba(37,99,235,0.28)]">
                  <TrendingUp className="w-4 h-4" strokeWidth={2.4} />
                </span>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500 truncate">
                    {clubScoreProgress.isMaxScore
                      ? 'Score Maxed'
                      : `Pts Till ${targetScore + 1}/100`}
                  </div>
                  <div className="text-sm font-extrabold text-[#007AFF] tabular-nums leading-tight truncate">
                    {clubScoreProgress.isMaxScore
                      ? '100 / 100'
                      : `${displayXpToNext.toLocaleString()} Pts`}
                  </div>
                </div>
              </div>

              {/* W's Earned */}
              <div className="rounded-2xl bg-[#F4F8FF] border border-[#DCE8FC] px-3 py-2 flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#FB923C] to-[#F43F5E] text-white flex items-center justify-center shrink-0 shadow-[0_4px_12px_rgba(244,63,94,0.24)]">
                  <Trophy className="w-4 h-4" strokeWidth={2.4} />
                </span>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500 truncate">
                    Total W&apos;s
                  </div>
                  <div className="text-sm font-extrabold text-[#0F172A] tabular-nums leading-tight truncate">
                    {winsCount.toLocaleString()} W&apos;s
                  </div>
                </div>
              </div>
            </div>

            {/* Blue Arc Gauge Counting Up to 0–100 Club Score */}
            <div
              className={`relative mx-auto w-full max-w-[280px] aspect-[280/186] flex items-center justify-center ${revealClass(
                3,
                'translate-y-2'
              )}`}
            >
              <svg
                viewBox="0 0 280 186"
                className="w-full h-full overflow-visible"
                role="img"
                aria-label={`Club score ${targetScore} out of 100, ${clubScoreProgress.points.toLocaleString()} total points, ${winsCount.toLocaleString()} wins`}
              >
                <defs>
                  <linearGradient id="profile-blue-arc-grad" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#60A5FA" />
                    <stop offset="50%" stopColor="#2563EB" />
                    <stop offset="100%" stopColor="#007AFF" />
                  </linearGradient>
                  <filter id="profile-blue-arc-glow" x="-20%" y="-20%" width="140%" height="140%">
                    <feDropShadow
                      dx="0"
                      dy="3"
                      stdDeviation="4.5"
                      floodColor="#007AFF"
                      floodOpacity="0.34"
                    />
                  </filter>
                </defs>

                {/* Subtle inner precision scale ticks */}
                {GAUGE_TICKS.map((tk, i) => (
                  <line
                    key={i}
                    x1={tk.x1}
                    y1={tk.y1}
                    x2={tk.x2}
                    y2={tk.y2}
                    stroke={tk.isMajor ? '#93C5FD' : '#CBD5E1'}
                    strokeWidth={tk.isMajor ? '2' : '1.25'}
                    strokeLinecap="round"
                  />
                ))}

                {/* Base track arc */}
                <path
                  d={GAUGE_PATH}
                  fill="none"
                  stroke="#E5EEFC"
                  strokeWidth="15"
                  strokeLinecap="round"
                />

                {/* Animated Blue Arc Gauge (0–100 scale) */}
                <path
                  d={GAUGE_PATH}
                  fill="none"
                  stroke="url(#profile-blue-arc-grad)"
                  strokeWidth="15"
                  strokeLinecap="round"
                  strokeDasharray={GAUGE_ARC_LENGTH}
                  strokeDashoffset={gaugeDashOffset}
                  filter="url(#profile-blue-arc-glow)"
                />

                {/* Active glowing tip orb riding the leading edge of the blue arc */}
                {displayArc > 0.01 && (
                  <g>
                    <circle
                      cx={gaugeTip.x}
                      cy={gaugeTip.y}
                      r="7.5"
                      fill="#FFFFFF"
                      stroke="#007AFF"
                      strokeWidth="3.5"
                      style={{ filter: 'drop-shadow(0 2px 6px rgba(0, 122, 255, 0.45))' }}
                    />
                  </g>
                )}
              </svg>

              {/* Centered 0–100 Club Score Readout inside the Blue Arc (exact same score as VIP) */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-end pb-4 text-center">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#2563EB]">
                  Club Score
                </span>
                <div
                  className="flex items-baseline justify-center gap-0.5 leading-none mt-1"
                  style={{ fontFamily: 'var(--font-heading)' }}
                >
                  <span className="text-4xl sm:text-[44px] font-black tracking-tight text-[#0F172A] tabular-nums">
                    {displayScore}
                  </span>
                  <span className="text-sm sm:text-base font-extrabold text-slate-400 tabular-nums">
                    /100
                  </span>
                </div>
                <span className="mt-1.5 text-xs font-bold text-slate-600 tabular-nums">
                  {clubScoreProgress.points.toLocaleString()} Total Pts
                </span>
              </div>
            </div>
          </div>

          {/* 4 Clean Compact Metric Tiles (Zero Duplicate / Conflicting Scores) */}
          <div className={`grid grid-cols-2 sm:grid-cols-4 gap-2.5 ${revealClass(4, 'translate-y-3')}`}>
            {[
              {
                label: 'Streak',
                value: `${displayStreak}d`,
                iconBg: 'from-[#38BDF8] to-[#0284C7]',
                Icon: Flame,
                onClick: scrollToHabitTracker,
              },
              {
                label: 'Total Listen Time',
                value: formatListenDuration(effectiveListenSeconds),
                iconBg: 'from-[#FB7185] to-[#E11D48]',
                Icon: Heart,
                onClick: () => onOpenSection('stats'),
              },
              {
                label: 'Tracks',
                value: `${effectiveTracksPlayed}`,
                iconBg: 'from-[#818CF8] to-[#4F46E5]',
                Icon: Disc3,
                onClick: () => onOpenSection('stats'),
              },
              {
                label: 'Saved',
                value: `${savedTrackCount}`,
                iconBg: 'from-[#3B82F6] to-[#1D4ED8]',
                Icon: Music,
                onClick: () => onOpenSection('stats'),
              },
            ].map((tile) => (
              <button
                key={tile.label}
                type="button"
                onClick={tile.onClick}
                className="rounded-2xl bg-white hover:bg-blue-50/50 border border-slate-200/80 p-2.5 text-left transition-colors cursor-pointer flex items-center gap-2.5 shadow-xs"
              >
                <span
                  className={`w-8 h-8 rounded-xl bg-gradient-to-br ${tile.iconBg} flex items-center justify-center shrink-0 shadow-xs`}
                >
                  <tile.Icon className="w-4 h-4 text-white" strokeWidth={2.4} />
                </span>
                <div className="min-w-0">
                  <div className="text-[10.5px] text-slate-500 font-semibold truncate">
                    {tile.label}
                  </div>
                  <div className="text-sm sm:text-base font-extrabold text-[#0F172A] tabular-nums leading-tight truncate">
                    {tile.value}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Bottom 3-Action Tray */}
        <div
          className={`relative z-10 bg-white/85 border-t border-[#DCE8FC] text-[#0F172A] px-4 sm:px-6 py-3.5 ${revealClass(
            5,
            'translate-y-2'
          )}`}
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (onDailyCheckIn && !checkedInToday) {
                  void onDailyCheckIn();
                } else {
                  scrollToHabitTracker();
                }
              }}
              className="rounded-2xl bg-[#F8FAFF] hover:bg-blue-50/70 border border-slate-200/80 px-3 py-2.5 min-h-[48px] flex items-center gap-2.5 text-left shadow-xs cursor-pointer transition-transform active:scale-[0.98]"
            >
              <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#4ADE80] to-[#16A34A] text-white flex items-center justify-center shrink-0">
                {checkedInToday ? (
                  <Check className="w-4 h-4" strokeWidth={2.8} />
                ) : (
                  <Coins className="w-4 h-4" strokeWidth={2.4} />
                )}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-slate-900 truncate">
                  {checkedInToday ? 'Checked In Today' : 'Daily Check-In'}
                </div>
                <div className="text-[10.5px] text-slate-500 truncate">
                  {checkedInToday ? `Day ${streakDays} streak` : '+100 Pts bonus'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onOpenSection('wrapped')}
              className="rounded-2xl bg-[#F8FAFF] hover:bg-blue-50/70 border border-slate-200/80 px-3 py-2.5 min-h-[48px] flex items-center gap-2.5 text-left shadow-xs cursor-pointer transition-transform active:scale-[0.98]"
            >
              <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#38BDF8] to-[#0284C7] text-white flex items-center justify-center shrink-0">
                <Disc3 className="w-4 h-4" strokeWidth={2.4} />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-slate-900 truncate">Wrapped Card</div>
                <div className="text-[10.5px] text-slate-500 truncate">Download &amp; share</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(8);
                onNavigateModal('games');
              }}
              className="rounded-2xl bg-[#EFF6FF] hover:bg-[#DBEAFE]/80 border border-blue-200/90 px-3 py-2.5 min-h-[48px] flex items-center justify-between gap-2 text-left shadow-xs cursor-pointer transition-transform active:scale-[0.98]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white flex items-center justify-center shrink-0">
                  <Gamepad2 className="w-4 h-4" strokeWidth={2.4} />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-slate-900 truncate">
                    Games &amp; Quests
                  </div>
                  <div className="text-[10.5px] text-blue-600 font-semibold truncate">
                    Earn W&apos;s &amp; Pts
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-blue-600 shrink-0" />
            </button>
          </div>
            </div>
          </div>

          {/* OPTIONAL PAID MEMBER 1-LINE BAR */}
          <div className="rounded-2xl bg-[#0F172A] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Crown className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="text-xs font-bold text-white/95 truncate">
                {isOfficialMember
                  ? `Member Active · ${memberTier || 'All-Access'}`
                  : 'Member Pass · Courses, 4K Videos & Vault'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(8);
                onNavigateModal('member');
              }}
              className="px-3.5 py-2 min-h-[38px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
            >
              <span>{isOfficialMember ? 'Open Vault' : 'Member Pass'}</span>
              <ChevronRight className="w-3.5 h-3.5" strokeWidth={2.6} />
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* CATEGORY 2: PORTFOLIO — TALENT & WORK PROOF SHOWCASE                  */}
      {/* ===================================================================== */}
      {activeCategory === 'portfolio' && (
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

      {/* ===================================================================== */}
      {/* CATEGORY 3: REVIEWS — PEER REVIEWS ON YOUR PROFILE                    */}
      {/* ===================================================================== */}
      {activeCategory === 'reviews' && (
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
                Reviews other members leave on your profile &amp; talent work.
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
                Save your profile card above so other users can rate and review your work.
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

      {/* ===================================================================== */}
      {/* CATEGORY 4: ACTIVITY — 30-DAY HABIT TRACKER, ANALYTICS & BADGES       */}
      {/* ===================================================================== */}
      {activeCategory === 'activity' && (
        <div className="space-y-4">
          <div
            ref={habitSectionRef}
            id="profile-glass-habit-tracker"
            className="relative rounded-[26px] overflow-hidden border border-white/85 bg-gradient-to-br from-white/75 via-[#EFF6FF]/65 to-[#E0F2FE]/55 backdrop-blur-xl p-4 sm:p-5 shadow-[0_18px_42px_-16px_rgba(37,99,235,0.18),inset_0_1px_0_rgba(255,255,255,0.92)]"
          >
        {/* Subtle luminous glass sheen highlights */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-12 w-48 h-48 rounded-full bg-[#38BDF8]/18 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 -left-10 w-44 h-44 rounded-full bg-[#2563EB]/12 blur-3xl"
        />

        <div className="relative z-10 space-y-3.5">
          {/* Header Row: Title + Streak + Total Listen Time */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h3
                className="text-base sm:text-lg font-extrabold tracking-tight text-[#0F172A] leading-tight"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                30-Day Habit Tracker
              </h3>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600 font-semibold mt-0.5 tabular-nums">
                <span>{displayStreak}d streak</span>
                <span aria-hidden="true">·</span>
                <span>{activeHabitDaysCount} / 30 active days</span>
                <span aria-hidden="true">·</span>
                <span>Total listen time {formatListenDuration(effectiveListenSeconds)}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="rounded-2xl bg-white/70 backdrop-blur-md border border-white/90 px-3 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#0284C7] shrink-0" strokeWidth={2.4} />
                <div className="leading-tight">
                  <div className="text-[10px] font-semibold text-slate-500">Streak</div>
                  <div className="text-sm font-extrabold text-[#0F172A] tabular-nums">
                    {displayStreak} {displayStreak === 1 ? 'Day' : 'Days'}
                  </div>
                </div>
              </div>

              {onDailyCheckIn && !checkedInToday && (
                <button
                  type="button"
                  onClick={() => void onDailyCheckIn()}
                  className="px-3.5 py-2 min-h-[40px] rounded-2xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 shadow-sm"
                >
                  Check In
                </button>
              )}
            </div>
          </div>

          {/* 30-Day Frosted Glass Day Grid */}
          <div className="grid grid-cols-6 sm:grid-cols-10 gap-1.5 sm:gap-2">
            {habitDaysList.map((day, index) => {
              const isActive = day.listenSeconds > 0 || day.streakDay > 0;
              const isSelected = selectedHabitDay?.dateKey === day.dateKey;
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
                    day.streakDay > 0 ? `Day ${day.streakDay} streak` : isActive ? 'Active day' : 'Rest day'
                  }`}
                  className={`relative min-h-[40px] rounded-xl border backdrop-blur-md flex flex-col items-center justify-center transition-all duration-150 cursor-pointer tabular-nums ${
                    day.isToday
                      ? 'bg-gradient-to-br from-[#2563EB]/90 to-[#0284C7]/85 border-white text-white shadow-[0_8px_18px_rgba(37,99,235,0.28)]'
                      : isActive
                      ? 'bg-gradient-to-br from-[#38BDF8]/30 to-[#3B82F6]/20 border-[#93C5FD]/80 text-[#0F172A] hover:from-[#38BDF8]/40 hover:to-[#3B82F6]/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]'
                      : 'bg-white/50 border-white/80 text-slate-400 hover:bg-white/75 hover:text-slate-600'
                  } ${isSelected ? 'ring-2 ring-[#2563EB]/60 scale-[1.03]' : ''}`}
                >
                  <span className="text-[11px] font-extrabold leading-none">{dayNum}</span>
                  <span
                    className={`text-[9px] font-semibold leading-none mt-1 ${
                      day.isToday
                        ? 'text-blue-100'
                        : isActive
                        ? 'text-[#0369A1]'
                        : 'text-slate-400'
                    }`}
                  >
                    {day.isToday ? 'Today' : isActive ? '✓' : '·'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Day Glass Footnote Strip */}
          {selectedHabitDay && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/75 text-xs">
              <div className="flex items-center gap-2 text-slate-700 font-semibold tabular-nums">
                <span className="text-[#0F172A] font-extrabold">{selectedHabitDay.label}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {selectedHabitDay.streakDay > 0
                    ? `Day ${selectedHabitDay.streakDay} streak`
                    : selectedHabitDay.listenSeconds > 0
                    ? 'Active day'
                    : 'Rest day'}
                </span>
              </div>
              <div className="text-slate-600 font-semibold tabular-nums">
                Total listen time:{' '}
                <span className="text-[#0F172A] font-extrabold">
                  {formatListenDuration(effectiveListenSeconds)}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* DETAILED ANALYTICS — CLEAN FROSTED GLASS BENTO                        */}
      {/* ===================================================================== */}
      <div
        className={`grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch ${revealClass(
          5,
          'translate-y-4'
        )}`}
      >
        {/* Left: Listening Analytics Spline Chart */}
        <div className="lg:col-span-7 rounded-[24px] bg-white border border-slate-200/80 p-4 shadow-[0_10px_28px_rgba(15,23,42,0.05)] flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Listening Analytics</h3>
              <p className="text-[11px] text-slate-500">Minutes &amp; tracks logged</p>
            </div>
            <div className="relative">
              <select
                aria-label="Analytics timeframe"
                value={activityDays}
                onChange={(e) => onChangeActivityDays(Number(e.target.value) as 7 | 14 | 30)}
                className="appearance-none bg-[#F1F5FA] border border-slate-200 text-slate-700 text-[11px] font-bold rounded-xl pl-3 pr-7 py-1.5 cursor-pointer focus:outline-none focus:border-blue-400"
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

        {/* Right: Clean Recent Activity (No Percentage Category) */}
        <div className="lg:col-span-5 rounded-[24px] bg-white border border-slate-200/80 p-4 shadow-[0_10px_28px_rgba(15,23,42,0.05)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <h3 className="text-sm font-extrabold text-slate-900">Recent Activity</h3>
            <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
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
                    <div className="text-[10.5px] text-slate-400 truncate">{item.subtitle}</div>
                  </div>
                </div>
                {item.kind === 'track' && item.trackIdx !== undefined && onPlayTrackIndex ? (
                  <button
                    type="button"
                    onClick={() => onPlayTrackIndex(item.trackIdx!)}
                    className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 tabular-nums"
                  >
                    <Play className="w-2.5 h-2.5 fill-current" />
                    <span>{item.value}</span>
                  </button>
                ) : (
                  <span className="text-[11px] font-extrabold text-blue-600 tabular-nums shrink-0">
                    {item.value}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CLEAN 2-CARD BOTTOM EXPLORE ROW */}
      <div className={`grid grid-cols-1 sm:grid-cols-2 gap-3 ${revealClass(5, 'translate-y-4')}`}>
        <button
          type="button"
          onClick={() => onOpenSection('stats')}
          className="rounded-[20px] bg-white hover:bg-slate-50 border border-slate-200/80 p-3.5 text-left shadow-xs cursor-pointer transition-colors flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-slate-500">Listening Breakdown</div>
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
            <span className="absolute inset-0 flex items-center justify-center text-[11px] font-extrabold text-slate-900 tabular-nums">
              {unlockedAchievementIds.length}
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold text-slate-500">Levels &amp; Badges</div>
            <div className="text-sm font-extrabold text-slate-900 tabular-nums">
              {unlockedAchievementIds.length} / {ACHIEVEMENT_DEFINITIONS.length}
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
        </button>
      </div>
        </div>
      )}
    </div>
  );
}
