/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Shirt } from 'lucide-react';
import type { SuitColorwayId } from '../dressup/types/wardrobe';
import { LookbookFigureThumb } from '../dressup/components/LookbookFigureThumb';
import { buildEquippedItemsForSocialFit } from '../utils/socialFitBridge';

/**
 * Instagram-style "wardrobe" posts for a WClub Social profile: each tile is a
 * white 4:5 card with a big serif name, a small "wardrobe" under it, and a
 * line-up of the member's dress-up fits standing side by side.
 */

export interface WardrobeFit {
  id: string;
  name: string;
  itemIds: string[];
  colorwayId?: SuitColorwayId;
}

const FITS_PER_TILE = 4;

export const WardrobeTitle: React.FC<{ name: string; small?: boolean }> = ({ name, small }) => (
  <div className="text-center leading-none pt-1.5 px-1">
    <div
      className={`font-semibold tracking-[-0.03em] text-[#111111] truncate ${
        small ? 'text-[13px] sm:text-[15px]' : 'text-[16px] sm:text-[19px] md:text-[22px]'
      }`}
      style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
    >
      {name}
    </div>
    <div
      className="text-[8.5px] sm:text-[10px] text-[#111111] -mt-0.5 tracking-wide"
      style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
    >
      wardrobe
    </div>
  </div>
);

export const WardrobeTile: React.FC<{
  title: string;
  fits: WardrobeFit[];
  onOpen?: () => void;
}> = ({ title, fits, onOpen }) => (
  <button
    type="button"
    onClick={onOpen}
    className="relative aspect-[4/5] bg-white overflow-hidden flex flex-col cursor-pointer text-left transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#111111]"
    aria-label={`${title} wardrobe, ${fits.length} fit${fits.length === 1 ? '' : 's'}`}
  >
    <WardrobeTitle name={title} />
    <div className="flex-1 min-h-0 flex items-end justify-center -space-x-[9%] px-0.5 pb-0.5">
      {fits.map((fit) => (
        <div key={fit.id} className="h-[94%] flex-1 min-w-0 flex items-end justify-center">
          <LookbookFigureThumb
            equippedItems={buildEquippedItemsForSocialFit(fit.itemIds)}
            colorwayId={fit.colorwayId || 'chocolate'}
            alt={fit.name}
            className="h-full max-w-none"
          />
        </div>
      ))}
    </div>
  </button>
);

export const ProfileWardrobeGrid: React.FC<{
  displayName: string;
  fits: WardrobeFit[];
  isOwnProfile: boolean;
  onOpenFit?: (fit: WardrobeFit) => void;
  onMakeFit?: () => void;
}> = ({ displayName, fits, isOwnProfile, onOpenFit, onMakeFit }) => {
  if (fits.length === 0) {
    return (
      <div className="p-6 sm:p-8 text-center space-y-2.5 pb-16">
        <Shirt className="w-7 h-7 text-neutral-300 mx-auto" />
        <div className="text-sm font-bold text-[#111111]">No fits yet</div>
        <p className="text-xs text-neutral-500 max-w-xs mx-auto">
          {isOwnProfile
            ? 'Save looks in the Dress-Up game or post a fit, and your wardrobe shows up here.'
            : `${displayName} hasn't shared any fits yet.`}
        </p>
        {isOwnProfile && onMakeFit && (
          <button
            type="button"
            onClick={onMakeFit}
            className="min-h-[44px] px-5 rounded-lg bg-[#0095F6] hover:bg-[#1877F2] text-white text-xs font-bold cursor-pointer transition-colors"
          >
            Make a fit
          </button>
        )}
      </div>
    );
  }

  const tiles: WardrobeFit[][] = [];
  for (let i = 0; i < fits.length; i += FITS_PER_TILE) tiles.push(fits.slice(i, i + FITS_PER_TILE));

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-[2px] sm:gap-1 bg-neutral-200 sm:bg-neutral-100 pb-16">
      {tiles.map((group, i) => (
        <WardrobeTile
          key={group.map((f) => f.id).join('|') || i}
          title={displayName}
          fits={group}
          onOpen={onOpenFit ? () => onOpenFit(group[0]) : undefined}
        />
      ))}
    </div>
  );
};
