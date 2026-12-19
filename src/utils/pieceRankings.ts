/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
} from 'firebase/firestore';
import { auth, db, ensureGuestAuth, handleFirestoreError, OperationType } from '../firebase';
import { WARDROBE_ITEMS } from '../dressup/data/wardrobe';

export const PIECE_RANKINGS_COLLECTION = 'piece_rankings';
const LOCAL_VOTED_PIECES_KEY = 'wcb_piece_ranking_votes_v1';
const VALID_ITEM_ID_RE = /^[a-zA-Z0-9_-]{1,80}$/;
const VALID_WARDROBE_IDS = new Set<string>(WARDROBE_ITEMS.map((item) => item.id));

/** Signature pieces highlighted in tiebreaker order before community votes separate the board. */
export const FEATURED_PIECE_TIEBREAK_ORDER: readonly string[] = [
  'titan-615-jersey-white',
  'biggs-flame-pants-royal',
  'mrbiggs-bust-chain',
  'titan-615-jersey',
  'croc-blazer',
  'iced-crown',
  'biggs-flame-pants-sky',
  'biggs-cream-shorts',
];

export type PieceVoteTotalsMap = Record<string, number>;

export function loadLocalVotedPieceIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_VOTED_PIECES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (id): id is string => typeof id === 'string' && VALID_WARDROBE_IDS.has(id)
    );
  } catch {
    return [];
  }
}

export function saveLocalVotedPieceIds(itemIds: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = Array.from(
      new Set(itemIds.filter((id) => VALID_WARDROBE_IDS.has(id)))
    ).slice(0, 200);
    window.localStorage.setItem(LOCAL_VOTED_PIECES_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Subscribes to live community piece vote tallies in a single bounded Firestore query.
 */
export function subscribePieceRankings(
  onUpdate: (totals: PieceVoteTotalsMap) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, PIECE_RANKINGS_COLLECTION),
    orderBy('votes', 'desc'),
    limit(150)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const totals: PieceVoteTotalsMap = {};
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const itemId = typeof data.itemId === 'string' ? data.itemId : docSnap.id;
        const votes =
          typeof data.votes === 'number' && Number.isFinite(data.votes) && data.votes >= 0
            ? Math.floor(data.votes)
            : 0;
        if (VALID_WARDROBE_IDS.has(itemId) && votes > 0) {
          totals[itemId] = votes;
        }
      });
      onUpdate(totals);
    },
    (error) => {
      onError?.(error);
      try {
        handleFirestoreError(error, OperationType.LIST, PIECE_RANKINGS_COLLECTION);
      } catch {
        // Logged by handleFirestoreError; keep UI resilient in offline/restricted preview
      }
    }
  );
}

export interface TogglePieceVoteResult {
  voted: boolean;
  votes: number;
  syncedToCloud: boolean;
}

/**
 * Atomically toggles the current visitor/member's vote for a single wardrobe piece.
 * Enforces 1 vote per user per piece via /piece_rankings/{itemId}/votes/{uid}.
 */
export async function togglePieceVote(itemId: string): Promise<TogglePieceVoteResult> {
  if (!VALID_ITEM_ID_RE.test(itemId) || !VALID_WARDROBE_IDS.has(itemId)) {
    throw new Error('Invalid piece ID.');
  }

  const uid = auth.currentUser?.uid || (await ensureGuestAuth());
  if (!uid) {
    throw new Error('Sign in or wait for guest session to cast a vote.');
  }

  const rankingRef = doc(db, PIECE_RANKINGS_COLLECTION, itemId);
  const voteRef = doc(db, PIECE_RANKINGS_COLLECTION, itemId, 'votes', uid);
  const nowIso = new Date().toISOString().slice(0, 40);

  try {
    const result = await runTransaction(db, async (tx) => {
      const [rankingSnap, voteSnap] = await Promise.all([
        tx.get(rankingRef),
        tx.get(voteRef),
      ]);

      const currentVotes =
        rankingSnap.exists() && typeof rankingSnap.data().votes === 'number'
          ? Math.max(0, Math.floor(rankingSnap.data().votes))
          : 0;

      if (voteSnap.exists()) {
        // Un-vote: remove user's ballot doc & decrement tally atomically
        const nextVotes = Math.max(0, currentVotes - 1);
        tx.delete(voteRef);
        if (rankingSnap.exists()) {
          tx.update(rankingRef, {
            votes: nextVotes,
            lastVoterUid: uid,
            updatedAt: nowIso,
          });
        }
        return { voted: false, votes: nextVotes, syncedToCloud: true };
      }

      // Cast vote: create user's ballot doc & create/increment tally atomically
      const nextVotes = currentVotes + 1;
      tx.set(voteRef, {
        itemId,
        voterUid: uid,
        createdAt: nowIso,
      });

      if (rankingSnap.exists()) {
        tx.update(rankingRef, {
          votes: nextVotes,
          lastVoterUid: uid,
          updatedAt: nowIso,
        });
      } else {
        tx.set(rankingRef, {
          itemId,
          votes: 1,
          lastVoterUid: uid,
          updatedAt: nowIso,
        });
      }

      return { voted: true, votes: nextVotes, syncedToCloud: true };
    });

    return result;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${PIECE_RANKINGS_COLLECTION}/${itemId}`
    );
  }
}
