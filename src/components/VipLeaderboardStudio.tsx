/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import {
  Clock,
  Coins,
  Crown,
  Flame,
  HelpCircle,
  Medal,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { ListenerProfile, formatListenDuration } from '../types';
import { computeLevelInfo } from '../services/community';
import { GlassStarLoader } from './GlassStarLoader';

export type VipLeaderboardSort = 'score' | 'xp' | 'wins' | 'time' | 'streak';

interface VipLeaderboardStudioProps {
  profile: ListenerProfile | null;
  sortedLeaderboard: ListenerProfile[];
  leaderboardLoading: boolean;
  sortBy: VipLeaderboardSort;
  userRank: number | null;
  computeClubScore: (entry: ListenerProfile) => number;
  onSelectSort: (sort: VipLeaderboardSort) => void;
  onInspectProfile: (profileId: string) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
}

export function VipLeaderboardStudio({
  profile,
  sortedLeaderboard,
  leaderboardLoading,
  sortBy,
  computeClubScore,
  onSelectSort,
  onInspectProfile,
  onTriggerHaptic,
}: VipLeaderboardStudioProps) {
  const [showTip, setShowTip] = useState(false);

  const topThree = sortedLeaderboard.slice(0, 3);
  const topLeader = sortedLeaderboard[0] || null;

  const getPrimaryDisplay = (entry: ListenerProfile): { value: string; label: string } => {
    if (sortBy === 'wins')
      return { value: (entry.winsCount || 0).toLocaleString(), label: "W's" };
    if (sortBy === 'score')
      return { value: `${computeClubScore(entry)}/100`, label: 'Score' };
    if (sortBy === 'time')
      return { value: formatListenDuration(entry.totalListenSeconds), label: 'Time' };
    if (sortBy === 'streak') return { value: `${entry.streakDays || 1}d`, label: 'Streak' };
    return { value: (entry.xpScore || 0).toLocaleString(), label: 'Pts' };
  };

  return (
    <div className="space-y-4 text-[#16192C] animate-fadeIn">
      {/* HEADER BAR */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <div className="flex items-center gap-1.5">
            <h2
              className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#141729]"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              Global Leaderboards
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
                    <span className="font-bold text-violet-300">5 Core Rankings</span>
                    <button
                      type="button"
                      onClick={() => setShowTip(false)}
                      className="text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  Switch between Score, Points, W&apos;s, Listen Time, and Streak below. Tap any
                  listener to view their profile card.
                </div>
              )}
            </div>
          </div>
          <p className="text-xs text-slate-500 font-medium tabular-nums">
            Score · Points · W&apos;s · Listen Time · Streak · {sortedLeaderboard.length} ranked
          </p>
        </div>
      </div>

      {/* 5 FROSTED GLASS LEADERBOARD CATEGORIES (SCORE · POINTS · W'S · LISTEN TIME · STREAK) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-2.5">
        {(
          [
            {
              id: 'score' as VipLeaderboardSort,
              title: 'Score',
              sub: '0–100 Scale',
              stat: topLeader ? `${computeClubScore(topLeader)}/100` : '—',
              gradient:
                'linear-gradient(145deg, rgba(167, 139, 250, 0.90) 0%, rgba(124, 58, 237, 0.84) 100%)',
              idleBg: 'rgba(255, 255, 255, 0.68)',
              iconBg: 'linear-gradient(135deg, #A78BFA 0%, #7C3AED 100%)',
              Icon: Sparkles,
            },
            {
              id: 'xp' as VipLeaderboardSort,
              title: 'Points',
              sub: 'Total Pts',
              stat: topLeader ? `${(topLeader.xpScore || 0).toLocaleString()} pts` : '—',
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
              stat: topLeader ? `${(topLeader.winsCount || 0).toLocaleString()} W` : '—',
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
              stat: topLeader ? formatListenDuration(topLeader.totalListenSeconds) : '—',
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
              stat: topLeader ? `${topLeader.streakDays || 1}d` : '—',
              gradient:
                'linear-gradient(145deg, rgba(56, 189, 248, 0.90) 0%, rgba(2, 132, 199, 0.84) 100%)',
              idleBg: 'rgba(255, 255, 255, 0.68)',
              iconBg: 'linear-gradient(135deg, #38BDF8 0%, #0284C7 100%)',
              Icon: Flame,
            },
          ]
        ).map((card, index) => {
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
            Create your User Profile and start streaming to claim the top spot.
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
                const isSelf = profile?.profileId === entry.profileId;
                const podiumStyle =
                  rank === 1
                    ? 'linear-gradient(145deg, rgba(167, 139, 250, 0.24) 0%, rgba(255, 255, 255, 0.88) 100%)'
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
                            ? 'bg-violet-600 text-white'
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
                        <div className="text-[10.5px] text-slate-500 truncate">{entry.handle}</div>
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
              <span>Listener</span>
              <div className="flex items-center gap-3 sm:gap-4 pr-1">
                <span className={sortBy === 'score' ? 'text-violet-600' : ''}>Score</span>
                <span className={`hidden sm:inline ${sortBy === 'xp' ? 'text-blue-600' : ''}`}>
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
            </div>

            <div className="divide-y divide-slate-200/50">
              {sortedLeaderboard.map((entry, idx) => {
                const rank = idx + 1;
                const isSelf = profile?.profileId === entry.profileId;
                const lvl = computeLevelInfo(entry.xpScore).level;
                const clubScore = computeClubScore(entry);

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
                            ? 'text-violet-600'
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
                          {entry.handle} · Lvl {lvl}
                        </div>
                      </div>
                    </div>

                    {/* 5 Core Scannable Numbers: Score · Points · W's · Listen Time · Streak */}
                    <div className="flex items-center gap-1.5 sm:gap-2.5 text-xs font-extrabold tabular-nums shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded-full ${
                          sortBy === 'score'
                            ? 'bg-violet-600 text-white shadow-xs'
                            : 'text-slate-700'
                        }`}
                      >
                        {clubScore}/100
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full ${
                          sortBy === 'xp'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'hidden sm:inline text-slate-600'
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
