/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Coins, DollarSign, Users, Zap } from 'lucide-react';
import {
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
  onOpen: (tab: 'jobs' | 'ladder' | 'top100') => void;
}

/** Slim career top bar: Money · W's · Fans · Level (+XP bar, ladder rung) · Energy. */
export const CareerHud: React.FC<CareerHudProps> = ({ career, availableWs, msToBolt, onOpen }) => {
  const { level, intoLevel, needed } = levelFromXp(career.xp);
  const tier = tierForLevel(level);
  const xpPct = Math.min(100, Math.round((intoLevel / needed) * 100));
  const full = career.energy >= tier.maxEnergy;

  const pill =
    'h-9 min-w-0 inline-flex items-center gap-1 pl-0.5 pr-1.5 sm:pl-1 sm:pr-2.5 rounded-full bg-[#061D5C] text-white text-[12px] sm:text-[13px] font-bold tabular-nums cursor-pointer hover:bg-[#0A2770] transition-colors';
  const icon = 'w-6 h-6 sm:w-7 sm:h-7 shrink-0 rounded-full flex items-center justify-center';

  return (
    <div
      role="group"
      aria-label="Career stats"
      className="shrink-0 w-full rounded-2xl bg-[#0D2F8A] border-2 border-[#061D5C] px-1 py-1 sm:px-1.5 sm:py-1.5 grid grid-cols-5 gap-1 sm:gap-1.5"
    >
      <button type="button" onClick={() => onOpen('jobs')} className={pill} aria-label={`Money ${formatMoney(career.money)}. Open jobs`}>
        <span className={`${icon} bg-[#34C786] text-[#063B24]`}>
          <DollarSign className="w-4 h-4" />
        </span>
        <span className="truncate">{formatMoney(career.money, true).replace('$', '')}</span>
      </button>

      <button type="button" onClick={() => onOpen('jobs')} className={pill} aria-label={`${availableWs} W's. Open jobs`}>
        <span className={`${icon} bg-[#FFD23F] text-[#4A3500]`}>
          <Coins className="w-4 h-4" />
        </span>
        <span className="truncate">
          {availableWs >= 10000 ? `${Math.round(availableWs / 1000)}K` : availableWs.toLocaleString()}
        </span>
      </button>

      <button
        type="button"
        onClick={() => onOpen('top100')}
        className={pill}
        aria-label={`${career.fans.toLocaleString()} fans. Open the Top 100`}
      >
        <span className={`${icon} bg-[#C9A7F5] text-[#26215C]`}>
          <Users className="w-4 h-4" />
        </span>
        <span className="truncate">{formatFans(career.fans)}</span>
      </button>

      <button
        type="button"
        onClick={() => onOpen('ladder')}
        className={pill}
        aria-label={`Level ${level}, ${tier.name}. ${intoLevel} of ${needed} XP. Open the fame ladder`}
      >
        <span className={`${icon} bg-[#F09595] text-[#501313] font-black text-[12px]`}>{tier.id}</span>
        <span className="flex-1 min-w-0 flex flex-col gap-0.5 items-start">
          <span className="leading-none">Lv {level}</span>
          <span className="w-full h-1.5 rounded-full bg-[#24408F] overflow-hidden" aria-hidden="true">
            <span className="block h-full bg-[#8CF7BE]" style={{ width: `${xpPct}%` }} />
          </span>
        </span>
      </button>

      <button
        type="button"
        onClick={() => onOpen('jobs')}
        className={pill}
        aria-label={`Energy ${career.energy} of ${tier.maxEnergy}${full ? ', full' : `, next bolt in ${formatCountdown(msToBolt)}`}. Open jobs`}
      >
        <span className={`${icon} bg-[#85B7EB] text-[#042C53]`}>
          <Zap className="w-4 h-4" />
        </span>
        <span className="flex flex-col items-start leading-none min-w-0">
          <span>
            {career.energy}/{tier.maxEnergy}
          </span>
          {!full && <span className="text-[11px] font-semibold text-[#B5D4F4] mt-0.5">{formatCountdown(msToBolt)}</span>}
        </span>
      </button>
    </div>
  );
};

