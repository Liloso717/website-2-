import React from 'react';
import { DripStats } from '../utils/dripMeter';

interface DripMeterProps {
  stats: DripStats;
  variant?: 'compact' | 'full';
  className?: string;
}

export const DripMeter: React.FC<DripMeterProps> = ({
  stats,
  variant = 'full',
  className = '',
}) => {
  const subMeters = [
    { label: 'AURA', value: stats.aura },
    { label: 'FIT', value: stats.fit },
    { label: 'SEX APPEAL', value: stats.appeal },
  ];

  const renderGlossyBar = (value: number, tall: boolean) => {
    const pct = Math.max(8, Math.min(100, value));
    const markerLeft = Math.min(96, Math.max(6, pct));
    return (
      <div className="w-full">
        <div
          className={`w-full rounded-full bg-slate-200/80 border border-white/95 shadow-inner overflow-hidden ${
            tall ? 'h-5 p-[2px]' : 'h-3 p-[1.5px]'
          }`}
        >
          <div
            className="h-full rounded-full sims4-meter-fill transition-all duration-300 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>
        {/* Moving ▲ Marker + MAX / Value Readout */}
        <div className="relative h-5 mt-0.5">
          <div
            className="absolute top-0 -translate-x-1/2 flex flex-col items-center transition-all duration-300 ease-out"
            style={{ left: `${markerLeft}%` }}
          >
            <span
              aria-hidden="true"
              className="w-0 h-0 border-l-[4px] border-r-[4px] border-b-[5px] border-l-transparent border-r-transparent border-b-[#111827]"
            />
            <span className="font-mono-tabular text-[10px] font-bold text-[#111827] leading-tight mt-0.5">
              {value >= 95 ? 'MAX' : `${value}%`}
            </span>
          </div>
        </div>
      </div>
    );
  };

  if (variant === 'compact') {
    return (
      <div
        role="meter"
        aria-label="Drip Meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={stats.score}
        aria-valuetext={`${stats.score} percent, ${stats.tierLabel}`}
        className={`sims4-panel rounded-2xl px-3.5 py-2.5 ${className}`}
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-1.5">
            <span className="font-display font-extrabold text-xs tracking-wide text-[#1B1815]">
              DRIP METER
            </span>
            <span className="text-[11px] text-[#8A7B64]" aria-hidden="true">
              ·
            </span>
            <span className="text-xs font-semibold text-[#0D2F8A] truncate">
              {stats.tierLabel}
            </span>
          </div>
          <span className="font-mono-tabular text-xs font-bold text-[#1B1815]">
            {stats.score >= 95 ? 'MAX' : `${stats.score}%`}
          </span>
        </div>

        <div className="w-full h-3.5 rounded-full bg-[#E7DEC8] border border-[#1E1B18]/20 shadow-inner p-[2px] overflow-hidden">
          <div
            className="h-full rounded-full sims4-meter-fill transition-all duration-300 ease-out"
            style={{ width: `${Math.max(10, stats.score)}%` }}
          />
        </div>

        {/* Inline AURA / FIT / SEX APPEAL + Aura Points summary */}
        <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] font-mono-tabular font-bold text-[#5E5242]">
          <span className="text-[#0D2F8A]">
            AURA {stats.aura >= 95 ? 'MAX' : stats.aura} · +{stats.auraPoints.toLocaleString()}
          </span>
          <span>FIT {stats.fit >= 95 ? 'MAX' : stats.fit}</span>
          <span className="truncate">{stats.auraTitle}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      role="meter"
      aria-label="Drip Meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={stats.score}
      aria-valuetext={`${stats.score} percent, ${stats.tierLabel}`}
      className={`sims4-panel rounded-3xl p-5 ${className}`}
    >
      {/* Top Header: DRIP METER + Golden Sparkles */}
      <div className="flex items-center justify-between mb-2.5">
        <div>
          <h2 className="font-display font-extrabold text-base tracking-tight text-[#1B1815]">
            DRIP METER
          </h2>
          <p className="text-[11px] font-medium text-[#5E5242] mt-0.5">
            {stats.tierLabel}
          </p>
        </div>
        <svg
          viewBox="0 0 42 42"
          className="w-8 h-8 shrink-0 animate-glint"
          aria-hidden="true"
        >
          <path
            d="M16 4L19 13L28 16L19 19L16 28L13 19L4 16L13 13L16 4Z"
            fill="#FACC15"
            stroke="#EA580C"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M31 20L33 26L39 28L33 30L31 36L29 30L23 28L29 26L31 20Z"
            fill="#FDE047"
            stroke="#EA580C"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {/* Master Glossy Cyan -> Green -> Gold Meter */}
      {renderGlossyBar(stats.score, true)}

      {/* Sub-Meters: AURA, FIT, SEX APPEAL */}
      <div className="mt-4 pt-4 border-t border-slate-300/45 space-y-3">
        {subMeters.map((m) => (
          <div key={m.label} className="grid grid-cols-[84px_minmax(0,1fr)] items-start gap-2.5">
            <span className="text-[11px] font-bold tracking-wide text-[#0F172A] pt-0.5 whitespace-nowrap">
              {m.label}
            </span>
            {renderGlossyBar(m.value, false)}
          </div>
        ))}
      </div>
    </div>
  );
};
