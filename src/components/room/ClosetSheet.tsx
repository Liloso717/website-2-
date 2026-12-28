/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Check, ChevronLeft, ExternalLink, Lock, Maximize2, Plus, RotateCw, ShoppingBag, Undo2, X, Zap } from 'lucide-react';
import {
  CAREER_JOBS,
  LADDER,
  computeJobPayout,
  energyCap,
  formatFans,
  formatMoney,
  isFreshFit,
  levelFromXp,
  tierForLevel,
  tierIndex,
  type CareerJob,
  type CareerState,
} from '../../dressup/career/careerMode';
import type { JobFit } from '../../dressup/career/jobFits';
import { ItemArtwork } from '../../dressup/components/ItemArtwork';
import type { SavedCustomLook } from '../../dressup/data/lookbook';
import { MODEL_POSES } from '../../dressup/data/poses';
import type { ModelPoseId, WardrobeItem } from '../../dressup/types/wardrobe';
import { useRoomAbove } from './useRoomAbove';

type Rack = 'tops' | 'bottoms' | 'headwear' | 'poses' | 'looks';

interface ClosetSheetProps {
  /** The shop's pieces he can put on */
  clothes: WardrobeItem[];
  worn: string[];
  /** Something's on its way onto him */
  changing: boolean;
  /** What the judges make of it */
  fit: JobFit;
  career: CareerState;
  availableWs: number;
  /** The job he's dressing for, if one's been picked already */
  job: CareerJob | null;
  looks: SavedCustomLook[];
  pose: ModelPoseId;
  bagCount: number;
  /** A word on what's just happened */
  notice?: string | null;
  /** Out of sight, and as it was left, while something else covers the house */
  away?: boolean;
  onWear: (itemId: string) => void;
  onWearLook: (look: SavedCustomLook) => void;
  /** Left out when there's nothing to undo */
  onUndo?: () => void;
  onSaveLook: () => void;
  onPose: (pose: ModelPoseId) => void;
  onTurn: (dx: number) => void;
  /** True when it's his back that shows now */
  onTurnAround: () => boolean;
  /** 0 is all of him, 1 is his face and chest */
  onCloseUp: (close: number) => void;
  onRoom: (room: number | null) => void;
  /** The shutter */
  camera?: React.ReactNode;
  sizesFor: (itemId: string) => { size: string; label: string; available: boolean }[];
  onAddToBag: (itemId: string, size: string) => void;
  onOpenBag: () => void;
  onStartJob: (job: CareerJob) => void;
  onOpenCareer: () => void;
  /** The whole game: the runway judges, the other models and the lookbook */
  onFullGame?: () => void;
  onClose: () => void;
}

const HEAD = { fontFamily: "Syne, 'Plus Jakarta Sans', system-ui, sans-serif" };
const GRADES: Record<string, { say: string; color: string }> = {
  'S+': { say: 'W Club Icon', color: 'bg-[#F4D482] text-[#0C3A3D]' },
  S: { say: 'Runway ready', color: 'bg-[#F4D482] text-[#0C3A3D]' },
  A: { say: 'Certified heat', color: 'bg-[#34C786] text-[#06301C]' },
  B: { say: 'Clean look', color: 'bg-[#7DB4FF] text-[#061D3F]' },
  C: { say: 'Needs layers', color: 'bg-white/80 text-[#0C3A3D]' },
};
const RACKS: { id: Rack; label: string }[] = [
  { id: 'tops', label: 'Tops' },
  { id: 'bottoms', label: 'Bottoms' },
  { id: 'headwear', label: 'Hats' },
  { id: 'poses', label: 'Poses' },
  { id: 'looks', label: 'Looks' },
];
/** "All-Over Print Unisex Athletic Long Shorts" is a lot for a small card */
const shortName = (name: string) => {
  const short = name.replace(/\b(all[- ]over print|unisex|recycled|premium|w club biggs)\b\s*/gi, '').trim();
  return short ? short[0].toUpperCase() + short.slice(1) : name;
};
const ROW = 'flex gap-2 overflow-x-auto overscroll-x-contain no-scrollbar px-4 sm:flex-wrap sm:overflow-visible';
const CARD = 'relative shrink-0 h-[122px] rounded-xl cursor-pointer active:scale-[0.98] transition-transform';

/**
 * Getting dressed in the house: Biggs stands at the mirror behind this, and whatever's tapped goes straight onto him.
 * The clothes, the judges, the jobs and the pay are the dress-up game's own.
 */
export const ClosetSheet: React.FC<ClosetSheetProps> = ({
  clothes,
  worn,
  changing,
  fit,
  career,
  availableWs,
  job,
  looks,
  pose,
  bagCount,
  notice,
  away,
  onWear,
  onWearLook,
  onUndo,
  onSaveLook,
  onPose,
  onTurn,
  onTurnAround,
  onCloseUp,
  onRoom,
  camera,
  sizesFor,
  onAddToBag,
  onOpenBag,
  onStartJob,
  onOpenCareer,
  onFullGame,
  onClose,
}) => {
  const sheetRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const [rack, setRack] = useState<Rack>('tops');
  const [page, setPage] = useState<'clothes' | 'jobs' | 'buy'>('clothes');
  const [seeingBack, setSeeingBack] = useState(false);
  const [near, setNear] = useState(false);
  useRoomAbove(sheetRef, onRoom);
  useEffect(() => closeRef.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    rowRef.current?.scrollTo({ left: 0 });
  }, [rack, page]);

  const goNear = (next: boolean) => {
    setNear(next);
    onCloseUp(next ? 1 : 0);
  };

  // Drag him round, tap or pinch to come closer
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const travel = useRef(0);
  const spread = useRef(0);
  const apart = () => {
    const [a, b] = [...fingers.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };

  const wearing = useMemo(() => worn.flatMap((id) => clothes.find((item) => item.id === id) ?? []), [worn, clothes]);
  const { level } = levelFromXp(career.xp);
  const rung = tierIndex(tierForLevel(level).id);
  const jobs = CAREER_JOBS.filter((entry) => tierIndex(entry.tier) <= rung + 1);
  const payFor = (entry: CareerJob) => computeJobPayout(career, entry, fit.score, fit.merch, fit.key);
  const grade = GRADES[fit.grade] ?? GRADES.C;
  const fresh = isFreshFit(career, fit.key);
  const hasHat = wearing.some((item) => item.category === 'headwear');
  const tip = changing
    ? 'Putting it on…'
    : !fit.merch
      ? 'W Club merch pays 25% more'
      : !fresh
        ? 'New piece: +20% followers'
        : !hasHat
          ? 'Add a hat to score higher'
          : 'Fresh fit: +20% followers';
  const saved = looks.some((look) => look.itemIds.length === worn.length && worn.every((id) => look.itemIds.includes(id)));
  const wearableLooks = looks.filter((look) => look.itemIds.some((id) => clothes.some((item) => item.id === id)));
  const shown = clothes.filter((item) => item.category === rack);
  const noEnergy = job && career.energy < job.energy;

  return (
    <div className={`fixed inset-0 z-40 ${away ? 'hidden' : 'flex'} items-end sm:items-center sm:justify-end sm:p-4`}>
      <div
        aria-hidden="true"
        className="absolute inset-0 touch-none cursor-grab active:cursor-grabbing"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          if (fingers.current.size === 0) travel.current = 0;
          fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          spread.current = apart();
        }}
        onPointerMove={(e) => {
          const from = fingers.current.get(e.pointerId);
          if (!from) return;
          const dx = e.clientX - from.x;
          travel.current += Math.hypot(dx, e.clientY - from.y);
          fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (fingers.current.size === 1) {
            if (travel.current > 6) onTurn(dx);
            return;
          }
          const now = apart();
          if (Math.abs(now - spread.current) < 34) return;
          goNear(now > spread.current);
          spread.current = now;
        }}
        onPointerUp={(e) => {
          if (!fingers.current.delete(e.pointerId) || fingers.current.size > 0) return;
          if (travel.current <= 6) goNear(!near);
        }}
        onPointerCancel={(e) => fingers.current.delete(e.pointerId)}
        onWheel={(e) => goNear(e.deltaY < 0)}
      />

      <button
        type="button"
        onClick={onOpenCareer}
        aria-label={`Level ${level}, energy ${career.energy} of ${energyCap(career)}, ${formatMoney(career.money)}, ${availableWs.toLocaleString()} W's. Open quests`}
        className="absolute left-1/2 sm:left-[calc((100%-480px)/2)] -translate-x-1/2 top-[max(8px,env(safe-area-inset-top))] h-11 px-4 rounded-full bg-[#0C3A3D]/92 border border-white/20 text-white text-[13px] font-bold tabular-nums whitespace-nowrap flex items-center gap-3.5 cursor-pointer active:scale-95 transition-transform"
      >
        <span>Lv {level}</span>
        <span className="flex items-center gap-1">
          <Zap className="w-3.5 h-3.5 text-[#F4D482]" />
          {career.energy}/{energyCap(career)}
        </span>
        <span>{formatMoney(career.money, true)}</span>
        <span>{availableWs.toLocaleString()} W&apos;s</span>
      </button>

      {notice && (
        <p
          role="status"
          className="pointer-events-none absolute left-1/2 sm:left-[calc((100%-480px)/2)] -translate-x-1/2 top-[calc(max(8px,env(safe-area-inset-top))+52px)] w-max max-w-[88vw] px-4 py-2 rounded-full bg-white text-[#0C3A3D] text-[14px] leading-tight font-bold text-center shadow-[0_6px_18px_rgba(0,0,0,0.3)]"
        >
          {notice}
        </p>
      )}

      <section
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label="Biggs's closet"
        className="relative w-full sm:max-w-md sm:max-h-[92dvh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[#0C3A3D] text-white border-t-4 sm:border-4 border-[#D9AB4E] shadow-[0_-14px_40px_rgba(0,0,0,0.4)]"
      >
        <div className="absolute right-3 bottom-full mb-3 sm:bottom-auto sm:right-full sm:top-0 sm:mb-0 sm:mr-4 flex flex-col gap-2.5">
          <button
            type="button"
            aria-pressed={near}
            aria-label={near ? 'See all of him' : 'Look closer'}
            onClick={() => goNear(!near)}
            className="w-12 h-12 rounded-full bg-[#0C3A3D]/92 border border-white/25 text-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform aria-pressed:bg-[#F4D482] aria-pressed:text-[#0C3A3D]"
          >
            <Maximize2 className="w-5 h-5" />
          </button>
          <button
            type="button"
            aria-pressed={seeingBack}
            aria-label={seeingBack ? 'See the front' : 'See the back'}
            onClick={() => setSeeingBack(onTurnAround())}
            className="w-12 h-12 rounded-full bg-[#0C3A3D]/92 border border-white/25 text-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform aria-pressed:bg-[#F4D482] aria-pressed:text-[#0C3A3D]"
          >
            <RotateCw className="w-5 h-5" />
          </button>
          {camera}
        </div>

        <header className="shrink-0 flex items-center gap-3 pl-4 pr-2.5 pt-2.5">
          {page === 'clothes' ? (
            <span key={fit.grade} className={`career-pop w-12 h-12 rounded-xl shrink-0 flex items-center justify-center text-[22px] font-extrabold ${grade.color}`} style={HEAD}>
              {fit.grade}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setPage('clothes')}
              aria-label="Back to the clothes"
              className="w-12 h-12 rounded-xl bg-white/12 hover:bg-white/20 shrink-0 flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
          )}
          <div className="min-w-0 flex-1" aria-live="polite">
            <h2 className="text-[17px] leading-tight font-extrabold truncate" style={HEAD}>
              {page === 'jobs' ? 'Pick a job' : page === 'buy' ? 'Buy this fit' : job ? job.title : `${grade.say}, ${fit.score}`}
            </h2>
            <p className="mt-0.5 text-[13px] leading-snug font-semibold text-[#F4D482] truncate">
              {page === 'jobs'
                ? `In this fit, graded ${fit.grade}`
                : page === 'buy'
                  ? 'Tap a size to put it in your bag'
                  : job && !changing
                    ? `Pays ${formatMoney(payFor(job).pay)} in this fit`
                    : tip}
            </p>
          </div>
          {page === 'clothes' && onUndo && (
            <button
              type="button"
              onClick={onUndo}
              aria-label="Undo"
              className="w-11 h-11 rounded-full bg-white/12 hover:bg-white/20 flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform"
            >
              <Undo2 className="w-[18px] h-[18px]" />
            </button>
          )}
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Done getting dressed"
            className="w-11 h-11 rounded-full bg-white/12 hover:bg-white/20 flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform"
          >
            <X className="w-[18px] h-[18px]" />
          </button>
        </header>

        {page === 'clothes' && (
          <>
            <div role="tablist" aria-label="Closet" className="shrink-0 mt-1.5 flex gap-1 overflow-x-auto no-scrollbar px-4">
              {RACKS.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={rack === id}
                  onClick={() => setRack(id)}
                  className={`min-h-[44px] px-3 sm:px-2.5 rounded-lg text-[14px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                    rack === id ? 'text-[#F4D482] shadow-[inset_0_-3px_0_#F4D482]' : 'text-white/80 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
              {onFullGame && (
                <button
                  type="button"
                  onClick={onFullGame}
                  className="min-h-[44px] px-3 sm:px-2 rounded-lg text-[14px] font-bold whitespace-nowrap shrink-0 text-white/80 hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  Full game
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div ref={rowRef} className={`${ROW} shrink-0 sm:shrink sm:min-h-0 sm:max-h-[46dvh] sm:overflow-y-auto pt-2.5`}>
              {rack === 'poses'
                ? (
                  <div className="grid grid-rows-2 grid-flow-col auto-cols-max sm:grid-rows-none sm:grid-flow-row sm:grid-cols-2 gap-2 h-[122px] sm:h-auto sm:w-full">
                    {MODEL_POSES.map(({ id, name }) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={pose === id}
                        onClick={() => onPose(id)}
                        className={`min-h-[52px] px-4 rounded-xl text-[14px] font-bold whitespace-nowrap cursor-pointer active:scale-[0.98] transition-transform ${
                          pose === id ? 'bg-[#F4D482] text-[#0C3A3D]' : 'bg-white/12 hover:bg-white/20'
                        }`}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                )
                : rack === 'looks'
                  ? (
                    <>
                      {wearing.length > 0 && !saved && (
                        <button
                          type="button"
                          onClick={onSaveLook}
                          className={`${CARD} w-[104px] px-3 border-2 border-dashed border-white/45 hover:border-white text-[14px] font-bold flex flex-col items-start justify-between py-3`}
                        >
                          <Plus className="w-5 h-5" />
                          Save this look
                        </button>
                      )}
                      {wearableLooks.map((look) => {
                        const on = worn.length > 0 && look.itemIds.length === worn.length && worn.every((id) => look.itemIds.includes(id));
                        return (
                          <button
                            key={look.id}
                            type="button"
                            aria-pressed={on}
                            onClick={() => onWearLook(look)}
                            className={`${CARD} w-[124px] bg-white text-[#0C3A3D] p-1.5 flex flex-col ${on ? 'ring-[3px] ring-[#FF7A1A]' : ''}`}
                          >
                            <span className="flex-1 min-h-0 flex items-center justify-center -space-x-5">
                              {look.itemIds
                                .filter((id) => clothes.some((item) => item.id === id))
                                .slice(0, 3)
                                .map((id) => (
                                  <span key={id} className="block w-[52px] h-[64px]">
                                    <ItemArtwork itemId={id} className="w-full h-full" />
                                  </span>
                                ))}
                            </span>
                            <span className="w-full truncate text-[13px] font-bold text-left px-1 pb-0.5">{look.name}</span>
                          </button>
                        );
                      })}
                      {wearing.length === 0 && wearableLooks.length === 0 && (
                        <p className="h-[122px] flex items-center text-[15px] leading-relaxed text-white/85">Put something on him, then save it here to wear again.</p>
                      )}
                    </>
                  )
                  : shown.map((item) => {
                      const on = worn.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={on}
                          aria-label={`${item.name}, ${formatPrice(item.price)}`}
                          onClick={() => onWear(item.id)}
                          className={`${CARD} w-[96px] bg-white text-[#0C3A3D] p-1.5 flex flex-col ${on ? 'ring-[3px] ring-[#FF7A1A]' : ''}`}
                        >
                          <span className="block w-full h-[66px]">
                            <ItemArtwork itemId={item.id} className="w-full h-full" />
                          </span>
                          <span className="mt-1 w-full text-left px-0.5 text-[12px] leading-[1.15] font-bold line-clamp-2">{shortName(item.name)}</span>
                          {on && (
                            <span className="absolute top-1 right-1 w-6 h-6 rounded-full bg-[#FF7A1A] text-white flex items-center justify-center">
                              <Check className="w-4 h-4" />
                            </span>
                          )}
                        </button>
                      );
                    })}
              {clothes.length === 0 && rack !== 'poses' && rack !== 'looks' && (
                <p className="h-[122px] flex items-center text-[15px] leading-relaxed text-white/85">The shop&apos;s clothes aren&apos;t loading. Check your connection and open this again.</p>
              )}
            </div>

            <footer className="shrink-0 flex gap-2 px-4 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                disabled={Boolean(noEnergy)}
                onClick={() => (job ? onStartJob(job) : setPage('jobs'))}
                className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#F4D482] hover:bg-[#FFE3A0] disabled:bg-white/20 disabled:text-white/80 text-[#0C3A3D] text-[15px] font-extrabold whitespace-nowrap cursor-pointer disabled:cursor-not-allowed active:scale-[0.99] transition-transform"
              >
                {noEnergy ? `Needs ${job.energy} energy` : job ? 'Go on stage' : 'Do a job'}
              </button>
              <button
                type="button"
                onClick={onSaveLook}
                disabled={saved || wearing.length === 0}
                className="min-h-[48px] px-3.5 rounded-xl border-2 border-white/40 hover:bg-white/10 disabled:opacity-50 text-[15px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-default"
              >
                {saved && wearing.length > 0 ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                {saved && wearing.length > 0 ? 'Saved' : 'Save'}
              </button>
              <button
                type="button"
                onClick={() => setPage('buy')}
                disabled={wearing.length === 0}
                className="min-h-[48px] px-3.5 rounded-xl border-2 border-white/40 hover:bg-white/10 disabled:opacity-50 text-[15px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-default"
              >
                <ShoppingBag className="w-4 h-4" />
                Buy
              </button>
            </footer>
          </>
        )}

        {page === 'jobs' && (
          <div ref={rowRef} className={`${ROW} sm:overflow-y-auto pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]`}>
            {jobs.map((entry) => {
              const locked = tierIndex(entry.tier) > rung;
              const tired = !locked && career.energy < entry.energy;
              const { pay, fans } = payFor(entry);
              return (
                <button
                  key={entry.id}
                  type="button"
                  disabled={locked || tired}
                  onClick={() => onStartJob(entry)}
                  className={`${CARD} h-[136px] w-[158px] sm:w-[calc(50%-4px)] p-3 text-left flex flex-col disabled:cursor-not-allowed ${
                    locked || tired ? 'bg-white/8 text-white/75' : 'bg-white text-[#0C3A3D]'
                  }`}
                >
                  <span className="text-[15px] leading-tight font-extrabold line-clamp-2">{entry.title}</span>
                  <span className="mt-auto text-[17px] font-extrabold tabular-nums" style={HEAD}>
                    {formatMoney(pay)}
                  </span>
                  <span className="text-[13px] font-semibold tabular-nums">+{formatFans(fans)} followers</span>
                  <span className="mt-1 text-[13px] font-semibold flex items-center gap-1">
                    {locked ? <Lock className="w-3.5 h-3.5" /> : <Zap className="w-3.5 h-3.5" />}
                    {locked ? `Level ${LADDER[tierIndex(entry.tier)].minLevel}` : tired ? `Needs ${entry.energy} energy` : `${entry.energy} energy`}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {page === 'buy' && (
          <>
            <ul className="min-h-0 max-h-[34dvh] sm:max-h-[60dvh] overflow-y-auto overscroll-y-contain px-4 pt-2 divide-y divide-white/15">
              {wearing.map((item) => (
                <li key={item.id} className="py-2.5 flex gap-3">
                  <span className="block w-14 h-16 rounded-lg bg-white p-1 shrink-0">
                    <ItemArtwork itemId={item.id} className="w-full h-full" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] leading-tight font-bold">
                      {shortName(item.name)} <span className="font-semibold text-[#F4D482] tabular-nums">{formatPrice(item.price)}</span>
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {sizesFor(item.id).map(({ size, label, available }) => (
                        <button
                          key={size}
                          type="button"
                          disabled={!available}
                          aria-label={`Add ${item.name} in ${label} to your bag`}
                          onClick={() => onAddToBag(item.id, size)}
                          className="min-w-[44px] h-11 px-2.5 rounded-lg bg-white/12 hover:bg-white/25 active:bg-[#F4D482] active:text-[#0C3A3D] disabled:opacity-40 disabled:line-through text-[14px] font-bold cursor-pointer disabled:cursor-not-allowed"
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <footer className="shrink-0 px-4 pt-2.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={onOpenBag}
                disabled={bagCount === 0}
                className="w-full min-h-[48px] rounded-xl bg-[#F4D482] hover:bg-[#FFE3A0] disabled:bg-white/20 disabled:text-white/80 text-[#0C3A3D] text-[15px] font-extrabold cursor-pointer disabled:cursor-not-allowed"
              >
                {bagCount === 0 ? 'Your bag is empty' : `Go to your bag (${bagCount})`}
              </button>
            </footer>
          </>
        )}
      </section>
    </div>
  );
};

function formatPrice(price: number): string {
  return price % 1 ? `$${price.toFixed(2)}` : `$${price}`;
}
