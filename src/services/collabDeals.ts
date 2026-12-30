/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// WClub Social: Collab Offers (with deal status) + private 1:1 negotiation messages.
// Group negotiation reuses the existing creator group chats.

import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, ensureGuestAuth, handleFirestoreError, OperationType } from '../firebase';
import type { CreatorGroupChat, ListenerProfile } from '../types';
import type { ToyTone } from '../components/ToyIconPlate';
import { createCreatorGroupChat } from './community';

// ---------------------------------------------------------------------------
// Collab offers
// ---------------------------------------------------------------------------

export type CollabOfferStatus = 'open' | 'negotiating' | 'deal_made' | 'closed';

export const COLLAB_OFFER_STATUSES: { id: CollabOfferStatus; label: string }[] = [
  { id: 'open', label: 'Open' },
  { id: 'negotiating', label: 'Negotiating' },
  { id: 'deal_made', label: 'Deal Made' },
  { id: 'closed', label: 'Closed' },
];

export interface CollabOffer {
  offerId: string;
  authorProfileId: string;
  authorName: string;
  authorHandle: string;
  authorAvatarTone: ToyTone;
  ownerUid: string;
  title: string;
  details: string;
  lookingFor: string;
  budgetLabel: string;
  status: CollabOfferStatus;
  createdAt: string;
  updatedAt: string;
}

const newId = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
const nowIso = () => new Date().toISOString().slice(0, 40);

export function subscribeCollabOffers(onData: (offers: CollabOffer[]) => void) {
  const q = query(collection(db, 'collab_offers'), orderBy('createdAt', 'desc'), limit(40));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => d.data() as CollabOffer)),
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'collab_offers');
      } catch {}
    }
  );
}

export async function postCollabOffer(params: {
  profile: ListenerProfile;
  title: string;
  details: string;
  lookingFor: string;
  budgetLabel: string;
}): Promise<CollabOffer | null> {
  const uid = await ensureGuestAuth();
  if (!uid) return null;
  const offerId = newId('offer');
  const ts = nowIso();
  const offer: CollabOffer = {
    offerId,
    authorProfileId: params.profile.profileId.slice(0, 64),
    authorName: params.profile.displayName.slice(0, 50),
    authorHandle: params.profile.handle.slice(0, 32),
    authorAvatarTone: params.profile.avatarTone,
    ownerUid: uid,
    title: params.title.trim().slice(0, 80),
    details: params.details.trim().slice(0, 600),
    lookingFor: params.lookingFor.trim().slice(0, 80),
    budgetLabel: params.budgetLabel.trim().slice(0, 40),
    status: 'open',
    createdAt: ts,
    updatedAt: ts,
  };
  try {
    await setDoc(doc(db, 'collab_offers', offerId), offer);
    return offer;
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.CREATE, `collab_offers/${offerId}`);
    } catch {}
    return null;
  }
}

export async function updateCollabOfferStatus(
  offerId: string,
  status: CollabOfferStatus
): Promise<boolean> {
  try {
    await updateDoc(doc(db, 'collab_offers', offerId), { status, updatedAt: nowIso() });
    return true;
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.UPDATE, `collab_offers/${offerId}`);
    } catch {}
    return false;
  }
}

/** Start a private group chat to negotiate an offer, inviting its author. */
export async function startOfferGroupNegotiation(params: {
  profile: ListenerProfile;
  offer: CollabOffer;
  extraHandles?: string[];
}): Promise<CreatorGroupChat> {
  return createCreatorGroupChat({
    profile: params.profile,
    name: `Deal: ${params.offer.title}`.slice(0, 60),
    description: `Negotiating ${params.offer.authorHandle}'s collab offer`.slice(0, 200),
    visibility: 'private',
    category: 'Collabs',
    invitedHandles: [params.offer.authorHandle, ...(params.extraHandles || [])],
    invitedUids: params.offer.ownerUid ? [params.offer.ownerUid] : [],
  });
}

// ---------------------------------------------------------------------------
// Private 1:1 messages (readable only by the two participants)
// ---------------------------------------------------------------------------

export interface DirectThread {
  threadId: string;
  participantProfileIds: string[];
  participantUids: string[];
  participantNames: string[];
  participantHandles: string[];
  offerId?: string;
  offerTitle?: string;
  lastMessagePreview?: string;
  lastMessageAt: string;
  createdAt: string;
}

export interface DirectMessage {
  id: string;
  profileId: string;
  authorName: string;
  authorHandle: string;
  avatarTone: ToyTone;
  senderUid: string;
  content: string;
  createdAt: string;
}

export const directThreadId = (a: string, b: string) => {
  const [x, y] = [a.slice(0, 60), b.slice(0, 60)].sort();
  return `dm_${x}__${y}`;
};

/** Messages need the other person's account id; returns null if they can't receive yet. */
async function lookupProfileOwnerUid(profileId: string): Promise<string | null> {
  try {
    const snap = await getDoc(doc(db, 'listener_profiles', profileId));
    const uid = snap.exists() ? (snap.data() as { ownerUid?: string }).ownerUid : undefined;
    return uid || null;
  } catch {
    return null;
  }
}

export type OpenThreadResult =
  | { ok: true; thread: DirectThread }
  | { ok: false; reason: 'no-auth' | 'self' | 'recipient-unavailable' | 'error' };

export async function openDirectThread(params: {
  me: ListenerProfile;
  other: { profileId: string; displayName: string; handle: string };
  offer?: Pick<CollabOffer, 'offerId' | 'title'>;
}): Promise<OpenThreadResult> {
  const myUid = await ensureGuestAuth();
  if (!myUid) return { ok: false, reason: 'no-auth' };
  if (params.me.profileId === params.other.profileId) return { ok: false, reason: 'self' };

  const threadId = directThreadId(params.me.profileId, params.other.profileId);
  const ref = doc(db, 'direct_threads', threadId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) return { ok: true, thread: existing.data() as DirectThread };
  } catch {
    // Not readable yet → create below
  }

  const otherUid = await lookupProfileOwnerUid(params.other.profileId);
  if (!otherUid) return { ok: false, reason: 'recipient-unavailable' };

  const ts = nowIso();
  const thread: DirectThread = {
    threadId,
    participantProfileIds: [params.me.profileId.slice(0, 64), params.other.profileId.slice(0, 64)],
    participantUids: [myUid, otherUid],
    participantNames: [params.me.displayName.slice(0, 50), params.other.displayName.slice(0, 50)],
    participantHandles: [params.me.handle.slice(0, 32), params.other.handle.slice(0, 32)],
    lastMessageAt: ts,
    createdAt: ts,
    ...(params.offer
      ? { offerId: params.offer.offerId, offerTitle: params.offer.title.slice(0, 80) }
      : {}),
  };
  try {
    await setDoc(ref, thread);
    return { ok: true, thread };
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.CREATE, `direct_threads/${threadId}`);
    } catch {}
    return { ok: false, reason: 'error' };
  }
}

export function subscribeMyDirectThreads(uid: string, onData: (threads: DirectThread[]) => void) {
  // No orderBy: avoids needing a composite index; sorted on the client.
  const q = query(
    collection(db, 'direct_threads'),
    where('participantUids', 'array-contains', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) =>
      onData(
        snap.docs
          .map((d) => d.data() as DirectThread)
          .sort((a, b) => (b.lastMessageAt || '').localeCompare(a.lastMessageAt || ''))
      ),
    () => onData([])
  );
}

export function subscribeDirectMessages(threadId: string, onData: (msgs: DirectMessage[]) => void) {
  const q = query(
    collection(db, 'direct_threads', threadId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) =>
      onData(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DirectMessage, 'id'>) })).reverse()
      ),
    () => onData([])
  );
}

export async function postDirectMessage(params: {
  threadId: string;
  profile: ListenerProfile;
  content: string;
}): Promise<boolean> {
  const uid = await ensureGuestAuth();
  const content = params.content.trim().slice(0, 1000);
  if (!uid || !content) return false;
  const msgId = newId('dm');
  const ts = nowIso();
  try {
    await setDoc(doc(db, 'direct_threads', params.threadId, 'messages', msgId), {
      profileId: params.profile.profileId.slice(0, 64),
      authorName: params.profile.displayName.slice(0, 50),
      authorHandle: params.profile.handle.slice(0, 32),
      avatarTone: params.profile.avatarTone,
      senderUid: uid,
      content,
      createdAt: ts,
    });
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.CREATE, `direct_threads/${params.threadId}/messages`);
    } catch {}
    return false;
  }
  try {
    await updateDoc(doc(db, 'direct_threads', params.threadId), {
      lastMessagePreview: `${params.profile.displayName.slice(0, 24)}: ${content}`.slice(0, 140),
      lastMessageAt: ts,
    });
  } catch {
    // Non-blocking preview update
  }
  return true;
}
