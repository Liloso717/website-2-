/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Touch-friendly drag & drop for wardrobe pieces.
 *
 * HTML5 drag events don't fire on phones, so this uses pointer events:
 * - Mouse/pen: press and move a few pixels to pick a piece up.
 * - Touch: press and hold briefly (so normal scrolling still works), then drag.
 * - A floating copy of the piece follows the finger with a little tilt.
 * - Dropping over an element marked `data-dress-drop-zone` equips the piece
 *   (the stage listens for the `dressup:piece-drop` window event).
 * - Missing the stage flies the piece back to its slot.
 */

import type React from 'react';

export const PIECE_DROP_EVENT = 'dressup:piece-drop';
export const PIECE_HOVER_EVENT = 'dressup:piece-hover';

export interface PieceDropDetail {
  itemId: string;
}

export interface PieceHoverDetail {
  over: boolean;
}

const LONG_PRESS_MS = 200;
const TOUCH_CANCEL_PX = 10;
const MOUSE_START_PX = 6;

function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* not supported */
  }
}

function isOverDropZone(x: number, y: number): boolean {
  const el = document.elementFromPoint(x, y);
  return !!el?.closest('[data-dress-drop-zone]');
}

function dropZoneCenter(): { x: number; y: number } | null {
  const zone = document.querySelector('[data-dress-drop-zone]');
  if (!zone) return null;
  const r = zone.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height * 0.45 };
}

interface ActiveDrag {
  itemId: string;
  pointerId: number;
  pointerType: string;
  startX: number;
  startY: number;
  originRect: DOMRect;
  sourceEl: HTMLElement;
  ghost: HTMLElement | null;
  lastX: number;
  lastY: number;
  tilt: number;
  over: boolean;
  timer: number | null;
}

let active: ActiveDrag | null = null;
/** Set right after a drag so the click that follows doesn't also tap-equip. */
let suppressClickUntil = 0;

export function shouldSuppressPieceClick(): boolean {
  return Date.now() < suppressClickUntil;
}

function preventScroll(e: TouchEvent) {
  if (active?.ghost) e.preventDefault();
}

function buildGhost(drag: ActiveDrag): HTMLElement {
  const art =
    (drag.sourceEl.querySelector('[data-drag-art]') as HTMLElement | null) ?? drag.sourceEl;
  const r = art.getBoundingClientRect();
  const size = Math.max(72, Math.min(132, Math.max(r.width, r.height) * 1.15));
  const ghost = document.createElement('div');
  ghost.setAttribute('aria-hidden', 'true');
  Object.assign(ghost.style, {
    position: 'fixed',
    left: '0px',
    top: '0px',
    width: `${size}px`,
    height: `${size}px`,
    zIndex: '9999',
    pointerEvents: 'none',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '18px',
    background: 'radial-gradient(circle, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 70%)',
    filter: 'drop-shadow(0 14px 18px rgba(0,0,0,0.38))',
    transition: 'transform 60ms linear',
    willChange: 'transform',
  } as Partial<CSSStyleDeclaration>);
  const clone = art.cloneNode(true) as HTMLElement;
  clone.style.width = '100%';
  clone.style.height = '100%';
  clone.style.transform = 'none';
  clone.style.pointerEvents = 'none';
  clone.querySelectorAll('img').forEach((img) => {
    (img as HTMLImageElement).style.maxWidth = '100%';
    (img as HTMLImageElement).style.maxHeight = '100%';
    (img as HTMLImageElement).draggable = false;
  });
  ghost.appendChild(clone);
  document.body.appendChild(ghost);
  return ghost;
}

function placeGhost(drag: ActiveDrag, x: number, y: number, scale = 1.12) {
  if (!drag.ghost) return;
  const w = drag.ghost.offsetWidth;
  const h = drag.ghost.offsetHeight;
  drag.ghost.style.transform = `translate(${x - w / 2}px, ${y - h * 0.62}px) rotate(${drag.tilt}deg) scale(${scale})`;
}

function setHover(drag: ActiveDrag, over: boolean) {
  if (drag.over === over) return;
  drag.over = over;
  if (over) vibrate(6);
  window.dispatchEvent(new CustomEvent<PieceHoverDetail>(PIECE_HOVER_EVENT, { detail: { over } }));
}

function pickUp(drag: ActiveDrag) {
  drag.ghost = buildGhost(drag);
  drag.sourceEl.style.opacity = '0.45';
  drag.sourceEl.style.transform = 'scale(0.94)';
  placeGhost(drag, drag.lastX, drag.lastY);
  vibrate(12);
}

function cleanup() {
  window.removeEventListener('pointermove', onMove);
  window.removeEventListener('pointerup', onUp);
  window.removeEventListener('pointercancel', onCancel);
  document.removeEventListener('touchmove', preventScroll);
  if (active?.timer) window.clearTimeout(active.timer);
}

function finish(drag: ActiveDrag, dropped: boolean) {
  const ghost = drag.ghost;
  drag.sourceEl.style.opacity = '';
  drag.sourceEl.style.transform = '';
  setHover(drag, false);
  if (!ghost) return;
  suppressClickUntil = Date.now() + 350;
  ghost.style.transition = 'transform 260ms cubic-bezier(0.22, 1.2, 0.36, 1), opacity 260ms ease';
  if (dropped) {
    const c = dropZoneCenter() ?? { x: drag.lastX, y: drag.lastY };
    drag.tilt = 0;
    placeGhost(drag, c.x, c.y, 0.55);
    ghost.style.opacity = '0';
    vibrate([18, 40, 24]);
  } else {
    const r = drag.originRect;
    drag.tilt = 0;
    placeGhost(drag, r.left + r.width / 2, r.top + r.height * 0.55, 0.85);
    ghost.style.opacity = '0';
  }
  window.setTimeout(() => ghost.remove(), 300);
}

function onMove(e: PointerEvent) {
  const drag = active;
  if (!drag || e.pointerId !== drag.pointerId) return;
  const dx = e.clientX - drag.startX;
  const dy = e.clientY - drag.startY;
  const dist = Math.hypot(dx, dy);

  if (!drag.ghost) {
    if (drag.pointerType === 'touch') {
      // Moving before the hold finishes means the user is scrolling.
      if (dist > TOUCH_CANCEL_PX) {
        cleanup();
        active = null;
      }
      return;
    }
    if (dist < MOUSE_START_PX) return;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    pickUp(drag);
  }

  const vx = e.clientX - drag.lastX;
  drag.tilt = Math.max(-14, Math.min(14, drag.tilt * 0.7 + vx * 0.9));
  drag.lastX = e.clientX;
  drag.lastY = e.clientY;
  placeGhost(drag, e.clientX, e.clientY);
  setHover(drag, isOverDropZone(e.clientX, e.clientY));
}

function onUp(e: PointerEvent) {
  const drag = active;
  if (!drag || e.pointerId !== drag.pointerId) return;
  cleanup();
  active = null;
  if (!drag.ghost) return; // plain tap: the normal click handler equips it
  const dropped = isOverDropZone(e.clientX, e.clientY);
  finish(drag, dropped);
  if (dropped) {
    window.dispatchEvent(
      new CustomEvent<PieceDropDetail>(PIECE_DROP_EVENT, { detail: { itemId: drag.itemId } })
    );
  }
}

function onCancel(e: PointerEvent) {
  const drag = active;
  if (!drag || e.pointerId !== drag.pointerId) return;
  cleanup();
  active = null;
  finish(drag, false);
}

/** Call from a wardrobe tile's onPointerDown. */
export function startPieceDrag(e: React.PointerEvent<HTMLElement>, itemId: string) {
  if (active || e.button > 0) return;
  const sourceEl = e.currentTarget;
  const drag: ActiveDrag = {
    itemId,
    pointerId: e.pointerId,
    pointerType: e.pointerType,
    startX: e.clientX,
    startY: e.clientY,
    originRect: sourceEl.getBoundingClientRect(),
    sourceEl,
    ghost: null,
    lastX: e.clientX,
    lastY: e.clientY,
    tilt: 0,
    over: false,
    timer: null,
  };
  active = drag;
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);
  document.addEventListener('touchmove', preventScroll, { passive: false });
  if (e.pointerType === 'touch') {
    drag.timer = window.setTimeout(() => {
      if (active === drag && !drag.ghost) pickUp(drag);
    }, LONG_PRESS_MS);
  }
}
