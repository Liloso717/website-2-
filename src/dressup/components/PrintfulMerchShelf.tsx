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
  isOfficialMerchItem,
} from '../data/productArt';
import { getCachedMerchCutout, getMerchCutout } from '../utils/merchCutouts';
import { swatchBackground } from '../utils/variants';
import {
  getStorefrontBagCount,
  STOREFRONT_BAG_UPDATED_EVENT,
} from '../utils/storefrontBag';
import {
  formatShopPrice,
  shopProductToWardrobeItem,
  useShopCatalog,
} from '../../services/shopifyShop';
import { PrintfulProductViewModal } from './PrintfulProductViewModal';

const FALLBACK_STORE_LINK = `${PRINTFUL_STORE_URL}/?utm_source=thewclubbiggs&utm_medium=site&utm_campaign=rack_shelf`;

interface PrintfulMerchShelfProps {
  onTickSound?: () => void;
  onOpenBag?: () => void;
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
  if (item.merchCategory === 'scarves' || item.category === 'headwear') {
    // Lightweight bandana & knit beanie: breezy, lively fabric flutter
    return { k: 40, c: 3.4, kHem: 50, cHem: 4.8 };
  }
  // Shorts, jerseys & boxer briefs: crisp medium swing
  return { k: 31, c: 3.15, kHem: 44, cHem: 4.5 };
}

/**
 * Brushed-chrome boutique hanger SVG mounted cleanly onto the horizontal rail.
 */
const RailHangerHardware: React.FC<{ item: WardrobeItem }> = ({ item }) => {
  const isClip =
    item.merchCategory === 'underwear' ||
    item.merchCategory === 'scarves' ||
    item.category === 'bottoms' ||
    item.category === 'headwear';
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
        {/* Matte-ink pinch clips */}
        <rect x="28" y="19" width="9" height="12" rx="2" fill="#1B1815" stroke="#0A0A0A" strokeWidth="1" />
        <rect x="83" y="19" width="9" height="12" rx="2" fill="#1B1815" stroke="#0A0A0A" strokeWidth="1" />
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
export const PrintfulMerchShelf: React.FC<PrintfulMerchShelfProps> = ({
  onTickSound,
  onOpenBag,
}) => {
  const { storeUrl, products: shopProducts } = useShopCatalog();
  const activeStoreHref = storeUrl ?? FALLBACK_STORE_LINK;

  const products = useMemo(() => {
    const byId = new Map<string, WardrobeItem>();
    for (const item of WARDROBE_ITEMS) {
      if (isOfficialMerchItem(item.id)) {
        byId.set(item.id, item);
      }
    }
    if (shopProducts.length === 0) {
      return [...byId.values()];
    }
    // Follow live Shopify store order (newest drops first), auto-including any newly published products
    const ordered: WardrobeItem[] = [];
    const seen = new Set<string>();
    for (const sp of shopProducts) {
      const existing = byId.get(sp.itemId);
      ordered.push(existing ?? shopProductToWardrobeItem(sp));
      seen.add(sp.itemId);
    }
    for (const [id, item] of byId.entries()) {
      if (!seen.has(id)) ordered.push(item);
    }
    return ordered;
  }, [shopProducts]);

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
        aria-label="Official W Club Merch Shop Rail"
        className="shrink-0 w-full bg-gradient-to-b from-[#FAF7F0] via-white to-[#F7F3EA] border-b border-[#1B1815]/15 select-none"
      >
        {/* Compact Header Strip */}
        <div className="flex items-center justify-between gap-2 px-3 sm:px-5 pt-2.5 pb-2">
          <div className="min-w-0">
            <h3 className="font-display font-extrabold text-sm sm:text-[15px] text-[#1B1815] leading-tight truncate">
              Official Merch Shop Rail
            </h3>
            <p className="text-[11px] sm:text-[12px] font-medium text-[#1B1815]/60 leading-tight truncate mt-0.5">
              {products.length} live pieces · tap any garment to inspect, size &amp; bag
            </p>
          </div>

          <div className="shrink-0 flex items-center gap-1.5">
            {/* Rail glide step buttons */}
            <div className="hidden sm:flex items-center gap-1 mr-1">
              <button
                type="button"
                onClick={() => stepRail(-1)}
                aria-label="Glide rail left"
                className="w-8 h-8 rounded-lg bg-white hover:bg-[#F4EEE0] border border-[#1B1815]/15 text-[#1B1815] inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => stepRail(1)}
                aria-label="Glide rail right"
                className="w-8 h-8 rounded-lg bg-white hover:bg-[#F4EEE0] border border-[#1B1815]/15 text-[#1B1815] inline-flex items-center justify-center transition-colors cursor-pointer"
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
                  if (onOpenBag) {
                    onOpenBag();
                  } else {
                    setOpenWithBag(true);
                    setSelectedItem(products[0]);
                  }
                }}
                aria-label={`View bag with ${bagCount} items`}
                className="h-9 px-3 rounded-lg bg-white hover:bg-[#F4EEE0] border border-[#1B1815]/20 text-[#1B1815] inline-flex items-center gap-1.5 text-[12px] font-extrabold transition-colors cursor-pointer whitespace-nowrap"
              >
                <ShoppingBag className="w-3.5 h-3.5 text-[#1B1815]" />
                <span>Bag</span>
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#34C786] text-[#063B24] text-[11px] font-mono-tabular font-extrabold inline-flex items-center justify-center leading-none">
                  {bagCount}
                </span>
              </button>
            )}

            <a
              href={activeStoreHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onTickSound?.()}
              className="shrink-0 inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#1B1815] hover:bg-[#2C2722] text-[#FAF7F0] text-[12px] font-extrabold whitespace-nowrap transition-colors"
            >
              <span>Shop Store</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#F7DF94]" />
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
            className="pointer-events-none absolute top-[16px] left-2 sm:left-4 right-2 sm:right-4 z-10 h-[8px] rounded-full bg-gradient-to-b from-[#F8FAFC] via-[#94A3B8] to-[#334155] shadow-[0_4px_10px_rgba(27,24,21,0.18)]"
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
                const liveProduct = shopProducts.find((p) => p.itemId === item.id);
                const cutout = cutouts[item.id];
                const fallbackPhoto = liveProduct?.imageUrl ?? getProductPhotoUrl(item.id);
                const imgSrc = cutout ?? fallbackPhoto;
                const displayTitle = item.variant
                  ? item.variant.groupName
                  : liveProduct?.title || item.name;
                const variantLabel = item.variant?.label;
                const liveVariant = liveProduct?.variants.find((v) => v.available) ?? liveProduct?.variants[0];
                const displayPrice = liveVariant
                  ? formatShopPrice(liveVariant.price, liveVariant.currency)
                  : `$${item.price.toFixed(2)}`;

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
                      aria-label={`Inspect ${item.name} in 3D, ${displayPrice}`}
                      className="group w-full flex flex-col items-center text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B1815] rounded-xl pb-1 cursor-pointer"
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
                                  ? 'drop-shadow-[0_10px_10px_rgba(27,24,21,0.16)]'
                                  : 'mix-blend-multiply'
                              }`}
                            />
                          ) : (
                            <div className="w-16 h-16 rounded-lg bg-[#FAF7F0] border border-[#1B1815]/15 flex items-center justify-center">
                              <ShoppingBag className="w-6 h-6 text-[#1B1815]/40" />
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
                        className="w-16 h-1.5 rounded-full bg-[#1B1815]/12 blur-[2px] mt-0.5 mb-1.5 will-change-transform"
                      />

                      {/* Clean Hang-Tag Metadata */}
                      <div className="w-full px-1">
                        <div className="text-[12px] font-bold text-[#1B1815] group-hover:underline underline-offset-2 leading-tight truncate transition-colors">
                          {displayTitle}
                        </div>
                        <div className="mt-0.5 flex items-center justify-center gap-1.5 text-[11px]">
                          {item.variant && (
                            <span
                              aria-hidden="true"
                              className="w-2.5 h-2.5 rounded-full border border-[#1B1815]/30 shrink-0"
                              style={{ background: swatchBackground(item.variant.colors) }}
                            />
                          )}
                          {variantLabel && (
                            <span className="font-medium text-[#1B1815]/65 truncate max-w-[68px]">
                              {variantLabel}
                            </span>
                          )}
                          {variantLabel && <span className="text-[#1B1815]/35">·</span>}
                          <span className="font-mono-tabular font-extrabold text-[#1B1815]">
                            {displayPrice}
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
          onOpenBag={
            onOpenBag
              ? () => {
                  setSelectedItem(null);
                  setOpenWithBag(false);
                  onOpenBag();
                }
              : undefined
          }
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
