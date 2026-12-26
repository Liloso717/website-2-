/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ArrowDown, Plus } from 'lucide-react';
import { LIQUID_TAB_STYLES, SORTED_FOLDER_SECTIONS } from '../tour/bookingTabs';
import type { BookMeGroupId } from '../tour/types';

interface BookingFolderHudProps {
  onOpenTab: (id: BookMeGroupId) => void;
  onQuickBooking: () => void;
  onPutAway: () => void;
}

/** The Book Me folder's tabs, shown while Biggs holds the folder out. */
export const BookingFolderHud: React.FC<BookingFolderHudProps> = ({ onOpenTab, onQuickBooking, onPutAway }) => (
  <section
    aria-label="Biggs's booking folder"
    className="pointer-events-auto w-full max-w-[400px] rounded-[22px] border border-white/55 bg-[#C3CAD6] shadow-[0_18px_44px_rgba(0,0,0,0.42)]"
  >
    <nav aria-label="Book Me tabs" className="px-2 pt-2 flex flex-col">
      {SORTED_FOLDER_SECTIONS.map(({ group, count, idx }) => {
        const style = LIQUID_TAB_STYLES[group.id];
        return (
          <button
            key={group.id}
            type="button"
            onClick={() => onOpenTab(group.id)}
            style={{
              background: style.gradient,
              borderTop: `1.5px solid ${style.borderColor}`,
              boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.5), 0 -3px 10px rgba(0,0,0,0.24)',
            }}
            className={`relative w-full h-[54px] rounded-t-[16px] px-4 pb-2.5 flex items-center justify-between gap-3 text-white text-left cursor-pointer hover:brightness-110 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white ${
              idx > 0 ? '-mt-[12px]' : ''
            }`}
          >
            <span className="text-[17px] font-extrabold tracking-tight truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]">
              {style.label}
            </span>
            <span className="shrink-0 text-[13px] font-semibold tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]">
              {count} {count === 1 ? 'service' : 'services'}
            </span>
          </button>
        );
      })}
    </nav>
    <div
      className="relative -mt-[12px] rounded-[20px] p-3 flex items-center gap-2 text-[#17130E]"
      style={{ background: 'linear-gradient(142deg, #F2F0E8 0%, #E8DFC8 36%, #D4BF92 72%, #C3A66E 100%)' }}
    >
      <button
        type="button"
        onClick={onQuickBooking}
        className="flex-1 h-12 rounded-full bg-[#191611] hover:bg-[#2b261e] active:scale-[0.98] text-white text-[15px] font-extrabold flex items-center justify-center gap-2 transition-transform cursor-pointer"
      >
        <Plus className="w-4 h-4" strokeWidth={2.6} />
        Quick Booking
      </button>
      <button
        type="button"
        onClick={onPutAway}
        className="h-12 px-4 rounded-full bg-white/70 hover:bg-white active:scale-[0.98] text-[13px] font-bold flex items-center gap-1.5 whitespace-nowrap transition-transform cursor-pointer"
      >
        <ArrowDown className="w-4 h-4" />
        Put away
      </button>
    </div>
  </section>
);
