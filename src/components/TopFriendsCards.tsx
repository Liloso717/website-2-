/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import type { ListenerProfile } from '../types';
import type { TopFriend } from '../utils/topFriends';

/**
 * "Top 10 Friends" row of collectible cards in the style of a year-in-review
 * artist card: holographic gradient, round photo with a silver ring, big name,
 * two stats under a rule, and a side strip with the rank.
 */

const ORDINAL = ['1ST', '2ND', '3RD'];
const ordinal = (n: number) => ORDINAL[n - 1] ?? `${n}TH`;

const CARD_GRADIENTS = [
  'linear-gradient(160deg,#F5C97A 0%,#BFE3F2 28%,#8E7BE8 55%,#4B3CC2 100%)',
  'linear-gradient(160deg,#F3D9F2 0%,#A9D8F5 30%,#5E8CE6 60%,#2C3FA8 100%)',
  'linear-gradient(160deg,#FCE3A1 0%,#F59E7A 30%,#C2489B 62%,#4B2A8C 100%)',
];

export const TopFriendsCards: React.FC<{
  friends: TopFriend[];
  title?: string;
  renderAvatar: (profile: ListenerProfile, sizeClass: string) => React.ReactNode;
  onOpenProfile: (profile: ListenerProfile) => void;
}> = ({ friends, title = 'Top 10 Friends', renderAvatar, onOpenProfile }) => {
  if (friends.length === 0) return null;
  return (
    <section className="pt-3 pb-1" aria-label={title}>
      <div className="px-4 flex items-baseline justify-between">
        <h4 className="text-[14px] font-bold text-[#111111]">{title}</h4>
        <span className="text-[11px] text-neutral-500">Score · UGC · Fit check</span>
      </div>
      <div className="mt-2 flex gap-3 overflow-x-auto snap-x snap-mandatory px-4 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {friends.map((f) => {
          const name = f.profile.displayName || f.profile.handle || 'Member';
          return (
            <button
              key={f.profile.profileId}
              type="button"
              onClick={() => onOpenProfile(f.profile)}
              aria-label={`${ordinal(f.rank)} top friend: ${name}, friend score ${f.friendScore}`}
              className="snap-start shrink-0 w-[168px] text-left cursor-pointer"
            >
              <div
                className="relative h-[232px] rounded-[18px] rounded-tl-[60px] overflow-hidden shadow-[0_8px_18px_rgba(40,30,110,0.28)]"
                style={{ background: CARD_GRADIENTS[(f.rank - 1) % CARD_GRADIENTS.length] }}
              >
                {/* sparkle grain */}
                <div
                  aria-hidden
                  className="absolute inset-0 opacity-40 mix-blend-screen"
                  style={{
                    backgroundImage:
                      'radial-gradient(circle,rgba(255,255,255,.9) 0 1px,transparent 1.5px)',
                    backgroundSize: '13px 17px',
                  }}
                />
                {/* side strip with the rank */}
                <div className="absolute top-0 right-0 bottom-0 w-[30px] bg-white/25 backdrop-blur-[1px] flex flex-col items-center justify-between py-2.5">
                  <span className="text-[11px] font-black text-[#111111] [writing-mode:vertical-rl] tracking-tight">
                    WCLUB ’26
                  </span>
                  <span className="text-[9px] font-semibold text-[#111111] [writing-mode:vertical-rl] tracking-[0.08em]">
                    {ordinal(f.rank)} TOP FRIEND
                  </span>
                  <span className="text-[11px] font-black text-[#111111] [writing-mode:vertical-rl] tabular-nums">
                    {f.friendScore}
                  </span>
                </div>
                {/* photo */}
                <div className="absolute left-3 top-3 rounded-full p-[3px] bg-gradient-to-br from-white via-[#C9CED8] to-[#8C93A3] shadow-md">
                  <div className="rounded-full overflow-hidden">{renderAvatar(f.profile, 'w-[96px] h-[96px]')}</div>
                </div>
                {/* name + stats */}
                <div className="absolute left-3 right-[38px] bottom-3">
                  <div className="text-[22px] leading-[1.05] font-black text-white tracking-[-0.03em] truncate drop-shadow-[0_2px_4px_rgba(30,20,90,0.45)]">
                    {name}
                  </div>
                  <div className="h-px bg-white/80 my-1.5" />
                  <div className="grid grid-cols-2 gap-1.5 text-white">
                    <div>
                      <div className="text-[8.5px] font-extrabold tracking-[0.04em] opacity-90">SCORE</div>
                      <div className="text-[17px] font-black leading-none tabular-nums">{f.profileScore}</div>
                    </div>
                    <div>
                      <div className="text-[8.5px] font-extrabold tracking-[0.04em] opacity-90">FIT GRADE</div>
                      <div className="text-[17px] font-black leading-none">{f.fitGrade ?? '—'}</div>
                    </div>
                  </div>
                  <div className="text-[10px] font-bold text-white/90 mt-1 truncate">
                    {f.ugcDeals} UGC deal{f.ugcDeals === 1 ? '' : 's'}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
