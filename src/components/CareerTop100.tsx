/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { Crown, Sparkles, Trophy, Users } from 'lucide-react';
import {
  currentBoardUid,
  subscribeCareerTop100,
  TOP_N,
  type CareerLeaderboardEntry,
} from '../services/careerLeaderboard';
import { formatFans, levelFromXp, tierForLevel } from '../dressup/career/careerMode';

interface CareerTop100Props {
  /** Shown under the list when the viewer has no WClub Social profile yet */
  hasProfile: boolean;
  /** Opens the dress-up career (from WClub Social) */
  onPlay?: () => void;
  /** Opens WClub Social profile setup */
  onCreateProfile?: () => void;
  compact?: boolean;
}

const RANK_STYLE: Record<number, string> = {
  1: 'bg-[#FFD23F] text-[#4A3500]',
  2: 'bg-[#D9DEE7] text-[#2C2C2C]',
  3: 'bg-[#E3A36B] text-[#4A1B0C]',
};

const TIER_STYLE: Record<string, string> = {
  E: 'bg-[#EFEFEF] text-[#444444]',
  D: 'bg-[#E6F1FB] text-[#0C447C]',
  C: 'bg-[#EEEDFE] text-[#3C3489]',
  B: 'bg-[#FBEAF0] text-[#72243E]',
  A: 'bg-[#FAEEDA] text-[#633806]',
};

/** Live Top 100 dress-up careers, ranked by fans. */
export const CareerTop100: React.FC<CareerTop100Props> = ({ hasProfile, onPlay, onCreateProfile, compact }) => {
  const [entries, setEntries] = useState<CareerLeaderboardEntry[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const myUid = currentBoardUid();

  useEffect(() => {
    const unsub = subscribeCareerTop100(
      (rows) => {
        setEntries(rows);
        setStatus('ready');
      },
      () => setStatus('error')
    );
    return () => unsub();
  }, []);

  const myRank = useMemo(() => {
    if (!myUid) return 0;
    const i = entries.findIndex((e) => e.ownerUid === myUid);
    return i >= 0 ? i + 1 : 0;
  }, [entries, myUid]);

  return (
    <section aria-label={`Top ${TOP_N} dress-up careers`} className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display font-extrabold text-[15px] text-[#061D5C] leading-tight inline-flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-[#E8A317]" /> Top {TOP_N} · Dress-Up Fame
          </h3>
          <p className="text-[12px] font-semibold text-[#3B4E86]">Ranked by followers · updates live</p>
        </div>
        {onPlay && (
          <button
            type="button"
            onClick={onPlay}
            className="shrink-0 h-10 px-3 rounded-full bg-[#0D2F8A] hover:bg-[#061D5C] text-[#8CF7BE] text-[13px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" /> Play career
          </button>
        )}
      </div>

      {myRank > 0 && (
        <div className="rounded-xl bg-[#0D2F8A] text-white px-3 py-2 text-[13px] font-bold">
          You&apos;re #{myRank} of the Top {TOP_N}
        </div>
      )}

      {status === 'loading' && (
        <div className="space-y-1.5" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded-xl bg-white/70 animate-pulse" />
          ))}
        </div>
      )}

      {status === 'error' && (
        <p className="text-[13px] text-[#791F1F] bg-[#FCEBEB] rounded-xl px-3 py-2">
          The leaderboard couldn&apos;t load right now. Try again in a moment.
        </p>
      )}

      {status === 'ready' && entries.length === 0 && (
        <p className="text-[13px] text-[#5C5346] bg-white rounded-xl px-3 py-3 text-center">
          No one is ranked yet. Do a job in the dress-up career to take #1.
        </p>
      )}

      {status === 'ready' && entries.length > 0 && (
        <ol className="space-y-1.5">
          {entries.map((e, i) => {
            const rank = i + 1;
            const { level } = levelFromXp(e.xp);
            const tier = tierForLevel(level);
            const isMe = e.ownerUid === myUid;
            return (
              <li
                key={e.ownerUid}
                className={`flex items-center gap-2.5 rounded-xl bg-white px-2.5 ${compact ? 'py-1.5' : 'py-2'} ${
                  isMe ? 'border-2 border-[#0D2F8A]' : 'border border-[#0D2F8A]/12'
                }`}
              >
                <span
                  className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-[13px] font-black tabular-nums ${
                    RANK_STYLE[rank] ?? 'bg-[#F5F7FF] text-[#3B4E86]'
                  }`}
                  aria-label={`Rank ${rank}`}
                >
                  {rank === 1 ? <Crown className="w-4 h-4" /> : rank}
                </span>
                <span className="w-9 h-9 shrink-0 rounded-full bg-[#0D2F8A] text-[#8CF7BE] flex items-center justify-center text-[13px] font-black uppercase">
                  {(e.displayName || e.handle).slice(0, 2)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-extrabold text-[#1B1815] truncate">
                    {e.displayName}
                    {isMe && <span className="ml-1 text-[11px] font-black text-[#0D2F8A]">(you)</span>}
                  </div>
                  <div className="text-[12px] text-[#5C5346] truncate">@{e.handle.replace(/^@/, '')}</div>
                </div>
                <div className="shrink-0 text-right">
                  <div
                    className="text-[13px] font-extrabold text-[#061D5C] tabular-nums inline-flex items-center gap-1"
                    title={`${e.fans.toLocaleString()} followers`}
                    aria-label={`${formatFans(e.fans)} followers`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    {formatFans(e.fans)}
                  </div>
                  <div className="mt-0.5 flex items-center justify-end gap-1">
                    <span className={`px-1.5 rounded-full text-[11px] font-black ${TIER_STYLE[tier.id]}`}>{tier.id}-List</span>
                    <span className="text-[11px] font-bold text-[#3B4E86]">Lv {level}</span>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {!hasProfile && (
        <div className="rounded-xl bg-[#FFF8E6] border border-[#E8A317]/40 px-3 py-2.5 text-[13px] text-[#4A3500] space-y-1.5">
          <p>Make a WClub Social profile to put your career on the leaderboard.</p>
          {onCreateProfile && (
            <button
              type="button"
              onClick={onCreateProfile}
              className="h-9 px-3 rounded-full bg-[#E8A317] text-[#2A1C00] text-[13px] font-extrabold cursor-pointer"
            >
              Create profile
            </button>
          )}
        </div>
      )}
    </section>
  );
};
