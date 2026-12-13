/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, FastForward, Plus, ShieldCheck, Users, X } from 'lucide-react';
import { SiteSponsor, SiteSponsorAccent } from '../types';
import {
  AD_FREE_PASS_COST_WS,
  SKIP_SINGLE_AD_COST_WS,
} from '../dressup/utils/virtualWallet';

export interface SponsorAccentPalette {
  id: SiteSponsorAccent;
  label: string;
  swatch: string;
  frameBorder: string;
  cornerColor: string;
  badgeBg: string;
  badgeText: string;
  logoBg: string;
  logoText: string;
  glowBg: string;
}

export const SPONSOR_ACCENT_PALETTES: Record<SiteSponsorAccent, SponsorAccentPalette> = {
  gold: {
    id: 'gold',
    label: '24K Gold',
    swatch: 'linear-gradient(135deg, #F7E1A0 0%, #C99636 100%)',
    frameBorder: 'rgba(232, 198, 114, 0.45)',
    cornerColor: '#F3D98B',
    badgeBg: 'rgba(232, 198, 114, 0.16)',
    badgeText: '#F7E1A0',
    logoBg: 'linear-gradient(135deg, #F3D98B 0%, #B88324 100%)',
    logoText: '#14110B',
    glowBg: 'radial-gradient(circle at 18% 50%, rgba(232, 198, 114, 0.16), transparent 60%)',
  },
  cobalt: {
    id: 'cobalt',
    label: 'Cobalt',
    swatch: 'linear-gradient(135deg, #60A5FA 0%, #1D4ED8 100%)',
    frameBorder: 'rgba(96, 165, 250, 0.48)',
    cornerColor: '#93C5FD',
    badgeBg: 'rgba(59, 130, 246, 0.2)',
    badgeText: '#BFDBFE',
    logoBg: 'linear-gradient(135deg, #60A5FA 0%, #1D4ED8 100%)',
    logoText: '#FFFFFF',
    glowBg: 'radial-gradient(circle at 18% 50%, rgba(59, 130, 246, 0.18), transparent 60%)',
  },
  orange: {
    id: 'orange',
    label: 'Solar',
    swatch: 'linear-gradient(135deg, #FB923C 0%, #C2410C 100%)',
    frameBorder: 'rgba(251, 146, 60, 0.48)',
    cornerColor: '#FDBA74',
    badgeBg: 'rgba(234, 88, 12, 0.22)',
    badgeText: '#FED7AA',
    logoBg: 'linear-gradient(135deg, #FB923C 0%, #C2410C 100%)',
    logoText: '#FFFFFF',
    glowBg: 'radial-gradient(circle at 18% 50%, rgba(234, 88, 12, 0.18), transparent 60%)',
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald',
    swatch: 'linear-gradient(135deg, #34D399 0%, #047857 100%)',
    frameBorder: 'rgba(52, 211, 153, 0.45)',
    cornerColor: '#6EE7B7',
    badgeBg: 'rgba(16, 185, 129, 0.2)',
    badgeText: '#A7F3D0',
    logoBg: 'linear-gradient(135deg, #34D399 0%, #047857 100%)',
    logoText: '#052E16',
    glowBg: 'radial-gradient(circle at 18% 50%, rgba(16, 185, 129, 0.17), transparent 60%)',
  },
  rose: {
    id: 'rose',
    label: 'Crimson',
    swatch: 'linear-gradient(135deg, #FB7185 0%, #BE123C 100%)',
    frameBorder: 'rgba(251, 113, 133, 0.46)',
    cornerColor: '#FDA4AF',
    badgeBg: 'rgba(225, 29, 72, 0.22)',
    badgeText: '#FECDD3',
    logoBg: 'linear-gradient(135deg, #FB7185 0%, #BE123C 100%)',
    logoText: '#FFFFFF',
    glowBg: 'radial-gradient(circle at 18% 50%, rgba(225, 29, 72, 0.18), transparent 60%)',
  },
  obsidian: {
    id: 'obsidian',
    label: 'Chrome',
    swatch: 'linear-gradient(135deg, #E2E8F0 0%, #475569 100%)',
    frameBorder: 'rgba(226, 232, 240, 0.36)',
    cornerColor: '#E2E8F0',
    badgeBg: 'rgba(255, 255, 255, 0.14)',
    badgeText: '#F1F5F9',
    logoBg: 'linear-gradient(135deg, #F8FAFC 0%, #94A3B8 100%)',
    logoText: '#0F172A',
    glowBg: 'radial-gradient(circle at 18% 50%, rgba(226, 232, 240, 0.14), transparent 60%)',
  },
};

export function getBrandInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'BR';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] || ''}${words[1][0] || ''}`.toUpperCase();
}

interface SponsorFrameCardProps {
  sponsor: Pick<
    SiteSponsor,
    'brandName' | 'tagline' | 'websiteUrl' | 'badgeText' | 'accentTone' | 'logoDataUrl' | 'slotTier'
  > | null;
  sponsorCount?: number;
  activeIndex?: number;
  onPrev?: () => void;
  onNext?: () => void;
  onBookSlot?: () => void;
  isPreview?: boolean;
}

export function SponsorFrameCard({
  sponsor,
  sponsorCount = 0,
  activeIndex = 0,
  onPrev,
  onNext,
  onBookSlot,
  isPreview = false,
}: SponsorFrameCardProps) {
  const palette = SPONSOR_ACCENT_PALETTES[sponsor?.accentTone || 'gold'] || SPONSOR_ACCENT_PALETTES.gold;
  const safeHref =
    sponsor?.websiteUrl && /^https?:\/\//i.test(sponsor.websiteUrl) ? sponsor.websiteUrl : undefined;

  return (
    <div
      className="relative w-full rounded-xl backdrop-blur-xl px-2.5 sm:px-3 py-1.5 flex items-center gap-2 sm:gap-2.5 overflow-hidden transition-all duration-300"
      style={{
        background: `linear-gradient(180deg, rgba(16, 17, 21, 0.84) 0%, rgba(9, 10, 13, 0.9) 100%)`,
        border: `1px solid ${palette.frameBorder}`,
        boxShadow:
          '0 10px 26px rgba(0, 0, 0, 0.44), inset 0 1px 0 rgba(255, 255, 255, 0.12)',
      }}
    >
      {/* Subtle directional accent sheen inside the frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: palette.glowBg }}
      />

      {/* Precision Frame Corner Ticks */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1 left-1 w-2 h-2 border-t border-l"
        style={{ borderColor: palette.cornerColor }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1 right-1 w-2 h-2 border-t border-r"
        style={{ borderColor: palette.cornerColor }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1 left-1 w-2 h-2 border-b border-l"
        style={{ borderColor: palette.cornerColor }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1 right-1 w-2 h-2 border-b border-r"
        style={{ borderColor: palette.cornerColor }}
      />

      {sponsor ? (
        <>
          {/* Brand Logo or Initials Mark */}
          <div
            className="relative z-10 w-7 h-7 sm:w-8 sm:h-8 rounded-lg shrink-0 overflow-hidden flex items-center justify-center border border-white/20 shadow-sm"
            style={
              sponsor.logoDataUrl
                ? { background: '#0B0C0F' }
                : { background: palette.logoBg, color: palette.logoText }
            }
          >
            {sponsor.logoDataUrl ? (
              <img
                src={sponsor.logoDataUrl}
                alt={sponsor.brandName}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-[12px] sm:text-[13px] font-black tracking-tight">
                {getBrandInitials(sponsor.brandName)}
              </span>
            )}
          </div>

          {/* Brand Copy + Link */}
          <div className="relative z-10 min-w-0 flex-1 text-left">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="px-1.5 py-[1px] rounded-[4px] text-[11px] font-mono font-bold uppercase tracking-[0.14em] shrink-0"
                style={{ background: palette.badgeBg, color: palette.badgeText }}
              >
                {sponsor.badgeText?.trim() || 'SPONSOR'}
              </span>
              {safeHref && !isPreview ? (
                <a
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs sm:text-[13px] font-bold tracking-tight text-white hover:underline truncate inline-flex items-center gap-0.5 min-w-0"
                >
                  <span className="truncate">{sponsor.brandName}</span>
                  <ArrowUpRight className="w-3 h-3 shrink-0 opacity-75" />
                </a>
              ) : (
                <span className="text-xs sm:text-[13px] font-bold tracking-tight text-white truncate">
                  {sponsor.brandName || 'Your Brand Name'}
                </span>
              )}
            </div>
            <p className="text-[12px] sm:text-[13px] text-white/75 truncate leading-tight mt-0.5">
              {sponsor.tagline || 'Your brand tagline appears live here at the top of the main page'}
            </p>
          </div>

          {/* Rotation Controls (only when multiple sponsors are live) */}
          {!isPreview && sponsorCount > 1 && onPrev && onNext && (
            <div className="relative z-10 hidden sm:flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={onPrev}
                aria-label="Previous sponsor"
                className="w-5 h-5 rounded-md bg-white/8 hover:bg-white/18 text-white/75 hover:text-white inline-flex items-center justify-center cursor-pointer border-0 transition-colors"
              >
                <ChevronLeft className="w-3 h-3" strokeWidth={2.4} />
              </button>
              <span className="text-[11px] font-mono tabular-nums text-white/55 px-0.5">
                {activeIndex + 1}/{sponsorCount}
              </span>
              <button
                type="button"
                onClick={onNext}
                aria-label="Next sponsor"
                className="w-5 h-5 rounded-md bg-white/8 hover:bg-white/18 text-white/75 hover:text-white inline-flex items-center justify-center cursor-pointer border-0 transition-colors"
              >
                <ChevronRight className="w-3 h-3" strokeWidth={2.4} />
              </button>
            </div>
          )}

          {/* Book Sponsor Slot CTA */}
          {!isPreview && onBookSlot && (
            <button
              type="button"
              onClick={onBookSlot}
              className="relative z-10 h-7 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/16 text-[12px] font-semibold tracking-tight text-white inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors whitespace-nowrap"
              title="Feature your brand in this top main-page sponsor frame"
            >
              <Plus className="w-3 h-3" strokeWidth={2.4} />
              <span className="hidden sm:inline">Book Slot</span>
              <span className="sm:hidden">Sponsor</span>
            </button>
          )}
        </>
      ) : (
        /* Open Sponsor Frame Ready State */
        <>
          <div
            className="relative z-10 w-7 h-7 sm:w-8 sm:h-8 rounded-lg shrink-0 flex items-center justify-center border border-dashed"
            style={{
              borderColor: palette.frameBorder,
              background: 'rgba(232, 198, 114, 0.08)',
              color: palette.badgeText,
            }}
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.3} />
          </div>
          <div className="relative z-10 min-w-0 flex-1 text-left">
            <div className="flex items-center gap-1.5">
              <span
                className="px-1.5 py-[1px] rounded-[4px] text-[11px] font-mono font-bold uppercase tracking-[0.14em] shrink-0"
                style={{ background: palette.badgeBg, color: palette.badgeText }}
              >
                SPONSOR SLOT
              </span>
              <span className="text-xs font-semibold text-white truncate">
                Official Main Page Frame
              </span>
            </div>
            <p className="text-[12px] text-white/68 truncate leading-tight mt-0.5">
              Feature your brand right here at the top of the page via Book Me
            </p>
          </div>
          {onBookSlot && (
            <button
              type="button"
              onClick={onBookSlot}
              className="relative z-10 h-7 px-2.5 sm:px-3 rounded-lg bg-[#F3D98B] hover:bg-[#FAF0CA] text-[#14110B] text-[12px] font-bold tracking-tight inline-flex items-center gap-1 shrink-0 cursor-pointer border-0 transition-colors whitespace-nowrap shadow-sm"
            >
              <span>Book Slot</span>
              <ArrowUpRight className="w-3 h-3" strokeWidth={2.4} />
            </button>
          )}
        </>
      )}
    </div>
  );
}

interface SiteSponsorFrameSlotProps {
  sponsors: SiteSponsor[];
  heroScrollOpacity: number;
  hidden?: boolean;
  totalSiteVisits?: number;
  availableWs?: number;
  adFreeActive?: boolean;
  adFreeRemainingLabel?: string;
  onSkipSingleAd?: () => boolean;
  onActivateAdFreePass?: () => boolean;
  onBookSponsorSlot: () => void;
}

export const SiteSponsorFrameSlot = React.memo(function SiteSponsorFrameSlot({
  sponsors,
  heroScrollOpacity,
  hidden = false,
  totalSiteVisits,
  availableWs = 0,
  adFreeActive = false,
  adFreeRemainingLabel = '',
  onSkipSingleAd,
  onActivateAdFreePass,
  onBookSponsorSlot,
}: SiteSponsorFrameSlotProps) {
  const activeSponsors = sponsors.filter((s) => s.active !== false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState(false);

  useEffect(() => {
    if (activeIndex >= activeSponsors.length && activeSponsors.length > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, activeSponsors.length]);

  useEffect(() => {
    if (activeSponsors.length <= 1 || paused || hidden) return;
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setActiveIndex((prev) => (prev + 1) % activeSponsors.length);
    }, 8000);
    return () => window.clearInterval(id);
  }, [activeSponsors.length, paused, hidden]);

  if (hidden) return null;

  const currentSponsor = activeSponsors.length > 0 ? activeSponsors[activeIndex % activeSponsors.length] : null;
  const palette =
    SPONSOR_ACCENT_PALETTES[currentSponsor?.accentTone || 'gold'] || SPONSOR_ACCENT_PALETTES.gold;

  return (
    <motion.aside
      data-no-scrub
      aria-label="Official Sponsor Frame"
      initial={{ opacity: 0, y: -10 }}
      animate={{
        opacity: heroScrollOpacity,
        y: (1 - heroScrollOpacity) * -12,
      }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`fixed top-[52px] sm:top-[58px] left-2.5 sm:left-4 lg:left-6 z-20 flex flex-col items-start gap-1 ${
        mobileExpanded
          ? 'w-[min(92vw,340px)] md:w-[264px] lg:w-[292px]'
          : 'w-auto max-w-[146px] md:max-w-none md:w-[264px] lg:w-[292px]'
      }`}
      style={{
        pointerEvents: heroScrollOpacity >= 0.2 ? 'auto' : 'none',
      }}
    >
      {/* Total Site Visits Counter (without live count badge) */}
      {typeof totalSiteVisits === 'number' && totalSiteVisits > 0 && (
        <div
          aria-label="Total site visits"
          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#0F0C0A]/78 backdrop-blur-md border border-white/14 text-[12px] font-mono text-white/85 tabular-nums shadow-[0_4px_12px_rgba(0,0,0,0.3)]"
        >
          <Users className="w-3 h-3 text-[#F3D98B] shrink-0" strokeWidth={2.2} />
          <span className="font-semibold text-white">
            {totalSiteVisits.toLocaleString()}
          </span>
          <span className="text-white/60">visits</span>
        </div>
      )}

      {/* Ad-Free / Skipped State: Keep hero clean and show a tiny non-intrusive status chip */}
      {adFreeActive ? (
        <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#0F1B15]/82 backdrop-blur-md border border-emerald-400/35 text-[12px] font-mono text-emerald-200 tabular-nums shadow-[0_4px_12px_rgba(0,0,0,0.3)]">
          <ShieldCheck className="w-3 h-3 text-emerald-400 shrink-0" />
          <span className="font-semibold">Ad-Free</span>
          {adFreeRemainingLabel && (
            <span className="text-emerald-200/75">· {adFreeRemainingLabel}</span>
          )}
        </div>
      ) : (
        <>
          {/* Mobile (< md): Compact Top-Left Sponsor Chip that stays completely clear of the Hero Model */}
          <AnimatePresence mode="wait">
            {!mobileExpanded && (
              <motion.button
                key="sponsor-chip-collapsed"
                type="button"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                whileTap={{ scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                onClick={() => setMobileExpanded(true)}
                aria-expanded={false}
                aria-label={
                  currentSponsor
                    ? `Expand sponsor ${currentSponsor.brandName}`
                    : 'Expand official sponsor slot'
                }
                className="md:hidden inline-flex items-center gap-1.5 max-w-full px-2 py-1 rounded-lg bg-[#0F0C0A]/82 border text-[12px] font-semibold text-white shadow-[0_4px_14px_rgba(0,0,0,0.34)] cursor-pointer"
                style={{ borderColor: palette.frameBorder }}
              >
                <span
                  className="w-4 h-4 rounded-[5px] shrink-0 flex items-center justify-center text-[9px] font-black overflow-hidden"
                  style={{ background: palette.logoBg, color: palette.logoText }}
                >
                  {currentSponsor?.logoDataUrl ? (
                    <img
                      src={currentSponsor.logoDataUrl}
                      alt={currentSponsor.brandName}
                      className="w-full h-full object-cover"
                    />
                  ) : currentSponsor ? (
                    getBrandInitials(currentSponsor.brandName)
                  ) : (
                    <Plus className="w-2.5 h-2.5" strokeWidth={2.6} />
                  )}
                </span>
                <span className="truncate max-w-[82px]">
                  {currentSponsor ? currentSponsor.brandName : 'Sponsor Slot'}
                </span>
                <ChevronDown className="w-3 h-3 text-white/65 shrink-0" strokeWidth={2.4} />
              </motion.button>
            )}
          </AnimatePresence>

          {/* Full Sponsor Frame Card: Always visible in empty left margin on md+, expandable on mobile */}
          <div className={`${mobileExpanded ? 'block' : 'hidden md:block'} w-full relative space-y-1`}>
            {mobileExpanded && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => setMobileExpanded(false)}
                aria-label="Minimize sponsor slot"
                title="Minimize to view hero"
                className="md:hidden absolute -top-2.5 -right-2 z-30 w-5 h-5 rounded-full bg-[#14110E] border border-white/25 text-white/85 hover:text-white inline-flex items-center justify-center shadow-md cursor-pointer"
              >
                <X className="w-3 h-3" strokeWidth={2.6} />
              </motion.button>
            )}
            <AnimatePresence mode="wait">
              <motion.div
                key={currentSponsor?.sponsorId || 'empty-sponsor'}
                initial={{ opacity: 0, y: 6, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.985 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              >
                <SponsorFrameCard
                  sponsor={currentSponsor}
                  sponsorCount={activeSponsors.length}
                  activeIndex={activeIndex}
                  onPrev={() =>
                    setActiveIndex((prev) => (prev - 1 + activeSponsors.length) % activeSponsors.length)
                  }
                  onNext={() => setActiveIndex((prev) => (prev + 1) % activeSponsors.length)}
                  onBookSlot={onBookSponsorSlot}
                />
              </motion.div>
            </AnimatePresence>

            {/* Spend Virtual W's to Skip Ad / Go Ad-Free */}
            {(onSkipSingleAd || onActivateAdFreePass) && (
              <div className="flex items-center justify-between gap-1 px-0.5">
                {onSkipSingleAd && (
                  <button
                    type="button"
                    onClick={() => onSkipSingleAd()}
                    title={`Spend ${SKIP_SINGLE_AD_COST_WS} W's to skip this ad (Balance: ${availableWs.toLocaleString()} W's)`}
                    className="h-6 px-2 rounded-md bg-[#0F0C0A]/80 hover:bg-[#1E1914] border border-white/15 text-[11px] font-mono font-semibold text-white/85 hover:text-white inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <FastForward className="w-2.5 h-2.5 text-[#F3D98B]" />
                    <span>Skip Ad · {SKIP_SINGLE_AD_COST_WS} W&apos;s</span>
                  </button>
                )}
                {onActivateAdFreePass && (
                  <button
                    type="button"
                    onClick={() => onActivateAdFreePass()}
                    title={`Spend ${AD_FREE_PASS_COST_WS} W's for 24h Ad-Free across the whole site (Balance: ${availableWs.toLocaleString()} W's)`}
                    className="h-6 px-2 rounded-md bg-[#0F0C0A]/80 hover:bg-[#1E1914] border border-[#F3D98B]/30 text-[11px] font-mono font-semibold text-[#F3D98B] hover:text-[#FFF3C4] inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <span>24h Ad-Free · {AD_FREE_PASS_COST_WS} W&apos;s</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </motion.aside>
  );
});
