/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import { ExternalLink, ShoppingBag } from 'lucide-react';
import { PRINTFUL_STORE_URL, WARDROBE_ITEMS } from '../data/wardrobe';
import { getProductPhotoUrl } from '../data/productArt';
import { swatchBackground } from '../utils/variants';

const STORE_LINK = `${PRINTFUL_STORE_URL}/?utm_source=thewclubbiggs&utm_medium=site&utm_campaign=rack_shelf`;

interface PrintfulMerchShelfProps {
  onTickSound?: () => void;
}

/**
 * Official merch shelf shown above the 3D order rack: every Printful store
 * product as a tappable card, plus a button that opens the full store.
 */
export const PrintfulMerchShelf: React.FC<PrintfulMerchShelfProps> = ({ onTickSound }) => {
  const products = useMemo(
    () => WARDROBE_ITEMS.filter((item) => item.id.startsWith('wcb-printful-') && item.affiliateUrl),
    []
  );

  if (products.length === 0) return null;

  return (
    <section
      aria-label="Official W Club merch on Printful"
      className="shrink-0 w-full bg-white border-b-2 border-[#0D2F8A] px-3 sm:px-5 pt-2.5 pb-3"
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="min-w-0">
          <h3 className="font-display font-extrabold text-sm sm:text-base text-[#061D5C] leading-tight truncate">
            Official Merch Drop
          </h3>
          <p className="text-[12px] font-semibold text-[#1D4ED8] leading-tight truncate">
            Printed &amp; shipped by Printful · tap a piece to shop it
          </p>
        </div>
        <a
          href={STORE_LINK}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onTickSound?.()}
          className="shrink-0 inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full bg-[#0D2F8A] hover:bg-[#061D5C] text-[#8CF7BE] text-[13px] font-extrabold whitespace-nowrap transition-colors"
        >
          <ShoppingBag className="w-4 h-4" />
          <span>Shop the Store</span>
        </a>
      </div>

      <ul className="flex gap-2.5 overflow-x-auto snap-x snap-mandatory -mx-3 px-3 sm:mx-0 sm:px-0 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {products.map((item) => {
          const photo = getProductPhotoUrl(item.id);
          const label = item.variant?.label ?? item.name;
          return (
            <li key={item.id} className="snap-start shrink-0">
              <a
                href={item.affiliateUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onTickSound?.()}
                aria-label={`Shop ${item.name} on Printful, from $${item.price.toFixed(2)}`}
                className="group flex items-center gap-2.5 w-[220px] sm:w-[240px] rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] hover:border-[#0D2F8A] p-1.5 pr-2.5 transition-colors"
              >
                <div className="w-16 h-16 shrink-0 rounded-lg bg-white overflow-hidden flex items-center justify-center">
                  {photo ? (
                    <img
                      src={photo}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      className="w-full h-full object-contain select-none transition-transform duration-200 group-hover:scale-105"
                    />
                  ) : (
                    <ShoppingBag className="w-6 h-6 text-[#0D2F8A]/50" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-extrabold text-[#061D5C] leading-snug line-clamp-2">
                    {item.variant ? item.variant.groupName : item.name}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 min-w-0">
                    {item.variant && (
                      <span
                        aria-hidden="true"
                        className="w-3 h-3 rounded-full border border-[#0D2F8A]/30 shrink-0"
                        style={{ background: swatchBackground(item.variant.colors) }}
                      />
                    )}
                    {item.variant && (
                      <span className="text-[12px] font-semibold text-[#133EA8] truncate">{label}</span>
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-1">
                    <span className="font-mono-tabular text-[13px] font-extrabold text-[#061D5C]">
                      From ${item.price.toFixed(2)}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                  </div>
                </div>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
