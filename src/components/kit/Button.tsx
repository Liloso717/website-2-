import type { ComponentProps } from 'react';
import { cx } from './classNames';

/** Shared button looks, copied exactly from styles that repeat across the site. */
export const BUTTON_LOOKS = {
  /** Social wall: solid blue action. */
  blue: 'px-3 py-1.5 rounded-xl bg-[#2563EB] text-white font-bold cursor-pointer shrink-0',
  /** Admin inbox: small translucent pill on dark backgrounds. */
  ghostPill:
    'h-8 px-3 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer',
  /** Games hub: large white tile card. */
  tile: 'group rounded-[22px] bg-white hover:bg-slate-50/70 border border-slate-200/80 p-4 text-left shadow-[0_8px_24px_rgba(15,23,42,0.05)] cursor-pointer transition-all hover:-translate-y-0.5 flex flex-col justify-between gap-3',
} as const;

export type ButtonLook = keyof typeof BUTTON_LOOKS;

export function Button({
  look,
  className,
  ...rest
}: ComponentProps<'button'> & { look: ButtonLook }) {
  return <button className={cx(BUTTON_LOOKS[look], className)} {...rest} />;
}
