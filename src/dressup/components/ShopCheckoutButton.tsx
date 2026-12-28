/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, ShoppingBag } from 'lucide-react';
import {
  createCheckout,
  findShopVariant,
  formatShopPrice,
  type ShopLine,
  type ShopProduct,
} from '../../services/shopifyShop';

interface ShopCheckoutButtonProps {
  products: ShopProduct[];
  /** Every line must exist in the shop; filter with findShopVariant first */
  lines: ShopLine[];
  className?: string;
  captionClassName?: string;
  /** Under the button. Things that aren't posted don't mention shipping */
  caption?: string;
  onStart?: () => void;
}

/** Sends the given merch to Shopify's checkout page, priced by Shopify. */
export const ShopCheckoutButton: React.FC<ShopCheckoutButtonProps> = ({
  products,
  lines,
  className = '',
  captionClassName = 'text-neutral-500',
  caption = 'Secure payment on Shopify · shipping & tax calculated at checkout',
  onStart,
}) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const mounted = useRef(true);
  const signature = lines.map((l) => `${l.itemId}:${l.size}:${l.qty}`).join('|');

  useEffect(() => {
    mounted.current = true;
    // Coming back from checkout with the browser's Back button can restore this page as it was
    const reset = () => setBusy(false);
    window.addEventListener('pageshow', reset);
    return () => {
      mounted.current = false;
      window.removeEventListener('pageshow', reset);
    };
  }, []);
  useEffect(() => {
    setError(null);
    setEmbedUrl(null);
  }, [signature]);

  const priced = lines.map((l) => ({ l, v: findShopVariant(products, l.itemId, l.size) }));
  const total = priced.reduce((sum, { l, v }) => sum + (v?.price ?? 0) * l.qty, 0);
  const currency = priced[0]?.v?.currency ?? 'USD';
  const soldOut = priced.some(({ v }) => !v?.available);
  const formattedTotal = formatShopPrice(total, currency);

  const start = async () => {
    if (busy) return;
    onStart?.();
    setBusy(true);
    setError(null);
    try {
      const url = await createCheckout(lines);
      if (!mounted.current) return;
      if (window.self !== window.top) {
        // Shopify's checkout won't load inside a frame (such as the AI Studio preview)
        setEmbedUrl(url);
        setBusy(false);
        return;
      }
      window.location.assign(url);
    } catch (e) {
      if (!mounted.current) return;
      setError(e instanceof Error ? e.message : "Checkout couldn't start. Please try again.");
      setBusy(false);
    }
  };

  const defaultTone =
    className.trim().length > 0
      ? className
      : 'bg-[#34C786] hover:bg-[#23B574] text-[#063B24] border border-[#1B1815]/20 shadow-xs';
  const look = `w-full min-h-12 px-4 py-2 rounded-xl inline-flex items-center justify-center gap-2 text-[14px] font-extrabold tracking-tight transition-colors whitespace-nowrap ${defaultTone}`;

  return (
    <div>
      <p role="alert" className={error ? 'mb-1.5 text-[13px] leading-snug font-bold text-[#B91C1C]' : 'hidden'}>
        {error}
      </p>
      {embedUrl ? (
        <a href={embedUrl} target="_blank" rel="noopener noreferrer" className={look}>
          <ShoppingBag className="w-4 h-4 shrink-0" />
          <span>Open Shopify Checkout</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">{formattedTotal}</span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
        </a>
      ) : (
        <button
          type="button"
          onClick={start}
          disabled={busy || soldOut || lines.length === 0}
          aria-busy={busy}
          className={`${look} cursor-pointer disabled:cursor-not-allowed disabled:opacity-60`}
        >
          <ShoppingBag className="w-4 h-4 shrink-0" />
          {busy ? (
            <span>Opening checkout…</span>
          ) : soldOut ? (
            <span>{lines.some((l) => l.size) ? 'Sold out in this size' : 'Not on sale right now'}</span>
          ) : (
            <>
              <span>Checkout</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{formattedTotal}</span>
            </>
          )}
        </button>
      )}
      <p className={`mt-1.5 text-[12px] leading-snug ${captionClassName}`}>
        {caption}
      </p>
    </div>
  );
};
