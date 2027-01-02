/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, useEffect, useState } from 'react';
import {
  ArrowBigUp,
  Building2,
  Cloud,
  Eye,
  Maximize2,
  Minimize2,
  Monitor,
  Smartphone,
  User,
  Wifi,
  X,
} from 'lucide-react';
import { playIpodSound } from '../../utils/ipodSounds';
import type { VillaView } from '../../room3d/types';
import { BiggsPcScreenBoot, BiggsPhoneScreenBoot } from './BiggsPhoneBootLoader';
import { BiggsVipPhone, type VipPhoneApp, type VipPhoneData } from './BiggsVipPhone';

export type VillaSocialDevice = 'phone' | 'pc';

interface BiggsSocialDeviceOverlayProps {
  device: VillaSocialDevice;
  /** True while Biggs is pulling out his phone / powering on the screen so the device boots live in-hand */
  booting?: boolean;
  onClose: () => void;
  onSwitchDevice?: (next: VillaSocialDevice) => void;
  onTriggerHaptic?: (ms?: number) => void;
  /** Biggs's VIP phone: home screen, apps, weather/stats widgets, sponsor slot */
  vipPhone?: VipPhoneData;
  /** Current 3D camera POV so users can watch Biggs on his phone from every angle */
  view?: VillaView;
  onSelectView?: (view: VillaView) => void;
  children: React.ReactNode;
}

const PHONE_POVS: { id: VillaView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'behind', label: 'Behind', icon: ArrowBigUp },
  { id: 'facing', label: 'Facing', icon: User },
  { id: 'eyes', label: 'Eyes', icon: Eye },
  { id: 'house', label: 'House', icon: Building2 },
];

function formatClock(now: Date): string {
  return now.toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' });
}

/**
 * Renders the live WClubBiggs VIP Social app inside:
 * 1) A full-view pearl-white & brushed-silver smartphone gripped realistically in one hand
 *    (matching the reference framing with all four rounded corners, top earpiece + camera,
 *    bottom chin pill, wrapping left fingers + pinky cradle, and full right thumb/palm), OR
 * 2) Biggs's 2F Executive Studio PC widescreen monitor resting over the live 3D studio room.
 */
export const BiggsSocialDeviceOverlay: React.FC<BiggsSocialDeviceOverlayProps> = ({
  device,
  booting = false,
  onClose,
  onSwitchDevice,
  onTriggerHaptic,
  vipPhone,
  view,
  onSelectView,
  children,
}) => {
  const [compactPc, setCompactPc] = useState(false);
  const [peekBiggs, setPeekBiggs] = useState(false);
  const [phoneApp, setPhoneApp] = useState<VipPhoneApp>('home');
  const [clockText, setClockText] = useState(() => formatClock(new Date()));

  useEffect(() => {
    const id = window.setInterval(() => setClockText(formatClock(new Date())), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (device === 'phone') {
      setPhoneApp('home');
      setPeekBiggs(false);
    }
  }, [device]);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // =========================================================================
  // 2F STUDIO PC MONITOR — Live Interactive WClubBiggs VIP Social Desktop
  // =========================================================================
  if (device === 'pc') {
    return (
      <div
        data-villa-panel="true"
        className="fixed inset-0 z-40 flex flex-col items-center justify-end sm:justify-center px-2 pt-3 pb-2 sm:p-5"
      >
        {/* Soft transparent scrim so the live 3D 2F Studio room & Biggs typing stay visible around the monitor */}
        <div
          aria-hidden="true"
          onClick={onClose}
          className="absolute inset-0 bg-[#061215]/38"
        />

        <div
          onPointerDown={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
          className={`relative z-10 w-full flex flex-col items-center transition-[max-width] duration-200 ${
            compactPc ? 'max-w-3xl' : 'max-w-5xl'
          }`}
        >
          {/* Sculpted Dark Aluminum Widescreen Monitor Bezel (Matches 2F Studio Desk Prop) */}
          <section
            role="dialog"
            aria-modal="true"
            aria-label="WClubBiggs VIP Social on Biggs Studio PC"
            className={`w-full flex flex-col overflow-hidden rounded-2xl bg-[#0A1C1F] border-[5px] sm:border-[7px] border-[#142C30] ring-1 ring-[#D8B15A]/75 shadow-[0_26px_70px_rgba(0,0,0,0.68)] select-text ${
              compactPc
                ? 'h-[68dvh] sm:h-[66dvh] max-h-[620px]'
                : 'h-[82dvh] sm:h-[78dvh] max-h-[790px]'
            }`}
          >
            {/* Top Webcam Strip & WClub OS Browser Chrome */}
            <div className="relative shrink-0 bg-[#07181B] border-b border-[#1D484E] px-2.5 sm:px-4 py-1.5 flex items-center justify-between gap-2 text-white">
              <span
                aria-hidden="true"
                className="hidden sm:block absolute top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-[#1C3D42] ring-1 ring-[#22C55E]/70"
              />

              <div className="flex items-center gap-2 min-w-0">
                <div className="hidden sm:flex items-center gap-1.5 mr-1">
                  <button
                    type="button"
                    onClick={onClose}
                    title="Step away from Studio PC"
                    aria-label="Close Studio PC"
                    className="w-3.5 h-3.5 rounded-full bg-[#EF4444] hover:brightness-110 cursor-pointer"
                  />
                  <span aria-hidden="true" className="w-3.5 h-3.5 rounded-full bg-[#F59E0B]" />
                  <span aria-hidden="true" className="w-3.5 h-3.5 rounded-full bg-[#22C55E]" />
                </div>
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-[#D8B15A] text-[#07181B] text-xs font-black shrink-0">
                  W
                </span>
                <div className="min-w-0">
                  <h2 className="text-xs sm:text-sm font-black tracking-tight text-white truncate">
                    Biggs Studio PC · WClubBiggs VIP
                  </h2>
                </div>
              </div>

              <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-[#0E2C30] border border-[#235960] text-[11px] font-semibold text-[#CBE7E9] truncate max-w-xs">
                <Monitor className="w-3.5 h-3.5 text-[#F4D482] shrink-0" />
                <span className="truncate">thewclubbiggs.com/vip</span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic?.(6);
                    setCompactPc((prev) => !prev);
                  }}
                  title={compactPc ? 'Full monitor view' : 'Compact monitor to see more of the 3D studio'}
                  aria-label={compactPc ? 'Full monitor view' : 'Compact monitor view'}
                  className="hidden sm:flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg bg-[#123A3F] hover:bg-[#194F56] text-[#CBE7E9] cursor-pointer"
                >
                  {compactPc ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
                </button>
                {onSwitchDevice && (
                  <button
                    type="button"
                    onClick={() => {
                      onTriggerHaptic?.(8);
                      playIpodSound('select', { enabled: true });
                      onSwitchDevice('phone');
                    }}
                    className="min-h-[44px] sm:min-h-[38px] px-2.5 sm:px-3 rounded-lg bg-[#144348] hover:bg-[#1B595F] active:scale-95 text-[#F4D482] text-xs font-bold flex items-center gap-1.5 transition-transform cursor-pointer"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Phone</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] sm:min-h-[38px] px-3 sm:px-3.5 rounded-lg bg-[#17757A] hover:bg-[#1E8C92] active:scale-95 text-white text-xs font-extrabold flex items-center gap-1.5 transition-transform cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>Step Away</span>
                </button>
              </div>
            </div>

            {/* Live Interactive WClubBiggs VIP Social App Viewport (with isolated in-monitor boot loader) */}
            <div
              className="villa-pc-screen relative flex-1 min-h-0 w-full overflow-hidden bg-[#07181B] text-[#1B1815]"
              style={{ fontFamily: 'var(--font-body)' }}
            >
              <Suspense fallback={<BiggsPcScreenBoot />}>
                <div
                  className={`h-full w-full overflow-x-hidden overflow-y-auto overscroll-y-contain bg-[#F4EEE0] p-2 sm:p-3 transition-opacity duration-200 ${
                    booting ? 'opacity-0 pointer-events-none' : 'opacity-100'
                  }`}
                >
                  {children}
                </div>
              </Suspense>
              {booting && (
                <div className="absolute inset-0 z-20">
                  <BiggsPcScreenBoot subtitle="Opening WClubBiggs VIP" />
                </div>
              )}
            </div>

            {/* Studio OS Taskbar + Brushed-Gold Lower Monitor Chin */}
            <div className="shrink-0 bg-[#07181B] border-t-2 border-[#D8B15A] px-3 sm:px-4 py-1.5 flex items-center justify-between gap-3 text-[11px] text-[#CBE7E9]">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 rounded bg-[#17757A] text-white font-bold tracking-wide truncate">
                  WClubBiggs VIP Social
                </span>
                <span className="hidden sm:inline text-[#8CB7BA] font-semibold">
                  2F Studio Desk · Live Display
                </span>
              </div>
              <div className="flex items-center gap-2.5 shrink-0 font-bold text-[#F4D482]">
                <Wifi className="w-3.5 h-3.5" />
                <span>{clockText}</span>
              </div>
            </div>
          </section>

          {/* Sculpted Chrome Studio Monitor Neck + Weighted Desk Base */}
          <div aria-hidden="true" className="flex flex-col items-center -mt-0.5 pointer-events-none">
            <div className="w-16 sm:w-24 h-5 sm:h-7 bg-gradient-to-b from-[#3A4D50] via-[#223134] to-[#131F22] border-x border-[#D8B15A]/45 shadow-inner flex items-center justify-center">
              <span className="w-4 h-4 rounded-sm bg-[#D8B15A]/25 border border-[#D8B15A]/60 text-[9px] font-black text-[#F4D482] flex items-center justify-center">
                W
              </span>
            </div>
            <div className="w-44 sm:w-64 h-3 rounded-full bg-gradient-to-r from-[#18272A] via-[#51696E] to-[#18272A] border border-[#D8B15A]/60 shadow-[0_10px_24px_rgba(0,0,0,0.65)]" />
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // PEEK MODE — Full 3D view & free orbit while Biggs keeps using his phone
  // =========================================================================
  if (peekBiggs) {
    return (
      <div
        data-villa-panel="true"
        className="fixed inset-x-0 bottom-0 z-40 flex flex-col items-center gap-2 px-3 pb-[calc(env(safe-area-inset-bottom,0px)+14px)] pointer-events-none"
      >
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-[#07191C]/92 border border-[#D8B15A]/55 p-1 shadow-[0_10px_28px_rgba(0,0,0,0.45)]"
        >
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic?.(6);
              playIpodSound('select', { enabled: true });
              setPeekBiggs(false);
            }}
            className="min-h-[38px] px-3 rounded-full bg-[#D8B15A] hover:bg-[#E5C372] text-[#07191C] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Show Phone</span>
          </button>
          {onSelectView && (
            <div role="radiogroup" aria-label="Phone camera angle" className="flex items-center gap-0.5">
              {PHONE_POVS.map(({ id, label, icon: Icon }) => {
                const active = view === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      onTriggerHaptic?.(6);
                      onSelectView(id);
                    }}
                    className={`min-h-[38px] px-2.5 rounded-full text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                      active ? 'bg-emerald-600 text-white' : 'text-white/85 hover:bg-white/12'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="hidden xs:inline sm:inline">{label}</span>
                  </button>
                );
              })}
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Put phone back in pocket"
            title="Put phone away"
            className="min-h-[38px] min-w-[38px] rounded-full bg-white/12 hover:bg-white/22 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // FULL-VIEW PHONE IN HAND — Styled Directly After Reference Composition
  // =========================================================================
  return (
    <div
      data-villa-panel="true"
      className="fixed inset-0 z-40 flex flex-col items-center justify-center sm:items-end px-6 sm:pr-12 lg:pr-20 py-4 gap-2.5 pointer-events-none overflow-hidden"
    >
      {/* Subtle non-blocking room tint so the live 3D villa & Biggs stay visible behind the full phone in hand */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-[#081216]/24 pointer-events-auto"
      />

      {/* FULL-VIEW PHONE + COMPLETE REALISTIC HAND RIG (Every corner & finger 100% visible!) */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        className="biggs-phone-rise relative z-10 pointer-events-auto flex items-center justify-center w-[min(84vw,372px)] sm:w-[378px] max-h-[78dvh] -rotate-[2deg] sm:-rotate-[3deg]"
      >
        {/* BACK OF HAND, PALM CRADLE & FOREARM WRIST EXITING CLEANLY BOTTOM-RIGHT (Matching reference angle!) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 480 680"
          className="pointer-events-none select-none absolute -left-[12%] -right-[22%] -top-[4%] -bottom-[16%] w-[134%] h-[120%] drop-shadow-[0_26px_42px_rgba(0,0,0,0.52)]"
        >
          <defs>
            <linearGradient id="refPalmSkin" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#A66D4B" />
              <stop offset="48%" stopColor="#835034" />
              <stop offset="100%" stopColor="#58321E" />
            </linearGradient>
            <linearGradient id="refPalmDeep" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#72432A" />
              <stop offset="100%" stopColor="#3F2112" />
            </linearGradient>
            <linearGradient id="refFingerTip" x1="0%" y1="0%" x2="100%" y2="50%">
              <stop offset="0%" stopColor="#B37855" />
              <stop offset="60%" stopColor="#885437" />
              <stop offset="100%" stopColor="#5E3520" />
            </linearGradient>
            <linearGradient id="refNail" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#C99679" />
              <stop offset="100%" stopColor="#9E6A4E" />
            </linearGradient>
          </defs>

          {/* Left fingers reaching behind the phone (index/middle/ring peeks on left, pinky cradles bottom-left corner!) */}
          {/* Upper-mid left fingertip (middle finger peeking on left edge like reference) */}
          <ellipse cx="52" cy="316" rx="34" ry="22" transform="rotate(-12 52 316)" fill="url(#refFingerTip)" />
          <ellipse cx="42" cy="314" rx="12" ry="9" transform="rotate(-12 42 314)" fill="url(#refNail)" opacity="0.55" />

          {/* Lower-mid left fingertip (ring finger peeking on left edge like reference) */}
          <ellipse cx="42" cy="436" rx="35" ry="23" transform="rotate(-10 42 436)" fill="url(#refFingerTip)" />
          <ellipse cx="32" cy="434" rx="12" ry="9" transform="rotate(-10 32 434)" fill="url(#refNail)" opacity="0.55" />

          {/* Bottom-left pinky finger curling snugly right underneath the bottom-left corner of the white chin! */}
          <path
            d="M72 574 C56 592 66 626 102 636 C138 646 184 636 208 614 C218 604 214 584 196 578 L110 564 Z"
            fill="url(#refFingerTip)"
          />
          <ellipse cx="106" cy="604" rx="22" ry="13" transform="rotate(14 106 604)" fill="url(#refNail)" opacity="0.5" />

          {/* Main Palm & Lower Hand Base curving cleanly from bottom-left pinky into right palm & wrist */}
          <path
            d="M148 590 C190 648 258 678 332 680 L476 680 C464 588 456 492 442 406 C432 342 414 292 384 268 C354 246 310 272 288 342 L200 540 Z"
            fill="url(#refPalmSkin)"
          />
          {/* Natural palm crease shadow under the phone's bottom-right corner */}
          <path
            d="M174 596 C234 612 308 602 368 574 C394 608 416 644 432 680 L282 680 C228 660 190 632 174 596 Z"
            fill="url(#refPalmDeep)"
            opacity="0.58"
          />
        </svg>

        {/* RIGHT THUMB WRAPPING NATURALLY OVER THE RIGHT METALLIC BEZEL (Matching reference thumb silhouette!) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 120 320"
          className="pointer-events-none select-none absolute -right-[13.5%] bottom-[4%] z-30 w-[23%] h-[56%] drop-shadow-[-6px_10px_14px_rgba(0,0,0,0.42)]"
        >
          <defs>
            <linearGradient id="refThumbGrad" x1="0%" y1="0%" x2="100%" y2="25%">
              <stop offset="0%" stopColor="#B87E5B" />
              <stop offset="45%" stopColor="#8E583A" />
              <stop offset="100%" stopColor="#5D3520" />
            </linearGradient>
            <linearGradient id="refThumbNail" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#D6A587" />
              <stop offset="100%" stopColor="#A97457" />
            </linearGradient>
          </defs>
          {/* Thumb rising cleanly along the right bezel with realistic rounded tip & subtle thumbnail */}
          <path
            d="M42 18 C22 24 12 46 14 78 C16 122 10 176 4 232 C2 264 16 300 44 316 L116 316 L116 140 C106 86 92 40 72 22 C62 14 52 14 42 18 Z"
            fill="url(#refThumbGrad)"
          />
          {/* Subtle natural thumbnail on upper-left of thumb pad */}
          <path
            d="M34 32 C24 38 22 56 24 72 C34 76 52 72 60 62 C62 46 54 30 34 32 Z"
            fill="url(#refThumbNail)"
            opacity="0.46"
          />
          {/* Subtle joint crease line */}
          <path
            d="M20 126 Q46 132 76 124"
            stroke="#4D2917"
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
            opacity="0.35"
          />
        </svg>

        {/* FULL-VIEW PEARL-WHITE & BRUSHED-SILVER SMARTPHONE CHASSIS (All 4 corners visible!) */}
        <section
          role="dialog"
          aria-modal="true"
          aria-label="Biggs VIP Phone"
          className="relative z-20 w-full h-[74dvh] max-h-[660px] min-h-[470px] flex flex-col overflow-hidden rounded-[34px] bg-gradient-to-b from-[#ECEAE5] via-[#E5E3DD] to-[#D8D6CF] border-[2px] border-[#C9CCD1] ring-1 ring-[#6E757E]/65 shadow-[6px_0_0_#7F8690,10px_22px_42px_rgba(0,0,0,0.52)] select-text"
        >
          {/* Brushed Metallic Side Power Button peeking on right metallic edge */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-[5px] top-[21%] w-[4px] h-11 rounded-r bg-gradient-to-b from-[#DCE0E6] via-[#9BA2AC] to-[#6B727C]"
          />

          {/* TOP PEARL-WHITE BEZEL — Speaker Earpiece Slot + Front Selfie Camera Lens */}
          <div className="shrink-0 h-8 sm:h-9 px-5 flex items-center justify-center gap-2.5 bg-gradient-to-b from-[#F1EFEA] to-[#E6E4DF]">
            <span
              aria-hidden="true"
              className="w-11 h-[5px] rounded-full bg-[#1C1E21] shadow-inner"
            />
            <span
              aria-hidden="true"
              className="w-2.5 h-2.5 rounded-full bg-[#15181C] ring-1 ring-[#9DA3AC] flex items-center justify-center"
            >
              <span className="w-1 h-1 rounded-full bg-[#2E5B75]" />
            </span>
          </div>

          {/* CRISP NORMAL RECTANGULAR DISPLAY SCREEN (Inset cleanly between white bezels like reference) */}
          <div className="flex-1 min-h-0 mx-[7px] sm:mx-[8px] flex flex-col overflow-hidden rounded-[6px] border border-[#1B1E22]/30 bg-[#0D1116] shadow-inner">
            {/* Reference-Style Dark Status Strip (Time left · Weather/Controls right) */}
            <div className="shrink-0 bg-[#0D1116] text-white px-2.5 py-1.5 flex items-center justify-between gap-1.5 border-b border-white/10">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[11px] font-bold tracking-tight text-white/95 shrink-0">
                  {clockText}
                </span>
                {vipPhone?.skyLabel && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#F4D482]">
                    <Cloud className="w-3 h-3" />
                    {vipPhone.skyLabel.split('·').map((x) => x.trim()).slice(1).join(' ')}
                  </span>
                )}
                <Wifi className="w-3 h-3 text-white/70" aria-hidden="true" />
                <span aria-hidden="true" className="inline-block h-[9px] w-[18px] rounded-[3px] border border-white/60 p-[1.5px]"><span className="block h-full w-2/3 rounded-[1px] bg-[#F4D482]" /></span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic?.(6);
                    playIpodSound('select', { enabled: true });
                    setPhoneApp((prev) => (prev === 'home' ? 'social' : 'home'));
                  }}
                  title={phoneApp === 'home' ? 'Open Club Social' : 'Phone Home Screen'}
                  className="min-h-[36px] sm:min-h-[32px] px-2.5 rounded-full bg-white/12 hover:bg-white/20 active:scale-95 text-[10.5px] font-bold text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Smartphone className="w-3 h-3 text-[#F4D482]" />
                  <span>{phoneApp === 'home' ? 'WClub' : 'Home'}</span>
                </button>
                {onSwitchDevice && (
                  <button
                    type="button"
                    onClick={() => {
                      onTriggerHaptic?.(8);
                      playIpodSound('select', { enabled: true });
                      onSwitchDevice('pc');
                    }}
                    title="Switch to Biggs 2F Studio PC"
                    className="min-h-[36px] sm:min-h-[32px] px-2.5 rounded-full bg-[#17757A] hover:bg-[#1E8F95] active:scale-95 text-[10.5px] font-bold text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Monitor className="w-3 h-3" />
                    <span>PC</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic?.(6);
                    playIpodSound('select', { enabled: true });
                    setPeekBiggs(true);
                  }}
                  aria-label="Watch Biggs use phone"
                  title="Watch Biggs use phone from any angle"
                  className="min-h-[36px] min-w-[36px] sm:min-h-[32px] sm:min-w-[32px] px-1.5 rounded-full bg-white/12 hover:bg-white/22 active:scale-95 text-[#F4D482] flex items-center justify-center cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Put phone back in pocket"
                  title="Put phone back in pocket"
                  className="min-h-[36px] min-w-[36px] sm:min-h-[32px] sm:min-w-[32px] px-1.5 rounded-full bg-white/12 hover:bg-white/22 active:scale-95 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* SCREEN CONTENT: Live Interactive WClubBiggs VIP Social OR Reference Starry Home Screen */}
            {phoneApp === 'social' || !vipPhone ? (
              <div
                className="villa-phone-screen relative flex-1 min-h-0 w-full overflow-hidden bg-[#F4EEE0] text-[#1B1815]"
                style={{ fontFamily: 'var(--font-body)' }}
              >
                <Suspense
                  fallback={
                    <BiggsPhoneScreenBoot
                      title="WClub Social"
                      subtitle="Loading WClubBiggs VIP"
                    />
                  }
                >
                  <div
                    className={`h-full w-full overflow-x-hidden overflow-y-auto overscroll-y-contain bg-[#F4EEE0] transition-opacity duration-200 ${
                      booting ? 'opacity-0 pointer-events-none' : 'opacity-100'
                    }`}
                  >
                    {children}
                  </div>
                </Suspense>
                {booting && (
                  <div className="absolute inset-0 z-20">
                    <BiggsPhoneScreenBoot
                      title="WClub Social"
                      subtitle="Opening WClubBiggs VIP"
                    />
                  </div>
                )}
              </div>
            ) : (
              <div className="relative flex-1 min-h-0">
                <BiggsVipPhone app={phoneApp} data={vipPhone} onOpenApp={setPhoneApp} />
                {booting && (
                  <div className="absolute inset-0 z-20">
                    <BiggsPhoneScreenBoot title="VIP Phone" subtitle="Opening Biggs VIP Phone" />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* BOTTOM PEARL-WHITE CHIN BEZEL — Centered Pill Home Button (Toggles WClub Social <-> Home) */}
          <div className="shrink-0 h-9 sm:h-10 flex items-center justify-center bg-gradient-to-b from-[#E5E3DD] to-[#D6D4CD]">
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic?.(8);
                playIpodSound('click', { enabled: true });
                setPhoneApp('home');
              }}
              aria-label="Go to phone home screen"
              title="Tap for Phone Home Screen"
              className="min-h-[36px] min-w-[64px] flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
            >
              <span className="w-7 h-[5px] rounded-full bg-[#1C1E21] shadow-inner" />
            </button>
          </div>
        </section>
      </div>

      {/* Live POV Switcher so users can watch Biggs use his phone from Behind, Facing, Eyes, or House */}
      {onSelectView && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          role="radiogroup"
          aria-label="Watch Biggs camera angle"
          className="relative z-10 pointer-events-auto flex items-center gap-0.5 rounded-full bg-[#07191C]/90 border border-[#D8B15A]/45 p-1 shadow-[0_8px_22px_rgba(0,0,0,0.42)]"
        >
          {PHONE_POVS.map(({ id, label, icon: Icon }) => {
            const active = view === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  onTriggerHaptic?.(6);
                  onSelectView(id);
                  setPeekBiggs(true);
                }}
                className={`min-h-[34px] px-2.5 rounded-full text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                  active ? 'bg-emerald-600 text-white' : 'text-white/85 hover:bg-white/12'
                }`}
              >
                <Icon className="w-3 h-3" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
