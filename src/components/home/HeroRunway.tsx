import type { Dispatch, SetStateAction, RefObject } from 'react';
import { motion } from 'motion/react';
import {
  Aperture,
  Building2,
  Calendar,
  CalendarDays,
  Check,
  Disc3,
  ShoppingBag,
  Trophy,
  UserCheck,
} from 'lucide-react';
import { BIZ_CONTACT } from '../../services/community';
import type { ModalType } from '../../types';
import { HeroTypewriterText } from '../HeroTypewriterText';

export interface HeroRunwayProps {
  copiedKey: string | null;
  handleNavClick: (sectionName: Exclude<ModalType, null>) => void;
  heroForegroundRef: RefObject<HTMLDivElement | null>;
  heroPrompt: string;
  heroScrimRef: RefObject<HTMLDivElement | null>;
  heroScrollOpacity: number;
  heroSectionRef: RefObject<HTMLElement | null>;
  heroZoom: number;
  isMobileScreen: boolean;
  isRotatingHeroMobile: boolean;
  pillsVisible: boolean;
  setOpenBagDrawerOnShop: Dispatch<SetStateAction<boolean>>;
}

interface HeroButtonItem {
  id: Exclude<ModalType, null>;
  label: string;
  toneClass: string;
  Icon: typeof ShoppingBag;
}

const HERO_COLORFUL_BUTTONS: HeroButtonItem[] = [
  {
    id: 'bio',
    label: 'Artist Bio',
    toneClass: 'toy-teal',
    Icon: UserCheck,
  },
  {
    id: 'music',
    label: 'Stream Music',
    toneClass: 'toy-orange',
    Icon: Disc3,
  },
  {
    id: 'calendar',
    label: 'Live Calendar',
    toneClass: 'toy-tan',
    Icon: CalendarDays,
  },
  {
    id: 'shop',
    label: 'Merch',
    toneClass: 'toy-sand',
    Icon: ShoppingBag,
  },
  {
    id: 'Lookbook',
    label: 'Photo & Visuals',
    toneClass: 'toy-brown',
    Icon: Aperture,
  },
  {
    id: 'room',
    label: '3D House',
    toneClass: 'toy-turquoise',
    Icon: Building2,
  },
  {
    id: 'club',
    label: 'The WClub Biggs VIP',
    toneClass: 'toy-turquoise',
    Icon: Trophy,
  },
  {
    id: 'tour',
    label: 'Book Me',
    toneClass: 'toy-copper',
    Icon: Calendar,
  },
];

export function HeroRunway({
  copiedKey,
  handleNavClick,
  heroForegroundRef,
  heroPrompt,
  heroScrimRef,
  heroScrollOpacity,
  heroSectionRef,
  heroZoom,
  isMobileScreen,
  isRotatingHeroMobile,
  pillsVisible,
  setOpenBagDrawerOnShop,
}: HeroRunwayProps) {
  const effectiveOpacity =
    isMobileScreen && isRotatingHeroMobile ? 0.06 : heroScrollOpacity;

  return (
    <main
      ref={heroSectionRef}
      className={`relative min-h-[170dvh] sm:min-h-[180dvh] w-full ${
        heroZoom > 1.05
          ? 'cursor-move'
          : 'cursor-grab active:cursor-grabbing'
      }`}
      style={{
        zIndex: 1,
        touchAction: heroZoom > 1.05 ? 'none' : undefined,
      }}
    >
      <div className="sticky top-0 min-h-[100dvh] h-[100dvh] w-full flex flex-col justify-end pt-16 pb-[calc(92px+env(safe-area-inset-bottom))] sm:pb-[98px] lg:justify-center lg:pb-24 px-4 sm:px-8 lg:px-14 overflow-hidden">
        {/* Soft Directional Readability Scrim — direct GPU opacity update on scroll */}
        <div
          ref={heroScrimRef}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[76%] sm:h-[52%] bg-gradient-to-t from-black/78 via-black/50 sm:via-black/32 to-transparent lg:inset-y-0 lg:right-auto lg:w-[46%] lg:h-full lg:bg-gradient-to-r lg:from-black/70 lg:via-black/24 to-transparent"
          style={{
            opacity: effectiveOpacity,
            willChange: 'opacity',
          }}
        />

        <div
          ref={heroForegroundRef}
          className="hero-foreground-parallax relative z-10 w-full max-w-[calc(100%-54px)] sm:max-w-[calc(100%-118px)] md:max-w-[460px] lg:max-w-[450px] xl:max-w-[490px]"
          style={{
            opacity: effectiveOpacity,
            pointerEvents: effectiveOpacity < 0.15 ? 'none' : 'auto',
            willChange: 'opacity',
          }}
        >
          {/* Quiet Kicker */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            className="mb-1.5 sm:mb-2 pointer-events-none select-none flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] sm:text-[13px] font-mono tracking-[0.12em] text-[var(--scheme-accent-hover)] [text-shadow:0_1px_2px_rgba(0,0,0,0.9),0_0_10px_rgba(0,0,0,0.75)]"
          >
            <span>Nashville · Rap &amp; Pop</span>
            <span className="text-white/40">·</span>
            <span className="text-white/90 font-semibold">Official Site</span>
          </motion.div>

          {/* Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none select-none mb-2 text-white font-medium tracking-tight [text-shadow:0_1px_3px_rgba(0,0,0,0.7),0_0_14px_rgba(0,0,0,0.6)]"
            style={{
              fontSize: 'clamp(21px, 5.4vw, 40px)',
              lineHeight: 1.12,
              textWrap: 'balance',
            }}
          >
            Welcome to{' '}
            <span className="font-editorial italic font-semibold text-[var(--scheme-accent-hover)]">
              Thewclubbiggs
            </span>
          </motion.h1>

          {/* Typewriter Subtitle */}
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.46, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
            className="text-white/95 mb-3 sm:mb-5 [text-shadow:0_1px_2px_rgba(0,0,0,0.85),0_0_10px_rgba(0,0,0,0.7)] max-w-[32ch]"
            style={{
              fontSize: 'clamp(12px, 3vw, 15.5px)',
              lineHeight: 1.45,
              minHeight: '34px',
            }}
          >
            <HeroTypewriterText text={heroPrompt} speed={38} startDelay={600} />
          </motion.p>

          {/* Colorful Glossy Main Page Buttons */}
          <motion.div
            data-no-scrub
            initial={{ opacity: 0, y: 12 }}
            animate={{
              opacity: pillsVisible ? heroScrollOpacity : 0,
              y: pillsVisible ? (1 - heroScrollOpacity) * -8 : 10,
            }}
            transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
            className="pt-0.5 flex flex-wrap items-center gap-1.5 sm:gap-2"
          >
            {HERO_COLORFUL_BUTTONS.map(({ id, label, toneClass, Icon }) => (
              <button
                key={`${id}-${label}`}
                type="button"
                onClick={() => {
                  setOpenBagDrawerOnShop(false);
                  handleNavClick(id);
                }}
                className={`toy-btn ${toneClass} min-h-[36px] sm:min-h-[42px] px-2.5 sm:px-3.5 rounded-full text-[13px] sm:text-[13px] font-bold tracking-tight inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap cursor-pointer`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={2.4} />
                <span>{label}</span>
              </button>
            ))}
          </motion.div>

          {/* Copied Notification Toast */}
          <div
            className={`mt-3 transition-all duration-300 text-xs tracking-wide text-white/90 flex items-center gap-1.5 ${
              copiedKey === 'email' || copiedKey === 'site-share'
                ? 'opacity-100 translate-y-0'
                : 'opacity-0 -translate-y-1 pointer-events-none h-0 overflow-hidden'
            }`}
          >
            <Check className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              {copiedKey === 'site-share'
                ? 'Copied Thewclubbiggs® share link to clipboard'
                : `Copied ${BIZ_CONTACT.email} to clipboard`}
            </span>
          </div>
        </div>
      </div>
    </main>
  );
}
