import type { Dispatch, SetStateAction, MutableRefObject } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  ArrowUpRight,
  ImagePlus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { BIZ_CONTACT, submitSiteSponsorBooking } from '../../services/community';
import { type SiteSponsor, SiteSponsorAccent, type SiteSponsorTier } from '../../types';
import { playIpodSound } from '../../utils/ipodSounds';
import { CrumpleReceipt, type CrumpleReceiptData } from '../CrumpleReceipt';
import { SPONSOR_ACCENT_PALETTES, SponsorFrameCard } from '../SiteSponsorFrameSlot';
import { shiftDateKey } from './bookingDates';
import { FLEX_AD_QUICK_DAYS, SPONSOR_BADGE_OPTIONS, toggleZone } from './bookingPresets';
import { CrinkledNotebookScrap, WoodWritingDesk, ZoneToggleButton } from './PaperDecor';

export interface SponsorViewProps {
  activeSponsors: SiteSponsor[];
  currentUser: FirebaseUser | null;
  handleSponsorLogoUpload: (file: File | null) => void;
  onCloseModal: (() => void) | undefined;
  onSponsorPublished: ((sponsor: SiteSponsor) => void) | undefined;
  setActiveSponsors: Dispatch<SetStateAction<SiteSponsor[]>>;
  setSponsorAccentTone: Dispatch<SetStateAction<SiteSponsorAccent>>;
  setSponsorBadgeText: Dispatch<SetStateAction<string>>;
  setSponsorBrandName: Dispatch<SetStateAction<string>>;
  setSponsorBudget: Dispatch<SetStateAction<string>>;
  setSponsorContactEmail: Dispatch<SetStateAction<string>>;
  setSponsorContactName: Dispatch<SetStateAction<string>>;
  setSponsorCustomPlacement: Dispatch<SetStateAction<string>>;
  setSponsorEndDate: Dispatch<SetStateAction<string>>;
  setSponsorLogoDataUrl: Dispatch<SetStateAction<string>>;
  setSponsorPlacementZones: Dispatch<SetStateAction<string[]>>;
  setSponsorReceipt: Dispatch<SetStateAction<CrumpleReceiptData | null>>;
  setSponsorStartDate: Dispatch<SetStateAction<string>>;
  setSponsorSubmitting: Dispatch<SetStateAction<boolean>>;
  setSponsorTagline: Dispatch<SetStateAction<string>>;
  setSponsorWebsiteUrl: Dispatch<SetStateAction<string>>;
  sponsorAccentTone: SiteSponsorAccent;
  sponsorBadgeText: string;
  sponsorBrandName: string;
  sponsorBudget: string;
  sponsorContactEmail: string;
  sponsorContactName: string;
  sponsorCustomPlacement: string;
  sponsorDateSpanLabel: string;
  sponsorEndDate: string;
  sponsorLogoDataUrl: string;
  sponsorLogoInputRef: MutableRefObject<HTMLInputElement | null>;
  sponsorPlacementSummary: string;
  sponsorPlacementZones: string[];
  sponsorRangeDays: number;
  sponsorReceipt: CrumpleReceiptData | null;
  sponsorSlotTier: SiteSponsorTier;
  sponsorStartDate: string;
  sponsorSubmitting: boolean;
  sponsorTagline: string;
  sponsorWebsiteUrl: string;
}

export function SponsorView({
  activeSponsors,
  currentUser,
  handleSponsorLogoUpload,
  onCloseModal,
  onSponsorPublished,
  setActiveSponsors,
  setSponsorAccentTone,
  setSponsorBadgeText,
  setSponsorBrandName,
  setSponsorBudget,
  setSponsorContactEmail,
  setSponsorContactName,
  setSponsorCustomPlacement,
  setSponsorEndDate,
  setSponsorLogoDataUrl,
  setSponsorPlacementZones,
  setSponsorReceipt,
  setSponsorStartDate,
  setSponsorSubmitting,
  setSponsorTagline,
  setSponsorWebsiteUrl,
  sponsorAccentTone,
  sponsorBadgeText,
  sponsorBrandName,
  sponsorBudget,
  sponsorContactEmail,
  sponsorContactName,
  sponsorCustomPlacement,
  sponsorDateSpanLabel,
  sponsorEndDate,
  sponsorLogoDataUrl,
  sponsorLogoInputRef,
  sponsorPlacementSummary,
  sponsorPlacementZones,
  sponsorRangeDays,
  sponsorReceipt,
  sponsorSlotTier,
  sponsorStartDate,
  sponsorSubmitting,
  sponsorTagline,
  sponsorWebsiteUrl,
}: SponsorViewProps) {
  return (
    <WoodWritingDesk>
      {/* Live Flexible Sponsor Placement Preview */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.16em] text-[#F3D98B]">
            Live Preview · {sponsorPlacementSummary || 'Choose Placement'}
          </span>
          <span className="text-[11px] font-mono text-white/80">
            {sponsorPlacementZones.includes('Main Page Top Frame')
              ? 'Publishes live in Top Frame + logs chosen placements'
              : 'Custom sponsor placement logged directly to management'}
          </span>
        </div>
        <div className="max-w-[540px] mx-auto">
          <SponsorFrameCard
            isPreview
            sponsor={{
              brandName: sponsorBrandName.trim() || 'Your Brand Name',
              tagline:
                sponsorTagline.trim() ||
                'Your promo message or drop tagline displays live here',
              websiteUrl: sponsorWebsiteUrl.trim() || undefined,
              badgeText: sponsorBadgeText || 'SPONSOR',
              accentTone: sponsorAccentTone,
              logoDataUrl: sponsorLogoDataUrl || undefined,
              slotTier: sponsorSlotTier,
            }}
          />
        </div>
      </div>

      {sponsorReceipt && (
        <div className="space-y-3 animate-fadeIn">
          <CrumpleReceipt
            receipt={sponsorReceipt}
            actionLabel="Book Another Sponsor Placement"
            onAction={() => setSponsorReceipt(null)}
          />
          {onCloseModal && sponsorPlacementZones.includes('Main Page Top Frame') && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => {
                  playIpodSound('confirm');
                  onCloseModal();
                }}
                className="px-5 py-2.5 rounded-lg bg-[#F3D98B] hover:bg-[#FAF0CA] text-[#14110B] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer border-0 shadow-lg transition-colors"
              >
                <span>View Live in Main Page Top Frame</span>
                <ArrowUpRight className="w-4 h-4" strokeWidth={2.4} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Crinkled Blue-Ruled Torn Notebook Form */}
      <CrinkledNotebookScrap
        variant={1}
        tiltDeg={-0.4}
        showPaperclip
        className="pt-8 pb-10 pl-9 pr-5 sm:pl-14 sm:pr-9 space-y-5"
      >
        <div>
          <div className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-[#2C2823]">
            Flexible Sponsorship · Choose Your Placement(s)
          </div>
          <h3
            className="text-xl sm:text-2xl font-bold text-[#11100E] mt-0.5 leading-tight"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            Sponsor Placement Booking
          </h3>
          <p className="text-xs sm:text-[13px] font-medium text-[#2C2823] mt-1 leading-relaxed">
            Pick exactly where your brand is featured across the site or type a custom placement. Top Frame selections publish live immediately.
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              !sponsorBrandName.trim() ||
              !sponsorTagline.trim() ||
              !sponsorContactEmail.trim() ||
              sponsorSubmitting
            ) {
              return;
            }
            setSponsorSubmitting(true);
            try {
              const chosenLabel = sponsorPlacementSummary || 'Main Page Top Frame';
              const includesTopFrame = sponsorPlacementZones.includes('Main Page Top Frame');
              const { sponsor, bookingRef } = await submitSiteSponsorBooking({
                brandName: sponsorBrandName.trim(),
                tagline: sponsorTagline.trim(),
                websiteUrl: sponsorWebsiteUrl.trim() || undefined,
                badgeText: sponsorBadgeText,
                accentTone: sponsorAccentTone,
                logoDataUrl: sponsorLogoDataUrl || undefined,
                slotTier: sponsorSlotTier,
                placementZones: sponsorPlacementZones,
                customPlacement: sponsorPlacementZones.includes('Custom Placement')
                  ? sponsorCustomPlacement.trim() || undefined
                  : undefined,
                startDate: sponsorStartDate || undefined,
                endDate: sponsorEndDate || undefined,
                dateRangeLabel: sponsorDateSpanLabel,
                contactName:
                  sponsorContactName.trim() ||
                  currentUser?.displayName ||
                  sponsorBrandName.trim(),
                contactEmail:
                  sponsorContactEmail.trim() || currentUser?.email || BIZ_CONTACT.email,
                budget: sponsorBudget.trim() || undefined,
              });
              playIpodSound('confirm');
              if (includesTopFrame) {
                onSponsorPublished?.(sponsor);
                setActiveSponsors((prev) => [
                  sponsor,
                  ...prev.filter((item) => item.sponsorId !== sponsor.sponsorId),
                ]);
              }
              const formattedBudget = sponsorBudget.trim()
                ? /^\d/.test(sponsorBudget.trim())
                  ? `$${sponsorBudget.trim()}`
                  : sponsorBudget.trim()
                : `${sponsorRangeDays} ${sponsorRangeDays === 1 ? 'Day' : 'Days'}`;
              setSponsorReceipt({
                receiptNumber: bookingRef,
                title: 'SPONSOR PLACEMENT RECEIPT',
                category: `${chosenLabel} · ${sponsorDateSpanLabel}`,
                customerName: sponsorContactName.trim() || sponsor.brandName,
                customerEmail: sponsorContactEmail.trim(),
                dateLabel: sponsorDateSpanLabel,
                items: [
                  {
                    label: sponsor.brandName,
                    detail: sponsor.tagline,
                    amount: includesTopFrame ? 'LIVE' : 'BOOKED',
                  },
                  {
                    label: 'Chosen Placement(s)',
                    detail: `${chosenLabel} · ${sponsorDateSpanLabel}`,
                    amount: formattedBudget,
                  },
                ],
                totalLabel: 'SLOT STATUS',
                totalAmount: includesTopFrame ? 'LIVE ON SITE' : 'CONFIRMED',
                statusLabel: includesTopFrame
                  ? 'Published Live + Chosen Placements Logged'
                  : 'Custom Sponsor Placement Logged · Management Notified',
                notes: sponsor.websiteUrl ? `Link: ${sponsor.websiteUrl}` : undefined,
              });
              setSponsorBrandName('');
              setSponsorTagline('');
              setSponsorWebsiteUrl('');
              setSponsorLogoDataUrl('');
              setSponsorBudget('');
              setSponsorCustomPlacement('');
            } finally {
              setSponsorSubmitting(false);
            }
          }}
          className="space-y-4"
        >
          {/* Flexible Sponsor Placement Picker */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <label className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#1E1B18]">
                01. Choose Sponsor Placement(s) *
              </label>
              <span className="text-xs font-medium text-[#35302A]">Pick one or more</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                'Main Page Top Frame',
                'Music Player & Radio',
                'Photo & Visuals Gallery',
                'Live Calendar & Tour Map',
                'WClub Community Hub',
                'Avatar Digital Closet',
                'Custom Placement',
              ].map((zone) => {
                const selected = sponsorPlacementZones.includes(zone);
                return (
                  <ZoneToggleButton
                    key={zone}
                    zone={zone}
                    selected={selected}
                    onToggle={() => setSponsorPlacementZones((prev) => toggleZone(prev, zone))}
                  />
                );
              })}
            </div>
            {sponsorPlacementZones.includes('Custom Placement') && (
              <div className="pt-1">
                <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                  Describe Your Custom Sponsor Placement
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={sponsorCustomPlacement}
                  onChange={(e) => setSponsorCustomPlacement(e.target.value)}
                  placeholder="e.g. Livestream overlay, YouTube intro, merch drop page, newsletter..."
                  className="w-full bg-white/75 rounded-md px-2.5 py-2 border border-[#2B251F]/35 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
                />
              </div>
            )}
          </div>

          {/* Brand Name & Tagline */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                Brand / Sponsor Name *
              </label>
              <input
                required
                type="text"
                maxLength={60}
                value={sponsorBrandName}
                onChange={(e) => setSponsorBrandName(e.target.value)}
                placeholder="e.g. Apex Streetwear"
                className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                Website or Social Link
              </label>
              <input
                type="text"
                maxLength={240}
                value={sponsorWebsiteUrl}
                onChange={(e) => setSponsorWebsiteUrl(e.target.value)}
                placeholder="https://yourbrand.com"
                className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
              Short Tagline / Offer Shown in Top Frame *
            </label>
            <input
              required
              type="text"
              maxLength={110}
              value={sponsorTagline}
              onChange={(e) => setSponsorTagline(e.target.value)}
              placeholder="New capsule drop out now — tap to shop 20% off"
              className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
            />
          </div>

          {/* Badge, Accent Color & Optional Logo Upload */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
            <div>
              <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1.5">
                Frame Label
              </label>
              <div className="flex flex-wrap gap-1">
                {SPONSOR_BADGE_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      playIpodSound('click');
                      setSponsorBadgeText(opt);
                    }}
                    className={`px-2 py-1 rounded text-[10px] font-mono font-bold cursor-pointer border transition-colors ${
                      sponsorBadgeText === opt
                        ? 'bg-[#191714] text-[#F4F1E8] border-[#191714]'
                        : 'bg-white/60 text-[#3F3A33] border-[#B8B0A0] hover:bg-white'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1.5">
                Frame Accent
              </label>
              <div className="flex items-center gap-1.5 flex-wrap">
                {(Object.keys(SPONSOR_ACCENT_PALETTES) as SiteSponsorAccent[]).map((tone) => {
                  const pal = SPONSOR_ACCENT_PALETTES[tone];
                  const selected = sponsorAccentTone === tone;
                  return (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => {
                        playIpodSound('click');
                        setSponsorAccentTone(tone);
                      }}
                      title={pal.label}
                      aria-label={`${pal.label} frame accent`}
                      className={`w-6 h-6 rounded-full cursor-pointer transition-transform border ${
                        selected
                          ? 'scale-110 ring-2 ring-[#181613] ring-offset-1 ring-offset-[#F3F0E6] border-white'
                          : 'border-black/25 opacity-80 hover:opacity-100'
                      }`}
                      style={{ background: pal.swatch }}
                    />
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1.5">
                Brand Logo (Optional)
              </label>
              <input
                ref={sponsorLogoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  handleSponsorLogoUpload(file);
                  e.currentTarget.value = '';
                }}
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => sponsorLogoInputRef.current?.click()}
                  className="px-2.5 py-1.5 rounded-md bg-white/75 hover:bg-white border border-[#B5AD9E] text-[11px] font-semibold text-[#181613] inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#C84B1C]" />
                  <span>{sponsorLogoDataUrl ? 'Change Logo' : 'Upload Logo'}</span>
                </button>
                {sponsorLogoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setSponsorLogoDataUrl('')}
                    aria-label="Remove logo"
                    className="p-1.5 rounded-md bg-white/75 hover:bg-red-50 border border-[#B5AD9E] text-[#7F1D1D] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Flexible Day-to-Day Ad Dates */}
          <div className="space-y-2.5 p-3 rounded-lg bg-white/75 border border-[#2B251F]/25">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#1E1B18]">
                Flexible Day-to-Day Ad Dates *
              </label>
              <span className="text-[11px] font-mono font-bold text-[#C84B1C] tabular-nums">
                {sponsorDateSpanLabel}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10.5px] font-semibold text-[#2C2823] mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  required
                  value={sponsorStartDate}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSponsorStartDate(next);
                    if (sponsorEndDate && next > sponsorEndDate) {
                      setSponsorEndDate(next);
                    }
                  }}
                  className="w-full bg-white rounded-md px-2.5 py-1.5 border border-[#2B251F]/30 focus:border-[#C84B1C] text-xs font-semibold text-[#11100E] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-semibold text-[#2C2823] mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  required
                  min={sponsorStartDate || undefined}
                  value={sponsorEndDate}
                  onChange={(e) => setSponsorEndDate(e.target.value)}
                  className="w-full bg-white rounded-md px-2.5 py-1.5 border border-[#2B251F]/30 focus:border-[#C84B1C] text-xs font-semibold text-[#11100E] focus:outline-none"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {FLEX_AD_QUICK_DAYS.map((days) => {
                const active = sponsorRangeDays === days;
                return (
                  <button
                    key={days}
                    type="button"
                    onClick={() => {
                      playIpodSound('click');
                      setSponsorEndDate(shiftDateKey(sponsorStartDate, days - 1));
                    }}
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-bold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#191714] border-[#191714] text-[#F4F1E8]'
                        : 'bg-white/75 border-[#C4BCB0] text-[#181613] hover:bg-white'
                    }`}
                  >
                    {days === 1 ? '1 Day' : `${days} Days`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Private Contact Details (Never displayed publicly) */}
          <div className="pt-2 border-t border-[#8AA7C4]/45">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#2C2823] mb-2">
              Private Booking Contact (For Management Only · Not Shown Publicly)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                  Contact Name
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={sponsorContactName}
                  onChange={(e) => setSponsorContactName(e.target.value)}
                  placeholder="Your name"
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
                  value={sponsorContactEmail}
                  onChange={(e) => setSponsorContactEmail(e.target.value)}
                  placeholder="brand@company.com"
                  className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                  Preferred Start Date
                </label>
                <input
                  type="date"
                  value={sponsorStartDate}
                  onChange={(e) => setSponsorStartDate(e.target.value)}
                  className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] focus:outline-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                  Budget / Offer (USD)
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={sponsorBudget}
                  onChange={(e) => setSponsorBudget(e.target.value)}
                  placeholder="e.g. $500 or custom offer"
                  className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={sponsorSubmitting}
            className="w-full py-3 px-5 min-h-[46px] rounded-lg bg-[#191714] hover:bg-[#C84B1C] text-white text-xs sm:text-sm font-bold cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
          >
            <Send className="w-3.5 h-3.5 shrink-0" />
            <span>
              {sponsorSubmitting
                ? 'Booking Sponsor Placement...'
                : sponsorPlacementZones.includes('Main Page Top Frame')
                ? `Publish & Book Sponsor (${sponsorPlacementZones.length} ${
                    sponsorPlacementZones.length === 1 ? 'Placement' : 'Placements'
                  })`
                : `Book Sponsor (${sponsorPlacementZones.length} ${
                    sponsorPlacementZones.length === 1 ? 'Placement' : 'Placements'
                  })`}
            </span>
          </button>
        </form>
      </CrinkledNotebookScrap>

      {/* Active Featured Sponsors Board */}
      {activeSponsors.length > 0 && (
        <CrinkledNotebookScrap
          variant={2}
          tiltDeg={0.65}
          className="pt-7 pb-8 pl-11 pr-6 sm:pl-16 sm:pr-9 space-y-3"
        >
          <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-[#2C2823]">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-[#C84B1C]" />
              <span>Currently Live in Top Frame ({activeSponsors.length})</span>
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[220px] overflow-y-auto pr-1">
            {activeSponsors.slice(0, 10).map((sp) => (
              <div
                key={sp.sponsorId}
                className="px-3 py-2 border-b border-[#8AA7C4]/55 bg-white/40 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#181613] truncate">
                    {sp.brandName}
                  </div>
                  <div className="text-[11px] text-[#2C2823] truncate">{sp.tagline}</div>
                </div>
                <span className="text-[9.5px] font-mono font-bold uppercase text-[#B84317] shrink-0">
                  {sp.slotTier}
                </span>
              </div>
            ))}
          </div>
        </CrinkledNotebookScrap>
      )}
    </WoodWritingDesk>
  );
}
