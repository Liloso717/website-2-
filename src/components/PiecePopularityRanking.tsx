/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Award,
  BookmarkPlus,
  Calendar,
  Check,
  Copy,
  Crown,
  Flame,
  Search,
  Share2,
  Shirt,
  Sparkles,
  Star,
  ThumbsUp,
  X,
} from 'lucide-react';
import { WARDROBE_ITEMS } from '../dressup/data/wardrobe';
import type { WardrobeItem } from '../dressup/types/wardrobe';
import { ItemArtwork } from '../dressup/components/ItemArtwork';
import { TopFitsPodium, type TopFitSelection } from './TopFitsPodium';
import type {
  RunwayReportCard,
  WardrobeGpaSummary,
} from '../dressup/utils/runwayReportCard';
import {
  DAILY_FITCHECK_EVENT,
  computeDailyFitcheckStats,
  loadLocalDailyFitcheckLog,
  recordDailyFitcheckGrade,
  type DailyFitcheckLog,
} from '../dressup/utils/dailyFitcheck';
import { soundEngine } from '../dressup/utils/sound';
import {
  FEATURED_PIECE_TIEBREAK_ORDER,
  loadLocalVotedPieceIds,
  saveLocalVotedPieceIds,
  subscribePieceRankings,
  togglePieceVote,
  type PieceVoteTotalsMap,
} from '../utils/pieceRankings';

type RankCategoryFilter =
  | 'all'
  | 'tops'
  | 'bottoms'
  | 'headwear'
  | 'shades'
  | 'bling'
  | 'shoes'
  | 'props';

const RANK_CATEGORY_TABS: readonly {
  id: RankCategoryFilter;
  label: string;
  activeBg: string;
}[] = [
  { id: 'all', label: 'All Pieces', activeBg: 'bg-[#FFD23F] text-[#1B1815]' },
  { id: 'tops', label: 'Tops', activeBg: 'bg-[#5EA2FF] text-[#14171F]' },
  { id: 'bottoms', label: 'Bottoms', activeBg: 'bg-[#34C786] text-[#151916]' },
  { id: 'headwear', label: 'Hats', activeBg: 'bg-[#FFD23F] text-[#1B1815]' },
  { id: 'shades', label: 'Shades', activeBg: 'bg-[#5EA2FF] text-[#14171F]' },
  { id: 'bling', label: 'Bling', activeBg: 'bg-[#34C786] text-[#151916]' },
  { id: 'shoes', label: 'Shoes', activeBg: 'bg-[#FFD23F] text-[#1B1815]' },
  { id: 'props', label: 'Props', activeBg: 'bg-[#5EA2FF] text-[#14171F]' },
];

const CATEGORY_DISPLAY_LABEL: Record<string, string> = {
  tops: 'Top',
  bottoms: 'Bottoms',
  headwear: 'Hat',
  shades: 'Shades',
  bling: 'Bling',
  socks: 'Socks',
  shoes: 'Shoes',
  props: 'Prop',
};

const FEATURED_INDEX_MAP = new Map<string, number>(
  FEATURED_PIECE_TIEBREAK_ORDER.map((id, idx) => [id, idx])
);

const RANKABLE_ITEMS: WardrobeItem[] = WARDROBE_ITEMS.filter(
  (item) =>
    item.category === 'tops' ||
    item.category === 'bottoms' ||
    item.category === 'headwear' ||
    item.category === 'shades' ||
    item.category === 'bling' ||
    item.category === 'socks' ||
    item.category === 'shoes' ||
    item.category === 'props'
);

interface CrownBadgeProps {
  rank: 1 | 2 | 3;
}

/**
 * Crisp vector podium crown matching the #1 Gold / #2 Silver / #3 Bronze ranking motif.
 */
const PodiumCrownSvg: React.FC<CrownBadgeProps> = ({ rank }) => {
  const palette =
    rank === 1
      ? {
          body: '#D8B72A',
          highlight: '#F3D85A',
          stroke: '#B69315',
          base: '#C4A11B',
        }
      : rank === 2
      ? {
          body: '#A5ABA8',
          highlight: '#C6CCC9',
          stroke: '#828885',
          base: '#8F9592',
        }
      : {
          body: '#C67D52',
          highlight: '#DF9B70',
          stroke: '#9B5833',
          base: '#AD653B',
        };

  return (
    <svg
      viewBox="0 0 112 76"
      className={rank === 1 ? 'w-16 h-11 sm:w-20 sm:h-14' : 'w-14 h-10 sm:w-16 sm:h-11'}
      aria-label={`Rank ${rank} crown`}
    >
      {/* Crown body */}
      <path
        d="M18 58 L10 22 L34 38 L56 12 L78 38 L102 22 L94 58 Z"
        fill={palette.body}
        stroke={palette.stroke}
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      {/* Subtle sheen wedge */}
      <path
        d="M22 55 L17 30 L35 42 L56 19 L56 55 Z"
        fill={palette.highlight}
        opacity="0.38"
      />
      {/* Crown jewels at tips */}
      <circle cx="10" cy="20" r="4.8" fill={palette.body} stroke={palette.stroke} strokeWidth="2.4" />
      <circle cx="56" cy="10" r="5.6" fill={palette.highlight} stroke={palette.stroke} strokeWidth="2.4" />
      <circle cx="102" cy="20" r="4.8" fill={palette.body} stroke={palette.stroke} strokeWidth="2.4" />
      {/* Base band */}
      <rect
        x="16"
        y="57"
        width="80"
        height="10"
        rx="4"
        fill={palette.base}
        stroke={palette.stroke}
        strokeWidth="3"
      />
      {/* Crisp rank number */}
      <text
        x="56"
        y="49"
        textAnchor="middle"
        fill="#FFFFFF"
        fontWeight="900"
        fontSize="24"
        style={{ fontFamily: 'var(--font-heading), system-ui, sans-serif' }}
      >
        {rank}
      </text>
    </svg>
  );
};

export interface PiecePopularityRankingProps {
  /** Called when the user clicks "Try On" on any ranked piece. */
  onTryPiece?: (item: WardrobeItem) => void;
  /** Optional haptic tap callback. */
  onTriggerHaptic?: (ms?: number) => void;
  /** Compact padding when embedded inside Dress-Up workspace vs WClub Social. */
  variant?: 'studio' | 'social';
  /** Live 3-judge Fit Report Card for the active Dress-Up outfit (blended view). */
  fitReport?: RunwayReportCard | null;
  /** Overall Wardrobe GPA aggregated across saved outfits & wardrobe pieces. */
  wardrobeGpa?: WardrobeGpaSummary | null;
  /** Save current Dress-Up fit from the blended Fit Report Card view. */
  onSaveLook?: () => void;
  /** Share current Dress-Up fit from the blended Fit Report Card view. */
  onShareFit?: () => void;
  /** Return to styling in Fit Check stage. */
  onBackToStudio?: () => void;
  /** Load one of the Top 3 Fits onto the model in Fit Check. */
  onTryFit?: (fit: TopFitSelection) => void;
}

const REPORT_GRADE_COLORS: Record<RunwayReportCard['grade'], string> = {
  'S+': 'bg-[#FFD23F] text-[#1B1815]',
  S: 'bg-[#FFD23F] text-[#1B1815]',
  A: 'bg-[#34C786] text-[#151916]',
  B: 'bg-[#5EA2FF] text-[#14171F]',
  C: 'bg-[#E7DEC8] text-[#1B1815]',
};

export const PiecePopularityRanking: React.FC<PiecePopularityRankingProps> = ({
  onTryPiece,
  onTriggerHaptic,
  variant = 'social',
  fitReport = null,
  wardrobeGpa = null,
  onSaveLook,
  onShareFit,
  onBackToStudio,
  onTryFit,
}) => {
  const [activeView, setActiveView] = useState<'rankings' | 'report'>('rankings');
  const [cloudTotals, setCloudTotals] = useState<PieceVoteTotalsMap>({});
  const [optimisticDelta, setOptimisticDelta] = useState<Record<string, number>>({});
  const [votedIds, setVotedIds] = useState<string[]>(() => loadLocalVotedPieceIds());
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<RankCategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingCloud, setLoadingCloud] = useState(true);
  const [voteError, setVoteError] = useState<string | null>(null);
  const [copiedTop3, setCopiedTop3] = useState(false);
  const [dailyFitLog, setDailyFitLog] = useState<DailyFitcheckLog>(() =>
    loadLocalDailyFitcheckLog()
  );
  const [justCheckedInToday, setJustCheckedInToday] = useState(false);

  useEffect(() => {
    const syncDailyLog = () => setDailyFitLog(loadLocalDailyFitcheckLog());
    window.addEventListener(DAILY_FITCHECK_EVENT, syncDailyLog);
    return () => window.removeEventListener(DAILY_FITCHECK_EVENT, syncDailyLog);
  }, []);

  const dailyFitStats = useMemo(
    () => computeDailyFitcheckStats(dailyFitLog, fitReport?.totalScore ?? 0),
    [dailyFitLog, fitReport?.totalScore]
  );

  const handleKeepTodayFitcheck = () => {
    if (!fitReport) return;
    onTriggerHaptic?.(8);
    const res = recordDailyFitcheckGrade(fitReport, { forceUpdateToday: true });
    setDailyFitLog(res.log);
    setJustCheckedInToday(true);
    window.setTimeout(() => setJustCheckedInToday(false), 1800);
  };

  useEffect(() => {
    const unsub = subscribePieceRankings(
      (totals) => {
        setCloudTotals(totals);
        setLoadingCloud(false);
      },
      () => {
        setLoadingCloud(false);
      }
    );
    return () => unsub();
  }, []);

  const votedSet = useMemo(() => new Set(votedIds), [votedIds]);

  const effectiveVotesMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of RANKABLE_ITEMS) {
      const base = cloudTotals[item.id] ?? 0;
      const delta = optimisticDelta[item.id] ?? 0;
      map[item.id] = Math.max(0, base + delta);
    }
    return map;
  }, [cloudTotals, optimisticDelta]);

  const totalCommunityVotes = useMemo(
    () => Object.values(effectiveVotesMap).reduce((sum, n) => sum + n, 0),
    [effectiveVotesMap]
  );

  const rankedEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = RANKABLE_ITEMS.filter((item) => {
      if (categoryFilter !== 'all') {
        if (categoryFilter === 'shoes') {
          if (item.category !== 'shoes' && item.category !== 'socks') return false;
        } else if (item.category !== categoryFilter) {
          return false;
        }
      }
      if (q) {
        const hay = `${item.name} ${item.category} ${item.tagline || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return filtered
      .map((item) => ({
        item,
        votes: effectiveVotesMap[item.id] ?? 0,
      }))
      .sort((a, b) => {
        if (b.votes !== a.votes) return b.votes - a.votes;
        const fa = FEATURED_INDEX_MAP.get(a.item.id);
        const fb = FEATURED_INDEX_MAP.get(b.item.id);
        if (fa !== undefined && fb !== undefined) return fa - fb;
        if (fa !== undefined) return -1;
        if (fb !== undefined) return 1;
        return a.item.name.localeCompare(b.item.name);
      });
  }, [categoryFilter, searchQuery, effectiveVotesMap]);

  const podiumTop3 = useMemo(() => rankedEntries.slice(0, 3), [rankedEntries]);
  const maxVotesInView = useMemo(
    () => Math.max(1, ...rankedEntries.map((e) => e.votes)),
    [rankedEntries]
  );

  const handleVoteToggle = async (item: WardrobeItem) => {
    if (busyItemId === item.id) return;
    onTriggerHaptic?.(8);
    setVoteError(null);
    setBusyItemId(item.id);

    const wasVoted = votedSet.has(item.id);
    const nextVotedIds = wasVoted
      ? votedIds.filter((id) => id !== item.id)
      : [item.id, ...votedIds];

    // Instant optimistic feedback
    setVotedIds(nextVotedIds);
    saveLocalVotedPieceIds(nextVotedIds);
    setOptimisticDelta((prev) => ({
      ...prev,
      [item.id]: (prev[item.id] ?? 0) + (wasVoted ? -1 : 1),
    }));

    try {
      const res = await togglePieceVote(item.id);
      const syncedVotedIds = res.voted
        ? Array.from(new Set([item.id, ...votedIds]))
        : votedIds.filter((id) => id !== item.id);
      setVotedIds(syncedVotedIds);
      saveLocalVotedPieceIds(syncedVotedIds);
      setCloudTotals((prev) => ({
        ...prev,
        [item.id]: res.votes,
      }));
      setOptimisticDelta((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    } catch {
      // Revert optimistic delta if Firestore write fails
      setVotedIds(votedIds);
      saveLocalVotedPieceIds(votedIds);
      setOptimisticDelta((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      setVoteError('Could not save your vote right now. Please try again.');
    } finally {
      setBusyItemId(null);
    }
  };

  const handleCopyRanking = async () => {
    if (podiumTop3.length === 0) return;
    onTriggerHaptic?.(6);
    const scopeLabel =
      RANK_CATEGORY_TABS.find((t) => t.id === categoryFilter)?.label || 'All Pieces';
    const lines = [
      `TheWclubbiggs Popularity Ranking (${scopeLabel})`,
      ...podiumTop3.map(
        (entry, idx) =>
          `#${idx + 1} ${entry.item.name} — ${entry.votes} vote${entry.votes === 1 ? '' : 's'}`
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedTop3(true);
      window.setTimeout(() => setCopiedTop3(false), 1800);
    } catch {
      setCopiedTop3(false);
    }
  };

  // Olympic 2 - 1 - 3 podium display order matching the reference layout
  const podiumSlots: Array<{
    rank: 1 | 2 | 3;
    entry: (typeof podiumTop3)[number] | undefined;
    blockHeightClass: string;
    frontBg: string;
    topBg: string;
    borderColor: string;
  }> = [
    {
      rank: 2,
      entry: podiumTop3[1],
      blockHeightClass: 'h-24 sm:h-28',
      frontBg: '#9CA3A0',
      topBg: '#B8BFBC',
      borderColor: '#7C8380',
    },
    {
      rank: 1,
      entry: podiumTop3[0],
      blockHeightClass: 'h-32 sm:h-40',
      frontBg: '#CEB222',
      topBg: '#E6CA3C',
      borderColor: '#A98E10',
    },
    {
      rank: 3,
      entry: podiumTop3[2],
      blockHeightClass: 'h-20 sm:h-24',
      frontBg: '#BF7549',
      topBg: '#D88F62',
      borderColor: '#995832',
    },
  ];

  const isStudio = variant === 'studio';
  const hasFitReport = Boolean(fitReport);
  const showingReport = hasFitReport && activeView === 'report';

  return (
    <section
      aria-label={hasFitReport ? 'Rank Pieces and Fit Report Card' : 'Piece Popularity Ranking'}
      className={
        isStudio
          ? 'flex-1 min-h-0 overflow-y-auto sims4-scroll rounded-2xl border-2 border-[#1E1B18]/20 bg-[#FAF3E1]/90'
          : 'bg-transparent'
      }
    >
      {/* EDITORIAL HEADER & UNIFIED RANK / REPORT SWITCHER */}
      <div className="px-4 sm:px-6 pt-5 pb-4 bg-[#FAF3E1]/90 border-b-2 border-[#1E1B18]/15">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2
              className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#1B1815] leading-tight"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              {showingReport
                ? 'Report Card'
                : hasFitReport
                ? 'Report Card & Ranked Pieces'
                : 'Popularity Ranking'}
            </h2>
            <p className="text-xs sm:text-[13px] text-[#5C5346] mt-1 tabular-nums">
              {showingReport && fitReport
                ? `3-Judge Panel · ${fitReport.fitTitle} · ${fitReport.totalScore}/100 (${fitReport.grade})${
                    wardrobeGpa ? ` · Wardrobe GPA ${wardrobeGpa.gpaFormatted}` : ''
                  }`
                : loadingCloud
                ? 'Syncing live community votes...'
                : `${totalCommunityVotes.toLocaleString()} community vote${totalCommunityVotes === 1 ? '' : 's'} · ${rankedEntries.length} pieces · Vote for your favorites`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {hasFitReport && fitReport && (
              <div
                role="tablist"
                aria-label="Report Card or Ranked Pieces"
                className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/25 shadow-[2px_2px_0_rgba(30,27,24,0.08)]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={showingReport}
                  onClick={() => {
                    onTriggerHaptic?.(8);
                    soundEngine.playShutter();
                    setActiveView('report');
                  }}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-black inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-all border-2 ${
                    showingReport
                      ? 'bg-[#34C786] text-[#151916] border-[#1E1B18] shadow-[1px_2px_0_#1E1B18]'
                      : 'border-transparent text-[#5C5346] hover:text-[#1B1815]'
                  }`}
                >
                  <Award className="w-3.5 h-3.5 shrink-0" />
                  <span>Report Card</span>
                  <span className="font-mono-tabular opacity-80">
                    {fitReport.grade} · {fitReport.totalScore}
                  </span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={!showingReport}
                  onClick={() => {
                    onTriggerHaptic?.(6);
                    soundEngine.playTick();
                    setActiveView('rankings');
                  }}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-black inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-all border-2 ${
                    !showingReport
                      ? 'bg-[#FFD23F] text-[#1B1815] border-[#1E1B18] shadow-[1px_2px_0_#1E1B18]'
                      : 'border-transparent text-[#5C5346] hover:text-[#1B1815]'
                  }`}
                >
                  <Crown className="w-3.5 h-3.5 shrink-0" />
                  <span>Ranked Pieces</span>
                </button>
              </div>
            )}

            {!showingReport && (
              <button
                type="button"
                onClick={handleCopyRanking}
                disabled={podiumTop3.length === 0}
                className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#FFD23F] hover:bg-[#FFC61A] disabled:opacity-50 text-[#1B1815] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all active:translate-y-[1px]"
              >
                {copiedTop3 ? (
                  <>
                    <Check className="w-3.5 h-3.5" strokeWidth={2.6} />
                    <span>Copied Top 3</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" strokeWidth={2.4} />
                    <span>Share Top 3</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* CATEGORY FILTER BAR + SEARCH (Only when viewing Piece Rankings) */}
        {!showingReport && (
          <>
            <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div
                role="tablist"
                aria-label="Filter ranked pieces by category"
                className="flex flex-wrap items-center gap-1.5"
              >
                {RANK_CATEGORY_TABS.map((tab) => {
                  const active = categoryFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        onTriggerHaptic?.(5);
                        setCategoryFilter(tab.id);
                      }}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                        active
                          ? `${tab.activeBg} border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18]`
                          : 'bg-[#FFFDF7] text-[#5C5346] border border-[#1E1B18]/20 hover:border-[#1E1B18] hover:text-[#1B1815]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full sm:w-56 shrink-0">
                <Search
                  className="w-3.5 h-3.5 text-[#5C5346] pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search pieces to vote..."
                  aria-label="Search pieces to vote"
                  className="w-full h-9 pl-8 pr-8 rounded-lg bg-[#FFFDF7] border-2 border-[#1E1B18]/25 focus:border-[#1E1B18] focus:outline-none text-xs font-semibold text-[#1B1815] placeholder:text-[#786E5F]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear piece search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 rounded flex items-center justify-center text-[#5C5346] hover:text-[#1B1815] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {voteError && (
              <div
                role="alert"
                className="mt-3 rounded-lg border-2 border-rose-700/40 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-900"
              >
                {voteError}
              </div>
            )}
          </>
        )}
      </div>

      {/* BLENDED VIEW A: FULL 3-JUDGE FIT REPORT CARD */}
      {showingReport && fitReport ? (
        <div className="px-3 sm:px-6 py-5 space-y-4 max-w-4xl mx-auto">
          {/* Grade Stamp + Stars + Drip & Aura Summary */}
          <div className="rounded-2xl bg-[#FFFDF7] border-2 border-[#1E1B18] p-4 sm:p-5 shadow-[3px_4px_0_#1E1B18] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div
                className={`w-16 h-16 rounded-2xl border-2 border-[#1E1B18] shadow-[2px_3px_0_#1E1B18] flex flex-col items-center justify-center shrink-0 ${REPORT_GRADE_COLORS[fitReport.grade]}`}
              >
                <span className="font-display font-black text-3xl leading-none">
                  {fitReport.grade}
                </span>
                <span className="text-[10px] font-black uppercase tracking-wider mt-0.5">
                  Grade
                </span>
              </div>

              <div>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((starIdx) => (
                    <Star
                      key={starIdx}
                      className={`w-4 h-4 ${
                        starIdx <= fitReport.stars
                          ? 'fill-[#FFD23F] text-[#B6820A]'
                          : 'text-[#D6CCBA]'
                      }`}
                    />
                  ))}
                </div>
                <div className="mt-1 flex flex-wrap items-baseline gap-2">
                  <span className="font-display font-black text-2xl sm:text-3xl tabular-nums text-[#1B1815]">
                    {fitReport.totalScore}
                  </span>
                  <span className="text-xs font-bold text-[#5C5346]">/ 100 pts</span>
                  <span className="text-xs font-extrabold text-[#1B1815]">
                    · {fitReport.verdictLabel}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular font-black">
              <span className="px-2.5 py-1.5 rounded-xl bg-[#FFD23F] text-[#1B1815] border-2 border-[#1E1B18] shadow-[1px_2px_0_#1E1B18] inline-flex items-center gap-1">
                <Flame className="w-3.5 h-3.5" />
                <span>Drip {fitReport.dripScore}</span>
              </span>
              <span className="px-2.5 py-1.5 rounded-xl bg-[#5EA2FF] text-[#14171F] border-2 border-[#1E1B18] shadow-[1px_2px_0_#1E1B18] inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Aura {fitReport.auraScore}</span>
              </span>
            </div>
          </div>

          {/* Total Wardrobe GPA Strip (Saved Outfits & Pieces Summary) */}
          {wardrobeGpa && (
            <div className="rounded-2xl bg-[#FFFDF7] border-2 border-[#1E1B18]/20 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-black text-[#1B1815]">
                  Total Wardrobe GPA
                </div>
                <div className="mt-0.5 text-xs text-[#5C5346] tabular-nums">
                  {wardrobeGpa.isLiveOnly
                    ? `Active fit · ${wardrobeGpa.uniquePiecesCount} piece${wardrobeGpa.uniquePiecesCount === 1 ? '' : 's'} · Save looks to build your closet GPA`
                    : `${wardrobeGpa.savedOutfitsCount} saved outfit${wardrobeGpa.savedOutfitsCount === 1 ? '' : 's'} · ${wardrobeGpa.uniquePiecesCount} piece${wardrobeGpa.uniquePiecesCount === 1 ? '' : 's'} · Avg ${wardrobeGpa.averageScore}/100 · Best ${wardrobeGpa.bestScore}`}
                </div>
              </div>

              <div className="flex items-baseline gap-2.5 shrink-0 tabular-nums">
                <div className="flex items-baseline gap-1">
                  <span className="font-display font-black text-2xl sm:text-[26px] leading-none text-[#1B1815]">
                    {wardrobeGpa.gpaFormatted}
                  </span>
                  <span className="text-xs font-bold text-[#5C5346]">/ 4.00</span>
                </div>
                <span aria-hidden="true" className="text-[#5C5346]">·</span>
                <span className="text-xs font-extrabold text-[#1B1815]">
                  {wardrobeGpa.letterGrade} · {wardrobeGpa.honorStanding}
                </span>
              </div>
            </div>
          )}

          {/* Daily Fitcheck Grade Log (Daily Check-In Streak + Kept Grades for Profile GPA) */}
          <div className="rounded-2xl bg-[#FFFDF7] border-2 border-[#1E1B18] shadow-[2px_3px_0_#1E1B18] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-black text-[#1B1815]">
                  <Calendar className="w-3.5 h-3.5 text-[#1B1815] shrink-0" />
                  <span>Daily Fitcheck Grades</span>
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#5C5346] tabular-nums">
                  {dailyFitStats.totalDays > 0 ? (
                    <>
                      <span className="font-extrabold text-[#1B1815]">
                        Profile GPA {dailyFitStats.gpaFormatted}
                      </span>
                      {dailyFitStats.letterGrade && (
                        <span className="px-1.5 py-0.5 rounded-md bg-[#FFD23F] border border-[#1E1B18] text-[10.5px] font-black leading-none text-[#1B1815]">
                          {dailyFitStats.letterGrade}
                        </span>
                      )}
                      <span>
                        · {dailyFitStats.streakDays}d daily streak · {dailyFitStats.totalDays} day
                        {dailyFitStats.totalDays === 1 ? '' : 's'} kept
                      </span>
                    </>
                  ) : (
                    <span>
                      Keep one Fitcheck Report Card grade each day to build your streak and Profile
                      GPA.
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleKeepTodayFitcheck}
                className={`min-h-[36px] px-3.5 rounded-lg border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-black inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all active:translate-y-[1px] ${
                  justCheckedInToday ||
                  (dailyFitStats.todayEntry &&
                    dailyFitStats.todayEntry.score === fitReport.totalScore)
                    ? 'bg-[#34C786] hover:bg-[#23B574] text-[#151916]'
                    : 'bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815]'
                }`}
              >
                <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.8} />
                <span>
                  {justCheckedInToday
                    ? 'Kept for Today'
                    : dailyFitStats.todayEntry
                    ? dailyFitStats.todayEntry.score === fitReport.totalScore
                      ? `Today Kept · ${dailyFitStats.todayEntry.grade}`
                      : `Update Today (${fitReport.grade})`
                    : `Keep Today's Grade (${fitReport.grade})`}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {dailyFitStats.recentDays.map((slot) => (
                <div
                  key={slot.date}
                  title={
                    slot.entry
                      ? `${slot.date} · Grade ${slot.entry.grade} (${slot.entry.score}/100 · GPA ${slot.entry.gpa.toFixed(2)})`
                      : `${slot.date} · No fitcheck logged`
                  }
                  className={`rounded-xl px-1 py-2 text-center border-[1.5px] transition-colors ${
                    slot.entry
                      ? slot.isToday
                        ? 'bg-[#FFD23F] border-[#1E1B18] text-[#1B1815] shadow-[1px_2px_0_#1E1B18]'
                        : 'bg-[#FAF3E1] border-[#1E1B18]/40 text-[#1B1815]'
                      : slot.isToday
                      ? 'bg-[#FFFDF7] border-dashed border-[#1E1B18] text-[#5C5346]'
                      : 'bg-[#FAF3E1]/45 border-[#1E1B18]/12 text-[#8C8173]'
                  }`}
                >
                  <div className="text-[10px] font-bold leading-none">{slot.shortDay}</div>
                  <div className="mt-1 font-display font-black text-sm leading-none tabular-nums">
                    {slot.entry ? slot.entry.grade : '—'}
                  </div>
                  <div className="mt-1 text-[10px] font-mono-tabular font-semibold opacity-80 leading-none">
                    {slot.entry ? slot.entry.gpa.toFixed(1) : slot.dayNum}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 3 Judge Score Paddles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {fitReport.judges.map((judge, idx) => (
              <motion.div
                key={judge.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.08, duration: 0.2 }}
                className="rounded-2xl bg-[#FFFDF7] border-2 border-[#1E1B18]/25 p-3.5 shadow-[2px_3px_0_rgba(30,27,24,0.12)] flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-8 h-8 rounded-xl text-white font-display font-black text-xs flex items-center justify-center shrink-0 border border-[#1E1B18]"
                      style={{ backgroundColor: judge.avatarBg }}
                    >
                      {judge.initials}
                    </span>
                    <div className="min-w-0 leading-tight">
                      <div className="text-xs font-black text-[#1B1815] truncate">
                        {judge.name}
                      </div>
                      <div className="text-[11px] font-semibold text-[#5C5346] truncate">
                        {judge.role}
                      </div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-lg bg-[#1E1B18] text-[#FFD23F] font-mono-tabular font-black text-sm shrink-0">
                    {judge.score.toFixed(1)}
                  </span>
                </div>
                <p className="text-xs text-[#4B4135] leading-snug font-medium">
                  &ldquo;{judge.comment}&rdquo;
                </p>
              </motion.div>
            ))}
          </div>

          {/* Detected Set Synergies */}
          {fitReport.synergies.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-bold text-[#1B1815] px-1">
              <span className="text-[#5C5346]">Set Synergies:</span>
              {fitReport.synergies.map((syn, i) => (
                <span key={syn.id} className="inline-flex items-center gap-1">
                  {i > 0 && <span aria-hidden="true" className="text-[#5C5346] mr-1">·</span>}
                  <span>{syn.name}</span>
                  <span className="font-mono-tabular font-black text-[#157A4F]">+{syn.bonus}</span>
                </span>
              ))}
            </div>
          )}

          {/* Score Breakdown */}
          <div className="rounded-2xl bg-[#FFFDF7] border-2 border-[#1E1B18]/20 p-4 space-y-2.5">
            <div className="text-xs font-black text-[#5C5346]">Score Breakdown</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
              <div className="flex justify-between text-xs font-bold text-[#1B1815]">
                <span>Silhouette &amp; Layers</span>
                <span className="font-mono-tabular">+{fitReport.breakdown.silhouettePoints}</span>
              </div>
              <div className="flex justify-between text-xs font-bold text-[#1B1815]">
                <span>Drip &amp; Tailoring</span>
                <span className="font-mono-tabular">+{fitReport.breakdown.dripPoints}</span>
              </div>
              <div className="flex justify-between text-xs font-bold text-[#1B1815]">
                <span>Aura &amp; Accessories</span>
                <span className="font-mono-tabular">+{fitReport.breakdown.auraPoints}</span>
              </div>
              <div className="flex justify-between text-xs font-bold text-[#1B1815]">
                <span>Stage, Pose &amp; Synergies</span>
                <span className="font-mono-tabular text-[#1450A3]">
                  +{fitReport.breakdown.polishPoints}
                </span>
              </div>
            </div>
          </div>

          {/* Top 3 Fits (most liked on WClub Social, with judge grades) */}
          <TopFitsPodium onTryFit={onTryFit} onTriggerHaptic={onTriggerHaptic} />

          {/* Report Card Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 pb-8">
            <div className="flex flex-wrap items-center gap-2">
              {onSaveLook && (
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic?.(6);
                    onSaveLook();
                  }}
                  className="min-h-[38px] px-3.5 rounded-lg bg-[#FFFDF7] hover:bg-[#FFD23F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-black text-[#1B1815] inline-flex items-center gap-1.5 cursor-pointer transition-all active:translate-y-[1px]"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>Save Look</span>
                </button>
              )}
              {onShareFit && (
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic?.(6);
                    onShareFit();
                  }}
                  className="min-h-[38px] px-3.5 rounded-lg bg-[#5EA2FF] hover:bg-[#4A92F5] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-black text-[#14171F] inline-flex items-center gap-1.5 cursor-pointer transition-all active:translate-y-[1px]"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share Fit</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic?.(5);
                  soundEngine.playTick();
                  setActiveView('rankings');
                }}
                className="min-h-[38px] px-3.5 rounded-lg bg-[#FFD23F] hover:bg-[#FFC61A] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-black text-[#1B1815] inline-flex items-center gap-1.5 cursor-pointer transition-all active:translate-y-[1px]"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>Vote on Pieces</span>
              </button>
            </div>

            {onBackToStudio && (
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic?.(6);
                  onBackToStudio();
                }}
                className="min-h-[38px] px-4 rounded-lg bg-[#34C786] hover:bg-[#23B574] text-[#151916] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition-all active:translate-y-[1px]"
              >
                <span>Keep Styling</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* COMPACT CURRENT FIT REPORT STRIP WHEN VIEWING RANKINGS */}
          {hasFitReport && fitReport && (
            <div className="px-3 sm:px-6 pt-4">
              <div className="rounded-2xl bg-[#FFFDF7] border-2 border-[#1E1B18]/25 shadow-[2px_3px_0_rgba(30,27,24,0.1)] px-3.5 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-10 h-10 rounded-xl border-2 border-[#1E1B18] shadow-[1px_2px_0_#1E1B18] font-display font-black text-lg flex items-center justify-center shrink-0 ${REPORT_GRADE_COLORS[fitReport.grade]}`}
                  >
                    {fitReport.grade}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-black text-[#1B1815] truncate">
                      Your Current Fit · {fitReport.totalScore}/100
                    </div>
                    <div className="text-[11px] sm:text-xs font-semibold text-[#5C5346] tabular-nums truncate">
                      {fitReport.verdictLabel} · Drip {fitReport.dripScore} · Aura {fitReport.auraScore}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic?.(8);
                    soundEngine.playShutter();
                    setActiveView('report');
                  }}
                  className="min-h-[36px] px-3 rounded-lg bg-[#34C786] hover:bg-[#23B574] text-[#151916] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-black inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all active:translate-y-[1px]"
                >
                  <Award className="w-3.5 h-3.5 shrink-0" />
                  <span>Open Report Card</span>
                </button>
              </div>
            </div>
          )}

          {/* Top 3 Fits above the Top 3 Pieces */}
          <div className="px-3 sm:px-6 pt-4">
            <TopFitsPodium onTryFit={onTryFit} onTriggerHaptic={onTriggerHaptic} />
          </div>

          {/* HERO #1 / #2 / #3 CROWNED PODIUM STAGE */}
          <div className="px-3 sm:px-6 pt-4 pb-4">
        {podiumTop3.length > 0 ? (
          <div className="rounded-2xl bg-white border-2 border-[#1E1B18]/20 shadow-[3px_4px_0_rgba(30,27,24,0.12)] px-3 sm:px-6 pt-5 pb-5">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#1E1B18]/10">
              <div className="text-xs sm:text-sm font-extrabold text-[#1B1815]">
                Top 3 Podium ·{' '}
                {RANK_CATEGORY_TABS.find((t) => t.id === categoryFilter)?.label || 'All Pieces'}
              </div>
              <div className="text-xs font-semibold text-[#5C5346] tabular-nums">
                {totalCommunityVotes === 0
                  ? 'Cast the first vote to crown #1'
                  : 'Live voting results'}
              </div>
            </div>

            {/* 2 - 1 - 3 OLYMPIC PODIUM GRID */}
            <div className="grid grid-cols-3 gap-2 sm:gap-5 items-end pt-4 sm:pt-6 max-w-3xl mx-auto">
              {podiumSlots.map(({ rank, entry, blockHeightClass, frontBg, topBg, borderColor }) => {
                if (!entry) {
                  return <div key={`empty-${rank}`} className="min-w-0" />;
                }
                const { item, votes } = entry;
                const isVoted = votedSet.has(item.id);
                const isBusy = busyItemId === item.id;

                return (
                  <motion.div
                    key={item.id}
                    layout
                    transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                    className="flex flex-col items-center min-w-0"
                  >
                    {/* Crown */}
                    <div className="mb-1.5 sm:mb-2 flex items-center justify-center">
                      <PodiumCrownSvg rank={rank} />
                    </div>

                    {/* Floating Piece Cutout Stage */}
                    <button
                      type="button"
                      onClick={() => void handleVoteToggle(item)}
                      disabled={isBusy}
                      aria-label={`Vote for #${rank} ${item.name}`}
                      className={`group relative w-full ${
                        rank === 1
                          ? 'h-28 sm:h-40 md:h-44'
                          : 'h-24 sm:h-32 md:h-36'
                      } flex items-center justify-center p-1.5 sm:p-2 cursor-pointer transition-transform duration-150 hover:-translate-y-1 active:scale-[0.98]`}
                    >
                      <ItemArtwork
                        itemId={item.id}
                        className="max-w-full max-h-full w-auto h-full object-contain drop-shadow-[0_10px_14px_rgba(27,24,21,0.16)]"
                      />
                    </button>

                    {/* Piece Title & Live Votes */}
                    <div className="w-full text-center px-0.5 mb-2">
                      <div className="text-[11px] sm:text-xs font-extrabold text-[#1B1815] leading-tight line-clamp-2 min-h-[28px] sm:min-h-[32px]">
                        {item.name}
                      </div>
                      <div className="text-[11px] sm:text-xs font-bold text-[#5C5346] tabular-nums mt-0.5">
                        {votes.toLocaleString()} {votes === 1 ? 'vote' : 'votes'} · ${item.price}
                      </div>
                    </div>

                    {/* 3D-Beveled Podium Block (2 - 1 - 3) */}
                    <div className="w-full">
                      {/* Top bevel lip */}
                      <div
                        className="h-2.5 sm:h-3 w-full rounded-t-sm"
                        style={{
                          backgroundColor: topBg,
                          borderTop: `1.5px solid ${borderColor}`,
                          borderLeft: `1.5px solid ${borderColor}`,
                          borderRight: `1.5px solid ${borderColor}`,
                        }}
                      />
                      {/* Front podium face with oversized bold white number */}
                      <div
                        className={`${blockHeightClass} w-full flex flex-col items-center justify-center relative select-none`}
                        style={{
                          backgroundColor: frontBg,
                          borderLeft: `1.5px solid ${borderColor}`,
                          borderRight: `1.5px solid ${borderColor}`,
                          borderBottom: `2px solid ${borderColor}`,
                        }}
                      >
                        <span
                          className="text-4xl sm:text-6xl font-black text-white leading-none drop-shadow-[0_2px_0_rgba(0,0,0,0.16)] tabular-nums"
                          style={{ fontFamily: 'var(--font-heading)' }}
                        >
                          {rank}
                        </span>
                      </div>
                    </div>

                    {/* Podium Action Bar: Vote + Try On */}
                    <div className="w-full mt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleVoteToggle(item)}
                        aria-pressed={isVoted}
                        className={`flex-1 min-h-[36px] px-2 sm:px-2.5 rounded-lg border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[11px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-all active:translate-y-[1px] ${
                          isVoted
                            ? 'bg-[#34C786] text-[#151916]'
                            : rank === 1
                            ? 'bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815]'
                            : 'bg-[#FFFDF7] hover:bg-[#FFD23F] text-[#1B1815]'
                        }`}
                      >
                        <ThumbsUp
                          className={`w-3 h-3 shrink-0 ${isVoted ? 'fill-current' : ''}`}
                          strokeWidth={2.5}
                        />
                        <span>{isVoted ? 'Voted' : 'Vote'}</span>
                      </button>

                      {onTryPiece && (
                        <button
                          type="button"
                          onClick={() => {
                            onTriggerHaptic?.(6);
                            onTryPiece(item);
                          }}
                          className="min-h-[36px] px-2 sm:px-2.5 rounded-lg bg-[#5EA2FF] hover:bg-[#428FFF] text-[#14171F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[11px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-all active:translate-y-[1px]"
                        >
                          <Shirt className="w-3 h-3 shrink-0" strokeWidth={2.4} />
                          <span>Try On</span>
                        </button>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#FFFDF7] border-2 border-[#1E1B18]/20 py-12 px-4 text-center space-y-2">
            <p className="text-sm font-extrabold text-[#1B1815]">
              No pieces match &ldquo;{searchQuery}&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCategoryFilter('all');
              }}
              className="min-h-[38px] px-4 rounded-lg bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-extrabold cursor-pointer"
            >
              Show All Pieces
            </button>
          </div>
        )}
      </div>

      {/* FULL RANKED LEADERBOARD & VOTEABLE PIECE CATALOG */}
      {rankedEntries.length > 0 && (
        <div className="px-3 sm:px-6 pb-16 pt-2">
          <div className="flex items-center justify-between gap-2 pb-2.5">
            <h3 className="text-sm font-extrabold text-[#1B1815]">
              Full Piece Leaderboard
            </h3>
            <span className="text-xs font-semibold text-[#5C5346] tabular-nums">
              {votedIds.length} voted by you
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {rankedEntries.map(({ item, votes }, idx) => {
              const rankNum = idx + 1;
              const isVoted = votedSet.has(item.id);
              const isBusy = busyItemId === item.id;
              const voteBarPct =
                votes > 0 ? Math.max(6, Math.round((votes / maxVotesInView) * 100)) : 0;

              const rankColor =
                rankNum === 1
                  ? 'bg-[#FFD23F] text-[#1B1815] border-[#1E1B18]'
                  : rankNum === 2
                  ? 'bg-[#D6DCD9] text-[#1B1815] border-[#1E1B18]'
                  : rankNum === 3
                  ? 'bg-[#E2A178] text-[#1B1815] border-[#1E1B18]'
                  : 'bg-[#FAF3E1] text-[#5C5346] border-[#1E1B18]/20';

              return (
                <div
                  key={item.id}
                  className="rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/20 hover:border-[#1E1B18] p-3 flex items-center gap-3 transition-colors"
                >
                  {/* Rank index */}
                  <div
                    className={`w-8 h-8 rounded-lg border-[1.5px] flex items-center justify-center text-xs font-mono font-black tabular-nums shrink-0 ${rankColor}`}
                  >
                    {rankNum}
                  </div>

                  {/* Piece thumbnail */}
                  <div className="w-14 h-14 rounded-lg bg-white border border-[#1E1B18]/12 p-1.5 flex items-center justify-center shrink-0">
                    <ItemArtwork
                      itemId={item.id}
                      className="max-w-full max-h-full w-auto h-full object-contain"
                    />
                  </div>

                  {/* Metadata & proportional vote bar */}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-[13px] font-extrabold text-[#1B1815] truncate leading-snug">
                      {item.name}
                    </div>
                    <div className="text-[12px] text-[#5C5346] font-medium tabular-nums truncate mt-0.5">
                      {CATEGORY_DISPLAY_LABEL[item.category] || item.category} · ${item.price} ·{' '}
                      <span className="font-bold text-[#1B1815]">
                        {votes.toLocaleString()} {votes === 1 ? 'vote' : 'votes'}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#1E1B18]/8 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${voteBarPct}%`,
                          backgroundColor:
                            rankNum === 1
                              ? '#CEB222'
                              : rankNum === 2
                              ? '#8D9491'
                              : rankNum === 3
                              ? '#BF7549'
                              : '#5EA2FF',
                        }}
                      />
                    </div>
                  </div>

                  {/* Row Actions */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleVoteToggle(item)}
                      aria-pressed={isVoted}
                      aria-label={isVoted ? `Remove vote for ${item.name}` : `Vote for ${item.name}`}
                      className={`min-h-[38px] px-2.5 sm:px-3 rounded-lg border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-all active:translate-y-[1px] ${
                        isVoted
                          ? 'bg-[#34C786] text-[#151916]'
                          : 'bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815]'
                      }`}
                    >
                      <ThumbsUp
                        className={`w-3.5 h-3.5 ${isVoted ? 'fill-current' : ''}`}
                        strokeWidth={2.4}
                      />
                      <span className="tabular-nums">{isVoted ? 'Voted' : 'Vote'}</span>
                    </button>

                    {onTryPiece && (
                      <button
                        type="button"
                        onClick={() => {
                          onTriggerHaptic?.(6);
                          onTryPiece(item);
                        }}
                        aria-label={`Try on ${item.name}`}
                        title={`Try on ${item.name}`}
                        className="min-h-[38px] min-w-[38px] px-2 rounded-lg bg-[#5EA2FF] hover:bg-[#428FFF] text-[#14171F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] inline-flex items-center justify-center cursor-pointer transition-all active:translate-y-[1px]"
                      >
                        <Shirt className="w-4 h-4" strokeWidth={2.4} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
        </>
      )}
    </section>
  );
};

export default PiecePopularityRanking;
