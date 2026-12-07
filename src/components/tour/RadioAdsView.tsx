import type { Dispatch, SetStateAction } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  ArrowUpRight,
  Minus,
  Plus,
  Radio,
} from 'lucide-react';
import { BIZ_CONTACT, RADIO_AD_PLANS, submitRadioAdSlotBooking } from '../../services/community';
import { type RadioAdSlot, RadioAdSlotAccent, type RadioAdSlotPlan } from '../../types';
import { playIpodSound } from '../../utils/ipodSounds';
import { CrumpleReceipt, type CrumpleReceiptData } from '../CrumpleReceipt';
import { shiftDateKey } from './bookingDates';
import { RADIO_AD_ACCENTS, RADIO_PAYMENT_METHODS, toggleZone } from './bookingPresets';
import { CrinkledNotebookScrap, WoodWritingDesk, ZoneToggleButton } from './PaperDecor';

export interface RadioAdsViewProps {
  activeRadioAds: RadioAdSlot[];
  clampedRadioUnits: number;
  currentUser: FirebaseUser | null;
  onOpenMusicPlayer: (() => void) | undefined;
  onRadioAdPublished: ((slot: RadioAdSlot) => void) | undefined;
  parsedRadioBudget: number;
  radioAccent: RadioAdSlotAccent;
  radioBrand: string;
  radioBudgetInput: string;
  radioContactEmail: string;
  radioContactName: string;
  radioCopy: string;
  radioCustomPlacement: string;
  radioDateSpanLabel: string;
  radioEndDate: string;
  radioPayment: "Card" | "Apple Pay" | "Cash App" | "Invoice";
  radioPlacementSummary: string;
  radioPlacementZones: string[];
  radioPlan: RadioAdSlotPlan;
  radioRangeDays: number;
  radioReceipt: CrumpleReceiptData | null;
  radioStartDate: string;
  radioSubmitting: boolean;
  radioUrl: string;
  selectedRadioPlanMeta: { id: RadioAdSlotPlan; label: string; unitLabel: string; unitPlural: string; cadenceHint: string; maxUnits: number; unitMs: number; summary: string; };
  setActiveRadioAds: Dispatch<SetStateAction<RadioAdSlot[]>>;
  setRadioAccent: Dispatch<SetStateAction<RadioAdSlotAccent>>;
  setRadioBrand: Dispatch<SetStateAction<string>>;
  setRadioBudgetInput: Dispatch<SetStateAction<string>>;
  setRadioContactEmail: Dispatch<SetStateAction<string>>;
  setRadioContactName: Dispatch<SetStateAction<string>>;
  setRadioCopy: Dispatch<SetStateAction<string>>;
  setRadioCustomPlacement: Dispatch<SetStateAction<string>>;
  setRadioEndDate: Dispatch<SetStateAction<string>>;
  setRadioPayment: Dispatch<SetStateAction<"Card" | "Apple Pay" | "Cash App" | "Invoice">>;
  setRadioPlacementZones: Dispatch<SetStateAction<string[]>>;
  setRadioPlan: Dispatch<SetStateAction<RadioAdSlotPlan>>;
  setRadioReceipt: Dispatch<SetStateAction<CrumpleReceiptData | null>>;
  setRadioStartDate: Dispatch<SetStateAction<string>>;
  setRadioSubmitting: Dispatch<SetStateAction<boolean>>;
  setRadioUnits: Dispatch<SetStateAction<number>>;
  setRadioUrl: Dispatch<SetStateAction<string>>;
}

export function RadioAdsView({
  activeRadioAds,
  clampedRadioUnits,
  currentUser,
  onOpenMusicPlayer,
  onRadioAdPublished,
  parsedRadioBudget,
  radioAccent,
  radioBrand,
  radioBudgetInput,
  radioContactEmail,
  radioContactName,
  radioCopy,
  radioCustomPlacement,
  radioDateSpanLabel,
  radioEndDate,
  radioPayment,
  radioPlacementSummary,
  radioPlacementZones,
  radioPlan,
  radioRangeDays,
  radioReceipt,
  radioStartDate,
  radioSubmitting,
  radioUrl,
  selectedRadioPlanMeta,
  setActiveRadioAds,
  setRadioAccent,
  setRadioBrand,
  setRadioBudgetInput,
  setRadioContactEmail,
  setRadioContactName,
  setRadioCopy,
  setRadioCustomPlacement,
  setRadioEndDate,
  setRadioPayment,
  setRadioPlacementZones,
  setRadioPlan,
  setRadioReceipt,
  setRadioStartDate,
  setRadioSubmitting,
  setRadioUnits,
  setRadioUrl,
}: RadioAdsViewProps) {
  return (
    <WoodWritingDesk>
      {/* Live Flexible Ad Slot Preview */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <span className="text-[13px] font-mono font-semibold uppercase tracking-[0.16em] text-[#FF9C59]">
            Live Preview · {radioPlacementSummary || 'Choose Ad Placement'}
          </span>
          <span className="text-[13px] font-mono text-white/80 tabular-nums">
            {selectedRadioPlanMeta.label} · {clampedRadioUnits}{' '}
            {clampedRadioUnits === 1
              ? selectedRadioPlanMeta.unitLabel
              : selectedRadioPlanMeta.unitPlural}
            {parsedRadioBudget >= 1 ? ` · $${parsedRadioBudget.toLocaleString()}` : ' · Your Budget'}
          </span>
        </div>

        <div
          className={`rounded-2xl border bg-gradient-to-br ${RADIO_AD_ACCENTS[radioAccent].gradient} p-4 shadow-xl`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span
                className={`w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0 shadow-md ${RADIO_AD_ACCENTS[radioAccent].badgeBg}`}
              >
                <Radio className="w-5 h-5" strokeWidth={2.3} />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-[12px] font-mono uppercase tracking-[0.14em] text-white/80">
                  <span>{radioPlacementSummary || 'AD PLACEMENT'}</span>
                  <span>·</span>
                  <span className="text-[#F3D98B]">
                    {radioPlan === 'Daily'
                      ? `${radioRangeDays} ${radioRangeDays === 1 ? 'Day' : 'Days'}`
                      : `${radioPlan} × ${clampedRadioUnits}`}
                  </span>
                </div>
                <div className="text-sm sm:text-base font-bold text-white mt-0.5">
                  {radioBrand.trim() || 'Your Station / Brand Name'}
                </div>
                <div className="text-xs text-white/90 mt-0.5 leading-snug">
                  {radioCopy.trim() ||
                    'Your ad copy or promo announcement runs in the placements you select below.'}
                </div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-base sm:text-lg font-bold text-[#F3D98B] tabular-nums">
                {parsedRadioBudget >= 1 ? `$${parsedRadioBudget.toLocaleString()}` : 'Your Budget'}
              </div>
              <div className="text-[12px] font-mono text-white/75 uppercase">
                {radioPlan === 'Daily'
                  ? `${radioRangeDays} ${radioRangeDays === 1 ? 'day' : 'days'}`
                  : `${clampedRadioUnits} ${
                      clampedRadioUnits === 1
                        ? selectedRadioPlanMeta.unitLabel
                        : selectedRadioPlanMeta.unitPlural
                    }`}
              </div>
            </div>
          </div>
        </div>
      </div>

      {radioReceipt && (
        <div className="space-y-3 animate-fadeIn">
          <CrumpleReceipt
            receipt={radioReceipt}
            actionLabel="Book Another Ad Placement"
            onAction={() => setRadioReceipt(null)}
          />
          {onOpenMusicPlayer && radioPlacementZones.includes('Live Radio On-Air') && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => {
                  playIpodSound('confirm');
                  onOpenMusicPlayer();
                }}
                className="px-5 py-2.5 rounded-lg bg-[#F14C1A] hover:bg-[#FF6B35] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer border-0 shadow-lg transition-colors"
              >
                <Radio className="w-4 h-4" strokeWidth={2.3} />
                <span>View Live On-Air in Music Player</span>
                <ArrowUpRight className="w-4 h-4" strokeWidth={2.4} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Ad Placement Form */}
      <CrinkledNotebookScrap className="space-y-5">
        <div>
          <div className="text-[13px] font-mono font-bold uppercase tracking-[0.16em] text-[#2C2823]">
            Flexible Ad Slots · Choose Placement · Hourly · Daily · Weekly
          </div>
          <h3
            className="text-xl sm:text-2xl font-bold text-[#11100E] mt-0.5 leading-tight"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            Book Flexible Ad Placement
          </h3>
          <p className="text-xs sm:text-[13px] font-medium text-[#2C2823] mt-1 leading-relaxed">
            Choose where your ad runs, pick Hourly, Daily, or Weekly rotation, and set your own budget. Radio On-Air selections publish straight into the Music Player.
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              !radioBrand.trim() ||
              !radioCopy.trim() ||
              !radioContactEmail.trim() ||
              parsedRadioBudget < 1 ||
              radioSubmitting
            ) {
              return;
            }
            setRadioSubmitting(true);
            try {
              const chosenLabel = radioPlacementSummary || 'Live Radio On-Air';
              const includesRadio = radioPlacementZones.includes('Live Radio On-Air');
              const { slot, bookingRef } = await submitRadioAdSlotBooking({
                stationOrBrand: radioBrand.trim(),
                adCopy: radioCopy.trim(),
                websiteUrl: radioUrl.trim() || undefined,
                slotPlan: radioPlan,
                durationUnits: clampedRadioUnits,
                budgetUsd: parsedRadioBudget,
                accentTone: radioAccent,
                placementZones: radioPlacementZones,
                customPlacement: radioPlacementZones.includes('Custom Ad Spot')
                  ? radioCustomPlacement.trim() || undefined
                  : undefined,
                startDate: radioStartDate || undefined,
                endDate: radioPlan === 'Daily' ? radioEndDate || undefined : undefined,
                dateRangeLabel: radioDateSpanLabel,
                contactName:
                  radioContactName.trim() || currentUser?.displayName || radioBrand.trim(),
                contactEmail:
                  radioContactEmail.trim() || currentUser?.email || BIZ_CONTACT.email,
                paymentMethod: radioPayment,
              });
              playIpodSound('confirm');
              if (includesRadio) {
                onRadioAdPublished?.(slot);
                setActiveRadioAds((prev) => [
                  slot,
                  ...prev.filter((item) => item.slotId !== slot.slotId),
                ]);
              }
              setRadioReceipt({
                receiptNumber: bookingRef,
                title: 'AD PLACEMENT RECEIPT',
                category: `${chosenLabel} · ${radioDateSpanLabel}`,
                customerName: radioContactName.trim() || slot.stationOrBrand,
                customerEmail: radioContactEmail.trim(),
                dateLabel: radioDateSpanLabel,
                items: [
                  {
                    label: slot.stationOrBrand,
                    detail: slot.adCopy,
                    amount: includesRadio ? 'ON-AIR' : 'BOOKED',
                  },
                  {
                    label: 'Chosen Placement(s)',
                    detail: `${chosenLabel} · ${radioDateSpanLabel} · ${radioPayment}`,
                    amount: `$${slot.rateUsd.toLocaleString()}`,
                  },
                ],
                totalLabel: 'YOUR BUDGET',
                totalAmount: `$${slot.rateUsd.toLocaleString()}`,
                statusLabel: includesRadio
                  ? 'Live in Radio Rotation + Chosen Placements Logged'
                  : 'Custom Ad Placement Logged · Management Notified',
                notes: slot.websiteUrl ? `Link: ${slot.websiteUrl}` : undefined,
              });
              setRadioBrand('');
              setRadioCopy('');
              setRadioUrl('');
              setRadioBudgetInput('');
              setRadioCustomPlacement('');
            } finally {
              setRadioSubmitting(false);
            }
          }}
          className="space-y-4"
        >
          {/* Flexible Ad Placement Picker */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <label className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#1E1B18]">
                01. Choose Ad Placement(s) *
              </label>
              <span className="text-xs font-medium text-[#35302A]">Pick one or more</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                'Live Radio On-Air',
                'Main Page Top Banner',
                'Music & Mixtape Crate',
                'Photo & Visuals Feed',
                'Social Shoutout / Story',
                'Custom Ad Spot',
              ].map((zone) => {
                const selected = radioPlacementZones.includes(zone);
                return (
                  <ZoneToggleButton
                    key={zone}
                    zone={zone}
                    selected={selected}
                    onToggle={() => setRadioPlacementZones((prev) => toggleZone(prev, zone))}
                  />
                );
              })}
            </div>
            {radioPlacementZones.includes('Custom Ad Spot') && (
              <div className="pt-1">
                <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                  Describe Your Custom Ad Placement
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={radioCustomPlacement}
                  onChange={(e) => setRadioCustomPlacement(e.target.value)}
                  placeholder="e.g. Livestream ticker, 3D billboard, podcast mid-roll, YouTube pre-roll..."
                  className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
                />
              </div>
            )}
          </div>

          {/* Plan Selection: Day-to-Day / Hourly / Weekly */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-bold text-[#141311]">
                02. Select Ad Schedule (Day-to-Day · Hourly · Weekly)
              </label>
              <span className="text-[13px] font-mono font-bold text-[#141311] tabular-nums">
                {radioDateSpanLabel}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {RADIO_AD_PLANS.map((plan) => {
                const active = radioPlan === plan.id;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => {
                      playIpodSound('click');
                      setRadioPlan(plan.id);
                      setRadioUnits((prev) => Math.max(1, Math.min(plan.maxUnits, prev)));
                    }}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#141311] border-[#141311] text-white'
                        : 'bg-[#F5F4F0] border-black/8 text-[#141311] hover:bg-[#EAE7DF]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold">
                        {plan.id === 'Daily' ? 'Day-to-Day' : plan.id}
                      </span>
                      <span
                        className={`text-[12px] font-mono font-semibold ${
                          active ? 'text-[#FF9C59]' : 'text-[#C84B1C]'
                        }`}
                      >
                        {plan.id === 'Daily' ? 'Any Dates' : plan.cadenceHint}
                      </span>
                    </div>
                    <div
                      className={`text-[12px] mt-1 leading-snug ${
                        active ? 'text-white/75' : 'text-[#2C2823]'
                      }`}
                    >
                      {plan.id === 'Daily'
                        ? 'Pick any exact start & end dates (1 day, 3 days, 11 days, etc.)'
                        : plan.summary}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Flexible Date Range (Day-to-Day) OR Hourly/Weekly Stepper + User-Typed Budget + Payment Method */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
            {radioPlan === 'Daily' ? (
              <div className="space-y-1.5">
                <label className="block text-[13px] font-semibold text-[#1E1B18]">
                  Start → End Dates ({radioRangeDays} {radioRangeDays === 1 ? 'Day' : 'Days'})
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="date"
                    required
                    aria-label="Ad start date"
                    value={radioStartDate}
                    onChange={(e) => {
                      const next = e.target.value;
                      setRadioStartDate(next);
                      if (radioEndDate && next > radioEndDate) {
                        setRadioEndDate(next);
                      }
                    }}
                    className="w-full h-[46px] bg-[#F5F4F0] border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 rounded-xl px-2.5 text-xs font-semibold text-[#141311] focus:outline-none"
                  />
                  <input
                    type="date"
                    required
                    aria-label="Ad end date"
                    min={radioStartDate || undefined}
                    value={radioEndDate}
                    onChange={(e) => setRadioEndDate(e.target.value)}
                    className="w-full h-[46px] bg-[#F5F4F0] border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 rounded-xl px-2.5 text-xs font-semibold text-[#141311] focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap gap-1">
                  {[1, 3, 5, 7, 14].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        playIpodSound('click');
                        setRadioEndDate(shiftDateKey(radioStartDate, d - 1));
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[12px] font-bold border cursor-pointer transition-colors ${
                        radioRangeDays === d
                          ? 'bg-[#141311] border-[#141311] text-white'
                          : 'bg-[#F5F4F0] border-black/8 text-[#141311] hover:bg-[#EAE7DF]'
                      }`}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-1.5">
                  <label className="block text-[13px] font-semibold text-[#141311]">
                    Duration ({selectedRadioPlanMeta.unitPlural})
                  </label>
                  <input
                    type="date"
                    aria-label="Ad start date"
                    value={radioStartDate}
                    onChange={(e) => setRadioStartDate(e.target.value)}
                    className="bg-[#F5F4F0] border border-black/10 rounded-lg px-2 py-1 text-[12px] font-semibold text-[#141311]"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#F5F4F0] border border-black/8">
                  <button
                    type="button"
                    onClick={() => {
                      playIpodSound('click');
                      setRadioUnits((prev) => Math.max(1, prev - 1));
                    }}
                    aria-label="Decrease duration"
                    className="w-8 h-8 rounded-lg bg-[#141311] text-white inline-flex items-center justify-center cursor-pointer border-0"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <div className="text-center tabular-nums">
                    <div className="text-sm font-bold text-[#141311]">
                      {clampedRadioUnits}{' '}
                      {clampedRadioUnits === 1
                        ? selectedRadioPlanMeta.unitLabel
                        : selectedRadioPlanMeta.unitPlural}
                    </div>
                    <div className="text-[12px] font-mono text-[#57534E]">
                      {radioPlan} Run
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playIpodSound('click');
                      setRadioUnits((prev) => Math.min(selectedRadioPlanMeta.maxUnits, prev + 1));
                    }}
                    aria-label="Increase duration"
                    className="w-8 h-8 rounded-lg bg-[#141311] text-white inline-flex items-center justify-center cursor-pointer border-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="radio-ad-budget-input"
                className="block text-[13px] font-semibold text-[#141311] mb-1.5"
              >
                Your Budget (USD) *
              </label>
              <div className="flex items-center gap-1.5 px-3 h-[46px] rounded-xl bg-[#F5F4F0] border border-black/8 focus-within:border-[#141311] focus-within:ring-2 focus-within:ring-[#141311]/15">
                <span aria-hidden="true" className="text-sm font-bold text-[#57534E] select-none">
                  $
                </span>
                <input
                  id="radio-ad-budget-input"
                  required
                  type="number"
                  min={1}
                  max={50000}
                  step="any"
                  inputMode="decimal"
                  value={radioBudgetInput}
                  onChange={(e) => setRadioBudgetInput(e.target.value)}
                  placeholder="Type your budget..."
                  className="w-full bg-transparent border-0 text-sm font-bold text-[#141311] placeholder:text-[#A8A29E] placeholder:font-normal focus:outline-none tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-semibold text-[#141311] mb-1.5">
                Payment Method
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {RADIO_PAYMENT_METHODS.map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => {
                      playIpodSound('click');
                      setRadioPayment(method);
                    }}
                    className={`px-2 py-2 rounded-xl text-[13px] font-semibold cursor-pointer border transition-colors ${
                      radioPayment === method
                        ? 'bg-[#141311] text-white border-[#141311]'
                        : 'bg-[#F5F4F0] text-[#44403C] border-black/8 hover:bg-[#EAE7DF]'
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Brand / Station Name & Website */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[13px] font-semibold text-[#141311] mb-1.5">
                Radio Station / Brand Name *
              </label>
              <input
                required
                type="text"
                maxLength={60}
                value={radioBrand}
                onChange={(e) => setRadioBrand(e.target.value)}
                placeholder="e.g. Hot 97 Promo or Apex Audio"
                className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
              />
            </div>
            <div>
              <label className="block text-[13px] font-semibold text-[#141311] mb-1.5">
                Click-Through Website URL (Optional)
              </label>
              <input
                type="text"
                maxLength={240}
                value={radioUrl}
                onChange={(e) => setRadioUrl(e.target.value)}
                placeholder="https://yourbrand.com"
                className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* On-Air Ad Copy & Accent Swatch */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-[13px] font-semibold text-[#141311] mb-1.5">
                On-Air Radio Ad Copy * ({radioCopy.length}/140)
              </label>
              <input
                required
                type="text"
                maxLength={140}
                value={radioCopy}
                onChange={(e) => setRadioCopy(e.target.value)}
                placeholder="New single out tonight — stream now or tap link for VIP tickets"
                className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
              />
            </div>
            <div>
              <label className="block text-[13px] font-semibold text-[#141311] mb-1.5">
                On-Air Color Accent
              </label>
              <div className="flex items-center gap-1.5 flex-wrap pt-1.5">
                {(Object.keys(RADIO_AD_ACCENTS) as RadioAdSlotAccent[]).map((tone) => {
                  const pal = RADIO_AD_ACCENTS[tone];
                  const selected = radioAccent === tone;
                  return (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => {
                        playIpodSound('click');
                        setRadioAccent(tone);
                      }}
                      title={pal.label}
                      aria-label={pal.label}
                      className={`w-6 h-6 rounded-full cursor-pointer transition-transform border ${
                        selected
                          ? 'scale-110 ring-2 ring-[#141311] ring-offset-1 ring-offset-white border-white'
                          : 'border-black/25 opacity-80 hover:opacity-100'
                      }`}
                      style={{ background: pal.swatch }}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* Private Contact Details */}
          <div className="pt-3 border-t border-black/10">
            <div className="text-[12px] font-mono uppercase tracking-[0.14em] text-[#78716C] mb-2.5">
              Private Billing Contact (Management Only · Not Shown Publicly)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[13px] font-semibold text-[#141311] mb-1.5">
                  Contact Name
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={radioContactName}
                  onChange={(e) => setRadioContactName(e.target.value)}
                  placeholder="Your name or agency"
                  className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-[13px] font-semibold text-[#141311] mb-1.5">
                  Billing Email *
                </label>
                <input
                  required
                  type="email"
                  maxLength={150}
                  value={radioContactEmail}
                  onChange={(e) => setRadioContactEmail(e.target.value)}
                  placeholder="ads@station.com"
                  className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={radioSubmitting || parsedRadioBudget < 1}
            className="w-full py-3 px-5 min-h-[46px] rounded-xl bg-[#141311] hover:bg-[#292524] text-white text-xs sm:text-sm font-bold cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
          >
            <Radio className="w-4 h-4 shrink-0" />
            <span className="tabular-nums">
              {radioSubmitting
                ? 'Booking Ad Placement...'
                : parsedRadioBudget >= 1
                ? `Book ${radioPlan} Ad (${radioPlacementZones.length} ${
                    radioPlacementZones.length === 1 ? 'Placement' : 'Placements'
                  }) · $${parsedRadioBudget.toLocaleString()}`
                : `Enter Your Budget to Book ${radioPlan} Ad Placement`}
            </span>
          </button>
        </form>
      </CrinkledNotebookScrap>

      {/* Active Live Radio Ad Slots */}
      {activeRadioAds.length > 0 && (
        <CrinkledNotebookScrap className="space-y-3">
          <div className="flex items-center justify-between text-[13px] font-mono uppercase tracking-wider text-[#57534E]">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Radio className="w-3.5 h-3.5 text-[#141311]" />
              <span>Currently On-Air ({activeRadioAds.length})</span>
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[220px] overflow-y-auto pr-1">
            {activeRadioAds.slice(0, 10).map((slot) => (
              <div
                key={slot.slotId}
                className="px-3.5 py-2.5 rounded-xl border border-black/8 bg-[#F5F4F0] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#141311] truncate">
                    {slot.stationOrBrand}
                  </div>
                  <div className="text-[13px] text-[#57534E] truncate">{slot.adCopy}</div>
                </div>
                <span className="text-[11px] font-mono font-bold uppercase text-[#141311] shrink-0">
                  {slot.slotPlan} · ${slot.rateUsd}
                </span>
              </div>
            ))}
          </div>
        </CrinkledNotebookScrap>
      )}
    </WoodWritingDesk>
  );
}
