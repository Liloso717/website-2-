/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  Briefcase,
  Clock,
  Coins,
  Crown,
  Flame,
  Gem,
  Handshake,
  HelpCircle,
  Medal,
  TrendingUp,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { ListenerProfile, UgcBooking, formatListenDuration } from '../types';
import { computeLevelInfo } from '../services/community';
import {
  MarketplaceProfileStats,
  formatUsd,
  getBookingGrossValueUsd,
} from '../utils/coreMetrics';
import { GlassStarLoader } from './GlassStarLoader';

export type VipLeaderboardSort =
  | 'score'
  | 'xp'
  | 'wins'
  | 'time'
  | 'streak'
  | 'volume'
  | 'highest_deal'
  | 'most_deals'
  | 'creator_collabs'
  | 'brand_collabs';

const MARKETPLACE_SORTS: VipLeaderboardSort[] = [
  'volume',
  'highest_deal',
  'most_deals',
  'creator_collabs',
  'brand_collabs',
];

const EMPTY_MARKETPLACE_STATS: MarketplaceProfileStats = {
  creatorCollabsCount: 0,
  brandCollabsCount: 0,
  totalCollabsCount: 0,
  completedCollabsCount: 0,
  marketplaceVolumeUsd: 0,
  highestDealUsd: 0,
  highestDealTitle: '',
  highestDealPartner: '',
};

interface VipLeaderboardStudioProps {
  profile: ListenerProfile | null;
  sortedLeaderboard: ListenerProfile[];
  leaderboardLoading: boolean;
  sortBy: VipLeaderboardSort;
  userRank: number | null;
  ugcBookings?: UgcBooking[];
  marketplaceStatsByProfile?: Record<string, MarketplaceProfileStats>;
  scoreByProfile?: Record<string, number>;
  onSelectSort: (sort: VipLeaderboardSort) => void;
  onInspectProfile: (profileId: string) => void;
  onOpenMarketplace?: () => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
}

export function VipLeaderboardStudio({
  profile,
  sortedLeaderboard,
  leaderboardLoading,
  sortBy,
  ugcBookings = [],
  marketplaceStatsByProfile = {},
  scoreByProfile = {},
  onSelectSort,
  onInspectProfile,
  onOpenMarketplace,
  onTriggerHaptic,
}: VipLeaderboardStudioProps) {
  const [showTip, setShowTip] = useState(false);

  const isMarketplaceBoard = MARKETPLACE_SORTS.includes(sortBy);
  const topThree = sortedLeaderboard.slice(0, 3);

  const getMpStats = (entry: ListenerProfile): MarketplaceProfileStats =>
    marketplaceStatsByProfile[entry.profileId] || EMPTY_MARKETPLACE_STATS;

  const getProfileScore = (entry: ListenerProfile): number =>
    scoreByProfile[entry.profileId] ?? 0;

  // Compute accurate #1 leader value for every individual category card
  const categoryLeaders = useMemo(() => {
    let topScore = 0;
    let topXp = 0;
    let topWins = 0;
    let topTime = 0;
    let topStreak = 0;
    let topVolume = 0;
    let topDeal = 0;
    let topTotalDeals = 0;
    let topCreatorCollabs = 0;
    let topBrandCollabs = 0;

    for (const entry of sortedLeaderboard) {
      const entryScore = scoreByProfile[entry.profileId] ?? 0;
      if (entryScore > topScore) topScore = entryScore;
      if ((entry.xpScore || 0) > topXp) topXp = entry.xpScore || 0;
      if ((entry.winsCount || 0) > topWins) topWins = entry.winsCount || 0;
      if ((entry.totalListenSeconds || 0) > topTime) topTime = entry.totalListenSeconds || 0;
      if ((entry.streakDays || 1) > topStreak) topStreak = entry.streakDays || 1;

      const mp = marketplaceStatsByProfile[entry.profileId] || EMPTY_MARKETPLACE_STATS;
      const totalDeals = Math.max(mp.totalCollabsCount, mp.completedCollabsCount);
      if (mp.marketplaceVolumeUsd > topVolume) topVolume = mp.marketplaceVolumeUsd;
      if (mp.highestDealUsd > topDeal) topDeal = mp.highestDealUsd;
      if (totalDeals > topTotalDeals) topTotalDeals = totalDeals;
      if (mp.creatorCollabsCount > topCreatorCollabs) topCreatorCollabs = mp.creatorCollabsCount;
      if (mp.brandCollabsCount > topBrandCollabs) topBrandCollabs = mp.brandCollabsCount;
    }

    return {
      topScore,
      topXp,
      topWins,
      topTime,
      topStreak,
      topVolume,
      topDeal,
      topTotalDeals,
      topCreatorCollabs,
      topBrandCollabs,
    };
  }, [sortedLeaderboard, marketplaceStatsByProfile, scoreByProfile]);

  // Platform-wide Talent Marketplace pulse (biggest single deal + total live volume)
  const marketplacePulse = useMemo(() => {
    let totalVolume = 0;
    let creatorDeals = 0;
    let brandDeals = 0;
    let biggestBooking: UgcBooking | null = null;
    let biggestValue = 0;

    for (const b of ugcBookings) {
      const val = getBookingGrossValueUsd(b);
      totalVolume += val;
      if (b.bookingRole === 'brand_to_creator') {
        brandDeals += 1;
      } else {
        creatorDeals += 1;
      }
      if (val > biggestValue) {
        biggestValue = val;
        biggestBooking = b;
      }
    }

    return {
      totalVolume,
      totalDeals: ugcBookings.length,
      creatorDeals,
      brandDeals,
      biggestBooking,
      biggestValue,
    };
  }, [ugcBookings]);

  const getPrimaryDisplay = (entry: ListenerProfile): { value: string; label: string } => {
    const mp = getMpStats(entry);
    if (sortBy === 'score') {
      return { value: `${getProfileScore(entry)}`, label: '/100' };
    }
    if (sortBy === 'volume') {
      return { value: formatUsd(mp.marketplaceVolumeUsd, false), label: 'Volume' };
    }
    if (sortBy === 'highest_deal') {
      return { value: formatUsd(mp.highestDealUsd, false), label: 'Top Deal' };
    }
    if (sortBy === 'most_deals') {
      const totalDeals = Math.max(mp.totalCollabsCount, mp.completedCollabsCount);
      return {
        value: totalDeals.toLocaleString(),
        label: totalDeals === 1 ? 'Deal' : 'Deals',
      };
    }
    if (sortBy === 'creator_collabs') {
      return {
        value: mp.creatorCollabsCount.toLocaleString(),
        label: mp.creatorCollabsCount === 1 ? 'Creator Collab' : 'Creator Collabs',
      };
    }
    if (sortBy === 'brand_collabs') {
      return {
        value: mp.brandCollabsCount.toLocaleString(),
        label: mp.brandCollabsCount === 1 ? 'Brand Deal' : 'Brand Deals',
      };
    }
    if (sortBy === 'wins')
      return { value: (entry.winsCount || 0).toLocaleString(), label: "W's" };
    if (sortBy === 'time')
      return { value: formatListenDuration(entry.totalListenSeconds), label: 'Time' };
    if (sortBy === 'streak') return { value: `${entry.streakDays || 1}d`, label: 'Streak' };
    return { value: (entry.xpScore || 0).toLocaleString(), label: 'Pts' };
  };

  const hasRanked = sortedLeaderboard.length > 0;

  const clubCards = [
    {
      id: 'score' as VipLeaderboardSort,
      title: 'Score',
      sub: '0–100 Rating',
      stat: hasRanked ? `${categoryLeaders.topScore}/100` : '—',
      gradient:
        'linear-gradient(145deg, rgba(139, 92, 246, 0.92) 0%, rgba(109, 40, 217, 0.88) 100%)',
      idleBg: 'rgba(255, 255, 255, 0.68)',
      iconBg: 'linear-gradient(135deg, #A78BFA 0%, #7C3AED 100%)',
      Icon: Award,
    },
    {
      id: 'xp' as VipLeaderboardSort,
      title: 'Points',
      sub: 'Total Pts',
      stat: hasRanked ? `${categoryLeaders.topXp.toLocaleString()} pts` : '—',
      gradient:
        'linear-gradient(145deg, rgba(96, 165, 250, 0.90) 0%, rgba(37, 99, 235, 0.84) 100%)',
      idleBg: 'rgba(255, 255, 255, 0.68)',
      iconBg: 'linear-gradient(135deg, #60A5FA 0%, #2563EB 100%)',
      Icon: Coins,
    },
    {
      id: 'wins' as VipLeaderboardSort,
      title: "W's",
      sub: 'Total Wins',
      stat: hasRanked ? `${categoryLeaders.topWins.toLocaleString()} W` : '—',
      gradient:
        'linear-gradient(145deg, rgba(251, 146, 60, 0.90) 0%, rgba(244, 114, 182, 0.84) 100%)',
      idleBg: 'rgba(255, 255, 255, 0.68)',
      iconBg: 'linear-gradient(135deg, #FB923C 0%, #EC4899 100%)',
      Icon: Trophy,
    },
    {
      id: 'time' as VipLeaderboardSort,
      title: 'Listen Time',
      sub: 'Total Streamed',
      stat: hasRanked ? formatListenDuration(categoryLeaders.topTime) : '—',
      gradient:
        'linear-gradient(145deg, rgba(45, 212, 191, 0.90) 0%, rgba(13, 148, 136, 0.84) 100%)',
      idleBg: 'rgba(255, 255, 255, 0.68)',
      iconBg: 'linear-gradient(135deg, #2DD4BF 0%, #0D9488 100%)',
      Icon: Clock,
    },
    {
      id: 'streak' as VipLeaderboardSort,
      title: 'Streak',
      sub: 'Daily Days',
      stat: hasRanked ? `${categoryLeaders.topStreak}d` : '—',
      gradient:
        'linear-gradient(145deg, rgba(56, 189, 248, 0.90) 0%, rgba(2, 132, 199, 0.84) 100%)',
      idleBg: 'rgba(255, 255, 255, 0.68)',
      iconBg: 'linear-gradient(135deg, #38BDF8 0%, #0284C7 100%)',
      Icon: Flame,
    },
  ];

  const marketplaceCards = [
    {
      id: 'volume' as VipLeaderboardSort,
      title: 'Most Volume',
      sub: 'Total Marketplace $',
      stat: hasRanked ? formatUsd(categoryLeaders.topVolume, false) : '—',
      gradient:
        'linear-gradient(145deg, rgba(16, 185, 129, 0.92) 0%, rgba(5, 150, 105, 0.88) 100%)',
      idleBg: 'rgba(255, 255, 255, 0.72)',
      iconBg: 'linear-gradient(135deg, #34D399 0%, #059669 100%)',
      Icon: TrendingUp,
    },
    {
      id: 'highest_deal' as VipLeaderboardSort,
      title: 'Highest Deal',
      sub: 'Biggest Collab Deal',
      stat: hasRanked ? formatUsd(categoryLeaders.topDeal, false) : '—',
      gradient:
        'linear-gradient(145deg, rgba(245, 158, 11, 0.92) 0%, rgba(217, 119, 6, 0.88) 100%)',
      idleBg: 'rgba(255, 255, 255, 0.72)',
      iconBg: 'linear-gradient(135deg, #FBBF24 0%, #D97706 100%)',
      Icon: Gem,
    },
    {
      id: 'most_deals' as VipLeaderboardSort,
      title: 'Most Deals',
      sub: 'Total Closed & Live',
      stat: hasRanked ? `${categoryLeaders.topTotalDeals}` : '—',
      gradient:
        'linear-gradient(145deg, rgba(244, 63, 94, 0.92) 0%, rgba(225, 29, 72, 0.88) 100%)',
      idleBg: 'rgba(255, 255, 255, 0.72)',
      iconBg: 'linear-gradient(135deg, #FB7185 0%, #E11D48 100%)',
      Icon: Handshake,
    },
    {
      id: 'creator_collabs' as VipLeaderboardSort,
      title: 'Creator Collabs',
      sub: 'Most w/ Creators',
      stat: hasRanked ? `${categoryLeaders.topCreatorCollabs}` : '—',
      gradient:
        'linear-gradient(145deg, rgba(59, 130, 246, 0.92) 0%, rgba(29, 78, 216, 0.88) 100%)',
      idleBg: 'rgba(255, 255, 255, 0.72)',
      iconBg: 'linear-gradient(135deg, #60A5FA 0%, #1D4ED8 100%)',
      Icon: Users,
    },
    {
      id: 'brand_collabs' as VipLeaderboardSort,
      title: 'Brand Collabs',
      sub: 'Most w/ Brands',
      stat: hasRanked ? `${categoryLeaders.topBrandCollabs}` : '—',
      gradient:
        'linear-gradient(145deg, rgba(139, 92, 246, 0.92) 0%, rgba(109, 40, 217, 0.88) 100%)',
      idleBg: 'rgba(255, 255, 255, 0.72)',
      iconBg: 'linear-gradient(135deg, #A78BFA 0%, #6D28D9 100%)',
      Icon: Briefcase,
    },
  ];

  return (
    <div className="space-y-4 text-[#16192C] animate-fadeIn">
      {/* HEADER BAR + BOARD MODE SWITCHER (CLUB STATS vs TALENT MARKETPLACE) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <div className="flex items-center gap-1.5">
            <h2
              className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#141729]"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              VIP Leaderboards
            </h2>
            <div className="relative">
              <button
                type="button"
                aria-label="How leaderboards work"
                onClick={() => setShowTip((prev) => !prev)}
                className={`w-5 h-5 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors ${
                  showTip
                    ? 'bg-slate-900 text-white'
                    : 'bg-white/80 hover:bg-white text-slate-500 border border-white/90 shadow-xs'
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
              {showTip && (
                <div className="absolute left-0 top-full mt-2 w-64 rounded-2xl bg-[#141729] text-white p-3 text-[11px] leading-relaxed shadow-xl border border-white/15 z-40">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-violet-300">Club &amp; Marketplace Boards</span>
                    <button
                      type="button"
                      onClick={() => setShowTip(false)}
                      className="text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  Switch between Club Stats (Score, Points, W&apos;s, Listen Time, Streak) and
                  Talent Marketplace rankings (Most Volume, Highest Deal, Most Deals, Creator
                  Collabs, and Brand Collabs).
                </div>
              )}
            </div>
          </div>
          <p className="text-xs text-slate-500 font-medium tabular-nums">
            {isMarketplaceBoard
              ? `Volume · Highest Deal · Most Deals · Creators · Brands · ${sortedLeaderboard.length} ranked`
              : `Score · Points · W's · Listen Time · Streak · ${sortedLeaderboard.length} ranked`}
          </p>
        </div>

        {/* Clean 2-Board Switcher */}
        <div
          role="tablist"
          aria-label="Leaderboard mode"
          className="inline-flex items-center p-1 rounded-2xl bg-white/75 border border-white/90 shadow-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!isMarketplaceBoard}
            onClick={() => {
              onTriggerHaptic(6);
              if (isMarketplaceBoard) onSelectSort('score');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${
              !isMarketplaceBoard
                ? 'bg-[#141729] text-white shadow-xs'
                : 'text-slate-600 hover:text-[#141729]'
            }`}
          >
            Club Stats
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isMarketplaceBoard}
            onClick={() => {
              onTriggerHaptic(6);
              if (!isMarketplaceBoard) onSelectSort('volume');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
              isMarketplaceBoard
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-[#141729]'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Talent Marketplace</span>
          </button>
        </div>
      </div>

      {/* CATEGORY CARDS: 5 CLUB CARDS OR 4 TALENT MARKETPLACE CARDS */}
      {isMarketplaceBoard ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-2.5">
            {marketplaceCards.map((card, index) => {
              const isActive = sortBy === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    onSelectSort(card.id);
                    onTriggerHaptic(8);
                  }}
                  className={`rounded-[18px] p-3 text-left transition-all cursor-pointer border backdrop-blur-md ${
                    index === 4 ? 'col-span-2 sm:col-span-1' : ''
                  } ${
                    isActive
                      ? 'text-white border-white/60 shadow-[0_12px_28px_rgba(16,185,129,0.22)] -translate-y-0.5'
                      : 'text-[#16192C] border-white/85 hover:bg-white/90 shadow-[0_8px_22px_rgba(30,27,75,0.06)]'
                  }`}
                  style={{
                    background: isActive ? card.gradient : card.idleBg,
                  }}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className="w-7 h-7 rounded-xl flex items-center justify-center text-white shadow-sm shrink-0"
                      style={{
                        background: isActive ? 'rgba(255, 255, 255, 0.24)' : card.iconBg,
                      }}
                    >
                      <card.Icon className="w-3.5 h-3.5" strokeWidth={2.4} />
                    </span>
                    <span
                      className={`text-[10px] font-bold tabular-nums truncate ${
                        isActive ? 'text-white/95' : 'text-slate-500'
                      }`}
                    >
                      #1 {card.stat}
                    </span>
                  </div>
                  <div className="mt-2">
                    <div className="text-xs sm:text-sm font-extrabold leading-tight truncate">
                      {card.title}
                    </div>
                    <div
                      className={`text-[10px] font-semibold mt-0.5 truncate ${
                        isActive ? 'text-white/85' : 'text-slate-500'
                      }`}
                    >
                      {card.sub}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Live Platform Marketplace Record Bar */}
          <div className="rounded-[20px] bg-white/80 backdrop-blur-md border border-white/95 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-[0_8px_22px_rgba(30,27,75,0.05)]">
            {marketplacePulse.biggestBooking ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 min-w-0 text-xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Gem className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span className="font-bold text-slate-500">Top Deal:</span>
                  <span className="font-extrabold text-[#141729] truncate">
                    {marketplacePulse.biggestBooking.campaignTitle}
                  </span>
                  <span className="font-black text-emerald-700 tabular-nums shrink-0">
                    {formatUsd(marketplacePulse.biggestValue, false)}
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                  {formatUsd(marketplacePulse.totalVolume, false)} total ·{' '}
                  {marketplacePulse.creatorDeals} creator · {marketplacePulse.brandDeals} brand
                </span>
              </div>
            ) : (
              <div className="text-xs font-semibold text-slate-600">
                Book a creator or brand campaign to claim #1 in Marketplace Volume &amp; Highest Deal.
              </div>
            )}

            {onOpenMarketplace && (
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(8);
                  onOpenMarketplace();
                }}
                className="px-3 py-1.5 rounded-xl bg-[#141729] hover:bg-slate-800 text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <span>UGC Marketplace</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-2.5">
          {clubCards.map((card, index) => {
            const isActive = sortBy === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => {
                  onSelectSort(card.id);
                  onTriggerHaptic(8);
                }}
                className={`rounded-[18px] p-3 text-left transition-all cursor-pointer border backdrop-blur-md ${
                  index === 4 ? 'col-span-2 sm:col-span-1' : ''
                } ${
                  isActive
                    ? 'text-white border-white/60 shadow-[0_12px_28px_rgba(37,99,235,0.24)] -translate-y-0.5'
                    : 'text-[#16192C] border-white/85 hover:bg-white/90 shadow-[0_8px_22px_rgba(30,27,75,0.06)]'
                }`}
                style={{
                  background: isActive ? card.gradient : card.idleBg,
                }}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className="w-7 h-7 rounded-xl flex items-center justify-center text-white shadow-sm shrink-0"
                    style={{
                      background: isActive ? 'rgba(255, 255, 255, 0.24)' : card.iconBg,
                    }}
                  >
                    <card.Icon className="w-3.5 h-3.5" strokeWidth={2.4} />
                  </span>
                  <span
                    className={`text-[10px] font-bold tabular-nums truncate ${
                      isActive ? 'text-white/90' : 'text-slate-400'
                    }`}
                  >
                    #1 {card.stat}
                  </span>
                </div>
                <div className="mt-2">
                  <div className="text-xs sm:text-sm font-extrabold leading-tight truncate">
                    {card.title}
                  </div>
                  <div
                    className={`text-[10px] font-semibold mt-0.5 truncate ${
                      isActive ? 'text-white/85' : 'text-slate-500'
                    }`}
                  >
                    {card.sub}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* BODY: LOADING / EMPTY / PODIUM + CLEAN ROWS */}
      {leaderboardLoading ? (
        <div className="rounded-[24px] bg-white/70 border border-white/90 p-10 flex items-center justify-center">
          <GlassStarLoader size="md" tone="light" label="Loading standings..." />
        </div>
      ) : sortedLeaderboard.length === 0 ? (
        <div className="rounded-[24px] bg-white/75 border border-white/90 p-8 text-center space-y-2 shadow-sm">
          <Trophy className="w-7 h-7 text-violet-600 mx-auto" />
          <div className="text-sm font-extrabold text-slate-900">Be #1 on the Leaderboard</div>
          <p className="text-xs text-slate-500 max-w-xs mx-auto">
            Create your User Profile and complete collabs or stream to claim the top spot.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {/* TOP 3 FROSTED GLASS PODIUM */}
          {topThree.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {topThree.map((entry, idx) => {
                const rank = idx + 1;
                const primary = getPrimaryDisplay(entry);
                const mp = getMpStats(entry);
                const isSelf = profile?.profileId === entry.profileId;
                const podiumStyle =
                  rank === 1
                    ? isMarketplaceBoard
                      ? 'linear-gradient(145deg, rgba(16, 185, 129, 0.22) 0%, rgba(255, 255, 255, 0.90) 100%)'
                      : 'linear-gradient(145deg, rgba(167, 139, 250, 0.24) 0%, rgba(255, 255, 255, 0.88) 100%)'
                    : rank === 2
                    ? 'linear-gradient(145deg, rgba(96, 165, 250, 0.22) 0%, rgba(255, 255, 255, 0.88) 100%)'
                    : 'linear-gradient(145deg, rgba(253, 186, 116, 0.24) 0%, rgba(255, 255, 255, 0.88) 100%)';

                return (
                  <button
                    key={entry.profileId}
                    type="button"
                    onClick={() => {
                      onInspectProfile(entry.profileId);
                      onTriggerHaptic(6);
                    }}
                    className={`rounded-[22px] p-3.5 text-left border backdrop-blur-md cursor-pointer transition-all hover:-translate-y-0.5 shadow-[0_10px_26px_rgba(30,27,75,0.06)] ${
                      isSelf ? 'border-blue-500 ring-2 ring-blue-400/35' : 'border-white/90'
                    }`}
                    style={{ background: podiumStyle }}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10.5px] font-extrabold inline-flex items-center gap-1 ${
                          rank === 1
                            ? isMarketplaceBoard
                              ? 'bg-emerald-600 text-white'
                              : 'bg-violet-600 text-white'
                            : rank === 2
                            ? 'bg-blue-600 text-white'
                            : 'bg-orange-500 text-white'
                        }`}
                      >
                        {rank === 1 ? (
                          <Crown className="w-3 h-3" />
                        ) : (
                          <Medal className="w-3 h-3" />
                        )}
                        <span>#{rank}</span>
                      </span>
                      <span className="text-sm font-extrabold text-[#16192C] tabular-nums">
                        {primary.value}{' '}
                        <span className="text-[10.5px] font-bold text-slate-500">
                          {primary.label}
                        </span>
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5 min-w-0">
                      {entry.avatarDataUrl ? (
                        <img
                          src={entry.avatarDataUrl}
                          alt={entry.displayName}
                          className="w-10 h-10 rounded-full object-cover border-2 border-white shadow-sm shrink-0"
                        />
                      ) : (
                        <span className="w-10 h-10 rounded-full bg-gradient-to-br from-violet-500 to-blue-500 text-white text-xs font-extrabold flex items-center justify-center border-2 border-white shadow-sm shrink-0 uppercase">
                          {entry.displayName.slice(0, 2)}
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs sm:text-[13px] font-extrabold text-[#16192C] truncate">
                          {entry.displayName}
                        </div>
                        <div className="text-[10.5px] text-slate-500 truncate">
                          {isMarketplaceBoard
                            ? `${entry.handle}${
                                mp.highestDealTitle
                                  ? ` · ${mp.highestDealTitle}`
                                  : entry.primaryTalent
                                  ? ` · ${entry.primaryTalent}`
                                  : ''
                              }`
                            : entry.handle}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* FULL SCANNABLE FROSTED GLASS RANKING LIST */}
          <div className="rounded-[24px] bg-white/75 backdrop-blur-md border border-white/90 shadow-[0_12px_32px_rgba(30,27,75,0.06)] overflow-hidden">
            {/* Clean Column Header */}
            <div className="px-4 py-2.5 border-b border-slate-200/60 flex items-center justify-between text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
              <span>{isMarketplaceBoard ? 'Creator / Brand' : 'Member'}</span>
              {isMarketplaceBoard ? (
                <div className="flex items-center gap-3 sm:gap-4 pr-1">
                  <span className={sortBy === 'volume' ? 'text-emerald-600' : ''}>Volume</span>
                  <span
                    className={sortBy === 'highest_deal' ? 'text-amber-600' : 'hidden sm:inline'}
                  >
                    Top Deal
                  </span>
                  <span
                    className={sortBy === 'most_deals' ? 'text-rose-600' : 'hidden sm:inline'}
                  >
                    Deals
                  </span>
                  <span
                    className={
                      sortBy === 'creator_collabs' ? 'text-blue-600' : 'hidden md:inline'
                    }
                  >
                    Creators
                  </span>
                  <span
                    className={
                      sortBy === 'brand_collabs' ? 'text-violet-600' : 'hidden md:inline'
                    }
                  >
                    Brands
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-3 sm:gap-4 pr-1">
                  <span className={sortBy === 'score' ? 'text-violet-600' : ''}>Score</span>
                  <span className={sortBy === 'xp' ? 'text-blue-600' : 'hidden sm:inline'}>
                    Points
                  </span>
                  <span className={`hidden sm:inline ${sortBy === 'wins' ? 'text-orange-600' : ''}`}>
                    W&apos;s
                  </span>
                  <span className={sortBy === 'time' ? 'text-teal-600' : 'hidden md:inline'}>
                    Time
                  </span>
                  <span className={sortBy === 'streak' ? 'text-sky-600' : 'hidden md:inline'}>
                    Streak
                  </span>
                </div>
              )}
            </div>

            <div className="divide-y divide-slate-200/50">
              {sortedLeaderboard.map((entry, idx) => {
                const rank = idx + 1;
                const isSelf = profile?.profileId === entry.profileId;
                const lvl = computeLevelInfo(entry.xpScore).level;
                const mp = getMpStats(entry);

                return (
                  <button
                    key={entry.profileId}
                    type="button"
                    onClick={() => {
                      onInspectProfile(entry.profileId);
                      onTriggerHaptic(6);
                    }}
                    className={`w-full px-3.5 sm:px-4 py-2.5 flex items-center justify-between gap-2.5 text-left cursor-pointer transition-colors ${
                      isSelf ? 'bg-violet-50/90 hover:bg-violet-100/75' : 'hover:bg-white/85'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span
                        className={`w-6 text-center text-xs font-extrabold tabular-nums shrink-0 ${
                          rank === 1
                            ? isMarketplaceBoard
                              ? 'text-emerald-600'
                              : 'text-violet-600'
                            : rank === 2
                            ? 'text-blue-600'
                            : rank === 3
                            ? 'text-orange-500'
                            : 'text-slate-400'
                        }`}
                      >
                        {rank}
                      </span>

                      {entry.avatarDataUrl ? (
                        <img
                          src={entry.avatarDataUrl}
                          alt={entry.displayName}
                          className="w-8 h-8 rounded-full object-cover border border-white shadow-xs shrink-0"
                        />
                      ) : (
                        <span className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-violet-500 text-white text-[10.5px] font-extrabold flex items-center justify-center shrink-0 uppercase">
                          {entry.displayName.slice(0, 2)}
                        </span>
                      )}

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs sm:text-[13px] font-bold text-[#16192C] truncate">
                            {entry.displayName}
                          </span>
                          {isSelf && (
                            <span className="px-1.5 py-0.5 rounded-full bg-violet-600 text-white text-[9px] font-extrabold">
                              YOU
                            </span>
                          )}
                        </div>
                        <div className="text-[10.5px] text-slate-400 truncate">
                          {isMarketplaceBoard
                            ? `${entry.handle}${
                                entry.primaryTalent ? ` · ${entry.primaryTalent}` : ''
                              }${
                                mp.totalCollabsCount > 0
                                  ? ` · ${mp.totalCollabsCount} ${
                                      mp.totalCollabsCount === 1 ? 'collab' : 'collabs'
                                    }`
                                  : ''
                              }`
                            : `${entry.handle} · Lvl ${lvl}${
                                mp.marketplaceVolumeUsd > 0
                                  ? ` · ${formatUsd(mp.marketplaceVolumeUsd, false)} vol`
                                  : ''
                              }`}
                        </div>
                      </div>
                    </div>

                    {isMarketplaceBoard ? (
                      <div className="flex items-center gap-1.5 sm:gap-2.5 text-xs font-extrabold tabular-nums shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-full ${
                            sortBy === 'volume'
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'text-slate-700'
                          }`}
                        >
                          {formatUsd(mp.marketplaceVolumeUsd, false)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full ${
                            sortBy === 'highest_deal'
                              ? 'bg-amber-500 text-white shadow-xs'
                              : 'hidden sm:inline text-slate-600'
                          }`}
                        >
                          {formatUsd(mp.highestDealUsd, false)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full ${
                            sortBy === 'most_deals'
                              ? 'bg-rose-600 text-white shadow-xs'
                              : 'hidden sm:inline text-slate-700'
                          }`}
                        >
                          {Math.max(mp.totalCollabsCount, mp.completedCollabsCount)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full ${
                            sortBy === 'creator_collabs'
                              ? 'bg-blue-600 text-white shadow-xs'
                              : 'hidden md:inline text-slate-700'
                          }`}
                        >
                          {mp.creatorCollabsCount}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full ${
                            sortBy === 'brand_collabs'
                              ? 'bg-violet-600 text-white shadow-xs'
                              : 'hidden md:inline text-slate-700'
                          }`}
                        >
                          {mp.brandCollabsCount}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 sm:gap-2.5 text-xs font-extrabold tabular-nums shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-full ${
                            sortBy === 'score'
                              ? 'bg-violet-600 text-white shadow-xs'
                              : 'text-slate-700'
                          }`}
                        >
                          {getProfileScore(entry)}/100
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full ${
                            sortBy === 'xp'
                              ? 'bg-blue-600 text-white shadow-xs'
                              : 'hidden sm:inline text-slate-700'
                          }`}
                        >
                          {(entry.xpScore || 0).toLocaleString()}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full ${
                            sortBy === 'wins'
                              ? 'bg-orange-500 text-white shadow-xs'
                              : 'hidden sm:inline text-slate-700'
                          }`}
                        >
                          {(entry.winsCount || 0).toLocaleString()}W
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full ${
                            sortBy === 'time'
                              ? 'bg-teal-600 text-white shadow-xs'
                              : 'hidden md:inline text-slate-600'
                          }`}
                        >
                          {formatListenDuration(entry.totalListenSeconds)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full ${
                            sortBy === 'streak'
                              ? 'bg-sky-600 text-white shadow-xs'
                              : 'hidden md:inline text-slate-600'
                          }`}
                        >
                          {entry.streakDays || 1}d
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
