/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

const RELOAD_GUARD_KEY = 'wclub_chunk_recovery_ts';
const RELOAD_COUNT_KEY = 'wclub_chunk_recovery_count';
const RELOAD_COOLDOWN_MS = 4_000;
const RELOAD_WINDOW_MS = 45_000;
const MAX_AUTO_RELOADS = 2;

export function isModuleLoadError(error: unknown): boolean {
  const msg =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
      ? error
      : '';
  return /importing a module script failed|failed to fetch dynamically imported module|error loading dynamically imported module|loading chunk|loading css chunk|unable to preload css|does not provide an export named|invalid hook call|reading '(?:useId|useState|useEffect|useContext|useRef|useMemo|useCallback)'/i.test(
    msg
  );
}

export async function clearStaleServiceWorkersAndCaches(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((reg) => reg.unregister().catch(() => false)));
    }
  } catch {
    // Ignore SW cleanup errors in restricted iframes
  }
  try {
    if ('caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((key) => window.caches.delete(key).catch(() => false)));
    }
  } catch {
    // Ignore CacheStorage errors
  }
}

export function performCacheBustingReload(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('_r', String(Date.now()));
    window.location.replace(url.toString());
  } catch {
    window.location.reload();
  }
}

export function triggerChunkRecoveryReload(force = false): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const now = Date.now();
    if (!force) {
      const lastTs = Number(window.sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
      const prevCount = Number(window.sessionStorage.getItem(RELOAD_COUNT_KEY) || '0');
      const withinWindow = Number.isFinite(lastTs) && now - lastTs < RELOAD_WINDOW_MS;
      const count = withinWindow && Number.isFinite(prevCount) ? prevCount : 0;
      if ((withinWindow && now - lastTs < RELOAD_COOLDOWN_MS) || count >= MAX_AUTO_RELOADS) {
        return false;
      }
      window.sessionStorage.setItem(RELOAD_COUNT_KEY, String(count + 1));
    } else {
      window.sessionStorage.setItem(RELOAD_COUNT_KEY, '0');
    }
    window.sessionStorage.setItem(RELOAD_GUARD_KEY, String(now));
  } catch {
    // Proceed even if sessionStorage is unavailable
  }

  const cleanup = clearStaleServiceWorkersAndCaches();
  const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, 250));
  void Promise.race([cleanup, timeout]).finally(() => {
    performCacheBustingReload();
  });
  return true;
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/**
 * Resilient React.lazy wrapper that retries transient dynamic import failures
 * (common on iOS Safari / WebKit after builds or stale PWA caches) and performs
 * a guarded cache-busting reload if a stale module hash or cached module map is hit.
 */
export function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    let lastError: unknown;
    const delays = [0, 350, 900];

    for (let attempt = 0; attempt < delays.length; attempt++) {
      if (delays[attempt] > 0) {
        await waitMs(delays[attempt]);
      }
      try {
        const mod = await importer();
        try {
          window.sessionStorage.removeItem(RELOAD_COUNT_KEY);
        } catch {
          // Ignore storage restrictions
        }
        return mod;
      } catch (err) {
        lastError = err;
        if (!isModuleLoadError(err)) {
          throw err;
        }
      }
    }

    if (isModuleLoadError(lastError) && triggerChunkRecoveryReload()) {
      // Keep Suspense fallback visible while the clean reload takes over
      return new Promise<{ default: T }>(() => {});
    }

    throw lastError;
  });
}
