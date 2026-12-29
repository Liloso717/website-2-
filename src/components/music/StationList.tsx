/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { CLUB_STATIONS, playStation, stopStation, useStation, type StationOrigin } from '../../services/stationPlayer';

/** The stations, side by side. Tap one to turn it on, and again to turn it off. */
export const StationList: React.FC<{ onPick?: () => void; className?: string; origin?: StationOrigin }> = ({ onPick, className = '', origin = 'house' }) => {
  const { station } = useStation();
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = listRef.current;
    const chip = list?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (list && chip) list.scrollTo({ left: chip.offsetLeft - (list.clientWidth - chip.offsetWidth) / 2, behavior: 'smooth' });
  }, [station]);

  return (
    <div ref={listRef} role="group" aria-label="Radio stations" className={`relative flex gap-1.5 overflow-x-auto no-scrollbar ${className}`}>
      {CLUB_STATIONS.map((s) => {
        const on = s.id === station?.id;
        return (
          <button
            key={s.id}
            type="button"
            aria-pressed={on}
            onClick={() => {
              onPick?.();
              if (on) stopStation();
              else playStation(s.id, origin);
            }}
            className={`min-h-[46px] px-3 rounded-lg shrink-0 text-left cursor-pointer active:scale-[0.98] transition-transform ${
              on ? 'bg-white text-[#12181F]' : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            <span className="flex items-center gap-1.5 text-[13px] font-bold leading-tight whitespace-nowrap">
              <span aria-hidden="true" className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
              {s.name}
            </span>
            <span className={`block text-xs leading-tight whitespace-nowrap ${on ? 'text-[#12181F]/75' : 'text-white/70'}`}>{s.note}</span>
          </button>
        );
      })}
    </div>
  );
};
