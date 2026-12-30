/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, ensureGuestAuth, handleFirestoreError, OperationType } from '../firebase';
import { ListenerProfile } from '../types';

export type LoyaltyTierId = 'bronze' | 'silver' | 'gold' | 'platinum';

export interface LoyaltyTierDefinition {
  id: LoyaltyTierId;
  name: string;
  minLifetimePoints: number;
  multiplier: number;
  multiplierLabel: string;
  dailyCheckInBonus: number;
  merchDiscountLabel: string;
  accentHex: string;
  surfaceClass: string;
  perks: string[];
}

export const LOYALTY_TIERS: LoyaltyTierDefinition[] = [
  {
    id: 'bronze',
    name: 'Bronze Member',
    minLifetimePoints: 0,
    multiplier: 1.0,
    multiplierLabel: '1.0× pts',
    dailyCheckInBonus: 50,
    merchDiscountLabel: '5% unlockable',
    accentHex: '#B45309',
    surfaceClass: 'bg-amber-50/70 border-amber-200 text-amber-900',
    perks: [
      'Earn Club Points on streams, check-ins & trivia',
      'Redeem points for Virtual W’s packs & 24h Ad-Free passes',
      'Access member-only 10% IRL merch vouchers',
    ],
  },
  {
    id: 'silver',
    name: 'Silver VIP',
    minLifetimePoints: 500,
    multiplier: 1.25,
    multiplierLabel: '1.25× pts',
    dailyCheckInBonus: 75,
    merchDiscountLabel: '10–20% vouchers',
    accentHex: '#475569',
    surfaceClass: 'bg-slate-100 border-slate-300 text-slate-900',
    perks: [
      '1.25× loyalty points earn rate across music & quests',
      'Priority Radio Track Request voucher unlocks',
      '20% off physical Vinyl, Cassette Tape & CD drops',
    ],
  },
  {
    id: 'gold',
    name: 'Gold Reserve',
    minLifetimePoints: 1500,
    multiplier: 1.5,
    multiplierLabel: '1.5× pts',
    dailyCheckInBonus: 110,
    merchDiscountLabel: '20% + Signed',
    accentHex: '#CA8A04',
    surfaceClass: 'bg-yellow-50/80 border-yellow-300 text-yellow-950',
    perks: [
      '1.5× loyalty points multiplier on every check-in & stream',
      'Unlock Unreleased Demo & Stems Vault access keys',
      'Eligible for Signed Physical Merch / Vinyl upgrades',
    ],
  },
  {
    id: 'platinum',
    name: 'Platinum Founder',
    minLifetimePoints: 4000,
    multiplier: 2.0,
    multiplierLabel: '2.0× pts',
    dailyCheckInBonus: 150,
    merchDiscountLabel: '25% + VIP Pass',
    accentHex: '#0F172A',
    surfaceClass: 'bg-slate-900 border-slate-700 text-white',
    perks: [
      '2.0× maximum points multiplier across the entire club',
      'Redeem VIP Guestlist & Soundcheck (+1) concert passes',
      'First-access reserve on limited physical editions & collabs',
    ],
  },
];

export type LoyaltyRewardCategory = 'virtual' | 'merch' | 'vip';

export interface LoyaltyRewardItem {
  id: string;
  title: string;
  subtitle: string;
  category: LoyaltyRewardCategory;
  pointsCost: number;
  minTier: LoyaltyTierId;
  voucherPrefix: string;
  fulfillmentNote: string;
  instantWsGrant?: number;
  instantAdFreeHours?: number;
  repeatable?: boolean;
}

export const LOYALTY_REWARDS_CATALOG: LoyaltyRewardItem[] = [
  {
    id: 'ws_pack_250',
    title: "+250 Virtual W's Pack",
    subtitle: "Instant deposit into your Dress-Up Avatar W's wallet for small & mid virtual items.",
    category: 'virtual',
    pointsCost: 75,
    minTier: 'bronze',
    voucherPrefix: 'WCB-WS250',
    fulfillmentNote: "Credited immediately to your Dress-Up Avatar W's balance.",
    instantWsGrant: 250,
    repeatable: true,
  },
  {
    id: 'ad_free_24h',
    title: '24h Ad-Free Club Pass',
    subtitle: 'Hide all sponsor frames, radio ad strips & wardrobe ads across the site for 24 hours.',
    category: 'virtual',
    pointsCost: 120,
    minTier: 'bronze',
    voucherPrefix: 'WCB-ADFREE',
    fulfillmentNote: 'Activated immediately across Sponsor Frame, Radio & Fitcheck.',
    instantAdFreeHours: 24,
    repeatable: true,
  },
  {
    id: 'merch_10_off',
    title: '10% Off IRL Merch Voucher',
    subtitle: 'Verified discount code valid on any IRL hoodie, tee, or physical music drop.',
    category: 'merch',
    pointsCost: 150,
    minTier: 'bronze',
    voucherPrefix: 'WCB-10OFF',
    fulfillmentNote: 'Apply voucher code at IRL Merch or Order Slip checkout.',
    repeatable: true,
  },
  {
    id: 'radio_priority_req',
    title: 'Priority Radio Track Request',
    subtitle: 'Jump the queue and pin your favorite track request in the live WClub rotation.',
    category: 'vip',
    pointsCost: 200,
    minTier: 'bronze',
    voucherPrefix: 'WCB-RADIO',
    fulfillmentNote: 'Share voucher code in WClub Social or Radio Chat to pin your request.',
    repeatable: true,
  },
  {
    id: 'ws_grail_1000',
    title: "+1,000 Virtual W's Grail Pack",
    subtitle: "Major W's top-up toward high-priced luxury virtual grails (950–12,500 W's).",
    category: 'virtual',
    pointsCost: 250,
    minTier: 'bronze',
    voucherPrefix: 'WCB-WS1K',
    fulfillmentNote: "Credited immediately to your Dress-Up Avatar W's balance.",
    instantWsGrant: 1000,
    repeatable: true,
  },
  {
    id: 'physical_media_20_off',
    title: '20% Off IRL Vinyl, Tape & CD',
    subtitle: 'Save 20% on physical 180g vinyl records, cassette tapes, and jewel-case CDs.',
    category: 'merch',
    pointsCost: 400,
    minTier: 'silver',
    voucherPrefix: 'WCB-20MEDIA',
    fulfillmentNote: 'Valid on physical Vinyl, Cassette Tape & CD orders in Merch.',
    repeatable: true,
  },
  {
    id: 'unreleased_stems_key',
    title: 'Unreleased Demo & Stems Key',
    subtitle: 'Unlock private vault access for bonus demos, instrumentals & producer stems.',
    category: 'vip',
    pointsCost: 600,
    minTier: 'gold',
    voucherPrefix: 'WCB-VAULT',
    fulfillmentNote: 'Submit your voucher code via Member Vault or Book Me DM for access.',
    repeatable: false,
  },
  {
    id: 'signed_edition_upgrade',
    title: 'Signed Physical Merch Upgrade',
    subtitle: 'Hand-signed vinyl jacket, CD booklet, or numbered hang-tag on your next IRL order.',
    category: 'merch',
    pointsCost: 1200,
    minTier: 'gold',
    voucherPrefix: 'WCB-SIGNED',
    fulfillmentNote: 'Include voucher code in order notes for hand-signed fulfillment.',
    repeatable: true,
  },
  {
    id: 'vip_guestlist_pass',
    title: 'VIP Guestlist & Soundcheck (+1)',
    subtitle: 'Two guestlist spots with early soundcheck access at an upcoming live tour stop.',
    category: 'vip',
    pointsCost: 2500,
    minTier: 'platinum',
    voucherPrefix: 'WCB-VIPPASS',
    fulfillmentNote: 'Present code when reserving a tour stop in Live Calendar / Book Me.',
    repeatable: false,
  },
];

export interface LoyaltyRedemptionRecord {
  redemptionId: string;
  profileId: string;
  holderName: string;
  holderHandle: string;
  rewardId: string;
  rewardTitle: string;
  pointsCost: number;
  voucherCode: string;
  note?: string;
  ownerUid?: string;
  createdAt: string;
}

const LOCAL_REDEMPTIONS_KEY = 'wcb_loyalty_redemptions_v1';

const TIER_ORDER: LoyaltyTierId[] = ['bronze', 'silver', 'gold', 'platinum'];

export function getTierRankIndex(tierId: LoyaltyTierId): number {
  return TIER_ORDER.indexOf(tierId);
}

export function isTierUnlocked(
  currentTierId: LoyaltyTierId,
  requiredTierId: LoyaltyTierId
): boolean {
  return getTierRankIndex(currentTierId) >= getTierRankIndex(requiredTierId);
}

export interface LoyaltyStatusSummary {
  availablePoints: number;
  pointsSpent: number;
  lifetimePoints: number;
  currentTier: LoyaltyTierDefinition;
  nextTier: LoyaltyTierDefinition | null;
  pointsToNextTier: number;
  progressPercent: number;
  streakDays: number;
  referralsCount: number;
}

export function computeLoyaltyStatus(
  profile: ListenerProfile | null
): LoyaltyStatusSummary {
  const availablePoints = Math.max(
    0,
    Math.round(
      profile?.clubPoints ?? (profile ? Math.round((profile.xpScore || 0) * 1.25) : 0)
    )
  );
  const pointsSpent = Math.max(0, Math.round(profile?.pointsSpent ?? 0));
  const lifetimePoints = availablePoints + pointsSpent;

  let currentTier = LOYALTY_TIERS[0];
  let nextTier: LoyaltyTierDefinition | null = LOYALTY_TIERS[1];

  for (let i = 0; i < LOYALTY_TIERS.length; i++) {
    if (lifetimePoints >= LOYALTY_TIERS[i].minLifetimePoints) {
      currentTier = LOYALTY_TIERS[i];
      nextTier = LOYALTY_TIERS[i + 1] ?? null;
    }
  }

  const pointsToNextTier = nextTier
    ? Math.max(0, nextTier.minLifetimePoints - lifetimePoints)
    : 0;

  let progressPercent = 100;
  if (nextTier) {
    const span = Math.max(1, nextTier.minLifetimePoints - currentTier.minLifetimePoints);
    const progressed = Math.max(0, lifetimePoints - currentTier.minLifetimePoints);
    progressPercent = Math.min(100, Math.round((progressed / span) * 100));
  }

  return {
    availablePoints,
    pointsSpent,
    lifetimePoints,
    currentTier,
    nextTier,
    pointsToNextTier,
    progressPercent,
    streakDays: Math.max(1, profile?.streakDays ?? 1),
    referralsCount: Math.max(0, profile?.referralCount ?? 0),
  };
}

export function generateVoucherCode(prefix: string): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `${prefix}-${suffix}`.slice(0, 32);
}

export function loadLocalRedemptions(profileId?: string): LoyaltyRedemptionRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_REDEMPTIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const list = parsed as LoyaltyRedemptionRecord[];
    return profileId ? list.filter((r) => r.profileId === profileId) : list;
  } catch {
    return [];
  }
}

export function saveLocalRedemption(record: LoyaltyRedemptionRecord): LoyaltyRedemptionRecord[] {
  if (typeof window === 'undefined') return [record];
  try {
    const existing = loadLocalRedemptions();
    const deduped = [
      record,
      ...existing.filter((r) => r.redemptionId !== record.redemptionId),
    ].slice(0, 40);
    window.localStorage.setItem(LOCAL_REDEMPTIONS_KEY, JSON.stringify(deduped));
    return deduped;
  } catch {
    return [record];
  }
}

function sanitizeId(raw: string, fallback: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 64);
  return cleaned.length > 0 ? cleaned : fallback;
}

export async function createRewardRedemptionInFirestore(
  record: LoyaltyRedemptionRecord
): Promise<void> {
  const ownerUid = await ensureGuestAuth();
  if (!ownerUid) throw new Error('Sign-in unavailable — vouchers need an account.');
  const safeDocId = sanitizeId(
    record.redemptionId,
    `red_${Date.now().toString(36)}`
  );
  const safeProfileId = sanitizeId(record.profileId, 'guest_member');
  const payload = {
    profileId: safeProfileId,
    holderName: (record.holderName || 'W Club Member').trim().slice(0, 50) || 'W Club Member',
    holderHandle: (record.holderHandle || '@member').trim().slice(0, 32) || '@member',
    rewardId: record.rewardId.trim().slice(0, 48),
    rewardTitle: record.rewardTitle.trim().slice(0, 120),
    pointsCost: Math.max(50, Math.min(100000, Math.round(record.pointsCost))),
    voucherCode: record.voucherCode.trim().slice(0, 32),
    ...(record.note ? { note: record.note.trim().slice(0, 240) } : {}),
    ownerUid,
    createdAt: (record.createdAt || new Date().toISOString()).slice(0, 40),
  };

  try {
    await setDoc(doc(db, 'reward_redemptions', safeDocId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reward_redemptions/${safeDocId}`);
  }
}

export async function fetchUserRewardRedemptions(
  profileId: string
): Promise<LoyaltyRedemptionRecord[]> {
  const cleanId = sanitizeId(profileId, '');
  const local = loadLocalRedemptions(cleanId || undefined);
  if (!cleanId) return local;

  const ownerUid = await ensureGuestAuth();
  if (!ownerUid) return local;
  try {
    const q = query(
      collection(db, 'reward_redemptions'),
      where('ownerUid', '==', ownerUid),
      limit(25)
    );
    const snap = await getDocs(q);
    const remote: LoyaltyRedemptionRecord[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        redemptionId: d.id,
        profileId: String(data.profileId || cleanId),
        holderName: String(data.holderName || 'Member'),
        holderHandle: String(data.holderHandle || '@member'),
        rewardId: String(data.rewardId || ''),
        rewardTitle: String(data.rewardTitle || 'Reward'),
        pointsCost: Number(data.pointsCost || 0),
        voucherCode: String(data.voucherCode || ''),
        note: typeof data.note === 'string' ? data.note : undefined,
        createdAt: String(data.createdAt || ''),
      };
    });

    const mergedMap = new Map<string, LoyaltyRedemptionRecord>();
    for (const item of [...remote, ...local]) {
      mergedMap.set(item.redemptionId, item);
    }
    return Array.from(mergedMap.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  } catch {
    // Fallback gracefully to local cache if composite index or network is unavailable
    try {
      const fallbackQ = query(
        collection(db, 'reward_redemptions'),
        where('ownerUid', '==', ownerUid),
        limit(25)
      );
      const snap = await getDocs(fallbackQ);
      const remote: LoyaltyRedemptionRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          redemptionId: d.id,
          profileId: String(data.profileId || cleanId),
          holderName: String(data.holderName || 'Member'),
          holderHandle: String(data.holderHandle || '@member'),
          rewardId: String(data.rewardId || ''),
          rewardTitle: String(data.rewardTitle || 'Reward'),
          pointsCost: Number(data.pointsCost || 0),
          voucherCode: String(data.voucherCode || ''),
          note: typeof data.note === 'string' ? data.note : undefined,
          createdAt: String(data.createdAt || ''),
        };
      });
      const mergedMap = new Map<string, LoyaltyRedemptionRecord>();
      for (const item of [...remote, ...local]) {
        mergedMap.set(item.redemptionId, item);
      }
      return Array.from(mergedMap.values()).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
    } catch {
      return local;
    }
  }
}
