import { WardrobeItem } from '../types/wardrobe';

const WALLET_STORAGE_KEY = 'wcb_avatar_virtual_wallet_v1';
const WALLET_UPDATED_EVENT = 'wcb-virtual-wallet-updated';

export const STARTER_VIRTUAL_WS = 1250;
export const WS_PER_PROFILE_WIN = 50;
export const SKIP_SINGLE_AD_COST_WS = 25;
export const AD_FREE_PASS_COST_WS = 150;
export const AD_FREE_PASS_DURATION_MS = 24 * 60 * 60 * 1000;

export type VirtualItemTier = 'small' | 'mid' | 'high';

export interface VirtualWalletState {
  spentWs: number;
  bonusWs: number;
  ownedItemIds: string[];
  /** Epoch ms until all site & radio ads are hidden/skipped */
  adFreeUntilMs: number;
  /** Count of individual ads skipped with W's */
  skippedAdCount: number;
}

const DEFAULT_WALLET: VirtualWalletState = {
  spentWs: 0,
  bonusWs: 0,
  ownedItemIds: [],
  adFreeUntilMs: 0,
  skippedAdCount: 0,
};

/**
 * Tiered virtual W's pricing for Avatar mode items:
 * - Small-cost everyday items & accessories: 10–60 W's
 * - Mid-tier garments & shades: 120–450 W's
 * - High-priced luxury / grail virtual items: 950–12,500 W's
 *
 * IRL Model mode continues using real USD prices (`item.price`).
 */
export function getItemWCost(item: WardrobeItem): number {
  const usd = Math.max(0, Number(item.price) || 0);
  if (usd <= 25) return 10;
  if (usd <= 60) return 20;
  if (usd <= 100) return 35;
  if (usd <= 200) return 60;
  if (usd <= 450) return 120;
  if (usd <= 900) return 240;
  if (usd <= 1800) return 450;
  if (usd <= 3500) return 950;
  if (usd <= 6500) return 1850;
  if (usd <= 12000) return 3500;
  if (usd <= 20000) return 6000;
  if (usd <= 35000) return 9500;
  return 12500;
}

export function getItemWTier(item: WardrobeItem): VirtualItemTier {
  const cost = getItemWCost(item);
  if (cost <= 60) return 'small';
  if (cost <= 500) return 'mid';
  return 'high';
}

export function getColorwayWCost(usdPrice: number): number {
  if (!usdPrice || usdPrice <= 0) return 0;
  return Math.max(30, Math.round(usdPrice / 8));
}

export function formatWs(amount: number): string {
  return `${Math.max(0, Math.round(amount)).toLocaleString()} W's`;
}

export function isAdFreeActive(
  wallet: VirtualWalletState,
  now = Date.now()
): boolean {
  return typeof wallet.adFreeUntilMs === 'number' && wallet.adFreeUntilMs > now;
}

export function formatAdFreeRemaining(
  wallet: VirtualWalletState,
  now = Date.now()
): string {
  const diff = Math.max(0, (wallet.adFreeUntilMs || 0) - now);
  if (diff <= 0) return '';
  const totalMinutes = Math.ceil(diff / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours >= 1) {
    return `${hours}h ${mins}m left`;
  }
  return `${totalMinutes}m left`;
}

export function loadVirtualWallet(): VirtualWalletState {
  if (typeof window === 'undefined') return DEFAULT_WALLET;
  try {
    const raw = window.localStorage.getItem(WALLET_STORAGE_KEY);
    if (!raw) return DEFAULT_WALLET;
    const parsed = JSON.parse(raw) as Partial<VirtualWalletState>;
    return {
      spentWs:
        typeof parsed.spentWs === 'number' && Number.isFinite(parsed.spentWs)
          ? Math.max(0, Math.round(parsed.spentWs))
          : 0,
      bonusWs:
        typeof parsed.bonusWs === 'number' && Number.isFinite(parsed.bonusWs)
          ? Math.max(0, Math.round(parsed.bonusWs))
          : 0,
      ownedItemIds: Array.isArray(parsed.ownedItemIds)
        ? parsed.ownedItemIds.filter((id): id is string => typeof id === 'string')
        : [],
      adFreeUntilMs:
        typeof parsed.adFreeUntilMs === 'number' &&
        Number.isFinite(parsed.adFreeUntilMs)
          ? Math.max(0, parsed.adFreeUntilMs)
          : 0,
      skippedAdCount:
        typeof parsed.skippedAdCount === 'number' &&
        Number.isFinite(parsed.skippedAdCount)
          ? Math.max(0, Math.round(parsed.skippedAdCount))
          : 0,
    };
  } catch {
    return DEFAULT_WALLET;
  }
}

export function saveVirtualWallet(state: VirtualWalletState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WALLET_STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(new CustomEvent(WALLET_UPDATED_EVENT));
  } catch {
    // Ignore storage write errors
  }
}

export function subscribeVirtualWallet(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleCustom = () => onChange();
  const handleStorage = (e: StorageEvent) => {
    if (e.key === WALLET_STORAGE_KEY) onChange();
  };
  window.addEventListener(WALLET_UPDATED_EVENT, handleCustom);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(WALLET_UPDATED_EVENT, handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
}

export function computeAvailableWs(
  wallet: VirtualWalletState,
  profileWinsCount: number
): number {
  const earnedFromProfile =
    Math.max(0, Math.round(profileWinsCount)) * WS_PER_PROFILE_WIN;
  return Math.max(
    0,
    STARTER_VIRTUAL_WS + earnedFromProfile + wallet.bonusWs - wallet.spentWs
  );
}

export function spendWsForAdSkip(
  profileWinsCount: number,
  mode: 'single' | '24h'
): { ok: boolean; wallet: VirtualWalletState; cost: number; availableAfter: number } {
  const current = loadVirtualWallet();
  const available = computeAvailableWs(current, profileWinsCount);
  const cost = mode === '24h' ? AD_FREE_PASS_COST_WS : SKIP_SINGLE_AD_COST_WS;

  if (available < cost) {
    return { ok: false, wallet: current, cost, availableAfter: available };
  }

  const now = Date.now();
  const nextWallet: VirtualWalletState = {
    ...current,
    spentWs: current.spentWs + cost,
    skippedAdCount: current.skippedAdCount + 1,
    adFreeUntilMs:
      mode === '24h'
        ? Math.max(current.adFreeUntilMs, now) + AD_FREE_PASS_DURATION_MS
        : current.adFreeUntilMs,
  };

  saveVirtualWallet(nextWallet);
  return {
    ok: true,
    wallet: nextWallet,
    cost,
    availableAfter: computeAvailableWs(nextWallet, profileWinsCount),
  };
}

export function addBonusWsToVirtualWallet(amount: number): VirtualWalletState {
  const safeAmount = Math.max(0, Math.round(amount));
  const current = loadVirtualWallet();
  if (safeAmount <= 0) return current;
  const nextWallet: VirtualWalletState = {
    ...current,
    bonusWs: current.bonusWs + safeAmount,
  };
  saveVirtualWallet(nextWallet);
  return nextWallet;
}

export function grantAdFreePassHours(hours: number): VirtualWalletState {
  const safeHours = Math.max(1, Math.round(hours));
  const current = loadVirtualWallet();
  const now = Date.now();
  const nextWallet: VirtualWalletState = {
    ...current,
    adFreeUntilMs:
      Math.max(current.adFreeUntilMs || 0, now) + safeHours * 60 * 60 * 1000,
  };
  saveVirtualWallet(nextWallet);
  return nextWallet;
}

/** Gives items for free. Anything the player already bought is refunded in W's instead. */
export function grantItemsToVirtualWallet(items: WardrobeItem[]): {
  wallet: VirtualWalletState;
  refundedWs: number;
} {
  const current = loadVirtualWallet();
  const owned = new Set(current.ownedItemIds);
  const refundedWs = items
    .filter((item) => owned.has(item.id))
    .reduce((sum, item) => sum + getItemWCost(item), 0);
  for (const item of items) owned.add(item.id);
  const wallet: VirtualWalletState = {
    ...current,
    bonusWs: current.bonusWs + refundedWs,
    ownedItemIds: Array.from(owned),
  };
  saveVirtualWallet(wallet);
  return { wallet, refundedWs };
}
