/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { ArrowDown, ChevronRight, Plus } from 'lucide-react';
import { BOOK_ME_PRESETS } from '../tour/bookingPresets';
import { LIQUID_TAB_STYLES, SORTED_FOLDER_SECTIONS } from '../tour/bookingTabs';
import type { BookMeGroupId, BookMePresetItem } from '../tour/types';

interface BookingFolderHudProps {
  openTab: BookMeGroupId | null;
  /** Null folds the open tab away */
  onOpenTab: (id: BookMeGroupId | null) => void;
  onPickService: (service: BookMePresetItem) => void;
  onQuickBooking: () => void;
  onPutAway: () => void;
}

/**
 * The Book Me folder's tabs, shown while Biggs holds the folder out. One low row, because the big
 * folder is the one in his hands. A tab opens right here, so the villa and the camera stay put.
 */
export const BookingFolderHud: React.FC<BookingFolderHudProps> = ({
  openTab,
  onOpenTab,
  onPickService,
  onQuickBooking,
  onPutAway,
}: BookingFolderHudProps) => {
  const listRef = useRef<HTMLUListElement | null>(null);
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [openTab]);

  return (
    <section
      aria-label="Biggs's booking folder"
      className="pointer-events-auto w-full max-w-[440px] rounded-[18px] shadow-[0_10px_30px_rgba(0,0,0,0.36)]"
    >
      <nav aria-label="Book Me tabs" className="px-1.5 grid grid-cols-5 gap-1">
        {SORTED_FOLDER_SECTIONS.map(({ group, count }) => {
          const style = LIQUID_TAB_STYLES[group.id];
          return (
            <button
              key={group.id}
              type="button"
              onClick={() => onOpenTab(openTab === group.id ? null : group.id)}
              aria-expanded={openTab === group.id}
              aria-label={`${style.label}, ${count} ${count === 1 ? 'service' : 'services'}`}
              style={{
                background: style.gradient,
                borderTop: `1.5px solid ${style.borderColor}`,
                boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.5)',
              }}
              className={`min-w-0 h-[54px] pb-2 rounded-t-[13px] flex flex-col items-center justify-center gap-0.5 text-white leading-none cursor-pointer hover:brightness-110 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white [text-shadow:0_1px_2px_rgba(0,0,0,0.4)] transition-[translate,filter] duration-200 motion-reduce:transition-none ${
                openTab === null ? '' : openTab === group.id ? '-translate-y-1.5' : 'brightness-[0.72]'
              }`}
            >
              <span className="text-[13px] font-extrabold tracking-tight whitespace-nowrap">{style.label}</span>
              <span className="text-[11px] font-semibold tabular-nums">{count}</span>
            </button>
          );
        })}
      </nav>
      {openTab && (
        <div className="relative -mt-2 rounded-t-[18px] p-1.5 pb-3.5" style={{ background: LIQUID_TAB_STYLES[openTab].gradient }}>
          <ul
            ref={listRef}
            aria-label={`${LIQUID_TAB_STYLES[openTab].label} services`}
            className="max-h-[min(138px,24dvh)] sm:max-h-[260px] overflow-y-auto overscroll-contain rounded-[13px] bg-[#FBF9F4] text-[#17130E] divide-y divide-black/10"
          >
            {BOOK_ME_PRESETS.filter((service) => service.group === openTab).map((service) => (
              <li key={service.value}>
                <button
                  type="button"
                  onClick={() => onPickService(service)}
                  className="w-full min-h-[54px] px-3.5 py-2 flex items-center gap-2 text-left cursor-pointer hover:bg-black/5 active:bg-black/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#17130E]"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-bold leading-tight">{service.label}</span>
                    <span className="block text-[12.5px] leading-snug text-[#5C554A] truncate">{service.detail}</span>
                  </span>
                  <ChevronRight className="w-4 h-4 shrink-0 text-[#5C554A]" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div
        className="relative -mt-2 rounded-[18px] p-2 flex items-center gap-2 text-[#17130E]"
        style={{ background: 'linear-gradient(142deg, #F2F0E8 0%, #E8DFC8 36%, #D4BF92 72%, #C3A66E 100%)' }}
      >
        <button
          type="button"
          onClick={onQuickBooking}
          className="flex-1 h-11 rounded-full bg-[#191611] hover:bg-[#2b261e] active:scale-[0.98] text-white text-[15px] font-extrabold flex items-center justify-center gap-2 transition-transform cursor-pointer"
        >
          <Plus className="w-4 h-4" strokeWidth={2.6} />
          Quick Booking
        </button>
        <button
          type="button"
          onClick={onPutAway}
          className="h-11 px-4 rounded-full bg-white/70 hover:bg-white active:scale-[0.98] text-[13px] font-bold flex items-center gap-1.5 whitespace-nowrap transition-transform cursor-pointer"
        >
          <ArrowDown className="w-4 h-4" />
          Put away
        </button>
      </div>
    </section>
  );
};
