/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getWearableMerch } from '../../room3d/biggsMerch';
import { shopProductToWardrobeItem, type ShopProduct } from '../../services/shopifyShop';
import type { WardrobeItem } from '../types/wardrobe';
import { getItemById } from './wardrobe';

/** The shop's own pieces that 3D Biggs can wear, as pieces for the game's closet */
export function wearableShopMerch(products: ShopProduct[]): WardrobeItem[] {
  return products.flatMap((product) => {
    const worn = getWearableMerch(product);
    if (!worn) return [];
    const item = getItemById(product.itemId) ?? shopProductToWardrobeItem(product);
    // The bandana is worn as a headband in 3D
    return [worn.part === 'head' ? { ...item, category: 'headwear' as const, slot: 'hat' as const } : item];
  });
}
