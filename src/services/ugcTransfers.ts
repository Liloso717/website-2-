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
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, ensureGuestAuth, handleFirestoreError, OperationType } from '../firebase';
import type { UgcTransfer, UgcTransferStatus, UgcTransferType } from '../types';

const UGC_TRANSFERS_COLLECTION = 'ugc_transfers';
const LOCAL_CACHE_KEY = 'wclub_ugc_transfers_cache_v1';
const ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;

export const MIN_TRANSFER_USD = 1;
export const MAX_TRANSFER_USD = 50000;
export const MAX_TRANSFER_NOTE_LEN = 160;

function roundCents(value: number): number {
  return Math.round(value * 100) / 100;
}

function sanitizeHandle(raw: string): string {
  const cleaned = raw.trim().replace(/^@+/, '').slice(0, 31);
  return cleaned ? `@${cleaned}` : '@wclubmember';
}

function loadLocalCache(): UgcTransfer[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalCache(items: UgcTransfer[]): void {
  try {
    window.localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(items.slice(0, 60)));
  } catch {
    // Ignore storage quota errors
  }
}

export function subscribeUgcTransfers(
  onUpdate: (transfers: UgcTransfer[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, UGC_TRANSFERS_COLLECTION),
    orderBy('createdAt', 'desc'),
    limit(60)
  );

  return onSnapshot(
    q,
    (snap) => {
      const remote: UgcTransfer[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data() as UgcTransfer;
        if (d && d.transferId) {
          remote.push(d);
        }
      });
      saveLocalCache(remote);
      onUpdate(remote);
    },
    (err) => {
      const cached = loadLocalCache();
      if (cached.length > 0) {
        onUpdate(cached);
      }
      if (onError) {
        onError(err);
      }
    }
  );
}

export interface CreateUgcTransferInput {
  transferType: UgcTransferType;
  amountUsd: number;
  note?: string;
  fromProfileId: string;
  fromName: string;
  fromHandle: string;
  toProfileId: string;
  toName: string;
  toHandle: string;
  /**
   * A pledge to pay outside the app (e.g. Cash App): recorded as pending,
   * never completed/settled until the recipient confirms real payment.
   */
  pledge?: boolean;
}

export async function createUgcTransfer(
  input: CreateUgcTransferInput
): Promise<UgcTransfer> {
  const uid = await ensureGuestAuth();
  if (!uid) {
    throw new Error('Sign in to send or request a payment.');
  }

  const amountUsd = roundCents(Number(input.amountUsd));
  if (!Number.isFinite(amountUsd) || amountUsd < MIN_TRANSFER_USD || amountUsd > MAX_TRANSFER_USD) {
    throw new Error(`Amount must be between $${MIN_TRANSFER_USD} and $${MAX_TRANSFER_USD.toLocaleString()}.`);
  }

  const fromProfileId = input.fromProfileId.trim().slice(0, 64);
  const toProfileId = input.toProfileId.trim().slice(0, 64);
  if (!ID_PATTERN.test(fromProfileId) || !ID_PATTERN.test(toProfileId)) {
    throw new Error('Select a valid WClub member.');
  }
  if (fromProfileId === toProfileId) {
    throw new Error('You cannot pay or request money from yourself.');
  }

  const now = new Date().toISOString();
  const transferId = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const cleanNote = (input.note || '').trim().slice(0, MAX_TRANSFER_NOTE_LEN);
  // A transfer record is a pledge/request, never proof of payment: it
  // always starts pending and only the recipient/admin can complete it
  // after real payment (firestore.rules enforces both).

  const record: UgcTransfer = {
    transferId,
    transferType: input.transferType,
    amountUsd,
    ...(cleanNote ? { note: cleanNote } : {}),
    fromProfileId,
    fromName: input.fromName.trim().slice(0, 60) || 'WClub Member',
    fromHandle: sanitizeHandle(input.fromHandle),
    toProfileId,
    toName: input.toName.trim().slice(0, 60) || 'WClub Member',
    toHandle: sanitizeHandle(input.toHandle),
    status: 'pending',
    ownerUid: uid,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await setDoc(doc(db, UGC_TRANSFERS_COLLECTION, transferId), record);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${UGC_TRANSFERS_COLLECTION}/${transferId}`);
  }

  const cached = loadLocalCache();
  saveLocalCache([record, ...cached.filter((t) => t.transferId !== transferId)]);
  return record;
}

export async function updateUgcTransferStatus(
  transferId: string,
  status: Extract<UgcTransferStatus, 'completed' | 'declined' | 'cancelled'>
): Promise<void> {
  const uid = await ensureGuestAuth();
  if (!uid) {
    throw new Error('Sign in to update this request.');
  }
  if (!ID_PATTERN.test(transferId)) {
    throw new Error('Invalid transfer reference.');
  }

  const now = new Date().toISOString();
  const payload: Record<string, string> = {
    status,
    updatedAt: now,
  };
  if (status === 'completed') {
    payload.settledAt = now;
  }

  try {
    await updateDoc(doc(db, UGC_TRANSFERS_COLLECTION, transferId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${UGC_TRANSFERS_COLLECTION}/${transferId}`);
  }

  const cached = loadLocalCache().map((t) =>
    t.transferId === transferId
      ? { ...t, status, updatedAt: now, ...(status === 'completed' ? { settledAt: now } : {}) }
      : t
  );
  saveLocalCache(cached);
}
