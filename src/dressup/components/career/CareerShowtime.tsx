/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X, Zap } from 'lucide-react';
import { useRoomAbove } from '../../../components/room/useRoomAbove';
import {
  POSE_HIT_BONUS,
  POSE_ROUNDS,
  formatFans,
  formatMoney,
  levelFromXp,
  type CareerJob,
  type JobResult,
} from '../../career/careerMode';

interface CareerShowtimeProps {
  job: CareerJob;
  /** The player's avatar in the fit they're wearing. Left out when Biggs himself is on stage behind this */
  figure?: React.ReactNode;
  /** Each pose as it's struck */
  onStrike?: (hit: boolean) => void;
  /** Pixels of a phone's screen left above the controls, for whoever's on stage behind this */
  onRoom?: (room: number | null) => void;
  /** Pays the job. Null when it can't be done (for example, energy ran out). */
  onFinish: (poseHits: number) => JobResult | null;
  onTapFeedback: (hit: boolean) => void;
  onAgain: () => void;
  onClose: () => void;
}

/** One sweep of the marker, and how wide the target is, for each round. */
const ROUNDS = [
  { sweepMs: 1500, width: 30 },
  { sweepMs: 1250, width: 25 },
  { sweepMs: 1050, width: 21 },
];
const CONFETTI = ['#FFD23F', '#34C786', '#5EA2FF', '#FF6B57', '#FF94B4'];
const PCT = Math.round(POSE_HIT_BONUS * 100);

const randomTarget = (round: number) => {
  const { width } = ROUNDS[round];
  return 12 + Math.random() * (76 - width);
};

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** Counts up to the value once when it appears. */
const CountUp: React.FC<{ value: number; format: (n: number) => string }> = ({ value, format }) => {
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? value : 0));
  useEffect(() => {
    if (prefersReducedMotion()) {
      setShown(value);
      return;
    }
    const start = performance.now();
    let id = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - start) / 700);
      setShown(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1) id = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(id);
  }, [value]);
  return <>{format(shown)}</>;
};

/**
 * Plays a career job: the avatar takes the stage and the player hits three poses
 * by tapping when the marker crosses the green. Misses cost nothing; hits add a
 * bonus. Energy is only spent when the job finishes.
 */
export const CareerShowtime: React.FC<CareerShowtimeProps> = ({
  job,
  figure,
  onStrike,
  onRoom,
  onFinish,
  onTapFeedback,
  onAgain,
  onClose,
}) => {
  const [calm] = useState(prefersReducedMotion);
  const [round, setRound] = useState(0);
  const [marks, setMarks] = useState<boolean[]>([]);
  const [target, setTarget] = useState(() => randomTarget(0));
  const [result, setResult] = useState<JobResult | null>(null);
  const markerRef = useRef<HTMLDivElement>(null);
  const posRef = useRef(0);
  /** True between a tap and the next round, so a double tap counts once */
  const lockedRef = useRef(false);
  const finishedRef = useRef(false);
  const timerRef = useRef(0);
  const mainButtonRef = useRef<HTMLButtonElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  useRoomAbove(controlsRef, onRoom);

  const hits = marks.filter(Boolean).length;
  const lastMark = marks.length > 0 ? marks[marks.length - 1] : null;
  const waiting = marks.length > round;

  useEffect(() => () => window.clearTimeout(timerRef.current), []);
  useEffect(() => {
    mainButtonRef.current?.focus({ preventScroll: true });
  }, [result]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  // Slide the marker back and forth without re-rendering
  useEffect(() => {
    if (result || calm || waiting) return;
    const start = performance.now();
    let id = requestAnimationFrame(function step(now) {
      const t = ((now - start) / ROUNDS[round].sweepMs) % 2;
      posRef.current = (t < 1 ? t : 2 - t) * 100;
      if (markerRef.current) markerRef.current.style.left = `${posRef.current}%`;
      id = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(id);
  }, [round, result, calm, waiting]);

  const finish = useCallback(
    (poseHits: number) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      window.clearTimeout(timerRef.current);
      const res = onFinish(poseHits);
      if (res) setResult(res);
      else onClose();
    },
    [onFinish, onClose]
  );

  const strike = () => {
    if (lockedRef.current || finishedRef.current) return;
    if (calm) {
      onStrike?.(true);
      finish(POSE_ROUNDS);
      return;
    }
    lockedRef.current = true;
    const hit = posRef.current >= target && posRef.current <= target + ROUNDS[round].width;
    const next = [...marks, hit];
    setMarks(next);
    onTapFeedback(hit);
    onStrike?.(hit);
    timerRef.current = window.setTimeout(() => {
      if (next.length >= POSE_ROUNDS) {
        finish(next.filter(Boolean).length);
        return;
      }
      setTarget(randomTarget(next.length));
      setRound(next.length);
      lockedRef.current = false;
    }, 650);
  };

  const level = result ? levelFromXp(result.state.xp) : null;
  const celebrate = Boolean(result && (result.newTier || result.leveledUp || hits === POSE_ROUNDS));
  const headline = !result
    ? ''
    : result.newTier
    ? `You made the ${result.newTier.id}-List!`
    : result.leveledUp
    ? `Level ${level?.level}!`
    : hits === POSE_ROUNDS || calm
    ? 'You ate that!'
    : hits > 0
    ? 'Nice work!'
    : 'Job done!';

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-label={result ? `${job.title} results` : `${job.title}: hit the pose`}
      className={`career-fade-in absolute inset-0 z-[74] flex flex-col overflow-hidden text-white ${figure ? 'bg-[#1C1033]' : ''}`}
    >
      {figure ? (
        <div aria-hidden="true" className="career-stage-lights absolute inset-0 pointer-events-none" />
      ) : (
        lastMark && <div key={marks.length} aria-hidden="true" className="studio-flash absolute inset-0 bg-white pointer-events-none" />
      )}

      <div className={`relative shrink-0 flex items-start justify-between gap-2 p-3 ${figure ? '' : 'sm:absolute sm:inset-x-0 sm:top-0'}`}>
        {/* On the real stage it sits over a sponsor's screen, so it needs a backing of its own */}
        <div className={`min-w-0 ${figure ? '' : 'rounded-2xl bg-[#0C3A3D]/92 border border-white/20 px-3.5 py-1.5'}`}>
          <p className="text-[13px] font-bold text-[#FFD23F]">{job.tier}-List job</p>
          <h2 className="font-display font-extrabold text-xl leading-tight">{job.title}</h2>
        </div>
        {(figure || !result) && (
          <button
            type="button"
            onClick={onClose}
            aria-label={result ? 'Close results' : 'Leave job without using energy'}
            className={`shrink-0 w-11 h-11 rounded-full flex items-center justify-center cursor-pointer ${
              figure ? 'bg-white/15 hover:bg-white/25' : 'bg-[#0C3A3D]/92 hover:bg-[#0C3A3D] border border-white/25'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Stage */}
      <div className={`relative flex-1 min-h-0 flex items-end justify-center ${figure ? '' : 'sm:pr-[480px]'}`}>
        {figure && (
          <>
            <div aria-hidden="true" className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[72%] h-7 rounded-[50%] bg-[#FF94B4]/35" />
            <div
              key={marks.length}
              className={`relative h-full w-full pb-2 ${
                lastMark === null ? '' : lastMark ? 'career-pose-hit' : 'career-pose-miss'
              }`}
            >
              {figure}
            </div>
          </>
        )}
        {!result && waiting && (
          <p
            key={`call-${marks.length}`}
            className={`career-callout absolute bottom-[14%] font-display font-extrabold text-4xl ${
              figure ? '' : 'drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)]'
            } ${
              lastMark ? 'text-[#FFD23F]' : 'text-white'
            }`}
          >
            {lastMark ? 'Fire!' : 'So close'}
          </p>
        )}
        {celebrate && (
          <div aria-hidden="true" className="career-confetti absolute inset-0 overflow-hidden pointer-events-none">
            {Array.from({ length: 26 }, (_, i) => (
              <span
                key={i}
                style={{
                  left: `${(i * 37) % 100}%`,
                  background: CONFETTI[i % CONFETTI.length],
                  animationDelay: `${(i % 9) * 70}ms`,
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Controls */}
      <div
        ref={controlsRef}
        className={`relative shrink-0 rounded-t-3xl bg-[#FAF3E1] text-[#1B1815] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] ${
          figure ? '' : 'sm:self-end sm:w-[448px] sm:max-h-[calc(100%-2rem)] sm:overflow-y-auto sm:mr-4 sm:mb-4 sm:rounded-3xl'
        }`}
      >
        <p className="sr-only" aria-live="polite">
          {result
            ? `${headline} Earned ${formatMoney(result.payout.pay)}, ${result.payout.fans} followers, ${result.payout.xp} XP and ${result.payout.ws} W's.`
            : lastMark === null
            ? ''
            : lastMark
            ? 'Pose hit'
            : 'Pose missed'}
        </p>
        {!result ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[15px] font-extrabold">
                {calm ? 'Your fit is ready' : 'Tap when the line hits green'}
              </p>
              <div className="flex gap-1.5" aria-hidden="true">
                {ROUNDS.map((_, i) => (
                  <span
                    key={i}
                    className={`w-3.5 h-3.5 rounded-full border-2 border-[#1B1815] ${
                      marks[i] === undefined ? 'bg-white' : marks[i] ? 'bg-[#34C786]' : 'bg-[#C9BFA8]'
                    }`}
                  />
                ))}
              </div>
            </div>
            {!calm && (
              <div className="relative mt-3 h-9 rounded-xl border-2 border-[#1B1815] bg-white overflow-hidden">
                <div
                  className="absolute inset-y-0 bg-[#34C786]"
                  style={{ left: `${target}%`, width: `${ROUNDS[round].width}%` }}
                />
                <div ref={markerRef} className="absolute inset-y-0 left-0 w-1.5 -ml-[3px] bg-[#1B1815]" />
              </div>
            )}
            <button
              ref={mainButtonRef}
              type="button"
              // Judge the tap when the finger lands, not when it lifts
              onPointerDown={strike}
              onClick={(e) => {
                if (e.detail === 0) strike();
              }}
              className="touch-manipulation mt-3 w-full h-14 rounded-2xl bg-[#FFD23F] border-2 border-[#1B1815] shadow-[0_4px_0_#1B1815] active:translate-y-[3px] active:shadow-[0_1px_0_#1B1815] font-display font-extrabold text-xl cursor-pointer"
            >
              Strike a pose
            </button>
            <div className="mt-3 flex items-center justify-between gap-2 text-[13px] font-bold text-[#5C5346]">
              <span>{calm ? `Full +${PCT * POSE_ROUNDS}% bonus` : `Each hit: +${PCT}% cash and followers`}</span>
              {!calm && (
                <button
                  type="button"
                  onClick={() => finish(hits)}
                  className="min-h-[36px] px-2 underline underline-offset-2 text-[#1B1815] cursor-pointer"
                >
                  Skip
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <h3 className="career-pop font-display font-extrabold text-2xl leading-tight">{headline}</h3>
            <p className="text-[13px] font-bold text-[#1F7A4D]">
              {[
                hits > 0 || calm ? `Pose bonus +${(calm ? POSE_ROUNDS : hits) * PCT}%` : '',
                result.payout.freshFit ? 'Fresh fit' : '',
                result.payout.merchBonus ? 'W Club merch' : '',
                result.newTier ? 'Free outfit waiting in Ladder' : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            <dl className="mt-3 grid grid-cols-2 gap-2">
              {(
                [
                  ['Cash', result.payout.pay, formatMoney, 'bg-[#D9F5E6]'],
                  ['Followers', result.payout.fans, (n: number) => `+${formatFans(n)}`, 'bg-[#DCEAFF]'],
                  ['XP', result.payout.xp, (n: number) => `+${n}`, 'bg-[#FFE1EA]'],
                  ["W's", result.payout.ws, (n: number) => `+${n}`, 'bg-[#FFF0B8]'],
                ] as const
              ).map(([label, value, format, bg], i) => (
                <div
                  key={label}
                  className={`career-pop rounded-xl px-3 py-2 ${bg}`}
                  style={{ animationDelay: `${80 + i * 90}ms` }}
                >
                  <dt className="text-[13px] font-bold text-[#5C5346]">{label}</dt>
                  <dd className="font-display font-extrabold text-xl tabular-nums leading-tight">
                    <CountUp value={value} format={format} />
                  </dd>
                </div>
              ))}
            </dl>
            {level && (
              <div className="mt-3">
                <div className="flex justify-between text-[13px] font-bold">
                  <span>Level {level.level}</span>
                  <span className="tabular-nums text-[#5C5346]">
                    {level.intoLevel}/{level.needed} XP
                  </span>
                </div>
                <div className="mt-1 h-2.5 rounded-full bg-[#E4D9BF] overflow-hidden">
                  <div
                    className="career-bar-fill h-full rounded-full bg-[#34C786]"
                    style={{ width: `${Math.round((level.intoLevel / level.needed) * 100)}%` }}
                  />
                </div>
              </div>
            )}
            <div className="mt-4 flex gap-2">
              <button
                ref={mainButtonRef}
                type="button"
                onClick={onClose}
                className="flex-1 h-12 rounded-2xl bg-[#34C786] border-2 border-[#1B1815] shadow-[0_3px_0_#1B1815] active:translate-y-[2px] active:shadow-[0_1px_0_#1B1815] font-display font-extrabold text-[15px] cursor-pointer"
              >
                Done
              </button>
              {result.state.energy >= job.energy && (
                <button
                  type="button"
                  onClick={onAgain}
                  className="flex-1 h-12 rounded-2xl bg-white border-2 border-[#1B1815] shadow-[0_3px_0_#1B1815] active:translate-y-[2px] active:shadow-[0_1px_0_#1B1815] font-display font-extrabold text-[15px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  Again
                  <span className="inline-flex items-center text-[13px]">
                    <Zap className="w-4 h-4" />
                    {job.energy}
                  </span>
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
};
