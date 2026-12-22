/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Check, Coins, Crown, Lock, Sparkles, Star, Trophy, X, Zap } from 'lucide-react';
import { CareerTop100 } from '../../../components/CareerTop100';
import { getItemById } from '../../data/wardrobe';
import { ItemArtwork } from '../ItemArtwork';
import {
  CAREER_JOBS,
  CAREER_QUESTS,
  ENERGY_REFILL_COST_WS,
  FAME_DROPS,
  FRESH_FIT_FAN_BONUS,
  FRESH_FIT_MEMORY,
  GLOW_UPS,
  LADDER,
  computeJobPayout,
  countReadyDrops,
  dropStatus,
  energyCap,
  formatCountdown,
  formatFans,
  formatMoney,
  isFreshFit,
  levelFromXp,
  nextUpgrade,
  questStatus,
  tierForLevel,
  tierIndex,
  type CareerJob,
  type CareerState,
  type LadderTierId,
  type UpgradeId,
} from '../../career/careerMode';

export type CareerTab = 'jobs' | 'quests' | 'shop' | 'ladder' | 'top100';

interface CareerSheetProps {
  tab: CareerTab;
  onTab: (tab: CareerTab) => void;
  onClose: () => void;
  career: CareerState;
  availableWs: number;
  msToBolt: number;
  fitScore: number;
  fitGrade: string;
  wearingOfficialMerch: boolean;
  /** Identifies the fit being worn, for the fresh fit bonus */
  currentFitKey: string;
  /** Starts dragging the sheet (pull down to close) */
  onDragHandle: (e: React.PointerEvent) => void;
  /** Latest message (job paid, level up, quest claimed…) */
  notice: string | null;
  onDoJob: (job: CareerJob) => void;
  onRefill: () => void;
  onClaimQuest: (questId: string) => void;
  onBuyUpgrade: (id: UpgradeId) => void;
  onClaimDrop: (id: LadderTierId) => void;
  onWearDrop: (id: LadderTierId) => void;
  onOpenWardrobe: () => void;
  /** Has a WClub Social profile (needed to appear on the Top 100) */
  hasSocialProfile: boolean;
  onOpenSocialApp?: () => void;
}

const TIER_COLORS: Record<LadderTierId, string> = {
  E: 'bg-[#EFEFEF] text-[#444444]',
  D: 'bg-[#E6F1FB] text-[#0C447C]',
  C: 'bg-[#EEEDFE] text-[#3C3489]',
  B: 'bg-[#FBEAF0] text-[#72243E]',
  A: 'bg-[#FAEEDA] text-[#633806]',
};

function rewardText(r: { money?: number; xp?: number; ws?: number }): string {
  return [
    r.money ? `+${formatMoney(r.money)}` : '',
    r.xp ? `+${r.xp} XP` : '',
    r.ws ? `+${r.ws} W's` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Career bottom sheet: Jobs, Quests, the Glow Up shop and the E-list → A-list ladder. */
export const CareerSheet: React.FC<CareerSheetProps> = ({
  tab,
  onTab,
  onClose,
  career,
  availableWs,
  msToBolt,
  fitScore,
  fitGrade,
  wearingOfficialMerch,
  currentFitKey,
  onDragHandle,
  notice,
  onDoJob,
  onRefill,
  onClaimQuest,
  onBuyUpgrade,
  onClaimDrop,
  onWearDrop,
  onOpenWardrobe,
  hasSocialProfile,
  onOpenSocialApp,
}) => {
  const { level, intoLevel, needed } = levelFromXp(career.xp);
  const tier = tierForLevel(level);
  const myTierIdx = tierIndex(tier.id);
  const nextTier = LADDER[myTierIdx + 1] ?? null;
  const maxEnergy = energyCap(career);
  const full = career.energy >= maxEnergy;
  const freshFit = isFreshFit(career, currentFitKey);
  const readyQuests = CAREER_QUESTS.filter((q) => questStatus(q, career) === 'ready').length;

  // Show jobs up to one rung above you (locked) so there's something to aim for
  const visibleJobs = CAREER_JOBS.filter((j) => tierIndex(j.tier) <= myTierIdx + 1);

  const tabBtn = (id: CareerTab, label: string, badge?: number) => (
    <button
      key={id}
      type="button"
      role="tab"
      aria-selected={tab === id}
      onClick={() => onTab(id)}
      className={`relative flex-1 h-10 rounded-xl text-[12px] min-[400px]:text-[13px] whitespace-nowrap font-extrabold cursor-pointer transition-colors ${
        tab === id ? 'bg-[#0D2F8A] text-[#8CF7BE]' : 'bg-white text-[#0D2F8A] hover:bg-[#EEF3FF]'
      }`}
    >
      {label}
      {badge ? (
        <span className="absolute -top-1.5 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-[#E11D48] text-white text-[11px] font-black flex items-center justify-center">
          {badge}
        </span>
      ) : null}
    </button>
  );

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-label="Career: jobs, quests, Glow Up shop and fame ladder"
      className="h-full flex flex-col rounded-t-2xl bg-[#F4EEE0] border-t-2 border-x-2 border-[#0D2F8A] shadow-[0_-12px_32px_rgba(13,47,138,0.28)] overflow-hidden"
    >
      {/* Header */}
      <div className="shrink-0 px-3 pt-2 pb-2.5 border-b border-[#0D2F8A]/15 space-y-2">
        <div
          aria-hidden="true"
          onPointerDown={onDragHandle}
          className="touch-none cursor-grab active:cursor-grabbing -mt-2 -mb-2 py-2"
        >
          <div className="mx-auto h-1.5 w-10 rounded-full bg-[#0D2F8A]/25" />
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display font-extrabold text-base text-[#061D5C] leading-tight truncate">
              {tier.name}
            </h2>
            <p className="text-[12px] font-semibold text-[#3B4E86] leading-tight">
              Lv {level} · {formatFans(career.fans)} followers · {formatMoney(career.money)} · {availableWs.toLocaleString()} W&apos;s
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close career"
            className="shrink-0 inline-flex items-center gap-1 h-10 px-3 rounded-full bg-white border-2 border-[#061D5C] text-[13px] font-extrabold text-[#061D5C] cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Back to Fit</span>
          </button>
        </div>
        <div role="tablist" aria-label="Career sections" className="flex gap-1.5">
          {tabBtn('jobs', 'Jobs')}
          {tabBtn('quests', 'Quests', readyQuests)}
          {tabBtn('shop', 'Glow Up')}
          {tabBtn('ladder', 'Ladder', countReadyDrops(career))}
          {tabBtn('top100', 'Top 100')}
        </div>
        <p aria-live="polite" aria-atomic="true" className="min-h-[18px] text-[13px] font-bold text-[#1F7A4D]">
          {notice ?? ''}
        </p>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-3 space-y-2.5">
        {tab === 'jobs' && (
          <>
            {/* Energy + current fit */}
            <div className="rounded-xl bg-white border border-[#0D2F8A]/15 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-[14px] font-extrabold text-[#061D5C]">
                  <Zap className="w-4 h-4 text-[#185FA5]" />
                  Energy {career.energy}/{maxEnergy}
                </div>
                <span className="text-[12px] font-semibold text-[#3B4E86]">
                  {full ? 'Full' : `+1 in ${formatCountdown(msToBolt)}`}
                </span>
              </div>
              {!full && (
                <button
                  type="button"
                  onClick={onRefill}
                  disabled={availableWs < ENERGY_REFILL_COST_WS}
                  className="w-full h-10 rounded-lg border border-[#0D2F8A]/25 bg-[#F5F7FF] hover:bg-[#EEF3FF] disabled:opacity-50 text-[13px] font-bold text-[#0D2F8A] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Coins className="w-4 h-4" />
                  Refill energy · {ENERGY_REFILL_COST_WS} W&apos;s
                </button>
              )}
              <div className="pt-2 border-t border-[#0D2F8A]/10 text-[13px] text-[#1B1815] leading-snug">
                Your fit: <strong>{fitGrade}</strong> · {Math.round(fitScore)}/100 → pay ×
                {(0.6 + 0.8 * Math.max(0, Math.min(100, fitScore)) / 100).toFixed(2)}
                {wearingOfficialMerch ? (
                  <span className="text-[#1F7A4D] font-bold"> · W Club merch +25%</span>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenWardrobe}
                    className="block mt-1 text-[12px] font-bold text-[#0D2F8A] underline underline-offset-2 cursor-pointer"
                  >
                    Wear official W Club merch for +25% pay
                  </button>
                )}
                <div className={`mt-1 text-[12px] font-bold ${freshFit ? 'text-[#1F7A4D]' : 'text-[#5C5346]'}`}>
                  {freshFit
                    ? `Fresh fit: +${Math.round(FRESH_FIT_FAN_BONUS * 100)}% followers on your next job`
                    : currentFitKey
                    ? `Worn in your last ${FRESH_FIT_MEMORY} jobs. Switch it up for +${Math.round(FRESH_FIT_FAN_BONUS * 100)}% followers`
                    : `Put on a fit for +${Math.round(FRESH_FIT_FAN_BONUS * 100)}% followers`}
                </div>
              </div>
            </div>

            {visibleJobs.map((job) => {
              const locked = tierIndex(job.tier) > myTierIdx;
              const payout = computeJobPayout(career, job, fitScore, wearingOfficialMerch, currentFitKey);
              const noEnergy = career.energy < job.energy;
              return (
                <div
                  key={job.id}
                  className={`rounded-xl bg-white border border-[#0D2F8A]/15 p-3 ${locked ? 'opacity-60' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[14px] font-extrabold text-[#1B1815] leading-snug">
                        {locked && <Lock className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />}
                        {job.title}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1 text-[12px] font-bold">
                        <span className="px-2 py-0.5 rounded-full bg-[#EAF3DE] text-[#27500A]">+{formatMoney(payout.pay)}</span>
                        <span className="px-2 py-0.5 rounded-full bg-[#FCEBEB] text-[#791F1F]">+{payout.xp} XP</span>
                        <span className="px-2 py-0.5 rounded-full bg-[#FAEEDA] text-[#633806]">+{payout.ws} W&apos;s</span>
                        <span className="px-2 py-0.5 rounded-full bg-[#EEEDFE] text-[#3C3489]">+{formatFans(payout.fans)} followers</span>
                      </div>
                    </div>
                    <span className={`shrink-0 px-2 py-0.5 rounded-full text-[12px] font-black ${TIER_COLORS[job.tier]}`}>
                      {job.tier}-List
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDoJob(job)}
                    disabled={locked || noEnergy}
                    className="mt-2 w-full h-10 rounded-lg bg-[#0D2F8A] hover:bg-[#061D5C] disabled:bg-[#9AA6C8] text-white text-[13px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition-colors"
                  >
                    <Zap className="w-4 h-4 text-[#8CF7BE]" />
                    {locked
                      ? `Unlocks at ${job.tier}-List`
                      : noEnergy
                      ? `Needs ${job.energy} energy`
                      : `Play job · ${job.energy} energy`}
                  </button>
                </div>
              );
            })}
          </>
        )}

        {tab === 'quests' && (
          <>
            {(['daily', 'story'] as const).map((kind) => (
              <div key={kind} className="space-y-2">
                <h3 className="text-[13px] font-extrabold text-[#061D5C] uppercase tracking-wide">
                  {kind === 'daily' ? 'Daily quests · reset at midnight' : 'Story quests · with Mrbiggs717o'}
                </h3>
                {CAREER_QUESTS.filter((q) => q.kind === kind).map((q) => {
                  const status = questStatus(q, career);
                  const prog = Math.min(q.target, q.progress(career));
                  return (
                    <div key={q.id} className="rounded-xl bg-white border border-[#0D2F8A]/15 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[14px] font-extrabold text-[#1B1815]">{q.title}</div>
                          <div className="text-[12px] text-[#5C5346] leading-snug">{q.detail}</div>
                          <div className="text-[12px] font-bold text-[#0D2F8A] mt-1">{rewardText(q.reward)}</div>
                        </div>
                        {q.target > 1 && status === 'open' && (
                          <span className="shrink-0 text-[12px] font-bold text-[#3B4E86] tabular-nums">
                            {prog}/{q.target}
                          </span>
                        )}
                      </div>
                      {status === 'ready' ? (
                        <button
                          type="button"
                          onClick={() => onClaimQuest(q.id)}
                          className="mt-2 w-full h-10 rounded-lg bg-[#34C786] hover:bg-[#23B574] text-[#063B24] text-[13px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Trophy className="w-4 h-4" />
                          Claim reward
                        </button>
                      ) : status === 'claimed' ? (
                        <div className="mt-2 text-[12px] font-bold text-[#1F7A4D] inline-flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> Claimed
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ))}
          </>
        )}

        {tab === 'shop' && (
          <>
            <p className="text-[13px] text-[#1B1815] leading-snug">
              Mrbiggs717o: &ldquo;Money sitting still isn&apos;t doing anything. Put it into you.&rdquo;
            </p>
            {GLOW_UPS.map((line) => {
              const owned = career.upgrades[line.id];
              const current = line.levels[owned - 1];
              const next = nextUpgrade(career, line);
              const short = next ? next.price - career.money : 0;
              return (
                <div key={line.id} className="rounded-xl bg-white border border-[#0D2F8A]/15 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[14px] font-extrabold text-[#1B1815]">{line.title}</h3>
                    <span className="shrink-0 text-[12px] font-bold text-[#3B4E86] tabular-nums">
                      {owned}/{line.levels.length} owned
                    </span>
                  </div>
                  <p className="text-[12px] font-bold text-[#1F7A4D] leading-snug">
                    {current ? `You have: ${current.name} · ${line.bonusText(current.bonus)}` : 'Nothing yet'}
                  </p>
                  {next ? (
                    <>
                      <p className="mt-1 text-[13px] text-[#1B1815] leading-snug">
                        {current ? 'Upgrade to' : 'Get'} <strong>{next.name}</strong> · {line.bonusText(next.bonus)}
                      </p>
                      <button
                        type="button"
                        onClick={() => onBuyUpgrade(line.id)}
                        disabled={short > 0}
                        className="mt-2 w-full h-10 rounded-lg bg-[#34C786] hover:bg-[#23B574] disabled:bg-[#E4E1D6] disabled:text-[#5C5346] text-[#063B24] text-[13px] font-extrabold inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed transition-colors"
                      >
                        {short > 0
                          ? `${formatMoney(next.price)} · need ${formatMoney(short)} more`
                          : `Buy · ${formatMoney(next.price)}`}
                      </button>
                    </>
                  ) : (
                    <p className="mt-1 text-[12px] font-bold text-[#633806] inline-flex items-center gap-1">
                      <Crown className="w-3.5 h-3.5" /> Maxed out
                    </p>
                  )}
                </div>
              );
            })}
            <p className="text-[12px] text-[#5C5346]">
              Paid with career cash only. W&apos;s and real money aren&apos;t used here.
            </p>
          </>
        )}

        {tab === 'top100' && (
          <CareerTop100
            hasProfile={hasSocialProfile}
            onCreateProfile={onOpenSocialApp}
            compact
          />
        )}

        {tab === 'ladder' && (
          <>
            <p className="text-[13px] text-[#1B1815] leading-snug">{tier.mentorTip}</p>
            {[...LADDER].reverse().map((t) => {
              const idx = tierIndex(t.id);
              const isYou = t.id === tier.id;
              const locked = idx > myTierIdx;
              const jobs = CAREER_JOBS.filter((j) => j.tier === t.id).map((j) => j.title);
              const drop = FAME_DROPS[t.id];
              const dropState = dropStatus(t.id, career);
              return (
                <div key={t.id} className="flex gap-2.5 items-stretch">
                  <div className={`w-14 shrink-0 rounded-xl flex flex-col items-center justify-center font-black ${TIER_COLORS[t.id]}`}>
                    <span className="text-xl leading-none">{t.id}</span>
                    <span className="text-[11px] font-bold mt-0.5">Lv {t.minLevel}+</span>
                  </div>
                  <div
                    className={`flex-1 min-w-0 rounded-xl bg-white p-2.5 ${
                      isYou ? 'border-2 border-[#0D2F8A]' : 'border border-[#0D2F8A]/15'
                    } ${locked ? 'opacity-60' : ''}`}
                  >
                    <div className="text-[14px] font-extrabold text-[#1B1815] flex items-center gap-1.5 flex-wrap">
                      {locked ? <Lock className="w-3.5 h-3.5" /> : idx < myTierIdx ? <Check className="w-3.5 h-3.5 text-[#1F7A4D]" /> : <Star className="w-3.5 h-3.5 text-[#E8A317]" />}
                      {t.name}
                      {isYou && (
                        <span className="px-2 py-0.5 rounded-full bg-[#0D2F8A] text-[#8CF7BE] text-[11px] font-black">You · Lv {level}</span>
                      )}
                    </div>
                    <div className="text-[12px] text-[#5C5346] leading-snug mt-0.5">
                      {t.blurb} · Jobs: {jobs.join(', ')} · Energy bar {t.maxEnergy}
                    </div>
                    {isYou && nextTier && (
                      <div className="mt-1.5 text-[12px] font-bold text-[#0D2F8A]">
                        {nextTier.minLevel - level} {nextTier.minLevel - level === 1 ? 'level' : 'levels'} to {nextTier.id}-List
                      </div>
                    )}
                    {isYou && !nextTier && (
                      <div className="mt-1.5 text-[12px] font-bold text-[#633806] inline-flex items-center gap-1">
                        <Crown className="w-3.5 h-3.5" /> Top of the ladder
                      </div>
                    )}
                    <div className="mt-2 pt-2 border-t border-[#0D2F8A]/10">
                      <div className="text-[12px] font-extrabold text-[#1B1815]">Free drop: {drop.name}</div>
                      <ul className={`mt-1.5 grid gap-1.5 ${drop.itemIds.length === 4 ? 'grid-cols-2' : 'grid-cols-3'}`}>
                        {drop.itemIds.map((itemId) => (
                          <li key={itemId} className="min-w-0 rounded-lg bg-[#F5F7FF] p-1.5 text-center">
                            <div className="h-12 flex items-center justify-center">
                              <ItemArtwork itemId={itemId} className="max-w-full max-h-full object-contain" />
                            </div>
                            <div className="mt-1 text-[11px] font-bold text-[#1B1815] leading-tight">
                              {getItemById(itemId)?.name}
                            </div>
                          </li>
                        ))}
                      </ul>
                      {dropState === 'locked' ? (
                        <div className="mt-1.5 text-[12px] font-bold text-[#5C5346]">
                          Unlocks at Level {t.minLevel}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => (dropState === 'ready' ? onClaimDrop(t.id) : onWearDrop(t.id))}
                          className={`mt-2 w-full h-10 rounded-lg text-[13px] font-extrabold cursor-pointer transition-colors ${
                            dropState === 'ready'
                              ? 'bg-[#34C786] hover:bg-[#23B574] text-[#063B24]'
                              : 'bg-white border border-[#0D2F8A]/25 hover:bg-[#EEF3FF] text-[#0D2F8A]'
                          }`}
                        >
                          {dropState === 'ready' ? 'Claim free drop' : 'Wear it'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            <p className="text-[12px] text-[#5C5346] inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> Better-graded fits pay more and level you faster.
            </p>
          </>
        )}
      </div>
    </section>
  );
};
