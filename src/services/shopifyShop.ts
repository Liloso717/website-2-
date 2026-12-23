/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';

/**
 * Real merch sold through Shopify. The server reads products and starts the
 * checkout; payment always happens on Shopify's own page, never on this site.
 */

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
  variants: ShopVariant[];
}
export interface ShopLine {
  itemId: string;
  size: string;
  qty: number;
}

const NO_PRODUCTS: ShopProduct[] = [];
let request: Promise<ShopProduct[]> | null = null;

function fetchProducts(): Promise<ShopProduct[]> {
  request ??= fetch('/api/shop/products')
    .then((res) => (res.ok ? res.json() : { products: [] }))
    .then((body: { products?: ShopProduct[] }) => (Array.isArray(body.products) ? body.products : []))
    .catch(() => {
      request = null; // Offline or a hiccup: try again next time a product opens
      return [];
    });
  return request;
}

/** Shopify products on sale. Empty until the store is connected, and the Printful links stay. */
export function useShopProducts(): ShopProduct[] {
  const [products, setProducts] = useState<ShopProduct[]>(NO_PRODUCTS);
  useEffect(() => {
    let active = true;
    void fetchProducts().then((p) => {
      if (active && p.length > 0) setProducts(p);
    });
    return () => {
      active = false;
    };
  }, []);
  return products;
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
