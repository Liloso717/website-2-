/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  energyCap,
  formatCountdown,
  formatFans,
  formatMoney,
  levelFromXp,
  tierForLevel,
  type CareerState,
} from '../../career/careerMode';

interface CareerHudProps {
  career: CareerState;
  availableWs: number;
  msToBolt: number;
  onOpen: (tab: 'jobs' | 'shop' | 'ladder' | 'top100') => void;
}

/**
 * Dress-Up Studio Career HUD matching the studio's warm-paper & ink crayon UI.
 * Every stat is written in plain English (Cash, W's, Followers, Energy) with
 * zero ambiguous icon badges or nested pill clutter.
 */
export const CareerHud: React.FC<CareerHudProps> = ({
  career,
  availableWs,
  msToBolt,
  onOpen,
}) => {
  const { level, intoLevel, needed } = levelFromXp(career.xp);
  const tier = tierForLevel(level);
  const xpPct = Math.min(100, Math.round((intoLevel / needed) * 100));
  const maxEnergy = energyCap(career);
  const isEnergyFull = career.energy >= maxEnergy;
  const isEnergyEmpty = career.energy === 0;

  const formattedWs =
    availableWs >= 10000
      ? `${(availableWs / 1000).toFixed(1).replace(/\.0$/, '')}K`
      : availableWs.toLocaleString();

  const statBtn =
    'inline-flex items-baseline gap-1 py-1 px-1 -mx-1 rounded-md hover:bg-[#1E1B18]/8 active:bg-[#1E1B18]/12 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#1E1B18]';

  return (
    <div
      role="group"
      aria-label="Career stats"
      className="shrink-0 w-full rounded-xl bg-[#FAF3E1] border-2 border-[#1E1B18] shadow-[2px_3px_0_#1E1B18] px-2.5 sm:px-3.5 py-1.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-3 gap-y-1.5"
    >
      {/* Plain-English stat line (unboxed, scannable, zero mystery icons) */}
      <div className="flex flex-wrap items-center gap-x-2.5 sm:gap-x-3.5 gap-y-0.5 text-[12px] sm:text-[13px] min-w-0">
        <button
          type="button"
          onClick={() => onOpen('shop')}
          title="Spend cash in the Glow Up shop"
          aria-label={`Cash ${formatMoney(career.money)}. Open Glow Up shop`}
          className={statBtn}
        >
          <span className="font-semibold text-[#5C5346]">Cash</span>
          <span className="font-display font-extrabold text-[#1B1815] tabular-nums">
            {formatMoney(career.money, true)}
          </span>
        </button>

        <span aria-hidden="true" className="text-[#1E1B18]/25 select-none">
          ·
        </span>

        <button
          type="button"
          onClick={() => onOpen('jobs')}
          title="W's balance — open Career Jobs"
          aria-label={`${availableWs.toLocaleString()} W's. Open jobs`}
          className={statBtn}
        >
          <span className="font-semibold text-[#5C5346]">W&apos;s</span>
          <span className="font-display font-extrabold text-[#1B1815] tabular-nums">
            {formattedWs}
          </span>
        </button>

        <span aria-hidden="true" className="text-[#1E1B18]/25 select-none">
          ·
        </span>

        <button
          type="button"
          onClick={() => onOpen('top100')}
          title="Open Top 100 Followers Leaderboard"
          aria-label={`${career.fans.toLocaleString()} followers. Open Top 100`}
          className={statBtn}
        >
          <span className="font-semibold text-[#5C5346]">Followers</span>
          <span className="font-display font-extrabold text-[#1B1815] tabular-nums">
            {formatFans(career.fans)}
          </span>
        </button>

        <span aria-hidden="true" className="text-[#1E1B18]/25 select-none">
          ·
        </span>

        <button
          type="button"
          onClick={() => onOpen('jobs')}
          title={
            isEnergyFull
              ? 'Energy full — open Career Jobs'
              : `Next energy in ${formatCountdown(msToBolt)} — open Career Jobs`
          }
          aria-label={`Energy ${career.energy} of ${maxEnergy}${
            isEnergyFull ? ', full' : `, next in ${formatCountdown(msToBolt)}`
          }. Open jobs`}
          className={statBtn}
        >
          <span className="font-semibold text-[#5C5346]">Energy</span>
          <span
            className={`font-display font-extrabold tabular-nums ${
              isEnergyEmpty ? 'text-[#B45309]' : 'text-[#1B1815]'
            }`}
          >
            {career.energy}/{maxEnergy}
          </span>
          {!isEnergyFull && (
            <span className="text-[11px] font-semibold text-[#5C5346] tabular-nums">
              ({formatCountdown(msToBolt)})
            </span>
          )}
        </button>
      </div>

      {/* Matching Dress-Up Studio Crayon/Ink Actions: Fame Tier + Jobs */}
      <div className="flex items-center gap-1.5 shrink-0 ml-auto">
        <button
          type="button"
          onClick={() => onOpen('ladder')}
          title={`${tier.name} · ${intoLevel}/${needed} XP — open Fame Ladder`}
          aria-label={`${tier.id}-List, Level ${level}. ${intoLevel} of ${needed} XP. Open fame ladder`}
          className="relative overflow-hidden min-h-[34px] px-2.5 rounded-lg bg-[#FFFDF7] hover:bg-[#FFD23F] border-2 border-[#1E1B18] shadow-[1.5px_2px_0_#1E1B18] active:translate-y-[1px] active:shadow-none text-[12px] font-display font-extrabold text-[#1B1815] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-all"
        >
          <span>{tier.id}-List</span>
          <span aria-hidden="true" className="text-[#1E1B18]/35">
            ·
          </span>
          <span className="tabular-nums">Lv {level}</span>
          <span
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[3px] bg-[#1E1B18]/12"
          >
            <span
              className="block h-full bg-[#34C786] transition-all duration-200"
              style={{ width: `${xpPct}%` }}
            />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onOpen('jobs')}
          className="min-h-[34px] px-3 rounded-lg bg-[#34C786] hover:bg-[#23B574] border-2 border-[#1E1B18] shadow-[1.5px_2px_0_#1E1B18] active:translate-y-[1px] active:shadow-none text-[12px] font-display font-extrabold text-[#151916] inline-flex items-center justify-center whitespace-nowrap cursor-pointer transition-all"
        >
          Jobs
        </button>
      </div>
    </div>
  );
};
