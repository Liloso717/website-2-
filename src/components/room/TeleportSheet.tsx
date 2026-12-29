/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { TELEPORT_DESTINATIONS } from '../../room3d/cityNav';

interface TeleportSheetProps {
  /** In a car the car comes too; on foot he lands on the path/plaza */
  inCar: boolean;
  onPick: (id: string) => void;
  onClose: () => void;
  onTriggerHaptic?: (ms: number) => void;
}

/**
 * Easy teleport: one tap on a place and Biggs is there. Home is first and
 * biggest — no walking home across Nashville.
 */
export const TeleportSheet: React.FC<TeleportSheetProps> = ({ inCar, onPick, onClose, onTriggerHaptic }) => (
  <div
    className="pointer-events-auto fixed inset-x-3 bottom-[max(5.5rem,calc(env(safe-area-inset-bottom)+5rem))] z-40 mx-auto max-w-md rounded-3xl bg-[#0C3A3D]/97 border border-[#D8B15A]/50 shadow-[0_18px_48px_rgba(0,0,0,0.55)] text-white overflow-hidden"
    role="dialog"
    aria-modal="true"
    aria-label="Teleport destinations"
    onPointerDown={(e) => e.stopPropagation()}
  >
    <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-[#D8B15A]/25">
      <div className="min-w-0">
        <div className="text-base font-extrabold leading-tight">⚡ Teleport</div>
        <div className="text-[11px] font-bold text-[#F4D482] leading-tight">
          {inCar ? 'Tap a place — you and the car land there' : 'Tap a place — Biggs lands there'}
        </div>
      </div>
      <button
        type="button"
        aria-label="Close teleport"
        onClick={onClose}
        className="shrink-0 min-h-[44px] min-w-[44px] rounded-full bg-white/10 text-white text-base font-bold cursor-pointer active:scale-95"
      >
        ×
      </button>
    </div>
    <div className="max-h-[52dvh] overflow-y-auto overscroll-contain p-2 grid grid-cols-2 gap-1.5">
      {TELEPORT_DESTINATIONS.map((dest, i) => (
        <button
          key={dest.id}
          type="button"
          onClick={() => {
            onTriggerHaptic?.(10);
            onPick(dest.id);
          }}
          className={`min-h-[52px] rounded-2xl px-3 text-left cursor-pointer active:scale-[0.98] ${
            i === 0
              ? 'col-span-2 bg-[#D8B15A] text-[#0C3A3D] text-base font-extrabold text-center'
              : 'bg-white/10 hover:bg-white/16 text-white text-[13px] font-bold'
          }`}
        >
          {i === 0 ? dest.name : `⚡ ${dest.name}`}
        </button>
      ))}
    </div>
  </div>
);
