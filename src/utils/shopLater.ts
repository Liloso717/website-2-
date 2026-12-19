/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * "Shop Later" for WClub Social outfit posts.
 *
 * - People save outfit posts to a Shop Later list (kept on this device).
 * - Each saved post gets a cart link (?view=bag&cart=<itemIds>) that drops the
 *   fit's pieces into the Saved Locker bag and opens the bag directly.
 * - The same link works when shared or opened cold, so it is a real deep link.
 */

import { getItemById } from '../dressup/data/wardrobe';
import type { SocialLookEntry } from '../services/socialLooks';

/** Same key the Dress-Up Studio uses for its Saved Locker bag (the cart). */
export const LOCKER_STORAGE_KEY = 'webstepper_saved_locker_v1';
export const LOCKER_UPDATED_EVENT = 'wcb-locker-updated';
/** Ask the app shell to open the shop straight on the bag. */
export const OPEN_SHOP_BAG_EVENT = 'wcb-open-shop-bag';

export const SHOP_LATER_STORAGE_KEY = 'wcb_shop_later_looks_v1';
export const SHOP_LATER_UPDATED_EVENT = 'wcb-shop-later-updated';

const MAX_CART_LINK_ITEMS = 12;
const MAX_SHOP_LATER = 60;

export interface ShopLaterLook {
  lookId: string;
  title: string;
  authorHandle: string;
  itemIds: string[];
  savedAt: string;
}

/* ---------------- cart links ---------------- */

/** Only keep ids that are real wardrobe pieces, de-duplicated, capped. */
export function sanitizeCartItemIds(ids: readonly string[]): string[] {
  const out: string[] = [];
  for (const raw of ids) {
    const id = String(raw || '').trim();
    if (!id || out.includes(id) || !getItemById(id)) continue;
    out.push(id);
    if (out.length >= MAX_CART_LINK_ITEMS) break;
  }
  return out;
}

/** Builds a link that opens the shop bag with these pieces already in it. */
export function buildCartLink(itemIds: readonly string[], lookTitle?: string): string {
  const clean = sanitizeCartItemIds(itemIds);
  const params = new URLSearchParams();
  params.set('view', 'bag');
  params.set('cart', clean.join('.'));
  const title = lookTitle?.trim().slice(0, 40);
  if (title) params.set('fitname', title);

  if (typeof window === 'undefined') return `/?${params.toString()}`;
  const url = new URL(window.location.origin + window.location.pathname);
  params.forEach((value, key) => url.searchParams.set(key, value));
  return url.toString();
}

/** Reads ?cart=... from a query string. Returns null if there is no cart param. */
export function readCartLink(search: string): { itemIds: string[]; title?: string } | null {
  try {
    const params = new URLSearchParams(search);
    const raw = params.get('cart');
    if (raw === null) return null;
    const itemIds = sanitizeCartItemIds(raw.split(/[.,]/));
    const title = params.get('fitname')?.trim().slice(0, 40) || undefined;
    return { itemIds, title };
  } catch {
    return null;
  }
}

/** Removes the one-time cart params so a refresh doesn't re-run the link. */
export function stripCartLinkParams(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('cart') && !url.searchParams.has('fitname')) return;
    url.searchParams.delete('cart');
    url.searchParams.delete('fitname');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  } catch {
    // Ignore history errors
  }
}

/* ---------------- cart (Saved Locker) ---------------- */

export function loadLockerItemIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCKER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

/** Merges pieces into the cart. Returns how many were new. */
export function addItemsToCart(itemIds: readonly string[]): number {
  if (typeof window === 'undefined') return 0;
  const clean = sanitizeCartItemIds(itemIds);
  const current = loadLockerItemIds();
  const added = clean.filter((id) => !current.includes(id));
  try {
    window.localStorage.setItem(LOCKER_STORAGE_KEY, JSON.stringify([...current, ...added]));
    window.dispatchEvent(new CustomEvent(LOCKER_UPDATED_EVENT));
  } catch {
    // Ignore storage write errors
  }
  return added.length;
}

/** Puts the pieces in the cart and opens the shop on the bag (no page reload). */
export function sendPiecesToCart(itemIds: readonly string[], lookTitle?: string): number {
  const added = addItemsToCart(itemIds);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(OPEN_SHOP_BAG_EVENT, {
        detail: { title: lookTitle, added, total: sanitizeCartItemIds(itemIds).length },
      })
    );
  }
  return added;
}

/* ---------------- Shop Later list ---------------- */

export function loadShopLaterLooks(): ShopLaterLook[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SHOP_LATER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is ShopLaterLook =>
        x && typeof x.lookId === 'string' && Array.isArray(x.itemIds)
    );
  } catch {
    return [];
  }
}

function writeShopLaterLooks(list: ShopLaterLook[]): void {
  try {
    window.localStorage.setItem(
      SHOP_LATER_STORAGE_KEY,
      JSON.stringify(list.slice(0, MAX_SHOP_LATER))
    );
    window.dispatchEvent(new CustomEvent(SHOP_LATER_UPDATED_EVENT));
  } catch {
    // Ignore storage write errors
  }
}

export function isShoppableLook(look: Pick<SocialLookEntry, 'itemIds'>): boolean {
  return sanitizeCartItemIds(look.itemIds).length > 0;
}

/** Saves or un-saves a post. Returns the new list. */
export function toggleShopLaterLook(look: SocialLookEntry): ShopLaterLook[] {
  if (typeof window === 'undefined') return [];
  const current = loadShopLaterLooks();
  const exists = current.some((s) => s.lookId === look.lookId);
  const next = exists
    ? current.filter((s) => s.lookId !== look.lookId)
    : [
        {
          lookId: look.lookId,
          title: look.title,
          authorHandle: look.authorHandle,
          itemIds: sanitizeCartItemIds(look.itemIds),
          savedAt: new Date().toISOString(),
        },
        ...current,
      ];
  writeShopLaterLooks(next);
  return next;
}
