/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Shirt, X, Zap } from 'lucide-react';
import {
  FRESH_FIT_FAN_BONUS,
  OFFICIAL_MERCH_BONUS,
  computeJobPayout,
  formatFans,
  formatMoney,
  type CareerJob,
  type CareerState,
} from '../../career/careerMode';
import { listJobFits, type JobFit } from '../../career/jobFits';
import type { SavedCustomLook } from '../../data/lookbook';
import { LookbookFigureThumb } from '../LookbookFigureThumb';

interface JobOutfitPickerProps {
  job: CareerJob;
  career: CareerState;
  /** What's being worn already, listed first */
  current: JobFit | null;
  savedLooks: SavedCustomLook[];
  onStart: (fit: JobFit) => void;
  onOpenCloset: () => void;
  onTap: () => void;
  onClose: () => void;
}

/** Pick what to wear before a career job. Shows what each outfit would earn. */
export const JobOutfitPicker: React.FC<JobOutfitPickerProps> = ({
  job,
  career,
  current,
  savedLooks,
  onStart,
  onOpenCloset,
  onTap,
  onClose,
}) => {
  const fits = useMemo(() => {
    const listed = listJobFits(savedLooks, career);
    return current ? [current, ...listed.filter((fit) => fit.key !== current.key)] : listed;
    // Claimed drops are the only part of the career that changes the list
  }, [savedLooks, career.claimed, current]);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const picked = fits.find((fit) => fit.id === pickedId) ?? fits[0];
  const startRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    startRef.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const payout = computeJobPayout(career, job, picked.score, picked.merch, picked.key);
  const bonuses = [
    payout.freshFit ? `Fresh fit: +${Math.round(FRESH_FIT_FAN_BONUS * 100)}% followers` : 'Worn recently',
    payout.merchBonus ? `W Club merch: +${Math.round(OFFICIAL_MERCH_BONUS * 100)}% cash` : '',
  ].filter(Boolean);

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-label={`Pick an outfit for ${job.title}`}
      className="career-fade-in absolute inset-0 z-[74] flex flex-col overflow-hidden bg-[#1C1033] text-white"
    >
      <div aria-hidden="true" className="career-stage-lights absolute inset-0 pointer-events-none" />

      <div className="relative shrink-0 flex items-start justify-between gap-2 p-3">
        <div className="min-w-0">
          <h2 className="font-display font-extrabold text-xl leading-tight">Pick your outfit</h2>
          <p className="text-[13px] font-bold text-[#FFD23F]">For {job.title}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Leave job without using energy"
          className="shrink-0 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="relative flex-1 min-h-0 flex items-end justify-center">
        <div aria-hidden="true" className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[72%] h-7 rounded-[50%] bg-[#FF94B4]/35" />
        <div className="relative h-full w-full pb-2">
          <LookbookFigureThumb
            key={picked.id}
            equippedItems={picked.equippedItems}
            colorwayId={picked.colorwayId}
            modelBaseId={picked.modelBaseId}
            renderHeight={900}
            alt={`Your avatar in ${picked.name}`}
          />
        </div>
      </div>

      <div className="relative shrink-0 rounded-t-3xl bg-[#FAF3E1] text-[#1B1815] pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="px-4 flex items-start justify-between gap-3" aria-live="polite">
          <div className="min-w-0">
            <h3 className="text-[15px] font-extrabold truncate">{picked.name}</h3>
            <p className="text-[13px] font-bold text-[#5C5346]">{bonuses.join('. ')}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[15px] font-extrabold tabular-nums text-[#1F7A4D]">{formatMoney(payout.pay)}</p>
            <p className="text-[13px] font-bold tabular-nums text-[#5C5346]">+{formatFans(payout.fans)} followers</p>
          </div>
        </div>

        <div
          role="group"
          aria-label="Outfits"
          className="mt-3 flex gap-2 overflow-x-auto overscroll-x-contain no-scrollbar px-4 py-1"
        >
          {fits.map((fit) => (
            <button
              key={fit.id}
              type="button"
              aria-pressed={fit.id === picked.id}
              aria-label={`${fit.name}, grade ${fit.grade}`}
              onClick={() => {
                onTap();
                setPickedId(fit.id);
              }}
              className={`relative shrink-0 w-[74px] h-[108px] rounded-xl border-2 p-1 cursor-pointer ${
                fit.id === picked.id
                  ? 'border-[#1B1815] bg-[#FFD23F]'
                  : 'border-[#1B1815]/15 bg-white hover:border-[#1B1815]/45'
              }`}
            >
              <LookbookFigureThumb
                equippedItems={fit.equippedItems}
                colorwayId={fit.colorwayId}
                modelBaseId={fit.modelBaseId}
                alt=""
              />
              <span className="absolute top-1 right-1 min-w-[22px] h-[20px] px-1 rounded-md bg-[#1B1815] text-white text-[12px] font-extrabold flex items-center justify-center">
                {fit.grade}
              </span>
            </button>
          ))}
        </div>

        <div className="mt-3 px-4 flex gap-2">
          <button
            type="button"
            onClick={onOpenCloset}
            className="h-14 px-4 rounded-2xl bg-white border-2 border-[#1B1815] shadow-[0_4px_0_#1B1815] active:translate-y-[3px] active:shadow-[0_1px_0_#1B1815] font-display font-extrabold text-[15px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Shirt className="w-4 h-4" />
            Closet
          </button>
          <button
            ref={startRef}
            type="button"
            onClick={() => onStart(picked)}
            className="flex-1 h-14 rounded-2xl bg-[#FFD23F] border-2 border-[#1B1815] shadow-[0_4px_0_#1B1815] active:translate-y-[3px] active:shadow-[0_1px_0_#1B1815] font-display font-extrabold text-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            Start job
            <span className="inline-flex items-center text-[15px]">
              <Zap className="w-4 h-4" />
              {job.energy}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
};
