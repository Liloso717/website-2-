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
        className="w-full max-w-lg max-h-[88dvh] overflow-y-auto overscroll-contain rounded-2xl border-2 border-[#1E1B18] bg-[#FAF3E1] text-[#1B1815] shadow-[6px_6px_0_#1E1B18] p-5 sm:p-6 space-y-5"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b-2 border-[#1E1B18]/15 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-11 h-11 rounded-[12px] bg-[#FFD23F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[#1B1815] flex items-center justify-center shrink-0">
              <DollarSign className="w-5 h-5" strokeWidth={2.8} />
            </span>
            <div className="min-w-0">
              <div className="text-[12px] font-mono font-bold uppercase tracking-[0.16em] text-[#5D564E]">
                Direct Artist Support
              </div>
              <h2
                className="text-xl sm:text-2xl font-extrabold text-[#1B1815] leading-tight"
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
            className="w-9 h-9 rounded-[10px] bg-[#FFFDF7] hover:bg-[#FFD23F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[#1B1815] flex items-center justify-center cursor-pointer shrink-0 active:translate-y-[1px] transition-all"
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
              <label className="block text-[13px] font-mono font-bold uppercase tracking-[0.12em] text-[#5D564E]">
                Choose Tip Amount (USD)
              </label>
              <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                {PRESET_AMOUNTS.map((amt, idx) => {
                  const isActive = !customAmount.trim() && selectedAmount === amt;
                  const activeBg =
                    idx % 3 === 0
                      ? 'bg-[#FFD23F] text-[#1B1815]'
                      : idx % 3 === 1
                      ? 'bg-[#5EA2FF] text-[#14171F]'
                      : 'bg-[#34C786] text-[#151916]';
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
                      className={`h-11 rounded-[10px] text-sm font-extrabold tabular-nums cursor-pointer border-2 border-[#1E1B18] active:translate-y-[1px] transition-all ${
                        isActive
                          ? `${activeBg} shadow-[2px_2px_0_#1E1B18]`
                          : 'bg-[#FFFDF7] text-[#1B1815] hover:bg-[#FFD23F]/40'
                      }`}
                    >
                      ${amt}
                    </button>
                  );
                })}
              </div>

              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-black text-[#1B1815]">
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
                  className="w-full h-11 pl-8 pr-4 rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/25 focus:border-[#1E1B18] text-sm font-bold text-[#1B1815] placeholder:text-[#8E867B] focus:outline-none transition-colors tabular-nums"
                />
              </div>
            </div>

            {/* Payment Method */}
            <div className="space-y-2">
              <label className="block text-[13px] font-mono font-bold uppercase tracking-[0.12em] text-[#5D564E]">
                Payment Method
              </label>
              <div className="flex flex-wrap gap-1.5">
                {PAYMENT_METHODS.map((method, idx) => {
                  const active = paymentMethod === method;
                  const activeTone =
                    idx % 3 === 0
                      ? 'bg-[#5EA2FF] text-[#14171F]'
                      : idx % 3 === 1
                      ? 'bg-[#34C786] text-[#151916]'
                      : 'bg-[#FFD23F] text-[#1B1815]';
                  return (
                    <button
                      key={method}
                      type="button"
                      onClick={() => {
                        playIpodSound('click');
                        setPaymentMethod(method);
                      }}
                      className={`px-3 py-1.5 min-h-[34px] rounded-[10px] text-xs font-extrabold cursor-pointer border-2 border-[#1E1B18] active:translate-y-[1px] transition-all inline-flex items-center gap-1.5 ${
                        active
                          ? `${activeTone} shadow-[2px_2px_0_#1E1B18]`
                          : 'bg-[#FFFDF7] text-[#1B1815] hover:bg-[#FFD23F]/40'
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
                <label className="block text-[13px] font-bold text-[#1B1815] mb-1">
                  Your Name *
                </label>
                <input
                  required
                  type="text"
                  maxLength={50}
                  value={supporterName}
                  onChange={(e) => setSupporterName(e.target.value)}
                  placeholder="Display name"
                  className="w-full h-10 px-3.5 rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/25 focus:border-[#1E1B18] text-xs sm:text-sm text-[#1B1815] placeholder:text-[#8E867B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[13px] font-bold text-[#1B1815] mb-1">
                  @Handle (Optional)
                </label>
                <input
                  type="text"
                  maxLength={32}
                  value={supporterHandle}
                  onChange={(e) => setSupporterHandle(e.target.value)}
                  placeholder="@yourhandle"
                  className="w-full h-10 px-3.5 rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/25 focus:border-[#1E1B18] text-xs sm:text-sm text-[#1B1815] placeholder:text-[#8E867B] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-bold text-[#1B1815] mb-1">
                Shoutout Note (Optional)
              </label>
              <input
                type="text"
                maxLength={140}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Drop a song request or note for Biggs..."
                className="w-full h-10 px-3.5 rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/25 focus:border-[#1E1B18] text-xs sm:text-sm text-[#1B1815] placeholder:text-[#8E867B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[13px] font-bold text-[#1B1815] mb-1">
                Receipt Email (Optional · Kept Private)
              </label>
              <input
                type="email"
                maxLength={150}
                value={receiptEmail}
                onChange={(e) => setReceiptEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-10 px-3.5 rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/25 focus:border-[#1E1B18] text-xs sm:text-sm text-[#1B1815] placeholder:text-[#8E867B] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || activeAmount < 1}
              className="w-full h-12 rounded-[10px] bg-[#34C786] hover:bg-[#23B574] text-[#151916] border-2 border-[#1E1B18] shadow-[3px_3px_0_#1E1B18] text-sm font-extrabold tracking-wide cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-50 active:translate-y-[1px] transition-all"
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
          <div className="pt-3 border-t-2 border-[#1E1B18]/15 space-y-2.5">
            <div className="flex items-center justify-between text-[13px] font-mono font-bold uppercase tracking-[0.14em] text-[#5D564E]">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#1B1815]" />
                <span>Recent Supporters ({recentTips.length})</span>
              </span>
            </div>
            <div className="space-y-1.5 max-h-[150px] overflow-y-auto pr-1">
              {recentTips.slice(0, 6).map((tip) => (
                <div
                  key={tip.tipId}
                  className="px-3 py-2 rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/20 flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <Heart className="w-3.5 h-3.5 text-[#E11D48] shrink-0 fill-current" />
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#1B1815] truncate">
                        {tip.supporterName}
                        {tip.supporterHandle ? (
                          <span className="text-[#5D564E] font-normal ml-1">
                            {tip.supporterHandle}
                          </span>
                        ) : null}
                      </div>
                      {tip.note && (
                        <div className="text-[13px] text-[#5D564E] truncate">{tip.note}</div>
                      )}
                    </div>
                  </div>
                  <span className="text-xs font-mono font-black text-[#151916] bg-[#FFD23F] border border-[#1E1B18] rounded-md px-2 py-0.5 tabular-nums shrink-0">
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
