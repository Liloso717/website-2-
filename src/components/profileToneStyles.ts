import type { ToyTone } from './ToyIconPlate';

// Shared avatar-tone colors for the profile cards
export const TONE_SWATCH_GRADIENTS: Record<ToyTone, string> = {
  orange: 'linear-gradient(145deg, #FB923C 0%, #EA580C 100%)',
  teal: 'linear-gradient(145deg, #2DD4BF 0%, #0D9488 100%)',
  navy: 'linear-gradient(145deg, #60A5FA 0%, #1D4ED8 100%)',
  copper: 'linear-gradient(145deg, #F472B6 0%, #DB2777 100%)',
  brown: 'linear-gradient(145deg, #A78BFA 0%, #6D28D9 100%)',
  tan: 'linear-gradient(145deg, #FCD34D 0%, #D97706 100%)',
  sand: 'linear-gradient(145deg, #34D399 0%, #059669 100%)',
  black: 'linear-gradient(145deg, #475569 0%, #0F172A 100%)',
};

export const TONE_ACCENT_BARS: Record<ToyTone, string> = {
  orange: 'linear-gradient(90deg, #FB923C 0%, #EA580C 100%)',
  teal: 'linear-gradient(90deg, #2DD4BF 0%, #0D9488 100%)',
  navy: 'linear-gradient(90deg, #3B82F6 0%, #1D4ED8 100%)',
  copper: 'linear-gradient(90deg, #F472B6 0%, #DB2777 100%)',
  brown: 'linear-gradient(90deg, #A78BFA 0%, #6D28D9 100%)',
  tan: 'linear-gradient(90deg, #F59E0B 0%, #D97706 100%)',
  sand: 'linear-gradient(90deg, #34D399 0%, #059669 100%)',
  black: 'linear-gradient(90deg, #334155 0%, #0F172A 100%)',
};
