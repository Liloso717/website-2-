/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

const RELOAD_GUARD_KEY = 'wclub_chunk_recovery_ts';
const RELOAD_COUNT_KEY = 'wclub_chunk_recovery_count';
const RELOAD_COOLDOWN_MS = 2_000;
const RELOAD_WINDOW_MS = 45_000;
const MAX_AUTO_RELOADS = 4;

let reloadInFlight = false;

export function isModuleLoadError(error: unknown): boolean {
  const msg =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
      ? error
      : '';
  return /importing a module script failed|failed to fetch dynamically imported module|error loading dynamically imported module|loading chunk|loading css chunk|unable to preload css|failed to load module script|expected a javascript|mime type.*text\/html|does not provide an export named|invalid hook call|reading '(?:useId|useState|useEffect|useContext|useRef|useMemo|useCallback)'/i.test(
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

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/**
 * Wait briefly for the server to answer before retrying a module import or reloading,
 * preventing rapid retry exhaustion during a brief dev-server restart or proxy hiccup.
 */
async function waitForServerReady(maxWaitMs = 3_200): Promise<boolean> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return true;
  const deadline = Date.now() + maxWaitMs;
  const probeUrl = '/api/health';
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${probeUrl}?_t=${Date.now()}`, {
        method: 'GET',
        cache: 'no-store',
      });
      if (res.ok) return true;
    } catch {
      // Server may be restarting; retry shortly
    }
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    await waitMs(Math.min(320, remaining));
  }
  return false;
}

export function isChunkRecoveryReloadInFlight(): boolean {
  return reloadInFlight;
}

export function triggerChunkRecoveryReload(force = false): boolean {
  if (typeof window === 'undefined') return false;
  // If a reload is already scheduled in this document, return true so callers keep
  // Suspense mounted cleanly instead of throwing into AppErrorBoundary.
  if (reloadInFlight && !force) {
    return true;
  }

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

  reloadInFlight = true;
  const prep = Promise.allSettled([
    clearStaleServiceWorkersAndCaches(),
    force ? Promise.resolve(true) : waitForServerReady(2_200),
  ]);
  const timeout = waitMs(force ? 250 : 2_400);
  void Promise.race([prep, timeout]).finally(() => {
    performCacheBustingReload();
  });
  return true;
}

interface ParsedDevImporter {
  specifier: string;
  exportName: string | null;
}

/**
 * In Vite dev mode, dynamic imports are rewritten to absolute `/src/...` URLs.
 * Safari/WebKit permanently caches a rejected specifier in its document module map,
 * so retrying the exact same URL always fails immediately. Extracting the dev path
 * lets us retry with a fresh `?_retry=` query parameter to bypass Safari's failed cache.
 */
function parseDevImporter(importer: () => Promise<unknown>): ParsedDevImporter | null {
  if (!import.meta.env.DEV) return null;
  try {
    const src = Function.prototype.toString.call(importer);
    const specMatch = src.match(/import\s*\(\s*["'](\/src\/[^"'?]+)(?:\?[^"']*)?["']\s*\)/);
    if (!specMatch?.[1]) return null;
    const exportMatch = src.match(/default\s*:\s*[A-Za-z_$][\w$]*\.([A-Za-z_$][\w$]*)/);
    return {
      specifier: specMatch[1],
      exportName: exportMatch?.[1] ?? null,
    };
  } catch {
    return null;
  }
}

async function importWithDevCacheBust<T extends React.ComponentType<any>>(
  parsed: ParsedDevImporter,
  attempt: number
): Promise<{ default: T }> {
  const freshUrl = `${parsed.specifier}?_retry=${Date.now()}_${attempt}`;
  const mod = (await import(/* @vite-ignore */ freshUrl)) as Record<string, unknown>;
  const component = (parsed.exportName ? mod[parsed.exportName] : mod.default) as T | undefined;
  if (!component) {
    throw new Error(
      `Module ${parsed.specifier} does not provide an export named ${parsed.exportName || 'default'}`
    );
  }
  return { default: component };
}

/**
 * Resilient React.lazy wrapper that retries transient dynamic import failures
 * (including Safari/WebKit's permanent rejection cache for failed ESM specifiers)
 * and performs a guarded cache-busting reload only if an outdated optimize-dep or
 * production chunk hash requires a fresh document.
 */
export function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    let lastError: unknown;
    const devTarget = parseDevImporter(importer);
    const delays = [0, 300, 800];

    for (let attempt = 0; attempt < delays.length; attempt++) {
      if (attempt > 0) {
        await waitForServerReady(2_600);
        if (delays[attempt] > 0) {
          await waitMs(delays[attempt]);
        }
      }
      try {
        const mod =
          attempt > 0 && devTarget
            ? await importWithDevCacheBust<T>(devTarget, attempt)
            : await importer();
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
