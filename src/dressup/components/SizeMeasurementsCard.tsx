/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import type { WardrobeItem } from '../types/wardrobe';
import {
  getGarmentSizeMeasurements,
  getStoredMeasurementUnit,
  MEASUREMENT_UNIT_EVENT,
  setStoredMeasurementUnit,
  type MeasurementUnit,
} from '../utils/sizeMeasurements';

function useMeasurementUnit(): [MeasurementUnit, (u: MeasurementUnit) => void] {
  const [unit, setUnit] = useState<MeasurementUnit>(() => getStoredMeasurementUnit());

  useEffect(() => {
    const onUnitChange = (e: Event) => {
      const next = (e as CustomEvent<MeasurementUnit>).detail;
      if (next === 'in' || next === 'cm') setUnit(next);
    };
    window.addEventListener(MEASUREMENT_UNIT_EVENT, onUnitChange);
    return () => window.removeEventListener(MEASUREMENT_UNIT_EVENT, onUnitChange);
  }, []);

  const update = (next: MeasurementUnit) => {
    setUnit(next);
    setStoredMeasurementUnit(next);
  };

  return [unit, update];
}

const RulerIcon: React.FC<{ className?: string }> = ({ className = 'w-3 h-3' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z" />
    <path d="m14.5 12.5 2-2" />
    <path d="m11.5 9.5 2-2" />
    <path d="m8.5 6.5 2-2" />
    <path d="m17.5 15.5 2-2" />
  </svg>
);

export interface SizeMeasurementsCardProps {
  item: WardrobeItem;
  selectedSize: string;
  theme?: 'dark' | 'editorial' | 'cream';
  compact?: boolean;
  className?: string;
}

/**
 * Automatically renders exact garment measurements for the currently selected size.
 * Updates instantaneously when the selected size changes (zero popups or extra clicks).
 */
export const SizeMeasurementsCard: React.FC<SizeMeasurementsCardProps> = ({
  item,
  selectedSize,
  theme = 'editorial',
  compact = false,
  className = '',
}) => {
  const [unit, setUnit] = useMeasurementUnit();

  const spec = useMemo(
    () => getGarmentSizeMeasurements(item, selectedSize, unit),
    [item, selectedSize, unit]
  );

  const styles =
    theme === 'dark'
      ? {
          wrap: 'rounded-xl bg-[#111114] border border-white/12 text-white',
          headerText: 'text-white/65',
          badge: 'bg-white/12 text-white',
          fitText: 'text-emerald-300/95',
          subText: 'text-white/55',
          cell: 'bg-white/[0.05] border-white/10',
          cellLabel: 'text-white/50',
          cellVal: 'text-white',
          toggleWrap: 'bg-white/8 border-white/12',
          toggleActive: 'bg-white text-[#111113]',
          toggleIdle: 'text-white/60 hover:text-white',
        }
      : theme === 'cream'
      ? {
          wrap: 'rounded-xl bg-[#F2E9D8] border border-[#1E1B18]/18 text-[#1B1815]',
          headerText: 'text-[#5E5242]',
          badge: 'bg-[#1E1B18] text-white',
          fitText: 'text-[#0B6E4F]',
          subText: 'text-[#6D5F4D]',
          cell: 'bg-[#FBF6EC] border-[#1E1B18]/12',
          cellLabel: 'text-[#6D5F4D]',
          cellVal: 'text-[#1B1815]',
          toggleWrap: 'bg-[#E6DAC4] border-[#1E1B18]/15',
          toggleActive: 'bg-[#1E1B18] text-white',
          toggleIdle: 'text-[#5E5242] hover:text-[#1B1815]',
        }
      : {
          wrap: 'rounded-lg bg-[#F5F2EC] border border-[#111111]/12 text-[#111111]',
          headerText: 'text-[#57524A]',
          badge: 'bg-[#111111] text-white',
          fitText: 'text-[#14532D]',
          subText: 'text-[#666159]',
          cell: 'bg-white border-[#111111]/10',
          cellLabel: 'text-[#666159]',
          cellVal: 'text-[#111111]',
          toggleWrap: 'bg-white border-[#111111]/15',
          toggleActive: 'bg-[#111111] text-white',
          toggleIdle: 'text-[#666159] hover:text-[#111111]',
        };

  return (
    <div
      className={`${styles.wrap} ${compact ? 'px-2.5 py-2' : 'p-3'} ${className}`}
      aria-live="polite"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Top Row: Selected Size Label + Fit Callout + Instant IN/CM Toggle */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 min-w-0">
          <RulerIcon className={`w-3 h-3 shrink-0 ${styles.headerText}`} />
          <span className={`text-[11px] font-mono font-bold uppercase tracking-wider ${styles.headerText}`}>
            Size {spec.sizeLabel} Specs
          </span>
          <span className={`text-[11px] font-semibold truncate ${styles.fitText}`}>
            · {spec.fitTag}
          </span>
        </div>

        {!spec.unitAgnostic && (
          <div
            className={`inline-flex items-center rounded-md border p-0.5 shrink-0 ${styles.toggleWrap}`}
            role="group"
            aria-label="Measurement unit"
          >
            {(['in', 'cm'] as MeasurementUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setUnit(u);
                }}
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase leading-none transition-colors cursor-pointer ${
                  unit === u ? styles.toggleActive : styles.toggleIdle
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Auto-Updated Measurement Grid */}
      {compact ? (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {spec.points.map((pt) => (
            <span
              key={pt.label}
              className={`inline-flex items-baseline gap-1 px-2 py-0.5 rounded border text-[11px] font-mono tabular-nums ${styles.cell}`}
            >
              <span className={`text-[10px] uppercase tracking-wide ${styles.cellLabel}`}>
                {pt.label}
              </span>
              <strong className={`font-bold ${styles.cellVal}`}>{pt.value}</strong>
            </span>
          ))}
        </div>
      ) : (
        <div
          className={`mt-2 grid gap-1.5 ${
            spec.points.length >= 4
              ? 'grid-cols-2 sm:grid-cols-4'
              : spec.points.length === 3
              ? 'grid-cols-3'
              : 'grid-cols-2'
          }`}
        >
          {spec.points.map((pt) => (
            <div
              key={pt.label}
              className={`rounded-lg border px-2 py-1.5 flex flex-col justify-between ${styles.cell}`}
            >
              <span className={`text-[10px] font-mono uppercase tracking-wider leading-tight ${styles.cellLabel}`}>
                {pt.label}
              </span>
              <span className={`text-xs font-mono font-extrabold tabular-nums mt-0.5 ${styles.cellVal}`}>
                {pt.value}
              </span>
            </div>
          ))}
        </div>
      )}

      {!compact && spec.recommendedFor && (
        <div className={`mt-1.5 text-[11px] leading-snug ${styles.subText}`}>
          {spec.recommendedFor}
        </div>
      )}
    </div>
  );
};
