import { WardrobeItem } from '../types/wardrobe';
import { getItemPartnerListing } from '../data/wardrobe';

export const STOREFRONT_BAG_KEY = 'wcb_storefront_bag_v1';
export const STOREFRONT_BAG_UPDATED_EVENT = 'wcb-storefront-bag-updated';

export interface PersistedStorefrontBagItem {
  key: string;
  itemId: string;
  name: string;
  brand: string;
  size: string;
  price: number;
  qty: number;
  availability: 'in_stock' | 'pre_order' | 'sold_out';
}

export function readStorefrontBag(): PersistedStorefrontBagItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STOREFRONT_BAG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 40) : [];
  } catch {
    return [];
  }
}

export function getStorefrontBagCount(items: PersistedStorefrontBagItem[] = readStorefrontBag()): number {
  return items.reduce((sum, entry) => sum + Math.max(0, Number(entry.qty) || 0), 0);
}

export function addWardrobeItemToStorefrontBag(
  item: WardrobeItem,
  size = 'One Size',
  qty = 1
): PersistedStorefrontBagItem[] {
  if (typeof window === 'undefined') return [];
  const listing = getItemPartnerListing(item);
  const key = `${item.id}::${size}`;
  const safeQty = Math.max(1, Math.min(20, Math.round(qty)));

  const current = readStorefrontBag();

  const existing = current.find((entry) => entry.key === key);
  const next: PersistedStorefrontBagItem[] = existing
    ? current.map((entry) =>
        entry.key === key
          ? { ...entry, qty: Math.min(20, entry.qty + safeQty) }
          : entry
      )
    : [
        {
          key,
          itemId: item.id,
          name: item.name,
          brand: listing.brand,
          size,
          price: item.price,
          qty: safeQty,
          availability: item.availability ?? 'in_stock',
        },
        ...current,
      ];

  try {
    window.localStorage.setItem(STOREFRONT_BAG_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(STOREFRONT_BAG_UPDATED_EVENT));
  } catch {
    // Ignore storage write errors
  }

  return next;
}

export function updateStorefrontBagItemQty(key: string, delta: number): PersistedStorefrontBagItem[] {
  if (typeof window === 'undefined') return [];
  const current = readStorefrontBag();
  const next: PersistedStorefrontBagItem[] = [];
  for (const entry of current) {
    if (entry.key !== key) {
      next.push(entry);
      continue;
    }
    const updatedQty = Math.min(20, Math.round(entry.qty + delta));
    if (updatedQty > 0) {
      next.push({ ...entry, qty: updatedQty });
    }
  }
  try {
    window.localStorage.setItem(STOREFRONT_BAG_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(STOREFRONT_BAG_UPDATED_EVENT));
  } catch {
    // Ignore storage write errors
  }
  return next;
}

export function removeStorefrontBagItem(key: string): PersistedStorefrontBagItem[] {
  if (typeof window === 'undefined') return [];
  const next = readStorefrontBag().filter((entry) => entry.key !== key);
  try {
    window.localStorage.setItem(STOREFRONT_BAG_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(STOREFRONT_BAG_UPDATED_EVENT));
  } catch {
    // Ignore storage write errors
  }
  return next;
}

/**
 * Total items across the real Rack/Merch Storefront Bag plus any distinct Saved Locker pieces.
 */
export function getUnifiedBagCount(): number {
  if (typeof window === 'undefined') return 0;
  const merchItems = readStorefrontBag();
  const merchQty = getStorefrontBagCount(merchItems);
  const merchIds = new Set(merchItems.map((entry) => entry.itemId));
  let lockerExtras = 0;
  try {
    const raw = window.localStorage.getItem('webstepper_saved_locker_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const seen = new Set<string>();
        for (const id of parsed) {
          if (typeof id === 'string' && !merchIds.has(id) && !seen.has(id)) {
            seen.add(id);
            lockerExtras += 1;
          }
        }
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return merchQty + lockerExtras;
}

