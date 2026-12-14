import type { RigLandmarks } from './virtualTryOnEngine';

/**
 * Live model motion, in the spirit of the Live2D-style rigs: one flat picture
 * of the model is put on a soft mesh, and springs move it. The model breathes,
 * leans and looks toward your finger, bounces when you tap it, and the chains
 * and pendants hanging on it swing with real pendulum physics.
 *
 * Everything here is plain math so the WebGL mesh and the jewelry overlays use
 * the exact same deformation and stay glued together.
 */

export type { RigLandmarks };

export interface RigState {
  /** Upper-body lean in radians (positive leans to the viewer's right). */
  lean: number;
  leanVel: number;
  /** Lean acceleration this frame, used to swing hanging pieces. */
  leanAcc: number;
  /** Head look offset, -1..1 each axis. */
  lookX: number;
  lookY: number;
  /** Breath phase value, -1..1. */
  breath: number;
  /** Vertical squash (positive = squashed down). */
  squash: number;
  squashVel: number;
  time: number;
}

export interface RigPointer {
  /** Pointer position relative to the figure, -1..1 (0 = figure center). */
  x: number;
  y: number;
  /** True while the pointer is near the figure and recently moved. */
  active: boolean;
}

export function createRigState(): RigState {
  return {
    lean: 0,
    leanVel: 0,
    leanAcc: 0,
    lookX: 0,
    lookY: 0,
    breath: 0,
    squash: 0,
    squashVel: 0,
    time: 0,
  };
}

/** Rough human proportions, used when the renderer gives no landmarks. */
export function fallbackLandmarks(
  headTop = 0.04,
  feet = 0.97,
  cx = 0.5,
  hasAlpha = true
): RigLandmarks {
  const H = Math.max(0.2, feet - headTop);
  return {
    cx,
    headTop,
    eye: headTop + H * 0.06,
    neck: headTop + H * 0.13,
    waist: headTop + H * 0.42,
    crotch: headTop + H * 0.52,
    feet,
    headHalfW: 0.07,
    torsoHalfW: 0.16,
    hasAlpha,
  };
}

/**
 * Reads the figure's outline from its transparent pixels on a small copy.
 * Returns hasAlpha false when the picture has an opaque background, in which
 * case the mesh should not move (the background would tear at the edges).
 */
export function measureLandmarksFromAlpha(
  source: HTMLCanvasElement
): RigLandmarks {
  const sw = source.width;
  const sh = source.height;
  if (sw < 4 || sh < 4) return fallbackLandmarks();
  const w = 72;
  const h = Math.max(8, Math.round((72 * sh) / sw));
  try {
    const probe = document.createElement('canvas');
    probe.width = w;
    probe.height = h;
    const ctx = probe.getContext('2d', { willReadFrequently: true });
    if (!ctx) return fallbackLandmarks();
    ctx.drawImage(source, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    probe.width = 0;
    probe.height = 0;
    const alphaAt = (x: number, y: number) => data[(y * w + x) * 4 + 3];
    const corners = [
      alphaAt(0, 0),
      alphaAt(w - 1, 0),
      alphaAt(0, h - 1),
      alphaAt(w - 1, h - 1),
    ];
    if (corners.filter((a) => a > 200).length >= 3) {
      return fallbackLandmarks(0.04, 0.97, 0.5, false);
    }
    let top = -1;
    let bottom = -1;
    let sumX = 0;
    let count = 0;
    for (let y = 0; y < h; y++) {
      let rowHas = false;
      for (let x = 0; x < w; x++) {
        if (alphaAt(x, y) > 40) {
          rowHas = true;
          if (top >= 0 && y - top < h * 0.45) {
            sumX += x;
            count++;
          }
        }
      }
      if (rowHas) {
        if (top < 0) top = y;
        bottom = y;
      }
    }
    if (top < 0) return fallbackLandmarks();
    const cx = count > 0 ? (sumX / count + 0.5) / w : 0.5;
    return fallbackLandmarks(top / h, (bottom + 1) / h, cx, true);
  } catch {
    return fallbackLandmarks();
  }
}

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);
const smooth = (n: number) => {
  const t = clamp01(n);
  return t * t * (3 - 2 * t);
};

/** How much of the lean a point at height v takes: 0 at the feet, 1 at the head. */
export function bendWeight(v: number, lm: RigLandmarks): number {
  const span = Math.max(0.1, lm.feet - lm.headTop);
  const w = clamp01((lm.feet - v) / span);
  return Math.pow(w, 1.55);
}

/**
 * Moves one point of the figure. u, v are 0..1 over the picture, aspect is
 * picture width / height. Returns the moved point and the local tilt (radians)
 * a piece sitting there should take.
 */
export function warpPoint(
  u: number,
  v: number,
  lm: RigLandmarks,
  st: RigState,
  aspect: number,
  out: { u: number; v: number; angle: number }
): { u: number; v: number; angle: number } {
  const a = Math.max(0.05, aspect);
  // Work in height units so rotations are not stretched.
  let X = (u - lm.cx) * a;
  let Y = v;

  // Breathing: the chest widens a little and the shoulders rise.
  const chestY = lm.neck + (lm.waist - lm.neck) * 0.32;
  const band = Math.max(0.04, (lm.waist - lm.neck) * 0.55);
  const chest = Math.exp(-((v - chestY) * (v - chestY)) / (band * band));
  X *= 1 + st.breath * 0.011 * chest;
  const upper = smooth((lm.waist - v) / Math.max(0.05, lm.waist - lm.headTop));
  Y -= st.breath * 0.0032 * upper;

  // Head turns and nods toward the finger.
  const headSpan = Math.max(0.03, lm.neck - lm.headTop + 0.025);
  const head = smooth((lm.neck + 0.02 - v) / headSpan);
  X += st.lookX * 0.011 * head;
  Y += st.lookY * 0.007 * head;

  // Squash and stretch from the feet.
  Y = lm.feet + (Y - lm.feet) * (1 - st.squash);
  X *= 1 + st.squash * 0.45 * (1 - bendWeight(v, lm) * 0.4);

  // Lean: rotate around the feet, more the higher up the body.
  const phi = st.lean * bendWeight(v, lm) + st.lookX * 0.02 * head;
  const py = Y - lm.feet;
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  const rx = X * c - py * s;
  const ry = X * s + py * c;

  out.u = lm.cx + rx / a;
  out.v = lm.feet + ry;
  out.angle = phi;
  return out;
}

const LEAN_STIFF = 34;
const LEAN_DAMP = 6.2;
const SQUASH_STIFF = 120;
const SQUASH_DAMP = 11;
const MAX_LEAN = 0.032;

/** Advances the springs. dt in seconds. */
export function stepRig(st: RigState, pointer: RigPointer, dt: number): void {
  const h = Math.min(0.05, Math.max(0.001, dt));
  st.time += h;
  const t = st.time;

  // Idle: a slow, uneven weight shift so the model never looks frozen.
  const idleLean = Math.sin(t * 0.83) * 0.012 + Math.sin(t * 0.37 + 1.3) * 0.008;
  const idleLookX = Math.sin(t * 0.29 + 0.6) * 0.35;
  const idleLookY = Math.sin(t * 0.21) * 0.2;

  const targetLean = pointer.active
    ? Math.max(-1, Math.min(1, pointer.x)) * MAX_LEAN
    : idleLean;
  const targetLookX = pointer.active ? Math.max(-1, Math.min(1, pointer.x * 1.3)) : idleLookX;
  const targetLookY = pointer.active ? Math.max(-1, Math.min(1, pointer.y)) : idleLookY;

  const acc = LEAN_STIFF * (targetLean - st.lean) - LEAN_DAMP * st.leanVel;
  st.leanVel += acc * h;
  st.lean += st.leanVel * h;
  st.leanAcc = acc;

  const look = 1 - Math.exp(-h * (pointer.active ? 7 : 2.2));
  st.lookX += (targetLookX - st.lookX) * look;
  st.lookY += (targetLookY - st.lookY) * look;

  st.breath = Math.sin((t * Math.PI * 2) / 3.7);

  const sAcc = -SQUASH_STIFF * st.squash - SQUASH_DAMP * st.squashVel;
  st.squashVel += sAcc * h;
  st.squash += st.squashVel * h;
}

/** A tap on the model: a springy bounce and a push away from the finger. */
export function pokeRig(st: RigState, x: number): void {
  st.squashVel += 0.9;
  st.leanVel += -Math.sign(x || 0.0001) * 0.4;
}

/** A soft kick, used when a piece is put on or the pose changes. */
export function nudgeRig(st: RigState): void {
  st.squashVel += 0.35;
  st.leanVel += (Math.random() < 0.5 ? -1 : 1) * 0.35;
}

export interface Pendulum {
  angle: number;
  vel: number;
  lastX: number | null;
  lastVx: number;
}

export function createPendulum(): Pendulum {
  return { angle: 0, vel: 0, lastX: null, lastVx: 0 };
}

/**
 * A chain or pendant hanging from a point that moves. x is the hanging
 * point's horizontal position in picture heights; the piece lags behind
 * when that point speeds up, then settles. The angle is clockwise on screen.
 */
export function stepPendulum(p: Pendulum, x: number, dt: number, bodyAngle: number): number {
  const h = Math.min(0.05, Math.max(0.001, dt));
  const vx = p.lastX === null ? 0 : (x - p.lastX) / h;
  const ax = p.lastX === null ? 0 : (vx - p.lastVx) / h;
  p.lastX = x;
  p.lastVx = vx;
  const STIFF = 26;
  const DAMP = 2.6;
  // Gravity pulls it back to hanging straight down, which is -bodyAngle
  // relative to the body it hangs on.
  const rest = -bodyAngle;
  const acc = -STIFF * (p.angle - rest) - DAMP * p.vel + ax * 9;
  p.vel += acc * h;
  p.angle += p.vel * h;
  if (p.angle > 0.6) p.angle = 0.6;
  if (p.angle < -0.6) p.angle = -0.6;
  return p.angle;
}
