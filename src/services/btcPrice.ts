/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface BtcPrice {
  usd: number;
  /** Per cent up or down on 24 hours ago */
  change24h: number | null;
}

/** How often the board asks for a new price */
const EVERY_MS = 30_000;
/** A price older than this isn't live any more */
const STALE_MS = 5 * 60_000;

export const formatBtcUsd = (usd: number) => usd.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

/** Hands over the Bitcoin price now and while it changes. Null when there's no live price. Returns a function that stops it. */
export function watchBtcPrice(onChange: (price: BtcPrice | null) => void): () => void {
  let stopped = false;
  let timer = 0;
  let gotAt = 0;
  const ask = async () => {
    window.clearTimeout(timer);
    if (stopped) return;
    if (!document.hidden) {
      try {
        const res = await fetch('/api/btc-price');
        const data = res.ok ? await res.json() : null;
        if (stopped) return;
        if (typeof data?.usd !== 'number' || !(data.usd > 0)) throw new Error('No price');
        gotAt = Date.now();
        onChange({ usd: data.usd, change24h: typeof data.change24h === 'number' ? data.change24h : null });
      } catch {
        if (!stopped && Date.now() - gotAt > STALE_MS) onChange(null);
      }
    }
    if (!stopped) timer = window.setTimeout(ask, EVERY_MS);
  };
  const onVisible = () => {
    if (!document.hidden) void ask();
  };
  document.addEventListener('visibilitychange', onVisible);
  void ask();
  return () => {
    stopped = true;
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
