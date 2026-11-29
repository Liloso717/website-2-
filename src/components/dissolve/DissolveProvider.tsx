/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useEffect, useId, useState } from 'react';

interface DissolveContextValue {
  filterId: string;
  reducedMotion: boolean;
}

const DissolveContext = createContext<DissolveContextValue>({
  filterId: 'dissolve-gooey-filter',
  reducedMotion: false,
});

export function useDissolve() {
  return useContext(DissolveContext);
}

interface DissolveProviderProps {
  children: React.ReactNode;
}

export function DissolveProvider({ children }: DissolveProviderProps) {
  const reactId = useId().replace(/:/g, '');
  const filterId = `dissolve-gooey-${reactId}`;
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  return (
    <DissolveContext.Provider value={{ filterId, reducedMotion }}>
      {/* Shared SVG liquid-metaball filter used by GooeyMenu instances */}
      <svg
        aria-hidden="true"
        width="0"
        height="0"
        style={{ position: 'absolute', width: 0, height: 0, pointerEvents: 'none' }}
      >
        <defs>
          <filter id={filterId} colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation="9" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -9"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>
      {children}
    </DissolveContext.Provider>
  );
}
