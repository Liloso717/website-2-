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
