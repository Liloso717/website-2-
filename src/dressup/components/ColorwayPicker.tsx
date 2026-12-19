/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Check, X } from 'lucide-react';
import type { EquippedItem, WardrobeItem } from '../types/wardrobe';
import { getItemPartnerListing } from '../data/wardrobe';
import { getVariantSiblings, swatchBackground } from '../utils/variants';
import { getFitLayerUrl } from '../data/fitLayers';
import { getProductArtUrl } from '../data/productArt';
import { prefetchFitLayerUrls } from '../utils/virtualTryOnEngine';
import { isMobileOrLowMemDevice } from '../utils/mobilePerf';
import { soundEngine } from '../utils/sound';
import { ItemArtwork } from './ItemArtwork';
import { SizeMeasurementsCard } from './SizeMeasurementsCard';

function prefetchVariantAssets(variantId: string): void {
  const urls: string[] = [];
  const fitUrl = getFitLayerUrl(variantId, 'base-1');
  if (fitUrl) urls.push(fitUrl);
  const artUrl = getProductArtUrl(variantId);
  if (artUrl) urls.push(artUrl);
  if (urls.length > 0) prefetchFitLayerUrls(urls);
}

/** Grid of color swatches for one piece; every color is visible at once, no scrolling. */
export const ColorSwatchGrid: React.FC<{
  item: WardrobeItem;
  equippedItems: EquippedItem[];
  onPick: (variant: WardrobeItem) => void;
  size?: number;
}> = ({ item, equippedItems, onPick, size = 40 }) => {
  const worn = new Set(equippedItems.map((e) => e.itemId));
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={`${item.variant?.groupName ?? item.name} colors`}>
      {getVariantSiblings(item).map((v) => {
        const on = worn.has(v.id);
        return (
          <button
            key={v.id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={v.variant?.label ?? v.name}
            title={v.variant?.label ?? v.name}
            onPointerEnter={() => prefetchVariantAssets(v.id)}
            onFocus={() => prefetchVariantAssets(v.id)}
            onClick={() => {
              if (!on) onPick(v);
            }}
            style={{ width: size, height: size, background: swatchBackground(v.variant?.colors ?? ['#ccc']) }}
            className={`relative rounded-full shrink-0 cursor-pointer border-2 transition-transform active:scale-95 ${
              on
                ? 'border-[#0D2F8A] ring-2 ring-[#0D2F8A] ring-offset-2 ring-offset-[#FBF6EC]'
                : 'border-[#1E1B18]/35 shadow-[0_2px_0_rgba(30,27,24,0.25)]'
            }`}
          >
            {on && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#0D2F8A] text-[#8CF7BE] flex items-center justify-center">
                <Check className="w-2.5 h-2.5" strokeWidth={3.5} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

/** Bottom sheet: the piece's picture and all its colors. Tapping a color wears it. */
export const ColorwayPicker: React.FC<{
  item: WardrobeItem | null;
  equippedItems: EquippedItem[];
  onPick: (variant: WardrobeItem) => void;
  /** Takes off the worn color */
  onTakeOff: (worn: WardrobeItem) => void;
  onClose: () => void;
}> = ({ item, equippedItems, onPick, onTakeOff, onClose }) => {
  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  // Warm sibling fit layers in idle time after the sheet opens so every swatch tap is instant
  useEffect(() => {
    if (!item) return;
    const siblings = getVariantSiblings(item);
    const limit = isMobileOrLowMemDevice() ? 6 : siblings.length;
    const urls: string[] = [];
    for (let i = 0; i < Math.min(limit, siblings.length); i++) {
      const fitUrl = getFitLayerUrl(siblings[i].id, 'base-1');
      if (fitUrl) urls.push(fitUrl);
      const artUrl = getProductArtUrl(siblings[i].id);
      if (artUrl) urls.push(artUrl);
    }
    if (urls.length === 0) return;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(() => prefetchFitLayerUrls(urls), { timeout: 600 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(() => prefetchFitLayerUrls(urls), 120);
    return () => window.clearTimeout(timer);
  }, [item]);

  const [selectedSize, setSelectedSize] = useState<string>('L');

  const worn = item
    ? getVariantSiblings(item).find((v) => equippedItems.some((e) => e.itemId === v.id))
    : undefined;
  const shown = worn ?? item;
  const listing = shown ? getItemPartnerListing(shown) : null;

  useEffect(() => {
    if (!listing) return;
    if (!listing.sizes.includes(selectedSize)) {
      const preferred = listing.sizes.includes('L')
        ? 'L'
        : listing.sizes.includes('M')
        ? 'M'
        : listing.sizes[0] ?? 'OS';
      setSelectedSize(preferred);
    }
  }, [listing, selectedSize]);

  if (typeof document === 'undefined') return null;

  const activeSize = listing?.sizes.includes(selectedSize)
    ? selectedSize
    : listing?.sizes[0] ?? 'OS';

  return createPortal(
    <AnimatePresence>
      {item && shown && (
        <>
          <motion.div
            key="cw-scrim"
            className="fixed inset-0 z-[85] bg-[#1E1B18]/20"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.section
            key="cw-sheet"
            role="dialog"
            aria-label={`Pick a color: ${item.variant?.groupName ?? item.name}`}
            className="fixed inset-x-0 bottom-0 z-[86] mx-auto w-full max-w-[520px] rounded-t-[24px] bg-[#FBF6EC] border-2 border-b-0 border-[#1E1B18] shadow-[0_-6px_24px_rgba(30,27,24,0.25)] px-4 pt-2 pb-[max(16px,env(safe-area-inset-bottom))]"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }}
          >
            <div className="mx-auto mb-2 w-10 h-1.5 rounded-full bg-[#1E1B18]/20" aria-hidden />
            <div className="flex items-center gap-3">
              <div className="w-20 h-20 shrink-0 rounded-2xl sims4-btn overflow-hidden flex items-center justify-center">
                <ItemArtwork itemId={shown.id} className="w-full h-full p-1" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[17px] font-extrabold text-[#1B1815] leading-tight">
                  {item.variant?.groupName ?? item.name}
                </div>
                <div className="font-mono-tabular text-[12px] font-extrabold text-[#0D2F8A] uppercase mt-0.5">
                  {worn ? worn.variant?.label : 'Pick a color'}
                </div>
                <div className="text-[12px] text-[#6D5F4D] mt-0.5">
                  {getVariantSiblings(item).length} colors
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close colors"
                className="sims4-btn w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer self-start"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-3">
              <ColorSwatchGrid item={item} equippedItems={equippedItems} onPick={onPick} size={44} />
            </div>

            {/* Instant Size Selector + Auto-Displayed Measurements */}
            {listing && (
              <div className="mt-3 pt-2.5 border-t border-[#1E1B18]/12 space-y-2">
                {listing.sizes.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Select size">
                    <span className="text-[11px] font-mono-tabular font-extrabold uppercase tracking-wider text-[#5E5242] mr-1">
                      Size
                    </span>
                    {listing.sizes.map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => {
                          soundEngine.playTick();
                          setSelectedSize(sz);
                        }}
                        className={`min-w-[34px] h-7 px-2 rounded-lg text-[12px] font-mono-tabular font-extrabold transition-colors cursor-pointer ${
                          activeSize === sz
                            ? 'bg-[#1E1B18] text-white'
                            : 'bg-[#F2E9D8] text-[#1B1815] border border-[#1E1B18]/20 hover:bg-[#E6DAC4]'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                )}
                <SizeMeasurementsCard
                  item={shown}
                  selectedSize={activeSize}
                  theme="cream"
                  compact
                />
              </div>
            )}

            {worn && (
              <button
                type="button"
                onClick={() => {
                  onTakeOff(worn);
                  onClose();
                }}
                className="mt-3 w-full h-10 rounded-xl sims4-btn text-[14px] font-extrabold text-[#1B1815] cursor-pointer"
              >
                Take it off
              </button>
            )}
          </motion.section>
        </>
      )}
    </AnimatePresence>,
    document.body
  );
};
