import { Suspense, lazy, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { DissolveProvider } from './components/dissolve/DissolveProvider';
import './index.css';

const WetInkButtonsOverlay = lazy(() =>
  import('./components/WetInkButtonsOverlay').then((m) => ({
    default: m.WetInkButtonsOverlay,
  }))
);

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
      <App />
      <DesktopWetInkOverlay />
    </DissolveProvider>
  </AppErrorBoundary>
);
