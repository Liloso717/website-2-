/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Copy, ShoppingBag } from 'lucide-react';
import type { IrlModelLook } from '../data/irlModels';
import { getItemPartnerListing } from '../data/wardrobe';
import { isOfficialMerchItem } from '../data/productArt';
import type { EquippedItem } from '../types/wardrobe';
import type { ReceiptCatalogLineInput, ReceiptPricingSummary } from './OutfitReceiptPrinter';
import { IrlModelDressedPhoto } from './IrlModelDressedPhoto';
import { ItemArtwork } from './ItemArtwork';
import { findShopVariant, useShopCatalog } from '../../services/shopifyShop';
import { ShopCheckoutButton } from './ShopCheckoutButton';
import { useHaptics } from '../hooks/useHaptics';

interface IrlOutfitReceiptProps {
  irlModelLook: IrlModelLook;
  catalogLines: ReceiptCatalogLineInput[];
  selectedSizes: Record<string, string>;
  onChangeSize?: (itemId: string, size: string) => void;
  onPricingChange?: (summary: ReceiptPricingSummary) => void;
  onAffiliateClickOut?: (itemId: string) => void;
  onBack?: () => void;
}

function formatUsd(n: number): string {
  return `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Deterministic 16-digit code + barcode widths from the look and pieces. */
function receiptCode(seed: string): { digits: string; bars: number[] } {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  let digits = '';
  let x = h || 1;
  const bars: number[] = [];
  for (let i = 0; i < 16; i++) {
    x = (Math.imul(x, 1103515245) + 12345) >>> 0;
    digits += String(x % 10);
  }
  for (let i = 0; i < 64; i++) {
    x = (Math.imul(x, 1103515245) + 12345) >>> 0;
    bars.push(1 + (x % 3));
  }
  return { digits: digits.replace(/(\d{4})(?=\d)/g, '$1 '), bars };
}

/**
 * The one IRL receipt: an "Outfit Receipt" printed from a slot, with the IRL
 * model wearing the pieces on the left, each piece stacked on the right, the
 * priced list and a barcode. Below it: sizes and Buy on the official store.
 * Payment happens on the store (Shopify or Printful), never on this site.
 */
export const IrlOutfitReceipt: React.FC<IrlOutfitReceiptProps> = ({
  irlModelLook,
  catalogLines,
  selectedSizes,
  onChangeSize,
  onPricingChange,
  onAffiliateClickOut,
  onBack,
}) => {
  const haptics = useHaptics();
  const [excluded, setExcluded] = useState<Record<string, boolean>>({});
  const [sentToStore, setSentToStore] = useState(false);
  const [copied, setCopied] = useState(false);

  const lines = useMemo(
    () =>
      catalogLines.map((line) => {
        const listing = getItemPartnerListing(line.item);
        const size = selectedSizes[line.item.id] ?? listing.sizes[0] ?? 'OS';
        return { item: line.item, qty: Math.max(1, line.qty || 1), listing, size };
      }),
    [catalogLines, selectedSizes]
  );
  const activeLines = useMemo(() => lines.filter((l) => !excluded[l.item.id]), [lines, excluded]);

  const { products: shopProducts, storeUrl } = useShopCatalog();
  const shopLines = activeLines.map((l) => ({ itemId: l.item.id, size: l.size, qty: l.qty }));
  // Check out on Shopify only when the whole receipt is sold there
  const shopReady =
    shopLines.length > 0 && shopLines.every((l) => findShopVariant(shopProducts, l.itemId, l.size));

  /** Shopify's price once the piece is sold there, so the receipt matches checkout */
  const unitPrice = (l: { item: { id: string; price: number }; size: string }) =>
    findShopVariant(shopProducts, l.item.id, l.size)?.price ?? l.item.price;
  const subtotalCents = activeLines.reduce((s, l) => s + Math.round(unitPrice(l) * 100) * l.qty, 0);
  const itemCount = activeLines.reduce((s, l) => s + l.qty, 0);

  useEffect(() => {
    onPricingChange?.({
      subtotalCents,
      discountCents: 0,
      discountCode: null,
      shippingCents: 0,
      feesCents: 0,
      taxCents: 0,
      totalChargedCents: subtotalCents,
      itemCount,
      subtotal: subtotalCents / 100,
      discount: 0,
      shipping: 0,
      fees: 0,
      tax: 0,
      totalCharged: subtotalCents / 100,
    });
  }, [subtotalCents, itemCount, onPricingChange]);

  // One link per store page; prefer live Shopify product/store URLs over fallback links
  const resolveStoreUrl = (itemId: string, fallbackUrl?: string): string | undefined => {
    const product = shopProducts.find((p) => p.itemId === itemId);
    if (product?.productUrl) return product.productUrl;
    if (product && storeUrl) return storeUrl;
    return fallbackUrl;
  };
  const storeLinks = useMemo(() => {
    const map = new Map<string, { url: string; retailer: string; ids: string[]; names: string[] }>();
    for (const l of activeLines) {
      const url = resolveStoreUrl(l.item.id, l.listing.affiliateUrl);
      if (!url) continue;
      const e = map.get(url);
      if (e) {
        e.ids.push(l.item.id);
        e.names.push(l.item.name);
      } else map.set(url, { url, retailer: l.listing.retailer, ids: [l.item.id], names: [l.item.name] });
    }
    return Array.from(map.values());
  }, [activeLines, shopProducts, storeUrl]);
  const storeName =
    storeLinks.length > 0 && storeLinks.every((s) => /printful/i.test(s.retailer)) ? 'Printful' : null;

  const allMerch = activeLines.length > 0 && activeLines.every((l) => isOfficialMerchItem(l.item.id));
  const collectionName = allMerch ? 'W CLUB COLLECTION' : `${irlModelLook.shortLabel.toUpperCase()} COLLECTION`;

  const code = useMemo(
    () => receiptCode(`${irlModelLook.id}|${lines.map((l) => l.item.id).join(',')}`),
    [irlModelLook.id, lines]
  );

  const wornOnModel: EquippedItem[] = useMemo(
    () =>
      activeLines.map((l, i) => ({
        instanceId: `receipt-${l.item.id}`,
        itemId: l.item.id,
        x: 50,
        y: 50,
        scale: 1,
        rotation: 0,
        flipped: false,
        zIndex: 10 + i,
      })),
    [activeLines]
  );

  const handleBuy = () => {
    if (storeLinks.length === 0) return;
    haptics.triggerBuy();
    if (storeLinks.length === 1) {
      storeLinks[0].ids.forEach((id) => onAffiliateClickOut?.(id));
      window.open(storeLinks[0].url, '_blank', 'noopener,noreferrer');
    }
    setSentToStore(true);
  };

  const handleCopy = async () => {
    const text = activeLines
      .map((l) => {
        const url = resolveStoreUrl(l.item.id, l.listing.affiliateUrl);
        return `${l.item.name} · size ${l.size} · ${formatUsd(unitPrice(l) * l.qty)}${url ? ` · ${new URL(url, window.location.origin).toString()}` : ''}`;
      })
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked in some in-app browsers
    }
  };

  const dashed = 'border-t-2 border-dashed border-[#1B1815]/35';

  return (
    <div className="w-full max-w-[460px] mx-auto pb-6">
      {/* Printer slot */}
      <div className="relative h-9 rounded-t-2xl bg-[#232323] shadow-[0_6px_14px_rgba(0,0,0,0.25)]">
        <div className="absolute left-5 right-5 bottom-2 h-2 rounded-full bg-[#0B0B0B]" />
      </div>

      {/* Paper */}
      <article
        aria-label="Outfit receipt"
        className="relative mx-3 -mt-3 bg-[#F2F0EB] px-5 sm:px-7 pt-9 pb-7 shadow-[0_10px_24px_rgba(27,24,21,0.18)] text-[#151515]"
      >
        <h2 className="text-center font-display font-black uppercase leading-none tracking-[-0.02em] text-[38px] sm:text-[46px]">
          Outfit Receipt
        </h2>
        <div className={`${dashed} mt-5`} />

        {/* Model + pieces */}
        <div className="grid grid-cols-[1.35fr_1fr] gap-3 py-4 items-stretch">
          <div className="relative aspect-[2/3] w-full overflow-hidden rounded-md bg-[#E9E5DC]">
            <IrlModelDressedPhoto look={irlModelLook} equippedItems={wornOnModel} compact className="w-full h-full" />
          </div>
          <ul className="flex flex-col justify-center" aria-label="Pieces">
            {activeLines.length === 0 && (
              <li className="text-[12px] text-[#6B6459] text-center">No pieces selected</li>
            )}
            {activeLines.map((l, i) => (
              <li key={l.item.id} className={`py-2 ${i > 0 ? 'border-t border-dashed border-[#1B1815]/30' : ''}`}>
                <div className="h-20 sm:h-24 w-full flex items-center justify-center">
                  <ItemArtwork itemId={l.item.id} className="max-w-full max-h-full" />
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className={dashed} />

        {/* Collection + priced list */}
        <p className="mt-5 text-center font-mono font-bold tracking-[0.22em] text-[15px] sm:text-[17px]">
          ✦ {collectionName} ✦
        </p>
        <ul className="mt-4 space-y-2.5 font-mono text-[12px] sm:text-[13px] uppercase tracking-[0.06em]">
          {activeLines.map((l) => (
            <li key={l.item.id} className="flex items-end gap-1.5">
              <span className="shrink-0">·</span>
              <span className="min-w-0 truncate">
                {l.item.name} · {l.size}
                {l.qty > 1 ? ` ×${l.qty}` : ''}
              </span>
              <span className="flex-1 min-w-[16px] border-b border-dotted border-[#1B1815]/45 mb-[3px]" aria-hidden="true" />
              <span className="shrink-0 tabular-nums">{formatUsd(unitPrice(l) * l.qty)}</span>
            </li>
          ))}
          <li className="flex items-end gap-1.5 pt-2 font-bold">
            <span className="shrink-0">Est. total</span>
            <span className="flex-1 border-b border-dotted border-[#1B1815]/45 mb-[3px]" aria-hidden="true" />
            <span className="shrink-0 tabular-nums">{formatUsd(subtotalCents / 100)}</span>
          </li>
        </ul>
        <p className="mt-1.5 font-mono text-[11px] text-[#6B6459] normal-case">
          Shipping &amp; tax added at {shopReady ? '' : `${storeName ?? 'store'} `}checkout
        </p>

        <div className={`${dashed} mt-5`} />

        {/* Barcode */}
        <div className="mt-5 flex items-end justify-center h-14 gap-[1.5px]" aria-hidden="true">
          {code.bars.map((w, i) => (
            <span key={i} className={i % 2 === 0 ? 'bg-[#151515] h-full' : 'h-full'} style={{ width: `${w * 1.6}px` }} />
          ))}
        </div>
        <p className="mt-2 text-center font-mono tracking-[0.32em] text-[13px]">{code.digits}</p>
        <p className="mt-3 text-center font-mono uppercase tracking-[0.3em] text-[11px] text-[#4A453D]">
          Thank you for your style
        </p>
      </article>

      {/* Sizes + buy */}
      <section aria-label="Your pieces" className="mt-4 mx-3 rounded-2xl bg-white border border-[#1B1815]/12 p-3.5 space-y-3">
        <ul className="space-y-2.5">
          {lines.map((l) => {
            const included = !excluded[l.item.id];
            return (
              <li key={l.item.id} className="flex items-center gap-2.5">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={included}
                  aria-label={`Include ${l.item.name}`}
                  onClick={() => setExcluded((p) => ({ ...p, [l.item.id]: included }))}
                  className={`w-6 h-6 shrink-0 rounded-md border-2 flex items-center justify-center cursor-pointer ${
                    included ? 'bg-[#111111] border-[#111111] text-white' : 'bg-white border-[#111111]/30'
                  }`}
                >
                  {included && <Check className="w-4 h-4" />}
                </button>
                <span className={`flex-1 min-w-0 text-[13px] font-semibold truncate ${included ? 'text-[#111111]' : 'text-[#999999]'}`}>
                  {l.item.name}
                </span>
                {l.listing.sizes.length > 1 && onChangeSize ? (
                  <label className="shrink-0">
                    <span className="sr-only">Size for {l.item.name}</span>
                    <select
                      value={l.size}
                      onChange={(e) => onChangeSize(l.item.id, e.target.value)}
                      className="h-9 px-2 rounded-lg border border-[#111111]/20 bg-white text-[13px] font-semibold text-[#111111]"
                    >
                      {l.listing.sizes.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <span className="shrink-0 text-[12px] font-semibold text-[#666666]">{l.size}</span>
                )}
              </li>
            );
          })}
        </ul>

        {sentToStore && storeLinks.length > 0 && (
          <div className="text-[13px] text-[#333333] leading-snug space-y-1.5 rounded-xl bg-[#F5F5F2] p-2.5">
            <p className="font-semibold text-[#111111]">
              {storeLinks.length === 1
                ? `${storeName ?? 'The store page'} opened in a new tab. Pick the same size there and pay to finish.`
                : 'Open each piece on its store page, pick the same size and pay there:'}
            </p>
            <ul className="space-y-1">
              {storeLinks.map((link) => (
                <li key={link.url}>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => link.ids.forEach((id) => onAffiliateClickOut?.(id))}
                    className="inline-flex items-center gap-1 text-[#1D5CF2] font-semibold hover:underline"
                  >
                    <span>{link.names.join(' + ')}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {shopReady ? (
          <ShopCheckoutButton
            products={shopProducts}
            lines={shopLines}
            onStart={() => haptics.triggerBuy()}
            className="bg-[#111111] hover:bg-[#2A2825] text-white"
          />
        ) : (
          <button
            type="button"
            onClick={handleBuy}
            disabled={storeLinks.length === 0}
            className="w-full h-12 rounded-xl bg-[#111111] hover:bg-[#2A2825] disabled:opacity-45 text-white text-[14px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed transition-colors"
          >
            <ShoppingBag className="w-4 h-4" />
            {storeName ? `Buy on ${storeName}` : 'Continue to buy'} · est. {formatUsd(subtotalCents / 100)}
          </button>
        )}
        <div className="flex gap-2">
          {!shopReady && (
            <button
              type="button"
              onClick={handleCopy}
              disabled={activeLines.length === 0}
              className="flex-1 h-10 rounded-xl border border-[#111111]/20 hover:border-[#111111] bg-white text-[13px] font-semibold text-[#111111] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied' : 'Copy store links'}
            </button>
          )}
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="h-10 px-4 rounded-xl border border-[#111111]/20 hover:border-[#111111] bg-white text-[13px] font-semibold text-[#111111] inline-flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" /> Shop more
            </button>
          )}
        </div>
        <p className="text-[12px] text-[#767676] leading-snug">
          You&apos;re not charged on this site.{' '}
          {shopReady
            ? 'Payment, shipping and order emails are handled by our Shopify checkout.'
            : storeName
            ? `Payment, shipping and order emails come from ${storeName}.`
            : 'Payment and shipping happen on each piece’s own store page.'}
        </p>
      </section>
    </div>
  );
};
