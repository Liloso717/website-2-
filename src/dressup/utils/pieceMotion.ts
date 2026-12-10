export type PieceMotionKind = 'sway' | 'rock' | 'gleam' | 'breathe';

/** Hard-surface pieces that can move without a skeleton. */
export const PIECE_MOTION: Record<string, PieceMotionKind> = {
  'cuban-stack': 'sway',
  'iced-cross': 'sway',
  'dollar-spinner': 'sway',
  'mrbiggs-bust-chain': 'sway',
  'iced-gold-pendant': 'sway',
  'iced-jesus-piece': 'sway',
  'crystal-locs-medallion': 'sway',
  'bussdown-watch': 'rock',
  'silver-toe-stage-boots': 'rock',
  'ice-rimless': 'gleam',
  'vvs-grillz': 'gleam',
  'iced-crown': 'gleam',
  'chrome-trucker': 'gleam',
  'black-puffer-jacket': 'breathe',
};

export function pieceMotionClass(itemId: string): string {
  const kind = PIECE_MOTION[itemId];
  return kind ? `dressup-piece-${kind}` : '';
}

export interface PieceMotion3D {
  speed: number;
  rx: number;
  ry: number;
  rz: number;
  breathe: number;
}

export const PIECE_MOTION_3D: Record<PieceMotionKind, PieceMotion3D> = {
  sway: { speed: 1.35, rx: 0.06, ry: 0.02, rz: 0.08, breathe: 0 },
  rock: { speed: 1.7, rx: 0.05, ry: 0.14, rz: 0.06, breathe: 0 },
  gleam: { speed: 0.85, rx: 0.03, ry: 0.1, rz: 0.02, breathe: 0 },
  breathe: { speed: 0.75, rx: 0.02, ry: 0.012, rz: 0.015, breathe: 0.014 },
};

/** Stable phase so two copies of the same piece do not sway in lockstep. */
export function motionPhase(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h += id.charCodeAt(i) * (i + 1);
  return (h % 628) / 100;
}

/**
 * Runway step is -1..1. Jewelry trails the hip instead of riding the photo.
 * Returns undefined for pieces that stay still.
 */
export function stridePieceStyle(
  itemId: string,
  stride: number
): { transform: string; transformOrigin: string } | undefined {
  const kind = PIECE_MOTION[itemId];
  if (!kind) return undefined;
  const amp = kind === 'sway' ? 9 : kind === 'rock' ? 6.5 : kind === 'gleam' ? 3.2 : 1.6;
  const origin = kind === 'sway' ? '50% 0%' : kind === 'rock' ? '50% 88%' : '50% 55%';
  const lift =
    kind === 'sway' ? Math.abs(stride) * 2.4 : kind === 'breathe' ? Math.abs(stride) * 0.8 : 0;
  return {
    transform: `rotate(${-stride * amp}deg) translateY(${lift}%)`,
    transformOrigin: origin,
  };
}
