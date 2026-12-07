import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  RotateCcw,
  Shirt,
  Truck,
  X,
} from 'lucide-react';
import {
  getLogisticsStageMeta,
  LOGISTICS_PIPELINE,
  LogisticsStage,
  RackOrderCard,
} from '../data/rackOrders';
import { getItemById } from '../data/wardrobe';
import { ItemArtwork } from './ItemArtwork';

interface OrderTrackingDrawerProps {
  order: RackOrderCard | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdateOrderStage: (orderId: string, nextStage: LogisticsStage) => void;
  onReorderToDressUp: (order: RackOrderCard) => void;
}

const STAGE_CHECKPOINTS: Record<
  LogisticsStage,
  { title: string; detail: string; location: string }
> = {
  placed_processed: {
    title: 'Order Placed & Vault Processed',
    detail: 'Payment verified, garment steamed, quality-checked & packed for carrier pickup.',
    location: 'TheWclubbiggs Atelier · Atlanta, GA',
  },
  shipped_transit: {
    title: 'Shipped & In Carrier Transit',
    detail: 'Scanned at regional air sort facility and en route to destination hub.',
    location: 'Express Air Hub · In Transit',
  },
  delivery_delivered: {
    title: 'Out for Delivery & Delivered',
    detail: 'Courier completed hand-off at destination with buyer authorization signature.',
    location: 'Destination Confirmed',
  },
};

export const OrderTrackingDrawer: React.FC<OrderTrackingDrawerProps> = ({
  order,
  isOpen,
  onClose,
  onUpdateOrderStage,
  onReorderToDressUp,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onClose]);

  if (!isOpen || !order) return null;

  const currentMeta = getLogisticsStageMeta(order.logisticsStage);
  const currentIndex = currentMeta.stepIndex;
  const nextStage =
    currentIndex < LOGISTICS_PIPELINE.length - 1
      ? LOGISTICS_PIPELINE[currentIndex + 1]
      : null;

  const drawerContent = (
    <div
      role="dialog"
      aria-modal="true"
      data-dressup-submodal="true"
      aria-label={`Live tracking for order ${order.ticketNo}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="dressup-studio-root fixed inset-0 z-[110] bg-[#051A52]/40 backdrop-blur-[2px] flex justify-end text-[#1B1815]"
    >
      <aside className="w-full max-w-[440px] h-full bg-white border-l-2 border-[#07226B] shadow-[-16px_0_48px_rgba(7,34,107,0.22)] flex flex-col overflow-hidden">
        {/* Top Green & Royal Blue Order Ticket Header */}
        <div className="bg-gradient-to-b from-[#7CF5B5] via-[#4CE896] to-[#2EDB81] text-[#051A52] px-5 pt-4 pb-4 border-b-2 border-[#07226B] shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="font-mono-tabular text-xs font-extrabold text-[#0E38A3] tracking-wide">
                ORDER TICKET № {order.ticketNo} · STAGE 0{currentIndex + 1}/03
              </div>
              <h2 className="font-display font-extrabold text-xl text-[#051A52] leading-tight mt-0.5 truncate">
                {order.title}
              </h2>
              <p className="text-xs font-bold text-[#0D3396] truncate">
                {order.customerName} · {order.orderDate} · $
                {order.price.toLocaleString()}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close tracking drawer"
              className="w-9 h-9 rounded-full bg-white/85 border border-[#07226B]/30 text-[#07226B] hover:bg-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Carrier & Tracking Strip */}
          <div className="mt-3 rounded-xl bg-[#E8FFF3] border border-[#07226B]/35 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-[#051A52]">
              <Truck className="w-3.5 h-3.5 text-[#07226B]" />
              <span>{order.shippingCarrier}</span>
            </div>
            <span className="font-mono-tabular font-extrabold text-[#0E38A3]">
              {order.trackingCode}
            </span>
          </div>
        </div>

        {/* Scrollable Tracking Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-5">
          {/* Destination & ETA */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-[#F4F9FF] border border-[#BFDBFE] p-3">
              <div className="flex items-center gap-1 text-[12px] font-mono-tabular font-bold uppercase text-[#1D4ED8]">
                <MapPin className="w-3 h-3" />
                <span>Destination</span>
              </div>
              <div className="mt-1 text-xs font-extrabold text-[#051A52]">
                {order.shippingDestination}
              </div>
            </div>

            <div className="rounded-2xl bg-[#F4F9FF] border border-[#BFDBFE] p-3">
              <div className="flex items-center gap-1 text-[12px] font-mono-tabular font-bold uppercase text-[#1D4ED8]">
                <Clock className="w-3 h-3" />
                <span>Estimated Arrival</span>
              </div>
              <div className="mt-1 text-xs font-extrabold text-[#051A52]">
                {order.eta}
              </div>
            </div>
          </div>

          {/* 3-Stage Interactive Logistics Timeline */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="font-display font-extrabold text-sm text-[#051A52]">
                3-Stage Logistics Timeline
              </h3>
              <span className="font-handwritten text-xl font-bold text-[#07226B] leading-none">
                {currentMeta.stampText}
              </span>
            </div>

            <div className="space-y-2.5">
              {LOGISTICS_PIPELINE.map((stage) => {
                const isDone = stage.stepIndex < currentIndex;
                const isCurrent = stage.stepIndex === currentIndex;
                const isReached = stage.stepIndex <= currentIndex;
                const checkpoint = STAGE_CHECKPOINTS[stage.id];

                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => onUpdateOrderStage(order.id, stage.id)}
                    className={`w-full text-left rounded-2xl p-3 border-2 transition-all cursor-pointer ${
                      isCurrent
                        ? 'bg-[#E6FFF1] border-[#07226B] shadow-[0_6px_16px_rgba(7,34,107,0.12)]'
                        : isDone
                        ? 'bg-[#F0FDF6] border-[#3BE48E]/80'
                        : 'bg-slate-50 border-slate-200 hover:border-[#93C5FD]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div
                        className={`mt-0.5 w-6 h-6 rounded-full flex items-center justify-center shrink-0 font-mono-tabular text-[13px] font-extrabold ${
                          isReached
                            ? 'bg-[#07226B] text-[#7CF5B5]'
                            : 'bg-white border-2 border-slate-300 text-slate-400'
                        }`}
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          stage.stepIndex + 1
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-xs font-extrabold ${
                              isReached ? 'text-[#051A52]' : 'text-slate-500'
                            }`}
                          >
                            {checkpoint.title}
                          </span>
                          {isCurrent && (
                            <span className="font-mono-tabular text-[12px] font-extrabold uppercase text-[#0E38A3] shrink-0">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="text-[13px] text-slate-600 mt-0.5 leading-snug">
                          {checkpoint.detail}
                        </p>
                        <div className="text-[12px] font-mono-tabular font-bold text-[#1D4ED8] mt-1">
                          {stage.id === 'delivery_delivered'
                            ? order.shippingDestination
                            : checkpoint.location}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* IRL Clear Plastic Garment Sleeve + Logo + Attached Tag Preview */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-[#07226B]" />
                <h3 className="font-display font-extrabold text-sm text-[#051A52]">
                  Garment Sleeve & Pieces ({Math.max(1, order.itemIds.length)})
                </h3>
              </div>
              <span className="font-mono-tabular text-[12px] font-bold uppercase text-[#15803D]">
                Logo + Tag Attached
              </span>
            </div>

            {/* Physical Dry-Cleaner Poly Sleeve Card */}
            <div className="relative rounded-2xl border-2 border-slate-300/90 bg-gradient-to-br from-[#F8FBFF] via-[#EFF6FF]/90 to-[#E2E8F0]/60 p-3 mb-3 overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_6px_16px_rgba(15,23,42,0.08)]">
              {/* Diagonal glossy plastic poly sheen streaks */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[linear-gradient(122deg,transparent_12%,rgba(255,255,255,0.72)_22%,transparent_31%,transparent_64%,rgba(255,255,255,0.58)_74%,transparent_83%)]"
              />

              {/* Attached Mint-Green Mini Order Tag pinned at top-right corner */}
              <div className="absolute top-2 right-2 z-20 rotate-2 rounded-lg bg-gradient-to-b from-[#78F5B3] to-[#34DC85] border-2 border-[#07226B] px-2 py-1 shadow-md text-right">
                <div className="font-mono-tabular text-[11px] font-extrabold text-[#051A52] leading-tight">
                  № {order.ticketNo}
                </div>
                <div className="font-mono-tabular text-[12px] font-extrabold text-[#07226B] leading-tight">
                  ${order.price.toLocaleString()}
                </div>
              </div>

              {/* Screen-Printed Brand Logo Band on the Clear Sleeve */}
              <div className="relative z-10 flex items-center gap-2.5 bg-white/75 border border-emerald-700/25 rounded-xl px-2.5 py-1.5 mb-2.5 mr-20">
                <img
                  src="/assets/aistudio/thewclubbiggs_logo.webp"
                  alt="TheWclubbiggs Sleeve Logo"
                  className="w-10 h-10 object-contain shrink-0 select-none"
                />
                <div className="min-w-0">
                  <div className="font-display font-extrabold text-xs text-emerald-700 leading-tight truncate">
                    TheWclubbiggs Cleaners
                  </div>
                  <div className="font-mono-tabular text-[11px] font-bold uppercase tracking-wide text-[#07226B] truncate">
                    Sealed Garment Sleeve · {order.sizeSpec}
                  </div>
                </div>
              </div>

              {/* Purchased Items Hanging Inside the Clear Sleeve */}
              <div className="relative z-10 grid grid-cols-2 sm:grid-cols-3 gap-2">
                {order.itemIds.map((itemId, idx) => {
                  const meta = getItemById(itemId);
                  if (!meta) return null;
                  return (
                    <div
                      key={`${order.id}-${itemId}-${idx}`}
                      className="flex items-center gap-2 px-2 py-1.5 rounded-xl bg-white/80 border border-white shadow-xs"
                    >
                      <div className="w-9 h-9 flex items-center justify-center shrink-0">
                        <ItemArtwork
                          itemId={itemId}
                          className="max-w-full max-h-full object-contain"
                        />
                      </div>
                      <div className="min-w-0 leading-tight">
                        <div className="text-[13px] font-bold text-[#051A52] truncate">
                          {meta.name}
                        </div>
                        <div className="text-[12px] font-mono-tabular text-[#1D4ED8]">
                          ${meta.price.toLocaleString()}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Buyer Signature Proof */}
          <div className="rounded-2xl bg-[#E6FFF1] border-2 border-[#07226B] p-3">
            <div className="flex items-center justify-between text-[12px] font-mono-tabular font-extrabold uppercase text-[#0E38A3] mb-1.5">
              <span>Buyer Signature Proof</span>
              <span>Authorized</span>
            </div>
            <div className="flex items-end gap-2 border-b-2 border-[#07226B] pb-1.5 min-h-[44px]">
              <span className="font-mono-tabular text-base font-extrabold text-[#07226B]">
                X
              </span>
              <div className="flex-1 flex items-center justify-center">
                {order.signatureDataUrl ? (
                  <img
                    src={order.signatureDataUrl}
                    alt={`Signature of ${order.customerName}`}
                    className="h-10 max-w-[240px] object-contain"
                  />
                ) : (
                  <span className="font-handwritten text-3xl font-bold text-[#051A52] -rotate-2 leading-none">
                    {order.signatureText || order.customerName}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions: Stage Progression + Reorder / Style Fit */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-[#F8FBFF] flex flex-wrap items-center gap-2 shrink-0">
          {nextStage ? (
            <button
              type="button"
              onClick={() => onUpdateOrderStage(order.id, nextStage.id)}
              className="flex-1 h-11 px-4 rounded-full bg-[#07226B] hover:bg-[#0B2D8A] text-[#7CF5B5] font-display font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <span>Advance to {nextStage.shortLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onUpdateOrderStage(order.id, 'placed_processed')}
              className="flex-1 h-11 px-4 rounded-full bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#93C5FD] text-[#07226B] font-display font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restart Stage 01</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              onReorderToDressUp(order);
            }}
            className="h-11 px-4 rounded-full bg-[#3BE48E] hover:bg-[#2EDB81] border-2 border-[#07226B] text-[#051A52] font-display font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Shirt className="w-4 h-4" />
            <span>Style / Reorder</span>
          </button>
        </div>
      </aside>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(drawerContent, document.body)
    : drawerContent;
};
