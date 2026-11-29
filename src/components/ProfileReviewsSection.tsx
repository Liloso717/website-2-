/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { MessageSquarePlus, Star, ThumbsUp } from 'lucide-react';
import { ListenerProfile, ProfileReview } from '../types';
import {
  createProfileReview,
  loadHelpfulProfileReviewIds,
  markProfileReviewHelpful,
  saveHelpfulProfileReviewIds,
} from '../services/profileReviews';
import { ToyTone } from './ToyIconPlate';

function formatRelativeTime(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return 'just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(ts).toLocaleDateString();
}

interface ProfileReviewsSectionProps {
  targetProfileId: string;
  targetName: string;
  targetHandle: string;
  currentProfile: ListenerProfile | null;
  reviews: ProfileReview[];
  theme?: 'light' | 'dark';
  onRequestCreateProfile?: () => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onShowToast?: (title: string, subtitle?: string) => void;
}

const TONE_GRADIENTS: Record<ToyTone, string> = {
  orange: 'linear-gradient(145deg, #FB923C 0%, #EA580C 100%)',
  teal: 'linear-gradient(145deg, #2DD4BF 0%, #0D9488 100%)',
  navy: 'linear-gradient(145deg, #60A5FA 0%, #1D4ED8 100%)',
  copper: 'linear-gradient(145deg, #F472B6 0%, #DB2777 100%)',
  brown: 'linear-gradient(145deg, #A78BFA 0%, #6D28D9 100%)',
  tan: 'linear-gradient(145deg, #FCD34D 0%, #D97706 100%)',
  sand: 'linear-gradient(145deg, #34D399 0%, #059669 100%)',
  black: 'linear-gradient(145deg, #475569 0%, #0F172A 100%)',
};

export const ProfileReviewsSection: React.FC<ProfileReviewsSectionProps> = ({
  targetProfileId,
  targetName,
  targetHandle,
  currentProfile,
  reviews,
  theme = 'light',
  onRequestCreateProfile,
  onTriggerHaptic,
  onShowToast,
}) => {
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState(false);
  const [helpfulIds, setHelpfulIds] = useState<string[]>(() => loadHelpfulProfileReviewIds());

  const targetReviews = useMemo(
    () => reviews.filter((r) => r.targetProfileId === targetProfileId),
    [reviews, targetProfileId]
  );

  const avgRating = useMemo(() => {
    if (targetReviews.length === 0) return 0;
    const sum = targetReviews.reduce((acc, r) => acc + r.rating, 0);
    return Math.round((sum / targetReviews.length) * 10) / 10;
  }, [targetReviews]);

  const isSelf = Boolean(currentProfile && currentProfile.profileId === targetProfileId);
  const isDark = theme === 'dark';

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentProfile) {
      onRequestCreateProfile?.();
      return;
    }
    if (isSelf || submitting) return;
    const clean = comment.trim();
    if (clean.length < 2) {
      setErrorMsg('Write at least a few words about working or connecting with this user.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await createProfileReview({
        targetProfileId,
        targetName,
        targetHandle,
        reviewerProfileId: currentProfile.profileId,
        reviewerName: currentProfile.displayName,
        reviewerHandle: currentProfile.handle,
        reviewerAvatarTone: currentProfile.avatarTone,
        reviewerAvatarDataUrl: currentProfile.avatarDataUrl,
        rating,
        comment: clean,
      });
      setComment('');
      setRating(5);
      setSubmittedNotice(true);
      onTriggerHaptic([8, 16, 8]);
      onShowToast?.('Review Posted', `You rated ${targetName} ${rating}/5 ★`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not submit review. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleHelpful = async (reviewId: string) => {
    if (helpfulIds.includes(reviewId)) return;
    onTriggerHaptic(6);
    const next = [...helpfulIds, reviewId];
    setHelpfulIds(next);
    saveHelpfulProfileReviewIds(next);
    try {
      await markProfileReviewHelpful(reviewId);
    } catch {
      const reverted = helpfulIds.filter((id) => id !== reviewId);
      setHelpfulIds(reverted);
      saveHelpfulProfileReviewIds(reverted);
    }
  };

  const activeStars = hoverRating ?? rating;

  return (
    <div
      className={
        isDark
          ? 'rounded-xl bg-black/55 border border-white/12 p-3.5 space-y-3 text-white'
          : 'pt-4 border-t border-slate-100 space-y-3.5 text-[#0F172A]'
      }
    >
      {/* Header + Rating Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h4
            className={
              isDark
                ? 'text-xs font-extrabold uppercase tracking-wider text-white'
                : 'text-sm font-extrabold text-[#0F172A]'
            }
          >
            Profile Reviews ({targetReviews.length})
          </h4>
          {targetReviews.length > 0 && (
            <span
              className={
                isDark
                  ? 'inline-flex items-center gap-1 text-xs font-bold text-[#F59E0B] tabular-nums'
                  : 'inline-flex items-center gap-1 text-xs font-bold text-amber-600 tabular-nums'
              }
            >
              <Star className="w-3.5 h-3.5 fill-current" />
              <span>{avgRating.toFixed(1)}</span>
            </span>
          )}
        </div>
        {isSelf && (
          <span
            className={
              isDark ? 'text-[11px] text-white/55 font-medium' : 'text-[11px] text-slate-500 font-medium'
            }
          >
            Reviews from other members
          </span>
        )}
      </div>

      {/* Leave a Review Form (only shown when viewing ANOTHER user's profile) */}
      {!isSelf && (
        currentProfile ? (
          <form
            onSubmit={handleSubmitReview}
            className={
              isDark
                ? 'rounded-xl bg-white/[0.04] border border-white/10 p-3 space-y-2.5'
                : 'rounded-2xl bg-[#F8FAFF] border border-[#DCE8FC] p-3.5 space-y-2.5'
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={
                  isDark ? 'text-[11px] font-bold text-white/80' : 'text-xs font-bold text-slate-700'
                }
              >
                Leave a review for {targetName}
              </span>

              {/* Interactive 1–5 Star Selector */}
              <div
                className="inline-flex items-center gap-1"
                role="radiogroup"
                aria-label="Star rating"
                onMouseLeave={() => setHoverRating(null)}
              >
                {[1, 2, 3, 4, 5].map((starVal) => {
                  const filled = starVal <= activeStars;
                  return (
                    <button
                      key={starVal}
                      type="button"
                      role="radio"
                      aria-checked={rating === starVal}
                      aria-label={`${starVal} ${starVal === 1 ? 'star' : 'stars'}`}
                      onMouseEnter={() => setHoverRating(starVal)}
                      onClick={() => {
                        setRating(starVal);
                        setSubmittedNotice(false);
                        onTriggerHaptic(4);
                      }}
                      className="p-0.5 cursor-pointer transition-transform active:scale-90"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          filled
                            ? 'text-amber-400 fill-amber-400'
                            : isDark
                            ? 'text-white/25'
                            : 'text-slate-300'
                        }`}
                      />
                    </button>
                  );
                })}
                <span
                  className={
                    isDark
                      ? 'ml-1 text-[11px] font-bold text-white/75 tabular-nums'
                      : 'ml-1 text-[11px] font-bold text-slate-600 tabular-nums'
                  }
                >
                  {activeStars}/5
                </span>
              </div>
            </div>

            <textarea
              required
              rows={2}
              maxLength={400}
              value={comment}
              onChange={(e) => {
                setComment(e.target.value);
                if (submittedNotice) setSubmittedNotice(false);
              }}
              placeholder={`Share your experience working or collaborating with ${targetName}...`}
              className={
                isDark
                  ? 'w-full rounded-xl border border-white/15 bg-black/70 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-[#35C8C2] resize-none'
                  : 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB] resize-none'
              }
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={
                  isDark ? 'text-[10.5px] text-white/50' : 'text-[11px] text-slate-500'
                }
              >
                Posting as {currentProfile.displayName} ({currentProfile.handle})
              </span>
              <button
                type="submit"
                disabled={submitting || comment.trim().length < 2}
                className="px-3.5 py-2 min-h-[36px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold cursor-pointer disabled:opacity-45 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                <span>{submitting ? 'Posting...' : 'Post Review'}</span>
              </button>
            </div>

            {errorMsg && <p className="text-xs font-semibold text-rose-500">{errorMsg}</p>}
            {submittedNotice && (
              <p className={isDark ? 'text-xs font-semibold text-emerald-400' : 'text-xs font-semibold text-emerald-600'}>
                Your review is now live on {targetName}&apos;s profile.
              </p>
            )}
          </form>
        ) : (
          <div
            className={
              isDark
                ? 'rounded-xl bg-white/[0.04] border border-white/10 p-3 flex flex-wrap items-center justify-between gap-2'
                : 'rounded-2xl bg-[#F8FAFF] border border-[#DCE8FC] p-3.5 flex flex-wrap items-center justify-between gap-2'
            }
          >
            <p className={isDark ? 'text-xs text-white/75' : 'text-xs text-slate-600 font-medium'}>
              Create your profile to leave a star rating and review for {targetName}.
            </p>
            {onRequestCreateProfile && (
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(6);
                  onRequestCreateProfile();
                }}
                className="px-3 py-1.5 min-h-[34px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Create Profile
              </button>
            )}
          </div>
        )
      )}

      {/* Published Reviews List */}
      {targetReviews.length > 0 ? (
        <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
          {targetReviews.map((rev) => {
            const markedHelpful = helpfulIds.includes(rev.reviewId);
            return (
              <article
                key={rev.reviewId}
                className={
                  isDark
                    ? 'rounded-xl bg-white/[0.05] border border-white/10 p-3 space-y-2'
                    : 'rounded-2xl bg-[#F8FAFF] border border-slate-200/80 p-3.5 space-y-2'
                }
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {rev.reviewerAvatarDataUrl ? (
                      <img
                        src={rev.reviewerAvatarDataUrl}
                        alt={rev.reviewerName}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-xl object-cover border border-slate-200/50 shrink-0"
                      />
                    ) : (
                      <span
                        className="w-8 h-8 rounded-xl text-white text-[10px] font-extrabold uppercase flex items-center justify-center shrink-0"
                        style={{
                          background: TONE_GRADIENTS[rev.reviewerAvatarTone] || TONE_GRADIENTS.navy,
                        }}
                      >
                        {rev.reviewerName.slice(0, 2)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={
                            isDark
                              ? 'text-xs font-bold text-white truncate'
                              : 'text-xs font-extrabold text-[#0F172A] truncate'
                          }
                        >
                          {rev.reviewerName}
                        </span>
                        <span
                          className={
                            isDark
                              ? 'text-[10.5px] font-mono text-white/50 truncate'
                              : 'text-[10.5px] font-mono text-slate-500 truncate'
                          }
                        >
                          {rev.reviewerHandle}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="inline-flex items-center gap-0.5" aria-label={`${rev.rating} out of 5 stars`}>
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-3 h-3 ${
                                s <= rev.rating
                                  ? 'text-amber-400 fill-amber-400'
                                  : isDark
                                  ? 'text-white/20'
                                  : 'text-slate-300'
                              }`}
                            />
                          ))}
                        </span>
                        <span
                          className={
                            isDark
                              ? 'text-[10px] text-white/45 font-medium'
                              : 'text-[10.5px] text-slate-400 font-medium'
                          }
                        >
                          {formatRelativeTime(rev.createdAt)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={markedHelpful}
                    onClick={() => void handleHelpful(rev.reviewId)}
                    aria-label="Mark review helpful"
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer tabular-nums shrink-0 transition-colors ${
                      markedHelpful
                        ? isDark
                          ? 'bg-blue-500/25 text-blue-200'
                          : 'bg-blue-100 text-[#1D4ED8]'
                        : isDark
                        ? 'bg-white/8 hover:bg-white/14 text-white/75'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <ThumbsUp className="w-3 h-3" />
                    <span>{rev.helpfulCount}</span>
                  </button>
                </div>

                <p
                  className={
                    isDark
                      ? 'text-xs text-white/85 leading-relaxed'
                      : 'text-xs text-slate-700 leading-relaxed'
                  }
                >
                  {rev.comment}
                </p>
              </article>
            );
          })}
        </div>
      ) : (
        <p
          className={
            isDark
              ? 'text-xs text-white/55'
              : 'text-xs text-slate-500'
          }
        >
          {isSelf
            ? 'No reviews on your profile yet. Reviews left by other users will appear here.'
            : `No reviews for ${targetName} yet — be the first to leave one above.`}
        </p>
      )}
    </div>
  );
};
