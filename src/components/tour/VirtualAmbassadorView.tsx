import type { Dispatch, SetStateAction } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  Calendar,
  Check,
  Minus,
  Plus,
  Shirt,
} from 'lucide-react';
import { BIZ_CONTACT, submitEventTicketBooking } from '../../services/community';
import { buildSafeISODateTime, type PendingBooking } from '../../types';
import { playIpodSound } from '../../utils/ipodSounds';
import { CrumpleReceipt, type CrumpleReceiptData } from '../CrumpleReceipt';
import type { VirtualPlacementCadence } from './types';
import { toLocalDateKey, shiftDateKey } from './bookingDates';
import { FLEX_AD_QUICK_DAYS, VIRTUAL_CADENCE_META } from './bookingPresets';
import { CrinkledNotebookScrap, WoodWritingDesk } from './PaperDecor';

export interface VirtualAmbassadorViewProps {
  clampedVirtualUnits: number;
  currentUser: FirebaseUser | null;
  customVirtualRangeDays: number;
  parsedVirtualFee: number;
  selectedVirtualCadenceMeta: { unitLabel: string; unitPlural: string; maxUnits: number; hint: string; };
  setPendingBooking: Dispatch<SetStateAction<PendingBooking | null>>;
  setVirtualBrandName: Dispatch<SetStateAction<string>>;
  setVirtualCadence: Dispatch<SetStateAction<VirtualPlacementCadence>>;
  setVirtualClosetSlots: Dispatch<SetStateAction<string[]>>;
  setVirtualContactEmail: Dispatch<SetStateAction<string>>;
  setVirtualContactName: Dispatch<SetStateAction<string>>;
  setVirtualDurationUnits: Dispatch<SetStateAction<number>>;
  setVirtualEndDate: Dispatch<SetStateAction<string>>;
  setVirtualFeeInput: Dispatch<SetStateAction<string>>;
  setVirtualLaunchDate: Dispatch<SetStateAction<string>>;
  setVirtualNotes: Dispatch<SetStateAction<string>>;
  setVirtualProductName: Dispatch<SetStateAction<string>>;
  setVirtualProductUrl: Dispatch<SetStateAction<string>>;
  setVirtualReceipt: Dispatch<SetStateAction<CrumpleReceiptData | null>>;
  setVirtualSubmitting: Dispatch<SetStateAction<boolean>>;
  virtualBrandName: string;
  virtualCadence: VirtualPlacementCadence;
  virtualClosetSlots: string[];
  virtualContactEmail: string;
  virtualContactName: string;
  virtualDuration: string;
  virtualEndDate: string;
  virtualFeeInput: string;
  virtualLaunchDate: string;
  virtualNotes: string;
  virtualProductName: string;
  virtualProductUrl: string;
  virtualReceipt: CrumpleReceiptData | null;
  virtualSubmitting: boolean;
}

export function VirtualAmbassadorView({
  clampedVirtualUnits,
  currentUser,
  customVirtualRangeDays,
  parsedVirtualFee,
  selectedVirtualCadenceMeta,
  setPendingBooking,
  setVirtualBrandName,
  setVirtualCadence,
  setVirtualClosetSlots,
  setVirtualContactEmail,
  setVirtualContactName,
  setVirtualDurationUnits,
  setVirtualEndDate,
  setVirtualFeeInput,
  setVirtualLaunchDate,
  setVirtualNotes,
  setVirtualProductName,
  setVirtualProductUrl,
  setVirtualReceipt,
  setVirtualSubmitting,
  virtualBrandName,
  virtualCadence,
  virtualClosetSlots,
  virtualContactEmail,
  virtualContactName,
  virtualDuration,
  virtualEndDate,
  virtualFeeInput,
  virtualLaunchDate,
  virtualNotes,
  virtualProductName,
  virtualProductUrl,
  virtualReceipt,
  virtualSubmitting,
}: VirtualAmbassadorViewProps) {
  return (
    <WoodWritingDesk>
      {/* Live Interactive Digital Closet Placement Preview */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.16em] text-[#F5EBD4]">
            Virtual Brand Ambassador · Interactive Digital Closet
          </span>
          <span className="text-[11px] font-mono text-white/85 tabular-nums">
            {virtualDuration}
            {parsedVirtualFee >= 1
              ? ` · $${parsedVirtualFee.toLocaleString()} Fee`
              : ' · Custom Fee'}
          </span>
        </div>

        <div className="rounded-2xl border border-[#E5D3A8]/35 bg-gradient-to-br from-[#1B1916] via-[#26211B] to-[#141210] p-4 sm:p-5 shadow-xl">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <span className="w-10 h-10 rounded-xl bg-[#E9DFC9] text-[#171411] inline-flex items-center justify-center shrink-0 shadow-md">
                <Shirt className="w-5 h-5" strokeWidth={2.2} />
              </span>
              <div className="min-w-0">
                <div className="text-[10.5px] font-mono font-semibold uppercase tracking-[0.16em] text-[#F3D98B]">
                  Avatar Digital Closet Placement
                </div>
                <div className="text-sm sm:text-base font-bold text-white mt-0.5">
                  {virtualBrandName.trim() || 'Your Brand Name'}
                  {virtualProductName.trim() ? ` — ${virtualProductName.trim()}` : ''}
                </div>
                <div className="text-xs text-white/90 mt-1 leading-relaxed">
                  Featured inside your avatar&apos;s interactive digital closet:{' '}
                  <span className="font-semibold text-[#F5EBD4]">
                    {virtualClosetSlots.join(' · ')}
                  </span>
                </div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-base sm:text-lg font-bold text-[#F3D98B] tabular-nums">
                {parsedVirtualFee >= 1
                  ? `$${parsedVirtualFee.toLocaleString()}`
                  : 'Custom Fee'}
              </div>
              <div className="text-[10.5px] font-mono text-white/75 uppercase">
                {virtualDuration}
              </div>
            </div>
          </div>
        </div>
      </div>

      {virtualReceipt && (
        <div className="animate-fadeIn">
          <CrumpleReceipt
            receipt={virtualReceipt}
            actionLabel="Book Another Digital Closet Placement"
            onAction={() => setVirtualReceipt(null)}
          />
        </div>
      )}

      {/* Torn Notebook Form — Virtual Brand Ambassador */}
      <CrinkledNotebookScrap
        variant={0}
        tiltDeg={-0.4}
        showPaperclip
        className="pt-8 pb-10 pl-9 pr-5 sm:pl-14 sm:pr-9 space-y-5"
      >
        <div>
          <div className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-[#35302A]">
            Virtual Service · Interactive Digital Closet
          </div>
          <h3
            className="text-xl sm:text-2xl font-bold text-[#11100E] mt-1 leading-tight"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            Virtual Brand Ambassador
          </h3>
          <p className="text-xs sm:text-[13px] font-medium text-[#2F2B26] mt-1.5 leading-relaxed">
            Charge a placement or sponsorship fee to feature a brand&apos;s products directly
            inside the avatar&apos;s interactive digital closet.
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              !virtualBrandName.trim() ||
              !virtualProductName.trim() ||
              !virtualContactEmail.trim() ||
              parsedVirtualFee < 1 ||
              virtualSubmitting
            ) {
              return;
            }
            setVirtualSubmitting(true);
            try {
              const brand = virtualBrandName.trim();
              const product = virtualProductName.trim();
              const contactName =
                virtualContactName.trim() || currentUser?.displayName || brand;
              const contactEmail =
                virtualContactEmail.trim() || currentUser?.email || BIZ_CONTACT.email;
              const slotSummary = virtualClosetSlots.join(', ');
              const formattedFee = `$${parsedVirtualFee.toLocaleString()}`;

              const refId = await submitEventTicketBooking({
                tourId: `virtual-ambassador-${virtualLaunchDate || toLocalDateKey(new Date())}`,
                eventTitle: `Virtual Brand Ambassador: ${brand} — ${product}`,
                city: 'Interactive Digital Closet',
                fullName: contactName,
                email: contactEmail,
                ticketTier: `Virtual Brand Ambassador · ${virtualDuration} · Fee: ${formattedFee}`,
                quantity: 1,
                notes: [
                  `Product: ${product}`,
                  `Digital Closet Slots: ${slotSummary}`,
                  `Flexible Schedule: ${virtualDuration}`,
                  virtualProductUrl.trim() ? `URL: ${virtualProductUrl.trim()}` : '',
                  virtualLaunchDate ? `Start Date: ${virtualLaunchDate}` : '',
                  virtualCadence === 'Custom Dates' && virtualEndDate
                    ? `End Date: ${virtualEndDate}`
                    : '',
                  virtualNotes.trim(),
                ]
                  .filter(Boolean)
                  .join(' | '),
              });

              playIpodSound('confirm');
              setVirtualReceipt({
                receiptNumber: refId,
                title: 'VIRTUAL BRAND AMBASSADOR INVOICE',
                category: 'Interactive Digital Closet Placement',
                customerName: `${contactName} (${brand})`,
                customerEmail: contactEmail,
                dateLabel: virtualLaunchDate || new Date().toLocaleDateString('en-US'),
                items: [
                  {
                    label: `${brand} · ${product}`,
                    detail: 'Avatar Interactive Digital Closet',
                    amount: formattedFee,
                  },
                  {
                    label: 'Digital Closet Slot(s)',
                    detail: slotSummary,
                    amount: virtualDuration,
                  },
                ],
                totalLabel: 'PLACEMENT FEE',
                totalAmount: formattedFee,
                statusLabel: 'Digital Closet Placement Logged · Management Notified',
                notes: virtualNotes.trim() || undefined,
              });
            } finally {
              setVirtualSubmitting(false);
            }
          }}
          className="space-y-5"
        >
          {/* 01. Interactive Digital Closet Slots */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#1E1B18]">
                01. Avatar Digital Closet Slots
              </span>
              <span className="text-xs font-medium text-[#3D3832]">Select one or more</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                'Headwear / Fedora',
                'Outerwear / Jacket',
                'Full Fit / Suit',
                'Footwear / Sneakers',
                'Jewelry / Eyewear',
                'Prop / Accessory',
              ].map((slot) => {
                const selected = virtualClosetSlots.includes(slot);
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => {
                      playIpodSound('click');
                      setVirtualClosetSlots((prev) =>
                        prev.includes(slot)
                          ? prev.length > 1
                            ? prev.filter((item) => item !== slot)
                            : prev
                          : [...prev, slot]
                      );
                    }}
                    className={`px-3 py-2.5 min-h-[44px] rounded-lg border text-xs font-bold text-left flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#C84B1C] border-[#C84B1C] text-white'
                        : 'bg-white/85 border-[#8AA7C4]/80 text-[#141210] hover:bg-white'
                    }`}
                  >
                    <span>{slot}</span>
                    {selected && <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.6} />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Flexible Placement Schedule */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#1E1B18]">
                Flexible Placement Schedule
              </span>
              <span className="text-xs font-medium text-[#3D3832]">
                Book by day, week, month, or custom dates
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['Custom Dates', 'Daily', 'Weekly', 'Monthly'] as const).map((cadence) => {
                const active = virtualCadence === cadence;
                const meta = VIRTUAL_CADENCE_META[cadence];
                return (
                  <button
                    key={cadence}
                    type="button"
                    onClick={() => {
                      playIpodSound('click');
                      setVirtualCadence(cadence);
                      if (cadence !== 'Custom Dates') {
                        setVirtualDurationUnits((prev) =>
                          Math.max(1, Math.min(meta.maxUnits, prev))
                        );
                      }
                    }}
                    className={`px-2.5 py-2.5 min-h-[54px] rounded-lg border text-left cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#191714] border-[#191714] text-white'
                        : 'bg-white/85 border-[#8AA7C4]/80 text-[#141210] hover:bg-white'
                    }`}
                  >
                    <div className="text-xs font-bold leading-tight">
                      {cadence === 'Custom Dates' ? 'Day-to-Day' : cadence}
                    </div>
                    <div
                      className={`text-[10px] mt-0.5 leading-snug ${
                        active ? 'text-white/75' : 'text-[#4A433A]'
                      }`}
                    >
                      {meta.hint}
                    </div>
                  </button>
                );
              })}
            </div>

            {virtualCadence !== 'Custom Dates' ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-white/80 border border-[#2B251F]/25">
                <div>
                  <div className="text-xs font-bold text-[#141210]">
                    Flexible Run Length ({selectedVirtualCadenceMeta.unitPlural})
                  </div>
                  <div className="text-[11px] text-[#4A433A] mt-0.5">
                    Adjust anytime — no fixed 30/90/seasonal lock-in
                  </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      playIpodSound('click');
                      setVirtualDurationUnits((prev) => Math.max(1, prev - 1));
                    }}
                    aria-label="Decrease placement duration"
                    className="w-9 h-9 rounded-md bg-[#191714] hover:bg-[#C84B1C] text-white inline-flex items-center justify-center cursor-pointer border-0 transition-colors"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <div className="min-w-[104px] text-center tabular-nums">
                    <div className="text-sm font-bold text-[#141210]">
                      {clampedVirtualUnits}{' '}
                      {clampedVirtualUnits === 1
                        ? selectedVirtualCadenceMeta.unitLabel
                        : selectedVirtualCadenceMeta.unitPlural}
                    </div>
                    <div className="text-[10px] font-mono text-[#524A40] uppercase">
                      {virtualCadence} Plan
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playIpodSound('click');
                      setVirtualDurationUnits((prev) =>
                        Math.min(selectedVirtualCadenceMeta.maxUnits, prev + 1)
                      );
                    }}
                    aria-label="Increase placement duration"
                    className="w-9 h-9 rounded-md bg-[#191714] hover:bg-[#C84B1C] text-white inline-flex items-center justify-center cursor-pointer border-0 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 p-3 rounded-lg bg-white/80 border border-[#2B251F]/25">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[#1E1B18] mb-1">
                      Start Date *
                    </label>
                    <input
                      required
                      type="date"
                      value={virtualLaunchDate}
                      onChange={(e) => {
                        const nextStart = e.target.value;
                        setVirtualLaunchDate(nextStart);
                        if (virtualEndDate && nextStart > virtualEndDate) {
                          setVirtualEndDate(nextStart);
                        }
                      }}
                      className="w-full bg-white rounded-md px-2.5 py-2 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] focus:outline-none transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#1E1B18] mb-1">
                      End Date *
                    </label>
                    <input
                      required
                      type="date"
                      min={virtualLaunchDate || undefined}
                      value={virtualEndDate}
                      onChange={(e) => setVirtualEndDate(e.target.value)}
                      className="w-full bg-white rounded-md px-2.5 py-2 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] focus:outline-none transition-colors"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {FLEX_AD_QUICK_DAYS.map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => {
                        playIpodSound('click');
                        setVirtualEndDate(shiftDateKey(virtualLaunchDate, days - 1));
                      }}
                      className={`px-2.5 py-1 rounded-md border text-[11px] font-bold cursor-pointer transition-colors ${
                        customVirtualRangeDays === days
                          ? 'bg-[#191714] border-[#191714] text-white'
                          : 'bg-white border-[#C4BCB0] text-[#141210] hover:bg-[#FAF6EE]'
                      }`}
                    >
                      {days === 1 ? '1 Day' : `${days} Days`}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 02. Brand & Digital Product Details */}
          <div className="space-y-3 pt-1">
            <div className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#1E1B18]">
              02. Brand &amp; Featured Digital Product
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                  Brand / Label Name *
                </label>
                <input
                  required
                  type="text"
                  maxLength={100}
                  value={virtualBrandName}
                  onChange={(e) => setVirtualBrandName(e.target.value)}
                  placeholder="e.g. Chrome Atelier"
                  className="w-full bg-white/75 rounded-md px-2.5 py-2 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] placeholder:text-[#5E5850] focus:outline-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                  Product / Piece for Digital Closet *
                </label>
                <input
                  required
                  type="text"
                  maxLength={140}
                  value={virtualProductName}
                  onChange={(e) => setVirtualProductName(e.target.value)}
                  placeholder="e.g. FW26 Leather Moto Jacket"
                  className="w-full bg-white/75 rounded-md px-2.5 py-2 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] placeholder:text-[#5E5850] focus:outline-none transition-colors"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                  Product or 3D Asset URL (optional)
                </label>
                <input
                  type="url"
                  maxLength={220}
                  value={virtualProductUrl}
                  onChange={(e) => setVirtualProductUrl(e.target.value)}
                  placeholder="https://yourbrand.com/item"
                  className="w-full bg-white/75 rounded-md px-2.5 py-2 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] placeholder:text-[#5E5850] focus:outline-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                  Target Closet Drop Date *
                </label>
                <input
                  required
                  type="date"
                  value={virtualLaunchDate}
                  onChange={(e) => setVirtualLaunchDate(e.target.value)}
                  className="w-full bg-white/75 rounded-md px-2.5 py-2 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] focus:outline-none transition-colors"
                />
              </div>
            </div>
          </div>

          {/* 03. Placement / Sponsorship Fee & Contact */}
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#1E1B18]">
                03. Placement / Sponsorship Fee (USD) *
              </span>
              <div className="flex flex-wrap gap-1.5">
                {['500', '1500', '3500', '7500'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      playIpodSound('click');
                      setVirtualFeeInput(preset);
                    }}
                    className={`px-2.5 py-1 rounded border text-xs font-mono font-bold tabular-nums cursor-pointer transition-colors ${
                      virtualFeeInput === preset
                        ? 'bg-[#191714] border-[#191714] text-white'
                        : 'bg-white/85 border-[#8AA7C4]/80 text-[#141210] hover:bg-white'
                    }`}
                  >
                    ${Number(preset).toLocaleString()}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 bg-white/75 rounded-md px-3 py-1.5 border border-[#2B251F]/35 focus-within:border-[#C84B1C]">
              <span
                aria-hidden="true"
                className="text-base font-bold text-[#11100E] select-none"
              >
                $
              </span>
              <input
                required
                type="text"
                inputMode="decimal"
                maxLength={20}
                value={virtualFeeInput}
                onChange={(e) => setVirtualFeeInput(e.target.value)}
                placeholder="1500"
                className="w-full bg-transparent py-1 text-base font-bold text-[#11100E] tabular-nums focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                  Contact Name / Agency *
                </label>
                <input
                  required
                  type="text"
                  maxLength={100}
                  value={virtualContactName}
                  onChange={(e) => setVirtualContactName(e.target.value)}
                  placeholder="Your name or agency"
                  className="w-full bg-white/75 rounded-md px-2.5 py-2 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] placeholder:text-[#5E5850] focus:outline-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                  Billing Email *
                </label>
                <input
                  required
                  type="email"
                  maxLength={150}
                  value={virtualContactEmail}
                  onChange={(e) => setVirtualContactEmail(e.target.value)}
                  placeholder="partnerships@brand.com"
                  className="w-full bg-white/75 rounded-md px-2.5 py-2 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] placeholder:text-[#5E5850] focus:outline-none transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                3D Model, Colorway, Logo &amp; Digital Closet Notes
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={virtualNotes}
                onChange={(e) => setVirtualNotes(e.target.value)}
                placeholder="Share GLB/USDZ texture link, colorway reference, interactive click-through URL, or brand tag copy..."
                className="w-full bg-white/75 rounded-md p-2.5 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm leading-relaxed font-medium text-[#11100E] placeholder:text-[#5E5850] focus:outline-none resize-y min-h-[82px]"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="submit"
              disabled={virtualSubmitting || parsedVirtualFee < 1}
              className="flex-1 py-3 px-5 min-h-[46px] rounded-lg bg-[#191714] hover:bg-[#C84B1C] text-white text-xs sm:text-sm font-bold cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
            >
              <Shirt className="w-4 h-4 shrink-0" />
              <span className="tabular-nums">
                {virtualSubmitting
                  ? 'Logging Digital Closet Placement...'
                  : parsedVirtualFee >= 1
                  ? `Book Digital Closet Placement · $${parsedVirtualFee.toLocaleString()}`
                  : 'Enter Placement Fee to Submit'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                const launchDate = virtualLaunchDate || toLocalDateKey(new Date());
                const { startISO, endISO } = buildSafeISODateTime(launchDate, '14:00', 60);
                setPendingBooking({
                  type: 'tour',
                  summary: `Virtual Brand Ambassador Kickoff: ${
                    virtualBrandName.trim() || 'Brand Partner'
                  }`,
                  description: `Service: Virtual Brand Ambassador (Interactive Digital Closet)\nTerm: ${virtualDuration}\nProduct: ${
                    virtualProductName.trim() || 'Featured Digital Piece'
                  }\nDigital Closet Slots: ${virtualClosetSlots.join(', ')}\nPlacement Fee: ${
                    parsedVirtualFee >= 1
                      ? `$${parsedVirtualFee.toLocaleString()}`
                      : 'Custom Quote'
                  }\nEntity: ${BIZ_CONTACT.legalName}\nContact: ${BIZ_CONTACT.email}`,
                  location: 'Digital Closet Asset & Placement Kickoff',
                  startDateTime: startISO,
                  endDateTime: endISO,
                  displayDate: launchDate,
                  displayTime: '14:00 (1 hr)',
                  attendeeEmail:
                    virtualContactEmail.trim() || currentUser?.email || undefined,
                });
              }}
              className="sm:w-auto py-3 px-5 min-h-[46px] rounded-lg bg-white hover:bg-[#F5F1E7] text-[#141210] border border-[#2B251F]/35 font-bold text-xs cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
            >
              <Calendar className="w-4 h-4 text-[#C84B1C]" strokeWidth={2.2} />
              <span>Hold Kickoff Call</span>
            </button>
          </div>
        </form>
      </CrinkledNotebookScrap>
    </WoodWritingDesk>
  );
}
