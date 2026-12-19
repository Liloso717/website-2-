/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Compass, LayoutGrid, X } from 'lucide-react';
import { twMerge } from 'tailwind-merge';
import { useDissolve } from './DissolveProvider';
import { NavigationCompass, type CompassNavLink } from '@/components/ui/navigation-compass';
import { playIpodSound } from '../../utils/ipodSounds';

export type GooeyMenuTone = 'orange' | 'teal' | 'navy' | 'copper' | 'tan' | 'sand' | 'brown' | 'black';

const TONE_META_HEX: Record<GooeyMenuTone, string> = {
  orange: '#EE6B20',
  teal: '#149691',
  navy: '#1C3E7B',
  copper: '#C26B3B',
  tan: '#DFC39B',
  sand: '#C49E72',
  brown: '#6A4125',
  black: '#24252A',
};

const TONE_BUBBLE_PALETTE: Record<
  GooeyMenuTone,
  {
    bg: string;
    surface: string;
    accent: string;
    fg: string;
    border: string;
    glow: string;
    orbGradient: string;
  }
> = {
  orange: {
    bg: '#D95314',
    surface: 'rgba(255, 134, 82, 0.72)',
    accent: '#FFD8B0',
    fg: '#FFFFFF',
    border: 'rgba(255, 224, 190, 0.88)',
    glow: 'rgba(238, 107, 32, 0.52)',
    orbGradient:
      'radial-gradient(circle at 32% 24%, rgba(255, 226, 196, 0.92) 0%, rgba(255, 132, 66, 0.86) 38%, rgba(226, 82, 22, 0.92) 78%, rgba(164, 48, 8, 0.95) 100%)',
  },
  teal: {
    bg: '#0E7C78',
    surface: 'rgba(45, 206, 194, 0.72)',
    accent: '#C4FFF8',
    fg: '#FFFFFF',
    border: 'rgba(196, 255, 248, 0.88)',
    glow: 'rgba(20, 150, 145, 0.52)',
    orbGradient:
      'radial-gradient(circle at 32% 24%, rgba(206, 255, 250, 0.92) 0%, rgba(45, 196, 186, 0.86) 38%, rgba(16, 138, 132, 0.92) 78%, rgba(9, 88, 86, 0.95) 100%)',
  },
  navy: {
    bg: '#183C80',
    surface: 'rgba(82, 168, 255, 0.74)',
    accent: '#CBE9FF',
    fg: '#FFFFFF',
    border: 'rgba(204, 236, 255, 0.88)',
    glow: 'rgba(31, 123, 245, 0.52)',
    orbGradient:
      'radial-gradient(circle at 32% 24%, rgba(214, 240, 255, 0.92) 0%, rgba(56, 142, 245, 0.86) 38%, rgba(28, 68, 156, 0.92) 78%, rgba(15, 38, 96, 0.95) 100%)',
  },
  copper: {
    bg: '#A6542B',
    surface: 'rgba(228, 138, 86, 0.72)',
    accent: '#FFE2C6',
    fg: '#FFFFFF',
    border: 'rgba(255, 224, 196, 0.88)',
    glow: 'rgba(194, 107, 59, 0.5)',
    orbGradient:
      'radial-gradient(circle at 32% 24%, rgba(255, 226, 200, 0.92) 0%, rgba(218, 128, 76, 0.86) 38%, rgba(176, 86, 40, 0.92) 78%, rgba(118, 52, 20, 0.95) 100%)',
  },
  tan: {
    bg: '#B68E5C',
    surface: 'rgba(244, 220, 182, 0.8)',
    accent: '#FFF6E6',
    fg: '#2B1B0E',
    border: 'rgba(255, 244, 222, 0.92)',
    glow: 'rgba(223, 195, 155, 0.48)',
    orbGradient:
      'radial-gradient(circle at 32% 24%, rgba(255, 250, 238, 0.95) 0%, rgba(235, 208, 168, 0.88) 42%, rgba(196, 158, 108, 0.92) 80%, rgba(146, 110, 66, 0.95) 100%)',
  },
  sand: {
    bg: '#A88254',
    surface: 'rgba(232, 198, 152, 0.78)',
    accent: '#FFF3DF',
    fg: '#28180C',
    border: 'rgba(255, 240, 214, 0.9)',
    glow: 'rgba(196, 158, 114, 0.48)',
    orbGradient:
      'radial-gradient(circle at 32% 24%, rgba(255, 245, 226, 0.94) 0%, rgba(220, 182, 134, 0.88) 42%, rgba(178, 134, 84, 0.92) 80%, rgba(128, 92, 52, 0.95) 100%)',
  },
  brown: {
    bg: '#5B361D',
    surface: 'rgba(156, 98, 58, 0.76)',
    accent: '#F5DFC2',
    fg: '#FFFFFF',
    border: 'rgba(245, 223, 194, 0.85)',
    glow: 'rgba(106, 65, 37, 0.52)',
    orbGradient:
      'radial-gradient(circle at 32% 24%, rgba(242, 208, 174, 0.9) 0%, rgba(154, 96, 56, 0.86) 40%, rgba(106, 62, 32, 0.92) 80%, rgba(68, 38, 18, 0.96) 100%)',
  },
  black: {
    bg: '#232833',
    surface: 'rgba(94, 112, 140, 0.74)',
    accent: '#D8ECFF',
    fg: '#FFFFFF',
    border: 'rgba(220, 236, 255, 0.86)',
    glow: 'rgba(72, 118, 184, 0.46)',
    orbGradient:
      'radial-gradient(circle at 32% 24%, rgba(210, 224, 242, 0.86) 0%, rgba(84, 98, 120, 0.88) 42%, rgba(36, 42, 54, 0.94) 80%, rgba(16, 20, 28, 0.97) 100%)',
  },
};

export interface GooeyMenuItem {
  icon: React.ReactNode;
  label: string;
  onPress?: () => void;
  href?: string;
  tone?: GooeyMenuTone;
}

export interface GooeyMenuProps {
  items: GooeyMenuItem[];
  open?: boolean;
  onOpenChange?: (next: boolean) => void;
  exploreAllAction?: {
    label?: string;
    activeLabel?: string;
    toggleMenu?: boolean;
    onPress?: () => void;
  };
  className?: string;
  triggerClassName?: string;
  itemClassName?: string;
  labelClassName?: string;
  radius?: number;
  buttonSize?: number;
  itemSize?: number;
  hidden?: boolean;
  onTriggerHaptic?: (pattern?: number | number[]) => void;
  ariaLabel?: string;
}

export const GooeyMenu = React.memo(function GooeyMenu({
  items,
  open: controlledOpen,
  onOpenChange,
  exploreAllAction,
  className,
  triggerClassName,
  itemClassName,
  labelClassName,
  buttonSize = 44,
  itemSize = 32,
  hidden = false,
  onTriggerHaptic,
  ariaLabel = 'Explore quick actions',
}: GooeyMenuProps) {
  const { filterId, reducedMotion } = useDissolve();
  const [internalOpen, setInternalOpen] = useState(false);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [compassActiveIndex, setCompassActiveIndex] = useState<number | null>(null);
  const [viewportHeight, setViewportHeight] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerHeight : 840
  );
  const [isCoarsePointer] = useState<boolean>(() =>
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches)
  );
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => setViewportHeight(window.innerHeight);
    window.addEventListener('resize', handleResize, { passive: true });
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;

  // Keep SVG metaball blur filter active ONLY while menu is open or finishing its close spring
  const [gooLayerActive, setGooLayerActive] = useState(false);
  useEffect(() => {
    if (open) {
      setGooLayerActive(true);
      return;
    }
    const timer = window.setTimeout(() => setGooLayerActive(false), 380);
    return () => window.clearTimeout(timer);
  }, [open]);

  const setOpen = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const resolved = typeof next === 'function' ? next(open) : next;
      if (!isControlled) {
        setInternalOpen(resolved);
      }
      onOpenChange?.(resolved);
      if (!resolved) {
        setHoveredIndex(null);
        setCompassActiveIndex(null);
      }
    },
    [isControlled, onOpenChange, open]
  );

  // Close automatically when hidden (e.g., modal or drawer opens)
  useEffect(() => {
    if (hidden && open) {
      setOpen(false);
    }
  }, [hidden, open, setOpen]);

  // Close on Escape key or outside click while open
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-gooey-trigger]')) {
        return;
      }
      if (rootRef.current && !rootRef.current.contains(target as Node)) {
        setOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [open, setOpen]);

  const count = items.length;
  // Dynamically fit all items safely between the bottom dock and the top header with zero label overlap
  const safeAvailableHeight = Math.max(280, viewportHeight - 134);
  const maxStepForViewport =
    count > 1 ? Math.floor((safeAvailableHeight - buttonSize - 52) / (count - 1)) : 38;
  const verticalStep = Math.max(26, Math.min(38, maxStepForViewport));
  const effectiveItemSize =
    verticalStep < 30 ? Math.min(itemSize, 26) : verticalStep < 34 ? Math.min(itemSize, 28) : itemSize;
  const firstDropY = buttonSize + 26;
  const bowDepth = count > 8 ? 34 : 46;
  const triggerOffset = (buttonSize - effectiveItemSize) / 2;

  // Order items[0] at top down to items[count - 1] above the trigger along a smooth leftward-bowing arc
  const dropCoords = items.map((_, index) => {
    const slotFromBottom = count - 1 - index;
    const t = count <= 1 ? 0.5 : slotFromBottom / (count - 1);
    const x = -Math.round(Math.sin(t * Math.PI) * bowDepth + 6);
    const y = -(firstDropY + slotFromBottom * verticalStep);
    return { x, y, slotFromBottom };
  });

  const topDropY = count > 0 ? firstDropY + (count - 1) * verticalStep : firstDropY;
  const hasSeparateExploreAction = Boolean(exploreAllAction && !exploreAllAction.toggleMenu);
  const exploreAllClosedY = -(buttonSize + 10);
  const exploreAllOpenY = -(topDropY + Math.max(32, verticalStep + 2));

  const reservedWidth = bowDepth + effectiveItemSize + 190;
  const reservedHeight = hasSeparateExploreAction
    ? Math.abs(exploreAllOpenY) + 36
    : topDropY + effectiveItemSize + 24;

  const handleToggle = (event: React.MouseEvent) => {
    event.stopPropagation();
    const next = !open;
    onTriggerHaptic?.(next ? [8, 18, 6] : 6);
    setOpen(next);
  };

  const handleItemActivate = useCallback(
    (item: GooeyMenuItem, event?: React.MouseEvent) => {
      event?.stopPropagation();
      onTriggerHaptic?.(10);
      if (item.href) {
        window.setTimeout(() => setOpen(false), 60);
        return;
      }
      setOpen(false);
      item.onPress?.();
    },
    [onTriggerHaptic, setOpen]
  );

  const compassLinks = useMemo<CompassNavLink[]>(() => {
    const total = Math.max(1, items.length);
    return items.map((item, idx) => ({
      angle: Math.round((idx * 360) / total),
      label: item.label,
      href: item.href || `#nav-${item.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      onSelect: () => handleItemActivate(item),
    }));
  }, [items, handleItemActivate]);

  const handleActiveCompassLink = useCallback(
    (link: CompassNavLink | null) => {
      if (!link) return;
      const idx = items.findIndex((i) => i.label === link.label);
      if (idx !== -1) {
        setCompassActiveIndex((prev) => {
          if (prev !== null && prev !== idx) {
            playIpodSound('click', { dir: idx > prev ? 1 : -1 });
          }
          return idx;
        });
      }
    },
    [items]
  );

  const handleCenterSelect = useCallback(() => {
    const idx = compassActiveIndex ?? 0;
    const target = items[idx];
    if (target) {
      playIpodSound('select');
      handleItemActivate(target);
    }
  }, [compassActiveIndex, items, handleItemActivate]);

  const activeCompassTone: GooeyMenuTone =
    items[hoveredIndex ?? compassActiveIndex ?? 0]?.tone ?? 'orange';
  const activeBubblePalette = TONE_BUBBLE_PALETTE[activeCompassTone] || TONE_BUBBLE_PALETTE.orange;

  const itemSpring = reducedMotion
    ? { duration: 0.01 }
    : { type: 'spring' as const, stiffness: 410, damping: 27, mass: 0.72 };

  return (
    <motion.div
      ref={rootRef}
      data-no-scrub
      data-gooey-root
      animate={{
        opacity: hidden ? 0 : 1,
        scale: hidden ? 0.94 : 1,
      }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      style={{ width: reservedWidth, height: reservedHeight }}
      className={twMerge(
        'fixed bottom-[62px] sm:bottom-[68px] right-3.5 sm:right-5 z-40 mb-safe pointer-events-none select-none',
        className
      )}
    >
      {/* Layer 1: Liquid SVG Metaball Gooey Layer (mounted strictly while open/settling) */}
      {(open || gooLayerActive) && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            filter:
              !reducedMotion && !isCoarsePointer && gooLayerActive
                ? `url(#${filterId})`
                : undefined,
          }}
        >
          {/* Liquid drops pouring out from the trigger along the smooth upward-left arc */}
          {items.map((item, index) => {
            const { x, y, slotFromBottom } = dropCoords[index];
            const delaySec = reducedMotion ? 0 : (open ? slotFromBottom * 0.022 : index * 0.014);

            return (
              <motion.div
                key={`goo-${item.label}`}
                initial={{ x: 0, y: 0, scale: 0.55 }}
                animate={{
                  x: open ? x : 0,
                  y: open ? y : 0,
                  scale: open ? 1 : 0.55,
                }}
                transition={{ ...itemSpring, delay: delaySec }}
                style={{
                  width: effectiveItemSize,
                  height: effectiveItemSize,
                  right: triggerOffset,
                  bottom: triggerOffset,
                  backgroundColor: item.tone
                    ? TONE_META_HEX[item.tone]
                    : 'var(--dissolve-goo-fill, #EE6B20)',
                }}
                className="absolute rounded-full"
              />
            );
          })}

          {/* Anchor liquid disc behind the floating trigger button */}
          <motion.div
            animate={{ scale: open ? 0.94 : 1 }}
            transition={itemSpring}
            style={{
              width: buttonSize,
              height: buttonSize,
              right: 0,
              bottom: 0,
              backgroundColor: 'var(--dissolve-goo-fill, #EE6B20)',
            }}
            className="absolute rounded-full"
          />
        </div>
      )}

      {/* Layer 2: Slim Gooey Drawdown Items + Petite Spinnable Compass Dial + Trigger */}
      <div className="absolute inset-0 pointer-events-none">
        {/* Optional separate Explore All button ONLY when it triggers a different action than toggling the menu */}
        {hasSeparateExploreAction && exploreAllAction && (
          <motion.button
            type="button"
            data-gooey-trigger
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.94 }}
            animate={{
              y: open ? exploreAllOpenY : exploreAllClosedY,
              opacity: hidden ? 0 : 1,
            }}
            transition={itemSpring}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onTriggerHaptic?.(8);
              setOpen(false);
              exploreAllAction.onPress?.();
            }}
            style={{ right: 0, bottom: 0 }}
            className={twMerge(
              'toy-btn toy-tan absolute h-8 px-3 rounded-full text-[13px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3E4CD]',
              hidden ? 'pointer-events-none' : 'pointer-events-auto'
            )}
          >
            <LayoutGrid className="w-3 h-3 text-[#6A4125] shrink-0" strokeWidth={2.4} />
            <span>{exploreAllAction.label || 'Explore All'}</span>
          </motion.button>
        )}

        {/* Slim Gooey Drawdown Arc Items (mounted strictly while open or settling) */}
        {(open || gooLayerActive) && items.map((item, index) => {
          const { x, y, slotFromBottom } = dropCoords[index];
          const delaySec = reducedMotion ? 0 : (open ? slotFromBottom * 0.022 : index * 0.014);
          const isHovered = hoveredIndex === index;
          const isCompassAimed = compassActiveIndex === index;

          const sharedProps = {
            initial: { x: 0, y: 0, scale: 0.45, opacity: 0 },
            tabIndex: open ? 0 : -1,
            'aria-label': item.label,
            'aria-hidden': !open,
            onPointerDown: (e: React.PointerEvent) => e.stopPropagation(),
            onClick: (e: React.MouseEvent) => handleItemActivate(item, e),
            onMouseEnter: () => setHoveredIndex(index),
            onMouseLeave: () => setHoveredIndex(null),
            onFocus: () => setHoveredIndex(index),
            onBlur: () => setHoveredIndex(null),
            animate: {
              x: open ? x : 0,
              y: open ? y : 0,
              scale: open ? (isCompassAimed ? 1.06 : 1) : 0.45,
              opacity: open ? 1 : 0,
            },
            whileHover: open ? { scale: 1.06 } : undefined,
            whileTap: open ? { scale: 0.94 } : undefined,
            transition: { ...itemSpring, delay: delaySec },
            style: {
              right: triggerOffset,
              bottom: triggerOffset,
              height: effectiveItemSize,
            },
            className: twMerge(
              'group absolute inline-flex items-center justify-end gap-2 rounded-full origin-right focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F7DF94] cursor-pointer',
              open ? 'pointer-events-auto' : 'pointer-events-none'
            ),
          };

          const toneClass = item.tone ? `toy-${item.tone}` : 'toy-orange';

          const innerContent = (
            <>
              <motion.span
                animate={{
                  opacity: open ? 1 : 0,
                  x: open ? 0 : 8,
                }}
                transition={{ duration: reducedMotion ? 0.01 : 0.18, delay: open ? delaySec + 0.035 : 0 }}
                className={twMerge(
                  'toy-btn px-2.5 py-0.5 rounded-full text-[13px] sm:text-[13px] font-bold tracking-normal whitespace-nowrap leading-tight',
                  toneClass,
                  isCompassAimed
                    ? 'ring-2 ring-[#E5C158] shadow-[0_0_16px_rgba(229,193,88,0.45)] brightness-110'
                    : '',
                  labelClassName
                )}
              >
                <span>{item.label}</span>
              </motion.span>

              <span
                style={{
                  width: effectiveItemSize,
                  height: effectiveItemSize,
                }}
                className={twMerge(
                  'toy-btn relative shrink-0 rounded-full flex items-center justify-center transition-all duration-150 group-hover:brightness-110',
                  toneClass,
                  isCompassAimed ? 'ring-2 ring-[#E5C158] brightness-110' : '',
                  itemClassName
                )}
              >
                <motion.span
                  animate={{
                    scale: open ? (isHovered || isCompassAimed ? 1.14 : 1) : 0.62,
                  }}
                  transition={itemSpring}
                  className="relative z-10 flex items-center justify-center"
                >
                  {item.icon}
                </motion.span>
              </span>
            </>
          );

          if (item.href) {
            return (
              <motion.a
                key={`btn-${item.label}`}
                href={item.href}
                target="_blank"
                rel="noreferrer"
                {...sharedProps}
              >
                {innerContent}
              </motion.a>
            );
          }

          return (
            <motion.button key={`btn-${item.label}`} type="button" {...sharedProps}>
              {innerContent}
            </motion.button>
          );
        })}

        {/* Petite Matching-Color Glossy Bubble Compass Dial docked cleanly beside the bottom trigger */}
        <AnimatePresence>
          {open && !hidden && (
            <motion.div
              key="petite-compass-dial"
              initial={{ opacity: 0, scale: 0.65, x: 14 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.65, x: 14 }}
              transition={itemSpring}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              title="Drag or scroll compass dial · Tap GO to open"
              style={
                {
                  right: exploreAllAction?.toggleMenu ? 104 : buttonSize + 12,
                  bottom: -4,
                  background: activeBubblePalette.orbGradient,
                  borderColor: activeBubblePalette.border,
                  boxShadow: `
                    inset 0 2px 4px rgba(255, 255, 255, 0.92),
                    inset 0 -3px 6px rgba(15, 23, 42, 0.24),
                    0 10px 24px -6px ${activeBubblePalette.glow},
                    0 4px 12px rgba(0, 0, 0, 0.34)
                  `,
                  '--color-bg': activeBubblePalette.bg,
                  '--color-surface': activeBubblePalette.surface,
                  '--color-fg': activeBubblePalette.fg,
                  '--color-accent': activeBubblePalette.accent,
                  '--color-border': activeBubblePalette.border,
                  '--color-muted-foreground': 'rgba(255, 255, 255, 0.75)',
                  '--font-sans': 'var(--font-heading)',
                  '--font-mono': 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  '--motion-dur-fast': '140ms',
                } as React.CSSProperties
              }
              className="pointer-events-auto absolute w-[54px] h-[54px] sm:w-[60px] sm:h-[60px] rounded-full border-[1.5px] p-[3px] flex items-center justify-center overflow-hidden transition-[background,border-color,box-shadow] duration-200"
            >
              {/* Glossy Bubble Top Specular Glint */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-[3px] left-[18%] right-[18%] h-[34%] rounded-full z-10"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(255,255,255,0.78) 0%, rgba(255,255,255,0.08) 100%)',
                }}
              />
              <NavigationCompass
                links={compassLinks}
                activeZoneAngle={0}
                activeZoneThreshold={32}
                roseRotation={45}
                tickCount={24}
                size={756}
                transparentFace={true}
                scrollTracking={false}
                wheelSpin={true}
                showDegreeLabels={false}
                showLinks={false}
                label="Mini compass dial"
                onActiveLinkChange={handleActiveCompassLink}
                onCenterSelect={handleCenterSelect}
                centerLabel="GO"
                className="w-full h-full relative z-0"
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Unified Floating Trigger Button (Explore when closed -> High-Contrast X Close when open) */}
        <motion.button
          type="button"
          data-gooey-trigger
          aria-label={open ? 'Close explore menu' : ariaLabel}
          aria-expanded={open}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.94 }}
          transition={{ type: 'spring', stiffness: 460, damping: 24 }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={handleToggle}
          style={
            exploreAllAction?.toggleMenu
              ? { height: buttonSize, right: 0, bottom: 0 }
              : { width: buttonSize, height: buttonSize, right: 0, bottom: 0 }
          }
          className={twMerge(
            open
              ? 'absolute rounded-full inline-flex items-center justify-center bg-[#FAF7F0] text-[#111318] border-2 border-[#E5C158] shadow-[0_6px_20px_rgba(0,0,0,0.52)] font-extrabold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C158] cursor-pointer whitespace-nowrap'
              : 'toy-btn toy-orange absolute rounded-full inline-flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3E4CD] cursor-pointer whitespace-nowrap',
            exploreAllAction?.toggleMenu ? 'pl-3.5 pr-2 gap-2' : '',
            hidden ? 'pointer-events-none' : 'pointer-events-auto',
            triggerClassName
          )}
        >
          {exploreAllAction?.toggleMenu && (
            <span
              className={twMerge(
                'text-xs tracking-tight leading-none',
                open ? 'font-extrabold text-[#111318]' : 'font-bold text-white'
              )}
            >
              {open
                ? exploreAllAction.activeLabel || 'Close'
                : exploreAllAction.label || 'Explore'}
            </span>
          )}
          <motion.span
            animate={{
              rotate: open ? 90 : 0,
              scale: open ? 1.06 : 1,
            }}
            transition={itemSpring}
            className={
              exploreAllAction?.toggleMenu
                ? twMerge(
                    'w-7 h-7 rounded-full flex items-center justify-center shrink-0',
                    open
                      ? 'bg-[#111318] text-[#FAF7F0]'
                      : 'bg-black/25 border border-white/25 text-white'
                  )
                : 'flex items-center justify-center'
            }
          >
            {open ? (
              <X className={exploreAllAction?.toggleMenu ? 'w-4 h-4' : 'w-5 h-5'} strokeWidth={2.8} />
            ) : (
              <Compass
                className={twMerge(
                  exploreAllAction?.toggleMenu ? 'w-4 h-4' : 'w-5 h-5',
                  'compass-scroll-spin'
                )}
                strokeWidth={2.4}
              />
            )}
          </motion.span>
        </motion.button>
      </div>
    </motion.div>
  );
});
