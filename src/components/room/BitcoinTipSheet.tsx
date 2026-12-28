/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, Copy, X } from 'lucide-react';
import { BITCOIN_ADDRESS, BITCOIN_LOGO, BITCOIN_QR, BITCOIN_URI } from '../../data/bitcoin';
import { formatBtcUsd, type BtcPrice } from '../../services/btcPrice';

interface BitcoinTipSheetProps {
  price: BtcPrice | null;
  onClose: () => void;
}

/** Opens when the Bitcoin billboard is tapped: Biggs's address to copy, scan or open in a wallet. */
export const BitcoinTipSheet: React.FC<BitcoinTipSheetProps> = ({ price, onClose }) => {
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  const addressRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (copied !== 'yes') return;
    const timer = window.setTimeout(() => setCopied(null), 2600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(BITCOIN_ADDRESS);
      setCopied('yes');
    } catch {
      // Not allowed here, so select it for them to copy
      const el = addressRef.current;
      if (el) window.getSelection()?.selectAllChildren(el);
      setCopied('no');
    }
  };

  return (
    <section
      role="dialog"
      aria-label="Tip Biggs in Bitcoin"
      className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-lg max-h-[78dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl sm:bottom-4 border-2 border-[#E5C158] bg-[#FAF3E1] text-[#1B1815] shadow-[0_-12px_40px_rgba(0,0,0,0.3)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] select-text"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <svg viewBox={`0 0 ${BITCOIN_LOGO.size} ${BITCOIN_LOGO.size}`} className="w-11 h-11 shrink-0" aria-hidden="true">
            <circle cx={BITCOIN_LOGO.size / 2} cy={BITCOIN_LOGO.size / 2} r={BITCOIN_LOGO.size / 2} fill={BITCOIN_LOGO.orange} />
            <path d={BITCOIN_LOGO.b} fill="#fff" />
          </svg>
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold leading-tight">Tip Biggs in Bitcoin</h2>
            <p className="mt-0.5 text-sm text-[#4A4439] tabular-nums">
              {price ? `1 BTC is ${formatBtcUsd(price.usd)} right now` : 'Any amount helps'}
            </p>
          </div>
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

      <div className="mt-3 flex items-center gap-3.5">
        <svg
          viewBox={`-3 -3 ${BITCOIN_QR.size + 6} ${BITCOIN_QR.size + 6}`}
          shapeRendering="crispEdges"
          role="img"
          aria-label="QR code for Biggs's Bitcoin address"
          className="w-36 h-36 shrink-0 rounded-xl bg-white"
        >
          <path d={BITCOIN_QR.path} fill="#000" />
        </svg>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#6B6354]">Bitcoin address</p>
          <p ref={addressRef} className="mt-1 text-[15px] leading-snug font-mono font-semibold break-all">
            {BITCOIN_ADDRESS}
          </p>
        </div>
      </div>

      <div className="mt-3.5 flex gap-2">
        <button
          type="button"
          onClick={() => void copy()}
          className="flex-1 min-h-[48px] px-3 rounded-xl bg-[#0C3A3D] hover:bg-[#114a4e] text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
        >
          {copied === 'yes' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          <span aria-live="polite">{copied === 'yes' ? 'Address copied' : 'Copy address'}</span>
        </button>
        <a
          href={BITCOIN_URI}
          className="flex-1 min-h-[48px] px-3 rounded-xl border-2 border-[#0C3A3D] text-[#0C3A3D] hover:bg-white text-sm font-bold flex items-center justify-center gap-2"
        >
          <span>Open in wallet</span>
          <ArrowUpRight className="w-4 h-4" />
        </a>
      </div>
      {copied === 'no' && <p className="mt-2 text-sm font-semibold">The address is selected. Press and hold it to copy.</p>}
      <p className="mt-2.5 text-[13px] leading-snug text-[#4A4439]">
        Send Bitcoin (BTC) only. Other coins sent here are lost, and a payment can't be undone.
      </p>
    </section>
  );
};
