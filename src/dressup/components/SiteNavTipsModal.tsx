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
import { soundEngine } from '../utils/sound';
import { useHaptics } from '../hooks/useHaptics';
import type { StudioModeKey } from './ContextNavTip';

export type { StudioModeKey };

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
    title: 'Editorial Lookbook, Closet & Saved Locker',
    subtitle:
      'Two-page archive spread pairing a full-bleed hero look on the left with the contact sheet and your Saved Locker item bag on the right.',
    tips: [
      {
        title: 'Browse & Flip Spreads',
        detail:
          'Tap any standing figure on the right contact sheet to preview it full-size, swipe the hero on mobile, or press Left / Right Arrows.',
        badge: '← / →',
      },
      {
        title: 'Style or Pack Into Saved Locker',
        detail:
          'Use Style to load a look and its pose into Dress Up, Save to Locker to drop individual pieces into your personal item bag, or copy a shareable remix link.',
      },
      {
        title: 'Manage Your Saved Locker Bag',
        detail:
          'Open the Saved Locker tab inside Lookbook to browse, add, or remove individual items and try your entire locker bag on the 3D model.',
      },
    ],
  },
};

const KEYBOARD_SHORTCUTS: { keys: string; action: string }[] = [
  { keys: '1', action: 'Switch to 3D Order Rack' },
  { keys: '2', action: 'Switch to Dress Up Fit Check' },
  { keys: '3', action: 'Switch to Lookbook & Saved Locker' },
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
            className="w-full max-w-[640px] max-h-[90dvh] rounded-2xl bg-[#FAF3E1] border-2 border-[#1E1B18] shadow-[6px_6px_0_#1E1B18] overflow-hidden flex flex-col text-[#1B1815]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-5 py-4 bg-[#FAF3E1] border-b-2 border-[#1E1B18]/15 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-[10px] bg-[#FFD23F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[#1B1815] flex items-center justify-center shrink-0">
                  <Compass className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display font-extrabold text-base sm:text-lg leading-tight tracking-tight truncate text-[#1B1815]">
                    Site Navigation &amp; Tips
                  </h2>
                  <p className="text-xs font-semibold text-[#5D564E] truncate">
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
                className="w-9 h-9 rounded-[10px] border-2 border-[#1E1B18] bg-[#FFFDF7] hover:bg-[#FFD23F] shadow-[2px_2px_0_#1E1B18] flex items-center justify-center text-[#1B1815] active:translate-y-[1px] transition-all cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mode Tab Switcher */}
            <div className="px-5 pt-3 pb-2.5 bg-[#FFFDF7] border-b-2 border-[#1E1B18]/15 shrink-0">
              <div
                role="tablist"
                aria-label="Navigation tip sections"
                className="flex flex-wrap items-center gap-2"
              >
                {(
                  [
                    { id: 'rack' as const, label: 'Order Rack', icon: Tag, tone: 'bg-[#FFD23F] text-[#1B1815]' },
                    { id: 'queue' as const, label: 'Dress Up', icon: Sparkles, tone: 'bg-[#5EA2FF] text-[#14171F]' },
                    { id: 'lookbook' as const, label: 'Lookbook & Locker', icon: Trophy, tone: 'bg-[#34C786] text-[#151916]' },
                    {
                      id: 'shortcuts' as const,
                      label: 'Shortcuts',
                      icon: Keyboard,
                      tone: 'bg-[#FFD23F] text-[#1B1815]',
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
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border-2 border-[#1E1B18] text-xs font-extrabold whitespace-nowrap active:translate-y-[1px] transition-all cursor-pointer ${
                        active
                          ? `${tab.tone} shadow-[2px_2px_0_#1E1B18]`
                          : 'bg-[#FAF3E1] text-[#1B1815] hover:bg-[#FFD23F]/40'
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
            <div className="flex-1 min-h-0 overflow-y-auto sims4-scroll px-5 py-4 bg-[#FFFDF7]">
              {activeTab === 'shortcuts' ? (
                <div className="space-y-3">
                  <div>
                    <h3 className="font-display font-extrabold text-sm text-[#1B1815]">
                      Keyboard &amp; Touch Gestures
                    </h3>
                    <p className="text-xs font-semibold text-[#5D564E] mt-0.5">
                      Use keyboard shortcuts on desktop or swipe &amp; drag directly on mobile touchscreens.
                    </p>
                  </div>

                  <div className="divide-y divide-[#1E1B18]/15 border-2 border-[#1E1B18] shadow-[3px_3px_0_#1E1B18] rounded-2xl overflow-hidden">
                    {KEYBOARD_SHORTCUTS.map((row) => (
                      <div
                        key={row.keys}
                        className="flex items-center justify-between gap-4 px-3.5 py-2.5 bg-[#FAF3E1]"
                      >
                        <span className="text-xs text-[#1B1815] font-bold">
                          {row.action}
                        </span>
                        <kbd className="font-mono-tabular text-[12px] font-black px-2 py-0.5 rounded-md bg-[#FFD23F] border border-[#1E1B18] text-[#1B1815] shrink-0">
                          {row.keys}
                        </kbd>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                    <div className="rounded-xl bg-[#FAF3E1] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] p-3">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1B1815]">
                        <MousePointerClick className="w-3.5 h-3.5 text-[#1B1815]" />
                        <span>Drag &amp; Drop</span>
                      </div>
                      <p className="mt-1 text-[12px] font-medium leading-relaxed text-[#5D564E]">
                        Drag pieces from the Wardrobe or bottom Hang-Tag Rail straight onto the model.
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#FAF3E1] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] p-3">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1B1815]">
                        <RotateCw className="w-3.5 h-3.5 text-[#1B1815]" />
                        <span>360° Pedestal</span>
                      </div>
                      <p className="mt-1 text-[12px] font-medium leading-relaxed text-[#5D564E]">
                        Drag horizontally across the turntable disc to rotate through all 6 angles.
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#FAF3E1] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] p-3">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1B1815]">
                        <ShoppingBag className="w-3.5 h-3.5 text-[#1B1815]" />
                        <span>IRL Checkout</span>
                      </div>
                      <p className="mt-1 text-[12px] font-medium leading-relaxed text-[#5D564E]">
                        Click Shop Fit to buy partner pieces or print a signed receipt onto the 3D Order Rack.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display font-extrabold text-base text-[#1B1815]">
                        {MODE_TIPS[activeTab].title}
                      </h3>
                      <p className="text-xs font-semibold text-[#5D564E] mt-0.5 leading-relaxed">
                        {MODE_TIPS[activeTab].subtitle}
                      </p>
                    </div>

                    {activeTab !== currentMode && (
                      <button
                        type="button"
                        onClick={() => handleJump(activeTab)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-[#5EA2FF] hover:bg-[#428FFF] text-[#14171F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-extrabold whitespace-nowrap active:translate-y-[1px] transition-all cursor-pointer shrink-0"
                      >
                        <span>Go Here</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <ol className="divide-y divide-[#1E1B18]/15 border-2 border-[#1E1B18] shadow-[3px_3px_0_#1E1B18] rounded-2xl overflow-hidden">
                    {MODE_TIPS[activeTab].tips.map((tip, idx) => {
                      const numTone =
                        idx % 3 === 0
                          ? 'bg-[#FFD23F] text-[#1B1815]'
                          : idx % 3 === 1
                          ? 'bg-[#5EA2FF] text-[#14171F]'
                          : 'bg-[#34C786] text-[#151916]';
                      return (
                        <li
                          key={tip.title}
                          className="px-4 py-3 bg-[#FAF3E1] flex items-start gap-3"
                        >
                          <span className={`font-mono-tabular text-[11px] font-black px-1.5 py-0.5 rounded-md border border-[#1E1B18] shrink-0 mt-0.5 ${numTone}`}>
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="text-xs sm:text-[13px] font-extrabold text-[#1B1815]">
                                {tip.title}
                              </h4>
                              {tip.badge && (
                                <kbd className="font-mono-tabular text-[11px] font-black px-1.5 py-0.5 rounded bg-[#FFFDF7] border border-[#1E1B18] text-[#1B1815] shrink-0">
                                  {tip.badge}
                                </kbd>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs font-medium text-[#5D564E] leading-relaxed">
                              {tip.detail}
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}
            </div>

            {/* Footer: Quick Tip Bar Toggle + Done CTA */}
            <div className="px-5 py-3 border-t-2 border-[#1E1B18]/15 bg-[#FAF3E1] flex flex-wrap items-center justify-between gap-3 shrink-0">
              <label className="inline-flex items-center gap-2 text-xs font-extrabold text-[#1B1815] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showTipBar}
                  onChange={() => {
                    soundEngine.playTick();
                    haptics.triggerTap();
                    onToggleTipBar();
                  }}
                  className="w-4 h-4 accent-[#1E1B18] rounded cursor-pointer"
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
                className="px-4 py-2 rounded-[10px] bg-[#34C786] hover:bg-[#23B574] text-[#151916] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-extrabold whitespace-nowrap active:translate-y-[1px] transition-all cursor-pointer"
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
