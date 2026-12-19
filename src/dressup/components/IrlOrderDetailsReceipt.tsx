import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  MapPin,
  Pencil,
  Phone,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Tag,
  Truck,
} from 'lucide-react';
import { WardrobeItem } from '../types/wardrobe';
import { IrlModelLook } from '../data/irlModels';
import { getItemPartnerListing } from '../data/wardrobe';
import { ItemArtwork } from './ItemArtwork';
import { SizeMeasurementsCard } from './SizeMeasurementsCard';
import { soundEngine } from '../utils/sound';
import { useHaptics } from '../hooks/useHaptics';
import {
  CARRIER_OPTIONS,
  CARRIER_SHIPPING_CENTS,
  CompletedReceiptPayload,
  computeReceiptPricing,
  DEFAULT_PROMO_CODE,
  DEFAULT_SHIPPING_CARRIER,
  formatUsd,
  ReceiptCatalogLineInput,
  ReceiptPricingSummary,
} from './OutfitReceiptPrinter';

interface IrlOrderDetailsReceiptProps {
  irlModelLook: IrlModelLook;
  catalogLines: ReceiptCatalogLineInput[];
  selectedSizes: Record<string, string>;
  onChangeSize?: (itemId: string, size: string) => void;
  defaultCustomerName?: string;
  onPricingChange?: (summary: ReceiptPricingSummary) => void;
  onOrderPlaced: (payload: CompletedReceiptPayload) => string;
  onViewOnRack: (orderId: string) => void;
  onBack?: () => void;
}

interface BrandHouseMeta {
  monogram: string;
  badgeBg: string;
  badgeText: string;
  ringColor: string;
  itemsCountLabel: string;
  followersLabel: string;
  tagLabel: string;
}

const BRAND_HOUSE_PRESETS: Record<string, BrandHouseMeta> = {
  'TheWclubbiggs IRL': {
    monogram: 'WCB',
    badgeBg: '#111111',
    badgeText: '#FFFFFF',
    ringColor: '#7C3AED',
    itemsCountLabel: '2.5K Items',
    followersLabel: '695K followers',
    tagLabel: 'Trends',
  },
  'Nashville Leather Co.': {
    monogram: 'NLC',
    badgeBg: '#1B2A6B',
    badgeText: '#FDE047',
    ringColor: '#6366F1',
    itemsCountLabel: '359 Items',
    followersLabel: '18.6K followers',
    tagLabel: 'Trends',
  },
  'Blundstone / Heritage': {
    monogram: 'BLN',
    badgeBg: '#27272A',
    badgeText: '#F5F5F4',
    ringColor: '#9333EA',
    itemsCountLabel: '1.8K Items',
    followersLabel: '412K followers',
    tagLabel: 'Trends',
  },
  'TheWclubbiggs Atelier': {
    monogram: 'WCA',
    badgeBg: '#0D2F8A',
    badgeText: '#8CF7BE',
    ringColor: '#7C3AED',
    itemsCountLabel: '1.2K Items',
    followersLabel: '520K followers',
    tagLabel: 'Trends',
  },
};

function getBrandHouseMeta(brand: string): BrandHouseMeta {
  if (BRAND_HOUSE_PRESETS[brand]) return BRAND_HOUSE_PRESETS[brand];
  const words = brand
    .replace(/[^A-Za-z0-9 ]/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const monogram =
    words.length >= 2
      ? `${words[0][0]}${words[1][0]}${words[1][1] ?? ''}`.toUpperCase()
      : brand.slice(0, 3).toUpperCase();
  let hash = 0;
  for (let i = 0; i < brand.length; i++) {
    hash = (hash * 31 + brand.charCodeAt(i)) % 997;
  }
  const itemsNum = 240 + (hash % 2400);
  const followersK = 14 + (hash % 780);
  return {
    monogram,
    badgeBg: hash % 2 === 0 ? '#18181B' : '#1E3A8A',
    badgeText: hash % 2 === 0 ? '#FFFFFF' : '#FDE047',
    ringColor: '#8B5CF6',
    itemsCountLabel:
      itemsNum >= 1000
        ? `${(itemsNum / 1000).toFixed(1)}K Items`
        : `${itemsNum} Items`,
    followersLabel: `${followersK}K followers`,
    tagLabel: 'Trends',
  };
}

function getItemColorwayLabel(item: WardrobeItem): string {
  const lower = `${item.name} ${item.tagline}`.toLowerCase();
  if (lower.includes('stone')) return 'Washed Stone';
  if (lower.includes('paisley') || lower.includes('earth')) return 'Earth Paisley';
  if (lower.includes('waffle') || lower.includes('taupe') || lower.includes('heather'))
    return 'Heather Taupe';
  if (lower.includes('chestnut')) return 'Chestnut Brown';
  if (lower.includes('light-wash') || lower.includes('sky-blue'))
    return 'Light Wash Blue';
  if (lower.includes('suede') || lower.includes('brown')) return 'Weathered Suede';
  if (lower.includes('tan') || lower.includes('silk')) return 'Warm Tan';
  if (lower.includes('croc')) return 'Espresso Croc';
  if (lower.includes('gold') || lower.includes('cuban')) return '18K Gold';
  if (lower.includes('black') || lower.includes('onyx')) return 'Jet Black';
  if (lower.includes('white') || lower.includes('cream')) return 'Off White';
  return item.category.charAt(0).toUpperCase() + item.category.slice(1);
}

/**
 * Computes object-position + subtle zoom framing so each item's receipt photo
 * clearly showcases the IRL model wearing that specific garment on their body.
 */
function getModelFocusFraming(
  item: WardrobeItem,
  look: IrlModelLook
): { objectPosition: string; transformOrigin: string; scale: number } {
  const hotspot = look.hotspots.find((h) => h.itemId === item.id);
  if (hotspot) {
    const x = Math.max(20, Math.min(80, hotspot.xPct));
    const y = Math.max(12, Math.min(92, hotspot.yPct));
    const isFootwear = item.slot === 'shoes';
    const isHeadwear = item.slot === 'hat' || item.slot === 'eyewear';
    const scale = isFootwear ? 1.55 : isHeadwear ? 1.45 : 1.28;
    return {
      objectPosition: `${x}% ${y}%`,
      transformOrigin: `${x}% ${y}%`,
      scale,
    };
  }
  return {
    objectPosition: look.objectPosition ?? 'center 22%',
    transformOrigin: '50% 30%',
    scale: 1.05,
  };
}

function generateOrderNumber(): string {
  return String(Math.floor(700000 + Math.random() * 299999));
}

export const IrlOrderDetailsReceipt: React.FC<IrlOrderDetailsReceiptProps> = ({
  irlModelLook,
  catalogLines,
  selectedSizes,
  onChangeSize,
  defaultCustomerName,
  onPricingChange,
  onOrderPlaced,
  onViewOnRack,
  onBack,
}) => {
  const haptics = useHaptics();
  const [orderNum] = useState(() => generateOrderNumber());
  const [orderDate] = useState(() =>
    new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    })
  );

  // Per-item quantities & active selection
  const [quantities, setQuantities] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const line of catalogLines) {
      init[line.item.id] = Math.max(1, line.qty);
    }
    return init;
  });
  const [includedIds, setIncludedIds] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const line of catalogLines) {
      init[line.item.id] = true;
    }
    return init;
  });

  // Sync if user switches IRL model looks while receipt is open
  useEffect(() => {
    setQuantities((prev) => {
      const next: Record<string, number> = {};
      for (const line of catalogLines) {
        next[line.item.id] = prev[line.item.id] ?? Math.max(1, line.qty);
      }
      return next;
    });
    setIncludedIds((prev) => {
      const next: Record<string, boolean> = {};
      for (const line of catalogLines) {
        next[line.item.id] = prev[line.item.id] ?? true;
      }
      return next;
    });
  }, [catalogLines]);

  // Toggle individual thumbnail between IRL model wearing the item vs flat garment cut
  const [showFlatLayById, setShowFlatLayById] = useState<Record<string, boolean>>({});
  const [priceHintId, setPriceHintId] = useState<string | null>(null);
  const [showShippingDrawer, setShowShippingDrawer] = useState(false);

  // Demo recipient & shipping details (fictional placeholder data for demo)
  const [customerName, setCustomerName] = useState(
    () => defaultCustomerName?.trim() || 'Alex Sample (Demo)'
  );
  const [customerPhone, setCustomerPhone] = useState('(555) 014-7170');
  const [shippingAddress, setShippingAddress] = useState(
    '717 Demo Ave, Suite 100, Sample City, TN 00000'
  );
  const [editingRecipient, setEditingRecipient] = useState(false);
  const [shippingCarrier, setShippingCarrier] = useState(DEFAULT_SHIPPING_CARRIER);
  const [promoApplied, setPromoApplied] = useState(true);

  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);
  const [addedToastId, setAddedToastId] = useState<string | null>(null);

  const orderCode = `ORD-${orderNum}`;
  const trackingCode = `1Z-717-WCB-${orderNum.slice(-4)}`;

  const activeLines = useMemo(
    () =>
      catalogLines
        .filter((line) => includedIds[line.item.id] !== false)
        .map((line) => ({
          item: line.item,
          qty: Math.max(1, quantities[line.item.id] ?? line.qty ?? 1),
        })),
    [catalogLines, includedIds, quantities]
  );

  const pricing = useMemo<ReceiptPricingSummary>(() => {
    const subtotalCents = activeLines.reduce(
      (sum, line) => sum + Math.round(line.item.price * 100) * line.qty,
      0
    );
    const itemCount = activeLines.reduce((sum, line) => sum + line.qty, 0);
    return computeReceiptPricing({
      subtotalCents,
      itemCount,
      promoApplied,
      promoCode: DEFAULT_PROMO_CODE,
      shippingCarrier,
    });
  }, [activeLines, promoApplied, shippingCarrier]);

  useEffect(() => {
    onPricingChange?.(pricing);
  }, [pricing, onPricingChange]);

  // Group items by Brand House just like the retail Order Details layout
  const brandGroups = useMemo(() => {
    const map = new Map<string, WardrobeItem[]>();
    for (const line of catalogLines) {
      const brand = getItemPartnerListing(line.item).brand;
      const existing = map.get(brand);
      if (existing) {
        existing.push(line.item);
      } else {
        map.set(brand, [line.item]);
      }
    }
    return Array.from(map.entries()).map(([brand, items]) => ({
      brand,
      meta: getBrandHouseMeta(brand),
      items,
    }));
  }, [catalogLines]);

  const handleQuickAddAgain = (item: WardrobeItem) => {
    soundEngine.playBuyClick();
    haptics.triggerTap();
    setIncludedIds((prev) => ({ ...prev, [item.id]: true }));
    setQuantities((prev) => ({
      ...prev,
      [item.id]: (prev[item.id] ?? 1) + 1,
    }));
    setAddedToastId(item.id);
    window.setTimeout(() => {
      setAddedToastId((curr) => (curr === item.id ? null : curr));
    }, 1200);
  };

  const handlePlaceIrlOrder = () => {
    if (activeLines.length === 0) return;
    const brandNames = Array.from(
      new Set(activeLines.map((l) => getItemPartnerListing(l.item).brand))
    );
    const payload: CompletedReceiptPayload = {
      receiptNo: orderCode,
      customerName: customerName.trim() || 'Alex Sample (Demo)',
      shippingDestination:
        shippingAddress.trim() || '717 Demo Ave, Suite 100, Sample City, TN 00000',
      shippingCarrier,
      trackingCode,
      orderDate,
      purchasedItemIds: activeLines.map((l) => l.item.id),
      purchasedItemNames: activeLines.map((l) =>
        l.qty > 1 ? `${l.item.name} ×${l.qty}` : l.item.name
      ),
      totalAmount: pricing.totalCharged,
      signatureDataUrl: '',
      signatureText: customerName.trim() || 'W Club Member',
      paymentMethod: 'Apple Pay · Visa 4321',
      partnerBrandLabel: `TheWclubbiggs IRL × ${brandNames.join(' · ')}`,
    };
    soundEngine.playStamp();
    haptics.triggerBuy();
    const createdId = onOrderPlaced(payload);
    setPlacedOrderId(createdId);
  };

  return (
    <div className="w-full max-w-[540px] bg-white text-[#111111] border border-[#111111]/12 shadow-[0_12px_36px_rgba(17,17,17,0.08)] overflow-hidden">
      {/* Top Bar: Back Arrow + Centered "Order details" */}
      <div className="relative h-12 px-3 sm:px-4 border-b border-[#EFEFEF] flex items-center justify-between bg-white">
        <button
          type="button"
          onClick={() => {
            soundEngine.playTick();
            haptics.triggerTap();
            onBack?.();
          }}
          aria-label="Back to IRL shop"
          className="w-9 h-9 -ml-1.5 inline-flex items-center justify-center text-[#111111] hover:bg-[#F5F5F5] rounded-full transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5 stroke-[2]" />
        </button>

        <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#111111]">
          Order details
        </h2>

        <span className="text-[13px] font-mono tabular-nums text-[#767676] whitespace-nowrap">
          {orderCode}
        </span>
      </div>

      {/* Top Shipping Status Strip (matches screenshot top light-gray banner) */}
      <button
        type="button"
        onClick={() => {
          soundEngine.playTick();
          setShowShippingDrawer((v) => !v);
        }}
        className="w-full px-4 py-3 bg-[#F7F7F7] hover:bg-[#F2F2F2] transition-colors flex items-center justify-between gap-3 text-left cursor-pointer border-b border-[#EFEFEF]"
      >
        <div className="min-w-0">
          <div className="text-[13.5px] font-bold text-[#111111] leading-snug">
            {placedOrderId ? 'Shipped' : 'Ready to Ship · IRL Model Fit'}
          </div>
          <p className="text-[12px] text-[#555555] leading-snug mt-0.5 truncate">
            {placedOrderId
              ? 'Documentation is circulating within customs for validation.'
              : `${irlModelLook.title} · ${shippingCarrier} (${trackingCode})`}
          </p>
        </div>
        <ChevronRight
          className={`w-4 h-4 text-[#888888] shrink-0 transition-transform ${
            showShippingDrawer ? 'rotate-90' : ''
          }`}
        />
      </button>

      {/* Expandable Logistics & Carrier Selector */}
      {showShippingDrawer && (
        <div className="px-4 py-3 bg-[#FAFAFA] border-b border-[#EFEFEF] space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2 text-[#555555]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#111111]">
              <Truck className="w-3.5 h-3.5 text-[#1D5CF2]" />
              <span>IRL Lookbook Fulfillment</span>
            </span>
            <span className="font-mono text-[13px]">{trackingCode}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="block">
              <span className="block text-[12px] font-semibold uppercase tracking-wider text-[#767676] mb-1">
                Shipping Carrier
              </span>
              <select
                value={shippingCarrier}
                onChange={(e) => setShippingCarrier(e.target.value)}
                disabled={Boolean(placedOrderId)}
                className="w-full h-8 px-2 bg-white border border-[#DDDDDD] rounded text-xs text-[#111111]"
              >
                {CARRIER_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c} ({formatUsd(CARRIER_SHIPPING_CENTS[c] / 100)})
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-col justify-end">
              <div className="text-[13px] text-[#666666] leading-snug">
                Model Reference: <strong className="text-[#111111]">{irlModelLook.title}</strong>
                <br />
                {irlModelLook.location} · {orderDate}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Status Indicator Bullet + IRL Look Strip */}
      <div className="px-4 pt-3.5 pb-2 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#1D5CF2] shrink-0" />
          <span className="text-[16px] font-bold text-[#111111] tracking-[-0.01em]">
            {placedOrderId ? 'Shipped' : 'Ready to Ship'}
          </span>
        </div>
        <span className="text-[13px] text-[#767676]">
          Tap photo to toggle Model / Piece
        </span>
      </div>

      {/* Grouped by Brand Houses (PAVTROS / NEOSTRIT / ROMWE MEN style) */}
      <div className="divide-y divide-[#F0F0F0]">
        {brandGroups.map((group) => (
          <section key={group.brand} className="px-4 py-3.5 space-y-3.5">
            {/* Brand Storefront Header */}
            <div className="flex items-center gap-3">
              <div className="relative shrink-0">
                <div
                  className="w-11 h-11 rounded-full flex items-center justify-center text-[13px] font-black tracking-tight shadow-xs"
                  style={{
                    backgroundColor: group.meta.badgeBg,
                    color: group.meta.badgeText,
                    boxShadow: `0 0 0 1.5px ${group.meta.ringColor}`,
                  }}
                >
                  {group.meta.monogram}
                </div>
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded-full bg-gradient-to-r from-[#7C3AED] to-[#6366F1] text-white text-[11px] font-extrabold tracking-wide leading-tight whitespace-nowrap shadow-xs">
                  {group.meta.tagLabel}
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[14.5px] font-extrabold tracking-[0.01em] text-[#111111] uppercase truncate">
                    {group.brand}
                  </span>
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded border border-[#27B376]/40 bg-[#F2FCF7] text-[12px] font-bold text-[#1D8A5A] leading-tight shrink-0">
                    <Sparkles className="w-2.5 h-2.5" />
                    <span>New</span>
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-[#333333] shrink-0" />
                </div>
                <div className="mt-0.5 flex items-center gap-2 text-[12px] text-[#555555]">
                  <span>{group.meta.itemsCountLabel}</span>
                  <span className="text-[#CCCCCC]">|</span>
                  <span>{group.meta.followersLabel}</span>
                </div>
              </div>
            </div>

            {/* Line Items: IRL Model Wearing Item + Title + Variant/Size + Orange/Strike Price + Cart Button */}
            <div className="space-y-4">
              {group.items.map((item) => {
                const listing = getItemPartnerListing(item);
                const qty = Math.max(1, quantities[item.id] ?? 1);
                const isIncluded = includedIds[item.id] !== false;
                const chosenSize =
                  selectedSizes[item.id] ??
                  (listing.sizes.includes('L')
                    ? 'L'
                    : listing.sizes.includes('XL')
                    ? 'XL'
                    : listing.sizes[0] ?? 'OS');
                const colorLabel = getItemColorwayLabel(item);
                const compareAtPrice = Math.round(item.price * 1.28);
                const focus = getModelFocusFraming(item, irlModelLook);
                const showingFlatLay = Boolean(showFlatLayById[item.id]);
                const justAdded = addedToastId === item.id;

                return (
                  <article
                    key={item.id}
                    className={`flex items-start gap-3 transition-opacity ${
                      !isIncluded && !placedOrderId ? 'opacity-45' : 'opacity-100'
                    }`}
                  >
                    {/* Left: Portrait Thumbnail of IRL Model Wearing Item (tap to toggle flat-lay piece) */}
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playTick();
                        setShowFlatLayById((prev) => ({
                          ...prev,
                          [item.id]: !prev[item.id],
                        }));
                      }}
                      title={
                        showingFlatLay
                          ? 'Tap to see IRL model wearing item'
                          : 'Tap to see flat garment piece'
                      }
                      className="relative w-[92px] h-[122px] sm:w-[104px] sm:h-[136px] shrink-0 overflow-hidden bg-[#F3F2EE] border border-[#EAEAEA] cursor-pointer group"
                    >
                      {showingFlatLay ? (
                        <div className="w-full h-full p-2.5 flex items-center justify-center bg-[#F4F3EF]">
                          <ItemArtwork
                            itemId={item.id}
                            className="max-w-full max-h-full object-contain"
                          />
                        </div>
                      ) : (
                        <img
                          src={irlModelLook.photoSrc}
                          alt={`IRL model wearing ${item.name}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-300"
                          style={{
                            objectPosition: focus.objectPosition,
                            transformOrigin: focus.transformOrigin,
                            transform: `scale(${focus.scale})`,
                          }}
                        />
                      )}
                      <span className="absolute bottom-1 left-1 px-1.5 py-[1px] bg-black/65 text-white text-[11px] font-semibold tracking-wide backdrop-blur-xs">
                        {showingFlatLay ? 'Item' : 'On Model'}
                      </span>
                    </button>

                    {/* Middle: Title + Variant / Size + Optional Include Checkbox */}
                    <div className="flex-1 min-w-0 flex flex-col justify-between min-h-[122px] sm:min-h-[136px]">
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0 flex-1">
                          <h3 className="text-[13px] sm:text-[13.5px] font-normal text-[#222222] leading-[1.32] line-clamp-3">
                            {group.brand} {item.name} — {item.tagline}
                          </h3>

                          {/* Color / Size row (exact muted gray style from screenshot) */}
                          <div className="mt-1.5 flex items-center gap-1.5 flex-wrap text-[12px] text-[#767676]">
                            <span>
                              {colorLabel} / {chosenSize}
                            </span>
                            {!placedOrderId && listing.sizes.length > 1 && onChangeSize && (
                              <select
                                value={chosenSize}
                                onChange={(e) => {
                                  soundEngine.playTick();
                                  onChangeSize(item.id, e.target.value);
                                }}
                                aria-label={`Change size for ${item.name}`}
                                className="h-5 px-1 bg-[#F5F5F5] border border-[#E0E0E0] rounded text-[11.5px] font-semibold text-[#333333] cursor-pointer"
                              >
                                {listing.sizes.map((sz) => (
                                  <option key={sz} value={sz}>
                                    {sz}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>

                          <SizeMeasurementsCard
                            item={item}
                            selectedSize={chosenSize}
                            theme="editorial"
                            compact
                            className="mt-2"
                          />
                        </div>

                        {/* Right Column: Orange Sale Price + Strikethrough Retail + Qty */}
                        <div className="text-right shrink-0">
                          <div className="inline-flex items-center justify-end gap-0.5">
                            <span className="text-[14.5px] font-extrabold text-[#E85A1B] tabular-nums leading-none">
                              {formatUsd(item.price)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setPriceHintId((curr) =>
                                  curr === item.id ? null : item.id
                                )
                              }
                              aria-label="Member price details"
                              className="text-[#999999] hover:text-[#555555] cursor-pointer"
                            >
                              <HelpCircle className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="text-[13px] text-[#999999] line-through tabular-nums mt-0.5">
                            {formatUsd(compareAtPrice)}
                          </div>
                          <div className="text-[12.5px] text-[#767676] tabular-nums mt-2">
                            x{qty}
                          </div>
                        </div>
                      </div>

                      {priceHintId === item.id && (
                        <div className="mt-1 px-2 py-1 rounded bg-[#FFF7F3] border border-[#E85A1B]/25 text-[12px] text-[#7C3A1D]">
                          W Club Member IRL price · Retail {formatUsd(compareAtPrice)} · {listing.stockLabel}
                        </div>
                      )}

                      {/* Bottom Row: Include toggle + Rounded Cart-Plus Pill Button (bottom-right) */}
                      <div className="mt-2 flex items-center justify-between gap-2">
                        {!placedOrderId ? (
                          <label className="inline-flex items-center gap-1.5 text-[13px] text-[#666666] cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={isIncluded}
                              onChange={() => {
                                soundEngine.playTick();
                                setIncludedIds((prev) => ({
                                  ...prev,
                                  [item.id]: !(prev[item.id] ?? true),
                                }));
                              }}
                              className="w-3.5 h-3.5 accent-[#111111] cursor-pointer"
                            />
                            <span>{isIncluded ? 'In order' : 'Excluded'}</span>
                          </label>
                        ) : (
                          <span className="text-[13px] font-semibold text-[#1D8A5A] inline-flex items-center gap-1">
                            <Check className="w-3 h-3" />
                            <span>Verified IRL</span>
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => handleQuickAddAgain(item)}
                          title="Add another to order"
                          aria-label={`Add another ${item.name} to order`}
                          className={`h-7 min-w-[54px] px-3 rounded-full border inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                            justAdded
                              ? 'border-[#1D8A5A] bg-[#F2FCF7] text-[#1D8A5A]'
                              : 'border-[#222222]/80 hover:border-[#111111] hover:bg-[#F5F5F5] text-[#111111]'
                          }`}
                        >
                          {justAdded ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <ShoppingCart className="w-3.5 h-3.5 stroke-[2]" />
                          )}
                          <span className="text-[12px] font-bold">
                            {justAdded ? '+1' : '+'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {/* Order Pricing Breakdown */}
      <div className="px-4 py-3 bg-[#FAFAFA] border-t border-[#EFEFEF] space-y-1.5 text-[12px]">
        <div className="flex items-center justify-between text-[#555555]">
          <span>
            Items Subtotal ({pricing.itemCount}{' '}
            {pricing.itemCount === 1 ? 'piece' : 'pieces'})
          </span>
          <span className="tabular-nums font-medium text-[#111111]">
            {formatUsd(pricing.subtotal)}
          </span>
        </div>
        <div className="flex items-center justify-between text-[#555555]">
          <button
            type="button"
            disabled={Boolean(placedOrderId)}
            onClick={() => {
              soundEngine.playTick();
              setPromoApplied((p) => !p);
            }}
            className="text-left hover:underline cursor-pointer disabled:cursor-default"
          >
            Club Promo ({DEFAULT_PROMO_CODE}){' '}
            {!placedOrderId && (
              <span className="text-[12px] text-[#1D5CF2] ml-1">
                {promoApplied ? 'Remove' : 'Apply'}
              </span>
            )}
          </button>
          <span className="tabular-nums font-semibold text-[#1D8A5A]">
            {pricing.discountCents > 0 ? `-${formatUsd(pricing.discount)}` : '$0.00'}
          </span>
        </div>
        <div className="flex items-center justify-between text-[#555555]">
          <span>Shipping ({shippingCarrier})</span>
          <span className="tabular-nums text-[#111111]">
            {formatUsd(pricing.shipping)}
          </span>
        </div>
        <div className="flex items-center justify-between text-[#555555]">
          <span>Logistics &amp; TN Tax (9.75%)</span>
          <span className="tabular-nums text-[#111111]">
            {formatUsd(pricing.fees + pricing.tax)}
          </span>
        </div>
        <div className="pt-2 border-t border-[#E6E6E6] flex items-baseline justify-between">
          <span className="text-[13.5px] font-bold text-[#111111]">Order Total</span>
          <span className="text-[17px] font-extrabold text-[#E85A1B] tabular-nums">
            {formatUsd(pricing.totalCharged)}
          </span>
        </div>
      </div>

      {/* Demo Recipient Shipping Address & Phone */}
      <div className="px-4 py-3 bg-white border-t border-[#EFEFEF] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-[0.06em] text-[#555555]">
            <MapPin className="w-3.5 h-3.5 text-[#111111]" />
            <span>Recipient Address &amp; Phone</span>
            <span className="px-1.5 py-[1px] bg-[#F3F4F6] border border-[#E5E7EB] text-[11px] font-mono font-bold text-[#555555]">
              DEMO
            </span>
          </div>
          {!placedOrderId && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playTick();
                setEditingRecipient((v) => !v);
              }}
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#1D5CF2] hover:underline cursor-pointer"
            >
              <Pencil className="w-3 h-3" />
              <span>{editingRecipient ? 'Done' : 'Edit'}</span>
            </button>
          )}
        </div>

        {editingRecipient && !placedOrderId ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Demo Recipient Name"
              aria-label="Demo recipient name"
              className="h-8 px-2.5 bg-[#FAFAFA] border border-[#DDDDDD] rounded text-xs text-[#111111]"
            />
            <input
              type="text"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="(555) 014-7170"
              aria-label="Demo recipient phone number"
              className="h-8 px-2.5 bg-[#FAFAFA] border border-[#DDDDDD] rounded text-xs text-[#111111] font-mono"
            />
            <input
              type="text"
              value={shippingAddress}
              onChange={(e) => setShippingAddress(e.target.value)}
              placeholder="717 Demo Ave, Suite 100, Sample City, TN 00000"
              aria-label="Demo shipping address"
              className="sm:col-span-2 h-8 px-2.5 bg-[#FAFAFA] border border-[#DDDDDD] rounded text-xs text-[#111111]"
            />
          </div>
        ) : (
          <div className="text-[12px] leading-snug space-y-0.5 text-[#333333]">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
              <span className="font-bold text-[#111111]">{customerName}</span>
              <span className="inline-flex items-center gap-1 font-mono text-[13px] text-[#555555]">
                <Phone className="w-3 h-3 text-[#767676]" />
                <span>{customerPhone}</span>
                <span className="text-[12px] text-[#888888]">(Demo)</span>
              </span>
            </div>
            <div className="text-[13px] text-[#555555]">
              {shippingAddress}
            </div>
          </div>
        )}
      </div>

      {/* Sticky Bottom Action Bar: Place IRL Order OR Track on 3D Order Rack */}
      <div className="px-4 py-3 bg-[#FAFAFA] border-t border-[#EFEFEF] flex flex-wrap items-center gap-2">
        {!placedOrderId ? (
          <>
            <button
              type="button"
              onClick={handlePlaceIrlOrder}
              disabled={activeLines.length === 0}
              className="flex-1 min-w-[200px] h-11 px-5 bg-[#111111] hover:bg-[#2A2825] disabled:opacity-45 text-white text-xs sm:text-[13px] font-bold tracking-[0.02em] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Place IRL Order · {formatUsd(pricing.totalCharged)}</span>
            </button>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="h-11 px-4 border border-[#111111]/20 hover:border-[#111111] bg-white text-[#111111] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Shop More
              </button>
            )}
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => onViewOnRack(placedOrderId)}
              className="flex-1 min-w-[200px] h-11 px-5 bg-[#111111] hover:bg-[#2A2825] text-white text-xs sm:text-[13px] font-bold tracking-[0.02em] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Tag className="w-4 h-4" />
              <span>Track on 3D Order Rack</span>
            </button>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="h-11 px-4 border border-[#111111]/20 hover:border-[#111111] bg-white text-[#111111] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Back to Look
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};
