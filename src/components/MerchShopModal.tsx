/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { lazy, Suspense, useState } from 'react';
import {
  Mail,
  Receipt,
  Shirt,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { BIZ_CONTACT, ModalType } from '../types';
import { submitEventTicketBooking } from '../services/community';
import { ToyIconPlate } from './ToyIconPlate';
import { ModalStaggerGroup, ModalStaggerItem } from './ModalStagger';
import { CrumpleReceipt, CrumpleReceiptData } from './CrumpleReceipt';
import { GlassStarLoader } from './GlassStarLoader';
import { AppErrorBoundary } from './AppErrorBoundary';

const DressUpStudio = lazy(() =>
  import('../dressup/DressUpStudio').then((m) => ({
    default: m.DressUpStudio,
  }))
);

interface MerchShopModalProps {
  activeOutfitId?: string;
  onSelectOutfit?: (outfitId: string) => void;
  onNavigateModal: (modal: Exclude<ModalType, null>) => void;
  onTriggerHaptic: () => void;
  onQuickDropSignup?: (email: string) => Promise<void>;
  initialBagOpen?: boolean;
  isStudioFullscreen?: boolean;
  onToggleStudioFullscreen?: (fullscreen: boolean) => void;
  onAdvertiseBrand?: () => void;
}

const CUSTOM_MERCH_PIECES = [
  { label: 'Heavyweight Studio Hoodie', price: '$125.00' },
  { label: 'Cultural Imprint Graphic Tee', price: '$55.00' },
  { label: 'Embroidered Trucker Cap', price: '$45.00' },
  { label: 'Custom 1-of-1 Capsule Piece', price: 'Custom Quote' },
] as const;

const MERCH_SIZES = ['S', 'M', 'L', 'XL', '2XL'] as const;

export const MerchShopModal: React.FC<MerchShopModalProps> = React.memo(({
  onNavigateModal,
  onTriggerHaptic,
  onQuickDropSignup,
  isStudioFullscreen = false,
  onToggleStudioFullscreen,
  onAdvertiseBrand,
}) => {
  const [merchTab, setMerchTab] = useState<'studio' | 'drops'>('studio');
  const [dropEmail, setDropEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [dropReceipt, setDropReceipt] = useState<CrumpleReceiptData | null>(null);

  // Custom Merch Order / Invoice Request state
  const [orderOpen, setOrderOpen] = useState(false);
  const [orderName, setOrderName] = useState('');
  const [orderEmail, setOrderEmail] = useState('');
  const [orderPiece, setOrderPiece] = useState<string>(CUSTOM_MERCH_PIECES[0].label);
  const [orderSize, setOrderSize] = useState<string>('L');
  const [orderQty, setOrderQty] = useState(1);
  const [orderNotes, setOrderNotes] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [merchReceipt, setMerchReceipt] = useState<CrumpleReceiptData | null>(null);

  const handleDropNotify = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = dropEmail.trim();
    if (!clean || submitting) return;
    setSubmitting(true);
    try {
      if (onQuickDropSignup) {
        await onQuickDropSignup(clean);
      }
      onTriggerHaptic();
      setDropReceipt({
        receiptNumber: `DRP-${Date.now().toString().slice(-6)}`,
        title: 'MERCH DROP PASS',
        category: 'First-Access Merch Reservation',
        customerName: clean.split('@')[0] || 'VIP Listener',
        customerEmail: clean,
        dateLabel: new Date().toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        items: [
          {
            label: 'Next Capsule Drop Alert',
            detail: 'Priority release & restock access',
            amount: '$0.00',
          },
        ],
        totalLabel: 'RESERVATION TOTAL',
        totalAmount: '$0.00 · CONFIRMED',
        statusLabel: 'Drop Pass Issued · Priority Access Active',
      });
      setDropEmail('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCustomMerchOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderName.trim() || !orderEmail.trim() || submittingOrder) return;
    setSubmittingOrder(true);
    try {
      const selected =
        CUSTOM_MERCH_PIECES.find((p) => p.label === orderPiece) || CUSTOM_MERCH_PIECES[0];
      const numericUnit = parseFloat(selected.price.replace(/[^0-9.]/g, ''));
      const totalDisplay = Number.isFinite(numericUnit)
        ? `$${(numericUnit * orderQty).toFixed(2)}`
        : 'Custom Quote';

      const refId = await submitEventTicketBooking({
        tourId: `merch-order-${Date.now()}`,
        eventTitle: `Merch Invoice: ${selected.label} (${orderSize}) x${orderQty}`,
        city: 'Merch Storefront',
        fullName: orderName.trim(),
        email: orderEmail.trim(),
        ticketTier: `${selected.label} · Size ${orderSize} · ${totalDisplay}`,
        quantity: orderQty,
        notes: orderNotes.trim() || 'Custom merch order & invoice request',
      });

      onTriggerHaptic();
      setMerchReceipt({
        receiptNumber: refId,
        title: 'OFFICIAL MERCH INVOICE',
        category: 'Merch Product Order',
        customerName: orderName.trim(),
        customerEmail: orderEmail.trim(),
        dateLabel: new Date().toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        items: [
          {
            label: `${selected.label} (${orderSize})`,
            detail: `Qty ${orderQty} · ${selected.price} each`,
            amount: totalDisplay,
          },
        ],
        totalLabel: 'INVOICE TOTAL',
        totalAmount: totalDisplay,
        statusLabel: 'Merch Invoice Issued · Payment Link Sent',
        notes: orderNotes.trim() || undefined,
      });
      setOrderNotes('');
      setOrderOpen(false);
    } finally {
      setSubmittingOrder(false);
    }
  };

  const showingFullscreenStudio = merchTab === 'studio' && isStudioFullscreen;

  return (
    <div className={showingFullscreenStudio ? 'w-full h-full' : 'space-y-2 sm:space-y-4'}>
      {/* Header & Mode Switcher */}
      {!showingFullscreenStudio && (
      <div className="flex items-center justify-between gap-2 sm:gap-3">
        <div className="min-w-0">
          <span className="hidden sm:block text-[11px] font-mono uppercase tracking-[0.2em] text-[#FF9C59] mb-1">
            Thewclubbiggs® Official Merch
          </span>
          <h2
            className="text-base sm:text-3xl font-medium text-white truncate"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            Merch &amp; Dress-Up Studio
          </h2>
          <p className="hidden sm:block text-xs sm:text-sm text-white/70 mt-1">
            Style 360° fits on the 3D Order Rack, try on capsules, or request custom merch invoices.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Merch sections"
          className="inline-flex items-center gap-1 p-1 rounded-full bg-white/10 border border-white/15 shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={merchTab === 'studio'}
            onClick={() => {
              onTriggerHaptic();
              setMerchTab('studio');
            }}
            className={`px-3 sm:px-3.5 py-1.5 sm:py-2 min-h-[36px] sm:min-h-[38px] rounded-full text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
              merchTab === 'studio'
                ? 'toy-btn toy-orange'
                : 'text-white/80 hover:text-white hover:bg-white/10'
            }`}
          >
            <Shirt className="w-3.5 h-3.5 shrink-0" />
            <span>Studio</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={merchTab === 'drops'}
            onClick={() => {
              onTriggerHaptic();
              onToggleStudioFullscreen?.(false);
              setMerchTab('drops');
            }}
            className={`px-3 sm:px-3.5 py-1.5 sm:py-2 min-h-[36px] sm:min-h-[38px] rounded-full text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
              merchTab === 'drops'
                ? 'toy-btn toy-teal'
                : 'text-white/80 hover:text-white hover:bg-white/10'
            }`}
          >
            <Receipt className="w-3.5 h-3.5 shrink-0" />
            <span>Drops &amp; Invoices</span>
          </button>
        </div>
      </div>
      )}

      {/* TAB 1: Interactive Dress-Up Studio, 3D Order Rack & Editorial Lookbook */}
      {merchTab === 'studio' && (
        <AppErrorBoundary compact>
          <Suspense
            fallback={
              <div className="w-full h-[64dvh] min-h-[460px] rounded-2xl border border-[#E5C158]/40 bg-[#F4EEE0] flex flex-col items-center justify-center">
                <GlassStarLoader size="lg" tone="light" label="Loading Dress-Up Studio" />
              </div>
            }
          >
            <DressUpStudio
              isFullscreen={isStudioFullscreen}
              onFullscreenChange={onToggleStudioFullscreen}
              onAdvertiseBrand={onAdvertiseBrand}
            />
          </Suspense>
        </AppErrorBoundary>
      )}

      {/* TAB 2: Drop List, 3D Crumple Receipts & Direct Custom Merch Invoices */}
      {merchTab === 'drops' && (
      <ModalStaggerGroup delayChildren={0} staggerChildren={0.01} className="space-y-5">
      {/* Interactive 3D Crumpling Receipt for Completed Merch Orders or Drop Passes */}
      {merchReceipt && (
        <ModalStaggerItem>
          <CrumpleReceipt
            receipt={merchReceipt}
            actionLabel="New Merch Request"
            onAction={() => {
              setMerchReceipt(null);
              setOrderOpen(true);
            }}
          />
        </ModalStaggerItem>
      )}

      {dropReceipt && !merchReceipt && (
        <ModalStaggerItem>
          <CrumpleReceipt
            receipt={dropReceipt}
            actionLabel="Add Another Email"
            onAction={() => setDropReceipt(null)}
          />
        </ModalStaggerItem>
      )}

      {/* Storefront Drop Status + First Access */}
      <ModalStaggerItem className="rounded-2xl border border-[#D4AF37]/35 bg-neutral-950/90 p-6 sm:p-8 text-center space-y-4">
        <div className="flex justify-center">
          <ToyIconPlate tone="brown" size="lg">
            <ShoppingBag className="w-5 h-5 text-[#F3E4CD]" strokeWidth={2.2} />
          </ToyIconPlate>
        </div>

        <div className="space-y-1.5 max-w-md mx-auto">
          <div className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#F3E5AB]">
            Next Capsule Incoming
          </div>
          <h3
            className="text-xl sm:text-2xl font-medium text-white"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            Merch Drop List &amp; Custom Orders
          </h3>
          <p className="text-xs sm:text-sm text-white/65 leading-relaxed">
            Public inventory opens with the next capsule. Join the drop list or request a direct
            custom merch invoice below.
          </p>
        </div>

        {!dropReceipt && (
          <form
            onSubmit={handleDropNotify}
            className="max-w-md mx-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1"
          >
            <input
              required
              type="email"
              maxLength={150}
              value={dropEmail}
              onChange={(e) => setDropEmail(e.target.value)}
              placeholder="Enter email for restock & drop alerts..."
              className="flex-1 bg-black/75 border border-white/20 rounded-full px-4 py-2.5 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-[#FF9C59]"
            />
            <button
              type="submit"
              disabled={submitting || !dropEmail.trim()}
              className="toy-btn toy-orange pl-2 pr-4 py-2 min-h-[42px] rounded-full text-xs font-bold cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <ToyIconPlate tone="black" size="xs">
                <Mail className="w-3 h-3 text-[#FF9C59]" strokeWidth={2.4} />
              </ToyIconPlate>
              <span>{submitting ? 'Saving...' : 'Notify Me'}</span>
            </button>
          </form>
        )}

        <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic();
              setOrderOpen((prev) => !prev);
            }}
            className="toy-btn toy-teal pl-2.5 pr-4 py-2 min-h-[40px] rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Receipt className="w-3.5 h-3.5 text-white" />
            <span>{orderOpen ? 'Close Custom Order' : 'Request Custom Merch Invoice'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateModal('Lookbook')}
            className="toy-btn toy-copper pl-2.5 pr-4 py-2 min-h-[40px] rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#F3E4CD]" />
            <span>Photo &amp; Visuals</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateModal('music')}
            className="toy-btn toy-tan px-4 py-2 min-h-[40px] rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>Stream Music</span>
          </button>
        </div>
      </ModalStaggerItem>

      {/* Custom Merch Order & Invoice Request Form */}
      {orderOpen && (
        <ModalStaggerItem className="p-4 sm:p-5 rounded-2xl bg-neutral-900/95 border border-white/15 space-y-3 animate-fadeIn">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#35C8C2] font-bold">
              Direct Custom Merch Invoice
            </div>
            <p className="text-xs text-white/65 mt-0.5">
              Select a piece &amp; size to generate an instant invoice receipt for fulfillment.
            </p>
          </div>

          <form onSubmit={handleCustomMerchOrder} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                required
                type="text"
                maxLength={100}
                value={orderName}
                onChange={(e) => setOrderName(e.target.value)}
                placeholder="Your Full Name *"
                className="w-full bg-black/70 border border-white/20 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-[#35C8C2]"
              />
              <input
                required
                type="email"
                maxLength={150}
                value={orderEmail}
                onChange={(e) => setOrderEmail(e.target.value)}
                placeholder="Email for Invoice *"
                className="w-full bg-black/70 border border-white/20 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-[#35C8C2]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <select
                value={orderPiece}
                onChange={(e) => setOrderPiece(e.target.value)}
                className="sm:col-span-2 bg-black border border-white/20 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#35C8C2]"
              >
                {CUSTOM_MERCH_PIECES.map((p) => (
                  <option key={p.label} value={p.label}>
                    {p.label} — {p.price}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-2">
                <select
                  value={orderSize}
                  onChange={(e) => setOrderSize(e.target.value)}
                  className="flex-1 bg-black border border-white/20 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#35C8C2]"
                >
                  {MERCH_SIZES.map((s) => (
                    <option key={s} value={s}>
                      Size {s}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={25}
                  value={orderQty}
                  onChange={(e) => setOrderQty(Math.max(1, Math.min(25, Number(e.target.value) || 1)))}
                  aria-label="Quantity"
                  className="w-16 bg-black/70 border border-white/20 rounded-xl px-2.5 py-2.5 text-xs text-white text-center tabular-nums focus:outline-none focus:border-[#35C8C2]"
                />
              </div>
            </div>

            <input
              type="text"
              maxLength={240}
              value={orderNotes}
              onChange={(e) => setOrderNotes(e.target.value)}
              placeholder="Colorway, shipping city, or custom sizing notes (optional)"
              className="w-full bg-black/70 border border-white/20 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-[#35C8C2]"
            />

            <button
              type="submit"
              disabled={submittingOrder || !orderName.trim() || !orderEmail.trim()}
              className="toy-btn toy-orange w-full py-2.5 px-4 min-h-[44px] rounded-full text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              <Receipt className="w-4 h-4" />
              <span>{submittingOrder ? 'Issuing Invoice...' : 'Submit Merch Order & Get Receipt'}</span>
            </button>
          </form>
        </ModalStaggerItem>
      )}

      {/* Custom Orders & Inquiries */}
      <ModalStaggerItem className="p-4 sm:p-5 rounded-2xl bg-neutral-900/90 border border-white/15 space-y-2">
        <span className="text-[11px] font-mono uppercase tracking-wider text-[#F3E5AB] font-bold">
          Custom Orders &amp; Inquiries
        </span>
        <p className="text-xs text-white/75">
          Email{' '}
          <a
            href={`mailto:${BIZ_CONTACT.email}`}
            className="font-semibold text-white underline underline-offset-4 hover:text-[#F3E5AB]"
          >
            {BIZ_CONTACT.email}
          </a>{' '}
          ({BIZ_CONTACT.legalName}) for custom merch inquiries and sizing requests.
        </p>
      </ModalStaggerItem>
      </ModalStaggerGroup>
      )}
    </div>
  );
});
