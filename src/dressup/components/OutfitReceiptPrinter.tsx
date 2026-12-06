import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Eraser,
  PenTool,
  Printer,
  ShoppingBag,
  Tag,
  Truck,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  BackdropOption,
  EquippedItem,
  SuitColorway,
  WardrobeItem,
} from '../types/wardrobe';
import {
  BASE_FIGURE_PRICE,
  getItemById,
  getItemPartnerListing,
} from '../data/wardrobe';
import { soundEngine } from '../utils/sound';
import { useHaptics } from '../hooks/useHaptics';

export interface CompletedReceiptPayload {
  receiptNo: string;
  customerName: string;
  shippingDestination: string;
  shippingCarrier: string;
  trackingCode: string;
  orderDate: string;
  purchasedItemIds: string[];
  purchasedItemNames: string[];
  totalAmount: number;
  signatureDataUrl: string;
  signatureText: string;
  paymentMethod?: string;
  partnerBrandLabel?: string;
}

export interface ReceiptCatalogLineInput {
  item: WardrobeItem;
  qty: number;
}

export interface ReceiptPricingSummary {
  subtotalCents: number;
  discountCents: number;
  discountCode: string | null;
  shippingCents: number;
  feesCents: number;
  taxCents: number;
  totalChargedCents: number;
  itemCount: number;
  subtotal: number;
  discount: number;
  shipping: number;
  fees: number;
  tax: number;
  totalCharged: number;
}

interface ReceiptLineItem {
  key: string;
  itemId: string | null;
  name: string;
  variant: string;
  brand: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
}

interface OutfitReceiptPrinterProps {
  colorway: SuitColorway;
  backdrop: BackdropOption;
  equippedItems: EquippedItem[];
  catalogLines?: ReceiptCatalogLineInput[];
  onPricingChange?: (summary: ReceiptPricingSummary) => void;
  onOrderPlaced: (payload: CompletedReceiptPayload) => string;
  onViewOnRack: (orderId: string) => void;
  onCancel?: () => void;
}

export const CARRIER_SHIPPING_CENTS: Record<string, number> = {
  'UPS Next Day Air': 2500,
  'FedEx Priority Vault': 1800,
  'DHL Express Air': 2200,
  'USPS Priority Express': 1400,
};

export const CARRIER_OPTIONS = Object.keys(CARRIER_SHIPPING_CENTS);
export const DEFAULT_SHIPPING_CARRIER = CARRIER_OPTIONS[0];
export const DEFAULT_PROMO_CODE = 'CREATOR10';
export const DEFAULT_DISCOUNT_CENTS = 1500; // -$15.00
export const PLATFORM_FEES_CENTS = 495; // $4.95 handling & logistics fee
export const TN_SALES_TAX_RATE = 0.0975; // TN 9.75%

const PAYMENT_OPTIONS = [
  'Visa ending in 4321',
  'Mastercard ending in 8814',
  'Amex ending in 7170',
  'Apple Pay · Visa 4321',
];

export function formatUsd(amount: number): string {
  return `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function computeReceiptPricing(params: {
  subtotalCents: number;
  itemCount: number;
  promoApplied?: boolean;
  promoCode?: string;
  shippingCarrier?: string;
}): ReceiptPricingSummary {
  const {
    subtotalCents,
    itemCount,
    promoApplied = true,
    promoCode = DEFAULT_PROMO_CODE,
    shippingCarrier = DEFAULT_SHIPPING_CARRIER,
  } = params;

  if (subtotalCents <= 0 || itemCount <= 0) {
    return {
      subtotalCents: 0,
      discountCents: 0,
      discountCode: promoApplied ? promoCode : null,
      shippingCents: 0,
      feesCents: 0,
      taxCents: 0,
      totalChargedCents: 0,
      itemCount: 0,
      subtotal: 0,
      discount: 0,
      shipping: 0,
      fees: 0,
      tax: 0,
      totalCharged: 0,
    };
  }

  const discountCents = promoApplied
    ? Math.min(DEFAULT_DISCOUNT_CENTS, subtotalCents)
    : 0;
  const shippingCents =
    CARRIER_SHIPPING_CENTS[shippingCarrier] ??
    CARRIER_SHIPPING_CENTS[DEFAULT_SHIPPING_CARRIER];
  const feesCents = PLATFORM_FEES_CENTS;
  const taxableBaseCents = Math.max(0, subtotalCents - discountCents);
  const taxCents = Math.round(taxableBaseCents * TN_SALES_TAX_RATE);
  const totalChargedCents =
    subtotalCents - discountCents + shippingCents + feesCents + taxCents;

  return {
    subtotalCents,
    discountCents,
    discountCode: promoApplied ? promoCode : null,
    shippingCents,
    feesCents,
    taxCents,
    totalChargedCents,
    itemCount,
    subtotal: subtotalCents / 100,
    discount: discountCents / 100,
    shipping: shippingCents / 100,
    fees: feesCents / 100,
    tax: taxCents / 100,
    totalCharged: totalChargedCents / 100,
  };
}

function generateReceiptNumber(): string {
  return String(Math.floor(700000 + Math.random() * 299999));
}

function formatShortOrderDate(d: Date): string {
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
}

function buildBarcodeBars(seedStr: string): number[] {
  const bars: number[] = [];
  let seed = 1337;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) % 99991;
  }
  for (let i = 0; i < 62; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const w = i % 2 === 0 ? (seed % 3) + 1 : (seed % 2) + 1;
    bars.push(w);
  }
  return bars;
}

function AsciiRule({ char }: { char: '=' | '-' }) {
  return (
    <div
      aria-hidden="true"
      className="w-full overflow-hidden whitespace-nowrap select-none font-mono text-[10px] sm:text-[11px] leading-[1.1] tracking-[0.02em] text-[#181715]"
    >
      {char.repeat(96)}
    </div>
  );
}

export const OutfitReceiptPrinter: React.FC<OutfitReceiptPrinterProps> = ({
  colorway,
  backdrop,
  equippedItems,
  catalogLines,
  onPricingChange,
  onOrderPlaced,
  onViewOnRack,
  onCancel,
}) => {
  const haptics = useHaptics();
  const [receiptNo] = useState<string>(() => generateReceiptNumber());
  const [printedAt] = useState<Date>(() => new Date());

  // Build itemized receipt lines matching PresentModal's exact item & quantity source
  const allLineItems = useMemo<ReceiptLineItem[]>(() => {
    const pieceLines: ReceiptLineItem[] = [];

    if (catalogLines && catalogLines.length > 0) {
      for (const line of catalogLines) {
        const listing = getItemPartnerListing(line.item);
        const qty = Math.max(1, line.qty);
        pieceLines.push({
          key: `item-${line.item.id}`,
          itemId: line.item.id,
          name: line.item.name,
          variant:
            line.item.category.charAt(0).toUpperCase() +
            line.item.category.slice(1),
          brand: listing.brand,
          qty,
          unitPrice: line.item.price,
          lineTotal: (Math.round(line.item.price * 100) * qty) / 100,
        });
      }
    } else {
      const grouped = new Map<string, { item: WardrobeItem; qty: number }>();
      for (const eq of equippedItems) {
        const meta = getItemById(eq.itemId);
        if (!meta) continue;
        const existing = grouped.get(meta.id);
        if (existing) {
          existing.qty += 1;
        } else {
          grouped.set(meta.id, { item: meta, qty: 1 });
        }
      }

      if (grouped.size > 0) {
        for (const { item, qty } of grouped.values()) {
          const listing = getItemPartnerListing(item);
          pieceLines.push({
            key: `item-${item.id}`,
            itemId: item.id,
            name: item.name,
            variant:
              item.category.charAt(0).toUpperCase() + item.category.slice(1),
            brand: listing.brand,
            qty,
            unitPrice: item.price,
            lineTotal: (Math.round(item.price * 100) * qty) / 100,
          });
        }
      } else {
        pieceLines.push({
          key: 'base-model',
          itemId: null,
          name: 'Mrbiggs717o Studio Edition',
          variant: `${colorway.name} · ${backdrop.name}`,
          brand: 'TheWclubbiggs Archive',
          qty: 1,
          unitPrice: BASE_FIGURE_PRICE,
          lineTotal: BASE_FIGURE_PRICE,
        });
      }
    }

    if (equippedItems.length > 0 && colorway.price > 0) {
      pieceLines.push({
        key: `colorway-${colorway.id}`,
        itemId: null,
        name: `${colorway.name} Dye Finish`,
        variant: 'Tailoring Colorway',
        brand: 'TheWclubbiggs Atelier',
        qty: 1,
        unitPrice: colorway.price,
        lineTotal: colorway.price,
      });
    }

    if (equippedItems.length > 0 && backdrop.price > 0) {
      pieceLines.push({
        key: `backdrop-${backdrop.id}`,
        itemId: null,
        name: `${backdrop.name} Set`,
        variant: backdrop.editionLabel,
        brand: 'TheWclubbiggs Studio',
        qty: 1,
        unitPrice: backdrop.price,
        lineTotal: backdrop.price,
      });
    }

    return pieceLines;
  }, [
    catalogLines,
    colorway.id,
    colorway.name,
    colorway.price,
    backdrop.id,
    backdrop.name,
    backdrop.editionLabel,
    backdrop.price,
    equippedItems,
  ]);

  const [selectedKeys, setSelectedKeys] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    allLineItems.forEach((line) => {
      init[line.key] = true;
    });
    return init;
  });

  useEffect(() => {
    setSelectedKeys((prev) => {
      const next: Record<string, boolean> = {};
      for (const line of allLineItems) {
        next[line.key] = prev[line.key] ?? true;
      }
      return next;
    });
  }, [allLineItems]);

  // Billing, payment, promo & shipping/logistics details (fictional demo defaults)
  const [customerName, setCustomerName] = useState('Jane Sample (Demo)');
  const [customerPhone, setCustomerPhone] = useState('(555) 014-7170');
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_OPTIONS[0]);
  const [promoApplied, setPromoApplied] = useState(true);
  const [shippingDestination, setShippingDestination] = useState(
    '717 Demo Ave, Suite 100, Sample City, TN 00000'
  );
  const [shippingCarrier, setShippingCarrier] = useState(
    DEFAULT_SHIPPING_CARRIER
  );

  // Signature pad state
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const [hasSigned, setHasSigned] = useState(false);
  const [signError, setSignError] = useState(false);

  // Purchased finalized state
  const [purchasedPayload, setPurchasedPayload] =
    useState<CompletedReceiptPayload | null>(null);
  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);
  const [downloadingPng, setDownloadingPng] = useState(false);

  const selectedItems = useMemo(
    () => allLineItems.filter((line) => selectedKeys[line.key]),
    [allLineItems, selectedKeys]
  );

  // Dynamic co-brand ("TheWclubbiggs LLC × Brand") derived from selected items
  const partnerBrands = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const item of selectedItems) {
      const b = item.brand.trim();
      if (!b || b.toLowerCase().startsWith('thewclubbiggs')) continue;
      if (!seen.has(b)) {
        seen.add(b);
        list.push(b);
      }
    }
    return list;
  }, [selectedItems]);

  const headerCollabTitle = useMemo(() => {
    if (partnerBrands.length === 0) {
      return 'THEWCLUBBIGGS LLC × STUDIO ARCHIVE';
    }
    if (partnerBrands.length === 1) {
      return `THEWCLUBBIGGS LLC × ${partnerBrands[0].toUpperCase()}`;
    }
    return `THEWCLUBBIGGS LLC × ${partnerBrands[0].toUpperCase()} +${partnerBrands.length - 1}`;
  }, [partnerBrands]);

  const partnerBrandsFullLine = useMemo(() => {
    if (partnerBrands.length === 0) return 'TheWclubbiggs LLC Direct House';
    return `TheWclubbiggs LLC × ${partnerBrands.join(' · ')}`;
  }, [partnerBrands]);

  const pricing = useMemo<ReceiptPricingSummary>(() => {
    const subtotalCents = selectedItems.reduce(
      (sum, item) => sum + Math.round((Number(item.unitPrice) || 0) * 100) * item.qty,
      0
    );
    const totalQty = selectedItems.reduce((sum, item) => sum + item.qty, 0);
    return computeReceiptPricing({
      subtotalCents,
      itemCount: totalQty,
      promoApplied,
      promoCode: DEFAULT_PROMO_CODE,
      shippingCarrier,
    });
  }, [selectedItems, promoApplied, shippingCarrier]);

  // Keep parent PresentModal's top total 100% synced with TOTAL CHARGED
  useEffect(() => {
    onPricingChange?.(pricing);
  }, [pricing, onPricingChange]);

  const orderCode = `ORD-${receiptNo}`;
  const trackingCode = `1Z-717-WCB-${receiptNo.slice(-4)}`;
  const orderDateLabel = useMemo(() => formatShortOrderDate(printedAt), [printedAt]);
  const barcodeBars = useMemo(() => buildBarcodeBars(receiptNo), [receiptNo]);

  // Play crisp receipt-printing sound when component mounts
  useEffect(() => {
    soundEngine.playReceiptPrint();
  }, []);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handleSigPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (purchasedPayload) return;
    const canvas = sigCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    canvas.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const pt = getCanvasPoint(e);
    lastPtRef.current = pt;

    ctx.strokeStyle = '#141210';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + 0.5, pt.y + 0.5);
    ctx.stroke();

    setHasSigned(true);
    setSignError(false);
  };

  const handleSigPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || purchasedPayload) return;
    const canvas = sigCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !lastPtRef.current) return;

    const pt = getCanvasPoint(e);
    const midX = (lastPtRef.current.x + pt.x) / 2;
    const midY = (lastPtRef.current.y + pt.y) / 2;

    ctx.strokeStyle = '#141210';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
    ctx.quadraticCurveTo(lastPtRef.current.x, lastPtRef.current.y, midX, midY);
    ctx.stroke();

    lastPtRef.current = pt;
  };

  const handleSigPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPtRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleClearSignature = useCallback(() => {
    const canvas = sigCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasSigned(false);
    setSignError(false);
  }, []);

  const handleAutoSign = useCallback(() => {
    const canvas = sigCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const signName = customerName.trim() || 'Jane Doe';
    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2 + 4);
    ctx.rotate(-0.045);
    ctx.fillStyle = '#141210';
    ctx.font = '700 54px "Caveat", cursive';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(signName, 0, 0);

    ctx.strokeStyle = '#141210';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-110, 24);
    ctx.quadraticCurveTo(0, 14, 118, 22);
    ctx.stroke();
    ctx.restore();

    setHasSigned(true);
    setSignError(false);
    haptics.triggerTap();
    soundEngine.playTick();
  }, [customerName, haptics]);

  const handleCompletePurchase = () => {
    if (selectedItems.length === 0) return;

    if (!hasSigned) {
      setSignError(true);
      haptics.triggerTap();
      soundEngine.playTick();
      return;
    }

    const sigDataUrl = sigCanvasRef.current?.toDataURL('image/png') || '';
    const cleanCustomer = customerName.trim() || 'Jane Sample (Demo)';
    const cleanDest =
      shippingDestination.trim() ||
      '717 Demo Ave, Suite 100, Sample City, TN 00000';

    const payload: CompletedReceiptPayload = {
      receiptNo: orderCode,
      customerName: cleanCustomer,
      shippingDestination: cleanDest,
      shippingCarrier,
      trackingCode,
      orderDate: orderDateLabel,
      purchasedItemIds: selectedItems
        .map((i) => i.itemId)
        .filter((id): id is string => Boolean(id)),
      purchasedItemNames: selectedItems.map((i) =>
        i.qty > 1 ? `${i.name} ×${i.qty}` : i.name
      ),
      totalAmount: pricing.totalCharged,
      signatureDataUrl: sigDataUrl,
      signatureText: cleanCustomer,
      paymentMethod,
      partnerBrandLabel: partnerBrandsFullLine,
    };

    haptics.triggerBuy();
    soundEngine.playStamp();
    window.setTimeout(() => soundEngine.playReceiptPrint(), 110);
    const createdId = onOrderPlaced(payload);
    setPlacedOrderId(createdId);
    setPurchasedPayload(payload);
  };

  /**
   * Renders a crisp high-res PNG matching the exact ASCII Order Confirmation format
   * (TheWclubbiggs LLC × Brand, Order/Date/Billed To/Payment, Shipping & Logistics,
   * ITEM/QTY/PRICE table, Subtotal/Discount/Shipping/Fees/Tax/TOTAL CHARGED,
   * Signature, Barcode, and "Thank you for your purchase!").
   */
  const handleDownloadReceiptPng = async () => {
    if (!purchasedPayload) return;
    setDownloadingPng(true);
    try {
      const width = 820;
      const itemBlockHeight = selectedItems.length * 64;
      const height = 1190 + itemBlockHeight;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);

      const pad = 48;
      const eqRule = '='.repeat(56);
      const dashRule = '-'.repeat(56);
      let y = 64;

      const drawRule = (ruleStr: string) => {
        ctx.fillStyle = '#181715';
        ctx.font = '400 20px "Space Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(ruleStr, width / 2, y);
      };

      drawRule(eqRule);
      y += 40;

      ctx.fillStyle = '#141210';
      ctx.font = '700 26px "Space Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(headerCollabTitle, width / 2, y);
      y += 32;

      ctx.font = '400 22px "Space Mono", monospace';
      ctx.fillStyle = '#2B2926';
      ctx.fillText('Order Confirmation (Demo)', width / 2, y);
      y += 26;

      ctx.font = '400 15px "Space Mono", monospace';
      ctx.fillStyle = '#5C5851';
      ctx.fillText('717 Demo Ave, Ste 100, Sample City, TN 00000 · (555) 014-7170', width / 2, y);
      y += 28;

      drawRule(eqRule);
      y += 38;

      // Order & Billing rows
      ctx.font = '400 18px "Space Mono", monospace';
      ctx.fillStyle = '#181715';
      ctx.textAlign = 'left';
      ctx.fillText(`Order #: ${orderCode}`, pad, y);
      ctx.textAlign = 'right';
      ctx.fillText(`Date: ${orderDateLabel}`, width - pad, y);

      y += 30;
      ctx.textAlign = 'left';
      ctx.fillText(`Billed To: ${purchasedPayload.customerName}`, pad, y);
      ctx.textAlign = 'right';
      ctx.fillText(`Payment: ${paymentMethod}`, width - pad, y);

      y += 30;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#4A4741';
      ctx.font = '400 16px "Space Mono", monospace';
      ctx.fillText(`Brand Collab: ${partnerBrandsFullLine.slice(0, 52)}`, pad, y);

      // Shipping & Logistics
      y += 32;
      drawRule(dashRule);
      y += 30;

      ctx.textAlign = 'left';
      ctx.fillStyle = '#181715';
      ctx.font = '700 17px "Space Mono", monospace';
      ctx.fillText('SHIPPING & LOGISTICS', pad, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#0F5A36';
      ctx.fillText('STAGE 01 · PLACED & PROCESSED', width - pad, y);

      y += 28;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#181715';
      ctx.font = '400 17px "Space Mono", monospace';
      ctx.fillText(`Ship To: ${purchasedPayload.shippingDestination}`, pad, y);
      y += 26;
      ctx.fillText(`Phone (Demo): ${customerPhone.trim() || '(555) 014-7170'}`, pad, y);
      y += 26;
      ctx.fillText(`Carrier: ${purchasedPayload.shippingCarrier}`, pad, y);
      ctx.textAlign = 'right';
      ctx.fillText(`Tracking: ${purchasedPayload.trackingCode}`, width - pad, y);

      // Item table header
      y += 32;
      drawRule(dashRule);
      y += 30;

      ctx.fillStyle = '#181715';
      ctx.font = '700 18px "Space Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('ITEM', pad, y);
      ctx.textAlign = 'center';
      ctx.fillText('QTY', width - 220, y);
      ctx.textAlign = 'right';
      ctx.fillText('PRICE', width - pad, y);

      y += 24;
      drawRule(dashRule);
      y += 34;

      for (const item of selectedItems) {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#181715';
        ctx.font = '700 18px "Space Mono", monospace';
        ctx.fillText(item.name.slice(0, 30), pad, y);

        ctx.textAlign = 'center';
        ctx.font = '400 18px "Space Mono", monospace';
        ctx.fillText(String(item.qty), width - 220, y);

        ctx.textAlign = 'right';
        ctx.fillText(formatUsd(item.lineTotal), width - pad, y);

        y += 22;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#6D6A64';
        ctx.font = '400 14px "Space Mono", monospace';
        ctx.fillText(`TheWclubbiggs LLC × ${item.brand} · ${item.variant}`, pad, y);
        y += 40;
      }

      drawRule(dashRule);
      y += 34;

      // Pricing breakdown lines
      const drawSummaryRow = (label: string, value: string, bold = false) => {
        ctx.fillStyle = '#181715';
        ctx.font = bold
          ? '700 22px "Space Mono", monospace'
          : '400 18px "Space Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(label, pad, y);
        ctx.textAlign = 'right';
        ctx.fillText(value, width - pad, y);
        y += bold ? 36 : 30;
      };

      drawSummaryRow('Subtotal:', formatUsd(pricing.subtotal));
      drawSummaryRow(
        pricing.discountCode
          ? `Discount (Code: ${pricing.discountCode}):`
          : 'Discount:',
        pricing.discountCents > 0 ? `-${formatUsd(pricing.discount)}` : '$0.00'
      );
      drawSummaryRow('Shipping:', formatUsd(pricing.shipping));
      drawSummaryRow('Fees:', formatUsd(pricing.fees));
      drawSummaryRow('Tax (TN 9.75%):', formatUsd(pricing.tax));

      y -= 4;
      drawRule(dashRule);
      y += 36;

      drawSummaryRow('TOTAL CHARGED:', formatUsd(pricing.totalCharged), true);

      drawRule(eqRule);
      y += 40;

      ctx.textAlign = 'center';
      ctx.fillStyle = '#181715';
      ctx.font = '700 20px "Space Mono", monospace';
      ctx.fillText('Thank you for your purchase!', width / 2, y);

      // Signature block
      y += 46;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#6D6A64';
      ctx.font = '700 15px "Space Mono", monospace';
      ctx.fillText('AUTHORIZED SIGNATURE', pad, y);

      if (purchasedPayload.signatureDataUrl) {
        const sigImg = new Image();
        await new Promise<void>((resolve) => {
          sigImg.onload = () => resolve();
          sigImg.onerror = () => resolve();
          sigImg.src = purchasedPayload.signatureDataUrl;
        });
        ctx.drawImage(sigImg, pad + 24, y + 6, 320, 74);
      }

      y += 84;
      ctx.fillStyle = '#181715';
      ctx.font = '700 20px "Space Mono", monospace';
      ctx.fillText('X', pad, y - 4);
      ctx.strokeStyle = '#181715';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pad + 24, y);
      ctx.lineTo(width - pad, y);
      ctx.stroke();

      // Barcode
      y += 34;
      const totalBarUnits = barcodeBars.reduce((a, b) => a + b, 0);
      const barcodeWidth = width - pad * 2;
      const unitW = barcodeWidth / totalBarUnits;
      let bx = pad;
      ctx.fillStyle = '#141210';
      barcodeBars.forEach((wUnit, idx) => {
        const bw = wUnit * unitW;
        if (idx % 2 === 0) {
          ctx.fillRect(bx, y, Math.max(2, bw), 68);
        }
        bx += bw;
      });

      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = url;
      link.download = `thewclubbiggs-${orderCode.toLowerCase()}.png`;
      link.click();
      soundEngine.playShutter();
    } finally {
      setDownloadingPng(false);
    }
  };

  return (
    <div className="w-full max-w-[540px] flex flex-col items-center">
      {/* Sleek Thermal Receipt Printer Slot */}
      <div className="w-full px-1 sm:px-2">
        <div className="h-6 w-full rounded-t-lg bg-gradient-to-b from-[#2B2F36] to-[#17191D] border border-white/15 shadow-md flex items-center justify-between px-3">
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-slate-200 min-w-0">
            <Printer className="w-3 h-3 text-emerald-400 shrink-0" />
            <span className="truncate">
              {purchasedPayload
                ? 'Order Confirmation Printed'
                : 'TheWclubbiggs Order Slip'}
            </span>
          </div>
          <span className="font-mono tabular-nums text-[10px] text-slate-300 shrink-0">
            {orderCode}
          </span>
        </div>
        <div className="h-1.5 w-full bg-[#090A0C] shadow-inner" />
      </div>

      {/* Animated Printed Order Confirmation Receipt */}
      <div className="w-full px-2 sm:px-4 -mt-0.5 overflow-hidden pb-2">
        <motion.div
          initial={{ y: -96, opacity: 0.4 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.52, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full bg-white text-[#141210] shadow-[0_14px_34px_rgba(15,23,42,0.16)] border-x border-slate-200"
        >
          <div className="px-3.5 sm:px-6 pt-5 pb-5 font-mono tabular-nums text-[11px] sm:text-[12px] leading-[1.45] text-[#141210]">
            {/* Top ASCII Double Rule + Brand Co-Header */}
            <AsciiRule char="=" />
            <div className="py-2.5 text-center space-y-0.5">
              <h3 className="text-[13px] sm:text-[15px] font-bold tracking-[0.06em] uppercase text-[#111111] break-words">
                {headerCollabTitle}
              </h3>
              <p className="text-[11px] sm:text-[12.5px] font-semibold tracking-[0.04em] text-[#2F2D29]">
                Order Confirmation · Demo
              </p>
              <p className="text-[10px] text-[#5C5851]">
                717 Demo Ave, Ste 100, Sample City, TN 00000 · (555) 014-7170 (Demo)
              </p>
            </div>
            <AsciiRule char="=" />

            {/* Order # / Date / Billed To / Payment */}
            <div className="py-2.5 space-y-1">
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-x-3 gap-y-0.5">
                <div className="min-w-0 break-words">
                  <span className="text-[#5C5851]">Order #: </span>
                  <span className="font-bold text-[#111111]">{orderCode}</span>
                </div>
                <div className="min-w-0 min-[420px]:text-right break-words">
                  <span className="text-[#5C5851]">Date: </span>
                  <span className="text-[#111111]">{orderDateLabel}</span>
                </div>
              </div>
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-x-3 gap-y-0.5">
                <div className="min-w-0 break-words">
                  <span className="text-[#5C5851]">Billed To: </span>
                  <span className="font-semibold text-[#111111]">
                    {customerName.trim() || 'Jane Doe'}
                  </span>
                </div>
                <div className="min-w-0 min-[420px]:text-right break-words">
                  <span className="text-[#5C5851]">Payment: </span>
                  <span className="text-[#111111]">{paymentMethod}</span>
                </div>
              </div>
              <div className="text-[10.5px] text-[#4C4841] break-words pt-0.5">
                <span className="text-[#5C5851]">Branding: </span>
                <span className="font-semibold text-[#111111]">
                  {partnerBrandsFullLine}
                </span>
              </div>
            </div>

            {/* Shipping & Logistics Summary Section */}
            <AsciiRule char="-" />
            <div className="py-2 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="font-bold uppercase tracking-[0.08em] text-[#111111] inline-flex items-center gap-1">
                  <Truck className="w-3 h-3 shrink-0" />
                  <span>Shipping &amp; Logistics</span>
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#1F5C3A]">
                  {purchasedPayload
                    ? 'Stage 01 · Placed & Processed'
                    : 'Ready · Est. 2–3 Days'}
                </span>
              </div>
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-x-3 gap-y-0.5 text-[10.5px] sm:text-[11px]">
                <div className="min-w-0 break-words min-[420px]:col-span-2">
                  <span className="text-[#5C5851]">Ship To (Demo): </span>
                  <span className="text-[#111111]">
                    {shippingDestination.trim() ||
                      '717 Demo Ave, Suite 100, Sample City, TN 00000'}
                  </span>
                </div>
                <div className="min-w-0 break-words">
                  <span className="text-[#5C5851]">Tel (Demo): </span>
                  <span className="text-[#111111]">
                    {customerPhone.trim() || '(555) 014-7170'}
                  </span>
                </div>
                <div className="min-w-0 min-[420px]:text-right break-words">
                  <span className="text-[#5C5851]">Tracking: </span>
                  <span className="text-[#111111]">{trackingCode}</span>
                </div>
                <div className="min-w-0 break-words min-[420px]:col-span-2">
                  <span className="text-[#5C5851]">Carrier: </span>
                  <span className="text-[#111111]">{shippingCarrier}</span>
                  <span aria-hidden="true" className="mx-1.5 text-[#7A756C]">
                    ·
                  </span>
                  <span className="text-[#4C4841]">
                    Fulfilled via TheWclubbiggs Logistics
                  </span>
                </div>
              </div>
            </div>

            {/* ITEM / QTY / PRICE Table Header */}
            <AsciiRule char="-" />
            <div className="py-1 grid grid-cols-[minmax(0,1fr)_32px_minmax(78px,auto)] gap-2 font-bold uppercase tracking-[0.06em] text-[10.5px] sm:text-[11px] text-[#111111]">
              <span>ITEM</span>
              <span className="text-center">QTY</span>
              <span className="text-right">PRICE</span>
            </div>
            <AsciiRule char="-" />

            {/* Itemized Rows */}
            <div className="py-2 space-y-2.5 max-h-[240px] overflow-y-auto pr-0.5">
              {allLineItems.map((line) => {
                const isChecked = Boolean(selectedKeys[line.key]);
                if (purchasedPayload && !isChecked) return null;

                return (
                  <div
                    key={line.key}
                    className={`transition-opacity ${
                      !isChecked && !purchasedPayload ? 'opacity-40' : 'opacity-100'
                    }`}
                  >
                    <div className="grid grid-cols-[minmax(0,1fr)_32px_minmax(78px,auto)] gap-2 items-start">
                      <label className="flex items-start gap-1.5 min-w-0 cursor-pointer">
                        {!purchasedPayload && (
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              soundEngine.playTick();
                              setSelectedKeys((prev) => ({
                                ...prev,
                                [line.key]: !prev[line.key],
                              }));
                            }}
                            className="mt-0.5 w-3.5 h-3.5 accent-[#141210] rounded-xs shrink-0 cursor-pointer"
                          />
                        )}
                        <span className="min-w-0">
                          <span className="block font-semibold text-[#111111] leading-snug break-words">
                            {line.name}
                          </span>
                          <span className="block text-[10px] text-[#666159] leading-tight mt-0.5 break-words">
                            TheWclubbiggs LLC × {line.brand} · {line.variant}
                          </span>
                        </span>
                      </label>
                      <span className="text-center text-[#111111] pt-0.5">
                        {line.qty}
                      </span>
                      <span className="text-right font-semibold text-[#111111] pt-0.5 whitespace-nowrap">
                        {formatUsd(line.lineTotal)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Subtotal / Discount / Shipping / Fees / Tax Breakdown */}
            <AsciiRule char="-" />
            <div className="py-2 space-y-1 text-[11px] sm:text-[12px]">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[#3E3C37]">Subtotal:</span>
                <span className="text-[#111111] whitespace-nowrap">
                  {formatUsd(pricing.subtotal)}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[#3E3C37] min-w-0 break-words">
                  {promoApplied
                    ? `Discount (Code: ${DEFAULT_PROMO_CODE}):`
                    : 'Discount:'}
                </span>
                <span className="text-[#1F5C3A] font-semibold whitespace-nowrap">
                  {pricing.discountCents > 0
                    ? `-${formatUsd(pricing.discount)}`
                    : '$0.00'}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[#3E3C37]">Shipping:</span>
                <span className="text-[#111111] whitespace-nowrap">
                  {formatUsd(pricing.shipping)}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[#3E3C37]">Fees:</span>
                <span className="text-[#111111] whitespace-nowrap">
                  {formatUsd(pricing.fees)}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[#3E3C37]">Tax (TN 9.75%):</span>
                <span className="text-[#111111] whitespace-nowrap">
                  {formatUsd(pricing.tax)}
                </span>
              </div>
            </div>

            {/* TOTAL CHARGED */}
            <AsciiRule char="-" />
            <div className="py-2 flex items-baseline justify-between gap-2 text-[14px] sm:text-[16px] font-bold text-[#111111]">
              <span>TOTAL CHARGED:</span>
              <span className="whitespace-nowrap">
                {formatUsd(pricing.totalCharged)}
              </span>
            </div>
            <AsciiRule char="=" />

            {/* Thank you footer */}
            <p className="pt-2.5 pb-1 text-center font-bold text-[12px] sm:text-[13px] tracking-[0.02em] text-[#111111]">
              Thank you for your purchase!
            </p>

            {/* Editable Billing, Payment, Shipping & Signature Controls */}
            <div className="mt-3 pt-3 border-t border-dashed border-[#B7B2A8] space-y-3">
              {!purchasedPayload && (
                <div className="space-y-2 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold uppercase tracking-wider text-[#5A564E]">
                      Billing, Payment &amp; Shipping Details
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playTick();
                        setPromoApplied((p) => !p);
                      }}
                      className="text-[10px] font-bold uppercase tracking-wider text-[#111111] underline underline-offset-2 cursor-pointer whitespace-nowrap"
                    >
                      {promoApplied ? 'Remove CREATOR10' : 'Apply CREATOR10'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Billed To (Demo Name)"
                      aria-label="Billed To name"
                      className="w-full px-2.5 py-2 bg-white border border-[#D4CFC4] text-[12px] text-[#141210] focus:outline-none focus:border-[#141210]"
                    />
                    <input
                      type="text"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="(555) 014-7170 (Demo)"
                      aria-label="Demo telephone number"
                      className="w-full px-2.5 py-2 bg-white border border-[#D4CFC4] text-[12px] text-[#141210] focus:outline-none focus:border-[#141210]"
                    />
                    <input
                      type="text"
                      value={shippingDestination}
                      onChange={(e) => setShippingDestination(e.target.value)}
                      placeholder="717 Demo Ave, Suite 100, Sample City, TN 00000"
                      aria-label="Demo shipping address"
                      className="sm:col-span-2 w-full px-2.5 py-2 bg-white border border-[#D4CFC4] text-[12px] text-[#141210] focus:outline-none focus:border-[#141210]"
                    />
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      aria-label="Payment method"
                      className="w-full px-2.5 py-2 bg-white border border-[#D4CFC4] text-[12px] text-[#141210] focus:outline-none focus:border-[#141210]"
                    >
                      {PAYMENT_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    <select
                      value={shippingCarrier}
                      onChange={(e) => setShippingCarrier(e.target.value)}
                      aria-label="Shipping carrier"
                      className="w-full px-2.5 py-2 bg-white border border-[#D4CFC4] text-[12px] text-[#141210] focus:outline-none focus:border-[#141210]"
                    >
                      {CARRIER_OPTIONS.map((c) => (
                        <option key={c} value={c}>
                          {c} ({formatUsd(CARRIER_SHIPPING_CENTS[c] / 100)})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Authorized Signature */}
              <div>
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#5A564E] mb-1">
                  <span>Authorized Signature</span>
                  {!purchasedPayload && (
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleAutoSign}
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0F7B47] hover:underline cursor-pointer"
                      >
                        <PenTool className="w-2.5 h-2.5" />
                        <span>Auto-Sign</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleClearSignature}
                        className="inline-flex items-center gap-1 text-[10px] text-[#6D6A64] hover:text-[#141210] cursor-pointer"
                      >
                        <Eraser className="w-2.5 h-2.5" />
                        <span>Clear</span>
                      </button>
                    </div>
                  )}
                </div>

                {!purchasedPayload ? (
                  <div
                    className={`relative border ${
                      signError
                        ? 'border-rose-500 bg-rose-50/40'
                        : 'border-[#D4CFC4] bg-white'
                    }`}
                  >
                    <canvas
                      ref={sigCanvasRef}
                      width={460}
                      height={104}
                      onPointerDown={handleSigPointerDown}
                      onPointerMove={handleSigPointerMove}
                      onPointerUp={handleSigPointerUp}
                      onPointerCancel={handleSigPointerUp}
                      className="w-full h-[64px] block touch-none cursor-crosshair"
                    />
                    <div className="pointer-events-none absolute left-2.5 right-2.5 bottom-2 border-b border-[#181715]/45 flex items-end justify-between">
                      <span className="text-[12px] font-bold text-[#181715]">X</span>
                      {!hasSigned && (
                        <span className="text-[10px] text-[#8A857C] pb-0.5">
                          {signError
                            ? 'Please sign here before purchasing'
                            : 'Sign with cursor or finger'}
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="pt-1">
                    {purchasedPayload.signatureDataUrl && (
                      <img
                        src={purchasedPayload.signatureDataUrl}
                        alt={`Signature of ${purchasedPayload.customerName}`}
                        className="h-[52px] w-auto max-w-full object-contain -mb-2 ml-4"
                      />
                    )}
                    <div className="border-b border-[#181715] flex items-center justify-between text-[11px] pb-0.5">
                      <span className="font-bold">X</span>
                      <span className="text-[10px] text-[#6D6A64]">
                        Signed by {purchasedPayload.customerName}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Verification Barcode */}
              <div className="pt-1 flex flex-col items-center">
                <svg
                  viewBox={`0 0 ${barcodeBars.reduce((a, b) => a + b, 0)} 32`}
                  preserveAspectRatio="none"
                  className="w-full h-9"
                  aria-hidden="true"
                >
                  {(() => {
                    let x = 0;
                    return barcodeBars.map((wUnit, idx) => {
                      const el =
                        idx % 2 === 0 ? (
                          <rect
                            key={idx}
                            x={x}
                            y={0}
                            width={wUnit}
                            height={32}
                            fill="#141210"
                          />
                        ) : null;
                      x += wUnit;
                      return el;
                    });
                  })()}
                </svg>
                <div className="mt-1 text-[10px] text-[#666159] tracking-[0.14em] uppercase">
                  {orderCode} · {trackingCode}
                </div>
              </div>
            </div>
          </div>

          {/* Serrated Zigzag Torn Receipt Bottom Edge */}
          <svg
            viewBox="0 0 360 12"
            preserveAspectRatio="none"
            className="w-full h-3 block -mb-2.5 text-white"
            aria-hidden="true"
          >
            <polygon
              fill="currentColor"
              points={Array.from({ length: 30 }, (_, i) => {
                const x1 = i * 12;
                const x2 = x1 + 6;
                const x3 = x1 + 12;
                return `${x1},0 ${x2},12 ${x3},0`;
              }).join(' ')}
            />
          </svg>
        </motion.div>
      </div>

      {/* Purchase / Post-Purchase Action Bar */}
      <div className="mt-3 w-full px-2 sm:px-4 flex flex-wrap items-center justify-center gap-2">
        {!purchasedPayload ? (
          <>
            <button
              type="button"
              onClick={handleCompletePurchase}
              disabled={selectedItems.length === 0}
              className="sims4-btn-confirm flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-full text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-45 whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Purchase {formatUsd(pricing.totalCharged)}</span>
            </button>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="sims4-btn px-4 py-2.5 min-h-[44px] rounded-full text-xs font-bold text-slate-700 cursor-pointer whitespace-nowrap"
              >
                Not Now
              </button>
            )}
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                if (placedOrderId) onViewOnRack(placedOrderId);
              }}
              className="sims4-btn-confirm flex-1 min-w-[180px] inline-flex items-center justify-center gap-1.5 px-5 py-2.5 min-h-[44px] rounded-full text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap"
            >
              <Tag className="w-4 h-4" />
              <span>Track on Order Rack</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadReceiptPng}
              disabled={downloadingPng}
              className="sims4-btn inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-full text-xs font-bold text-[#0F172A] cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              {downloadingPng ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>{downloadingPng ? 'Saved' : 'Save Receipt'}</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
};
