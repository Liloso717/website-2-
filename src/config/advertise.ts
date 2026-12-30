/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Advertise with Biggs — packages people can buy to put their music or brand
 * on the website. Flexible pricing: buyers can pay more, but the minimum is
 * $1,500 firm PER AD on every package — nothing goes under it. Days and start
 * time are flexible too: the buyer picks how long and when it starts.
 * Payment is Cash App
 * to $thewclubbiggsllc with the buyer's chosen amount filled in.
 */
export const AD_MIN_PRICE_USD = 1500; // per ad, firm
export const AD_MIN_COUNT = 1;
export const AD_MAX_COUNT = 10;
export const AD_DEFAULT_COUNT = 1;

/** Firm minimum total for a run: $1,500 per ad. */
export function adMinTotalUsd(adCount: number): number {
  const count = Math.min(AD_MAX_COUNT, Math.max(AD_MIN_COUNT, Math.round(adCount) || AD_MIN_COUNT));
  return AD_MIN_PRICE_USD * count;
}
export const AD_MIN_DAYS = 1;
export const AD_MAX_DAYS = 90;
export const AD_DEFAULT_DAYS = 7;

/** Cash App link with the total prefilled; never under $1,500 per ad. */
export function adCashAppLink(amountUsd: number, adCount = AD_DEFAULT_COUNT): string {
  const amount = Math.max(adMinTotalUsd(adCount), Math.round(amountUsd));
  return `https://cash.app/$thewclubbiggsllc/${amount}`;
}
export interface AdPackage {
  id: string;
  name: string;
  placement: string;
  detail: string;
  minPriceUsd: number;
}

export const AD_PACKAGES: AdPackage[] = [
  {
    id: 'house-tv',
    name: 'House TV',
    placement: 'Advertise Here TVs in the 3D house',
    detail: 'Your music or brand on the house TVs every visitor sees, with your link.',
    minPriceUsd: AD_MIN_PRICE_USD,
  },
  {
    id: 'billboard',
    name: 'Rooftop Billboard',
    placement: 'Billboard over the 3D house',
    detail: 'Your name up top over the house and Nashville, seen from the roof and street.',
    minPriceUsd: AD_MIN_PRICE_USD,
  },
  {
    id: 'site-banner',
    name: 'Site Banner + Social',
    placement: 'Website banner and a social shoutout',
    detail: 'Banner on the site plus Biggs posts your music or brand to his people.',
    minPriceUsd: AD_MIN_PRICE_USD,
  },
  {
    id: 'takeover',
    name: 'Full Takeover',
    placement: 'House TV + billboard + banner + social',
    detail: 'Every placement at once for your whole run. The whole house is yours.',
    minPriceUsd: AD_MIN_PRICE_USD,
  },
];
