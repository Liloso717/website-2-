/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  DollarSign,
  Search,
  User,
  X,
} from 'lucide-react';
import type { ListenerProfile, UgcTransfer } from '../types';
import {
  createUgcTransfer,
  MAX_TRANSFER_NOTE_LEN,
  MAX_TRANSFER_USD,
  MIN_TRANSFER_USD,
  subscribeUgcTransfers,
  updateUgcTransferStatus,
} from '../services/ugcTransfers';
import { auth, ensureGuestAuth } from '../firebase';
import type { ToyTone } from './ToyIconPlate';

interface UgcCashPayPanelProps {
  currentProfile: ListenerProfile | null;
  profiles: ListenerProfile[];
  initialRecipientProfileId?: string | null;
  onClearInitialRecipient?: () => void;
  onNavigateProfile: () => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onShowToast?: (title: string, subtitle?: string) => void;
}

const TONE_GRADIENTS: Record<ToyTone, string> = {
  orange: 'linear-gradient(145deg, #FB923C 0%, #EA580C 100%)',
  teal: 'linear-gradient(145deg, #2DD4BF 0%, #0D9488 100%)',
  navy: 'linear-gradient(145deg, #60A5FA 0%, #1D4ED8 100%)',
  copper: 'linear-gradient(145deg, #F472B6 0%, #DB2777 100%)',
  brown: 'linear-gradient(145deg, #A78BFA 0%, #6D28D9 100%)',
  tan: 'linear-gradient(145deg, #FCD34D 0%, #D97706 100%)',
  sand: 'linear-gradient(145deg, #34D399 0%, #059669 100%)',
  black: 'linear-gradient(145deg, #475569 0%, #0F172A 100%)',
};

const QUICK_AMOUNTS = [25, 50, 100, 250, 500];
const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'back'] as const;

function formatUsd(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return rounded % 1 === 0
    ? `$${rounded.toLocaleString('en-US')}`
    : `$${rounded.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatShortTime(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'now';
  const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (sec < 60) return 'now';
  if (sec < 3600) return `${Math.floor(sec / 60)}m`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h`;
  const days = Math.floor(sec / 86400);
  if (days < 7) return `${days}d`;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function sanitizeAmountInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  if (!cleaned) return '';
  const parts = cleaned.split('.');
  const intPart = parts[0].replace(/^0+(?=\d)/, '').slice(0, 5);
  if (parts.length > 1) {
    return `${intPart || '0'}.${parts[1].slice(0, 2)}`;
  }
  return intPart;
}

export const UgcCashPayPanel: React.FC<UgcCashPayPanelProps> = ({
  currentProfile,
  profiles,
  initialRecipientProfileId,
  onClearInitialRecipient,
  onNavigateProfile,
  onTriggerHaptic,
  onShowToast,
}) => {
  const [transfers, setTransfers] = useState<UgcTransfer[]>([]);
  const [myUid, setMyUid] = useState<string | null>(() => auth.currentUser?.uid || null);
  const [recipientQuery, setRecipientQuery] = useState('');
  const [selectedRecipientId, setSelectedRecipientId] = useState<string | null>(
    initialRecipientProfileId || null
  );
  const [amountStr, setAmountStr] = useState('50');
  const [note, setNote] = useState('');
  const [submittingMode, setSubmittingMode] = useState<'pay' | 'request' | null>(null);
  const [busyTransferId, setBusyTransferId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [recentReceipt, setRecentReceipt] = useState<UgcTransfer | null>(null);
  const [activityFilter, setActivityFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    ensureGuestAuth().then((uid) => {
      if (mounted && uid) setMyUid(uid);
    });
    const unsub = subscribeUgcTransfers(
      (items) => {
        if (mounted) setTransfers(items);
      },
      () => {
        // Fallback cache handled inside subscribeUgcTransfers
      }
    );
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    if (initialRecipientProfileId) {
      setSelectedRecipientId(initialRecipientProfileId);
      setRecipientQuery('');
      setErrorMsg(null);
      onClearInitialRecipient?.();
    }
  }, [initialRecipientProfileId, onClearInitialRecipient]);

  // All selectable WClub users (excluding self)
  const searchableUsers = useMemo(() => {
    const myId = currentProfile?.profileId;
    const seen = new Set<string>();
    const list: ListenerProfile[] = [];
    for (const p of profiles) {
      if (!p.profileId || p.profileId === myId || seen.has(p.profileId)) continue;
      seen.add(p.profileId);
      list.push(p);
    }
    return list;
  }, [profiles, currentProfile?.profileId]);

  const selectedRecipient = useMemo(
    () => searchableUsers.find((u) => u.profileId === selectedRecipientId) || null,
    [searchableUsers, selectedRecipientId]
  );

  const matchingUsers = useMemo(() => {
    const q = recipientQuery.trim().toLowerCase().replace(/^@+/, '');
    if (!q) return searchableUsers.slice(0, 6);
    return searchableUsers
      .filter((u) => {
        const hay = [u.displayName, u.handle, u.city || '', u.primaryTalent || '', u.secondaryTalent || '']
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 8);
  }, [searchableUsers, recipientQuery]);

  const parsedAmount = useMemo(() => {
    const num = Number.parseFloat(amountStr);
    return Number.isFinite(num) ? Math.round(num * 100) / 100 : 0;
  }, [amountStr]);

  const handleKeypadPress = (key: (typeof KEYPAD_KEYS)[number]) => {
    onTriggerHaptic(4);
    setErrorMsg(null);
    setAmountStr((prev) => {
      if (key === 'back') return prev.slice(0, -1);
      if (key === '.') {
        if (prev.includes('.')) return prev;
        return prev ? `${prev}.` : '0.';
      }
      if (prev.includes('.')) {
        const [, decimals] = prev.split('.');
        if (decimals.length >= 2) return prev;
      }
      const next = prev === '0' ? key : `${prev}${key}`;
      const val = Number.parseFloat(next);
      if (Number.isFinite(val) && val > MAX_TRANSFER_USD) return prev;
      return sanitizeAmountInput(next);
    });
  };

  const handleSubmitTransfer = async (transferType: 'pay' | 'request') => {
    setErrorMsg(null);
    if (!currentProfile) {
      setErrorMsg('Create your WClub profile first to pay or request money.');
      return;
    }
    if (!selectedRecipient) {
      setErrorMsg('Search and select a WClub user first.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount < MIN_TRANSFER_USD || parsedAmount > MAX_TRANSFER_USD) {
      setErrorMsg(`Enter an amount between $${MIN_TRANSFER_USD} and $${MAX_TRANSFER_USD.toLocaleString()}.`);
      return;
    }

    setSubmittingMode(transferType);
    try {
      const created = await createUgcTransfer({
        transferType,
        amountUsd: parsedAmount,
        note,
        fromProfileId: currentProfile.profileId,
        fromName: currentProfile.displayName,
        fromHandle: currentProfile.handle,
        toProfileId: selectedRecipient.profileId,
        toName: selectedRecipient.displayName,
        toHandle: selectedRecipient.handle,
      });
      setRecentReceipt(created);
      setNote('');
      onTriggerHaptic([10, 22, 12]);
      onShowToast?.(
        transferType === 'pay' ? 'Payment Sent' : 'Payment Requested',
        transferType === 'pay'
          ? `Paid ${formatUsd(created.amountUsd)} to ${created.toHandle}`
          : `Requested ${formatUsd(created.amountUsd)} from ${created.toHandle}`
      );
    } catch (err) {
      const message =
        err instanceof Error && !err.message.startsWith('{')
          ? err.message
          : 'Could not complete that transfer right now. Please try again.';
      setErrorMsg(message);
    } finally {
      setSubmittingMode(null);
    }
  };

  const handleUpdateRequest = async (
    tx: UgcTransfer,
    nextStatus: 'completed' | 'declined' | 'cancelled'
  ) => {
    setBusyTransferId(tx.transferId);
    setErrorMsg(null);
    try {
      await updateUgcTransferStatus(tx.transferId, nextStatus);
      onTriggerHaptic(nextStatus === 'completed' ? [10, 20, 12] : 6);
      onShowToast?.(
        nextStatus === 'completed'
          ? 'Request Paid'
          : nextStatus === 'declined'
          ? 'Request Declined'
          : 'Request Cancelled',
        `${formatUsd(tx.amountUsd)} · ${tx.fromHandle}`
      );
    } catch {
      setErrorMsg('Could not update that request right now.');
    } finally {
      setBusyTransferId(null);
    }
  };

  const handleCopyRequestSummary = async (tx: UgcTransfer) => {
    onTriggerHaptic(5);
    const summary = `WClub Pay Request: ${formatUsd(tx.amountUsd)} to ${tx.fromHandle}${
      tx.note ? ` for "${tx.note}"` : ''
    }`;
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedId(tx.transferId);
      window.setTimeout(() => setCopiedId((curr) => (curr === tx.transferId ? null : curr)), 2000);
      onShowToast?.('Request Details Copied', summary);
    } catch {
      onShowToast?.('Request Details', summary);
    }
  };

  // Activity scoped to current user when signed in, or recent marketplace transfers otherwise
  const myProfileId = currentProfile?.profileId || null;
  const relevantTransfers = useMemo(() => {
    if (!myProfileId) return transfers.slice(0, 20);
    const mine = transfers.filter(
      (t) => t.fromProfileId === myProfileId || t.toProfileId === myProfileId
    );
    return mine;
  }, [transfers, myProfileId]);

  const filteredTransfers = useMemo(() => {
    if (activityFilter === 'all') return relevantTransfers;
    if (activityFilter === 'pending') {
      return relevantTransfers.filter((t) => t.status === 'pending');
    }
    return relevantTransfers.filter((t) => t.status === 'completed');
  }, [relevantTransfers, activityFilter]);

  const ledgerStats = useMemo(() => {
    if (!myProfileId) {
      return { received: 0, sent: 0, pendingCount: 0 };
    }
    let received = 0;
    let sent = 0;
    let pendingCount = 0;

    for (const tx of relevantTransfers) {
      if (tx.status === 'pending') {
        pendingCount += 1;
      } else if (tx.status === 'completed') {
        const moneyIn =
          (tx.transferType === 'pay' && tx.toProfileId === myProfileId) ||
          (tx.transferType === 'request' && tx.fromProfileId === myProfileId);
        if (moneyIn) received += tx.amountUsd;
        else sent += tx.amountUsd;
      }
    }
    return { received, sent, pendingCount };
  }, [relevantTransfers, myProfileId]);

  const renderUserAvatar = (user: Pick<ListenerProfile, 'displayName' | 'avatarDataUrl' | 'avatarTone'>, sizeClass = 'w-10 h-10') =>
    user.avatarDataUrl ? (
      <img
        src={user.avatarDataUrl}
        alt={user.displayName}
        referrerPolicy="no-referrer"
        className={`${sizeClass} rounded-full object-cover border border-slate-200 shrink-0`}
      />
    ) : (
      <span
        aria-hidden="true"
        className={`${sizeClass} rounded-full text-white text-xs font-extrabold uppercase flex items-center justify-center shrink-0`}
        style={{ background: TONE_GRADIENTS[user.avatarTone] || TONE_GRADIENTS.navy }}
      >
        {(user.displayName || 'W').slice(0, 2)}
      </span>
    );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] gap-5 items-start">
      {/* LEFT: CASH APP-STYLE PAY & REQUEST PAD */}
      <section
        aria-label="Pay or Request Money"
        className="rounded-[26px] bg-white border border-slate-200/85 p-4 sm:p-6 shadow-[0_14px_34px_-16px_rgba(15,23,42,0.08)] space-y-5"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3
              className="text-lg font-extrabold tracking-tight text-[#0F172A] leading-tight"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              Pay &amp; Get Paid
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Search any WClub creator or brand to pay instantly or request payment.
            </p>
          </div>
          <span
            aria-hidden="true"
            className="w-10 h-10 rounded-full bg-[#00D632] text-[#052E16] flex items-center justify-center shrink-0"
          >
            <DollarSign className="w-5 h-5 stroke-[2.75]" />
          </span>
        </div>

        {/* STEP 1: SEARCH & PICK USER */}
        <div className="space-y-2.5">
          <label htmlFor="ugc-cash-user-search" className="block text-xs font-bold text-slate-700">
            To / From User
          </label>

          {selectedRecipient ? (
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#F8FAFC] border border-slate-200 px-3.5 py-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                {renderUserAvatar(selectedRecipient, 'w-10 h-10')}
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-[#0F172A] truncate">
                    {selectedRecipient.displayName}
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    {selectedRecipient.handle}
                    {selectedRecipient.primaryTalent ? ` · ${selectedRecipient.primaryTalent}` : ''}
                    {selectedRecipient.city ? ` · ${selectedRecipient.city}` : ''}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(4);
                  setSelectedRecipientId(null);
                  setRecipientQuery('');
                }}
                className="min-h-[36px] px-3 rounded-full bg-white border border-slate-200 hover:border-slate-400 text-xs font-bold text-slate-700 cursor-pointer shrink-0 transition-colors"
              >
                Change
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="ugc-cash-user-search"
                  type="search"
                  value={recipientQuery}
                  onChange={(e) => setRecipientQuery(e.target.value)}
                  placeholder="Search @handle, name, talent, or city..."
                  className="w-full min-h-[44px] pl-10 pr-9 rounded-2xl bg-[#F8FAFC] border border-slate-200 text-base sm:text-sm font-medium text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0F172A]"
                />
                {recipientQuery && (
                  <button
                    type="button"
                    onClick={() => setRecipientQuery('')}
                    aria-label="Clear user search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full hover:bg-slate-200/70 text-slate-500 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {matchingUsers.length > 0 ? (
                <div className="rounded-2xl border border-slate-200/80 divide-y divide-slate-100 max-h-[210px] overflow-y-auto bg-white">
                  {matchingUsers.map((user) => (
                    <button
                      key={user.profileId}
                      type="button"
                      onClick={() => {
                        onTriggerHaptic(5);
                        setSelectedRecipientId(user.profileId);
                        setRecipientQuery('');
                        setErrorMsg(null);
                      }}
                      className="w-full px-3.5 py-2.5 hover:bg-slate-50 text-left flex items-center justify-between gap-2.5 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {renderUserAvatar(user, 'w-9 h-9')}
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-bold text-[#0F172A] truncate">
                            {user.displayName}
                          </div>
                          <div className="text-xs text-slate-500 truncate">
                            {user.handle}
                            {user.primaryTalent ? ` · ${user.primaryTalent}` : ''}
                            {user.city ? ` · ${user.city}` : ''}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-slate-400 shrink-0">Select</span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 px-1">
                  No WClub users match &ldquo;{recipientQuery}&rdquo;.
                </p>
              )}
            </div>
          )}
        </div>

        {/* STEP 2: BIG CASH APP AMOUNT DISPLAY + QUICK AMOUNTS + KEYPAD */}
        <div className="rounded-[22px] bg-[#F8FAFC] border border-slate-200/75 p-4 space-y-4">
          <div className="text-center space-y-1">
            <div className="inline-flex items-baseline justify-center gap-0.5 max-w-full">
              <span className="text-3xl sm:text-4xl font-black text-slate-400 select-none">$</span>
              <input
                type="text"
                inputMode="decimal"
                aria-label="Dollar amount"
                value={amountStr}
                onChange={(e) => {
                  setErrorMsg(null);
                  setAmountStr(sanitizeAmountInput(e.target.value));
                }}
                placeholder="0"
                className="w-[180px] sm:w-[210px] bg-transparent text-center text-4xl sm:text-5xl font-black tracking-tight tabular-nums text-[#0F172A] placeholder:text-slate-300 focus:outline-none"
              />
            </div>
            <div className="text-[11.5px] text-slate-500 tabular-nums">
              $1 – $50,000 · Instant UGC Marketplace ledger
            </div>
          </div>

          {/* Quick Amount Presets */}
          <div className="grid grid-cols-5 gap-1.5">
            {QUICK_AMOUNTS.map((amt) => {
              const active = parsedAmount === amt;
              return (
                <button
                  key={amt}
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(4);
                    setErrorMsg(null);
                    setAmountStr(String(amt));
                  }}
                  className={`min-h-[36px] rounded-xl text-xs font-extrabold tabular-nums cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#0F172A] text-white'
                      : 'bg-white border border-slate-200/90 text-slate-700 hover:border-slate-400'
                  }`}
                >
                  ${amt}
                </button>
              );
            })}
          </div>

          {/* Tactile 3x4 Cash App Keypad */}
          <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Amount keypad">
            {KEYPAD_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => handleKeypadPress(key)}
                aria-label={key === 'back' ? 'Backspace' : key === '.' ? 'Decimal point' : `Digit ${key}`}
                className="min-h-[46px] rounded-xl bg-white hover:bg-slate-100 active:scale-[0.97] border border-slate-200/70 text-lg font-bold tabular-nums text-[#0F172A] flex items-center justify-center cursor-pointer transition-all"
              >
                {key === 'back' ? <ArrowLeft className="w-5 h-5 text-slate-600" /> : key}
              </button>
            ))}
          </div>
        </div>

        {/* STEP 3: OPTIONAL "FOR" MEMO */}
        <div>
          <label htmlFor="ugc-cash-memo" className="block text-xs font-bold text-slate-700 mb-1.5">
            For (optional)
          </label>
          <input
            id="ugc-cash-memo"
            type="text"
            maxLength={MAX_TRANSFER_NOTE_LEN}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. TikTok UGC hook, studio mix, merch shoot..."
            className="w-full min-h-[44px] px-3.5 rounded-2xl bg-[#F8FAFC] border border-slate-200 text-base sm:text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0F172A]"
          />
        </div>

        {errorMsg && (
          <p role="alert" className="text-xs font-semibold text-rose-600 px-1">
            {errorMsg}
          </p>
        )}

        {recentReceipt && (
          <div
            role="status"
            className="rounded-2xl bg-emerald-50 border border-emerald-200/80 px-3.5 py-3 flex items-center justify-between gap-2.5"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-emerald-950 truncate">
                  {recentReceipt.transferType === 'pay'
                    ? `Paid ${formatUsd(recentReceipt.amountUsd)} to ${recentReceipt.toHandle}`
                    : `Requested ${formatUsd(recentReceipt.amountUsd)} from ${recentReceipt.toHandle}`}
                </div>
                {recentReceipt.note && (
                  <div className="text-[11.5px] text-emerald-800 truncate">
                    For: {recentReceipt.note}
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRecentReceipt(null)}
              aria-label="Dismiss receipt"
              className="w-7 h-7 rounded-full hover:bg-emerald-100 text-emerald-800 flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* STEP 4: CASH APP DUAL ACTION BUTTONS — REQUEST (GET PAID) & PAY */}
        {currentProfile ? (
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              disabled={submittingMode !== null || !selectedRecipient || parsedAmount < MIN_TRANSFER_USD}
              onClick={() => handleSubmitTransfer('request')}
              className="min-h-[50px] px-4 rounded-full bg-[#0F172A] hover:bg-black disabled:opacity-40 text-white text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <ArrowDown className="w-4 h-4 shrink-0" />
              <span>{submittingMode === 'request' ? 'Requesting...' : 'Request'}</span>
            </button>

            <button
              type="button"
              disabled={submittingMode !== null || !selectedRecipient || parsedAmount < MIN_TRANSFER_USD}
              onClick={() => handleSubmitTransfer('pay')}
              className="min-h-[50px] px-4 rounded-full bg-[#00D632] hover:bg-[#00BE2C] disabled:opacity-40 text-[#052E16] text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <ArrowUpRight className="w-4 h-4 shrink-0" />
              <span>{submittingMode === 'pay' ? 'Sending...' : 'Pay'}</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(8);
              onNavigateProfile();
            }}
            className="w-full min-h-[50px] px-4 rounded-full bg-[#0F172A] hover:bg-black text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <User className="w-4 h-4 shrink-0" />
            <span>Create Profile to Pay &amp; Get Paid</span>
          </button>
        )}
      </section>

      {/* RIGHT: LIVE ACTIVITY, PENDING REQUESTS & RECEIPTS */}
      <section
        aria-label="Pay and Request Activity"
        className="rounded-[26px] bg-white border border-slate-200/85 p-4 sm:p-6 shadow-[0_14px_34px_-16px_rgba(15,23,42,0.08)] space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3
              className="text-lg font-extrabold tracking-tight text-[#0F172A] leading-tight"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              Activity
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {currentProfile
                ? `Payments and requests for ${currentProfile.handle}`
                : 'Recent UGC Marketplace payments & requests'}
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'pending', label: 'Requests' },
                { id: 'completed', label: 'Paid' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  onTriggerHaptic(4);
                  setActivityFilter(tab.id);
                }}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  activityFilter === tab.id
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-slate-500 hover:text-[#0F172A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Clean Tabular Summary Strip */}
        {currentProfile && (
          <div className="grid grid-cols-3 divide-x divide-slate-200/80 border-y border-slate-100 py-3">
            <div className="pr-3">
              <div className="text-[11px] font-semibold text-slate-500">Received</div>
              <div className="text-base sm:text-lg font-black tabular-nums text-emerald-600 mt-0.5">
                {formatUsd(ledgerStats.received)}
              </div>
            </div>
            <div className="px-3">
              <div className="text-[11px] font-semibold text-slate-500">Sent</div>
              <div className="text-base sm:text-lg font-black tabular-nums text-[#0F172A] mt-0.5">
                {formatUsd(ledgerStats.sent)}
              </div>
            </div>
            <div className="pl-3">
              <div className="text-[11px] font-semibold text-slate-500">Open Requests</div>
              <div className="text-base sm:text-lg font-black tabular-nums text-[#0F172A] mt-0.5">
                {ledgerStats.pendingCount}
              </div>
            </div>
          </div>
        )}

        {/* Transfers Stream */}
        {filteredTransfers.length === 0 ? (
          <div className="py-10 px-4 text-center space-y-2">
            <Clock className="w-7 h-7 text-slate-300 mx-auto" />
            <div className="text-sm font-bold text-[#0F172A]">
              {activityFilter === 'pending'
                ? 'No open payment requests'
                : 'No transfers yet'}
            </div>
            <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
              Search a creator or brand on the left, enter an amount, and tap Pay or Request.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
            {filteredTransfers.map((tx) => {
              const isRequester =
                (myProfileId && tx.fromProfileId === myProfileId) ||
                (myUid && tx.ownerUid === myUid);
              const isIncomingRequest =
                tx.transferType === 'request' &&
                tx.status === 'pending' &&
                Boolean(myProfileId && tx.toProfileId === myProfileId && !isRequester);
              const isOutgoingRequest =
                tx.transferType === 'request' && tx.status === 'pending' && Boolean(isRequester);

              const moneyIn = Boolean(
                myProfileId &&
                  ((tx.transferType === 'pay' && tx.toProfileId === myProfileId) ||
                    (tx.transferType === 'request' && tx.fromProfileId === myProfileId))
              );

              const otherName =
                myProfileId && tx.fromProfileId === myProfileId ? tx.toName : tx.fromName;
              const otherHandle =
                myProfileId && tx.fromProfileId === myProfileId ? tx.toHandle : tx.fromHandle;

              const actionLine =
                tx.transferType === 'request'
                  ? tx.status === 'pending'
                    ? isIncomingRequest
                      ? `${tx.fromHandle} requested from you`
                      : `Requested from ${tx.toHandle}`
                    : tx.status === 'completed'
                    ? `Request paid · ${otherHandle}`
                    : tx.status === 'declined'
                    ? `Request declined · ${otherHandle}`
                    : `Request cancelled · ${otherHandle}`
                  : myProfileId && tx.fromProfileId === myProfileId
                  ? `Paid ${tx.toHandle}`
                  : `${tx.fromHandle} paid ${myProfileId && tx.toProfileId === myProfileId ? 'you' : tx.toHandle}`;

              const isBusy = busyTransferId === tx.transferId;

              return (
                <div key={tx.transferId} className="py-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        aria-hidden="true"
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 text-xs font-extrabold ${
                          tx.status === 'pending'
                            ? 'bg-amber-50 text-amber-700'
                            : moneyIn
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {tx.status === 'pending' ? (
                          <Clock className="w-4 h-4" />
                        ) : moneyIn ? (
                          <ArrowDown className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </span>

                      <div className="min-w-0">
                        <div className="text-[13.5px] font-extrabold text-[#0F172A] truncate">
                          {otherName}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {actionLine} · {formatShortTime(tx.createdAt)}
                        </div>
                        {tx.note && (
                          <div className="text-xs text-slate-700 mt-0.5 break-words">
                            &ldquo;{tx.note}&rdquo;
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`text-sm font-black tabular-nums ${
                          tx.status === 'declined' || tx.status === 'cancelled'
                            ? 'text-slate-400 line-through'
                            : tx.status === 'pending'
                            ? 'text-amber-700'
                            : moneyIn
                            ? 'text-emerald-600'
                            : 'text-[#0F172A]'
                        }`}
                      >
                        {tx.status === 'completed' ? (moneyIn ? '+' : '-') : ''}
                        {formatUsd(tx.amountUsd)}
                      </div>
                      <div className="text-[11px] font-semibold text-slate-400 capitalize">
                        {tx.status === 'completed' ? 'Paid' : tx.status}
                      </div>
                    </div>
                  </div>

                  {/* 1-Tap Pay / Decline for incoming requests */}
                  {isIncomingRequest && (
                    <div className="flex items-center gap-2 pl-11">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleUpdateRequest(tx, 'completed')}
                        className="min-h-[36px] px-4 rounded-full bg-[#00D632] hover:bg-[#00BE2C] disabled:opacity-50 text-[#052E16] text-xs font-extrabold cursor-pointer transition-colors"
                      >
                        {isBusy ? 'Paying...' : `Pay ${formatUsd(tx.amountUsd)}`}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleUpdateRequest(tx, 'declined')}
                        className="min-h-[36px] px-3.5 rounded-full bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
                      >
                        Decline
                      </button>
                    </div>
                  )}

                  {/* Copy / Cancel for outgoing pending requests */}
                  {isOutgoingRequest && (
                    <div className="flex items-center gap-2 pl-11">
                      <button
                        type="button"
                        onClick={() => handleCopyRequestSummary(tx)}
                        className="min-h-[34px] px-3 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        {copiedId === tx.transferId ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Request</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleUpdateRequest(tx, 'cancelled')}
                        className="min-h-[34px] px-3 rounded-full border border-slate-200 hover:border-slate-400 disabled:opacity-50 text-slate-600 text-xs font-bold cursor-pointer transition-colors"
                      >
                        {isBusy ? '...' : 'Cancel'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
