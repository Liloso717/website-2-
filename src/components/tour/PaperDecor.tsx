import React from 'react';
import { Check } from 'lucide-react';
import { playIpodSound } from '../../utils/ipodSounds';

/* -------------------------------------------------------------------------- */
/* Tactile Folder Hardware & Hand-Torn Paper Primitives                       */
/* -------------------------------------------------------------------------- */

export function SilverPaperclipSvg({
  className = '',
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg
      viewBox="0 0 56 124"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
      style={{ filter: 'drop-shadow(2px 4px 4px rgba(0, 0, 0, 0.32))', ...style }}
    >
      <defs>
        <linearGradient id="paperclip-metal" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F5F7FA" />
          <stop offset="30%" stopColor="#A6ADB7" />
          <stop offset="58%" stopColor="#58606B" />
          <stop offset="82%" stopColor="#E4E7EC" />
          <stop offset="100%" stopColor="#7C838E" />
        </linearGradient>
      </defs>
      <path
        d="M17 18 L17 92 C17 104 37 104 37 92 L37 22 C37 9 11 9 11 22 L11 86 C11 95 29 95 29 86 L29 30"
        stroke="url(#paperclip-metal)"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16.2 19 L16.2 91 C16.2 102 35.8 102 35.8 91 L35.8 22 C35.8 10.5 11.8 10.5 11.8 22 L11.8 85"
        stroke="rgba(255,255,255,0.55)"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ChromeBinderClipSvg({
  className = '',
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg
      viewBox="0 0 112 96"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
      style={{ filter: 'drop-shadow(-2px 6px 8px rgba(0, 0, 0, 0.4))', ...style }}
    >
      <defs>
        <linearGradient id="binder-body" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#F1F3F6" />
          <stop offset="22%" stopColor="#B8BEC7" />
          <stop offset="48%" stopColor="#525862" />
          <stop offset="72%" stopColor="#D8DDE5" />
          <stop offset="100%" stopColor="#7B828E" />
        </linearGradient>
        <linearGradient id="binder-wire" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="50%" stopColor="#8E96A3" />
          <stop offset="100%" stopColor="#3F454F" />
        </linearGradient>
      </defs>
      {/* Wire handle loops extending right */}
      <path
        d="M52 38 L88 28 C102 24 106 36 105 48 C104 60 100 72 86 68 L52 58"
        stroke="url(#binder-wire)"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M54 41 L86 33 C97 30 100 39 99 48 C98 57 95 66 84 63 L54 55"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="1"
        strokeLinecap="round"
      />
      {/* Rolled metal clamp jaws */}
      <rect x="6" y="14" width="48" height="68" rx="4" fill="url(#binder-body)" />
      <rect x="6" y="14" width="7" height="68" rx="3" fill="#8C939F" />
      <line x1="15" y1="16" x2="15" y2="80" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" />
      <line x1="51" y1="16" x2="51" y2="80" stroke="rgba(15,23,42,0.35)" strokeWidth="1.4" />
      {/* Clamp shoulder ridges */}
      <rect x="46" y="30" width="12" height="12" rx="3" fill="url(#binder-body)" />
      <rect x="46" y="54" width="12" height="12" rx="3" fill="url(#binder-body)" />
    </svg>
  );
}

// 5 realistic hand-torn school notebook silhouettes kept safely within the outer 0.4%–2.1% edge so wording is never clipped
export const TORN_NOTEBOOK_CLIP_0 =
  'polygon(1.6% 2.1%, 5.4% 0.8%, 10.2% 1.8%, 15.8% 0.6%, 22.1% 1.6%, 28.9% 0.5%, 35.6% 1.7%, 42.4% 0.6%, 49.5% 1.5%, 56.2% 0.5%, 63.4% 1.6%, 70.1% 0.6%, 77.2% 1.7%, 84.1% 0.5%, 90.8% 1.6%, 96.4% 0.8%, 98.8% 2.2%, 99.6% 14%, 98.5% 27%, 99.6% 41%, 98.4% 56%, 99.5% 70%, 98.5% 84%, 99.2% 96.8%, 95.6% 98.9%, 89.2% 97.9%, 82.4% 99.3%, 75.1% 98.1%, 67.8% 99.4%, 60.4% 98.2%, 52.8% 99.3%, 45.2% 98.1%, 37.6% 99.4%, 29.8% 98.2%, 22.4% 99.2%, 14.9% 98.1%, 7.8% 99.1%, 1.4% 97.8%, 0.6% 86%, 1.7% 72%, 0.5% 58%, 1.6% 43%, 0.6% 29%, 1.7% 15%)';

export const TORN_NOTEBOOK_CLIP_1 =
  'polygon(1.2% 1.7%, 6.8% 0.5%, 13.4% 1.8%, 20.1% 0.6%, 27.6% 1.7%, 34.8% 0.5%, 42.1% 1.6%, 49.8% 0.5%, 57.4% 1.8%, 64.9% 0.6%, 72.5% 1.6%, 79.8% 0.5%, 87.2% 1.8%, 94.1% 0.7%, 98.9% 2.1%, 99.5% 18%, 98.3% 34%, 99.6% 50%, 98.4% 66%, 99.5% 82%, 98.7% 97.6%, 92.8% 99.2%, 85.4% 98.1%, 77.9% 99.3%, 70.2% 98.1%, 62.6% 99.4%, 54.8% 98.2%, 47.1% 99.3%, 39.4% 98.1%, 31.8% 99.2%, 24.1% 98.2%, 16.5% 99.3%, 9.1% 98.1%, 1.6% 98.8%, 0.6% 83%, 1.6% 67%, 0.5% 50%, 1.6% 33%, 0.6% 17%)';

export const TORN_NOTEBOOK_CLIP_2 =
  'polygon(1.5% 1.9%, 7.9% 0.6%, 14.8% 1.7%, 22.4% 0.5%, 30.1% 1.8%, 37.9% 0.6%, 45.6% 1.6%, 53.4% 0.5%, 61.2% 1.7%, 69.1% 0.6%, 76.8% 1.8%, 84.5% 0.5%, 92.1% 1.7%, 98.5% 1.2%, 99.5% 16%, 98.4% 31%, 99.5% 47%, 98.3% 63%, 99.4% 79%, 98.4% 96.9%, 91.6% 99.2%, 83.8% 98.1%, 75.9% 99.3%, 68.1% 98.2%, 60.2% 99.4%, 52.3% 98.1%, 44.5% 99.3%, 36.6% 98.2%, 28.8% 99.3%, 20.9% 98.1%, 13.1% 99.2%, 5.4% 98.1%, 1.2% 97.4%, 0.6% 81%, 1.7% 65%, 0.5% 49%, 1.6% 32%, 0.7% 16%)';

export const TORN_NOTEBOOK_CLIP_3 =
  'polygon(1.4% 1.8%, 8.4% 0.6%, 16.1% 1.7%, 24.2% 0.5%, 32.1% 1.8%, 40.3% 0.6%, 48.2% 1.6%, 56.4% 0.5%, 64.2% 1.8%, 72.1% 0.6%, 80.2% 1.7%, 88.1% 0.5%, 95.8% 1.6%, 98.9% 2.1%, 99.6% 20%, 98.4% 38%, 99.5% 56%, 98.3% 74%, 99.2% 91%, 98.2% 98.1%, 90.4% 99.3%, 82.1% 98.1%, 73.8% 99.3%, 65.4% 98.2%, 57.1% 99.4%, 48.8% 98.1%, 40.4% 99.3%, 32.1% 98.2%, 23.8% 99.3%, 15.4% 98.1%, 7.2% 99.1%, 1.4% 97.6%, 0.5% 80%, 1.6% 62%, 0.6% 44%, 1.7% 26%, 0.7% 12%)';

export const TORN_NOTEBOOK_CLIP_4 =
  'polygon(1.5% 1.6%, 7.2% 0.5%, 14.1% 1.8%, 21.5% 0.6%, 29.2% 1.7%, 36.8% 0.5%, 44.5% 1.7%, 52.1% 0.6%, 59.8% 1.8%, 67.4% 0.5%, 75.1% 1.6%, 82.8% 0.6%, 90.4% 1.7%, 97.2% 0.9%, 99.2% 15%, 98.3% 32%, 99.6% 49%, 98.4% 66%, 99.4% 83%, 98.5% 97.4%, 92.1% 99.2%, 84.5% 98.1%, 76.8% 99.3%, 69.1% 98.2%, 61.4% 99.4%, 53.8% 98.1%, 46.1% 99.3%, 38.4% 98.2%, 30.8% 99.3%, 23.1% 98.1%, 15.4% 99.2%, 7.8% 98.1%, 1.5% 97.9%, 0.6% 82%, 1.6% 65%, 0.5% 48%, 1.7% 31%, 0.6% 14%)';

export const TORN_NOTEBOOK_CLIPS = [
  TORN_NOTEBOOK_CLIP_0,
  TORN_NOTEBOOK_CLIP_1,
  TORN_NOTEBOOK_CLIP_2,
  TORN_NOTEBOOK_CLIP_3,
  TORN_NOTEBOOK_CLIP_4,
] as const;

export const THUMBTACK_PALETTES = [
  { top: '#FF7B7B', mid: '#DC2626', rim: '#7F1D1D', spec: '#FFE4E6' }, // Classic crimson red
  { top: '#FDE68A', mid: '#D97706', rim: '#78350F', spec: '#FFFBEB' }, // Warm brass gold
  { top: '#93C5FD', mid: '#2563EB', rim: '#1E3A8A', spec: '#EFF6FF' }, // Cobalt pushpin
  { top: '#6EE7B7', mid: '#059669', rim: '#064E3B', spec: '#ECFDF5' }, // Emerald pushpin
  { top: '#F9A8D4', mid: '#DB2777', rim: '#831843', spec: '#FDF2F8' }, // Rose pushpin
] as const;

export function ThumbtackPinSvg({
  variant = 0,
  className = '',
}: {
  variant?: number;
  className?: string;
}) {
  const palette = THUMBTACK_PALETTES[variant % THUMBTACK_PALETTES.length];
  const gradId = `thumbtack-dome-${variant % THUMBTACK_PALETTES.length}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      <defs>
        <radialGradient id={gradId} cx="34%" cy="28%" r="68%">
          <stop offset="0%" stopColor={palette.spec} />
          <stop offset="28%" stopColor={palette.top} />
          <stop offset="72%" stopColor={palette.mid} />
          <stop offset="100%" stopColor={palette.rim} />
        </radialGradient>
        <linearGradient id={`tack-needle-${variant}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="50%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
      </defs>

      {/* Soft angled cast shadow on the notebook paper */}
      <ellipse cx="36" cy="40" rx="15" ry="11" fill="rgba(15, 10, 6, 0.34)" />
      {/* Tiny punctured paper pinhole shadow */}
      <circle cx="31" cy="39" r="2.2" fill="rgba(20, 14, 10, 0.65)" />

      {/* Short angled steel pin entering the sheet */}
      <path
        d="M31 38 L28.5 29.5"
        stroke={`url(#tack-needle-${variant})`}
        strokeWidth="2.6"
        strokeLinecap="round"
      />

      {/* Lower bevel collar ring */}
      <circle
        cx="28"
        cy="26"
        r="14.5"
        fill={palette.rim}
        opacity="0.95"
      />

      {/* Glossy 3D domed thumbtack head */}
      <circle cx="27.5" cy="24.5" r="14" fill={`url(#${gradId})`} />

      {/* Inner beveled cap lip */}
      <circle
        cx="27.5"
        cy="24.5"
        r="10.2"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="1.2"
      />

      {/* Crisp curved specular highlight */}
      <ellipse
        cx="22.8"
        cy="19.2"
        rx="4.8"
        ry="2.6"
        transform="rotate(-28 22.8 19.2)"
        fill="rgba(255,255,255,0.68)"
      />
    </svg>
  );
}

export function CrinkledNotebookScrap({
  children,
  variant = 0,
  tiltDeg = 0,
  className = '',
  showPaperclip = false,
}: {
  children: React.ReactNode;
  variant?: 0 | 1 | 2 | 3 | 4;
  tiltDeg?: number;
  className?: string;
  showPaperclip?: boolean;
}) {
  const clipPath = TORN_NOTEBOOK_CLIPS[variant % TORN_NOTEBOOK_CLIPS.length];
  const underClipPath = TORN_NOTEBOOK_CLIPS[(variant + 2) % TORN_NOTEBOOK_CLIPS.length];
  const pinPositionClass = showPaperclip
    ? 'left-1/2 -translate-x-1/2 -top-4'
    : variant % 2 === 0
    ? 'left-1/2 -translate-x-1/2 -top-3.5'
    : 'right-8 sm:right-12 -top-3.5';

  return (
    <div
      className="relative"
      style={{
        filter:
          'drop-shadow(0 12px 22px rgba(0, 0, 0, 0.52)) drop-shadow(0 2px 4px rgba(0, 0, 0, 0.34))',
        transform: `rotate(${(tiltDeg * 0.22).toFixed(2)}deg)`,
      }}
    >
      {/* 3D Glossy Thumbtack pinning each torn notebook paper sheet to the desk */}
      <ThumbtackPinSvg
        variant={variant}
        className={`absolute ${pinPositionClass} w-8 sm:w-9 h-8 sm:h-9 z-30`}
      />

      {/* Raw frayed paper-pulp backing edge peeking 2px past the torn perimeter */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-[2px] opacity-90"
        style={{
          backgroundColor: '#FFFDF7',
          clipPath: underClipPath,
          transform: `translate(${variant % 2 === 0 ? '1.5px' : '-1.5px'}, 1px)`,
        }}
      />

      <div
        className={`relative text-[#12100E] antialiased overflow-hidden ${className}`}
        style={{
          backgroundColor: '#FAF8F2',
          backgroundImage: [
            // Softened cobalt-blue school notebook horizontal rules so ink wording stays razor clear
            'repeating-linear-gradient(180deg, transparent 0px, transparent 27px, rgba(66, 128, 190, 0.16) 27px, rgba(66, 128, 190, 0.16) 28px)',
            // Clean bright ivory loose-leaf paper sheet tone for maximum legibility
            'linear-gradient(180deg, #FCFBF6 0%, #F8F5EC 55%, #F3EFE3 100%)',
          ].join(', '),
          backgroundPosition: '0 14px, 0 0',
          clipPath,
        }}
      >
        {/* Classic crimson-red vertical school notebook margin rule kept clear of text */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 bottom-0 left-5 sm:left-8 w-[1.25px] bg-[#CC5252]/34"
        />

        {/* Ultra-subtle paper grain */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[2] opacity-[0.06]"
          style={{
            backgroundImage:
              'radial-gradient(rgba(74, 60, 42, 0.2) 0.6px, transparent 0.6px)',
            backgroundSize: '24px 24px',
          }}
        />

        <div className="relative z-10">{children}</div>
      </div>
    </div>
  );
}

export function WoodWritingDesk({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="relative rounded-2xl p-3.5 sm:p-5 space-y-4 animate-fadeIn overflow-hidden"
      style={{
        backgroundColor: '#2B1C11',
        backgroundImage: [
          'radial-gradient(ellipse at 50% 20%, rgba(126, 86, 52, 0.34) 0%, rgba(43, 28, 17, 0.48) 55%, rgba(18, 11, 6, 0.88) 100%)',
          'repeating-linear-gradient(180deg, rgba(255,220,180,0.035) 0px, rgba(255,220,180,0.035) 2px, transparent 2px, transparent 9px, rgba(0,0,0,0.16) 9px, rgba(0,0,0,0.16) 11px, transparent 11px, transparent 26px)',
          'linear-gradient(90deg, #25170D 0%, #3E2919 30%, #322013 58%, #412B1A 82%, #24160C 100%)',
        ].join(', '),
        boxShadow: 'inset 0 1px 0 rgba(255, 224, 190, 0.12), 0 18px 40px rgba(0, 0, 0, 0.48)',
      }}
    >
      {/* Scattered irregular torn notebook fiber shreds resting on the dark walnut desk */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <span
          className="absolute top-3 left-5 w-3.5 h-2 bg-[#EFECE3]/85 rotate-[24deg]"
          style={{ clipPath: 'polygon(10% 0%, 95% 20%, 80% 100%, 0% 75%)' }}
        />
        <span
          className="absolute top-6 right-12 w-2 h-4 bg-[#EFECE3]/80 -rotate-[16deg]"
          style={{ clipPath: 'polygon(25% 0%, 100% 15%, 70% 100%, 0% 80%)' }}
        />
        <span
          className="absolute top-1/3 left-2.5 w-2.5 h-3.5 bg-[#E6E1D4]/75 rotate-[46deg]"
          style={{ clipPath: 'polygon(0% 15%, 85% 0%, 100% 85%, 20% 100%)' }}
        />
        <span
          className="absolute top-[58%] right-3 w-3 h-1.5 bg-[#EFECE3]/80 -rotate-[28deg]"
          style={{ clipPath: 'polygon(0% 20%, 90% 0%, 100% 90%, 15% 100%)' }}
        />
        <span
          className="absolute bottom-14 right-6 w-3.5 h-1.5 bg-[#EFECE3]/75 -rotate-[34deg]"
          style={{ clipPath: 'polygon(15% 0%, 100% 25%, 85% 100%, 0% 70%)' }}
        />
        <span
          className="absolute bottom-6 left-11 w-2.5 h-2 bg-[#E6E1D4]/70 rotate-[18deg]"
          style={{ clipPath: 'polygon(0% 30%, 80% 0%, 100% 75%, 25% 100%)' }}
        />
      </div>

      <div className="relative z-10 space-y-6">{children}</div>
    </div>
  );
}

export function ZoneToggleButton({
  zone,
  selected,
  onToggle,
}: {
  zone: string;
  selected: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={() => {
        playIpodSound('click');
        onToggle();
      }}
      className={`px-3 py-2 min-h-[44px] rounded-lg border text-xs font-bold text-left flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
        selected
          ? 'bg-[#C84B1C] border-[#C84B1C] text-white'
          : 'bg-white/85 border-[#8AA7C4]/80 text-[#141210] hover:bg-white'
      }`}
    >
      <span>{zone}</span>
      {selected && <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.6} />}
    </button>
  );
}
