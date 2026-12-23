/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ExternalLink,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import type { WardrobeItem } from '../types/wardrobe';
import { getItemPartnerListing } from '../data/wardrobe';
import { getVariantSiblings, swatchBackground } from '../utils/variants';
import {
  addWardrobeItemToStorefrontBag,
  getStorefrontBagCount,
  PersistedStorefrontBagItem,
  readStorefrontBag,
  removeStorefrontBagItem,
  STOREFRONT_BAG_UPDATED_EVENT,
} from '../utils/storefrontBag';
import { findShopVariant, formatShopPrice, useShopProducts } from '../../services/shopifyShop';
import { ShopCheckoutButton } from './ShopCheckoutButton';
import { PrintfulGarmentViewer3D } from './PrintfulGarmentViewer3D';

interface PrintfulProductViewModalProps {
  initialItem: WardrobeItem;
  initialShowBag?: boolean;
  onClose: () => void;
  onTickSound?: () => void;
}

function defaultSizeFor(sizes: string[]): string {
  if (sizes.includes('M')) return 'M';
  if (sizes.includes('L')) return 'L';
  return sizes[0] ?? 'One Size';
}

function getSizingHint(item: WardrobeItem): string | null {
  if (item.id === 'wcb-printful-bandana') {
    return 'S is pet-size · pick M or L for grown-ups';
  }
  if (item.id === 'wcb-printful-quarter-zip') {
    return 'Unisex knit fit · may shrink slightly after first wash';
  }
  if (item.id.startsWith('wcb-printful-boxer-')) {
    return 'Smooth stretch fit · lined front pouch, no back seam';
  }
  return null;
}

export const PrintfulProductViewModal: React.FC<PrintfulProductViewModalProps> = ({
  initialItem,
  initialShowBag = false,
  onClose,
  onTickSound,
}) => {
  const [activeItem, setActiveItem] = useState<WardrobeItem>(initialItem);
  const siblings = useMemo(() => getVariantSiblings(activeItem), [activeItem]);
  const listing = useMemo(() => getItemPartnerListing(activeItem), [activeItem]);
  const sizes = useMemo(
    () => (listing.sizes && listing.sizes.length > 0 ? listing.sizes : ['S', 'M', 'L', 'XL']),
    [listing.sizes]
  );

  const [selectedSize, setSelectedSize] = useState<string>(() => defaultSizeFor(sizes));
  const [qty, setQty] = useState<number>(1);
  const [justAdded, setJustAdded] = useState<boolean>(false);
  const [bagItems, setBagItems] = useState<PersistedStorefrontBagItem[]>(() => readStorefrontBag());
  const [showBagDrawer, setShowBagDrawer] = useState<boolean>(initialShowBag);

  // Keep selectedSize valid if variant switches
  useEffect(() => {
    if (!sizes.includes(selectedSize)) {
      setSelectedSize(defaultSizeFor(sizes));
    }
  }, [sizes, selectedSize]);

  // Reset transient confirmation when changing item/size
  useEffect(() => {
    setJustAdded(false);
  }, [activeItem.id, selectedSize]);

  // Sync bag state with global storefront bag events
  useEffect(() => {
    const sync = () => setBagItems(readStorefrontBag());
    window.addEventListener(STOREFRONT_BAG_UPDATED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(STOREFRONT_BAG_UPDATED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  // Escape closes this product view without closing the parent rack
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [onClose]);

  const shopProducts = useShopProducts();
  const inShop = shopProducts.some((p) => p.itemId === activeItem.id);
  const shopVariant = findShopVariant(shopProducts, activeItem.id, selectedSize);
  const soldOut = inShop && !shopVariant?.available;
  const unitPrice = shopVariant?.price ?? activeItem.price;
  const priceText = (n: number) => formatShopPrice(n, shopVariant?.currency ?? 'USD');
  const entryPrice = (entry: PersistedStorefrontBagItem) =>
    findShopVariant(shopProducts, entry.itemId, entry.size)?.price ?? entry.price;
  // The bag can also hold pieces that aren't sold in the shop; those stay behind
  const checkoutLines = bagItems.filter((e) => findShopVariant(shopProducts, e.itemId, e.size)?.available);

  const bagCount = useMemo(() => getStorefrontBagCount(bagItems), [bagItems]);
  const bagSubtotal = bagItems.reduce((sum, entry) => sum + entryPrice(entry) * entry.qty, 0);
  const sizingHint = getSizingHint(activeItem);
  const displayTitle = activeItem.variant ? activeItem.variant.groupName : activeItem.name;

  const handleAddToBag = useCallback(() => {
    onTickSound?.();
    const updated = addWardrobeItemToStorefrontBag(activeItem, selectedSize, qty);
    setBagItems(updated);
    setJustAdded(true);
    window.setTimeout(() => {
      setJustAdded(false);
    }, 2200);
  }, [activeItem, onTickSound, qty, selectedSize]);

  const handleRemoveBagItem = useCallback(
    (key: string) => {
      onTickSound?.();
      setBagItems(removeStorefrontBagItem(key));
    },
    [onTickSound]
  );

  const modalContent = (
    <div
      data-dressup-submodal="true"
      role="dialog"
      aria-modal="true"
      aria-label={`${displayTitle} product view`}
      className="fixed inset-0 z-[140] flex items-center justify-center bg-[#061D5C]/65 p-2 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-[980px] max-h-[92dvh] rounded-2xl bg-white border-2 border-[#0D2F8A] shadow-[0_24px_70px_rgba(6,29,92,0.4)] overflow-hidden flex flex-col md:flex-row">
        {/* Left: Turnable 360° 3D Garment Stage */}
        <div className="w-full md:w-[55%] h-[330px] sm:h-[400px] md:h-auto md:min-h-[540px] border-b-2 md:border-b-0 md:border-r-2 border-[#0D2F8A] shrink-0">
          <PrintfulGarmentViewer3D item={activeItem} onTickSound={onTickSound} />
        </div>

        {/* Right: Contiguous Retail Purchase Module */}
        <div className="flex-1 min-w-0 flex flex-col bg-white overflow-y-auto">
          {/* Top header bar */}
          <div className="flex items-start justify-between gap-3 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 border-b border-[#DBEAFE]">
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#1D4ED8]">
                Official W Club Merch · Made to Order
              </p>
              <h2 className="mt-1 font-display font-extrabold text-xl sm:text-2xl text-[#061D5C] leading-tight">
                {displayTitle}
              </h2>
              <div className="mt-1.5 flex items-baseline gap-2.5">
                <span className="font-mono-tabular text-xl font-extrabold text-[#061D5C]">
                  {priceText(unitPrice)}
                </span>
                <span className="text-[12px] font-semibold text-[#133EA8]">
                  {listing.stockLabel}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onTickSound?.();
                onClose();
              }}
              aria-label="Close product view"
              className="shrink-0 w-9 h-9 rounded-full bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#061D5C] inline-flex items-center justify-center transition-colors"
            >
              <X className="w-4.5 h-4.5" />
            </button>
          </div>

          {/* Purchase Controls Body */}
          <div className="flex-1 px-4 sm:px-6 py-4 space-y-5">
            {/* Colorway / Edition Switcher (when variants exist) */}
            {siblings.length > 1 && (
              <div>
                <div className="flex items-center justify-between text-[12px] mb-2">
                  <span className="font-extrabold uppercase tracking-[0.06em] text-[#061D5C]">
                    Colorway
                  </span>
                  <span className="font-semibold text-[#1D4ED8]">
                    {activeItem.variant?.label}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {siblings.map((variantItem) => {
                    const isSelected = variantItem.id === activeItem.id;
                    return (
                      <button
                        key={variantItem.id}
                        type="button"
                        onClick={() => {
                          onTickSound?.();
                          setActiveItem(variantItem);
                        }}
                        className={`inline-flex items-center gap-2 h-9 px-3 rounded-lg border text-[12px] font-extrabold transition-colors ${
                          isSelected
                            ? 'bg-[#0D2F8A] text-[#8CF7BE] border-[#0D2F8A]'
                            : 'bg-[#EFF6FF] text-[#061D5C] border-[#BFDBFE] hover:border-[#0D2F8A]'
                        }`}
                      >
                        {variantItem.variant && (
                          <span
                            aria-hidden="true"
                            className="w-3.5 h-3.5 rounded-full border border-white/80 shrink-0"
                            style={{ background: swatchBackground(variantItem.variant.colors) }}
                          />
                        )}
                        <span>{variantItem.variant?.label ?? variantItem.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Size Selector */}
            <div>
              <div className="flex items-center justify-between text-[12px] mb-2">
                <span className="font-extrabold uppercase tracking-[0.06em] text-[#061D5C]">
                  Size
                </span>
                <span className="font-mono-tabular font-bold text-[#1D4ED8]">
                  Selected: {selectedSize}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {sizes.map((size) => {
                  const selected = size === selectedSize;
                  const gone = inShop && !findShopVariant(shopProducts, activeItem.id, size)?.available;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => {
                        onTickSound?.();
                        setSelectedSize(size);
                      }}
                      aria-pressed={selected}
                      aria-label={gone ? `${size}, sold out` : size}
                      className={`h-10 rounded-lg border font-mono-tabular text-[13px] font-extrabold transition-colors ${
                        selected
                          ? 'bg-[#0D2F8A] text-[#8CF7BE] border-[#0D2F8A]'
                          : 'bg-white text-[#061D5C] border-[#BFDBFE] hover:border-[#0D2F8A] hover:bg-[#EFF6FF]'
                      } ${gone ? 'line-through opacity-55' : ''}`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>

              {sizingHint && (
                <p className="mt-2 text-[12px] font-medium text-[#133EA8] leading-snug">
                  {sizingHint}
                </p>
              )}
            </div>

            {/* Quantity + Primary Add to Bag CTA */}
            <div className="flex items-stretch gap-2.5">
              <div
                aria-label="Quantity"
                className="shrink-0 inline-flex items-center rounded-xl border border-[#BFDBFE] bg-[#F8FBFF]"
              >
                <button
                  type="button"
                  onClick={() => {
                    onTickSound?.();
                    setQty((n) => Math.max(1, n - 1));
                  }}
                  aria-label="Decrease quantity"
                  disabled={qty <= 1}
                  className="w-9 h-12 inline-flex items-center justify-center text-[#061D5C] hover:bg-[#DBEAFE] disabled:opacity-35 rounded-l-xl transition-colors"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-8 text-center font-mono-tabular text-[14px] font-extrabold text-[#061D5C]">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onTickSound?.();
                    setQty((n) => Math.min(10, n + 1));
                  }}
                  aria-label="Increase quantity"
                  disabled={qty >= 10}
                  className="w-9 h-12 inline-flex items-center justify-center text-[#061D5C] hover:bg-[#DBEAFE] disabled:opacity-35 rounded-r-xl transition-colors"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleAddToBag}
                disabled={soldOut}
                className={`disabled:opacity-60 disabled:cursor-not-allowed flex-1 h-12 px-4 rounded-xl inline-flex items-center justify-center gap-2 text-[14px] font-extrabold transition-colors ${
                  justAdded
                    ? 'bg-[#10B981] text-white'
                    : 'bg-[#0D2F8A] hover:bg-[#061D5C] text-[#8CF7BE]'
                }`}
              >
                {soldOut ? (
                  <span>Sold out in {selectedSize}</span>
                ) : justAdded ? (
                  <>
                    <Check className="w-4.5 h-4.5" />
                    <span>Added to Bag ({selectedSize})</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4.5 h-4.5" />
                    <span>
                      Add to Bag ·{' '}
                      <span className="font-mono-tabular">
                        {priceText(unitPrice * qty)}
                      </span>
                    </span>
                  </>
                )}
              </button>
            </div>

            {/* Printful store link, until this piece is on sale in the Shopify shop */}
            {!inShop && activeItem.affiliateUrl && (
              <a
                href={activeItem.affiliateUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onTickSound?.()}
                className="w-full h-10 px-4 rounded-xl border border-[#BFDBFE] hover:border-[#0D2F8A] bg-[#EFF6FF] text-[#061D5C] inline-flex items-center justify-center gap-2 text-[13px] font-extrabold transition-colors"
              >
                <span>Open Direct on Printful</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#1D4ED8]" />
              </a>
            )}

            {/* Garment Details */}
            {activeItem.tagline && (
              <div className="pt-3 border-t border-[#DBEAFE]">
                <h3 className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#1D4ED8] mb-1">
                  Garment Details
                </h3>
                <p className="text-[13px] leading-relaxed text-[#1E3A8A]">
                  {activeItem.tagline}
                </p>
              </div>
            )}
          </div>

          {/* Live Bag Summary Footer */}
          <div className="shrink-0 border-t-2 border-[#DBEAFE] bg-[#F4F8FF] px-4 sm:px-6 py-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[13px] font-extrabold text-[#061D5C]">
                <ShoppingBag className="w-4 h-4 text-[#1D4ED8]" />
                <span>
                  Your Bag{' '}
                  <span className="font-mono-tabular text-[#1D4ED8]">({bagCount})</span>
                </span>
                {bagCount > 0 && (
                  <span className="font-mono-tabular text-[#061D5C]">
                    · ${bagSubtotal.toFixed(2)}
                  </span>
                )}
              </div>
              {bagCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onTickSound?.();
                    setShowBagDrawer((v) => !v);
                  }}
                  className="text-[12px] font-extrabold text-[#1D4ED8] hover:text-[#061D5C] underline underline-offset-2"
                >
                  {showBagDrawer ? 'Hide Bag' : 'Review Bag'}
                </button>
              )}
            </div>

            {showBagDrawer && bagItems.length > 0 && (
              <ul className="mt-2.5 max-h-[150px] overflow-y-auto divide-y divide-[#DBEAFE] rounded-xl bg-white border border-[#BFDBFE] px-3">
                {bagItems.map((entry) => (
                  <li
                    key={entry.key}
                    className="py-2 flex items-center justify-between gap-2 text-[12px]"
                  >
                    <div className="min-w-0">
                      <div className="font-extrabold text-[#061D5C] truncate">
                        {entry.name}
                      </div>
                      <div className="font-mono-tabular text-[#133EA8]">
                        Size {entry.size} · Qty {entry.qty} · $
                        {(entryPrice(entry) * entry.qty).toFixed(2)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveBagItem(entry.key)}
                      aria-label={`Remove ${entry.name} size ${entry.size} from bag`}
                      className="shrink-0 w-7 h-7 rounded-lg hover:bg-[#FEE2E2] text-[#64748B] hover:text-[#DC2626] inline-flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {checkoutLines.length > 0 && (
              <div className="mt-2.5">
                <ShopCheckoutButton
                  products={shopProducts}
                  lines={checkoutLines}
                  onStart={onTickSound}
                  className="bg-[#34C786] hover:bg-[#23B574] text-[#063B24]"
                />
                {checkoutLines.length < bagItems.length && (
                  <p className="mt-1 text-[12px] font-semibold text-[#133EA8]">
                    Some pieces in your bag aren&apos;t in the shop right now, so they won&apos;t be in this order.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modalContent;
  return createPortal(modalContent, document.body);
};
