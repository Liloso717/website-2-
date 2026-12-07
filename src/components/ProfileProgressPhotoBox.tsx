/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Gift,
  Ticket,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  ListenerProfile,
  ModalType,
  ProfileReview,
  TalentPortfolioItem,
  UgcBooking,
} from '../types';
import {
  buildReferralCode,
  computeProfileCoreMetrics,
} from '../utils/coreMetrics';

interface ProfileProgressPhotoBoxProps {
  profile: ListenerProfile | null;
  profileReviews: ProfileReview[];
  portfolioItems: TalentPortfolioItem[];
  ugcBookings: UgcBooking[];
  isOfficialMember: boolean;
  onClaimReferralCode?: (code: string) => Promise<boolean>;
  onNavigateModal: (modal: Exclude<ModalType, null>) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onShowToast?: (title: string, subtitle?: string) => void;
}

export const ProfileProgressPhotoBox: React.FC<ProfileProgressPhotoBoxProps> = ({
  profile,
  profileReviews,
  ugcBookings,
  isOfficialMember,
  onClaimReferralCode,
  onNavigateModal,
  onTriggerHaptic,
  onShowToast,
}) => {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [referralInput, setReferralInput] = useState('');
  const [claimingRef, setClaimingRef] = useState(false);

  const metrics = useMemo(
    () =>
      computeProfileCoreMetrics({
        profile,
        profileReviews,
        bookings: ugcBookings,
      }),
    [profile, profileReviews, ugcBookings]
  );

  const myReferralCode = useMemo(
    () => profile?.referralCode || buildReferralCode(profile?.handle, profile?.profileId),
    [profile]
  );

  const handleCopy = async (code: string, label: string) => {
    onTriggerHaptic(8);
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      onShowToast?.(`${label} Copied`, code);
      window.setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      onShowToast?.(label, code);
    }
  };

  const handleSubmitReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = referralInput.trim().toUpperCase();
    if (!cleaned || !onClaimReferralCode) return;
    if (cleaned === myReferralCode.toUpperCase()) {
      onShowToast?.('Use a Friend’s Code', 'You cannot claim your own referral code.');
      return;
    }
    setClaimingRef(true);
    try {
      const ok = await onClaimReferralCode(cleaned);
      if (ok) {
        setReferralInput('');
      }
    } finally {
      setClaimingRef(false);
    }
  };

  return (
    <section
      aria-label="Coupons, VIP Perks & Referrals"
      className="rounded-[24px] bg-white border border-[#DCE8FC] p-4 shadow-[0_12px_32px_-14px_rgba(29,78,216,0.12)] space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Gift className="w-4 h-4 text-violet-600 shrink-0" />
          <h3 className="text-xs sm:text-sm font-extrabold text-[#0F172A] truncate">
            Coupons, VIP Perks &amp; Referrals
          </h3>
        </div>
        <span className="text-[13px] font-bold text-emerald-700 tabular-nums shrink-0">
          +250 Pts/referral
        </span>
      </div>

      <div className="rounded-2xl bg-[#F8FAFF] border border-[#DCE8FC] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0F172A]">
            <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Profile Benefit · 15% Merch &amp; Event Discount</span>
          </div>
          <p className="text-[13px] text-slate-500">
            {profile
              ? 'Active! Use WCLUB15 for 15% off Merch & 15% off Event Tickets.'
              : 'Save your profile card above to unlock WCLUB15 (15% off merch & events).'}
          </p>
        </div>
        {profile ? (
          <button
            type="button"
            onClick={() => void handleCopy('WCLUB15', 'Profile Coupon')}
            className="px-3 py-1.5 min-h-[36px] rounded-xl bg-white hover:bg-blue-50 border border-[#BFDBFE] text-[#1D4ED8] text-xs font-mono font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            {copiedCode === 'WCLUB15' ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>WCLUB15</span>
          </button>
        ) : (
          <span className="text-[13px] font-bold text-slate-400">Locked</span>
        )}
      </div>

      <div className="rounded-2xl bg-[#FAF8FF] border border-violet-200/80 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0F172A]">
            <Crown className="w-4 h-4 text-amber-500 shrink-0" />
            <span>VIP Member Benefit · 25% Merch &amp; 30% Event Discounts</span>
          </div>
          <p className="text-[13px] text-slate-500">
            {isOfficialMember
              ? 'VIP Active! Use WCLUBVIP25 at merch checkout and enjoy 30% off event tickets.'
              : 'Upgrade to Creator VIP or Brand VIP Club to unlock 25% off merch & 30% off events.'}
          </p>
        </div>
        {isOfficialMember ? (
          <button
            type="button"
            onClick={() => void handleCopy('WCLUBVIP25', 'VIP Merch Coupon')}
            className="px-3 py-1.5 min-h-[36px] rounded-xl bg-white hover:bg-violet-50 border border-violet-200 text-violet-700 text-xs font-mono font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            {copiedCode === 'WCLUBVIP25' ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>WCLUBVIP25</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(8);
              onNavigateModal('member');
            }}
            className="px-3 py-1.5 min-h-[36px] rounded-xl bg-[#0F172A] hover:bg-slate-800 text-amber-300 text-xs font-extrabold cursor-pointer shrink-0 whitespace-nowrap"
          >
            Upgrade to VIP
          </button>
        )}
      </div>

      <div className="rounded-2xl bg-[#FAFBFD] border border-slate-200/80 p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0F172A]">
            <Users className="w-4 h-4 text-[#2563EB]" />
            <span>Referral Points (+250 Pts per invite)</span>
          </div>
          <span className="text-[13px] font-bold text-emerald-700 tabular-nums">
            {profile?.referralCount || 0} referrals · +{metrics.referralPoints} Pts
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white border border-[#DCE8FC] px-3 py-2">
          <div className="text-[13px] text-slate-600">
            Your Referral Code:{' '}
            <span className="font-mono font-black text-[#0F172A]">
              {myReferralCode}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void handleCopy(myReferralCode, 'Referral Code')}
            className="px-2.5 py-1 min-h-[32px] rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            {copiedCode === myReferralCode ? (
              <>
                <Check className="w-3 h-3" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>Copy Code</span>
              </>
            )}
          </button>
        </div>

        {profile && !profile.referredBy && onClaimReferralCode && (
          <form onSubmit={handleSubmitReferral} className="flex items-center gap-2">
            <input
              type="text"
              value={referralInput}
              onChange={(e) => setReferralInput(e.target.value)}
              placeholder="Enter friend’s code (e.g. WCB-BIGGS)"
              maxLength={24}
              className="flex-1 px-3 py-2 rounded-xl bg-white border border-slate-200 focus:border-[#2563EB] focus:outline-none text-xs font-mono text-[#0F172A]"
            />
            <button
              type="submit"
              disabled={claimingRef || referralInput.trim().length < 3}
              className="px-3.5 py-2 min-h-[38px] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              {claimingRef ? 'Claiming...' : 'Claim +250 Pts'}
            </button>
          </form>
        )}
        {profile?.referredBy && (
          <div className="text-[13px] text-emerald-700 font-semibold">
            Referred by {profile.referredBy} (+250 Points credited).
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(6);
              onNavigateModal('tour');
            }}
            className="px-3 py-1.5 min-h-[36px] rounded-xl bg-[#F4F8FF] hover:bg-[#E4EEFF] border border-[#DCE8FC] text-[#1D4ED8] text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Ticket className="w-3.5 h-3.5" />
            <span>Event Ticket Discounts</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(6);
              onNavigateModal('shop');
            }}
            className="px-3 py-1.5 min-h-[36px] rounded-xl bg-[#F4F8FF] hover:bg-[#E4EEFF] border border-[#DCE8FC] text-[#1D4ED8] text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Gift className="w-3.5 h-3.5" />
            <span>Use Coupon in Merch</span>
          </button>
        </div>
      </div>
    </section>
  );
};
