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
 * Product photos hosted by the official Printful store (white-background mockups).
 * Used until a cut-out file is dropped into src/assets/product-art.
 */
const REMOTE_ART: Record<string, string> = {
  'wcb-printful-boxer-teal': 'https://cdn.printful.me/t/quick-stores/variants/213178886b274464c87f0',
  'wcb-printful-boxer-orange': 'https://cdn.printful.me/t/quick-stores/variants/213179836b2744e7afe07',
  'wcb-printful-bandana': 'https://cdn.printful.me/t/quick-stores/variants/213178106b27441634a60',
  'wcb-printful-quarter-zip': 'https://cdn.printful.me/t/quick-stores/variants/213194016b274f765359b',
};

/** Transparent cut-out only — safe to draw on the try-on canvas. */
export function getProductArtUrl(itemId: string): string | undefined {
  return ART[itemId];
}

/** Picture for product cards: the cut-out if there is one, else the store photo. */
export function getProductPhotoUrl(itemId: string): string | undefined {
  return ART[itemId] ?? REMOTE_ART[itemId];
}

/** True when the picture is a white-background mockup rather than a transparent cut-out. */
export function isWhiteBackgroundArt(itemId: string): boolean {
  return !ART[itemId] && Boolean(REMOTE_ART[itemId]);
}

/** Official Printful store pieces (pinned first in the wardrobe, tagged "Official Merch"). */
export function isOfficialMerchItem(itemId: string): boolean {
  return itemId.startsWith('wcb-printful-');
}

/**
 * Real products people can buy IRL: the official Printful merch and the
 * Some Smooth drink. Everything else in the game is a virtual avatar item.
 */
export function isRealIrlProduct(itemId: string): boolean {
  return isOfficialMerchItem(itemId) || itemId === 'wcb-some-smooth';
}

/**
 * Same store photo, loaded through our server so the browser can cut out its
 * white background on a canvas. Null when the piece has no store photo.
 */
export function getMerchProxyPhotoUrl(itemId: string): string | null {
  const raw = REMOTE_ART[itemId];
  if (!raw) return null;
  return `/api/printful-image?url=${encodeURIComponent(raw)}`;
}

/** How each official merch piece is shaped when worn on the model. */
export const MERCH_BODY_SHAPES: Record<string, 'waistband' | 'neck-triangle'> = {
  'wcb-printful-boxer-teal': 'waistband',
  'wcb-printful-boxer-orange': 'waistband',
  'wcb-printful-bandana': 'neck-triangle',
};
