import { Check } from 'lucide-react';
import type { ListenerProfile } from '../../types';
import { CLUB_QUESTS, XP_RACE_CHECKPOINTS } from '../../services/community';
import type { Dispatch, SetStateAction } from 'react';

export interface QuestRaceSectionProps {
  claimingQuestId: string | null;
  completedQuestIds: string[];
  getQuestProgressVal: (questId: string) => number;
  onClaimQuest: ((questId: string) => Promise<void>) | undefined;
  onTriggerHaptic: (pattern?: number | number[] | undefined) => void;
  profile: ListenerProfile | null;
  setClaimingQuestId: Dispatch<SetStateAction<string | null>>;
  xpScore: number;
}

export function QuestRaceSection({
  claimingQuestId,
  completedQuestIds,
  getQuestProgressVal,
  onClaimQuest,
  onTriggerHaptic,
  profile,
  setClaimingQuestId,
  xpScore,
}: QuestRaceSectionProps) {
  return (
    <section id="games-section-race" className="space-y-3.5 animate-fadeIn text-[#0F172A]">
      {/* Compact Cobalt Progress Header */}
      <div
        className="rounded-[22px] text-white p-4 space-y-3"
        style={{
          background: 'linear-gradient(145deg, #3B82F6 0%, #1D4ED8 100%)',
          boxShadow: '0 12px 28px -8px rgba(29, 78, 216, 0.35)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold leading-tight">Quests</h3>
            <p className="text-xs text-white/80 tabular-nums">
              {CLUB_QUESTS.filter((quest) => completedQuestIds.includes(quest.id)).length} of{' '}
              {CLUB_QUESTS.length} claimed
            </p>
          </div>
        </div>

        <div className="h-2 w-full rounded-full bg-white/20 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#6EE7B7] to-white"
            style={{ width: `${Math.min(100, Math.round((xpScore / 5000) * 100))}%` }}
          />
        </div>

        <div className="grid grid-cols-4 gap-1.5 text-[10.5px] font-bold tabular-nums">
          {XP_RACE_CHECKPOINTS.map((cp) => {
            const hit = xpScore >= cp.xp;
            return (
              <div
                key={cp.label}
                className={`rounded-xl px-2 py-1 text-center ${
                  hit ? 'bg-white text-blue-700' : 'bg-white/12 text-white/80'
                }`}
              >
                {cp.xp >= 1000 ? `${cp.xp / 1000}K` : cp.xp}
              </div>
            );
          })}
        </div>
      </div>

      {/* Compact Quest Rows (Button Only When Ready to Claim) */}
      <div className="rounded-[24px] bg-white border border-slate-200/80 divide-y divide-slate-100 shadow-[0_8px_24px_rgba(15,23,42,0.05)] overflow-hidden">
        {CLUB_QUESTS.map((quest) => {
          const claimed = completedQuestIds.includes(quest.id);
          const val = getQuestProgressVal(quest.id);
          const clampedVal = Math.min(val, quest.target);
          const fill = Math.min(100, Math.round((clampedVal / Math.max(1, quest.target)) * 100));
          const ready = val >= quest.target && !claimed;

          return (
            <div key={quest.id} className="px-4 py-3 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                    {quest.title}
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    {clampedVal}/{quest.target} {quest.unitLabel} · +{quest.pointsReward} Pts
                  </div>
                </div>

                {claimed ? (
                  <span className="text-xs font-bold text-emerald-600 inline-flex items-center gap-1 shrink-0">
                    <Check className="w-3.5 h-3.5" strokeWidth={2.8} />
                    Claimed
                  </span>
                ) : ready ? (
                  <button
                    type="button"
                    disabled={!profile || claimingQuestId === quest.id || !onClaimQuest}
                    onClick={async () => {
                      if (!onClaimQuest || !ready) return;
                      setClaimingQuestId(quest.id);
                      try {
                        await onClaimQuest(quest.id);
                        onTriggerHaptic([10, 20]);
                      } finally {
                        setClaimingQuestId(null);
                      }
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {claimingQuestId === quest.id ? 'Claiming...' : 'Claim'}
                  </button>
                ) : (
                  <span className="text-xs font-semibold text-slate-400 tabular-nums shrink-0">
                    {clampedVal}/{quest.target}
                  </span>
                )}
              </div>

              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    claimed ? 'bg-emerald-500' : 'bg-blue-600'
                  }`}
                  style={{ width: `${Math.max(4, fill)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
