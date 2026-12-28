/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Swords, Users, X, Zap } from 'lucide-react';
import { createSquadBattle, WIN_SCORE, type SquadBattle, type SquadHud } from '../../squads/createSquadBattle';
import type { Team } from '../../squads/fighters';
import { VillaJoystick } from './VillaJoystick';

interface SquadBattleGameProps {
  onTriggerHaptic?: (pattern?: number | number[]) => void;
  onClose: () => void;
}

const RECORD_KEY = 'wclub_squad_battle_v1';

interface SquadRecord {
  wins: number;
  losses: number;
  best: number;
}

function loadRecord(): SquadRecord {
  try {
    const saved = JSON.parse(localStorage.getItem(RECORD_KEY) || '{}');
    return { wins: Number(saved.wins) || 0, losses: Number(saved.losses) || 0, best: Number(saved.best) || 0 };
  } catch {
    return { wins: 0, losses: 0, best: 0 };
  }
}

const START: SquadHud = {
  phase: 'loading',
  orange: 0,
  purple: 0,
  seconds: 0,
  countdown: 0,
  health: 1,
  backIn: 0,
  blast: 1,
  onMe: true,
  takedowns: 0,
};
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const TONE: Record<Team, string> = { orange: 'text-[#FFB072]', purple: 'text-[#CDB0FF]' };

/** StarWarfare: Orange vs Purple on the man cave's screen, with Biggs leading Orange. */
export const SquadBattleGame: React.FC<SquadBattleGameProps> = ({ onTriggerHaptic, onClose }) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<SquadBattle | null>(null);
  const mainRef = useRef<HTMLButtonElement>(null);
  const [hud, setHud] = useState<SquadHud>(START);
  const [call, setCall] = useState<{ id: number; text: string; team: Team } | null>(null);
  const [record, setRecord] = useState(loadRecord);
  const hapticRef = useRef(onTriggerHaptic);
  hapticRef.current = onTriggerHaptic;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let calls = 0;
    let clear = 0;
    let game: SquadBattle | null = null;
    try {
      game = createSquadBattle({
        container: stage,
        onHud: setHud,
        onCall: (text, team) => {
          setCall({ id: ++calls, text, team });
          window.clearTimeout(clear);
          clear = window.setTimeout(() => setCall(null), 1900);
        },
        onHaptic: (pattern) => hapticRef.current?.(pattern),
      });
    } catch {
      setHud({ ...START, phase: 'failed' });
    }
    gameRef.current = game;
    return () => {
      window.clearTimeout(clear);
      game?.dispose();
      gameRef.current = null;
    };
  }, []);

  // Keys, for anyone not on a phone
  useEffect(() => {
    const held = new Set<string>();
    const MOVES = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'];
    const steer = () => {
      const has = (...keys: string[]) => (keys.some((k) => held.has(k)) ? 1 : 0);
      const x = has('d', 'arrowright') - has('a', 'arrowleft');
      const y = has('w', 'arrowup') - has('s', 'arrowdown');
      const len = Math.hypot(x, y) || 1;
      gameRef.current?.setStick(x / len, y / len);
    };
    const onDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeRef.current();
        return;
      }
      const key = e.key.toLowerCase();
      if (MOVES.includes(key)) {
        e.preventDefault();
        e.stopPropagation();
        held.add(key);
        steer();
      } else if (key === ' ' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        gameRef.current?.setFiring(true);
      } else if (key === 'e' && !e.repeat) gameRef.current?.blast();
      else if (key === 'q' && !e.repeat) gameRef.current?.toggleOnMe();
    };
    const onUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (held.delete(key)) steer();
      if (key === ' ') gameRef.current?.setFiring(false);
    };
    const drop = () => {
      held.clear();
      steer();
      gameRef.current?.setFiring(false);
    };
    window.addEventListener('keydown', onDown, true);
    window.addEventListener('keyup', onUp, true);
    window.addEventListener('blur', drop);
    return () => {
      window.removeEventListener('keydown', onDown, true);
      window.removeEventListener('keyup', onUp, true);
      window.removeEventListener('blur', drop);
    };
  }, []);

  const { phase } = hud;
  const won = hud.orange > hud.purple;
  const tied = hud.orange === hud.purple;
  useEffect(() => {
    if (phase !== 'end') return;
    setRecord((prev) => {
      const next = {
        wins: prev.wins + (won ? 1 : 0),
        losses: prev.losses + (!won && !tied ? 1 : 0),
        best: Math.max(prev.best, hud.takedowns),
      };
      try {
        localStorage.setItem(RECORD_KEY, JSON.stringify(next));
      } catch {
        // Private mode: the record just lasts until they leave
      }
      return next;
    });
    // Only when a match ends
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  useEffect(() => {
    if (phase === 'ready' || phase === 'end') mainRef.current?.focus({ preventScroll: true });
  }, [phase]);

  const playing = phase === 'play' || phase === 'count';
  const start = () => {
    onTriggerHaptic?.(12);
    gameRef.current?.start();
    mainRef.current?.blur();
  };
  const blastReady = hud.blast >= 1;
  const hold = (firing: boolean) => gameRef.current?.setFiring(firing);

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-label="StarWarfare: Orange against Purple"
      className="absolute inset-0 z-[74] overflow-hidden bg-[#2A1B4A] text-white select-none"
      style={{ touchAction: 'none', WebkitTouchCallout: 'none' }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div ref={stageRef} className="absolute inset-0" />

      {/* Score */}
      <div
        className="absolute inset-x-0 top-0 px-3 flex items-start justify-center pointer-events-none"
        style={{ paddingTop: 'calc(10px + env(safe-area-inset-top, 0px))' }}
      >
        {playing && (
          <div className="w-[min(300px,58vw)] rounded-2xl bg-black/40 px-3 pt-2 pb-2.5" aria-live="off">
            <div className="flex items-end justify-between font-display font-extrabold tabular-nums leading-none [text-shadow:0_1px_4px_rgba(0,0,0,0.55)]">
              <span className="text-2xl text-[#FFA050]">
                {hud.orange}
                <span className="sr-only"> Orange</span>
              </span>
              <span className="text-sm">{clock(hud.seconds)}</span>
              <span className="text-2xl text-[#C09BFF]">
                {hud.purple}
                <span className="sr-only"> Purple</span>
              </span>
            </div>
            <div className="mt-1.5 h-2 rounded-full bg-black/50 overflow-hidden flex justify-between">
              <span className="h-full bg-[#FF7A1A] transition-[width] duration-300" style={{ width: `${(hud.orange / WIN_SCORE) * 50}%` }} />
              <span className="h-full bg-[#8B3DFF] transition-[width] duration-300" style={{ width: `${(hud.purple / WIN_SCORE) * 50}%` }} />
            </div>
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Leave the game and go back to the house"
        className="absolute right-3 w-11 h-11 rounded-full bg-black/45 hover:bg-black/60 flex items-center justify-center cursor-pointer"
        style={{ top: 'calc(8px + env(safe-area-inset-top, 0px))' }}
      >
        <X className="w-5 h-5" />
      </button>

      {/* What just happened */}
      {playing && call && (
        <p
          key={call.id}
          role="status"
          className={`career-fade-in absolute inset-x-0 text-center font-display font-extrabold text-lg pointer-events-none [text-shadow:0_2px_8px_rgba(0,0,0,0.65)] ${TONE[call.team]}`}
          style={{ top: 'calc(76px + env(safe-area-inset-top, 0px))' }}
        >
          {call.text}
        </p>
      )}
      {(phase === 'count' || (phase === 'play' && hud.backIn > 0)) && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <p className="font-display font-extrabold text-7xl tabular-nums [text-shadow:0_4px_20px_rgba(0,0,0,0.55)]">
            {phase === 'count' ? Math.max(1, hud.countdown) : hud.backIn}
          </p>
        </div>
      )}

      {/* Thumbs */}
      {playing && (
        <div
          className="absolute inset-x-0 bottom-0"
          style={{ paddingBottom: 'calc(14px + env(safe-area-inset-bottom, 0px))', paddingLeft: 'env(safe-area-inset-left, 0px)', paddingRight: 'env(safe-area-inset-right, 0px)' }}
        >
          <div className="relative">
            <VillaJoystick isDarkSky onMove={(x, y) => gameRef.current?.setStick(x, y)} />
            <div className="absolute bottom-3 right-4 flex items-end gap-3">
              <button
                type="button"
                onPointerDown={() => gameRef.current?.toggleOnMe()}
                aria-pressed={hud.onMe}
                aria-label={hud.onMe ? 'Squad A is with Biggs. Send them to attack.' : 'Squad A is attacking. Call them back to Biggs.'}
                className={`w-[58px] h-[58px] rounded-full border-2 flex flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold leading-none cursor-pointer ${
                  hud.onMe ? 'bg-black/45 border-white/45' : 'bg-[#FF7A1A] border-white/80'
                }`}
              >
                <Users className="w-4 h-4" />
                {hud.onMe ? 'On me' : 'Attack'}
              </button>
              <div className="flex flex-col items-center gap-3">
                <button
                  type="button"
                  onPointerDown={() => gameRef.current?.blast()}
                  disabled={!blastReady}
                  aria-label="Blast"
                  className="relative w-[58px] h-[58px] rounded-full border-2 border-white/60 overflow-hidden bg-black/45 flex flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold leading-none cursor-pointer disabled:cursor-default"
                >
                  <span aria-hidden="true" className="absolute inset-x-0 bottom-0 bg-[#FF7A1A]" style={{ height: `${hud.blast * 100}%`, opacity: blastReady ? 1 : 0.45 }} />
                  <Zap className="relative w-4 h-4" />
                  <span className="relative">Blast</span>
                </button>
                <button
                  type="button"
                  aria-label="Shoot. Hold to keep shooting."
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture?.(e.pointerId);
                    hold(true);
                  }}
                  onPointerUp={() => hold(false)}
                  onPointerCancel={() => hold(false)}
                  onLostPointerCapture={() => hold(false)}
                  className="w-[92px] h-[92px] rounded-full border-4 border-white/85 bg-[#FF7A1A] active:bg-[#E05E00] font-display font-extrabold text-lg shadow-[0_6px_22px_rgba(0,0,0,0.4)] cursor-pointer"
                >
                  Shoot
                </button>
              </div>
            </div>
          </div>
          {/* Biggs's health */}
          <div className="mx-auto w-[min(200px,42vw)] pointer-events-none" role="meter" aria-label="Biggs's health" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(hud.health * 100)}>
            <div className="h-2.5 rounded-full bg-black/50 overflow-hidden">
              <div
                className="h-full rounded-full transition-[width] duration-150"
                style={{ width: `${hud.health * 100}%`, background: hud.health > 0.35 ? '#6FE39A' : '#FF5B5B' }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Before and after a match */}
      {!playing && (
        <div className="absolute inset-0 flex flex-col justify-end pointer-events-none">
          <div
            className="px-5 pt-24 bg-gradient-to-t from-[#1B1033] via-[#1B1033]/85 to-transparent landscape:h-full landscape:flex landscape:flex-col landscape:justify-center landscape:pt-4 landscape:px-[max(28px,env(safe-area-inset-left,0px))] landscape:bg-gradient-to-r"
            style={{ paddingBottom: 'calc(22px + env(safe-area-inset-bottom, 0px))' }}
          >
            <div className="mx-auto max-w-md pointer-events-auto landscape:mx-0 landscape:w-[44vw]">
              {phase === 'end' ? (
                <>
                  <h2 className={`font-display font-extrabold text-4xl leading-none ${won ? 'text-[#FFA050]' : tied ? 'text-white' : 'text-[#C09BFF]'}`}>
                    {won ? 'Orange wins!' : tied ? 'It’s a draw' : 'Purple wins'}
                  </h2>
                  <p className="mt-2 text-lg font-bold tabular-nums">
                    {hud.orange} to {hud.purple}. Biggs got {hud.takedowns}.
                  </p>
                  <p className="mt-1 text-sm text-white/80 tabular-nums">
                    Your record: {record.wins} won, {record.losses} lost. Best game: {record.best} takedowns.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-[15px] font-bold text-white/90">TheWclubbiggs presents</p>
                  <h2
                    className="mt-1 font-display font-extrabold leading-[0.95] tracking-tight bg-gradient-to-r from-[#FFA050] via-[#FFD9BD] to-[#B083FF] bg-clip-text text-transparent"
                    style={{ fontSize: 'min(13.4vw, 15vh, 60px)' }}
                  >
                    StarWarfare
                  </h2>
                  <p className="mt-2.5 text-[15px] font-semibold text-white/90">
                    {phase === 'failed'
                      ? 'The game couldn’t start on this device. Close it and try again.'
                      : `Orange squads against Purple squads, and Biggs leads Orange. First to ${WIN_SCORE} takedowns wins.`}
                  </p>
                </>
              )}
              <div className="mt-4 flex gap-2.5">
                {phase !== 'failed' && (
                  <button
                    ref={mainRef}
                    type="button"
                    onClick={start}
                    disabled={phase === 'loading'}
                    className="flex-1 h-[52px] rounded-full bg-[#FF7A1A] hover:bg-[#FF8F3D] disabled:bg-white/20 font-display font-extrabold text-lg flex items-center justify-center gap-2 cursor-pointer disabled:cursor-default"
                  >
                    {phase !== 'loading' && <Swords className="w-5 h-5" />}
                    {phase === 'loading' ? 'Squads getting ready…' : phase === 'end' ? 'Play again' : 'Start the battle'}
                  </button>
                )}
                {(phase === 'end' || phase === 'failed') && (
                  <button type="button" onClick={onClose} className="h-[52px] px-5 rounded-full bg-white/15 hover:bg-white/25 font-bold text-[15px] cursor-pointer">
                    Back to the house
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
