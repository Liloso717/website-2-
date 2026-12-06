/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Crown,
  Disc3,
  Flame,
  Gamepad2,
  Gift,
  Lock,
  Shirt,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
  Zap,
} from 'lucide-react';
import { ListenerProfile, ModalType } from '../types';
import {
  LOYALTY_REWARDS_CATALOG,
  LOYALTY_TIERS,
  LoyaltyRedemptionRecord,
  LoyaltyRewardCategory,
  LoyaltyRewardItem,
  computeLoyaltyStatus,
  fetchUserRewardRedemptions,
  isTierUnlocked,
} from '../services/loyaltyRewards';
import { buildReferralCode } from '../utils/coreMetrics';

type LoyaltyTab = 'rewards' | 'tiers' | 'earn' | 'vouchers';
type CategoryFilter = 'all' | LoyaltyRewardCategory;

interface LoyaltyRewardsModalProps {
  profile: ListenerProfile | null;
  availableWs: number;
  adFreeActive: boolean;
  adFreeRemainingLabel?: string;
  checkedInToday: boolean;
  onDailyCheckIn: () => Promise<void>;
  onRedeemReward: (reward: LoyaltyRewardItem) => Promise<LoyaltyRedemptionRecord | null>;
  onQuickCreateProfile: (displayName: string, handle: string) => Promise<void>;
  onNavigateModal: (modal: Exclude<ModalType, null>) => void;
  onCopyText: (text: string, label?: string) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
}

const CATEGORY_LABELS: Record<LoyaltyRewardCategory, string> = {
  virtual: 'Virtual & Ad-Free',
  merch: 'Merch & Physical',
  vip: 'Music & VIP',
};

function formatRedemptionDate(iso: string): string {
  if (!iso) return 'Just now';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return 'Recently';
    return dt.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Recently';
  }
}

export const LoyaltyRewardsModal: React.FC<LoyaltyRewardsModalProps> = ({
  profile,
  availableWs,
  adFreeActive,
  adFreeRemainingLabel,
  checkedInToday,
  onDailyCheckIn,
  onRedeemReward,
  onQuickCreateProfile,
  onNavigateModal,
  onCopyText,
  onTriggerHaptic,
}) => {
  const [activeTab, setActiveTab] = useState<LoyaltyTab>('rewards');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [redemptions, setRedemptions] = useState<LoyaltyRedemptionRecord[]>([]);
  const [loadingVouchers, setLoadingVouchers] = useState<boolean>(true);
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [latestVoucher, setLatestVoucher] = useState<LoyaltyRedemptionRecord | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [checkingIn, setCheckingIn] = useState<boolean>(false);

  // Quick free enrollment state for visitors without a profile yet
  const [joinName, setJoinName] = useState<string>('');
  const [joinHandle, setJoinHandle] = useState<string>('');
  const [joining, setJoining] = useState<boolean>(false);

  const status = useMemo(() => computeLoyaltyStatus(profile), [profile]);

  const referralCode = useMemo(() => {
    if (!profile) return '';
    return profile.referralCode || buildReferralCode(profile.handle, profile.profileId);
  }, [profile]);

  useEffect(() => {
    let active = true;
    setLoadingVouchers(true);
    fetchUserRewardRedemptions(profile?.profileId || '')
      .then((list) => {
        if (!active) return;
        setRedemptions(list);
      })
      .finally(() => {
        if (active) setLoadingVouchers(false);
      });
    return () => {
      active = false;
    };
  }, [profile?.profileId]);

  const filteredRewards = useMemo(() => {
    if (categoryFilter === 'all') return LOYALTY_REWARDS_CATALOG;
    return LOYALTY_REWARDS_CATALOG.filter((item) => item.category === categoryFilter);
  }, [categoryFilter]);

  const redeemedIdsSet = useMemo(() => {
    const set = new Set<string>(profile?.redeemedRewardIds || []);
    for (const r of redemptions) {
      if (r.rewardId) set.add(r.rewardId);
    }
    return set;
  }, [profile?.redeemedRewardIds, redemptions]);

  const handleCopyCode = (code: string, label = 'Voucher code copied') => {
    onCopyText(code, label);
    setCopiedCode(code);
    onTriggerHaptic(6);
    window.setTimeout(() => {
      setCopiedCode((prev) => (prev === code ? null : prev));
    }, 1800);
  };

  const handleTriggerCheckIn = async () => {
    if (checkingIn || checkedInToday) return;
    setCheckingIn(true);
    onTriggerHaptic(8);
    try {
      await onDailyCheckIn();
    } finally {
      setCheckingIn(false);
    }
  };

  const handleRedeem = async (reward: LoyaltyRewardItem) => {
    if (redeemingId) return;
    setRedeemingId(reward.id);
    onTriggerHaptic(10);
    try {
      const created = await onRedeemReward(reward);
      if (created) {
        setLatestVoucher(created);
        setRedemptions((prev) => [
          created,
          ...prev.filter((r) => r.redemptionId !== created.redemptionId),
        ]);
      }
    } finally {
      setRedeemingId(null);
    }
  };

  const handleQuickJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = joinName.trim();
    if (!cleanName || joining) return;
    const rawHandle = joinHandle.trim() || cleanName.toLowerCase().replace(/[^a-z0-9_]/g, '');
    const formattedHandle = rawHandle.startsWith('@') ? rawHandle : `@${rawHandle || 'member'}`;
    setJoining(true);
    onTriggerHaptic(10);
    try {
      await onQuickCreateProfile(cleanName, formattedHandle);
      setJoinName('');
      setJoinHandle('');
    } finally {
      setJoining(false);
    }
  };

  const tierMap = useMemo(() => {
    const map = new Map(LOYALTY_TIERS.map((t) => [t.id, t]));
    return map;
  }, []);

  return (
    <div className="space-y-4 animate-fadeIn text-[#0F172A]">
      {/* TOP LOYALTY SUMMARY CARD */}
      <section className="rounded-[24px] bg-[#0F172A] text-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-amber-300">
              <span className="inline-flex items-center gap-1">
                <Crown className="w-3.5 h-3.5 shrink-0" strokeWidth={2.4} />
                <span>{status.currentTier.name}</span>
              </span>
              <span aria-hidden="true" className="text-white/35">
                ·
              </span>
              <span className="tabular-nums text-white/80">
                {status.currentTier.multiplierLabel}
              </span>
              <span aria-hidden="true" className="text-white/35">
                ·
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums text-white/80">
                <Flame className="w-3 h-3 text-orange-400 shrink-0" />
                {status.streakDays}d streak
              </span>
            </div>

            <h2
              className="text-xl sm:text-2xl font-extrabold tracking-tight text-white leading-tight"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              W Club Loyalty Rewards
            </h2>

            <p className="text-xs text-slate-300 leading-snug">
              {profile
                ? `Signed in as ${profile.displayName} (${profile.handle}) · Earn Club Points on streams, quests & check-ins.`
                : 'Join free in seconds to claim 250 starter Club Points and unlock member rewards.'}
            </p>
          </div>

          <button
            type="button"
            disabled={checkedInToday || checkingIn}
            onClick={handleTriggerCheckIn}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              checkedInToday
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 cursor-default'
                : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
            }`}
          >
            {checkedInToday ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} />
                <span>Checked In Today</span>
              </>
            ) : (
              <>
                <Zap className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} />
                <span>
                  {checkingIn
                    ? 'Claiming...'
                    : `Daily Check-In (+${status.currentTier.dailyCheckInBonus} pts)`}
                </span>
              </>
            )}
          </button>
        </div>

        {/* 3-METRIC SUMMARY STRIP */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-1">
          <div className="rounded-2xl bg-white/[0.06] border border-white/10 px-3 py-2.5">
            <div className="text-[10.5px] font-medium text-slate-300">Available Points</div>
            <div className="text-lg sm:text-xl font-black text-white tabular-nums mt-0.5 leading-none">
              {status.availablePoints.toLocaleString()}
            </div>
            <div className="text-[10px] text-slate-400 mt-1 tabular-nums">
              {status.pointsSpent.toLocaleString()} spent
            </div>
          </div>

          <div className="rounded-2xl bg-white/[0.06] border border-white/10 px-3 py-2.5">
            <div className="text-[10.5px] font-medium text-slate-300">Lifetime Tier Pts</div>
            <div className="text-lg sm:text-xl font-black text-amber-300 tabular-nums mt-0.5 leading-none">
              {status.lifetimePoints.toLocaleString()}
            </div>
            <div className="text-[10px] text-slate-400 mt-1 truncate">
              {status.nextTier
                ? `${status.pointsToNextTier.toLocaleString()} to ${status.nextTier.name}`
                : 'Top tier unlocked'}
            </div>
          </div>

          <div className="rounded-2xl bg-white/[0.06] border border-white/10 px-3 py-2.5">
            <div className="text-[10.5px] font-medium text-slate-300">Virtual W&apos;s</div>
            <div className="text-lg sm:text-xl font-black text-white tabular-nums mt-0.5 leading-none">
              {availableWs.toLocaleString()} W&apos;s
            </div>
            <div className="text-[10px] text-slate-400 mt-1 truncate">
              {adFreeActive
                ? `Ad-Free · ${adFreeRemainingLabel || 'Active'}`
                : 'Dress-Up & Skip Ads'}
            </div>
          </div>
        </div>

        {/* TIER PROGRESS BAR */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
            <span className="text-slate-300">
              {status.nextTier
                ? `Progress to ${status.nextTier.name}`
                : 'Platinum Founder Status Achieved'}
            </span>
            <span className="text-white tabular-nums">{status.progressPercent}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-400 transition-all duration-300"
              style={{ width: `${Math.max(4, status.progressPercent)}%` }}
            />
          </div>
        </div>
      </section>

      {/* FREE INSTANT ENROLLMENT BAR FOR GUESTS */}
      {!profile && (
        <form
          onSubmit={handleQuickJoin}
          className="rounded-2xl bg-amber-50/80 border border-amber-200 p-3.5 sm:p-4 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-1">
            <div className="text-xs font-extrabold text-slate-900">
              Activate Your Free Loyalty Card (+250 Starter Points)
            </div>
            <span className="text-[11px] font-semibold text-amber-800">
              Syncs vouchers to your profile
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2">
            <input
              type="text"
              value={joinName}
              onChange={(e) => setJoinName(e.target.value)}
              placeholder="Your name"
              maxLength={40}
              required
              aria-label="Your display name"
              className="min-h-[40px] px-3 rounded-xl bg-white border border-amber-200 text-base sm:text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
            <input
              type="text"
              value={joinHandle}
              onChange={(e) => setJoinHandle(e.target.value)}
              placeholder="@handle (optional)"
              maxLength={28}
              aria-label="Your handle"
              className="min-h-[40px] px-3 rounded-xl bg-white border border-amber-200 text-base sm:text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
            <button
              type="submit"
              disabled={joining || !joinName.trim()}
              className="min-h-[40px] px-4 rounded-xl bg-[#0F172A] hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              {joining ? 'Joining...' : 'Join & Claim 250 Pts'}
            </button>
          </div>
        </form>
      )}

      {/* INSTANT VOUCHER CONFIRMATION BANNER */}
      {latestVoucher && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-950">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Reward Unlocked: {latestVoucher.rewardTitle}</span>
            </div>
            <p className="text-[11.5px] text-emerald-900/80">
              {latestVoucher.note || 'Saved to your My Vouchers vault.'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <code className="px-2.5 py-1.5 rounded-lg bg-white border border-emerald-200 font-mono text-xs font-bold text-slate-900">
              {latestVoucher.voucherCode}
            </code>
            <button
              type="button"
              onClick={() => handleCopyCode(latestVoucher.voucherCode)}
              className="min-h-[36px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              {copiedCode === latestVoucher.voucherCode ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* PRIMARY TABS */}
      <div
        role="tablist"
        aria-label="Loyalty Rewards sections"
        className="flex items-center gap-1 p-1 rounded-2xl bg-slate-100 border border-slate-200 overflow-x-auto no-scrollbar"
      >
        {(
          [
            { id: 'rewards', label: 'Rewards', count: LOYALTY_REWARDS_CATALOG.length },
            { id: 'tiers', label: 'Tiers & Perks', count: null },
            { id: 'earn', label: 'Earn Points', count: null },
            { id: 'vouchers', label: 'My Vouchers', count: redemptions.length },
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setActiveTab(tab.id);
                onTriggerHaptic(4);
              }}
              className={`flex-1 min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums ${
                isActive
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              <span>{tab.label}</span>
              {tab.count !== null && (
                <span className={`ml-1.5 ${isActive ? 'text-amber-700' : 'text-slate-400'}`}>
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: REWARDS CATALOG */}
      {activeTab === 'rewards' && (
        <div className="space-y-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {(
              [
                { id: 'all', label: 'All Rewards' },
                { id: 'virtual', label: 'Virtual & Ad-Free' },
                { id: 'merch', label: 'Merch & Physical' },
                { id: 'vip', label: 'Music & VIP' },
              ] as const
            ).map((cat) => {
              const active = categoryFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setCategoryFilter(cat.id);
                    onTriggerHaptic(4);
                  }}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors border ${
                    active
                      ? 'bg-[#0F172A] text-white border-[#0F172A]'
                      : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredRewards.map((reward) => {
              const tierUnlocked = isTierUnlocked(status.currentTier.id, reward.minTier);
              const requiredTierName = tierMap.get(reward.minTier)?.name || reward.minTier;
              const alreadyRedeemedOnce = !reward.repeatable && redeemedIdsSet.has(reward.id);
              const hasEnoughPoints = status.availablePoints >= reward.pointsCost;
              const canRedeem =
                Boolean(profile) && tierUnlocked && hasEnoughPoints && !alreadyRedeemedOnce;
              const isSubmitting = redeemingId === reward.id;

              let buttonLabel = 'Redeem';
              if (isSubmitting) buttonLabel = 'Redeeming...';
              else if (alreadyRedeemedOnce) buttonLabel = 'Claimed';
              else if (!profile) buttonLabel = 'Join Free Above';
              else if (!tierUnlocked) buttonLabel = `${requiredTierName} Required`;
              else if (!hasEnoughPoints) {
                buttonLabel = `Need ${(reward.pointsCost - status.availablePoints).toLocaleString()} more pts`;
              }

              return (
                <div
                  key={reward.id}
                  className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-slate-900 leading-snug">
                        {reward.title}
                      </h3>
                      <span className="text-sm font-black text-slate-900 tabular-nums whitespace-nowrap shrink-0">
                        {reward.pointsCost.toLocaleString()} pts
                      </span>
                    </div>

                    <div className="text-[11px] font-semibold text-slate-500">
                      {CATEGORY_LABELS[reward.category]} · {requiredTierName}
                      {reward.repeatable ? ' · Repeatable' : ' · One-time'}
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">{reward.subtitle}</p>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500 truncate">
                      {reward.instantWsGrant
                        ? `Instant +${reward.instantWsGrant.toLocaleString()} W's`
                        : reward.instantAdFreeHours
                        ? `Instant ${reward.instantAdFreeHours}h pass`
                        : 'Verified voucher code'}
                    </span>

                    <button
                      type="button"
                      disabled={!canRedeem || Boolean(redeemingId)}
                      onClick={() => handleRedeem(reward)}
                      className={`min-h-[38px] px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                        canRedeem
                          ? 'bg-[#0F172A] hover:bg-slate-800 text-white cursor-pointer'
                          : alreadyRedeemedOnce
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                          : 'bg-slate-100 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {alreadyRedeemedOnce ? (
                        <Check className="w-3.5 h-3.5 shrink-0" />
                      ) : !tierUnlocked ? (
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Gift className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{buttonLabel}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: TIERS & PERKS */}
      {activeTab === 'tiers' && (
        <div className="space-y-2.5">
          {LOYALTY_TIERS.map((tier) => {
            const isCurrent = status.currentTier.id === tier.id;
            const unlocked = isTierUnlocked(status.currentTier.id, tier.id);
            return (
              <div
                key={tier.id}
                className={`rounded-2xl border p-4 space-y-2.5 ${
                  isCurrent
                    ? 'bg-slate-900 border-slate-800 text-white'
                    : 'bg-white border-slate-200 text-slate-900'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Award
                      className={`w-4 h-4 shrink-0 ${
                        isCurrent ? 'text-amber-300' : 'text-slate-700'
                      }`}
                    />
                    <h3 className="text-sm font-extrabold truncate">{tier.name}</h3>
                    {isCurrent && (
                      <span className="text-[11px] font-bold text-amber-300 whitespace-nowrap">
                        · Current Tier
                      </span>
                    )}
                    {!isCurrent && unlocked && (
                      <span className="text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                        · Unlocked
                      </span>
                    )}
                  </div>

                  <div
                    className={`text-xs font-bold tabular-nums whitespace-nowrap ${
                      isCurrent ? 'text-slate-200' : 'text-slate-600'
                    }`}
                  >
                    {tier.minLifetimePoints.toLocaleString()}+ lifetime pts · {tier.multiplierLabel}
                  </div>
                </div>

                <div
                  className={`text-[11.5px] font-semibold tabular-nums ${
                    isCurrent ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  Daily Check-In: +{tier.dailyCheckInBonus} pts · Merch Perks:{' '}
                  {tier.merchDiscountLabel}
                </div>

                <ul className="space-y-1 pt-1">
                  {tier.perks.map((perk) => (
                    <li
                      key={perk}
                      className={`text-xs flex items-start gap-2 leading-snug ${
                        isCurrent ? 'text-slate-200' : 'text-slate-700'
                      }`}
                    >
                      <Check
                        className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                          isCurrent ? 'text-amber-300' : 'text-emerald-600'
                        }`}
                      />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: EARN POINTS */}
      {activeTab === 'earn' && (
        <div className="space-y-2.5">
          {[
            {
              id: 'checkin',
              title: 'Daily Club Check-In',
              meta: `+${status.currentTier.dailyCheckInBonus} pts · Builds streak multiplier`,
              description: 'Check in once per day to keep your loyalty streak active.',
              actionLabel: checkedInToday ? 'Done Today' : 'Check In Now',
              disabled: checkedInToday || checkingIn,
              Icon: Flame,
              onClick: handleTriggerCheckIn,
            },
            {
              id: 'music',
              title: 'Stream Tracks & Rate Songs',
              meta: '+25 to +150 pts · Audio Catalog',
              description: 'Listen to official tracks, rate songs, and publish your Top 10 list.',
              actionLabel: 'Stream Music',
              disabled: false,
              Icon: Disc3,
              onClick: () => {
                onTriggerHaptic(8);
                onNavigateModal('music');
              },
            },
            {
              id: 'games',
              title: 'Complete Games, Trivia & Quests',
              meta: '+100 to +500 pts · Also earns W’s',
              description: 'Play trivia rounds, finish listener tasks, and claim quest checkpoints.',
              actionLabel: 'Open Games',
              disabled: false,
              Icon: Gamepad2,
              onClick: () => {
                onTriggerHaptic(8);
                onNavigateModal('games');
              },
            },
            {
              id: 'dressup',
              title: 'Style & Share Fits in Dress-Up Studio',
              meta: '+100 pts · Avatar W’s & IRL Merch',
              description: 'Build outfits in Fitcheck Studio or shop physical Vinyl, Tape, CD & apparel.',
              actionLabel: 'Open Studio',
              disabled: false,
              Icon: Shirt,
              onClick: () => {
                onTriggerHaptic(8);
                onNavigateModal('shop');
              },
            },
            {
              id: 'social',
              title: 'Post & Vote in WClub Social',
              meta: '+150 pts · For You & Community Battles',
              description: 'Share updates on WClub Social and vote in live song matchups.',
              actionLabel: 'WClub Social',
              disabled: false,
              Icon: Sparkles,
              onClick: () => {
                onTriggerHaptic(8);
                onNavigateModal('club');
              },
            },
          ].map((way) => {
            const Icon = way.Icon;
            return (
              <div
                key={way.id}
                className="rounded-2xl bg-white border border-slate-200 p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <span className="w-10 h-10 rounded-xl bg-slate-100 text-slate-900 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" strokeWidth={2.3} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-slate-900 leading-snug">
                      {way.title}
                    </div>
                    <div className="text-[11px] font-semibold text-amber-700 tabular-nums">
                      {way.meta}
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5 leading-snug">{way.description}</p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={way.disabled}
                  onClick={way.onClick}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                    way.disabled
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                      : 'bg-[#0F172A] hover:bg-slate-800 text-white cursor-pointer'
                  }`}
                >
                  <span>{way.actionLabel}</span>
                  {!way.disabled && <ChevronRight className="w-3.5 h-3.5" />}
                </button>
              </div>
            );
          })}

          {/* REFERRAL CODE ROW */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <span className="w-10 h-10 rounded-xl bg-white border border-slate-200 text-slate-900 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" strokeWidth={2.3} />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-slate-900">
                  Invite Friends (+250 pts each)
                </div>
                <p className="text-xs text-slate-600 mt-0.5">
                  Share your referral code so friends can claim bonus loyalty points in User Profile.
                </p>
              </div>
            </div>

            {profile && referralCode ? (
              <div className="flex items-center gap-2 shrink-0">
                <code className="px-2.5 py-2 rounded-xl bg-white border border-slate-200 font-mono text-xs font-bold text-slate-900">
                  {referralCode}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopyCode(referralCode, 'Referral code copied')}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                >
                  {copiedCode === referralCode ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Code</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              <span className="text-xs font-semibold text-slate-500">
                Join free above to get your code
              </span>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: MY VOUCHERS */}
      {activeTab === 'vouchers' && (
        <div className="space-y-2.5">
          {loadingVouchers ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-6 text-center text-xs font-semibold text-slate-500">
              Loading your redeemed vouchers...
            </div>
          ) : redemptions.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-6 text-center space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center mx-auto">
                <Ticket className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-extrabold text-slate-900">No vouchers redeemed yet</p>
                <p className="text-xs text-slate-500">
                  Redeem your Club Points for Virtual W&apos;s, 24h Ad-Free passes, or IRL Merch discounts.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('rewards')}
                className="min-h-[38px] px-4 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer transition-colors"
              >
                Browse Rewards
              </button>
            </div>
          ) : (
            redemptions.map((item) => (
              <div
                key={item.redemptionId}
                className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-sm font-extrabold text-slate-900">
                      {item.rewardTitle}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                      · {item.pointsCost.toLocaleString()} pts · {formatRedemptionDate(item.createdAt)}
                    </span>
                  </div>
                  {item.note && (
                    <p className="text-xs text-slate-600 leading-snug">{item.note}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <code className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-xs font-bold text-slate-900">
                    {item.voucherCode}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(item.voucherCode)}
                    className="min-h-[36px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                  >
                    {copiedCode === item.voucherCode ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))
          )}

          <div className="flex items-center gap-2 text-[11px] text-slate-500 px-1 pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>
              Vouchers are synced to your member profile and verified automatically at redemption.
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
