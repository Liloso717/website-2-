import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Eraser,
  PenTool,
  Printer,
  ShoppingBag,
  Tag,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  BackdropOption,
  EquippedItem,
  SuitColorway,
} from '../types/wardrobe';
import { BASE_FIGURE_PRICE, getItemById } from '../data/wardrobe';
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
}

interface ReceiptLineItem {
  key: string;
  itemId: string | null;
  name: string;
  variant: string;
  house: string;
  price: number;
}

interface OutfitReceiptPrinterProps {
  colorway: SuitColorway;
  backdrop: BackdropOption;
  equippedItems: EquippedItem[];
  onOrderPlaced: (payload: CompletedReceiptPayload) => string;
  onViewOnRack: (orderId: string) => void;
  onCancel?: () => void;
}

const CATEGORY_HOUSES: Record<string, string> = {
  bling: 'Mrbiggs717o Vault',
  shades: 'TheWclubbiggs Optics',
  headwear: 'Crown & Brim Atelier',
  fits: 'Urban Legendz Couture',
  props: 'TheWclubbiggs Studio Props',
};

const CARRIER_OPTIONS = [
  'UPS Next Day Air',
  'FedEx Priority Vault',
  'DHL Express Air',
  'USPS Priority Express',
];

function generateReceiptNumber(): string {
  return String(Math.floor(700000 + Math.random() * 299999));
}

function formatReceiptTimestamp(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const yyyy = d.getFullYear();
  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${mm}/${dd}/${yyyy} ${hours}:${minutes} ${ampm}`;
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

export const OutfitReceiptPrinter: React.FC<OutfitReceiptPrinterProps> = ({
  colorway,
  backdrop,
  equippedItems,
  onOrderPlaced,
  onViewOnRack,
  onCancel,
}) => {
  const haptics = useHaptics();
  const [receiptNo] = useState<string>(() => generateReceiptNumber());
  const [printedAt] = useState<Date>(() => new Date());

  // Build itemized invoice lines from the equipped clothing, jewelry & custom studio finish
  const allLineItems = useMemo<ReceiptLineItem[]>(() => {
    const pieceLines: ReceiptLineItem[] = [];
    for (const eq of equippedItems) {
      const meta = getItemById(eq.itemId);
      if (!meta) continue;
      pieceLines.push({
        key: eq.instanceId,
        itemId: meta.id,
        name: meta.name,
        variant: meta.category.charAt(0).toUpperCase() + meta.category.slice(1),
        house: CATEGORY_HOUSES[meta.category] || 'TheWclubbiggs Vault',
        price: meta.price,
      });
    }

    if (pieceLines.length === 0) {
      pieceLines.push({
        key: 'base-model',
        itemId: null,
        name: `Mrbiggs717o Studio Edition`,
        variant: `${colorway.name} · ${backdrop.name}`,
        house: 'TheWclubbiggs Atelier',
        price: BASE_FIGURE_PRICE,
      });
    }

    if (colorway.price > 0) {
      pieceLines.push({
        key: `colorway-${colorway.id}`,
        itemId: null,
        name: `${colorway.name} Dye Finish`,
        variant: 'Tailoring Colorway',
        house: 'TheWclubbiggs Atelier',
        price: colorway.price,
      });
    }

    if (backdrop.price > 0) {
      pieceLines.push({
        key: `backdrop-${backdrop.id}`,
        itemId: null,
        name: `${backdrop.name} Set`,
        variant: backdrop.editionLabel,
        house: 'TheWclubbiggs Studio',
        price: backdrop.price,
      });
    }

    return pieceLines;
  }, [colorway.id, colorway.name, colorway.price, backdrop.id, backdrop.name, backdrop.editionLabel, backdrop.price, equippedItems]);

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

  // Shipping destination & recipient details
  const [customerName, setCustomerName] = useState('Mrbiggs 717o');
  const [shippingDestination, setShippingDestination] = useState(
    'Atlanta, GA 30308'
  );
  const [shippingCarrier, setShippingCarrier] = useState(CARRIER_OPTIONS[0]);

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

  const invoiceTotal = useMemo(() => {
    const totalCents = selectedItems.reduce(
      (sum, item) => sum + Math.round((Number(item.price) || 0) * 100),
      0
    );
    return totalCents / 100;
  }, [selectedItems]);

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

    const signName = customerName.trim() || 'Mrbiggs 717o';
    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2 + 4);
    ctx.rotate(-0.045);
    ctx.fillStyle = '#141210';
    ctx.font = '700 54px "Caveat", cursive';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(signName, 0, 0);

    // Subtle handwritten ink underline flourish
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
    const cleanCustomer = customerName.trim() || 'Mrbiggs 717o';
    const cleanDest = shippingDestination.trim() || 'Atlanta, GA 30308';
    const trackingCode = `1Z-717-WCB-${receiptNo.slice(-4)}`;

    const payload: CompletedReceiptPayload = {
      receiptNo,
      customerName: cleanCustomer,
      shippingDestination: cleanDest,
      shippingCarrier,
      trackingCode,
      orderDate: formatShortOrderDate(printedAt),
      purchasedItemIds: selectedItems
        .map((i) => i.itemId)
        .filter((id): id is string => Boolean(id)),
      purchasedItemNames: selectedItems.map((i) => i.name),
      totalAmount: invoiceTotal,
      signatureDataUrl: sigDataUrl,
      signatureText: cleanCustomer,
    };

    haptics.triggerBuy();
    soundEngine.playStamp();
    window.setTimeout(() => soundEngine.playReceiptPrint(), 110);
    const createdId = onOrderPlaced(payload);
    setPlacedOrderId(createdId);
    setPurchasedPayload(payload);
  };

  /**
   * Renders a crisp high-res PNG of the thermal receipt (items, costs, destination,
   * buyer's drawn signature, barcode, and "tyyy <333" sign-off) for saving.
   */
  const handleDownloadReceiptPng = async () => {
    if (!purchasedPayload) return;
    setDownloadingPng(true);
    try {
      const width = 760;
      const itemBlockHeight = selectedItems.length * 98;
      const height = 940 + itemBlockHeight;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Pure crisp white thermal paper background (zero beige)
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);

      const pad = 54;
      let y = 78;

      // Header
      ctx.fillStyle = '#181715';
      ctx.font = '700 40px "Space Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText("MRBIGGS'S WARDROBE", width / 2, y);

      y += 42;
      ctx.font = '400 22px "Space Mono", monospace';
      ctx.fillStyle = '#383632';
      ctx.fillText(purchasedPayload.shippingDestination, width / 2, y);
      y += 32;
      ctx.fillText(formatReceiptTimestamp(printedAt), width / 2, y);
      y += 32;
      ctx.fillText(`Receipt #${purchasedPayload.receiptNo}`, width / 2, y);

      // Dashed rule
      y += 34;
      ctx.save();
      ctx.setLineDash([10, 8]);
      ctx.strokeStyle = '#8F8B82';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(width - pad, y);
      ctx.stroke();
      ctx.restore();

      // Itemized rows
      y += 46;
      for (const item of selectedItems) {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#181715';
        ctx.font = '400 24px "Space Mono", monospace';
        ctx.fillText(item.name.slice(0, 28), pad, y);

        ctx.textAlign = 'right';
        ctx.fillText(`$${item.price.toLocaleString()}`, width - pad, y);

        y += 28;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#6D6A64';
        ctx.font = '400 18px "Space Mono", monospace';
        ctx.fillText(item.variant, pad, y);
        y += 24;
        ctx.fillText(item.house, pad, y);
        y += 44;
      }

      // Items count + TOTAL
      ctx.fillStyle = '#181715';
      ctx.font = '400 23px "Space Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('ITEMS', pad, y);
      ctx.textAlign = 'right';
      ctx.fillText(String(selectedItems.length), width - pad, y);

      y += 44;
      ctx.font = '700 34px "Space Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('TOTAL', pad, y);
      ctx.textAlign = 'right';
      ctx.fillText(`$${purchasedPayload.totalAmount.toLocaleString()}`, width - pad, y);

      // Dashed rule before shipping & signature
      y += 34;
      ctx.save();
      ctx.setLineDash([10, 8]);
      ctx.strokeStyle = '#8F8B82';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(width - pad, y);
      ctx.stroke();
      ctx.restore();

      // Shipping destination block
      y += 38;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#6D6A64';
      ctx.font = '700 17px "Space Mono", monospace';
      ctx.fillText('SHIPPING TO', pad, y);
      ctx.textAlign = 'right';
      ctx.fillText('STAGE 1 · PLACED & PROCESSED', width - pad, y);

      y += 28;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#181715';
      ctx.font = '700 21px "Space Mono", monospace';
      ctx.fillText(purchasedPayload.customerName, pad, y);
      y += 26;
      ctx.font = '400 20px "Space Mono", monospace';
      ctx.fillText(purchasedPayload.shippingDestination, pad, y);
      y += 26;
      ctx.fillStyle = '#55524C';
      ctx.font = '400 17px "Space Mono", monospace';
      ctx.fillText(
        `${purchasedPayload.shippingCarrier} · ${purchasedPayload.trackingCode}`,
        pad,
        y
      );

      // Signature block
      y += 46;
      ctx.fillStyle = '#6D6A64';
      ctx.font = '700 16px "Space Mono", monospace';
      ctx.fillText('AUTHORIZED SIGNATURE', pad, y);

      if (purchasedPayload.signatureDataUrl) {
        const sigImg = new Image();
        await new Promise<void>((resolve) => {
          sigImg.onload = () => resolve();
          sigImg.onerror = () => resolve();
          sigImg.src = purchasedPayload.signatureDataUrl;
        });
        ctx.drawImage(sigImg, pad + 24, y + 6, 360, 82);
      }

      y += 92;
      ctx.fillStyle = '#181715';
      ctx.font = '700 22px "Space Mono", monospace';
      ctx.fillText('X', pad, y - 4);
      ctx.strokeStyle = '#181715';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pad + 24, y);
      ctx.lineTo(width - pad, y);
      ctx.stroke();

      // Barcode
      y += 38;
      const totalBarUnits = barcodeBars.reduce((a, b) => a + b, 0);
      const barcodeWidth = width - pad * 2;
      const unitW = barcodeWidth / totalBarUnits;
      let bx = pad;
      ctx.fillStyle = '#141210';
      barcodeBars.forEach((wUnit, idx) => {
        const bw = wUnit * unitW;
        if (idx % 2 === 0) {
          ctx.fillRect(bx, y, Math.max(2, bw), 84);
        }
        bx += bw;
      });

      y += 120;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#2B2926';
      ctx.font = '400 22px "Space Mono", monospace';
      ctx.fillText('tyyy <333', width / 2, y);

      // Serrated bottom teeth
      const toothW = 24;
      const toothH = 12;
      ctx.fillStyle = '#E5E7EB';
      for (let tx = 0; tx < width; tx += toothW) {
        ctx.beginPath();
        ctx.moveTo(tx, height);
        ctx.lineTo(tx + toothW / 2, height - toothH);
        ctx.lineTo(tx + toothW, height);
        ctx.closePath();
        ctx.fill();
      }

      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = url;
      link.download = `mrbiggs-receipt-${purchasedPayload.receiptNo}.png`;
      link.click();
      soundEngine.playShutter();
    } finally {
      setDownloadingPng(false);
    }
  };

  return (
    <div className="w-full max-w-[410px] flex flex-col items-center">
      {/* Sleek Thermal Receipt Printer Slot */}
      <div className="w-full px-3">
        <div className="h-5 w-full rounded-t-xl bg-gradient-to-b from-[#2B2F36] to-[#17191D] border border-white/15 shadow-md flex items-center justify-between px-3.5">
          <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular uppercase tracking-wider text-slate-300">
            <Printer className="w-3 h-3 text-emerald-400" />
            <span>
              {purchasedPayload ? 'Receipt Printed' : 'Thermal Invoice Printer'}
            </span>
          </div>
          <span className="font-mono-tabular text-[10px] text-slate-400">
            #{receiptNo}
          </span>
        </div>
        {/* Dark Paper Slot Recess */}
        <div className="h-2 w-full bg-[#090A0C] shadow-inner" />
      </div>

      {/* Animated Printing Thermal Paper Slip */}
      <div className="w-full px-5 -mt-1 overflow-hidden pb-2">
        <motion.div
          initial={{ y: -120, opacity: 0.4 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.58, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full bg-white text-[#0B0D12] shadow-[0_14px_34px_rgba(15,23,42,0.18)] border-x border-slate-200"
        >
          {/* Paper Roll Content */}
          <div className="px-5 sm:px-6 pt-6 pb-5 font-mono-tabular">
            {/* Store Header (matching attached thermal receipt design) */}
            <div className="text-center">
              <h3 className="text-[19px] sm:text-[21px] font-bold tracking-[0.06em] text-[#141210] uppercase">
                MRBIGGS&apos;S WARDROBE
              </h3>
              <p className="mt-1.5 text-[12px] text-[#3E3C37] leading-snug">
                {shippingDestination.trim() || 'Atlanta, GA · TheWclubbiggs'}
              </p>
              <p className="text-[12px] text-[#3E3C37] leading-snug">
                {formatReceiptTimestamp(printedAt)}
              </p>
              <p className="text-[12px] text-[#3E3C37] leading-snug">
                Receipt #{receiptNo}
              </p>
            </div>

            {/* Dashed Thermal Rule */}
            <div className="my-4 border-t-[1.5px] border-dashed border-[#8E897F]" />

            {/* Itemized Paired Outfit List */}
            <div className="space-y-3.5 max-h-[210px] overflow-y-auto pr-1">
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
                    <div className="flex items-start justify-between gap-2 text-[13px] leading-snug">
                      <label className="flex items-start gap-2 min-w-0 cursor-pointer">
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
                        <span className="text-[#141210] font-normal truncate">
                          {line.name}
                        </span>
                      </label>
                      <span className="text-[#141210] shrink-0">
                        ${line.price.toLocaleString()}
                      </span>
                    </div>
                    <div
                      className={`text-[11px] text-[#736F68] leading-tight mt-0.5 ${
                        !purchasedPayload ? 'pl-5' : ''
                      }`}
                    >
                      <p>{line.variant}</p>
                      <p>{line.house}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Items Count & Bold TOTAL */}
            <div className="mt-4 pt-3 border-t border-dashed border-[#C7C2B8]">
              <div className="flex items-center justify-between text-[13px] text-[#181715]">
                <span>ITEMS</span>
                <span>{selectedItems.length}</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[20px] font-bold text-[#141210]">
                <span>TOTAL</span>
                <span>${invoiceTotal.toLocaleString()}</span>
              </div>
            </div>

            {/* Dashed Divider Before Destination & Signature */}
            <div className="my-3.5 border-t-[1.5px] border-dashed border-[#8E897F]" />

            {/* WHERE IT'S GOING (Shipping Destination) */}
            {!purchasedPayload ? (
              <div className="space-y-2 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="font-bold uppercase tracking-wider text-[#5A564E]">
                    Ship To / Where It&apos;s Going
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Recipient name"
                    aria-label="Recipient name"
                    className="w-full px-2.5 py-1.5 bg-white border border-[#D4CFC4] rounded text-[12px] text-[#141210] focus:outline-none focus:border-[#141210]"
                  />
                  <input
                    type="text"
                    value={shippingDestination}
                    onChange={(e) => setShippingDestination(e.target.value)}
                    placeholder="Street, City, State ZIP"
                    aria-label="Shipping destination"
                    className="w-full px-2.5 py-1.5 bg-white border border-[#D4CFC4] rounded text-[12px] text-[#141210] focus:outline-none focus:border-[#141210]"
                  />
                  <select
                    value={shippingCarrier}
                    onChange={(e) => setShippingCarrier(e.target.value)}
                    aria-label="Shipping carrier"
                    className="w-full px-2.5 py-1.5 bg-white border border-[#D4CFC4] rounded text-[12px] text-[#141210] focus:outline-none focus:border-[#141210]"
                  >
                    {CARRIER_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <div className="relative text-[12px] space-y-0.5">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#6D6A64]">
                  <span>SHIPPING TO</span>
                  <span className="font-handwritten text-lg leading-none text-[#0D2F8A] bg-[#7CF5B5]/60 border border-[#0D2F8A] px-1.5 py-0.5 -rotate-3">
                    placed &amp; processed
                  </span>
                </div>
                <p className="font-bold text-[#141210]">
                  {purchasedPayload.customerName}
                </p>
                <p className="text-[#2E2C28]">
                  {purchasedPayload.shippingDestination}
                </p>
                <p className="text-[11px] text-[#6D6A64]">
                  {purchasedPayload.shippingCarrier} · {purchasedPayload.trackingCode}
                </p>
              </div>
            )}

            {/* USER'S SIGNATURE */}
            <div className="mt-3.5">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#5A564E] mb-1">
                <span>Authorized Signature</span>
                {!purchasedPayload && (
                  <div className="flex items-center gap-2">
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
                  className={`relative rounded border ${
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

            {/* Authentic High-Contrast Barcode + "tyyy <333" Sign-Off */}
            <div className="mt-4 flex flex-col items-center">
              <svg
                viewBox={`0 0 ${barcodeBars.reduce((a, b) => a + b, 0)} 38`}
                preserveAspectRatio="none"
                className="w-full h-11"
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
                          height={38}
                          fill="#141210"
                        />
                      ) : null;
                    x += wUnit;
                    return el;
                  });
                })()}
              </svg>
              <p className="mt-2 text-[12px] text-[#3E3C37]">tyyy &lt;333</p>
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
      <div className="mt-3 w-full px-4 flex flex-wrap items-center justify-center gap-2">
        {!purchasedPayload ? (
          <>
            <button
              type="button"
              onClick={handleCompletePurchase}
              disabled={selectedItems.length === 0}
              className="sims4-btn-confirm flex-1 min-w-[190px] inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-full text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-45 whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Purchase ${invoiceTotal.toLocaleString()}</span>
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
