import React from 'react';
import { motion } from 'motion/react';

interface IllustrationProps {
  className?: string;
}

const INK_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Hand-drawn couture hanger + draped jacket silhouette with fluid SVG ink-draw motion.
 * Used in empty closet, favorites, and filtered wardrobe states.
 */
export const TailorHangerIllustration: React.FC<IllustrationProps> = ({
  className = 'w-20 h-20',
}) => (
  <svg
    viewBox="0 0 96 96"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Subtle warm editorial paper circle wash */}
    <motion.circle
      cx="48"
      cy="52"
      r="30"
      fill="currentColor"
      fillOpacity="0.045"
      initial={{ scale: 0.85, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.5, ease: INK_EASE }}
    />
    {/* Brass hook */}
    <motion.path
      d="M48 16C48 11.5 52.5 9.5 55.5 11.5C58 13.2 57.5 17 54 19L48 23V28"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      initial={{ pathLength: 0, opacity: 0.3 }}
      animate={{ pathLength: 1, opacity: 1 }}
      transition={{ duration: 0.55, ease: INK_EASE }}
    />
    {/* Sculpted wooden shoulder bar */}
    <motion.path
      d="M48 28L18 45C15.8 46.2 16.5 49.5 19.2 49.5H76.8C79.5 49.5 80.2 46.2 78 45L48 28Z"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      initial={{ pathLength: 0 }}
      animate={{ pathLength: 1 }}
      transition={{ duration: 0.7, delay: 0.12, ease: INK_EASE }}
    />
    {/* Draped tailored garment lapel sketch hanging from shoulder bar */}
    <motion.path
      d="M27 49.5L24 76C32 78.5 41 79 48 78.5C55 79 64 78.5 72 76L69 49.5"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray="2 0"
      opacity="0.72"
      initial={{ pathLength: 0 }}
      animate={{ pathLength: 1 }}
      transition={{ duration: 0.8, delay: 0.24, ease: INK_EASE }}
    />
    {/* Center tailored crease & lapel notch */}
    <motion.path
      d="M39 49.5L48 61L57 49.5M48 61V78"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity="0.55"
      initial={{ pathLength: 0 }}
      animate={{ pathLength: 1 }}
      transition={{ duration: 0.65, delay: 0.36, ease: INK_EASE }}
    />
    {/* Editorial atelier four-point glint */}
    <motion.path
      d="M77 24L78.6 28.4L83 30L78.6 31.6L77 36L75.4 31.6L71 30L75.4 28.4L77 24Z"
      fill="currentColor"
      initial={{ scale: 0, rotate: -30, opacity: 0 }}
      animate={{ scale: 1, rotate: 0, opacity: 0.75 }}
      transition={{ type: 'spring', stiffness: 320, damping: 20, delay: 0.45 }}
    />
  </svg>
);

/**
 * Minimalist ink-drawn fashion house emblem (faceted diamond + tailor stitch mark).
 */
export const AtelierCrestMark: React.FC<IllustrationProps> = ({
  className = 'w-6 h-6',
}) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <motion.path
      d="M9 5H23L29 12.5L16 28L3 12.5L9 5Z"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinejoin="round"
      initial={{ pathLength: 0 }}
      animate={{ pathLength: 1 }}
      transition={{ duration: 0.65, ease: INK_EASE }}
    />
    <motion.path
      d="M3 12.5H29M9 5L12.5 12.5L16 28L19.5 12.5L23 5"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinejoin="round"
      opacity="0.65"
      initial={{ pathLength: 0 }}
      animate={{ pathLength: 1 }}
      transition={{ duration: 0.7, delay: 0.14, ease: INK_EASE }}
    />
  </svg>
);

/**
 * Fine editorial stitch divider with centered tailoring diamond motif.
 */
export const EditorialStitchDivider: React.FC<IllustrationProps> = ({
  className = 'w-40 h-4',
}) => (
  <svg
    viewBox="0 0 180 16"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <motion.path
      d="M6 8H74"
      stroke="currentColor"
      strokeWidth="1"
      strokeLinecap="round"
      strokeDasharray="3 3"
      opacity="0.38"
      initial={{ pathLength: 0 }}
      animate={{ pathLength: 1 }}
      transition={{ duration: 0.55, ease: INK_EASE }}
    />
    <motion.path
      d="M106 8H174"
      stroke="currentColor"
      strokeWidth="1"
      strokeLinecap="round"
      strokeDasharray="3 3"
      opacity="0.38"
      initial={{ pathLength: 0 }}
      animate={{ pathLength: 1 }}
      transition={{ duration: 0.55, ease: INK_EASE }}
    />
    <motion.path
      d="M90 2.5L95.5 8L90 13.5L84.5 8L90 2.5Z"
      stroke="currentColor"
      strokeWidth="1.35"
      initial={{ scale: 0.5, opacity: 0 }}
      animate={{ scale: 1, opacity: 0.85 }}
      transition={{ type: 'spring', stiffness: 360, damping: 24, delay: 0.12 }}
    />
    <circle cx="90" cy="8" r="1.4" fill="currentColor" />
  </svg>
);

/**
 * Delicate architectural drafting/tailor ruler accent for the Roll Call right margin.
 */
export const RunwaySketchFlourish: React.FC<IllustrationProps> = ({
  className = 'w-6 h-14',
}) => (
  <svg
    viewBox="0 0 24 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <motion.path
      d="M12 4V60"
      stroke="currentColor"
      strokeWidth="1"
      strokeLinecap="round"
      opacity="0.35"
      initial={{ pathLength: 0 }}
      animate={{ pathLength: 1 }}
      transition={{ duration: 0.6, ease: INK_EASE }}
    />
    <motion.path
      d="M8 10L12 4L16 10M8 54L12 60L16 54"
      stroke="currentColor"
      strokeWidth="1.15"
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity="0.6"
      initial={{ pathLength: 0 }}
      animate={{ pathLength: 1 }}
      transition={{ duration: 0.55, delay: 0.15, ease: INK_EASE }}
    />
    <line x1="9" y1="22" x2="15" y2="22" stroke="currentColor" strokeWidth="1" opacity="0.35" />
    <line x1="7" y1="32" x2="17" y2="32" stroke="currentColor" strokeWidth="1.2" opacity="0.55" />
    <line x1="9" y1="42" x2="15" y2="42" stroke="currentColor" strokeWidth="1" opacity="0.35" />
  </svg>
);

/**
 * Whisper-subtle couture pattern-drafting line art watermark for pure-white Lookbook edges.
 * Stays strictly at the margins so the hero figure remains 100% crisp and unobstructed.
 */
export const CouturePatternWatermark: React.FC<IllustrationProps> = ({
  className = 'w-full h-full',
}) => (
  <svg
    viewBox="0 0 420 560"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    {/* Fine top-left tailoring crop mark & curve */}
    <path
      d="M18 44V18H44"
      stroke="currentColor"
      strokeWidth="1"
      opacity="0.16"
    />
    {/* Subtle bias-cut pattern drafting arc along far left margin */}
    <path
      d="M-12 120C36 168 42 268 12 372"
      stroke="currentColor"
      strokeWidth="1"
      strokeDasharray="4 5"
      opacity="0.12"
    />
    {/* Subtle right-edge garment grainline & notch marks */}
    <path
      d="M402 44V18H376"
      stroke="currentColor"
      strokeWidth="1"
      opacity="0.16"
    />
    <path
      d="M398 160V340"
      stroke="currentColor"
      strokeWidth="0.9"
      strokeDasharray="2 6"
      opacity="0.11"
    />
    <path
      d="M394 168L398 160L402 168M394 332L398 340L402 332"
      stroke="currentColor"
      strokeWidth="0.9"
      opacity="0.14"
    />
  </svg>
);
