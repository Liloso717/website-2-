/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  DollarSign,
  Percent,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  ListenerProfile,
  UgcBooking,
  UgcBookingRole,
  UgcPricingModel,
} from '../types';
import { computeUgcBookingFees, formatUsd } from '../utils/coreMetrics';
import { createUgcBooking, updateUgcBookingStatus } from '../services/ugcMarketplace';

export interface BookingCreatorTarget {
  profileId: string;
  displayName: string;
  handle: string;
  city: string;
  primaryTalent: string;
}

interface UgcBookingModalProps {
  creator: BookingCreatorTarget;
  currentProfile: ListenerProfile | null;
  isVipMember: boolean;
  onClose: () => void;
  onBookingCreated: (booking: UgcBooking) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onShowToast?: (title: string, subtitle?: string) => void;
}

export const UgcBookingModal: React.FC<UgcBookingModalProps> = ({
  creator,
  currentProfile,
  isVipMember,
  onClose,
  onBookingCreated,
  onTriggerHaptic,
  onShowToast,
}) => {
  const [bookingRole, setBookingRole] = useState<UgcBookingRole>('brand_to_creator');
  const [ownerName, setOwnerName] = useState(currentProfile?.displayName || '');
  const [ownerHandle, setOwnerHandle] = useState(
    currentProfile?.handle || '@brandpartner'
  );
  const [campaignTitle, setCampaignTitle] = useState('');
  const [campaignDetails, setCampaignDetails] = useState('');
  const [deliverables, setDeliverables] = useState('2 Reels + 1 Story Tag + Raw UGC Cuts');
  const [eventDate, setEventDate] = useState(() => {
    const d = new Date(Date.now() + 7 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [extraParticipants, setExtraParticipants] = useState('');
  const [pricingModel, setPricingModel] = useState<UgcPricingModel>('firm');
  const [firmPriceUsd, setFirmPriceUsd] = useState('450');
  const [splitPercentage, setSplitPercentage] = useState('25');
  const [estimatedValueUsd, setEstimatedValueUsd] = useState('2000');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const feeSummary = useMemo(
    () =>
      computeUgcBookingFees({
        pricingModel,
        firmPriceUsd: Number(firmPriceUsd) || 0,
        splitPercentage: Number(splitPercentage) || 25,
        estimatedCampaignValueUsd: Number(estimatedValueUsd) || 0,
        isVipBrand: isVipMember,
      }),
    [pricingModel, firmPriceUsd, splitPercentage, estimatedValueUsd, isVipMember]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!ownerName.trim() || !campaignTitle.trim() || !campaignDetails.trim()) {
      setErrorMsg('Please enter your Brand/Creator name, campaign title, and details.');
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
        campaignDetails: campaignDetails.trim(),
        deliverables: deliverables.trim(),
        eventDate,
        pricingModel,
        firmPriceUsd: Number(firmPriceUsd) || 0,
        splitPercentage: Number(splitPercentage) || 0,
        estimatedValueUsd: Number(estimatedValueUsd) || 0,
        isVipBrand: isVipMember,
      });
      onTriggerHaptic([10, 20, 14]);
      onShowToast?.(
        'Platform Booking Created',
        `${created.campaignTitle} added to your Event Planner & Project Dashboard.`
      );
      onBookingCreated(created);
    } catch {
      setErrorMsg('Could not create booking right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Book ${creator.displayName}`}
      onClick={onClose}
      className="fixed inset-0 z-[90] bg-slate-950/75 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl my-auto rounded-[26px] bg-white text-[#0F172A] border border-slate-200 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 bg-[#F8FAFF] border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#2563EB]">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Platform-Mediated Booking · Scam-Protected Escrow</span>
            </div>
            <h3
              className="text-base sm:text-lg font-extrabold text-[#0F172A] truncate mt-0.5"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              Book {creator.displayName} ({creator.handle})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking form"
            className="w-8 h-8 rounded-full bg-white hover:bg-slate-100 border border-slate-200 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-5 max-h-[80dvh] overflow-y-auto space-y-4"
        >
          {/* Booking Role: Brand -> Creator OR Creator -> Creator */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              Booking Track
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  {
                    id: 'brand_to_creator',
                    title: 'Brand Books Creator',
                    sub: 'Official UGC campaign or promo',
                  },
                  {
                    id: 'creator_to_creator',
                    title: 'Creator Books Creator',
                    sub: 'Collab split or feature hire',
                  },
                ] as const
              ).map((opt) => {
                const active = bookingRole === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onTriggerHaptic(5);
                      setBookingRole(opt.id);
                    }}
                    className={`rounded-xl border p-3 text-left cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#EFF6FF] border-[#2563EB] text-[#0F172A]'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-extrabold">{opt.title}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{opt.sub}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                {bookingRole === 'brand_to_creator' ? 'Brand / Club Owner Name *' : 'Your Creator Name *'}
              </label>
              <input
                required
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder={bookingRole === 'brand_to_creator' ? 'e.g. Biggs Studio Brand' : 'Your name'}
                className="w-full h-10 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 focus:border-[#2563EB] focus:bg-white focus:outline-none text-xs font-medium"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Owner @handle *
              </label>
              <input
                required
                type="text"
                value={ownerHandle}
                onChange={(e) => setOwnerHandle(e.target.value)}
                placeholder="@yourbrand"
                className="w-full h-10 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 focus:border-[#2563EB] focus:bg-white focus:outline-none text-xs font-mono font-semibold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Campaign / Project Title *
              </label>
              <input
                required
                type="text"
                maxLength={100}
                value={campaignTitle}
                onChange={(e) => setCampaignTitle(e.target.value)}
                placeholder="e.g. Summer Drop UGC Reels"
                className="w-full h-10 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 focus:border-[#2563EB] focus:bg-white focus:outline-none text-xs font-medium"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Target Shoot / Launch Date *
              </label>
              <input
                required
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 focus:border-[#2563EB] focus:bg-white focus:outline-none text-xs font-medium"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Campaign Details &amp; Brief *
            </label>
            <textarea
              required
              rows={2}
              maxLength={600}
              value={campaignDetails}
              onChange={(e) => setCampaignDetails(e.target.value)}
              placeholder="Outline goals, shoot location/remote delivery, usage rights, and creative direction..."
              className="w-full p-3 rounded-xl bg-[#F8FAFF] border border-slate-200 focus:border-[#2563EB] focus:bg-white focus:outline-none text-xs font-medium resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Deliverables
              </label>
              <input
                type="text"
                maxLength={240}
                value={deliverables}
                onChange={(e) => setDeliverables(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 focus:border-[#2563EB] focus:bg-white focus:outline-none text-xs font-medium"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Additional Participants (@handles)
              </label>
              <input
                type="text"
                value={extraParticipants}
                onChange={(e) => setExtraParticipants(e.target.value)}
                placeholder="@stylist, @videographer"
                className="w-full h-10 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 focus:border-[#2563EB] focus:bg-white focus:outline-none text-xs font-mono"
              />
            </div>
          </div>

          {/* Negotiation Options: Firm Price OR Percentage Splits */}
          <div className="rounded-2xl bg-[#F8FAFF] border border-[#DCE8FC] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#0F172A]">
                Negotiation Structure
              </span>
              <div className="inline-flex items-center p-1 rounded-xl bg-white border border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(4);
                    setPricingModel('firm');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                    pricingModel === 'firm'
                      ? 'bg-[#0F172A] text-white'
                      : 'text-slate-600 hover:text-slate-900'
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
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                    pricingModel === 'percentage_split'
                      ? 'bg-[#0F172A] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Percent className="w-3 h-3" />
                  <span>Percentage Split</span>
                </button>
              </div>
            </div>

            {pricingModel === 'firm' ? (
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Firm Booking Price (USD)
                </label>
                <input
                  type="number"
                  min={25}
                  max={500000}
                  step="1"
                  value={firmPriceUsd}
                  onChange={(e) => setFirmPriceUsd(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm font-extrabold tabular-nums text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Creator Revenue Split (%)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={95}
                    value={splitPercentage}
                    onChange={(e) => setSplitPercentage(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm font-extrabold tabular-nums text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Projected Campaign Revenue (USD)
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={1000000}
                    step="10"
                    value={estimatedValueUsd}
                    onChange={(e) => setEstimatedValueUsd(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm font-extrabold tabular-nums text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>
            )}

            {/* Itemized Platform Service Fee + Agency Fee Breakdown */}
            <div className="rounded-xl bg-white border border-slate-200/90 p-3 space-y-1.5 text-xs tabular-nums">
              <div className="flex items-center justify-between text-slate-600">
                <span>
                  {pricingModel === 'firm'
                    ? 'Booking Gross Value'
                    : `Projected Creator Share (${splitPercentage}%)`}
                </span>
                <span className="font-bold text-[#0F172A]">
                  {formatUsd(feeSummary.grossValueUsd)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>
                  Platform Service Fee ({Math.round(feeSummary.platformServiceFeeRate * 100)}%
                  {isVipMember ? ' VIP Rate' : ''})
                </span>
                <span className="font-bold text-amber-700">
                  -{formatUsd(feeSummary.platformServiceFeeUsd)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>
                  W Club Agency Fee ({(feeSummary.agencyFeeRate * 100).toFixed(1)}%
                  {isVipMember ? ' VIP Rate' : ''})
                </span>
                <span className="font-bold text-amber-700">
                  -{formatUsd(feeSummary.agencyFeeUsd)}
                </span>
              </div>
              <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between font-extrabold text-[#0F172A]">
                <span>Estimated Creator Net Payout</span>
                <span className="text-emerald-700">{formatUsd(feeSummary.creatorNetUsd)}</span>
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{submitting ? 'Creating Booking...' : 'Confirm Booking & Open Event Planner'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface UgcProjectDashboardProps {
  bookings: UgcBooking[];
  onBookingCompleted?: (booking: UgcBooking) => Promise<void> | void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onShowToast?: (title: string, subtitle?: string) => void;
}

export const UgcProjectDashboard: React.FC<UgcProjectDashboardProps> = ({
  bookings,
  onBookingCompleted,
  onTriggerHaptic,
  onShowToast,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'in_the_works' | 'completed'>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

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
          <div className="text-[11px] font-bold text-slate-500">Total Bookings</div>
          <div className="text-xl font-black text-[#0F172A] tabular-nums mt-0.5">
            {bookings.length}{' '}
            <span className="text-xs font-bold text-emerald-700">
              ({totals.completedCount} W&apos;s)
            </span>
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-3.5">
          <div className="text-[11px] font-bold text-slate-500">Marketplace Volume</div>
          <div className="text-xl font-black text-[#0F172A] tabular-nums mt-0.5">
            {formatUsd(totals.gross, false)}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-3.5">
          <div className="text-[11px] font-bold text-slate-500">Platform Service Fees</div>
          <div className="text-xl font-black text-[#2563EB] tabular-nums mt-0.5">
            {formatUsd(totals.platformFees)}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-3.5">
          <div className="text-[11px] font-bold text-slate-500">Agency Fees Collected</div>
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
            Track owner/brand, participants, deliverables, fees, and completion status.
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
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap ${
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
            Click &ldquo;Book Creator&rdquo; on any creator in the Creators tab to create a
            scam-protected booking with firm pricing or percentage splits.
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
                    <div className="flex items-center gap-2 text-[11px] font-bold">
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
                    </div>
                    <h4 className="text-sm sm:text-base font-extrabold text-[#0F172A] mt-0.5">
                      {b.campaignTitle}
                    </h4>
                  </div>

                  <button
                    type="button"
                    disabled={updatingId === b.bookingId}
                    onClick={() => void handleToggleStatus(b)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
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

                {/* Project Dashboard Key Fields */}
                <div className="grid grid-cols-2 gap-2 text-xs bg-[#F8FAFF] border border-[#DCE8FC] rounded-xl p-3">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Owner / Brand
                    </div>
                    <div className="font-bold text-[#0F172A] truncate">{b.ownerName}</div>
                    <div className="text-[11px] font-mono text-[#2563EB] truncate">
                      {b.ownerHandle}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Lead Creator
                    </div>
                    <div className="font-bold text-[#0F172A] truncate">{b.creatorName}</div>
                    <div className="text-[11px] font-mono text-[#2563EB] truncate">
                      {b.creatorHandle}
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{b.campaignDetails}</p>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-600">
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
                  <div className="text-[11px] text-slate-500">
                    <span className="font-bold text-slate-700">Deliverables:</span> {b.deliverables}
                  </div>
                )}

                {/* Deal Terms & Fee Ledger */}
                <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
                  <span className="font-extrabold text-[#0F172A] inline-flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    {b.pricingModel === 'firm'
                      ? `Firm: ${formatUsd(b.firmPriceUsd)}`
                      : `${b.splitPercentage}% Split (Est. ${formatUsd(b.estimatedValueUsd)})`}
                  </span>
                  <span className="text-slate-500 font-semibold">
                    Platform {formatUsd(b.platformFeeUsd)} · Agency {formatUsd(b.agencyFeeUsd)} ·
                    Net{' '}
                    <strong className="text-emerald-700">{formatUsd(b.creatorNetUsd)}</strong>
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
