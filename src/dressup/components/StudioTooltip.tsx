import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';

export type TooltipPlacement = 'top' | 'bottom' | 'right';

export const DISMISS_STUDIO_TOOLTIPS_EVENT = 'wcb:dismiss-studio-tooltips';

/** Immediately clears any active or pending StudioTooltip across the app. */
export function dismissAllStudioTooltips(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(DISMISS_STUDIO_TOOLTIPS_EVENT));
}

function getModalDialogs(): Element[] {
  if (typeof document === 'undefined') return [];
  return Array.from(document.querySelectorAll('[role="dialog"][aria-modal="true"]'));
}

function isTriggerObscuredByModal(triggerEl: HTMLElement | null): boolean {
  if (!triggerEl) return false;
  const dialogs = getModalDialogs();
  if (dialogs.length === 0) return false;
  const topModal = dialogs[dialogs.length - 1];
  return !topModal.contains(triggerEl);
}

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
  const suppressUntilRef = useRef<number>(0);
  const tooltipId = useId();

  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<TooltipCoords | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const closeImmediately = useCallback(
    (suppressMs = 0) => {
      clearTimer();
      if (suppressMs > 0) {
        suppressUntilRef.current = Date.now() + suppressMs;
      }
      setOpen(false);
    },
    [clearTimer]
  );

  const computeCoords = useCallback((): TooltipCoords | null => {
    const el = triggerRef.current;
    if (!el || typeof window === 'undefined') return null;
    if (isTriggerObscuredByModal(el)) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return null;

    if (placement === 'right') {
      const left = Math.min(window.innerWidth - 180, rect.right + GAP_PX);
      const top = Math.max(
        36,
        Math.min(window.innerHeight - 36, rect.top + rect.height / 2)
      );
      return { left, top, resolvedPlacement: 'right' };
    }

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
    if (Date.now() < suppressUntilRef.current) return;
    if (isTriggerObscuredByModal(triggerRef.current)) return;
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      if (Date.now() < suppressUntilRef.current) return;
      const next = computeCoords();
      if (next) {
        setCoords(next);
        setOpen(true);
      }
    }, delayMs);
  }, [clearTimer, computeCoords, delayMs, disabled]);

  // Always listen for global dismiss events & clicks so pending timers and active tooltips clear immediately
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleGlobalDismiss = () => closeImmediately(220);
    const handlePointerOrClick = () => closeImmediately(260);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        closeImmediately(180);
      }
    };

    window.addEventListener(DISMISS_STUDIO_TOOLTIPS_EVENT, handleGlobalDismiss);
    window.addEventListener('pointerdown', handlePointerOrClick, true);
    window.addEventListener('click', handlePointerOrClick, true);
    window.addEventListener('keydown', handleKey, true);
    window.addEventListener('blur', handleGlobalDismiss);
    return () => {
      window.removeEventListener(DISMISS_STUDIO_TOOLTIPS_EVENT, handleGlobalDismiss);
      window.removeEventListener('pointerdown', handlePointerOrClick, true);
      window.removeEventListener('click', handlePointerOrClick, true);
      window.removeEventListener('keydown', handleKey, true);
      window.removeEventListener('blur', handleGlobalDismiss);
    };
  }, [closeImmediately]);

  // While open, also dismiss on scroll, resize, or any newly mounted modal dialog
  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    const initialModalCount = getModalDialogs().length;
    const handleDismiss = () => closeImmediately();

    window.addEventListener('scroll', handleDismiss, { capture: true, passive: true });
    window.addEventListener('resize', handleDismiss, { passive: true });

    let observer: MutationObserver | null = null;
    if (typeof MutationObserver !== 'undefined' && document.body) {
      observer = new MutationObserver(() => {
        const currentCount = getModalDialogs().length;
        if (
          currentCount > initialModalCount ||
          isTriggerObscuredByModal(triggerRef.current)
        ) {
          closeImmediately(260);
        }
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }

    return () => {
      window.removeEventListener('scroll', handleDismiss, true);
      window.removeEventListener('resize', handleDismiss);
      observer?.disconnect();
    };
  }, [open, closeImmediately]);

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
        onPointerLeave={() => closeImmediately()}
        onPointerDownCapture={() => closeImmediately(280)}
        onClickCapture={() => closeImmediately(280)}
        onFocus={(e) => {
          if (Date.now() < suppressUntilRef.current) return;
          const target = e.target as HTMLElement | null;
          // Only show focus tooltips for keyboard focus-visible, never pointer clicks
          const isKeyboardFocus =
            Boolean(target && typeof target.matches === 'function' && target.matches(':focus-visible'));
          if (!isKeyboardFocus) return;
          const next = computeCoords();
          if (next) {
            setCoords(next);
            setOpen(true);
          }
        }}
        onBlur={() => closeImmediately()}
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
                  x: coords.resolvedPlacement === 'right' ? -5 : 0,
                  y:
                    coords.resolvedPlacement === 'right'
                      ? 0
                      : coords.resolvedPlacement === 'top'
                      ? 5
                      : -5,
                  scale: 0.96,
                }}
                animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
                style={{
                  left: coords.left,
                  top: coords.top,
                  transform:
                    coords.resolvedPlacement === 'right'
                      ? 'translate(0, -50%)'
                      : coords.resolvedPlacement === 'top'
                      ? 'translate(-50%, -100%)'
                      : 'translate(-50%, 0)',
                }}
                className="pointer-events-none fixed z-[55] max-w-[230px] rounded-xl bg-[#1B1815]/96 text-[#FAF3E1] px-2.5 py-1.5 shadow-[0_10px_28px_rgba(27,24,21,0.34)] border border-[#B9AA8F]/35"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-bold tracking-tight leading-snug text-[#FFFDF7] whitespace-nowrap">
                    {label}
                  </span>
                  {shortcut && (
                    <kbd className="font-mono-tabular text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#FFD23F]/20 text-[#FFD23F] border border-[#FFD23F]/35 leading-none shrink-0">
                      {shortcut}
                    </kbd>
                  )}
                </div>
                {hint && (
                  <p className="mt-0.5 text-[12px] leading-snug text-[#D8CEBC] font-normal">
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
