/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Lightbulb, X } from 'lucide-react';
import {
  LIGHTING_ZONES,
  type LightingRemoteState,
  type LightingZone,
} from '../../room3d/lightingRemote';

interface LightingRemoteProps {
  state: LightingRemoteState;
  glassSurface: string;
  pillIdle: string;
  pillActive: string;
  onChange: (next: LightingRemoteState) => void;
  onClose: () => void;
  onTriggerHaptic?: (ms?: number) => void;
}

/**
 * The house lighting remote: just lights on or off, room by room.
 * House-only — the modal hides it in the car / Nashville.
 */
export const LightingRemote = React.memo(function LightingRemote({
  state,
  glassSurface,
  pillIdle,
  pillActive,
  onChange,
  onClose,
  onTriggerHaptic,
}: LightingRemoteProps) {
  const setAll = (on: boolean) => {
    onTriggerHaptic?.(6);
    onChange(
      Object.fromEntries(LIGHTING_ZONES.map(({ id }) => [id, on])) as LightingRemoteState,
    );
  };
  const toggle = (zone: LightingZone) => {
    onTriggerHaptic?.(6);
    onChange({ ...state, [zone]: !state[zone] });
  };
  return (
    <div
      role="dialog"
      aria-label="House lighting remote"
      className={`pointer-events-auto w-[min(94vw,360px)] max-h-[62dvh] overflow-y-auto rounded-[24px] border p-3 shadow-[0_14px_40px_rgba(0,0,0,0.32)] ${glassSurface}`}
    >
      <div className="flex items-center justify-between gap-2 px-1 pb-2">
        <div className="flex items-center gap-2 font-extrabold text-sm">
          <Lightbulb className="w-4 h-4" />
          Lights by room
        </div>
        <button
          type="button"
          aria-label="Close lighting remote"
          onClick={onClose}
          className={`min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center cursor-pointer ${pillIdle}`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5 pb-2">
        <button
          type="button"
          onClick={() => setAll(true)}
          className={`min-h-[44px] rounded-full text-[13px] font-extrabold cursor-pointer ${pillActive}`}
        >
          All on
        </button>
        <button
          type="button"
          onClick={() => setAll(false)}
          className={`min-h-[44px] rounded-full text-[13px] font-extrabold cursor-pointer ${pillIdle}`}
        >
          All off
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {LIGHTING_ZONES.map(({ id, label }) => {
          const on = state[id];
          return (
            <button
              key={id}
              type="button"
              role="switch"
              aria-checked={on}
              aria-label={`${label} lights ${on ? 'on' : 'off'}`}
              onClick={() => toggle(id)}
              className={`min-h-[52px] px-3 rounded-2xl flex items-center justify-between gap-2 text-[13px] font-bold cursor-pointer transition-colors ${
                on ? pillActive : pillIdle
              }`}
            >
              <span className="text-left leading-tight">{label}</span>
              <span
                aria-hidden
                className={`shrink-0 w-10 h-6 rounded-full p-0.5 transition-colors ${
                  on ? 'bg-emerald-500' : 'bg-black/25'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    on ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>
          );
        })}
      </div>
      <p className="px-1 pt-2 text-[12px] opacity-75">
        On follows the real Nashville sunset &amp; sunrise. Off stays off.
      </p>
    </div>
  );
});
