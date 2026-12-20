/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { Heart, Sparkles } from 'lucide-react';
import {
  STARTER_SOCIAL_LOOKS,
  subscribeSocialLooks,
  type SocialLookEntry,
} from '../services/socialLooks';
import { getItemById } from '../dressup/data/wardrobe';
import { LookbookFigureThumb } from '../dressup/components/LookbookFigureThumb';
import { buildEquippedItemsForSocialFit } from '../utils/socialFitBridge';
import { calculateDripStats } from '../dressup/utils/dripMeter';
import {
  evaluateRunwayReportCard,
  type RunwayReportCard,
} from '../dressup/utils/runwayReportCard';
import { soundEngine } from '../dressup/utils/sound';

export interface TopFitSelection {
  title: string;
  colorwayId: SocialLookEntry['colorwayId'];
  backdropId: SocialLookEntry['backdropId'];
  modelBaseId: SocialLookEntry['modelBaseId'];
  poseId: SocialLookEntry['poseId'];
  itemIds: string[];
}

interface TopFitsPodiumProps {
  /** Load the fit onto your model in Fit Check */
  onTryFit?: (fit: TopFitSelection) => void;
  onTriggerHaptic?: (ms?: number) => void;
}

const GRADE_COLORS: Record<RunwayReportCard['grade'], string> = {
  'S+': 'bg-[#FFD23F] text-[#1B1815]',
  S: 'bg-[#FFD23F] text-[#1B1815]',
  A: 'bg-[#34C786] text-[#151916]',
  B: 'bg-[#5EA2FF] text-[#14171F]',
  C: 'bg-[#E7DEC8] text-[#1B1815]',
};

const PODIUM_STYLE: Record<1 | 2 | 3, { block: string; face: string; label: string }> = {
  1: { block: 'h-14 sm:h-20', face: 'bg-[#FFD23F]', label: '1st' },
  2: { block: 'h-10 sm:h-14', face: 'bg-[#D9DEE7]', label: '2nd' },
  3: { block: 'h-8 sm:h-11', face: 'bg-[#E3A36B]', label: '3rd' },
};

/** Judge grade for a posted fit, using the same 3-judge panel as your Report Card. */
function gradeFit(look: SocialLookEntry): RunwayReportCard {
  const equippedItems = buildEquippedItemsForSocialFit(look.itemIds);
  const totalPrice = look.itemIds.reduce((sum, id) => sum + (getItemById(id)?.price ?? 0), 0);
  const dripStats = calculateDripStats(equippedItems, look.colorwayId, look.backdropId, totalPrice);
  return evaluateRunwayReportCard({
    equippedItems,
    colorwayId: look.colorwayId,
    backdropId: look.backdropId,
    poseId: look.poseId,
    dripStats,
    editionTitle: look.title,
  });
}

/**
 * Top 3 Fits: the most-liked fits posted to WClub Social, on a 2-1-3 podium,
 * each with its 3-judge grade and a Try Fit button.
 */
export const TopFitsPodium: React.FC<TopFitsPodiumProps> = ({ onTryFit, onTriggerHaptic }) => {
  const [liveLooks, setLiveLooks] = useState<SocialLookEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = subscribeSocialLooks(
      (docs) => {
        setLiveLooks(docs);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, []);

  const top3 = useMemo(() => {
    const seen = new Set(liveLooks.map((l) => l.lookId));
    const all = [...liveLooks, ...STARTER_SOCIAL_LOOKS.filter((s) => !seen.has(s.lookId))];
    return [...all]
      .sort((a, b) => b.likes - a.likes || Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, 3)
      .map((look, idx) => ({
        rank: (idx + 1) as 1 | 2 | 3,
        look,
        report: gradeFit(look),
        equipped: buildEquippedItemsForSocialFit(look.itemIds),
      }));
  }, [liveLooks]);

  if (top3.length === 0) {
    return loading ? (
      <div className="h-48 rounded-2xl bg-white/70 border-2 border-[#1E1B18]/10 animate-pulse" />
    ) : null;
  }

  // Olympic order: 2 - 1 - 3
  const slots = [top3[1], top3[0], top3[2]];

  return (
    <section
      aria-label="Top 3 fits"
      className="rounded-2xl bg-white border-2 border-[#1E1B18]/20 shadow-[3px_4px_0_rgba(30,27,24,0.12)] px-3 sm:px-6 pt-4 pb-4"
    >
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#1E1B18]/10">
        <div className="text-xs sm:text-sm font-extrabold text-[#1B1815]">Top 3 Fits</div>
        <div className="text-xs font-semibold text-[#5C5346]">Most liked on WClub Social</div>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-5 items-end pt-3 max-w-3xl mx-auto">
        {slots.map((slot, i) => {
          if (!slot) return <div key={`empty-${i}`} className="min-w-0" />;
          const { rank, look, report, equipped } = slot;
          const style = PODIUM_STYLE[rank];
          return (
            <div key={look.lookId} className="flex flex-col items-center min-w-0">
              <div
                className={`relative w-full ${
                  rank === 1 ? 'h-40 sm:h-56' : 'h-32 sm:h-44'
                } flex items-end justify-center`}
              >
                <LookbookFigureThumb
                  equippedItems={equipped}
                  colorwayId={look.colorwayId}
                  modelBaseId={look.modelBaseId}
                  poseId={look.poseId}
                  alt={`#${rank} ${look.title} by ${look.authorHandle}`}
                />
                <span
                  className={`absolute top-0 right-0 min-w-[34px] h-8 px-1 rounded-lg border-2 border-[#1E1B18] shadow-[1px_2px_0_#1E1B18] font-display font-black text-[13px] flex items-center justify-center ${GRADE_COLORS[report.grade]}`}
                  title={`Judges: ${report.totalScore}/100`}
                >
                  {report.grade}
                </span>
              </div>

              <div className="w-full text-center mt-1.5 min-w-0">
                <div className="text-[12px] sm:text-[13px] font-extrabold text-[#1B1815] leading-tight truncate">
                  {look.title}
                </div>
                <div className="text-[11px] sm:text-xs font-semibold text-[#5C5346] truncate">
                  {look.authorHandle}
                </div>
                <div className="mt-0.5 flex items-center justify-center gap-2 text-[11px] sm:text-xs font-bold tabular-nums">
                  <span className="inline-flex items-center gap-0.5 text-[#E11D48]">
                    <Heart className="w-3 h-3" fill="currentColor" />
                    {look.likes}
                  </span>
                  <span className="text-[#5C5346]">{report.totalScore}/100</span>
                </div>
              </div>

              <div
                className={`w-full mt-1.5 ${style.block} ${style.face} rounded-t-lg border-2 border-b-0 border-[#1E1B18] flex items-center justify-center`}
              >
                <span className="font-display font-black text-white text-lg sm:text-2xl [text-shadow:0_2px_0_rgba(0,0,0,0.25)]">
                  {style.label}
                </span>
              </div>

              {onTryFit && (
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic?.(8);
                    soundEngine.playTick();
                    onTryFit({
                      title: look.title,
                      colorwayId: look.colorwayId,
                      backdropId: look.backdropId,
                      modelBaseId: look.modelBaseId,
                      poseId: look.poseId,
                      itemIds: look.itemIds,
                    });
                  }}
                  aria-label={`Try ${look.title} on your model`}
                  className="w-full min-h-[40px] mt-1.5 rounded-lg bg-[#34C786] hover:bg-[#23B574] text-[#151916] border-2 border-[#1E1B18] shadow-[1px_2px_0_#1E1B18] text-[12px] font-black inline-flex items-center justify-center gap-1 cursor-pointer transition-all active:translate-y-[1px]"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>Try Fit</span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
