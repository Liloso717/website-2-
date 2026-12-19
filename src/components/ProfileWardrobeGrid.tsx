/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Shirt } from 'lucide-react';
import type { SuitColorwayId } from '../dressup/types/wardrobe';
import { LookbookFigureThumb } from '../dressup/components/LookbookFigureThumb';
import { CrayonTileButton } from '../dressup/components/CrayonTileButton';
import { buildEquippedItemsForSocialFit } from '../utils/socialFitBridge';

/**
 * Instagram-style "wardrobe" posts for a WClub Social profile: each tile is a
 * warm paper 4:5 card with a big serif name, a small "wardrobe" under it, and a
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
      className={`font-semibold tracking-[-0.03em] text-[#1B1815] truncate ${
        small ? 'text-[13px] sm:text-[15px]' : 'text-[16px] sm:text-[19px] md:text-[22px]'
      }`}
      style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
    >
      {name}
    </div>
    <div
      className="text-[8.5px] sm:text-[10px] text-[#5C5346] -mt-0.5 tracking-wide"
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
    className="relative aspect-[4/5] bg-[#FFFDF7] border border-[#1E1B18]/15 hover:border-[#1E1B18] overflow-hidden flex flex-col cursor-pointer text-left transition-all hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1E1B18]"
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
      <div className="p-6 sm:p-8 text-center space-y-3 pb-16 bg-[#FFFDF7]/90">
        <div className="w-12 h-12 rounded-xl bg-[#FFD23F] border-2 border-[#1E1B18] shadow-[2px_3px_0_#1E1B18] flex items-center justify-center mx-auto">
          <Shirt className="w-6 h-6 text-[#1B1815]" />
        </div>
        <div className="text-sm font-extrabold text-[#1B1815]">No fits yet</div>
        <p className="text-xs text-[#5C5346] max-w-xs mx-auto">
          {isOwnProfile
            ? 'Save looks in the Dress-Up game or post a fit, and your wardrobe shows up here.'
            : `${displayName} hasn't shared any fits yet.`}
        </p>
        {isOwnProfile && onMakeFit && (
          <CrayonTileButton tileColor="mint" compact onClick={onMakeFit}>
            Make a fit
          </CrayonTileButton>
        )}
      </div>
    );
  }

  const tiles: WardrobeFit[][] = [];
  for (let i = 0; i < fits.length; i += FITS_PER_TILE) tiles.push(fits.slice(i, i + FITS_PER_TILE));

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-[2px] sm:gap-1.5 p-[2px] sm:p-1.5 bg-[#FAF3E1]/80 pb-16">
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
