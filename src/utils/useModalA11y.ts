/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Focus handling for a modal surface: move focus in when it opens (to a
 * [data-autofocus] element if there is one, else the surface itself), keep
 * Tab cycling inside while focus is in there, and give focus back to
 * whatever opened it when it closes.
 *
 * Focus that lands outside the surface on purpose — a game or panel portaled
 * to <body> over the modal — is left alone; the trap only acts while focus
 * is inside the surface.
 */
export function useModalA11y<T extends HTMLElement>(open: boolean) {
  const surfaceRef = useRef<T | null>(null);

  useEffect(() => {
    if (!open) return;
    const surface = surfaceRef.current;
    if (!surface) return;
    const opener =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const initial =
      surface.querySelector<HTMLElement>('[data-autofocus]') ?? surface;
    // Let the open animation mount first; focusing mid-frame can scroll-jump.
    const raf = window.requestAnimationFrame(() => {
      if (!surface.contains(document.activeElement)) {
        initial.focus({ preventScroll: true });
      }
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      if (!surface.contains(document.activeElement)) return;
      const items = Array.from(
        surface.querySelectorAll<HTMLElement>(FOCUSABLE)
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (items.length === 0) {
        e.preventDefault();
        surface.focus({ preventScroll: true });
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === surface)) {
        e.preventDefault();
        last.focus({ preventScroll: true });
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus({ preventScroll: true });
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKeyDown, true);
      if (opener && opener.isConnected) {
        opener.focus({ preventScroll: true });
      }
    };
  }, [open]);

  return surfaceRef;
}
