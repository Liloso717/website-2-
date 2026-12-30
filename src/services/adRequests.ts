/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { cleanAdLink } from './villaAds';
import {
  AD_MAX_COUNT,
  AD_MAX_HOURS,
  AD_MIN_COUNT,
  AD_MIN_HOURS,
  AD_TAKEOVER_TIER_USD,
  AD_TIERS,
  adMinTotalUsd,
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
export async function submitAdRequest(input: AdRequestInput): Promise<string> {
  if (!AD_TIERS.includes(input.tierUsd)) {
    throw new Error('Pick one of the official ad tiers: $500, $1,500, or $3,000.');
  }
  const exclusiveTakeover = input.tierUsd === AD_TAKEOVER_TIER_USD;
  const adCount = exclusiveTakeover ? 1 : Math.round(input.adCount);
  if (!Number.isFinite(adCount) || adCount < AD_MIN_COUNT || adCount > AD_MAX_COUNT) {
    throw new Error(`Pick ${AD_MIN_COUNT}–${AD_MAX_COUNT} ads.`);
  }
  const minTotal = adMinTotalUsd(input.tierUsd, adCount);
  if (!Number.isFinite(input.priceUsd) || input.priceUsd < minTotal) {
    throw new Error(`Minimum for the $${input.tierUsd.toLocaleString()} tier is $${minTotal.toLocaleString()} firm.`);
  }
  const durationHours = Number(input.durationHours);
  if (!Number.isFinite(durationHours) || durationHours < AD_MIN_HOURS || durationHours > AD_MAX_HOURS) {
    throw new Error(`Ad space duration is ${AD_MAX_HOURS} hours maximum.`);
  }
  const requestId = `ad_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const record: Record<string, unknown> = {
    requestId,
    name: input.name.trim().slice(0, 100),
    contact: input.contact.trim().slice(0, 150),
    packageId: input.packageId.slice(0, 40),
    packageName: input.packageName.slice(0, 80),
    tierUsd: input.tierUsd,
    priceUsd: Math.max(minTotal, Math.min(50000, Math.round(input.priceUsd))),
    adCount,
    durationHours,
    exclusiveTakeover,
    status: 'pending-payment',
    createdAt: new Date().toISOString().slice(0, 40),
  };
  const link = cleanAdLink(input.brandLink);
  if (link) record.brandLink = link;
  if (/^\d{4}-\d{2}-\d{2}$/.test(input.startDate.trim())) record.startDate = input.startDate.trim();
  if (/^\d{2}:\d{2}$/.test(input.startTime.trim())) record.startTime = input.startTime.trim();
  if (input.message.trim()) record.message = input.message.trim().slice(0, 500);
  await setDoc(doc(db, 'ad_requests', requestId), record);
  return requestId;
}
