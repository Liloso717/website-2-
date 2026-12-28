/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { Swords, X, Zap } from 'lucide-react';

/** Iron Meridian is its own page: it's too big to share a phone's memory with the house. */
export const IRON_MERIDIAN_URL = '/games/iron-meridian/index.html';

interface VillaGamePickerProps {
  onStarWarfare: () => void;
  onIronMeridian: () => void;
  onClose: () => void;
}

const CARD =
  'min-h-[104px] rounded-2xl border border-white/25 p-3 text-left text-white flex flex-col justify-between gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';

/** Biggs is on the sofa with the controller: which game? He stays in view above it. */
export const VillaGamePicker: React.FC<VillaGamePickerProps> = ({ onStarWarfare, onIronMeridian, onClose }) => {
  const firstRef = useRef<HTMLButtonElement>(null);
  useEffect(() => firstRef.current?.focus({ preventScroll: true }), []);
  return (
    <section
      role="dialog"
      aria-label="Pick a game for Biggs"
      className="career-fade-in fixed inset-x-0 bottom-0 z-40 px-3 pt-3 bg-[#12101C]/92 rounded-t-3xl"
      style={{ paddingBottom: 'calc(14px + env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="mx-auto max-w-lg">
        <div className="flex items-center justify-between pl-1">
          <h2 className="font-display font-extrabold text-lg text-white">Pick a game</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-11 h-11 rounded-full text-white hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="mt-1 grid grid-cols-2 gap-2.5">
          <button
            ref={firstRef}
            type="button"
            onClick={onStarWarfare}
            className={CARD}
            style={{ background: 'linear-gradient(135deg, #E8620A 0%, #D9560A 40%, #7A2EF0 100%)' }}
          >
            <Swords className="w-6 h-6" />
            <span>
              <span className="block font-display font-extrabold text-[17px] leading-tight">StarWarfare</span>
              <span className="block mt-0.5 text-[13px] font-semibold text-white/90 leading-snug">Quick squad battle</span>
            </span>
          </button>
          <button
            type="button"
            onClick={onIronMeridian}
            className={CARD}
            style={{ background: 'linear-gradient(135deg, #1D3B52 0%, #16283C 55%, #0B1420 100%)' }}
          >
            <Zap className="w-6 h-6" />
            <span>
              <span className="block font-display font-extrabold text-[17px] leading-tight">Iron Meridian</span>
              <span className="block mt-0.5 text-[13px] font-semibold text-white/90 leading-snug">The full war. Turn your phone sideways</span>
            </span>
          </button>
        </div>
      </div>
    </section>
  );
};
