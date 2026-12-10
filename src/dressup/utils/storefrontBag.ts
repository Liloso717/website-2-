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

export function addWardrobeItemToStorefrontBag(
  item: WardrobeItem,
  size = 'One Size'
): PersistedStorefrontBagItem[] {
  if (typeof window === 'undefined') return [];
  const listing = getItemPartnerListing(item);
  const key = `${item.id}::${size}`;

  let current: PersistedStorefrontBagItem[] = [];
  try {
    const raw = window.localStorage.getItem(STOREFRONT_BAG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        current = parsed.slice(0, 40);
      }
    }
  } catch {
    current = [];
  }

  const existing = current.find((entry) => entry.key === key);
  const next: PersistedStorefrontBagItem[] = existing
    ? current.map((entry) =>
        entry.key === key
          ? { ...entry, qty: Math.min(20, entry.qty + 1) }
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
          qty: 1,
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
