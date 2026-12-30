/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { cleanAdLink } from './villaAds';

export interface AdRequestInput {
  name: string;
  contact: string;
  brandLink: string;
  packageId: string;
  packageName: string;
  priceUsd: number;
  message: string;
}

/** Saves a paid-advertising request privately (admin-read only, see firestore.rules). */
export async function submitAdRequest(input: AdRequestInput): Promise<string> {
  const requestId = `ad_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const record: Record<string, unknown> = {
    requestId,
    name: input.name.trim().slice(0, 100),
    contact: input.contact.trim().slice(0, 150),
    packageId: input.packageId.slice(0, 40),
    packageName: input.packageName.slice(0, 80),
    priceUsd: Math.max(1, Math.min(50000, Math.round(input.priceUsd))),
    status: 'pending-payment',
    createdAt: new Date().toISOString().slice(0, 40),
  };
  const link = cleanAdLink(input.brandLink);
  if (link) record.brandLink = link;
  if (input.message.trim()) record.message = input.message.trim().slice(0, 500);
  await setDoc(doc(db, 'ad_requests', requestId), record);
  return requestId;
}
