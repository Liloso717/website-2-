import './utils/legacyCompat';
import { Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import heroFrontWebp from './assets/images/hero_front_1600.webp';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { DissolveProvider } from './components/dissolve/DissolveProvider';
import {
  clearStaleServiceWorkersAndCaches,
  isModuleLoadError,
  lazyWithRetry,
  triggerChunkRecoveryReload,
} from './utils/lazyWithRetry';
import './index.css';

// Unregister any leftover dev Service Worker that could intercept Vite ES modules on Safari
if (import.meta.env.DEV) {
  void clearStaleServiceWorkersAndCaches();
} else if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener(
    'load',
    () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    },
    { once: true }
  );
}

// Strip temporary cache-busting parameter after chunk recovery reload
if (typeof window !== 'undefined') {
  try {
    const currentUrl = new URL(window.location.href);
    if (currentUrl.searchParams.has('_r')) {
      currentUrl.searchParams.delete('_r');
      window.history.replaceState(
        window.history.state,
        '',
        `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`
      );
    }
  } catch {
    // Ignore history cleanup errors in restricted iframes
  }
}

// Recover cleanly if Vite or Safari reports an unhandled stale chunk / module script import error
if (typeof window !== 'undefined') {
  let scheduledGlobalReload: number | null = null;
  const scheduleGlobalChunkReload = () => {
    if (scheduledGlobalReload !== null) return;
    scheduledGlobalReload = window.setTimeout(() => {
      scheduledGlobalReload = null;
      triggerChunkRecoveryReload();
    }, 180);
  };
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    triggerChunkRecoveryReload();
  });
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    if (reason === undefined || reason === null) {
      event.preventDefault();
      return;
    }
    if (
      typeof DOMException !== 'undefined' &&
      reason instanceof DOMException &&
      reason.name === 'AbortError' &&
      (!reason.message ||
        reason.message === 'AbortError' ||
        /transaction|indexeddb/i.test(reason.message))
    ) {
      event.preventDefault();
      return;
    }
    if (isModuleLoadError(reason)) {
      event.preventDefault();
      scheduleGlobalChunkReload();
    }
  });
  window.addEventListener('error', (event) => {
    if (isModuleLoadError(event.error ?? event.message)) {
      event.preventDefault();
      scheduleGlobalChunkReload();
    }
  });
}

// Load the full application (including Firebase SDK & services) lazily AFTER the first screen shows,
// just like modal popups already load on demand.
const LazyApp = lazyWithRetry(() => import('./App.tsx'));

const WetInkButtonsOverlay = lazyWithRetry(() =>
  import('./components/WetInkButtonsOverlay').then((m) => ({
    default: m.WetInkButtonsOverlay,
  }))
);

function FirstScreenHeroShell() {
  const isMobile =
    typeof window !== 'undefined' && typeof window.innerWidth === 'number'
      ? window.innerWidth < 640
      : true;

  return (
    <div className="relative w-screen h-[100dvh] bg-black text-white overflow-hidden select-none">
      <div
        className="fixed inset-0 pointer-events-none flex items-center justify-center bg-black"
        style={{ zIndex: 0 }}
      >
        <div
          className="relative overflow-hidden bg-white w-full h-full sm:w-auto sm:h-auto"
          style={
            isMobile
              ? {
                  width: '100vw',
                  height: '100%',
                  paddingTop: '46px',
                }
              : {
                  width: 'min(100vw, calc((100vh - 48px) * 1080 / 1608))',
                  height: 'min(calc(100vh - 48px), calc(100vw * 1608 / 1080))',
                  marginTop: '48px',
                }
          }
        >
          <img
            src={heroFrontWebp}
            alt="Mrbiggs717o Studio Portrait"
            fetchPriority="high"
            loading="eager"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
            style={{
              objectPosition: isMobile ? '50% 6%' : '50% 10%',
            }}
          />
        </div>
      </div>
    </div>
  );
}

function DeferredAppRoot() {
  // The App chunk drags Firebase (577KB), motion and the community services
  // in with it — over 1.2MB of JS that used to start downloading and parsing
  // in the same breath as the 72KB hero picture, competing with first paint
  // on a phone hotspot. The hero shell above is the first screen, so let it
  // paint and load first: start the App on window load, on first touch/key,
  // or after 1.2s at the latest, whichever comes first. A shared/deep link
  // (track, modal, profile in the URL) skips the wait entirely.
  const [shouldMount, setShouldMount] = useState(
    () =>
      typeof window !== 'undefined' &&
      (window.location.search.length > 1 || window.location.hash.length > 1)
  );

  useEffect(() => {
    if (shouldMount) return;
    let done = false;
    const start = () => {
      if (done) return;
      done = true;
      setShouldMount(true);
    };
    const cap = window.setTimeout(start, 1200);
    if (document.readyState === 'complete') {
      // Already loaded: one frame so the hero shell is on screen first
      const raf = window.requestAnimationFrame(start);
      return () => {
        window.clearTimeout(cap);
        window.cancelAnimationFrame(raf);
      };
    }
    window.addEventListener('load', start, { once: true });
    window.addEventListener('pointerdown', start, { once: true, passive: true });
    window.addEventListener('keydown', start, { once: true });
    return () => {
      window.clearTimeout(cap);
      window.removeEventListener('load', start);
      window.removeEventListener('pointerdown', start);
      window.removeEventListener('keydown', start);
    };
  }, [shouldMount]);

  if (!shouldMount) return <FirstScreenHeroShell />;

  return (
    <Suspense fallback={<FirstScreenHeroShell />}>
      <LazyApp />
    </Suspense>
  );
}

function DesktopWetInkOverlay() {
  const [shouldMount, setShouldMount] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const isTouch = window.matchMedia('(pointer: coarse)').matches;
    const isReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (isTouch || isReduced) return;

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(() => setShouldMount(true), { timeout: 2200 });
      return () => win.cancelIdleCallback?.(id);
    }

    const timer = window.setTimeout(() => setShouldMount(true), 1200);
    return () => window.clearTimeout(timer);
  }, []);

  if (!shouldMount) return null;

  return (
    <Suspense fallback={null}>
      <WetInkButtonsOverlay />
    </Suspense>
  );
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <DissolveProvider>
      <DeferredAppRoot />
      <DesktopWetInkOverlay />
    </DissolveProvider>
  </AppErrorBoundary>
);
