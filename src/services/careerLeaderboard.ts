/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Dress-up fame career Top 100: one entry per player (doc id = their Firebase
 * account id, guest or Google), ranked by fans. Shown in the dress-up career
 * sheet and in WClub Social. Players join once they have a WClub Social
 * profile (handle + name).
 */

import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { auth, db, ensureGuestAuth } from '../firebase';

const COLLECTION = 'career_leaderboard';
export const TOP_N = 100;

export interface CareerLeaderboardEntry {
  ownerUid: string;
  handle: string;
  displayName: string;
  fans: number;
  xp: number;
  money: number;
  jobsDone: number;
  updatedAtMs: number;
}

export interface CareerStatsForBoard {
  fans: number;
  xp: number;
  money: number;
  jobsDone: number;
}

function toInt(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
}

/** Live Top 100 by fans. Returns an unsubscribe function. */
export function subscribeCareerTop100(
  onData: (entries: CareerLeaderboardEntry[]) => void,
  onError?: (error: unknown) => void
): () => void {
  const q = query(collection(db, COLLECTION), orderBy('fans', 'desc'), limit(TOP_N));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const x = d.data() as Record<string, unknown>;
          const ts = x.updatedAt as { toMillis?: () => number } | undefined;
          return {
            ownerUid: typeof x.ownerUid === 'string' ? x.ownerUid : d.id,
            handle: typeof x.handle === 'string' ? x.handle : '',
            displayName: typeof x.displayName === 'string' ? x.displayName : 'Player',
            fans: toInt(x.fans),
            xp: toInt(x.xp),
            money: toInt(x.money),
            jobsDone: toInt(x.jobsDone),
            updatedAtMs: typeof ts?.toMillis === 'function' ? ts.toMillis() : 0,
          };
        })
      );
    },
    (error) => onError?.(error)
  );
}

/** The signed-in (or guest) account id, if any, to highlight "you" on the board. */
export function currentBoardUid(): string | null {
  return auth.currentUser?.uid ?? null;
}

/**
 * Saves this player's career to the board. Needs a WClub Social handle.
 * The database rules only accept small increases per save, a few seconds apart.
 */
export async function publishCareerToBoard(
  profile: { handle: string; displayName: string },
  stats: CareerStatsForBoard
): Promise<boolean> {
  const handle = profile.handle.trim().replace(/^@/, '').slice(0, 32);
  const displayName = (profile.displayName.trim() || handle).slice(0, 60);
  if (!handle) return false;
  const uid = await ensureGuestAuth();
  if (!uid) return false;
  try {
    await setDoc(doc(db, COLLECTION, uid), {
      ownerUid: uid,
      handle,
      displayName,
      fans: toInt(stats.fans),
      xp: toInt(stats.xp),
      money: toInt(stats.money),
      jobsDone: toInt(stats.jobsDone),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    console.warn('Career leaderboard save skipped:', error);
    return false;
  }
}
