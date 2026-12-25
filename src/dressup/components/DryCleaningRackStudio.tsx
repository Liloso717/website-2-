import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Pause,
  Play,
  RefreshCw,
  Shirt,
  ShoppingBag,
  Tag,
  Truck,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  getLogisticsStageMeta,
  LOGISTICS_PIPELINE,
  LogisticsStage,
  RackOrderCard,
  sortOrdersByLogisticsStage,
} from '../data/rackOrders';
import { DryCleaningRack3D, RackZoomFocus } from './DryCleaningRack3D';
import { CrayonTileButton } from './CrayonTileButton';
import { OrderTrackingDrawer } from './OrderTrackingDrawer';
import { StudioTooltip } from './StudioTooltip';
import { PrintfulMerchShelf } from './PrintfulMerchShelf';

interface DryCleaningRackStudioProps {
  orders: RackOrderCard[];
  activeOrderId: string;
  onSelectOrder: (orderId: string) => void;
  onUpdateOrderStage: (orderId: string, nextStage: LogisticsStage) => void;
  onLoadOrderToDressUp: (order: RackOrderCard) => void;
  roarSignal: number;
  focusTargetId: string | null;
  onFocusSettled: () => void;
  onOpenBag?: () => void;
  onTickSound: () => void;
}

type StageFilter = 'all' | LogisticsStage;

export const DryCleaningRackStudio: React.FC<DryCleaningRackStudioProps> = ({
  orders,
  activeOrderId,
  onSelectOrder,
  onUpdateOrderStage,
  onLoadOrderToDressUp,
  roarSignal,
  focusTargetId,
  onFocusSettled,
  onOpenBag,
  onTickSound,
}) => {
  const [isSpinning, setIsSpinning] = useState(true);
  const [spinDirection, setSpinDirection] = useState<1 | -1>(1);
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomFocus, setZoomFocus] = useState<RackZoomFocus>('sleeve');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [localFocusId, setLocalFocusId] = useState<string | null>(null);
  const [stageFilter, setStageFilter] = useState<StageFilter>('all');
  const [trackingDrawerOpen, setTrackingDrawerOpen] = useState(false);
  const [shopRailCollapsed, setShopRailCollapsed] = useState(false);
  const [activeRackSection, setActiveRackSection] = useState<'shop' | 'orders'>('shop');

  const rackScrollRef = useRef<HTMLDivElement | null>(null);
  const shopSectionRef = useRef<HTMLDivElement | null>(null);
  const orderSectionRef = useRef<HTMLDivElement | null>(null);

  const jumpToShopRail = useCallback(() => {
    onTickSound();
    setShopRailCollapsed(false);
    setActiveRackSection('shop');
    window.requestAnimationFrame(() => {
      if (rackScrollRef.current && rackScrollRef.current.scrollTop > 0) {
        rackScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
      const rootScroller = rackScrollRef.current?.closest('.dressup-studio-root') as HTMLElement | null;
      if (rootScroller && rootScroller.scrollTop > 0) {
        rootScroller.scrollTo({ top: 0, behavior: 'smooth' });
      }
      shopSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, [onTickSound]);

  const jumpToOrderRack = useCallback(() => {
    onTickSound();
    setActiveRackSection('orders');
    orderSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [onTickSound]);

  // Track which rack is currently in view so the sticky jump bar reflects scroll position
  useEffect(() => {
    const orderEl = orderSectionRef.current;
    if (!orderEl || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (shopRailCollapsed) {
          setActiveRackSection('orders');
        } else if (entry.intersectionRatio >= 0.72) {
          setActiveRackSection('orders');
        } else {
          setActiveRackSection('shop');
        }
      },
      { threshold: [0.35, 0.72] }
    );
    observer.observe(orderEl);
    return () => observer.disconnect();
  }, [shopRailCollapsed]);

  // Always group & sort site orders strictly by the 3 logistics stages (1 -> 2 -> 3)
  const groupedSortedOrders = useMemo(
    () => sortOrdersByLogisticsStage(orders),
    [orders]
  );

  const stageCounts = useMemo(() => {
    const counts: Record<LogisticsStage, number> = {
      placed_processed: 0,
      shipped_transit: 0,
      delivery_delivered: 0,
    };
    for (const o of groupedSortedOrders) {
      counts[o.logisticsStage] = (counts[o.logisticsStage] ?? 0) + 1;
    }
    return counts;
  }, [groupedSortedOrders]);

  const visibleOrders = useMemo(() => {
    if (stageFilter === 'all') return groupedSortedOrders;
    return groupedSortedOrders.filter((o) => o.logisticsStage === stageFilter);
  }, [groupedSortedOrders, stageFilter]);

  const activeOrder = useMemo(() => {
    return (
      visibleOrders.find((o) => o.id === activeOrderId) ??
      visibleOrders[0] ??
      groupedSortedOrders[0]
    );
  }, [visibleOrders, activeOrderId, groupedSortedOrders]);

  // Keyboard navigation: Escape exits close-up, Left/Right steps smoothly between rack orders
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        trackingDrawerOpen ||
        document.querySelector('[data-dressup-submodal="true"]')
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'Escape' && isZoomed) {
        e.preventDefault();
        e.stopPropagation();
        setIsZoomed(false);
      } else if (e.key === 'ArrowLeft' && visibleOrders.length > 1 && activeOrder) {
        e.preventDefault();
        onTickSound();
        setIsSpinning(false);
        const idx = visibleOrders.findIndex((o) => o.id === activeOrder.id);
        const nextIdx = (idx - 1 + visibleOrders.length) % visibleOrders.length;
        onSelectOrder(visibleOrders[nextIdx].id);
        setLocalFocusId(visibleOrders[nextIdx].id);
      } else if (e.key === 'ArrowRight' && visibleOrders.length > 1 && activeOrder) {
        e.preventDefault();
        onTickSound();
        setIsSpinning(false);
        const idx = visibleOrders.findIndex((o) => o.id === activeOrder.id);
        const nextIdx = (idx + 1) % visibleOrders.length;
        onSelectOrder(visibleOrders[nextIdx].id);
        setLocalFocusId(visibleOrders[nextIdx].id);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [trackingDrawerOpen, isZoomed, visibleOrders, activeOrder, onSelectOrder, onTickSound]);

  // If a new site order arrives on the rack, ensure its stage is visible and pull back to watch it spin in
  useEffect(() => {
    if (roarSignal > 0) {
      setIsZoomed(false);
      setStageFilter((prev) =>
        prev === 'all' || prev === 'placed_processed' ? prev : 'all'
      );
    }
  }, [roarSignal]);

  const effectiveFocusId = focusTargetId ?? localFocusId;

  const handleSelectStageFilter = (next: StageFilter) => {
    onTickSound();
    setStageFilter(next);
    setIsZoomed(false);
    const nextList =
      next === 'all'
        ? groupedSortedOrders
        : groupedSortedOrders.filter((o) => o.logisticsStage === next);
    if (nextList.length > 0) {
      onSelectOrder(nextList[0].id);
      setLocalFocusId(nextList[0].id);
    }
  };

  const stepOrder = (delta: -1 | 1) => {
    if (visibleOrders.length === 0 || !activeOrder) return;
    onTickSound();
    setIsSpinning(false);
    const idx = visibleOrders.findIndex((o) => o.id === activeOrder.id);
    const nextIdx = (idx + delta + visibleOrders.length) % visibleOrders.length;
    const nextOrder = visibleOrders[nextIdx];
    onSelectOrder(nextOrder.id);
    setLocalFocusId(nextOrder.id);
  };

  const handleToggleZoom = () => {
    onTickSound();
    if (!isZoomed && activeOrder) {
      setIsSpinning(false);
      setLocalFocusId(activeOrder.id);
      setZoomFocus('sleeve');
      setIsZoomed(true);
    } else if (isZoomed && zoomFocus === 'sleeve') {
      setZoomFocus('tag');
    } else {
      setIsZoomed(false);
      setZoomFocus('sleeve');
    }
  };

  const activeStageMeta = activeOrder
    ? getLogisticsStageMeta(activeOrder.logisticsStage)
    : null;

  return (
    <div
      ref={rackScrollRef}
      className="relative flex-1 min-h-0 w-full flex flex-col overflow-visible md:overflow-y-auto md:overscroll-y-contain scroll-smooth"
    >
      {/* Slim Sticky Rack Navigator: effortless 1-tap jump between Shop Rail & Order Rack */}
      <div className="sticky top-0 z-30 shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 py-1.5 bg-[#FAF7F0]/95 border-b border-[#1B1815]/12">
        <div
          role="tablist"
          aria-label="Rack sections"
          className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#EFE9DA] border border-[#1B1815]/12"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!shopRailCollapsed && activeRackSection === 'shop'}
            onClick={jumpToShopRail}
            className={`h-7 px-2.5 rounded-md inline-flex items-center gap-1.5 text-[12px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
              !shopRailCollapsed && activeRackSection === 'shop'
                ? 'bg-[#1B1815] text-white shadow-xs'
                : 'text-[#1B1815]/75 hover:text-[#1B1815] hover:bg-white/70'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Shop Rail</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={shopRailCollapsed || activeRackSection === 'orders'}
            onClick={jumpToOrderRack}
            className={`h-7 px-2.5 rounded-md inline-flex items-center gap-1.5 text-[12px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
              shopRailCollapsed || activeRackSection === 'orders'
                ? 'bg-[#1B1815] text-white shadow-xs'
                : 'text-[#1B1815]/75 hover:text-[#1B1815] hover:bg-white/70'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>Order Rack</span>
            <span className="font-mono-tabular opacity-80">({visibleOrders.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {!shopRailCollapsed && activeRackSection === 'orders' && (
            <button
              type="button"
              onClick={jumpToShopRail}
              aria-label="Scroll back up to Shop Rail"
              className="h-7 px-2.5 rounded-md bg-white hover:bg-[#F4EEE0] border border-[#1B1815]/15 text-[#1B1815] inline-flex items-center gap-1 text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowUp className="w-3 h-3" />
              <span>Top</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onTickSound();
              setShopRailCollapsed((prev) => !prev);
            }}
            aria-expanded={!shopRailCollapsed}
            className="h-7 px-2.5 rounded-md bg-white hover:bg-[#F4EEE0] border border-[#1B1815]/15 text-[#1B1815] inline-flex items-center gap-1 text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap"
          >
            {shopRailCollapsed ? (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Show Shop Rail</span>
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Hide Shop Rail</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Official Printful merch shop rail, above the 3D order rack */}
      {!shopRailCollapsed && (
        <div ref={shopSectionRef} className="scroll-mt-11 shrink-0">
          <PrintfulMerchShelf onTickSound={onTickSound} onOpenBag={onOpenBag} />
        </div>
      )}

      {/* Rotating 3D Site Order Logistics Rack */}
      <div
        ref={orderSectionRef}
        className={`relative w-full scroll-mt-11 ${
          shopRailCollapsed
            ? 'flex-1 min-h-[440px]'
            : 'shrink-0 h-[clamp(440px,70dvh,640px)]'
        }`}
      >
        <DryCleaningRack3D
          orders={visibleOrders}
          activeOrderId={activeOrder?.id ?? ''}
          onSelectOrder={onSelectOrder}
          isSpinning={isSpinning}
          spinDirection={spinDirection}
          isZoomed={isZoomed}
          onZoomChange={(zoomed) => {
            onTickSound();
            if (zoomed) setIsSpinning(false);
            setIsZoomed(zoomed);
          }}
          zoomFocus={zoomFocus}
          onZoomFocusChange={setZoomFocus}
          roarSignal={roarSignal}
          focusTargetId={effectiveFocusId}
          onFocusSettled={() => {
            setLocalFocusId(null);
            onFocusSettled();
          }}
        />

        {/* Quiet Top-Left 3-Stage Grouped Site Orders Readout (clean unboxed metadata) */}
        <div className="pointer-events-none absolute top-2 left-3 sm:left-6 z-10 flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-[#0D2F8A]">
          <span className="font-bold text-[#061D5C]">
            {visibleOrders.length} orders
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {stageFilter === 'all'
              ? 'Sorted by 3 stages'
              : getLogisticsStageMeta(stageFilter).label}
          </span>
          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>
          <span className="hidden sm:inline text-[#1D4ED8]">
            {isZoomed
              ? 'Click sleeve or tag · Esc to zoom out'
              : 'Click any garment sleeve or tag to inspect'}
          </span>
        </div>

        {/* Collapsible Bottom Control Dock (Site-UI crisp white surface — zero backdrop-filter over WebGL) */}
        <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(940px,95vw)] flex flex-col items-center">
          {/* Collapse / Expand Handle */}
          <StudioTooltip
            label={dockCollapsed ? 'Show Order Controls' : 'Hide Order Controls'}
            hint="Clear the stage for an unobstructed 3D conveyor view"
            placement="top"
            className="pointer-events-auto mb-1.5"
          >
            <button
              type="button"
              onClick={() => {
                onTickSound();
                setDockCollapsed((prev) => !prev);
              }}
              className="inline-flex items-center gap-1 px-3 py-1 min-h-[30px] rounded-full bg-white border border-[#93C5FD] shadow-[0_4px_12px_rgba(13,47,138,0.16)] text-[13px] font-display font-extrabold text-[#07226B] cursor-pointer whitespace-nowrap"
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Show Order Controls</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Hide Controls</span>
                </>
              )}
            </button>
          </StudioTooltip>

          {!dockCollapsed && (
            <div className="pointer-events-auto w-full rounded-2xl bg-white border-2 border-[#0D2F8A] shadow-[0_12px_30px_rgba(13,47,138,0.18)] px-3 py-2.5 flex flex-col gap-2">
              {/* 3-Stage Group & Sort Bar */}
              <div
                role="tablist"
                aria-label="Filter orders by logistics stage"
                className="flex flex-wrap items-center gap-1.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={stageFilter === 'all'}
                  onClick={() => handleSelectStageFilter('all')}
                  className={`px-3 py-1 min-h-[32px] rounded-full text-[13px] font-bold font-mono-tabular whitespace-nowrap transition-all cursor-pointer border ${
                    stageFilter === 'all'
                      ? 'bg-[#0D2F8A] text-[#8CF7BE] border-[#0D2F8A]'
                      : 'bg-[#EFF6FF] text-[#0D2F8A] border-[#BFDBFE] hover:bg-[#DBEAFE]'
                  }`}
                >
                  All ({groupedSortedOrders.length})
                </button>
                {LOGISTICS_PIPELINE.map((stage) => {
                  const isActive = stageFilter === stage.id;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => handleSelectStageFilter(stage.id)}
                      className={`px-3 py-1 min-h-[32px] rounded-full text-[13px] font-bold font-mono-tabular whitespace-nowrap transition-all cursor-pointer border ${
                        isActive
                          ? 'bg-[#3BE48E] text-[#061D5C] border-[#0D2F8A] shadow-[0_2px_8px_rgba(13,47,138,0.16)]'
                          : 'bg-[#EFF6FF] text-[#0D2F8A] border-[#BFDBFE] hover:bg-[#DBEAFE]'
                      }`}
                    >
                      {stage.stepIndex + 1}. {stage.label} ({stageCounts[stage.id]})
                    </button>
                  );
                })}
              </div>

              {/* Front-Center Active Site Order Ticket Summary Card (Click to Open Live Tracking Drawer) */}
              {activeOrder && activeStageMeta && (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    onTickSound();
                    setTrackingDrawerOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onTickSound();
                      setTrackingDrawerOpen(true);
                    }
                  }}
                  title="Click to open live order tracking & stage progression"
                  className="flex flex-col gap-2 rounded-xl bg-gradient-to-b from-[#7CF5B5] via-[#4CE896] to-[#2EDB81] text-[#061D5C] border-2 border-[#0D2F8A] px-3 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] cursor-pointer hover:brightness-[1.03] transition-all"
                >
                  {/* Row 1: Key Order Info & Handwritten Royal Blue Stage Stamp */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                      <span className="font-mono-tabular text-xs font-extrabold text-[#0D2F8A] shrink-0">
                        № {activeOrder.ticketNo}
                      </span>
                      <span aria-hidden="true" className="text-[#1544B8]/60">
                        ·
                      </span>
                      <span className="font-display font-extrabold text-sm sm:text-base text-[#061D5C] truncate">
                        {activeOrder.title}
                      </span>
                      <span aria-hidden="true" className="text-[#1544B8]/60">
                        ·
                      </span>
                      <span className="text-xs font-bold text-[#0D2F8A] truncate">
                        {activeOrder.customerName}
                      </span>
                      <span
                        aria-hidden="true"
                        className="hidden sm:inline text-[#1544B8]/60"
                      >
                        ·
                      </span>
                      <span className="hidden sm:inline text-xs font-semibold text-[#133EA8] truncate">
                        {activeOrder.sizeSpec} ({Math.max(1, activeOrder.itemIds.length)} pcs)
                      </span>
                      <span
                        aria-hidden="true"
                        className="hidden lg:inline text-[#1544B8]/60"
                      >
                        ·
                      </span>
                      <span className="hidden lg:inline font-mono-tabular text-[13px] font-bold text-[#133EA8]">
                        {activeOrder.orderDate}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono-tabular text-xs sm:text-sm font-extrabold text-[#061D5C]">
                        ${activeOrder.price.toLocaleString()}
                      </span>
                      <span className="font-handwritten text-xl sm:text-2xl leading-none font-bold px-2 py-0.5 text-[#07226B] bg-white/35 border-2 border-[#0D2F8A] rounded-xs -rotate-2 select-none whitespace-nowrap">
                        {activeStageMeta.stampText}
                      </span>
                    </div>
                  </div>

                  {/* Row 2: 3-Stage Crisp Royal Blue Logistics Progress Tracker */}
                  <div className="grid grid-cols-3 gap-2 items-center pt-0.5">
                    {LOGISTICS_PIPELINE.map((stage) => {
                      const isReached = stage.stepIndex <= activeStageMeta.stepIndex;
                      const isCurrent = stage.stepIndex === activeStageMeta.stepIndex;
                      return (
                        <div key={stage.id} className="flex flex-col gap-1 min-w-0">
                          <div
                            className={`h-1.5 rounded-full transition-colors ${
                              isReached ? 'bg-[#0D2F8A]' : 'bg-[#0D2F8A]/22'
                            }`}
                          />
                          <span
                            className={`font-mono-tabular text-[12px] uppercase tracking-wide truncate ${
                              isCurrent
                                ? 'font-extrabold text-[#061D5C]'
                                : isReached
                                ? 'font-bold text-[#0D2F8A]'
                                : 'font-semibold text-[#1D4ED8]/70'
                            }`}
                          >
                            {stage.stepIndex + 1}. {stage.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Row 3: Shipping Readout + Prominent Buyer Signature Box */}
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-[#E8FFF3]/90 rounded-lg px-2.5 py-1.5 border border-[#0D2F8A]/35 text-[13px] sm:text-[13px] text-[#061D5C]">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                      <Truck className="w-3.5 h-3.5 text-[#0D2F8A] shrink-0" />
                      <span className="font-bold text-[#061D5C]">
                        Ship to: {activeOrder.shippingDestination}
                      </span>
                      <span aria-hidden="true" className="text-[#1544B8]/60">
                        ·
                      </span>
                      <span className="font-semibold text-[#133EA8]">
                        {activeOrder.shippingCarrier}
                      </span>
                      <span
                        aria-hidden="true"
                        className="hidden lg:inline text-[#1544B8]/60"
                      >
                        ·
                      </span>
                      <span className="hidden lg:inline font-mono-tabular text-[13px] font-bold text-[#0D2F8A]">
                        {activeOrder.trackingCode}
                      </span>
                      <span aria-hidden="true" className="text-[#1544B8]/60">
                        ·
                      </span>
                      <span className="font-mono-tabular text-[13px] font-bold text-[#061D5C]">
                        {activeOrder.eta}
                      </span>
                    </div>

                    {/* Buyer Signature Readout (Drawn Checkout Signature or Cursive Ink) */}
                    <div className="flex items-center gap-2 shrink-0 pl-2 sm:border-l border-[#0D2F8A]/30">
                      <span className="font-mono-tabular text-[12px] uppercase tracking-wider font-extrabold text-[#0E38A3]">
                        Signed X
                      </span>
                      <div className="min-w-[104px] px-1.5 border-b-[1.5px] border-[#07226B] flex items-center justify-center">
                        {activeOrder.signatureDataUrl ? (
                          <img
                            src={activeOrder.signatureDataUrl}
                            alt={`Signature of ${activeOrder.customerName}`}
                            className="h-7 max-w-[140px] object-contain"
                          />
                        ) : (
                          <span className="font-handwritten text-xl sm:text-2xl leading-none font-bold text-[#051A52] -rotate-2 select-none whitespace-nowrap pb-0.5">
                            {activeOrder.signatureText || activeOrder.customerName}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Conveyor Rotation, Ticket Zoom & Fit Check Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* Left Cluster: Conveyor Rotation & Step Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  <StudioTooltip
                    label="Previous Order"
                    hint="Glide conveyor one hanger back"
                    shortcut="←"
                    placement="top"
                  >
                    <CrayonTileButton
                      tileColor="yellow"
                      wobbleIndex={0}
                      compact
                      onClick={() => stepOrder(-1)}
                      aria-label="Previous site order"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Prev</span>
                    </CrayonTileButton>
                  </StudioTooltip>

                  <StudioTooltip
                    label={
                      isSpinning && !isZoomed
                        ? 'Pause Conveyor'
                        : 'Resume Auto-Spin'
                    }
                    hint="Or drag the 3D rack directly at any time"
                    placement="top"
                  >
                    <CrayonTileButton
                      tileColor={isSpinning && !isZoomed ? 'coral' : 'mint'}
                      wobbleIndex={1}
                      compact
                      onClick={() => {
                        onTickSound();
                        setLocalFocusId(null);
                        if (isZoomed) {
                          setIsZoomed(false);
                          setIsSpinning(true);
                        } else {
                          setIsSpinning((prev) => !prev);
                        }
                      }}
                      aria-label={
                        isSpinning && !isZoomed ? 'Pause conveyor' : 'Spin conveyor'
                      }
                    >
                      {isSpinning && !isZoomed ? (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          <span>Spin</span>
                        </>
                      )}
                    </CrayonTileButton>
                  </StudioTooltip>

                  <StudioTooltip
                    label="Next Order"
                    hint="Glide conveyor one hanger forward"
                    shortcut="→"
                    placement="top"
                  >
                    <CrayonTileButton
                      tileColor="yellow"
                      wobbleIndex={2}
                      compact
                      onClick={() => stepOrder(1)}
                      aria-label="Next site order"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-4 h-4" />
                    </CrayonTileButton>
                  </StudioTooltip>

                  <StudioTooltip
                    label="Reverse Direction"
                    hint="Flip conveyor rotation direction"
                    placement="top"
                  >
                    <CrayonTileButton
                      tileColor="tangerine"
                      wobbleIndex={3}
                      compact
                      onClick={() => {
                        onTickSound();
                        setIsZoomed(false);
                        setSpinDirection((d) => (d === 1 ? -1 : 1));
                        setIsSpinning(true);
                      }}
                      aria-label="Reverse conveyor direction"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Reverse</span>
                    </CrayonTileButton>
                  </StudioTooltip>
                </div>

                {/* Right Cluster: Close-Up Ticket Zoom + Open Ordered Pieces in Fit Check */}
                <div className="flex flex-wrap items-center gap-2">
                  <StudioTooltip
                    label={
                      !isZoomed
                        ? 'Inspect Garment Sleeve'
                        : zoomFocus === 'sleeve'
                        ? 'Zoom Into Hang-Tag'
                        : 'Zoom Back Out'
                    }
                    hint={
                      !isZoomed
                        ? 'See purchased pieces inside the clear poly sleeve'
                        : zoomFocus === 'sleeve'
                        ? 'Read the attached order stamp & signature'
                        : 'Return to full 3D conveyor view'
                    }
                    shortcut={isZoomed ? 'Esc' : undefined}
                    placement="top"
                  >
                    <CrayonTileButton
                      tileColor={isZoomed ? 'coral' : 'mint'}
                      wobbleIndex={2}
                      compact
                      active={isZoomed}
                      onClick={handleToggleZoom}
                    >
                      {!isZoomed ? (
                        <>
                          <ZoomIn className="w-3.5 h-3.5" />
                          <span>Inspect Sleeve</span>
                        </>
                      ) : zoomFocus === 'sleeve' ? (
                        <>
                          <ZoomIn className="w-3.5 h-3.5" />
                          <span>Read Tag</span>
                        </>
                      ) : (
                        <>
                          <ZoomOut className="w-3.5 h-3.5" />
                          <span>Zoom Out</span>
                        </>
                      )}
                    </CrayonTileButton>
                  </StudioTooltip>

                  {activeOrder && (
                    <StudioTooltip
                      label="Track Order"
                      hint="Open live shipping timeline & update stage"
                      placement="top"
                    >
                      <CrayonTileButton
                        tileColor="yellow"
                        wobbleIndex={3}
                        compact
                        onClick={() => {
                          onTickSound();
                          setTrackingDrawerOpen(true);
                        }}
                      >
                        <Truck className="w-3.5 h-3.5" />
                        <span>Track Order</span>
                      </CrayonTileButton>
                    </StudioTooltip>
                  )}

                  {activeOrder && (
                    <StudioTooltip
                      label="Style Fit in Studio"
                      hint="Load this order's pieces into Dress Up Fit Check"
                      placement="top"
                    >
                      <CrayonTileButton
                        tileColor="cobalt"
                        wobbleIndex={1}
                        compact
                        onClick={() => onLoadOrderToDressUp(activeOrder)}
                      >
                        <Shirt className="w-3.5 h-3.5" />
                        <span>Style Fit</span>
                      </CrayonTileButton>
                    </StudioTooltip>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Live Order Tracking & Stage Progression Drawer */}
      <OrderTrackingDrawer
        order={activeOrder ?? null}
        isOpen={trackingDrawerOpen}
        onClose={() => setTrackingDrawerOpen(false)}
        onUpdateOrderStage={(orderId, nextStage) => {
          onTickSound();
          if (stageFilter !== 'all' && stageFilter !== nextStage) {
            setStageFilter('all');
          }
          onUpdateOrderStage(orderId, nextStage);
          setLocalFocusId(orderId);
        }}
        onReorderToDressUp={onLoadOrderToDressUp}
      />
    </div>
  );
};
