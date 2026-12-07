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
      {/* Clean Booking Header */}
      <CrinkledNotebookScrap className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#78716C]">
            Quick Booking Request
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
        <div className="animate-fadeIn">
          <CrumpleReceipt
            receipt={bookMeReceipt}
            actionLabel="New Booking Request"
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
                : `Send Booking · ${tourBookingForm.type}`}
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
    </WoodWritingDesk>
  );
}
