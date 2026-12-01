import type { Dispatch, SetStateAction, RefObject } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  Disc3,
  Aperture,
  Calendar,
  CalendarDays,
  Trophy,
  UserCheck,
  ShoppingBag,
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
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[48%] bg-gradient-to-t from-black/75 via-black/28 to-transparent lg:inset-y-0 lg:right-auto lg:w-[46%] lg:h-full lg:bg-gradient-to-r lg:from-black/70 lg:via-black/24 to-transparent"
          style={{
            opacity: isMobileScreen && isRotatingHeroMobile ? 0.06 : heroScrollOpacity,
            willChange: 'opacity',
          }}
        />
        <div className="hero-foreground-parallax relative z-10 w-full max-w-[calc(100%-74px)] sm:max-w-[calc(100%-118px)] md:max-w-[430px] lg:max-w-[385px] xl:max-w-[430px]">
          <div
            ref={heroForegroundRef}
            className="w-full"
            style={{
              opacity: isMobileScreen && isRotatingHeroMobile ? 0.06 : heroScrollOpacity,
              pointerEvents:
                (isMobileScreen && isRotatingHeroMobile ? 0.06 : heroScrollOpacity) < 0.15
                  ? 'none'
                  : 'auto',
              willChange: 'opacity',
            }}
          >
            {/* Quiet Kicker */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
              className="mb-1.5 sm:mb-2 pointer-events-none select-none text-[10.5px] sm:text-[11px] font-mono tracking-[0.16em] text-[var(--scheme-accent-hover)]/85"
            >
              Nashville · Rap &amp; Pop
            </motion.div>

            {/* Headline */}
            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none select-none mb-2 text-white font-medium tracking-tight drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)]"
              style={{
                fontSize: 'clamp(22px, 4vw, 40px)',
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
              className="text-white/85 mb-3.5 sm:mb-5 drop-shadow-[0_2px_16px_rgba(0,0,0,0.85)] max-w-[34ch]"
              style={{
                fontSize: 'clamp(12px, 2.2vw, 15.5px)',
                lineHeight: 1.45,
                minHeight: '36px',
              }}
            >
              <HeroTypewriterText text={heroPrompt} speed={38} startDelay={600} />
            </motion.p>

            {/* Hero Actions — cleanly spaced with fluid Motion spring press/hover */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{
                opacity: pillsVisible ? heroScrollOpacity : 0,
                y: pillsVisible ? (1 - heroScrollOpacity) * -8 : 10,
              }}
              transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <motion.button
                  whileHover={{ y: -2, scale: 1.03 }}
                  whileTap={{ scale: 0.95 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 24 }}
                  onClick={() => handleNavClick('bio')}
                  type="button"
                  className="toy-btn toy-tan h-9 px-3.5 rounded-full text-[11.5px] sm:text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3E4CD]"
                >
                  <UserCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} />
                  <span>Artist Bio</span>
                </motion.button>

                <motion.button
                  whileHover={{ y: -2, scale: 1.03 }}
                  whileTap={{ scale: 0.95 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 24 }}
                  onClick={() => handleNavClick('music')}
                  type="button"
                  className="toy-btn toy-orange h-9 px-3.5 rounded-full text-[11.5px] sm:text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3E4CD]"
                >
                  <Disc3 className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} />
                  <span>Stream Music</span>
                </motion.button>

                <motion.button
                  whileHover={{ y: -2, scale: 1.03 }}
                  whileTap={{ scale: 0.95 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 24 }}
                  onClick={() => handleNavClick('calendar')}
                  type="button"
                  className="toy-btn toy-sand h-9 px-3.5 rounded-full text-[11.5px] sm:text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3E4CD]"
                >
                  <CalendarDays className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} />
                  <span>Live Calendar</span>
                </motion.button>

                <motion.button
                  whileHover={{ y: -2, scale: 1.03 }}
                  whileTap={{ scale: 0.95 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 24 }}
                  onClick={() => handleNavClick('Lookbook')}
                  type="button"
                  className="toy-btn toy-copper h-9 px-3.5 rounded-full text-[11.5px] sm:text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3E4CD]"
                >
                  <Aperture className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} />
                  <span>Photo &amp; Visuals</span>
                </motion.button>

                <motion.button
                  whileHover={{ y: -2, scale: 1.03 }}
                  whileTap={{ scale: 0.95 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 24 }}
                  onClick={() => {
                    setOpenBagDrawerOnShop(false);
                    handleNavClick('shop');
                  }}
                  type="button"
                  className="toy-btn toy-brown h-9 px-3.5 rounded-full text-[11.5px] sm:text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3E4CD]"
                >
                  <ShoppingBag className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} />
                  <span>Merch</span>
                </motion.button>

                <motion.button
                  whileHover={{ y: -2, scale: 1.03 }}
                  whileTap={{ scale: 0.95 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 24 }}
                  onClick={() => handleNavClick('club')}
                  type="button"
                  className="toy-btn toy-navy h-9 px-3.5 rounded-full text-[11.5px] sm:text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3E4CD]"
                >
                  <Trophy className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} />
                  <span>The WClub Biggs VIP</span>
                </motion.button>

                <motion.button
                  whileHover={{ y: -2, scale: 1.03 }}
                  whileTap={{ scale: 0.95 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 24 }}
                  onClick={() => handleNavClick('tour')}
                  type="button"
                  className="toy-btn toy-teal h-9 px-3.5 rounded-full text-[11.5px] sm:text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <Calendar className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} />
                  <span>Book Me</span>
                </motion.button>
              </div>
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
      </div>
    </main>
  );
}
