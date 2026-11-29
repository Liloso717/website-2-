/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Disc3, Play, RotateCw, Sparkles, Trophy } from 'lucide-react';
import { SOUNDCLOUD_ALL_109_TRACKS, SoundCloudTrackItem } from '../data/soundcloudPlaylist';
import { WheelSpinResult } from '../types';

interface SpinWheelSectionProps {
  catalogTracks?: SoundCloudTrackItem[];
  onDiscoverTrack: (trackIndex: number, result: WheelSpinResult) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  totalSpins?: number;
}

type WheelMode = 'random' | 'artist' | 'genre' | 'exclusive';

const WHEEL_WEDGES = [
  { label: 'Mrbiggs Rap', color: '#F14C1A', tint: 'rgba(241, 76, 26, 0.88)', textColor: '#FFFFFF' },
  { label: '00 · Studio', color: '#1F7BF5', tint: 'rgba(31, 123, 245, 0.88)', textColor: '#FFFFFF' },
  { label: 'agentmdg007', color: '#19A988', tint: 'rgba(25, 169, 136, 0.88)', textColor: '#FFFFFF' },
  { label: 'Deep Pop', color: '#7C3AED', tint: 'rgba(124, 58, 237, 0.88)', textColor: '#FFFFFF' },
  { label: 'Late Night', color: '#F59E0B', tint: 'rgba(245, 158, 11, 0.9)', textColor: '#FFFFFF' },
  { label: 'VIP Vault', color: '#0284C7', tint: 'rgba(2, 132, 199, 0.88)', textColor: '#FFFFFF' },
  { label: 'Club Banger', color: '#E11D48', tint: 'rgba(225, 29, 72, 0.88)', textColor: '#FFFFFF' },
  { label: 'Fan Favorite', color: '#10B981', tint: 'rgba(16, 185, 129, 0.88)', textColor: '#FFFFFF' },
];

const SLICE_DEG = 360 / WHEEL_WEDGES.length;

function getTopWedgeIndex(deg: number): number {
  const normalized = ((deg % 360) + 360) % 360;
  const pointerAngle = (360 - normalized) % 360;
  return Math.floor(pointerAngle / SLICE_DEG) % WHEEL_WEDGES.length;
}

export function SpinWheelSection({
  catalogTracks,
  onDiscoverTrack,
  onTriggerHaptic,
  totalSpins = 0,
}: SpinWheelSectionProps) {
  const allTracks =
    catalogTracks && catalogTracks.length > 0 ? catalogTracks : SOUNDCLOUD_ALL_109_TRACKS;

  const [wheelMode, setWheelMode] = useState<WheelMode>('random');
  const [spinning, setSpinning] = useState(false);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [pointerKickDeg, setPointerKickDeg] = useState(0);
  const [activeWedgeIdx, setActiveWedgeIdx] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  const [lastResult, setLastResult] = useState<WheelSpinResult | null>(null);

  const rafRef = useRef<number | null>(null);
  const celebrateTimerRef = useRef<number | null>(null);
  const rotationRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (celebrateTimerRef.current !== null) window.clearTimeout(celebrateTimerRef.current);
    };
  }, []);

  const candidatePool = useMemo(() => {
    if (wheelMode === 'artist') {
      const artists = ['mrbiggs', '00', 'agentmdg007'];
      const picked = artists[Math.floor(Math.random() * artists.length)];
      return allTracks.filter((t) => t.artist.toLowerCase().includes(picked));
    }
    if (wheelMode === 'genre') {
      return allTracks.filter(
        (t) =>
          t.genre.toLowerCase().includes('pop') ||
          t.genre.toLowerCase().includes('hip-hop') ||
          t.genre.toLowerCase().includes('rap')
      );
    }
    if (wheelMode === 'exclusive') {
      return allTracks.filter(
        (t) =>
          t.source === 'apple_music' ||
          t.artist.toLowerCase().includes('biggs') ||
          t.plays >= 300
      );
    }
    return allTracks;
  }, [allTracks, wheelMode]);

  const conicGradient = useMemo(() => {
    const stops = WHEEL_WEDGES.map(
      (w, idx) => `${w.tint} ${idx * SLICE_DEG}deg ${(idx + 1) * SLICE_DEG}deg`
    );
    return `conic-gradient(${stops.join(', ')})`;
  }, []);

  const handleSpin = () => {
    if (spinning) return;

    const pool = candidatePool.length > 0 ? candidatePool : allTracks;
    const chosen: SoundCloudTrackItem = pool[Math.floor(Math.random() * pool.length)];
    const targetWedge = Math.floor(Math.random() * WHEEL_WEDGES.length);
    const targetCenter = targetWedge * SLICE_DEG + SLICE_DEG / 2;
    const extraJitter = (Math.random() - 0.5) * (SLICE_DEG * 0.45);
    const startDeg = rotationRef.current;
    const fullSpins = 3 * 360;
    const alignDelta = (360 - ((((startDeg % 360) + 360) % 360 + targetCenter + extraJitter) % 360) + 360) % 360;
    const totalDelta = fullSpins + alignDelta;
    const durationMs = 1000;

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    if (celebrateTimerRef.current !== null) window.clearTimeout(celebrateTimerRef.current);

    setSpinning(true);
    setCelebrating(false);
    onTriggerHaptic([10, 16, 12]);

    const startTime = performance.now();
    let lastPegBucket = Math.floor(startDeg / SLICE_DEG);
    let lastTickHapticAt = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);

      // Weighted quintic ease-out with subtle tactile mechanical settle near the end
      const easeOutQuint = 1 - Math.pow(1 - t, 4.4);
      const settleMicro = t > 0.9 ? Math.sin(((t - 0.9) / 0.1) * Math.PI) * 1.4 : 0;
      const currentDeg = startDeg + totalDelta * easeOutQuint + settleMicro;

      rotationRef.current = currentDeg;
      setRotationDeg(currentDeg);

      const wedgeIdx = getTopWedgeIndex(currentDeg);
      setActiveWedgeIdx(wedgeIdx);

      // Peg detent kick as each crystal rim stud passes beneath the top pointer needle
      const pegBucket = Math.floor(currentDeg / SLICE_DEG);
      if (pegBucket !== lastPegBucket) {
        lastPegBucket = pegBucket;
        const speedFactor = Math.max(0.28, 1 - t * 0.72);
        setPointerKickDeg(-24 * speedFactor);
        if (now - lastTickHapticAt > 65 && t > 0.35) {
          lastTickHapticAt = now;
          onTriggerHaptic(4);
        }
      } else {
        setPointerKickDeg((prev) => (Math.abs(prev) < 0.4 ? 0 : prev * 0.78));
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        setPointerKickDeg(0);
        const resolvedIdx = allTracks.findIndex((item) => item.id === chosen.id);
        const finalIdx = resolvedIdx >= 0 ? resolvedIdx : Math.max(0, chosen.index - 1);
        const res: WheelSpinResult = {
          mode: wheelMode,
          trackId: chosen.id,
          trackIndex: finalIdx,
          title: chosen.title,
          artist: chosen.artist,
          genre: chosen.genre || 'Rap / Pop',
          artwork: chosen.artwork || '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.jpeg',
        };
        setSpinning(false);
        setLastResult(res);
        setCelebrating(true);
        onTriggerHaptic([12, 24, 16]);
        onDiscoverTrack(res.trackIndex, res);
        celebrateTimerRef.current = window.setTimeout(() => {
          setCelebrating(false);
        }, 1600);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  const liveWedge = WHEEL_WEDGES[activeWedgeIdx] || WHEEL_WEDGES[0];

  return (
    <section
      aria-label="Prismatic Crystal Spin Wheel"
      className="crystal-card rounded-[26px] p-4 sm:p-5 space-y-4 text-[#161D2A]"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-mono font-semibold text-[#E8531E] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>Spin Discovery Wheel · {allTracks.length} Tracks</span>
          </div>
          <h3
            className="text-lg sm:text-xl font-bold text-[#141B27] tracking-tight mt-0.5"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            Crystal Roulette Crate
          </h3>
        </div>

        <div className="text-xs font-mono text-[#475569] tabular-nums flex items-center gap-1.5 pt-0.5">
          <Trophy className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
          <span className="font-semibold text-[#141B27]">{totalSpins} spins</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#12856D] font-semibold">+40 pts</span>
        </div>
      </div>

      {/* Mode Selector (Single-Row Horizontally Scrollable Crystal Pills) */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
        {(
          [
            { id: 'random', label: 'Random Song' },
            { id: 'artist', label: 'Surprise Artist' },
            { id: 'genre', label: 'By Genre' },
            { id: 'exclusive', label: 'Exclusive & VIP' },
          ] as const
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            disabled={spinning}
            onClick={() => {
              setWheelMode(m.id);
              onTriggerHaptic(6);
            }}
            className={`${
              wheelMode === m.id ? 'crystal-btn-blue' : 'crystal-btn-glass'
            } h-9 px-3.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Interactive Crystal Wheel + Result Deck */}
      <div className="flex flex-col sm:flex-row items-center gap-5 pt-1">
        {/* Prismatic Optical-Glass Wheel Assembly */}
        <div className="relative flex flex-col items-center shrink-0 select-none">
          {/* Dynamic Kickable Crystal Pointer Needle */}
          <div
            className="relative z-20 -mb-2.5 origin-top will-change-transform"
            style={{
              transform: `rotate(${pointerKickDeg}deg)`,
              transition: spinning ? 'transform 40ms linear' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <div
              className="w-6 h-7 rounded-b-full rounded-t-md flex items-end justify-center pb-1 border border-white/95 shadow-[0_6px_14px_rgba(241,76,26,0.45)]"
              style={{
                background: 'linear-gradient(180deg, #FF8E52 0%, #F14C1A 65%, #D9380E 100%)',
                clipPath: 'polygon(14% 0%, 86% 0%, 50% 100%)',
              }}
            />
          </div>

          {/* Outer Beveled Prismatic Glass Bezel */}
          <div
            className={`relative w-36 h-36 sm:w-40 sm:h-40 rounded-full p-2 transition-shadow duration-300 ${
              celebrating
                ? 'shadow-[0_0_0_4px_rgba(82,210,255,0.45),0_14px_32px_-6px_rgba(31,123,245,0.42),0_0_24px_rgba(255,142,36,0.4)]'
                : spinning
                ? 'shadow-[0_12px_28px_-8px_rgba(31,123,245,0.34),-5px_8px_18px_-8px_rgba(82,210,255,0.45),5px_8px_18px_-8px_rgba(255,148,74,0.42)]'
                : 'shadow-[0_12px_24px_-10px_rgba(15,23,42,0.24),-4px_7px_16px_-10px_rgba(84,186,255,0.38),4px_7px_16px_-10px_rgba(255,162,86,0.34)]'
            }`}
            style={{
              background:
                'linear-gradient(145deg, rgba(255,255,255,0.98) 0%, rgba(226,236,250,0.88) 48%, rgba(255,244,234,0.92) 76%, rgba(255,255,255,0.98) 100%)',
              border: '1.5px solid rgba(255, 255, 255, 0.98)',
            }}
          >
            {/* Rotating Crystal Disc */}
            <div
              className="w-full h-full rounded-full relative overflow-hidden border border-white/90 shadow-[inset_0_2px_10px_rgba(15,23,42,0.16)] will-change-transform"
              style={{
                background: conicGradient,
                transform: `rotate(${rotationDeg}deg)`,
              }}
            >
              {/* Crisp Radial Glass Wedge Dividers + 8 Bezel Stud Pegs */}
              {WHEEL_WEDGES.map((w, idx) => {
                const dividerAngle = idx * SLICE_DEG;
                const labelAngle = dividerAngle + SLICE_DEG / 2;
                return (
                  <div key={w.label} className="pointer-events-none select-none">
                    <span
                      className="absolute left-1/2 top-0 h-1/2 w-[1.5px] origin-bottom bg-white/55"
                      style={{ transform: `translateX(-50%) rotate(${dividerAngle}deg)` }}
                    />
                    <span
                      className="absolute left-1/2 top-1 w-1.5 h-1.5 rounded-full bg-white shadow-[0_1px_3px_rgba(15,23,42,0.4)] origin-[50%_62px] sm:origin-[50%_70px]"
                      style={{ transform: `translateX(-50%) rotate(${dividerAngle}deg)` }}
                    />
                    <span
                      className="absolute left-1/2 top-1/2 text-[8px] font-mono font-extrabold tracking-tight drop-shadow-[0_1px_2px_rgba(15,23,42,0.45)] whitespace-nowrap"
                      style={{
                        color: w.textColor,
                        transform: `translate(-50%, -50%) rotate(${labelAngle}deg) translateY(-42px)`,
                      }}
                    >
                      {w.label}
                    </span>
                  </div>
                );
              })}

              {/* Optical Specular Glass Dome Sheen Overlay */}
              <div
                className="pointer-events-none absolute inset-0 rounded-full"
                style={{
                  background:
                    'radial-gradient(circle at 32% 24%, rgba(255,255,255,0.52) 0%, rgba(255,255,255,0.12) 38%, rgba(255,255,255,0) 64%, rgba(15,23,42,0.14) 100%)',
                }}
              />
            </div>

            {/* Center Tactile Crystal Hub Button */}
            <button
              type="button"
              onClick={handleSpin}
              disabled={spinning}
              aria-label="Spin Crystal Discovery Wheel"
              className={`${
                spinning ? 'crystal-btn-orange scale-95' : 'crystal-keycap hover:scale-105'
              } absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full flex items-center justify-center cursor-pointer z-10`}
            >
              <Disc3
                className={`w-5 h-5 ${
                  spinning ? 'text-white animate-spin' : 'text-[#F14C1A]'
                }`}
                strokeWidth={2.4}
              />
            </button>
          </div>

          {/* Live Passing Wedge Readout */}
          <div className="mt-2.5 text-[11px] font-mono tabular-nums flex items-center gap-1.5 text-[#475569]">
            <span
              className="w-2 h-2 rounded-full shrink-0 transition-colors duration-150"
              style={{ backgroundColor: liveWedge.color }}
            />
            <span className="font-semibold text-[#141B27]">{liveWedge.label}</span>
            {spinning && <span className="text-[#1F7BF5]">· Spinning</span>}
          </div>
        </div>

        {/* Right Info / Discovery Result Column */}
        <div className="flex-1 w-full space-y-3 text-center sm:text-left">
          {lastResult ? (
            <div
              className={`rounded-2xl bg-white/82 border border-white/95 p-3.5 flex items-center gap-3 shadow-[0_10px_24px_-10px_rgba(15,23,42,0.18)] transition-transform duration-300 animate-fadeIn ${
                celebrating ? 'ring-2 ring-[#19A988]/60 scale-[1.01]' : ''
              }`}
            >
              <img
                src={lastResult.artwork}
                alt={lastResult.title}
                referrerPolicy="no-referrer"
                className="w-13 h-13 rounded-xl object-cover border border-white shadow-[0_6px_14px_-4px_rgba(15,23,42,0.24)] shrink-0"
              />
              <div className="min-w-0 flex-1 text-left">
                <div className="text-[11px] font-mono font-semibold text-[#12856D] flex items-center gap-1">
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span>Landed · Playing Now</span>
                </div>
                <div className="text-sm font-bold text-[#141B27] truncate mt-0.5">
                  {lastResult.title}
                </div>
                <div className="text-[11px] font-mono text-[#64748B] truncate">
                  {lastResult.artist} · {lastResult.genre}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-xs font-mono font-bold text-[#12856D] tabular-nums">
                  +40 pts
                </div>
                <div className="text-[10px] font-mono text-[#64748B] tabular-nums">+80 club</div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-white/75 border border-white/95 p-3.5 text-xs text-[#475569] leading-relaxed shadow-[inset_0_1px_2px_rgba(255,255,255,0.95)]">
              Pick a discovery filter above and tap{' '}
              <strong className="text-[#141B27]">Spin Wheel</strong> to land on a surprise track
              from <strong className="text-[#141B27]">Mrbiggs717o</strong>,{' '}
              <strong className="text-[#141B27]">00 · liloso</strong>, or{' '}
              <strong className="text-[#141B27]">agentmdg007</strong>. Every spin awards Explorer
              Points &amp; Club Points.
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
            <button
              type="button"
              onClick={handleSpin}
              disabled={spinning}
              className="crystal-btn-orange h-11 px-5 rounded-full text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-65 inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              {spinning ? (
                <>
                  <RotateCw className="w-4 h-4 animate-spin shrink-0" strokeWidth={2.4} />
                  <span>Spinning Wheel...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current ml-0.5 shrink-0" strokeWidth={2.4} />
                  <span>{lastResult ? 'Spin Again' : 'Spin Wheel & Discover'}</span>
                </>
              )}
            </button>

            <span className="text-[11px] font-mono text-[#64748B] inline-flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-[#E8531E] shrink-0" />
              <span>+40 Explorer · +80 Club Pts</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
