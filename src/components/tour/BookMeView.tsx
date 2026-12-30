import { useState, type Dispatch, type SetStateAction } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { Calendar, CheckCircle2, DollarSign, Ticket } from 'lucide-react';
import { cashAppLink } from '../../config/advertise';
import { BIZ_CONTACT, submitEventTicketBooking } from '../../services/community';
import {
  createUgcTransfer,
  MAX_TRANSFER_USD,
  MIN_TRANSFER_USD,
} from '../../services/ugcTransfers';
import { type BookingAvailabilitySlot, buildSafeISODateTime, type PendingBooking, type UgcTransfer } from '../../types';
import { playIpodSound } from '../../utils/ipodSounds';
import { CrumpleReceipt, type CrumpleReceiptData } from '../CrumpleReceipt';
import type { BookingSubView } from './types';
import { BOOK_ME_GROUPS, BOOK_ME_PRESETS } from './bookingPresets';
import { CrinkledNotebookScrap, WoodWritingDesk } from './PaperDecor';
import { AdvertiseSection } from './AdvertiseSection';

function parseBudgetNumber(raw: string): number {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 1 ? Math.round(num * 100) / 100 : 0;
}

function makeClientSenderId(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28);
  return `booker_${slug || 'client'}_${Date.now().toString(36).slice(-4)}`;
}

export interface BookMeViewProps {
  availabilityByDate: Record<string, BookingAvailabilitySlot>;
  bookMeReceipt: CrumpleReceiptData | null;
  currentUser: FirebaseUser | null;
  customShowBudget: string;
  customShowEmail: string;
  customShowName: string;
  customShowPhone: string;
  customShowRef: string | null;
  navigateSubView: (next: BookingSubView) => void;
  onOpenCalendar: ((dateKey?: string | undefined) => void) | undefined;
  setBookMeReceipt: Dispatch<SetStateAction<CrumpleReceiptData | null>>;
  setCustomShowBudget: Dispatch<SetStateAction<string>>;
  setCustomShowEmail: Dispatch<SetStateAction<string>>;
  setCustomShowName: Dispatch<SetStateAction<string>>;
  setCustomShowPhone: Dispatch<SetStateAction<string>>;
  setCustomShowRef: Dispatch<SetStateAction<string | null>>;
  setPendingBooking: Dispatch<SetStateAction<PendingBooking | null>>;
  setSubmittingCustomShow: Dispatch<SetStateAction<boolean>>;
  setTourBookingForm: Dispatch<SetStateAction<{ city: string; venue: string; date: string; time: string; type: string; notes: string; }>>;
  submittingCustomShow: boolean;
  tourBookingForm: { city: string; venue: string; date: string; time: string; type: string; notes: string; };
}

export function BookMeView({
  availabilityByDate,
  bookMeReceipt,
  currentUser,
  customShowBudget,
  customShowEmail,
  customShowName,
  customShowPhone,
  customShowRef,
  navigateSubView,
  onOpenCalendar,
  setBookMeReceipt,
  setCustomShowBudget,
  setCustomShowEmail,
  setCustomShowName,
  setCustomShowPhone,
  setCustomShowRef,
  setPendingBooking,
  setSubmittingCustomShow,
  setTourBookingForm,
  submittingCustomShow,
  tourBookingForm,
}: BookMeViewProps) {
  const [step2Amount, setStep2Amount] = useState<string>('');
  const [step2Memo, setStep2Memo] = useState<string>('');
  const [step2Paying, setStep2Paying] = useState(false);
  const [step2Error, setStep2Error] = useState<string | null>(null);
  const [step2Transfer, setStep2Transfer] = useState<UgcTransfer | null>(null);

  const parsedOfferBudget = parseBudgetNumber(customShowBudget);
  const suggestedDeposit =
    parsedOfferBudget > 0
      ? Math.max(MIN_TRANSFER_USD, Math.round(parsedOfferBudget * 0.25 * 100) / 100)
      : 250;
  const suggestedFull = parsedOfferBudget > 0 ? parsedOfferBudget : 1000;

  const handlePayArtistBooking = async () => {
    if (!customShowRef || step2Paying) return;
    setStep2Error(null);
    const amount = parseBudgetNumber(step2Amount);
    if (!amount || amount < MIN_TRANSFER_USD || amount > MAX_TRANSFER_USD) {
      setStep2Error(
        `Enter an amount between $${MIN_TRANSFER_USD} and $${MAX_TRANSFER_USD.toLocaleString()}.`
      );
      return;
    }
    setStep2Paying(true);
    try {
      const payerName =
        customShowName.trim() || currentUser?.displayName || 'Booking Client';
      const payerHandle = `@${payerName
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 20) || 'client'}`;
      const tx = await createUgcTransfer({
        transferType: 'pay',
        pledge: true,
        amountUsd: amount,
        note:
          step2Memo.trim() ||
          `Book Me (${tourBookingForm.type}) · Ref ${customShowRef}`,
        fromProfileId: makeClientSenderId(payerName),
        fromName: payerName,
        fromHandle: payerHandle,
        toProfileId: 'mrbiggs717o_artist',
        toName: 'Mrbiggs717o',
        toHandle: '@mrbiggs717o',
      });
      playIpodSound('confirm');
      setStep2Transfer(tx);
      setBookMeReceipt((prev) =>
        prev
          ? {
              ...prev,
              statusLabel: `Pledge logged $${tx.amountUsd.toLocaleString()} · NOT paid/locked until Cash App payment is confirmed`,
              items: [
                ...prev.items,
                {
                  label: 'Step 2 Pledge Logged (pending)',
                  detail: `Pay $thewclubbiggsllc on Cash App · Ref ${tx.transferId.slice(-6).toUpperCase()}`,
                  amount: `$${tx.amountUsd.toLocaleString()}`,
                },
              ],
            }
          : prev
      );
    } catch (err) {
      setStep2Error(
        err instanceof Error ? err.message : 'Could not log that pledge right now.'
      );
    } finally {
      setStep2Paying(false);
    }
  };

  return (
    <WoodWritingDesk>
      {/* Clean Booking Header */}
      <CrinkledNotebookScrap className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#78716C]">
            {customShowRef ? 'Step 2 of 2 · Pledge + Pay on Cash App' : 'Step 1 of 2 · Booking Offer'}
          </div>
          <h3
            className="text-xl sm:text-2xl font-bold text-[#141311] mt-0.5 leading-tight"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            {tourBookingForm.type}
          </h3>
        </div>

        <div className="w-full sm:w-auto">
          <label className="block text-[12px] font-semibold text-[#57534E] mb-1">
            Change Service
          </label>
          <select
            value={tourBookingForm.type}
            onChange={(e) => {
              const val = e.target.value;
              if (val === '__OPEN_LIVE_CALENDAR__') {
                onOpenCalendar?.();
                return;
              }
              const match = BOOK_ME_PRESETS.find((p) => p.value === val);
              if (match?.routeTo) {
                navigateSubView(match.routeTo);
                return;
              }
              setTourBookingForm((prev) => ({ ...prev, type: val }));
            }}
            className="w-full sm:w-auto min-h-[42px] bg-[#F5F4F0] border border-black/10 rounded-xl px-3 py-1.5 text-xs font-semibold text-[#141311] focus:outline-none focus:ring-2 focus:ring-[#141311]/20"
          >
            {BOOK_ME_GROUPS.map((group) => (
              <optgroup key={group.id} label={group.label}>
                {BOOK_ME_PRESETS.filter((p) => p.group === group.id).map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      </CrinkledNotebookScrap>

      {customShowRef && bookMeReceipt && (
        <div className="animate-fadeIn space-y-4">
          {/* Step 2: Cash App Style Pay Mrbiggs717o Card */}
          <div className="rounded-[24px] bg-[#0B1220] text-white border border-white/15 p-5 shadow-[0_14px_34px_rgba(0,0,0,0.35)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-black uppercase tracking-[0.14em] text-[#00D632]">
                  Step 2 · Pledge, then pay Mrbiggs717o on Cash App
                </div>
                <h4 className="text-base font-extrabold text-white mt-0.5">
                  {tourBookingForm.type} Booking — pending until payment is confirmed
                </h4>
                <p className="text-xs text-white/70 mt-1">
                  Logging a pledge here does not pay or lock anything. Pay $thewclubbiggsllc on Cash App; the booking locks only once Biggs confirms it.
                </p>
              </div>
              <span className="text-xs font-mono text-white/65">Ref {customShowRef}</span>
            </div>

            {step2Transfer ? (
              <div className="space-y-3">
                <div className="rounded-2xl bg-white/10 border border-white/20 p-4 flex items-center gap-3">
                  <CheckCircle2 className="w-7 h-7 text-[#00D632] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-black text-white tabular-nums">
                      Pledge logged: ${step2Transfer.amountUsd.toLocaleString()} — not paid yet
                    </div>
                    <div className="text-xs text-white/75">
                      Booking is not locked until your Cash App payment to $thewclubbiggsllc is confirmed.
                    </div>
                  </div>
                </div>
                <a
                  href={cashAppLink(step2Transfer.amountUsd)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[48px] rounded-2xl bg-[#00D632] hover:bg-[#00BE2C] text-[#052E16] text-sm font-black inline-flex items-center justify-center gap-1.5 no-underline"
                >
                  <DollarSign className="w-4 h-4 stroke-[2.75]" />
                  {`Pay on Cash App · $${step2Transfer.amountUsd.toLocaleString()}`}
                </a>
              </div>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-1 border-b border-white/15 pb-1">
                    <span className="text-2xl font-black text-[#00D632]">$</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={step2Amount}
                      onChange={(e) => setStep2Amount(e.target.value)}
                      placeholder={String(suggestedDeposit)}
                      aria-label="Booking payment amount in USD"
                      className="w-32 bg-transparent text-3xl font-black text-white tabular-nums focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setStep2Amount(String(suggestedDeposit))}
                      className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer tabular-nums"
                    >
                      25% Deposit (${suggestedDeposit.toLocaleString()})
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep2Amount(String(suggestedFull))}
                      className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer tabular-nums"
                    >
                      Full (${suggestedFull.toLocaleString()})
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  maxLength={150}
                  value={step2Memo}
                  onChange={(e) => setStep2Memo(e.target.value)}
                  placeholder={`Book Me: ${tourBookingForm.type} (${tourBookingForm.date})`}
                  className="w-full h-10 px-3.5 rounded-xl bg-white/10 border border-white/15 text-xs font-medium text-white placeholder:text-white/45 focus:outline-none focus:border-[#00D632]"
                />

                {step2Error && (
                  <div className="text-xs font-semibold text-rose-200 bg-rose-950/60 border border-rose-500/40 rounded-xl px-3 py-2">
                    {step2Error}
                  </div>
                )}

                <button
                  type="button"
                  disabled={step2Paying}
                  onClick={() => void handlePayArtistBooking()}
                  className="w-full min-h-[48px] rounded-2xl bg-[#00D632] hover:bg-[#00BE2C] disabled:opacity-60 text-[#052E16] text-sm font-black cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <DollarSign className="w-4 h-4 stroke-[2.75]" />
                  <span>
                    {step2Paying
                      ? 'Logging Pledge...'
                      : `Log Pledge for Mrbiggs717o${
                          parseBudgetNumber(step2Amount) > 0
                            ? ` · $${parseBudgetNumber(step2Amount).toLocaleString()}`
                            : ''
                        }`}
                  </span>
                </button>
              </>
            )}
          </div>

          <CrumpleReceipt
            receipt={bookMeReceipt}
            actionLabel="New Booking Request"
            onAction={() => {
              setCustomShowRef(null);
              setBookMeReceipt(null);
              setStep2Transfer(null);
              setStep2Error(null);
            }}
          />
        </div>
      )}

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            !tourBookingForm.city.trim() ||
            !tourBookingForm.venue.trim() ||
            !tourBookingForm.date ||
            submittingCustomShow
          ) {
            return;
          }
          setSubmittingCustomShow(true);
          try {
            const organizerName =
              customShowName.trim() || currentUser?.displayName || 'Booking Client';
            const organizerEmail =
              customShowEmail.trim() || currentUser?.email || BIZ_CONTACT.email;
            const formattedBudget = customShowBudget.trim()
              ? /^\d/.test(customShowBudget.trim())
                ? `$${customShowBudget.trim()}`
                : customShowBudget.trim()
              : 'Open / Quote';
            const refId = await submitEventTicketBooking({
              tourId: `book-me-${tourBookingForm.date}`,
              eventTitle: `Book Me: ${tourBookingForm.type} @ ${tourBookingForm.venue} (${tourBookingForm.date})`,
              city: tourBookingForm.city.trim(),
              fullName: organizerName,
              email: organizerEmail,
              phone: customShowPhone.trim() || undefined,
              ticketTier: `${tourBookingForm.type} · Budget: ${formattedBudget}`,
              quantity: 1,
              notes: `Start: ${tourBookingForm.time || '20:00'} | ${
                tourBookingForm.notes.trim() || 'Direct Book Me request'
              }`,
            });
            playIpodSound('confirm');
            setCustomShowRef(refId);
            const numericOffer = parseBudgetNumber(customShowBudget);
            const initDep =
              numericOffer > 0
                ? Math.max(MIN_TRANSFER_USD, Math.round(numericOffer * 0.25 * 100) / 100)
                : 250;
            setStep2Amount(String(initDep));
            setStep2Memo(`Book Me: ${tourBookingForm.type} (${tourBookingForm.date})`.slice(0, 150));
            setStep2Transfer(null);
            setStep2Error(null);
            setBookMeReceipt({
              receiptNumber: refId,
              title: 'BOOK ME SERVICE INVOICE',
              category: tourBookingForm.type,
              customerName: organizerName,
              customerEmail: organizerEmail,
              dateLabel: tourBookingForm.date,
              items: [
                {
                  label: tourBookingForm.type,
                  detail: `${tourBookingForm.venue.trim()} · ${tourBookingForm.city.trim()}`,
                  amount: formattedBudget,
                },
                {
                  label: 'Call / Start Time',
                  detail: tourBookingForm.time || '20:00',
                  amount: 'LOGGED',
                },
              ],
              totalLabel: 'INVOICE / BUDGET',
              totalAmount: formattedBudget,
              statusLabel: 'Step 1 Logged · Step 2: pledge + pay on Cash App (not locked until confirmed)',
              notes: tourBookingForm.notes.trim() || undefined,
            });
          } finally {
            setSubmittingCustomShow(false);
          }
        }}
        className="space-y-5"
      >
        {/* Contact Info */}
        <CrinkledNotebookScrap>
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#78716C] mb-3">
            01. Contact Details
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#57534E] mb-1.5">
                Your Name / Brand / Agency *
              </label>
              <input
                required
                type="text"
                maxLength={100}
                value={customShowName}
                onChange={(e) => setCustomShowName(e.target.value)}
                placeholder="Your name or brand"
                className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none focus:ring-2 focus:ring-[#141311]/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#57534E] mb-1.5">
                Contact Email *
              </label>
              <input
                required
                type="email"
                maxLength={150}
                value={customShowEmail}
                onChange={(e) => setCustomShowEmail(e.target.value)}
                placeholder="bookings@company.com"
                className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none focus:ring-2 focus:ring-[#141311]/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#57534E] mb-1.5">
                Phone / WhatsApp
              </label>
              <input
                type="tel"
                maxLength={40}
                value={customShowPhone}
                onChange={(e) => setCustomShowPhone(e.target.value)}
                placeholder="+1 (615) ..."
                className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none focus:ring-2 focus:ring-[#141311]/20"
              />
            </div>
          </div>
        </CrinkledNotebookScrap>

        {/* Where & When */}
        <CrinkledNotebookScrap>
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#78716C] mb-3">
            02. Where &amp; When
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#57534E] mb-1.5">
                City / Remote *
              </label>
              <input
                required
                type="text"
                value={tourBookingForm.city}
                onChange={(e) =>
                  setTourBookingForm({ ...tourBookingForm, city: e.target.value })
                }
                placeholder="e.g. Nashville, TN or Remote"
                className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none focus:ring-2 focus:ring-[#141311]/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#57534E] mb-1.5">
                Venue / Studio / Platform *
              </label>
              <input
                required
                type="text"
                value={tourBookingForm.venue}
                onChange={(e) =>
                  setTourBookingForm({ ...tourBookingForm, venue: e.target.value })
                }
                placeholder="Studio Set, Podcast, Twitch, IG..."
                className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none focus:ring-2 focus:ring-[#141311]/20"
              />
            </div>
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-semibold text-[#57534E]">
                  Target Date *
                </label>
                {onOpenCalendar && (
                  <button
                    type="button"
                    onClick={() => {
                      playIpodSound('select');
                      onOpenCalendar(tourBookingForm.date || undefined);
                    }}
                    className="text-xs font-semibold text-[#141311] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                  >
                    Open Live Calendar
                  </button>
                )}
              </div>
              <input
                required
                type="date"
                value={tourBookingForm.date}
                onChange={(e) =>
                  setTourBookingForm({ ...tourBookingForm, date: e.target.value })
                }
                className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 text-sm font-medium text-[#141311] focus:outline-none focus:ring-2 focus:ring-[#141311]/20"
              />
              {tourBookingForm.date && (() => {
                const slot = availabilityByDate[tourBookingForm.date];
                const status = slot?.status || 'open';
                return (
                  <div className="mt-1.5 text-xs font-medium">
                    {status === 'open' && (
                      <span className="text-emerald-700">
                        Open — available for booking requests
                      </span>
                    )}
                    {status === 'pending' && (
                      <span className="text-amber-700">
                        Pending ({slot?.requestCount || 1} inquiry) — still open for offers
                      </span>
                    )}
                    {status === 'booked' && (
                      <span className="text-rose-700">
                        Booked{slot?.cityLabel ? ` (${slot.cityLabel})` : ''} — pick another open date
                      </span>
                    )}
                    {status === 'blocked' && (
                      <span className="text-[#57534E]">
                        Hold / Unavailable — check calendar for next open date
                      </span>
                    )}
                  </div>
                );
              })()}
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#57534E] mb-1.5">
                Call / Start Time
              </label>
              <input
                type="time"
                value={tourBookingForm.time}
                onChange={(e) =>
                  setTourBookingForm({ ...tourBookingForm, time: e.target.value })
                }
                className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 text-sm font-medium text-[#141311] focus:outline-none focus:ring-2 focus:ring-[#141311]/20"
              />
            </div>
          </div>
        </CrinkledNotebookScrap>

        {/* Budget & Notes */}
        <CrinkledNotebookScrap className="space-y-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <label
                htmlFor="book-me-budget-line"
                className="text-xs font-semibold uppercase tracking-[0.14em] text-[#78716C]"
              >
                03. Your Budget
              </label>
              <span className="text-xs text-[#78716C]">
                Enter the amount you’re offering
              </span>
            </div>

            <div className="flex items-center gap-2 bg-[#F5F4F0] rounded-2xl px-4 py-3 border border-black/8 focus-within:ring-2 focus-within:ring-[#141311]/20">
              <span
                aria-hidden="true"
                className="text-xl font-bold text-[#78716C] select-none"
              >
                $
              </span>
              <input
                id="book-me-budget-line"
                type="text"
                inputMode="decimal"
                maxLength={80}
                value={customShowBudget}
                onChange={(e) => setCustomShowBudget(e.target.value)}
                placeholder="0"
                aria-label="Type your booking budget"
                className="w-full bg-transparent text-2xl font-bold text-[#141311] placeholder:text-[#C7C3BA] focus:outline-none tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="book-me-notes-sheet"
              className="block text-xs font-semibold text-[#57534E]"
            >
              Details, Concept &amp; Notes
            </label>
            <textarea
              id="book-me-notes-sheet"
              rows={3}
              value={tourBookingForm.notes}
              onChange={(e) =>
                setTourBookingForm({ ...tourBookingForm, notes: e.target.value })
              }
              placeholder="Beat/BPM for features, podcast topic, acting role details, stream channel, or shoot schedule..."
              className="w-full bg-[#F5F4F0] rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none focus:ring-2 focus:ring-[#141311]/20 resize-y min-h-[88px]"
            />
          </div>
        </CrinkledNotebookScrap>

        {/* Action Strip */}
        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="submit"
            disabled={submittingCustomShow}
            className="flex-1 py-3 px-5 min-h-[50px] rounded-2xl bg-white hover:bg-[#F5F4F0] text-[#141311] font-bold text-sm cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 shadow-[0_10px_24px_rgba(0,0,0,0.36)] transition-colors whitespace-nowrap"
          >
            <Ticket className="w-4 h-4 text-[#141311] shrink-0" strokeWidth={2.3} />
            <span>
              {submittingCustomShow
                ? 'Sending Booking...'
                : `Step 1: Send Offer · ${tourBookingForm.type}`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!tourBookingForm.city || !tourBookingForm.venue || !tourBookingForm.date)
                return;
              const { startISO, endISO } = buildSafeISODateTime(
                tourBookingForm.date,
                tourBookingForm.time || '20:00',
                210
              );
              setPendingBooking({
                type: 'tour',
                summary: `Book Me (${tourBookingForm.type}): ${tourBookingForm.city} — ${tourBookingForm.venue}`,
                description: `Direct Book Me hold.\nCategory: ${tourBookingForm.type}\nBudget: ${
                  customShowBudget.trim()
                    ? /^\d/.test(customShowBudget.trim())
                      ? `$${customShowBudget.trim()}`
                      : customShowBudget.trim()
                    : 'Open / Negotiable'
                }\nLocation / Platform: ${tourBookingForm.city} - ${tourBookingForm.venue}\nNotes: ${tourBookingForm.notes || 'None provided'}\nEntity: ${BIZ_CONTACT.legalName}\nContact: ${BIZ_CONTACT.email}`,
                location: `${tourBookingForm.venue}, ${tourBookingForm.city}`,
                startDateTime: startISO,
                endDateTime: endISO,
                displayDate: tourBookingForm.date,
                displayTime: `${tourBookingForm.time || '20:00'} (3.5 hrs)`,
                attendeeEmail: customShowEmail || currentUser?.email || undefined,
              });
            }}
            className="sm:w-auto py-3 px-5 min-h-[50px] rounded-2xl bg-white/10 hover:bg-white/18 text-white border border-white/18 font-semibold text-xs cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
          >
            <Calendar className="w-4 h-4 text-[#F3D38C]" strokeWidth={2.2} />
            <span>Add Calendar Hold</span>
          </button>
        </div>
      </form>
      <AdvertiseSection />
    </WoodWritingDesk>
  );
}
