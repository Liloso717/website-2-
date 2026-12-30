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
export const AD_MAX_PRICE_USD = 50000; // hard cap, same in UI, record, Cash App link and rules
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
  const amount = Math.min(
    AD_MAX_PRICE_USD,
    Math.max(adMinTotalUsd(tierUsd, adCount), Math.round(amountUsd) || 0)
  );
  return `https://cash.app/$thewclubbiggsllc/${amount}`;
}

/** Cash App link for a non-tier amount (booking pledge, membership) — never labelled paid. */
export function cashAppLink(amountUsd: number): string {
  const amount = Math.min(AD_MAX_PRICE_USD, Math.max(1, Math.round(amountUsd) || 1));
  return `https://cash.app/$thewclubbiggsllc/${amount}`;
}

/** The tier a budget buys: $500 / $1,500 / $3,000 takeover. Null under the $500 floor. */
export function adTierForBudget(budgetUsd: number): AdTierUsd | null {
  if (!Number.isFinite(budgetUsd) || budgetUsd < AD_MIN_PRICE_USD) return null;
  if (budgetUsd >= AD_TAKEOVER_TIER_USD) return AD_TAKEOVER_TIER_USD;
  if (budgetUsd >= 1500) return 1500;
  return 500;
}

export function sponsorTierLabel(tierUsd: AdTierUsd): '$500 Tier' | '$1,500 Tier' | '$3,000 Takeover' {
  return tierUsd === 3000 ? '$3,000 Takeover' : tierUsd === 1500 ? '$1,500 Tier' : '$500 Tier';
}

/** Only ordinary web links, so an ad can't carry javascript:/data: or anything else. */
export function cleanAdBrandLink(raw?: string): string | undefined {
  const text = (raw || '').trim();
  if (!text) return undefined;
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    if (!/^https?:$/.test(url.protocol) || !url.hostname.includes('.')) return undefined;
    return url.toString().slice(0, 240);
  } catch {
    return undefined;
  }
}

/** https-only link check for user-posted media links (render + write). */
export function isHttpsUrl(raw?: string): boolean {
  if (!raw || raw.length > 300) return false;
  try {
    const url = new URL(raw.trim());
    return url.protocol === 'https:' && url.hostname.includes('.');
  } catch {
    return false;
  }
}

export interface AdWindow {
  startsAt: string;
  expiresAt: string;
  startsAtMs: number;
  expiresAtMs: number;
  durationHours: number;
}

/**
 * Requested run window: starts on the requested future date (local midnight)
 * or right now, and never runs longer than the 2-hour cap. The record stays
 * pending/inactive until payment is confirmed and the owner activates it;
 * activation recomputes this window so a late approval still gets its run.
 */
export function computeAdWindow(
  startDate: string | undefined,
  durationHours: number | undefined,
  nowMs = Date.now()
): AdWindow {
  const hours =
    typeof durationHours === 'number' && Number.isFinite(durationHours) && durationHours > 0
      ? Math.min(AD_MAX_HOURS, Math.max(AD_MIN_HOURS, durationHours))
      : AD_DEFAULT_HOURS;
  const parsedStartMs =
    startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate)
      ? Date.parse(`${startDate}T00:00:00`)
      : NaN;
  const startsAtMs = Number.isFinite(parsedStartMs) && parsedStartMs > nowMs ? parsedStartMs : nowMs;
  const expiresAtMs = startsAtMs + Math.round(hours * 60 * 60 * 1000);
  return {
    startsAt: new Date(startsAtMs).toISOString().slice(0, 40),
    expiresAt: new Date(expiresAtMs).toISOString().slice(0, 40),
    startsAtMs,
    expiresAtMs,
    durationHours: hours,
  };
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

export interface AdWindowFields {
  startsAt?: string;
  expiresAt?: string;
  endsOn?: string;
}

/**
 * Fail-closed expiry: a missing or unparseable expiry means the ad is over,
 * never "runs forever". A legacy endsOn date alone no longer keeps an ad up.
 */
export function isAdWindowExpired(expiresAt?: string, endsOn?: string, nowMs = Date.now()): boolean {
  if (endsOn && (!/^\d{4}-\d{2}-\d{2}$/.test(endsOn) || endsOn < todayDateKey(nowMs))) return true;
  if (!expiresAt) return true;
  const endMs = Date.parse(expiresAt);
  return !Number.isFinite(endMs) || endMs <= nowMs;
}

/** Live right now: started (startsAt respected, invalid start = not live) and not expired. */
export function isAdWindowLive(window: AdWindowFields, nowMs = Date.now()): boolean {
  if (window.startsAt) {
    const startMs = Date.parse(window.startsAt);
    if (!Number.isFinite(startMs) || startMs > nowMs) return false;
  }
  return !isAdWindowExpired(window.expiresAt, window.endsOn, nowMs);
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

export function isTakeoverRadioAdSlot(slot: RadioAdSlot): boolean {
  return Boolean(slot.exclusiveTakeover || slot.rateUsd >= AD_TAKEOVER_TIER_USD);
}

const liveSponsors = (sponsors: SiteSponsor[], nowMs: number) =>
  sponsors.filter((s) => s && s.active === true && isAdWindowLive(s, nowMs));
const liveRadioSlots = (slots: RadioAdSlot[], nowMs: number) =>
  slots.filter((slot) => slot && slot.active === true && isAdWindowLive(slot, nowMs));
const liveVillaAds = (ads: VillaAd[], nowMs: number) =>
  ads.filter((ad) => ad && isAdWindowLive(ad, nowMs));

export interface AdSurfaces {
  siteSponsors?: SiteSponsor[];
  radioAdSlots?: RadioAdSlot[];
  villaAds?: VillaAd[];
}

/**
 * Shared takeover check across every ad surface (site frame, radio, 3D villa):
 * a live $3,000 takeover on ANY surface suppresses competing ads on ALL of
 * them. Returns which surface owns the takeover, or null.
 */
export function resolveAdTakeoverSource(
  surfaces: AdSurfaces,
  nowMs = Date.now()
): 'site' | 'radio' | 'villa' | null {
  if (liveSponsors(surfaces.siteSponsors ?? [], nowMs).some(isTakeoverSiteSponsor)) return 'site';
  if (liveRadioSlots(surfaces.radioAdSlots ?? [], nowMs).some(isTakeoverRadioAdSlot)) return 'radio';
  if (liveVillaAds(surfaces.villaAds ?? [], nowMs).some(isTakeoverVillaAd)) return 'villa';
  return null;
}

/**
 * Site sponsor frame: pending/inactive and expired sponsors never show; a
 * takeover here shows alone, and a takeover on radio/villa suppresses the
 * whole frame (zero competing ads).
 */
export function resolveVisibleSiteSponsors(
  sponsors: SiteSponsor[],
  nowMs = Date.now(),
  otherSurfaces: Omit<AdSurfaces, 'siteSponsors'> = {}
): SiteSponsor[] {
  const takeoverSource = resolveAdTakeoverSource({ siteSponsors: sponsors, ...otherSurfaces }, nowMs);
  if (takeoverSource && takeoverSource !== 'site') return [];
  const live = liveSponsors(sponsors, nowMs);
  const takeover = live.find(isTakeoverSiteSponsor);
  if (takeover) return [takeover];
  return live;
}

/**
 * 3D villa ad spaces: a villa takeover takes every space; a takeover on the
 * site frame or radio takes the villa ads down (zero competing ads).
 */
export function resolveVisibleVillaAds(
  ads: VillaAd[],
  nowMs = Date.now(),
  otherSurfaces: Omit<AdSurfaces, 'villaAds'> = {}
): VillaAd[] {
  const takeoverSource = resolveAdTakeoverSource({ villaAds: ads, ...otherSurfaces }, nowMs);
  if (takeoverSource && takeoverSource !== 'villa') return [];
  const live = liveVillaAds(ads, nowMs);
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
 * Radio ad slots: a radio takeover shows alone; a takeover on the site frame
 * or villa suppresses radio ads (zero competing ads).
 */
export function resolveVisibleRadioAdSlots(
  slots: RadioAdSlot[],
  siteSponsors: SiteSponsor[] = [],
  nowMs = Date.now(),
  villaAds: VillaAd[] = []
): RadioAdSlot[] {
  const takeoverSource = resolveAdTakeoverSource(
    { radioAdSlots: slots, siteSponsors, villaAds },
    nowMs
  );
  if (takeoverSource && takeoverSource !== 'radio') return [];
  const live = liveRadioSlots(slots, nowMs);
  const takeover = live.find(isTakeoverRadioAdSlot);
  if (takeover) return [takeover];
  return live;
}
