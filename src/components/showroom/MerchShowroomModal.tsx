/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Minus, Plus, RotateCw, ShoppingBag, X } from 'lucide-react';
import {
  findShopVariant,
  formatShopPrice,
  refreshShopCatalog,
  shopProductToWardrobeItem,
  useShopProducts,
  type ShopLine,
  type ShopProduct,
} from '../../services/shopifyShop';
import { ShopCheckoutButton } from '../../dressup/components/ShopCheckoutButton';
import { getStandaloneCutoutDataUrl } from '../../dressup/utils/flatLayExtractor';
import { getMerchCutout } from '../../dressup/utils/merchCutouts';
import './showroom.css';

/**
 * Merch showroom: a round locker room with one real Shopify piece per locker.
 * Drag to spin the room, tap a locker to step in, pick a size and check out.
 *
 * It is drawn with CSS 3D instead of Three.js on purpose: the pieces are flat
 * store photos, so nothing is lost, and phones skip the big 3D download.
 */

export interface MerchShowroomModalProps {
  onClose: () => void;
  onTriggerHaptic?: (pattern?: number | number[]) => void;
  onReturnToVilla?: () => void;
}

type Hang = 'hanger' | 'clips' | 'shelf';
type GroupId = 'tops' | 'bottoms' | 'extras';
interface Piece {
  product: ShopProduct;
  hang: Hang;
  group: GroupId;
  sizes: string[];
  soldOut: boolean;
  priceLabel: string;
  /** Photo number of the reverse side, or null when the store only has one side. */
  otherSide: number | null;
  /** Some pieces lead with their back, because that's where the art is. */
  leadsWithBack: boolean;
  intro: string;
  details: string[];
}

const GROUP_LABELS: Record<GroupId, string> = {
  tops: 'Tops',
  bottoms: 'Bottoms',
  extras: 'Hats & extras',
};
const GROUP_ORDER: GroupId[] = ['tops', 'bottoms', 'extras'];

/** Size of one locker, in the room's own units (CSS px before the camera scales it). */
const BAY_W = 340;
const BAY_H = 640;
const PERSPECTIVE = 1000;
/** Lockers drawn on each side of the one you're facing. Phones see fewer, so they draw fewer. */
const DRAW_EACH_SIDE = { phone: 2, wide: 3 };
/** Fewer pieces than this and the room keeps empty lockers, so it still reads as a room. */
const MIN_LOCKERS = 10;
const MAX_QTY = 10;
const MAX_LINES = 20;
const BAG_KEY = 'wclub_showroom_bag_v1';

const mod = (n: number, m: number) => ((n % m) + m) % m;

/** Store descriptions arrive as one line with bullets inside; the server trims long ones mid-word. */
function readDescription(raw = ''): { intro: string; details: string[] } {
  const parts = raw.split(/\s+\u2022\s+|\s+-\s+(?=[A-Z0-9])/).map((s) => s.trim());
  const intro = parts[0] ?? '';
  const details = parts.slice(1).filter(Boolean);
  if (raw.length >= 598 && details.length > 0) details.pop();
  return { intro, details };
}

function toPiece(product: ShopProduct): Piece {
  const kind = shopProductToWardrobeItem(product);
  const isTop = kind.category === 'tops' && kind.merchCategory !== 'scarves';
  const isBottom = kind.category === 'bottoms';
  const sizes = [...new Set(product.variants.map((v) => v.size))];
  const inStock = product.variants.filter((v) => v.available);
  const pricing = inStock.length > 0 ? inStock : product.variants;
  const low = Math.min(...pricing.map((v) => v.price));
  const high = Math.max(...pricing.map((v) => v.price));
  const price = formatShopPrice(low, pricing[0]?.currency ?? 'USD');
  const photos = product.images ?? [];
  const leadsWithBack = /back/i.test(photos[0]?.label ?? '');
  const other = photos.find((p) => (leadsWithBack ? /^front/i : /back/i).test(p.label));
  return {
    product,
    otherSide: other ? other.index : null,
    leadsWithBack,
    ...readDescription(product.description),
    hang: isTop ? 'hanger' : kind.category === 'headwear' ? 'shelf' : 'clips',
    group: isTop ? 'tops' : isBottom ? 'bottoms' : 'extras',
    sizes,
    soldOut: inStock.length === 0,
    priceLabel: high > low ? `From ${price}` : price,
  };
}

function photoUrl(itemId: string, index: number): string {
  return `/api/shop/image/${encodeURIComponent(itemId)}?index=${index}&w=720`;
}

function sizeLabel(itemId: string, size: string): string {
  if (itemId === 'wcb-printful-bandana' && size === 'S') return 'S (pet size)';
  return /^(DEFAULTTITLE|DEFAULT)$/.test(size) ? 'One size' : size;
}

function loadBag(): ShopLine[] {
  try {
    const raw = JSON.parse(window.sessionStorage.getItem(BAG_KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw
      .filter(
        (l) =>
          l && typeof l.itemId === 'string' && typeof l.size === 'string' && Number.isInteger(l.qty)
      )
      .map((l) => ({
        itemId: l.itemId,
        size: l.size,
        qty: Math.min(MAX_QTY, Math.max(1, l.qty)),
      }))
      .slice(0, MAX_LINES);
  } catch {
    return [];
  }
}

/** Cut-out of one product photo. Pass null to wait. */
function usePhoto(itemId: string, index: number | null): { src: string | null; failed: boolean } {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (index === null || src) return;
    let live = true;
    const url = photoUrl(itemId, index);
    // The main photo shares its cut-out with the dress-up studio
    const load =
      index === 0
        ? getMerchCutout(itemId, url)
        : getStandaloneCutoutDataUrl(`showroom:${itemId}:${index}`, url, 720);
    load
      .then((cut) => {
        if (!live) return;
        if (cut) setSrc(cut);
        else setFailed(true);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [itemId, index, src]);
  return { src, failed };
}

function Garment({ piece, wantOther, flipped }: { piece: Piece; wantOther: boolean; flipped: boolean }) {
  const front = usePhoto(piece.product.itemId, 0);
  const back = usePhoto(piece.product.itemId, wantOther ? piece.otherSide : null);
  return (
    <div className={`sr-part sr-swing sr-swing--${piece.hang}`}>
      {piece.hang === 'hanger' && (
        <svg className="sr-hanger" viewBox="0 0 200 70" aria-hidden="true">
          <path d="M100 34V22c0-5 9-6 9-13a9 9 0 0 0-18 0" fill="none" stroke="#C9D2D3" strokeWidth="4" strokeLinecap="round" />
          <path d="M100 32 18 62h164Z" fill="none" stroke="#5B2F14" strokeWidth="9" strokeLinejoin="round" />
        </svg>
      )}
      {piece.hang === 'clips' && (
        <span className="sr-clips" aria-hidden="true">
          <i />
          <i />
        </span>
      )}
      <div className={`sr-garment ${flipped ? 'is-flipped' : ''}`}>
        {front.src ? (
          <img className="sr-photo" src={front.src} alt="" draggable={false} />
        ) : (
          <span className="sr-photo sr-photo--empty">
            {front.failed ? 'Photo unavailable' : 'Loading photo'}
          </span>
        )}
        {back.src && <img className="sr-photo sr-photo--back" src={back.src} alt="" draggable={false} />}
      </div>
    </div>
  );
}

function Locker({
  slot,
  step,
  radius,
  piece,
  facing,
  wantOther,
  flipped,
  hidden,
  onPick,
}: {
  slot: number;
  step: number;
  radius: number;
  piece?: Piece;
  facing: boolean;
  wantOther: boolean;
  flipped: boolean;
  hidden: boolean;
  onPick: () => void;
}) {
  return (
    <div
      className={`sr-bay ${facing ? 'is-facing' : ''}`}
      style={{ '--sr-bay': `rotateY(${slot * step}deg) translateZ(${-radius}px)` } as React.CSSProperties}
    >
      <div className="sr-part sr-back" />
      <div className="sr-part sr-side sr-side--l" />
      <div className="sr-part sr-side sr-side--r" />
      <div className="sr-part sr-seat" />
      <div className="sr-part sr-rail" />
      {piece && <Garment piece={piece} wantOther={wantOther} flipped={flipped} />}
      <div className="sr-part sr-floor" style={{ '--sr-pinch': `${(420 / radius) * 50}%` } as React.CSSProperties} />
      <div className="sr-part sr-front">
        <div className="sr-soffit" />
        <div className="sr-cabinet">
          {piece && (
            <span className="sr-tape">
              <span>{piece.product.title}</span>
            </span>
          )}
        </div>
        <div className="sr-post sr-post--l" />
        <div className="sr-post sr-post--r" />
        <div className="sr-bench">
          {piece && (
            <span className={`sr-tag ${piece.soldOut ? 'is-out' : ''}`}>
              {piece.soldOut ? 'Sold out' : piece.priceLabel}
            </span>
          )}
        </div>
        {piece && (
          <button
            type="button"
            className="sr-hit"
            onClick={onPick}
            tabIndex={hidden || !facing ? -1 : 0}
            aria-hidden={hidden || !facing}
            aria-label={`${piece.product.title}, ${piece.soldOut ? 'sold out' : piece.priceLabel}. Step in`}
          />
        )}
      </div>
    </div>
  );
}

export function MerchShowroomModal({ onClose, onTriggerHaptic, onReturnToVilla }: MerchShowroomModalProps) {
  const products = useShopProducts();
  const [loadState, setLoadState] = useState<'loading' | 'done'>('loading');
  const [facingSlot, setFacingSlot] = useState(0);
  const [steppedIn, setSteppedIn] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [size, setSize] = useState<string | null>(null);
  const [justAdded, setJustAdded] = useState(false);
  const [touched, setTouched] = useState(false);
  const [eachSide, setEachSide] = useState(DRAW_EACH_SIDE.phone);
  const [bag, setBag] = useState<ShopLine[]>(loadBag);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const roomRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const pieces = useMemo(
    () =>
      products
        .filter((p) => p.variants.length > 0)
        .map(toPiece)
        .sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group)),
    [products]
  );
  const count = pieces.length;
  const lockers = Math.max(count, MIN_LOCKERS);
  const wraps = count === lockers;
  const step = 360 / lockers;
  const radius = BAY_W / 2 / Math.tan(Math.PI / lockers);

  const facingIndex = count > 0 ? mod(facingSlot, lockers) : 0;
  const piece: Piece | undefined = pieces[facingIndex];
  const variant = piece && size ? findShopVariant(products, piece.product.itemId, size) : undefined;

  /* ---------- Loading ---------- */
  useEffect(() => {
    if (count > 0) {
      setLoadState('done');
      return;
    }
    const t = window.setTimeout(() => setLoadState('done'), 9000);
    return () => window.clearTimeout(t);
  }, [count]);

  const retry = () => {
    setLoadState('loading');
    void refreshShopCatalog().finally(() => setLoadState('done'));
  };

  /* ---------- Camera ---------- */
  const cam = useRef({ turn: 0, turnTo: 0, zoom: 0.8, zoomTo: 0.8, x: 0, xTo: 0, y: 0, yTo: 0, swing: 0, swingV: 0 });
  const frame = useRef(0);
  const lastTime = useRef(0);
  const dragging = useRef(false);
  const calm = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    []
  );

  const draw = useCallback(() => {
    const c = cam.current;
    const room = roomRef.current;
    if (!room) return;
    const front = PERSPECTIVE - PERSPECTIVE / c.zoom;
    room.style.setProperty(
      '--sr-cam',
      `perspective(${PERSPECTIVE}px) translate3d(${c.x / c.zoom}px, ${c.y / c.zoom}px, ${front + radius}px) rotateY(${-c.turn * step}deg)`
    );
    room.style.setProperty('--sr-swing', `${c.swing.toFixed(2)}deg`);
  }, [radius, step]);

  const wake = useCallback(() => {
    if (frame.current) return;
    lastTime.current = performance.now();
    const tick = (now: number) => {
      const c = cam.current;
      const dt = Math.min(0.04, Math.max(0.001, (now - lastTime.current) / 1000));
      lastTime.current = now;
      const before = c.turn;
      const ease = (rate: number) => (calm ? 1 : 1 - Math.exp(-rate * dt));
      c.turn += (c.turnTo - c.turn) * ease(dragging.current ? 30 : 9);
      c.zoom += (c.zoomTo - c.zoom) * ease(8);
      c.x += (c.xTo - c.x) * ease(8);
      c.y += (c.yTo - c.y) * ease(8);
      if (!calm) {
        // Hangers lag behind the room, then swing until they settle
        const speed = (c.turn - before) / dt;
        c.swingV += (-c.swing * 46 - c.swingV * 3.4 + speed * 42) * dt;
        c.swing = Math.max(-14, Math.min(14, c.swing + c.swingV * dt));
      }
      draw();
      setFacingSlot((prev) => {
        const next = Math.round(c.turn);
        return prev === next ? prev : next;
      });
      const moving =
        dragging.current ||
        Math.abs(c.turnTo - c.turn) > 0.0008 ||
        Math.abs(c.zoomTo - c.zoom) > 0.0008 ||
        Math.abs(c.xTo - c.x) + Math.abs(c.yTo - c.y) > 0.2 ||
        Math.abs(c.swing) > 0.04 ||
        Math.abs(c.swingV) > 0.2;
      frame.current = moving ? requestAnimationFrame(tick) : 0;
    };
    frame.current = requestAnimationFrame(tick);
  }, [calm, draw]);

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    },
    [wake]
  );

  const aim = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    const w = el.clientWidth;
    const h = el.clientHeight;
    const c = cam.current;
    setEachSide(w > h ? DRAW_EACH_SIDE.wide : DRAW_EACH_SIDE.phone);
    if (!steppedIn) {
      c.zoomTo = Math.min((w * 0.76) / BAY_W, (h - 190) / BAY_H, 1.15);
      c.xTo = 0;
      c.yTo = -14;
    } else {
      // Fit the open part of the locker into whatever the product panel leaves free
      const panel = panelRef.current;
      const beside = w >= 860;
      const freeW = beside ? w - (panel?.offsetWidth ?? 400) : w;
      const freeH = beside ? h : h - (panel?.offsetHeight ?? h * 0.5);
      const top = beside ? 0 : 52;
      c.zoomTo = Math.min((freeW * 0.98) / BAY_W, (freeH - top) / (beside ? 560 : 420), 1.7);
      c.xTo = (freeW - w) / 2;
      const middleOfClothes = -8;
      c.yTo = (freeH + top) / 2 - h / 2 - middleOfClothes * c.zoomTo;
    }
    wake();
  }, [steppedIn, wake]);

  useEffect(() => {
    aim();
    draw();
    const el = rootRef.current;
    if (!el) return;
    const ro = new ResizeObserver(aim);
    ro.observe(el);
    if (panelRef.current) ro.observe(panelRef.current);
    return () => ro.disconnect();
  }, [aim, draw, count, steppedIn]);

  const limitTurn = useCallback(
    (t: number) => (wraps ? t : Math.max(0, Math.min(Math.max(0, count - 1), t))),
    [wraps, count]
  );

  const faceSlot = useCallback(
    (slot: number) => {
      setTouched(true);
      cam.current.turnTo = limitTurn(slot);
      wake();
    },
    [limitTurn, wake]
  );
  const turnBy = useCallback(
    (d: number) => {
      onTriggerHaptic?.(6);
      faceSlot(Math.round(cam.current.turnTo) + d);
    },
    [faceSlot, onTriggerHaptic]
  );
  /** Shortest way round to a given piece. */
  const faceIndex = (i: number) => {
    const now = Math.round(cam.current.turnTo);
    let d = i - mod(now, lockers);
    if (wraps && Math.abs(d) > lockers / 2) d -= Math.sign(d) * lockers;
    onTriggerHaptic?.(6);
    faceSlot(now + d);
  };

  /* A different piece is in front of you: start its panel fresh */
  useEffect(() => {
    setFlipped(false);
    setJustAdded(false);
    const only = piece?.sizes.length === 1 ? piece.sizes[0] : null;
    setSize(only);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [piece?.product.itemId]);

  /* ---------- Drag ---------- */
  const drag = useRef({ id: -1, x: 0, from: 0, moved: false, lastX: 0, lastT: 0, v: 0 });
  const swallowClick = useRef(false);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || drag.current.id !== -1) return;
    swallowClick.current = false;
    drag.current = { id: e.pointerId, x: e.clientX, from: cam.current.turnTo, moved: false, lastX: e.clientX, lastT: e.timeStamp, v: 0 };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    if (!d.moved) {
      if (Math.abs(dx) < 7) return;
      d.moved = true;
      dragging.current = true;
      swallowClick.current = true;
      setTouched(true);
      stageRef.current?.setPointerCapture(e.pointerId);
    }
    const dt = Math.max(1, e.timeStamp - d.lastT);
    d.v = d.v * 0.6 + ((e.clientX - d.lastX) / dt) * 0.4;
    d.lastX = e.clientX;
    d.lastT = e.timeStamp;
    const perLocker = BAY_W * cam.current.zoom;
    let to = d.from - dx / perLocker;
    if (!wraps) {
      const held = limitTurn(to);
      to = held + (to - held) * 0.25;
    }
    cam.current.turnTo = to;
    wake();
  };
  const endDrag = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d.id !== e.pointerId) return;
    d.id = -1;
    if (!d.moved) return;
    dragging.current = false;
    const perLocker = BAY_W * cam.current.zoom;
    const stale = e.timeStamp - d.lastT > 90;
    const throwBy = stale || e.type === 'pointercancel' ? 0 : (-d.v * 190) / perLocker;
    const limit = steppedIn ? 1 : 4;
    const start = Math.round(d.from);
    let to = Math.round(cam.current.turnTo + Math.max(-limit, Math.min(limit, throwBy)));
    if (steppedIn) to = Math.max(start - 1, Math.min(start + 1, to));
    cam.current.turnTo = limitTurn(to);
    onTriggerHaptic?.(6);
    wake();
  };

  /* ---------- Steps ---------- */
  const pick = (slot: number) => {
    if (swallowClick.current) return;
    if (steppedIn && slot === facingSlot) {
      if (piece && piece.otherSide !== null) setFlipped((f) => !f);
      return;
    }
    onTriggerHaptic?.(10);
    faceSlot(slot);
    setSteppedIn(true);
  };
  const stepOut = useCallback(() => {
    setSteppedIn(false);
    setFlipped(false);
    onTriggerHaptic?.(6);
  }, [onTriggerHaptic]);

  // Runs before the site's own Escape handler, which would close the whole screen
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (bagOpen) setBagOpen(false);
        else if (steppedIn) stepOut();
        else onClose();
      } else if (!bagOpen && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        turnBy(e.key === 'ArrowRight' ? 1 : -1);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [bagOpen, steppedIn, stepOut, onClose, turnBy]);

  /* ---------- Bag ---------- */
  useEffect(() => {
    try {
      window.sessionStorage.setItem(BAG_KEY, JSON.stringify(bag));
    } catch {
      // Private browsing: the bag simply lasts until the showroom closes
    }
  }, [bag]);

  // Pieces that sold out or left the store since they were added can't be checked out
  const liveBag = bag.filter((l) => findShopVariant(products, l.itemId, l.size)?.available);
  const bagCount = liveBag.reduce((n, l) => n + l.qty, 0);

  const addToBag = () => {
    if (!piece || !size || !variant?.available) return;
    const { itemId } = piece.product;
    setBag((prev) => {
      const at = prev.findIndex((l) => l.itemId === itemId && l.size === size);
      if (at < 0) return [...prev, { itemId, size, qty: 1 }].slice(-MAX_LINES);
      return prev.map((l, i) => (i === at ? { ...l, qty: Math.min(MAX_QTY, l.qty + 1) } : l));
    });
    setJustAdded(true);
    onTriggerHaptic?.([10, 20, 12]);
  };
  const changeQty = (line: ShopLine, d: number) =>
    setBag((prev) =>
      prev.flatMap((l) => {
        if (l.itemId !== line.itemId || l.size !== line.size) return [l];
        const qty = Math.min(MAX_QTY, l.qty + d);
        return qty > 0 ? [{ ...l, qty }] : [];
      })
    );

  const slots = Array.from({ length: eachSide * 2 + 1 }, (_, i) => facingSlot - eachSide + i);
  const groups = GROUP_ORDER.filter((g) => pieces.some((p) => p.group === g));
  const atStart = !wraps && facingIndex === 0;
  const atEnd = !wraps && facingIndex === count - 1;

  return (
    <div ref={rootRef} className="sr-root" role="region" aria-label="Merch showroom">
      <div
        ref={stageRef}
        className="sr-stage"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div ref={roomRef} className="sr-room">
          {slots.map((slot) => {
            const index = mod(slot, lockers);
            return (
              <Locker
                key={`${slot}-${pieces[index]?.product.itemId ?? 'empty'}`}
                slot={slot}
                step={step}
                radius={radius}
                piece={pieces[index]}
                facing={slot === facingSlot}
                wantOther={steppedIn && slot === facingSlot}
                flipped={flipped && slot === facingSlot}
                hidden={bagOpen || steppedIn}
                onPick={() => pick(slot)}
              />
            );
          })}
        </div>
      </div>

      <header className="sr-top">
        <button
          type="button"
          className="sr-round"
          onClick={steppedIn ? stepOut : onClose}
          aria-label={steppedIn ? 'Back to the room' : 'Close showroom'}
        >
          {steppedIn ? <ArrowLeft className="sr-icon" /> : <X className="sr-icon" />}
        </button>
        {!steppedIn && (
          <div className="flex items-center gap-2">
            <h2 className="sr-title">Merch showroom</h2>
            {onReturnToVilla && (
              <button
                type="button"
                onClick={onReturnToVilla}
                className="px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold tracking-wide transition-colors cursor-pointer"
              >
                1F Villa · Biggs
              </button>
            )}
          </div>
        )}
        <button
          type="button"
          className="sr-round sr-bagbtn"
          onClick={() => setBagOpen(true)}
          aria-label={`Open bag, ${bagCount} ${bagCount === 1 ? 'item' : 'items'}`}
        >
          <ShoppingBag className="sr-icon" />
          {bagCount > 0 && <span className="sr-badge">{bagCount}</span>}
        </button>
      </header>

      {count === 0 && (
        <div className="sr-notice" role="status">
          {loadState === 'loading' ? (
            <p>Opening the lockers…</p>
          ) : (
            <>
              <p>The merch didn’t load. Check your connection, then try again.</p>
              <button type="button" className="sr-btn sr-btn--main" onClick={retry}>
                Try again
              </button>
            </>
          )}
        </div>
      )}

      {count > 0 && !steppedIn && (
        <nav className="sr-nav" aria-label="Lockers">
          <p className={`sr-hint ${touched ? 'is-gone' : ''}`}>Drag to look around. Tap a locker to step in.</p>
          <div className="sr-navrow">
            <button type="button" className="sr-round" onClick={() => turnBy(-1)} disabled={atStart} aria-label="Previous locker">
              <ArrowLeft className="sr-icon" />
            </button>
            <div className="sr-groups">
              {groups.map((g) => (
                <button
                  key={g}
                  type="button"
                  aria-pressed={piece?.group === g}
                  onClick={() => faceIndex(pieces.findIndex((p) => p.group === g))}
                >
                  {GROUP_LABELS[g]}
                </button>
              ))}
            </div>
            <button type="button" className="sr-round" onClick={() => turnBy(1)} disabled={atEnd} aria-label="Next locker">
              <ArrowRight className="sr-icon" />
            </button>
          </div>
        </nav>
      )}

      {steppedIn && piece && (
        <section ref={panelRef} className="sr-panel" aria-label={piece.product.title}>
          <div className="sr-panelhead">
            <h3>{piece.product.title}</h3>
            <p className="sr-price">
              {piece.soldOut
                ? 'Sold out'
                : variant
                ? formatShopPrice(variant.price, variant.currency)
                : piece.priceLabel}
            </p>
          </div>
          {piece.otherSide !== null && (
            <button type="button" className="sr-flip" onClick={() => setFlipped((f) => !f)}>
              <RotateCw className="sr-icon" />
              {flipped === piece.leadsWithBack ? 'See the back' : 'See the front'}
            </button>
          )}
          <div className="sr-sizes" role="group" aria-label="Size">
            {piece.sizes.map((s) => {
              const v = findShopVariant(products, piece.product.itemId, s);
              return (
                <button
                  key={s}
                  type="button"
                  disabled={!v?.available}
                  aria-pressed={size === s}
                  aria-label={`${sizeLabel(piece.product.itemId, s)}${v?.available ? '' : ', sold out'}`}
                  onClick={() => {
                    setSize(s);
                    setJustAdded(false);
                    onTriggerHaptic?.(6);
                  }}
                >
                  {sizeLabel(piece.product.itemId, s)}
                </button>
              );
            })}
          </div>
          {justAdded ? (
            <button type="button" className="sr-btn sr-btn--main" onClick={() => setBagOpen(true)}>
              In your bag. Open bag
            </button>
          ) : (
            <button type="button" className="sr-btn sr-btn--main" onClick={addToBag} disabled={!variant?.available}>
              {piece.soldOut ? 'Sold out' : size ? 'Add to bag' : 'Pick a size'}
            </button>
          )}
          {piece.intro && <p className="sr-desc">{piece.intro}</p>}
          {piece.details.length > 0 && (
            <ul className="sr-details">
              {piece.details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      {bagOpen && (
        <div className="sr-bagwrap" onClick={() => setBagOpen(false)}>
          <section className="sr-bag" role="dialog" aria-modal="true" aria-label="Your bag" onClick={(e) => e.stopPropagation()}>
            <div className="sr-baghead">
              <h3>Your bag</h3>
              <button type="button" className="sr-round" autoFocus onClick={() => setBagOpen(false)} aria-label="Close bag">
                <X className="sr-icon" />
              </button>
            </div>
            {liveBag.length === 0 ? (
              <p className="sr-empty">Nothing in here yet. Step into a locker and pick a size.</p>
            ) : (
              <>
                <ul>
                  {liveBag.map((line) => {
                    const p = products.find((x) => x.itemId === line.itemId);
                    const v = findShopVariant(products, line.itemId, line.size);
                    if (!p || !v) return null;
                    return (
                      <li key={`${line.itemId}:${line.size}`}>
                        <img src={photoUrl(p.itemId, 0)} alt="" />
                        <div className="sr-linetext">
                          <strong>{p.title}</strong>
                          <span>
                            {sizeLabel(p.itemId, line.size)}, {formatShopPrice(v.price, v.currency)}
                          </span>
                        </div>
                        <div className="sr-qty">
                          <button type="button" onClick={() => changeQty(line, -1)} aria-label={line.qty === 1 ? `Remove ${p.title}` : `One less ${p.title}`}>
                            <Minus className="sr-icon" />
                          </button>
                          <span>{line.qty}</span>
                          <button type="button" onClick={() => changeQty(line, 1)} disabled={line.qty >= MAX_QTY} aria-label={`One more ${p.title}`}>
                            <Plus className="sr-icon" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <ShopCheckoutButton
                  products={products}
                  lines={liveBag}
                  className="sr-checkout"
                  captionClassName="sr-caption"
                  onStart={() => onTriggerHaptic?.(10)}
                />
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
