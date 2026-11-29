/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { motion, useReducedMotion } from 'motion/react';
import { Flame } from 'lucide-react';

interface StreakStatusProps {
  streakDays: number;
  checkedInToday?: boolean;
  onOpenDailyActivity: () => void;
  className?: string;
}

export function StreakStatus({
  streakDays,
  checkedInToday = false,
  onOpenDailyActivity,
  className = '',
}: StreakStatusProps) {
  const prefersReducedMotion = useReducedMotion();

  // Only render when the listener has an active streak greater than 0
  if (!Number.isFinite(streakDays) || streakDays <= 0) {
    return null;
  }

  const roundedDays = Math.floor(streakDays);
  const label = roundedDays === 1 ? '1-Day Streak' : `${roundedDays}-Day Streak`;

  return (
    <motion.button
      type="button"
      onClick={onOpenDailyActivity}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 6, scale: 0.94 }}
      animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
      whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
      transition={
        prefersReducedMotion
          ? { duration: 0.1 }
          : { type: 'spring', stiffness: 420, damping: 24, mass: 0.75 }
      }
      aria-label={`${label}. Open 30-day Daily Activity tracker.`}
      title="View 30-day Daily Activity & listening streak"
      className={`toy-btn toy-black h-9 pl-1.5 pr-3 rounded-full text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF9C59] ${className}`}
    >
      <span className="toy-plate toy-orange w-6 h-6 inline-flex items-center justify-center shrink-0">
        <Flame
          className="w-3.5 h-3.5 text-white fill-[#FBF0BE]/85"
          strokeWidth={2.3}
          aria-hidden="true"
        />
      </span>
      <span className="tabular-nums tracking-tight text-[#FAF7F0]">{label}</span>
      {checkedInToday && (
        <span className="text-[10px] font-mono text-[#35C8C2] pl-0.5" aria-hidden="true">
          ✓
        </span>
      )}
    </motion.button>
  );
}
