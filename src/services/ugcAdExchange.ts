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
  UgcAdChannel,
  UgcAdFormat,
  UgcAdOffer,
  UgcAdOfferStatus,
  UgcCampaignGoal,
  UgcCreatorRateCard,
  UgcUsageRights,
} from '../types';
import { roundUsd } from '../utils/coreMetrics';

const UGC_AD_OFFERS_COLLECTION = 'ugc_ad_offers';
const UGC_RATE_CARDS_COLLECTION = 'ugc_rate_cards';
const LOCAL_AD_OFFERS_KEY = 'wclub_ugc_ad_offers_v1';
const LOCAL_RATE_CARDS_KEY = 'wclub_ugc_rate_cards_v1';

function loadLocalArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function saveLocalArray<T>(key: string, list: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(list.slice(0, 80)));
  } catch {
    // Ignore storage quota errors
  }
}

export function sanitizeHandle(raw: string, fallback = '@partner'): string {
  const cleaned = raw.trim().replace(/^@+/, '').replace(/[^a-zA-Z0-9._-]/g, '');
  if (!cleaned) return fallback;
  return `@${cleaned.slice(0, 31)}`;
}

export function isValidSafeUrl(raw?: string): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  return /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(trimmed) && trimmed.length <= 320;
}

export function computeOfferEconomics(params: {
  offerBidUsd: number;
  expectedViews: number;
  isVipBrand: boolean;
}) {
  const bid = Math.max(25, roundUsd(params.offerBidUsd));
  const views = Math.max(100, Math.round(params.expectedViews));
  const impliedCpmUsd = roundUsd((bid / views) * 1000);
  // Agentio-style transparent marketplace fee: VIP pays 5% agency fee only; standard pays 10%
  const feeRate = params.isVipBrand ? 0.05 : 0.1;
  const platformFeeUsd = roundUsd(bid * feeRate);
  const creatorNetUsd = Math.max(0, roundUsd(bid - platformFeeUsd));
  return {
    offerBidUsd: bid,
    expectedViews: views,
    impliedCpmUsd,
    platformFeeUsd,
    creatorNetUsd,
  };
}

export function subscribeUgcAdOffers(
  onUpdate: (offers: UgcAdOffer[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, UGC_AD_OFFERS_COLLECTION),
    orderBy('createdAt', 'desc'),
    limit(80)
  );

  return onSnapshot(
    q,
    (snap) => {
      const items: UgcAdOffer[] = [];
      snap.forEach((docSnap) => {
        const data = docSnap.data() as UgcAdOffer;
        if (data && data.offerId) {
          items.push(data);
        }
      });
      saveLocalArray(LOCAL_AD_OFFERS_KEY, items);
      onUpdate(items);
    },
    (err) => {
      const cached = loadLocalArray<UgcAdOffer>(LOCAL_AD_OFFERS_KEY);
      if (cached.length > 0) {
        onUpdate(cached);
      }
      if (onError) onError(err);
    }
  );
}

export function subscribeUgcRateCards(
  onUpdate: (cards: UgcCreatorRateCard[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, UGC_RATE_CARDS_COLLECTION),
    orderBy('updatedAt', 'desc'),
    limit(80)
  );

  return onSnapshot(
    q,
    (snap) => {
      const items: UgcCreatorRateCard[] = [];
      snap.forEach((docSnap) => {
        const data = docSnap.data() as UgcCreatorRateCard;
        if (data && data.profileId) {
          items.push(data);
        }
      });
      saveLocalArray(LOCAL_RATE_CARDS_KEY, items);
      onUpdate(items);
    },
    (err) => {
      const cached = loadLocalArray<UgcCreatorRateCard>(LOCAL_RATE_CARDS_KEY);
      if (cached.length > 0) {
        onUpdate(cached);
      }
      if (onError) onError(err);
    }
  );
}

export interface CreateUgcAdOfferInput {
  brandName: string;
  brandHandle: string;
  brandProfileId?: string;
  creatorProfileId: string;
  creatorName: string;
  creatorHandle: string;
  campaignTitle: string;
  campaignGoal: UgcCampaignGoal;
  channel: UgcAdChannel;
  adFormat: UgcAdFormat;
  usageRights: UgcUsageRights;
  briefSummary: string;
  talkingPoints: string[];
  offerBidUsd: number;
  expectedViews: number;
  launchDate: string;
  isVipBrand: boolean;
}

export async function createUgcAdOffer(input: CreateUgcAdOfferInput): Promise<UgcAdOffer> {
  const uid = await ensureGuestAuth();
  if (!uid) throw new Error('Sign in to post a UGC deal.');
  const now = new Date().toISOString();
  const offerId = `ad_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const econ = computeOfferEconomics({
    offerBidUsd: input.offerBidUsd,
    expectedViews: input.expectedViews,
    isVipBrand: input.isVipBrand,
  });

  const cleanTalkingPoints = input.talkingPoints
    .map((pt) => pt.trim().slice(0, 140))
    .filter(Boolean)
    .slice(0, 6);

  const record: UgcAdOffer = {
    offerId,
    brandName: input.brandName.trim().slice(0, 60) || 'Brand Partner',
    brandHandle: sanitizeHandle(input.brandHandle, '@brandpartner'),
    ...(input.brandProfileId ? { brandProfileId: input.brandProfileId.slice(0, 64) } : {}),
    creatorProfileId: input.creatorProfileId.slice(0, 64),
    creatorName: input.creatorName.trim().slice(0, 60),
    creatorHandle: sanitizeHandle(input.creatorHandle, '@creator'),
    campaignTitle: input.campaignTitle.trim().slice(0, 100),
    campaignGoal: input.campaignGoal,
    channel: input.channel,
    adFormat: input.adFormat,
    usageRights: input.usageRights,
    briefSummary: input.briefSummary.trim().slice(0, 600),
    talkingPoints: cleanTalkingPoints,
    checkedTalkingPoints: [],
    offerBidUsd: econ.offerBidUsd,
    expectedViews: econ.expectedViews,
    impliedCpmUsd: econ.impliedCpmUsd,
    platformFeeUsd: econ.platformFeeUsd,
    creatorNetUsd: econ.creatorNetUsd,
    launchDate: input.launchDate.trim().slice(0, 20),
    status: 'offer_sent',
    // No payment has happened yet; escrow state is never client-minted.
    payoutStatus: 'escrow_pending',
    ownerUid: uid,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await setDoc(doc(db, UGC_AD_OFFERS_COLLECTION, offerId), record);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${UGC_AD_OFFERS_COLLECTION}/${offerId}`);
  }

  const cached = loadLocalArray<UgcAdOffer>(LOCAL_AD_OFFERS_KEY);
  saveLocalArray(LOCAL_AD_OFFERS_KEY, [record, ...cached.filter((o) => o.offerId !== offerId)]);
  return record;
}

export async function respondToUgcAdOffer(params: {
  offerId: string;
  action: 'accept' | 'counter' | 'decline';
  counterBidUsd?: number;
  counterNote?: string;
}): Promise<void> {
  await ensureGuestAuth();
  const now = new Date().toISOString();
  const nextStatus: UgcAdOfferStatus =
    params.action === 'accept'
      ? 'accepted'
      : params.action === 'counter'
        ? 'countered'
        : 'declined';

  const payload: Record<string, unknown> = {
    status: nextStatus,
    updatedAt: now,
  };

  if (params.action === 'counter' && params.counterBidUsd) {
    payload.counterBidUsd = Math.max(25, roundUsd(params.counterBidUsd));
    if (params.counterNote?.trim()) {
      payload.counterNote = params.counterNote.trim().slice(0, 300);
    }
  }

  try {
    await updateDoc(doc(db, UGC_AD_OFFERS_COLLECTION, params.offerId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${UGC_AD_OFFERS_COLLECTION}/${params.offerId}`);
  }

  const cached = loadLocalArray<UgcAdOffer>(LOCAL_AD_OFFERS_KEY).map((o) =>
    o.offerId === params.offerId ? ({ ...o, ...payload } as UgcAdOffer) : o
  );
  saveLocalArray(LOCAL_AD_OFFERS_KEY, cached);
}

export async function acceptCounterOfferBid(params: {
  offerId: string;
  acceptedBidUsd: number;
  expectedViews: number;
  isVipBrand: boolean;
}): Promise<void> {
  await ensureGuestAuth();
  const now = new Date().toISOString();
  const econ = computeOfferEconomics({
    offerBidUsd: params.acceptedBidUsd,
    expectedViews: params.expectedViews,
    isVipBrand: params.isVipBrand,
  });

  const payload = {
    status: 'accepted' as const,
    offerBidUsd: econ.offerBidUsd,
    impliedCpmUsd: econ.impliedCpmUsd,
    platformFeeUsd: econ.platformFeeUsd,
    creatorNetUsd: econ.creatorNetUsd,
    updatedAt: now,
  };

  try {
    await updateDoc(doc(db, UGC_AD_OFFERS_COLLECTION, params.offerId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${UGC_AD_OFFERS_COLLECTION}/${params.offerId}`);
  }

  const cached = loadLocalArray<UgcAdOffer>(LOCAL_AD_OFFERS_KEY).map((o) =>
    o.offerId === params.offerId ? { ...o, ...payload } : o
  );
  saveLocalArray(LOCAL_AD_OFFERS_KEY, cached);
}

export async function submitUgcAdDraft(params: {
  offerId: string;
  draftUrl: string;
  draftNote?: string;
  checkedTalkingPoints: string[];
}): Promise<void> {
  await ensureGuestAuth();
  const now = new Date().toISOString();
  const payload: Record<string, unknown> = {
    status: 'draft_submitted',
    draftUrl: params.draftUrl.trim().slice(0, 320),
    checkedTalkingPoints: params.checkedTalkingPoints
      .map((pt) => pt.trim().slice(0, 140))
      .filter(Boolean)
      .slice(0, 6),
    updatedAt: now,
  };
  if (params.draftNote?.trim()) {
    payload.draftNote = params.draftNote.trim().slice(0, 400);
  }

  try {
    await updateDoc(doc(db, UGC_AD_OFFERS_COLLECTION, params.offerId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${UGC_AD_OFFERS_COLLECTION}/${params.offerId}`);
  }

  const cached = loadLocalArray<UgcAdOffer>(LOCAL_AD_OFFERS_KEY).map((o) =>
    o.offerId === params.offerId ? ({ ...o, ...payload } as UgcAdOffer) : o
  );
  saveLocalArray(LOCAL_AD_OFFERS_KEY, cached);
}

export async function reviewUgcAdDraft(params: {
  offerId: string;
  decision: 'request_revision' | 'approve_live' | 'release_payout';
  revisionNote?: string;
  livePostUrl?: string;
  actualViews?: number;
  attributedConversions?: number;
  attributedRevenueUsd?: number;
}): Promise<void> {
  await ensureGuestAuth();
  const now = new Date().toISOString();
  const payload: Record<string, unknown> = {
    updatedAt: now,
  };

  if (params.decision === 'request_revision') {
    payload.status = 'revision_requested';
    payload.revisionNote = (params.revisionNote || 'Please align cut with brief checklist.').trim().slice(0, 400);
  } else if (params.decision === 'approve_live') {
    payload.status = 'approved_live';
    if (params.livePostUrl?.trim()) {
      payload.livePostUrl = params.livePostUrl.trim().slice(0, 320);
    }
  } else {
    // Admin-only in firestore.rules: payout release follows real payment.
    payload.status = 'paid_out';
    payload.payoutStatus = 'auto_released';
    payload.paidOutAt = now;
    if (params.livePostUrl?.trim()) {
      payload.livePostUrl = params.livePostUrl.trim().slice(0, 320);
    }
    if (typeof params.actualViews === 'number' && params.actualViews >= 0) {
      payload.actualViews = Math.round(params.actualViews);
    }
    if (typeof params.attributedConversions === 'number' && params.attributedConversions >= 0) {
      payload.attributedConversions = Math.round(params.attributedConversions);
    }
    if (typeof params.attributedRevenueUsd === 'number' && params.attributedRevenueUsd >= 0) {
      payload.attributedRevenueUsd = roundUsd(params.attributedRevenueUsd);
    }
  }

  try {
    await updateDoc(doc(db, UGC_AD_OFFERS_COLLECTION, params.offerId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${UGC_AD_OFFERS_COLLECTION}/${params.offerId}`);
  }

  const cached = loadLocalArray<UgcAdOffer>(LOCAL_AD_OFFERS_KEY).map((o) =>
    o.offerId === params.offerId ? ({ ...o, ...payload } as UgcAdOffer) : o
  );
  saveLocalArray(LOCAL_AD_OFFERS_KEY, cached);
}

export async function logUgcAdAttribution(params: {
  offerId: string;
  livePostUrl?: string;
  actualViews: number;
  attributedConversions: number;
  attributedRevenueUsd: number;
}): Promise<void> {
  await ensureGuestAuth();
  const now = new Date().toISOString();
  const payload: Record<string, unknown> = {
    actualViews: Math.max(0, Math.round(params.actualViews)),
    attributedConversions: Math.max(0, Math.round(params.attributedConversions)),
    attributedRevenueUsd: Math.max(0, roundUsd(params.attributedRevenueUsd)),
    updatedAt: now,
  };
  if (params.livePostUrl?.trim()) {
    payload.livePostUrl = params.livePostUrl.trim().slice(0, 320);
  }

  try {
    await updateDoc(doc(db, UGC_AD_OFFERS_COLLECTION, params.offerId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${UGC_AD_OFFERS_COLLECTION}/${params.offerId}`);
  }

  const cached = loadLocalArray<UgcAdOffer>(LOCAL_AD_OFFERS_KEY).map((o) =>
    o.offerId === params.offerId ? ({ ...o, ...payload } as UgcAdOffer) : o
  );
  saveLocalArray(LOCAL_AD_OFFERS_KEY, cached);
}

export interface UpsertRateCardInput {
  profileId: string;
  creatorName: string;
  creatorHandle: string;
  primaryChannel: UgcAdChannel;
  avgViewsPerPost: number;
  engagementRatePct: number;
  baseRateUsd: number;
  whitelistingAddOnUsd: number;
  turnaroundHours: number;
  categories: string[];
  verifiedChannelUrl?: string;
  autoAcceptFloorUsd?: number;
  openForOffers: boolean;
}

export async function upsertUgcRateCard(input: UpsertRateCardInput): Promise<UgcCreatorRateCard> {
  const uid = await ensureGuestAuth();
  if (!uid) throw new Error('Sign in to save a rate card.');
  const now = new Date().toISOString();
  const views = Math.max(500, Math.round(input.avgViewsPerPost));
  const baseRate = Math.max(25, roundUsd(input.baseRateUsd));
  const targetCpmUsd = Math.max(1, roundUsd((baseRate / views) * 1000));

  const record: UgcCreatorRateCard = {
    profileId: input.profileId.slice(0, 64),
    creatorName: input.creatorName.trim().slice(0, 60),
    creatorHandle: sanitizeHandle(input.creatorHandle, '@creator'),
    primaryChannel: input.primaryChannel,
    avgViewsPerPost: views,
    engagementRatePct: Math.max(0, Math.min(100, Number(input.engagementRatePct.toFixed(1)))),
    baseRateUsd: baseRate,
    targetCpmUsd,
    whitelistingAddOnUsd: Math.max(0, roundUsd(input.whitelistingAddOnUsd)),
    turnaroundHours: Math.max(12, Math.min(720, Math.round(input.turnaroundHours))),
    categories: input.categories
      .map((c) => c.trim().slice(0, 40))
      .filter(Boolean)
      .slice(0, 6),
    ...(input.verifiedChannelUrl?.trim()
      ? { verifiedChannelUrl: input.verifiedChannelUrl.trim().slice(0, 320) }
      : {}),
    ...(typeof input.autoAcceptFloorUsd === 'number' && input.autoAcceptFloorUsd > 0
      ? { autoAcceptFloorUsd: roundUsd(input.autoAcceptFloorUsd) }
      : {}),
    openForOffers: Boolean(input.openForOffers),
    ownerUid: uid,
    updatedAt: now,
  };

  try {
    await setDoc(doc(db, UGC_RATE_CARDS_COLLECTION, record.profileId), record);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${UGC_RATE_CARDS_COLLECTION}/${record.profileId}`);
  }

  const cached = loadLocalArray<UgcCreatorRateCard>(LOCAL_RATE_CARDS_KEY);
  saveLocalArray(LOCAL_RATE_CARDS_KEY, [
    record,
    ...cached.filter((c) => c.profileId !== record.profileId),
  ]);
  return record;
}
