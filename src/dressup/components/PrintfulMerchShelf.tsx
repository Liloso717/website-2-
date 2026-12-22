/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ShoppingBag,
} from 'lucide-react';
import { PRINTFUL_STORE_URL, WARDROBE_ITEMS } from '../data/wardrobe';
import type { WardrobeItem } from '../types/wardrobe';
import {
  getMerchProxyPhotoUrl,
  getProductPhotoUrl,
} from '../data/productArt';
import { getCachedMerchCutout, getMerchCutout } from '../utils/merchCutouts';
import { swatchBackground } from '../utils/variants';
import {
  getStorefrontBagCount,
  STOREFRONT_BAG_UPDATED_EVENT,
} from '../utils/storefrontBag';
import { PrintfulProductViewModal } from './PrintfulProductViewModal';

const STORE_LINK = `${PRINTFUL_STORE_URL}/?utm_source=thewclubbiggs&utm_medium=site&utm_campaign=rack_shelf`;

interface PrintfulMerchShelfProps {
  onTickSound?: () => void;
}

interface GarmentPhysicsState {
  angle: number; // Hanger pivot angle in degrees
  angularVel: number;
  hemSkew: number; // Secondary lower-hem fabric skew in degrees
  hemVel: number;
  twistY: number; // Subtle rotateY cloth flutter in degrees
  k: number; // Spring stiffness (lighter items swing quicker)
  c: number; // Damping
  kHem: number;
  cHem: number;
}

function getPhysicsTuning(item: WardrobeItem): Pick<GarmentPhysicsState, 'k' | 'c' | 'kHem' | 'cHem'> {
  if (item.merchCategory === 'long-sleeve-shirts') {
    // Heavy knit sweater: deeper, slower swing
    return { k: 22, c: 2.75, kHem: 36, cHem: 4.4 };
  }
  if (item.merchCategory === 'scarves') {
    // Lightweight bandana: breezy, lively fabric flutter
    return { k: 42, c: 3.4, kHem: 52, cHem: 4.8 };
  }
  // Boxer briefs: crisp medium swing
  return { k: 31, c: 3.15, kHem: 44, cHem: 4.5 };
}

/**
 * Brushed-chrome boutique hanger SVG mounted cleanly onto the horizontal rail.
 */
const RailHangerHardware: React.FC<{ item: WardrobeItem }> = ({ item }) => {
  const isClip = item.merchCategory === 'underwear' || item.merchCategory === 'scarves';
  if (isClip) {
    return (
      <svg
        viewBox="0 0 120 34"
        className="w-[104px] h-[28px] overflow-visible pointer-events-none select-none -mb-1.5"
        aria-hidden="true"
      >
        {/* Hook gripping the rail */}
        <path
          d="M 60 2 C 67 2, 69 10, 62 14 L 60 15 L 60 22"
          fill="none"
          stroke="#64748B"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M 59.5 2 C 66 2, 68 9.5, 61.5 13.5"
          fill="none"
          stroke="#F8FAFC"
          strokeWidth="1"
          strokeLinecap="round"
        />
        {/* Straight chrome bar */}
        <line
          x1="20"
          y1="23"
          x2="100"
          y2="23"
          stroke="#475569"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <line
          x1="22"
          y1="22.2"
          x2="98"
          y2="22.2"
          stroke="#E2E8F0"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        {/* Royal-blue pinch clips */}
        <rect x="28" y="19" width="9" height="12" rx="2" fill="#0D2F8A" stroke="#061D5C" strokeWidth="1" />
        <rect x="83" y="19" width="9" height="12" rx="2" fill="#0D2F8A" stroke="#061D5C" strokeWidth="1" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 132 38"
      className="w-[116px] h-[32px] overflow-visible pointer-events-none select-none -mb-2.5"
      aria-hidden="true"
    >
      {/* Hook gripping the rail */}
      <path
        d="M 66 2 C 73 2, 75 10, 68 14 L 66 15 L 66 21"
        fill="none"
        stroke="#64748B"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M 65.5 2 C 72 2, 74 9.5, 67.5 13.5"
        fill="none"
        stroke="#F8FAFC"
        strokeWidth="1"
        strokeLinecap="round"
      />
      {/* Sloped boutique shoulder bar */}
      <path
        d="M 16 34 Q 41 20 66 20 Q 91 20 116 34"
        fill="none"
        stroke="#475569"
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      <path
        d="M 18 33 Q 42 19.5 66 19.5 Q 90 19.5 114 33"
        fill="none"
        stroke="#F1F5F9"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
};

/**
 * Interactive Printful Shop Rail sitting on top of the 3D rack:
 * garments hang from chrome hangers along a brushed steel rail and swing like
 * real fabric as you scroll, drag, step, or brush across them. Tapping any
 * piece opens the 360° turnable Product View with sizing & Add to Bag.
 */
export const PrintfulMerchShelf: React.FC<PrintfulMerchShelfProps> = ({ onTickSound }) => {
  const products = useMemo(
    () => WARDROBE_ITEMS.filter((item) => item.id.startsWith('wcb-printful-') && item.affiliateUrl),
    []
  );

  const [cutouts, setCutouts] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const item of products) {
      const cached = getCachedMerchCutout(item.id);
      if (cached) initial[item.id] = cached;
    }
    return initial;
  });

  const [selectedItem, setSelectedItem] = useState<WardrobeItem | null>(null);
  const [openWithBag, setOpenWithBag] = useState(false);
  const [bagCount, setBagCount] = useState<number>(() => getStorefrontBagCount());

  const railScrollRef = useRef<HTMLDivElement | null>(null);
  const hangerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const fabricRefs = useRef<(HTMLDivElement | null)[]>([]);
  const shadowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const physicsRef = useRef<GarmentPhysicsState[]>([]);
  const lastScrollRef = useRef({ left: 0, time: 0 });
  const dragStateRef = useRef({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    movedPx: 0,
    lastClientX: 0,
    lastTime: 0,
  });
  const lastBrushSoundRef = useRef(0);

  // Sync bag badge with global storefront bag updates
  useEffect(() => {
    const sync = () => setBagCount(getStorefrontBagCount());
    window.addEventListener(STOREFRONT_BAG_UPDATED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(STOREFRONT_BAG_UPDATED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  // Pre-extract transparent cutouts for all hanging Printful pieces
  useEffect(() => {
    let cancelled = false;
    for (const item of products) {
      if (getCachedMerchCutout(item.id)) continue;
      const proxied = getMerchProxyPhotoUrl(item.id);
      if (!proxied) continue;
      getMerchCutout(item.id, proxied)
        .then((url) => {
          if (cancelled || !url) return;
          setCutouts((prev) => (prev[item.id] === url ? prev : { ...prev, [item.id]: url }));
        })
        .catch(() => {
          // Keep photo fallback
        });
    }
    return () => {
      cancelled = true;
    };
  }, [products]);

  // Initialize coupled pendulum + fabric-hem physics states for each product
  if (physicsRef.current.length !== products.length) {
    physicsRef.current = products.map((item) => ({
      angle: 0,
      angularVel: 0,
      hemSkew: 0,
      hemVel: 0,
      twistY: 0,
      ...getPhysicsTuning(item),
    }));
  }

  // Apply a directional impulse to all garments (e.g. rail sliding) or one garment (brush)
  const kickAllGarments = useCallback((impulseDegPerSec: number) => {
    const clamped = Math.max(-145, Math.min(145, impulseDegPerSec));
    physicsRef.current.forEach((p, idx) => {
      // Slight stagger so garments cascade naturally along the rail
      const phaseFactor = 0.88 + ((idx * 17) % 10) * 0.025;
      p.angularVel += clamped * phaseFactor;
      p.hemVel -= clamped * 0.34 * phaseFactor;
    });
  }, []);

  const brushGarment = useCallback(
    (index: number, velocityX: number) => {
      const impulse = Math.max(-130, Math.min(130, velocityX * 0.14));
      const target = physicsRef.current[index];
      if (!target || Math.abs(impulse) < 4) return;
      target.angularVel += impulse;
      target.hemVel -= impulse * 0.42;

      // Sympathetic ripple into immediate neighbors
      const left = physicsRef.current[index - 1];
      const right = physicsRef.current[index + 1];
      if (left) {
        left.angularVel += impulse * 0.24;
        left.hemVel -= impulse * 0.1;
      }
      if (right) {
        right.angularVel += impulse * 0.24;
        right.hemVel -= impulse * 0.1;
      }

      const now = performance.now();
      if (Math.abs(impulse) > 36 && now - lastBrushSoundRef.current > 240) {
        lastBrushSoundRef.current = now;
        onTickSound?.();
      }
    },
    [onTickSound]
  );

  // Coupled spring-pendulum & fabric-drape animation loop (direct DOM transforms, 60fps)
  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.04, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const list = physicsRef.current;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];

        // Primary damped hanger pendulum
        const alpha = -p.k * p.angle - p.c * p.angularVel;
        p.angularVel += alpha * dt;
        p.angle += p.angularVel * dt;
        p.angle = Math.max(-24, Math.min(24, p.angle));

        // Secondary lower-hem fabric lag (bends & drapes opposite acceleration)
        const targetHem = p.angle * 0.52 - p.angularVel * 0.065;
        const hemAlpha = -p.kHem * (p.hemSkew - targetHem) - p.cHem * p.hemVel;
        p.hemVel += hemAlpha * dt;
        p.hemSkew += p.hemVel * dt;
        p.hemSkew = Math.max(-14, Math.min(14, p.hemSkew));

        // Gentle cloth depth flutter around Y axis as fabric catches air
        const targetTwist = Math.max(-16, Math.min(16, p.angularVel * 0.14 + p.hemSkew * 0.45));
        p.twistY += (targetTwist - p.twistY) * (1 - Math.exp(-dt * 10));

        const hangerEl = hangerRefs.current[i];
        if (hangerEl) {
          hangerEl.style.transform = `rotate(${p.angle.toFixed(2)}deg)`;
        }

        const fabricEl = fabricRefs.current[i];
        if (fabricEl) {
          // Cloth bend: subtle skewX + 3D perspective turn + tiny shear scale
          const stretchY = 1 + Math.min(0.03, Math.abs(p.hemSkew) * 0.0018);
          fabricEl.style.transform = `perspective(520px) rotateY(${p.twistY.toFixed(
            2
          )}deg) skewX(${(-p.hemSkew * 0.72).toFixed(2)}deg) scaleY(${stretchY.toFixed(4)})`;
        }

        const shadowEl = shadowRefs.current[i];
        if (shadowEl) {
          const shiftX = -p.angle * 0.85;
          const scaleX = 1 + Math.min(0.18, Math.abs(p.angle) * 0.008);
          shadowEl.style.transform = `translateX(${shiftX.toFixed(1)}px) scaleX(${scaleX.toFixed(3)})`;
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    // Subtle welcome breeze when the shop rail mounts so garments feel alive immediately
    kickAllGarments(26);
    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [kickAllGarments]);

  // Rail scroll velocity listener (wheel, touch swipe, or step buttons)
  const handleRailScroll = useCallback(() => {
    const el = railScrollRef.current;
    if (!el) return;
    const now = performance.now();
    const prev = lastScrollRef.current;
    const dt = Math.max(8, now - prev.time);
    const dx = el.scrollLeft - prev.left;
    lastScrollRef.current = { left: el.scrollLeft, time: now };

    if (Math.abs(dx) > 0.4 && dt < 220) {
      // Scrolling right (dx > 0) shifts content left -> garments swing right (positive lag)
      const velocity = (dx / dt) * 16.6;
      kickAllGarments(velocity * 2.1);
    }
  }, [kickAllGarments]);

  // Pointer drag along the shop rail (mouse only — touch uses native browser scrolling so vertical/horizontal swipes stay zero-friction)
  const handleRailPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const el = railScrollRef.current;
    if (!el || e.pointerType !== 'mouse' || e.button !== 0) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      movedPx: 0,
      lastClientX: e.clientX,
      lastTime: performance.now(),
    };
  }, []);

  const handleRailPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType !== 'mouse') return;
      const drag = dragStateRef.current;
      const el = railScrollRef.current;
      const now = performance.now();
      const dt = Math.max(8, now - drag.lastTime);
      const dx = e.clientX - drag.lastClientX;
      drag.lastClientX = e.clientX;
      drag.lastTime = now;

      if (drag.active && el) {
        const totalDx = e.clientX - drag.startX;
        drag.movedPx = Math.max(drag.movedPx, Math.abs(totalDx));
        el.scrollLeft = drag.startScrollLeft - totalDx;
        // Even if rail is already at scroll bounds (e.g. desktop wide view), dragging still swings the garments like pulling along a rail!
        const vx = (dx / dt) * 16.6;
        if (Math.abs(vx) > 0.3) {
          kickAllGarments(-vx * 2.6);
        }
      }
    },
    [kickAllGarments]
  );

  const handleRailPointerEnd = useCallback(() => {
    dragStateRef.current.active = false;
  }, []);

  // Glide / step along the rail with Prev / Next controls
  const stepRail = useCallback(
    (dir: -1 | 1) => {
      onTickSound?.();
      const el = railScrollRef.current;
      if (el) {
        const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
        if (maxScroll > 8) {
          el.scrollBy({ left: dir * 210, behavior: 'smooth' });
        }
      }
      // Always impart a lush fabric wave along the rail
      kickAllGarments(dir * 68);
    },
    [kickAllGarments, onTickSound]
  );

  const handleOpenProduct = useCallback(
    (item: WardrobeItem) => {
      if (dragStateRef.current.movedPx > 8) return;
      onTickSound?.();
      setOpenWithBag(false);
      setSelectedItem(item);
    },
    [onTickSound]
  );

  if (products.length === 0) return null;

  return (
    <>
      <section
        aria-label="Official Printful Merch Shop Rail"
        className="shrink-0 w-full bg-gradient-to-b from-[#F4F8FF] via-white to-[#EFF6FF] border-b-2 border-[#0D2F8A] select-none"
      >
        {/* Compact Header Strip */}
        <div className="flex items-center justify-between gap-2 px-3 sm:px-5 pt-2 pb-1.5">
          <div className="min-w-0">
            <h3 className="font-display font-extrabold text-sm sm:text-[15px] text-[#061D5C] leading-tight truncate">
              Printful Shop Rail
            </h3>
            <p className="text-[11px] sm:text-[12px] font-semibold text-[#1D4ED8] leading-tight truncate">
              Glide along the rail · tap any piece to turn, size &amp; bag
            </p>
          </div>

          <div className="shrink-0 flex items-center gap-1.5">
            {/* Rail glide step buttons */}
            <div className="hidden sm:flex items-center gap-1 mr-1">
              <button
                type="button"
                onClick={() => stepRail(-1)}
                aria-label="Glide rail left"
                className="w-8 h-8 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] text-[#061D5C] inline-flex items-center justify-center transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => stepRail(1)}
                aria-label="Glide rail right"
                className="w-8 h-8 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] text-[#061D5C] inline-flex items-center justify-center transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Live Bag button when items are in bag */}
            {bagCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  onTickSound?.();
                  setOpenWithBag(true);
                  setSelectedItem(products[0]);
                }}
                aria-label={`View bag with ${bagCount} items`}
                className="h-9 px-3 rounded-full bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#0D2F8A]/30 text-[#061D5C] inline-flex items-center gap-1.5 text-[12px] font-extrabold transition-colors"
              >
                <ShoppingBag className="w-3.5 h-3.5 text-[#0D2F8A]" />
                <span className="font-mono-tabular">Bag ({bagCount})</span>
              </button>
            )}

            <a
              href={STORE_LINK}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onTickSound?.()}
              className="shrink-0 inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-[#0D2F8A] hover:bg-[#061D5C] text-[#8CF7BE] text-[12px] font-extrabold whitespace-nowrap transition-colors"
            >
              <span>Shop Store</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Physical Hanging Rail Viewport */}
        <div className="relative px-2 sm:px-4 pb-2 pt-0.5">
          {/* Left & Right wall rail mount brackets */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[11px] left-1 sm:left-3 z-20 w-3 h-5 rounded-r-md bg-gradient-to-b from-[#CBD5E1] via-[#64748B] to-[#334155] shadow-sm"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[11px] right-1 sm:right-3 z-20 w-3 h-5 rounded-l-md bg-gradient-to-b from-[#CBD5E1] via-[#64748B] to-[#334155] shadow-sm"
          />

          {/* Continuous Brushed-Steel Horizontal Shop Rail Bar */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[16px] left-2 sm:left-4 right-2 sm:right-4 z-10 h-[8px] rounded-full bg-gradient-to-b from-[#F8FAFC] via-[#94A3B8] to-[#334155] shadow-[0_4px_10px_rgba(6,29,92,0.22)]"
          >
            <div className="w-full h-[2px] mt-[1px] rounded-full bg-white/80" />
          </div>

          {/* Scrollable / Draggable Garment Track */}
          <div
            ref={railScrollRef}
            onScroll={handleRailScroll}
            onPointerDown={handleRailPointerDown}
            onPointerMove={handleRailPointerMove}
            onPointerUp={handleRailPointerEnd}
            onPointerCancel={handleRailPointerEnd}
            onPointerLeave={handleRailPointerEnd}
            className="relative z-10 overflow-x-auto touch-auto cursor-grab active:cursor-grabbing [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <ul className="flex items-start justify-start sm:justify-around gap-3 sm:gap-5 min-w-max px-6 pt-[14px] pb-2">
              {products.map((item, idx) => {
                const cutout = cutouts[item.id];
                const fallbackPhoto = getProductPhotoUrl(item.id);
                const imgSrc = cutout ?? fallbackPhoto;
                const displayTitle = item.variant ? item.variant.groupName : item.name;
                const variantLabel = item.variant?.label;

                return (
                  <li
                    key={item.id}
                    className="shrink-0 w-[144px] sm:w-[164px] flex flex-col items-center"
                    onPointerMove={(e) => {
                      // Brushing cursor across a hanging garment imparts natural fabric swing
                      if (e.pointerType === 'mouse' && !dragStateRef.current.active) {
                        const vx = e.movementX * 4.5;
                        if (Math.abs(vx) > 3) {
                          brushGarment(idx, vx);
                        }
                      }
                    }}
                    onPointerEnter={() => {
                      brushGarment(idx, 18);
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenProduct(item)}
                      aria-label={`Inspect ${item.name} in 3D, $${item.price.toFixed(2)}`}
                      className="group w-full flex flex-col items-center text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D2F8A] rounded-xl pb-1"
                    >
                      {/* Hanging Pivot Assembly (swings around top rail hook) */}
                      <div
                        ref={(el) => {
                          hangerRefs.current[idx] = el;
                        }}
                        style={{ transformOrigin: '50% 4px' }}
                        className="relative flex flex-col items-center will-change-transform"
                      >
                        {/* Chrome Hanger Hook & Shoulder / Clip Bar */}
                        <RailHangerHardware item={item} />

                        {/* Fabric Garment Body (secondary hem skew + subtle 3D flutter) */}
                        <div
                          ref={(el) => {
                            fabricRefs.current[idx] = el;
                          }}
                          style={{ transformOrigin: '50% 0%' }}
                          className="relative w-[112px] h-[94px] sm:w-[122px] sm:h-[104px] flex items-start justify-center will-change-transform"
                        >
                          {imgSrc ? (
                            <img
                              src={imgSrc}
                              alt={item.name}
                              loading="eager"
                              decoding="async"
                              draggable={false}
                              className={`max-w-full max-h-full object-contain select-none transition-transform duration-200 group-hover:scale-[1.04] ${
                                cutout
                                  ? 'drop-shadow-[0_10px_10px_rgba(6,29,92,0.18)]'
                                  : 'mix-blend-multiply'
                              }`}
                            />
                          ) : (
                            <div className="w-16 h-16 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center">
                              <ShoppingBag className="w-6 h-6 text-[#0D2F8A]/50" />
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Soft floor/wall swing shadow underneath garment */}
                      <div
                        ref={(el) => {
                          shadowRefs.current[idx] = el;
                        }}
                        aria-hidden="true"
                        className="w-16 h-1.5 rounded-full bg-[#061D5C]/12 blur-[2px] mt-0.5 mb-1.5 will-change-transform"
                      />

                      {/* Clean Hang-Tag Metadata */}
                      <div className="w-full px-1">
                        <div className="text-[12px] font-extrabold text-[#061D5C] group-hover:text-[#1D4ED8] leading-tight truncate transition-colors">
                          {displayTitle}
                        </div>
                        <div className="mt-0.5 flex items-center justify-center gap-1.5 text-[11px]">
                          {item.variant && (
                            <span
                              aria-hidden="true"
                              className="w-2.5 h-2.5 rounded-full border border-[#0D2F8A]/35 shrink-0"
                              style={{ background: swatchBackground(item.variant.colors) }}
                            />
                          )}
                          {variantLabel && (
                            <span className="font-semibold text-[#133EA8] truncate max-w-[68px]">
                              {variantLabel}
                            </span>
                          )}
                          {variantLabel && <span className="text-[#94A3B8]">·</span>}
                          <span className="font-mono-tabular font-extrabold text-[#061D5C]">
                            ${item.price.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>

      {/* 360° Turnable Product View Modal */}
      {selectedItem && (
        <PrintfulProductViewModal
          initialItem={selectedItem}
          initialShowBag={openWithBag}
          onClose={() => {
            setSelectedItem(null);
            setOpenWithBag(false);
          }}
          onTickSound={onTickSound}
        />
      )}
    </>
  );
};
