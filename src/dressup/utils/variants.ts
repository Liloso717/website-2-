/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { EquippedItem, WardrobeItem } from '../types/wardrobe';
import { WARDROBE_ITEMS } from '../data/wardrobe';

const groups = new Map<string, WardrobeItem[]>();
for (const item of WARDROBE_ITEMS) {
  if (!item.variant) continue;
  const list = groups.get(item.variant.group) ?? [];
  list.push(item);
  groups.set(item.variant.group, list);
}

/** Every color of the piece this item belongs to (just the item if it has none). */
export function getVariantSiblings(item: WardrobeItem): WardrobeItem[] {
  return item.variant ? groups.get(item.variant.group) ?? [item] : [item];
}

export function hasColorOptions(item: WardrobeItem): boolean {
  return getVariantSiblings(item).length > 1;
}

/**
 * Collapse colors of the same piece into one card. The card shows the color
 * being worn, if any, otherwise the first color in the list.
 */
export function collapseVariants(list: WardrobeItem[], equipped: EquippedItem[]): WardrobeItem[] {
  const worn = new Set(equipped.map((e) => e.itemId));
  const seen = new Map<string, number>();
  const out: WardrobeItem[] = [];
  for (const item of list) {
    const g = item.variant?.group;
    if (!g) {
      out.push(item);
      continue;
    }
    const at = seen.get(g);
    if (at === undefined) {
      seen.set(g, out.length);
      out.push(item);
    } else if (worn.has(item.id) && !worn.has(out[at].id)) {
      out[at] = item;
    }
  }
  return out;
}

/** CSS background for a round color swatch. */
export function swatchBackground(colors: string[]): string {
  const [a, b = a, c = b] = colors;
  return `linear-gradient(135deg, ${a} 0 46%, ${b} 46% 72%, ${c} 72% 100%)`;
}
