/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ArrowUpRight, Megaphone, X } from 'lucide-react';
import { VILLA_AD_SPACES, type VillaAd, type VillaAdSpace, type VillaAdSpaceId } from '../../room3d/adSpaces';

interface VillaAdSheetProps {
  spaceId: VillaAdSpaceId;
  /** The ads that are up now */
  ads: VillaAd[];
  onSelect: (spaceId: VillaAdSpaceId) => void;
  onVisit: (href: string) => void;
  /** Biggs pulls his folder out and takes the booking down, with this space already filled in */
  onBook?: (space: VillaAdSpace) => void;
  /** The longer sponsor form, which takes a logo and a website */
  onSendArtwork?: (placement: string) => void;
  onClose: () => void;
}

/** Opens when a billboard or sign is tapped: who's on it, and how to rent it. The view stays live above it. */
export const VillaAdSheet: React.FC<VillaAdSheetProps> = ({ spaceId, ads, onSelect, onVisit, onBook, onSendArtwork, onClose }) => {
  const space = VILLA_AD_SPACES.find((s) => s.id === spaceId) ?? VILLA_AD_SPACES[0];
  const ad = ads.find((a) => a.spaceId === space.id);
  // The one button that leaves the house names where it's going
  let visitHost = '';
  try {
    visitHost = ad?.websiteUrl ? new URL(ad.websiteUrl).hostname.replace(/^www\./, '') : '';
  } catch {
    visitHost = '';
  }

  return (
    <section
      role="dialog"
      aria-label={space.label}
      className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-lg rounded-t-2xl sm:rounded-2xl sm:bottom-4 border-2 border-[#E5C158] bg-[#FAF3E1] text-[#1B1815] shadow-[0_-12px_40px_rgba(0,0,0,0.3)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] select-text"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {ad && <p className="text-xs font-semibold text-[#6B6354]">Sponsored</p>}
          <h2 className="text-lg font-extrabold leading-tight break-words">{ad ? ad.brandName : space.label}</h2>
          <p className="mt-0.5 text-sm text-[#4A4439]">{ad ? ad.tagline || space.label : space.where}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="w-11 h-11 -mt-1 -mr-1 rounded-full bg-[#0C3A3D] text-white flex items-center justify-center shrink-0 active:scale-95 transition-transform cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label="Ad spaces">
        {VILLA_AD_SPACES.map((s) => {
          const picked = s.id === space.id;
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={picked}
              onClick={() => onSelect(s.id)}
              className={`min-h-[52px] px-2 py-1.5 rounded-xl border-2 text-left cursor-pointer transition-colors ${
                picked ? 'border-[#0C3A3D] bg-white' : 'border-[#E2D8BF] bg-transparent hover:bg-white/60'
              }`}
            >
              <span className="block text-[13px] font-bold leading-tight">{s.label}</span>
              <span className="block text-xs text-[#4A4439]">{ads.some((a) => a.spaceId === s.id) ? 'Taken' : 'Open'}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-col sm:flex-row gap-2">
        {ad?.websiteUrl && (
          <button
            type="button"
            onClick={() => onVisit(ad.websiteUrl!)}
            aria-label={visitHost ? `Visit ${visitHost}, leaves the house` : 'Visit website, leaves the house'}
            className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#0C3A3D] hover:bg-[#114a4e] text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <span className="min-w-0">
              <span className="block truncate">{visitHost ? `Visit ${visitHost}` : 'Visit website'}</span>
              <span className="block text-xs font-semibold text-white/75">Leaves the house</span>
            </span>
            <ArrowUpRight className="w-4 h-4 shrink-0" />
          </button>
        )}
        {onBook && (
          <button
            type="button"
            onClick={() => onBook(space)}
            className={`flex-1 min-h-[48px] px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer ${
              ad?.websiteUrl
                ? 'border-2 border-[#0C3A3D] text-[#0C3A3D] hover:bg-white'
                : 'bg-[#0C3A3D] hover:bg-[#114a4e] text-white'
            }`}
          >
            <Megaphone className="w-4 h-4" />
            <span>{ad ? 'Book it next' : 'Advertise here'}</span>
          </button>
        )}
      </div>
      {onSendArtwork && (
        <button
          type="button"
          onClick={() => onSendArtwork(space.placement)}
          className="mt-1 w-full min-h-[44px] text-sm font-bold text-[#0C3A3D] underline underline-offset-4 cursor-pointer"
        >
          Got a logo ready? Send it with the full form
        </button>
      )}
    </section>
  );
};
