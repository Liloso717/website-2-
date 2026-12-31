/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Crown, Eraser, Lock, X } from 'lucide-react';
import { rememberAtticUnlock, verifyAtticCode } from '../../services/atticCode';

/**
 * Code pad for the secret attic / VIP flip couch. VIP members get the
 * code in the member hub; everyone else sees the locked prompt.
 */
export function AtticCodePad({
  from,
  onUnlock,
  onClose,
  onTriggerHaptic,
}: {
  from: 'room' | 'couch';
  onUnlock: () => void;
  onClose: () => void;
  onTriggerHaptic?: (ms: number) => void;
}) {
  const [digits, setDigits] = useState('');
  const [denied, setDenied] = useState(false);
  const press = (d: string) => {
    onTriggerHaptic?.(6);
    setDenied(false);
    const next = (digits + d).slice(0, 4);
    setDigits(next);
    if (next.length === 4) {
      if (verifyAtticCode(next)) {
        rememberAtticUnlock();
        onTriggerHaptic?.(18);
        onUnlock();
      } else {
        onTriggerHaptic?.(28);
        setDenied(true);
        window.setTimeout(() => setDigits(''), 450);
      }
    }
  };
  return (
    <div className="absolute inset-0 z-40 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[2px] p-4" role="dialog" aria-label="Secret attic code">
      <div className="w-full max-w-[320px] rounded-3xl border border-amber-300/40 bg-[#160b0b]/95 text-white shadow-2xl p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-amber-300 font-black tracking-wide text-sm uppercase">
              <Lock className="w-4 h-4" /> Secret Attic
            </div>
            <p className="mt-1 text-[13px] leading-snug text-white/75">
              {from === 'couch'
                ? 'The VIP flip couch drops into the attic passage. Enter the secret code.'
                : 'Behind this panel is the attic ladder. Enter the secret code.'}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="shrink-0 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className={`mt-4 flex justify-center gap-2.5 ${denied ? 'animate-pulse' : ''}`} aria-live="polite">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`w-11 h-13 py-3 rounded-xl border text-center text-xl font-black ${denied ? 'border-red-400 text-red-300' : 'border-amber-300/40 text-amber-200'} bg-white/5`}>
              {digits[i] ? '•' : '–'}
            </span>
          ))}
        </div>
        {denied && <p className="mt-2 text-center text-[13px] font-bold text-red-300">Wrong code — locked.</p>}
        <div className="mt-4 grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button key={d} type="button" onClick={() => press(d)} className="h-12 rounded-2xl bg-white/10 hover:bg-white/20 active:scale-95 text-lg font-black cursor-pointer">
              {d}
            </button>
          ))}
          <span />
          <button type="button" onClick={() => press('0')} className="h-12 rounded-2xl bg-white/10 hover:bg-white/20 active:scale-95 text-lg font-black cursor-pointer">
            0
          </button>
          <button type="button" aria-label="Delete digit" onClick={() => { onTriggerHaptic?.(6); setDigits(digits.slice(0, -1)); }} className="h-12 rounded-2xl bg-white/10 hover:bg-white/20 active:scale-95 flex items-center justify-center cursor-pointer">
            <Eraser className="w-5 h-5" />
          </button>
        </div>
        <p className="mt-4 flex items-start gap-2 text-[12.5px] leading-snug text-amber-100/85">
          <Crown className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
          VIP members get the code in the member hub. Not VIP yet? Join TheWclubbiggs VIP in Book Me / the member hub, get activated, and the code is yours.
        </p>
      </div>
    </div>
  );
}
