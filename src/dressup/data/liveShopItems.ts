/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { WardrobeItem } from '../types/wardrobe';

/**
 * Shopify pieces that aren't in the built-in wardrobe list. Filled in whenever the
 * live catalog loads, so new products can be worn without a code change.
 */
const LIVE_ITEMS = new Map<string, WardrobeItem>();

export function registerLiveShopItems(items: WardrobeItem[]): void {
  for (const item of items) LIVE_ITEMS.set(item.id, item);
}

export function getLiveShopItem(id: string): WardrobeItem | undefined {
  return LIVE_ITEMS.get(id);
}
