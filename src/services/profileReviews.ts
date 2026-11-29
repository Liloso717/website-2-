/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  collection,
  doc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { ProfileReview } from '../types';
import { ToyTone } from '../components/ToyIconPlate';

export const HELPFUL_PROFILE_REVIEWS_KEY = 'biggs_helpful_profile_reviews_v1';

export function loadHelpfulProfileReviewIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(HELPFUL_PROFILE_REVIEWS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function saveHelpfulProfileReviewIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(HELPFUL_PROFILE_REVIEWS_KEY, JSON.stringify(ids.slice(0, 200)));
  } catch {}
}

export function computeProfileRatingStats(
  reviews: ProfileReview[],
  targetProfileId: string
): { count: number; average: number } {
  let sum = 0;
  let count = 0;
  for (const r of reviews) {
    if (r.targetProfileId === targetProfileId) {
      const val = Number(r.rating);
      if (val >= 1 && val <= 5) {
        sum += val;
        count += 1;
      }
    }
  }
  return {
    count,
    average: count > 0 ? Math.round((sum / count) * 10) / 10 : 0,
  };
}

export function subscribeProfileReviews(
  onData: (items: ProfileReview[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(
    collection(db, 'profile_reviews'),
    orderBy('createdAt', 'desc'),
    limit(150)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: ProfileReview[] = snapshot.docs.map((d) => {
        const data = d.data() as ProfileReview;
        return {
          ...data,
          reviewId: data.reviewId || d.id,
          rating: typeof data.rating === 'number' ? Math.max(1, Math.min(5, data.rating)) : 5,
          helpfulCount: typeof data.helpfulCount === 'number' ? data.helpfulCount : 0,
        };
      });
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'profile_reviews');
      } catch {}
    }
  );
}

export async function createProfileReview(input: {
  targetProfileId: string;
  targetName: string;
  targetHandle: string;
  reviewerProfileId: string;
  reviewerName: string;
  reviewerHandle: string;
  reviewerAvatarTone: ToyTone;
  reviewerAvatarDataUrl?: string;
  rating: number;
  comment: string;
}): Promise<ProfileReview> {
  const cleanTargetId = input.targetProfileId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const cleanReviewerId = input.reviewerProfileId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!cleanTargetId || !cleanReviewerId) {
    throw new Error('Valid profile IDs are required.');
  }
  if (cleanTargetId === cleanReviewerId) {
    throw new Error('You cannot review your own profile.');
  }
  const cleanComment = input.comment.trim().slice(0, 400);
  if (cleanComment.length < 2) {
    throw new Error('Please write a short review (at least 2 characters).');
  }
  const safeRating = Math.max(1, Math.min(5, Math.round(Number(input.rating) || 5)));
  const reviewId = `prv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

  const payload: ProfileReview = {
    reviewId,
    targetProfileId: cleanTargetId,
    targetName: input.targetName.trim().slice(0, 50) || 'Member',
    targetHandle: input.targetHandle.trim().slice(0, 32) || '@member',
    reviewerProfileId: cleanReviewerId,
    reviewerName: input.reviewerName.trim().slice(0, 50) || 'Member',
    reviewerHandle: input.reviewerHandle.trim().slice(0, 32) || '@member',
    reviewerAvatarTone: input.reviewerAvatarTone,
    rating: safeRating,
    comment: cleanComment,
    helpfulCount: 0,
    createdAt: new Date().toISOString().slice(0, 40),
  };

  if (input.reviewerAvatarDataUrl && input.reviewerAvatarDataUrl.length <= 95000) {
    payload.reviewerAvatarDataUrl = input.reviewerAvatarDataUrl;
  }

  try {
    await setDoc(doc(db, 'profile_reviews', reviewId), payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `profile_reviews/${reviewId}`);
  }
}

export async function markProfileReviewHelpful(reviewId: string): Promise<void> {
  const cleanId = reviewId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!cleanId) return;
  try {
    await updateDoc(doc(db, 'profile_reviews', cleanId), {
      helpfulCount: increment(1),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profile_reviews/${cleanId}`);
  }
}
