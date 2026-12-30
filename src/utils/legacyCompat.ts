/**
 * Runtime compatibility polyfills for macOS Big Sur browsers (Safari 14–15.6,
 * Chrome <=116, older Firefox) so 2D canvas textures, 3D scene builders, and UI
 * components never fail on missing modern APIs.
 */

type RadiusLike = number | DOMPointInit;

function parseRadius(r: RadiusLike): { x: number; y: number } {
  if (typeof r === 'number') {
    const v = Number.isFinite(r) ? Math.max(0, r) : 0;
    return { x: v, y: v };
  }
  const x = typeof r?.x === 'number' && Number.isFinite(r.x) ? Math.max(0, r.x) : 0;
  const y = typeof r?.y === 'number' && Number.isFinite(r.y) ? Math.max(0, r.y) : x;
  return { x, y };
}

function installCanvasRoundRectPolyfill(proto: CanvasRenderingContext2D | undefined): void {
  if (!proto || typeof proto.roundRect === 'function') return;
  proto.roundRect = function roundRect(
    this: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    radii?: RadiusLike | Iterable<RadiusLike>
  ): void {
    let rx = x;
    let ry = y;
    let rw = w;
    let rh = h;
    if (rw < 0) {
      rx += rw;
      rw = -rw;
    }
    if (rh < 0) {
      ry += rh;
      rh = -rh;
    }

    const list: { x: number; y: number }[] =
      radii === undefined
        ? [{ x: 0, y: 0 }]
        : typeof radii === 'number' || (typeof radii === 'object' && radii !== null && !(Symbol.iterator in radii))
          ? [parseRadius(radii as RadiusLike)]
          : Array.from(radii as Iterable<RadiusLike>, parseRadius);

    let tl: { x: number; y: number };
    let tr: { x: number; y: number };
    let br: { x: number; y: number };
    let bl: { x: number; y: number };

    if (list.length === 0) {
      tl = tr = br = bl = { x: 0, y: 0 };
    } else if (list.length === 1) {
      tl = tr = br = bl = list[0];
    } else if (list.length === 2) {
      tl = br = list[0];
      tr = bl = list[1];
    } else if (list.length === 3) {
      tl = list[0];
      tr = bl = list[1];
      br = list[2];
    } else {
      [tl, tr, br, bl] = list;
    }

    // Scale radii down proportionally when corners overlap (per HTML Canvas spec)
    const scale = Math.min(
      1,
      tl.x + tr.x > 0 ? rw / (tl.x + tr.x) : 1,
      bl.x + br.x > 0 ? rw / (bl.x + br.x) : 1,
      tl.y + bl.y > 0 ? rh / (tl.y + bl.y) : 1,
      tr.y + br.y > 0 ? rh / (tr.y + br.y) : 1
    );

    const tlx = tl.x * scale;
    const tly = tl.y * scale;
    const trx = tr.x * scale;
    const try_ = tr.y * scale;
    const brx = br.x * scale;
    const bry = br.y * scale;
    const blx = bl.x * scale;
    const bly = bl.y * scale;

    this.moveTo(rx + tlx, ry);
    this.lineTo(rx + rw - trx, ry);
    if (trx > 0 || try_ > 0) {
      this.quadraticCurveTo(rx + rw, ry, rx + rw, ry + try_);
    }
    this.lineTo(rx + rw, ry + rh - bry);
    if (brx > 0 || bry > 0) {
      this.quadraticCurveTo(rx + rw, ry + rh, rx + rw - brx, ry + rh);
    }
    this.lineTo(rx + blx, ry + rh);
    if (blx > 0 || bly > 0) {
      this.quadraticCurveTo(rx, ry + rh, rx, ry + rh - bly);
    }
    this.lineTo(rx, ry + tly);
    if (tlx > 0 || tly > 0) {
      this.quadraticCurveTo(rx, ry, rx + tlx, ry);
    }
    this.closePath();
  };
}

if (typeof window !== 'undefined') {
  if (typeof CanvasRenderingContext2D !== 'undefined') {
    installCanvasRoundRectPolyfill(CanvasRenderingContext2D.prototype);
  }
  const offscreen = (window as unknown as { OffscreenCanvasRenderingContext2D?: { prototype?: CanvasRenderingContext2D } })
    .OffscreenCanvasRenderingContext2D;
  if (offscreen?.prototype) {
    installCanvasRoundRectPolyfill(offscreen.prototype);
  }

  // Safari 14–15.3 (macOS Big Sur) ES2022 runtime polyfills
  if (typeof (Object as unknown as { hasOwn?: unknown }).hasOwn !== 'function') {
    (Object as unknown as { hasOwn: (o: object, k: PropertyKey) => boolean }).hasOwn = (
      obj: object,
      key: PropertyKey
    ) => Object.prototype.hasOwnProperty.call(obj, key);
  }

  if (typeof Array.prototype.at !== 'function') {
    Object.defineProperty(Array.prototype, 'at', {
      configurable: true,
      writable: true,
      value: function at<T>(this: T[], index: number): T | undefined {
        const n = Math.trunc(index) || 0;
        const k = n < 0 ? this.length + n : n;
        return k >= 0 && k < this.length ? this[k] : undefined;
      },
    });
  }

  if (typeof String.prototype.at !== 'function') {
    Object.defineProperty(String.prototype, 'at', {
      configurable: true,
      writable: true,
      value: function at(this: string, index: number): string | undefined {
        const n = Math.trunc(index) || 0;
        const k = n < 0 ? this.length + n : n;
        return k >= 0 && k < this.length ? this.charAt(k) : undefined;
      },
    });
  }
}

export {};
