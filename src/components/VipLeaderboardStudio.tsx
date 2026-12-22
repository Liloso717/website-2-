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
import { CareerTop100 } from './CareerTop100';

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
  onPlayCareer?: () => void;
  onCreateProfile?: () => void;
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
  onPlayCareer,
  onCreateProfile,
  onTriggerHaptic,
}: VipLeaderboardStudioProps) {
  const [showTip, setShowTip] = useState(false);
  const [showTop100, setShowTop100] = useState(false);

  const isMarketplaceBoard = !showTop100 && MARKETPLACE_SORTS.includes(sortBy);
  const isClubStatsBoard = !showTop100 && !isMarketplaceBoard;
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
      activeBg: 'bg-[#FFD23F] text-[#1B1815]',
      iconBg: 'bg-[#FFD23F] text-[#1B1815]',
      Icon: Award,
    },
    {
      id: 'xp' as VipLeaderboardSort,
      title: 'Points',
      sub: 'Total Pts',
      stat: hasRanked ? `${categoryLeaders.topXp.toLocaleString()} pts` : '—',
      activeBg: 'bg-[#5EA2FF] text-[#14171F]',
      iconBg: 'bg-[#5EA2FF] text-[#14171F]',
      Icon: Coins,
    },
    {
      id: 'wins' as VipLeaderboardSort,
      title: "W's",
      sub: 'Total Wins',
      stat: hasRanked ? `${categoryLeaders.topWins.toLocaleString()} W` : '—',
      activeBg: 'bg-[#34C786] text-[#151916]',
      iconBg: 'bg-[#34C786] text-[#151916]',
      Icon: Trophy,
    },
    {
      id: 'time' as VipLeaderboardSort,
      title: 'Listen Time',
      sub: 'Total Streamed',
      stat: hasRanked ? formatListenDuration(categoryLeaders.topTime) : '—',
      activeBg: 'bg-[#FFD23F] text-[#1B1815]',
      iconBg: 'bg-[#FFD23F] text-[#1B1815]',
      Icon: Clock,
    },
    {
      id: 'streak' as VipLeaderboardSort,
      title: 'Streak',
      sub: 'Daily Days',
      stat: hasRanked ? `${categoryLeaders.topStreak}d` : '—',
      activeBg: 'bg-[#5EA2FF] text-[#14171F]',
      iconBg: 'bg-[#5EA2FF] text-[#14171F]',
      Icon: Flame,
    },
  ];

  const marketplaceCards = [
    {
      id: 'volume' as VipLeaderboardSort,
      title: 'Most Volume',
      sub: 'Total Marketplace $',
      stat: hasRanked ? formatUsd(categoryLeaders.topVolume, false) : '—',
      activeBg: 'bg-[#34C786] text-[#151916]',
      iconBg: 'bg-[#34C786] text-[#151916]',
      Icon: TrendingUp,
    },
    {
      id: 'highest_deal' as VipLeaderboardSort,
      title: 'Highest Deal',
      sub: 'Biggest Collab Deal',
      stat: hasRanked ? formatUsd(categoryLeaders.topDeal, false) : '—',
      activeBg: 'bg-[#FFD23F] text-[#1B1815]',
      iconBg: 'bg-[#FFD23F] text-[#1B1815]',
      Icon: Gem,
    },
    {
      id: 'most_deals' as VipLeaderboardSort,
      title: 'Most Deals',
      sub: 'Total Closed & Live',
      stat: hasRanked ? `${categoryLeaders.topTotalDeals}` : '—',
      activeBg: 'bg-[#5EA2FF] text-[#14171F]',
      iconBg: 'bg-[#5EA2FF] text-[#14171F]',
      Icon: Handshake,
    },
    {
      id: 'creator_collabs' as VipLeaderboardSort,
      title: 'Creator Collabs',
      sub: 'Most w/ Creators',
      stat: hasRanked ? `${categoryLeaders.topCreatorCollabs}` : '—',
      activeBg: 'bg-[#34C786] text-[#151916]',
      iconBg: 'bg-[#34C786] text-[#151916]',
      Icon: Users,
    },
    {
      id: 'brand_collabs' as VipLeaderboardSort,
      title: 'Brand Collabs',
      sub: 'Most w/ Brands',
      stat: hasRanked ? `${categoryLeaders.topBrandCollabs}` : '—',
      activeBg: 'bg-[#FFD23F] text-[#1B1815]',
      iconBg: 'bg-[#FFD23F] text-[#1B1815]',
      Icon: Briefcase,
    },
  ];

  return (
    <div className="space-y-4 text-[#1B1815] animate-fadeIn">
      {/* HEADER BAR + BOARD MODE SWITCHER (CLUB STATS vs TALENT MARKETPLACE) */}
      <div className="rounded-[20px] bg-[#FAF3E1] border-2 border-[#1E1B18]/25 shadow-[3px_3px_0_rgba(30,27,24,0.12)] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2
              className="text-xl sm:text-2xl font-black tracking-tight text-[#1B1815]"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              VIP Leaderboards
            </h2>
            <div className="relative">
              <button
                type="button"
                aria-label="How leaderboards work"
                onClick={() => setShowTip((prev) => !prev)}
                className={`w-6 h-6 rounded-lg inline-flex items-center justify-center cursor-pointer transition-colors border-2 ${
                  showTip
                    ? 'bg-[#1E1B18] text-[#FAF3E1] border-[#1E1B18]'
                    : 'bg-[#FFFDF7] hover:bg-[#FFD23F] text-[#1B1815] border-[#1E1B18]/30 hover:border-[#1E1B18]'
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
              {showTip && (
                <div className="absolute left-0 top-full mt-2 w-64 rounded-2xl bg-[#1E1B18] text-[#FAF3E1] p-3 text-[13px] leading-relaxed shadow-[4px_4px_0_rgba(30,27,24,0.25)] border-2 border-[#1E1B18] z-40">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-black text-[#FFD23F]">Club &amp; Marketplace Boards</span>
                    <button
                      type="button"
                      onClick={() => setShowTip(false)}
                      className="text-[#FAF3E1]/70 hover:text-[#FAF3E1] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  Switch between Club Stats (Score, Points, W&apos;s, Listen Time, Streak) and
                  Talent Marketplace rankings (Most Volume, Highest Deal, Most Deals, Creator
                  Collabs, and Brand Collabs).
                </div>
              )}
            </div>
          </div>
          <p className="text-xs text-[#5C5346] font-semibold tabular-nums mt-0.5">
            {showTop100
              ? 'Top 100 Dress-Up Fame · Ranked live by career followers'
              : isMarketplaceBoard
              ? `Volume · Highest Deal · Most Deals · Creators · Brands · ${sortedLeaderboard.length} ranked`
              : `Score · Points · W's · Listen Time · Streak · ${sortedLeaderboard.length} ranked`}
          </p>
        </div>

        {/* Clean 3-Board Switcher: Club Stats · Talent Marketplace · Top 100 */}
        <div
          role="tablist"
          aria-label="Leaderboard mode"
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/25 shadow-[2px_2px_0_rgba(30,27,24,0.08)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={isClubStatsBoard}
            onClick={() => {
              onTriggerHaptic(6);
              setShowTop100(false);
              if (MARKETPLACE_SORTS.includes(sortBy)) onSelectSort('score');
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer whitespace-nowrap border-2 ${
              isClubStatsBoard
                ? 'bg-[#FFD23F] text-[#1B1815] border-[#1E1B18] shadow-[1px_2px_0_#1E1B18]'
                : 'border-transparent text-[#5C5346] hover:text-[#1B1815]'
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
              setShowTop100(false);
              if (!MARKETPLACE_SORTS.includes(sortBy)) onSelectSort('volume');
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 border-2 ${
              isMarketplaceBoard
                ? 'bg-[#34C786] text-[#151916] border-[#1E1B18] shadow-[1px_2px_0_#1E1B18]'
                : 'border-transparent text-[#5C5346] hover:text-[#1B1815]'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Talent Marketplace</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={showTop100}
            onClick={() => {
              onTriggerHaptic(6);
              setShowTop100(true);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 border-2 ${
              showTop100
                ? 'bg-[#5EA2FF] text-[#14171F] border-[#1E1B18] shadow-[1px_2px_0_#1E1B18]'
                : 'border-transparent text-[#5C5346] hover:text-[#1B1815]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Top 100</span>
          </button>
        </div>
      </div>

      {/* DRESS-UP FAME TOP 100 BOARD */}
      {showTop100 ? (
        <div className="rounded-[20px] bg-[#FAF3E1] border-2 border-[#1E1B18]/25 shadow-[3px_3px_0_rgba(30,27,24,0.12)] p-3.5 sm:p-4">
          <CareerTop100
            hasProfile={Boolean(profile?.handle)}
            onPlay={onPlayCareer}
            onCreateProfile={onCreateProfile}
          />
        </div>
      ) : (
        <>
      {/* CATEGORY CARDS: 5 CLUB CARDS OR 5 TALENT MARKETPLACE CARDS */}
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
                  className={`rounded-2xl p-3 text-left transition-all cursor-pointer border-2 ${
                    index === 4 ? 'col-span-2 sm:col-span-1' : ''
                  } ${
                    isActive
                      ? `${card.activeBg} border-[#1E1B18] shadow-[2px_3px_0_#1E1B18] -translate-y-0.5`
                      : 'bg-[#FFFDF7] text-[#1B1815] border-[#1E1B18]/20 hover:border-[#1E1B18] shadow-[2px_2px_0_rgba(30,27,24,0.08)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center border border-[#1E1B18] shrink-0 ${
                        isActive ? 'bg-[#FFFDF7] text-[#1B1815]' : card.iconBg
                      }`}
                    >
                      <card.Icon className="w-3.5 h-3.5" strokeWidth={2.4} />
                    </span>
                    <span
                      className={`text-[12px] font-extrabold tabular-nums truncate ${
                        isActive ? 'text-[#1B1815]' : 'text-[#5C5346]'
                      }`}
                    >
                      #1 {card.stat}
                    </span>
                  </div>
                  <div className="mt-2">
                    <div className="text-xs sm:text-sm font-black leading-tight truncate text-[#1B1815]">
                      {card.title}
                    </div>
                    <div
                      className={`text-[11px] font-bold mt-0.5 truncate ${
                        isActive ? 'text-[#1B1815]/80' : 'text-[#5C5346]'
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
          <div className="rounded-2xl bg-[#FAF3E1] border-2 border-[#1E1B18]/25 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-[2px_3px_0_rgba(30,27,24,0.1)]">
            {marketplacePulse.biggestBooking ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 min-w-0 text-xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="w-5 h-5 rounded-md bg-[#FFD23F] border border-[#1E1B18] flex items-center justify-center shrink-0">
                    <Gem className="w-3 h-3 text-[#1B1815]" />
                  </span>
                  <span className="font-bold text-[#5C5346]">Top Deal:</span>
                  <span className="font-black text-[#1B1815] truncate">
                    {marketplacePulse.biggestBooking.campaignTitle}
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md bg-[#34C786] text-[#151916] border border-[#1E1B18] font-black tabular-nums shrink-0">
                    {formatUsd(marketplacePulse.biggestValue, false)}
                  </span>
                </div>
                <span className="text-xs font-bold text-[#5C5346] tabular-nums">
                  {formatUsd(marketplacePulse.totalVolume, false)} total ·{' '}
                  {marketplacePulse.creatorDeals} creator · {marketplacePulse.brandDeals} brand
                </span>
              </div>
            ) : (
              <div className="text-xs font-bold text-[#5C5346]">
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
                className="px-3 py-1.5 rounded-xl bg-[#5EA2FF] hover:bg-[#4A92F5] text-[#14171F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-black inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap transition-transform active:translate-y-0.5"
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
                className={`rounded-2xl p-3 text-left transition-all cursor-pointer border-2 ${
                  index === 4 ? 'col-span-2 sm:col-span-1' : ''
                } ${
                  isActive
                    ? `${card.activeBg} border-[#1E1B18] shadow-[2px_3px_0_#1E1B18] -translate-y-0.5`
                    : 'bg-[#FFFDF7] text-[#1B1815] border-[#1E1B18]/20 hover:border-[#1E1B18] shadow-[2px_2px_0_rgba(30,27,24,0.08)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center border border-[#1E1B18] shrink-0 ${
                      isActive ? 'bg-[#FFFDF7] text-[#1B1815]' : card.iconBg
                    }`}
                  >
                    <card.Icon className="w-3.5 h-3.5" strokeWidth={2.4} />
                  </span>
                  <span
                    className={`text-[12px] font-extrabold tabular-nums truncate ${
                      isActive ? 'text-[#1B1815]' : 'text-[#5C5346]'
                    }`}
                  >
                    #1 {card.stat}
                  </span>
                </div>
                <div className="mt-2">
                  <div className="text-xs sm:text-sm font-black leading-tight truncate text-[#1B1815]">
                    {card.title}
                  </div>
                  <div
                    className={`text-[11px] font-bold mt-0.5 truncate ${
                      isActive ? 'text-[#1B1815]/80' : 'text-[#5C5346]'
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
        <div className="rounded-[20px] bg-[#FAF3E1] border-2 border-[#1E1B18]/25 shadow-[3px_3px_0_rgba(30,27,24,0.12)] p-10 flex items-center justify-center">
          <GlassStarLoader size="md" tone="light" label="Loading standings..." />
        </div>
      ) : sortedLeaderboard.length === 0 ? (
        <div className="rounded-[20px] bg-[#FAF3E1] border-2 border-[#1E1B18]/25 p-8 text-center space-y-2.5 shadow-[3px_3px_0_rgba(30,27,24,0.12)]">
          <span className="w-11 h-11 rounded-xl bg-[#FFD23F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] inline-flex items-center justify-center mx-auto">
            <Trophy className="w-5 h-5 text-[#1B1815]" />
          </span>
          <div className="text-sm font-black text-[#1B1815]">Be #1 on the Leaderboard</div>
          <p className="text-xs font-medium text-[#5C5346] max-w-xs mx-auto">
            Create your User Profile and complete collabs or stream to claim the top spot.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {/* TOP 3 PODIUM */}
          {topThree.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {topThree.map((entry, idx) => {
                const rank = idx + 1;
                const primary = getPrimaryDisplay(entry);
                const mp = getMpStats(entry);
                const isSelf = profile?.profileId === entry.profileId;

                return (
                  <button
                    key={entry.profileId}
                    type="button"
                    onClick={() => {
                      onInspectProfile(entry.profileId);
                      onTriggerHaptic(6);
                    }}
                    className={`rounded-[20px] p-3.5 text-left border-2 cursor-pointer transition-all hover:-translate-y-0.5 ${
                      rank === 1
                        ? 'bg-[#FFF8DF] border-[#1E1B18] shadow-[3px_3px_0_#1E1B18]'
                        : 'bg-[#FFFDF7] border-[#1E1B18]/25 hover:border-[#1E1B18] shadow-[3px_3px_0_rgba(30,27,24,0.12)]'
                    } ${isSelf ? 'ring-2 ring-[#5EA2FF] ring-offset-1 ring-offset-[#FAF3E1]' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[12px] font-black inline-flex items-center gap-1 border border-[#1E1B18] shadow-[1px_1px_0_#1E1B18] ${
                          rank === 1
                            ? 'bg-[#FFD23F] text-[#1B1815]'
                            : rank === 2
                            ? 'bg-[#5EA2FF] text-[#14171F]'
                            : 'bg-[#34C786] text-[#151916]'
                        }`}
                      >
                        {rank === 1 ? (
                          <Crown className="w-3 h-3" />
                        ) : (
                          <Medal className="w-3 h-3" />
                        )}
                        <span>#{rank}</span>
                      </span>
                      <span className="text-sm font-black text-[#1B1815] tabular-nums">
                        {primary.value}{' '}
                        <span className="text-[12px] font-bold text-[#5C5346]">
                          {primary.label}
                        </span>
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5 min-w-0">
                      {entry.avatarDataUrl ? (
                        <img
                          src={entry.avatarDataUrl}
                          alt={entry.displayName}
                          loading="lazy"
                          decoding="async"
                          className="w-10 h-10 rounded-full object-cover border-2 border-[#1E1B18] shrink-0"
                        />
                      ) : (
                        <span className="w-10 h-10 rounded-full bg-[#1E1B18] text-[#FAF3E1] text-xs font-black flex items-center justify-center border-2 border-[#1E1B18] shrink-0 uppercase">
                          {entry.displayName.slice(0, 2)}
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs sm:text-[13px] font-black text-[#1B1815] truncate">
                          {entry.displayName}
                        </div>
                        <div className="text-[12px] font-semibold text-[#5C5346] truncate">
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

          {/* FULL SCANNABLE RANKING LIST */}
          <div className="rounded-[20px] bg-[#FAF3E1] border-2 border-[#1E1B18]/25 shadow-[3px_3px_0_rgba(30,27,24,0.12)] overflow-hidden">
            {/* Clean Column Header */}
            <div className="px-4 py-2.5 bg-[#F2E6CA]/85 border-b-2 border-[#1E1B18]/15 flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-[#5C5346]">
              <span>{isMarketplaceBoard ? 'Creator / Brand' : 'Member'}</span>
              {isMarketplaceBoard ? (
                <div className="flex items-center gap-3 sm:gap-4 pr-1">
                  <span
                    className={
                      sortBy === 'volume'
                        ? 'text-[#1B1815] underline decoration-2 underline-offset-4'
                        : ''
                    }
                  >
                    Volume
                  </span>
                  <span
                    className={
                      sortBy === 'highest_deal'
                        ? 'text-[#1B1815] underline decoration-2 underline-offset-4'
                        : 'hidden sm:inline'
                    }
                  >
                    Top Deal
                  </span>
                  <span
                    className={
                      sortBy === 'most_deals'
                        ? 'text-[#1B1815] underline decoration-2 underline-offset-4'
                        : 'hidden sm:inline'
                    }
                  >
                    Deals
                  </span>
                  <span
                    className={
                      sortBy === 'creator_collabs'
                        ? 'text-[#1B1815] underline decoration-2 underline-offset-4'
                        : 'hidden md:inline'
                    }
                  >
                    Creators
                  </span>
                  <span
                    className={
                      sortBy === 'brand_collabs'
                        ? 'text-[#1B1815] underline decoration-2 underline-offset-4'
                        : 'hidden md:inline'
                    }
                  >
                    Brands
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-3 sm:gap-4 pr-1">
                  <span
                    className={
                      sortBy === 'score'
                        ? 'text-[#1B1815] underline decoration-2 underline-offset-4'
                        : ''
                    }
                  >
                    Score
                  </span>
                  <span
                    className={
                      sortBy === 'xp'
                        ? 'text-[#1B1815] underline decoration-2 underline-offset-4'
                        : 'hidden sm:inline'
                    }
                  >
                    Points
                  </span>
                  <span
                    className={`hidden sm:inline ${
                      sortBy === 'wins'
                        ? 'text-[#1B1815] underline decoration-2 underline-offset-4'
                        : ''
                    }`}
                  >
                    W&apos;s
                  </span>
                  <span
                    className={
                      sortBy === 'time'
                        ? 'text-[#1B1815] underline decoration-2 underline-offset-4'
                        : 'hidden md:inline'
                    }
                  >
                    Time
                  </span>
                  <span
                    className={
                      sortBy === 'streak'
                        ? 'text-[#1B1815] underline decoration-2 underline-offset-4'
                        : 'hidden md:inline'
                    }
                  >
                    Streak
                  </span>
                </div>
              )}
            </div>

            <div className="divide-y divide-[#1E1B18]/12 bg-[#FFFDF7]">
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
                      isSelf
                        ? 'bg-[#FFD23F]/22 hover:bg-[#FFD23F]/32'
                        : 'hover:bg-[#FAF3E1]/75'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span
                        className={`w-6 h-6 rounded-md text-center text-xs font-black tabular-nums shrink-0 inline-flex items-center justify-center ${
                          rank === 1
                            ? 'bg-[#FFD23F] text-[#1B1815] border border-[#1E1B18]'
                            : rank === 2
                            ? 'bg-[#5EA2FF] text-[#14171F] border border-[#1E1B18]'
                            : rank === 3
                            ? 'bg-[#34C786] text-[#151916] border border-[#1E1B18]'
                            : 'text-[#5C5346]'
                        }`}
                      >
                        {rank}
                      </span>

                      {entry.avatarDataUrl ? (
                        <img
                          src={entry.avatarDataUrl}
                          alt={entry.displayName}
                          className="w-8 h-8 rounded-full object-cover border-2 border-[#1E1B18]/80 shrink-0"
                        />
                      ) : (
                        <span className="w-8 h-8 rounded-full bg-[#1E1B18] text-[#FAF3E1] text-[12px] font-black flex items-center justify-center shrink-0 uppercase">
                          {entry.displayName.slice(0, 2)}
                        </span>
                      )}

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs sm:text-[13px] font-black text-[#1B1815] truncate">
                            {entry.displayName}
                          </span>
                          {isSelf && (
                            <span className="px-1.5 py-0.5 rounded-md bg-[#FFD23F] text-[#1B1815] border border-[#1E1B18] text-[10px] font-black">
                              YOU
                            </span>
                          )}
                        </div>
                        <div className="text-[12px] font-medium text-[#5C5346] truncate">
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
                          className={`px-2 py-0.5 rounded-lg ${
                            sortBy === 'volume'
                              ? 'bg-[#34C786] text-[#151916] border border-[#1E1B18] shadow-[1px_1px_0_#1E1B18] font-black'
                              : 'text-[#5C5346]'
                          }`}
                        >
                          {formatUsd(mp.marketplaceVolumeUsd, false)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-lg ${
                            sortBy === 'highest_deal'
                              ? 'bg-[#FFD23F] text-[#1B1815] border border-[#1E1B18] shadow-[1px_1px_0_#1E1B18] font-black'
                              : 'hidden sm:inline text-[#5C5346]'
                          }`}
                        >
                          {formatUsd(mp.highestDealUsd, false)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-lg ${
                            sortBy === 'most_deals'
                              ? 'bg-[#5EA2FF] text-[#14171F] border border-[#1E1B18] shadow-[1px_1px_0_#1E1B18] font-black'
                              : 'hidden sm:inline text-[#5C5346]'
                          }`}
                        >
                          {Math.max(mp.totalCollabsCount, mp.completedCollabsCount)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-lg ${
                            sortBy === 'creator_collabs'
                              ? 'bg-[#34C786] text-[#151916] border border-[#1E1B18] shadow-[1px_1px_0_#1E1B18] font-black'
                              : 'hidden md:inline text-[#5C5346]'
                          }`}
                        >
                          {mp.creatorCollabsCount}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-lg ${
                            sortBy === 'brand_collabs'
                              ? 'bg-[#FFD23F] text-[#1B1815] border border-[#1E1B18] shadow-[1px_1px_0_#1E1B18] font-black'
                              : 'hidden md:inline text-[#5C5346]'
                          }`}
                        >
                          {mp.brandCollabsCount}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 sm:gap-2.5 text-xs font-extrabold tabular-nums shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-lg ${
                            sortBy === 'score'
                              ? 'bg-[#FFD23F] text-[#1B1815] border border-[#1E1B18] shadow-[1px_1px_0_#1E1B18] font-black'
                              : 'text-[#5C5346]'
                          }`}
                        >
                          {getProfileScore(entry)}/100
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-lg ${
                            sortBy === 'xp'
                              ? 'bg-[#5EA2FF] text-[#14171F] border border-[#1E1B18] shadow-[1px_1px_0_#1E1B18] font-black'
                              : 'hidden sm:inline text-[#5C5346]'
                          }`}
                        >
                          {(entry.xpScore || 0).toLocaleString()}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-lg ${
                            sortBy === 'wins'
                              ? 'bg-[#34C786] text-[#151916] border border-[#1E1B18] shadow-[1px_1px_0_#1E1B18] font-black'
                              : 'hidden sm:inline text-[#5C5346]'
                          }`}
                        >
                          {(entry.winsCount || 0).toLocaleString()}W
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-lg ${
                            sortBy === 'time'
                              ? 'bg-[#FFD23F] text-[#1B1815] border border-[#1E1B18] shadow-[1px_1px_0_#1E1B18] font-black'
                              : 'hidden md:inline text-[#5C5346]'
                          }`}
                        >
                          {formatListenDuration(entry.totalListenSeconds)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-lg ${
                            sortBy === 'streak'
                              ? 'bg-[#5EA2FF] text-[#14171F] border border-[#1E1B18] shadow-[1px_1px_0_#1E1B18] font-black'
                              : 'hidden md:inline text-[#5C5346]'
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
        </>
      )}
    </div>
  );
}
