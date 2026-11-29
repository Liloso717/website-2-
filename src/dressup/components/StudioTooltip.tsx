import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';

export type TooltipPlacement = 'top' | 'bottom';

interface StudioTooltipProps {
  /** Primary short tooltip title */
  label: string;
  /** Optional concise action/navigation tip below the label */
  hint?: string;
  /** Optional keyboard shortcut keycap label (e.g. "← / →", "?", "1") */
  shortcut?: string;
  /** Preferred side relative to the trigger (auto-flips near viewport edges) */
  placement?: TooltipPlacement;
  /** Hover delay in ms before showing */
  delayMs?: number;
  /** Disable tooltip rendering */
  disabled?: boolean;
  /** Optional extra classes on the inline wrapper */
  className?: string;
  children: React.ReactNode;
}

interface TooltipCoords {
  left: number;
  top: number;
  resolvedPlacement: TooltipPlacement;
}

const VIEWPORT_MARGIN = 12;
const GAP_PX = 9;

export const StudioTooltip: React.FC<StudioTooltipProps> = ({
  label,
  hint,
  shortcut,
  placement = 'top',
  delayMs = 140,
  disabled = false,
  className = '',
  children,
}) => {
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const tooltipId = useId();

  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<TooltipCoords | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const computeCoords = useCallback((): TooltipCoords | null => {
    const el = triggerRef.current;
    if (!el || typeof window === 'undefined') return null;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return null;

    const estimatedH = hint ? 56 : 34;
    let resolved: TooltipPlacement = placement;
    if (placement === 'top' && rect.top < estimatedH + GAP_PX + VIEWPORT_MARGIN) {
      resolved = 'bottom';
    } else if (
      placement === 'bottom' &&
      window.innerHeight - rect.bottom < estimatedH + GAP_PX + VIEWPORT_MARGIN
    ) {
      resolved = 'top';
    }

    const rawLeft = rect.left + rect.width / 2;
    const clampedLeft = Math.max(
      96,
      Math.min(window.innerWidth - 96, rawLeft)
    );
    const top =
      resolved === 'top' ? rect.top - GAP_PX : rect.bottom + GAP_PX;

    return { left: clampedLeft, top, resolvedPlacement: resolved };
  }, [hint, placement]);

  const scheduleOpen = useCallback(() => {
    if (disabled) return;
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      const next = computeCoords();
      if (next) {
        setCoords(next);
        setOpen(true);
      }
    }, delayMs);
  }, [clearTimer, computeCoords, delayMs, disabled]);

  const closeImmediately = useCallback(() => {
    clearTimer();
    setOpen(false);
  }, [clearTimer]);

  useEffect(() => {
    if (!open) return;
    const handleDismiss = () => setOpen(false);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('scroll', handleDismiss, true);
    window.addEventListener('resize', handleDismiss);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('scroll', handleDismiss, true);
      window.removeEventListener('resize', handleDismiss);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  useEffect(() => {
    return () => clearTimer();
  }, [clearTimer]);

  if (disabled) {
    return <>{children}</>;
  }

  return (
    <>
      <span
        ref={triggerRef}
        aria-describedby={open ? tooltipId : undefined}
        onPointerEnter={(e) => {
          if (e.pointerType === 'touch') return;
          scheduleOpen();
        }}
        onPointerLeave={closeImmediately}
        onPointerDown={closeImmediately}
        onFocus={() => {
          const next = computeCoords();
          if (next) {
            setCoords(next);
            setOpen(true);
          }
        }}
        onBlur={closeImmediately}
        className={`inline-flex items-center shrink-0 ${className}`}
      >
        {children}
      </span>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && coords && (
              <motion.div
                id={tooltipId}
                role="tooltip"
                initial={{
                  opacity: 0,
                  y: coords.resolvedPlacement === 'top' ? 5 : -5,
                  scale: 0.96,
                }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
                style={{
                  left: coords.left,
                  top: coords.top,
                  transform:
                    coords.resolvedPlacement === 'top'
                      ? 'translate(-50%, -100%)'
                      : 'translate(-50%, 0)',
                }}
                className="pointer-events-none fixed z-[100] max-w-[230px] rounded-xl bg-[#1B1815]/96 text-[#FAF3E1] px-2.5 py-1.5 shadow-[0_10px_28px_rgba(27,24,21,0.34)] border border-[#B9AA8F]/35"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold tracking-tight leading-snug text-[#FFFDF7] whitespace-nowrap">
                    {label}
                  </span>
                  {shortcut && (
                    <kbd className="font-mono-tabular text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-[#FFD23F]/20 text-[#FFD23F] border border-[#FFD23F]/35 leading-none shrink-0">
                      {shortcut}
                    </kbd>
                  )}
                </div>
                {hint && (
                  <p className="mt-0.5 text-[10px] leading-snug text-[#D8CEBC] font-normal">
                    {hint}
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
};
