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
} from 'firebase/firestore';
import { db, ensureGuestAuth } from '../firebase';
import {
  AD_MAX_COUNT,
  AD_MAX_HOURS,
  AD_MAX_PRICE_USD,
  AD_MIN_COUNT,
  AD_MIN_HOURS,
  AD_TAKEOVER_TIER_USD,
  AD_TIERS,
  adMinTotalUsd,
  cleanAdBrandLink,
  type AdTierUsd,
} from '../config/advertise';

export interface AdRequestInput {
  name: string;
  contact: string;
  brandLink: string;
  packageId: string;
  packageName: string;
  tierUsd: AdTierUsd;
  priceUsd: number;
  adCount: number;
  durationHours: number;
  exclusiveTakeover: boolean;
  startDate: string;
  startTime: string;
  message: string;
}

/** Saves a paid-advertising request privately (admin-read only, see firestore.rules). */
export interface AdminAdRequestRecord extends AdRequestInput {
  requestId: string;
  startsAt: string;
  expiresAt: string;
  startsAtMs: number;
  expiresAtMs: number;
  status: string;
  createdAt: string;
}

/** Owner-only live feed of paid-ad requests (admin-read in firestore.rules). */
export function subscribeAdminAdRequests(
  onData: (requests: AdminAdRequestRecord[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(collection(db, 'ad_requests'), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(
        snapshot.docs.map((d) => ({
          ...(d.data() as Omit<AdminAdRequestRecord, 'requestId'>),
          requestId: d.id,
        }))
      );
    },
    (error) => {
      console.warn('Admin ad requests listener notice:', error);
      if (onError) onError(error);
    }
  );
}

export async function submitAdRequest(input: AdRequestInput): Promise<string> {
  const uid = await ensureGuestAuth();
  if (!uid) throw new Error('Sign-in unavailable — ad requests need an account.');
  if (!AD_TIERS.includes(input.tierUsd)) {
    throw new Error('Pick one of the official ad tiers: $500, $1,500, or $3,000.');
  }
  const exclusiveTakeover = input.tierUsd === AD_TAKEOVER_TIER_USD;
  const adCount = exclusiveTakeover ? 1 : Math.round(input.adCount);
  if (!Number.isFinite(adCount) || adCount < AD_MIN_COUNT || adCount > AD_MAX_COUNT) {
    throw new Error(`Pick ${AD_MIN_COUNT}–${AD_MAX_COUNT} ads.`);
  }
  const minTotal = adMinTotalUsd(input.tierUsd, adCount);
  const priceUsd = Math.round(input.priceUsd);
  if (!Number.isFinite(priceUsd) || priceUsd < minTotal || priceUsd > AD_MAX_PRICE_USD) {
    throw new Error(
      priceUsd > AD_MAX_PRICE_USD
        ? `Top amount is $${AD_MAX_PRICE_USD.toLocaleString()} — enter that or less.`
        : `Minimum for the $${input.tierUsd.toLocaleString()} tier is $${minTotal.toLocaleString()} firm.`
    );
  }
  const brandLink = cleanAdBrandLink(input.brandLink);
  if (!brandLink) {
    throw new Error('That brand link doesn’t look right — use a full link like https://yourbrand.com.');
  }
  const durationHours = Number(input.durationHours);
  if (!Number.isFinite(durationHours) || durationHours < AD_MIN_HOURS || durationHours > AD_MAX_HOURS) {
    throw new Error(`Ad space duration is ${AD_MAX_HOURS} hours maximum.`);
  }
  // Requested start must not be in the past; the stored window is what the
  // owner activates once payment is confirmed (expiresAt = start + duration).
  const startDate = input.startDate.trim();
  const startTime = input.startTime.trim();
  const hasStartDate = /^\d{4}-\d{2}-\d{2}$/.test(startDate);
  const hasStartTime = /^\d{2}:\d{2}$/.test(startTime);
  if (startDate && !hasStartDate) throw new Error('Pick a valid start date.');
  if (startTime && !hasStartTime) throw new Error('Pick a valid start time.');
  const nowMs = Date.now();
  let startsAtMs = nowMs;
  if (hasStartDate) {
    startsAtMs = Date.parse(`${startDate}T${hasStartTime ? startTime : '00:00'}:00`);
    if (!Number.isFinite(startsAtMs)) throw new Error('Pick a valid start date and time.');
    // A date with no time means sometime that day, so only a past day is rejected.
    const pastLimitMs = hasStartTime ? nowMs : nowMs - 24 * 60 * 60 * 1000;
    if (startsAtMs < pastLimitMs) {
      throw new Error('That start is in the past — pick a future date/time.');
    }
    if (!hasStartTime && startsAtMs < nowMs) startsAtMs = nowMs;
  } else if (hasStartTime) {
    const today = new Date(nowMs);
    const [hh, mm] = startTime.split(':').map(Number);
    const candidate = new Date(today.getFullYear(), today.getMonth(), today.getDate(), hh, mm).getTime();
    if (candidate < nowMs) throw new Error('That start time today has passed — pick a later time or a future date.');
    startsAtMs = candidate;
  }
  const expiresAtMs = startsAtMs + Math.round(durationHours * 60 * 60 * 1000);
  const requestId = `ad_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const record: Record<string, unknown> = {
    requestId,
    name: input.name.trim().slice(0, 100),
    contact: input.contact.trim().slice(0, 150),
    packageId: input.packageId.slice(0, 40),
    packageName: input.packageName.slice(0, 80),
    tierUsd: input.tierUsd,
    priceUsd,
    adCount,
    durationHours,
    exclusiveTakeover,
    startsAt: new Date(startsAtMs).toISOString().slice(0, 40),
    expiresAt: new Date(expiresAtMs).toISOString().slice(0, 40),
    startsAtMs,
    expiresAtMs,
    status: 'pending-payment',
    createdAt: new Date(nowMs).toISOString().slice(0, 40),
  };
  record.brandLink = brandLink;
  if (hasStartDate) record.startDate = startDate;
  if (hasStartTime) record.startTime = startTime;
  if (input.message.trim()) record.message = input.message.trim().slice(0, 500);
  await setDoc(doc(db, 'ad_requests', requestId), record);
  return requestId;
}
