/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Copy, ExternalLink, RotateCcw, Trash2 } from 'lucide-react';

export interface CrumpleReceiptLineItem {
  label: string;
  detail?: string;
  amount: string;
}

export interface CrumpleReceiptData {
  receiptNumber: string;
  title: string;
  category: string;
  customerName: string;
  customerEmail?: string;
  dateLabel: string;
  items: CrumpleReceiptLineItem[];
  totalLabel?: string;
  totalAmount: string;
  statusLabel?: string;
  notes?: string;
}

interface CrumpleReceiptProps {
  receipt: CrumpleReceiptData;
  actionLabel?: string;
  onAction?: () => void;
  secondaryHref?: string;
  secondaryLabel?: string;
  onCrumpled?: () => void;
  compact?: boolean;
}

type ReceiptPhase = 'idle' | 'crumpling' | 'falling' | 'trashed';

/* -------------------------------------------------------------------------- */
/* Synthesised Paper Crumple + Metal Bin Thud (Web Audio API, zero assets)    */
/* -------------------------------------------------------------------------- */
let receiptAudioCtx: AudioContext | null = null;

function getReceiptAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!receiptAudioCtx) {
    receiptAudioCtx = new Ctx();
  }
  if (receiptAudioCtx.state === 'suspended') {
    receiptAudioCtx.resume().catch(() => {});
  }
  return receiptAudioCtx;
}

function playPaperCrumpleSound() {
  const ctx = getReceiptAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const duration = 0.34;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i += 1) {
      const t = i / bufferSize;
      const burstA = Math.exp(-Math.pow((t - 0.14) * 14, 2));
      const burstB = Math.exp(-Math.pow((t - 0.44) * 12, 2));
      const burstC = Math.exp(-Math.pow((t - 0.76) * 15, 2));
      const env = Math.min(1, 0.25 + burstA * 0.95 + burstB * 0.85 + burstC * 0.75) * (1 - t * 0.55);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(2400, now);
    bandpass.frequency.exponentialRampToValueAtTime(3900, now + 0.18);
    bandpass.frequency.exponentialRampToValueAtTime(1750, now + duration);
    bandpass.Q.setValueAtTime(1.8, now);

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.setValueAtTime(900, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(bandpass);
    bandpass.connect(highpass);
    highpass.connect(gain);
    gain.connect(ctx.destination);

    src.start(now);
    src.stop(now + duration);
  } catch {}
}

function playBinLandSound(intensity = 1) {
  const ctx = getReceiptAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(155 * (0.9 + intensity * 0.12), now);
    osc.frequency.exponentialRampToValueAtTime(64, now + 0.11);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16 * intensity, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);

    const noiseLen = Math.floor(ctx.sampleRate * 0.08);
    const nBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const ch = nBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i += 1) {
      ch[i] = (Math.random() * 2 - 1) * (1 - i / noiseLen);
    }
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = nBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2900, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.08 * intensity, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    nSrc.connect(bp);
    bp.connect(nGain);
    nGain.connect(ctx.destination);
    nSrc.start(now);
    nSrc.stop(now + 0.085);
  } catch {}
}

/* -------------------------------------------------------------------------- */
/* 3D Faceted Crumpled Paper Ball SVG (Lit creases + faint ink print)         */
/* -------------------------------------------------------------------------- */
function CrumpledPaperBall3D({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className={`select-none ${className}`}
      style={{
        filter:
          'drop-shadow(0 12px 16px rgba(0,0,0,0.45)) drop-shadow(0 3px 5px rgba(0,0,0,0.32))',
      }}
    >
      <defs>
        <radialGradient id="paperBallBase" cx="35%" cy="28%" r="70%">
          <stop offset="0%" stopColor="#FAF9F5" />
          <stop offset="48%" stopColor="#E9E8E1" />
          <stop offset="82%" stopColor="#CCCBC2" />
          <stop offset="100%" stopColor="#9C9C93" />
        </radialGradient>
        <linearGradient id="facetLight" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#E1E0D8" stopOpacity="0.88" />
        </linearGradient>
        <linearGradient id="facetMid" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E5E4DC" />
          <stop offset="100%" stopColor="#C1C0B7" />
        </linearGradient>
        <linearGradient id="facetDeep" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#BDBCB3" />
          <stop offset="100%" stopColor="#85857C" />
        </linearGradient>
      </defs>

      <path
        d="M58 8 L78 12 L96 22 L108 40 L112 61 L104 82 L90 99 L69 109 L45 108 L26 96 L14 78 L9 57 L16 35 L31 18 Z"
        fill="url(#paperBallBase)"
        stroke="#A6A69D"
        strokeWidth="1.2"
      />
      <polygon points="58,8 78,12 66,38 42,32" fill="url(#facetLight)" />
      <polygon points="31,18 58,8 42,32 22,42" fill="url(#facetMid)" />
      <polygon points="78,12 96,22 92,48 66,38" fill="url(#facetMid)" />
      <polygon points="96,22 108,40 112,61 92,48" fill="url(#facetDeep)" />
      <polygon points="42,32 66,38 72,66 39,62" fill="url(#facetLight)" />
      <polygon points="16,35 31,18 22,42 9,57" fill="url(#facetLight)" />
      <polygon points="22,42 42,32 39,62 18,68" fill="url(#facetMid)" />
      <polygon points="66,38 92,48 96,74 72,66" fill="url(#facetMid)" />
      <polygon points="92,48 112,61 104,82 96,74" fill="url(#facetDeep)" />
      <polygon points="39,62 72,66 64,92 34,86" fill="url(#facetMid)" />
      <polygon points="72,66 96,74 90,99 64,92" fill="url(#facetDeep)" />
      <polygon points="9,57 22,42 18,68 14,78" fill="url(#facetDeep)" />
      <polygon points="18,68 39,62 34,86 26,96" fill="url(#facetDeep)" />
      <polygon points="34,86 64,92 69,109 45,108" fill="url(#facetDeep)" />

      <path
        d="M42 32 L66 38 L72 66 L39 62 Z M66 38 L92 48 L96 74 M39 62 L34 86 L64 92 L72 66 M22 42 L42 32 M18 68 L39 62"
        stroke="rgba(52, 54, 48, 0.34)"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      <path
        d="M43 31 L65 37 M32 19 L57 9 M23 41 L41 33 M40 61 L70 65"
        stroke="rgba(255, 255, 255, 0.85)"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <g opacity="0.32" stroke="#1E3469" strokeLinecap="round">
        <line x1="46" y1="42" x2="62" y2="45" strokeWidth="1.8" />
        <line x1="45" y1="48" x2="58" y2="50" strokeWidth="1.3" />
        <line x1="72" y1="48" x2="86" y2="54" strokeWidth="1.4" />
        <line x1="42" y1="74" x2="59" y2="77" strokeWidth="1.5" />
      </g>
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* Hand-Torn Bottom Paper Edge Clip Path (Authentic Jagged Paper Tear)        */
/* -------------------------------------------------------------------------- */
const TORN_BOTTOM_CLIP =
  'polygon(0% 0%, 100% 0%, 100% 80%, 96% 85%, 92% 81%, 87% 87%, 82% 83%, 76% 89%, 70% 84%, 64% 91%, 57% 86%, 50% 93%, 44% 87%, 37% 95%, 31% 90%, 24% 97%, 18% 92%, 11% 98%, 5% 94%, 0% 99%)';

const BRUSHED_STEEL_PLATE_STYLE: React.CSSProperties = {
  backgroundColor: '#81857C',
  backgroundImage: [
    'repeating-linear-gradient(0deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 1px, rgba(0,0,0,0.055) 1px, rgba(0,0,0,0.055) 2px)',
    'linear-gradient(108deg, #62665E 0%, #999E95 16%, #747970 36%, #AEB3AA 58%, #777C73 78%, #575B53 100%)',
  ].join(', '),
  boxShadow:
    'inset 0 1px 0 rgba(255,255,255,0.42), inset 0 -1px 0 rgba(0,0,0,0.52), 0 22px 44px rgba(0,0,0,0.68)',
};

const BRUSHED_STEEL_BAR_STYLE: React.CSSProperties = {
  background:
    'linear-gradient(180deg, #D5D9D1 0%, #A9AEA5 24%, #7A7F76 58%, #474B44 88%, #2C2F2A 100%)',
  boxShadow:
    'inset 0 1px 0 rgba(255,255,255,0.62), inset 0 -1px 0 rgba(0,0,0,0.65), 0 6px 10px rgba(0,0,0,0.44)',
};

const PAPER_ROLL_CYLINDER_STYLE: React.CSSProperties = {
  background:
    'linear-gradient(180deg, #E2E1DB 0%, #F4F3EE 24%, #ECECE6 54%, #C7C6BF 80%, #7F8079 93%, #3C3E39 100%)',
  boxShadow:
    'inset 0 2px 4px rgba(255,255,255,0.65), inset 0 -8px 14px rgba(0,0,0,0.34), 0 10px 24px rgba(0,0,0,0.55)',
};

const PAPER_STRIP_STYLE: React.CSSProperties = {
  backgroundColor: '#ECEBE5',
  backgroundImage:
    'linear-gradient(180deg, #DDDCD5 0%, #ECEBE5 6%, #EEEDE7 65%, #E6E5DE 100%)',
  boxShadow:
    '-4px 0 10px rgba(0,0,0,0.26), 4px 0 10px rgba(0,0,0,0.26), inset 0 5px 8px rgba(0,0,0,0.12)',
};

/* -------------------------------------------------------------------------- */
/* Reusable TheWclubbiggs LLC Brushed-Steel Paper-Roll Receipt Dispenser      */
/* -------------------------------------------------------------------------- */
export interface PaperRollReceiptProps {
  receipt: CrumpleReceiptData;
  interactive?: boolean;
  onPaperClick?: () => void;
  paperRef?: React.RefObject<HTMLDivElement | null>;
  paperStyle?: React.CSSProperties;
  paperPhase?: ReceiptPhase;
  compact?: boolean;
}

export function TheWclubbiggsPaperRollReceipt({
  receipt,
  interactive = false,
  onPaperClick,
  paperRef,
  paperStyle,
  paperPhase = 'idle',
  compact = false,
}: PaperRollReceiptProps) {
  const handwrittenMessage = receipt.notes
    ? `"${receipt.notes.slice(0, 96)}${receipt.notes.length > 96 ? '…' : ''}"`
    : '"Thank you for booking with TheWclubbiggs LLC — your reservation is locked & confirmed."';

  return (
    <div className="relative w-full max-w-[336px] mx-auto select-none">
      {/* 1. TOP CYLINDRICAL PAPER ROLL ON MACHINED STEEL AXLE PINS */}
      <div className="relative flex items-center justify-center z-20 -mb-[2px]">
        {/* Left Machined Steel Axle Pin */}
        <div
          aria-hidden="true"
          className="w-3.5 h-5 rounded-l-[3px] border border-black/45 shrink-0"
          style={{
            background:
              'linear-gradient(180deg, #2D302B 0%, #BFC4BB 28%, #E4E7E0 48%, #767B72 78%, #222420 100%)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.5), -2px 3px 6px rgba(0,0,0,0.55)',
          }}
        />
        {/* Left Steel Roll Flange */}
        <div
          aria-hidden="true"
          className="w-1.5 h-[84px] sm:h-[92px] rounded-l-[3px] shrink-0"
          style={{
            background:
              'linear-gradient(180deg, #9DA299 0%, #555952 45%, #8D9289 78%, #2E312C 100%)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.45)',
          }}
        />

        {/* Curved Cylindrical Paper Roll */}
        <div
          className={`relative w-[78%] rounded-t-[4px] flex flex-col items-center justify-center text-center px-3 overflow-hidden ${
            compact ? 'h-[82px]' : 'h-[88px] sm:h-[96px]'
          }`}
          style={PAPER_ROLL_CYLINDER_STYLE}
        >
          {/* Subtle Paper Grain */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.14]"
            style={{
              backgroundImage:
                'radial-gradient(rgba(30,32,26,0.35) 0.5px, transparent 0.5px)',
              backgroundSize: '14px 14px',
            }}
          />

          <div className="relative z-10 -mt-1.5">
            <div
              className="font-serif italic font-bold text-[#171916] leading-none tracking-[-0.03em]"
              style={{
                fontSize: compact ? '25px' : '29px',
                transform: 'rotate(-4deg)',
                fontFamily: 'Georgia, "Times New Roman", serif',
              }}
            >
              Thanks!
            </div>
            <div className="mt-1 text-[8px] font-mono font-extrabold uppercase tracking-[0.2em] text-[#1E201C]">
              THEWCLUBBIGGS LLC
            </div>
            <div className="text-[7px] font-mono uppercase tracking-[0.15em] text-[#454840] tabular-nums">
              OFFICIAL RECEIPT · #{receipt.receiptNumber}
            </div>
          </div>
        </div>

        {/* Right Steel Roll Flange */}
        <div
          aria-hidden="true"
          className="w-1.5 h-[84px] sm:h-[92px] rounded-r-[3px] shrink-0"
          style={{
            background:
              'linear-gradient(180deg, #9DA299 0%, #555952 45%, #8D9289 78%, #2E312C 100%)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.45)',
          }}
        />
        {/* Right Machined Steel Axle Pin */}
        <div
          aria-hidden="true"
          className="w-3.5 h-5 rounded-r-[3px] border border-black/45 shrink-0"
          style={{
            background:
              'linear-gradient(180deg, #2D302B 0%, #BFC4BB 28%, #E4E7E0 48%, #767B72 78%, #222420 100%)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.5), 2px 3px 6px rgba(0,0,0,0.55)',
          }}
        />
      </div>

      {/* 2. BRUSHED STAINLESS-STEEL WALL-MOUNT BACKPLATE + FEEDING PAPER STRIP */}
      <div className="relative">
        {/* Metal Backplate Chassis */}
        <div
          className="relative w-full rounded-[3px] pt-2.5 pb-4 px-0 overflow-visible"
          style={BRUSHED_STEEL_PLATE_STYLE}
        >
          {/* Corner micro rivets / brushed edge reflection */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[3px] border border-white/15"
          />

          {/* UPPER HORIZONTAL BRUSHED-STEEL RETAINING BAR */}
          <div
            aria-hidden="true"
            className="relative z-30 mx-2 h-3.5 rounded-[2px]"
            style={BRUSHED_STEEL_BAR_STYLE}
          />

          {/* INTERACTIVE PRINTED PAPER RECEIPT STRIP */}
          <motion.div
            ref={paperRef}
            initial={{ y: -22, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            role={interactive ? 'button' : undefined}
            tabIndex={interactive && paperPhase === 'idle' ? 0 : -1}
            aria-label={
              interactive
                ? 'Click receipt paper to crumple into a 3D paper ball and toss in trash bin'
                : undefined
            }
            onClick={interactive ? onPaperClick : undefined}
            onKeyDown={
              interactive && onPaperClick
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onPaperClick();
                    }
                  }
                : undefined
            }
            className={`relative z-20 w-[78%] mx-auto -mt-0.5 text-[#191B17] font-mono ${
              interactive && paperPhase === 'idle'
                ? 'cursor-pointer hover:brightness-[1.02] active:scale-[0.992] transition-[filter,transform] duration-150'
                : ''
            } ${paperPhase !== 'idle' ? 'pointer-events-none' : ''}`}
            style={{
              ...PAPER_STRIP_STYLE,
              ...paperStyle,
              willChange: 'transform, opacity',
            }}
          >
            {/* Paper Body Between Upper & Lower Steel Bars */}
            <div className={`px-3.5 sm:px-4 ${compact ? 'pt-3 pb-3.5' : 'pt-4 pb-4'} space-y-2.5 relative`}>
              {/* Merchant Demo Address & Phone Header */}
              <div className="pb-2.5 border-b border-dotted border-[#232520]/45">
                <div className="text-[8.5px] font-extrabold uppercase tracking-[0.11em] leading-[1.45] text-[#1A1C18]">
                  THEWCLUBBIGGS LLC · DEMO RECEIPT
                  <br />
                  717 DEMO AVE, STE 100 · SAMPLE CITY, TN 00000
                  <br />
                  TEL: (555) 014-7170 (DEMO)
                  <br />
                  {receipt.title} · {receipt.dateLabel} · #{receipt.receiptNumber}
                </div>
              </div>

              {/* Field 1: Client / Recipient (Demo Address & Phone) */}
              <div className="pb-2 border-b border-dotted border-[#232520]/45">
                <div className="text-[7.5px] uppercase tracking-[0.16em] text-[#55584F]">
                  CLIENT / RECIPIENT
                </div>
                <div className="text-[11px] font-bold text-[#141612] truncate mt-0.5">
                  {receipt.customerName}
                </div>
                {receipt.customerEmail && (
                  <div className="text-[8.5px] text-[#454840] truncate">
                    {receipt.customerEmail}
                  </div>
                )}
                <div className="text-[8px] text-[#4C4F47] leading-snug mt-0.5">
                  404 Sample Ln, Demo City, TN 00000 · (555) 019-2834 (Demo)
                </div>
              </div>

              {/* Field 2: Booking Category & Line Items */}
              <div className="pb-2 border-b border-dotted border-[#232520]/45 space-y-1.5">
                <div className="text-[7.5px] uppercase tracking-[0.16em] text-[#55584F]">
                  BOOKING / {receipt.category}
                </div>
                {receipt.items.map((item, idx) => (
                  <div key={`${item.label}-${idx}`} className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold text-[#151713] leading-snug break-words">
                        {item.label}
                      </div>
                      {item.detail && (
                        <div className="text-[8.5px] text-[#4C4F47] leading-snug break-words">
                          {item.detail}
                        </div>
                      )}
                    </div>
                    <span className="text-[9.5px] font-extrabold tabular-nums text-[#151713] shrink-0">
                      {item.amount}
                    </span>
                  </div>
                ))}
              </div>

              {/* Field 3: Circled 01–05 Status Stamp Row (Homage to reference circled numbers) */}
              <div className="pb-2 border-b border-dotted border-[#232520]/45">
                <div className="text-[7.5px] uppercase tracking-[0.16em] text-[#55584F] mb-1.5">
                  CONFIRMATION STAGE
                </div>
                <div className="flex items-center justify-between gap-1">
                  {(['01', '02', '03', '04', '05'] as const).map((step, i) => {
                    const isFinal = i === 4;
                    return (
                      <span
                        key={step}
                        className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-[8.5px] font-mono tabular-nums border ${
                          isFinal
                            ? 'bg-[#1D356B] border-[#1D356B] text-[#F4F3EE] font-bold'
                            : 'border-[#2B2E28]/65 text-[#252822]'
                        }`}
                      >
                        {step}
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Field 4: Total / Status + Tilted Cobalt-Blue Rubber Ink Stamp */}
              <div className="relative pt-0.5 pb-2">
                <div className="pr-[112px]">
                  <div className="text-[7.5px] uppercase tracking-[0.16em] text-[#55584F]">
                    {receipt.totalLabel || 'TOTAL / STATUS'}
                  </div>
                  <div className="text-[13px] font-black tabular-nums text-[#141612] leading-tight mt-0.5">
                    {receipt.totalAmount}
                  </div>
                  <div className="text-[8px] text-[#454840] leading-tight mt-0.5">
                    {receipt.statusLabel || 'Logged & Management Notified'}
                  </div>
                </div>

                {/* Tilted Cobalt-Blue Rubber Ink Stamp (Animated Impact) */}
                <motion.div
                  initial={{ scale: 1.5, opacity: 0, rotate: -15 }}
                  animate={{ scale: 1, opacity: 0.92, rotate: -8 }}
                  transition={{
                    type: 'spring',
                    stiffness: 420,
                    damping: 22,
                    delay: 0.24,
                  }}
                  aria-label="Stamped TheWclubbiggs LLC Booking Confirmed"
                  className="pointer-events-none absolute -right-1 -bottom-1.5 px-2 py-1 border-[1.75px] border-[#1D356B]/85 rounded-[2px] text-[#1D356B] text-center leading-none mix-blend-multiply"
                  style={{
                    boxShadow: 'inset 0 0 0 1px rgba(29, 53, 107, 0.28)',
                    backgroundImage:
                      'radial-gradient(rgba(29,53,107,0.08) 1px, transparent 1px)',
                    backgroundSize: '4px 4px',
                  }}
                >
                  <div className="text-[8.5px] font-black tracking-[0.07em] uppercase whitespace-nowrap">
                    THEWCLUBBIGGS
                  </div>
                  <div className="my-[2px] h-[1px] bg-[#1D356B]/55" />
                  <div className="text-[7px] font-extrabold tracking-[0.12em] uppercase whitespace-nowrap">
                    LLC · CONFIRMED
                  </div>
                </motion.div>
              </div>
            </div>
          </motion.div>

          {/* LOWER HORIZONTAL BRUSHED-STEEL TEAR-OFF BAR */}
          <div
            aria-hidden="true"
            className="relative z-30 mx-2 -mt-0.5 h-3.5 rounded-[2px]"
            style={BRUSHED_STEEL_BAR_STYLE}
          />
        </div>

        {/* 3. HAND-TORN PAPER TAIL HANGING BELOW LOWER STEEL TEAR BAR WITH HANDWRITTEN NOTE */}
        {paperPhase === 'idle' && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.44, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
            onClick={interactive ? onPaperClick : undefined}
            className={`relative z-10 w-[78%] mx-auto -mt-1.5 pt-3.5 pb-6 px-4 text-[#232622] ${
              interactive ? 'cursor-pointer' : ''
            }`}
            style={{
              background: 'linear-gradient(180deg, #D5D4CD 0%, #E7E6DF 14%, #E3E2DA 100%)',
              clipPath: TORN_BOTTOM_CLIP,
              filter: 'drop-shadow(0 12px 16px rgba(0,0,0,0.52))',
            }}
          >
            <p
              className="text-[17px] sm:text-[18px] leading-[1.16] text-[#222520] break-words"
              style={{
                fontFamily: "'Caveat', cursive",
                transform: 'rotate(-1.2deg)',
              }}
            >
              {handwrittenMessage}
            </p>
            <div
              className="mt-1 text-right text-[14px] font-semibold text-[#1D356B]/90"
              style={{ fontFamily: "'Caveat', cursive" }}
            >
              — TheWclubbiggs LLC
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Main Interactive Brushed-Steel Receipt Dispenser + Optional Crumple Toss   */
/* -------------------------------------------------------------------------- */
export function CrumpleReceipt({
  receipt,
  actionLabel,
  onAction,
  secondaryHref,
  secondaryLabel,
  onCrumpled,
  compact = false,
}: CrumpleReceiptProps) {
  const [phase, setPhase] = useState<ReceiptPhase>('idle');
  const [crumpleProgress, setCrumpleProgress] = useState(0);
  const [ballPos, setBallPos] = useState({
    x: 0,
    y: 0,
    rot: 0,
    scaleX: 1,
    scaleY: 1,
  });
  const [binImpact, setBinImpact] = useState({ y: 0, rot: 0 });
  const [tossCount, setTossCount] = useState(0);
  const [copiedRef, setCopiedRef] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const receiptCardRef = useRef<HTMLDivElement | null>(null);
  const binRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const cancelAnim = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => {
    const el = stageRef.current;
    if (el) {
      const timer = window.setTimeout(() => {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
      return () => {
        window.clearTimeout(timer);
        cancelAnim();
      };
    }
    return () => cancelAnim();
  }, [cancelAnim, receipt.receiptNumber]);

  const handleCopyRef = (e: React.MouseEvent) => {
    e.stopPropagation();
    const lines = [
      `TheWclubbiggs LLC — Demo Receipt`,
      `717 Demo Ave, Ste 100, Sample City, TN 00000 · Tel: (555) 014-7170 (Demo)`,
      `Ref: #${receipt.receiptNumber}`,
      `Type: ${receipt.category}`,
      `Client: ${receipt.customerName} · (555) 019-2834 (Demo)`,
      `Date: ${receipt.dateLabel}`,
      `Total: ${receipt.totalAmount}`,
    ];
    navigator.clipboard?.writeText(lines.join('\n')).catch(() => {});
    setCopiedRef(true);
    window.setTimeout(() => setCopiedRef(false), 2000);
  };

  const handleCrumpleAndToss = useCallback(() => {
    if (phase !== 'idle') return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    playPaperCrumpleSound();
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([12, 20, 10]);
      } catch {}
    }

    let dropDistance = 210;
    if (receiptCardRef.current && binRef.current) {
      const rRect = receiptCardRef.current.getBoundingClientRect();
      const bRect = binRef.current.getBoundingClientRect();
      const startCenterY = rRect.top + rRect.height * 0.5;
      const binFloorY = bRect.top + bRect.height * 0.52;
      dropDistance = Math.max(120, Math.min(340, binFloorY - startCenterY));
    }

    if (prefersReduced) {
      setCrumpleProgress(1);
      setBallPos({ x: 0, y: dropDistance, rot: 22, scaleX: 1, scaleY: 1 });
      setPhase('trashed');
      setTossCount((c) => c + 1);
      playBinLandSound(0.7);
      onCrumpled?.();
      return;
    }

    setPhase('crumpling');
    setCrumpleProgress(0);
    const crumpleDuration = 340;
    const crumpleStart = performance.now();

    const stepCrumple = (now: number) => {
      const p = Math.min(1, (now - crumpleStart) / crumpleDuration);
      const eased = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      setCrumpleProgress(eased);

      if (p < 1) {
        rafRef.current = requestAnimationFrame(stepCrumple);
        return;
      }

      setPhase('falling');
      let x = 0;
      let y = 0;
      let vx = (Math.random() > 0.5 ? 1 : -1) * (12 + Math.random() * 14);
      let vy = -175;
      let rot = 0;
      let vRot = (vx >= 0 ? 1 : -1) * (460 + Math.random() * 180);
      let bounces = 0;
      let binVelRot = 0;
      let binRot = 0;
      let binY = 0;
      let lastTime = performance.now();

      const gravity = 1850;
      const floorY = dropDistance;
      const wallLimitX = 24;

      const stepPhysics = (t: number) => {
        const dt = Math.min(0.032, Math.max(0.004, (t - lastTime) / 1000));
        lastTime = t;

        vy += gravity * dt;
        vx *= 1 - 0.85 * dt;
        x += vx * dt;
        y += vy * dt;
        rot += vRot * dt;

        if (y > floorY - 58) {
          if (x > wallLimitX) {
            x = wallLimitX;
            vx = -Math.abs(vx) * 0.45;
          } else if (x < -wallLimitX) {
            x = -wallLimitX;
            vx = Math.abs(vx) * 0.45;
          }
        }

        let scaleX = 1;
        let scaleY = 1;

        if (y >= floorY) {
          y = floorY;
          if (Math.abs(vy) > 95 && bounces < 3) {
            bounces += 1;
            const hitStrength = Math.min(1, Math.abs(vy) / 720);
            playBinLandSound(hitStrength);
            if (bounces === 1 && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
              try {
                navigator.vibrate(14);
              } catch {}
            }
            vy = -vy * 0.34;
            vx *= 0.62;
            vRot *= 0.48;
            scaleX = 1 + 0.14 * hitStrength;
            scaleY = 1 - 0.14 * hitStrength;
            binVelRot += (x >= 0 ? 1 : -1) * 34 * hitStrength;
            binY = 4.5 * hitStrength;
          } else {
            vy = 0;
            vx *= 0.72;
            vRot *= 0.72;
          }
        } else {
          const stretch = Math.min(0.09, Math.abs(vy) / 9500);
          scaleX = 1 - stretch * 0.6;
          scaleY = 1 + stretch;
        }

        const springK = 140;
        const damp = 12;
        binVelRot += (-springK * binRot - damp * binVelRot) * dt;
        binRot += binVelRot * dt;
        binY *= Math.pow(0.04, dt);

        setBallPos({ x, y, rot, scaleX, scaleY });
        setBinImpact({ y: binY, rot: binRot });

        const settled =
          y >= floorY - 0.5 &&
          Math.abs(vy) < 8 &&
          Math.abs(vx) < 8 &&
          Math.abs(binRot) < 0.08 &&
          Math.abs(binVelRot) < 0.8;

        if (!settled) {
          rafRef.current = requestAnimationFrame(stepPhysics);
        } else {
          setBallPos((prev) => ({ ...prev, y: floorY, scaleX: 1, scaleY: 1 }));
          setBinImpact({ y: 0, rot: 0 });
          setPhase('trashed');
          setTossCount((c) => c + 1);
          onCrumpled?.();
        }
      };

      rafRef.current = requestAnimationFrame(stepPhysics);
    };

    rafRef.current = requestAnimationFrame(stepCrumple);
  }, [phase, onCrumpled]);

  const handleRestoreReceipt = () => {
    cancelAnim();
    setPhase('idle');
    setCrumpleProgress(0);
    setBallPos({ x: 0, y: 0, rot: 0, scaleX: 1, scaleY: 1 });
    setBinImpact({ y: 0, rot: 0 });
  };

  const receiptScaleX = 1 - crumpleProgress * 0.78;
  const receiptScaleY = 1 - crumpleProgress * 0.82;
  const receiptSkew = Math.sin(crumpleProgress * Math.PI * 2.5) * 14 * crumpleProgress;
  const receiptRotZ = crumpleProgress * -22;
  const receiptOpacity =
    phase === 'idle' ? 1 : phase === 'crumpling' ? Math.max(0, 1 - crumpleProgress * 1.25) : 0;

  const ballMorphScale =
    phase === 'crumpling'
      ? Math.max(0.01, (crumpleProgress - 0.22) / 0.78) * 1.06
      : 1;
  const showBall = phase === 'crumpling' ? crumpleProgress > 0.22 : phase !== 'idle';

  return (
    <motion.div
      ref={stageRef}
      initial={{ opacity: 0, y: 18, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 360, damping: 28 }}
      className="relative rounded-2xl border border-[#343830] px-4 pt-5 pb-4 sm:px-6 sm:pt-6 sm:pb-5 overflow-hidden select-none shadow-[0_24px_60px_rgba(0,0,0,0.62)]"
      style={{
        background:
          'radial-gradient(ellipse at 50% 24%, #20231C 0%, #141612 58%, #0C0D0B 100%)',
      }}
    >
      {/* Top Unboxed Confirmation Bar (Zero-Pill Editorial Header) */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2.5 mb-5 pb-3 border-b border-white/10">
        <div className="flex items-center gap-2.5 min-w-0">
          <motion.span
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 440, damping: 22 }}
            className="w-7 h-7 rounded-full bg-emerald-500/18 border border-emerald-400/70 inline-flex items-center justify-center shrink-0"
          >
            <svg className="w-3.5 h-3.5 text-emerald-300" viewBox="0 0 24 24" fill="none">
              <motion.path
                d="M5 13l4 4L19 7"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.36, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
              />
            </svg>
          </motion.span>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold text-[#F3F2EC] leading-tight">
              Booking Confirmed · TheWclubbiggs LLC
            </div>
            <div className="text-[11px] text-[#A8ADA2] truncate">
              {receipt.statusLabel || 'Official Receipt Printed & Management Notified'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopyRef}
          className="px-3 py-1.5 min-h-[34px] rounded-md bg-white/[0.07] hover:bg-white/[0.14] border border-white/14 text-[11px] font-mono text-[#ECEBE5] tabular-nums inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 whitespace-nowrap"
          title="Copy booking confirmation details"
        >
          <span>{copiedRef ? 'Copied' : `Copy #${receipt.receiptNumber}`}</span>
          {copiedRef ? (
            <Check className="w-3 h-3 text-emerald-300" />
          ) : (
            <Copy className="w-3 h-3 text-white/60" />
          )}
        </button>
      </div>

      {/* Main Dispenser + Optional Crumple Stage */}
      <div className="relative flex flex-col items-center">
        <div className="relative w-full max-w-[336px] min-h-[290px] flex items-center justify-center">
          <TheWclubbiggsPaperRollReceipt
            receipt={receipt}
            interactive
            onPaperClick={handleCrumpleAndToss}
            paperRef={receiptCardRef}
            paperPhase={phase}
            compact={compact}
            paperStyle={{
              opacity: receiptOpacity,
              transform:
                phase === 'crumpling'
                  ? `perspective(700px) scale(${receiptScaleX}, ${receiptScaleY}) rotateZ(${receiptRotZ}deg) skewX(${receiptSkew}deg)`
                  : undefined,
            }}
          />

          {/* 3D Crumpled Paper Ball */}
          {showBall && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 z-40 -ml-8 -mt-8 w-16 h-16"
              style={{
                transform: `translate3d(${ballPos.x}px, ${ballPos.y}px, 0) rotate(${ballPos.rot}deg) scale(${
                  ballMorphScale * ballPos.scaleX
                }, ${ballMorphScale * ballPos.scaleY})`,
                willChange: 'transform',
              }}
            >
              <CrumpledPaperBall3D className="w-full h-full" />
            </div>
          )}

          {/* Post-Toss Confirmation Overlay once paper is crumpled into bin */}
          {phase === 'trashed' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center text-center px-5 space-y-3 rounded-xl bg-[#11130F]/88 backdrop-blur-sm animate-fadeIn">
              <div className="w-10 h-10 rounded-full bg-emerald-500/18 border border-emerald-400/50 flex items-center justify-center">
                <Check className="w-5 h-5 text-emerald-300" strokeWidth={2.5} />
              </div>
              <div className="space-y-1">
                <div className="text-sm font-bold text-white">Receipt Filed &amp; Logged</div>
                <p className="text-xs text-white/65 max-w-[240px]">
                  TheWclubbiggs LLC confirmation{' '}
                  <span className="font-mono text-white/90">#{receipt.receiptNumber}</span> is saved.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleRestoreReceipt}
                  className="px-3.5 py-2 min-h-[38px] rounded-lg bg-white/10 hover:bg-white/18 border border-white/15 text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Print Receipt Again</span>
                </button>
                {onAction && actionLabel && (
                  <button
                    type="button"
                    onClick={onAction}
                    className="px-3.5 py-2 min-h-[38px] rounded-lg bg-[#ECEBE5] text-[#141612] hover:bg-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <span>{actionLabel}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Subtle Brushed-Steel Studio Wastebasket (Visible during/after crumple or compact anchor below) */}
        <div
          ref={binRef}
          className="relative mt-4 w-[112px] h-[88px] flex items-end justify-center"
          style={{
            transform: `translate3d(0, ${binImpact.y}px, 0) rotate(${binImpact.rot}deg)`,
            transformOrigin: '50% 90%',
            willChange: 'transform',
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 w-[92px] h-3.5 rounded-full bg-black/75 blur-md"
          />

          <svg
            viewBox="0 0 140 110"
            fill="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full z-10"
          >
            <defs>
              <linearGradient id="binInterior" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#080A08" />
                <stop offset="100%" stopColor="#1B1E19" />
              </linearGradient>
            </defs>
            <ellipse
              cx="70"
              cy="18"
              rx="54"
              ry="12"
              fill="url(#binInterior)"
              stroke="rgba(255,255,255,0.24)"
              strokeWidth="2"
            />
            <path
              d="M16 18 L29 98 C30 103 48 106 70 106 C92 106 110 103 111 98 L124 18 Z"
              fill="rgba(10,12,10,0.88)"
            />
          </svg>

          <svg
            viewBox="0 0 140 110"
            fill="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full z-30"
          >
            <defs>
              <linearGradient id="binFrontBody" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(66,70,63,0.86)" />
                <stop offset="28%" stopColor="rgba(158,164,154,0.44)" />
                <stop offset="56%" stopColor="rgba(46,50,44,0.74)" />
                <stop offset="86%" stopColor="rgba(130,136,126,0.46)" />
                <stop offset="100%" stopColor="rgba(32,35,30,0.9)" />
              </linearGradient>
              <pattern id="binMeshGrid" width="8" height="8" patternUnits="userSpaceOnUse">
                <path
                  d="M0 8 L8 0 M-2 2 L2 -2 M6 10 L10 6"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="0.85"
                />
                <path
                  d="M0 0 L8 8 M-2 6 L2 10 M6 -2 L10 2"
                  stroke="rgba(15,18,14,0.34)"
                  strokeWidth="0.85"
                />
              </pattern>
            </defs>

            <path
              d="M16 18 C16 25 40 30 70 30 C100 30 124 25 124 18 L111 98 C110 103 92 106 70 106 C48 106 30 103 29 98 Z"
              fill="url(#binFrontBody)"
            />
            <path
              d="M16 18 C16 25 40 30 70 30 C100 30 124 25 124 18 L111 98 C110 103 92 106 70 106 C48 106 30 103 29 98 Z"
              fill="url(#binMeshGrid)"
              opacity="0.85"
            />
            <path d="M36 27 L44 103" stroke="rgba(255,255,255,0.2)" strokeWidth="1.2" />
            <path d="M70 30 L70 106" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
            <path d="M104 27 L96 103" stroke="rgba(255,255,255,0.16)" strokeWidth="1.2" />
            <path
              d="M16 18 C16 25 40 30 70 30 C100 30 124 25 124 18"
              stroke="rgba(232,235,228,0.75)"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M29 97 C31 102 48 106 70 106 C92 106 109 102 111 97"
              stroke="rgba(218,222,214,0.45)"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Clean Action Footer */}
        <div className="relative z-10 mt-3 flex flex-wrap items-center justify-between gap-2 w-full pt-3 border-t border-white/10 text-[11px] text-[#A2A79C]">
          <button
            type="button"
            onClick={phase === 'idle' ? handleCrumpleAndToss : handleRestoreReceipt}
            className="inline-flex items-center gap-1.5 text-[#B4B9AE] hover:text-white bg-transparent border-0 p-0 cursor-pointer transition-colors"
          >
            {phase === 'idle' ? (
              <>
                <Trash2 className="w-3.5 h-3.5 text-[#8E9389]" />
                <span>Tear &amp; toss receipt</span>
              </>
            ) : phase === 'trashed' ? (
              <>
                <RotateCcw className="w-3.5 h-3.5 text-[#8E9389]" />
                <span>In bin{tossCount > 1 ? ` · ${tossCount}×` : ''} — restore</span>
              </>
            ) : (
              <span>Tossing receipt…</span>
            )}
          </button>

          <div className="flex items-center gap-2">
            {secondaryHref && secondaryLabel && (
              <a
                href={secondaryHref}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 min-h-[34px] rounded-md bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-[#F3F2EC] text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
              >
                <span>{secondaryLabel}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {phase === 'idle' && onAction && actionLabel && (
              <button
                type="button"
                onClick={onAction}
                className="px-3.5 py-1.5 min-h-[34px] rounded-md bg-[#ECEBE5] hover:bg-white text-[#141612] text-[11px] font-bold cursor-pointer whitespace-nowrap transition-colors"
              >
                {actionLabel}
              </button>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
