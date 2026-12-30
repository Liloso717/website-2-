/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { RadioAdSlot, SiteSponsor } from '../types';
import { VILLA_AD_SPACES, type VillaAd } from '../room3d/adSpaces';

/**
 * Advertise with Biggs — 3 pricing tiers ($500, $1,500, $3,000) with a $500
 * firm minimum and a 2-hour maximum ad space window.
 *
 * The $3,000 tier is an exclusive Ad-Block Takeover: while active, ZERO
 * competing ads and NO other tiers or sponsors can appear anywhere on the site.
 */
export const AD_TIERS = [500, 1500, 3000] as const;
export type AdTierUsd = (typeof AD_TIERS)[number];

export const AD_MIN_PRICE_USD = 500; // firm minimum to advertise on the website
export const AD_TAKEOVER_TIER_USD: AdTierUsd = 3000;
export const AD_MIN_COUNT = 1;
export const AD_MAX_COUNT = 10;
export const AD_DEFAULT_COUNT = 1;

/** Ad space duration is strictly capped at 2 hours maximum. */
export const AD_MIN_HOURS = 0.5;
export const AD_MAX_HOURS = 2;
export const AD_DEFAULT_HOURS = 2;

export interface AdDurationOption {
  hours: number;
  label: string;
}

export const AD_DURATION_OPTIONS: AdDurationOption[] = [
  { hours: 0.5, label: '30 min' },
  { hours: 1, label: '1 hour' },
  { hours: 2, label: '2 hours (Max)' },
];

export function formatAdHours(hours: number): string {
  const clamped = Math.min(AD_MAX_HOURS, Math.max(AD_MIN_HOURS, hours));
  if (clamped < 1) return `${Math.round(clamped * 60)} min`;
  return clamped === 1 ? '1 hr' : `${clamped} hrs`;
}

/** Firm minimum total for a chosen tier and slot count ($500 minimum). */
export function adMinTotalUsd(tierUsd: number = AD_MIN_PRICE_USD, adCount = AD_DEFAULT_COUNT): number {
  const floor = Math.max(AD_MIN_PRICE_USD, Math.round(tierUsd) || AD_MIN_PRICE_USD);
  if (floor >= AD_TAKEOVER_TIER_USD) return floor;
  const count = Math.min(AD_MAX_COUNT, Math.max(AD_MIN_COUNT, Math.round(adCount) || AD_MIN_COUNT));
  return floor * count;
}

/** Cash App link with the total prefilled; never under the selected tier minimum ($500 floor). */
export function adCashAppLink(amountUsd: number, tierUsd: number = AD_MIN_PRICE_USD, adCount = AD_DEFAULT_COUNT): string {
  const amount = Math.max(adMinTotalUsd(tierUsd, adCount), Math.round(amountUsd));
  return `https://cash.app/$thewclubbiggsllc/${amount}`;
}

export interface AdPackage {
  id: 'tier-500' | 'tier-1500' | 'takeover';
  name: string;
  tierUsd: AdTierUsd;
  placement: string;
  detail: string;
  minPriceUsd: AdTierUsd;
  maxHours: number;
  exclusiveTakeover: boolean;
  badge?: string;
}

export const AD_PACKAGES: AdPackage[] = [
  {
    id: 'tier-500',
    name: '$500 Spotlight',
    tierUsd: 500,
    placement: '1 Placement · House TV, Street Sign, or Site Frame',
    detail: 'Up to 2 hrs max. Shared rotation (paused automatically if a $3,000 Takeover is live).',
    minPriceUsd: 500,
    maxHours: AD_MAX_HOURS,
    exclusiveTakeover: false,
  },
  {
    id: 'tier-1500',
    name: '$1,500 Prime Multi-Spot',
    tierUsd: 1500,
    placement: 'Rooftop Billboard + House TV + Website Frame',
    detail: 'Up to 2 hrs max. Priority multi-spot rotation (paused automatically if a $3,000 Takeover is live).',
    minPriceUsd: 1500,
    maxHours: AD_MAX_HOURS,
    exclusiveTakeover: false,
  },
  {
    id: 'takeover',
    name: '$3,000 Ad-Block Takeover',
    tierUsd: 3000,
    placement: 'Every Placement · Full Site + All 3D House Spaces + Radio',
    detail: 'Up to 2 hrs max. 100% exclusive takeover — zero competing ads, no other tiers or sponsors can appear.',
    minPriceUsd: 3000,
    maxHours: AD_MAX_HOURS,
    exclusiveTakeover: true,
    badge: 'ZERO COMPETING ADS',
  },
];

function todayDateKey(nowMs: number): string {
  const now = new Date(nowMs);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

export function isAdWindowExpired(expiresAt?: string, endsOn?: string, nowMs = Date.now()): boolean {
  if (expiresAt) {
    const endMs = Date.parse(expiresAt);
    if (Number.isFinite(endMs) && endMs <= nowMs) return true;
  }
  if (endsOn && endsOn < todayDateKey(nowMs)) return true;
  return false;
}

export function isTakeoverSiteSponsor(sponsor: SiteSponsor): boolean {
  return Boolean(
    sponsor.exclusiveTakeover ||
      sponsor.tierUsd === AD_TAKEOVER_TIER_USD ||
      sponsor.slotTier === '$3,000 Takeover'
  );
}

export function isTakeoverVillaAd(ad: VillaAd): boolean {
  return Boolean(ad.exclusiveTakeover || ad.tierUsd === AD_TAKEOVER_TIER_USD);
}

/**
 * Enforces $3,000 Ad-Block Takeover exclusivity on the website sponsor frame:
 * if any active, non-expired $3,000 takeover sponsor is live, ONLY that single
 * takeover sponsor can appear — zero competing ads and no other tiers/sponsors.
 */
export function resolveVisibleSiteSponsors(
  sponsors: SiteSponsor[],
  nowMs = Date.now()
): SiteSponsor[] {
  const live = sponsors.filter(
    (s) => s && s.active !== false && !isAdWindowExpired(s.expiresAt, undefined, nowMs)
  );
  const takeover = live.find(isTakeoverSiteSponsor);
  if (takeover) return [takeover];
  return live;
}

/**
 * Enforces $3,000 Ad-Block Takeover exclusivity across all 3D house ad spaces:
 * if any active, non-expired $3,000 takeover ad is live, it takes over every
 * 3D space (billboard, street sign, studio banner, shop TV) with zero competing ads.
 */
export function resolveVisibleVillaAds(ads: VillaAd[], nowMs = Date.now()): VillaAd[] {
  const live = ads.filter((ad) => ad && !isAdWindowExpired(ad.expiresAt, ad.endsOn, nowMs));
  const takeover = live.find(isTakeoverVillaAd);
  if (!takeover) return live;
  return VILLA_AD_SPACES.map((space) => ({
    ...takeover,
    spaceId: space.id,
    exclusiveTakeover: true,
    tierUsd: AD_TAKEOVER_TIER_USD,
  }));
}

/**
 * Enforces $3,000 Ad-Block Takeover exclusivity on radio ad slots:
 * if a $3,000 takeover is active on site sponsors or radio slots, zero competing
 * lower-tier ads or sponsors can appear.
 */
export function resolveVisibleRadioAdSlots(
  slots: RadioAdSlot[],
  siteSponsors: SiteSponsor[] = [],
  nowMs = Date.now()
): RadioAdSlot[] {
  const liveSlots = slots.filter(
    (slot) => slot && slot.active !== false && !isAdWindowExpired(slot.expiresAt, undefined, nowMs)
  );
  const siteTakeover = siteSponsors.find(
    (s) => s && s.active !== false && !isAdWindowExpired(s.expiresAt, undefined, nowMs) && isTakeoverSiteSponsor(s)
  );
  const radioTakeover = liveSlots.find((s) => s.exclusiveTakeover || s.rateUsd >= AD_TAKEOVER_TIER_USD);
  if (radioTakeover) return [radioTakeover];
  if (siteTakeover) return [];
  return liveSlots;
}
