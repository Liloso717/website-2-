/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { recordProfileInsight } from '../services/profileInsights';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BadgeCheck,
  Briefcase,
  Calendar,
  Check,
  Copy,
  Crown,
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
import { buildSocialLinkRows } from '../services/talent';
import { TONE_ACCENT_BARS, TONE_SWATCH_GRADIENTS } from './profileToneStyles';
import {
  BRAND_PROFILE_LABEL,
  buildBrandedProfileDisplay,
  buildShareableProfileUrl,
  formatAtHandle,
} from '../services/profileLinks';
import { ProfileReviewsSection } from './ProfileReviewsSection';
import { ProfileFeedSection } from './ProfileFeedSection';
import { useFollowedProfiles } from '../utils/followStorage';
import { resolveDisplayAge } from '../utils/profileAgeStorage';
import {
  DAILY_FITCHECK_EVENT,
  computeDailyFitcheckStats,
  gradeFromFitcheckGpa,
  loadLocalDailyFitcheckLog,
  mergeDailyFitcheckLogs,
  type DailyFitcheckLog,
} from '../dressup/utils/dailyFitcheck';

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
  profileReviews,
  ugcBookings = [],
  isVipMember = false,
  onClose,
  onRequestCreateProfile,
  onTriggerHaptic,
  onShowToast,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);

  // Count a profile visit for the owner's insights (once per session)
  useEffect(() => {
    if (!targetProfile?.profileId) return;
    void recordProfileInsight({
      targetProfileId: targetProfile.profileId,
      field: 'profileVisits',
      viewerProfileId: currentProfile?.profileId,
    });
  }, [targetProfile?.profileId, currentProfile?.profileId]);
  const { followedIds, toggleFollow } = useFollowedProfiles();
  const isFollowingTarget = Boolean(
    targetProfile && followedIds.includes(targetProfile.profileId)
  );
  const isOwnCard = Boolean(
    currentProfile && targetProfile && currentProfile.profileId === targetProfile.profileId
  );

  const [localDailyFitLog, setLocalDailyFitLog] = useState<DailyFitcheckLog>(() =>
    loadLocalDailyFitcheckLog()
  );
  useEffect(() => {
    const syncDaily = () => setLocalDailyFitLog(loadLocalDailyFitcheckLog());
    window.addEventListener(DAILY_FITCHECK_EVENT, syncDaily);
    return () => window.removeEventListener(DAILY_FITCHECK_EVENT, syncDaily);
  }, []);

  const fitcheckStats = useMemo(() => {
    if (!targetProfile) return computeDailyFitcheckStats({});
    const log = isOwnCard
      ? mergeDailyFitcheckLogs(localDailyFitLog, targetProfile.dailyFitcheckLog)
      : targetProfile.dailyFitcheckLog || {};
    return computeDailyFitcheckStats(log);
  }, [targetProfile, isOwnCard, localDailyFitLog]);

  const displayGpa =
    fitcheckStats.totalDays > 0
      ? fitcheckStats.gpaFormatted
      : typeof targetProfile?.fitcheckGpa === 'number' && targetProfile.fitcheckGpa > 0
      ? targetProfile.fitcheckGpa.toFixed(2)
      : '—';
  const displayGrade =
    fitcheckStats.letterGrade ??
    (typeof targetProfile?.fitcheckGpa === 'number' && targetProfile.fitcheckGpa > 0
      ? gradeFromFitcheckGpa(targetProfile.fitcheckGpa)
      : null);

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
        className="w-full max-w-2xl my-auto rounded-2xl overflow-hidden bg-[#FAF3E1] text-[#1B1815] border-2 border-[#1E1B18] shadow-[6px_6px_0_#1E1B18]"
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
        <div className="px-5 py-3 bg-[#FAF3E1] border-b-2 border-[#1E1B18]/15 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="text-xs font-black tracking-tight text-[#1B1815] shrink-0"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              {BRAND_PROFILE_LABEL}
            </span>
            <span aria-hidden="true" className="text-[#1E1B18]/30">
              ·
            </span>
            <span className="text-[13px] font-bold text-[#1B1815] truncate font-mono">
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
                className={`min-h-[34px] px-3 rounded-[10px] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer active:translate-y-[1px] transition-all whitespace-nowrap ${
                  isFollowingTarget
                    ? 'bg-[#34C786] hover:bg-[#23B574] text-[#151916]'
                    : 'bg-[#5EA2FF] hover:bg-[#428FFF] text-[#14171F]'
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
              className="w-9 h-9 rounded-[10px] bg-[#FFFDF7] hover:bg-[#FFD23F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[#1B1815] flex items-center justify-center cursor-pointer shrink-0 active:translate-y-[1px] transition-all"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 max-h-[82dvh] overflow-y-auto space-y-5 bg-[#FFFDF7]">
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
                className="px-4 py-2 rounded-[10px] bg-[#FFD23F] hover:bg-[#FFC61A] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[#1B1815] text-xs font-extrabold cursor-pointer active:translate-y-[1px] transition-all"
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
                    className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl overflow-hidden border-2 border-[#1E1B18] shadow-[3px_3px_0_#1E1B18] flex items-center justify-center shrink-0"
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
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2
                        className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#1B1815] leading-tight truncate"
                        style={{ fontFamily: 'var(--font-heading)' }}
                      >
                        {targetProfile.displayName}
                      </h2>
                      <span
                        title="WClub VIP Member"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[7px] bg-[#FFD23F] text-[#1B1815] border-[1.5px] border-[#1E1B18] shadow-[1.5px_2px_0_#1E1B18] text-[11px] font-black tracking-wide whitespace-nowrap shrink-0"
                      >
                        <Crown className="w-3 h-3 shrink-0" strokeWidth={2.5} />
                        <span>VIP</span>
                      </span>
                      <span
                        title="Verified Profile"
                        className="inline-flex items-center gap-1 text-xs font-extrabold text-[#0D5BD9] whitespace-nowrap shrink-0"
                      >
                        <BadgeCheck
                          className="w-4 h-4 text-[#FFFDF7] fill-[#1D7AF2] shrink-0"
                          strokeWidth={2.2}
                        />
                        <span>Verified</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-bold">
                      <span className="font-mono font-extrabold text-[#1B1815] bg-[#FFD23F] border border-[#1E1B18] rounded-md px-1.5 py-0.5">
                        {atHandle}
                      </span>
                      {resolveDisplayAge(targetProfile) && (
                        <>
                          <span aria-hidden="true" className="text-[#1E1B18]/35">
                            ·
                          </span>
                          <span className="text-[#5D564E] tabular-nums">
                            Age {resolveDisplayAge(targetProfile)}
                          </span>
                        </>
                      )}
                      {targetProfile.city && (
                        <>
                          <span aria-hidden="true" className="text-[#1E1B18]/35">
                            ·
                          </span>
                          <span className="inline-flex items-center gap-1 text-[#5D564E]">
                            <MapPin className="w-3.5 h-3.5 text-[#1B1815] shrink-0" />
                            <span>{targetProfile.city}</span>
                          </span>
                        </>
                      )}
                    </div>
                    {(targetProfile.primaryTalent || targetProfile.secondaryTalent) && (
                      <div className="text-xs text-[#5D564E] pt-0.5">
                        <span className="font-extrabold text-[#1B1815]">
                          {targetProfile.primaryTalent || 'Creator'}
                        </span>
                        {targetProfile.secondaryTalent && (
                          <span> · {targetProfile.secondaryTalent}</span>
                        )}
                      </div>
                    )}
                    {targetProfile.tagline && (
                      <p className="text-xs text-[#5D564E] leading-relaxed pt-0.5">
                        {targetProfile.tagline}
                      </p>
                    )}
                    <div className="pt-1 flex items-center gap-4 text-xs sm:text-[13px] tabular-nums">
                      <span className="inline-flex items-baseline gap-1">
                        <strong className="font-extrabold text-[#1B1815]">
                          {profileFollowingCount.toLocaleString()}
                        </strong>
                        <span className="font-semibold text-[#5D564E]">Following</span>
                      </span>
                      <span className="inline-flex items-baseline gap-1">
                        <strong className="font-extrabold text-[#1B1815]">
                          {profileFollowersCount.toLocaleString()}
                        </strong>
                        <span className="font-semibold text-[#5D564E]">Followers</span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-1.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#1E1B18]/15">
                  <div className="flex items-center gap-1.5">
                    <div className="px-2.5 py-1 rounded-[10px] bg-[#FFD23F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] flex items-center gap-1.5 tabular-nums">
                      <span
                        className="text-xl font-black tracking-tight text-[#1B1815] leading-none"
                        style={{ fontFamily: 'var(--font-heading)' }}
                      >
                        {displayGpa}
                      </span>
                      <span className="text-[11px] font-extrabold text-[#1B1815]/80">GPA</span>
                      {displayGrade && (
                        <span className="px-1.5 py-0.5 rounded-md bg-[#1B1815] text-[#FFD23F] text-[11px] font-black leading-none">
                          {displayGrade}
                        </span>
                      )}
                    </div>
                    <div className="px-2.5 py-1 rounded-[10px] bg-[#34C786] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] flex items-baseline gap-1 tabular-nums">
                      <span
                        className="text-xl font-black tracking-tight text-[#151916] leading-none"
                        style={{ fontFamily: 'var(--font-heading)' }}
                      >
                        {clubScore}
                      </span>
                      <span className="text-[11px] font-extrabold text-[#151916]/80">/100 Score</span>
                    </div>
                  </div>
                  {ratingStats.count > 0 && (
                    <div className="inline-flex items-center gap-1 text-xs font-extrabold text-[#1B1815] tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-[#FFD23F] text-[#1E1B18]" />
                      <span>{ratingStats.average.toFixed(1)}</span>
                      <span className="text-[#5D564E] font-semibold">
                        ({ratingStats.count} {ratingStats.count === 1 ? 'review' : 'reviews'})
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Branded TheWclubbiggs Profile Link Strip */}
              <div className="rounded-2xl bg-[#FAF3E1] border-2 border-[#1E1B18] shadow-[3px_3px_0_#1E1B18] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Link2 className="w-4 h-4 text-[#1E1B18] shrink-0" />
                  <span className="text-xs font-mono font-bold text-[#1B1815] truncate">
                    {brandedDisplay}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopyBrandedLink()}
                    className="px-3 py-1.5 rounded-[10px] bg-[#FFD23F] hover:bg-[#FFC61A] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[#1B1815] text-[13px] font-extrabold inline-flex items-center gap-1 cursor-pointer active:translate-y-[1px] transition-all"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#151916]" />
                        <span>Copied</span>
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
                    className="px-3 py-1.5 rounded-[10px] bg-[#5EA2FF] hover:bg-[#428FFF] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[#14171F] text-[13px] font-extrabold inline-flex items-center gap-1 cursor-pointer active:translate-y-[1px] transition-all"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share</span>
                  </button>
                </div>
              </div>

              {/* Core Metrics Progress Strip: W's · Points · Score + Milestones */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl bg-[#FAF3E1] border-2 border-[#1E1B18] shadow-[3px_3px_0_#1E1B18] p-3 space-y-1.5">
                  <div className="text-[11px] font-black uppercase tracking-wider text-[#5D564E]">
                    W&apos;s
                  </div>
                  <div className="text-lg font-black text-[#1B1815] tabular-nums leading-none">
                    {coreMetrics.ws}
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#FFFDF7] border border-[#1E1B18] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#FFD23F]"
                      style={{ width: `${coreMetrics.wsProgressPercent}%` }}
                    />
                  </div>
                  <div className="text-[11px] font-bold text-[#5D564E] truncate">
                    {coreMetrics.wsTierLabel}
                  </div>
                </div>

                <div className="rounded-2xl bg-[#FAF3E1] border-2 border-[#1E1B18] shadow-[3px_3px_0_#1E1B18] p-3 space-y-1.5">
                  <div className="text-[11px] font-black uppercase tracking-wider text-[#5D564E]">
                    Points
                  </div>
                  <div className="text-lg font-black text-[#1B1815] tabular-nums leading-none">
                    {coreMetrics.points.toLocaleString()}
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#FFFDF7] border border-[#1E1B18] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#5EA2FF]"
                      style={{ width: `${coreMetrics.pointsProgressPercent}%` }}
                    />
                  </div>
                  <div className="text-[11px] font-bold text-[#5D564E] truncate">
                    {coreMetrics.pointsTierLabel}
                  </div>
                </div>

                <div className="rounded-2xl bg-[#FAF3E1] border-2 border-[#1E1B18] shadow-[3px_3px_0_#1E1B18] p-3 space-y-1.5">
                  <div className="inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-wider text-[#5D564E]">
                    <ShieldCheck className="w-3 h-3 text-[#23B574] shrink-0" />
                    <span>Score</span>
                  </div>
                  <div className="text-lg font-black text-[#1B1815] tabular-nums leading-none">
                    {coreMetrics.score}
                    <span className="text-[13px] font-bold text-[#5D564E]">/100</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#FFFDF7] border border-[#1E1B18] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#34C786]"
                      style={{ width: `${Math.max(4, coreMetrics.score)}%` }}
                    />
                  </div>
                  <div className="text-[11px] font-bold text-[#5D564E] truncate">
                    {coreMetrics.scoreTierLabel}
                  </div>
                </div>
              </div>

              {/* Daily Fitcheck Report Card GPA & Kept Daily Grades */}
              <div className="rounded-2xl bg-[#FAF3E1] border-2 border-[#1E1B18] shadow-[3px_3px_0_#1E1B18] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-black text-[#1B1815]">
                    <Calendar className="w-3.5 h-3.5 text-[#1B1815] shrink-0" />
                    <span>Daily Fitcheck Report Card</span>
                  </div>
                  <div className="inline-flex flex-wrap items-center gap-1.5 text-xs font-extrabold text-[#1B1815] tabular-nums">
                    <span>GPA {displayGpa}</span>
                    {displayGrade && (
                      <span className="px-1.5 py-0.5 rounded-md bg-[#FFD23F] border border-[#1E1B18] text-[10.5px] font-black leading-none text-[#1B1815]">
                        {displayGrade}
                      </span>
                    )}
                    {fitcheckStats.totalDays > 0 && (
                      <span>
                        · {fitcheckStats.streakDays}d streak · {fitcheckStats.totalDays} kept
                      </span>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {fitcheckStats.recentDays.map((slot) => (
                    <div
                      key={slot.date}
                      title={
                        slot.entry
                          ? `${slot.date} · Grade ${slot.entry.grade} (${slot.entry.score}/100 · GPA ${slot.entry.gpa.toFixed(2)})`
                          : `${slot.date} · No fitcheck logged`
                      }
                      className={`rounded-xl px-1 py-1.5 text-center border ${
                        slot.entry
                          ? slot.isToday
                            ? 'bg-[#FFD23F] border-[#1E1B18] text-[#1B1815] shadow-[1px_2px_0_#1E1B18]'
                            : 'bg-[#FFFDF7] border-[#1E1B18]/40 text-[#1B1815]'
                          : slot.isToday
                          ? 'bg-[#FFFDF7] border-dashed border-[#1E1B18]/65 text-[#5D564E]'
                          : 'bg-[#FFFDF7]/50 border-[#1E1B18]/12 text-[#8C8173]'
                      }`}
                    >
                      <div className="text-[10px] font-bold leading-none">{slot.shortDay}</div>
                      <div className="mt-1 text-xs font-black leading-none tabular-nums">
                        {slot.entry ? slot.entry.grade : '—'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 8-Factor Score Breakdown Grid */}
              <div className="rounded-2xl bg-[#FAF3E1] border-2 border-[#1E1B18] shadow-[3px_3px_0_#1E1B18] p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-[12px] font-black uppercase tracking-wider text-[#1B1815]">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#23B574] shrink-0" />
                    <span>Score Evaluation</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-[#FFD23F] border border-[#1E1B18] text-[#1B1815] tabular-nums">
                    {coreMetrics.score}/100
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {coreMetrics.scoreFactors.map((factor, idx) => {
                    const badgeBg =
                      idx % 3 === 0
                        ? 'bg-[#FFD23F] text-[#1B1815]'
                        : idx % 3 === 1
                        ? 'bg-[#5EA2FF] text-[#14171F]'
                        : 'bg-[#34C786] text-[#151916]';
                    return (
                      <div
                        key={factor.id}
                        className="rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/20 px-2.5 py-1.5"
                      >
                        <div className="flex items-center justify-between gap-1 text-[11px]">
                          <span className="font-bold text-[#5D564E] truncate">{factor.label}</span>
                          <span className={`font-black tabular-nums shrink-0 px-1 rounded border border-[#1E1B18] ${badgeBg}`}>
                            {factor.earned}/{factor.max}
                          </span>
                        </div>
                        <div className="text-[12px] font-extrabold text-[#1B1815] tabular-nums truncate mt-0.5">
                          {factor.valueLabel}
                        </div>
                      </div>
                    );
                  })}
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

                return (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="rounded-2xl bg-[#FAF3E1] border-2 border-[#1E1B18] shadow-[3px_3px_0_#1E1B18] p-3 space-y-1">
                      <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#5EA2FF] border border-[#1E1B18] text-[11px] font-black uppercase tracking-wider text-[#14171F]">
                        <Award className="w-3 h-3 shrink-0" />
                        <span>
                          Badges {coreMetrics.unlockedBadgesCount}/{coreMetrics.milestones.length}
                        </span>
                      </div>
                      <div className="text-xs font-extrabold text-[#1B1815] truncate pt-0.5">
                        {highestMilestone
                          ? highestMilestone.title
                          : nextMilestone
                          ? `Next: ${nextMilestone.title}`
                          : coreMetrics.wsTierLabel}
                      </div>
                      <div className="text-[12px] font-semibold text-[#5D564E] truncate">
                        {highestMilestone
                          ? 'Highest milestone unlocked'
                          : nextMilestone
                          ? `${nextMilestone.current}/${nextMilestone.target} · ${coreMetrics.wsTierLabel}`
                          : coreMetrics.wsTierLabel}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#FAF3E1] border-2 border-[#1E1B18] shadow-[3px_3px_0_#1E1B18] p-3 space-y-1">
                      <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#FFD23F] border border-[#1E1B18] text-[11px] font-black uppercase tracking-wider text-[#1B1815]">
                        <TrendingUp className="w-3 h-3 shrink-0" />
                        <span>Marketplace</span>
                      </div>
                      <div className="text-xs font-extrabold text-[#1B1815] tabular-nums truncate pt-0.5">
                        {formatUsd(coreMetrics.marketplaceVolumeUsd, false)} volume
                      </div>
                      <div className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#5D564E] tabular-nums">
                        {ratingStats.count > 0 ? (
                          <>
                            <Star className="w-3 h-3 fill-[#FFD23F] text-[#1E1B18] shrink-0" />
                            <span className="font-extrabold text-[#1B1815]">
                              {ratingStats.average.toFixed(1)}
                            </span>
                            <span>
                              ({ratingStats.count} {ratingStats.count === 1 ? 'review' : 'reviews'})
                            </span>
                          </>
                        ) : (
                          <span>Awaiting 1st review</span>
                        )}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#FAF3E1] border-2 border-[#1E1B18] shadow-[3px_3px_0_#1E1B18] p-3 space-y-1">
                      <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#34C786] border border-[#1E1B18] text-[11px] font-black uppercase tracking-wider text-[#151916]">
                        <Briefcase className="w-3 h-3 shrink-0" />
                        <span>Latest Collab</span>
                      </div>
                      {relatedBooking ? (
                        <>
                          <div className="text-xs font-extrabold text-[#1B1815] truncate pt-0.5">
                            {relatedBooking.campaignTitle}
                          </div>
                          <div className="text-[12px] font-bold text-[#151916] truncate">
                            {relatedBooking.status === 'completed' ? 'Completed' : 'In the Works'}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="text-xs font-extrabold text-[#1B1815] truncate pt-0.5">
                            Ready to Collab
                          </div>
                          <div className="text-[12px] font-semibold text-[#5D564E] truncate">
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
                <p className="text-sm font-medium text-[#1B1815] leading-relaxed pt-1">
                  {targetProfile.tagline || targetProfile.talentHeadline}
                </p>
              )}

              {/* Primary & Secondary Talent */}
              {(targetProfile.primaryTalent || targetProfile.secondaryTalent) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3 border-t-2 border-[#1E1B18]/15">
                  {targetProfile.primaryTalent && (
                    <div className="rounded-xl bg-[#FAF3E1] border-2 border-[#1E1B18]/20 px-3 py-2">
                      <div className="text-[11px] font-black uppercase tracking-wider text-[#5D564E]">
                        Primary Talent
                      </div>
                      <div className="text-sm font-extrabold text-[#1B1815] mt-0.5">
                        {targetProfile.primaryTalent}
                      </div>
                    </div>
                  )}
                  {targetProfile.secondaryTalent && (
                    <div className="rounded-xl bg-[#FAF3E1] border-2 border-[#1E1B18]/20 px-3 py-2">
                      <div className="text-[11px] font-black uppercase tracking-wider text-[#5D564E]">
                        Secondary Talent
                      </div>
                      <div className="text-sm font-extrabold text-[#1B1815] mt-0.5">
                        {targetProfile.secondaryTalent}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Verified Social Channels */}
              {socialRows.length > 0 && (
                <div className="pt-3 border-t-2 border-[#1E1B18]/15 space-y-2">
                  <div className="text-xs font-black uppercase tracking-wider text-[#1B1815]">
                    Verified Socials ({socialRows.length})
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {socialRows.map((entry, idx) => {
                      const chipBg =
                        idx % 3 === 0
                          ? 'bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815]'
                          : idx % 3 === 1
                          ? 'bg-[#5EA2FF] hover:bg-[#428FFF] text-[#14171F]'
                          : 'bg-[#34C786] hover:bg-[#23B574] text-[#151916]';
                      return (
                        <a
                          key={`${entry.key}-${entry.url}`}
                          href={entry.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`px-2.5 py-1.5 rounded-[10px] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] inline-flex items-center gap-1.5 text-xs font-extrabold active:translate-y-[1px] transition-all ${chipBg}`}
                        >
                          <span>{entry.label}:</span>
                          <span className="font-mono font-bold">{entry.handle}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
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
