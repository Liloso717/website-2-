/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { SlotKey } from '../types/wardrobe';
import type { AvatarModelBaseId } from '../utils/modelBaseExtractor';

/**
 * Fitted clothing layers ("dress up from the base").
 *
 * Drop a transparent PNG or WebP into:
 *
 *   src/assets/fit-layers/<base-id>/<item-id>.png
 *
 * e.g. src/assets/fit-layers/base-1/spiked-leather-pants.png
 *
 * Each layer must be drawn on the SAME canvas as that base's front image
 * (same aspect ratio, same framing; any resolution). The game stacks it
 * straight onto the model with no positioning, so it lines up automatically.
 *
 * Base images:
 *   base-1         → src/assets/images/base1_noglasses_front_*.jpg
 *   base-1-shades  → src/assets/images/base1_shades_front_*.jpg
 *   base-2         → src/assets/images/model_base2_front_*.jpg
 *   base-3         → src/assets/images/base3_iced_front_*.jpg
 */
const files = import.meta.glob('../../assets/fit-layers/*/*.{png,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const LAYERS: Partial<Record<AvatarModelBaseId, Record<string, string>>> = {};
const ANY_BASE = new Set<string>();

for (const [path, url] of Object.entries(files)) {
  const m = path.match(/fit-layers\/([^/]+)\/([^/]+)\.(png|webp)$/);
  if (!m) continue;
  const baseId = m[1] as AvatarModelBaseId;
  const itemId = m[2];
  (LAYERS[baseId] ??= {})[itemId] = url;
  ANY_BASE.add(itemId);
}

/** URL of the fitted layer for this item on this base, if one exists. */
export function getFitLayerUrl(itemId: string, baseId: AvatarModelBaseId): string | undefined {
  const direct = LAYERS[baseId]?.[itemId];
  if (direct) return direct;
  if (baseId === 'base-1-shades') return LAYERS['base-1']?.[itemId];
  return undefined;
}

/** True if any base has a fitted layer for this item. */
export function hasAnyFitLayer(itemId: string): boolean {
  return ANY_BASE.has(itemId);
}

/** Bottom-to-top stacking order for fitted layers. */
export const FIT_LAYER_SLOT_ORDER: SlotKey[] = [
  'wings',
  'tattoo-chest',
  'tattoo-sleeve',
  'tattoo-neck',
  'tattoo-hand',
  'socks',
  'bottoms',
  'shoes',
  'shirt',
  'belt',
  'outer',
  'chain',
  'wrist',
  'ring',
  'bag',
  'face',
  'eyewear',
  'hat',
  'free',
];

/** Slots drawn right on the body, beneath the engine's built-in garments. */
export const FIT_LAYER_UNDER_SLOTS = new Set<SlotKey>([
  'wings',
  'tattoo-chest',
  'tattoo-sleeve',
  'tattoo-neck',
  'tattoo-hand',
  'socks',
  'bottoms',
  'shoes',
  'shirt',
]);
