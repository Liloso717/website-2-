import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  Equal,
  ExternalLink,
  Minus,
  Package,
  Plus,
  Search,
  Shirt,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { WARDROBE_ITEMS, getItemPartnerListing } from '../data/wardrobe';
import type { WardrobeItem } from '../types/wardrobe';
import { ItemArtwork } from './ItemArtwork';
import { SizeMeasurementsCard } from './SizeMeasurementsCard';
import { calculateStreamEquivalents } from './DigitalVinylsStore';
import { submitArtistTip } from '../../services/community';
import type { TipPaymentMethod } from '../../types';
import type { CrumpleReceiptData } from '../../components/CrumpleReceipt';
import type { CompletedReceiptPayload } from './OutfitReceiptPrinter';
import { soundEngine } from '../utils/sound';
import { useHaptics } from '../hooks/useHaptics';
import { isOfficialMerchItem } from '../data/productArt';
import {
  findShopVariant,
  formatShopPrice,
  shopProductToWardrobeItem,
  useShopCatalog,
} from '../../services/shopifyShop';
import { ShopCheckoutButton } from './ShopCheckoutButton';

export interface StorefrontBagItem {
  key: string;
  itemId: string;
  name: string;
  brand: string;
  size: string;
  price: number;
  qty: number;
  availability: 'in_stock' | 'pre_order' | 'sold_out';
}

export interface MerchOrderRecord {
  id: string;
  receiptRef: string;
  itemsSummary: string;
  itemCount: number;
  totalUsd: number;
  equivalentStreams: number;
  customerName: string;
  orderedAt: string;
  leadItemId: string;
}

type StoreFilterKey =
  | 'all'
  | 'wcb'
  | 'wellness'
  | 'music-media'
  | 'fits'
  | 'headwear'
  | 'shades'
  | 'bling'
  | 'props';

type SortKey = 'featured' | 'price-asc' | 'price-desc' | 'in-stock';

const STORE_FILTERS: { id: StoreFilterKey; label: string }[] = [
  { id: 'all', label: 'All Pieces' },
  { id: 'wellness', label: 'Health & Wellness' },
  { id: 'music-media', label: 'IRL Vinyl · CD · Tape' },
  { id: 'wcb', label: 'W Club Merch' },
  { id: 'fits', label: 'Apparel & Fits' },
  { id: 'headwear', label: 'Headwear' },
  { id: 'shades', label: 'Shades' },
  { id: 'bling', label: 'Jewelry & Bling' },
  { id: 'props', label: 'Collectibles' },
];

const PAYMENT_METHODS: TipPaymentMethod[] = ['Apple Pay', 'Card', 'Cash App', 'Venmo'];

function formatUsd(value: number): string {
  return `$${value.toLocaleString('en-US', {
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  })}`;
}

interface MerchPiecesCatalogProps {
  bag: StorefrontBagItem[];
  onAddToBag: (item: WardrobeItem, size: string) => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveFromBag: (key: string) => void;
  onClearBag: () => void;
  showBagView: boolean;
  onCloseBagView: () => void;
  onOpenBagView: () => void;
  collectorName: string;
  collectorHandle: string;
  collectorEmail: string;
  onReceiptCreated: (receipt: CrumpleReceiptData, record: MerchOrderRecord) => void;
  onOrderPlaced?: (payload: CompletedReceiptPayload) => string;
  onTryPieceOnModel?: (item: WardrobeItem) => void;
}

export const MerchPiecesCatalog: React.FC<MerchPiecesCatalogProps> = ({
  bag,
  onAddToBag,
  onUpdateQty,
  onRemoveFromBag,
  onClearBag,
  showBagView,
  onCloseBagView,
  onOpenBagView,
  collectorName,
  collectorHandle,
  collectorEmail,
  onReceiptCreated,
  onOrderPlaced,
  onTryPieceOnModel,
}) => {
  const haptics = useHaptics();
  const { products: shopProducts, storeUrl } = useShopCatalog();
  const [activeFilter, setActiveFilter] = useState<StoreFilterKey>('all');
  const [sortBy, setSortBy] = useState<SortKey>('featured');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPiece, setSelectedPiece] = useState<WardrobeItem | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>('OS');
  const [selectedPhotoIdx, setSelectedPhotoIdx] = useState<number>(0);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  // Checkout state
  const [buyerName, setBuyerName] = useState(collectorName);
  const [buyerEmail, setBuyerEmail] = useState(collectorEmail);
  const [shippingCity, setShippingCity] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<TipPaymentMethod>('Apple Pay');
  const [submittingOrder, setSubmittingOrder] = useState(false);

  const allCatalogItems = useMemo(() => {
    const existingIds = new Set(WARDROBE_ITEMS.map((i) => i.id));
    const extraShopifyItems = shopProducts
      .filter((sp) => !existingIds.has(sp.itemId))
      .map((sp) => shopProductToWardrobeItem(sp));
    return [...extraShopifyItems, ...WARDROBE_ITEMS];
  }, [shopProducts]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allCatalogItems.filter((item) => {
      if (activeFilter === 'wcb') {
        if (
          !isOfficialMerchItem(item.id) &&
          !item.id.startsWith('wcb-') &&
          item.merchCategory === undefined
        ) {
          return false;
        }
      } else if (activeFilter === 'wellness') {
        if (item.merchCategory !== 'wellness') {
          return false;
        }
      } else if (activeFilter === 'music-media') {
        if (item.merchCategory !== 'music-media') {
          return false;
        }
      } else if (activeFilter === 'fits') {
        if (
          item.category !== 'tops' &&
          item.category !== 'bottoms' &&
          item.category !== 'socks' &&
          item.category !== 'shoes'
        ) {
          return false;
        }
      } else if (activeFilter !== 'all' && item.category !== activeFilter) {
        return false;
      }

      if (sortBy === 'in-stock' && item.availability === 'sold_out') {
        return false;
      }

      if (q) {
        const listing = getItemPartnerListing(item);
        const liveTitle = shopProducts.find((p) => p.itemId === item.id)?.title ?? '';
        const hay = `${item.name} ${liveTitle} ${item.tagline} ${listing.brand} ${item.category} ${item.merchCategory ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.price - a.price);
    }
    // Featured puts live Shopify official merch & Some Smooth first
    return [...list].sort((a, b) => {
      const aOfficial = isOfficialMerchItem(a.id) ? 0 : a.id === 'wcb-some-smooth' ? 1 : a.id.startsWith('wcb-') ? 2 : 3;
      const bOfficial = isOfficialMerchItem(b.id) ? 0 : b.id === 'wcb-some-smooth' ? 1 : b.id.startsWith('wcb-') ? 2 : 3;
      if (aOfficial !== bOfficial) return aOfficial - bOfficial;
      return 0;
    });
  }, [allCatalogItems, activeFilter, sortBy, searchQuery, shopProducts]);

  const bagSubtotal = useMemo(
    () => bag.reduce((sum, entry) => sum + entry.price * entry.qty, 0),
    [bag]
  );

  const bagItemCount = useMemo(
    () => bag.reduce((sum, entry) => sum + entry.qty, 0),
    [bag]
  );

  const bagStreams = useMemo(
    () => calculateStreamEquivalents(bagSubtotal),
    [bagSubtotal]
  );

  const openPieceDetail = (item: WardrobeItem) => {
    const listing = getItemPartnerListing(item);
    soundEngine.playTick();
    haptics.triggerTap();
    setSelectedPiece(item);
    setSelectedSize(listing.sizes[0] || 'OS');
    setSelectedPhotoIdx(0);
  };

  const handleQuickAdd = (item: WardrobeItem, size?: string) => {
    if (item.availability === 'sold_out') return;
    const listing = getItemPartnerListing(item);
    const chosenSize = size || listing.sizes[0] || 'OS';
    soundEngine.playTick();
    haptics.triggerTap();
    onAddToBag(item, chosenSize);
    setJustAddedId(item.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === item.id ? null : curr));
    }, 1100);
  };

  const handleBagCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingOrder || bag.length === 0) return;
    setSubmittingOrder(true);
    try {
      const cleanName = (buyerName || collectorName).trim() || 'WClub Shopper';
      const cleanEmail = (buyerEmail || collectorEmail).trim();
      const summaryText = bag
        .map((b) => `${b.name}${b.size !== 'OS' ? ` (${b.size})` : ''}${b.qty > 1 ? ` ×${b.qty}` : ''}`)
        .join(', ');

      const { receiptRef } = await submitArtistTip({
        supporterName: cleanName,
        supporterHandle: collectorHandle || undefined,
        amountUsd: bagSubtotal,
        note: `Merch Storefront Order (${bagItemCount} pcs): ${summaryText.slice(0, 140)}`,
        paymentMethod,
        receiptEmail: cleanEmail || undefined,
      });

      const dateLabel = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });

      // Also hang physical order on the 3D Order Rack when callback is wired
      if (onOrderPlaced) {
        const expandedIds: string[] = [];
        const expandedNames: string[] = [];
        bag.forEach((entry) => {
          expandedIds.push(entry.itemId);
          expandedNames.push(entry.name);
        });
        onOrderPlaced({
          receiptNo: receiptRef,
          customerName: cleanName,
          shippingDestination: shippingCity.trim() || 'Direct Storefront Delivery',
          shippingCarrier: 'UPS Express',
          trackingCode: `1ZWCB${receiptRef.replace(/[^A-Z0-9]/gi, '').slice(-8).toUpperCase()}`,
          orderDate: dateLabel,
          totalAmount: bagSubtotal,
          purchasedItemIds: expandedIds,
          purchasedItemNames: expandedNames,
          signatureText: cleanName,
          signatureDataUrl: '',
        });
      }

      soundEngine.playTick();
      haptics.triggerTap();

      const receipt: CrumpleReceiptData = {
        receiptNumber: receiptRef,
        title: 'MERCH ORDER CONFIRMED',
        category: `${bagItemCount} Individual ${bagItemCount === 1 ? 'Piece' : 'Pieces'}`,
        customerName: cleanName,
        customerEmail: cleanEmail || 'Direct Shopper',
        dateLabel,
        items: bag.map((entry) => ({
          label: `${entry.name} (${entry.size})${entry.qty > 1 ? ` ×${entry.qty}` : ''}`,
          detail: entry.brand,
          amount: formatUsd(entry.price * entry.qty),
        })),
        totalLabel: 'TOTAL MERCH SUPPORT',
        totalAmount: formatUsd(bagSubtotal),
        statusLabel: `${paymentMethod} · ${shippingCity.trim() || 'Standard Dispatch'}`,
        notes: `Equivalent to ${bagStreams.avgPaidStreams.toLocaleString()} paid streams directly supporting Mrbiggs717o.`,
      };

      const record: MerchOrderRecord = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        receiptRef,
        itemsSummary: summaryText,
        itemCount: bagItemCount,
        totalUsd: bagSubtotal,
        equivalentStreams: bagStreams.avgPaidStreams,
        customerName: cleanName,
        orderedAt: dateLabel,
        leadItemId: bag[0].itemId,
      };

      onReceiptCreated(receipt, record);
      onClearBag();
      onCloseBagView();
    } finally {
      setSubmittingOrder(false);
    }
  };

  if (showBagView) {
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              soundEngine.playTick();
              onCloseBagView();
            }}
            className="min-h-[44px] px-3 -ml-2 rounded-xl text-xs font-semibold text-white/75 hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Continue Shopping</span>
          </button>
          <div className="text-right">
            <div className="text-xs font-bold text-white tabular-nums">
              Shopping Bag ({bagItemCount})
            </div>
            <div className="text-[13px] text-white/50 tabular-nums">
              {formatUsd(bagSubtotal)} · ≈ {bagStreams.avgPaidStreams.toLocaleString()} streams eq.
            </div>
          </div>
        </div>

        {bag.length === 0 ? (
          <div className="rounded-2xl bg-[#1A1A1F] border border-white/10 p-8 text-center space-y-3">
            <ShoppingBag className="w-9 h-9 text-white/35 mx-auto" />
            <div className="text-base font-bold text-white">Your Shopping Bag is empty</div>
            <p className="text-xs text-white/60 max-w-sm mx-auto">
              Browse all {WARDROBE_ITEMS.length} individual merch pieces, pick your size, and check out directly—no games or music required.
            </p>
            <button
              type="button"
              onClick={onCloseBagView}
              className="min-h-[44px] px-6 py-2.5 rounded-full bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815] text-xs font-extrabold uppercase tracking-wider cursor-pointer transition-colors"
            >
              Browse All Merch
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-5 items-start">
            {/* Left: Bag Line Items */}
            <div className="space-y-3">
              {bag.map((entry) => (
                <div
                  key={entry.key}
                  className="rounded-2xl bg-[#1A1A1F] border border-white/10 p-3.5 sm:p-4 flex items-center gap-3.5"
                >
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-gradient-to-b from-[#272730] to-[#17171C] border border-white/10 flex items-center justify-center p-2 shrink-0">
                    <ItemArtwork itemId={entry.itemId} className="w-full h-full object-contain" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] text-white/50 truncate">{entry.brand}</div>
                    <div className="text-sm font-bold text-white truncate">{entry.name}</div>
                    <div className="text-xs text-white/65 mt-0.5 tabular-nums">
                      Size: <span className="text-white font-semibold">{entry.size}</span> ·{' '}
                      {formatUsd(entry.price)}
                    </div>
                    <div className="flex items-center gap-2 mt-2.5">
                      <div className="inline-flex items-center rounded-lg bg-[#111113] border border-white/12">
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playTick();
                            onUpdateQty(entry.key, -1);
                          }}
                          aria-label={`Decrease quantity of ${entry.name}`}
                          className="w-9 h-9 flex items-center justify-center text-white/75 hover:text-white cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-7 text-center text-xs font-bold tabular-nums text-white">
                          {entry.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playTick();
                            onUpdateQty(entry.key, 1);
                          }}
                          aria-label={`Increase quantity of ${entry.name}`}
                          className="w-9 h-9 flex items-center justify-center text-white/75 hover:text-white cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playTick();
                          onRemoveFromBag(entry.key);
                        }}
                        aria-label={`Remove ${entry.name}`}
                        className="w-9 h-9 rounded-lg hover:bg-white/10 text-white/45 hover:text-rose-400 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-bold text-white tabular-nums">
                      {formatUsd(entry.price * entry.qty)}
                    </div>
                  </div>
                </div>
              ))}

              {/* Money-to-Streams Equivalence Banner */}
              <div className="rounded-2xl bg-[#16161C] border border-white/10 p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-full bg-[#2563EB] flex items-center justify-center shrink-0">
                    <Equal className="w-3.5 h-3.5 text-white" strokeWidth={3} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white">Direct Artist Impact</div>
                    <div className="text-[13px] text-white/60 tabular-nums">
                      {formatUsd(bagSubtotal)} in merch equals{' '}
                      <strong className="text-white">
                        {bagStreams.avgPaidStreams.toLocaleString()}
                      </strong>{' '}
                      paid streams
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0 hidden sm:block">
                  <div className="text-[12px] uppercase tracking-wider text-white/45">
                    Spotify Eq.
                  </div>
                  <div className="text-xs font-bold text-white tabular-nums">
                    {bagStreams.spotifyStreams.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>

            {/* Right: 1-Step Direct Checkout */}
            <form
              onSubmit={handleBagCheckout}
              className="rounded-2xl bg-[#1A1A1F] border border-white/10 p-4 sm:p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <span className="text-sm font-bold text-white">Direct Checkout</span>
                <span className="text-base font-bold text-white tabular-nums">
                  {formatUsd(bagSubtotal)}
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-white/70 mb-1">
                  Full Name *
                </label>
                <input
                  required
                  type="text"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Your name"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#111113] border border-white/12 text-base sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#3B82F6]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-white/70 mb-1">
                  Shipping City &amp; State / Address
                </label>
                <input
                  type="text"
                  value={shippingCity}
                  onChange={(e) => setShippingCity(e.target.value)}
                  placeholder="e.g. Nashville, TN"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#111113] border border-white/12 text-base sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#3B82F6]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-white/70 mb-1">
                  Receipt Email <span className="text-white/40">(optional)</span>
                </label>
                <input
                  type="email"
                  value={buyerEmail}
                  onChange={(e) => setBuyerEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#111113] border border-white/12 text-base sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#3B82F6]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-white/70 mb-1.5">
                  Payment Method
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {PAYMENT_METHODS.map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => {
                        soundEngine.playTick();
                        setPaymentMethod(method);
                      }}
                      className={`min-h-[42px] px-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        paymentMethod === method
                          ? 'bg-[#FFD23F] text-[#1B1815] border border-[#FFD23F]'
                          : 'bg-[#111113] text-white/75 hover:text-white border border-white/10'
                      }`}
                    >
                      {paymentMethod === method && <Check className="w-3.5 h-3.5" />}
                      <span>{method}</span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={submittingOrder}
                className="w-full min-h-[50px] rounded-full bg-[#34C786] hover:bg-[#23B574] text-[#151916] font-extrabold text-sm tracking-wide uppercase inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-all"
              >
                <Package className="w-4 h-4" />
                <span>
                  {submittingOrder
                    ? 'Placing Order...'
                    : `Place Order · ${formatUsd(bagSubtotal)}`}
                </span>
              </button>
            </form>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Editorial Intro + Search & Sort */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
            Individual Merch Storefront
          </h2>
          <p className="text-xs sm:text-sm text-white/60 mt-0.5">
            Every single piece from the collection—shop individual items directly with no games or music needed.
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search pieces..."
              aria-label="Search merch pieces"
              className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-[#1A1A1F] border border-white/10 text-base sm:text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-white/30"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            aria-label="Sort merch pieces"
            className="min-h-[42px] px-3 rounded-xl bg-[#1A1A1F] border border-white/10 text-xs font-semibold text-white/85 focus:outline-none focus:border-white/30 cursor-pointer"
          >
            <option value="featured">Featured</option>
            <option value="price-asc">Price: Low–High</option>
            <option value="price-desc">Price: High–Low</option>
            <option value="in-stock">In Stock</option>
          </select>
        </div>
      </div>

      {/* Category Filter Rail */}
      <div
        role="tablist"
        aria-label="Filter merch pieces by category"
        className="flex flex-wrap items-center gap-1.5"
      >
        {STORE_FILTERS.map((tab) => {
          const isActive = activeFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                soundEngine.playTick();
                setActiveFilter(tab.id);
              }}
              className={`min-h-[40px] px-3.5 rounded-full text-xs whitespace-nowrap transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#FFD23F] text-[#1B1815] font-extrabold border border-[#FFD23F]'
                  : 'bg-[#1A1A1F] text-white/75 hover:text-white font-semibold border border-white/10'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Individual Merch Pieces Grid */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl bg-[#1A1A1F] border border-white/10 p-8 text-center space-y-2">
          <div className="text-sm font-bold text-white">No pieces match “{searchQuery}”</div>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setActiveFilter('all');
            }}
            className="min-h-[40px] px-4 rounded-full bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815] text-xs font-extrabold cursor-pointer transition-colors"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {filteredItems.map((item) => {
            const listing = getItemPartnerListing(item);
            const liveProduct = shopProducts.find((p) => p.itemId === item.id);
            const liveVariant =
              liveProduct?.variants.find((v) => v.available) ?? liveProduct?.variants[0];
            const cardPrice = liveVariant ? liveVariant.price : item.price;
            const cardPriceLabel = liveVariant
              ? formatShopPrice(liveVariant.price, liveVariant.currency)
              : formatUsd(item.price);
            const cardShopifyPhoto = liveProduct?.images?.[0] ?? null;
            const isSoldOut = item.availability === 'sold_out';
            const isPreOrder = item.availability === 'pre_order';
            const eq = calculateStreamEquivalents(cardPrice);
            const wasJustAdded = justAddedId === item.id;

            return (
              <div
                key={item.id}
                className="group rounded-2xl bg-[#18181D] border border-white/10 hover:border-white/25 overflow-hidden flex flex-col transition-colors"
              >
                {/* Studio Product Image Surface */}
                <button
                  type="button"
                  onClick={() => openPieceDetail(item)}
                  aria-label={`Inspect ${item.name}`}
                  className={`relative aspect-square w-full flex items-center justify-center overflow-hidden cursor-pointer ${
                    cardShopifyPhoto
                      ? 'bg-white p-2.5'
                      : 'bg-gradient-to-b from-[#25252D] to-[#17171C] p-4'
                  }`}
                >
                  {!cardShopifyPhoto && (
                    <div
                      aria-hidden="true"
                      className="absolute inset-6 rounded-full bg-white/6 blur-2xl pointer-events-none"
                    />
                  )}
                  <div
                    className={`relative z-10 flex items-center justify-center group-hover:scale-105 transition-transform duration-300 ${
                      cardShopifyPhoto ? 'w-full h-full' : 'w-[84%] h-[84%]'
                    }`}
                  >
                    {cardShopifyPhoto ? (
                      <img
                        src={cardShopifyPhoto.url}
                        onError={(e) => {
                          if (e.currentTarget.src !== cardShopifyPhoto.proxyUrl) {
                            e.currentTarget.src = cardShopifyPhoto.proxyUrl;
                          }
                        }}
                        alt={item.name}
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                        className="w-full h-full object-contain select-none"
                      />
                    ) : (
                      <ItemArtwork itemId={item.id} className="w-full h-full object-contain" />
                    )}
                  </div>

                  {(isSoldOut || isPreOrder) && (
                    <span
                      className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md text-[12px] font-bold uppercase tracking-wider ${
                        isSoldOut
                          ? 'bg-black/75 text-white/70 border border-white/15'
                          : 'bg-[#2563EB]/90 text-white'
                      }`}
                    >
                      {isSoldOut ? 'Sold Out' : 'Pre-Order'}
                    </span>
                  )}
                </button>

                {/* Product Metadata + Quick Add */}
                <div className="p-3 sm:p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => openPieceDetail(item)}
                    className="text-left space-y-1 cursor-pointer"
                  >
                    <div className="text-[12px] font-medium text-white/45 truncate">
                      {listing.brand}
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-white leading-snug line-clamp-1">
                      {item.name}
                    </div>
                    <p className="text-[13px] text-white/55 line-clamp-2 leading-relaxed">
                      {item.tagline}
                    </p>
                  </button>

                  <div className="pt-2 border-t border-white/8 space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="text-sm font-extrabold text-white tabular-nums">
                        {cardPriceLabel}
                      </div>
                      <div className="text-[11.5px] text-white/45 tabular-nums truncate">
                        ≈ {eq.avgPaidStreams.toLocaleString()} streams
                      </div>
                    </div>

                    <div className={`grid gap-1.5 ${onTryPieceOnModel ? 'grid-cols-2' : 'grid-cols-1'}`}>
                      {onTryPieceOnModel && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playTick();
                            haptics.triggerTap();
                            onTryPieceOnModel(item);
                          }}
                          className="min-h-[36px] px-2.5 rounded-xl bg-[#5EA2FF]/18 hover:bg-[#5EA2FF] text-[#93C5FD] hover:text-[#14171F] border border-[#5EA2FF]/45 text-[12px] font-extrabold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
                        >
                          <Shirt className="w-3.5 h-3.5 shrink-0" />
                          <span>Try On</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isSoldOut}
                        onClick={() => handleQuickAdd(item)}
                        className={`min-h-[36px] px-2.5 rounded-xl text-[12px] font-extrabold inline-flex items-center justify-center gap-1 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                          wasJustAdded
                            ? 'bg-[#34C786] text-[#151916]'
                            : 'bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815]'
                        }`}
                      >
                        {wasJustAdded ? (
                          <>
                            <Check className="w-3.5 h-3.5 shrink-0" />
                            <span>Added</span>
                          </>
                        ) : isSoldOut ? (
                          <span>Sold Out</span>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5 shrink-0" />
                            <span>Bag</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Individual Piece Detail Sheet / Modal */}
      <AnimatePresence>
        {selectedPiece && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelectedPiece(null);
            }}
            className="fixed inset-0 z-[130] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            {(() => {
              const listing = getItemPartnerListing(selectedPiece);
              const liveProduct = shopProducts.find((p) => p.itemId === selectedPiece.id);
              const liveSizes =
                liveProduct && liveProduct.variants.length > 0
                  ? Array.from(
                      new Set(
                        liveProduct.variants.map((v) =>
                          selectedPiece.id === 'wcb-printful-bandana' && v.size === 'S'
                            ? 'S (pet)'
                            : v.size === 'DEFAULTTITLE'
                            ? 'OS'
                            : v.size
                        )
                      )
                    )
                  : listing.sizes;
              const detailSizes = liveSizes.length > 0 ? liveSizes : listing.sizes;
              const activeSize = detailSizes.includes(selectedSize) ? selectedSize : detailSizes[0] || 'OS';
              const liveVariant = findShopVariant(shopProducts, selectedPiece.id, activeSize);
              const detailPrice = liveVariant ? liveVariant.price : selectedPiece.price;
              const detailPriceLabel = liveVariant
                ? formatShopPrice(liveVariant.price, liveVariant.currency)
                : formatUsd(selectedPiece.price);
              const shopifyPhotos = liveProduct?.images ?? [];
              const safeDetailIdx =
                shopifyPhotos.length > 0 ? Math.min(selectedPhotoIdx, shopifyPhotos.length - 1) : 0;
              const activePhoto = shopifyPhotos[safeDetailIdx] ?? null;
              const liveStoreHref = liveProduct?.productUrl ?? storeUrl ?? listing.affiliateUrl;
              const eq = calculateStreamEquivalents(detailPrice);
              const isSoldOut = liveProduct
                ? !liveVariant?.available
                : selectedPiece.availability === 'sold_out';

              return (
                <motion.div
                  initial={{ y: 24, opacity: 0, scale: 0.98 }}
                  animate={{ y: 0, opacity: 1, scale: 1 }}
                  exit={{ y: 18, opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.2 }}
                  className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#16161B] text-white border border-white/15 shadow-2xl"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2">
                    {/* Left: Real Shopify Product Photo Gallery or Studio Piece Render */}
                    <div
                      className={`relative flex flex-col items-center justify-between min-h-[260px] sm:min-h-[360px] ${
                        activePhoto
                          ? 'bg-white p-4'
                          : 'bg-gradient-to-b from-[#26262F] to-[#15151A] p-6 sm:p-8 justify-center'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedPiece(null)}
                        aria-label="Close piece details"
                        className="sm:hidden absolute top-3.5 right-3.5 z-10 w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>

                      {activePhoto ? (
                        <>
                          <div className="w-full flex-1 flex items-center justify-center py-2">
                            <img
                              src={activePhoto.url}
                              onError={(e) => {
                                if (e.currentTarget.src !== activePhoto.proxyUrl) {
                                  e.currentTarget.src = activePhoto.proxyUrl;
                                }
                              }}
                              alt={`${selectedPiece.name} — ${activePhoto.label}`}
                              className="max-h-[240px] sm:max-h-[270px] w-full object-contain"
                            />
                          </div>
                          {shopifyPhotos.length > 1 && (
                            <div className="w-full flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-slate-200 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                              {shopifyPhotos.map((img, idx) => (
                                <button
                                  key={`${selectedPiece.id}-modal-photo-${img.index}`}
                                  type="button"
                                  onClick={() => {
                                    soundEngine.playTick();
                                    setSelectedPhotoIdx(idx);
                                  }}
                                  className={`shrink-0 w-12 h-12 rounded-lg bg-white border-2 p-0.5 overflow-hidden cursor-pointer transition-colors ${
                                    safeDetailIdx === idx
                                      ? 'border-[#0D2F8A]'
                                      : 'border-slate-200 hover:border-slate-400'
                                  }`}
                                  aria-label={`Show ${img.label} photo`}
                                >
                                  <img
                                    src={img.url}
                                    onError={(e) => {
                                      if (e.currentTarget.src !== img.proxyUrl) {
                                        e.currentTarget.src = img.proxyUrl;
                                      }
                                    }}
                                    alt={img.label}
                                    className="w-full h-full object-contain"
                                  />
                                </button>
                              ))}
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="w-48 h-48 sm:w-56 sm:h-56 flex items-center justify-center">
                          <ItemArtwork
                            itemId={selectedPiece.id}
                            className="w-full h-full object-contain"
                          />
                        </div>
                      )}
                    </div>

                    {/* Right: Product Copy, Size Selector & Buy CTAs */}
                    <div className="p-5 sm:p-6 flex flex-col justify-between gap-4">
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="text-[13px] font-semibold uppercase tracking-wider text-white/50">
                              {listing.brand}
                            </div>
                            <h3 className="font-display text-xl font-bold text-white leading-tight mt-0.5">
                              {selectedPiece.name}
                            </h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedPiece(null)}
                            aria-label="Close piece details"
                            className="hidden sm:flex w-9 h-9 rounded-full bg-white/8 hover:bg-white/15 text-white/80 items-center justify-center shrink-0 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex items-baseline gap-2.5">
                          <span className="text-2xl font-bold text-white tabular-nums">
                            {detailPriceLabel}
                          </span>
                          <span className="text-xs text-white/55">{listing.stockLabel}</span>
                        </div>

                        <p className="text-xs sm:text-sm text-white/70 leading-relaxed">
                          {selectedPiece.tagline}
                        </p>

                        {/* Money-to-Streams Equivalence */}
                        <div className="rounded-xl bg-[#111114] border border-white/10 p-3 flex items-center gap-2.5">
                          <span className="w-6 h-6 rounded-full bg-[#2563EB] flex items-center justify-center shrink-0">
                            <Equal className="w-3 h-3 text-white" strokeWidth={3} />
                          </span>
                          <p className="text-[13px] text-white/75 tabular-nums leading-snug">
                            Buying this piece equals{' '}
                            <strong className="text-white">
                              {eq.avgPaidStreams.toLocaleString()} paid streams
                            </strong>{' '}
                            supporting Mrbiggs717o directly.
                          </p>
                        </div>

                        {/* Size Picker */}
                        <div>
                          <div className="text-xs font-semibold text-white/70 mb-1.5">
                            Select Size
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {detailSizes.map((size) => (
                              <button
                                key={size}
                                type="button"
                                onClick={() => {
                                  soundEngine.playTick();
                                  setSelectedSize(size);
                                }}
                                className={`min-w-[44px] min-h-[40px] px-3 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                                  activeSize === size
                                    ? 'bg-[#FFD23F] text-[#1B1815] border border-[#FFD23F]'
                                    : 'bg-[#111114] text-white/75 hover:text-white border border-white/12'
                                }`}
                              >
                                {size}
                              </button>
                            ))}
                          </div>
                          <SizeMeasurementsCard
                            item={selectedPiece}
                            selectedSize={activeSize}
                            theme="dark"
                            className="mt-2.5"
                          />
                        </div>
                      </div>

                      {/* Primary Shopping Actions */}
                      <div className="space-y-2.5 pt-2">
                        {liveProduct && !isSoldOut && (
                          <ShopCheckoutButton
                            products={shopProducts}
                            lines={[{ itemId: selectedPiece.id, size: activeSize, qty: 1 }]}
                            onStart={() => soundEngine.playTick()}
                            captionClassName="text-white/65"
                          />
                        )}
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={isSoldOut}
                            onClick={() => {
                              handleQuickAdd(selectedPiece, activeSize);
                              setSelectedPiece(null);
                            }}
                            className="min-h-[46px] px-4 rounded-full bg-[#5EA2FF] hover:bg-[#428FFF] text-[#14171F] text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 transition-colors"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                            <span>Add to Bag</span>
                          </button>
                          <button
                            type="button"
                            disabled={isSoldOut}
                            onClick={() => {
                              handleQuickAdd(selectedPiece, activeSize);
                              setSelectedPiece(null);
                              onOpenBagView();
                            }}
                            className="min-h-[46px] px-4 rounded-full bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815] text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 transition-colors"
                          >
                            <span>{isSoldOut ? 'Sold Out' : 'View Bag'}</span>
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          {(liveProduct || listing.fulfillmentType === 'partner-affiliate') && liveStoreHref && (
                            <a
                              href={liveStoreHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[13px] font-semibold text-white/60 hover:text-white inline-flex items-center gap-1"
                            >
                              <span>View on Shopify Store</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          {onTryPieceOnModel && (
                            <button
                              type="button"
                              onClick={() => {
                                const piece = selectedPiece;
                                setSelectedPiece(null);
                                onTryPieceOnModel(piece);
                              }}
                              className="min-h-[36px] px-3.5 rounded-full bg-[#FFD23F]/15 hover:bg-[#FFD23F] text-[#FFD23F] hover:text-[#1B1815] border border-[#FFD23F]/45 text-xs font-extrabold inline-flex items-center gap-1.5 ml-auto cursor-pointer transition-colors"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>Try on 3D Model</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })()}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
