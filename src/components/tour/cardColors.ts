/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CardThemeId } from './QuickBookingSheet';

/** The card colours in Quick Booking, for anywhere that draws them itself. Same as each theme's `bgClass`. */
export const CARD_HEX: Record<CardThemeId, string> = {
  emerald: '#12633D',
  cobalt: '#1D4ED8',
  terracotta: '#B83E14',
  plum: '#6422B8',
  ochre: '#9A630B',
  charcoal: '#1F2229',
};
export const cardHex = (theme: CardThemeId | undefined) => CARD_HEX[theme ?? 'emerald'] ?? CARD_HEX.emerald;

/** Sent on the window when this visitor's saved bookings change */
export const BOOKINGS_CHANGED = 'wclub:bookings';
