/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Ready-cut product pictures (transparent PNG/WebP) for wardrobe pieces.
 * Drop a file named after the item into src/assets/product-art/<item-id>.webp
 * and it becomes that piece's picture in the wardrobe and Edit Style.
 */
const files = import.meta.glob('../../assets/product-art/*.{png,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const ART: Record<string, string> = {};
for (const [path, url] of Object.entries(files)) {
  const m = path.match(/product-art\/([^/]+)\.(png|webp)$/);
  if (m) ART[m[1]] = url;
}

/**
 * Official merch IDs whose product photos are served same-origin from
 * /api/shop/image/:itemId (live Shopify CDN image with automatic fallback).
 */
const OFFICIAL_MERCH_IDS = new Set([
  'premium-basketball-jersey',
  'recycled-hockey-fan-jersey',
  'unisex-mesh-shorts',
  'unisex-classic-tee',
  'boxer-briefs-1',
  'all-over-print-unisex-wide-leg-pants-3',
  'all-over-print-unisex-wide-leg-pants',
  'all-over-print-unisex-athletic-long-shorts-4',
  'all-over-print-beanie',
  'boxy-football-jersey',
  'long-sleeve-fitted-crew',
  'wcb-printful-boxer-teal',
  'wcb-printful-boxer-orange',
  'wcb-printful-bandana',
  'wcb-printful-quarter-zip',
]);

/** Registers any additional handles published live in the connected Shopify store. */
export function registerLiveShopItemIds(ids: string[]): void {
  for (const id of ids) {
    if (typeof id === 'string' && id.trim()) {
      OFFICIAL_MERCH_IDS.add(id.trim());
    }
  }
}

/** Transparent cut-out only — safe to draw on the try-on canvas. */
export function getProductArtUrl(itemId: string): string | undefined {
  return ART[itemId];
}

/** Picture for product cards: the cut-out if there is one, else the store photo. */
export function getProductPhotoUrl(itemId: string): string | undefined {
  if (ART[itemId]) return ART[itemId];
  if (OFFICIAL_MERCH_IDS.has(itemId)) {
    return `/api/shop/image/${encodeURIComponent(itemId)}`;
  }
  return undefined;
}

/** True when the picture is a white-background mockup rather than a transparent cut-out. */
export function isWhiteBackgroundArt(itemId: string): boolean {
  return !ART[itemId] && OFFICIAL_MERCH_IDS.has(itemId);
}

/** Official store merch pieces (pinned first in the wardrobe, tagged "Official Merch"). */
export function isOfficialMerchItem(itemId: string): boolean {
  return OFFICIAL_MERCH_IDS.has(itemId) || itemId.startsWith('wcb-printful-');
}

/**
 * Real products people can buy IRL: the official merch and the
 * Some Smooth drink. Everything else in the game is a virtual avatar item.
 */
export function isRealIrlProduct(itemId: string): boolean {
  return isOfficialMerchItem(itemId) || itemId === 'wcb-some-smooth';
}

/**
 * Same-origin store photo URL so the browser can cut out its white background
 * on a canvas without CORS issues. Null when the piece has no store photo.
 */
export function getMerchProxyPhotoUrl(itemId: string): string | null {
  if (!OFFICIAL_MERCH_IDS.has(itemId)) return null;
  return `/api/shop/image/${encodeURIComponent(itemId)}`;
}

/** How each official merch piece is shaped when worn on the model. */
export const MERCH_BODY_SHAPES: Record<string, 'waistband' | 'neck-triangle'> = {
  'boxer-briefs-1': 'waistband',
  'wcb-printful-boxer-teal': 'waistband',
  'wcb-printful-boxer-orange': 'waistband',
  'wcb-printful-bandana': 'neck-triangle',
};
