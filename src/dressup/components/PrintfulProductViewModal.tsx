/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Image,
  Minus,
  Plus,
  RotateCw,
  ShoppingBag,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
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
  updateStorefrontBagItemQty,
} from '../utils/storefrontBag';
import { getProductPhotoUrl } from '../data/productArt';
import { findShopVariant, formatShopPrice, useShopProducts } from '../../services/shopifyShop';
import { ShopCheckoutButton } from './ShopCheckoutButton';
import { PrintfulGarmentViewer3D } from './PrintfulGarmentViewer3D';

interface PrintfulProductViewModalProps {
  initialItem: WardrobeItem;
  initialShowBag?: boolean;
  onOpenBag?: () => void;
  onClose: () => void;
  onTickSound?: () => void;
}

function defaultSizeFor(sizes: string[]): string {
  if (sizes.includes('M')) return 'M';
  if (sizes.includes('L')) return 'L';
  return sizes[0] ?? 'One Size';
}

function getSizingHint(item: WardrobeItem): string | null {
  if (item.id === 'all-over-print-unisex-wide-leg-pants') {
    return 'Relaxed unisex wide-leg fit · stretchy mid-weight knit with side pockets & drawstring waist';
  }
  if (item.id === 'all-over-print-unisex-athletic-long-shorts-4') {
    return '4-way stretch microfiber · 6.3" inseam, elastic drawstring waist & mesh pockets';
  }
  if (item.id === 'all-over-print-beanie') {
    return 'Double-layered regular fit · size up for a slouchy fit';
  }
  if (item.id === 'boxy-football-jersey') {
    return 'Relaxed boxy fit · silky stretch top & breathable heavy mesh bottom';
  }
  if (item.id === 'long-sleeve-fitted-crew') {
    return 'Classic fitted long sleeve · 100% combed ringspun cotton';
  }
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
  onOpenBag,
  onClose,
  onTickSound,
}) => {
  const [activeItem, setActiveItem] = useState<WardrobeItem>(initialItem);
  const siblings = useMemo(() => getVariantSiblings(activeItem), [activeItem]);
  const listing = useMemo(() => getItemPartnerListing(activeItem), [activeItem]);
  const shopProducts = useShopProducts();
  const liveProduct = useMemo(
    () => shopProducts.find((p) => p.itemId === activeItem.id),
    [shopProducts, activeItem.id]
  );
  const sizes = useMemo(() => {
    if (liveProduct && liveProduct.variants.length > 0) {
      const seen = new Set<string>();
      const out: string[] = [];
      for (const v of liveProduct.variants) {
        const label =
          activeItem.id === 'wcb-printful-bandana' && v.size === 'S'
            ? 'S (pet)'
            : v.size === 'DEFAULTTITLE'
            ? 'One Size'
            : v.size;
        if (!seen.has(label)) {
          seen.add(label);
          out.push(label);
        }
      }
      if (out.length > 0) return out;
    }
    return listing.sizes && listing.sizes.length > 0 ? listing.sizes : ['S', 'M', 'L', 'XL'];
  }, [liveProduct, activeItem.id, listing.sizes]);

  const [selectedSize, setSelectedSize] = useState<string>(() => defaultSizeFor(sizes));
  const [qty, setQty] = useState<number>(1);
  const [justAdded, setJustAdded] = useState<boolean>(false);
  const [bagItems, setBagItems] = useState<PersistedStorefrontBagItem[]>(() => readStorefrontBag());
  const [showBagDrawer, setShowBagDrawer] = useState<boolean>(initialShowBag);
  const [viewMode, setViewMode] = useState<'photos' | '3d'>('photos');
  const [photoIdx, setPhotoIdx] = useState<number>(0);
  const [photoZoomed, setPhotoZoomed] = useState<boolean>(false);
  const [zoomOrigin, setZoomOrigin] = useState<{ x: number; y: number }>({ x: 50, y: 50 });

  // Keep selectedSize valid if variant switches
  useEffect(() => {
    if (!sizes.includes(selectedSize)) {
      setSelectedSize(defaultSizeFor(sizes));
    }
  }, [sizes, selectedSize]);

  // Reset gallery index & zoom when switching product colorway
  useEffect(() => {
    setPhotoIdx(0);
    setPhotoZoomed(false);
  }, [activeItem.id]);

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

  const inShop = Boolean(liveProduct);
  const shopVariant = findShopVariant(shopProducts, activeItem.id, selectedSize);
  const soldOut = inShop && !shopVariant?.available;
  const unitPrice = shopVariant?.price ?? activeItem.price;
  const priceText = (n: number) => formatShopPrice(n, shopVariant?.currency ?? 'USD');
  const entryPrice = (entry: PersistedStorefrontBagItem) =>
    findShopVariant(shopProducts, entry.itemId, entry.size)?.price ?? entry.price;
  // The bag can also hold pieces that aren't sold in the shop; those stay behind
  const checkoutLines = bagItems.filter((e) => findShopVariant(shopProducts, e.itemId, e.size)?.available);

  // Live Shopify product mockup photos (falls back to single same-origin photo if catalog still loading)
  const galleryImages = useMemo(() => {
    if (liveProduct?.images && liveProduct.images.length > 0) {
      return liveProduct.images;
    }
    const fallbackUrl = getProductPhotoUrl(activeItem.id);
    if (!fallbackUrl) return [];
    return [{ index: 0, label: 'Front', url: fallbackUrl, proxyUrl: fallbackUrl }];
  }, [liveProduct, activeItem.id]);

  const safePhotoIdx = galleryImages.length > 0 ? Math.min(photoIdx, galleryImages.length - 1) : 0;
  const currentPhoto = galleryImages[safePhotoIdx] ?? null;
  const backPhotoUrl = liveProduct?.backImageUrl
    ? `/api/shop/image/${encodeURIComponent(activeItem.id)}?side=back`
    : undefined;

  const bagCount = useMemo(() => getStorefrontBagCount(bagItems), [bagItems]);
  const bagSubtotal = bagItems.reduce((sum, entry) => sum + entryPrice(entry) * entry.qty, 0);
  const sizingHint = getSizingHint(activeItem);
  const displayTitle = activeItem.variant
    ? activeItem.variant.groupName
    : liveProduct?.title || activeItem.name;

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
      className="fixed inset-0 z-[140] flex items-center justify-center bg-[#0F0C0A]/70 p-2 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-[980px] max-h-[92dvh] rounded-2xl bg-white border-2 border-[#1B1815] shadow-[0_24px_70px_rgba(15,12,10,0.45)] overflow-hidden flex flex-col md:flex-row">
        {/* Left: Shopify Product Mockup Gallery + 360° 3D Garment Stage */}
        <div className="w-full md:w-[55%] h-[390px] sm:h-[450px] md:h-auto md:min-h-[560px] border-b md:border-b-0 md:border-r border-[#1B1815]/15 shrink-0 flex flex-col bg-white overflow-hidden">
          {/* Top view mode bar */}
          <div className="shrink-0 flex items-center justify-between gap-2 px-3 sm:px-4 py-2 bg-[#FAF7F0] border-b border-[#1B1815]/12">
            <div className="inline-flex items-center rounded-lg bg-[#EFE9DA] border border-[#1B1815]/12 p-0.5">
              <button
                type="button"
                onClick={() => {
                  onTickSound?.();
                  setViewMode('photos');
                }}
                aria-pressed={viewMode === 'photos'}
                className={`h-7 px-2.5 rounded-md inline-flex items-center gap-1.5 text-[11px] font-extrabold transition-colors cursor-pointer ${
                  viewMode === 'photos'
                    ? 'bg-[#1B1815] text-white shadow-xs'
                    : 'text-[#1B1815]/75 hover:text-[#1B1815] hover:bg-white/70'
                }`}
              >
                <Image className="w-3.5 h-3.5" />
                <span>Photos{galleryImages.length > 1 ? ` (${galleryImages.length})` : ''}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onTickSound?.();
                  setViewMode('3d');
                  setPhotoZoomed(false);
                }}
                aria-pressed={viewMode === '3d'}
                className={`h-7 px-2.5 rounded-md inline-flex items-center gap-1.5 text-[11px] font-extrabold transition-colors cursor-pointer ${
                  viewMode === '3d'
                    ? 'bg-[#1B1815] text-white shadow-xs'
                    : 'text-[#1B1815]/75 hover:text-[#1B1815] hover:bg-white/70'
                }`}
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>360° 3D</span>
              </button>
            </div>

            {viewMode === 'photos' && currentPhoto && (
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-[#1B1815]/65">
                  {currentPhoto.label}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onTickSound?.();
                    setPhotoZoomed((z) => !z);
                  }}
                  aria-label={photoZoomed ? 'Zoom out product photo' : 'Zoom in product photo'}
                  className="w-7 h-7 rounded-md bg-white border border-[#1B1815]/15 hover:border-[#1B1815] text-[#1B1815] inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  {photoZoomed ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
                </button>
              </div>
            )}
          </div>

          {/* Primary Showcase Surface */}
          <div className="relative flex-1 min-h-0 overflow-hidden bg-white">
            {viewMode === '3d' ? (
              <PrintfulGarmentViewer3D
                item={activeItem}
                backPhotoUrl={backPhotoUrl}
                onTickSound={onTickSound}
              />
            ) : currentPhoto ? (
              <div
                onClick={() => {
                  onTickSound?.();
                  setPhotoZoomed((z) => !z);
                }}
                onMouseMove={(e) => {
                  if (!photoZoomed) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
                  const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
                  setZoomOrigin({ x, y });
                }}
                className={`relative w-full h-full flex items-center justify-center p-4 sm:p-6 select-none overflow-hidden ${
                  photoZoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'
                }`}
              >
                <img
                  key={currentPhoto.proxyUrl}
                  src={currentPhoto.url}
                  onError={(e) => {
                    if (e.currentTarget.src !== currentPhoto.proxyUrl) {
                      e.currentTarget.src = currentPhoto.proxyUrl;
                    }
                  }}
                  alt={`${displayTitle} — ${currentPhoto.label}`}
                  draggable={false}
                  style={
                    photoZoomed
                      ? {
                          transform: 'scale(1.85)',
                          transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                        }
                      : undefined
                  }
                  className="max-w-full max-h-full object-contain transition-transform duration-200 ease-out"
                />

                {galleryImages.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onTickSound?.();
                        setPhotoZoomed(false);
                        setPhotoIdx((idx) => (idx - 1 + galleryImages.length) % galleryImages.length);
                      }}
                      aria-label="Previous product photo"
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/95 hover:bg-[#FAF7F0] border border-[#1B1815]/20 text-[#1B1815] shadow-sm inline-flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4.5 h-4.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onTickSound?.();
                        setPhotoZoomed(false);
                        setPhotoIdx((idx) => (idx + 1) % galleryImages.length);
                      }}
                      aria-label="Next product photo"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/95 hover:bg-[#FAF7F0] border border-[#1B1815]/20 text-[#1B1815] shadow-sm inline-flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-4.5 h-4.5" />
                    </button>
                  </>
                )}
              </div>
            ) : (
              <PrintfulGarmentViewer3D
                item={activeItem}
                backPhotoUrl={backPhotoUrl}
                onTickSound={onTickSound}
              />
            )}
          </div>

          {/* Bottom Shopify Product Photo Thumbnail Strip */}
          {galleryImages.length > 0 && (
            <div className="shrink-0 border-t border-[#1B1815]/12 bg-[#FAF7F0] px-3 py-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="flex items-center gap-2 min-w-max">
                {galleryImages.map((img, idx) => {
                  const isActive = viewMode === 'photos' && safePhotoIdx === idx;
                  return (
                    <button
                      key={`${activeItem.id}-thumb-${img.index}`}
                      type="button"
                      onClick={() => {
                        onTickSound?.();
                        setViewMode('photos');
                        setPhotoIdx(idx);
                        setPhotoZoomed(false);
                      }}
                      aria-label={`View ${img.label} photo`}
                      aria-pressed={isActive}
                      className={`group relative w-14 h-14 sm:w-16 sm:h-16 rounded-lg bg-white border-2 p-1 flex flex-col items-center justify-center overflow-hidden transition-all cursor-pointer shrink-0 ${
                        isActive
                          ? 'border-[#1B1815] ring-2 ring-[#E5C158]/75'
                          : 'border-[#1B1815]/15 hover:border-[#1B1815]/50'
                      }`}
                    >
                      <img
                        src={img.url}
                        onError={(e) => {
                          if (e.currentTarget.src !== img.proxyUrl) {
                            e.currentTarget.src = img.proxyUrl;
                          }
                        }}
                        alt={img.label}
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                        className="w-full h-full object-contain"
                      />
                      <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#1B1815]/82 text-white text-[9px] font-bold leading-tight py-0.5 text-center truncate px-0.5">
                        {img.label}
                      </span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    onTickSound?.();
                    setViewMode('3d');
                    setPhotoZoomed(false);
                  }}
                  aria-label="Inspect in 360 degree 3D turn view"
                  aria-pressed={viewMode === '3d'}
                  className={`w-14 h-14 sm:w-16 sm:h-16 rounded-lg border-2 flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer shrink-0 ${
                    viewMode === '3d'
                      ? 'bg-[#1B1815] border-[#1B1815] text-[#F7DF94] ring-2 ring-[#E5C158]/75'
                      : 'bg-white border-[#1B1815]/15 hover:border-[#1B1815] text-[#1B1815]'
                  }`}
                >
                  <RotateCw className="w-4 h-4" />
                  <span className="text-[10px] font-extrabold leading-none">360° 3D</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Contiguous Retail Purchase Module */}
        <div className="flex-1 min-w-0 flex flex-col bg-white overflow-y-auto">
          {/* Top header bar */}
          <div className="flex items-start justify-between gap-3 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 border-b border-neutral-200">
            <div className="min-w-0">
              <p className="text-[11px] font-mono-tabular font-bold uppercase tracking-[0.12em] text-neutral-500">
                Official W Club Merch · Made to Order
              </p>
              <h2 className="mt-1 font-display font-extrabold text-xl sm:text-2xl text-[#1B1815] leading-tight">
                {displayTitle}
              </h2>
              <div className="mt-1.5 flex items-baseline gap-2.5">
                <span className="font-mono-tabular text-xl font-extrabold text-[#1B1815]">
                  {priceText(unitPrice)}
                </span>
                <span className="text-[12px] font-medium text-neutral-500">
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
              className="shrink-0 w-9 h-9 rounded-full bg-[#FAF7F0] hover:bg-[#EFE9DA] border border-[#1B1815]/15 text-[#1B1815] inline-flex items-center justify-center transition-colors cursor-pointer"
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
                  <span className="font-mono-tabular font-bold uppercase tracking-[0.1em] text-[#1B1815]">
                    Colorway
                  </span>
                  <span className="font-semibold text-neutral-600">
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
                        className={`inline-flex items-center gap-2 h-9 px-3 rounded-lg border text-[12px] font-extrabold transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#1B1815] text-white border-[#1B1815]'
                            : 'bg-[#FAF7F0] text-[#1B1815] border-[#1B1815]/20 hover:border-[#1B1815]'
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
                <span className="font-mono-tabular font-bold uppercase tracking-[0.1em] text-[#1B1815]">
                  Size
                </span>
                <span className="font-mono-tabular font-bold text-neutral-600">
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
                      className={`h-10 rounded-lg border font-mono-tabular text-[13px] font-extrabold transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#1B1815] text-white border-[#1B1815]'
                          : 'bg-white text-[#1B1815] border-neutral-300 hover:border-[#1B1815] hover:bg-[#FAF7F0]'
                      } ${gone ? 'line-through opacity-50' : ''}`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>

              {sizingHint && (
                <p className="mt-2 text-[12px] font-medium text-neutral-600 leading-snug">
                  {sizingHint}
                </p>
              )}
            </div>

            {/* Quantity + Primary Add to Bag CTA */}
            <div className="flex items-stretch gap-2.5">
              <div
                aria-label="Quantity"
                className="shrink-0 inline-flex items-center rounded-xl border border-neutral-300 bg-[#FAF7F0]"
              >
                <button
                  type="button"
                  onClick={() => {
                    onTickSound?.();
                    setQty((n) => Math.max(1, n - 1));
                  }}
                  aria-label="Decrease quantity"
                  disabled={qty <= 1}
                  className="w-9 h-12 inline-flex items-center justify-center text-[#1B1815] hover:bg-[#EFE9DA] disabled:opacity-35 rounded-l-xl transition-colors cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-8 text-center font-mono-tabular text-[14px] font-extrabold text-[#1B1815]">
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
                  className="w-9 h-12 inline-flex items-center justify-center text-[#1B1815] hover:bg-[#EFE9DA] disabled:opacity-35 rounded-r-xl transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleAddToBag}
                disabled={soldOut}
                className={`disabled:opacity-60 disabled:cursor-not-allowed flex-1 h-12 px-4 rounded-xl inline-flex items-center justify-center gap-2 text-[14px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  justAdded
                    ? 'bg-[#34C786] text-[#063B24]'
                    : 'bg-[#1B1815] hover:bg-[#2C2722] text-white'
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
                className="w-full h-10 px-4 rounded-xl border border-neutral-300 hover:border-[#1B1815] bg-[#FAF7F0] text-[#1B1815] inline-flex items-center justify-center gap-2 text-[13px] font-extrabold transition-colors"
              >
                <span>Open Direct on Store</span>
                <ExternalLink className="w-3.5 h-3.5 text-neutral-600" />
              </a>
            )}

            {/* Garment Details */}
            {activeItem.tagline && (
              <div className="pt-3 border-t border-neutral-200">
                <h3 className="text-[11px] font-mono-tabular font-bold uppercase tracking-[0.12em] text-neutral-500 mb-1">
                  Garment Details
                </h3>
                <p className="text-[13px] leading-relaxed text-neutral-700">
                  {activeItem.tagline}
                </p>
              </div>
            )}
          </div>

          {/* Live Bag Summary & Checkout Footer */}
          <div className="shrink-0 border-t border-[#1B1815]/15 bg-[#FAF7F0] px-4 sm:px-6 py-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[13px] font-extrabold text-[#1B1815]">
                <ShoppingBag className="w-4 h-4 text-[#1B1815]" />
                <span>
                  Your Bag{' '}
                  <span className="font-mono-tabular text-neutral-600">({bagCount})</span>
                </span>
                {bagCount > 0 && (
                  <span className="font-mono-tabular text-[#1B1815]">
                    · ${bagSubtotal.toFixed(2)}
                  </span>
                )}
              </div>
              {bagCount > 0 && (
                <div className="flex items-center gap-3">
                  {onOpenBag && (
                    <button
                      type="button"
                      onClick={() => {
                        onTickSound?.();
                        onOpenBag();
                      }}
                      className="text-[12px] font-extrabold text-[#1B1815] hover:underline underline-offset-2 cursor-pointer whitespace-nowrap"
                    >
                      Try On Model
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onTickSound?.();
                      setShowBagDrawer((v) => !v);
                    }}
                    className="text-[12px] font-bold text-neutral-600 hover:text-[#1B1815] underline underline-offset-2 cursor-pointer whitespace-nowrap"
                  >
                    {showBagDrawer ? 'Hide Bag' : 'Review Bag'}
                  </button>
                </div>
              )}
            </div>

            {showBagDrawer && bagItems.length > 0 && (
              <ul className="mt-2.5 max-h-[168px] overflow-y-auto divide-y divide-neutral-200/80 rounded-xl bg-white border border-neutral-200 px-3">
                {bagItems.map((entry) => (
                  <li
                    key={entry.key}
                    className="py-2 flex items-center justify-between gap-2 text-[12px]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-[#1B1815] truncate">
                        {entry.name}
                      </div>
                      <div className="font-mono-tabular text-neutral-600">
                        Size {entry.size} · ${(entryPrice(entry) * entry.qty).toFixed(2)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <div className="inline-flex items-center border border-neutral-200 rounded-md overflow-hidden bg-white">
                        <button
                          type="button"
                          onClick={() => {
                            onTickSound?.();
                            setBagItems(updateStorefrontBagItemQty(entry.key, -1));
                          }}
                          aria-label={`Decrease quantity for ${entry.name}`}
                          className="w-6 h-7 flex items-center justify-center text-neutral-600 hover:bg-neutral-100 cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="min-w-[20px] text-center text-[11px] font-mono-tabular font-bold text-[#1B1815]">
                          {entry.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onTickSound?.();
                            setBagItems(updateStorefrontBagItemQty(entry.key, 1));
                          }}
                          aria-label={`Increase quantity for ${entry.name}`}
                          className="w-6 h-7 flex items-center justify-center text-neutral-600 hover:bg-neutral-100 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveBagItem(entry.key)}
                        aria-label={`Remove ${entry.name} size ${entry.size} from bag`}
                        className="shrink-0 w-7 h-7 rounded-md border border-neutral-200 hover:border-rose-500 hover:text-rose-600 text-neutral-500 inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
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
                />
                {checkoutLines.length < bagItems.length && (
                  <p className="mt-1 text-[12px] font-medium text-neutral-600">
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
