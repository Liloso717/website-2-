/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Crown,
  DollarSign,
  Percent,
  Share2,
  ShieldCheck,
  Sparkles,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  ListenerProfile,
  UgcBooking,
  UgcBookingRole,
  UgcPricingModel,
  UgcTransfer,
  UgcTransferType,
} from '../types';
import { computeUgcBookingFees, formatUsd } from '../utils/coreMetrics';
import { createUgcBooking, updateUgcBookingStatus } from '../services/ugcMarketplace';
import {
  createUgcTransfer,
  MAX_TRANSFER_USD,
  MIN_TRANSFER_USD,
} from '../services/ugcTransfers';
import { shareFeatureLink } from '../utils/shareFeature';

function buildSafeSenderProfileId(
  currentProfile: ListenerProfile | null | undefined,
  fallbackName: string,
  excludeId: string
): string {
  if (currentProfile?.profileId && currentProfile.profileId !== excludeId) {
    return currentProfile.profileId;
  }
  const slug = fallbackName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28);
  const candidate = `client_${slug || 'brand'}_${Date.now().toString(36).slice(-4)}`;
  return candidate === excludeId ? `${candidate}_1` : candidate;
}

export interface BookingCreatorTarget {
  profileId: string;
  displayName: string;
  handle: string;
  city: string;
  primaryTalent: string;
  preferredSplitPct?: number;
}

export interface BookingServicePreset {
  id: string;
  label: string;
  category: 'campaign_bundle' | 'shoutout' | 'paid_model' | 'fitting' | 'hair_model' | 'custom_ugc';
  campaignTitle: string;
  deliverables: string;
  campaignDetails: string;
  priceUsd: number;
}

export const BOOK_ME_SERVICE_PRESETS: BookingServicePreset[] = [
  {
    id: 'bundle-launch',
    label: 'Brand Campaign Bundle',
    category: 'campaign_bundle',
    campaignTitle: 'Bundled Brand Campaign Package',
    deliverables: '3 Reels + 5 Raw UGC Clips + 3 Stories + 30-Day Usage',
    campaignDetails: 'Full bundled brand campaign package with concepting, studio lighting, and multi-format deliverables.',
    priceUsd: 1250,
  },
  {
    id: 'personal-shoutout',
    label: 'Personal Shoutout',
    category: 'shoutout',
    campaignTitle: 'Personal Shoutout — Paid Video Message',
    deliverables: '1 Custom 45–60s HD Personal Video Message (72h Delivery)',
    campaignDetails: 'Personalized video shoutout recorded directly for the recipient, birthday, milestone, or hype drop.',
    priceUsd: 95,
  },
  {
    id: 'paid-model',
    label: 'Paid Model',
    category: 'paid_model',
    campaignTitle: 'Paid Model Session (Lookbook / Editorial)',
    deliverables: 'Half-Day Studio or On-Location Modeling (Up to 4 Looks)',
    campaignDetails: 'Booked modeling session for lookbook, e-commerce, campaign stills, or music video appearance.',
    priceUsd: 450,
  },
  {
    id: 'fitting-session',
    label: 'Fitting',
    category: 'fitting',
    campaignTitle: 'Wardrobe & Garment Fitting Session',
    deliverables: '2-Hour Live Garment Fitting & Sizing Feedback',
    campaignDetails: 'In-person or studio garment fitting for designers, stylists, and capsule collection sizing checks.',
    priceUsd: 225,
  },
  {
    id: 'hair-model',
    label: 'Hair Model',
    category: 'hair_model',
    campaignTitle: 'Hair Model Booking (Campaign / Salon Showcase)',
    deliverables: 'Hair Styling Session + Before/After Photo & Reel Rights',
    campaignDetails: 'Booked hair model session for haircare brands, barbers, stylists, or editorial campaigns.',
    priceUsd: 275,
  },
];

interface UgcBookingModalProps {
  creator: BookingCreatorTarget;
  currentProfile: ListenerProfile | null;
  isVipMember: boolean;
  initialPreset?: BookingServicePreset | null;
  onClose: () => void;
  onBookingCreated: (booking: UgcBooking) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onShowToast?: (title: string, subtitle?: string) => void;
}

export const UgcBookingModal: React.FC<UgcBookingModalProps> = ({
  creator,
  currentProfile,
  isVipMember,
  initialPreset = null,
  onClose,
  onBookingCreated,
  onTriggerHaptic,
  onShowToast,
}) => {
  const [bookingRole, setBookingRole] = useState<UgcBookingRole>('brand_to_creator');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(initialPreset?.id || '');
  const [ownerName, setOwnerName] = useState(currentProfile?.displayName || '');
  const [ownerHandle, setOwnerHandle] = useState(
    currentProfile?.handle || '@brandpartner'
  );
  const [campaignTitle, setCampaignTitle] = useState(initialPreset?.campaignTitle || '');
  const [campaignDetails, setCampaignDetails] = useState(initialPreset?.campaignDetails || '');
  const [deliverables, setDeliverables] = useState(
    initialPreset?.deliverables || '2 Reels + 1 Story Tag + Raw UGC Cuts'
  );
  const [eventDate, setEventDate] = useState(() => {
    const d = new Date(Date.now() + 7 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [extraParticipants, setExtraParticipants] = useState('');
  const [pricingModel, setPricingModel] = useState<UgcPricingModel>('firm');
  const [firmPriceUsd, setFirmPriceUsd] = useState(
    initialPreset ? String(initialPreset.priceUsd) : '450'
  );
  const [splitPercentage, setSplitPercentage] = useState('25');
  const [estimatedValueUsd, setEstimatedValueUsd] = useState('2000');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sharedBookingLink, setSharedBookingLink] = useState(false);

  // 2-Step Booking Flow: Step 1 = Match Offer & Work -> Step 2 = Pay & Get Paid (Cash App style)
  const [bookingStep, setBookingStep] = useState<'offer' | 'payment'>('offer');
  const [lockedBooking, setLockedBooking] = useState<UgcBooking | null>(null);
  const [lockedDepositUsd, setLockedDepositUsd] = useState<number>(0);
  const [lockedTotalUsd, setLockedTotalUsd] = useState<number>(0);
  const [payAmountInput, setPayAmountInput] = useState<string>('');
  const [payMemo, setPayMemo] = useState<string>('');
  const [payBusyType, setPayBusyType] = useState<UgcTransferType | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [completedTransfer, setCompletedTransfer] = useState<UgcTransfer | null>(null);

  const effectiveSplitPercentage = Math.max(1, Math.min(95, Math.round(Number(splitPercentage) || 25)));

  const applyPreset = (preset: BookingServicePreset) => {
    onTriggerHaptic(5);
    setSelectedPresetId(preset.id);
    setCampaignTitle(preset.campaignTitle);
    setCampaignDetails(preset.campaignDetails);
    setDeliverables(preset.deliverables);
    setPricingModel('firm');
    setFirmPriceUsd(String(preset.priceUsd));
  };

  const feeSummary = useMemo(
    () =>
      computeUgcBookingFees({
        pricingModel,
        firmPriceUsd: Number(firmPriceUsd) || 0,
        splitPercentage: effectiveSplitPercentage,
        estimatedCampaignValueUsd: Number(estimatedValueUsd) || 0,
        isVipBrand: isVipMember,
      }),
    [pricingModel, firmPriceUsd, effectiveSplitPercentage, estimatedValueUsd, isVipMember]
  );

  const handleCloseModal = () => {
    if (lockedBooking) {
      onBookingCreated(lockedBooking);
      return;
    }
    onClose();
  };

  const handleShareBookingService = async () => {
    onTriggerHaptic(6);
    const res = await shareFeatureLink({
      feature: selectedPresetId === 'personal-shoutout' ? 'shoutout' : 'book-me',
      id: `${creator.profileId}-${selectedPresetId || 'booking'}`,
      title: `Book ${creator.displayName} (${creator.handle}) · ${campaignTitle || 'Creator Services'}`,
      text: `Book ${creator.displayName} on Thewclubbiggs® — ${campaignTitle || 'Brand Campaigns, Shoutouts, Model, Fitting & Hair Model'}.`,
      extraParams: { creator: creator.handle },
    });
    if (res.status !== 'failed') {
      setSharedBookingLink(true);
      onShowToast?.('Booking Link Ready', 'Share link copied to clipboard.');
      window.setTimeout(() => setSharedBookingLink(false), 2000);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!ownerName.trim() || !campaignTitle.trim() || !campaignDetails.trim()) {
      setErrorMsg('Please enter your Brand/Creator name, service/campaign title, and details.');
      return;
    }
    if (feeSummary.grossValueUsd <= 0) {
      setErrorMsg('Please enter a valid price or estimated campaign value greater than $0.');
      return;
    }
    setSubmitting(true);
    try {
      const extras = extraParticipants
        .split(/[,\s]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => (s.startsWith('@') ? s : `@${s}`));

      const depositSummaryNote = `[25% Non-Refundable Deposit Due at Booking: ${formatUsd(
        feeSummary.nonRefundableDepositUsd
      )}${
        feeSummary.nonVipBookingFeeUsd > 0
          ? ` + ${formatUsd(feeSummary.nonVipBookingFeeUsd)} Non-VIP Booking Fee`
          : ' · VIP Single Agency Fee Only'
      }]`;

      const created = await createUgcBooking({
        bookingRole,
        ownerName: ownerName.trim(),
        ownerHandle: ownerHandle.trim() || ownerName.trim().toLowerCase().replace(/[^a-z0-9]/g, ''),
        ownerProfileId: currentProfile?.profileId,
        creatorProfileId: creator.profileId,
        creatorName: creator.displayName,
        creatorHandle: creator.handle,
        extraParticipants: extras,
        campaignTitle: campaignTitle.trim(),
        campaignDetails: `${campaignDetails.trim()} ${depositSummaryNote}`,
        deliverables: deliverables.trim(),
        eventDate,
        pricingModel,
        firmPriceUsd: Number(firmPriceUsd) || 0,
        splitPercentage: Number(splitPercentage) || 0,
        estimatedValueUsd: Number(estimatedValueUsd) || 0,
        isVipBrand: isVipMember,
      });

      const dueToday = Math.max(
        MIN_TRANSFER_USD,
        Math.min(MAX_TRANSFER_USD, Math.round(feeSummary.dueAtBookingUsd * 100) / 100)
      );
      const fullGross = Math.max(
        MIN_TRANSFER_USD,
        Math.min(MAX_TRANSFER_USD, Math.round(feeSummary.grossValueUsd * 100) / 100)
      );

      setLockedBooking(created);
      setLockedDepositUsd(dueToday);
      setLockedTotalUsd(fullGross);
      setPayAmountInput(String(dueToday));
      setPayMemo(`UGC Booking: ${created.campaignTitle}`.slice(0, 150));
      setPayError(null);
      setCompletedTransfer(null);
      setBookingStep('payment');

      onTriggerHaptic([10, 20, 14]);
      onShowToast?.(
        'Step 1 Complete · Offer Matched',
        `Now complete Step 2 to pay or request ${formatUsd(dueToday)} with ${creator.displayName}.`
      );
    } catch {
      setErrorMsg('Could not create booking right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStep2Transfer = async (transferType: UgcTransferType) => {
    if (!lockedBooking || payBusyType) return;
    setPayError(null);
    const parsedAmount = Number(payAmountInput.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(parsedAmount) || parsedAmount < MIN_TRANSFER_USD || parsedAmount > MAX_TRANSFER_USD) {
      setPayError(
        `Enter an amount between $${MIN_TRANSFER_USD} and $${MAX_TRANSFER_USD.toLocaleString()}.`
      );
      return;
    }

    setPayBusyType(transferType);
    try {
      const senderId = buildSafeSenderProfileId(
        currentProfile,
        lockedBooking.ownerName,
        creator.profileId
      );
      const tx = await createUgcTransfer({
        transferType,
        pledge: true,
        amountUsd: parsedAmount,
        note: payMemo.trim() || `UGC Booking: ${lockedBooking.campaignTitle}`,
        fromProfileId: senderId,
        fromName: currentProfile?.displayName || lockedBooking.ownerName,
        fromHandle: currentProfile?.handle || lockedBooking.ownerHandle,
        toProfileId: creator.profileId,
        toName: creator.displayName,
        toHandle: creator.handle,
      });
      setCompletedTransfer(tx);
      onTriggerHaptic([12, 24, 16]);
      onShowToast?.(
        transferType === 'pay' ? 'Pledge Logged — Not Paid Yet' : 'Payment Request Sent',
        `${transferType === 'pay' ? 'Pledged' : 'Requested'} ${formatUsd(tx.amountUsd)} ${
          transferType === 'pay' ? 'to' : 'from'
        } ${creator.displayName}.`
      );
    } catch (err) {
      setPayError(
        err instanceof Error ? err.message : 'Could not complete payment right now.'
      );
    } finally {
      setPayBusyType(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Book ${creator.displayName}`}
      onClick={handleCloseModal}
      className="fixed inset-0 z-[90] bg-slate-950/75 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl my-auto rounded-2xl bg-[#FAF3E1] text-[#1B1815] border-2 border-[#1E1B18] shadow-[6px_6px_0_#1E1B18] overflow-hidden"
      >
        <div className="px-5 py-4 bg-[#FAF3E1] border-b-2 border-[#1E1B18]/15 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[13px] font-extrabold text-[#1E1B18]">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[#23B574]" />
                <span>
                  {bookingStep === 'offer'
                    ? 'Step 1 of 2 · Match Offer & Work Scope'
                    : 'Step 2 of 2 · Pay & Get Paid'}
                </span>
              </div>
              <h3
                className="text-base sm:text-lg font-extrabold text-[#1B1815] truncate mt-0.5"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                Book {creator.displayName} ({creator.handle})
              </h3>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleShareBookingService}
                className="h-9 px-3 rounded-[10px] bg-[#FFD23F] hover:bg-[#FFC61A] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[13px] font-extrabold text-[#1B1815] inline-flex items-center gap-1.5 cursor-pointer active:translate-y-[1px] transition-all"
                title="Share this Book Me page"
              >
                {sharedBookingLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#151916]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleCloseModal}
                aria-label="Close booking form"
                className="w-9 h-9 rounded-[10px] bg-[#FFFDF7] hover:bg-[#FFD23F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[#1B1815] flex items-center justify-center cursor-pointer shrink-0 active:translate-y-[1px] transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Clear 2-Step Booking Stepper */}
          <div className="grid grid-cols-2 gap-2">
            <div
              className={`rounded-[10px] px-3 py-2 border-2 text-xs font-extrabold flex items-center gap-2 ${
                bookingStep === 'offer'
                  ? 'bg-[#FFD23F] text-[#1B1815] border-[#1E1B18] shadow-[2px_2px_0_#1E1B18]'
                  : 'bg-[#34C786]/25 text-[#151916] border-[#1E1B18]'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full text-[11px] font-black inline-flex items-center justify-center shrink-0 border border-[#1E1B18] ${
                  bookingStep === 'offer'
                    ? 'bg-[#FFFDF7] text-[#1B1815]'
                    : 'bg-[#34C786] text-[#151916]'
                }`}
              >
                {bookingStep === 'payment' ? <Check className="w-3 h-3" /> : '1'}
              </span>
              <span className="truncate">Match Offer &amp; Work</span>
            </div>
            <div
              className={`rounded-[10px] px-3 py-2 border-2 text-xs font-extrabold flex items-center gap-2 ${
                bookingStep === 'payment'
                  ? 'bg-[#34C786] text-[#151916] border-[#1E1B18] shadow-[2px_2px_0_#1E1B18]'
                  : 'bg-[#FFFDF7] text-[#5D564E] border-[#1E1B18]/25'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full text-[11px] font-black inline-flex items-center justify-center shrink-0 ${
                  bookingStep === 'payment'
                    ? 'bg-[#FFFDF7] text-[#151916] border border-[#1E1B18]'
                    : 'bg-[#FAF3E1] text-[#5D564E] border border-[#1E1B18]/25'
                }`}
              >
                2
              </span>
              <span className="truncate">Pay &amp; Get Paid</span>
            </div>
          </div>
        </div>

        {bookingStep === 'offer' ? (
        <form
          onSubmit={handleSubmit}
          className="p-5 max-h-[76dvh] overflow-y-auto space-y-4 bg-[#FFFDF7]"
        >
          {/* Quick Service Presets: Bundled Campaigns, Personal Shoutouts, Paid Model, Fitting, Hair Model */}
          <div className="space-y-1.5">
            <label className="block text-[12px] font-black uppercase tracking-wider text-[#5D564E]">
              Quick Book Me Service Preset
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {BOOK_ME_SERVICE_PRESETS.map((preset, idx) => {
                const active = selectedPresetId === preset.id;
                const activeTone =
                  idx % 3 === 0
                    ? 'bg-[#FFD23F] text-[#1B1815]'
                    : idx % 3 === 1
                    ? 'bg-[#5EA2FF] text-[#14171F]'
                    : 'bg-[#34C786] text-[#151916]';
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className={`rounded-[10px] border-2 px-2.5 py-2 text-left cursor-pointer active:translate-y-[1px] transition-all ${
                      active
                        ? `${activeTone} border-[#1E1B18] shadow-[2px_2px_0_#1E1B18]`
                        : 'bg-[#FAF3E1] hover:bg-[#FFD23F]/40 border-[#1E1B18]/25 text-[#1B1815]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[13px] font-extrabold">
                      <span className="truncate">{preset.label}</span>
                      {preset.category === 'shoutout' && <Video className="w-3 h-3 shrink-0 opacity-80" />}
                    </div>
                    <div className="text-[12px] tabular-nums font-black mt-0.5 text-[#1B1815]">
                      {formatUsd(preset.priceUsd, false)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Booking Role: Brand -> Creator OR Creator -> Creator */}
          <div className="space-y-1.5">
            <label className="block text-[12px] font-black uppercase tracking-wider text-[#5D564E]">
              Booking Track
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  {
                    id: 'brand_to_creator',
                    title: 'Brand / Fan Books Creator',
                    sub: 'Campaign bundle, shoutout, model, fitting or hair model',
                  },
                  {
                    id: 'creator_to_creator',
                    title: 'Creator Books Creator',
                    sub: 'Collab split or feature hire',
                  },
                ] as const
              ).map((opt, idx) => {
                const active = bookingRole === opt.id;
                const activeTone =
                  idx === 0
                    ? 'bg-[#FFD23F] text-[#1B1815]'
                    : 'bg-[#5EA2FF] text-[#14171F]';
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onTriggerHaptic(5);
                      setBookingRole(opt.id);
                    }}
                    className={`rounded-xl border-2 p-3 text-left cursor-pointer active:translate-y-[1px] transition-all ${
                      active
                        ? `${activeTone} border-[#1E1B18] shadow-[2px_2px_0_#1E1B18]`
                        : 'bg-[#FAF3E1] border-[#1E1B18]/20 text-[#1B1815] hover:bg-[#FFD23F]/30'
                    }`}
                  >
                    <div className="text-xs font-extrabold">{opt.title}</div>
                    <div className={`text-[12px] mt-0.5 ${active ? 'text-[#1B1815]/80 font-semibold' : 'text-[#5D564E]'}`}>
                      {opt.sub}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[13px] font-extrabold text-[#1B1815] mb-1">
                {bookingRole === 'brand_to_creator' ? 'Your Name / Brand *' : 'Your Creator Name *'}
              </label>
              <input
                required
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder={bookingRole === 'brand_to_creator' ? 'e.g. Biggs Studio Brand' : 'Your name'}
                className="w-full h-10 px-3 rounded-xl bg-[#FAF3E1] border-2 border-[#1E1B18]/25 focus:border-[#1E1B18] focus:bg-[#FFFDF7] focus:outline-none text-xs font-semibold text-[#1B1815]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-extrabold text-[#1B1815] mb-1">
                Your @handle *
              </label>
              <input
                required
                type="text"
                value={ownerHandle}
                onChange={(e) => setOwnerHandle(e.target.value)}
                placeholder="@yourbrand"
                className="w-full h-10 px-3 rounded-xl bg-[#FAF3E1] border-2 border-[#1E1B18]/25 focus:border-[#1E1B18] focus:bg-[#FFFDF7] focus:outline-none text-xs font-mono font-bold text-[#1B1815]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[13px] font-extrabold text-[#1B1815] mb-1">
                Service / Campaign Title *
              </label>
              <input
                required
                type="text"
                maxLength={100}
                value={campaignTitle}
                onChange={(e) => setCampaignTitle(e.target.value)}
                placeholder="e.g. Paid Model Session or Personal Shoutout"
                className="w-full h-10 px-3 rounded-xl bg-[#FAF3E1] border-2 border-[#1E1B18]/25 focus:border-[#1E1B18] focus:bg-[#FFFDF7] focus:outline-none text-xs font-semibold text-[#1B1815]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-extrabold text-[#1B1815] mb-1">
                Target Date / Delivery *
              </label>
              <input
                required
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#FAF3E1] border-2 border-[#1E1B18]/25 focus:border-[#1E1B18] focus:bg-[#FFFDF7] focus:outline-none text-xs font-semibold text-[#1B1815]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-extrabold text-[#1B1815] mb-1">
              Brief / Shoutout Script / Session Details *
            </label>
            <textarea
              required
              rows={2}
              maxLength={600}
              value={campaignDetails}
              onChange={(e) => setCampaignDetails(e.target.value)}
              placeholder="Outline shoot location, sizing notes, shoutout recipient & script, usage rights, or creative direction..."
              className="w-full p-3 rounded-xl bg-[#FAF3E1] border-2 border-[#1E1B18]/25 focus:border-[#1E1B18] focus:bg-[#FFFDF7] focus:outline-none text-xs font-medium text-[#1B1815] resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[13px] font-extrabold text-[#1B1815] mb-1">
                Deliverables
              </label>
              <input
                type="text"
                maxLength={240}
                value={deliverables}
                onChange={(e) => setDeliverables(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#FAF3E1] border-2 border-[#1E1B18]/25 focus:border-[#1E1B18] focus:bg-[#FFFDF7] focus:outline-none text-xs font-semibold text-[#1B1815]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-extrabold text-[#1B1815] mb-1">
                Additional Participants (@handles)
              </label>
              <input
                type="text"
                value={extraParticipants}
                onChange={(e) => setExtraParticipants(e.target.value)}
                placeholder="@stylist, @videographer"
                className="w-full h-10 px-3 rounded-xl bg-[#FAF3E1] border-2 border-[#1E1B18]/25 focus:border-[#1E1B18] focus:bg-[#FFFDF7] focus:outline-none text-xs font-mono font-semibold text-[#1B1815]"
              />
            </div>
          </div>

          {/* Negotiation Options: Firm Price OR Percentage Splits */}
          <div className="rounded-2xl bg-[#FAF3E1] border-2 border-[#1E1B18] shadow-[3px_3px_0_#1E1B18] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-[#1B1815]">
                Pricing &amp; Deposit Breakdown
              </span>
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]">
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(4);
                    setPricingModel('firm');
                  }}
                  className={`px-3 py-1 rounded-lg text-[12px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-all ${
                    pricingModel === 'firm'
                      ? 'bg-[#FFD23F] text-[#1B1815] border border-[#1E1B18]'
                      : 'text-[#5D564E] hover:text-[#1B1815]'
                  }`}
                >
                  <DollarSign className="w-3 h-3" />
                  <span>Firm Price</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(4);
                    setPricingModel('percentage_split');
                  }}
                  className={`px-3 py-1 rounded-lg text-[12px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-all ${
                    pricingModel === 'percentage_split'
                      ? 'bg-[#5EA2FF] text-[#14171F] border border-[#1E1B18]'
                      : 'text-[#5D564E] hover:text-[#1B1815]'
                  }`}
                >
                  <Percent className="w-3 h-3" />
                  <span>Percentage Split</span>
                </button>
              </div>
            </div>

            {pricingModel === 'firm' ? (
              <div>
                <label className="block text-[13px] font-extrabold text-[#1B1815] mb-1">
                  Firm Booking Price (USD)
                </label>
                <input
                  type="number"
                  min={25}
                  max={500000}
                  step="1"
                  value={firmPriceUsd}
                  onChange={(e) => setFirmPriceUsd(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/25 text-sm font-black tabular-nums text-[#1B1815] focus:outline-none focus:border-[#1E1B18]"
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[13px] font-extrabold text-[#1B1815] mb-1">
                    Negotiated Revenue Split (%)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={95}
                    value={splitPercentage}
                    onChange={(e) => setSplitPercentage(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/25 text-sm font-black tabular-nums text-[#1B1815] focus:outline-none focus:border-[#1E1B18]"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-extrabold text-[#1B1815] mb-1">
                    Projected Campaign Revenue (USD)
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={1000000}
                    step="10"
                    value={estimatedValueUsd}
                    onChange={(e) => setEstimatedValueUsd(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/25 text-sm font-black tabular-nums text-[#1B1815] focus:outline-none focus:border-[#1E1B18]"
                  />
                </div>
              </div>
            )}

            {/* Membership Fee Tier Banner */}
            <div
              className={`rounded-xl px-3 py-2 text-[13px] font-extrabold border-2 border-[#1E1B18] flex items-center justify-between gap-2 ${
                isVipMember
                  ? 'bg-[#34C786] text-[#151916]'
                  : 'bg-[#FFD23F] text-[#1B1815]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5 shrink-0" />
                <span>{feeSummary.feeTierLabel}</span>
              </span>
              <span className="font-mono text-[11px] font-black uppercase tracking-wider shrink-0">
                {isVipMember ? '1 Fee Only' : 'Platform + Agency + Booking'}
              </span>
            </div>

            {/* Itemized Fee & Non-Refundable Deposit Breakdown */}
            <div className="rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/20 p-3 space-y-1.5 text-xs tabular-nums">
              <div className="flex items-center justify-between text-[#5D564E] font-semibold">
                <span>
                  {pricingModel === 'firm'
                    ? 'Booking Gross Value'
                    : `Projected Creator Share (${effectiveSplitPercentage}%)`}
                </span>
                <span className="font-extrabold text-[#1B1815]">
                  {formatUsd(feeSummary.grossValueUsd)}
                </span>
              </div>

              <div className="flex items-center justify-between text-[#5D564E] font-semibold">
                <span>
                  Platform Service Fee ({Math.round(feeSummary.platformServiceFeeRate * 100)}%)
                </span>
                <span className={`font-extrabold ${isVipMember ? 'text-[#23B574]' : 'text-[#1B1815]'}`}>
                  {isVipMember ? '$0.00 (Waived for Paid VIP)' : `-${formatUsd(feeSummary.platformServiceFeeUsd)}`}
                </span>
              </div>

              <div className="flex items-center justify-between text-[#5D564E] font-semibold">
                <span>
                  W Club Agency Fee ({(feeSummary.agencyFeeRate * 100).toFixed(0)}%{isVipMember ? ' · Only Fee' : ''})
                </span>
                <span className="font-extrabold text-[#1B1815]">
                  -{formatUsd(feeSummary.agencyFeeUsd)}
                </span>
              </div>

              {feeSummary.nonVipBookingFeeUsd > 0 && (
                <div className="flex items-center justify-between text-[#5D564E] font-semibold">
                  <span>Non-VIP Member Booking Fee</span>
                  <span className="font-extrabold text-rose-700">
                    +{formatUsd(feeSummary.nonVipBookingFeeUsd)}
                  </span>
                </div>
              )}

              <div className="pt-1.5 border-t border-[#1E1B18]/15 flex items-center justify-between text-[#1B1815] font-bold">
                <span>Non-Refundable Booking Deposit (25%)</span>
                <span className="font-black">{formatUsd(feeSummary.nonRefundableDepositUsd)}</span>
              </div>

              <div className="flex items-center justify-between text-xs font-extrabold text-[#14171F] bg-[#5EA2FF]/35 border border-[#1E1B18] rounded-lg px-2.5 py-1.5">
                <span>Due Today to Lock Date (Non-Refundable)</span>
                <span>{formatUsd(feeSummary.dueAtBookingUsd)}</span>
              </div>

              <div className="flex items-center justify-between text-[13px] text-[#5D564E]">
                <span>Remaining Balance Upon Delivery</span>
                <span className="font-bold text-[#1B1815]">
                  {formatUsd(feeSummary.remainingBalanceUsd)}
                </span>
              </div>

              <div className="pt-1.5 border-t border-[#1E1B18]/15 flex items-center justify-between font-extrabold text-[#1B1815]">
                <span>Estimated Creator Net Payout</span>
                <span className="px-2 py-0.5 rounded-md bg-[#34C786] border border-[#1E1B18] text-[#151916]">
                  {formatUsd(feeSummary.creatorNetUsd)}
                </span>
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="text-xs font-bold text-rose-800 bg-rose-100 border-2 border-rose-500 rounded-xl px-3 py-2">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-[10px] bg-[#FFFDF7] hover:bg-[#FFD23F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[#1B1815] text-xs font-extrabold cursor-pointer active:translate-y-[1px] transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-[10px] bg-[#5EA2FF] hover:bg-[#428FFF] disabled:opacity-60 border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[#14171F] text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5 active:translate-y-[1px] transition-all"
            >
              <span>
                {submitting
                  ? 'Matching Offer...'
                  : `Continue to Step 2 · Pay / Request (${formatUsd(feeSummary.dueAtBookingUsd)})`}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
        ) : (
        <div className="p-5 max-h-[76dvh] overflow-y-auto space-y-4 bg-[#FFFDF7]">
          {/* Matched Offer Summary */}
          {lockedBooking && (
            <div className="rounded-2xl bg-[#FAF3E1] border-2 border-[#1E1B18] shadow-[3px_3px_0_#1E1B18] p-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="inline-block px-1.5 py-0.5 rounded bg-[#34C786] border border-[#1E1B18] text-[11px] font-black uppercase tracking-wider text-[#151916]">
                  Offer &amp; Work Matched ✓
                </div>
                <div className="text-sm font-extrabold text-[#1B1815] truncate mt-1">
                  {lockedBooking.campaignTitle}
                </div>
                <div className="text-xs font-semibold text-[#5D564E] truncate">
                  {creator.displayName} ({creator.handle}) · {lockedBooking.eventDate || 'TBD'}
                </div>
              </div>
              <div className="text-right tabular-nums shrink-0">
                <div className="text-[11px] font-bold text-[#5D564E]">Deposit / Total</div>
                <div className="text-xs font-black text-[#1B1815]">
                  {formatUsd(lockedDepositUsd)} / {formatUsd(lockedTotalUsd)}
                </div>
              </div>
            </div>
          )}

          {completedTransfer ? (
            <div className="rounded-2xl bg-[#FAF3E1] text-[#1B1815] border-2 border-[#1E1B18] shadow-[4px_4px_0_#1E1B18] p-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-xl bg-[#34C786] text-[#151916] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div className="text-3xl font-black tabular-nums tracking-tight">
                {formatUsd(completedTransfer.amountUsd)}
              </div>
              <div className="text-sm font-extrabold text-[#151916]">
                {completedTransfer.transferType === 'pay'
                  ? `Pledge logged for ${creator.displayName} (${creator.handle}) — not paid yet`
                  : `Requested from ${creator.displayName} (${creator.handle})`}
              </div>
              {completedTransfer.note && (
                <div className="text-xs text-[#5D564E]">{completedTransfer.note}</div>
              )}
              <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (lockedBooking) onBookingCreated(lockedBooking);
                  }}
                  className="px-5 py-2.5 rounded-[10px] bg-[#FFD23F] hover:bg-[#FFC61A] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[#1B1815] text-xs font-extrabold cursor-pointer active:translate-y-[1px] transition-all"
                >
                  Done · View Booking
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#FAF3E1] text-[#1B1815] border-2 border-[#1E1B18] shadow-[4px_4px_0_#1E1B18] p-5 space-y-4">
              <div className="text-center space-y-1">
                <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#23B574]">
                  Step 2 · Pay or Request for This Booking
                </div>
                <div className="inline-flex items-center justify-center gap-1 border-b-2 border-[#1E1B18]/25 pb-1">
                  <span className="text-3xl font-black text-[#1B1815] select-none">$</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={payAmountInput}
                    onChange={(e) => setPayAmountInput(e.target.value)}
                    aria-label="Payment amount in USD"
                    className="w-40 bg-transparent text-center text-4xl sm:text-5xl font-black text-[#1B1815] tabular-nums focus:outline-none"
                  />
                </div>
              </div>

              {/* Quick Booking Amount Presets */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(4);
                    setPayAmountInput(String(lockedDepositUsd));
                  }}
                  className="px-3 py-1.5 rounded-[10px] bg-[#FFFDF7] hover:bg-[#FFD23F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-extrabold text-[#1B1815] cursor-pointer tabular-nums active:translate-y-[1px] transition-all"
                >
                  Deposit {formatUsd(lockedDepositUsd, false)}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(4);
                    setPayAmountInput(String(lockedTotalUsd));
                  }}
                  className="px-3 py-1.5 rounded-[10px] bg-[#FFFDF7] hover:bg-[#FFD23F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-extrabold text-[#1B1815] cursor-pointer tabular-nums active:translate-y-[1px] transition-all"
                >
                  Full {formatUsd(lockedTotalUsd, false)}
                </button>
              </div>

              {/* Memo */}
              <div>
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#5D564E] mb-1">
                  For (Booking Memo)
                </label>
                <input
                  type="text"
                  maxLength={150}
                  value={payMemo}
                  onChange={(e) => setPayMemo(e.target.value)}
                  placeholder="UGC campaign deposit or deliverable payout..."
                  className="w-full h-10 px-3.5 rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/25 text-xs font-medium text-[#1B1815] placeholder:text-[#8E867B] focus:outline-none focus:border-[#1E1B18]"
                />
              </div>

              {payError && (
                <div className="text-xs font-bold text-rose-800 bg-rose-100 border-2 border-rose-500 rounded-xl px-3 py-2">
                  {payError}
                </div>
              )}

              {/* Request / Pay Buttons */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={payBusyType !== null}
                  onClick={() => void handleStep2Transfer('request')}
                  className="h-12 rounded-[10px] bg-[#5EA2FF] hover:bg-[#428FFF] disabled:opacity-60 border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[#14171F] text-sm font-extrabold cursor-pointer active:translate-y-[1px] transition-all"
                >
                  {payBusyType === 'request' ? 'Requesting...' : 'Request'}
                </button>
                <button
                  type="button"
                  disabled={payBusyType !== null}
                  onClick={() => void handleStep2Transfer('pay')}
                  className="h-12 rounded-[10px] bg-[#34C786] hover:bg-[#23B574] disabled:opacity-60 border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[#151916] text-sm font-extrabold cursor-pointer inline-flex items-center justify-center gap-1.5 active:translate-y-[1px] transition-all"
                >
                  <DollarSign className="w-4 h-4 stroke-[2.75]" />
                  <span>{payBusyType === 'pay' ? 'Paying...' : 'Pay'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between pt-1 gap-2">
                <span className="text-[11px] font-semibold text-[#5D564E]">
                  Booking is already saved in Deals &amp; Bookings.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (lockedBooking) onBookingCreated(lockedBooking);
                  }}
                  className="px-3 py-1.5 rounded-[10px] bg-[#FFD23F] hover:bg-[#FFC61A] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-extrabold text-[#1B1815] cursor-pointer active:translate-y-[1px] transition-all shrink-0"
                >
                  Pay Later · Done
                </button>
              </div>
            </div>
          )}
        </div>
        )}
      </div>
    </div>
  );
};

interface UgcProjectDashboardProps {
  bookings: UgcBooking[];
  currentProfile?: ListenerProfile | null;
  onBookingCompleted?: (booking: UgcBooking) => Promise<void> | void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onShowToast?: (title: string, subtitle?: string) => void;
}

export const UgcProjectDashboard: React.FC<UgcProjectDashboardProps> = ({
  bookings,
  currentProfile = null,
  onBookingCompleted,
  onTriggerHaptic,
  onShowToast,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'in_the_works' | 'completed'>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [sharedBookingId, setSharedBookingId] = useState<string | null>(null);
  const [paySheetBooking, setPaySheetBooking] = useState<UgcBooking | null>(null);
  const [sheetAmount, setSheetAmount] = useState<string>('');
  const [sheetMemo, setSheetMemo] = useState<string>('');
  const [sheetBusy, setSheetBusy] = useState<UgcTransferType | null>(null);
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [sheetDone, setSheetDone] = useState<UgcTransfer | null>(null);

  const openBookingPayStep = (booking: UgcBooking) => {
    onTriggerHaptic(6);
    const gross = booking.pricingModel === 'firm' ? booking.firmPriceUsd : booking.estimatedValueUsd;
    const deposit = Math.max(1, Math.round(gross * 0.25 * 100) / 100);
    setPaySheetBooking(booking);
    setSheetAmount(String(deposit));
    setSheetMemo(`UGC Booking: ${booking.campaignTitle}`.slice(0, 150));
    setSheetError(null);
    setSheetDone(null);
  };

  const handleDashboardBookingTransfer = async (transferType: UgcTransferType) => {
    if (!paySheetBooking || sheetBusy) return;
    setSheetError(null);
    const parsed = Number(sheetAmount.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(parsed) || parsed < MIN_TRANSFER_USD || parsed > MAX_TRANSFER_USD) {
      setSheetError(
        `Enter an amount between $${MIN_TRANSFER_USD} and $${MAX_TRANSFER_USD.toLocaleString()}.`
      );
      return;
    }
    setSheetBusy(transferType);
    try {
      const targetId = paySheetBooking.creatorProfileId;
      const senderId = buildSafeSenderProfileId(
        currentProfile,
        paySheetBooking.ownerName,
        targetId
      );
      const tx = await createUgcTransfer({
        transferType,
        pledge: true,
        amountUsd: parsed,
        note: sheetMemo.trim() || `UGC Booking: ${paySheetBooking.campaignTitle}`,
        fromProfileId: senderId,
        fromName: currentProfile?.displayName || paySheetBooking.ownerName,
        fromHandle: currentProfile?.handle || paySheetBooking.ownerHandle,
        toProfileId: targetId,
        toName: paySheetBooking.creatorName,
        toHandle: paySheetBooking.creatorHandle,
      });
      setSheetDone(tx);
      onTriggerHaptic([12, 24, 16]);
      onShowToast?.(
        transferType === 'pay' ? 'Pledge Logged — Not Paid Yet' : 'Payment Request Sent',
        `${formatUsd(tx.amountUsd)} · ${paySheetBooking.campaignTitle}`
      );
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : 'Transfer failed. Try again.');
    } finally {
      setSheetBusy(null);
    }
  };

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return bookings;
    return bookings.filter((b) => b.status === statusFilter);
  }, [bookings, statusFilter]);

  const totals = useMemo(() => {
    const gross = bookings.reduce((acc, b) => acc + (b.estimatedValueUsd || 0), 0);
    const platformFees = bookings.reduce((acc, b) => acc + (b.platformFeeUsd || 0), 0);
    const agencyFees = bookings.reduce((acc, b) => acc + (b.agencyFeeUsd || 0), 0);
    const completedCount = bookings.filter((b) => b.status === 'completed').length;
    return { gross, platformFees, agencyFees, completedCount };
  }, [bookings]);

  const handleShareBooking = async (b: UgcBooking) => {
    onTriggerHaptic(6);
    const res = await shareFeatureLink({
      feature: 'ugc-booking',
      id: b.bookingId,
      title: `${b.campaignTitle} · Thewclubbiggs® Booking`,
      text: `${b.ownerName} booked ${b.creatorName} (${b.creatorHandle}) for ${b.campaignTitle} on Thewclubbiggs®`,
    });
    if (res.status !== 'failed') {
      setSharedBookingId(b.bookingId);
      onShowToast?.('Booking Link Copied', b.campaignTitle);
      window.setTimeout(
        () => setSharedBookingId((prev) => (prev === b.bookingId ? null : prev)),
        2000
      );
    }
  };

  const handleToggleStatus = async (booking: UgcBooking) => {
    const nextStatus = booking.status === 'completed' ? 'in_the_works' : 'completed';
    setUpdatingId(booking.bookingId);
    try {
      await updateUgcBookingStatus(booking.bookingId, nextStatus);
      onTriggerHaptic([8, 18, 12]);
      if (nextStatus === 'completed') {
        await onBookingCompleted?.({ ...booking, status: 'completed' });
        onShowToast?.(
          'Booking Marked Completed (+1 W)',
          `${booking.campaignTitle} added to W’s, Points & Score!`
        );
      } else {
        onShowToast?.('Status Updated', `${booking.campaignTitle} moved back to In the Works.`);
      }
    } catch {
      onShowToast?.('Update Failed', 'Could not update booking status right now.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Platform Fee + Agency Fee + Volume Dashboard Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="rounded-2xl bg-white border border-slate-200 p-3.5">
          <div className="text-[13px] font-bold text-slate-500">Total Bookings</div>
          <div className="text-xl font-black text-[#0F172A] tabular-nums mt-0.5">
            {bookings.length}{' '}
            <span className="text-xs font-bold text-emerald-700">
              ({totals.completedCount} W&apos;s)
            </span>
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-3.5">
          <div className="text-[13px] font-bold text-slate-500">Marketplace Volume</div>
          <div className="text-xl font-black text-[#0F172A] tabular-nums mt-0.5">
            {formatUsd(totals.gross, false)}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-3.5">
          <div className="text-[13px] font-bold text-slate-500">Platform Fees (Non-VIP)</div>
          <div className="text-xl font-black text-[#2563EB] tabular-nums mt-0.5">
            {formatUsd(totals.platformFees)}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-3.5">
          <div className="text-[13px] font-bold text-slate-500">Agency Fees Collected</div>
          <div className="text-xl font-black text-amber-700 tabular-nums mt-0.5">
            {formatUsd(totals.agencyFees)}
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm sm:text-base font-extrabold text-[#0F172A]">
            Post-Booking Event Planner &amp; Project Dashboard
          </h3>
          <p className="text-xs text-slate-500">
            VIP pays Agency Fee only ($0 platform fee). Non-VIP pays Platform + Agency + Booking fee. All bookings include a 25% non-refundable deposit.
          </p>
        </div>
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70">
          {(
            [
              { id: 'all', label: `All (${bookings.length})` },
              {
                id: 'in_the_works',
                label: `In the Works (${bookings.filter((b) => b.status === 'in_the_works').length})`,
              },
              {
                id: 'completed',
                label: `Completed (${totals.completedCount})`,
              },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-[13px] font-bold cursor-pointer whitespace-nowrap ${
                statusFilter === f.id
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-[24px] bg-white border border-slate-200 p-8 text-center space-y-2">
          <Briefcase className="w-7 h-7 text-[#2563EB] mx-auto" />
          <h4 className="text-sm font-extrabold text-[#0F172A]">No Bookings in This View Yet</h4>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Click &ldquo;Book Creator&rdquo; on any creator to book Brand Campaign Bundles, Personal Shoutouts, Paid Model, Fitting, or Hair Model sessions.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {filtered.map((b) => {
            const isDone = b.status === 'completed';
            return (
              <article
                key={b.bookingId}
                className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[13px] font-bold">
                      <span className="text-[#2563EB]">
                        {b.bookingRole === 'brand_to_creator'
                          ? 'Brand → Creator'
                          : 'Creator → Creator'}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className={isDone ? 'text-emerald-700' : 'text-amber-700'}>
                        {isDone ? 'Completed' : 'In the Works'}
                      </span>
                      {b.isVipBrand && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="text-emerald-700">VIP Single Fee</span>
                        </>
                      )}
                    </div>
                    <h4 className="text-sm sm:text-base font-extrabold text-[#0F172A] mt-0.5">
                      {b.campaignTitle}
                    </h4>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleShareBooking(b)}
                      aria-label={`Share ${b.campaignTitle}`}
                      className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer transition-colors"
                    >
                      {sharedBookingId === b.bookingId ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Share2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={updatingId === b.bookingId}
                      onClick={() => void handleToggleStatus(b)}
                      className={`px-3 py-1.5 rounded-xl text-[13px] font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                        isDone
                          ? 'bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800'
                          : 'bg-[#0F172A] hover:bg-slate-800 text-white'
                      }`}
                    >
                      {isDone ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Completed (W)</span>
                        </>
                      ) : (
                        <>
                          <Clock className="w-3.5 h-3.5" />
                          <span>{updatingId === b.bookingId ? 'Saving...' : 'Mark Completed'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Project Dashboard Key Fields */}
                <div className="grid grid-cols-2 gap-2 text-xs bg-[#F8FAFF] border border-[#DCE8FC] rounded-xl p-3">
                  <div>
                    <div className="text-[12px] font-bold uppercase tracking-wider text-slate-400">
                      Owner / Brand
                    </div>
                    <div className="font-bold text-[#0F172A] truncate">{b.ownerName}</div>
                    <div className="text-[13px] font-mono text-[#2563EB] truncate">
                      {b.ownerHandle}
                    </div>
                  </div>
                  <div>
                    <div className="text-[12px] font-bold uppercase tracking-wider text-slate-400">
                      Lead Creator
                    </div>
                    <div className="font-bold text-[#0F172A] truncate">{b.creatorName}</div>
                    <div className="text-[13px] font-mono text-[#2563EB] truncate">
                      {b.creatorHandle}
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{b.campaignDetails}</p>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-slate-600">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Calendar className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>Event Date: {b.eventDate || 'TBD'}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Users className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>Participants: {b.participants.join(', ')}</span>
                  </span>
                </div>

                {b.deliverables && (
                  <div className="text-[13px] text-slate-500">
                    <span className="font-bold text-slate-700">Deliverables:</span> {b.deliverables}
                  </div>
                )}

                {/* Deal Terms & Fee Ledger + Step 2 Pay & Request */}
                <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[13px] tabular-nums">
                  <span className="font-extrabold text-[#0F172A] inline-flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    {b.pricingModel === 'firm'
                      ? `Firm: ${formatUsd(b.firmPriceUsd)}`
                      : `${b.splitPercentage}% Split (Est. ${formatUsd(b.estimatedValueUsd)})`}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-slate-500 font-semibold">
                      Net <strong className="text-emerald-700">{formatUsd(b.creatorNetUsd)}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => openBookingPayStep(b)}
                      className="px-3 py-1.5 rounded-xl bg-[#00D632] hover:bg-[#00BE2C] text-[#052E16] text-xs font-black inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
                    >
                      <DollarSign className="w-3.5 h-3.5 stroke-[2.75]" />
                      <span>Pay / Request</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Step 2 Pay / Request Sheet for Existing Matched Booking */}
      {paySheetBooking && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Step 2 Pay or Request for UGC Booking"
          onClick={() => setPaySheetBooking(null)}
          className="fixed inset-0 z-[95] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#FAF3E1] text-[#1B1815] border-2 border-[#1E1B18] p-5 shadow-[6px_6px_0_#1E1B18] space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-black uppercase tracking-[0.14em] text-[#23B574]">
                  Step 2 · Booking Pay &amp; Request
                </div>
                <h4 className="text-base font-extrabold text-[#1B1815] truncate mt-0.5">
                  {paySheetBooking.campaignTitle}
                </h4>
                <div className="text-xs text-[#5D564E] truncate">
                  {paySheetBooking.creatorName} ({paySheetBooking.creatorHandle})
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPaySheetBooking(null)}
                aria-label="Close payment sheet"
                className="w-9 h-9 rounded-[10px] bg-[#FFFDF7] hover:bg-[#FFD23F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[#1B1815] flex items-center justify-center cursor-pointer shrink-0 active:translate-y-[1px] transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {sheetDone ? (
              <div className="rounded-2xl bg-[#FFFDF7] border-2 border-[#1E1B18] shadow-[3px_3px_0_#1E1B18] p-5 text-center space-y-2.5">
                <CheckCircle2 className="w-8 h-8 text-[#23B574] mx-auto" />
                <div className="text-2xl font-black tabular-nums text-[#1B1815]">
                  {formatUsd(sheetDone.amountUsd)}
                </div>
                <div className="text-xs font-extrabold text-[#151916]">
                  {sheetDone.transferType === 'pay' ? 'Pledge logged — not paid yet' : 'Requested'} · {paySheetBooking.creatorName}
                </div>
                <button
                  type="button"
                  onClick={() => setPaySheetBooking(null)}
                  className="mt-1 px-4 py-2 rounded-[10px] bg-[#FFD23F] hover:bg-[#FFC61A] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[#1B1815] text-xs font-extrabold cursor-pointer active:translate-y-[1px] transition-all"
                >
                  Done
                </button>
              </div>
            ) : (
              <>
                <div className="text-center">
                  <div className="inline-flex items-center justify-center gap-1 border-b-2 border-[#1E1B18]/25 pb-1">
                    <span className="text-3xl font-black text-[#1B1815]">$</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={sheetAmount}
                      onChange={(e) => setSheetAmount(e.target.value)}
                      aria-label="Amount in USD"
                      className="w-36 bg-transparent text-center text-4xl font-black text-[#1B1815] tabular-nums focus:outline-none"
                    />
                  </div>
                  <div className="mt-2.5 flex items-center justify-center gap-2">
                    {(() => {
                      const gross =
                        paySheetBooking.pricingModel === 'firm'
                          ? paySheetBooking.firmPriceUsd
                          : paySheetBooking.estimatedValueUsd;
                      const dep = Math.max(1, Math.round(gross * 0.25 * 100) / 100);
                      return (
                        <>
                          <button
                            type="button"
                            onClick={() => setSheetAmount(String(dep))}
                            className="px-2.5 py-1 rounded-[10px] bg-[#FFFDF7] hover:bg-[#FFD23F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[11px] font-extrabold text-[#1B1815] cursor-pointer tabular-nums active:translate-y-[1px] transition-all"
                          >
                            25% Deposit ({formatUsd(dep, false)})
                          </button>
                          <button
                            type="button"
                            onClick={() => setSheetAmount(String(Math.max(1, gross)))}
                            className="px-2.5 py-1 rounded-[10px] bg-[#FFFDF7] hover:bg-[#FFD23F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[11px] font-extrabold text-[#1B1815] cursor-pointer tabular-nums active:translate-y-[1px] transition-all"
                          >
                            Full ({formatUsd(gross, false)})
                          </button>
                        </>
                      );
                    })()}
                  </div>
                </div>

                <input
                  type="text"
                  maxLength={150}
                  value={sheetMemo}
                  onChange={(e) => setSheetMemo(e.target.value)}
                  placeholder="For..."
                  className="w-full h-10 px-3.5 rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/25 text-xs font-medium text-[#1B1815] placeholder:text-[#8E867B] focus:outline-none focus:border-[#1E1B18]"
                />

                {sheetError && (
                  <div className="text-xs font-bold text-rose-800 bg-rose-100 border-2 border-rose-500 rounded-xl px-3 py-2">
                    {sheetError}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={sheetBusy !== null}
                    onClick={() => void handleDashboardBookingTransfer('request')}
                    className="h-11 rounded-[10px] bg-[#5EA2FF] hover:bg-[#428FFF] disabled:opacity-60 border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[#14171F] text-sm font-extrabold cursor-pointer active:translate-y-[1px] transition-all"
                  >
                    {sheetBusy === 'request' ? 'Requesting...' : 'Request'}
                  </button>
                  <button
                    type="button"
                    disabled={sheetBusy !== null}
                    onClick={() => void handleDashboardBookingTransfer('pay')}
                    className="h-11 rounded-[10px] bg-[#34C786] hover:bg-[#23B574] disabled:opacity-60 border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[#151916] text-sm font-extrabold cursor-pointer inline-flex items-center justify-center gap-1 active:translate-y-[1px] transition-all"
                  >
                    <ArrowUpRight className="w-4 h-4 stroke-[2.75]" />
                    <span>{sheetBusy === 'pay' ? 'Paying...' : 'Pay'}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
