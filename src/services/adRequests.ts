/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { cleanAdLink } from './villaAds';
import { AD_MAX_COUNT, AD_MAX_DAYS, AD_MIN_COUNT, AD_MIN_DAYS, AD_MIN_PRICE_USD, adMinTotalUsd } from '../config/advertise';

export interface AdRequestInput {
  name: string;
  contact: string;
  brandLink: string;
  packageId: string;
  packageName: string;
  priceUsd: number;
  adCount: number;
  days: number;
  startDate: string;
  startTime: string;
  message: string;
}

/** Saves a paid-advertising request privately (admin-read only, see firestore.rules). */
export async function submitAdRequest(input: AdRequestInput): Promise<string> {
  const adCount = Math.round(input.adCount);
  if (!Number.isFinite(adCount) || adCount < AD_MIN_COUNT || adCount > AD_MAX_COUNT) {
    throw new Error(`Pick ${AD_MIN_COUNT}–${AD_MAX_COUNT} ads.`);
  }
  if (!Number.isFinite(input.priceUsd) || input.priceUsd < adMinTotalUsd(adCount)) {
    throw new Error(`Flexible pricing — $${AD_MIN_PRICE_USD.toLocaleString()} per ad minimum, firm.`);
  }
  const days = Math.round(input.days);
  if (!Number.isFinite(days) || days < AD_MIN_DAYS || days > AD_MAX_DAYS) {
    throw new Error(`Pick ${AD_MIN_DAYS}–${AD_MAX_DAYS} days — flexible, your call.`);
  }
  const requestId = `ad_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const record: Record<string, unknown> = {
    requestId,
    name: input.name.trim().slice(0, 100),
    contact: input.contact.trim().slice(0, 150),
    packageId: input.packageId.slice(0, 40),
    packageName: input.packageName.slice(0, 80),
    priceUsd: Math.max(adMinTotalUsd(adCount), Math.min(50000, Math.round(input.priceUsd))),
    adCount,
    days,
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
