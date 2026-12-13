/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ListenerProfile, ProfileReview, UgcBooking } from '../types';
import type { BackdropId, SuitColorwayId } from '../dressup/types/wardrobe';
import { computeProfileCoreMetrics } from './coreMetrics';
import { buildEquippedItemsForSocialFit } from './socialFitBridge';
import { calculateDripStats } from '../dressup/utils/dripMeter';
import { evaluateRunwayReportCard } from '../dressup/utils/runwayReportCard';
import { getItemById } from '../dressup/data/wardrobe';

/**
 * Top 10 Friends ranking for WClub Social profiles.
 *
 * Friend score (0-100) =
 *   45% profile score (WClub core metrics)
 * + 25% UGC (deals they're part of; completed deals count most)
 * + 30% Fitcheck (their best fit's Runway Report Card score)
 */

export interface FriendFit {
  itemIds: string[];
  colorwayId?: SuitColorwayId;
  backdropId?: BackdropId;
  name?: string;
}

export interface TopFriend {
  profile: ListenerProfile;
  rank: number;
  friendScore: number;
  profileScore: number;
  ugcDeals: number;
  ugcPoints: number;
  fitScore: number;
  fitGrade: string | null;
}

export const FRIEND_WEIGHTS = { profile: 0.45, ugc: 0.25, fit: 0.3 };

export function bestFitReport(fits: FriendFit[]): { score: number; grade: string | null } {
  let best = { score: 0, grade: null as string | null };
  for (const fit of fits) {
    if (!fit.itemIds.length) continue;
    try {
      const equippedItems = buildEquippedItemsForSocialFit(fit.itemIds);
      const colorwayId = fit.colorwayId || 'chocolate';
      const backdropId = fit.backdropId || 'studio';
      const totalPrice = fit.itemIds.reduce((sum, id) => sum + (getItemById(id)?.price ?? 0), 0);
      const card = evaluateRunwayReportCard({
        equippedItems,
        colorwayId,
        backdropId,
        poseId: 'default',
        dripStats: calculateDripStats(equippedItems, colorwayId, backdropId, totalPrice),
        editionTitle: fit.name || 'Fit',
      });
      if (card.totalScore > best.score) best = { score: card.totalScore, grade: card.grade };
    } catch {
      // A fit with unknown pieces just doesn't count.
    }
  }
  return best;
}

function ugcFor(profile: ListenerProfile, bookings: UgcBooking[]): { deals: number; points: number } {
  const handle = (profile.handle || '').replace(/^@+/, '').toLowerCase();
  const mine = bookings.filter((b) => {
    if (b.creatorProfileId === profile.profileId || b.ownerProfileId === profile.profileId) return true;
    const h1 = (b.creatorHandle || '').replace(/^@+/, '').toLowerCase();
    const h2 = (b.ownerHandle || '').replace(/^@+/, '').toLowerCase();
    return Boolean(handle && (h1 === handle || h2 === handle));
  });
  const completed = mine.filter((b) => b.status === 'completed').length;
  return { deals: mine.length, points: Math.min(100, completed * 20 + (mine.length - completed) * 8) };
}

export function rankTopFriends(params: {
  friends: ListenerProfile[];
  fitsByProfileId: Map<string, FriendFit[]>;
  profileReviews: ProfileReview[];
  bookings: UgcBooking[];
  limit?: number;
}): TopFriend[] {
  const { friends, fitsByProfileId, profileReviews, bookings, limit = 10 } = params;
  const seen = new Set<string>();
  const scored = friends
    .filter((p) => p && !seen.has(p.profileId) && seen.add(p.profileId))
    .map((profile) => {
      const profileScore = computeProfileCoreMetrics({ profile, profileReviews, bookings }).score;
      const ugc = ugcFor(profile, bookings);
      const fit = bestFitReport(fitsByProfileId.get(profile.profileId) ?? []);
      const friendScore = Math.round(
        profileScore * FRIEND_WEIGHTS.profile + ugc.points * FRIEND_WEIGHTS.ugc + fit.score * FRIEND_WEIGHTS.fit
      );
      return {
        profile,
        rank: 0,
        friendScore,
        profileScore,
        ugcDeals: ugc.deals,
        ugcPoints: ugc.points,
        fitScore: fit.score,
        fitGrade: fit.grade,
      };
    })
    .sort((a, b) => b.friendScore - a.friendScore || b.profileScore - a.profileScore);
  return scored.slice(0, limit).map((f, i) => ({ ...f, rank: i + 1 }));
}
