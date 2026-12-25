/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { WardrobeItem } from '../types/wardrobe';
import { isOfficialMerchItem, MERCH_BODY_SHAPES } from '../data/productArt';

/** Where a piece sits on the model, in percent of the stage. */
export interface MerchFitBox {
  top: number;
  height: number;
  width: number;
}

/**
 * Store photos come in every shape, so sizing them by width alone leaves pants
 * hanging off the hips and jerseys over the chin. These boxes start each piece at
 * the shoulders or waist and let the photo fill the space down to its hem.
 */
export function getMerchFitBox(item: WardrobeItem, wearingBottoms: boolean): MerchFitBox | null {
  if (!isOfficialMerchItem(item.id)) return null;
  if (item.merchCategory === 'underwear') {
    // Under pants only the waistband shows, which has its own artwork
    return wearingBottoms ? null : { top: 40, height: 17, width: 41 };
  }
  if (MERCH_BODY_SHAPES[item.id]) return null;
  if (item.slot === 'bottoms') {
    return item.merchCategory === 'shorts'
      ? { top: 40, height: 28, width: 42 }
      : { top: 40, height: 56, width: 50 };
  }
  if (item.slot === 'shirt' || item.slot === 'outer') {
    return item.merchCategory === 'long-sleeve-shirts'
      ? { top: 18.5, height: 32, width: 60 }
      : { top: 18.5, height: 32, width: 54 };
  }
  return null;
}
