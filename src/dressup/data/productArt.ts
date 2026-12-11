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

export function getProductArtUrl(itemId: string): string | undefined {
  return ART[itemId];
}
