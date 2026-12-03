import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Film,
  Receipt,
  RotateCw,
  Share2,
  ShoppingBag,
  Store,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  BackdropOption,
  EquippedItem,
  ModelPoseId,
  StageViewMode,
  SuitColorway,
  WardrobeItem,
} from '../types/wardrobe';
import {
  getItemById,
  getItemPartnerListing,
  MEDIA_ASSETS,
} from '../data/wardrobe';
import { getPoseById, MODEL_POSES } from '../data/poses';
import { DripStats, getItemDripAura } from '../utils/dripMeter';
import { TransparentImageCanvas } from './TransparentHeroMedia';
import { Stage3DItemsOverlay } from './Stage3DItemsOverlay';
import { VirtualTryOnHeroCanvas } from './VirtualTryOnHeroCanvas';
import { DigitalTwinConfig } from '../utils/virtualTryOnEngine';
import {
  MODEL_TURNTABLE_ANGLES,
  ModelAngle,
} from '../utils/modelBaseExtractor';
import { isFlatLayPiece } from '../utils/flatLayExtractor';
import { motion } from 'motion/react';
import { ItemArtwork } from './ItemArtwork';
import { soundEngine } from '../utils/sound';
import { useHaptics } from '../hooks/useHaptics';
import {
  CompletedReceiptPayload,
  computeReceiptPricing,
  formatUsd,
  OutfitReceiptPrinter,
  ReceiptPricingSummary,
} from './OutfitReceiptPrinter';

interface PresentModalProps {
  isOpen: boolean;
  onClose: () => void;
  viewMode: StageViewMode;
  colorway: SuitColorway;
  backdrop: BackdropOption;
  equippedItems: EquippedItem[];
  totalPrice: number;
  dripStats: DripStats;
  muted: boolean;
  onToggleMute: () => void;
  onOpenSocialShare: () => void;
  onOrderPlaced: (payload: CompletedReceiptPayload) => string;
  onViewOnRack: (orderId: string) => void;
  digitalTwin?: DigitalTwinConfig | null;
  initialAngle?: ModelAngle;
  activePoseId?: ModelPoseId;
  onSelectPose?: (poseId: ModelPoseId) => void;
}

interface StorefrontLine {
  item: WardrobeItem;
  qty: number;
}

export const PresentModal: React.FC<PresentModalProps> = ({
  isOpen,
  onClose,
  viewMode,
  colorway,
  backdrop,
  equippedItems,
  totalPrice,
  dripStats,
  muted,
  onToggleMute,
  onOpenSocialShare,
  onOrderPlaced,
  onViewOnRack,
  digitalTwin = null,
  initialAngle = 'front',
  activePoseId = 'default',
  onSelectPose,
}) => {
  const haptics = useHaptics();
  const [presentTab, setPresentTab] = useState<
    'storefront' | 'invoice' | 'turntable' | 'reel'
  >('storefront');
  const [reelError, setReelError] = useState(false);
  const [angleStep, setAngleStep] = useState(() => {
    const idx = MODEL_TURNTABLE_ANGLES.indexOf(initialAngle);
    return idx >= 0 ? idx : 0;
  });
  const [modalPoseId, setModalPoseId] = useState<ModelPoseId>(activePoseId);
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});
  const [clickedOutIds, setClickedOutIds] = useState<Record<string, boolean>>({});
  const [storefrontSort, setStorefrontSort] = useState<
    'equipped' | 'drip' | 'aura' | 'price-asc' | 'price-desc'
  >('equipped');
  const [storefrontBrand, setStorefrontBrand] = useState<string>('all');
  const [affiliateClicksTotal, setAffiliateClicksTotal] = useState<number>(() => {
    try {
      const raw = window.localStorage.getItem('webstepper_affiliate_clicks_v1');
      return raw ? Number(raw) || 0 : 0;
    } catch {
      return 0;
    }
  });

  const [liveReceiptPricing, setLiveReceiptPricing] =
    useState<ReceiptPricingSummary | null>(null);

  const reelVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setPresentTab('storefront');
    setReelError(false);
    setStorefrontBrand('all');
    setStorefrontSort('equipped');
    setLiveReceiptPricing(null);
    const idx = MODEL_TURNTABLE_ANGLES.indexOf(initialAngle);
    setAngleStep(idx >= 0 ? idx : 0);
    setModalPoseId(activePoseId);
  }, [isOpen, initialAngle, activePoseId]);

  const activeAngle: ModelAngle =
    MODEL_TURNTABLE_ANGLES[angleStep % MODEL_TURNTABLE_ANGLES.length];

  useEffect(() => {
    if (reelVideoRef.current) {
      reelVideoRef.current.muted = muted;
    }
  }, [muted, presentTab]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const storefrontLines = useMemo<StorefrontLine[]>(() => {
    const counts = new Map<string, StorefrontLine>();
    for (const eq of equippedItems) {
      const meta = getItemById(eq.itemId);
      if (!meta) continue;
      const existing = counts.get(meta.id);
      if (existing) {
        existing.qty += 1;
      } else {
        counts.set(meta.id, { item: meta, qty: 1 });
      }
    }
    return Array.from(counts.values());
  }, [equippedItems]);

  const featuredCatalogLines = useMemo<StorefrontLine[]>(() => {
    const featuredIds = [
      'croc-blazer',
      'tan-silk-shirt',
      'croc-trousers',
      'croc-loafers',
      'mrbiggs-bust-chain',
      'wayfarer-shades',
    ];
    return featuredIds
      .map((id) => getItemById(id))
      .filter((x): x is WardrobeItem => Boolean(x))
      .map((item) => ({ item, qty: 1 }));
  }, []);

  const rawDisplayedLines =
    storefrontLines.length > 0 ? storefrontLines : featuredCatalogLines;

  const storefrontBrands = useMemo(() => {
    const brands = new Set(
      rawDisplayedLines.map((l) => getItemPartnerListing(l.item).brand)
    );
    return Array.from(brands).sort((a, b) => a.localeCompare(b));
  }, [rawDisplayedLines]);

  const uniqueBrandCount = storefrontBrands.length;

  const effectiveStorefrontBrand =
    storefrontBrand !== 'all' && !storefrontBrands.includes(storefrontBrand)
      ? 'all'
      : storefrontBrand;

  const displayedLines = useMemo(() => {
    const list =
      effectiveStorefrontBrand === 'all'
        ? [...rawDisplayedLines]
        : rawDisplayedLines.filter(
            (l) => getItemPartnerListing(l.item).brand === effectiveStorefrontBrand
          );
    if (storefrontSort === 'price-asc') {
      list.sort((a, b) => a.item.price - b.item.price);
    } else if (storefrontSort === 'price-desc') {
      list.sort((a, b) => b.item.price - a.item.price);
    } else if (storefrontSort === 'drip') {
      list.sort(
        (a, b) =>
          getItemDripAura(b.item).dripScore - getItemDripAura(a.item).dripScore
      );
    } else if (storefrontSort === 'aura') {
      list.sort(
        (a, b) =>
          getItemDripAura(b.item).auraScore - getItemDripAura(a.item).auraScore
      );
    }
    return list;
  }, [rawDisplayedLines, effectiveStorefrontBrand, storefrontSort]);

  const handleAffiliateClickOut = (itemId: string) => {
    soundEngine.playBuyClick();
    haptics.triggerBuy();
    setClickedOutIds((prev) => ({ ...prev, [itemId]: true }));
    setAffiliateClicksTotal((prev) => {
      const next = prev + 1;
      try {
        window.localStorage.setItem(
          'webstepper_affiliate_clicks_v1',
          String(next)
        );
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  };

  const handleModalPoseSelect = (poseId: ModelPoseId) => {
    soundEngine.playPoseStrike();
    haptics.triggerPose();
    setModalPoseId(poseId);
    if (onSelectPose) onSelectPose(poseId);
  };

  const handleRotateAngle = () => {
    soundEngine.playTurntableClick();
    haptics.triggerTap();
    if (modalPoseId !== 'default') {
      setModalPoseId('default');
      if (onSelectPose) onSelectPose('default');
    }
    setAngleStep((s) => (s + 1) % MODEL_TURNTABLE_ANGLES.length);
  };

  if (!isOpen) return null;

  const editionTitle =
    equippedItems.length === 0
      ? 'Signature Archive Look'
      : totalPrice >= 25000
      ? 'Platinum Reserve Edition'
      : 'Editorial Issue Look';

  const activePose = getPoseById(modalPoseId);

  const behindItems = equippedItems
    .filter((eq) => getItemById(eq.itemId)?.zLayer === 'behind')
    .sort((a, b) => a.zIndex - b.zIndex);
  const frontItems = equippedItems
    .filter((eq) => getItemById(eq.itemId)?.zLayer !== 'behind')
    .sort((a, b) => a.zIndex - b.zIndex);

  const issueNumber = String(Math.max(1, equippedItems.length || 7)).padStart(2, '0');
  const displayedLinesCents = displayedLines.reduce(
    (sum, l) => sum + Math.round(l.item.price * 100) * Math.max(1, l.qty),
    0
  );
  const rawDisplayedCents = rawDisplayedLines.reduce(
    (sum, l) => sum + Math.round(l.item.price * 100) * Math.max(1, l.qty),
    0
  );
  const rawDisplayedQty = rawDisplayedLines.reduce(
    (sum, l) => sum + Math.max(1, l.qty),
    0
  );
  const addonsCents =
    storefrontLines.length > 0 && effectiveStorefrontBrand === 'all'
      ? Math.round(colorway.price * 100) + Math.round(backdrop.price * 100)
      : 0;
  const fullOrderAddonsCents =
    storefrontLines.length > 0
      ? Math.round(colorway.price * 100) + Math.round(backdrop.price * 100)
      : 0;
  const addonsTotal = addonsCents / 100;
  const defaultOrderPricing = computeReceiptPricing({
    subtotalCents: rawDisplayedCents + fullOrderAddonsCents,
    itemCount: rawDisplayedQty + (fullOrderAddonsCents > 0 ? 1 : 0),
  });
  const activeReceiptPricing = liveReceiptPricing ?? defaultOrderPricing;
  const brandFilteredSubtotal = (displayedLinesCents + addonsCents) / 100;
  const isShowingBrandFilter =
    presentTab === 'storefront' && effectiveStorefrontBrand !== 'all';
  const topHeaderTotal = isShowingBrandFilter
    ? brandFilteredSubtotal
    : activeReceiptPricing.totalCharged;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      role="dialog"
      aria-modal="true"
      aria-label="TheWclubbiggs Magazine Catalogue Storefront"
      className="fixed inset-0 z-[110] bg-[#F8F7F4] text-[#111111] flex flex-col overflow-hidden"
    >
      {/* Editorial Top Bar: Minimalist Magazine Folio Navigation */}
      <header className="shrink-0 bg-[#F8F7F4] border-b border-[#111111]/15 safe-area-pt">
        <div className="max-w-[1260px] mx-auto px-4 sm:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onToggleMute}
              className="w-9 h-9 border border-[#111111]/20 hover:border-[#111111] bg-white text-[#111111] inline-flex items-center justify-center transition-colors cursor-pointer"
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            >
              {muted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <span className="hidden md:inline font-display font-extrabold text-sm tracking-[0.18em] uppercase whitespace-nowrap">
              TheWclubbiggs
            </span>
          </div>

          <nav
            aria-label="Catalogue views"
            className="flex items-center gap-4 sm:gap-7 overflow-x-auto no-scrollbar h-full"
          >
            {(
              [
                { id: 'storefront' as const, icon: Store, shortLabel: 'Shop', fullLabel: 'Catalogue' },
                { id: 'invoice' as const, icon: Receipt, shortLabel: 'Receipt', fullLabel: 'Order Slip' },
                { id: 'turntable' as const, icon: RotateCw, shortLabel: '360°', fullLabel: '360° Plate' },
                { id: 'reel' as const, icon: Film, shortLabel: 'Reel', fullLabel: 'Runway Reel' },
              ]
            ).map((tab) => {
              const active = presentTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playCategorySwitch();
                    haptics.triggerTap();
                    setPresentTab(tab.id);
                  }}
                  className={`relative h-full inline-flex items-center text-xs sm:text-[13px] tracking-[0.06em] uppercase whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'font-bold text-[#111111]'
                      : 'font-medium text-[#6B665E] hover:text-[#111111]'
                  }`}
                >
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  <span className="hidden sm:inline">{tab.fullLabel}</span>
                  {active && (
                    <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#111111]" />
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => {
              haptics.triggerTap();
              onClose();
            }}
            className="w-9 h-9 border border-[#111111]/20 hover:border-[#111111] bg-white text-[#111111] inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            aria-label="Close magazine catalogue"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Scrollable Magazine Broadsheet Spread */}
      <div className="flex-1 min-h-0 overflow-y-auto sims4-scroll safe-area-pb">
        <div className="max-w-[1260px] mx-auto px-4 sm:px-8 py-5 sm:py-8">
          {/* Oversized Swiss Editorial Masthead Banner */}
          <div className="border-b border-[#111111] pb-4 sm:pb-5 mb-6 sm:mb-8">
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
              <div className="min-w-0">
                <div className="text-[11px] font-mono tabular-nums tracking-[0.14em] uppercase text-[#666159]">
                  Issue No. {issueNumber} · Phygital Lookbook Catalogue · Nashville
                </div>
                <h1 className="font-display font-extrabold text-[clamp(2rem,5vw,3.6rem)] leading-[0.95] tracking-[-0.03em] text-[#111111] mt-1.5 uppercase">
                  TheWclubbiggs<sup className="text-[0.38em] align-super font-semibold ml-0.5">®</sup>
                </h1>
              </div>

              <div className="flex items-end gap-6 sm:gap-8 text-left sm:text-right shrink-0">
                <div className="hidden sm:block">
                  <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#666159]">
                    Colorway
                  </div>
                  <div className="text-xs font-semibold text-[#111111] mt-0.5">
                    {colorway.name}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#666159]">
                    {isShowingBrandFilter
                      ? `${effectiveStorefrontBrand} Subtotal`
                      : presentTab === 'invoice'
                      ? 'Total Charged · Matches Receipt'
                      : 'Exact Issue Total · Incl. TN Tax & Logistics'}
                  </div>
                  <div className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-[#111111] leading-none mt-1">
                    {formatUsd(topHeaderTotal)}
                  </div>
                  {!isShowingBrandFilter && (
                    <div className="text-[10px] font-mono text-[#666159] mt-1 tabular-nums">
                      Subtotal {formatUsd(activeReceiptPricing.subtotal)}
                      {addonsTotal > 0 ? ` (incl. +${formatUsd(addonsTotal)} finish/set)` : ''}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Asymmetric 2-Column Editorial Spread */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* LEFT PLATE COLUMN (Full Editorial Lookbook Plate on Desktop, or active in 360° / Reel tabs) */}
            <aside
              className={`lg:col-span-5 flex-col gap-4 ${
                presentTab === 'storefront' || presentTab === 'invoice'
                  ? 'hidden lg:flex'
                  : 'flex'
              }`}
            >
              {/* Full-Bleed Studio Gallery Plate */}
              <div className="relative bg-[#F1EFEA] border border-[#111111]/12 aspect-[3/4] max-h-[60vh] w-full flex flex-col justify-between overflow-hidden select-none">
                <div className="flex items-center justify-between px-4 pt-3.5 text-[10px] font-mono uppercase tracking-[0.14em] text-[#666159] z-20">
                  <span>Plate 01 · {activePose.name}</span>
                  <span className="tabular-nums">
                    {equippedItems.length}{' '}
                    {equippedItems.length === 1 ? 'Piece' : 'Pieces'}
                  </span>
                </div>

                {presentTab !== 'reel' ? (
                  <div className="relative flex-1 min-h-0 w-full flex items-end justify-center px-3 pb-3">
                    {behindItems.length > 0 && (
                      <div className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 aspect-[3/5] z-[5]">
                        <Stage3DItemsOverlay
                          items={behindItems}
                          heroAngleDeg={angleStep * 60}
                          layer="behind"
                        />
                      </div>
                    )}

                    {viewMode === 'profile2d' ? (
                      <TransparentImageCanvas
                        src={MEDIA_ASSETS.profileImage}
                        alt="Mrbiggs717o styled editorial look"
                        cssFilter={colorway.cssFilter}
                        className="relative z-10 h-full w-full"
                      />
                    ) : (
                      <VirtualTryOnHeroCanvas
                        equippedItems={equippedItems}
                        colorwayId={colorway.id}
                        digitalTwin={digitalTwin}
                        angle={activeAngle}
                        poseId={modalPoseId}
                        alt={
                          digitalTwin
                            ? `${digitalTwin.name} editorial look`
                            : 'Mrbiggs717o editorial look'
                        }
                        showFitSweep={false}
                        className="relative z-10 h-full w-full"
                      />
                    )}

                    {frontItems.some((eq) => !isFlatLayPiece(eq.itemId)) && (
                      <div className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 aspect-[3/5] z-[24]">
                        <Stage3DItemsOverlay
                          items={frontItems}
                          heroAngleDeg={angleStep * 60}
                          layer="front"
                        />
                      </div>
                    )}
                  </div>
                ) : !reelError ? (
                  <div className="flex-1 min-h-0 p-3">
                    <video
                      ref={reelVideoRef}
                      src={MEDIA_ASSETS.revealVideo}
                      autoPlay
                      loop
                      playsInline
                      preload="metadata"
                      muted={muted}
                      controls
                      onError={() => setReelError(true)}
                      style={{ filter: colorway.cssFilter }}
                      className="w-full h-full object-contain bg-white"
                    />
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-2">
                    <p className="text-sm font-semibold text-[#111111]">
                      Runway clip unavailable in this browser
                    </p>
                    <p className="text-xs text-[#666159]">
                      Switch to 360° Plate to inspect all model angles.
                    </p>
                  </div>
                )}

                {presentTab !== 'reel' && (
                  <div className="flex items-center justify-between px-4 py-2.5 border-t border-[#111111]/10 bg-[#F8F7F4]/90 text-[11px] z-20">
                    <span className="font-medium text-[#3D3A35] truncate">
                      Fig. 01 — {editionTitle}
                    </span>
                    <button
                      type="button"
                      onClick={handleRotateAngle}
                      className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.1em] font-bold text-[#111111] hover:opacity-70 whitespace-nowrap cursor-pointer"
                    >
                      <RotateCw className="w-3 h-3" />
                      <span>Rotate 360°</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Editorial Pose Selector Strip */}
              {presentTab !== 'reel' && (
                <div className="space-y-2">
                  <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#666159]">
                    Pose Study
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {MODEL_POSES.slice(0, 6).map((pose) => {
                      const selected = pose.id === modalPoseId;
                      return (
                        <button
                          key={pose.id}
                          type="button"
                          onClick={() => handleModalPoseSelect(pose.id)}
                          className={`px-2.5 py-1.5 text-[11px] font-semibold tracking-[0.02em] border transition-colors whitespace-nowrap cursor-pointer ${
                            selected
                              ? 'bg-[#111111] border-[#111111] text-white'
                              : 'bg-white border-[#111111]/18 text-[#3D3A35] hover:border-[#111111]'
                          }`}
                        >
                          {pose.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Editorial Plate Specification Table */}
              <div className="border-t border-[#111111]/15 pt-3.5 grid grid-cols-3 gap-3 text-left">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#666159]">
                    Drip Index
                  </div>
                  <div className="font-mono tabular-nums text-sm font-bold text-[#111111] mt-0.5">
                    {dripStats.score >= 95 ? 'MAX' : `${dripStats.score}/100`}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#666159]">
                    Aura Rating
                  </div>
                  <div className="font-mono tabular-nums text-sm font-bold text-[#111111] mt-0.5">
                    {dripStats.aura >= 95 ? 'MAX' : `${dripStats.aura}/100`}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#666159]">
                    Tier
                  </div>
                  <div className="text-xs font-semibold text-[#111111] mt-0.5 truncate">
                    {dripStats.tierLabel}
                  </div>
                </div>
              </div>

              {/* Quiet Editorial Plate Actions */}
              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 h-10 px-4 border border-[#111111]/25 hover:border-[#111111] bg-white text-[#111111] inline-flex items-center justify-center gap-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Keep Styling</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenSocialShare}
                  className="flex-1 h-10 px-4 border border-[#111111] bg-[#111111] hover:bg-[#2A2825] text-white inline-flex items-center justify-center gap-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share Issue</span>
                </button>
              </div>
            </aside>

            {/* RIGHT EDITORIAL CATALOGUE SPREAD (or Order Slip Printer) */}
            <div
              className={`lg:col-span-7 flex-col ${
                presentTab === 'storefront' || presentTab === 'invoice'
                  ? 'flex'
                  : 'hidden lg:flex'
              }`}
            >
              {presentTab === 'invoice' ? (
                <div className="flex flex-col items-center">
                  <OutfitReceiptPrinter
                    colorway={colorway}
                    backdrop={backdrop}
                    equippedItems={equippedItems}
                    catalogLines={rawDisplayedLines}
                    onPricingChange={setLiveReceiptPricing}
                    onOrderPlaced={onOrderPlaced}
                    onViewOnRack={onViewOnRack}
                    onCancel={() => setPresentTab('storefront')}
                  />
                </div>
              ) : (
                <section aria-label="Editorial magazine shopping catalogue" className="space-y-6">
                  {/* Mobile-Only Editorial Inset Plate (Sharp Gallery Frame, Zero Cramped Pills) */}
                  <div className="lg:hidden grid grid-cols-[104px_1fr] gap-4 pb-5 border-b border-[#111111]/15 items-stretch">
                    <button
                      type="button"
                      onClick={() => setPresentTab('turntable')}
                      aria-label="Inspect full 360 degree styled plate"
                      className="relative bg-[#F1EFEA] border border-[#111111]/15 aspect-[3/4] w-full flex items-end justify-center p-1.5 overflow-hidden cursor-pointer"
                    >
                      <VirtualTryOnHeroCanvas
                        equippedItems={equippedItems}
                        colorwayId={colorway.id}
                        digitalTwin={digitalTwin}
                        angle={activeAngle}
                        poseId={modalPoseId}
                        alt="Styled magazine look plate"
                        className="h-full w-full"
                      />
                    </button>

                    <div className="min-w-0 flex flex-col justify-between py-0.5">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#666159]">
                            Fig. 01 · {activePose.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => setPresentTab('turntable')}
                            className="text-[11px] font-semibold text-[#111111] underline underline-offset-4 whitespace-nowrap cursor-pointer"
                          >
                            360° Plate
                          </button>
                        </div>
                        <div className="text-sm font-bold text-[#111111] mt-1 leading-snug">
                          {editionTitle}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-[#666159] mt-0.5">
                          Drip {dripStats.score >= 95 ? 'MAX' : dripStats.score} · Aura{' '}
                          {dripStats.aura >= 95 ? 'MAX' : dripStats.aura}
                        </div>
                      </div>

                      <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                        {MODEL_POSES.slice(0, 5).map((pose) => {
                          const selected = pose.id === modalPoseId;
                          return (
                            <button
                              key={pose.id}
                              type="button"
                              onClick={() => handleModalPoseSelect(pose.id)}
                              className={`px-2.5 py-1 text-[10.5px] font-semibold border whitespace-nowrap cursor-pointer transition-colors ${
                                selected
                                  ? 'bg-[#111111] border-[#111111] text-white'
                                  : 'bg-white border-[#111111]/20 text-[#3D3A35]'
                              }`}
                            >
                              {pose.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Magazine Spread Header & Editorial Filter Controls */}
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#666159]">
                          {storefrontLines.length > 0
                            ? `${displayedLines.length} Featured ${
                                displayedLines.length === 1 ? 'Piece' : 'Pieces'
                              } · ${uniqueBrandCount} ${
                                uniqueBrandCount === 1 ? 'House' : 'Houses'
                              }`
                            : 'Editorial Archive Selection'}
                        </div>
                        <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-[-0.02em] text-[#111111] mt-1 [text-wrap:balance]">
                          {storefrontLines.length > 0
                            ? 'Shop the Styled Issue'
                            : 'Order From the Archive'}
                        </h2>
                      </div>

                      {affiliateClicksTotal > 0 && (
                        <div className="text-[11px] font-mono tabular-nums text-[#4B463F]">
                          {affiliateClicksTotal} house{' '}
                          {affiliateClicksTotal === 1 ? 'order link' : 'order links'} opened
                        </div>
                      )}
                    </div>

                    {/* Crisp Hairline Utility Strip (Clean Metadata + Filter & Sort) */}
                    <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 border-y border-[#111111]/15">
                      <div className="text-xs text-[#57524A]">
                        Select size and order directly off the page.
                      </div>

                      <div className="flex items-center gap-2">
                        {storefrontBrands.length > 1 && (
                          <select
                            value={effectiveStorefrontBrand}
                            onChange={(e) => setStorefrontBrand(e.target.value)}
                            aria-label="Filter catalogue by brand house"
                            className="h-8 px-2.5 bg-white border border-[#111111]/20 text-xs font-medium text-[#111111] max-w-[140px] focus:outline-none focus:border-[#111111]"
                          >
                            <option value="all">All Houses</option>
                            {storefrontBrands.map((b) => (
                              <option key={b} value={b}>
                                {b}
                              </option>
                            ))}
                          </select>
                        )}

                        <select
                          value={storefrontSort}
                          onChange={(e) =>
                            setStorefrontSort(
                              e.target.value as
                                | 'equipped'
                                | 'drip'
                                | 'aura'
                                | 'price-asc'
                                | 'price-desc'
                            )
                          }
                          aria-label="Sort catalogue pieces"
                          className="h-8 px-2.5 bg-white border border-[#111111]/20 text-xs font-medium text-[#111111] focus:outline-none focus:border-[#111111]"
                        >
                          <option value="equipped">Order: Editorial</option>
                          <option value="drip">Sort: Top Drip</option>
                          <option value="aura">Sort: Top Aura</option>
                          <option value="price-asc">Price: Low to High</option>
                          <option value="price-desc">Price: High to Low</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Numbered Magazine Catalogue Lots (Clean Hairline Separators, Zero Box-In-Box Clutter) */}
                  <div className="divide-y divide-[#111111]/15 border-b border-[#111111]/15">
                    {displayedLines.map(({ item, qty }, index) => {
                      const listing = getItemPartnerListing(item);
                      const { dripScore, auraScore } = getItemDripAura(item);
                      const chosenSize =
                        selectedSizes[item.id] ?? listing.sizes[0] ?? 'OS';
                      const wasClicked = Boolean(clickedOutIds[item.id]);
                      const isDirectHouse =
                        listing.fulfillmentType === 'phygital-direct';
                      const lotNumber = String(index + 1).padStart(2, '0');

                      return (
                        <article
                          key={item.id}
                          className="py-5 first:pt-1 flex items-start gap-4 sm:gap-5 group"
                        >
                          {/* Editorial Specimen Plate */}
                          <div className="relative w-22 h-26 sm:w-28 sm:h-32 bg-[#F1EFEA] border border-[#111111]/10 p-3 flex items-center justify-center shrink-0">
                            <span className="absolute top-1.5 left-2 font-mono text-[10px] font-bold tracking-[0.08em] text-[#666159] tabular-nums">
                              {lotNumber}
                            </span>
                            <ItemArtwork
                              itemId={item.id}
                              className="max-w-full max-h-full object-contain transition-transform duration-200 group-hover:scale-105"
                            />
                          </div>

                          {/* Editorial Specimen Spec & Direct Purchase Module */}
                          <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                            <div>
                              <div className="flex items-baseline justify-between gap-3">
                                <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#666159] truncate">
                                  {listing.brand}
                                  <span aria-hidden="true" className="mx-1.5">
                                    ·
                                  </span>
                                  <span>{listing.retailer}</span>
                                </div>
                                <span className="font-mono tabular-nums text-base sm:text-lg font-bold text-[#111111] shrink-0">
                                  ${(item.price * qty).toLocaleString()}
                                </span>
                              </div>

                              <h3 className="font-display font-bold text-base sm:text-lg text-[#111111] leading-snug mt-0.5">
                                {item.name}
                                {qty > 1 ? ` ×${qty}` : ''}
                              </h3>

                              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-[#57524A]">
                                <span className="font-mono tabular-nums">
                                  Drip {dripScore}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  Aura {auraScore}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{listing.stockLabel}</span>
                              </div>
                            </div>

                            {/* Size Selection + Crisp Magazine Purchase Action */}
                            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                              <div
                                className="flex flex-wrap items-center gap-1.5"
                                role="group"
                                aria-label={`Select size for ${item.name}`}
                              >
                                <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#666159] mr-1">
                                  Size
                                </span>
                                {listing.sizes.map((sz) => (
                                  <button
                                    key={sz}
                                    type="button"
                                    onClick={() => {
                                      soundEngine.playTick();
                                      haptics.triggerTap();
                                      setSelectedSizes((prev) => ({
                                        ...prev,
                                        [item.id]: sz,
                                      }));
                                    }}
                                    className={`min-w-[32px] h-8 px-2 border text-[11px] font-mono tabular-nums font-semibold transition-colors cursor-pointer ${
                                      chosenSize === sz
                                        ? 'bg-[#111111] border-[#111111] text-white'
                                        : 'bg-white border-[#111111]/20 text-[#2E2B27] hover:border-[#111111]'
                                    }`}
                                  >
                                    {sz}
                                  </button>
                                ))}
                              </div>

                              {isDirectHouse ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundEngine.playBuyClick();
                                    haptics.triggerBuy();
                                    setPresentTab('invoice');
                                  }}
                                  className="h-9 px-4 bg-[#111111] hover:bg-[#2A2825] text-white text-xs font-semibold tracking-[0.03em] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                                >
                                  <ShoppingBag className="w-3.5 h-3.5" />
                                  <span>Order Direct</span>
                                </button>
                              ) : (
                                <a
                                  href={listing.affiliateUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() => handleAffiliateClickOut(item.id)}
                                  className={`h-9 px-4 text-xs font-semibold tracking-[0.03em] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors border ${
                                    wasClicked
                                      ? 'bg-white text-[#111111] border-[#111111]'
                                      : 'bg-[#111111] hover:bg-[#2A2825] text-white border-[#111111]'
                                  }`}
                                >
                                  {wasClicked ? (
                                    <>
                                      <Check className="w-3.5 h-3.5" />
                                      <span>Opened {listing.retailer}</span>
                                    </>
                                  ) : (
                                    <>
                                      <span>Purchase IRL</span>
                                      <ArrowUpRight className="w-3.5 h-3.5" />
                                    </>
                                  )}
                                </a>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  {/* Magazine Tear-Out Mail-Order Slip Footer */}
                  <div className="border border-dashed border-[#111111]/40 bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#666159]">
                        Tear-Out Mail Order Slip · Issue {issueNumber}
                      </div>
                      <p className="text-xs sm:text-[13px] text-[#2F2C28] leading-relaxed max-w-md">
                        Partner orders credit{' '}
                        <span className="font-semibold text-[#111111]">
                          TheWclubbiggs
                        </span>{' '}
                        automatically, or tear out and print an archival IRL Order Slip for the 3D Rack.
                      </p>
                      {totalPrice > 0 && (
                        <p className="text-[11px] font-mono text-[#4B463F] tabular-nums pt-0.5">
                          <span className="font-bold text-[#111111]">
                            ${totalPrice.toLocaleString()}
                          </span>{' '}
                          in merch support equals{' '}
                          <span className="font-bold text-[#111111]">
                            ~{Math.round(totalPrice / 0.004).toLocaleString()} paid streams
                          </span>
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playBuyClick();
                        haptics.triggerBuy();
                        setPresentTab('invoice');
                      }}
                      className="h-11 px-5 bg-[#111111] hover:bg-[#2A2825] text-white text-xs font-semibold tracking-[0.06em] uppercase inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      <Receipt className="w-4 h-4" />
                      <span>Print Order Slip</span>
                    </button>
                  </div>

                  {/* Mobile Editorial Footer Actions */}
                  <div className="lg:hidden flex items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={onClose}
                      className="flex-1 h-10 px-4 border border-[#111111]/25 bg-white text-[#111111] inline-flex items-center justify-center gap-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Keep Styling</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenSocialShare}
                      className="flex-1 h-10 px-4 border border-[#111111] bg-white text-[#111111] inline-flex items-center justify-center gap-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Share Issue</span>
                    </button>
                  </div>
                </section>
              )}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
