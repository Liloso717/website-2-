/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Building2,
  CheckCircle2,
  Crown,
  Film,
  Lock,
  LogOut,
  Play,
  ShieldCheck,
  Sparkles,
  Tag,
  UserCheck,
  Video,
} from 'lucide-react';
import { User as FirebaseUser } from 'firebase/auth';
import { MemberEnrollment, VipAccountType, VipBillingCycle } from '../types';
import { cashAppLink } from '../config/advertise';
import {
  clearLocalMemberProfile,
  enrollOfficialMember,
  loadLocalPendingMember,
} from '../services/community';
import { formatUsd } from '../utils/coreMetrics';
import { revealAtticCodeForVip } from '../services/atticCode';
import { CrumpleReceipt, CrumpleReceiptData } from './CrumpleReceipt';

export interface MemberHubModalProps {
  memberProfile: MemberEnrollment | null;
  firebaseUser: FirebaseUser | null;
  freeProfileHandle?: string;
  onMemberEnrolled: (member: MemberEnrollment) => void;
  onMemberSignOut: () => void;
  onSignInWithGoogle: () => Promise<void>;
  onOpenFreeProfile: () => void;
  onOpenVisuals: () => void;
}


/** Mike's YouTube channel — the members-only videos live there. */
const YOUTUBE_CHANNEL_URL = 'https://www.youtube.com/@Thewclubbiggs';

const VIP_PLANS: Record<
  VipAccountType,
  {
    tierName: 'Creator VIP' | 'Brand VIP Club';
    headline: string;
    subtitle: string;
    monthlyUsd: number;
    yearlyUsd: number;
    benefits: string[];
    taskReward: string;
  }
> = {
  creator: {
    tierName: 'Creator VIP',
    headline: 'Creators VIP Membership',
    subtitle: 'Collab, sell, and get booked under the W Club umbrella.',
    monthlyUsd: 19,
    yearlyUsd: 168, // $14/mo — saves $60/yr (26%)
    benefits: [
      'Collab, sell & get booked under the W Club umbrella',
      'Task Reward: 25% off all Merch (code WCLUBVIP25)',
      '30% off Event Tickets + priority backstage RSVP',
      '$0 Platform Fee on UGC bookings (5% Agency Fee only)',
      'Full Courses, Uncut 4K Music Videos & Exclusive IRL Vault',
    ],
    taskReward: 'Task Unlocked: Become VIP → 25% Merch Discount + 30% Event Discount',
  },
  brand: {
    tierName: 'Brand VIP Club',
    headline: 'Brands & Clubs VIP Membership',
    subtitle: 'Cheaper ad promo, collab discounts, and agency-fee-only pricing.',
    monthlyUsd: 79,
    yearlyUsd: 696, // $58/mo — saves $252/yr (27%)
    benefits: [
      'Cheaper Radio & Main-Page Ad Promo slots',
      'Preferred discounts on Creator UGC collabs & shoots',
      '$0 Platform & Booking Fees (5% W Club Agency Fee only)',
      'Dedicated Event Planner & multi-creator Project Dashboard',
      'Full VIP Vault access + VIP event tickets (30% off)',
    ],
    taskReward: 'VIP Club Perk: Reduced Ad Promo + Agency Fee Only + 25% Merch Off',
  },
};

const MEMBER_COURSES = [
  {
    id: 'course-indie-blueprint',
    title: 'Independent Artist Rollout Blueprint',
    lessons: '6 Modules · 1h 45m',
    summary: 'How to package singles, 3D web hubs, YT Shorts promo hooks & fan retention without a label.',
    tag: 'Course 01',
    url: 'https://www.youtube.com/@Thewclubbiggs',
  },
  {
    id: 'course-vocal-presence',
    title: 'Studio Recording, Cadence & Hooks',
    lessons: '5 Modules · 1h 20m',
    summary: 'Punch-in workflow, melodic rap layering, ad-lib spacing, and mixing reference tracks fast.',
    tag: 'Course 02',
    url: 'https://www.youtube.com/@Thewclubbiggs',
  },
  {
    id: 'course-brand-booking',
    title: 'Securing Paid Brand Collabs & Bookings',
    lessons: '4 Modules · 55m',
    summary: 'Pricing consultations, endorsements, commercial spots, paid promo posts & live appearances.',
    tag: 'Course 03',
    url: 'https://www.youtube.com/@Thewclubbiggs',
  },
];

const MEMBER_MUSIC_VIDEOS = [
  {
    id: 'mv-vault-1',
    title: 'Just Heat — Uncut Official Visual',
    meta: '4K Director Cut · Nashville Night Shoot',
    url: 'https://www.youtube.com/@Thewclubbiggs',
  },
  {
    id: 'mv-vault-2',
    title: 'Biggs Studio Performance Session (Full Cut)',
    meta: 'Live One-Take · Unreleased Camera Angle',
    url: 'https://www.youtube.com/@Thewclubbiggs',
  },
  {
    id: 'mv-vault-3',
    title: 'Backstage to Main Stage — Visual Reel',
    meta: 'Members Early Access Premiere',
    url: 'https://www.youtube.com/@Thewclubbiggs',
  },
];

const MEMBER_EXCLUSIVE_IRL = [
  {
    id: 'irl-1',
    title: 'Behind the Scenes · Late Night Studio Lock-In Vlog',
    meta: '24 min · Raw Unedited Studio Footage',
    url: 'https://www.youtube.com/@Thewclubbiggs',
  },
  {
    id: 'irl-2',
    title: 'Behind the Scenes · Health & Fitness Training Day + Recovery',
    meta: '18 min · Full Workout, Nutrition & Mindset',
    url: 'https://www.youtube.com/@Thewclubbiggs',
  },
  {
    id: 'irl-3',
    title: 'Behind the Scenes · Nashville Pop-Up & Meet the Crew',
    meta: '15 min · Members-Only Behind the Scenes',
    url: 'https://www.youtube.com/@Thewclubbiggs',
  },
];

export function MemberHubModal({
  memberProfile,
  firebaseUser,
  freeProfileHandle,
  onMemberEnrolled,
  onMemberSignOut,
  onSignInWithGoogle,
  onOpenFreeProfile,
  onOpenVisuals,
}: MemberHubModalProps) {
  const [activeVaultTab, setActiveVaultTab] = useState<'courses' | 'music_videos' | 'irl_vids'>('courses');
  const [accountType, setAccountType] = useState<VipAccountType>('creator');
  const [billingCycle, setBillingCycle] = useState<VipBillingCycle>('yearly');
  const [fullName, setFullName] = useState(firebaseUser?.displayName || '');
  const [email, setEmail] = useState(firebaseUser?.email || '');
  const [handle, setHandle] = useState(freeProfileHandle ? `@${freeProfileHandle}` : '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [memberReceipt, setMemberReceipt] = useState<CrumpleReceiptData | null>(null);
  const [pendingMember, setPendingMember] = useState<MemberEnrollment | null>(() =>
    loadLocalPendingMember()
  );

  const isMember = Boolean(memberProfile && memberProfile.status === 'active');

  const selectedPlan = VIP_PLANS[accountType];
  const billingSummary = useMemo(() => {
    const annualAtMonthly = selectedPlan.monthlyUsd * 12;
    const annualSavingsUsd = Math.max(0, annualAtMonthly - selectedPlan.yearlyUsd);
    const annualSavingsPct = Math.round((annualSavingsUsd / annualAtMonthly) * 100);
    const effectiveMonthly =
      billingCycle === 'yearly'
        ? Math.round((selectedPlan.yearlyUsd / 12) * 100) / 100
        : selectedPlan.monthlyUsd;
    const billedTodayUsd =
      billingCycle === 'yearly' ? selectedPlan.yearlyUsd : selectedPlan.monthlyUsd;
    return {
      annualSavingsUsd,
      annualSavingsPct,
      effectiveMonthly,
      billedTodayUsd,
    };
  }, [selectedPlan, billingCycle]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!fullName.trim() || !email.trim() || !email.includes('@')) {
      setErrorMsg('Please enter your name and a valid email address to request VIP membership.');
      return;
    }
    setSubmitting(true);
    try {
      const enrolled = await enrollOfficialMember({
        fullName: fullName.trim(),
        email: email.trim(),
        handle: handle.trim() || fullName.trim().toLowerCase().replace(/[^a-z0-9]+/g, ''),
        tier: selectedPlan.tierName,
        accountType,
        billingCycle,
        priceUsd: billingSummary.billedTodayUsd,
        uid: firebaseUser?.uid,
      });
      setPendingMember(enrolled);
      onMemberEnrolled(enrolled);
      setMemberReceipt({
        receiptNumber: `VIP-${Date.now().toString().slice(-6)}`,
        category: 'W CLUB VIP MEMBERSHIP',
        title: `${selectedPlan.tierName} (${billingCycle === 'yearly' ? 'Annual' : 'Monthly'})`,
        customerName: enrolled.fullName,
        customerEmail: enrolled.email,
        dateLabel: new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        statusLabel: 'VIP REQUEST PENDING — not active until payment is confirmed',
        items: [
          {
            label: selectedPlan.tierName,
            detail:
              billingCycle === 'yearly'
                ? `Billed annually · Saved ${formatUsd(billingSummary.annualSavingsUsd, false)}/yr`
                : 'Billed monthly · Cancel anytime',
            amount: formatUsd(billingSummary.billedTodayUsd),
          },
          {
            label: 'VIP Perks',
            detail: 'Unlock after payment is confirmed + approved',
            amount: 'PENDING',
          },
        ],
        totalLabel: billingCycle === 'yearly' ? 'Annual Total' : 'Monthly Total',
        totalAmount: formatUsd(billingSummary.billedTodayUsd),
        notes: 'Pay on Cash App ($thewclubbiggsllc) — VIP unlocks once Biggs confirms payment. This receipt alone does not activate VIP.',
      });
    } catch {
      setErrorMsg('Could not send your VIP request right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* YouTube members-only — the man cave lounge opens this modal */}
      <div className="rounded-[24px] bg-[#111318] text-white border border-white/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[13px] font-extrabold uppercase tracking-[0.14em] text-red-400">
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>YouTube Members Only</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed max-w-md">
            Members-only videos, early premieres and behind-the-scenes live on Biggs's YouTube
            channel. Join there to watch them.
          </p>
        </div>
        <a
          href={YOUTUBE_CHANNEL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 min-h-[48px] px-5 rounded-2xl bg-[#FF0033] hover:bg-[#E6002E] text-white text-sm font-black inline-flex items-center justify-center gap-2 no-underline"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>Watch Members-Only on YouTube</span>
        </a>
      </div>

      {/* Secret attic code — active VIP members only; pending/non-VIP see the locked card */}
      <div className="rounded-[24px] bg-[#160b0b] text-white border border-amber-300/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[13px] font-extrabold uppercase tracking-[0.14em] text-amber-300">
            <Lock className="w-3.5 h-3.5" />
            <span>Secret Attic · VIP Flip Couch</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed max-w-md">
            {isMember
              ? 'Your code opens the secret panel in Biggs\'s closet and flips the rooftop VIP couch down into the attic passage. Keep it in the club.'
              : 'VIP members get the secret code for the attic panel and the rooftop flip couch. Join VIP below and get activated to unlock it.'}
          </p>
        </div>
        {isMember ? (
          <div className="shrink-0 text-center">
            <div className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-amber-200/70">Attic code</div>
            <div className="mt-1 px-5 py-2.5 rounded-2xl bg-amber-300 text-[#160b0b] text-2xl font-black tracking-[0.35em]">{revealAtticCodeForVip()}</div>
          </div>
        ) : (
          <div className="shrink-0 px-5 py-3 rounded-2xl bg-white/10 border border-white/15 text-sm font-black tracking-[0.35em] text-white/50">••••</div>
        )}
      </div>

      {/* Polished VIP Header & Clear Monthly <-> Yearly Toggle */}
      <div className="rounded-[24px] bg-[#0F172A] text-white border border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <div className="inline-flex items-center gap-1.5 text-[13px] font-extrabold uppercase tracking-[0.14em] text-amber-300">
              <Crown className="w-3.5 h-3.5" />
              <span>W Club VIP Membership</span>
            </div>
            <h3
              className="text-xl sm:text-2xl font-black tracking-tight leading-tight"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              Upgrade Your Account Under the W Club Umbrella
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Choose Creator VIP to collab, sell &amp; get booked with merch discounts — or Brand VIP
              Club for cheaper ad promo &amp; agency-fee-only pricing.
            </p>
          </div>

          {/* Monthly <-> Yearly Billing Switch with Clear Annual Savings */}
          <div className="flex flex-col items-start sm:items-end gap-1.5 shrink-0">
            <div
              role="group"
              aria-label="Billing cycle"
              className="inline-flex items-center p-1 rounded-xl bg-white/10 border border-white/15"
            >
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                  billingCycle === 'monthly'
                    ? 'bg-white text-[#0F172A]'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('yearly')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                  billingCycle === 'yearly'
                    ? 'bg-amber-400 text-[#0F172A]'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                <span>Yearly</span>
                <span className="text-[12px] font-black">Save up to 27%</span>
              </button>
            </div>
            <span className="text-[13px] font-semibold text-emerald-300 tabular-nums">
              {billingCycle === 'yearly'
                ? `Saving ${formatUsd(billingSummary.annualSavingsUsd, false)}/yr (${billingSummary.annualSavingsPct}% off monthly rate)`
                : `Switch to Yearly to save ${formatUsd(billingSummary.annualSavingsUsd, false)}/yr`}
            </span>
          </div>
        </div>

        {/* Side-by-Side Creator VIP vs Brand VIP Club Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          {(['creator', 'brand'] as const).map((typeKey) => {
            const plan = VIP_PLANS[typeKey];
            const isSelected = accountType === typeKey;
            const annualSave = plan.monthlyUsd * 12 - plan.yearlyUsd;
            const monthlyDisplay =
              billingCycle === 'yearly' ? Math.round(plan.yearlyUsd / 12) : plan.monthlyUsd;

            return (
              <button
                key={typeKey}
                type="button"
                onClick={() => setAccountType(typeKey)}
                className={`rounded-2xl p-4 text-left border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'bg-white text-[#0F172A] border-amber-400 shadow-lg'
                    : 'bg-white/[0.06] text-white border-white/15 hover:bg-white/[0.1]'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 text-[13px] font-extrabold uppercase tracking-wider ${
                        isSelected ? 'text-[#2563EB]' : 'text-amber-300'
                      }`}
                    >
                      {typeKey === 'creator' ? (
                        <Sparkles className="w-3.5 h-3.5" />
                      ) : (
                        <Building2 className="w-3.5 h-3.5" />
                      )}
                      <span>{plan.tierName}</span>
                    </span>
                    <span
                      className={`text-[13px] font-extrabold ${
                        isSelected ? 'text-emerald-700' : 'text-emerald-300'
                      }`}
                    >
                      {billingCycle === 'yearly' ? `Save $${annualSave}/yr` : 'Flexible Monthly'}
                    </span>
                  </div>

                  <div>
                    <div className="flex items-baseline gap-1.5 tabular-nums">
                      <span
                        className="text-3xl font-black leading-none"
                        style={{ fontFamily: 'var(--font-heading)' }}
                      >
                        ${monthlyDisplay}
                      </span>
                      <span
                        className={`text-xs font-bold ${
                          isSelected ? 'text-slate-500' : 'text-slate-300'
                        }`}
                      >
                        /mo {billingCycle === 'yearly' ? `(billed $${plan.yearlyUsd}/yr)` : ''}
                      </span>
                    </div>
                    <p
                      className={`text-xs mt-1 ${
                        isSelected ? 'text-slate-600' : 'text-slate-300'
                      }`}
                    >
                      {plan.subtitle}
                    </p>
                  </div>

                  <ul className="space-y-1.5 text-xs">
                    {plan.benefits.map((b) => (
                      <li key={b} className="flex items-start gap-2">
                        <CheckCircle2
                          className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                            isSelected ? 'text-emerald-600' : 'text-amber-300'
                          }`}
                        />
                        <span className={isSelected ? 'text-slate-700 font-medium' : 'text-slate-200'}>
                          {b}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div
                  className={`pt-2.5 border-t text-[13px] font-bold flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'border-slate-200 text-[#1D4ED8]'
                      : 'border-white/10 text-amber-200'
                  }`}
                >
                  <span className="inline-flex items-center gap-1 truncate">
                    <Tag className="w-3 h-3 shrink-0" />
                    <span className="truncate">{plan.taskReward}</span>
                  </span>
                  <span className="shrink-0">{isSelected ? 'Selected ✓' : 'Select'}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Membership Status Bar OR Free Profile Quick Jump */}
        <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          {isMember && memberProfile ? (
            <>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-white">
                  Active VIP: {memberProfile.fullName} (@{memberProfile.handle}) · {memberProfile.tier}
                </div>
                <div className="text-[13px] text-emerald-300 font-semibold">
                  Merch Coupon WCLUBVIP25 (25% off) &amp; Event Tickets (30% off) automatically active.
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  clearLocalMemberProfile();
                  onMemberSignOut();
                }}
                className="h-8 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out VIP</span>
              </button>
            </>
          ) : (
            <>
              <span className="text-xs text-slate-300">
                Already have a Free Profile? You get 15% off events &amp; merch (`WCLUB15`). Upgrade
                below for VIP rates.
              </span>
              <button
                type="button"
                onClick={onOpenFreeProfile}
                className="h-8 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                {freeProfileHandle ? `Free Profile (@${freeProfileHandle})` : 'Create Free Profile'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Interactive 3D Crumple Receipt after activating VIP */}
      {memberReceipt && (
        <CrumpleReceipt
          receipt={memberReceipt}
          actionLabel="Dismiss Receipt"
          onAction={() => setMemberReceipt(null)}
        />
      )}

      {!isMember && pendingMember && (
        <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 space-y-2.5">
          <div className="text-sm font-black text-amber-900">
            VIP request pending — not active yet
          </div>
          <p className="text-xs text-amber-900/80 leading-relaxed">
            {pendingMember.tier} for @{pendingMember.handle} is logged. Pay{' '}
            {pendingMember.priceUsd ? `$${pendingMember.priceUsd.toLocaleString()}` : 'your plan amount'} on
            Cash App ($thewclubbiggsllc); VIP perks unlock only after Biggs confirms payment and activates you.
          </p>
          {pendingMember.priceUsd ? (
            <a
              href={cashAppLink(pendingMember.priceUsd)}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[48px] rounded-2xl bg-[#00D632] hover:bg-[#00BE2C] text-[#052E16] text-sm font-black inline-flex items-center justify-center no-underline"
            >
              {`Pay on Cash App · $${pendingMember.priceUsd.toLocaleString()}`}
            </a>
          ) : null}
        </div>
      )}

      {/* Enrollment Form (when not yet an Official VIP Member) */}
      {!isMember && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3.5 shadow-sm"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="text-[16px] font-black text-[#111318]">
                Request {selectedPlan.tierName} — {formatUsd(billingSummary.billedTodayUsd)}/
                {billingCycle === 'yearly' ? 'yr' : 'mo'}
              </h4>
              <p className="text-[12px] text-slate-500">
                {billingCycle === 'yearly'
                  ? `Annual plan saves ${formatUsd(billingSummary.annualSavingsUsd, false)} (${billingSummary.annualSavingsPct}% off).`
                  : 'Monthly flexible billing. Switch to Yearly anytime to save up to 27%.'}
              </p>
              <p className="text-[12px] font-semibold text-amber-700">
                Request only — VIP activates after Cash App payment is confirmed, not on submit.
              </p>
            </div>
            {!firebaseUser && (
              <button
                type="button"
                onClick={() => void onSignInWithGoogle()}
                className="h-9 px-3.5 rounded-xl bg-[#F5F5F7] hover:bg-black/10 border border-black/10 text-[12px] font-bold text-[#111318] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <UserCheck className="w-3.5 h-3.5 text-[#0071E3]" />
                <span>Autofill with Google</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[13px] font-bold text-slate-600 mb-1">
                {accountType === 'brand' ? 'Brand / Contact Name' : 'Full Name'}
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={accountType === 'brand' ? 'Brand or Manager Name' : 'Your name'}
                className="w-full h-10 px-3 rounded-xl bg-[#F8F9FB] border border-slate-200 text-[13px] font-medium text-[#111318] focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-bold text-slate-600 mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-10 px-3 rounded-xl bg-[#F8F9FB] border border-slate-200 text-[13px] font-medium text-[#111318] focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-bold text-slate-600 mb-1">
                Member @handle
              </label>
              <input
                type="text"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="@yourhandle"
                className="w-full h-10 px-3 rounded-xl bg-[#F8F9FB] border border-slate-200 text-[13px] font-mono font-medium text-[#111318] focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="text-[12px] font-semibold text-[#D70015] bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 rounded-xl bg-[#0F172A] hover:bg-black disabled:opacity-60 text-white text-[13px] font-extrabold tracking-tight inline-flex items-center justify-center gap-2 cursor-pointer border-0 transition-colors tabular-nums"
          >
            <ShieldCheck className="w-4 h-4 text-amber-300" />
            <span>
              {submitting
                ? 'Sending VIP Request...'
                : `Request ${selectedPlan.tierName} · ${formatUsd(billingSummary.billedTodayUsd)}/${
                    billingCycle === 'yearly' ? 'yr' : 'mo'
                  }`}
            </span>
          </button>
        </form>
      )}

      {/* Member Vault Preview / Unlocked Area */}
      <div className="rounded-2xl bg-[#F8F9FB] border border-black/[0.08] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'courses', label: 'Courses', icon: BookOpen },
                { id: 'music_videos', label: 'Music Videos', icon: Film },
                { id: 'irl_vids', label: 'Exclusive IRL Vids', icon: Video },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeVaultTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveVaultTab(tab.id)}
                  className={`h-8 px-3 rounded-lg text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                    active
                      ? 'bg-[#111318] text-white border-[#111318]'
                      : 'bg-white text-black/70 border-black/10 hover:text-black'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={onOpenVisuals}
            className="text-[13px] font-bold text-[#0071E3] hover:underline bg-transparent border-0 cursor-pointer"
          >
            Open Photo &amp; Visuals →
          </button>
        </div>

        {/* Courses */}
        {activeVaultTab === 'courses' && (
          <div className="grid grid-cols-1 gap-2.5">
            {MEMBER_COURSES.map((course) => (
              <div
                key={course.id}
                className="p-3.5 rounded-xl bg-white border border-black/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] font-extrabold uppercase tracking-wider text-[#0071E3]">
                      {course.tag}
                    </span>
                    <span className="text-[13px] text-black/45 font-semibold">{course.lessons}</span>
                  </div>
                  <div className="text-[14px] font-extrabold text-[#111318]">{course.title}</div>
                  <p className="text-[12px] text-black/60 leading-snug">{course.summary}</p>
                </div>
                {isMember ? (
                  <a
                    href={course.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 h-9 px-3.5 rounded-xl bg-[#0071E3] hover:bg-[#0062C8] text-white text-[12px] font-bold inline-flex items-center justify-center gap-1.5 no-underline"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Start Course</span>
                  </a>
                ) : (
                  <span className="shrink-0 h-9 px-3 rounded-xl bg-black/[0.05] text-black/50 text-[13px] font-bold inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    <span>VIP Members Only</span>
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Music Videos */}
        {activeVaultTab === 'music_videos' && (
          <div className="grid grid-cols-1 gap-2.5">
            {MEMBER_MUSIC_VIDEOS.map((vid) => (
              <div
                key={vid.id}
                className="p-3.5 rounded-xl bg-white border border-black/[0.07] flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-[13.5px] font-extrabold text-[#111318]">{vid.title}</div>
                  <div className="text-[13px] text-black/55 mt-0.5">{vid.meta}</div>
                </div>
                {isMember ? (
                  <a
                    href={vid.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 h-9 px-3.5 rounded-xl bg-[#111318] text-white text-[12px] font-bold inline-flex items-center justify-center gap-1.5 no-underline"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Watch</span>
                  </a>
                ) : (
                  <span className="shrink-0 h-9 px-3 rounded-xl bg-black/[0.05] text-black/50 text-[13px] font-bold inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    <span>VIP Members Only</span>
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Exclusive IRL Vids */}
        {activeVaultTab === 'irl_vids' && (
          <div className="grid grid-cols-1 gap-2.5">
            {MEMBER_EXCLUSIVE_IRL.map((vid) => (
              <div
                key={vid.id}
                className="p-3.5 rounded-xl bg-white border border-black/[0.07] flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-[13.5px] font-extrabold text-[#111318]">{vid.title}</div>
                  <div className="text-[13px] text-black/55 mt-0.5">{vid.meta}</div>
                </div>
                {isMember ? (
                  <a
                    href={vid.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 h-9 px-3.5 rounded-xl bg-[#111318] text-white text-[12px] font-bold inline-flex items-center justify-center gap-1.5 no-underline"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Watch IRL</span>
                  </a>
                ) : (
                  <span className="shrink-0 h-9 px-3 rounded-xl bg-black/[0.05] text-black/50 text-[13px] font-bold inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    <span>VIP Members Only</span>
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
