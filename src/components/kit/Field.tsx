import type { ComponentProps } from 'react';
import { cx } from './classNames';

/**
 * Shared text-field looks (used by TextInput, TextArea and SelectField).
 * Each tone is an exact copy of a style that was repeated across the site,
 * so switching an element to the kit does not change how it looks.
 */
export const FIELD_TONES = {
  /** Torn-notebook booking forms: underline field on paper. */
  paper:
    'w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors',
  paperStatic:
    'w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none',
  paperNoPlaceholder:
    'w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] focus:outline-none transition-colors',
  /** Ambassador forms: boxed field on paper. */
  paperBox:
    'w-full bg-white/75 rounded-md px-2.5 py-2 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] placeholder:text-[#5E5850] focus:outline-none transition-colors',
  /** Contact and collab popups: dark fields. */
  dark: 'w-full bg-black/60 border border-white/20 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-white',
  darkLarge:
    'w-full bg-black/60 border border-white/20 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-white',
  darkSolid:
    'w-full bg-black border border-white/20 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-white',
  darkOrange:
    'w-full bg-black/75 border border-white/20 rounded-xl px-3 py-2 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-[#FF9C59]',
  /** Tip dialog: dark glass with gold focus. */
  gold: 'w-full h-10 px-3.5 rounded-xl bg-white/[0.06] border border-white/15 focus:border-[#F3D98B] text-xs sm:text-sm text-white placeholder:text-white/35 focus:outline-none',
  /** Light marketplace / planner forms. */
  slate:
    'w-full h-10 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 focus:border-[#2563EB] focus:bg-white focus:outline-none text-xs font-medium',
  slateWhite:
    'h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium focus:outline-none focus:border-[#2563EB]',
  slateNumber:
    'w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm font-extrabold tabular-nums text-[#0F172A] focus:outline-none focus:border-[#2563EB]',
  slateCompact: 'h-9 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-medium',
  slateCompactBold: 'h-9 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-semibold',
  slateCompactMono: 'h-9 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-mono',
  /** Live calendar: liquid-glass fields (see .lg-field in index.css). */
  glass: 'lg-field rounded-xl px-3.5 py-2.5 text-xs',
  glassPill: 'lg-field rounded-full px-4 py-2.5 text-xs',
  /** Dress-up receipt printer. */
  receipt:
    'w-full px-2.5 py-1.5 bg-white border border-[#D4CFC4] rounded text-[12px] text-[#141210] focus:outline-none focus:border-[#141210]',
} as const;

export type FieldTone = keyof typeof FIELD_TONES;

type ToneProps = { tone: FieldTone };

export function TextInput({ tone, className, ...rest }: ComponentProps<'input'> & ToneProps) {
  return <input className={cx(FIELD_TONES[tone], className)} {...rest} />;
}

export function TextArea({ tone, className, ...rest }: ComponentProps<'textarea'> & ToneProps) {
  return <textarea className={cx(FIELD_TONES[tone], className)} {...rest} />;
}

export function SelectField({ tone, className, ...rest }: ComponentProps<'select'> & ToneProps) {
  return <select className={cx(FIELD_TONES[tone], className)} {...rest} />;
}

/** Shared form-label looks, copied exactly from repeated styles. */
export const LABEL_TONES = {
  paper: 'block text-[11px] font-semibold text-[#1E1B18] mb-1',
  paperLoose: 'block text-[11px] font-semibold text-[#1E1B18] mb-1.5',
  paperTight: 'block text-[11px] font-semibold text-[#1E1B18]',
  paperBold: 'block text-xs font-bold text-[#1E1B18] mb-1',
  paperBoldSmall: 'block text-[11px] font-bold text-[#1E1B18] mb-1',
  dark: 'block text-[11px] uppercase tracking-wider text-white/60 mb-1',
  darkLoose: 'block text-[11px] uppercase tracking-wider text-white/60 mb-1.5',
  darkMono: 'block text-[10px] font-mono uppercase tracking-wider text-white/60 mb-1',
  gold: 'block text-[11px] font-semibold text-white/75 mb-1',
  goldMono: 'block text-[10px] font-mono uppercase tracking-[0.18em] text-[#F3E5AB] font-bold',
  slate: 'block text-[11px] font-bold text-slate-700 mb-1',
  slateMuted: 'block text-[11px] font-bold text-slate-600 mb-1',
} as const;

export type LabelTone = keyof typeof LABEL_TONES;

export function FieldLabel({
  tone,
  className,
  ...rest
}: ComponentProps<'label'> & { tone: LabelTone }) {
  return <label className={cx(LABEL_TONES[tone], className)} {...rest} />;
}
