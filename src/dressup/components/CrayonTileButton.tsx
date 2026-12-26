import React from 'react';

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
 * Lightweight no-op retained for API compatibility; CrayonTileButton now renders
 * crisp hand-drawn SVG borders without GPU-heavy feTurbulence displacement filters.
 */
export const CrayonSvgDefs: React.FC = () => null;

interface CrayonTileButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'color'> {
  tileColor: CrayonTileColor;
  active?: boolean;
  wobbleIndex?: number;
  compact?: boolean;
}

/**
 * Tactile hand-drawn wax-crayon textured button sitting on a bold flat color tile.
 */
export const CrayonTileButton: React.FC<CrayonTileButtonProps> = ({
  tileColor,
  active = false,
  wobbleIndex: _wobbleIndex,
  compact = false,
  className = '',
  children,
  style,
  ...rest
}) => {
  const palette = TILE_PALETTE[tileColor];

  return (
    <button
      type="button"
      style={{
        backgroundColor: palette.bg,
        color: palette.text,
        ...style,
      }}
      className={`crayon-tile relative inline-flex items-center justify-center gap-1 sm:gap-1.5 font-display font-extrabold tracking-tight text-center leading-tight max-w-full overflow-hidden shrink-0 select-none cursor-pointer transition-transform duration-150 hover:-translate-y-[1px] active:translate-y-[1px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B1815] disabled:opacity-45 disabled:cursor-not-allowed ${
        compact
          ? 'min-h-[36px] sm:min-h-[40px] px-2.5 sm:px-3 py-1.5 text-[12.5px] sm:text-[13px]'
          : 'min-h-[44px] px-4 py-2 text-xs sm:text-sm'
      } ${active ? 'crayon-tile-active' : ''} ${className}`}
      {...rest}
    >
      {/* Crisp hand-drawn outline frame (no SVG turbulence rasterization) */}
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
          strokeWidth={active ? '3.2' : '2.3'}
          strokeDasharray={active ? 'none' : '118 2 62 3'}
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
          />
        )}
      </svg>

      {/* Subtle wax-crayon diagonal tooth texture overlay */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[2px] rounded-[5px] crayon-grain-overlay"
      />

      <span className="relative z-10 inline-flex flex-wrap items-center justify-center gap-1.5 max-w-full leading-tight">
        {children}
      </span>
    </button>
  );
};
