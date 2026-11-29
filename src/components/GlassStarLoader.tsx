/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useId } from 'react';

export interface GlassStarLoaderProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  tone?: 'dark' | 'light';
  label?: string;
  className?: string;
}

const SIZE_CONFIG = {
  xs: { box: 18, star: 16, showOrb: false, showGlints: false },
  sm: { box: 26, star: 22, showOrb: false, showGlints: false },
  md: { box: 52, star: 34, showOrb: true, showGlints: true },
  lg: { box: 72, star: 48, showOrb: true, showGlints: true },
} as const;

export function GlassStarLoader({
  size = 'md',
  tone = 'dark',
  label,
  className = '',
}: GlassStarLoaderProps) {
  const uid = useId().replace(/:/g, '');
  const cfg = SIZE_CONFIG[size];
  const isLight = tone === 'light';

  const starSvg = (
    <svg
      width={cfg.star}
      height={cfg.star}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="glass-star-svg shrink-0"
    >
      <defs>
        {/* Translucent Optical Glass Fill matching site gold + crystal prism */}
        <linearGradient id={`gs-body-${uid}`} x1="10" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={isLight ? '0.95' : '0.92'} />
          <stop offset="34%" stopColor="#F7DF94" stopOpacity={isLight ? '0.78' : '0.64'} />
          <stop offset="68%" stopColor="#8ED8FF" stopOpacity={isLight ? '0.58' : '0.42'} />
          <stop offset="100%" stopColor="#E5C158" stopOpacity={isLight ? '0.82' : '0.68'} />
        </linearGradient>

        {/* Top-left crystal facet sheen */}
        <linearGradient id={`gs-facet-hi-${uid}`} x1="16" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
          <stop offset="55%" stopColor="#FFF7DB" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.06" />
        </linearGradient>

        {/* Bottom-right warm amber/gold refractive bevel */}
        <linearGradient id={`gs-facet-lo-${uid}`} x1="32" y1="32" x2="52" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E5C158" stopOpacity="0.34" />
          <stop offset="55%" stopColor="#EE6B20" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#35C8C2" stopOpacity="0.38" />
        </linearGradient>

        {/* Crisp glass edge rim */}
        <linearGradient id={`gs-rim-${uid}`} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
          <stop offset="48%" stopColor="#FBF0BE" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#A6E3FF" stopOpacity="0.9" />
        </linearGradient>

        {/* Center caustic glow */}
        <radialGradient id={`gs-core-${uid}`} cx="50%" cy="46%" r="42%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="48%" stopColor="#F7DF94" stopOpacity="0.52" />
          <stop offset="100%" stopColor="#E5C158" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Main 4-point sculpted crystal star silhouette */}
      <path
        d="M32 3.5C33.8 18.6 45.4 30.2 60.5 32C45.4 33.8 33.8 45.4 32 60.5C30.2 45.4 18.6 33.8 3.5 32C18.6 30.2 30.2 18.6 32 3.5Z"
        fill={`url(#gs-body-${uid})`}
        stroke={`url(#gs-rim-${uid})`}
        strokeWidth="1.65"
        strokeLinejoin="round"
      />

      {/* Faceted optical bevel — upper-left specular plane */}
      <path
        d="M32 5.5L32 32L5.5 32C19.2 30.2 30.2 19.2 32 5.5Z"
        fill={`url(#gs-facet-hi-${uid})`}
      />

      {/* Faceted optical bevel — lower-right refractive plane */}
      <path
        d="M32 32L58.5 32C44.8 33.8 33.8 44.8 32 58.5L32 32Z"
        fill={`url(#gs-facet-lo-${uid})`}
      />

      {/* Inner beveled crystal diamond */}
      <path
        d="M32 18.5C33.3 25.4 38.6 30.7 45.5 32C38.6 33.3 33.3 38.6 32 45.5C30.7 38.6 25.4 33.3 18.5 32C25.4 30.7 30.7 25.4 32 18.5Z"
        fill={`url(#gs-core-${uid})`}
        stroke="rgba(255,255,255,0.72)"
        strokeWidth="0.9"
      />

      {/* Subtle optical ridge lines */}
      <path
        d="M32 8V56M8 32H56"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="0.85"
        strokeLinecap="round"
      />
    </svg>
  );

  if (!cfg.showOrb) {
    return (
      <span
        role="status"
        aria-label={label || 'Loading'}
        className={`inline-flex items-center justify-center shrink-0 ${className}`}
        style={{ width: cfg.box, height: cfg.box }}
      >
        <span className="glass-star-spin inline-flex items-center justify-center">
          {starSvg}
        </span>
      </span>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex flex-col items-center justify-center gap-3 select-none ${className}`}
    >
      <div
        className={`glass-star-orb ${
          isLight ? 'glass-star-orb-light' : 'glass-star-orb-dark'
        } relative inline-flex items-center justify-center rounded-full`}
        style={{ width: cfg.box, height: cfg.box }}
      >
        {/* Rotating crystal star */}
        <span className="glass-star-spin relative z-10 inline-flex items-center justify-center">
          {starSvg}
        </span>

        {/* Twin micro crystal glints */}
        {cfg.showGlints && (
          <>
            <svg
              width="12"
              height="12"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
              className="glass-star-glint-a pointer-events-none absolute top-1.5 right-1.5 z-20"
            >
              <path
                d="M8 1C8.5 5 11 7.5 15 8C11 8.5 8.5 11 8 15C7.5 11 5 8.5 1 8C5 7.5 7.5 5 8 1Z"
                fill="#FFFFFF"
                fillOpacity="0.92"
              />
            </svg>
            <svg
              width="9"
              height="9"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
              className="glass-star-glint-b pointer-events-none absolute bottom-2 left-2 z-20"
            >
              <path
                d="M8 1C8.5 5 11 7.5 15 8C11 8.5 8.5 11 8 15C7.5 11 5 8.5 1 8C5 7.5 7.5 5 8 1Z"
                fill="#F7DF94"
                fillOpacity="0.9"
              />
            </svg>
          </>
        )}
      </div>

      {label && (
        <span
          className={`text-xs font-medium tracking-wide ${
            isLight ? 'text-slate-600' : 'text-[#FAF7F0]/75'
          }`}
        >
          {label}
        </span>
      )}
    </div>
  );
}
