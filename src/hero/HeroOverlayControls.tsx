/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AnimatePresence, motion } from 'motion/react';
import { RotateCcw, ScanSearch, Wifi, ZoomIn, ZoomOut } from 'lucide-react';
import { playIpodSound } from '../utils/ipodSounds';

type Haptic = (pattern?: number | number[]) => void;

/** Low-bandwidth toggle between the static poster and the 360° video. */
export function DataSaverToggle({
  visible,
  mobileMenuOpen,
  heroScrollOpacity,
  effectivePosterOnly,
  onToggle,
}: {
  visible: boolean;
  mobileMenuOpen: boolean;
  heroScrollOpacity: number;
  effectivePosterOnly: boolean;
  onToggle: () => void;
}) {
  if (!visible) return null;
  return (
    <div
      className="fixed top-[66px] right-4 sm:right-6 z-10 pointer-events-none transition-all duration-200"
      style={{
        opacity: mobileMenuOpen ? 0 : heroScrollOpacity,
        transform: `translateY(${(1 - heroScrollOpacity) * -16}px)`,
        pointerEvents: !mobileMenuOpen && heroScrollOpacity >= 0.2 ? 'auto' : 'none',
      }}
    >
      <button
        type="button"
        onClick={onToggle}
        className="min-h-[44px] px-3 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 text-[12px] font-mono text-white/80 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
        title="Switch between Static Poster (Data Saver) and 360° Video"
      >
        <Wifi className="w-3 h-3" strokeWidth={2.2} />
        <span>{effectivePosterOnly ? 'Poster' : '360°'}</span>
      </button>
    </div>
  );
}

/** Compact "Specs" pill that expands into zoom controls when the hero is zoomed. */
export function HeroZoomPill({
  visible,
  topOffset,
  heroZoom,
  isHeroInViewport,
  focusHeroSpecsZoom,
  stepHeroZoom,
  resetHeroZoom,
  triggerHaptic,
}: {
  visible: boolean;
  topOffset: string;
  heroZoom: number;
  isHeroInViewport: boolean;
  focusHeroSpecsZoom: () => void;
  stepHeroZoom: (delta: number) => void;
  resetHeroZoom: () => void;
  triggerHaptic: Haptic;
}) {
  if (!visible) return null;
  const zoomed = heroZoom > 1.05;
  return (
    <div
      data-no-scrub
      className="fixed right-3 sm:right-5 z-20 transition-all duration-200"
      style={{
        top: topOffset,
        opacity: zoomed ? 1 : isHeroInViewport ? 0.9 : 0,
        pointerEvents: zoomed || isHeroInViewport ? 'auto' : 'none',
      }}
    >
      {!zoomed ? (
        <button
          type="button"
          onClick={() => {
            focusHeroSpecsZoom();
            triggerHaptic(8);
          }}
          aria-label="Zoom in on 1080p hero specs"
          title="Zoom in on 1080p Specs (or double-tap / pinch)"
          className="crystal-mini-bar min-h-[44px] px-3 rounded-full text-[12px] font-bold tracking-tight text-slate-800 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer hover:scale-[1.04] active:scale-[0.96] transition-transform"
        >
          <ScanSearch className="w-3 h-3 text-[#E8531E] shrink-0" strokeWidth={2.3} />
          <span>Specs</span>
        </button>
      ) : (
        <div className="crystal-mini-bar inline-flex items-center gap-0.5 p-0.5 rounded-full">
          <button
            type="button"
            onClick={() => {
              stepHeroZoom(-0.5);
              triggerHaptic(6);
            }}
            disabled={heroZoom <= 1.01}
            aria-label="Zoom out hero view"
            title="Zoom Out"
            className="w-11 h-11 rounded-full inline-flex items-center justify-center text-slate-700 hover:bg-white/80 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
          >
            <ZoomOut className="w-3 h-3" strokeWidth={2.3} />
          </button>

          <button
            type="button"
            onClick={() => {
              focusHeroSpecsZoom();
              triggerHaptic(8);
            }}
            aria-label="Reset hero zoom"
            title="Tap to reset to 1.0× (drag to pan)"
            className="crystal-btn-orange text-white min-h-[44px] px-3 rounded-full text-[12px] font-bold tracking-tight inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{heroZoom.toFixed(1)}×</span>
          </button>

          <button
            type="button"
            onClick={() => {
              stepHeroZoom(0.5);
              triggerHaptic(6);
            }}
            disabled={heroZoom >= 3.45}
            aria-label="Zoom in hero view"
            title="Zoom In (up to 3.5×)"
            className="w-11 h-11 rounded-full inline-flex items-center justify-center text-slate-700 hover:bg-white/80 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
          >
            <ZoomIn className="w-3 h-3" strokeWidth={2.3} />
          </button>

          <button
            type="button"
            onClick={() => {
              playIpodSound('menu');
              resetHeroZoom();
              triggerHaptic(6);
            }}
            aria-label="Reset hero zoom to 1x"
            title="Reset Zoom"
            className="w-11 h-11 rounded-full inline-flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-white/80 transition-colors cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3 h-3" strokeWidth={2.3} />
          </button>
        </div>
      )}
    </div>
  );
}

/** Floating tap-to-play / booking confirmation toast. */
export function MusicToast({ toast }: { toast: { message: string; sub?: string } | null }) {
  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={`${toast.message}-${toast.sub || ''}`}
          initial={{ opacity: 0, y: -16, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -12, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 420, damping: 28 }}
          className="fixed top-[58px] sm:top-20 left-1/2 -translate-x-1/2 z-[70] pointer-events-none max-w-[calc(100vw-24px)]"
        >
          <div className="crystal-toast flex items-center gap-2 px-4 py-2 rounded-full max-w-full">
            <span className="text-xs font-semibold text-[#E8531E] whitespace-nowrap shrink-0">
              {toast.message}
            </span>
            {toast.sub && (
              <>
                <span className="text-slate-300 shrink-0">·</span>
                <span className="text-xs text-slate-600 font-medium max-w-[160px] sm:max-w-[230px] truncate">
                  {toast.sub}
                </span>
              </>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
