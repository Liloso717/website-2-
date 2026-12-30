/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Brain,
  Building2,
  ChevronRight,
  Gift,
  ListOrdered,
  Shirt,
  Swords,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { ListenerProfile, ModalType } from '../types';
import { CLUB_QUESTS, LISTENER_TASKS } from '../services/community';
import { lazyWithRetry } from '../utils/lazyWithRetry';

const SquadBattleGame = lazyWithRetry(() =>
  import('./room/SquadBattleGame').then((m) => ({ default: m.SquadBattleGame }))
);

// Same player as the man cave TV. Lazy and only mounted on tap, so the game
// never loads or runs in the background from the Games hub.
const IronMeridianTv = lazyWithRetry(() =>
  import('./room/IronMeridianTv').then((m) => ({ default: m.IronMeridianTv }))
);
const IRON_MERIDIAN_URL = 'https://liloso717.github.io/Liloso717-diff/';

export type GamesStudioSection = 'tasks' | 'race' | 'trivia' | 'top10';

interface GamesHubStudioProps {
  profile: ListenerProfile | null;
  clubPoints: number;
  xpScore: number;
  quizPoints: number;
  completedTaskCount: number;
  completedQuestCount: number;
  recentTop10Count: number;
  onOpenGame: (section: GamesStudioSection) => void;
  onNavigateModal: (modal: Exclude<ModalType, null>) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
}

export function GamesHubStudio({
  clubPoints,
  completedTaskCount,
  completedQuestCount,
  recentTop10Count,
  onOpenGame,
  onNavigateModal,
  onTriggerHaptic,
}: GamesHubStudioProps) {
  const [starStruckOpen, setStarStruckOpen] = useState(false);
  const [ironMeridianOpen, setIronMeridianOpen] = useState(false);
  const tasksFill = Math.min(
    100,
    Math.round((completedTaskCount / Math.max(1, LISTENER_TASKS.length)) * 100)
  );
  const questsFill = Math.min(
    100,
    Math.round((completedQuestCount / Math.max(1, CLUB_QUESTS.length)) * 100)
  );

  return (
    <div className="space-y-4 animate-fadeIn text-[#0F172A]">
      {/* COMPACT 3D COBALT HEADER */}
      <div
        className="relative rounded-[26px] overflow-hidden text-white p-4 sm:p-5"
        style={{
          background:
            'linear-gradient(155deg, #4B9BF5 0%, #2C72D8 36%, #1C55B5 74%, #133E8C 100%)',
          boxShadow:
            '0 18px 40px -10px rgba(23, 70, 158, 0.34), inset 0 2px 3px rgba(255, 255, 255, 0.42)',
        }}
      >
        <div className="relative z-10">
          <h2
            className="text-xl sm:text-2xl font-extrabold tracking-tight text-white leading-tight"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            Games &amp; Quests
          </h2>
          <p className="text-xs text-white/80 font-medium mt-0.5">
            Pick a mode to play and build your score in User Profile
          </p>
        </div>
      </div>

      {/* CLEAN GAME MODE CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Dress-Up Game (Full-Width Featured Card) */}
        <button
          type="button"
          onClick={() => {
            onTriggerHaptic(8);
            onNavigateModal('shop');
          }}
          className="group sm:col-span-2 rounded-[22px] bg-white hover:bg-slate-50/70 border border-slate-200/80 p-4 text-left shadow-[0_8px_24px_rgba(15,23,42,0.05)] cursor-pointer transition-all hover:-translate-y-0.5 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm"
              style={{ background: 'linear-gradient(145deg, #F59E0B 0%, #EA580C 100%)' }}
            >
              <Shirt className="w-5 h-5" strokeWidth={2.4} />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                Dress-Up Game
              </h3>
              <p className="text-xs text-slate-500 truncate">
                Style outfits in Fitcheck Studio, save looks &amp; post to WClub Social
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="hidden min-[400px]:inline text-[13px] font-bold text-orange-600">
              Play Now
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-orange-600 transition-colors shrink-0" />
          </div>
        </button>

        {/* Biggs Interactive 3D House */}
        <button
          type="button"
          onClick={() => {
            onTriggerHaptic(8);
            onNavigateModal('room');
          }}
          className="group sm:col-span-2 rounded-[22px] bg-white hover:bg-slate-50/70 border border-slate-200/80 p-4 text-left shadow-[0_8px_24px_rgba(15,23,42,0.05)] cursor-pointer transition-all hover:-translate-y-0.5 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm"
              style={{ background: 'linear-gradient(145deg, #0D9488 0%, #0F766E 100%)' }}
            >
              <Building2 className="w-5 h-5" strokeWidth={2.4} />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                Biggs 3D House
              </h3>
              <p className="text-xs text-slate-500 truncate">
                Explore the 2-story glass villa, showroom &amp; loft with Biggs walking upstairs &amp; downstairs
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="hidden min-[400px]:inline text-[13px] font-bold text-teal-700">
              Enter 3D
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-teal-700 transition-colors shrink-0" />
          </div>
        </button>

        {/* Star Struck: the same game Biggs plays in the 3D House */}
        <button
          type="button"
          onClick={() => {
            onTriggerHaptic(8);
            setStarStruckOpen(true);
          }}
          className="group sm:col-span-2 rounded-[22px] bg-white hover:bg-slate-50/70 border border-slate-200/80 p-4 text-left shadow-[0_8px_24px_rgba(15,23,42,0.05)] cursor-pointer transition-all hover:-translate-y-0.5 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm"
              style={{ background: 'linear-gradient(135deg, #FF7A1A 0%, #FF7A1A 38%, #8B3DFF 62%, #8B3DFF 100%)' }}
            >
              <Swords className="w-5 h-5" strokeWidth={2.4} />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                Star Struck
              </h3>
              <p className="text-xs text-slate-500 truncate">
                Orange against Purple in Biggs’s backyard
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="hidden min-[400px]:inline text-[13px] font-bold text-violet-700">
              Play Now
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-violet-700 transition-colors shrink-0" />
          </div>
        </button>

        {/* Iron Meridian: tap to play, starts muted, nothing loads until then */}
        <button
          type="button"
          onClick={() => {
            onTriggerHaptic(8);
            setIronMeridianOpen(true);
          }}
          className="group sm:col-span-2 rounded-[22px] bg-white hover:bg-slate-50/70 border border-slate-200/80 p-4 text-left shadow-[0_8px_24px_rgba(15,23,42,0.05)] cursor-pointer transition-all hover:-translate-y-0.5 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm"
              style={{ background: 'linear-gradient(145deg, #334155 0%, #0F172A 100%)' }}
            >
              <Swords className="w-5 h-5" strokeWidth={2.4} />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                Iron Meridian
              </h3>
              <p className="text-xs text-slate-500 truncate">
                Tap to play · starts muted, turn sound on inside
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="hidden min-[400px]:inline text-[13px] font-bold text-slate-700">
              Play Now
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 transition-colors shrink-0" />
          </div>
        </button>

        {/* Tasks */}
        <button
          type="button"
          onClick={() => onOpenGame('tasks')}
          className="group rounded-[22px] bg-white hover:bg-slate-50/70 border border-slate-200/80 p-4 text-left shadow-[0_8px_24px_rgba(15,23,42,0.05)] cursor-pointer transition-all hover:-translate-y-0.5 flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm"
                style={{ background: 'linear-gradient(145deg, #34D399 0%, #059669 100%)' }}
              >
                <Zap className="w-5 h-5" strokeWidth={2.4} />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                  Tasks &amp; W&apos;s
                </h3>
                <p className="text-xs text-slate-500 truncate">Quick wins &amp; milestones</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 transition-colors shrink-0" />
          </div>

          <div className="space-y-1.5">
            <div className="text-[13px] font-bold text-slate-600 tabular-nums">
              {completedTaskCount} / {LISTENER_TASKS.length} done
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#34D399] to-[#059669]"
                style={{ width: `${Math.max(6, tasksFill)}%` }}
              />
            </div>
          </div>
        </button>

        {/* Quests */}
        <button
          type="button"
          onClick={() => onOpenGame('race')}
          className="group rounded-[22px] bg-white hover:bg-slate-50/70 border border-slate-200/80 p-4 text-left shadow-[0_8px_24px_rgba(15,23,42,0.05)] cursor-pointer transition-all hover:-translate-y-0.5 flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm"
                style={{ background: 'linear-gradient(145deg, #56B2FF 0%, #2563EB 100%)' }}
              >
                <TrendingUp className="w-5 h-5" strokeWidth={2.4} />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                  Quests
                </h3>
                <p className="text-xs text-slate-500 truncate">Claim points &amp; checkpoints</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 transition-colors shrink-0" />
          </div>

          <div className="space-y-1.5">
            <div className="text-[13px] font-bold text-slate-600 tabular-nums">
              {completedQuestCount} / {CLUB_QUESTS.length} claimed
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#56B2FF] to-[#2563EB]"
                style={{ width: `${Math.max(6, questsFill)}%` }}
              />
            </div>
          </div>
        </button>

        {/* Trivia */}
        <button
          type="button"
          onClick={() => onOpenGame('trivia')}
          className="group rounded-[22px] bg-white hover:bg-slate-50/70 border border-slate-200/80 p-4 text-left shadow-[0_8px_24px_rgba(15,23,42,0.05)] cursor-pointer transition-all hover:-translate-y-0.5 flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm"
                style={{ background: 'linear-gradient(145deg, #A78BFA 0%, #6D28D9 100%)' }}
              >
                <Brain className="w-5 h-5" strokeWidth={2.4} />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                  Trivia
                </h3>
                <p className="text-xs text-slate-500 truncate">Quiz, song clues &amp; cards</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-violet-600 transition-colors shrink-0" />
          </div>

          <div className="text-[13px] font-bold text-violet-600">
            Play quiz, clues &amp; flashcards
          </div>
        </button>

        {/* Top 10 */}
        <button
          type="button"
          onClick={() => onOpenGame('top10')}
          className="group rounded-[22px] bg-white hover:bg-slate-50/70 border border-slate-200/80 p-4 text-left shadow-[0_8px_24px_rgba(15,23,42,0.05)] cursor-pointer transition-all hover:-translate-y-0.5 flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm"
                style={{ background: 'linear-gradient(145deg, #FF758F 0%, #F43F5E 100%)' }}
              >
                <ListOrdered className="w-5 h-5" strokeWidth={2.4} />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                  Top 10
                </h3>
                <p className="text-xs text-slate-500 truncate">Rank songs &amp; vote charts</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-rose-600 transition-colors shrink-0" />
          </div>

          <div className="text-[13px] font-bold text-rose-600 tabular-nums">
            {recentTop10Count} charts live
          </div>
        </button>

        {/* Loyalty Rewards Program (Full-Width Card) */}
        <button
          type="button"
          onClick={() => {
            onTriggerHaptic(8);
            onNavigateModal('rewards');
          }}
          className="group sm:col-span-2 rounded-[22px] bg-[#0F172A] hover:bg-slate-800 border border-slate-800 p-4 text-left cursor-pointer transition-colors flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-11 h-11 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" strokeWidth={2.4} />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-white truncate">
                Loyalty Rewards Program
              </h3>
              <p className="text-xs text-slate-300 truncate">
                Redeem Club Points for Virtual W&apos;s, 24h Ad-Free Passes &amp; IRL Merch Vouchers
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-extrabold text-amber-300 tabular-nums whitespace-nowrap">
              {clubPoints.toLocaleString()} pts
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-amber-300 transition-colors shrink-0" />
          </div>
        </button>
      </div>

      {/* Iron Meridian fills the screen too; closing unmounts it fully */}
      {ironMeridianOpen &&
        createPortal(
          <div className="fixed inset-0 z-[200]" onClick={(e) => e.stopPropagation()}>
            <Suspense fallback={<div className="w-full h-full bg-black" />}>
              <IronMeridianTv
                url={IRON_MERIDIAN_URL}
                onClose={() => {
                  onTriggerHaptic(6);
                  setIronMeridianOpen(false);
                }}
              />
            </Suspense>
          </div>,
          document.body
        )}

      {/* Fills the screen, over the club window and the music bar */}
      {starStruckOpen &&
        createPortal(
          <div className="fixed inset-0 z-[200]" onClick={(e) => e.stopPropagation()}>
            <Suspense fallback={<div className="w-full h-full bg-[#2A1B4A]" />}>
              <SquadBattleGame
                onTriggerHaptic={onTriggerHaptic}
                onClose={() => {
                  onTriggerHaptic(6);
                  setStarStruckOpen(false);
                }}
              />
            </Suspense>
          </div>,
          document.body
        )}
    </div>
  );
}
