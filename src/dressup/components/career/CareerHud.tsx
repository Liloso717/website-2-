/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  countReadyDrops,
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
 * Career bar: four plain-English stats in fixed columns, then the fame ladder
 * and the way into a job. Each number pops when it changes.
 */
export const CareerHud: React.FC<CareerHudProps> = ({ career, availableWs, msToBolt, onOpen }) => {
  const { level, intoLevel, needed } = levelFromXp(career.xp);
  const tier = tierForLevel(level);
  const xpPct = Math.min(100, Math.round((intoLevel / needed) * 100));
  const maxEnergy = energyCap(career);
  const isEnergyFull = career.energy >= maxEnergy;
  const readyDrops = countReadyDrops(career);

  const formattedWs =
    availableWs >= 10000
      ? `${(availableWs / 1000).toFixed(1).replace(/\.0$/, '')}K`
      : availableWs.toLocaleString();

  const stats = [
    {
      label: 'Cash',
      value: formatMoney(career.money, true),
      tab: 'shop' as const,
      aria: `Cash ${formatMoney(career.money)}. Open Glow Up shop`,
    },
    {
      label: "W's",
      value: formattedWs,
      tab: 'jobs' as const,
      aria: `${availableWs.toLocaleString()} W's. Open jobs`,
    },
    {
      label: 'Followers',
      value: formatFans(career.fans),
      tab: 'top100' as const,
      aria: `${career.fans.toLocaleString()} followers. Open Top 100`,
    },
    {
      label: isEnergyFull ? 'Energy' : `+1 in ${formatCountdown(msToBolt)}`,
      value: `${career.energy}/${maxEnergy}`,
      tab: 'jobs' as const,
      aria: `Energy ${career.energy} of ${maxEnergy}${
        isEnergyFull ? ', full' : `, next in ${formatCountdown(msToBolt)}`
      }. Open jobs`,
    },
  ];

  return (
    <div
      role="group"
      aria-label="Career stats"
      className="shrink-0 w-full rounded-xl bg-[#FAF3E1] border-2 border-[#1E1B18] shadow-[2px_3px_0_#1E1B18] p-1.5 sm:px-3 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4"
    >
      <div className="grid grid-cols-4 sm:flex-1 min-w-0">
        {stats.map((s, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onOpen(s.tab)}
            aria-label={s.aria}
            className="min-w-0 px-0.5 py-0.5 rounded-lg text-center hover:bg-[#1E1B18]/8 active:bg-[#1E1B18]/12 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1E1B18]"
          >
            <span className="block text-[11px] font-semibold text-[#5C5346] leading-tight whitespace-nowrap tabular-nums">
              {s.label}
            </span>
            <span
              key={s.value}
              className={`career-pop block font-display font-extrabold text-[15px] leading-tight tabular-nums ${
                s.tab === 'jobs' && career.energy === 0 && i === 3 ? 'text-[#B45309]' : 'text-[#1B1815]'
              }`}
            >
              {s.value}
            </span>
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onOpen('ladder')}
          aria-label={`${tier.id}-List, Level ${level}. ${intoLevel} of ${needed} XP.${
            readyDrops > 0 ? ' Free outfit ready to claim.' : ''
          } Open fame ladder`}
          className="relative flex-1 sm:w-44 min-w-0 h-10 px-2.5 rounded-lg bg-[#FFFDF7] hover:bg-[#FFF3C4] border-2 border-[#1E1B18] shadow-[1.5px_2px_0_#1E1B18] active:translate-y-[1px] active:shadow-none cursor-pointer transition-transform"
        >
          <span className="flex items-center justify-between gap-2 text-[13px] font-display font-extrabold text-[#1B1815] leading-tight">
            <span className="whitespace-nowrap">{tier.id}-List{readyDrops > 0 ? ` · ${level}` : ''}</span>
            {readyDrops > 0 ? (
              <span className="px-1.5 rounded-full bg-[#E11D48] text-white text-[12px]">Free fit!</span>
            ) : (
              <span className="tabular-nums">Level {level}</span>
            )}
          </span>
          <span aria-hidden="true" className="mt-1 block h-1.5 rounded-full bg-[#1E1B18]/12 overflow-hidden">
            <span
              className="block h-full rounded-full bg-[#34C786] transition-[width] duration-700 ease-out"
              style={{ width: `${xpPct}%` }}
            />
          </span>
        </button>
        <button
          type="button"
          onClick={() => onOpen('jobs')}
          className={`h-10 px-5 rounded-lg bg-[#34C786] hover:bg-[#23B574] border-2 border-[#1E1B18] shadow-[1.5px_2px_0_#1E1B18] active:translate-y-[1px] active:shadow-none text-[15px] font-display font-extrabold text-[#151916] whitespace-nowrap cursor-pointer transition-transform ${
            career.jobsDone === 0 ? 'career-nudge' : ''
          }`}
        >
          {career.jobsDone === 0 ? 'First job' : 'Jobs'}
        </button>
      </div>
    </div>
  );
};
