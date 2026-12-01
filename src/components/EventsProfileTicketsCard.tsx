/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Crown,
  Lock,
  MapPin,
  Share2,
  Ticket,
  UserCheck,
} from 'lucide-react';
import { computeEventTicketTotals, formatUsd } from '../utils/coreMetrics';
import { submitEventTicketBooking } from '../services/community';
import { shareFeatureLink } from '../utils/shareFeature';
import { CrumpleReceipt, CrumpleReceiptData } from './CrumpleReceipt';

interface WClubEventItem {
  id: string;
  title: string;
  city: string;
  dateLabel: string;
  venue: string;
  basePriceUsd: number;
}

const UPCOMING_WCLUB_EVENTS: WClubEventItem[] = [
  {
    id: 'evt-nashville-session',
    title: 'W Club Live Listening & Creator Mixer',
    city: 'Nashville, TN',
    dateLabel: 'Next Friday · 8:00 PM',
    venue: 'Biggs Private Studio Loft',
    basePriceUsd: 40,
  },
  {
    id: 'evt-atl-popup',
    title: '“Book Me” × “X” Pop-Up & Live Showcase',
    city: 'Atlanta, GA',
    dateLabel: 'Upcoming Saturday · 7:30 PM',
    venue: 'Midtown Loft Gallery',
    basePriceUsd: 55,
  },
  {
    id: 'evt-vip-summit',
    title: 'UGC Creators & Brands Pitch Night',
    city: 'Los Angeles, CA',
    dateLabel: 'Next Month · 6:30 PM',
    venue: 'Westside Soundstage',
    basePriceUsd: 75,
  },
];

interface EventsProfileTicketsCardProps {
  hasProfile: boolean;
  isVipMember: boolean;
  defaultName?: string;
  defaultEmail?: string;
  onOpenProfile?: () => void;
  onOpenVipUpgrade?: () => void;
}

export const EventsProfileTicketsCard: React.FC<EventsProfileTicketsCardProps> = ({
  hasProfile,
  isVipMember,
  defaultName = '',
  defaultEmail = '',
  onOpenProfile,
  onOpenVipUpgrade,
}) => {
  const [selectedEventId, setSelectedEventId] = useState<string>(UPCOMING_WCLUB_EVENTS[0].id);
  const [qty, setQty] = useState<number>(1);
  const [fullName, setFullName] = useState(defaultName);
  const [email, setEmail] = useState(defaultEmail);
  const [submitting, setSubmitting] = useState(false);
  const [ticketReceipt, setTicketReceipt] = useState<CrumpleReceiptData | null>(null);
  const [sharedId, setSharedId] = useState<string | null>(null);
  const [showTierDetails, setShowTierDetails] = useState(false);

  const selectedEvent = useMemo(
    () => UPCOMING_WCLUB_EVENTS.find((e) => e.id === selectedEventId) || UPCOMING_WCLUB_EVENTS[0],
    [selectedEventId]
  );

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

  const handleShareEvent = async (evt: WClubEventItem) => {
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
    if (!hasProfile && !isVipMember) {
      onOpenProfile?.();
      return;
    }
    if (!fullName.trim() || !email.trim() || submitting) return;
    setSubmitting(true);
    try {
      const refId = await submitEventTicketBooking({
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
      });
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
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="rounded-[24px] bg-[#0F172A] text-white border border-slate-800 p-4 sm:p-5 space-y-4 shadow-lg">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[10.5px] font-mono uppercase tracking-[0.16em] text-amber-300 font-bold">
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

      {/* Compact Tier Details Toggle on Mobile (Always visible on sm+) */}
      <button
        type="button"
        onClick={() => setShowTierDetails((v) => !v)}
        className="sm:hidden w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-[11px] font-bold text-slate-200 cursor-pointer"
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
          <div className="text-[10.5px] font-bold text-slate-400">Guest (No Profile)</div>
          <div className="font-extrabold text-white mt-0.5">Access Locked</div>
          <div className="text-[11px] text-slate-400">Create a free profile to enter events</div>
        </div>
        <div
          className={`rounded-xl border p-3 ${
            hasProfile && !isVipMember
              ? 'bg-emerald-500/15 border-emerald-400/50'
              : 'bg-white/[0.05] border-white/10'
          }`}
        >
          <div className="text-[10.5px] font-bold text-emerald-300">Free Profile (Non-VIP)</div>
          <div className="font-extrabold text-white mt-0.5">15% Off · Platform + Agency Fee</div>
          <div className="text-[11px] text-slate-300">6% platform + 3.5% agency ticketing fee</div>
        </div>
        <div
          className={`rounded-xl border p-3 ${
            isVipMember
              ? 'bg-amber-400/15 border-amber-400/60'
              : 'bg-white/[0.05] border-white/10'
          }`}
        >
          <div className="text-[10.5px] font-bold text-amber-300">Paid / VIP Profile</div>
          <div className="font-extrabold text-white mt-0.5">30% Off · Single Agency Fee Only</div>
          <div className="text-[11px] text-slate-300">$0 platform fee · 3.5% agency fee only</div>
        </div>
      </div>

      {ticketReceipt && (
        <CrumpleReceipt
          receipt={ticketReceipt}
          actionLabel="Book Another Event"
          onAction={() => setTicketReceipt(null)}
        />
      )}

      {/* Event Selector Cards — Horizontal snap carousel on mobile, 3-col grid on md+ */}
      <div className="flex md:grid md:grid-cols-3 gap-2.5 overflow-x-auto md:overflow-visible no-scrollbar snap-x snap-mandatory pb-0.5">
        {UPCOMING_WCLUB_EVENTS.map((evt) => {
          const active = evt.id === selectedEventId;
          const evtPricing = computeEventTicketTotals({
            baseUnitUsd: evt.basePriceUsd,
            quantity: 1,
            hasProfile,
            isVipMember,
          });
          return (
            <div
              key={evt.id}
              onClick={() => setSelectedEventId(evt.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedEventId(evt.id);
                }
              }}
              className={`min-w-[235px] max-w-[260px] md:min-w-0 md:max-w-none snap-start shrink-0 rounded-2xl p-3.5 text-left border transition-all cursor-pointer space-y-2 ${
                active
                  ? 'bg-white text-[#0F172A] border-amber-400'
                  : 'bg-white/[0.06] text-white border-white/15 hover:bg-white/[0.1]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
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
              <div className="flex items-center justify-between gap-2">
                <div className={`text-[11px] ${active ? 'text-slate-500' : 'text-slate-300'}`}>
                  <Calendar className="w-3 h-3 inline mr-1" />
                  {evt.dateLabel} · {evt.venue}
                </div>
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
            <p className="text-[11.5px] text-slate-300">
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              required
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Full Name *"
              className="h-10 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-medium"
            />
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email for Pass *"
              className="h-10 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-medium"
            />
            <div className="flex items-center gap-2">
              <label className="text-[11px] font-bold text-slate-600 shrink-0">Qty</label>
              <input
                type="number"
                min={1}
                max={10}
                value={qty}
                onChange={(e) => setQty(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
                className="w-full h-10 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-bold tabular-nums"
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
              <div className="text-[11px] text-slate-600">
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

            <div className="flex items-center gap-2">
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
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-black disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>{submitting ? 'Reserving...' : `Reserve Pass · ${formatUsd(pricing.totalUsd)}`}</span>
              </button>
            </div>
          </div>
        </form>
      )}
    </section>
  );
};
