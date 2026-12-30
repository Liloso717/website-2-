import { useState, type Dispatch, type RefObject, type SetStateAction } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  ArrowUpRight,
  ImagePlus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AD_MAX_PRICE_USD, AD_MIN_PRICE_USD, adCashAppLink, adTierForBudget } from '../../config/advertise';
import { VILLA_AD_PLACEMENTS, VILLA_AD_SPACES } from '../../room3d/adSpaces';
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
  sponsorLogoInputRef: RefObject<HTMLInputElement | null>;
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
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingAmountUsd, setPendingAmountUsd] = useState<number | null>(null);
  const parsedBudgetUsd = Math.round(Number(sponsorBudget.replace(/[^0-9.]/g, '')) || 0);
  const budgetValid = Boolean(adTierForBudget(parsedBudgetUsd)) && parsedBudgetUsd <= AD_MAX_PRICE_USD;
  return (
    <WoodWritingDesk>
      {/* Live Flexible Sponsor Placement Preview */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <span className="text-[13px] font-mono font-semibold uppercase tracking-[0.16em] text-[#F3D98B]">
            Live Preview · {sponsorPlacementSummary || 'Choose Placement'}
          </span>
          <span className="text-[13px] font-mono text-white/80">
            {'Preview only — goes live after payment is confirmed + approved'}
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
          {pendingAmountUsd !== null && (
            <div className="space-y-2">
              <p className="text-center text-xs font-semibold text-white/85">
                Pending payment/approval — not live yet. Pay on Cash App ($thewclubbiggsllc), then Biggs activates your placement (up to 2 hrs run).
              </p>
              <a
                href={adCashAppLink(pendingAmountUsd)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[48px] rounded-2xl bg-[#00D632] hover:bg-[#00BE2C] text-[#052E16] text-sm font-black inline-flex items-center justify-center gap-1.5 no-underline"
              >
                <span>Pay on Cash App · ${pendingAmountUsd.toLocaleString()}</span>
                <ArrowUpRight className="w-4 h-4" strokeWidth={2.4} />
              </a>
            </div>
          )}
        </div>
      )}

      {/* Sponsor Placement Form */}
      <CrinkledNotebookScrap className="space-y-5">
        <div>
          <div className="text-[13px] font-mono font-bold uppercase tracking-[0.16em] text-[#2C2823]">
            Flexible Sponsorship · Choose Your Placement(s)
          </div>
          <h3
            className="text-xl sm:text-2xl font-bold text-[#11100E] mt-0.5 leading-tight"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            Sponsor Placement Booking
          </h3>
          <p className="text-xs sm:text-[13px] font-medium text-[#2C2823] mt-1 leading-relaxed">
            Pick exactly where your brand is featured. Sponsorship is $500 / $1,500 / $3,000 (2 hr max run) and goes live only after payment is confirmed and Biggs approves it — submitting alone does not publish anything.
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
            if (!budgetValid) {
              setFormError(
                parsedBudgetUsd > AD_MAX_PRICE_USD
                  ? `Top amount is $${AD_MAX_PRICE_USD.toLocaleString()} — enter that or less.`
                  : `Sponsorship starts at $${AD_MIN_PRICE_USD} firm — enter a budget of $${AD_MIN_PRICE_USD} or more ($500 / $1,500 / $3,000 tiers).`
              );
              return;
            }
            setFormError(null);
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
                budgetUsd: parsedBudgetUsd,
              });
              playIpodSound('confirm');
              if (includesTopFrame) {
                onSponsorPublished?.(sponsor);
                setActiveSponsors((prev) => [
                  sponsor,
                  ...prev.filter((item) => item.sponsorId !== sponsor.sponsorId),
                ]);
              }
              const formattedBudget = `$${parsedBudgetUsd.toLocaleString()}`;
              setPendingAmountUsd(parsedBudgetUsd);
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
                    amount: 'PENDING',
                  },
                  {
                    label: 'Chosen Placement(s)',
                    detail: `${chosenLabel} · ${sponsorDateSpanLabel}`,
                    amount: formattedBudget,
                  },
                ],
                totalLabel: 'SLOT STATUS',
                totalAmount: 'PENDING PAYMENT',
                statusLabel: 'Request logged · not live until payment is confirmed + approved',
                notes: sponsor.websiteUrl ? `Link: ${sponsor.websiteUrl}` : undefined,
              });
              setSponsorBrandName('');
              setSponsorTagline('');
              setSponsorWebsiteUrl('');
              setSponsorLogoDataUrl('');
              setSponsorBudget('');
              setSponsorCustomPlacement('');
            } catch (err) {
              setFormError(err instanceof Error ? err.message : 'Could not send that right now — try again.');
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
                ...VILLA_AD_PLACEMENTS,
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
            {VILLA_AD_SPACES.some((space) => sponsorPlacementZones.includes(space.placement)) && (
              <div className="rounded-xl bg-[#F5F4F0] border border-black/8 px-3.5 py-2.5 text-[13px] text-[#2C2823] space-y-1">
                {VILLA_AD_SPACES.filter((space) => sponsorPlacementZones.includes(space.placement)).map((space) => (
                  <p key={space.id}>
                    <strong>{space.label}:</strong> {space.where} Artwork size {space.width} × {space.height}.
                  </p>
                ))}
                <p>
                  Ads in the 3D villa go up once Biggs approves them. Email your artwork to {BIZ_CONTACT.email}.
                </p>
              </div>
            )}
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
                  className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
                />
              </div>
            )}
          </div>

          {/* Brand Name & Tagline */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[13px] font-semibold text-[#141311] mb-1.5">
                Brand / Sponsor Name *
              </label>
              <input
                required
                type="text"
                maxLength={60}
                value={sponsorBrandName}
                onChange={(e) => setSponsorBrandName(e.target.value)}
                placeholder="e.g. Apex Streetwear"
                className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
              />
            </div>
            <div>
              <label className="block text-[13px] font-semibold text-[#141311] mb-1.5">
                Website or Social Link
              </label>
              <input
                type="text"
                maxLength={240}
                value={sponsorWebsiteUrl}
                onChange={(e) => setSponsorWebsiteUrl(e.target.value)}
                placeholder="https://yourbrand.com"
                className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-[#141311] mb-1.5">
              Short Tagline / Offer Shown in Top Frame *
            </label>
            <input
              required
              type="text"
              maxLength={110}
              value={sponsorTagline}
              onChange={(e) => setSponsorTagline(e.target.value)}
              placeholder="New capsule drop out now — tap to shop 20% off"
              className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
            />
          </div>

          {/* Badge, Accent Color & Optional Logo Upload */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
            <div>
              <label className="block text-[13px] font-semibold text-[#141311] mb-1.5">
                Frame Label
              </label>
              <div className="flex flex-wrap gap-1.5">
                {SPONSOR_BADGE_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      playIpodSound('click');
                      setSponsorBadgeText(opt);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-[12px] font-mono font-bold cursor-pointer border transition-colors ${
                      sponsorBadgeText === opt
                        ? 'bg-[#141311] text-white border-[#141311]'
                        : 'bg-[#F5F4F0] text-[#44403C] border-black/8 hover:bg-[#EAE7DF]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-semibold text-[#1E1B18] mb-1.5">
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
              <label className="block text-[13px] font-semibold text-[#1E1B18] mb-1.5">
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
                  className="px-3 py-2 rounded-xl bg-[#F5F4F0] hover:bg-[#EAE7DF] border border-black/8 text-[13px] font-semibold text-[#141311] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#141311]" />
                  <span>{sponsorLogoDataUrl ? 'Change Logo' : 'Upload Logo'}</span>
                </button>
                {sponsorLogoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setSponsorLogoDataUrl('')}
                    aria-label="Remove logo"
                    className="p-2 rounded-xl bg-[#F5F4F0] hover:bg-red-50 border border-black/8 text-[#991B1B] cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Flexible Day-to-Day Ad Dates */}
          <div className="space-y-2.5 p-3.5 rounded-2xl bg-[#F5F4F0] border border-black/8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-[13px] font-bold uppercase tracking-wider text-[#141311]">
                Requested Start Date * (runs up to 2 hrs once live)
              </label>
              <span className="text-[13px] font-mono font-bold text-[#141311] tabular-nums">
                {sponsorDateSpanLabel}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold text-[#57534E] mb-1">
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
                  className="w-full min-h-[44px] bg-white rounded-xl px-3 py-2 border border-black/10 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-xs font-semibold text-[#141311] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#57534E] mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  required
                  min={sponsorStartDate || undefined}
                  value={sponsorEndDate}
                  onChange={(e) => setSponsorEndDate(e.target.value)}
                  className="w-full min-h-[44px] bg-white rounded-xl px-3 py-2 border border-black/10 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-xs font-semibold text-[#141311] focus:outline-none"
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
                    className={`px-2.5 py-1.5 rounded-lg border text-[13px] font-bold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#141311] border-[#141311] text-white'
                        : 'bg-white border-black/10 text-[#141311] hover:bg-[#EAE7DF]'
                    }`}
                  >
                    {days === 1 ? '1 Day' : `${days} Days`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Private Contact Details (Never displayed publicly) */}
          <div className="pt-3 border-t border-black/10">
            <div className="text-[12px] font-mono uppercase tracking-[0.14em] text-[#78716C] mb-2.5">
              Private Booking Contact (For Management Only · Not Shown Publicly)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[13px] font-semibold text-[#141311] mb-1.5">
                  Contact Name
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={sponsorContactName}
                  onChange={(e) => setSponsorContactName(e.target.value)}
                  placeholder="Your name"
                  className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-[13px] font-semibold text-[#141311] mb-1.5">
                  Contact Email *
                </label>
                <input
                  required
                  type="email"
                  maxLength={150}
                  value={sponsorContactEmail}
                  onChange={(e) => setSponsorContactEmail(e.target.value)}
                  placeholder="brand@company.com"
                  className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-[13px] font-semibold text-[#141311] mb-1.5">
                  Preferred Start Date
                </label>
                <input
                  type="date"
                  value={sponsorStartDate}
                  onChange={(e) => setSponsorStartDate(e.target.value)}
                  className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-medium text-[#141311] focus:outline-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-[13px] font-semibold text-[#141311] mb-1.5">
                  Budget (USD) * — $500 minimum
                </label>
                <input
                  required
                  type="text"
                  inputMode="numeric"
                  maxLength={80}
                  value={sponsorBudget}
                  onChange={(e) => setSponsorBudget(e.target.value)}
                  placeholder="$500, $1,500 or $3,000 takeover"
                  className="w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 py-2 border border-black/8 focus:border-[#141311] focus:ring-2 focus:ring-[#141311]/15 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none transition-colors"
                />
              </div>
            </div>
          </div>

          {formError && (
            <div role="alert" className="text-xs font-semibold text-rose-800 bg-rose-50 border border-rose-300 rounded-xl px-3 py-2">{formError}</div>
          )}
          <button
            type="submit"
            disabled={sponsorSubmitting}
            className="w-full py-3 px-5 min-h-[46px] rounded-xl bg-[#141311] hover:bg-[#292524] text-white text-xs sm:text-sm font-bold cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
          >
            <Send className="w-3.5 h-3.5 shrink-0" />
            <span>
              {sponsorSubmitting
                ? 'Sending Sponsor Request...'
                : `Request Sponsor Placement (${sponsorPlacementZones.length} ${
                    sponsorPlacementZones.length === 1 ? 'Placement' : 'Placements'
                  }) · Pending Payment`}
            </span>
          </button>
        </form>
      </CrinkledNotebookScrap>

      {/* Active Featured Sponsors Board */}
      {activeSponsors.some((sp) => sp.active === true) && (
        <CrinkledNotebookScrap className="space-y-3">
          <div className="flex items-center justify-between text-[13px] font-mono uppercase tracking-wider text-[#57534E]">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-[#141311]" />
              <span>Currently Live in Top Frame ({activeSponsors.filter((sp) => sp.active === true).length})</span>
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[220px] overflow-y-auto pr-1">
            {activeSponsors.filter((sp) => sp.active === true).slice(0, 10).map((sp) => (
              <div
                key={sp.sponsorId}
                className="px-3.5 py-2.5 rounded-xl border border-black/8 bg-[#F5F4F0] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#141311] truncate">
                    {sp.brandName}
                  </div>
                  <div className="text-[13px] text-[#57534E] truncate">{sp.tagline}</div>
                </div>
                <span className="text-[11px] font-mono font-bold uppercase text-[#141311] shrink-0">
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
