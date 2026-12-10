import React from 'react';

interface FloatingJadeEmeraldProps {
  className?: string;
  size?: 'sm' | 'md';
}

const UPPER_FACES = [
  {
    yaw: 0,
    stops: ['#A7F3D0', '#10B981', '#047857'] as const,
  },
  {
    yaw: 90,
    stops: ['#6EE7B7', '#059669', '#065F46'] as const,
  },
  {
    yaw: 180,
    stops: ['#D1FAE5', '#34D399', '#059669'] as const,
  },
  {
    yaw: 270,
    stops: ['#34D399', '#047857', '#064E3B'] as const,
  },
];

const LOWER_FACES = [
  {
    yaw: 0,
    stops: ['#059669', '#047857', '#022C22'] as const,
  },
  {
    yaw: 90,
    stops: ['#10B981', '#065F46', '#022C22'] as const,
  },
  {
    yaw: 180,
    stops: ['#047857', '#064E3B', '#022C22'] as const,
  },
  {
    yaw: 270,
    stops: ['#34D399', '#059669', '#064E3B'] as const,
  },
];

/**
 * Floating 3D-faceted rotating jaded emerald crystal hovering over the dress-up
 * model's head. Uses true 8-facet octahedral CSS 3D geometry so light shifts
 * naturally across each jade facet as it spins 360 degrees.
 */
export const FloatingJadeEmerald: React.FC<FloatingJadeEmeraldProps> = ({
  className = '',
  size = 'md',
}) => {
  const scaleClass =
    size === 'sm'
      ? 'scale-[0.52] sm:scale-[0.62]'
      : 'scale-[0.62] sm:scale-[0.74]';

  const boxClass =
    size === 'sm'
      ? 'w-8 h-8 sm:w-9 sm:h-9'
      : 'w-9 h-10 sm:w-11 sm:h-11';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none flex items-center justify-center ${boxClass} ${className}`}
    >
      <div className={`relative w-12 h-16 flex items-center justify-center shrink-0 ${scaleClass}`}>
        {/* Soft pulsing jade-emerald aura halo behind the floating gem */}
        <div className="jade-emerald-halo absolute inset-0 rounded-full" />

        {/* Subtle sparkle glint */}
        <svg
          viewBox="0 0 24 24"
          className="jade-emerald-sparkle absolute -top-0.5 right-0.5 w-3.5 h-3.5 text-[#D1FAE5] drop-shadow-[0_0_4px_rgba(52,211,153,0.9)]"
          fill="currentColor"
        >
          <path d="M12 1L14.2 9.8L23 12L14.2 14.2L12 23L9.8 14.2L1 12L9.8 9.8L12 1Z" />
        </svg>

        {/* Bobbing float wrapper */}
        <div
          className="jade-emerald-float relative w-6 h-[52px]"
          style={{ perspective: '260px' }}
        >
          {/* Slight camera pitch so upper & lower jade facets catch light */}
          <div
            className="w-full h-full"
            style={{
              transformStyle: 'preserve-3d',
              transform: 'rotateX(-11deg)',
            }}
          >
            {/* 360° spinning 8-facet jade emerald octahedron */}
            <div className="jade-emerald-spin relative w-full h-full">
              {/* Upper 4 pyramid facets (base at equator y=26, apex at y=0) */}
              {UPPER_FACES.map((face, idx) => (
                <svg
                  key={`top-${face.yaw}`}
                  viewBox="0 0 24 28.64"
                  className="absolute left-0 top-[-2.64px] w-6 h-[28.64px] overflow-visible"
                  style={{
                    transformOrigin: '50% 100%',
                    transform: `rotateY(${face.yaw}deg) translateZ(12px) rotateX(24.78deg)`,
                    backfaceVisibility: 'visible',
                  }}
                >
                  <defs>
                    <linearGradient
                      id={`jadeTopGrad${idx}`}
                      x1="15%"
                      y1="0%"
                      x2="85%"
                      y2="100%"
                    >
                      <stop offset="0%" stopColor={face.stops[0]} stopOpacity="0.96" />
                      <stop offset="52%" stopColor={face.stops[1]} stopOpacity="0.9" />
                      <stop offset="100%" stopColor={face.stops[2]} stopOpacity="0.95" />
                    </linearGradient>
                  </defs>
                  <polygon
                    points="12,0 24,28.64 0,28.64"
                    fill={`url(#jadeTopGrad${idx})`}
                    stroke="rgba(209, 250, 229, 0.78)"
                    strokeWidth="0.7"
                    strokeLinejoin="round"
                  />
                  {/* Inner crystalline jade facet highlight */}
                  <polygon
                    points="12,3.5 16.5,24.5 9.2,24.5"
                    fill="rgba(236, 253, 245, 0.24)"
                  />
                </svg>
              ))}

              {/* Lower 4 pyramid facets (base at equator y=26, bottom point at y=52) */}
              {LOWER_FACES.map((face, idx) => (
                <svg
                  key={`bot-${face.yaw}`}
                  viewBox="0 0 24 28.64"
                  className="absolute left-0 top-[26px] w-6 h-[28.64px] overflow-visible"
                  style={{
                    transformOrigin: '50% 0%',
                    transform: `rotateY(${face.yaw}deg) translateZ(12px) rotateX(-24.78deg)`,
                    backfaceVisibility: 'visible',
                  }}
                >
                  <defs>
                    <linearGradient
                      id={`jadeBotGrad${idx}`}
                      x1="20%"
                      y1="0%"
                      x2="80%"
                      y2="100%"
                    >
                      <stop offset="0%" stopColor={face.stops[0]} stopOpacity="0.92" />
                      <stop offset="58%" stopColor={face.stops[1]} stopOpacity="0.92" />
                      <stop offset="100%" stopColor={face.stops[2]} stopOpacity="0.97" />
                    </linearGradient>
                  </defs>
                  <polygon
                    points="0,0 24,0 12,28.64"
                    fill={`url(#jadeBotGrad${idx})`}
                    stroke="rgba(167, 243, 208, 0.58)"
                    strokeWidth="0.7"
                    strokeLinejoin="round"
                  />
                  <polygon
                    points="8.5,3.5 15.5,3.5 12,21"
                    fill="rgba(167, 243, 208, 0.14)"
                  />
                </svg>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
