import type { Dispatch, SetStateAction } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { Calendar, Check, Sparkles } from 'lucide-react';
import { BIZ_CONTACT, submitEventTicketBooking } from '../../services/community';
import { buildSafeISODateTime, type PendingBooking } from '../../types';
import { playIpodSound } from '../../utils/ipodSounds';
import { CrumpleReceipt, type CrumpleReceiptData } from '../CrumpleReceipt';
import { toLocalDateKey, shiftDateKey } from './bookingDates';
import { CrinkledNotebookScrap, WoodWritingDesk } from './PaperDecor';

export interface IrlAmbassadorViewProps {
  currentUser: FirebaseUser | null;
  irlBrandName: string;
  irlChannels: string[];
  irlContactEmail: string;
  irlContactName: string;
  irlDuration: string;
  irlEndDate: string;
  irlFeeInput: string;
  irlNotes: string;
  irlProductName: string;
  irlProductUrl: string;
  irlRangeDays: number;
  irlReceipt: CrumpleReceiptData | null;
  irlStartDate: string;
  irlSubmitting: boolean;
  parsedIrlFee: number;
  setIrlBrandName: Dispatch<SetStateAction<string>>;
  setIrlChannels: Dispatch<SetStateAction<string[]>>;
  setIrlContactEmail: Dispatch<SetStateAction<string>>;
  setIrlContactName: Dispatch<SetStateAction<string>>;
  setIrlEndDate: Dispatch<SetStateAction<string>>;
  setIrlFeeInput: Dispatch<SetStateAction<string>>;
  setIrlNotes: Dispatch<SetStateAction<string>>;
  setIrlProductName: Dispatch<SetStateAction<string>>;
  setIrlProductUrl: Dispatch<SetStateAction<string>>;
  setIrlReceipt: Dispatch<SetStateAction<CrumpleReceiptData | null>>;
  setIrlStartDate: Dispatch<SetStateAction<string>>;
  setIrlSubmitting: Dispatch<SetStateAction<boolean>>;
  setPendingBooking: Dispatch<SetStateAction<PendingBooking | null>>;
}

export function IrlAmbassadorView({
  currentUser,
  irlBrandName,
  irlChannels,
  irlContactEmail,
  irlContactName,
  irlDuration,
  irlEndDate,
  irlFeeInput,
  irlNotes,
  irlProductName,
  irlProductUrl,
  irlRangeDays,
  irlReceipt,
  irlStartDate,
  irlSubmitting,
  parsedIrlFee,
  setIrlBrandName,
  setIrlChannels,
  setIrlContactEmail,
  setIrlContactName,
  setIrlEndDate,
  setIrlFeeInput,
  setIrlNotes,
  setIrlProductName,
  setIrlProductUrl,
  setIrlReceipt,
  setIrlStartDate,
  setIrlSubmitting,
  setPendingBooking,
}: IrlAmbassadorViewProps) {
  return (
    <WoodWritingDesk>
      {/* Live IRL Brand Ambassador Preview */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <span className="text-[13px] font-mono font-semibold uppercase tracking-[0.16em] text-[#F5EBD4]">
            IRL Brand Ambassador · Real-World Styling &amp; Appearances
          </span>
          <span className="text-[13px] font-mono text-white/85 tabular-nums">
            {irlDuration}
            {parsedIrlFee >= 1 ? ` · $${parsedIrlFee.toLocaleString()} Fee` : ' · Custom Fee'}
          </span>
        </div>

        <div className="rounded-2xl border border-[#E5D3A8]/35 bg-gradient-to-br from-[#1B1916] via-[#26211B] to-[#141210] p-4 sm:p-5 shadow-xl">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <span className="w-10 h-10 rounded-xl bg-[#F0C24B] text-[#171411] inline-flex items-center justify-center shrink-0 shadow-md">
                <Sparkles className="w-5 h-5" strokeWidth={2.2} />
              </span>
              <div className="min-w-0">
                <div className="text-[12px] font-mono font-semibold uppercase tracking-[0.16em] text-[#F3D98B]">
                  IRL Brand Sponsorship &amp; Wardrobe
                </div>
                <div className="text-sm sm:text-base font-bold text-white mt-0.5">
                  {irlBrandName.trim() || 'Your Brand / Fashion Label'}
                  {irlProductName.trim() ? ` — ${irlProductName.trim()}` : ''}
                </div>
                <div className="text-xs text-white/90 mt-1 leading-relaxed">
                  Worn &amp; represented live across:{' '}
                  <span className="font-semibold text-[#F5EBD4]">
                    {irlChannels.join(' · ')}
                  </span>
                </div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-base sm:text-lg font-bold text-[#F3D98B] tabular-nums">
                {parsedIrlFee >= 1 ? `$${parsedIrlFee.toLocaleString()}` : 'Custom Fee'}
              </div>
              <div className="text-[12px] font-mono text-white/75 uppercase">
                {irlDuration}
              </div>
            </div>
          </div>
        </div>
      </div>

      {irlReceipt && (
        <div className="animate-fadeIn">
          <CrumpleReceipt
            receipt={irlReceipt}
            actionLabel="Book Another IRL Ambassador Deal"
            onAction={() => setIrlReceipt(null)}
          />
        </div>
      )}

      {/* IRL Brand Ambassador Form */}
      <CrinkledNotebookScrap className="space-y-5">
        <div>
          <div className="text-[13px] font-mono font-bold uppercase tracking-[0.16em] text-[#35302A]">
            IRL Service · Real-World Representation
          </div>
          <h3
            className="text-xl sm:text-2xl font-bold text-[#11100E] mt-1 leading-tight"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            IRL Brand Ambassador
          </h3>
          <p className="text-xs sm:text-[13px] font-medium text-[#2F2B26] mt-1.5 leading-relaxed">
            Charge a sponsorship or ambassador fee to wear and represent a brand&apos;s pieces
            in real life across shows, pop-ups, shoots, and social content.
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              !irlBrandName.trim() ||
              !irlProductName.trim() ||
              !irlContactEmail.trim() ||
              parsedIrlFee < 1 ||
              irlSubmitting
            ) {
              return;
            }
            setIrlSubmitting(true);
            try {
              const brand = irlBrandName.trim();
              const product = irlProductName.trim();
              const contactName = irlContactName.trim() || currentUser?.displayName || brand;
              const contactEmail =
                irlContactEmail.trim() || currentUser?.email || BIZ_CONTACT.email;
              const channelSummary = irlChannels.join(', ');
              const formattedFee = `$${parsedIrlFee.toLocaleString()}`;

              const refId = await submitEventTicketBooking({
                tourId: `irl-ambassador-${irlStartDate || toLocalDateKey(new Date())}`,
                eventTitle: `IRL Brand Ambassador: ${brand} — ${product}`,
                city: 'IRL Appearances & Wardrobe',
                fullName: contactName,
                email: contactEmail,
                ticketTier: `IRL Brand Ambassador · ${irlDuration} · Fee: ${formattedFee}`,
                quantity: 1,
                notes: [
                  `Product / Line: ${product}`,
                  `IRL Channels: ${channelSummary}`,
                  irlProductUrl.trim() ? `URL: ${irlProductUrl.trim()}` : '',
                  irlStartDate ? `Start Date: ${irlStartDate}` : '',
                  irlNotes.trim(),
                ]
                  .filter(Boolean)
                  .join(' | '),
              });

              playIpodSound('confirm');
              setIrlReceipt({
                receiptNumber: refId,
                title: 'IRL BRAND AMBASSADOR INVOICE',
                category: 'IRL Brand Ambassador',
                customerName: `${contactName} (${brand})`,
                customerEmail: contactEmail,
                dateLabel: irlStartDate || new Date().toLocaleDateString('en-US'),
                items: [
                  {
                    label: `${brand} · ${product}`,
                    detail: 'Real-World Wardrobe & Representation',
                    amount: formattedFee,
                  },
                  {
                    label: 'IRL Channels',
                    detail: channelSummary,
                    amount: irlDuration,
                  },
                ],
                totalLabel: 'SPONSORSHIP FEE',
                totalAmount: formattedFee,
                statusLabel: 'IRL Ambassador Deal Logged · Management Notified',
                notes: irlNotes.trim() || undefined,
              });
            } finally {
              setIrlSubmitting(false);
            }
          }}
          className="space-y-5"
        >
          {/* 01. IRL Appearance & Styling Channels */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#1E1B18]">
                01. IRL Appearance &amp; Styling Channels
              </span>
              <span className="text-xs font-medium text-[#3D3832]">Select one or more</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                'Live Shows & Tour',
                'Music Videos & Shoots',
                'Pop-Ups & Red Carpet',
                'Social Fitchecks & Reels',
                'Studio & Livestream Wear',
                'Full Wardrobe Retainer',
              ].map((channel) => {
                const selected = irlChannels.includes(channel);
                return (
                  <button
                    key={channel}
                    type="button"
                    onClick={() => {
                      playIpodSound('click');
                      setIrlChannels((prev) =>
                        prev.includes(channel)
                          ? prev.length > 1
                            ? prev.filter((item) => item !== channel)
                            : prev
                          : [...prev, channel]
                      );
                    }}
                    className={`px-3 py-2.5 min-h-[44px] rounded-xl border text-xs font-bold text-left flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#141311] border-[#141311] text-white'
                        : 'bg-[#F5F4F0] border-black/8 text-[#141311] hover:bg-[#EAE7DF]'
                    }`}
                  >
                    <span>{channel}</span>
                    {selected && <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.6} />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Flexible Day-to-Day Campaign Dates */}
          <div className="space-y-2.5 p-3.5 rounded-2xl bg-[#F5F4F0] border border-black/8">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#141311]">
                Flexible Day-to-Day Dates *
              </span>
              <span className="text-xs font-mono font-bold text-[#141311] tabular-nums">
                {irlDuration}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-bold text-[#141311] mb-1">
                  Start Date
                </label>
                <input
                  required
                  type="date"
                  value={irlStartDate}
                  onChange={(e) => {
                    const next = e.target.value;
                    setIrlStartDate(next);
                    if (irlEndDate && next > irlEndDate) setIrlEndDate(next);
                  }}
                  className="w-full min-h-[44px] bg-white rounded-xl px-3 py-2 border border-black/10 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-semibold text-[#141311] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[13px] font-bold text-[#141311] mb-1">
                  End Date
                </label>
                <input
                  required
                  type="date"
                  min={irlStartDate || undefined}
                  value={irlEndDate}
                  onChange={(e) => setIrlEndDate(e.target.value)}
                  className="w-full min-h-[44px] bg-white rounded-xl px-3 py-2 border border-black/10 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-semibold text-[#141311] focus:outline-none"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {([1, 3, 7, 14, 30, 90] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => {
                    playIpodSound('click');
                    setIrlEndDate(shiftDateKey(irlStartDate, days - 1));
                  }}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                    irlRangeDays === days
                      ? 'bg-[#141311] border-[#141311] text-white'
                      : 'bg-white border-black/10 text-[#141311] hover:bg-[#EAE7DF]'
                  }`}
                >
                  {days === 1 ? '1 Day' : `${days} Days`}
                </button>
              ))}
            </div>
          </div>

          {/* 02. Brand & Physical Piece Details */}
          <div className="space-y-3 pt-1">
            <div className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#141311]">
              02. Brand &amp; IRL Product Line
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#141311] mb-1.5">
                  Brand / Label Name *
                </label>
                <input
                  required
                  type="text"
                  maxLength={100}
                  value={irlBrandName}
                  onChange={(e) => setIrlBrandName(e.target.value)}
                  placeholder="e.g. Streetwear / Luxury House"
                  className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#141311] mb-1.5">
                  Featured Pieces / Collection *
                </label>
                <input
                  required
                  type="text"
                  maxLength={140}
                  value={irlProductName}
                  onChange={(e) => setIrlProductName(e.target.value)}
                  placeholder="e.g. FW26 Outerwear Capsule & Footwear"
                  className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#141311] mb-1.5">
                Brand / Lookbook URL (optional)
              </label>
              <input
                type="url"
                maxLength={220}
                value={irlProductUrl}
                onChange={(e) => setIrlProductUrl(e.target.value)}
                placeholder="https://yourbrand.com/lookbook"
                className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* 03. Sponsorship / Ambassador Fee & Contact */}
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#141311]">
                03. Sponsorship / Ambassador Fee (USD) *
              </span>
              <div className="flex flex-wrap gap-1.5">
                {['1000', '2500', '5000', '10000'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      playIpodSound('click');
                      setIrlFeeInput(preset);
                    }}
                    className={`px-2.5 py-1 rounded-lg border text-xs font-mono font-bold tabular-nums cursor-pointer transition-colors ${
                      irlFeeInput === preset
                        ? 'bg-[#141311] border-[#141311] text-white'
                        : 'bg-[#F5F4F0] border-black/8 text-[#141311] hover:bg-[#EAE7DF]'
                    }`}
                  >
                    ${Number(preset).toLocaleString()}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 min-h-[46px] bg-[#F5F4F0] rounded-xl px-3.5 border border-black/8 focus-within:border-[#141311] focus-within:ring-2 focus-within:ring-[#141311]/15">
              <span
                aria-hidden="true"
                className="text-base font-bold text-[#57534E] select-none"
              >
                $
              </span>
              <input
                required
                type="text"
                inputMode="decimal"
                maxLength={20}
                value={irlFeeInput}
                onChange={(e) => setIrlFeeInput(e.target.value)}
                placeholder="2500"
                className="w-full bg-transparent py-2 text-base font-bold text-[#141311] placeholder:text-[#A8A29E] tabular-nums focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block text-xs font-bold text-[#141311] mb-1.5">
                  Contact Name / Agency *
                </label>
                <input
                  required
                  type="text"
                  maxLength={100}
                  value={irlContactName}
                  onChange={(e) => setIrlContactName(e.target.value)}
                  placeholder="Your name or agency"
                  className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#141311] mb-1.5">
                  Billing Email *
                </label>
                <input
                  required
                  type="email"
                  maxLength={150}
                  value={irlContactEmail}
                  onChange={(e) => setIrlContactEmail(e.target.value)}
                  placeholder="partnerships@brand.com"
                  className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#141311] mb-1.5">
                Sizing, Wardrobe Seeding, Event Dates &amp; Deliverables
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={irlNotes}
                onChange={(e) => setIrlNotes(e.target.value)}
                placeholder="Share clothing/shoe seeding details, target city or event dates, photo/video usage rights, and deliverables..."
                className="w-full bg-[#F5F4F0] rounded-xl p-3 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm leading-relaxed font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none resize-y min-h-[82px]"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="submit"
              disabled={irlSubmitting || parsedIrlFee < 1}
              className="flex-1 py-3 px-5 min-h-[46px] rounded-xl bg-[#141311] hover:bg-[#292524] text-white text-xs sm:text-sm font-bold cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span className="tabular-nums">
                {irlSubmitting
                  ? 'Logging IRL Ambassador Deal...'
                  : parsedIrlFee >= 1
                  ? `Book IRL Ambassador · $${parsedIrlFee.toLocaleString()}`
                  : 'Enter Sponsorship Fee to Submit'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                const startDate = irlStartDate || toLocalDateKey(new Date());
                const { startISO, endISO } = buildSafeISODateTime(startDate, '14:00', 60);
                setPendingBooking({
                  type: 'tour',
                  summary: `IRL Brand Ambassador Kickoff: ${
                    irlBrandName.trim() || 'Brand Partner'
                  }`,
                  description: `Service: IRL Brand Ambassador\nTerm: ${irlDuration}\nProduct Line: ${
                    irlProductName.trim() || 'Featured Collection'
                  }\nIRL Channels: ${irlChannels.join(', ')}\nSponsorship Fee: ${
                    parsedIrlFee >= 1 ? `$${parsedIrlFee.toLocaleString()}` : 'Custom Quote'
                  }\nEntity: ${BIZ_CONTACT.legalName}\nContact: ${BIZ_CONTACT.email}`,
                  location: 'IRL Styling & Campaign Kickoff',
                  startDateTime: startISO,
                  endDateTime: endISO,
                  displayDate: startDate,
                  displayTime: '14:00 (1 hr)',
                  attendeeEmail: irlContactEmail.trim() || currentUser?.email || undefined,
                });
              }}
              className="sm:w-auto py-3 px-5 min-h-[46px] rounded-xl bg-[#F5F4F0] hover:bg-[#EAE7DF] text-[#141311] border border-black/10 font-bold text-xs cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
            >
              <Calendar className="w-4 h-4 text-[#141311]" strokeWidth={2.2} />
              <span>Hold Kickoff Call</span>
            </button>
          </div>
        </form>
      </CrinkledNotebookScrap>
    </WoodWritingDesk>
  );
}
