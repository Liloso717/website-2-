import { Award, Lock, Unlock } from 'lucide-react';
import { ACHIEVEMENT_DEFINITIONS, LEVEL_THRESHOLDS } from '../../services/community';
import { ToyIconPlate, type ToyTone } from '../ToyIconPlate';

export interface AchievementsSectionProps {
  levelInfo: { level: number; title: string; tone: ToyTone; nextLevel: number | null; nextTitle: string | null; xpToNext: number; percent: number; };
  unlockedAchievementIds: string[];
  xpScore: number;
}

export function AchievementsSection({ levelInfo, unlockedAchievementIds, xpScore }: AchievementsSectionProps) {
  return (
    <section
      id="profile-section-achievements"
      className="rounded-2xl border border-white/15 bg-black/35 p-3.5 sm:p-4 space-y-4 animate-fadeIn"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <ToyIconPlate tone="sand" size="sm">
          <Award className="w-3.5 h-3.5 text-[#381F0E]" strokeWidth={2.4} />
        </ToyIconPlate>
        <div className="min-w-0">
          <h3 className="text-sm sm:text-base font-bold text-white leading-tight">
            Levels &amp; Badges
          </h3>
          <div className="text-xs text-white/65 tabular-nums truncate">
            Level {levelInfo.level} {levelInfo.title} · {unlockedAchievementIds.length}/{ACHIEVEMENT_DEFINITIONS.length} badges unlocked
          </div>
        </div>
      </div>

      <div className="space-y-4">
      {/* Level Ladder */}
      <div className="rounded-2xl bg-[#FAF7F0] text-[#141413] border border-[#C59B27]/45 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-amber-900 font-bold">
              CLUB LEVEL PROGRESSION (8 TIERS)
            </div>
            <div className="text-sm font-bold text-[#141413]">
              Current Rank: Level {levelInfo.level} · {levelInfo.title}
            </div>
          </div>
          <span className="toy-plate toy-orange px-3 py-1 text-xs font-mono font-bold text-white">
            {xpScore.toLocaleString()} Total Pts
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {LEVEL_THRESHOLDS.map((lvl) => {
            const reached = xpScore >= lvl.minXp;
            const isCurrent = levelInfo.level === lvl.level;
            return (
              <div
                key={lvl.level}
                className={`rounded-xl border p-2.5 transition-all ${
                  isCurrent
                    ? 'bg-[#141413] text-white border-[#FF9C59] ring-2 ring-[#FF9C59]/40'
                    : reached
                    ? 'bg-white border-emerald-500/40 text-[#141413]'
                    : 'bg-black/5 border-black/10 text-zinc-500'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-mono font-bold uppercase">
                    Lvl {lvl.level}
                  </span>
                  {reached ? (
                    <Unlock className="w-3 h-3 text-emerald-500" />
                  ) : (
                    <Lock className="w-3 h-3 opacity-60" />
                  )}
                </div>
                <div className="text-xs font-bold truncate mt-0.5">{lvl.title}</div>
                <div className="text-[10px] font-mono opacity-75">{lvl.minXp} Pts</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Achievement Badges Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {ACHIEVEMENT_DEFINITIONS.map((ach) => {
          const unlocked = unlockedAchievementIds.includes(ach.id);
          return (
            <div
              key={ach.id}
              className={`rounded-2xl border p-3.5 flex items-start justify-between gap-3 transition-all ${
                unlocked
                  ? 'bg-gradient-to-br from-[#23150A] to-[#0B1D2C] border-[#D4AF37]/65 text-white shadow-md'
                  : 'bg-neutral-900/75 border-white/12 text-white/75'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <ToyIconPlate tone={unlocked ? ach.tone : 'black'} size="md">
                  {unlocked ? (
                    <Award className="w-4 h-4 text-white" strokeWidth={2.5} />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-white/50" strokeWidth={2.3} />
                  )}
                </ToyIconPlate>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs sm:text-sm font-bold text-white">
                      {ach.title}
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-white/10 text-[#F3E5AB]">
                      {ach.tierLabel} · +{ach.xpBonus} Pts
                    </span>
                  </div>
                  <p className="text-[11px] text-white/70 mt-1 leading-relaxed">
                    {ach.description}
                  </p>
                </div>
              </div>

              <span
                className={`toy-plate px-2.5 py-1 text-[10px] font-bold shrink-0 ${
                  unlocked ? 'toy-teal text-white' : 'toy-black text-white/55'
                }`}
              >
                {unlocked ? 'Unlocked' : 'Locked'}
              </span>
            </div>
          );
        })}
      </div>
      </div>
    </section>
  );
}
