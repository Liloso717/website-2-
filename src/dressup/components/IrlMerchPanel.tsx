/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Check, ChevronRight, ShoppingBag, Sparkles } from 'lucide-react';
import { getItemPartnerListing, PRINTFUL_STORE_URL, WARDROBE_ITEMS } from '../data/wardrobe';
import { isOfficialMerchItem } from '../data/productArt';
import type { IrlModelLook } from '../data/irlModels';
import type { WardrobeItem } from '../types/wardrobe';
import type { IrlCheckoutSelection } from './IrlModelStage';
import { ItemArtwork } from './ItemArtwork';

interface IrlMerchPanelProps {
  look: IrlModelLook;
  wornItemIds: string[];
  onBuyIrlItems: (selection: IrlCheckoutSelection) => void;
  onWear: (item: WardrobeItem) => void;
  onTickSound: () => void;
}

const STORE_LINK = `${PRINTFUL_STORE_URL}/?utm_source=thewclubbiggs&utm_medium=site&utm_campaign=irl_panel`;

/**
 * Right-side panel on the IRL model: every official Printful piece with a size
 * picker, Buy (opens the site invoice with that size) and Wear (puts the virtual
 * piece on the model). Starts as a slim tab on phones so the model stays visible.
 */
export const IrlMerchPanel: React.FC<IrlMerchPanelProps> = ({
  look,
  wornItemIds,
  onBuyIrlItems,
  onWear,
  onTickSound,
}) => {
  const merch = useMemo(
    () =>
      WARDROBE_ITEMS.filter((item) => isOfficialMerchItem(item.id)).map((item) => ({
        item,
        listing: getItemPartnerListing(item),
      })),
    []
  );
  const [open, setOpen] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : false
  );
  const [sizes, setSizes] = useState<Record<string, string>>({});

  if (merch.length === 0) return null;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          onTickSound();
          setOpen(true);
        }}
        aria-label="Open official merch: pick a size and buy"
        onPointerDown={(e) => e.stopPropagation()}
        className="pointer-events-auto absolute right-0 top-1/2 -translate-y-1/2 z-[40] flex flex-col items-center gap-1.5 py-3 px-1.5 rounded-l-xl bg-[#0D2F8A] text-[#8CF7BE] shadow-[0_6px_18px_rgba(13,47,138,0.35)] cursor-pointer"
      >
        <ShoppingBag className="w-4 h-4" />
        <span className="[writing-mode:vertical-rl] rotate-180 text-[12px] font-extrabold tracking-wide">
          Merch · {merch.length}
        </span>
      </button>
    );
  }

  return (
    <aside
      aria-label="Official W Club merch: pick your size and buy"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className="pointer-events-auto absolute right-1.5 top-1.5 bottom-1.5 z-[40] w-[min(272px,78%)] flex flex-col rounded-2xl bg-white/97 border-2 border-[#0D2F8A] shadow-[0_10px_28px_rgba(13,47,138,0.28)] overflow-hidden"
    >
      <div className="shrink-0 px-3 py-2 border-b border-[#0D2F8A]/15 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h4 className="font-display font-extrabold text-[14px] text-[#0D2F8A] leading-tight truncate">
            Official W Club Merch
          </h4>
          <p className="text-[11px] font-semibold text-[#3B4E86] leading-tight truncate">
            Pick size · Buy · get your invoice
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            onTickSound();
            setOpen(false);
          }}
          aria-label="Hide merch panel"
          className="shrink-0 w-9 h-9 rounded-full hover:bg-[#EEF3FF] flex items-center justify-center text-[#0D2F8A] cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 space-y-2">
        {merch.map(({ item, listing }) => {
          const chosenSize = sizes[item.id] ?? listing.sizes[0] ?? 'OS';
          const isWorn = wornItemIds.includes(item.id);
          return (
            <div key={item.id} className="rounded-xl bg-[#F5F7FF] border border-[#0D2F8A]/12 p-2">
              <div className="flex items-center gap-2">
                <div className="w-14 h-14 rounded-lg bg-white p-1 flex items-center justify-center shrink-0">
                  <ItemArtwork itemId={item.id} className="w-full h-full" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] font-bold text-[#111111] leading-snug line-clamp-2">
                    {item.variant ? `${item.variant.groupName} · ${item.variant.label}` : item.name}
                  </div>
                  <div className="font-mono text-[12px] font-extrabold text-[#0D2F8A] tabular-nums mt-0.5">
                    ${item.price.toFixed(2)}
                  </div>
                </div>
              </div>

              <div
                role="radiogroup"
                aria-label={`Size for ${item.name}`}
                className="mt-1.5 flex items-center gap-1 flex-wrap"
              >
                {listing.sizes.map((size) => {
                  const active = chosenSize === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        onTickSound();
                        setSizes((prev) => ({ ...prev, [item.id]: size }));
                      }}
                      className={`h-8 min-w-[32px] px-1.5 rounded-md text-[12px] font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0D2F8A] text-white'
                          : 'bg-white text-[#1F2A4D] border border-[#0D2F8A]/15 hover:bg-[#E6ECFB]'
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onBuyIrlItems({
                      look,
                      itemIds: [item.id],
                      sizes: { [item.id]: chosenSize },
                    })
                  }
                  className="flex-1 h-10 px-2 rounded-lg bg-[#0D2F8A] hover:bg-[#061D5C] text-white text-[12px] font-extrabold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                  <span>Buy · {chosenSize}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (isWorn) return;
                    onTickSound();
                    onWear(item);
                  }}
                  aria-pressed={isWorn}
                  className={`h-10 px-2.5 rounded-lg border text-[12px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                    isWorn
                      ? 'bg-[#E6F7EE] border-[#1F7A4D]/40 text-[#125132]'
                      : 'bg-white border-[#0D2F8A]/25 text-[#0D2F8A] hover:bg-[#EEF3FF]'
                  }`}
                >
                  {isWorn ? <Check className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>{isWorn ? 'On' : 'Wear'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <a
        href={STORE_LINK}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => onTickSound()}
        className="shrink-0 h-10 border-t border-[#0D2F8A]/15 text-[12px] font-bold text-[#0D2F8A] hover:bg-[#EEF3FF] inline-flex items-center justify-center gap-1 transition-colors"
      >
        <span>See the full Printful store</span>
        <ArrowUpRight className="w-3.5 h-3.5" />
      </a>
    </aside>
  );
};
