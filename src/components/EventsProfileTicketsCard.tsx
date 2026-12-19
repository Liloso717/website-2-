/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Crown,
  Flame,
  Lock,
  MapPin,
  Share2,
  SlidersHorizontal,
  Ticket,
  UserCheck,
  X,
} from 'lucide-react';
import { computeEventTicketTotals, formatUsd } from '../utils/coreMetrics';
import { shareFeatureLink } from '../utils/shareFeature';
import {
  adminUpdateTicketCounter,
  computeTicketShowStats,
  reserveEventTicketsWithCounter,
  subscribeTicketCounters,
  type TicketSalesCounterDoc,
  WCLUB_TICKET_EVENTS,
  type WClubTicketEvent,
} from '../utils/ticketSalesCounter';
import { CrumpleReceipt, CrumpleReceiptData } from './CrumpleReceipt';

interface EventsProfileTicketsCardProps {
  hasProfile: boolean;
  isVipMember: boolean;
  isOwnerAdmin?: boolean;
  ticketCounters?: Record<string, TicketSalesCounterDoc>;
  defaultName?: string;
  defaultEmail?: string;
  onOpenProfile?: () => void;
  onOpenVipUpgrade?: () => void;
}

export const EventsProfileTicketsCard: React.FC<EventsProfileTicketsCardProps> = ({
  hasProfile,
  isVipMember,
  isOwnerAdmin = false,
  ticketCounters,
  defaultName = '',
  defaultEmail = '',
  onOpenProfile,
  onOpenVipUpgrade,
}) => {
  const [selectedEventId, setSelectedEventId] = useState<string>(WCLUB_TICKET_EVENTS[0].id);
  const [qty, setQty] = useState<number>(1);
  const [fullName, setFullName] = useState(defaultName);
  const [email, setEmail] = useState(defaultEmail);
  const [submitting, setSubmitting] = useState(false);
  const [reserveError, setReserveError] = useState<string | null>(null);
  const [ticketReceipt, setTicketReceipt] = useState<CrumpleReceiptData | null>(null);
  const [sharedId, setSharedId] = useState<string | null>(null);
  const [showTierDetails, setShowTierDetails] = useState(false);

  // Live Firestore ticket sales counters (reuse shared map if provided by parent)
  const [localCountersByEventId, setLocalCountersByEventId] = useState<
    Record<string, TicketSalesCounterDoc>
  >({});
  const countersByEventId = ticketCounters ?? localCountersByEventId;
  const [recentDelta, setRecentDelta] = useState<number | null>(null);
  const prevTotalSoldRef = useRef<number | null>(null);

  // Owner inline Box-Office editor state
  const [ownerEditOpen, setOwnerEditOpen] = useState(false);
  const [editInAppSold, setEditInAppSold] = useState<string>('0');
  const [editExternalSold, setEditExternalSold] = useState<string>('0');
  const [editCapacity, setEditCapacity] = useState<string>('575');
  const [savingAdminCounter, setSavingAdminCounter] = useState(false);
  const [adminSaveMsg, setAdminSaveMsg] = useState<string | null>(null);

  useEffect(() => {
    if (ticketCounters !== undefined) return;
    const unsub = subscribeTicketCounters((nextMap) => {
      setLocalCountersByEventId(nextMap);
    });
    return () => unsub();
  }, [ticketCounters]);

  const selectedEvent = useMemo(
    () => WCLUB_TICKET_EVENTS.find((e) => e.id === selectedEventId) || WCLUB_TICKET_EVENTS[0],
    [selectedEventId]
  );

  const statsByEventId = useMemo(() => {
    const map: Record<string, ReturnType<typeof computeTicketShowStats>> = {};
    WCLUB_TICKET_EVENTS.forEach((evt) => {
      map[evt.id] = computeTicketShowStats(evt, countersByEventId[evt.id]);
    });
    return map;
  }, [countersByEventId]);

  const selectedStats = statsByEventId[selectedEvent.id];

  const tourTotals = useMemo(() => {
    let totalSold = 0;
    let totalCapacity = 0;
    WCLUB_TICKET_EVENTS.forEach((evt) => {
      const s = statsByEventId[evt.id];
      totalSold += s.totalSold;
      totalCapacity += s.capacity;
    });
    const totalRemaining = Math.max(0, totalCapacity - totalSold);
    const fillPercent = totalCapacity > 0 ? Math.min(100, Math.round((totalSold / totalCapacity) * 100)) : 0;
    return { totalSold, totalCapacity, totalRemaining, fillPercent };
  }, [statsByEventId]);

  // Brief visual tick when live ticket count increases
  useEffect(() => {
    if (prevTotalSoldRef.current === null) {
      prevTotalSoldRef.current = tourTotals.totalSold;
      return;
    }
    const diff = tourTotals.totalSold - prevTotalSoldRef.current;
    prevTotalSoldRef.current = tourTotals.totalSold;
    if (diff > 0) {
      setRecentDelta(diff);
      const timer = window.setTimeout(() => setRecentDelta(null), 3500);
      return () => window.clearTimeout(timer);
    }
  }, [tourTotals.totalSold]);

  // Keep qty within remaining seats for selected show
  useEffect(() => {
    if (selectedStats.remaining > 0 && qty > Math.min(10, selectedStats.remaining)) {
      setQty(Math.max(1, Math.min(10, selectedStats.remaining)));
    }
  }, [selectedStats.remaining, qty]);

  // Sync owner edit fields when switching selected show
  useEffect(() => {
    if (!ownerEditOpen) return;
    setEditInAppSold(String(selectedStats.inAppSold));
    setEditExternalSold(String(selectedStats.externalSold));
    setEditCapacity(String(selectedStats.capacity));
    setAdminSaveMsg(null);
  }, [ownerEditOpen, selectedEvent.id, selectedStats.inAppSold, selectedStats.externalSold, selectedStats.capacity]);

  const pricing = useMemo(
    () =>
      computeEventTicketTotals({
        baseUnitUsd: selectedEvent.basePriceUsd,
        quantity: qty,
        hasProfile,
        isVipMember,
      }),
    [selectedEvent.basePriceUsd, qty, hasProfile, isVipMember]
  );

  const handleShareEvent = async (evt: WClubTicketEvent) => {
    const res = await shareFeatureLink({
      feature: 'event-ticket',
      id: evt.id,
      title: `${evt.title} · Thewclubbiggs® Live Show`,
      text: `Grab tickets for ${evt.title} in ${evt.city} (${evt.dateLabel}) on Thewclubbiggs®`,
    });
    if (res.status !== 'failed') {
      setSharedId(evt.id);
      window.setTimeout(() => setSharedId((prev) => (prev === evt.id ? null : prev)), 2000);
    }
  };

  const handleReserve = async (e: React.FormEvent) => {
    e.preventDefault();
    setReserveError(null);
    if (!hasProfile && !isVipMember) {
      onOpenProfile?.();
      return;
    }
    if (selectedStats.isSoldOut) {
      setReserveError('This show is currently sold out.');
      return;
    }
    if (!fullName.trim() || !email.trim() || submitting) return;
    setSubmitting(true);
    try {
      const refId = await reserveEventTicketsWithCounter(
        {
          tourId: selectedEvent.id,
          eventTitle: selectedEvent.title,
          city: selectedEvent.city,
          fullName: fullName.trim(),
          email: email.trim(),
          ticketTier: `${pricing.tierBenefitLabel} · ${formatUsd(pricing.totalUsd)}`,
          quantity: qty,
          notes: `Event Ticket RSVP | Base ${formatUsd(pricing.subtotalUsd)} | Discount -${formatUsd(
            pricing.discountUsd
          )} (${pricing.discountPercent}%) | Platform Ticketing Fee ${formatUsd(
            pricing.platformFeeUsd
          )} | Agency Ticketing Fee ${formatUsd(pricing.agencyFeeUsd)} | Exact Total ${formatUsd(
            pricing.totalUsd
          )}`,
        },
        selectedEvent.defaultCapacity
      );
      setTicketReceipt({
        receiptNumber: refId,
        title: 'W CLUB EVENT PASS',
        category: `${selectedEvent.city} · ${selectedEvent.venue}`,
        customerName: fullName.trim(),
        customerEmail: email.trim(),
        dateLabel: selectedEvent.dateLabel,
        items: [
          {
            label: `${selectedEvent.title} (×${qty})`,
            detail: `Standard ${formatUsd(selectedEvent.basePriceUsd)}/ticket`,
            amount: formatUsd(pricing.subtotalUsd),
          },
          ...(pricing.discountUsd > 0
            ? [
                {
                  label: pricing.tierBenefitLabel,
                  detail: isVipMember ? 'VIP Profile Benefit' : 'Free Profile Benefit',
                  amount: `-${formatUsd(pricing.discountUsd)}`,
                },
              ]
            : []),
          ...(pricing.platformFeeUsd > 0
            ? [
                {
                  label: `Event Platform Ticketing Fee (${Math.round(pricing.platformFeeRate * 100)}%)`,
                  detail: 'Non-VIP ticketing fee ($0 for VIP)',
                  amount: `+${formatUsd(pricing.platformFeeUsd)}`,
                },
              ]
            : []),
          {
            label: `Agency Ticketing Fee (${(pricing.agencyFeeRate * 100).toFixed(1)}%)`,
            detail: isVipMember ? 'VIP Single Fee Only' : 'Show Operations & Venue Check-In',
            amount: `+${formatUsd(pricing.agencyFeeUsd)}`,
          },
        ],
        totalLabel: 'EXACT TICKET TOTAL',
        totalAmount: formatUsd(pricing.totalUsd),
        statusLabel: isVipMember
          ? 'VIP Priority Access Confirmed'
          : 'Profile Event Access Confirmed',
      });
    } catch (err) {
      setReserveError(
        err instanceof Error ? err.message : 'Unable to complete ticket reservation right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveAdminCounter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwnerAdmin || savingAdminCounter) return;
    setSavingAdminCounter(true);
    setAdminSaveMsg(null);
    try {
      const parsedSold = Math.max(0, Math.round(Number(editInAppSold) || 0));
      const parsedExternal = Math.max(0, Math.round(Number(editExternalSold) || 0));
      const parsedCap = Math.max(1, Math.round(Number(editCapacity) || selectedEvent.defaultCapacity));
      await adminUpdateTicketCounter({
        eventId: selectedEvent.id,
        eventTitle: selectedEvent.title,
        soldCount: parsedSold,
        externalSoldCount: parsedExternal,
        capacity: parsedCap,
      });
      setAdminSaveMsg('Box office count synced live.');
      window.setTimeout(() => setAdminSaveMsg(null), 2500);
    } catch {
      setAdminSaveMsg('Could not save counter update.');
    } finally {
      setSavingAdminCounter(false);
    }
  };

  const maxOrderQty = Math.max(1, Math.min(10, selectedStats.remaining));

  return (
    <section className="rounded-[24px] bg-[#0F172A] text-white border border-slate-800 p-4 sm:p-5 space-y-4 shadow-lg">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[12px] font-mono uppercase tracking-[0.16em] text-amber-300 font-bold">
            <Ticket className="w-3.5 h-3.5" />
            <span>W Club Events &amp; Show Ticketing</span>
          </div>
          <h3
            className="text-lg sm:text-xl font-black tracking-tight leading-tight"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            Profile Access &amp; Member Ticket Discounts
          </h3>
          <p className="text-xs text-slate-300">
            Free profiles get <strong>15% off</strong> (6% platform + 3.5% agency ticketing fees).
            Paid / VIP profiles unlock <strong>30% off + Agency Fee ONLY (3.5%, $0 platform fee)</strong>.
          </p>
        </div>

        {/* Active Tier Status + Share Events */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="rounded-xl bg-white/[0.08] border border-white/15 px-3 py-2 text-xs">
            {isVipMember ? (
              <div className="flex items-center gap-1.5 font-extrabold text-amber-300">
                <Crown className="w-3.5 h-3.5" />
                <span>VIP · 30% Off · Agency Fee Only</span>
              </div>
            ) : hasProfile ? (
              <div className="flex items-center gap-1.5 font-extrabold text-emerald-300">
                <UserCheck className="w-3.5 h-3.5" />
                <span>Profile · 15% Off Tickets</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 font-extrabold text-rose-300">
                <Lock className="w-3.5 h-3.5" />
                <span>Profile Required for Event Access</span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => handleShareEvent(selectedEvent)}
            className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            title="Share selected live event"
          >
            {sharedId === selectedEvent.id ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Link Copied</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                <span>Share Show</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* LIVE BOX OFFICE TICKET SALES COUNTER */}
      <div className="rounded-2xl bg-slate-950/80 border border-amber-400/30 p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-amber-300 font-bold">
              Live Box Office Counter
            </span>
            {recentDelta !== null && (
              <span className="text-[11px] font-extrabold text-emerald-300 tabular-nums animate-pulse">
                +{recentDelta} just claimed
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-slate-400 tabular-nums">
              {WCLUB_TICKET_EVENTS.length} Active Shows
            </span>
            {isOwnerAdmin && (
              <button
                type="button"
                onClick={() => {
                  setEditInAppSold(String(selectedStats.inAppSold));
                  setEditExternalSold(String(selectedStats.externalSold));
                  setEditCapacity(String(selectedStats.capacity));
                  setAdminSaveMsg(null);
                  setOwnerEditOpen((v) => !v);
                }}
                className="h-7 px-2.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-200 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                {ownerEditOpen ? (
                  <>
                    <X className="w-3 h-3" />
                    <span>Close Sync</span>
                  </>
                ) : (
                  <>
                    <SlidersHorizontal className="w-3 h-3" />
                    <span>Sync Box Office</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* 3-Column Tabular Scoreboard */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Total Sold
            </div>
            <div className="mt-0.5 text-xl sm:text-2xl font-black text-amber-300 tabular-nums leading-none">
              {tourTotals.totalSold.toLocaleString()}
            </div>
            <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
              of {tourTotals.totalCapacity.toLocaleString()} tour passes
            </div>
          </div>

          <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 truncate">
              {selectedEvent.city.split(',')[0]} Sold
            </div>
            <div className="mt-0.5 text-xl sm:text-2xl font-black text-white tabular-nums leading-none">
              {selectedStats.totalSold.toLocaleString()}
            </div>
            <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
              {selectedStats.isSoldOut
                ? 'Sold Out'
                : `${selectedStats.remaining.toLocaleString()} seats left`}
            </div>
          </div>

          <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Show Fill
            </div>
            <div
              className={`mt-0.5 text-xl sm:text-2xl font-black tabular-nums leading-none ${
                selectedStats.isSoldOut
                  ? 'text-rose-400'
                  : selectedStats.isAlmostSoldOut
                  ? 'text-amber-300'
                  : 'text-emerald-300'
              }`}
            >
              {selectedStats.fillPercent}%
            </div>
            <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  selectedStats.isSoldOut
                    ? 'bg-rose-400'
                    : selectedStats.isAlmostSoldOut
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
                }`}
                style={{ width: `${Math.max(selectedStats.totalSold > 0 ? 4 : 0, selectedStats.fillPercent)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Owner-Only External Sales & Capacity Sync Panel */}
        {isOwnerAdmin && ownerEditOpen && (
          <form
            onSubmit={handleSaveAdminCounter}
            className="rounded-xl bg-white/[0.06] border border-amber-400/35 p-3 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-extrabold text-amber-200">
                Owner Box-Office Sync · {selectedEvent.city} ({selectedEvent.venue})
              </div>
              {adminSaveMsg && (
                <span className="text-[11px] font-bold text-emerald-300">{adminSaveMsg}</span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <label className="space-y-1">
                <span className="block text-[11px] font-mono uppercase text-slate-300">
                  In-App Sold
                </span>
                <input
                  type="number"
                  min={0}
                  max={1000000}
                  value={editInAppSold}
                  onChange={(e) => setEditInAppSold(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg bg-slate-900 border border-white/15 text-xs font-bold text-white tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[11px] font-mono uppercase text-slate-300">
                  External / Ticketmaster Sold
                </span>
                <input
                  type="number"
                  min={0}
                  max={1000000}
                  value={editExternalSold}
                  onChange={(e) => setEditExternalSold(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg bg-slate-900 border border-white/15 text-xs font-bold text-white tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[11px] font-mono uppercase text-slate-300">
                  Venue Capacity
                </span>
                <input
                  type="number"
                  min={1}
                  max={1000000}
                  value={editCapacity}
                  onChange={(e) => setEditCapacity(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg bg-slate-900 border border-white/15 text-xs font-bold text-white tabular-nums"
                />
              </label>
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-slate-400">
                Updates live for every visitor immediately.
              </span>
              <button
                type="submit"
                disabled={savingAdminCounter}
                className="h-8 px-3.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-[#0F172A] text-xs font-extrabold cursor-pointer transition-colors"
              >
                {savingAdminCounter ? 'Syncing...' : 'Save Live Count'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Compact Tier Details Toggle on Mobile (Always visible on sm+) */}
      <button
        type="button"
        onClick={() => setShowTierDetails((v) => !v)}
        className="sm:hidden w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-[13px] font-bold text-slate-200 cursor-pointer"
      >
        <span>Compare Profile &amp; VIP Ticket Fees</span>
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform ${showTierDetails ? 'rotate-180' : ''}`}
        />
      </button>

      {/* Tier Comparison Bar */}
      <div
        className={`${
          showTierDetails ? 'grid' : 'hidden sm:grid'
        } grid-cols-1 sm:grid-cols-3 gap-2 text-xs`}
      >
        <div className="rounded-xl bg-white/[0.05] border border-white/10 p-3">
          <div className="text-[12px] font-bold text-slate-400">Guest (No Profile)</div>
          <div className="font-extrabold text-white mt-0.5">Access Locked</div>
          <div className="text-[13px] text-slate-400">Create a free profile to enter events</div>
        </div>
        <div
          className={`rounded-xl border p-3 ${
            hasProfile && !isVipMember
              ? 'bg-emerald-500/15 border-emerald-400/50'
              : 'bg-white/[0.05] border-white/10'
          }`}
        >
          <div className="text-[12px] font-bold text-emerald-300">Free Profile (Non-VIP)</div>
          <div className="font-extrabold text-white mt-0.5">15% Off · Platform + Agency Fee</div>
          <div className="text-[13px] text-slate-300">6% platform + 3.5% agency ticketing fee</div>
        </div>
        <div
          className={`rounded-xl border p-3 ${
            isVipMember
              ? 'bg-amber-400/15 border-amber-400/60'
              : 'bg-white/[0.05] border-white/10'
          }`}
        >
          <div className="text-[12px] font-bold text-amber-300">Paid / VIP Profile</div>
          <div className="font-extrabold text-white mt-0.5">30% Off · Single Agency Fee Only</div>
          <div className="text-[13px] text-slate-300">$0 platform fee · 3.5% agency fee only</div>
        </div>
      </div>

      {ticketReceipt && (
        <CrumpleReceipt
          receipt={ticketReceipt}
          actionLabel="Book Another Event"
          onAction={() => setTicketReceipt(null)}
        />
      )}

      {/* Event Selector Cards — Clean Responsive Grid with Per-Show Live Sales Counter */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {WCLUB_TICKET_EVENTS.map((evt) => {
          const active = evt.id === selectedEventId;
          const evtStats = statsByEventId[evt.id];
          const evtPricing = computeEventTicketTotals({
            baseUnitUsd: evt.basePriceUsd,
            quantity: 1,
            hasProfile,
            isVipMember,
          });
          return (
            <div
              key={evt.id}
              onClick={() => {
                setSelectedEventId(evt.id);
                setReserveError(null);
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedEventId(evt.id);
                  setReserveError(null);
                }
              }}
              className={`rounded-2xl p-3.5 text-left border transition-all cursor-pointer space-y-2 ${
                active
                  ? 'bg-white text-[#0F172A] border-amber-400'
                  : 'bg-white/[0.06] text-white border-white/15 hover:bg-white/[0.1]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[13px] font-bold">
                <span className={active ? 'text-[#2563EB]' : 'text-amber-300'}>
                  <MapPin className="w-3 h-3 inline mr-1" />
                  {evt.city}
                </span>
                <span className="tabular-nums font-black">
                  {evtPricing.discountPercent > 0 ? (
                    <>
                      <span className={active ? 'text-emerald-700' : 'text-emerald-300'}>
                        {formatUsd(evtPricing.unitPriceUsd, false)}
                      </span>{' '}
                      <span className="line-through opacity-50 font-semibold">
                        {formatUsd(evt.basePriceUsd, false)}
                      </span>
                    </>
                  ) : (
                    formatUsd(evt.basePriceUsd, false)
                  )}
                </span>
              </div>
              <div className="text-xs font-extrabold leading-snug">{evt.title}</div>

              {/* Per-Show Live Sales Counter + Fill Bar */}
              <div className="space-y-1 pt-0.5">
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold tabular-nums">
                  <span className={active ? 'text-slate-700' : 'text-slate-200'}>
                    {evtStats.totalSold.toLocaleString()} / {evtStats.capacity.toLocaleString()} sold
                  </span>
                  {evtStats.isSoldOut ? (
                    <span className="font-extrabold uppercase tracking-wider text-rose-500">
                      Sold Out
                    </span>
                  ) : evtStats.isAlmostSoldOut ? (
                    <span className="inline-flex items-center gap-0.5 font-extrabold text-amber-500">
                      <Flame className="w-3 h-3" />
                      <span>{evtStats.remaining} left · Low</span>
                    </span>
                  ) : (
                    <span className={active ? 'text-emerald-700' : 'text-emerald-300'}>
                      {evtStats.remaining.toLocaleString()} remaining
                    </span>
                  )}
                </div>
                <div
                  className={`h-1.5 w-full rounded-full overflow-hidden ${
                    active ? 'bg-slate-200' : 'bg-white/10'
                  }`}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      evtStats.isSoldOut
                        ? 'bg-rose-500'
                        : evtStats.isAlmostSoldOut
                        ? 'bg-amber-400'
                        : active
                        ? 'bg-emerald-600'
                        : 'bg-emerald-400'
                    }`}
                    style={{
                      width: `${Math.max(evtStats.totalSold > 0 ? 4 : 0, evtStats.fillPercent)}%`,
                    }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className={`text-[13px] ${active ? 'text-slate-500' : 'text-slate-300'}`}>
                  <Calendar className="w-3 h-3 inline mr-1" />
                  {evt.dateLabel} · {evt.venue}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {evt.ticketUrl && (
                    <a
                      href={evt.ticketUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className={`h-7 px-2.5 rounded-lg text-[11px] font-extrabold no-underline inline-flex items-center gap-1 transition-colors ${
                        active
                          ? 'bg-[#0F172A] hover:bg-black text-amber-300'
                          : 'bg-amber-400 hover:bg-amber-300 text-[#0F172A]'
                      }`}
                    >
                      <span>{evt.ticketLabel || 'Book Tickets'}</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleShareEvent(evt);
                    }}
                    aria-label={`Share ${evt.title}`}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        : 'bg-white/10 hover:bg-white/20 text-white'
                    }`}
                  >
                    {sharedId === evt.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Share2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Access Gate OR Live Ticket Reservation Form */}
      {!hasProfile && !isVipMember ? (
        <div className="rounded-2xl bg-white/[0.08] border border-white/15 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-extrabold text-white">
              Unlock Event Access + Instant 15% Ticket Discount
            </div>
            <p className="text-[13px] text-slate-300">
              Create your free W Club profile in 15 seconds to reserve tickets at member pricing.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onOpenProfile && (
              <button
                type="button"
                onClick={onOpenProfile}
                className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-[#0F172A] text-xs font-extrabold cursor-pointer whitespace-nowrap"
              >
                Create Free Profile (-15%)
              </button>
            )}
            {onOpenVipUpgrade && (
              <button
                type="button"
                onClick={onOpenVipUpgrade}
                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F172A] text-xs font-extrabold cursor-pointer whitespace-nowrap"
              >
                Join VIP (-30% · No Platform Fee)
              </button>
            )}
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleReserve}
          className="rounded-2xl bg-white text-[#0F172A] p-4 space-y-3"
        >
          {reserveError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700">
              {reserveError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              required
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Full Name *"
              disabled={selectedStats.isSoldOut}
              className="h-10 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-medium disabled:opacity-50"
            />
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email for Pass *"
              disabled={selectedStats.isSoldOut}
              className="h-10 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-medium disabled:opacity-50"
            />
            <div className="flex items-center gap-2">
              <label className="text-[13px] font-bold text-slate-600 shrink-0">Qty</label>
              <input
                type="number"
                min={1}
                max={maxOrderQty}
                value={qty}
                disabled={selectedStats.isSoldOut}
                onChange={(e) =>
                  setQty(Math.max(1, Math.min(maxOrderQty, Number(e.target.value) || 1)))
                }
                className="w-full h-10 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-bold tabular-nums disabled:opacity-50"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="text-xs tabular-nums space-y-0.5">
              <div className="text-slate-500">
                Tickets {formatUsd(pricing.subtotalUsd)} ·{' '}
                <span className="text-emerald-700 font-bold">
                  {pricing.tierBenefitLabel} (-{formatUsd(pricing.discountUsd)})
                </span>
              </div>
              <div className="text-[13px] text-slate-600">
                {isVipMember ? (
                  <>
                    Ticketing Fee: <strong>Agency Fee Only (3.5% · {formatUsd(pricing.agencyFeeUsd)})</strong> ·{' '}
                    <span className="text-emerald-700 font-bold">$0 Platform Fee</span>
                  </>
                ) : (
                  <>
                    Ticketing Fees: Platform (6% · {formatUsd(pricing.platformFeeUsd)}) + Agency (3.5% ·{' '}
                    {formatUsd(pricing.agencyFeeUsd)})
                  </>
                )}
              </div>
              <div className="text-sm font-black text-[#0F172A]">
                Exact Ticket Total: {formatUsd(pricing.totalUsd)}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedEvent.ticketUrl && (
                <a
                  href={selectedEvent.ticketUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F172A] text-xs font-extrabold no-underline inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Ticket className="w-3.5 h-3.5" />
                  <span>{selectedEvent.ticketLabel || 'Book Tickets'}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              )}
              {!isVipMember && onOpenVipUpgrade && (
                <button
                  type="button"
                  onClick={onOpenVipUpgrade}
                  className="px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  Upgrade VIP ($0 Platform Fee)
                </button>
              )}
              <button
                type="submit"
                disabled={submitting || selectedStats.isSoldOut}
                className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-black disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  {selectedStats.isSoldOut
                    ? 'Show Sold Out'
                    : submitting
                    ? 'Reserving...'
                    : `Reserve Pass · ${formatUsd(pricing.totalUsd)}`}
                </span>
              </button>
            </div>
          </div>
        </form>
      )}
    </section>
  );
};
