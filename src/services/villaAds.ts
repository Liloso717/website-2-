/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { collection, deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { getVillaAdSpace, type VillaAd, type VillaAdSpaceId } from '../room3d/adSpaces';

/** Matches the limit in firestore.rules */
export const VILLA_AD_IMAGE_MAX_CHARS = 400_000;

function todayKey(): string {
  const now = new Date();
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

export const isVillaAdOver = (ad: VillaAd): boolean => Boolean(ad.endsOn && ad.endsOn < todayKey());

/** Only ordinary web links, so an ad can't carry anything else */
export function cleanAdLink(raw: string): string | undefined {
  const text = raw.trim();
  if (!text) return undefined;
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    if (!/^https?:$/.test(url.protocol) || !url.hostname.includes('.')) return undefined;
    return url.toString().slice(0, 240);
  } catch {
    return undefined;
  }
}

/** Every ad that's up, including ones past their last day, so the owner can see them. */
export function watchVillaAds(onData: (ads: VillaAd[]) => void, onError?: () => void): () => void {
  return onSnapshot(
    collection(db, 'villa_ads'),
    (snapshot) =>
      onData(
        snapshot.docs
          .map((d) => ({ ...(d.data() as VillaAd), spaceId: d.id as VillaAdSpaceId }))
          .filter((ad) => getVillaAdSpace(ad.spaceId) && ad.brandName)
      ),
    () => onError?.()
  );
}

/** Puts an ad up in place of whatever was there. Only the owner's account is allowed to. */
export async function putUpVillaAd(ad: Omit<VillaAd, 'updatedAt'>): Promise<void> {
  // Firestore won't take a field that's there but undefined
  const record = Object.fromEntries(
    Object.entries({ ...ad, updatedAt: new Date().toISOString() }).filter(([, value]) => value)
  );
  await setDoc(doc(db, 'villa_ads', ad.spaceId), record);
}

export async function takeDownVillaAd(spaceId: VillaAdSpaceId): Promise<void> {
  await deleteDoc(doc(db, 'villa_ads', spaceId));
}
