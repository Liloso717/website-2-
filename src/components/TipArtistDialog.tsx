/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Check, DollarSign, Heart, Send, Sparkles, X } from 'lucide-react';
import { ArtistTip, TipPaymentMethod } from '../types';
import { submitArtistTip, subscribeArtistTips } from '../services/community';
import { CrumpleReceipt, CrumpleReceiptData } from './CrumpleReceipt';
import { playIpodSound } from '../utils/ipodSounds';

interface TipArtistDialogProps {
  open: boolean;
  onClose: () => void;
  defaultName?: string;
  defaultHandle?: string;
  defaultEmail?: string;
  onTriggerHaptic?: (pattern?: number | number[]) => void;
}

const PRESET_AMOUNTS = [5, 10, 25, 50, 100] as const;

const PAYMENT_METHODS: TipPaymentMethod[] = [
  'Apple Pay',
  'Cash App',
  'Card',
  'Venmo',
  'PayPal',
];

export function TipArtistDialog({
  open,
  onClose,
  defaultName = '',
  defaultHandle = '',
  defaultEmail = '',
  onTriggerHaptic,
}: TipArtistDialogProps) {
  const [selectedAmount, setSelectedAmount] = useState<number>(10);
  const [customAmount, setCustomAmount] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<TipPaymentMethod>('Apple Pay');
  const [supporterName, setSupporterName] = useState<string>(defaultName);
  const [supporterHandle, setSupporterHandle] = useState<string>(defaultHandle);
  const [receiptEmail, setReceiptEmail] = useState<string>(defaultEmail);
  const [note, setNote] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [receipt, setReceipt] = useState<CrumpleReceiptData | null>(null);
  const [recentTips, setRecentTips] = useState<ArtistTip[]>([]);

  useEffect(() => {
    if (!open) return;
    const unsub = subscribeArtistTips(
      (list) => setRecentTips(list),
      () => {}
    );
    return () => unsub();
  }, [open]);

  useEffect(() => {
    if (defaultName && !supporterName) setSupporterName(defaultName);
    if (defaultHandle && !supporterHandle) setSupporterHandle(defaultHandle);
    if (defaultEmail && !receiptEmail) setReceiptEmail(defaultEmail);
  }, [defaultName, defaultHandle, defaultEmail, supporterName, supporterHandle, receiptEmail]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activeAmount = customAmount.trim()
    ? Math.max(1, Math.min(10000, Number(customAmount) || 0))
    : selectedAmount;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(activeAmount) || activeAmount < 1 || submitting) return;
    setSubmitting(true);
    try {
      const { tip, receiptRef } = await submitArtistTip({
        supporterName: supporterName.trim() || 'WClub Supporter',
        supporterHandle: supporterHandle.trim() || undefined,
        amountUsd: activeAmount,
        note: note.trim() || undefined,
        paymentMethod,
        receiptEmail: receiptEmail.trim() || undefined,
      });
      playIpodSound('confirm');
      onTriggerHaptic?.([10, 20, 12]);
      setRecentTips((prev) => [tip, ...prev.filter((t) => t.tipId !== tip.tipId)]);
      setReceipt({
        receiptNumber: receiptRef,
        title: 'ARTIST TIP RECEIPT',
        category: `Direct Support · ${tip.paymentMethod}`,
        customerName: tip.supporterName,
        customerEmail: receiptEmail.trim() || 'Direct Tip Jar',
        dateLabel: new Date().toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        items: [
          {
            label: 'Direct Support for Mrbiggs717o',
            detail: tip.note || 'Studio, music & tour support',
            amount: `$${tip.amountUsd.toFixed(2)}`,
          },
        ],
        totalLabel: 'TIP SENT',
        totalAmount: `$${tip.amountUsd.toFixed(2)}`,
        statusLabel: `Thank you ${tip.supporterName}!`,
      });
      setNote('');
      setCustomAmount('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-5 bg-black/70 backdrop-blur-md animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-label="Tip Thewclubbiggs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[88dvh] overflow-y-auto overscroll-contain rounded-[28px] border border-white/15 bg-gradient-to-b from-[#17130F] via-[#120F0C] to-[#0B0907] text-[#FAF7F0] shadow-[0_28px_70px_rgba(0,0,0,0.75)] p-5 sm:p-6 space-y-5"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#F3D98B] via-[#E5A93B] to-[#C84B1C] text-[#14110B] flex items-center justify-center shadow-lg shrink-0">
              <DollarSign className="w-5 h-5" strokeWidth={2.8} />
            </span>
            <div className="min-w-0">
              <div className="text-[10.5px] font-mono uppercase tracking-[0.18em] text-[#F3D98B]">
                Direct Artist Support
              </div>
              <h2
                className="text-xl sm:text-2xl font-semibold text-white leading-tight"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                Tip Mrbiggs717o
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close tip dialog"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-4 h-4" strokeWidth={2.4} />
          </button>
        </div>

        {receipt ? (
          <div className="space-y-4">
            <CrumpleReceipt
              receipt={receipt}
              actionLabel="Send Another Tip"
              onAction={() => setReceipt(null)}
            />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Preset Tip Amounts */}
            <div className="space-y-2">
              <label className="block text-[11px] font-mono uppercase tracking-[0.14em] text-white/70">
                Choose Tip Amount (USD)
              </label>
              <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                {PRESET_AMOUNTS.map((amt) => {
                  const isActive = !customAmount.trim() && selectedAmount === amt;
                  return (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => {
                        playIpodSound('click');
                        onTriggerHaptic?.(6);
                        setCustomAmount('');
                        setSelectedAmount(amt);
                      }}
                      className={`h-11 rounded-xl text-sm font-bold tabular-nums cursor-pointer border transition-all ${
                        isActive
                          ? 'bg-[#F3D98B] text-[#14110B] border-[#FAF0CA] shadow-[0_6px_18px_rgba(243,217,139,0.35)]'
                          : 'bg-white/[0.06] text-white border-white/15 hover:bg-white/12'
                      }`}
                    >
                      ${amt}
                    </button>
                  );
                })}
              </div>

              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[#F3D98B]">
                  $
                </span>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  step="any"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                  placeholder="Or enter custom amount..."
                  aria-label="Custom tip amount in USD"
                  className="w-full h-11 pl-8 pr-4 rounded-xl bg-white/[0.06] border border-white/15 focus:border-[#F3D98B] text-sm font-semibold text-white placeholder:text-white/40 focus:outline-none transition-colors tabular-nums"
                />
              </div>
            </div>

            {/* Payment Method */}
            <div className="space-y-2">
              <label className="block text-[11px] font-mono uppercase tracking-[0.14em] text-white/70">
                Payment Method
              </label>
              <div className="flex flex-wrap gap-1.5">
                {PAYMENT_METHODS.map((method) => {
                  const active = paymentMethod === method;
                  return (
                    <button
                      key={method}
                      type="button"
                      onClick={() => {
                        playIpodSound('click');
                        setPaymentMethod(method);
                      }}
                      className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold cursor-pointer border transition-colors inline-flex items-center gap-1.5 ${
                        active
                          ? 'bg-[#EE6B20] border-[#FF9C59] text-white'
                          : 'bg-white/[0.05] border-white/15 text-white/80 hover:bg-white/12'
                      }`}
                    >
                      {active && <Check className="w-3 h-3" strokeWidth={2.8} />}
                      <span>{method}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Supporter Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-white/75 mb-1">
                  Your Name *
                </label>
                <input
                  required
                  type="text"
                  maxLength={50}
                  value={supporterName}
                  onChange={(e) => setSupporterName(e.target.value)}
                  placeholder="Display name"
                  className="w-full h-10 px-3.5 rounded-xl bg-white/[0.06] border border-white/15 focus:border-[#F3D98B] text-xs sm:text-sm text-white placeholder:text-white/35 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-white/75 mb-1">
                  @Handle (Optional)
                </label>
                <input
                  type="text"
                  maxLength={32}
                  value={supporterHandle}
                  onChange={(e) => setSupporterHandle(e.target.value)}
                  placeholder="@yourhandle"
                  className="w-full h-10 px-3.5 rounded-xl bg-white/[0.06] border border-white/15 focus:border-[#F3D98B] text-xs sm:text-sm text-white placeholder:text-white/35 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-white/75 mb-1">
                Shoutout Note (Optional)
              </label>
              <input
                type="text"
                maxLength={140}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Drop a song request or note for Biggs..."
                className="w-full h-10 px-3.5 rounded-xl bg-white/[0.06] border border-white/15 focus:border-[#F3D98B] text-xs sm:text-sm text-white placeholder:text-white/35 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-white/75 mb-1">
                Receipt Email (Optional · Kept Private)
              </label>
              <input
                type="email"
                maxLength={150}
                value={receiptEmail}
                onChange={(e) => setReceiptEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-10 px-3.5 rounded-xl bg-white/[0.06] border border-white/15 focus:border-[#F3D98B] text-xs sm:text-sm text-white placeholder:text-white/35 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || activeAmount < 1}
              className="w-full h-12 rounded-xl bg-gradient-to-r from-[#F3D98B] via-[#EE9B2E] to-[#E8531E] hover:brightness-110 text-[#14110B] text-sm font-extrabold tracking-wide cursor-pointer inline-flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 transition-all border-0"
            >
              <Send className="w-4 h-4" strokeWidth={2.5} />
              <span className="tabular-nums">
                {submitting
                  ? 'Sending Tip...'
                  : `Send $${activeAmount.toFixed(activeAmount % 1 === 0 ? 0 : 2)} Tip via ${paymentMethod}`}
              </span>
            </button>
          </form>
        )}

        {/* Recent Supporter Shoutouts */}
        {recentTips.length > 0 && (
          <div className="pt-3 border-t border-white/10 space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.14em] text-[#F3D98B]">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Recent Supporters ({recentTips.length})</span>
              </span>
            </div>
            <div className="space-y-1.5 max-h-[150px] overflow-y-auto pr-1">
              {recentTips.slice(0, 6).map((tip) => (
                <div
                  key={tip.tipId}
                  className="px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <Heart className="w-3.5 h-3.5 text-[#EE6B20] shrink-0 fill-current" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {tip.supporterName}
                        {tip.supporterHandle ? (
                          <span className="text-white/50 font-normal ml-1">
                            {tip.supporterHandle}
                          </span>
                        ) : null}
                      </div>
                      {tip.note && (
                        <div className="text-[11px] text-white/60 truncate">{tip.note}</div>
                      )}
                    </div>
                  </div>
                  <span className="text-xs font-mono font-bold text-[#F3D98B] tabular-nums shrink-0">
                    ${tip.amountUsd.toFixed(tip.amountUsd % 1 === 0 ? 0 : 2)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
