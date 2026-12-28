/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import type { WardrobeItem } from '../dressup/types/wardrobe';
import { registerLiveShopItems } from '../dressup/data/liveShopItems';
import { registerLiveShopItemIds } from '../dressup/data/productArt';

/**
 * Real merch sold through Shopify. The server reads products and starts the
 * checkout; payment always happens on Shopify's own page, never on this site.
 */

export interface ShopProductImage {
  index: number;
  label: string;
  url: string;
  proxyUrl: string;
}
export interface ShopVariant {
  id: string;
  size: string;
  price: number;
  currency: string;
  available: boolean;
}
export interface ShopProduct {
  itemId: string;
  title: string;
  description?: string;
  productType?: string;
  imageUrl?: string;
  backImageUrl?: string;
  images?: ShopProductImage[];
  productUrl?: string;
  variants: ShopVariant[];
}
/** One of his courses. They're kept apart from the clothes, so one never turns up on a rack or in the dress-up game */
export interface ShopCourse extends ShopProduct {
  course: { about: string; lessons: { title: string; note: string }[] };
}
export interface ShopCatalog {
  storeUrl: string | null;
  products: ShopProduct[];
  courses: ShopCourse[];
}
export interface ShopLine {
  itemId: string;
  size: string;
  qty: number;
}

const EMPTY_CATALOG: ShopCatalog = { storeUrl: null, products: [], courses: [] };
let currentCatalog: ShopCatalog = EMPTY_CATALOG;
let request: Promise<ShopCatalog> | null = null;
const listeners = new Set<(catalog: ShopCatalog) => void>();

function notifyListeners(next: ShopCatalog) {
  currentCatalog = next;
  if (next.products.length > 0) {
    registerLiveShopItemIds(next.products.map((p) => p.itemId));
    registerLiveShopItems(next.products.map(shopProductToWardrobeItem));
  }
  listeners.forEach((fn) => fn(next));
}

function isSafeHttpsUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string' || !raw.trim()) return false;
  try {
    return new URL(raw).protocol === 'https:';
  } catch {
    return false;
  }
}

function fetchCatalog(forceRefresh = false): Promise<ShopCatalog> {
  if (forceRefresh) {
    request = null;
  }
  const endpoint = forceRefresh ? '/api/shop/products?refresh=1' : '/api/shop/products';
  request ??= fetch(endpoint)
    .then((res) => (res.ok ? res.json() : EMPTY_CATALOG))
    .then((body: { storeUrl?: unknown; products?: ShopProduct[]; courses?: ShopCourse[] }) => {
      const next: ShopCatalog = {
        storeUrl: isSafeHttpsUrl(body.storeUrl) ? body.storeUrl : null,
        products: Array.isArray(body.products) ? body.products : [],
        courses: Array.isArray(body.courses) ? body.courses : [],
      };
      notifyListeners(next);
      return next;
    })
    .catch(() => {
      request = null; // Offline or a hiccup: try again next time a product opens
      return currentCatalog;
    });
  return request;
}

/** Current catalog for code outside React; shares the hook's request and cache. */
export function getShopCatalog(): Promise<ShopCatalog> {
  return fetchCatalog();
}

/** Forces a live re-fetch from Shopify and broadcasts the updated catalog to all listeners. */
export function refreshShopCatalog(): Promise<ShopCatalog> {
  return fetchCatalog(true);
}

/** Live Shopify catalog (store URL + products). Empty until Shopify is connected. */
export function useShopCatalog(): ShopCatalog {
  const [catalog, setCatalog] = useState<ShopCatalog>(currentCatalog);
  useEffect(() => {
    let active = true;
    const onUpdate = (next: ShopCatalog) => {
      if (active) setCatalog(next);
    };
    listeners.add(onUpdate);
    void fetchCatalog().then((next) => {
      if (active && (next.products.length > 0 || next.storeUrl)) {
        setCatalog(next);
      }
    });
    return () => {
      active = false;
      listeners.delete(onUpdate);
    };
  }, []);
  return catalog;
}

/** Shopify products on sale. Empty until the store is connected. */
export function useShopProducts(): ShopProduct[] {
  return useShopCatalog().products;
}

/** His courses on Shopify, newest first */
export function useShopCourses(): ShopCourse[] {
  return useShopCatalog().courses;
}

/** Live Shopify storefront URL, or null when not connected. */
export function useShopStoreUrl(): string | null {
  return useShopCatalog().storeUrl;
}

/**
 * Converts any live Shopify product that isn't yet hardcoded in WARDROBE_ITEMS
 * into a full WardrobeItem so newly added Shopify drops show up everywhere automatically.
 */
export function shopProductToWardrobeItem(product: ShopProduct): WardrobeItem {
  const hay = `${product.title} ${product.productType ?? ''} ${product.itemId}`.toLowerCase();
  const isBottom = /\b(boxers?|briefs?|shorts?|pants?|jeans?|joggers?|sweatpants?|underwear|leggings?)\b/.test(hay);
  const isHeadwear = /\b(hats?|caps?|beanies?|buckets?|visors?|durags?|crowns?)\b/.test(hay);
  const isScarf = /\b(bandanas?|scarf|scarves)\b/.test(hay);
  const isLongSleeve = /\b(long[- ]?sleeves?|sweaters?|hoodies?|crews?|quarter[- ]?zips?|jackets?|knits?|pullovers?)\b/.test(hay);
  const firstVariant = product.variants.find((v) => v.available) ?? product.variants[0];
  const anyAvailable = product.variants.some((v) => v.available);

  const category: WardrobeItem['category'] = isHeadwear
    ? 'headwear'
    : isBottom
    ? 'bottoms'
    : 'tops';
  const merchCategory: WardrobeItem['merchCategory'] = isScarf
    ? 'scarves'
    : isBottom
    ? hay.includes('boxer') || hay.includes('brief')
      ? 'underwear'
      : hay.includes('short')
      ? 'shorts'
      : 'pants'
    : isLongSleeve
    ? 'long-sleeve-shirts'
    : 'tee-shirts';
  const isUnderwear = merchCategory === 'underwear';
  const isPants = merchCategory === 'pants';
  const bottomY = isUnderwear ? 52 : isPants ? 71 : 58;

  return {
    id: product.itemId,
    name: product.title,
    category,
    slot: isUnderwear || isScarf ? 'free' : isBottom ? 'bottoms' : isHeadwear ? 'hat' : 'shirt',
    merchCategory,
    availability: anyAvailable ? 'in_stock' : 'sold_out',
    price: firstVariant?.price ?? 0,
    zLayer: 'front',
    heroAnchor: isBottom
      ? { x: 50, y: bottomY, scale: 1, rotation: 0 }
      : isHeadwear
      ? { x: 50, y: 7.4, scale: 1, rotation: 0 }
      : { x: 50, y: 36, scale: 1, rotation: 0 },
    frontAnchor: isBottom
      ? { x: 50, y: isUnderwear ? 78 : bottomY, scale: isUnderwear ? 1.05 : 1, rotation: 0 }
      : isHeadwear
      ? { x: 50, y: 7.4, scale: 1, rotation: 0 }
      : { x: 50, y: 36, scale: 1, rotation: 0 },
    profileAnchor: isBottom
      ? { x: isUnderwear ? 48 : 50, y: isUnderwear ? 49 : bottomY, scale: isUnderwear ? 0.8 : isPants ? 0.96 : 0.95, rotation: 0 }
      : isHeadwear
      ? { x: 50, y: 7.4, scale: 0.96, rotation: 0 }
      : { x: 50, y: 36, scale: 0.94, rotation: 0 },
    baseWidthPct: isPants ? 28 : isBottom ? 27 : isHeadwear ? 21 : 41,
    tagline:
      product.description ||
      'Official TheWclubbiggs Shopify drop · made to order and shipped direct.',
    brand: 'TheWclubbiggs',
    retailer: 'TheWclubbiggs Official Store',
    affiliateUrl: product.productUrl,
    fulfillmentType: 'phygital-direct',
  };
}

/** Keep in step with normalizeShopSize in server.ts */
function normalizeSize(raw: string): string {
  const s = raw.replace(/\(.*?\)/g, '').replace(/\s+/g, '').toUpperCase();
  const x = /^(X{2,})(S|L)$/.exec(s);
  return x ? `${x[1].length}X${x[2]}` : s;
}

export function findShopVariant(
  products: ShopProduct[],
  itemId: string,
  size: string
): ShopVariant | undefined {
  const product = products.find((p) => p.itemId === itemId);
  if (!product) return undefined;
  const wanted = normalizeSize(size);
  return (
    product.variants.find((v) => v.size === wanted) ??
    (product.variants.length === 1 ? product.variants[0] : undefined)
  );
}

export function formatShopPrice(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);
  } catch {
    return `$${amount.toFixed(2)}`;
  }
}

/** Asks the server for a Shopify checkout page. Throws with a message fit to show the visitor. */
export async function createCheckout(lines: ShopLine[]): Promise<string> {
  let body: { checkoutUrl?: string; error?: string };
  try {
    const res = await fetch('/api/shop/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lines: lines.map(({ itemId, size, qty }) => ({ itemId, size, qty })) }),
    });
    body = await res.json();
  } catch {
    throw new Error("Checkout couldn't start. Check your connection and try again.");
  }
  if (!body.checkoutUrl) throw new Error(body.error || "Checkout couldn't start. Please try again.");
  return body.checkoutUrl;
}
