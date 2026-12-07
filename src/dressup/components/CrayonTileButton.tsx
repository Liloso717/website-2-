import React from 'react';
import { isMobileOrLowMemDevice } from '../utils/mobilePerf';

export type CrayonTileColor =
  | 'coral'
  | 'yellow'
  | 'mint'
  | 'cobalt'
  | 'pink'
  | 'violet'
  | 'tangerine'
  | 'cream';

const TILE_PALETTE: Record<
  CrayonTileColor,
  { bg: string; hoverBg: string; text: string; activeRing: string }
> = {
  coral: {
    bg: '#FF6B57',
    hoverBg: '#FF5740',
    text: '#1B1815',
    activeRing: '#1B1815',
  },
  yellow: {
    bg: '#FFD23F',
    hoverBg: '#FFC61A',
    text: '#1B1815',
    activeRing: '#1B1815',
  },
  mint: {
    bg: '#34C786',
    hoverBg: '#23B574',
    text: '#151916',
    activeRing: '#1B1815',
  },
  cobalt: {
    bg: '#5EA2FF',
    hoverBg: '#428FFF',
    text: '#14171F',
    activeRing: '#1B1815',
  },
  pink: {
    bg: '#FF94B4',
    hoverBg: '#FF7AA2',
    text: '#1B1618',
    activeRing: '#1B1815',
  },
  violet: {
    bg: '#B69EFF',
    hoverBg: '#A182FF',
    text: '#181520',
    activeRing: '#1B1815',
  },
  tangerine: {
    bg: '#FFA93A',
    hoverBg: '#FF9717',
    text: '#1B1815',
    activeRing: '#1B1815',
  },
  cream: {
    bg: '#FAF3E1',
    hoverBg: '#F4E8CC',
    text: '#1B1815',
    activeRing: '#1B1815',
  },
};

/**
 * Mounts once at the app root to supply procedural wax-crayon edge displacement
 * and paper-drag texture filters used by CrayonTileButton.
 */
export const CrayonSvgDefs: React.FC = () => {
  if (isMobileOrLowMemDevice()) return null;
  return (
    <svg
      aria-hidden="true"
      width="0"
      height="0"
      className="pointer-events-none fixed opacity-0"
    >
      <defs>
        <filter id="crayon-edge" x="-8%" y="-12%" width="116%" height="124%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.045 0.085"
            numOctaves="3"
            seed="7"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="2.4"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
};

interface CrayonTileButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'color'> {
  tileColor: CrayonTileColor;
  active?: boolean;
  wobbleIndex?: number;
  compact?: boolean;
}

/**
 * Tactile hand-drawn wax-crayon textured button sitting on a bold flat color tile
 * that gently wobbles on the topographic paper surface.
 */
export const CrayonTileButton: React.FC<CrayonTileButtonProps> = ({
  tileColor,
  active = false,
  wobbleIndex = 0,
  compact = false,
  className = '',
  children,
  style,
  ...rest
}) => {
  const palette = TILE_PALETTE[tileColor];
  const isMobile = isMobileOrLowMemDevice();
  const wobbleClass = isMobile ? '' : `crayon-wobble-${(wobbleIndex % 4) + 1}`;
  const svgFilterStyle = isMobile ? undefined : { filter: 'url(#crayon-edge)' };

  return (
    <button
      type="button"
      style={{
        backgroundColor: palette.bg,
        color: palette.text,
        ...style,
      }}
      className={`crayon-tile ${wobbleClass} relative inline-flex items-center justify-center gap-1 sm:gap-1.5 font-display font-extrabold tracking-tight whitespace-nowrap shrink-0 select-none cursor-pointer transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B1815] disabled:opacity-45 disabled:cursor-not-allowed ${
        compact
          ? 'min-h-[36px] sm:min-h-[40px] px-2 sm:px-3 py-1 sm:py-1.5 text-[13px] sm:text-[13px]'
          : 'min-h-[44px] px-4 py-2 text-xs sm:text-sm'
      } ${active ? 'crayon-tile-active' : ''} ${className}`}
      {...rest}
    >
      {/* Hand-drawn wax crayon rough outline frame */}
      <svg
        aria-hidden="true"
        preserveAspectRatio="none"
        viewBox="0 0 120 44"
        className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
      >
        <rect
          x="2"
          y="2"
          width="116"
          height="40"
          rx="6"
          fill="none"
          stroke="#1E1B18"
          strokeWidth={active ? '3.4' : '2.4'}
          strokeDasharray={active ? 'none' : '118 2 62 3'}
          style={svgFilterStyle}
        />
        {active && (
          <rect
            x="5.5"
            y="5.5"
            width="109"
            height="33"
            rx="4"
            fill="none"
            stroke="#1E1B18"
            strokeWidth="1.2"
            strokeOpacity="0.45"
            style={svgFilterStyle}
          />
        )}
      </svg>

      {/* Subtle wax-crayon diagonal tooth texture overlay */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[2px] rounded-[5px] crayon-grain-overlay"
      />

      <span className="relative z-10 inline-flex items-center gap-1.5">
        {children}
      </span>
    </button>
  );
};
