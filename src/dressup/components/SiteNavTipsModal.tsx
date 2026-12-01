import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Compass,
  HelpCircle,
  Keyboard,
  MousePointerClick,
  RotateCw,
  ShoppingBag,
  Sparkles,
  Tag,
  Trophy,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { StageFormation } from './FitQueueStage';
import { soundEngine } from '../utils/sound';
import { useHaptics } from '../hooks/useHaptics';

export type StudioModeKey = 'rack' | 'queue' | 'lookbook';

interface TipItem {
  title: string;
  detail: string;
  badge?: string;
}

const MODE_TIPS: Record<
  StudioModeKey,
  {
    title: string;
    subtitle: string;
    tips: TipItem[];
  }
> = {
  rack: {
    title: '3D Order Rack',
    subtitle:
      'Live garment conveyor holding clear poly sleeves, purchased pieces inside, and attached order hang-tags.',
    tips: [
      {
        title: 'Spin & Glide the Conveyor',
        detail:
          'Drag left or right across the 3D rack, scroll your mouse wheel, or press Left / Right Arrow keys to glide between orders.',
        badge: '← / →',
      },
      {
        title: 'Inspect Sleeves & Hang-Tags',
        detail:
          'Click any clear garment sleeve to inspect the clothing inside, or click its mint-green hang-tag to zoom in and read the order stamp.',
        badge: 'Click',
      },
      {
        title: 'Filter by Fulfillment Stage',
        detail:
          'Use the 3-stage tabs in the bottom dock to filter orders by Placed & Processed, Shipped & In Transit, or Out & Delivered.',
      },
      {
        title: 'Track & Restyle Any Order',
        detail:
          'Tap the green ticket summary bar (or Track Order) to open the live shipping timeline, or click Style Fit to load its pieces into Dress Up.',
      },
    ],
  },
  queue: {
    title: 'Dress Up Fit Check',
    subtitle:
      'Interactive phygital styling studio where Mrbiggs717o models partner brands on demand.',
    tips: [
      {
        title: '360° Turntable Rotation',
        detail:
          'Tap or drag the brushed-chrome pedestal under the model (or click Rotate in the bottom bar) to inspect all 6 turnaround angles.',
      },
      {
        title: 'Wardrobe Filters & Pose Library',
        detail:
          'Open the Wardrobe drawer to filter by Brand, Price, Drip Score, and Aura, switch static Y2K poses, or drag items directly onto the model.',
      },
      {
        title: 'Turntable Studio & Live Runway Lineup',
        detail:
          'Switch between the 360° Turntable and the live Runway Lineup in the bottom bar. Watch models walk down the catwalk, pause or spin 360°, and shop full outfits or individual pieces directly from the show.',
        badge: '← / →',
      },
      {
        title: 'Shop IRL & Print Signed Receipt',
        detail:
          'Click Shop Fit in the bottom-right to open the partner affiliate storefront, or switch to IRL Receipt to sign and hang your order on the 3D Rack.',
      },
    ],
  },
  lookbook: {
    title: 'Editorial Lookbook & Closet',
    subtitle:
      'Two-page archive spread pairing a full-bleed hero look on the left with the 12-look contact sheet on the right.',
    tips: [
      {
        title: 'Browse & Flip Spreads',
        detail:
          'Tap any standing figure on the right contact sheet to preview it full-size, swipe the hero on mobile, or press Left / Right Arrows.',
        badge: '← / →',
      },
      {
        title: 'Style, Shop, or Remix Links',
        detail:
          'Use Style to load a look and its pose into Dress Up, Shop to jump directly to IRL checkout, or the Link button to copy a shareable remix URL.',
      },
      {
        title: 'Save & Vote in Archive',
        detail:
          'Switch between Autumn / Winter 26 and Saved Closet in the top-right header, tap Save Fit to archive your current look, and vote with the flame icon.',
      },
    ],
  },
};

const KEYBOARD_SHORTCUTS: { keys: string; action: string }[] = [
  { keys: '1', action: 'Switch to 3D Order Rack' },
  { keys: '2', action: 'Switch to Dress Up Fit Check' },
  { keys: '3', action: 'Switch to Editorial Lookbook' },
  { keys: '← / →', action: 'Step orders, Runway Lineup looks, or Lookbook spreads' },
  { keys: '?', action: 'Open or close Navigation & Tips guide' },
  { keys: 'Esc', action: 'Zoom out of rack close-up or close any open modal' },
];

interface SiteNavTipsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentMode: StudioModeKey;
  onNavigateMode: (mode: StudioModeKey) => void;
  showTipBar: boolean;
  onToggleTipBar: () => void;
}

export const SiteNavTipsModal: React.FC<SiteNavTipsModalProps> = ({
  isOpen,
  onClose,
  currentMode,
  onNavigateMode,
  showTipBar,
  onToggleTipBar,
}) => {
  const haptics = useHaptics();
  const [activeTab, setActiveTab] = useState<StudioModeKey | 'shortcuts'>(
    currentMode
  );

  useEffect(() => {
    if (isOpen) {
      setActiveTab(currentMode);
    }
  }, [isOpen, currentMode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handleJump = (mode: StudioModeKey) => {
    soundEngine.playTick();
    haptics.triggerTap();
    onNavigateMode(mode);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          role="dialog"
          aria-modal="true"
          aria-label="Site navigation and tips guide"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-[120] bg-[#0F172A]/45 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="w-full max-w-[640px] max-h-[90dvh] rounded-3xl bg-white border border-slate-200/90 shadow-[0_24px_64px_rgba(15,23,42,0.28)] overflow-hidden flex flex-col text-[#0F172A]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200/80 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-2xl bg-[#0F172A] text-white flex items-center justify-center shrink-0">
                  <Compass className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display font-extrabold text-base sm:text-lg leading-tight tracking-tight truncate">
                    Site Navigation &amp; Tips
                  </h2>
                  <p className="text-xs text-slate-500 truncate">
                    Quick guide for navigating the 3D Rack, Dress Up Studio &amp; Lookbook
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playTick();
                  haptics.triggerTap();
                  onClose();
                }}
                aria-label="Close navigation guide"
                className="w-9 h-9 rounded-full border border-slate-200 hover:border-slate-400 hover:bg-slate-50 flex items-center justify-center text-slate-600 hover:text-slate-900 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mode Tab Switcher */}
            <div className="px-5 pt-3 pb-2 border-b border-slate-100 shrink-0">
              <div
                role="tablist"
                aria-label="Navigation tip sections"
                className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 overflow-x-auto no-scrollbar max-w-full"
              >
                {(
                  [
                    { id: 'rack' as const, label: 'Order Rack', icon: Tag },
                    { id: 'queue' as const, label: 'Dress Up', icon: Sparkles },
                    { id: 'lookbook' as const, label: 'Lookbook', icon: Trophy },
                    {
                      id: 'shortcuts' as const,
                      label: 'Shortcuts',
                      icon: Keyboard,
                    },
                  ]
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        soundEngine.playTick();
                        haptics.triggerTap();
                        setActiveTab(tab.id);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'bg-white text-[#0F172A] shadow-xs'
                          : 'text-slate-600 hover:text-[#0F172A]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 min-h-0 overflow-y-auto sims4-scroll px-5 py-4">
              {activeTab === 'shortcuts' ? (
                <div className="space-y-3">
                  <div>
                    <h3 className="font-display font-bold text-sm text-[#0F172A]">
                      Keyboard &amp; Touch Gestures
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Use keyboard shortcuts on desktop or swipe &amp; drag directly on mobile touchscreens.
                    </p>
                  </div>

                  <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-2xl overflow-hidden">
                    {KEYBOARD_SHORTCUTS.map((row) => (
                      <div
                        key={row.keys}
                        className="flex items-center justify-between gap-4 px-3.5 py-2.5 bg-white"
                      >
                        <span className="text-xs text-slate-700 font-medium">
                          {row.action}
                        </span>
                        <kbd className="font-mono-tabular text-[11px] font-bold px-2 py-1 rounded-md bg-slate-100 border border-slate-200 text-[#0F172A] shrink-0">
                          {row.keys}
                        </kbd>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                    <div className="rounded-xl bg-[#FAF3E1]/80 border border-[#1E1B18]/15 p-3">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#1B1815]">
                        <MousePointerClick className="w-3.5 h-3.5 text-[#0D2F8A]" />
                        <span>Drag &amp; Drop</span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#5E5242]">
                        Drag pieces from the Wardrobe or bottom Hang-Tag Rail straight onto the model.
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#FAF3E1]/80 border border-[#1E1B18]/15 p-3">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#1B1815]">
                        <RotateCw className="w-3.5 h-3.5 text-[#0D2F8A]" />
                        <span>360° Pedestal</span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#5E5242]">
                        Drag horizontally across the turntable disc to rotate through all 6 angles.
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#FAF3E1]/80 border border-[#1E1B18]/15 p-3">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#1B1815]">
                        <ShoppingBag className="w-3.5 h-3.5 text-[#0D2F8A]" />
                        <span>IRL Checkout</span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#5E5242]">
                        Click Shop Fit to buy partner pieces or print a signed receipt onto the 3D Order Rack.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display font-extrabold text-base text-[#0F172A]">
                        {MODE_TIPS[activeTab].title}
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                        {MODE_TIPS[activeTab].subtitle}
                      </p>
                    </div>

                    {activeTab !== currentMode && (
                      <button
                        type="button"
                        onClick={() => handleJump(activeTab)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0"
                      >
                        <span>Go Here</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <ol className="divide-y divide-slate-100 border border-slate-200/80 rounded-2xl overflow-hidden">
                    {MODE_TIPS[activeTab].tips.map((tip, idx) => (
                      <li
                        key={tip.title}
                        className="px-4 py-3 bg-white flex items-start gap-3"
                      >
                        <span className="font-mono-tabular text-[11px] font-bold text-slate-400 pt-0.5 shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="text-xs sm:text-[13px] font-bold text-[#0F172A]">
                              {tip.title}
                            </h4>
                            {tip.badge && (
                              <kbd className="font-mono-tabular text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-600 shrink-0">
                                {tip.badge}
                              </kbd>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                            {tip.detail}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>

            {/* Footer: Quick Tip Bar Toggle + Done CTA */}
            <div className="px-5 py-3 border-t border-slate-200/80 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showTipBar}
                  onChange={() => {
                    soundEngine.playTick();
                    haptics.triggerTap();
                    onToggleTipBar();
                  }}
                  className="w-4 h-4 accent-[#0F172A] rounded cursor-pointer"
                />
                <span>Show quick nav tip bar</span>
              </label>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playTick();
                  haptics.triggerTap();
                  onClose();
                }}
                className="px-4 py-2 rounded-full bg-[#1B1815] hover:bg-[#0D2F8A] text-[#FFFDF7] text-xs font-bold whitespace-nowrap transition-colors cursor-pointer"
              >
                Got It
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface ContextNavTipProps {
  studioMode: StudioModeKey;
  stageFormation: StageFormation;
  isWardrobeOpen: boolean;
  onOpenGuide: () => void;
  onDismiss: () => void;
}

export const ContextNavTip: React.FC<ContextNavTipProps> = ({
  studioMode,
  stageFormation,
  isWardrobeOpen,
  onOpenGuide,
  onDismiss,
}) => {
  let tipText =
    'Drag the 3D conveyor or press ← / → to browse orders · Click any garment sleeve or mint tag to inspect close-up.';
  if (studioMode === 'queue') {
    if (stageFormation === 'rollcall') {
      tipText =
        'Watch models walk the runway & shop the full outfit · Tap any queued look to send them down the catwalk, or tap the model to spin 360°.';
    } else if (isWardrobeOpen) {
      tipText =
        'Filter pieces by brand, price, Drip, or Aura · Tap or drag items onto the model, or open Pose Library for static Y2K stances.';
    } else {
      tipText =
        'Tap or drag the chrome turntable to spin 360° · Drag the stage to preview preset fits, or tap Shop Fit to buy IRL.';
    }
  } else if (studioMode === 'lookbook') {
    tipText =
      'Tap any figure on the right to preview full-size · Swipe the hero or press ← / → to flip spreads, then click Style or Shop.';
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="shrink-0 flex items-center justify-between gap-2 px-3 py-1 rounded-xl text-[11px] leading-snug bg-[#FFFDF7]/85 border border-[#0D2F8A]/22 text-[#0D2F8A] transition-colors"
    >
      <div className="flex items-center gap-2 min-w-0">
        <HelpCircle
          className="w-3.5 h-3.5 shrink-0 text-[#0D2F8A]"
          aria-hidden="true"
        />
        <span className="truncate">{tipText}</span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenGuide}
          className="font-bold whitespace-nowrap hover:underline cursor-pointer text-[#061D5C]"
        >
          All Tips
        </button>
        <span aria-hidden="true" className="opacity-35">
          ·
        </span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Hide navigation tip bar"
          className="w-5 h-5 rounded-full hover:bg-black/5 flex items-center justify-center opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
        >
          <X className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};
