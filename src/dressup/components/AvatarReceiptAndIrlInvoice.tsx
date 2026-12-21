import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Printer,
  Receipt,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
} from 'lucide-react';
import { motion } from 'motion/react';
import { SuitColorway, WardrobeItem } from '../types/wardrobe';
import { getItemPartnerListing } from '../data/wardrobe';
import { ItemArtwork } from './ItemArtwork';
import { SizeMeasurementsCard } from './SizeMeasurementsCard';
import { soundEngine } from '../utils/sound';
import { useHaptics } from '../hooks/useHaptics';
import {
  CompletedReceiptPayload,
  formatUsd,
  ReceiptCatalogLineInput,
} from './OutfitReceiptPrinter';
import {
  formatWs,
  getColorwayWCost,
  getItemWCost,
  getItemWTier,
} from '../utils/virtualWallet';

const DEMO_RECEIPT_ADDRESS = '717 Demo Ave, Suite 100, Sample City, TN 00000';
const DEMO_RECEIPT_PHONE = '(555) 014-7170 (Demo)';

function generateDocNumber(prefix: string): string {
  const num = Math.floor(700000 + Math.random() * 299999);
  return `${prefix}-${num}`;
}

function formatShortDate(d: Date): string {
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
}

function buildBarcodeBars(seedStr: string): number[] {
  const bars: number[] = [];
  let seed = 2026;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) % 99991;
  }
  for (let i = 0; i < 58; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    bars.push(i % 2 === 0 ? (seed % 3) + 1 : (seed % 2) + 1);
  }
  return bars;
}

function AsciiRule({ char }: { char: '=' | '-' }) {
  return (
    <div
      aria-hidden="true"
      className="w-full overflow-hidden whitespace-nowrap select-none font-mono text-[12px] sm:text-[13px] leading-[1.1] tracking-[0.02em] text-[#181715]"
    >
      {char.repeat(96)}
    </div>
  );
}

/* ============================================================================
 * 1. AVATAR VIRTUAL W'S RECEIPT
 * ============================================================================ */

export interface AvatarVirtualWsReceiptProps {
  colorway: SuitColorway;
  catalogLines: ReceiptCatalogLineInput[];
  hasEquippedItems: boolean;
  memberDisplayName?: string;
  availableWs: number;
  ownedAvatarItemIds: string[];
  lastUnlockedIds?: string[];
  lastUnlockedCostWs?: number;
  onUnlockAvatarItems?: (itemIds: string[], totalCostWs: number) => boolean;
  onClaimBonusWs?: () => void;
  onOpenIrlInvoice: () => void;
  onBackToShop: () => void;
}

interface VirtualReceiptLine {
  key: string;
  unlockId: string;
  name: string;
  brand: string;
  tierLabel: string;
  wCost: number;
  isOwned: boolean;
}

export const AvatarVirtualWsReceipt: React.FC<AvatarVirtualWsReceiptProps> = ({
  colorway,
  catalogLines,
  hasEquippedItems,
  memberDisplayName,
  availableWs,
  ownedAvatarItemIds,
  lastUnlockedIds = [],
  lastUnlockedCostWs = 0,
  onUnlockAvatarItems,
  onClaimBonusWs,
  onOpenIrlInvoice,
  onBackToShop,
}) => {
  const haptics = useHaptics();
  const [receiptCode] = useState(() => generateDocNumber('WVR'));
  const [issuedAt] = useState(() => new Date());
  const [confirmedSpendWs, setConfirmedSpendWs] = useState<number>(
    lastUnlockedCostWs
  );
  const [justUnlockedBatch, setJustUnlockedBatch] = useState<boolean>(
    lastUnlockedIds.length > 0
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [downloadingPng, setDownloadingPng] = useState(false);

  const ownedSet = useMemo(
    () => new Set(ownedAvatarItemIds),
    [ownedAvatarItemIds]
  );

  const lines = useMemo<VirtualReceiptLine[]>(() => {
    const out: VirtualReceiptLine[] = catalogLines.map(({ item }) => {
      const listing = getItemPartnerListing(item);
      const tier = getItemWTier(item);
      return {
        key: `item-${item.id}`,
        unlockId: item.id,
        name: item.name,
        brand: listing.brand,
        tierLabel:
          tier === 'small'
            ? 'Small-Cost Virtual'
            : tier === 'high'
            ? 'Grail Virtual'
            : 'Mid-Tier Virtual',
        wCost: getItemWCost(item),
        isOwned: ownedSet.has(item.id),
      };
    });

    if (hasEquippedItems && colorway.price > 0) {
      const cwKey = `cw:${colorway.id}`;
      out.push({
        key: cwKey,
        unlockId: cwKey,
        name: `${colorway.name} Dye Finish`,
        brand: 'TheWclubbiggs Atelier',
        tierLabel: 'Avatar Colorway',
        wCost: getColorwayWCost(colorway.price),
        isOwned: ownedSet.has(cwKey),
      });
    }

    return out;
  }, [catalogLines, hasEquippedItems, colorway, ownedSet]);

  const [selectedUnlockIds, setSelectedUnlockIds] = useState<
    Record<string, boolean>
  >(() => {
    const init: Record<string, boolean> = {};
    for (const line of lines) {
      init[line.unlockId] = true;
    }
    return init;
  });

  useEffect(() => {
    setSelectedUnlockIds((prev) => {
      const next: Record<string, boolean> = {};
      for (const line of lines) {
        next[line.unlockId] = prev[line.unlockId] ?? true;
      }
      return next;
    });
  }, [lines]);

  useEffect(() => {
    soundEngine.playReceiptPrint();
  }, []);

  const totalFitValueWs = useMemo(
    () => lines.reduce((sum, l) => sum + l.wCost, 0),
    [lines]
  );
  const ownedLines = useMemo(() => lines.filter((l) => l.isOwned), [lines]);
  const ownedValueWs = useMemo(
    () => ownedLines.reduce((sum, l) => sum + l.wCost, 0),
    [ownedLines]
  );
  const selectedUnownedLines = useMemo(
    () =>
      lines.filter(
        (l) => !l.isOwned && selectedUnlockIds[l.unlockId] !== false
      ),
    [lines, selectedUnlockIds]
  );
  const dueNowWs = useMemo(
    () => selectedUnownedLines.reduce((sum, l) => sum + l.wCost, 0),
    [selectedUnownedLines]
  );

  const canAfford = availableWs >= dueNowWs;
  const remainingAfterWs = Math.max(0, availableWs - dueNowWs);
  const allOwned = lines.length > 0 && ownedLines.length === lines.length;
  const dateLabel = useMemo(() => formatShortDate(issuedAt), [issuedAt]);
  const barcodeBars = useMemo(
    () => buildBarcodeBars(receiptCode),
    [receiptCode]
  );
  const holderName = memberDisplayName?.trim() || 'W Club Member';

  const handleConfirmVirtualUnlock = () => {
    if (!onUnlockAvatarItems || selectedUnownedLines.length === 0) return;
    if (!canAfford) {
      setNotice(
        `Need ${formatWs(dueNowWs - availableWs)} more W's to unlock selected pieces.`
      );
      haptics.triggerTap();
      return;
    }
    const ids = selectedUnownedLines.map((l) => l.unlockId);
    const ok = onUnlockAvatarItems(ids, dueNowWs);
    if (ok) {
      setConfirmedSpendWs((prev) => prev + dueNowWs);
      setJustUnlockedBatch(true);
      setNotice(null);
      haptics.triggerBuy();
      soundEngine.playStamp();
      window.setTimeout(() => soundEngine.playReceiptPrint(), 110);
    } else {
      setNotice("Not enough W's in your virtual wallet.");
    }
  };

  const handleDownloadVirtualReceiptPng = () => {
    setDownloadingPng(true);
    try {
      const width = 820;
      const height = 1000 + lines.length * 64;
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
      let y = 62;

      const drawRule = (ruleStr: string) => {
        ctx.fillStyle = '#181715';
        ctx.font = '400 20px "Space Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(ruleStr, width / 2, y);
      };

      drawRule(eqRule);
      y += 40;

      ctx.fillStyle = '#0D2F8A';
      ctx.font = '700 25px "Space Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText("THEWCLUBBIGGS® · AVATAR W'S RECEIPT", width / 2, y);
      y += 30;

      ctx.fillStyle = '#2B2926';
      ctx.font = '400 20px "Space Mono", monospace';
      ctx.fillText("Virtual Closet Transaction (W's)", width / 2, y);
      y += 26;

      ctx.fillStyle = '#5C5851';
      ctx.font = '400 15px "Space Mono", monospace';
      ctx.fillText(`${DEMO_RECEIPT_ADDRESS} · TEL: ${DEMO_RECEIPT_PHONE}`, width / 2, y);
      y += 28;

      drawRule(eqRule);
      y += 36;

      ctx.font = '400 18px "Space Mono", monospace';
      ctx.fillStyle = '#181715';
      ctx.textAlign = 'left';
      ctx.fillText(`Receipt #: ${receiptCode}`, pad, y);
      ctx.textAlign = 'right';
      ctx.fillText(`Date: ${dateLabel}`, width - pad, y);
      y += 30;

      ctx.textAlign = 'left';
      ctx.fillText(`Member: ${holderName}`, pad, y);
      ctx.textAlign = 'right';
      ctx.fillText("Wallet: Virtual W's", width - pad, y);
      y += 30;

      ctx.textAlign = 'left';
      ctx.fillStyle = '#0F5A36';
      ctx.fillText('Delivery: Instant Digital Avatar Closet', pad, y);

      y += 32;
      drawRule(dashRule);
      y += 30;

      ctx.fillStyle = '#181715';
      ctx.font = '700 18px "Space Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('VIRTUAL ITEM', pad, y);
      ctx.textAlign = 'center';
      ctx.fillText('STATUS', width - 220, y);
      ctx.textAlign = 'right';
      ctx.fillText("W'S", width - pad, y);

      y += 24;
      drawRule(dashRule);
      y += 34;

      for (const line of lines) {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#181715';
        ctx.font = '700 17px "Space Mono", monospace';
        ctx.fillText(line.name.slice(0, 30), pad, y);

        ctx.textAlign = 'center';
        ctx.fillStyle = line.isOwned ? '#0F5A36' : '#6D6A64';
        ctx.font = '700 15px "Space Mono", monospace';
        ctx.fillText(line.isOwned ? 'OWNED' : 'LOCKED', width - 220, y);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#0D2F8A';
        ctx.font = '700 17px "Space Mono", monospace';
        ctx.fillText(formatWs(line.wCost), width - pad, y);

        y += 22;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#6D6A64';
        ctx.font = '400 14px "Space Mono", monospace';
        ctx.fillText(`${line.brand} · ${line.tierLabel}`, pad, y);
        y += 40;
      }

      drawRule(dashRule);
      y += 34;

      const drawSummaryRow = (label: string, value: string, bold = false) => {
        ctx.fillStyle = '#181715';
        ctx.font = bold
          ? '700 21px "Space Mono", monospace'
          : '400 18px "Space Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(label, pad, y);
        ctx.textAlign = 'right';
        ctx.fillText(value, width - pad, y);
        y += bold ? 36 : 30;
      };

      drawSummaryRow("Fit Virtual Value:", formatWs(totalFitValueWs));
      drawSummaryRow("Owned in Closet:", formatWs(ownedValueWs));
      if (confirmedSpendWs > 0) {
        drawSummaryRow("W's Spent This Session:", formatWs(confirmedSpendWs));
      }
      drawSummaryRow("Due Now:", formatWs(dueNowWs));
      y -= 4;
      drawRule(dashRule);
      y += 36;
      drawSummaryRow("REMAINING W'S BALANCE:", formatWs(availableWs), true);

      drawRule(eqRule);
      y += 40;

      ctx.textAlign = 'center';
      ctx.fillStyle = '#0D2F8A';
      ctx.font = '700 19px "Space Mono", monospace';
      ctx.fillText(
        allOwned
          ? 'VERIFIED · FULL FIT UNLOCKED IN AVATAR CLOSET'
          : "THEWCLUBBIGGS® VIRTUAL W'S RECEIPT",
        width / 2,
        y
      );

      // Barcode
      y += 44;
      const totalBarUnits = barcodeBars.reduce((a, b) => a + b, 0);
      const barcodeWidth = width - pad * 2;
      const unitW = barcodeWidth / totalBarUnits;
      let bx = pad;
      ctx.fillStyle = '#141210';
      barcodeBars.forEach((wUnit, idx) => {
        const bw = wUnit * unitW;
        if (idx % 2 === 0) {
          ctx.fillRect(bx, y, Math.max(2, bw), 64);
        }
        bx += bw;
      });

      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = url;
      link.download = `thewclubbiggs-virtual-${receiptCode.toLowerCase()}.png`;
      link.click();
      soundEngine.playShutter();
    } finally {
      setDownloadingPng(false);
    }
  };

  return (
    <div className="w-full max-w-[560px] flex flex-col items-center">
      {/* Thermal Virtual Receipt Printer Slot */}
      <div className="w-full px-1 sm:px-2">
        <div className="h-7 w-full rounded-t-lg bg-gradient-to-b from-[#0D2F8A] to-[#081C54] border border-white/15 shadow-md flex items-center justify-between px-3">
          <div className="flex items-center gap-1.5 text-[12px] font-mono uppercase tracking-wider text-[#8CF7BE] min-w-0">
            <Printer className="w-3 h-3 shrink-0" />
            <span className="truncate">
              {allOwned || justUnlockedBatch
                ? "Virtual W's Receipt Verified"
                : "Avatar Mode · Virtual W's Receipt"}
            </span>
          </div>
          <span className="font-mono tabular-nums text-[12px] text-white/85 shrink-0">
            {receiptCode}
          </span>
        </div>
        <div className="h-1.5 w-full bg-[#061133] shadow-inner" />
      </div>

      {/* Animated Printed Virtual W's Receipt */}
      <div className="w-full px-2 sm:px-4 -mt-0.5 overflow-hidden pb-2">
        <motion.div
          initial={{ y: -72, opacity: 0.45 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.46, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full bg-white text-[#141210] shadow-[0_14px_34px_rgba(13,47,138,0.14)] border-x border-slate-200"
        >
          <div className="px-3.5 sm:px-6 pt-5 pb-5 font-mono tabular-nums text-[13px] sm:text-[13px] leading-[1.45] text-[#141210]">
            <AsciiRule char="=" />
            <div className="py-2.5 text-center space-y-0.5">
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-[#EFF5FF] border border-[#0D2F8A]/25 text-[#0D2F8A] text-[11px] font-bold uppercase tracking-[0.14em] mb-1">
                <Sparkles className="w-3 h-3" />
                <span>Virtual Currency Receipt</span>
              </div>
              <h3 className="text-[13px] sm:text-[15px] font-bold tracking-[0.06em] uppercase text-[#111111]">
                THEWCLUBBIGGS® · AVATAR W&apos;S
              </h3>
              <p className="text-[13px] sm:text-[13px] font-semibold tracking-[0.04em] text-[#2F2D29]">
                Digital Closet Receipt
              </p>
              <p className="text-[12px] text-[#5C5851] pt-0.5">
                {DEMO_RECEIPT_ADDRESS} · {DEMO_RECEIPT_PHONE}
              </p>
            </div>
            <AsciiRule char="=" />

            {/* Receipt Metadata (Demo Address & Phone) */}
            <div className="py-2.5 space-y-1">
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-x-3 gap-y-0.5">
                <div className="min-w-0 break-words">
                  <span className="text-[#5C5851]">Receipt #: </span>
                  <span className="font-bold text-[#111111]">{receiptCode}</span>
                </div>
                <div className="min-w-0 min-[420px]:text-right break-words">
                  <span className="text-[#5C5851]">Date: </span>
                  <span className="text-[#111111]">{dateLabel}</span>
                </div>
              </div>
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-x-3 gap-y-0.5">
                <div className="min-w-0 break-words">
                  <span className="text-[#5C5851]">Member: </span>
                  <span className="font-semibold text-[#111111]">
                    {holderName}
                  </span>
                </div>
                <div className="min-w-0 min-[420px]:text-right break-words">
                  <span className="text-[#5C5851]">Currency: </span>
                  <span className="font-bold text-[#0D2F8A]">Virtual W&apos;s</span>
                </div>
              </div>
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-x-3 gap-y-0.5 text-[12px]">
                <div className="min-w-0 break-words">
                  <span className="text-[#5C5851]">Demo Addr: </span>
                  <span className="text-[#111111]">404 Sample Ln, Demo City, TN 00000</span>
                </div>
                <div className="min-w-0 min-[420px]:text-right break-words">
                  <span className="text-[#5C5851]">Tel: </span>
                  <span className="text-[#111111]">(555) 019-2834 (Demo)</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1 text-[12px] pt-0.5">
                <span className="text-[#5C5851]">
                  Delivery:{' '}
                  <strong className="text-[#111111]">
                    Instant Digital Avatar Closet
                  </strong>
                </span>
                <span className="font-bold uppercase tracking-[0.06em] text-[#0F5A36]">
                  {allOwned
                    ? '✓ Full Fit Unlocked'
                    : `${ownedLines.length}/${lines.length} Owned`}
                </span>
              </div>
            </div>

            {/* Table Header */}
            <AsciiRule char="-" />
            <div className="py-1 grid grid-cols-[minmax(0,1fr)_64px_minmax(76px,auto)] gap-2 font-bold uppercase tracking-[0.06em] text-[12px] sm:text-[13px] text-[#111111]">
              <span>VIRTUAL PIECE</span>
              <span className="text-center">STATUS</span>
              <span className="text-right">W&apos;S</span>
            </div>
            <AsciiRule char="-" />

            {/* Itemized Virtual W's Rows */}
            <div className="py-2 space-y-2.5 max-h-[260px] overflow-y-auto pr-0.5">
              {lines.map((line) => {
                const isSelected =
                  line.isOwned || selectedUnlockIds[line.unlockId] !== false;
                return (
                  <div
                    key={line.key}
                    className={`grid grid-cols-[minmax(0,1fr)_64px_minmax(76px,auto)] gap-2 items-start transition-opacity ${
                      !isSelected ? 'opacity-40' : 'opacity-100'
                    }`}
                  >
                    <label
                      className={`flex items-start gap-1.5 min-w-0 ${
                        line.isOwned ? 'cursor-default' : 'cursor-pointer'
                      }`}
                    >
                      {!line.isOwned ? (
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {
                            soundEngine.playTick();
                            setSelectedUnlockIds((prev) => ({
                              ...prev,
                              [line.unlockId]: !(prev[line.unlockId] ?? true),
                            }));
                          }}
                          className="mt-0.5 w-3.5 h-3.5 accent-[#0D2F8A] rounded-xs shrink-0 cursor-pointer"
                        />
                      ) : (
                        <Check className="w-3.5 h-3.5 mt-0.5 text-emerald-700 shrink-0" />
                      )}
                      <span className="min-w-0">
                        <span className="block font-semibold text-[#111111] leading-snug break-words">
                          {line.name}
                        </span>
                        <span className="block text-[12px] text-[#666159] leading-tight mt-0.5 break-words">
                          {line.brand} · {line.tierLabel}
                        </span>
                      </span>
                    </label>
                    <span
                      className={`text-center text-[12px] font-bold uppercase pt-0.5 ${
                        line.isOwned ? 'text-emerald-700' : 'text-[#666159]'
                      }`}
                    >
                      {line.isOwned ? 'OWNED' : 'UNLOCK'}
                    </span>
                    <span
                      className={`text-right font-bold pt-0.5 whitespace-nowrap ${
                        line.isOwned ? 'text-emerald-700' : 'text-[#0D2F8A]'
                      }`}
                    >
                      {formatWs(line.wCost)}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* W's Wallet Summary */}
            <AsciiRule char="-" />
            <div className="py-2 space-y-1 text-[13px] sm:text-[13px]">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[#3E3C37]">Fit Virtual Value:</span>
                <span className="text-[#111111] whitespace-nowrap">
                  {formatWs(totalFitValueWs)}
                </span>
              </div>
              {ownedValueWs > 0 && (
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[#3E3C37]">Already Owned:</span>
                  <span className="text-emerald-700 font-semibold whitespace-nowrap">
                    -{formatWs(ownedValueWs)}
                  </span>
                </div>
              )}
              {confirmedSpendWs > 0 && (
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[#3E3C37]">Paid This Session:</span>
                  <span className="text-[#0D2F8A] font-semibold whitespace-nowrap">
                    {formatWs(confirmedSpendWs)}
                  </span>
                </div>
              )}
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[#3E3C37]">Current W&apos;s Wallet:</span>
                <span className="font-bold text-[#0D2F8A] whitespace-nowrap">
                  {formatWs(availableWs)}
                </span>
              </div>
            </div>

            <AsciiRule char="-" />
            <div className="py-2 flex items-baseline justify-between gap-2 text-[14px] sm:text-[15.5px] font-bold">
              <span className="text-[#111111]">
                {dueNowWs > 0 ? "TOTAL DUE (W'S):" : "REMAINING BALANCE:"}
              </span>
              <span
                className={`whitespace-nowrap ${
                  dueNowWs > 0 && !canAfford
                    ? 'text-rose-600'
                    : 'text-[#0D2F8A]'
                }`}
              >
                {dueNowWs > 0 ? formatWs(dueNowWs) : formatWs(availableWs)}
              </span>
            </div>
            {dueNowWs > 0 && (
              <div className="pb-1.5 flex items-baseline justify-between gap-2 text-[12px] text-[#5C5851]">
                <span>Balance After Unlock:</span>
                <span
                  className={
                    canAfford
                      ? 'font-semibold text-emerald-700'
                      : 'font-semibold text-rose-600'
                  }
                >
                  {canAfford
                    ? formatWs(remainingAfterWs)
                    : `Short ${formatWs(dueNowWs - availableWs)}`}
                </span>
              </div>
            )}
            <AsciiRule char="=" />

            {notice && (
              <div className="mt-2.5 px-2.5 py-2 bg-rose-50 border border-rose-300 text-[13px] font-sans font-semibold text-rose-700">
                {notice}
              </div>
            )}

            {/* Verified Stamp / Status */}
            <div className="pt-3 pb-1 text-center space-y-1">
              {(allOwned || justUnlockedBatch) && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 border-2 border-emerald-700 text-emerald-800 text-[12px] font-extrabold uppercase tracking-[0.12em]">
                  <Check className="w-3.5 h-3.5" />
                  <span>Verified · Avatar Closet Receipt</span>
                </div>
              )}
              <p className="text-[13px] text-[#4C4841] font-sans">
                Want these real-life pieces? Open the{' '}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playCategorySwitch();
                    onOpenIrlInvoice();
                  }}
                  className="font-bold text-[#111111] underline underline-offset-2 cursor-pointer"
                >
                  IRL Where-to-Buy Invoice
                </button>
                .
              </p>
            </div>

            {/* Verification Barcode */}
            <div className="pt-2.5 flex flex-col items-center">
              <svg
                viewBox={`0 0 ${barcodeBars.reduce((a, b) => a + b, 0)} 28`}
                preserveAspectRatio="none"
                className="w-full h-8"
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
                          height={28}
                          fill="#141210"
                        />
                      ) : null;
                    x += wUnit;
                    return el;
                  });
                })()}
              </svg>
              <div className="mt-1 text-[12px] text-[#666159] tracking-[0.14em] uppercase">
                {receiptCode} · VIRTUAL W&apos;S
              </div>
            </div>
          </div>

          {/* Serrated Zigzag Bottom Edge */}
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

      {/* Action Buttons Below Virtual Receipt */}
      <div className="mt-3 w-full px-2 sm:px-4 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          {dueNowWs > 0 && onUnlockAvatarItems ? (
            <>
              {!canAfford && onClaimBonusWs && (
                <button
                  type="button"
                  onClick={() => {
                    onClaimBonusWs();
                    setNotice(null);
                  }}
                  className="h-11 px-4 bg-[#FAF3E1] hover:bg-[#EFE4C8] border border-[#111111]/25 text-[#111111] text-xs font-bold whitespace-nowrap cursor-pointer"
                >
                  +150 W&apos;s Bonus
                </button>
              )}
              <button
                type="button"
                onClick={handleConfirmVirtualUnlock}
                disabled={selectedUnownedLines.length === 0}
                className="flex-1 min-w-[200px] h-11 px-5 bg-[#0D2F8A] hover:bg-[#092166] disabled:opacity-45 text-white text-xs sm:text-[13px] font-bold tracking-[0.03em] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Unlock with W&apos;s · {formatWs(dueNowWs)}</span>
              </button>
            </>
          ) : null}

          <button
            type="button"
            onClick={handleDownloadVirtualReceiptPng}
            disabled={downloadingPng}
            className={`${
              dueNowWs > 0 ? '' : 'flex-1'
            } h-11 px-4 border border-[#111111]/25 hover:border-[#111111] bg-white text-[#111111] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>{downloadingPng ? 'Saving…' : "Save W's Receipt"}</span>
          </button>
        </div>

        {/* Direct Jump to IRL Where-to-Buy Invoice */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playCategorySwitch();
              haptics.triggerTap();
              onOpenIrlInvoice();
            }}
            className="flex-1 min-w-[200px] h-11 px-5 bg-[#111111] hover:bg-[#2A2825] text-white text-xs sm:text-[13px] font-bold tracking-[0.03em] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-4 h-4" />
            <span>Open IRL Where-to-Buy Invoice</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onBackToShop}
            className="h-11 px-4 border border-[#111111]/20 hover:border-[#111111] bg-white text-[#111111] text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            Avatar Shop
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. AVATAR IRL INVOICE — WHERE TO BUY
 * ============================================================================ */

export interface AvatarIrlWhereToBuyInvoiceProps {
  editionTitle: string;
  catalogLines: ReceiptCatalogLineInput[];
  selectedSizes: Record<string, string>;
  onChangeSize: (itemId: string, size: string) => void;
  clickedOutIds: Record<string, boolean>;
  onAffiliateClickOut: (itemId: string) => void;
  memberDisplayName?: string;
  onOrderPlaced: (payload: CompletedReceiptPayload) => string;
  onViewOnRack: (orderId: string) => void;
  onOpenVirtualReceipt: () => void;
  onBackToShop: () => void;
  /** 'avatar' (default) or 'irl-model' — adjusts wording for the IRL model checkout. */
  subject?: 'avatar' | 'irl-model';
}

export const AvatarIrlWhereToBuyInvoice: React.FC<
  AvatarIrlWhereToBuyInvoiceProps
> = ({
  editionTitle,
  catalogLines,
  selectedSizes,
  onChangeSize,
  clickedOutIds,
  onAffiliateClickOut,
  memberDisplayName,
  onOrderPlaced,
  onViewOnRack,
  onOpenVirtualReceipt,
  onBackToShop,
  subject = 'avatar',
}) => {
  const isIrlModel = subject === 'irl-model';
  const haptics = useHaptics();
  const [invoiceCode] = useState(() => generateDocNumber('INV-IRL'));
  const [issuedAt] = useState(() => new Date());
  const [includedIds, setIncludedIds] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const line of catalogLines) {
      init[line.item.id] = true;
    }
    return init;
  });
  const [activeRetailerFilter, setActiveRetailerFilter] =
    useState<string>('all');
  const [copiedList, setCopiedList] = useState(false);
  const [downloadingPng, setDownloadingPng] = useState(false);
  const [directOrderId, setDirectOrderId] = useState<string | null>(null);

  useEffect(() => {
    setIncludedIds((prev) => {
      const next: Record<string, boolean> = {};
      for (const line of catalogLines) {
        next[line.item.id] = prev[line.item.id] ?? true;
      }
      return next;
    });
  }, [catalogLines]);

  const dateLabel = useMemo(() => formatShortDate(issuedAt), [issuedAt]);
  const holderName = memberDisplayName?.trim() || 'W Club Member';

  const enrichedLines = useMemo(
    () =>
      catalogLines.map(({ item, qty }) => {
        const listing = getItemPartnerListing(item);
        const safeQty = Math.max(1, qty);
        const chosenSize = selectedSizes[item.id] ?? listing.sizes[0] ?? 'OS';
        return {
          item,
          qty: safeQty,
          listing,
          chosenSize,
          lineTotal: (Math.round(item.price * 100) * safeQty) / 100,
          isIncluded: includedIds[item.id] !== false,
        };
      }),
    [catalogLines, selectedSizes, includedIds]
  );

  // Retailer summary for "Where to Buy" directory strip
  const retailerSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        retailer: string;
        count: number;
        subtotal: number;
        isDirect: boolean;
        firstUrl: string;
      }
    >();
    for (const row of enrichedLines) {
      const key = row.listing.retailer;
      const existing = map.get(key);
      if (existing) {
        existing.count += row.qty;
        if (row.isIncluded) existing.subtotal += row.lineTotal;
      } else {
        map.set(key, {
          retailer: key,
          count: row.qty,
          subtotal: row.isIncluded ? row.lineTotal : 0,
          isDirect: row.listing.fulfillmentType === 'phygital-direct',
          firstUrl: row.listing.affiliateUrl,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.subtotal - a.subtotal);
  }, [enrichedLines]);

  const visibleLines = useMemo(
    () =>
      activeRetailerFilter === 'all'
        ? enrichedLines
        : enrichedLines.filter(
            (r) => r.listing.retailer === activeRetailerFilter
          ),
    [enrichedLines, activeRetailerFilter]
  );

  const selectedRows = useMemo(
    () => enrichedLines.filter((r) => r.isIncluded),
    [enrichedLines]
  );
  const directRows = useMemo(
    () =>
      selectedRows.filter(
        (r) => r.listing.fulfillmentType === 'phygital-direct'
      ),
    [selectedRows]
  );
  const partnerRows = useMemo(
    () =>
      selectedRows.filter(
        (r) => r.listing.fulfillmentType !== 'phygital-direct'
      ),
    [selectedRows]
  );

  const estimatedIrlTotal = useMemo(
    () => selectedRows.reduce((sum, r) => sum + r.lineTotal, 0),
    [selectedRows]
  );
  const directHouseTotal = useMemo(
    () => directRows.reduce((sum, r) => sum + r.lineTotal, 0),
    [directRows]
  );
  const partnerTotal = useMemo(
    () => partnerRows.reduce((sum, r) => sum + r.lineTotal, 0),
    [partnerRows]
  );

  const handleCopyWhereToBuyList = async () => {
    const header = [
      `THEWCLUBBIGGS® — IRL WHERE-TO-BUY INVOICE (DEMO)`,
      `${DEMO_RECEIPT_ADDRESS} | Tel: ${DEMO_RECEIPT_PHONE}`,
      `Invoice #: ${invoiceCode} | Date: ${dateLabel} | Styled Fit: ${editionTitle}`,
      `--------------------------------------------------`,
    ];
    const body = selectedRows.map(
      (r, idx) =>
        `${String(idx + 1).padStart(2, '0')}. ${r.item.name} (${r.listing.brand}) — Size ${r.chosenSize} — ${formatUsd(r.lineTotal)}\n    Where to Buy: ${r.listing.retailer} (${r.listing.stockLabel})\n    Link: ${r.listing.affiliateUrl}`
    );
    const footer = [
      `--------------------------------------------------`,
      `Est. IRL Retail Total (${selectedRows.length} pieces): ${formatUsd(estimatedIrlTotal)}`,
    ];
    try {
      await navigator.clipboard.writeText([...header, ...body, ...footer].join('\n'));
      setCopiedList(true);
      soundEngine.playTick();
      haptics.triggerTap();
      window.setTimeout(() => setCopiedList(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted iframes
    }
  };

  const handleLogDirectItemsToRack = () => {
    if (selectedRows.length === 0) return;
    const rowsToLog = directRows.length > 0 ? directRows : selectedRows;
    const totalToLog = rowsToLog.reduce((sum, r) => sum + r.lineTotal, 0);
    const retailers = Array.from(
      new Set(rowsToLog.map((r) => r.listing.retailer))
    );
    const payload: CompletedReceiptPayload = {
      receiptNo: invoiceCode,
      customerName: holderName,
      shippingDestination: DEMO_RECEIPT_ADDRESS,
      shippingCarrier: 'Retailer Direct Shipping',
      trackingCode: `IRL-${invoiceCode.slice(-6)}`,
      orderDate: dateLabel,
      purchasedItemIds: rowsToLog.map((r) => r.item.id),
      purchasedItemNames: rowsToLog.map((r) =>
        r.qty > 1 ? `${r.item.name} ×${r.qty}` : r.item.name
      ),
      totalAmount: totalToLog,
      signatureDataUrl: '',
      signatureText: holderName,
      paymentMethod: 'IRL Invoice Sourcing',
      partnerBrandLabel: retailers.join(' · '),
    };
    soundEngine.playStamp();
    haptics.triggerBuy();
    const createdId = onOrderPlaced(payload);
    setDirectOrderId(createdId);
  };

  const handleDownloadIrlInvoicePng = () => {
    setDownloadingPng(true);
    try {
      const width = 880;
      const height = 660 + selectedRows.length * 82;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);

      const pad = 48;
      let y = 58;

      // Top dark bar
      ctx.fillStyle = '#111111';
      ctx.fillRect(0, 0, width, 16);

      ctx.fillStyle = '#111111';
      ctx.font = '700 28px "Space Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('THEWCLUBBIGGS®', pad, y);
      ctx.textAlign = 'right';
      ctx.font = '700 18px "Space Mono", monospace';
      ctx.fillStyle = '#E85A1B';
      ctx.fillText('IRL WHERE-TO-BUY INVOICE', width - pad, y);

      y += 28;
      ctx.fillStyle = '#5C5851';
      ctx.font = '400 15px "Space Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`${isIrlModel ? 'IRL Model Fit' : 'Styled Avatar Fit'}: ${editionTitle}`, pad, y);
      ctx.textAlign = 'right';
      ctx.fillText(`${invoiceCode} · ${dateLabel}`, width - pad, y);

      y += 22;
      ctx.fillStyle = '#666159';
      ctx.font = '400 13.5px "Space Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(DEMO_RECEIPT_ADDRESS, pad, y);
      ctx.textAlign = 'right';
      ctx.fillText(`TEL: ${DEMO_RECEIPT_PHONE}`, width - pad, y);

      y += 20;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(width - pad, y);
      ctx.stroke();

      y += 32;
      ctx.fillStyle = '#111111';
      ctx.font = '400 16px "Space Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`Prepared For: ${holderName}`, pad, y);
      ctx.textAlign = 'right';
      ctx.fillText(
        `${selectedRows.length} Pieces · ${retailerSummary.length} Retailers`,
        width - pad,
        y
      );

      y += 28;
      ctx.fillStyle = '#F5F4F0';
      ctx.fillRect(pad, y, width - pad * 2, 34);
      y += 22;
      ctx.fillStyle = '#111111';
      ctx.font = '700 14px "Space Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('PIECE & BRAND', pad + 10, y);
      ctx.textAlign = 'left';
      ctx.fillText('WHERE TO BUY', width - 380, y);
      ctx.textAlign = 'right';
      ctx.fillText('EST. IRL USD', width - pad - 10, y);

      y += 34;
      for (const row of selectedRows) {
        ctx.fillStyle = '#111111';
        ctx.font = '700 16px "Space Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(row.item.name.slice(0, 26), pad + 10, y);

        ctx.fillStyle = '#0D2F8A';
        ctx.font = '700 15px "Space Mono", monospace';
        ctx.fillText(row.listing.retailer.slice(0, 20), width - 380, y);

        ctx.fillStyle = '#111111';
        ctx.font = '700 16px "Space Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(formatUsd(row.lineTotal), width - pad - 10, y);

        y += 22;
        ctx.fillStyle = '#666159';
        ctx.font = '400 13px "Space Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(
          `${row.listing.brand} · Size ${row.chosenSize} · Qty ${row.qty}`,
          pad + 10,
          y
        );
        ctx.fillText(row.listing.stockLabel, width - 380, y);

        y += 20;
        ctx.strokeStyle = '#E5E3DD';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pad, y);
        ctx.lineTo(width - pad, y);
        ctx.stroke();
        y += 32;
      }

      y += 10;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(width - pad, y);
      ctx.stroke();
      y += 38;

      ctx.fillStyle = '#111111';
      ctx.font = '700 22px "Space Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('EST. IRL TOTAL (USD):', pad, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#E85A1B';
      ctx.fillText(formatUsd(estimatedIrlTotal), width - pad, y);

      y += 42;
      ctx.fillStyle = '#5C5851';
      ctx.font = '400 14px "Space Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        'Purchase each item directly from its verified retailer listed under WHERE TO BUY.',
        width / 2,
        y
      );

      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = url;
      link.download = `thewclubbiggs-irl-invoice-${invoiceCode.toLowerCase()}.png`;
      link.click();
      soundEngine.playShutter();
    } finally {
      setDownloadingPng(false);
    }
  };

  return (
    <div className="w-full max-w-[600px] bg-white text-[#111111] border border-[#111111]/15 shadow-[0_14px_38px_rgba(17,17,17,0.08)] overflow-hidden">
      {/* Invoice Masthead (Demo Address & Phone) */}
      <div className="px-4 sm:px-6 pt-5 pb-4 border-b-2 border-[#111111] bg-[#FAF9F6]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[12px] font-mono font-bold uppercase tracking-[0.14em] text-[#E85A1B]">
              <Store className="w-3.5 h-3.5" />
              <span>IRL Sourcing Invoice · Where to Buy</span>
            </div>
            <h2 className="font-display font-extrabold text-xl sm:text-2xl tracking-[-0.02em] text-[#111111] mt-1">
              Where to Buy This Fit IRL
            </h2>
            <p className="text-xs text-[#57524A] mt-0.5">
              Real-world stores &amp; direct links for every piece{' '}
              {isIrlModel ? 'in this IRL look' : 'on your Avatar'}
            </p>
            <p className="font-mono text-[12px] text-[#666159] mt-1.5">
              {DEMO_RECEIPT_ADDRESS} · {DEMO_RECEIPT_PHONE}
            </p>
          </div>
          <div className="text-left sm:text-right font-mono tabular-nums">
            <div className="text-[13px] font-bold text-[#111111]">
              {invoiceCode}
            </div>
            <div className="text-[12px] text-[#666159]">{dateLabel}</div>
            <div className="text-[12px] text-[#666159] mt-0.5">
              For: <span className="text-[#111111] font-semibold">{holderName}</span>
            </div>
            <div className="text-[12px] text-[#666159] mt-0.5">
              (555) 019-2834 · Demo
            </div>
          </div>
        </div>
      </div>

      {/* Where to Buy Retailers Directory Strip */}
      <div className="px-4 sm:px-6 py-3 bg-[#F4F3EE] border-b border-[#111111]/12 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-mono font-bold uppercase tracking-[0.14em] text-[#57524A]">
            Verified Stores ({retailerSummary.length})
          </span>
          {activeRetailerFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setActiveRetailerFilter('all')}
              className="text-[12px] font-bold text-[#0D2F8A] underline cursor-pointer"
            >
              Show All Stores
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.playTick();
              setActiveRetailerFilter('all');
            }}
            className={`px-2.5 py-1.5 text-[13px] font-semibold border transition-colors cursor-pointer ${
              activeRetailerFilter === 'all'
                ? 'bg-[#111111] border-[#111111] text-white'
                : 'bg-white border-[#111111]/18 text-[#2F2C28] hover:border-[#111111]'
            }`}
          >
            All ({enrichedLines.length})
          </button>
          {retailerSummary.map((store) => {
            const active = activeRetailerFilter === store.retailer;
            return (
              <button
                key={store.retailer}
                type="button"
                onClick={() => {
                  soundEngine.playTick();
                  setActiveRetailerFilter(active ? 'all' : store.retailer);
                }}
                className={`px-2.5 py-1.5 text-[13px] font-semibold border transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                  active
                    ? 'bg-[#0D2F8A] border-[#0D2F8A] text-white'
                    : 'bg-white border-[#111111]/18 text-[#111111] hover:border-[#111111]'
                }`}
              >
                <span>{store.retailer}</span>
                <span
                  className={`font-mono text-[12px] ${
                    active ? 'text-[#8CF7BE]' : 'text-[#666159]'
                  }`}
                >
                  {store.count} · {formatUsd(store.subtotal)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Itemized IRL Where-to-Buy Lines */}
      <div className="divide-y divide-[#EAE8E1] max-h-[390px] overflow-y-auto">
        {visibleLines.map((row, idx) => {
          const isDirect = row.listing.fulfillmentType === 'phygital-direct';
          const wasClicked = Boolean(clickedOutIds[row.item.id]);
          return (
            <article
              key={row.item.id}
              className={`px-4 sm:px-6 py-3.5 flex items-start gap-3.5 transition-opacity ${
                !row.isIncluded ? 'opacity-45' : 'opacity-100'
              }`}
            >
              <div className="flex flex-col items-center gap-2 shrink-0 pt-0.5">
                <input
                  type="checkbox"
                  checked={row.isIncluded}
                  aria-label={`Include ${row.item.name} in IRL invoice`}
                  onChange={() => {
                    soundEngine.playTick();
                    setIncludedIds((prev) => ({
                      ...prev,
                      [row.item.id]: !(prev[row.item.id] ?? true),
                    }));
                  }}
                  className="w-3.5 h-3.5 accent-[#111111] cursor-pointer"
                />
                <div className="relative w-16 h-20 bg-[#F3F2EE] border border-[#111111]/10 p-1.5 flex items-center justify-center">
                  <span className="absolute top-0.5 left-1 font-mono text-[11px] font-bold text-[#77726A]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <ItemArtwork
                    itemId={row.item.id}
                    className="max-w-full max-h-full object-contain"
                  />
                </div>
              </div>

              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[12px] font-mono uppercase tracking-[0.08em] text-[#666159] truncate">
                      {row.listing.brand}
                    </div>
                    <h3 className="text-sm font-bold text-[#111111] leading-snug">
                      {row.item.name}
                      {row.qty > 1 ? ` ×${row.qty}` : ''}
                    </h3>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono tabular-nums text-[15px] font-extrabold text-[#111111]">
                      {formatUsd(row.lineTotal)}
                    </div>
                    <div className="text-[12px] text-[#666159]">Est. IRL</div>
                  </div>
                </div>

                {/* Explicit Where to Buy Store Banner */}
                <div className="px-2.5 py-1.5 bg-[#FAF9F5] border border-[#111111]/12 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[12px] font-mono uppercase tracking-[0.1em] text-[#666159]">
                      Where to Buy
                    </div>
                    <div className="text-xs font-bold text-[#0D2F8A] truncate">
                      {row.listing.retailer}{' '}
                      <span className="font-normal text-[#57524A]">
                        · {row.listing.stockLabel}
                      </span>
                    </div>
                  </div>
                  <a
                    href={row.listing.affiliateUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => onAffiliateClickOut(row.item.id)}
                    className={`h-8 px-3 text-[13px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors border ${
                      wasClicked
                        ? 'bg-emerald-50 border-emerald-600/40 text-emerald-800'
                        : isDirect
                        ? 'bg-[#0D2F8A] hover:bg-[#092166] border-[#0D2F8A] text-white'
                        : 'bg-[#111111] hover:bg-[#2A2825] border-[#111111] text-white'
                    }`}
                  >
                    {wasClicked ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>Opened {row.listing.retailer}</span>
                      </>
                    ) : (
                      <>
                        <span>
                          {isDirect
                            ? 'Shop TheWclubbiggs'
                            : `Buy at ${row.listing.retailer}`}
                        </span>
                        <ExternalLink className="w-3 h-3" />
                      </>
                    )}
                  </a>
                </div>

                {/* Size Selector Row */}
                {row.listing.sizes.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-[12px] font-mono uppercase tracking-[0.1em] text-[#666159] mr-1">
                      Size
                    </span>
                    {row.listing.sizes.map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => {
                          soundEngine.playTick();
                          onChangeSize(row.item.id, sz);
                        }}
                        className={`min-w-[28px] h-6 px-1.5 border text-[12px] font-mono font-semibold transition-colors cursor-pointer ${
                          row.chosenSize === sz
                            ? 'bg-[#111111] border-[#111111] text-white'
                            : 'bg-white border-[#111111]/18 text-[#3D3A35] hover:border-[#111111]'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                )}

                {row.listing.sizes.length > 0 && (
                  <SizeMeasurementsCard
                    item={row.item}
                    selectedSize={row.chosenSize}
                    theme="editorial"
                    compact
                    className="mt-1.5"
                  />
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* IRL Invoice Totals */}
      <div className="px-4 sm:px-6 py-3.5 bg-[#FAF9F6] border-t border-[#111111]/15 space-y-1.5 font-mono tabular-nums text-xs">
        {directRows.length > 0 && (
          <div className="flex items-center justify-between text-[#57524A]">
            <span>TheWclubbiggs Direct ({directRows.length} pcs):</span>
            <span className="text-[#111111] font-semibold">
              {formatUsd(directHouseTotal)}
            </span>
          </div>
        )}
        {partnerRows.length > 0 && (
          <div className="flex items-center justify-between text-[#57524A]">
            <span>Partner Retailers ({partnerRows.length} pcs):</span>
            <span className="text-[#111111] font-semibold">
              {formatUsd(partnerTotal)}
            </span>
          </div>
        )}
        <div className="pt-2 border-t border-[#111111]/15 flex items-baseline justify-between">
          <span className="text-[13px] font-bold text-[#111111] uppercase">
            Est. IRL Total ({selectedRows.length} pcs)
          </span>
          <span className="text-lg font-extrabold text-[#E85A1B]">
            {formatUsd(estimatedIrlTotal)}
          </span>
        </div>
        <p className="font-sans text-[13px] text-[#666159] pt-0.5">
          Tap any store button above to buy that real-life garment directly from its verified retailer.
        </p>
      </div>

      {/* Footer Invoice Actions */}
      <div className="px-4 sm:px-6 py-3.5 bg-white border-t border-[#111111]/12 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadIrlInvoicePng}
            disabled={downloadingPng || selectedRows.length === 0}
            className="flex-1 min-w-[170px] h-11 px-4 bg-[#111111] hover:bg-[#2A2825] disabled:opacity-45 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>
              {downloadingPng ? 'Saving…' : 'Download IRL Invoice'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleCopyWhereToBuyList}
            disabled={selectedRows.length === 0}
            className="h-11 px-4 border border-[#111111]/25 hover:border-[#111111] bg-white text-[#111111] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            {copiedList ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700" />
                <span className="text-emerald-700">Copied Links</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Store Links</span>
              </>
            )}
          </button>

          {/* Real IRL products are paid & shipped by their store, so no rack order is faked here */}
          {isIrlModel ? null : !directOrderId ? (
            <button
              type="button"
              onClick={handleLogDirectItemsToRack}
              disabled={selectedRows.length === 0}
              className="h-11 px-3.5 border border-[#0D2F8A]/35 hover:border-[#0D2F8A] bg-[#EFF5FF] text-[#0D2F8A] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Tag className="w-3.5 h-3.5" />
              <span>Save to 3D Rack</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onViewOnRack(directOrderId)}
              className="h-11 px-3.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Tag className="w-3.5 h-3.5" />
              <span>View on 3D Rack</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playCategorySwitch();
              haptics.triggerTap();
              onOpenVirtualReceipt();
            }}
            className="flex-1 h-10 px-4 border border-[#0D2F8A]/30 hover:border-[#0D2F8A] bg-white text-[#0D2F8A] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>{isIrlModel ? 'Order summary' : "View Virtual W's Receipt"}</span>
          </button>
          <button
            type="button"
            onClick={onBackToShop}
            className="h-10 px-4 border border-[#111111]/20 hover:border-[#111111] bg-white text-[#111111] text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            {isIrlModel ? 'IRL Shop' : 'Avatar Shop'}
          </button>
        </div>
      </div>
    </div>
  );
};
