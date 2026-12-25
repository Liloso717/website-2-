import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Disc3,
  Equal,
  ExternalLink,
  HeartHandshake,
  Music2,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { submitArtistTip } from '../../services/community';
import type { TipPaymentMethod } from '../../types';
import { CrumpleReceipt, type CrumpleReceiptData } from '../../components/CrumpleReceipt';
import { WARDROBE_ITEMS, getItemPartnerListing } from '../data/wardrobe';
import type { WardrobeItem } from '../types/wardrobe';
import type { CompletedReceiptPayload } from './OutfitReceiptPrinter';
import {
  MerchPiecesCatalog,
  type MerchOrderRecord,
  type StorefrontBagItem,
} from './MerchPiecesCatalog';
import { ItemArtwork } from './ItemArtwork';
import { soundEngine } from '../utils/sound';
import { useHaptics } from '../hooks/useHaptics';
import { STOREFRONT_BAG_UPDATED_EVENT } from '../utils/storefrontBag';

export interface StreamEquivalence {
  avgPaidStreams: number;
  spotifyStreams: number;
  appleMusicStreams: number;
}

/**
 * Transparent money-to-streams equivalence based on average streaming royalty rates:
 * - Average paid stream blend: ~$0.0040 / stream (250 streams per $1)
 * - Spotify average payout:    ~$0.0035 / stream
 * - Apple Music average:       ~$0.0078 / stream
 */
export function calculateStreamEquivalents(amountUsd: number): StreamEquivalence {
  const safe = Math.max(0, Number.isFinite(amountUsd) ? amountUsd : 0);
  return {
    avgPaidStreams: Math.round(safe / 0.004),
    spotifyStreams: Math.round(safe / 0.0035),
    appleMusicStreams: Math.round(safe / 0.0078),
  };
}

interface DigitalVinylRelease {
  id: string;
  title: string;
  artist: string;
  editionSize: number;
  duration: string;
  genre: string;
  artwork: string;
  streamUrl: string;
  merchCopy: string;
  sleeveSpecs: string;
}

const DIGITAL_VINYL_DROPS: DigitalVinylRelease[] = [
  {
    id: 'dv-bailin',
    title: 'BAILINPRODTWSTR',
    artist: 'Mrbiggs717o · 00',
    editionSize: 500,
    duration: '3:15',
    genre: 'Hip-Hop & Rap',
    artwork: 'https://i1.sndcdn.com/artworks-xy0fFyU4LGM0S8B2-gB3K2Q-t500x500.jpg',
    streamUrl: 'https://soundcloud.com/lilosohollywood/bailinprodtwstr',
    merchCopy:
      'Numbered digital vinyl pressing with high-res collector sleeve, verified chart-support credit, and permanent vault edition stamp.',
    sleeveSpecs: '24-Bit Collector Edition · Numbered Digital Sleeve · Direct Chart Push',
  },
  {
    id: 'dv-latenights',
    title: 'Latenights prod. twstr',
    artist: 'Mrbiggs717o · 00',
    editionSize: 500,
    duration: '3:12',
    genre: 'Hip-Hop & Rap',
    artwork: 'https://i1.sndcdn.com/artworks-zi02ciJcuSt4dBTd-f42e5A-t500x500.jpg',
    streamUrl: 'https://soundcloud.com/lilosohollywood/latenights-prod-twstr',
    merchCopy:
      'Late-night studio cut pressed as a collectible digital vinyl. Every dollar directly funds independent releases and boosts chart momentum.',
    sleeveSpecs: 'Numbered Digital Pressing · Instant Vault Ownership · Signed Receipt',
  },
  {
    id: 'dv-sandwich',
    title: 'Sandwich Prod . Wtfbennie',
    artist: 'Mrbiggs717o · 00',
    editionSize: 300,
    duration: '1:55',
    genre: 'Hip-Hop & Rap',
    artwork: 'https://i1.sndcdn.com/artworks-FDecBXzATtbnD0PX-igmULg-t500x500.jpg',
    streamUrl: 'https://soundcloud.com/lilosohollywood/sandwich-prod-wtfbennie-1',
    merchCopy:
      'Limited 300-copy digital vinyl single. Own the official cover pressing and convert direct support into thousands of paid-stream value.',
    sleeveSpecs: 'Limited 300 Run · Metallic Disc Edition · Supporter Chart Credit',
  },
  {
    id: 'dv-ridenvibe',
    title: 'ride n vibe',
    artist: 'Mrbiggs717o · 00',
    editionSize: 500,
    duration: '3:00',
    genre: 'Hip-Hop & Rap',
    artwork: 'https://i1.sndcdn.com/artworks-B21tpgvxkmrS8kYo-1xIymg-t500x500.jpg',
    streamUrl: 'https://soundcloud.com/lilosohollywood/aitte-1',
    merchCopy:
      'Cruising anthem pressed in digital collector format. Back the independent catalog directly instead of pennies-per-stream.',
    sleeveSpecs: 'Collector Digital Vinyl · Verified Supporter Tag · Full Master Link',
  },
  {
    id: 'dv-wtfbennie-oso',
    title: 'Wtfbennie N OSO',
    artist: 'Mrbiggs717o · 00',
    editionSize: 500,
    duration: '2:00',
    genre: 'Hip-Hop & Rap',
    artwork: 'https://i1.sndcdn.com/artworks-VfGFUnl104drKCU3-LWmQwA-t500x500.jpg',
    streamUrl: 'https://soundcloud.com/lilosohollywood/wtf-beenie-n-oso',
    merchCopy:
      'Collaborative digital vinyl drop celebrating the WClubBiggs sound. Add it to your vault and push the release up the charts.',
    sleeveSpecs: 'First Pressing Digital Vinyl · High-Res Sleeve · Direct Artist Split',
  },
  {
    id: 'dv-after-hours',
    title: 'After Hours Prod PlutoX6',
    artist: 'Mrbiggs717o · 00',
    editionSize: 250,
    duration: '1:01',
    genre: 'Hip-Hop & Rap',
    artwork: 'https://i1.sndcdn.com/artworks-o5IHyNsUBzHXhLGp-PNrlyA-t500x500.jpg',
    streamUrl: 'https://soundcloud.com/lilosohollywood/after-hours-prod-pluto-x6',
    merchCopy:
      'Rare 250-edition midnight interlude digital vinyl. Built for day-one collectors backing independent music directly.',
    sleeveSpecs: 'Rare 250 Pressing · Collector Edition Stamp · Direct Artist Support',
  },
];

const QUICK_AMOUNTS = [10, 25, 50] as const;
const SUPPORT_AMOUNTS = [10, 25, 50, 100] as const;
const PAYMENT_METHODS: TipPaymentMethod[] = ['Apple Pay', 'Card', 'Cash App', 'Venmo'];
const VAULT_STORAGE_KEY = 'wcb_collected_digital_vinyls_v1';
const BAG_STORAGE_KEY = 'wcb_storefront_bag_v1';
const ORDERS_STORAGE_KEY = 'wcb_storefront_orders_v1';

interface CollectedVinylRecord {
  id: string;
  receiptRef: string;
  releaseId: string;
  title: string;
  artist: string;
  artwork: string;
  editionNumber: number;
  editionSize: number;
  amountUsd: number;
  equivalentStreams: number;
  collectorName: string;
  collectedAt: string;
}

function loadVault(): CollectedVinylRecord[] {
  try {
    const raw = window.localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 24) : [];
  } catch {
    return [];
  }
}

function loadBag(): StorefrontBagItem[] {
  try {
    const raw = window.localStorage.getItem(BAG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 40) : [];
  } catch {
    return [];
  }
}

function loadMerchOrders(): MerchOrderRecord[] {
  try {
    const raw = window.localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 24) : [];
  } catch {
    return [];
  }
}

export type StorefrontSection = 'merch' | 'vinyls' | 'support';

export interface DigitalVinylsStoreProps {
  initialSection?: StorefrontSection;
  collectorName?: string;
  collectorHandle?: string;
  collectorEmail?: string;
  onOrderPlaced?: (payload: CompletedReceiptPayload) => string;
  onTryPieceOnModel?: (item: WardrobeItem) => void;
}

export const DigitalVinylsStore: React.FC<DigitalVinylsStoreProps> = ({
  initialSection = 'merch',
  collectorName = '',
  collectorHandle = '',
  collectorEmail = '',
  onOrderPlaced,
  onTryPieceOnModel,
}) => {
  const haptics = useHaptics();
  const [section, setSection] = useState<StorefrontSection>(initialSection);
  const [showVault, setShowVault] = useState(false);
  const [showBag, setShowBag] = useState(false);

  // Digital Vinyls state
  const [activeIndex, setActiveIndex] = useState(0);
  const [amountUsd, setAmountUsd] = useState<number>(25);
  const [customInput, setCustomInput] = useState<string>('');
  const [vinylStep, setVinylStep] = useState<'browse' | 'checkout'>('browse');
  const [buyerName, setBuyerName] = useState(collectorName);
  const [buyerEmail, setBuyerEmail] = useState(collectorEmail);
  const [supportNote, setSupportNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<TipPaymentMethod>('Apple Pay');
  const [submitting, setSubmitting] = useState(false);
  const [receiptData, setReceiptData] = useState<CrumpleReceiptData | null>(null);
  const [vault, setVault] = useState<CollectedVinylRecord[]>(() => loadVault());
  const [merchOrders, setMerchOrders] = useState<MerchOrderRecord[]>(() => loadMerchOrders());
  const [bag, setBag] = useState<StorefrontBagItem[]>(() => loadBag());
  const [discSpinBoost, setDiscSpinBoost] = useState(false);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    const handleExternalBagSync = () => {
      setBag(loadBag());
    };
    window.addEventListener(STOREFRONT_BAG_UPDATED_EVENT, handleExternalBagSync);
    return () => {
      window.removeEventListener(
        STOREFRONT_BAG_UPDATED_EVENT,
        handleExternalBagSync
      );
    };
  }, []);

  useEffect(() => {
    if (collectorName && !buyerName) setBuyerName(collectorName);
  }, [collectorName, buyerName]);

  useEffect(() => {
    if (collectorEmail && !buyerEmail) setBuyerEmail(collectorEmail);
  }, [collectorEmail, buyerEmail]);

  useEffect(() => {
    try {
      window.localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(vault));
    } catch {
      // Ignore storage quota errors
    }
  }, [vault]);

  useEffect(() => {
    try {
      const nextSerialized = JSON.stringify(bag);
      if (window.localStorage.getItem(BAG_STORAGE_KEY) !== nextSerialized) {
        window.localStorage.setItem(BAG_STORAGE_KEY, nextSerialized);
        window.dispatchEvent(new CustomEvent(STOREFRONT_BAG_UPDATED_EVENT));
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [bag]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(merchOrders));
    } catch {
      // Ignore storage quota errors
    }
  }, [merchOrders]);

  const activeRelease = DIGITAL_VINYL_DROPS[activeIndex] || DIGITAL_VINYL_DROPS[0];
  const nextRelease =
    DIGITAL_VINYL_DROPS[(activeIndex + 1) % DIGITAL_VINYL_DROPS.length] || activeRelease;
  const prevRelease =
    DIGITAL_VINYL_DROPS[
      (activeIndex - 1 + DIGITAL_VINYL_DROPS.length) % DIGITAL_VINYL_DROPS.length
    ] || activeRelease;

  const effectiveAmount = useMemo(() => {
    const parsed = Number(customInput.replace(/[^0-9.]/g, ''));
    if (customInput.trim() && Number.isFinite(parsed) && parsed > 0) {
      return Math.min(10000, Math.round(parsed * 100) / 100);
    }
    return amountUsd;
  }, [amountUsd, customInput]);

  const streamEq = useMemo(
    () => calculateStreamEquivalents(effectiveAmount),
    [effectiveAmount]
  );

  const bagItemCount = useMemo(
    () => bag.reduce((sum, entry) => sum + entry.qty, 0),
    [bag]
  );

  const vaultCount = vault.length + merchOrders.length;

  const handleAddToBag = (item: WardrobeItem, size: string) => {
    const listing = getItemPartnerListing(item);
    const key = `${item.id}::${size}`;
    setBag((prev) => {
      const existing = prev.find((entry) => entry.key === key);
      if (existing) {
        return prev.map((entry) =>
          entry.key === key ? { ...entry, qty: Math.min(20, entry.qty + 1) } : entry
        );
      }
      return [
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
        ...prev,
      ];
    });
  };

  const handleUpdateQty = (key: string, delta: number) => {
    setBag((prev) =>
      prev
        .map((entry) =>
          entry.key === key ? { ...entry, qty: entry.qty + delta } : entry
        )
        .filter((entry) => entry.qty > 0)
    );
  };

  const handleRemoveFromBag = (key: string) => {
    setBag((prev) => prev.filter((entry) => entry.key !== key));
  };

  const stepRelease = (delta: number) => {
    soundEngine.playTick();
    haptics.triggerTap();
    setActiveIndex(
      (prev) => (prev + delta + DIGITAL_VINYL_DROPS.length) % DIGITAL_VINYL_DROPS.length
    );
  };

  const handleCollectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || effectiveAmount < 1) return;
    setSubmitting(true);
    try {
      const cleanName = buyerName.trim() || 'WClub Collector';
      const { receiptRef } = await submitArtistTip({
        supporterName: cleanName,
        supporterHandle: collectorHandle || undefined,
        amountUsd: effectiveAmount,
        note: `Digital Vinyl: ${activeRelease.title} (Eq. ${streamEq.avgPaidStreams.toLocaleString()} paid streams)`,
        paymentMethod,
        receiptEmail: buyerEmail.trim() || undefined,
      });

      soundEngine.playTick();
      haptics.triggerTap();

      const editionNumber = Math.min(
        activeRelease.editionSize,
        14 + vault.filter((v) => v.releaseId === activeRelease.id).length + 1
      );

      const newRecord: CollectedVinylRecord = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        receiptRef,
        releaseId: activeRelease.id,
        title: activeRelease.title,
        artist: activeRelease.artist,
        artwork: activeRelease.artwork,
        editionNumber,
        editionSize: activeRelease.editionSize,
        amountUsd: effectiveAmount,
        equivalentStreams: streamEq.avgPaidStreams,
        collectorName: cleanName,
        collectedAt: new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
      };

      setVault((prev) => [newRecord, ...prev].slice(0, 24));
      setReceiptData({
        receiptNumber: receiptRef,
        title: 'DIGITAL VINYL COLLECTED',
        category: `Edition #${String(editionNumber).padStart(3, '0')} / ${activeRelease.editionSize}`,
        customerName: cleanName,
        customerEmail: buyerEmail.trim() || 'Vault Collector',
        dateLabel: newRecord.collectedAt,
        items: [
          {
            label: `${activeRelease.title} (Digital Vinyl)`,
            detail: `Equivalent to ${streamEq.avgPaidStreams.toLocaleString()} paid streams`,
            amount: `$${effectiveAmount.toLocaleString('en-US', {
              maximumFractionDigits: effectiveAmount % 1 === 0 ? 0 : 2,
            })}`,
          },
        ],
        totalLabel: 'DIRECT ARTIST SUPPORT',
        totalAmount: `$${effectiveAmount.toLocaleString('en-US', {
          maximumFractionDigits: effectiveAmount % 1 === 0 ? 0 : 2,
        })}`,
        statusLabel: `Chart Support Logged · ${paymentMethod}`,
        notes: `Spotify eq. ${streamEq.spotifyStreams.toLocaleString()} · Apple Music eq. ${streamEq.appleMusicStreams.toLocaleString()}`,
      });
      setVinylStep('browse');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDirectSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || effectiveAmount < 1) return;
    setSubmitting(true);
    try {
      const cleanName = buyerName.trim() || 'WClub Supporter';
      const { receiptRef } = await submitArtistTip({
        supporterName: cleanName,
        supporterHandle: collectorHandle || undefined,
        amountUsd: effectiveAmount,
        note: supportNote.trim()
          ? `Direct Support: ${supportNote.trim()} (Eq. ${streamEq.avgPaidStreams.toLocaleString()} streams)`
          : `Direct Supporter Drop (Eq. ${streamEq.avgPaidStreams.toLocaleString()} paid streams)`,
        paymentMethod,
        receiptEmail: buyerEmail.trim() || undefined,
      });

      soundEngine.playTick();
      haptics.triggerTap();

      const dateLabel = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });

      setReceiptData({
        receiptNumber: receiptRef,
        title: 'DIRECT SUPPORT RECEIVED',
        category: 'Supporter Storefront',
        customerName: cleanName,
        customerEmail: buyerEmail.trim() || 'Direct Supporter',
        dateLabel,
        items: [
          {
            label: 'Direct Artist Support · Mrbiggs717o',
            detail: `Equivalent to ${streamEq.avgPaidStreams.toLocaleString()} paid streams`,
            amount: `$${effectiveAmount.toLocaleString('en-US', {
              maximumFractionDigits: effectiveAmount % 1 === 0 ? 0 : 2,
            })}`,
          },
        ],
        totalLabel: 'TOTAL DIRECT SUPPORT',
        totalAmount: `$${effectiveAmount.toLocaleString('en-US', {
          maximumFractionDigits: effectiveAmount % 1 === 0 ? 0 : 2,
        })}`,
        statusLabel: `${paymentMethod} · Verified`,
        notes:
          supportNote.trim() ||
          `Spotify eq. ${streamEq.spotifyStreams.toLocaleString()} · Apple Music eq. ${streamEq.appleMusicStreams.toLocaleString()}`,
      });
      setSupportNote('');
    } finally {
      setSubmitting(false);
    }
  };

  const formattedDollar = `$${effectiveAmount.toLocaleString('en-US', {
    maximumFractionDigits: effectiveAmount % 1 === 0 ? 0 : 2,
  })}`;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto rounded-2xl bg-[#111113] text-white border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-7 py-4 sm:py-6">
        {/* Top Storefront Header Bar: Brand + Bag + Vault */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#1D4ED8] flex items-center justify-center shrink-0">
                <Equal className="w-3.5 h-3.5 text-white" strokeWidth={2.8} />
              </span>
              <span className="tracking-wide uppercase text-[13px] font-bold text-white/90">
                Shop &amp; Support · IRL Merch &amp; Music
              </span>
            </div>
            <p className="text-[13px] text-white/55 mt-1">
              Shop IRL apparel, Some Smooth wellness drink, physical 12&quot; Vinyl LPs, CDs &amp; Cassette Tapes (shipped to your door), plus Digital Vinyls.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.playTick();
                haptics.triggerTap();
                setShowVault(false);
                setSection('merch');
                setShowBag((prev) => !prev);
              }}
              className={`min-h-[42px] px-3.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                showBag || bagItemCount > 0
                  ? 'bg-white text-[#111113]'
                  : 'bg-white/10 hover:bg-white/15 text-white border border-white/10'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span className="tabular-nums">Bag ({bagItemCount})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playTick();
                haptics.triggerTap();
                setShowBag(false);
                setShowVault((prev) => !prev);
              }}
              className={`min-h-[42px] px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                showVault
                  ? 'bg-white text-[#111113]'
                  : 'bg-white/8 hover:bg-white/14 text-white/90 border border-white/10'
              }`}
            >
              <Disc3 className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                {showVault ? 'Storefront' : `Vault (${vaultCount})`}
              </span>
            </button>
          </div>
        </div>

        {/* 3-Section Shopper & Supporter Navigation */}
        {!showVault && (
          <div className="flex flex-wrap items-center gap-1.5 pt-4 pb-5">
            <button
              type="button"
              onClick={() => {
                soundEngine.playTick();
                setShowBag(false);
                setSection('merch');
              }}
              className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-[13px] font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                section === 'merch' && !showBag
                  ? 'bg-white text-[#111113]'
                  : 'bg-[#1A1A1F] text-white/75 hover:text-white border border-white/10'
              }`}
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span className="tabular-nums">All Merch ({WARDROBE_ITEMS.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playTick();
                setShowBag(false);
                setSection('vinyls');
              }}
              className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-[13px] font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                section === 'vinyls' && !showBag
                  ? 'bg-white text-[#111113]'
                  : 'bg-[#1A1A1F] text-white/75 hover:text-white border border-white/10'
              }`}
            >
              <Disc3 className="w-4 h-4 shrink-0" />
              <span className="tabular-nums">IRL &amp; Digital Music</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playTick();
                setShowBag(false);
                setSection('support');
              }}
              className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-[13px] font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                section === 'support' && !showBag
                  ? 'bg-white text-[#111113]'
                  : 'bg-[#1A1A1F] text-white/75 hover:text-white border border-white/10'
              }`}
            >
              <HeartHandshake className="w-4 h-4 shrink-0" />
              <span>Support Directly</span>
            </button>
          </div>
        )}

        {/* Receipt Confirmation */}
        {receiptData && (
          <div className="mb-6 max-w-md mx-auto">
            <CrumpleReceipt
              receipt={receiptData}
              actionLabel="Continue Shopping"
              onAction={() => setReceiptData(null)}
            />
          </div>
        )}

        {/* VAULT & ORDERS VIEW */}
        {showVault ? (
          <div className="space-y-6 pt-5">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-white">
                  Your Vault &amp; Orders
                </h2>
                <p className="text-xs sm:text-sm text-white/60 mt-1">
                  Every merch piece and Digital Vinyl you’ve collected, plus your total equivalent paid streams.
                </p>
              </div>
              {vaultCount > 0 && (
                <div className="text-right shrink-0">
                  <div className="text-[13px] uppercase tracking-wider text-white/50">
                    Total Impact
                  </div>
                  <div className="text-sm font-bold text-white tabular-nums">
                    {(
                      vault.reduce((sum, item) => sum + item.equivalentStreams, 0) +
                      merchOrders.reduce((sum, o) => sum + o.equivalentStreams, 0)
                    ).toLocaleString()}{' '}
                    streams
                  </div>
                </div>
              )}
            </div>

            {vaultCount === 0 ? (
              <div className="rounded-2xl bg-[#1A1A1F] border border-white/10 p-8 text-center space-y-3">
                <ShoppingBag className="w-9 h-9 text-white/40 mx-auto" />
                <div className="text-base font-semibold text-white">
                  No orders or Digital Vinyls yet
                </div>
                <p className="text-xs text-white/60 max-w-sm mx-auto">
                  Shop individual merch pieces or collect a numbered Digital Vinyl to start your collector vault.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setShowVault(false);
                    setSection('merch');
                  }}
                  className="min-h-[44px] px-5 py-2.5 rounded-full bg-white text-[#111113] text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  Browse Storefront
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                {merchOrders.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-white/55">
                      Merch Orders ({merchOrders.length})
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      {merchOrders.map((order) => (
                        <div
                          key={order.id}
                          className="rounded-2xl bg-[#1A1A1F] border border-white/10 p-4 flex items-center gap-3.5"
                        >
                          <div className="w-16 h-16 rounded-xl bg-[#24242C] border border-white/10 p-2 flex items-center justify-center shrink-0">
                            <ItemArtwork
                              itemId={order.leadItemId}
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[13px] font-semibold text-emerald-400 tabular-nums">
                              Order #{order.receiptRef}
                            </div>
                            <div className="text-sm font-bold text-white truncate">
                              {order.itemsSummary}
                            </div>
                            <div className="text-xs text-white/65 tabular-nums mt-0.5">
                              ${order.totalUsd.toLocaleString()} ·{' '}
                              {order.equivalentStreams.toLocaleString()} streams
                            </div>
                            <div className="text-[13px] text-white/45 mt-0.5">
                              {order.orderedAt}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {vault.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-white/55">
                      Digital Vinyls ({vault.length})
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      {vault.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-2xl bg-[#1A1A1F] border border-white/10 p-4 flex items-center gap-3.5"
                        >
                          <img
                            src={item.artwork}
                            alt={item.title}
                            loading="lazy"
                            className="w-16 h-16 rounded-xl object-cover shrink-0 border border-white/10"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-[13px] font-semibold text-[#60A5FA] tabular-nums">
                              #{String(item.editionNumber).padStart(3, '0')} / {item.editionSize}
                            </div>
                            <div className="text-sm font-bold text-white truncate">
                              {item.title}
                            </div>
                            <div className="text-xs text-white/65 tabular-nums mt-0.5">
                              ${item.amountUsd} · {item.equivalentStreams.toLocaleString()} streams
                            </div>
                            <div className="text-[13px] text-white/45 mt-0.5">
                              {item.collectedAt}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : section === 'merch' || showBag ? (
          /* SECTION 1: ALL INDIVIDUAL MERCH PIECES + BAG CHECKOUT */
          <MerchPiecesCatalog
            bag={bag}
            onAddToBag={handleAddToBag}
            onUpdateQty={handleUpdateQty}
            onRemoveFromBag={handleRemoveFromBag}
            onClearBag={() => setBag([])}
            showBagView={showBag}
            onCloseBagView={() => setShowBag(false)}
            onOpenBagView={() => setShowBag(true)}
            collectorName={collectorName}
            collectorHandle={collectorHandle}
            collectorEmail={collectorEmail}
            onReceiptCreated={(receipt, record) => {
              setMerchOrders((prev) => [record, ...prev].slice(0, 24));
              setReceiptData(receipt);
            }}
            onOrderPlaced={onOrderPlaced}
            onTryPieceOnModel={onTryPieceOnModel}
          />
        ) : section === 'support' ? (
          /* SECTION 3: DIRECT SUPPORT (NO GAMES, NO MUSIC REQUIRED) */
          <div className="max-w-xl mx-auto py-2 space-y-5">
            <div className="text-center space-y-1.5">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Support Mrbiggs717o Directly
              </h2>
              <p className="text-xs sm:text-sm text-white/65 max-w-md mx-auto leading-relaxed">
                Here just to show love without playing games or streaming? Pick any amount and see
                its live paid-stream impact instantly.
              </p>
            </div>

            <form
              onSubmit={handleDirectSupportSubmit}
              className="rounded-[22px] bg-[#1A1A1F] border border-white/10 p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white">Choose Support Amount</span>
                <span className="text-xs font-bold text-[#60A5FA] tabular-nums">
                  {formattedDollar} = {streamEq.avgPaidStreams.toLocaleString()} streams
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {SUPPORT_AMOUNTS.map((amt) => {
                  const isSelected = !customInput.trim() && amountUsd === amt;
                  return (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => {
                        soundEngine.playTick();
                        haptics.triggerTap();
                        setAmountUsd(amt);
                        setCustomInput('');
                      }}
                      className={`min-h-[50px] rounded-2xl text-sm sm:text-base font-bold tabular-nums transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#09090B] text-white ring-1 ring-[#2563EB]/80'
                          : 'bg-[#25252B] hover:bg-[#2E2E36] text-white/70 hover:text-white'
                      }`}
                    >
                      ${amt}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2.5 rounded-xl bg-[#111113] border border-white/10 focus-within:border-[#3B82F6] px-3.5 py-2.5">
                <span className="text-sm font-bold text-white/50 select-none">$</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  placeholder="Enter custom support amount..."
                  aria-label="Custom direct support amount"
                  className="w-full bg-transparent text-base sm:text-sm font-semibold text-white placeholder:text-white/35 focus:outline-none tabular-nums"
                />
                {customInput && (
                  <button
                    type="button"
                    onClick={() => setCustomInput('')}
                    className="text-xs font-semibold text-white/50 hover:text-white cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-[#141418] px-2 py-2.5">
                  <div className="text-[12px] uppercase tracking-wider text-white/45">
                    Avg. Paid
                  </div>
                  <div className="text-sm font-bold text-white tabular-nums mt-0.5">
                    {streamEq.avgPaidStreams.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl bg-[#141418] px-2 py-2.5">
                  <div className="text-[12px] uppercase tracking-wider text-white/45">
                    Spotify Eq.
                  </div>
                  <div className="text-sm font-bold text-white tabular-nums mt-0.5">
                    {streamEq.spotifyStreams.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl bg-[#141418] px-2 py-2.5">
                  <div className="text-[12px] uppercase tracking-wider text-white/45">
                    Apple Music
                  </div>
                  <div className="text-sm font-bold text-white tabular-nums mt-0.5">
                    {streamEq.appleMusicStreams.toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-white/70 mb-1">
                    Your Name *
                  </label>
                  <input
                    required
                    type="text"
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    placeholder="Your name or @handle"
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
              </div>

              <div>
                <label className="block text-xs font-semibold text-white/70 mb-1">
                  Note for Mrbiggs717o <span className="text-white/40">(optional)</span>
                </label>
                <input
                  type="text"
                  value={supportNote}
                  onChange={(e) => setSupportNote(e.target.value)}
                  placeholder="Leave a shoutout or message..."
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#111113] border border-white/12 text-base sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#3B82F6]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-white/70 mb-1.5">
                  Payment Method
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PAYMENT_METHODS.map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => {
                        soundEngine.playTick();
                        setPaymentMethod(method);
                      }}
                      className={`min-h-[42px] px-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                        paymentMethod === method
                          ? 'bg-white text-[#111113]'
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
                disabled={submitting}
                className="w-full min-h-[50px] rounded-full bg-white hover:bg-white/92 text-[#111113] font-bold text-sm tracking-wide uppercase inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-all"
              >
                <HeartHandshake className="w-4 h-4" />
                <span>
                  {submitting ? 'Sending Support...' : `Send Direct Support · ${formattedDollar}`}
                </span>
              </button>
            </form>
          </div>
        ) : (
          /* SECTION 2: IRL PHYSICAL VINYL, CD & CASSETTE TAPE + DIGITAL VINYLS */
          <div className="space-y-8">
            {/* IRL PHYSICAL MUSIC PRESSINGS (SHIPS TO YOUR DOOR) */}
            <section className="rounded-[24px] bg-[#18181D] border border-white/10 p-4 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <div className="text-[13px] font-mono uppercase tracking-[0.14em] text-[#F7DF94]">
                    IRL Physical Editions · Ships Worldwide
                  </div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white mt-0.5">
                    Physical Vinyl, CD &amp; Cassette Tape
                  </h2>
                  <p className="text-xs text-white/60 mt-1">
                    Real physical formats shipped by TheWclubbiggs LLC — add straight to your Bag.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playTick();
                    setShowBag(true);
                  }}
                  className="h-9 px-3.5 rounded-full bg-white/10 hover:bg-white/18 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>View Bag ({bagItemCount})</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {WARDROBE_ITEMS.filter((item) => item.merchCategory === 'music-media').map(
                  (item) => {
                    const listing = getItemPartnerListing(item);
                    const defaultEdition = listing.sizes[0] || 'Standard';
                    const inBagEntry = bag.find((b) => b.itemId === item.id);
                    return (
                      <div
                        key={item.id}
                        className="rounded-2xl bg-[#111114] border border-white/10 p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-3">
                          <div className="h-32 rounded-xl bg-gradient-to-b from-white/[0.06] to-white/[0.02] border border-white/8 flex items-center justify-center p-3">
                            <ItemArtwork itemId={item.id} className="w-full h-full max-w-[140px]" />
                          </div>
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[12px] font-mono uppercase tracking-wider text-emerald-400">
                                {listing.stockLabel}
                              </span>
                              <span className="text-sm font-extrabold text-white tabular-nums">
                                ${item.price}
                              </span>
                            </div>
                            <h3 className="text-sm font-bold text-white mt-1 leading-snug">
                              {item.name}
                            </h3>
                            <p className="text-[13px] text-white/60 mt-1 leading-relaxed">
                              {item.tagline}
                            </p>
                            <div className="text-[13px] text-white/45 mt-1.5">
                              Editions: {listing.sizes.join(' · ')}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playTick();
                              haptics.triggerTap();
                              handleAddToBag(item, defaultEdition);
                            }}
                            className="flex-1 min-h-[40px] px-3 rounded-xl bg-white hover:bg-white/90 text-[#111113] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          >
                            {inBagEntry ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-700" strokeWidth={2.8} />
                                <span>Add Another ({inBagEntry.qty} in Bag)</span>
                              </>
                            ) : (
                              <>
                                <ShoppingBag className="w-3.5 h-3.5" />
                                <span>Add IRL to Bag · ${item.price}</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  }
                )}
              </div>
            </section>

            {/* DIGITAL VINYLS COLLECTOR SHOWCASE */}
            <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-6 lg:gap-10 items-center pt-2 border-t border-white/10">
            {/* LEFT / TOP: Headline + Layered Vinyl Sleeve & Spinning Metallic Disc */}
            <div className="flex flex-col items-center text-center">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Collect Digital Vinyls
              </h2>
              <p className="text-xs sm:text-sm text-white/65 max-w-md mt-2 leading-relaxed">
                Collect Digital Vinyls from Mrbiggs717o &amp; Thewclubbiggs and support directly by
                pushing every release to the top of the charts.
              </p>

              {/* Centerpiece Layered Vinyl Stack + Metallic Disc Peeking Right */}
              <div className="relative w-full max-w-[320px] sm:max-w-[350px] h-[250px] sm:h-[280px] mt-5 sm:mt-6 flex items-center justify-center select-none">
                <div
                  aria-hidden="true"
                  className="absolute inset-8 rounded-full bg-white/8 blur-3xl pointer-events-none"
                />

                <button
                  type="button"
                  onClick={() => stepRelease(-1)}
                  aria-label="Previous Digital Vinyl"
                  className="absolute left-0 z-30 min-w-[44px] min-h-[44px] rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => stepRelease(1)}
                  aria-label="Next Digital Vinyl"
                  className="absolute right-0 z-30 min-w-[44px] min-h-[44px] rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white cursor-pointer transition-colors"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>

                {/* Stacked Back Sleeve 1 */}
                <div
                  aria-hidden="true"
                  className="absolute w-[178px] h-[178px] sm:w-[198px] sm:h-[198px] rounded-[18px] overflow-hidden opacity-45 border border-white/15 shadow-2xl -translate-x-5 -translate-y-2 -rotate-6 transition-transform duration-300"
                >
                  <img
                    src={prevRelease.artwork}
                    alt=""
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Stacked Back Sleeve 2 */}
                <div
                  aria-hidden="true"
                  className="absolute w-[178px] h-[178px] sm:w-[198px] sm:h-[198px] rounded-[18px] overflow-hidden opacity-55 border border-white/15 shadow-2xl translate-x-5 translate-y-1 rotate-6 transition-transform duration-300"
                >
                  <img
                    src={nextRelease.artwork}
                    alt=""
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Metallic Brushed Chrome Vinyl Disc Peeking Right */}
                <motion.div
                  aria-hidden="true"
                  animate={{ rotate: discSpinBoost ? 360 : 0 }}
                  transition={
                    discSpinBoost
                      ? { repeat: Infinity, duration: 4.5, ease: 'linear' }
                      : { duration: 0.6 }
                  }
                  className="absolute w-[166px] h-[166px] sm:w-[186px] sm:h-[186px] translate-x-[58px] sm:translate-x-[66px] rounded-full border border-white/35 shadow-[0_14px_34px_rgba(0,0,0,0.65)]"
                  style={{
                    background:
                      'conic-gradient(from 35deg, #D4D7DD, #F8FAFC, #8C929C, #E4E7EC, #6B7280, #F1F5F9, #9CA3AF, #D4D7DD)',
                  }}
                >
                  <div className="absolute inset-3 rounded-full border border-black/15" />
                  <div className="absolute inset-6 rounded-full border border-black/10" />
                  <div className="absolute inset-9 rounded-full border border-white/35" />
                  <div className="absolute inset-[34%] rounded-full bg-[#18181B] border-2 border-white/40 flex items-center justify-center">
                    <div className="w-3.5 h-3.5 rounded-full bg-[#111113] border border-white/50" />
                  </div>
                </motion.div>

                {/* Front Hero Sleeve */}
                <AnimatePresence mode="wait">
                  <motion.button
                    key={activeRelease.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playTick();
                      setDiscSpinBoost((prev) => !prev);
                    }}
                    initial={{ opacity: 0, scale: 0.94, rotate: -4 }}
                    animate={{ opacity: 1, scale: 1, rotate: -2 }}
                    exit={{ opacity: 0, scale: 0.94, rotate: 2 }}
                    transition={{ duration: 0.22 }}
                    aria-label={`Spin ${activeRelease.title} Digital Vinyl`}
                    className="relative z-20 w-[184px] h-[184px] sm:w-[206px] sm:h-[206px] -translate-x-5 rounded-[18px] overflow-hidden border border-white/25 shadow-[0_20px_42px_rgba(0,0,0,0.72)] cursor-pointer group"
                  >
                    <img
                      src={activeRelease.artwork}
                      alt={`${activeRelease.title} Digital Vinyl cover`}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-tr from-black/35 via-transparent to-white/15 pointer-events-none"
                    />
                  </motion.button>
                </AnimatePresence>
              </div>

              <div className="mt-1 space-y-1.5 max-w-sm">
                <div className="text-base sm:text-lg font-bold text-white leading-tight">
                  {activeRelease.title}
                </div>
                <div className="text-xs text-white/60 tabular-nums">
                  {activeRelease.artist} · {activeRelease.duration} · Limited{' '}
                  {activeRelease.editionSize} Pressing
                </div>
                <p className="text-xs text-white/55 leading-relaxed pt-1">
                  {activeRelease.merchCopy}
                </p>
              </div>

              <div
                className="flex items-center justify-center gap-1.5 mt-4"
                role="tablist"
                aria-label="Choose Digital Vinyl release"
              >
                {DIGITAL_VINYL_DROPS.map((drop, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={drop.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={`Select ${drop.title}`}
                      onClick={() => {
                        soundEngine.playTick();
                        setActiveIndex(idx);
                      }}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        isActive ? 'w-6 bg-white' : 'w-2 bg-white/30 hover:bg-white/55'
                      }`}
                    />
                  );
                })}
              </div>

              <a
                href={activeRelease.streamUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-white/55 hover:text-white transition-colors"
              >
                <Music2 className="w-3.5 h-3.5" />
                <span>Preview Track</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            {/* RIGHT / BOTTOM: Enter Amount + Live Money-to-Streams Converter + Checkout */}
            <div className="w-full max-w-md mx-auto lg:max-w-none">
              {vinylStep === 'browse' ? (
                <div className="space-y-4">
                  <div className="rounded-[22px] bg-[#1A1A1F] border border-white/10 p-4 sm:p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-white">Enter Amount</span>
                      <div className="flex items-center gap-2 text-xs text-white/75 tabular-nums">
                        <span className="w-5 h-5 rounded-full bg-white/15 flex items-center justify-center text-[11px] font-bold text-white">
                          {(buyerName || 'Y').slice(0, 1).toUpperCase()}
                        </span>
                        <span className="font-semibold text-white">
                          {buyerName ? buyerName.split(' ')[0] : 'You'}
                        </span>
                        <span className="text-white/55">{formattedDollar}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      {QUICK_AMOUNTS.map((amt) => {
                        const isSelected = !customInput.trim() && amountUsd === amt;
                        return (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => {
                              soundEngine.playTick();
                              haptics.triggerTap();
                              setAmountUsd(amt);
                              setCustomInput('');
                            }}
                            className={`min-h-[54px] rounded-2xl flex items-center justify-center gap-1.5 text-base font-bold tabular-nums transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-[#09090B] text-white ring-1 ring-[#2563EB]/70 shadow-[0_6px_18px_rgba(37,99,235,0.22)]'
                                : 'bg-[#25252B] hover:bg-[#2E2E36] text-white/65 hover:text-white'
                            }`}
                          >
                            <span>${amt}</span>
                            <span
                              className={`w-4 h-4 rounded-full flex items-center justify-center ${
                                isSelected ? 'bg-[#2563EB] text-white' : 'bg-white/15 text-white/60'
                              }`}
                            >
                              <Equal className="w-2.5 h-2.5" strokeWidth={3} />
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-2.5 rounded-xl bg-[#111113] border border-white/10 focus-within:border-[#3B82F6] px-3.5 py-2.5 transition-colors">
                      <span className="text-sm font-bold text-white/50 select-none">$</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={customInput}
                        onChange={(e) => setCustomInput(e.target.value)}
                        placeholder="Enter any amount to convert to streams..."
                        aria-label="Custom support dollar amount"
                        className="w-full bg-transparent text-base sm:text-sm font-semibold text-white placeholder:text-white/35 focus:outline-none tabular-nums"
                      />
                      {customInput && (
                        <button
                          type="button"
                          onClick={() => setCustomInput('')}
                          className="text-xs font-semibold text-white/50 hover:text-white cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    <div className="text-center pt-1 space-y-1">
                      <p className="text-xs text-white/60">
                        Support{' '}
                        <span className="text-white/90 font-semibold">{activeRelease.title}</span>,
                        which directly supports{' '}
                        <span className="text-white/90 font-semibold">Mrbiggs717o</span>
                      </p>
                      <p className="text-sm text-white/70 tabular-nums">
                        <strong className="text-white font-bold">{formattedDollar}</strong> is
                        equivalent to{' '}
                        <strong className="text-white font-bold">
                          {streamEq.avgPaidStreams.toLocaleString()}
                        </strong>{' '}
                        paid streams
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/8 text-center">
                      <div className="rounded-xl bg-[#141418] px-2 py-2.5">
                        <div className="text-[12px] uppercase tracking-wider text-white/45">
                          Avg. Paid
                        </div>
                        <div className="text-sm font-bold text-white tabular-nums mt-0.5">
                          {streamEq.avgPaidStreams.toLocaleString()}
                        </div>
                        <div className="text-[12px] text-white/40 tabular-nums">~$0.004/st</div>
                      </div>
                      <div className="rounded-xl bg-[#141418] px-2 py-2.5">
                        <div className="text-[12px] uppercase tracking-wider text-white/45">
                          Spotify Eq.
                        </div>
                        <div className="text-sm font-bold text-white tabular-nums mt-0.5">
                          {streamEq.spotifyStreams.toLocaleString()}
                        </div>
                        <div className="text-[12px] text-white/40 tabular-nums">~$0.0035/st</div>
                      </div>
                      <div className="rounded-xl bg-[#141418] px-2 py-2.5">
                        <div className="text-[12px] uppercase tracking-wider text-white/45">
                          Apple Music
                        </div>
                        <div className="text-sm font-bold text-white tabular-nums mt-0.5">
                          {streamEq.appleMusicStreams.toLocaleString()}
                        </div>
                        <div className="text-[12px] text-white/40 tabular-nums">~$0.0078/st</div>
                      </div>
                    </div>
                  </div>

                  <div className="text-[13px] text-white/55 text-center leading-relaxed px-2">
                    {activeRelease.sleeveSpecs}
                  </div>

                  <div className="flex justify-center pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playTick();
                        haptics.triggerTap();
                        setVinylStep('checkout');
                      }}
                      className="w-full sm:w-auto sm:min-w-[210px] min-h-[50px] px-8 rounded-full bg-white hover:bg-white/92 text-[#111113] font-bold text-sm tracking-[0.14em] uppercase shadow-[0_12px_28px_rgba(255,255,255,0.16)] active:scale-[0.98] transition-all cursor-pointer"
                    >
                      Continue
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleCollectSubmit}
                  className="rounded-[22px] bg-[#1A1A1F] border border-white/10 p-5 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playTick();
                        setVinylStep('browse');
                      }}
                      className="min-h-[40px] px-2 -ml-2 rounded-lg text-xs font-semibold text-white/70 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Back</span>
                    </button>
                    <span className="text-xs font-bold text-white tabular-nums">
                      {formattedDollar} · {streamEq.avgPaidStreams.toLocaleString()} streams eq.
                    </span>
                  </div>

                  <div className="flex items-center gap-3 rounded-xl bg-[#111113] p-3 border border-white/8">
                    <img
                      src={activeRelease.artwork}
                      alt={activeRelease.title}
                      className="w-12 h-12 rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-white truncate">
                        {activeRelease.title}
                      </div>
                      <div className="text-xs text-white/55 truncate">
                        Digital Vinyl · {activeRelease.artist}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-white/70 mb-1">
                        Collector Name *
                      </label>
                      <input
                        required
                        type="text"
                        value={buyerName}
                        onChange={(e) => setBuyerName(e.target.value)}
                        placeholder="Your name or @handle"
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#111113] border border-white/12 text-base sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#3B82F6]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-white/70 mb-1">
                        Email for Collector Receipt{' '}
                        <span className="text-white/40">(optional)</span>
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
                            className={`min-h-[42px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                              paymentMethod === method
                                ? 'bg-white text-[#111113]'
                                : 'bg-[#111113] text-white/75 hover:text-white border border-white/10'
                            }`}
                          >
                            {paymentMethod === method && <Check className="w-3.5 h-3.5" />}
                            <span>{method}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[50px] rounded-full bg-white hover:bg-white/92 text-[#111113] font-bold text-sm tracking-wide uppercase inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-all"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {submitting
                        ? 'Pressing Vinyl...'
                        : `Collect Digital Vinyl · ${formattedDollar}`}
                    </span>
                  </button>
                </form>
              )}
            </div>
          </div>
          </div>
        )}
      </div>
    </div>
  );
};
