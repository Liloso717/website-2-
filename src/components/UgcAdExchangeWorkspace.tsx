/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import {
  ListenerProfile,
  ProfileReview,
  TalentPortfolioItem,
  UgcAdOffer,
  UgcBooking,
} from '../types';
import {
  createUgcAdOffer,
  respondToUgcAdOffer,
  subscribeUgcAdOffers,
} from '../services/ugcAdExchange';
import { formatUsd } from '../utils/coreMetrics';

interface UgcAdExchangeWorkspaceProps {
  currentProfile: ListenerProfile | null;
  profiles: ListenerProfile[];
  portfolioItems: TalentPortfolioItem[];
  profileReviews?: ProfileReview[];
  ugcBookings?: UgcBooking[];
  isVipMember?: boolean;
  onBookingCompleted?: (booking: UgcBooking) => Promise<void> | void;
  onNavigateProfile?: () => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onShowToast?: (title: string, subtitle?: string) => void;
}

type DealFilter = 'all' | 'pending' | 'yes' | 'no';

function isPendingOffer(offer: UgcAdOffer): boolean {
  return offer.status === 'offer_sent' || offer.status === 'countered';
}

function isAcceptedOffer(offer: UgcAdOffer): boolean {
  return (
    offer.status === 'accepted' ||
    offer.status === 'draft_submitted' ||
    offer.status === 'revision_requested' ||
    offer.status === 'approved_live' ||
    offer.status === 'paid_out'
  );
}

export const UgcAdExchangeWorkspace: React.FC<UgcAdExchangeWorkspaceProps> = ({
  currentProfile,
  isVipMember = false,
  onTriggerHaptic,
  onShowToast,
}) => {
  const [offers, setOffers] = useState<UgcAdOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<DealFilter>('all');
  const [busyOfferId, setBusyOfferId] = useState<string | null>(null);

  // Simple 4-field Post UGC Deal composer
  const [composerOpen, setComposerOpen] = useState(false);
  const [brandName, setBrandName] = useState(currentProfile?.displayName || '');
  const [title, setTitle] = useState('');
  const [payUsd, setPayUsd] = useState('');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (currentProfile?.displayName && !brandName) {
      setBrandName(currentProfile.displayName);
    }
  }, [currentProfile?.displayName, brandName]);

  useEffect(() => {
    const unsub = subscribeUgcAdOffers(
      (items) => {
        setOffers(items);
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );
    const timer = window.setTimeout(() => setLoading(false), 1200);
    return () => {
      window.clearTimeout(timer);
      unsub();
    };
  }, []);

  const counts = useMemo(() => {
    let pending = 0;
    let yes = 0;
    let no = 0;
    for (const o of offers) {
      if (isPendingOffer(o)) pending += 1;
      else if (isAcceptedOffer(o)) yes += 1;
      else if (o.status === 'declined') no += 1;
    }
    return { all: offers.length, pending, yes, no };
  }, [offers]);

  const visibleOffers = useMemo(() => {
    if (filter === 'all') return offers;
    if (filter === 'pending') return offers.filter(isPendingOffer);
    if (filter === 'yes') return offers.filter(isAcceptedOffer);
    return offers.filter((o) => o.status === 'declined');
  }, [offers, filter]);

  const handleDecision = async (offer: UgcAdOffer, decision: 'accept' | 'decline') => {
    if (busyOfferId) return;
    setBusyOfferId(offer.offerId);
    try {
      await respondToUgcAdOffer({
        offerId: offer.offerId,
        action: decision,
      });
      onTriggerHaptic(decision === 'accept' ? [8, 18, 8] : 6);
      onShowToast?.(
        decision === 'accept' ? 'Deal Accepted' : 'Deal Declined',
        decision === 'accept'
          ? `You said Yes to ${offer.campaignTitle} (${formatUsd(offer.offerBidUsd)}).`
          : `You passed on ${offer.campaignTitle}.`
      );
    } catch {
      onShowToast?.('Could not update deal', 'Please try again in a moment.');
    } finally {
      setBusyOfferId(null);
    }
  };

  const handleCreateOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanBrand = brandName.trim() || currentProfile?.displayName || 'Brand Offer';
    const cleanTitle = title.trim();
    const cleanDetails = details.trim();
    const amount = Number(payUsd.replace(/[^0-9.]/g, ''));

    if (cleanTitle.length < 2) {
      setFormError('Add a deal title.');
      return;
    }
    if (!Number.isFinite(amount) || amount < 25) {
      setFormError('Enter a pay amount of at least $25.');
      return;
    }
    if (cleanDetails.length < 2) {
      setFormError('Add the offer details.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const targetDate = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
      await createUgcAdOffer({
        brandName: cleanBrand,
        brandHandle:
          currentProfile?.handle ||
          `@${cleanBrand.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) || 'brand'}`,
        brandProfileId: currentProfile?.profileId,
        creatorProfileId: currentProfile?.profileId || 'wclub-open-creator',
        creatorName: currentProfile?.displayName || 'Open Creator',
        creatorHandle: currentProfile?.handle || '@creator',
        campaignTitle: cleanTitle,
        campaignGoal: 'conversions',
        channel: 'multi',
        adFormat: 'partnership_reel',
        usageRights: 'paid_30d',
        briefSummary: cleanDetails,
        talkingPoints: [],
        offerBidUsd: amount,
        expectedViews: 25000,
        launchDate: targetDate,
        isVipBrand: isVipMember,
      });
      setTitle('');
      setPayUsd('');
      setDetails('');
      setComposerOpen(false);
      onTriggerHaptic([10, 20, 10]);
      onShowToast?.('UGC Deal Posted', `${cleanTitle} · Paying ${formatUsd(amount)}`);
    } catch {
      setFormError('Could not post this deal right now. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-label="UGC Deals"
      className="rounded-[20px] bg-[#FAF3E1] border-2 border-[#1E1B18]/25 p-4 sm:p-5 shadow-[3px_3px_0_rgba(30,27,24,0.12)] space-y-4 text-[#1B1815]"
    >
      {/* Header + Post Deal Button */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h3
            className="text-base sm:text-lg font-extrabold tracking-tight text-[#1B1815] leading-tight"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            UGC Deals
          </h3>
          <p className="text-xs text-[#5C5346] mt-0.5">
            Review the offer details and payout, then choose Yes or No.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setComposerOpen((prev) => !prev);
            setFormError(null);
            onTriggerHaptic(6);
          }}
          className={`px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] active:translate-y-[1px] transition-all ${
            composerOpen
              ? 'bg-[#FFFDF7] hover:bg-[#FAF3E1] text-[#1B1815]'
              : 'bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815]'
          }`}
        >
          {composerOpen ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          <span>{composerOpen ? 'Close' : 'Post UGC Deal'}</span>
        </button>
      </div>

      {/* Simple Post UGC Deal Form */}
      {composerOpen && (
        <form
          onSubmit={handleCreateOffer}
          className="rounded-2xl bg-[#FFFDF7] border-2 border-[#1E1B18] shadow-[3px_3px_0_#1E1B18] p-4 space-y-2.5 animate-fadeIn"
        >
          <div className="text-sm font-extrabold text-[#1B1815]">New UGC Deal</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              maxLength={60}
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="Brand or Name"
              className="w-full h-10 px-3 rounded-xl bg-white border-2 border-[#1E1B18]/20 text-sm text-[#1B1815] placeholder:text-[#7A7062] focus:outline-none focus:border-[#1E1B18]"
            />
            <input
              type="number"
              min={25}
              step={25}
              value={payUsd}
              onChange={(e) => setPayUsd(e.target.value)}
              placeholder="Paying ($ USD, e.g. 500)"
              className="w-full h-10 px-3 rounded-xl bg-white border-2 border-[#1E1B18]/20 text-sm font-bold text-[#1B1815] placeholder:text-[#7A7062] placeholder:font-normal focus:outline-none focus:border-[#1E1B18]"
            />
          </div>
          <input
            type="text"
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Deal title (e.g. 30s Reel try-on for hoodie drop)"
            className="w-full h-10 px-3 rounded-xl bg-white border-2 border-[#1E1B18]/20 text-sm text-[#1B1815] placeholder:text-[#7A7062] focus:outline-none focus:border-[#1E1B18]"
          />
          <textarea
            rows={3}
            maxLength={600}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Offer details: what needs to be filmed, posted, and when"
            className="w-full px-3 py-2.5 rounded-xl bg-white border-2 border-[#1E1B18]/20 text-sm text-[#1B1815] placeholder:text-[#7A7062] resize-none focus:outline-none focus:border-[#1E1B18]"
          />
          {formError && <p className="text-xs font-bold text-rose-700">{formError}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[42px] rounded-xl bg-[#34C786] hover:bg-[#23B574] text-[#151916] border-2 border-[#1E1B18] shadow-[2px_3px_0_#1E1B18] text-xs sm:text-sm font-extrabold cursor-pointer disabled:opacity-60 active:translate-y-[1px] transition-all"
          >
            {submitting ? 'Posting...' : 'Post UGC Deal'}
          </button>
        </form>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter UGC deals">
        {(
          [
            { id: 'all', label: `All (${counts.all})`, tone: 'bg-[#FFD23F] text-[#1B1815]' },
            { id: 'pending', label: `Open (${counts.pending})`, tone: 'bg-[#5EA2FF] text-[#14171F]' },
            { id: 'yes', label: `Yes (${counts.yes})`, tone: 'bg-[#34C786] text-[#151916]' },
            { id: 'no', label: `No (${counts.no})`, tone: 'bg-[#1E1B18] text-white' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={filter === tab.id}
            onClick={() => {
              setFilter(tab.id);
              onTriggerHaptic(4);
            }}
            className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-extrabold tabular-nums cursor-pointer transition-all ${
              filter === tab.id
                ? `${tab.tone} border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18]`
                : 'bg-[#FFFDF7] text-[#5C5346] border border-[#1E1B18]/20 hover:border-[#1E1B18] hover:text-[#1B1815]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Deal Cards: Offer Details + Paying Amount + Yes / No */}
      {loading ? (
        <div className="rounded-2xl border-2 border-[#1E1B18]/15 bg-[#FFFDF7] p-6 text-center text-sm font-semibold text-[#5C5346]">
          Loading UGC deals...
        </div>
      ) : visibleOffers.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-[#1E1B18]/20 bg-[#FFFDF7]/85 p-7 text-center space-y-3">
          <p className="text-sm font-extrabold text-[#1B1815]">
            {filter === 'all' ? 'No UGC deals yet.' : 'No deals in this view.'}
          </p>
          {filter === 'all' && (
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              className="px-4 py-2 min-h-[38px] rounded-xl bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-extrabold cursor-pointer active:translate-y-[1px] transition-all"
            >
              Post First UGC Deal
            </button>
          )}
        </div>
      ) : (
        <ul className="space-y-3">
          {visibleOffers.map((offer) => {
            const pending = isPendingOffer(offer);
            const accepted = isAcceptedOffer(offer);
            const declined = offer.status === 'declined';
            const busy = busyOfferId === offer.offerId;

            return (
              <li
                key={offer.offerId}
                className="rounded-2xl bg-[#FFFDF7] border-2 border-[#1E1B18]/20 shadow-[2px_3px_0_rgba(30,27,24,0.1)] p-4 sm:p-5 space-y-3.5"
              >
                {/* Top row: Title + Prominent Pay Amount */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#5C5346] truncate">
                      {offer.brandName} · <span className="font-mono">{offer.brandHandle}</span>
                    </div>
                    <h4 className="text-base font-extrabold text-[#1B1815] leading-snug mt-0.5">
                      {offer.campaignTitle}
                    </h4>
                  </div>

                  <div className="shrink-0 rounded-xl bg-[#FFD23F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] px-3 py-1.5 text-right">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#1B1815]/75 leading-none">
                      Paying
                    </div>
                    <div className="text-lg font-black tabular-nums text-[#1B1815] leading-tight mt-0.5">
                      {formatUsd(offer.offerBidUsd)}
                    </div>
                  </div>
                </div>

                {/* Offer Details */}
                <div className="rounded-xl bg-[#FAF3E1]/80 border border-[#1E1B18]/15 px-3.5 py-2.5 space-y-1.5">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C5346]">
                    Offer Details
                  </div>
                  <p className="text-sm text-[#1B1815] leading-relaxed whitespace-pre-line break-words">
                    {offer.briefSummary}
                  </p>
                  {offer.talkingPoints && offer.talkingPoints.length > 0 && (
                    <ul className="pt-1 space-y-1 text-xs text-[#5C5346] list-disc pl-4">
                      {offer.talkingPoints.map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Yes / No Option */}
                {pending ? (
                  <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDecision(offer, 'accept')}
                      className="min-h-[42px] rounded-xl bg-[#34C786] hover:bg-[#23B574] text-[#151916] border-2 border-[#1E1B18] shadow-[2px_3px_0_#1E1B18] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 active:translate-y-[1px] transition-all"
                    >
                      <Check className="w-4 h-4" strokeWidth={2.8} />
                      <span>{busy ? 'Saving...' : 'Yes'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDecision(offer, 'decline')}
                      className="min-h-[42px] rounded-xl bg-[#FFFDF7] hover:bg-rose-50 text-[#1B1815] border-2 border-[#1E1B18] shadow-[2px_3px_0_#1E1B18] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 active:translate-y-[1px] transition-all"
                    >
                      <X className="w-4 h-4" strokeWidth={2.8} />
                      <span>{busy ? 'Saving...' : 'No'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center pt-0.5">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold border-2 border-[#1E1B18] ${
                        accepted
                          ? 'bg-[#34C786] text-[#151916]'
                          : declined
                            ? 'bg-neutral-200 text-[#1B1815]'
                            : 'bg-[#FAF3E1] text-[#1B1815]'
                      }`}
                    >
                      {accepted ? (
                        <>
                          <Check className="w-3.5 h-3.5" strokeWidth={2.8} />
                          <span>You said Yes</span>
                        </>
                      ) : (
                        <>
                          <X className="w-3.5 h-3.5" strokeWidth={2.8} />
                          <span>You said No</span>
                        </>
                      )}
                    </span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default UgcAdExchangeWorkspace;
