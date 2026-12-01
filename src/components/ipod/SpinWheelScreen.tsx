import { Sparkles } from 'lucide-react';
import type { IpodSoundType } from '../../utils/ipodSounds';
import { type IpodSpinMode, IPOD_WHEEL_WEDGES, IPOD_SLICE_DEG } from './ipodConfig';
import type { Dispatch, SetStateAction } from 'react';

export interface SpinWheelScreenProps {
  handleIpodSpin: () => void;
  ipodPointerKick: number;
  ipodSpinMode: IpodSpinMode;
  ipodWheelDeg: number;
  ipodWheelResult: { trackIndex: number; title: string; artist: string; wedgeLabel: string; } | null;
  ipodWheelSpinning: boolean;
  onTriggerHaptic: (pattern?: number | number[] | undefined) => void;
  playSfx: (type: IpodSoundType, opts?: { dir?: 1 | -1 | undefined; level?: number | undefined; } | undefined) => void;
  setIpodSpinMode: Dispatch<SetStateAction<IpodSpinMode>>;
}

export function SpinWheelScreen({
  handleIpodSpin,
  ipodPointerKick,
  ipodSpinMode,
  ipodWheelDeg,
  ipodWheelResult,
  ipodWheelSpinning,
  onTriggerHaptic,
  playSfx,
  setIpodSpinMode,
}: SpinWheelScreenProps) {
  return (
    <div className="flex-1 flex flex-col justify-between px-2 py-1.5 min-h-0 bg-gradient-to-b from-[#0E131D] via-[#131926] to-[#0B0F18] text-white">
      {/* Top Spin Mode Selector */}
      <div className="flex items-center justify-between gap-1 shrink-0">
        {(
          [
            { id: 'random' as const, label: 'All' },
            { id: 'artist' as const, label: 'Biggs' },
            { id: 'hot' as const, label: 'Top' },
            { id: 'vip' as const, label: 'VIP' },
          ]
        ).map((m) => {
          const active = ipodSpinMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              disabled={ipodWheelSpinning}
              onClick={() => {
                onTriggerHaptic(5);
                playSfx('click', { dir: 1 });
                setIpodSpinMode(m.id);
              }}
              className={`flex-1 h-[16px] rounded-[3px] text-[7.5px] font-extrabold uppercase tracking-wider cursor-pointer border-0 transition-colors ${
                active
                  ? 'bg-[#F0C24B] text-[#14110A]'
                  : 'bg-white/10 text-white/70 hover:bg-white/20 hover:text-white'
              }`}
            >
              {m.label}
            </button>
          );
        })}
      </div>

      {/* Center Interactive SVG Roulette Wheel + Top Pointer + Center SPIN Button */}
      <div className="relative flex-1 flex items-center justify-center my-0.5 min-h-0">
        <div className="relative w-[84px] h-[84px] sm:w-[92px] sm:h-[92px] flex items-center justify-center">
          {/* Top Metallic Needle Pointer */}
          <div
            aria-hidden="true"
            className="absolute -top-1.5 left-1/2 -translate-x-1/2 z-20 transition-transform duration-75 origin-top"
            style={{ transform: `translateX(-50%) rotate(${ipodPointerKick}deg)` }}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M7 13L2 2H12L7 13Z" fill="#F6D377" stroke="#111318" strokeWidth="1.4" />
            </svg>
          </div>

          {/* Rotating 8-Wedge Roulette Disc */}
          <svg
            viewBox="0 0 100 100"
            className="w-full h-full drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]"
            style={{
              transform: `rotate(${ipodWheelDeg}deg)`,
              willChange: 'transform',
            }}
          >
            {IPOD_WHEEL_WEDGES.map((wedge, idx) => {
              const startAngle = (idx * IPOD_SLICE_DEG - 90) * (Math.PI / 180);
              const endAngle = ((idx + 1) * IPOD_SLICE_DEG - 90) * (Math.PI / 180);
              const x1 = 50 + 47 * Math.cos(startAngle);
              const y1 = 50 + 47 * Math.sin(startAngle);
              const x2 = 50 + 47 * Math.cos(endAngle);
              const y2 = 50 + 47 * Math.sin(endAngle);
              const midAngle = (startAngle + endAngle) / 2;
              const tx = 50 + 31 * Math.cos(midAngle);
              const ty = 50 + 31 * Math.sin(midAngle);
              const textRot = idx * IPOD_SLICE_DEG + IPOD_SLICE_DEG / 2;
              return (
                <g key={wedge.label}>
                  <path
                    d={`M 50 50 L ${x1} ${y1} A 47 47 0 0 1 ${x2} ${y2} Z`}
                    fill={wedge.color}
                    stroke="#0D111A"
                    strokeWidth="1.2"
                  />
                  <text
                    x={tx}
                    y={ty}
                    fill="#FFFFFF"
                    fontSize="5.4"
                    fontWeight="800"
                    textAnchor="middle"
                    dominantBaseline="central"
                    transform={`rotate(${textRot}, ${tx}, ${ty})`}
                  >
                    {wedge.label}
                  </text>
                </g>
              );
            })}
            {/* Outer metallic rim */}
            <circle cx="50" cy="50" r="47.5" fill="none" stroke="#F6D377" strokeWidth="2.2" />
          </svg>

          {/* Tactile Center SPIN Hub Button */}
          <button
            type="button"
            disabled={ipodWheelSpinning}
            onClick={(e) => {
              e.stopPropagation();
              handleIpodSpin();
            }}
            aria-label="Spin iPod Track Wheel"
            title="Tap or press iPod Center button to spin"
            className="absolute z-10 w-[30px] h-[30px] rounded-full bg-gradient-to-b from-[#FFF3C4] via-[#F0C24B] to-[#B8821B] text-[#14110A] border border-[#14110A] shadow-md text-[7.5px] font-black tracking-wider uppercase cursor-pointer active:scale-90 transition-transform disabled:opacity-75 flex items-center justify-center"
          >
            {ipodWheelSpinning ? '•••' : 'SPIN'}
          </button>
        </div>
      </div>

      {/* Bottom Landed Track Result / Instruction Strip */}
      <div className="shrink-0 flex items-center justify-between gap-1.5 bg-white/[0.08] border border-white/12 rounded-[4px] px-1.5 py-1">
        {ipodWheelResult ? (
          <>
            <div className="min-w-0 flex-1 text-left">
              <div className="text-[8.5px] font-bold text-[#F6D377] truncate leading-tight">
                {ipodWheelResult.title}
              </div>
              <div className="text-[7.5px] text-white/65 truncate leading-tight">
                {ipodWheelResult.wedgeLabel} · {ipodWheelResult.artist}
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleIpodSpin();
              }}
              disabled={ipodWheelSpinning}
              className="h-[18px] px-1.5 rounded-[3px] bg-[#F0C24B] hover:bg-[#F7D06A] text-[#14110A] text-[7.5px] font-extrabold uppercase cursor-pointer border-0 shrink-0 disabled:opacity-60"
            >
              Again
            </button>
          </>
        ) : (
          <div className="w-full flex items-center justify-between gap-1">
            <span className="text-[8px] text-white/75 truncate flex items-center gap-1">
              <Sparkles className="w-2.5 h-2.5 text-[#F0C24B] shrink-0" />
              <span>Tap SPIN or roll Click Wheel</span>
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleIpodSpin();
              }}
              disabled={ipodWheelSpinning}
              className="h-[17px] px-1.5 rounded-[3px] bg-[#F0C24B] text-[#14110A] text-[7.5px] font-extrabold uppercase cursor-pointer border-0 shrink-0"
            >
              Go
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
