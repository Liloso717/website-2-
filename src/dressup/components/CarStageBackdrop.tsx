import React from 'react';
import { BackdropOption } from '../types/wardrobe';

interface CarStageBackdropProps {
  backdrop: BackdropOption;
  /** Compact variant for smaller portrait frames like Fit Check Plate 01 or Lookbook */
  compact?: boolean;
  className?: string;
}

/**
 * Renders a selected car from the Cars Collection cleanly behind the dress-up
 * model so the entire vehicle silhouette fits uncropped across mobile and
 * desktop stages while blending seamlessly into the white photo studio sweep.
 */
export const CarStageBackdrop: React.FC<CarStageBackdropProps> = ({
  backdrop,
  compact = false,
  className = '',
}) => {
  if (!backdrop.isCar || !backdrop.imageSrc) return null;

  const isTealSupercar = backdrop.id === 'car-teal-supercar';

  // Exact studio cyclorama gradient matching each car's photo studio surface
  const studioSweepClass = isTealSupercar
    ? 'bg-gradient-to-b from-[#F5F5F5] via-[#FAFAFA] to-[#F5F5F5]'
    : 'bg-gradient-to-b from-[#E8EAEE] via-[#F6F7F9] to-[#FFFFFF]';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none ${studioSweepClass} ${className}`}
    >
      {/* Full-fit car floor plane behind the model & pedestal (zero bumper/wheel cropping) */}
      <div
        className={`absolute inset-x-0 bottom-0 flex items-end justify-center overflow-hidden ${
          compact
            ? 'h-[62%] px-1.5 pb-2'
            : 'h-[56%] sm:h-[74%] px-1.5 sm:px-5 pb-2 sm:pb-4'
        }`}
      >
        <img
          src={backdrop.imageSrc}
          alt=""
          draggable={false}
          style={
            isTealSupercar
              ? {
                  // Source photo has ~37% empty white studio space on the left;
                  // gently re-center the teal supercar so 100% of the car fits cleanly from 21%..91%
                  transform: 'translateX(-14%) scale(1.22)',
                  transformOrigin: '50% 100%',
                }
              : undefined
          }
          className="w-full h-full max-w-[940px] object-contain object-bottom"
        />
      </div>

      {/* Soft top studio gradient fade so there is never a hard horizontal edge */}
      <div
        className={`absolute inset-x-0 top-0 h-16 sm:h-24 bg-gradient-to-b ${
          isTealSupercar
            ? 'from-[#F5F5F5] via-[#F7F7F7]/70 to-transparent'
            : 'from-[#E8EAEE] via-[#EEF0F3]/65 to-transparent'
        }`}
      />
    </div>
  );
};
