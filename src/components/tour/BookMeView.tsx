import type { Dispatch, SetStateAction } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { Calendar, Ticket } from 'lucide-react';
import { BIZ_CONTACT, submitEventTicketBooking } from '../../services/community';
import { type BookingAvailabilitySlot, buildSafeISODateTime, type PendingBooking } from '../../types';
import { playIpodSound } from '../../utils/ipodSounds';
import { CrumpleReceipt, type CrumpleReceiptData } from '../CrumpleReceipt';
import type { BookingSubView } from './types';
import { BOOK_ME_GROUPS, BOOK_ME_PRESETS } from './bookingPresets';
import { CrinkledNotebookScrap, WoodWritingDesk } from './PaperDecor';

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
  return (
    <WoodWritingDesk>
      {/* PIECE 0: Torn Blue-Ruled Notebook Header Strip */}
      <CrinkledNotebookScrap
        variant={0}
        tiltDeg={-1.15}
        showPaperclip
        className="pt-7 pb-8 pl-11 pr-6 sm:pl-16 sm:pr-9 flex flex-wrap items-center justify-between gap-3"
      >
        <div>
          <div className="text-[10.5px] font-mono uppercase tracking-[0.18em] text-[#2C2823]">
            Booking Sheet · Torn Notebook Paper
          </div>
          <h3
            className="text-xl sm:text-2xl font-semibold text-[#181613] mt-0.5 leading-tight"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            {tourBookingForm.type}
          </h3>
        </div>

        <div className="w-full sm:w-auto">
          <label className="block text-[10px] font-mono uppercase tracking-wider text-[#2C2823] mb-1">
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
            className="w-full sm:w-auto bg-[#F8F6F0]/85 border border-[#B5AD9E] rounded-md px-3 py-1.5 text-xs font-semibold text-[#181613] focus:outline-none focus:border-[#2F669E]"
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
        <div className="animate-fadeIn">
          <CrumpleReceipt
            receipt={bookMeReceipt}
            actionLabel="Write Another Sheet"
            onAction={() => {
              setCustomShowRef(null);
              setBookMeReceipt(null);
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
              statusLabel: 'Book Me Invoice Logged · Management Notified',
              notes: tourBookingForm.notes.trim() || undefined,
            });
          } finally {
            setSubmittingCustomShow(false);
          }
        }}
        className="space-y-5"
      >
        {/* PIECE 1: Crinkled Blue-Ruled Torn Notebook Piece — Contact Info */}
        <CrinkledNotebookScrap
          variant={1}
          tiltDeg={0.95}
          className="pt-7 pb-9 pl-11 pr-6 sm:pl-16 sm:pr-9"
        >
          <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#2C2823] mb-3">
            01. Who Is Writing
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                Your Name / Brand / Agency *
              </label>
              <input
                required
                type="text"
                maxLength={100}
                value={customShowName}
                onChange={(e) => setCustomShowName(e.target.value)}
                placeholder="Write your name or brand..."
                className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                Contact Email *
              </label>
              <input
                required
                type="email"
                maxLength={150}
                value={customShowEmail}
                onChange={(e) => setCustomShowEmail(e.target.value)}
                placeholder="bookings@company.com"
                className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                Phone / WhatsApp
              </label>
              <input
                type="tel"
                maxLength={40}
                value={customShowPhone}
                onChange={(e) => setCustomShowPhone(e.target.value)}
                placeholder="+1 (615) ..."
                className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
              />
            </div>
          </div>
        </CrinkledNotebookScrap>

        {/* PIECE 2: Crinkled Blue-Ruled Torn Notebook Piece — Where & When */}
        <CrinkledNotebookScrap
          variant={2}
          tiltDeg={-0.88}
          className="pt-7 pb-9 pl-11 pr-6 sm:pl-16 sm:pr-9"
        >
          <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#2C2823] mb-3">
            02. Where &amp; When
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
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
                className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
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
                className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
              />
            </div>
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-[11px] font-semibold text-[#1E1B18]">
                  Target Date *
                </label>
                {onOpenCalendar && (
                  <button
                    type="button"
                    onClick={() => {
                      playIpodSound('select');
                      onOpenCalendar(tourBookingForm.date || undefined);
                    }}
                    className="text-[10.5px] font-semibold text-[#B84317] hover:underline bg-transparent border-0 p-0 cursor-pointer"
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
                className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] focus:outline-none transition-colors"
              />
              {tourBookingForm.date && (() => {
                const slot = availabilityByDate[tourBookingForm.date];
                const status = slot?.status || 'open';
                return (
                  <div className="mt-1 text-[10.5px] font-mono">
                    {status === 'open' && (
                      <span className="text-emerald-800">
                        Status: Open — available for booking requests
                      </span>
                    )}
                    {status === 'pending' && (
                      <span className="text-amber-800">
                        Status: Pending ({slot?.requestCount || 1} inquiry) — still open for offers
                      </span>
                    )}
                    {status === 'booked' && (
                      <span className="text-rose-800">
                        Status: Booked{slot?.cityLabel ? ` (${slot.cityLabel})` : ''} — pick another open date
                      </span>
                    )}
                    {status === 'blocked' && (
                      <span className="text-[#2C2823]">
                        Status: Hold / Unavailable — check calendar for next open date
                      </span>
                    )}
                  </div>
                );
              })()}
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                Call / Start Time
              </label>
              <input
                type="time"
                value={tourBookingForm.time}
                onChange={(e) =>
                  setTourBookingForm({ ...tourBookingForm, time: e.target.value })
                }
                className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] focus:outline-none transition-colors"
              />
            </div>
          </div>
        </CrinkledNotebookScrap>

        {/* PIECE 3: Crinkled Blue-Ruled Torn Notebook Piece — Pay & Budget */}
        <CrinkledNotebookScrap
          variant={3}
          tiltDeg={1.08}
          className="pt-7 pb-9 pl-11 pr-6 sm:pl-16 sm:pr-9 space-y-2.5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label
              htmlFor="book-me-budget-line"
              className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#2C2823]"
            >
              03. Pay &amp; Budget
            </label>
            <span className="text-[11px] text-[#3C3730]">
              Write your budget on the dotted line
            </span>
          </div>

          <div className="flex items-end gap-2 pt-1">
            <span
              aria-hidden="true"
              className="text-base font-bold text-[#181613] pb-1.5 select-none"
            >
              $
            </span>
            <input
              id="book-me-budget-line"
              type="text"
              maxLength={80}
              value={customShowBudget}
              onChange={(e) => setCustomShowBudget(e.target.value)}
              aria-label="Type your booking budget"
              className="w-full bg-transparent border-0 border-b-2 border-dotted border-[#2B251F]/80 focus:border-[#C84B1C] py-1.5 text-base font-semibold text-[#181613] focus:outline-none transition-colors"
            />
          </div>
        </CrinkledNotebookScrap>

        {/* PIECE 4: Crinkled Blue-Ruled Torn Notebook Piece — Notes & Concept */}
        <CrinkledNotebookScrap
          variant={4}
          tiltDeg={-0.75}
          className="pt-7 pb-9 pl-11 pr-6 sm:pl-16 sm:pr-9"
        >
          <label
            htmlFor="book-me-notes-sheet"
            className="block text-[11px] font-mono uppercase tracking-[0.16em] text-[#2C2823] mb-2"
          >
            04. Write Your Details, Concept &amp; Production Notes
          </label>
          <textarea
            id="book-me-notes-sheet"
            rows={4}
            value={tourBookingForm.notes}
            onChange={(e) =>
              setTourBookingForm({ ...tourBookingForm, notes: e.target.value })
            }
            placeholder="Write beat/BPM for features, podcast topic, acting role details, stream channel, or shoot schedule directly on these lines..."
            className="w-full bg-transparent text-sm leading-[26px] font-medium text-[#181613] placeholder:text-[#5C554C] focus:outline-none resize-y min-h-[104px]"
          />
        </CrinkledNotebookScrap>

        {/* Ink Stamp Action Strip */}
        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="submit"
            disabled={submittingCustomShow}
            className="flex-1 py-3 px-5 min-h-[46px] rounded-lg bg-[#EFECE3] hover:bg-white text-[#181613] font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 shadow-[0_10px_22px_rgba(0,0,0,0.48)] transition-colors whitespace-nowrap"
          >
            <Ticket className="w-4 h-4 text-[#C84B1C] shrink-0" strokeWidth={2.3} />
            <span>
              {submittingCustomShow
                ? 'Sending Sheet...'
                : `Submit · ${tourBookingForm.type}`}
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
            className="sm:w-auto py-3 px-5 min-h-[46px] rounded-lg bg-[#1A1510]/85 hover:bg-[#1A1510] text-[#F4F1E8] border border-[#F4F1E8]/20 font-semibold text-xs cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap shadow-[0_8px_18px_rgba(0,0,0,0.4)] transition-colors"
          >
            <Calendar className="w-4 h-4 text-[#F3D38C]" strokeWidth={2.2} />
            <span>Add Calendar Hold</span>
          </button>
        </div>
      </form>
    </WoodWritingDesk>
  );
}
