import React from 'react';
import { Check } from 'lucide-react';
import { playIpodSound } from '../../utils/ipodSounds';

/* -------------------------------------------------------------------------- */
/* Folder Hardware & Clean Quick-Booking Card Containers                      */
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
      style={{ filter: 'drop-shadow(1px 6px 6px rgba(24, 18, 8, 0.36))', ...style }}
    >
      <defs>
        <linearGradient id="paperclip-metal" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="22%" stopColor="#D6DCE6" />
          <stop offset="48%" stopColor="#7A828F" />
          <stop offset="72%" stopColor="#F8F3E6" />
          <stop offset="88%" stopColor="#C8B696" />
          <stop offset="100%" stopColor="#6C727D" />
        </linearGradient>
      </defs>
      {/* Subtle dark chrome under-rim for 3D wire thickness */}
      <path
        d="M17.5 19 L17.5 93 C17.5 105 37.5 105 37.5 93 L37.5 23 C37.5 10 11.5 10 11.5 23 L11.5 87 C11.5 96 29.5 96 29.5 87 L29.5 31"
        stroke="rgba(35, 28, 18, 0.42)"
        strokeWidth="5.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Main polished chrome wire */}
      <path
        d="M17 18 L17 92 C17 104 37 104 37 92 L37 22 C37 9 11 9 11 22 L11 86 C11 95 29 95 29 86 L29 30"
        stroke="url(#paperclip-metal)"
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Specular gleam edge */}
      <path
        d="M16 19 L16 91 C16 102 35.6 102 35.6 91 L35.6 22 C35.6 10.5 11.8 10.5 11.8 22 L11.8 85"
        stroke="rgba(255,255,255,0.88)"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
    </svg>
  );
}

function stripLegacyPaperPadding(className: string): string {
  return className
    .split(/\s+/)
    .filter(
      (token) =>
        token &&
        !/^(?:sm:|md:|lg:)?(?:p|px|py|pt|pb|pl|pr)-/.test(token)
    )
    .join(' ');
}

export function CrinkledNotebookScrap({
  children,
  className = '',
}: {
  children: React.ReactNode;
  variant?: 0 | 1 | 2 | 3 | 4;
  tiltDeg?: number;
  className?: string;
  showPaperclip?: boolean;
}) {
  const layoutClasses = stripLegacyPaperPadding(className);

  return (
    <div
      className={`relative rounded-[24px] bg-white text-[#141311] antialiased border border-black/8 shadow-[0_16px_38px_rgba(0,0,0,0.26)] p-5 sm:p-6 ${layoutClasses}`}
    >
      {children}
    </div>
  );
}

export function WoodWritingDesk({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="relative rounded-[26px] p-4 sm:p-6 pb-20 sm:pb-6 space-y-4 animate-fadeIn overflow-hidden border border-white/10"
      style={{
        background:
          'radial-gradient(circle at 50% 12%, #20222A 0%, #131419 64%, #0B0C0F 100%)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 20px 48px rgba(0,0,0,0.45)',
      }}
    >
      <div className="relative z-10 space-y-4">{children}</div>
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
      className={`px-3.5 py-2.5 min-h-[44px] rounded-xl border text-xs font-bold text-left flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
        selected
          ? 'bg-[#141311] border-[#141311] text-white'
          : 'bg-[#F5F4F0] border-black/8 text-[#141311] hover:bg-[#ECEAE3]'
      }`}
    >
      <span>{zone}</span>
      {selected && <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.6} />}
    </button>
  );
}
