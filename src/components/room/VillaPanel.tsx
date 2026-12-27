/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { X } from 'lucide-react';

interface VillaPanelProps {
  title: string;
  label: string;
  /** Fills the screen and hides the title bar */
  fullscreen?: boolean;
  /** Extra classes for the scrolling area */
  bodyClassName?: string;
  /** Looks like Biggs's phone: teal shell, gold rim and an earpiece */
  phone?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

/** Opens part of the site over the 3D villa, with a way back to the same spot. */
export const VillaPanel: React.FC<VillaPanelProps> = ({
  title,
  label,
  fullscreen = false,
  bodyClassName = '',
  phone = false,
  onClose,
  children,
}) => (
  <div
    data-villa-panel="true"
    className={`fixed inset-0 z-40 flex justify-center ${fullscreen ? '' : 'items-end sm:items-center sm:p-4'}`}
  >
    <div aria-hidden="true" onClick={onClose} className="absolute inset-0 bg-[#1B1815]/55" />
    <section
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className={`relative z-10 w-full flex flex-col overflow-hidden bg-[#F4EEE0] text-[#1B1815] select-text ${
        fullscreen
          ? 'h-[100dvh]'
          : `max-w-6xl h-[calc(100dvh-6px)] sm:h-[95dvh] shadow-[0_20px_56px_rgba(0,0,0,0.48)] ${
              phone
                ? 'rounded-t-[30px] sm:rounded-[30px] border-[5px] border-[#17757A] ring-2 ring-[#D8B15A]'
                : 'rounded-t-2xl sm:rounded-2xl border-2 border-[#E5C158]'
            }`
      }`}
    >
      {!fullscreen && (
        <div
          className={`relative shrink-0 pl-4 pr-2 border-b flex items-center justify-between gap-3 ${
            phone ? 'pt-3.5 pb-1.5 bg-[#17757A] border-[#0C3A3D] text-white' : 'py-1.5 bg-[#FAF3E1] border-[#E5C158]/60'
          }`}
        >
          {phone && (
            <span
              aria-hidden="true"
              className="absolute top-1.5 left-1/2 -translate-x-1/2 w-14 h-1 rounded-full bg-[#D8B15A]"
            />
          )}
          <h2 className="text-sm font-extrabold truncate">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] sm:min-h-[38px] px-3.5 rounded-full bg-[#0C3A3D] hover:bg-[#114a4e] active:scale-95 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 transition-transform cursor-pointer whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" />
            <span>Back to villa</span>
          </button>
        </div>
      )}
      <div
        className={`flex-1 min-h-0 ${
          fullscreen ? '' : `overflow-y-auto overscroll-y-contain p-1.5 sm:p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] ${bodyClassName}`
        }`}
      >
        {children}
      </div>
    </section>
  </div>
);
