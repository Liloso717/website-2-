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
import {
  UgcBooking,
  UgcBookingRole,
  UgcBookingStatus,
  UgcPricingModel,
} from '../types';
import { computeUgcBookingFees, roundUsd } from '../utils/coreMetrics';

const UGC_BOOKINGS_COLLECTION = 'ugc_bookings';
const LOCAL_UGC_BOOKINGS_KEY = 'wclub_ugc_bookings_cache_v1';

function loadLocalBookingsFallback(): UgcBooking[] {
  try {
    const raw = localStorage.getItem(LOCAL_UGC_BOOKINGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalBookingsFallback(list: UgcBooking[]): void {
  try {
    localStorage.setItem(LOCAL_UGC_BOOKINGS_KEY, JSON.stringify(list.slice(0, 60)));
  } catch {
    // Ignore quota errors
  }
}

export function subscribeUgcBookings(
  onUpdate: (bookings: UgcBooking[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, UGC_BOOKINGS_COLLECTION),
    orderBy('createdAt', 'desc'),
    limit(80)
  );

  return onSnapshot(
    q,
    (snap) => {
      const remote: UgcBooking[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data() as UgcBooking;
        if (d && d.bookingId) {
          remote.push(d);
        }
      });
      saveLocalBookingsFallback(remote);
      onUpdate(remote);
    },
    (err) => {
      const cached = loadLocalBookingsFallback();
      if (cached.length > 0) {
        onUpdate(cached);
      }
      if (onError) onError(err);
    }
  );
}

export interface CreateUgcBookingInput {
  bookingRole: UgcBookingRole;
  ownerName: string;
  ownerHandle: string;
  ownerProfileId?: string;
  creatorProfileId: string;
  creatorName: string;
  creatorHandle: string;
  extraParticipants?: string[];
  campaignTitle: string;
  campaignDetails: string;
  deliverables: string;
  eventDate: string;
  pricingModel: UgcPricingModel;
  firmPriceUsd: number;
  splitPercentage: number;
  estimatedValueUsd: number;
  isVipBrand: boolean;
}

export async function createUgcBooking(input: CreateUgcBookingInput): Promise<UgcBooking> {
  const uid = await ensureGuestAuth();
  if (!uid) throw new Error('Sign in to create a UGC booking.');
  const now = new Date().toISOString();
  const bookingId = `ugc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const fees = computeUgcBookingFees({
    pricingModel: input.pricingModel,
    firmPriceUsd: input.firmPriceUsd,
    splitPercentage: input.splitPercentage,
    estimatedCampaignValueUsd: input.estimatedValueUsd,
    isVipBrand: input.isVipBrand,
  });

  const cleanOwnerHandle = input.ownerHandle.startsWith('@')
    ? input.ownerHandle.slice(0, 32)
    : `@${input.ownerHandle.replace(/^@+/, '').slice(0, 31)}`;
  const cleanCreatorHandle = input.creatorHandle.startsWith('@')
    ? input.creatorHandle.slice(0, 32)
    : `@${input.creatorHandle.replace(/^@+/, '').slice(0, 31)}`;

  const participants = Array.from(
    new Set(
      [
        cleanOwnerHandle,
        cleanCreatorHandle,
        ...(input.extraParticipants || []).map((p) => p.trim()).filter(Boolean),
      ].slice(0, 12)
    )
  );

  const record: UgcBooking = {
    bookingId,
    bookingRole: input.bookingRole,
    ownerName: input.ownerName.trim().slice(0, 60) || 'Brand Partner',
    ownerHandle: cleanOwnerHandle,
    ...(input.ownerProfileId ? { ownerProfileId: input.ownerProfileId.slice(0, 64) } : {}),
    creatorProfileId: input.creatorProfileId.slice(0, 64),
    creatorName: input.creatorName.trim().slice(0, 60),
    creatorHandle: cleanCreatorHandle,
    participants,
    campaignTitle: input.campaignTitle.trim().slice(0, 100),
    campaignDetails: input.campaignDetails.trim().slice(0, 600),
    deliverables: input.deliverables.trim().slice(0, 240),
    eventDate: input.eventDate.trim().slice(0, 20),
    pricingModel: input.pricingModel,
    firmPriceUsd: input.pricingModel === 'firm' ? roundUsd(input.firmPriceUsd) : 0,
    splitPercentage:
      input.pricingModel === 'percentage_split'
        ? Math.max(1, Math.min(95, Math.round(input.splitPercentage)))
        : 0,
    estimatedValueUsd: fees.grossValueUsd,
    platformFeeUsd: fees.platformServiceFeeUsd,
    agencyFeeUsd: fees.agencyFeeUsd,
    creatorNetUsd: fees.creatorNetUsd,
    isVipBrand: Boolean(input.isVipBrand),
    status: 'in_the_works',
    ownerUid: uid,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await setDoc(doc(db, UGC_BOOKINGS_COLLECTION, bookingId), record);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${UGC_BOOKINGS_COLLECTION}/${bookingId}`);
  }

  const cached = loadLocalBookingsFallback();
  saveLocalBookingsFallback([record, ...cached.filter((b) => b.bookingId !== bookingId)]);
  return record;
}

export async function updateUgcBookingStatus(
  bookingId: string,
  status: UgcBookingStatus
): Promise<void> {
  await ensureGuestAuth();
  const now = new Date().toISOString();
  const updatePayload: Record<string, string> = {
    status,
    updatedAt: now,
  };
  if (status === 'completed') {
    updatePayload.completedAt = now;
  }

  try {
    await updateDoc(doc(db, UGC_BOOKINGS_COLLECTION, bookingId), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${UGC_BOOKINGS_COLLECTION}/${bookingId}`);
  }

  const cached = loadLocalBookingsFallback().map((b) =>
    b.bookingId === bookingId ? { ...b, status, updatedAt: now, ...(status === 'completed' ? { completedAt: now } : {}) } : b
  );
  saveLocalBookingsFallback(cached);
}
