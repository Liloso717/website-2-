/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'menu' | 'card';
  onTriggerHaptic?: (pattern?: number | number[]) => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
  onTriggerHaptic,
}) => {
  const { canNativeInstall, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    onTriggerHaptic?.(8);
    if (canNativeInstall) {
      await promptInstall();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          aria-label="Add Thewclubbiggs to Home Screen"
          title="Add to Home Screen"
          className="h-9 sm:h-8 px-2.5 rounded-full bg-white/10 hover:bg-white/18 border border-[#E5C158]/45 text-[#FAF7F0] text-[13px] font-bold cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Download className="w-3.5 h-3.5 text-[#E5C158] shrink-0" strokeWidth={2.4} />
          <span className="hidden md:inline">Add to Home Screen</span>
          <span className="hidden min-[440px]:inline md:hidden">App</span>
        </button>
      ) : variant === 'menu' ? (
        <button
          type="button"
          role="menuitem"
          onClick={() => void handleClick()}
          className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 min-h-[42px] rounded-xl bg-[#E5C158]/14 hover:bg-[#E5C158]/22 border border-[#E5C158]/35 text-left cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-[#E5C158] text-[#141008] flex items-center justify-center shrink-0">
              <Smartphone className="w-3.5 h-3.5" strokeWidth={2.4} />
            </span>
            <div className="min-w-0">
              <div className="text-[12.5px] font-bold text-[#FAF7F0] truncate">
                Add to Home Screen
              </div>
              <div className="text-[12px] text-[#E5C158]/85 truncate">
                Install Thewclubbiggs App
              </div>
            </div>
          </div>
          <Download className="w-3.5 h-3.5 text-[#E5C158] shrink-0" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="w-full sm:w-auto px-4 py-2.5 min-h-[42px] rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
        >
          <Download className="w-4 h-4 text-[#E5C158]" />
          <span>Add to Home Screen</span>
        </button>
      )}

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add to Home Screen Instructions"
          className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#141210] border border-[#E5C158]/35 text-[#FAF7F0] p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[13px] font-mono uppercase tracking-[0.14em] text-[#E5C158]">
                  Install Web App
                </div>
                <h3 className="text-base font-bold text-white mt-0.5">
                  Add Thewclubbiggs to Home Screen
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-xs text-white/85">
                <li className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-lg bg-white/10 text-[#E5C158] flex items-center justify-center shrink-0">
                    <Share className="w-3.5 h-3.5" />
                  </span>
                  <span>
                    Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-lg bg-white/10 text-[#E5C158] flex items-center justify-center shrink-0">
                    <PlusSquare className="w-3.5 h-3.5" />
                  </span>
                  <span>
                    Scroll down and select <strong>Add to Home Screen</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-xs text-white/85">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#E5C158]/20 text-[#E5C158] font-mono font-bold text-[12px] flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Open your browser menu (<strong>⋮</strong> or <strong>Install App</strong> icon in the address bar).
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#E5C158]/20 text-[#E5C158] font-mono font-bold text-[12px] flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    Tap <strong>Install App</strong> or <strong>Add to Home Screen</strong> for instant full-screen access and offline playback support.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full h-10 rounded-xl bg-[#E5C158] hover:bg-[#F3D98B] text-[#141008] text-xs font-extrabold cursor-pointer transition-colors"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
