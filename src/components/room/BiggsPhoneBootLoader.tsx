/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { MessageCircle } from 'lucide-react';

/**
 * Native WClub Social app launch & loading screen rendered strictly inside Biggs's held phone display
 * so opening WClub Social never triggers a full-page loading screen before the phone appears.
 */
export const BiggsPhoneScreenBoot: React.FC<{
  title?: string;
  subtitle?: string;
}> = ({ title = 'WClub Social', subtitle = 'Loading feed' }) => (
  <div
    role="status"
    aria-live="polite"
    aria-label={`${title} — ${subtitle}`}
    className="relative flex-1 min-h-0 h-full w-full flex flex-col items-center justify-center px-6 text-center select-none overflow-hidden bg-[#F4EEE0] text-[#1B1815]"
  >
    <div className="flex flex-col items-center gap-3.5">
      {/* WClub Social app icon tile matching Biggs's phone home screen icon */}
      <div className="biggs-phone-boot-crest w-[68px] h-[68px] rounded-[20px] bg-gradient-to-br from-[#20A4D8] to-[#146B8F] border-2 border-[#1E1B18] shadow-[3px_3px_0_#1E1B18] flex items-center justify-center">
        <MessageCircle className="w-8 h-8 text-white" strokeWidth={2.4} />
      </div>

      <div className="space-y-0.5">
        <p className="text-[17px] font-black tracking-tight text-[#1B1815]">
          {title}
        </p>
        <p className="text-[11px] font-semibold text-[#5C5346]">
          {subtitle}
        </p>
      </div>

      {/* App launch progress bar */}
      <div
        aria-hidden="true"
        className="mt-1.5 w-32 h-[4px] rounded-full bg-[#1E1B18]/15 overflow-hidden relative"
      >
        <div className="biggs-phone-boot-bar absolute inset-y-0 left-0 w-full rounded-full bg-[#17757A]" />
      </div>
    </div>
  </div>
);

/**
 * In-monitor WClub Social launch view rendered directly inside Biggs's 2F Studio PC display.
 */
export const BiggsPcScreenBoot: React.FC<{
  subtitle?: string;
}> = ({ subtitle = 'Loading WClub Social' }) => (
  <div
    role="status"
    aria-live="polite"
    aria-label={subtitle}
    className="relative flex-1 min-h-0 h-full w-full flex flex-col items-center justify-center px-6 text-center select-none overflow-hidden bg-[#F4EEE0] text-[#1B1815]"
  >
    <div className="flex flex-col items-center gap-3.5">
      <div className="biggs-phone-boot-crest w-16 h-16 rounded-2xl bg-gradient-to-br from-[#20A4D8] to-[#146B8F] border-2 border-[#1E1B18] shadow-[3px_3px_0_#1E1B18] flex items-center justify-center">
        <MessageCircle className="w-8 h-8 text-white" strokeWidth={2.4} />
      </div>
      <div className="space-y-0.5">
        <p className="text-base font-black tracking-tight text-[#1B1815]">
          WClubBiggs VIP Social
        </p>
        <p className="text-xs font-semibold text-[#5C5346]">{subtitle}</p>
      </div>
      <div
        aria-hidden="true"
        className="mt-1 w-40 h-[4px] rounded-full bg-[#1E1B18]/15 overflow-hidden relative"
      >
        <div className="biggs-phone-boot-bar absolute inset-y-0 left-0 w-full rounded-full bg-[#17757A]" />
      </div>
    </div>
  </div>
);
