import React from 'react';
import { HelpCircle, X } from 'lucide-react';
import type { StageFormation } from './FitQueueStage';

export type StudioModeKey = 'rack' | 'queue' | 'lookbook';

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
