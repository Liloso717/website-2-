/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  Award,
  Briefcase,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Link2,
  MapPin,
  Share2,
  ShieldCheck,
  Star,
  TrendingUp,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import {
  ListenerProfile,
  ProfileReview,
  TalentPortfolioItem,
  UgcBooking,
} from '../types';
import { computeProfileRatingStats } from '../services/profileReviews';
import { computeProfileCoreMetrics, formatUsd } from '../utils/coreMetrics';
import { buildSocialLinkRows, isSafeHttpUrl } from '../services/talent';
import { TONE_ACCENT_BARS, TONE_SWATCH_GRADIENTS } from './profileToneStyles';
import {
  BRAND_PROFILE_LABEL,
  buildBrandedProfileDisplay,
  buildShareableProfileUrl,
  formatAtHandle,
} from '../services/profileLinks';
import { ProfileReviewsSection } from './ProfileReviewsSection';
import { ProfileFeedSection } from './ProfileFeedSection';
import { CreatorServicesAndSubsSection } from './CreatorServicesAndSubsSection';
import { useFollowedProfiles } from '../utils/followStorage';
import { resolveDisplayAge } from '../utils/profileAgeStorage';

interface PublicProfileCardModalProps {
  targetProfile: ListenerProfile | null;
  loading?: boolean;
  notFoundSlug?: string | null;
  currentProfile: ListenerProfile | null;
  portfolioItems: TalentPortfolioItem[];
  profileReviews: ProfileReview[];
  ugcBookings?: UgcBooking[];
  isVipMember?: boolean;
  onClose: () => void;
  onRequestCreateProfile: () => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onShowToast?: (title: string, subtitle?: string) => void;
}


export const PublicProfileCardModal: React.FC<PublicProfileCardModalProps> = ({
  targetProfile,
  loading = false,
  notFoundSlug,
  currentProfile,
  portfolioItems,
  profileReviews,
  ugcBookings = [],
  isVipMember = false,
  onClose,
  onRequestCreateProfile,
  onTriggerHaptic,
  onShowToast,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const { followedIds, toggleFollow } = useFollowedProfiles();
  const isFollowingTarget = Boolean(
    targetProfile && followedIds.includes(targetProfile.profileId)
  );
  const isOwnCard = Boolean(
    currentProfile && targetProfile && currentProfile.profileId === targetProfile.profileId
  );

  const { profileFollowingCount, profileFollowersCount } = useMemo(() => {
    if (!targetProfile) {
      return { profileFollowingCount: 0, profileFollowersCount: 0 };
    }
    let hash = 0;
    for (let i = 0; i < targetProfile.profileId.length; i += 1) {
      hash = (hash * 31 + targetProfile.profileId.charCodeAt(i)) % 997;
    }
    const baseFollowers =
      18 +
      (hash % 28) +
      Math.min(180, Math.round((targetProfile.xpScore || 0) / 25));
    const baseFollowing = 4 + (hash % 15);
    return {
      profileFollowingCount: isOwnCard ? followedIds.length : baseFollowing,
      profileFollowersCount: baseFollowers + (isFollowingTarget && !isOwnCard ? 1 : 0),
    };
  }, [targetProfile, isOwnCard, followedIds.length, isFollowingTarget]);

  const memberWorks = useMemo(() => {
    if (!targetProfile) return [];
    return portfolioItems.filter((w) => w.profileId === targetProfile.profileId);
  }, [portfolioItems, targetProfile]);

  const ratingStats = useMemo(() => {
    if (!targetProfile) return { count: 0, average: 0 };
    return computeProfileRatingStats(profileReviews, targetProfile.profileId);
  }, [profileReviews, targetProfile]);

  const coreMetrics = useMemo(
    () =>
      computeProfileCoreMetrics({
        profile: targetProfile,
        profileReviews,
        bookings: ugcBookings,
      }),
    [targetProfile, profileReviews, ugcBookings]
  );

  const clubScore = coreMetrics.score;

  const socialRows = useMemo(() => {
    if (!targetProfile) return [];
    return buildSocialLinkRows(targetProfile.socialLinks || {}, targetProfile.socialHandle);
  }, [targetProfile]);

  const atHandle = targetProfile
    ? formatAtHandle(targetProfile.handle, targetProfile.displayName)
    : '';
  const brandedDisplay = targetProfile
    ? buildBrandedProfileDisplay(targetProfile.handle, targetProfile.displayName)
    : '';
  const shareUrl = targetProfile
    ? buildShareableProfileUrl(targetProfile.handle, targetProfile.displayName)
    : '';

  const handleCopyBrandedLink = async () => {
    if (!shareUrl) return;
    onTriggerHaptic(6);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      onShowToast?.('TheWclubbiggs Link Copied', brandedDisplay);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      onShowToast?.('Profile Link', shareUrl);
    }
  };

  const handleShareBrandedLink = async () => {
    if (!targetProfile || !shareUrl) return;
    onTriggerHaptic(8);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${targetProfile.displayName} (${atHandle}) · ${BRAND_PROFILE_LABEL}`,
          text: `Check out ${targetProfile.displayName} (${atHandle}) on ${BRAND_PROFILE_LABEL}`,
          url: shareUrl,
        });
        return;
      } catch {
        // Fall through to copy on cancel/unsupported
      }
    }
    await handleCopyBrandedLink();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        targetProfile
          ? `${targetProfile.displayName} ${BRAND_PROFILE_LABEL} Profile Card`
          : `${BRAND_PROFILE_LABEL} Profile Card`
      }
      className="fixed inset-0 z-[85] bg-slate-950/70 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl my-auto rounded-[28px] overflow-hidden bg-white text-[#0F172A] border border-[#D8E5FB] shadow-[0_24px_60px_-14px_rgba(15,23,42,0.45)]"
      >
        {/* Top Accent Hairline */}
        <div
          aria-hidden="true"
          className="h-1.5 w-full"
          style={{
            background: targetProfile
              ? TONE_ACCENT_BARS[targetProfile.avatarTone] || TONE_ACCENT_BARS.navy
              : TONE_ACCENT_BARS.navy,
          }}
        />

        {/* Branded TheWclubbiggs Top Bar */}
        <div className="px-5 py-3 bg-[#F8FAFF] border-b border-[#DCE8FC] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="text-xs font-black tracking-tight text-[#0F172A] shrink-0"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              {BRAND_PROFILE_LABEL}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="text-[11px] font-semibold text-[#2563EB] truncate font-mono">
              {brandedDisplay || 'Member Profile Card'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {targetProfile && !isOwnCard && (
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(6);
                  const nowFollowing = toggleFollow(targetProfile.profileId);
                  onShowToast?.(
                    nowFollowing
                      ? `Following ${targetProfile.displayName}`
                      : `Unfollowed ${targetProfile.displayName}`,
                    nowFollowing ? 'Added to your Following feed' : undefined
                  );
                }}
                className={`min-h-[34px] px-3 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  isFollowingTarget
                    ? 'bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]'
                    : 'bg-[#0F172A] hover:bg-slate-800 text-white'
                }`}
              >
                {isFollowingTarget ? (
                  <>
                    <Check className="w-3.5 h-3.5" strokeWidth={2.6} />
                    <span>Following</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-3.5 h-3.5" strokeWidth={2.4} />
                    <span>Follow</span>
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close profile card"
              className="w-8 h-8 rounded-full bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 max-h-[82dvh] overflow-y-auto space-y-5">
          {loading ? (
            <div className="py-12 text-center space-y-2">
              <div className="w-8 h-8 rounded-full border-2 border-[#2563EB] border-t-transparent animate-spin mx-auto" />
              <p className="text-xs font-semibold text-slate-500">
                Loading {BRAND_PROFILE_LABEL} profile...
              </p>
            </div>
          ) : !targetProfile ? (
            <div className="py-10 text-center space-y-3">
              <User className="w-8 h-8 text-slate-400 mx-auto" />
              <h3 className="text-base font-extrabold text-[#0F172A]">
                Profile @{notFoundSlug || 'member'} not found
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                This {BRAND_PROFILE_LABEL} handle hasn&apos;t been claimed yet or was renamed.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                Back to {BRAND_PROFILE_LABEL}
              </button>
            </div>
          ) : (
            <>
              {/* Profile Identity Row */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="flex items-start gap-4 min-w-0 flex-1">
                  <div
                    className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl overflow-hidden border-2 border-white shadow-[0_8px_20px_rgba(37,99,235,0.2)] flex items-center justify-center shrink-0"
                    style={
                      targetProfile.avatarDataUrl
                        ? undefined
                        : {
                            background:
                              TONE_SWATCH_GRADIENTS[targetProfile.avatarTone] ||
                              TONE_SWATCH_GRADIENTS.navy,
                          }
                    }
                  >
                    {targetProfile.avatarDataUrl ? (
                      <img
                        src={targetProfile.avatarDataUrl}
                        alt={targetProfile.displayName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-lg font-black text-white uppercase tracking-tight">
                        {targetProfile.displayName.slice(0, 2)}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h2
                        className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0F172A] leading-tight truncate"
                        style={{ fontFamily: 'var(--font-heading)' }}
                      >
                        {targetProfile.displayName}
                      </h2>
                      <CheckCircle2
                        className="w-4 h-4 text-[#007AFF] fill-[#DBEAFE] shrink-0"
                        strokeWidth={2.4}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold">
                      <span className="font-mono font-bold text-[#2563EB]">{atHandle}</span>
                      {resolveDisplayAge(targetProfile) && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="text-slate-600 tabular-nums">
                            Age {resolveDisplayAge(targetProfile)}
                          </span>
                        </>
                      )}
                      {targetProfile.city && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="inline-flex items-center gap-1 text-slate-600">
                            <MapPin className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                            <span>{targetProfile.city}</span>
                          </span>
                        </>
                      )}
                    </div>
                    {(targetProfile.primaryTalent || targetProfile.secondaryTalent) && (
                      <div className="text-xs text-slate-600 pt-0.5">
                        <span className="font-bold text-[#0F172A]">
                          {targetProfile.primaryTalent || 'Creator'}
                        </span>
                        {targetProfile.secondaryTalent && (
                          <span> · {targetProfile.secondaryTalent}</span>
                        )}
                      </div>
                    )}
                    {targetProfile.tagline && (
                      <p className="text-xs text-slate-600 leading-relaxed pt-0.5">
                        {targetProfile.tagline}
                      </p>
                    )}
                    <div className="pt-1 flex items-center gap-4 text-xs sm:text-[13px] tabular-nums">
                      <span className="inline-flex items-baseline gap-1">
                        <strong className="font-extrabold text-[#0F172A]">
                          {profileFollowingCount.toLocaleString()}
                        </strong>
                        <span className="font-medium text-slate-500">Following</span>
                      </span>
                      <span className="inline-flex items-baseline gap-1">
                        <strong className="font-extrabold text-[#0F172A]">
                          {profileFollowersCount.toLocaleString()}
                        </strong>
                        <span className="font-medium text-slate-500">Followers</span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-1.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                  <div className="flex items-baseline gap-1 tabular-nums">
                    <span
                      className="text-2xl font-black tracking-tight text-[#0F172A] leading-none"
                      style={{ fontFamily: 'var(--font-heading)' }}
                    >
                      {clubScore}
                    </span>
                    <span className="text-xs font-bold text-slate-400">/100 Score</span>
                  </div>
                  {ratingStats.count > 0 && (
                    <div className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      <span>{ratingStats.average.toFixed(1)}</span>
                      <span className="text-slate-500 font-semibold">
                        ({ratingStats.count} {ratingStats.count === 1 ? 'review' : 'reviews'})
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Branded TheWclubbiggs Profile Link Strip */}
              <div className="rounded-2xl bg-[#F4F8FF] border border-[#DCE8FC] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Link2 className="w-4 h-4 text-[#2563EB] shrink-0" />
                  <span className="text-xs font-mono font-bold text-[#0F172A] truncate">
                    {brandedDisplay}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopyBrandedLink()}
                    className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-blue-50 border border-[#DCE8FC] text-[#1D4ED8] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-700">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShareBrandedLink()}
                    aria-label="Share profile link"
                    className="px-2.5 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share</span>
                  </button>
                </div>
              </div>

              {/* Core Metrics Progress Strip: W's · Points · Score + Milestones */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl bg-[#F8FAFF] border border-[#DCE8FC] p-3 space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    W&apos;s
                  </div>
                  <div className="text-lg font-black text-[#0F172A] tabular-nums leading-none">
                    {coreMetrics.ws}
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber-500"
                      style={{ width: `${coreMetrics.wsProgressPercent}%` }}
                    />
                  </div>
                  <div className="text-[10px] font-semibold text-slate-500 truncate">
                    {coreMetrics.wsTierLabel}
                  </div>
                </div>

                <div className="rounded-2xl bg-[#F8FAFF] border border-[#DCE8FC] p-3 space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Points
                  </div>
                  <div className="text-lg font-black text-[#0F172A] tabular-nums leading-none">
                    {coreMetrics.points.toLocaleString()}
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#2563EB]"
                      style={{ width: `${coreMetrics.pointsProgressPercent}%` }}
                    />
                  </div>
                  <div className="text-[10px] font-semibold text-slate-500 truncate">
                    {coreMetrics.pointsTierLabel}
                  </div>
                </div>

                <div className="rounded-2xl bg-[#F8FAFF] border border-[#DCE8FC] p-3 space-y-1.5">
                  <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <ShieldCheck className="w-3 h-3 text-emerald-600 shrink-0" />
                    <span>Score</span>
                  </div>
                  <div className="text-lg font-black text-[#0F172A] tabular-nums leading-none">
                    {coreMetrics.score}
                    <span className="text-[11px] font-bold text-slate-400">/100</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${Math.max(4, coreMetrics.score)}%` }}
                    />
                  </div>
                  <div className="text-[10px] font-semibold text-slate-500 truncate">
                    {coreMetrics.scoreTierLabel}
                  </div>
                </div>
              </div>

              {/* 8-Factor Score Breakdown Grid */}
              <div className="rounded-2xl bg-[#F4F8FF] border border-[#DCE8FC] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[10.5px] font-extrabold uppercase tracking-wider text-[#1D4ED8]">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>Score Evaluation</span>
                  </span>
                  <span className="text-[#0F172A] tabular-nums">{coreMetrics.score}/100</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {coreMetrics.scoreFactors.map((factor) => (
                    <div
                      key={factor.id}
                      className="rounded-xl bg-white border border-[#DCE8FC] px-2.5 py-1.5"
                    >
                      <div className="flex items-center justify-between gap-1 text-[10px]">
                        <span className="font-bold text-slate-600 truncate">{factor.label}</span>
                        <span className="font-black text-[#1D4ED8] tabular-nums shrink-0">
                          {factor.earned}/{factor.max}
                        </span>
                      </div>
                      <div className="text-[10.5px] font-extrabold text-[#0F172A] tabular-nums truncate mt-0.5">
                        {factor.valueLabel}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Badge & Highest/Latest Milestone · Marketplace Volume & Rating · Latest Collab */}
              {(() => {
                const unlockedMilestones = coreMetrics.milestones.filter((m) => m.unlocked);
                const highestMilestone =
                  unlockedMilestones.length > 0
                    ? unlockedMilestones[unlockedMilestones.length - 1]
                    : null;
                const nextMilestone = coreMetrics.milestones.find((m) => !m.unlocked) ?? null;
                const relatedBooking = ugcBookings.find(
                  (b) =>
                    b.creatorProfileId === targetProfile.profileId ||
                    b.ownerProfileId === targetProfile.profileId
                );
                const latestWork = memberWorks[0];

                return (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="rounded-2xl bg-[#F8FAFF] border border-[#DCE8FC] p-3 space-y-1">
                      <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                        <Award className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Badges {coreMetrics.unlockedBadgesCount}/{coreMetrics.milestones.length}
                        </span>
                      </div>
                      <div className="text-xs font-extrabold text-[#0F172A] truncate">
                        {highestMilestone
                          ? highestMilestone.title
                          : nextMilestone
                          ? `Next: ${nextMilestone.title}`
                          : coreMetrics.wsTierLabel}
                      </div>
                      <div className="text-[10.5px] font-semibold text-slate-500 truncate">
                        {highestMilestone
                          ? 'Highest milestone unlocked'
                          : nextMilestone
                          ? `${nextMilestone.current}/${nextMilestone.target} · ${coreMetrics.wsTierLabel}`
                          : coreMetrics.wsTierLabel}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#F8FAFF] border border-[#DCE8FC] p-3 space-y-1">
                      <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-700">
                        <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                        <span>Marketplace</span>
                      </div>
                      <div className="text-xs font-extrabold text-[#0F172A] tabular-nums truncate">
                        {formatUsd(coreMetrics.marketplaceVolumeUsd, false)} volume
                      </div>
                      <div className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-slate-600 tabular-nums">
                        {ratingStats.count > 0 ? (
                          <>
                            <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />
                            <span className="font-bold text-amber-700">
                              {ratingStats.average.toFixed(1)}
                            </span>
                            <span>
                              ({ratingStats.count} {ratingStats.count === 1 ? 'review' : 'reviews'})
                            </span>
                          </>
                        ) : (
                          <span className="text-slate-500">Awaiting 1st review</span>
                        )}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#F8FAFF] border border-[#DCE8FC] p-3 space-y-1">
                      <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                        <Briefcase className="w-3.5 h-3.5 shrink-0" />
                        <span>Latest Collab</span>
                      </div>
                      {relatedBooking ? (
                        <>
                          <div className="text-xs font-extrabold text-[#0F172A] truncate">
                            {relatedBooking.campaignTitle}
                          </div>
                          <div className="text-[10.5px] font-semibold text-emerald-700 truncate">
                            {relatedBooking.status === 'completed' ? 'Completed' : 'In the Works'}
                          </div>
                        </>
                      ) : latestWork ? (
                        <>
                          <div className="text-xs font-extrabold text-[#0F172A] truncate">
                            {latestWork.title}
                          </div>
                          <div className="text-[10.5px] font-semibold text-slate-500 truncate">
                            {latestWork.talentCategory}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="text-xs font-extrabold text-[#0F172A] truncate">
                            Ready to Collab
                          </div>
                          <div className="text-[10.5px] font-medium text-slate-500 truncate">
                            {coreMetrics.wsTierLabel}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Bio / Talent Headline */}
              {(targetProfile.tagline || targetProfile.talentHeadline) && (
                <p className="text-sm font-medium text-slate-700 leading-relaxed pt-1">
                  {targetProfile.tagline || targetProfile.talentHeadline}
                </p>
              )}

              {/* Primary & Secondary Talent */}
              {(targetProfile.primaryTalent || targetProfile.secondaryTalent) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 pt-3 border-t border-slate-100">
                  {targetProfile.primaryTalent && (
                    <div>
                      <div className="text-[11px] font-semibold text-slate-400">Primary Talent</div>
                      <div className="text-sm font-bold text-[#0F172A]">
                        {targetProfile.primaryTalent}
                      </div>
                    </div>
                  )}
                  {targetProfile.secondaryTalent && (
                    <div>
                      <div className="text-[11px] font-semibold text-slate-400">
                        Secondary Talent
                      </div>
                      <div className="text-sm font-bold text-[#0F172A]">
                        {targetProfile.secondaryTalent}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Verified Portfolio & Social Links */}
              {socialRows.length > 0 && (
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1.5">
                  {socialRows.map((entry) => (
                    <a
                      key={`${entry.key}-${entry.url}`}
                      href={entry.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:text-[#1D4ED8] hover:underline"
                    >
                      <span>{entry.label}:</span>
                      <span className="font-mono font-semibold text-slate-700">{entry.handle}</span>
                      <ExternalLink className="w-3 h-3 opacity-75 shrink-0" />
                    </a>
                  ))}
                </div>
              )}

              {/* Portfolio Works Preview (if any) */}
              {memberWorks.length > 0 && (
                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="text-xs font-extrabold text-[#0F172A]">
                    Portfolio Proof ({memberWorks.length})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {memberWorks.slice(0, 4).map((w) => {
                      const safeProof = isSafeHttpUrl(w.proofUrl) ? w.proofUrl : '';
                      return (
                        <div
                          key={w.itemId}
                          className="rounded-2xl bg-[#F8FAFF] border border-slate-200/80 p-3 space-y-1"
                        >
                          <div className="text-xs font-extrabold text-[#0F172A] truncate">
                            {w.title}
                          </div>
                          <p className="text-[11.5px] text-slate-600 line-clamp-2">
                            {w.description}
                          </p>
                          {safeProof && (
                            <a
                              href={safeProof}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2563EB] hover:underline pt-0.5"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>Open Proof</span>
                            </a>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Public Profile Feed */}
              <ProfileFeedSection
                targetProfile={targetProfile}
                isOwnProfile={false}
                profileReviews={profileReviews}
                ugcBookings={ugcBookings}
                onTriggerHaptic={onTriggerHaptic}
                onShowToast={onShowToast}
              />

              {/* Profile Quick Facts, Book Me Services (Bundles · Shoutouts · Paid Model · Fitting · Hair Model) & Monthly Subscriptions */}
              <CreatorServicesAndSubsSection
                targetProfile={targetProfile}
                currentProfile={currentProfile}
                isOwner={Boolean(currentProfile && currentProfile.profileId === targetProfile.profileId)}
                isVipMember={isVipMember}
                onTriggerHaptic={onTriggerHaptic}
                onShowToast={onShowToast}
              />

              {/* Profile Reviews directly on the Branded Profile Card */}
              <ProfileReviewsSection
                targetProfileId={targetProfile.profileId}
                targetName={targetProfile.displayName}
                targetHandle={atHandle}
                currentProfile={currentProfile}
                reviews={profileReviews}
                theme="light"
                onRequestCreateProfile={() => {
                  onClose();
                  onRequestCreateProfile();
                }}
                onTriggerHaptic={onTriggerHaptic}
                onShowToast={onShowToast}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
};
