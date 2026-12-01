import type { MusicBattle } from '../../types';
import type { Dispatch, SetStateAction } from 'react';

export interface BattlesSectionProps {
  musicBattles: MusicBattle[];
  onTriggerHaptic: (pattern?: number | number[] | undefined) => void;
  onVoteBattle: ((battleId: string, side: "A" | "B") => Promise<void>) | undefined;
  setVotingBattleId: Dispatch<SetStateAction<string | null>>;
  votedBattleIds: string[];
  votingBattleId: string | null;
}

export function BattlesSection({
  musicBattles,
  onTriggerHaptic,
  onVoteBattle,
  setVotingBattleId,
  votedBattleIds,
  votingBattleId,
}: BattlesSectionProps) {
  return (
    <div className="space-y-3.5">
      <div className="rounded-[24px] bg-white/92 border border-white p-4 shadow-xs flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3
            className="text-base font-bold text-slate-900"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            Head-to-Head Catalog Clash
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Vote on matchups · +75 Pts &amp; +150 Club Pts
          </p>
        </div>
        <span className="text-xs font-semibold text-[#007AFF] tabular-nums">
          {votedBattleIds.length} votes cast
        </span>
      </div>

      <div className="space-y-3">
        {musicBattles.map((battle) => {
          const totalVotes = Math.max(1, battle.votesA + battle.votesB);
          const pctA = Math.round((battle.votesA / totalVotes) * 100);
          const pctB = 100 - pctA;
          const alreadyVoted = votedBattleIds.includes(battle.battleId);
          return (
            <div
              key={battle.battleId}
              className="rounded-[24px] bg-white/92 border border-white p-4 shadow-xs space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-900">{battle.title}</h4>
                <span className="text-xs text-slate-500 tabular-nums">
                  {battle.votesA + battle.votesB} total votes
                </span>
              </div>

              {/* Vote Share Bar */}
              <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-slate-100">
                <div
                  className="h-full bg-gradient-to-r from-orange-500 to-rose-500 transition-all duration-300"
                  style={{ width: `${pctA}%` }}
                />
                <div
                  className="h-full bg-gradient-to-r from-cyan-500 to-[#007AFF] transition-all duration-300"
                  style={{ width: `${pctB}%` }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={alreadyVoted || votingBattleId === battle.battleId}
                  onClick={async () => {
                    if (!onVoteBattle || alreadyVoted) return;
                    setVotingBattleId(battle.battleId);
                    try {
                      await onVoteBattle(battle.battleId, 'A');
                      onTriggerHaptic([8, 18]);
                    } finally {
                      setVotingBattleId(null);
                    }
                  }}
                  className={`lg-pill !justify-between w-full px-4 py-3 min-h-[54px] text-left cursor-pointer disabled:opacity-80 gap-2 ${
                    alreadyVoted ? 'lg-silver' : 'lg-sunset'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[10px] opacity-75">Corner A</div>
                    <div className="text-xs font-bold truncate">{battle.trackATitle}</div>
                  </div>
                  <span className="text-xs font-bold tabular-nums shrink-0">
                    {pctA}% ({battle.votesA})
                  </span>
                </button>

                <button
                  type="button"
                  disabled={alreadyVoted || votingBattleId === battle.battleId}
                  onClick={async () => {
                    if (!onVoteBattle || alreadyVoted) return;
                    setVotingBattleId(battle.battleId);
                    try {
                      await onVoteBattle(battle.battleId, 'B');
                      onTriggerHaptic([8, 18]);
                    } finally {
                      setVotingBattleId(null);
                    }
                  }}
                  className={`lg-pill !justify-between w-full px-4 py-3 min-h-[54px] text-left cursor-pointer disabled:opacity-80 gap-2 ${
                    alreadyVoted ? 'lg-silver' : 'lg-cyan'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[10px] opacity-75">Corner B</div>
                    <div className="text-xs font-bold truncate">{battle.trackBTitle}</div>
                  </div>
                  <span className="text-xs font-bold tabular-nums shrink-0">
                    {pctB}% ({battle.votesB})
                  </span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
