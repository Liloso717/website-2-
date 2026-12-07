/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Instagram-style profile insights: per-profile daily counters
// (impressions, profile visits, likes, reposts, replies, follows, unfollows).
// Stored at profile_insights/{profileId}/days/{YYYY-MM-DD}; only the profile
// owner can read them (enforced in Firestore rules).

import { collection, doc, increment, limit, onSnapshot, orderBy, query, setDoc } from 'firebase/firestore';
import { db, ensureGuestAuth } from '../firebase';

export type InsightField =
  | 'impressions'
  | 'profileVisits'
  | 'likes'
  | 'reposts'
  | 'replies'
  | 'follows'
  | 'unfollows';

export interface ProfileInsightsDay {
  dayKey: string;
  impressions: number;
  profileVisits: number;
  likes: number;
  reposts: number;
  replies: number;
  follows: number;
  unfollows: number;
}

const SAFE_ID = /^[a-zA-Z0-9_-]{1,64}$/;
const SESSION_KEY = 'biggs_insights_seen_v1';

const localDayKey = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

function seenThisSession(key: string): boolean {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    const set = new Set<string>(raw ? JSON.parse(raw) : []);
    if (set.has(key)) return true;
    set.add(key);
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(Array.from(set).slice(-800)));
    return false;
  } catch {
    return false;
  }
}

/**
 * Count one insight event for a profile. Skips your own profile, and counts
 * impressions / profile visits once per item per browser session.
 */
export async function recordProfileInsight(params: {
  targetProfileId: string | undefined | null;
  field: InsightField;
  viewerProfileId?: string | null;
  /** For de-duplicating impressions (e.g. the post id). */
  itemId?: string;
}): Promise<void> {
  const { targetProfileId, field, viewerProfileId, itemId } = params;
  if (!targetProfileId || !SAFE_ID.test(targetProfileId)) return;
  if (viewerProfileId && viewerProfileId === targetProfileId) return;
  if ((field === 'impressions' || field === 'profileVisits') &&
      seenThisSession(`${field}:${targetProfileId}:${itemId || ''}`)) {
    return;
  }
  try {
    const uid = await ensureGuestAuth();
    if (!uid) return;
    const dayKey = localDayKey();
    await setDoc(
      doc(db, 'profile_insights', targetProfileId, 'days', dayKey),
      { profileId: targetProfileId, dayKey, [field]: increment(1) },
      { merge: true }
    );
  } catch {
    // Insights are best-effort
  }
}

const EMPTY = (dayKey: string): ProfileInsightsDay => ({
  dayKey,
  impressions: 0,
  profileVisits: 0,
  likes: 0,
  reposts: 0,
  replies: 0,
  follows: 0,
  unfollows: 0,
});

/** Subscribe to the last `days` days of insights, oldest → newest, gaps filled with zeros. */
export function subscribeProfileInsights(
  profileId: string,
  days: number,
  onData: (series: ProfileInsightsDay[]) => void,
  onError?: () => void
) {
  const q = query(
    collection(db, 'profile_insights', profileId, 'days'),
    orderBy('dayKey', 'desc'),
    limit(Math.max(1, Math.min(days, 90)))
  );
  return onSnapshot(
    q,
    (snap) => {
      const byDay = new Map<string, ProfileInsightsDay>();
      snap.docs.forEach((d) => {
        const data = d.data() as Partial<ProfileInsightsDay>;
        byDay.set(d.id, { ...EMPTY(d.id), ...data, dayKey: d.id });
      });
      const series: ProfileInsightsDay[] = [];
      const today = new Date();
      for (let i = days - 1; i >= 0; i--) {
        const dt = new Date(today);
        dt.setDate(today.getDate() - i);
        const key = localDayKey(dt);
        series.push(byDay.get(key) ?? EMPTY(key));
      }
      onData(series);
    },
    () => onError?.()
  );
}
