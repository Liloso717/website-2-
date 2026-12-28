/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { BAR_NAME, HOUSE_MENU, type HouseMenuId } from '../../room3d/houseMenu';

interface HouseMenuSheetProps {
  /** Left off the list, for anything the site doesn't have right now */
  hidden: HouseMenuId[];
  onPick: (id: HouseMenuId) => void;
  onClose: () => void;
}

/** The menu on the rooftop bar: everything in the house, and Biggs goes to whatever's picked. */
export const HouseMenuSheet: React.FC<HouseMenuSheetProps> = ({ hidden, onPick, onClose }) => {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => closeRef.current?.focus({ preventScroll: true }), []);

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center sm:p-4">
      <div aria-hidden="true" onClick={onClose} className="absolute inset-0 bg-[#0b2325]/45" />
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`${BAR_NAME} menu`}
        className="relative w-full max-w-xl max-h-[82dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border-2 border-[#D9AB4E] bg-[#FBF5E6] text-[#1B1815] shadow-[0_-12px_40px_rgba(0,0,0,0.35)]"
      >
        <header className="shrink-0 flex items-start justify-between gap-3 pl-5 pr-3 pt-4 pb-3 border-b border-[#D9AB4E]/60">
          <div className="min-w-0">
            <h2 className="text-3xl leading-none font-extrabold text-[#0C3A3D]" style={{ fontFamily: "Syne, 'Plus Jakarta Sans', system-ui, sans-serif" }}>
              Menu
            </h2>
            <p className="mt-1.5 text-sm font-semibold text-[#6B5A37]">{BAR_NAME}</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close the menu"
            className="w-11 h-11 rounded-full bg-[#0C3A3D] text-white flex items-center justify-center shrink-0 active:scale-95 transition-transform cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain px-3 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {HOUSE_MENU.map(({ title, items }) => {
            const shown = items.filter((item) => !hidden.includes(item.id));
            if (shown.length === 0) return null;
            return (
              <div key={title} className="pt-3">
                <h3 className="px-2 text-base font-extrabold text-[#B34A19]">{title}</h3>
                <ul className="mt-0.5">
                  {shown.map(({ id, name, note }) => (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => onPick(id)}
                        className="w-full min-h-[48px] px-2 rounded-lg flex items-baseline gap-2 py-3 text-left hover:bg-[#0C3A3D]/8 active:bg-[#0C3A3D]/12 focus-visible:outline-2 focus-visible:outline-[#0C3A3D] cursor-pointer"
                      >
                        <span className="text-[15px] font-bold whitespace-nowrap">{name}</span>
                        <span aria-hidden="true" className="flex-1 min-w-3 border-b-2 border-dotted border-[#C9B88D] translate-y-[-3px]" />
                        <span className="text-[13px] text-[#574E3D] text-right">{note}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
