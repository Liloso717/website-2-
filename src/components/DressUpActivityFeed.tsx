/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bell,
  Check,
  Crown,
  Trophy,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import {
  CAREER_UPDATED_EVENT,
  formatFans,
  levelFromXp,
  loadCareer,
  tierForLevel,
  type CareerState,
} from '../dressup/career/careerMode';
import {
  DRESSUP_ACTIVITY_STORAGE_KEY,
  DRESSUP_ACTIVITY_UPDATED_EVENT,
  loadDressUpActivity,
  markAllDressUpActivityRead,
  markDressUpActivityRead,
  toggleFollowBackActivity,
  type DressUpActivityNotification,
} from '../dressup/career/careerNotifications';
import { LookbookFigureThumb } from '../dressup/components/LookbookFigureThumb';
import { buildEquippedItemsForSocialFit } from '../utils/socialFitBridge';

interface DressUpActivityFeedProps {
  unreadMentionCount: number;
  totalMentionCount: number;
  onOpenDressUp: () => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  mentionsContent: React.ReactNode;
}

function formatCompactAgo(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'Now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d`;
  const weeks = Math.floor(days / 7);
  return `${weeks}w`;
}

function initialsFromHandle(handle: string): string {
  const clean = handle.replace(/^@/, '').replace(/[^a-zA-Z0-9]/g, '');
  return (clean.slice(0, 2) || 'WC').toUpperCase();
}

export const DressUpActivityFeed: React.FC<DressUpActivityFeedProps> = ({
  unreadMentionCount,
  totalMentionCount,
  onOpenDressUp,
  onTriggerHaptic,
  mentionsContent,
}) => {
  const [items, setItems] = useState<DressUpActivityNotification[]>(() => loadDressUpActivity());
  const [career, setCareer] = useState<CareerState>(() => loadCareer());
  const [activeTab, setActiveTab] = useState<'dressup' | 'mentions'>(() =>
    unreadMentionCount > 0 && loadDressUpActivity().every((i) => i.isRead) ? 'mentions' : 'dressup'
  );

  useEffect(() => {
    const syncActivity = () => setItems(loadDressUpActivity());
    const syncCareer = () => setCareer(loadCareer());
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === DRESSUP_ACTIVITY_STORAGE_KEY) syncActivity();
      if (e.key === null || e.key === 'wcb_career_mode_v1') syncCareer();
    };
    window.addEventListener(DRESSUP_ACTIVITY_UPDATED_EVENT, syncActivity);
    window.addEventListener(CAREER_UPDATED_EVENT, syncCareer);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(DRESSUP_ACTIVITY_UPDATED_EVENT, syncActivity);
      window.removeEventListener(CAREER_UPDATED_EVENT, syncCareer);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const unreadDressUpCount = useMemo(
    () => items.reduce((acc, item) => acc + (item.isRead ? 0 : 1), 0),
    [items]
  );

  const { level } = levelFromXp(career.xp);
  const tier = tierForLevel(level);

  return (
    <section
      aria-label="WClub Social Activity"
      className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm animate-fadeIn"
    >
      {/* CLASSIC ACTIVITY HEADER BAR */}
      <div className="bg-[#0D2F8A] text-white px-4 h-12 flex items-center justify-between gap-2">
        <div className="w-20 shrink-0" aria-hidden="true" />
        <h2 className="text-[14px] font-extrabold tracking-[0.14em] uppercase text-center whitespace-nowrap">
          Activity
        </h2>
        <div className="w-20 shrink-0 flex justify-end">
          {activeTab === 'dressup' && unreadDressUpCount > 0 ? (
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(5);
                setItems(markAllDressUpActivityRead());
              }}
              className="text-[12px] font-bold text-[#8CF7BE] hover:text-white whitespace-nowrap cursor-pointer transition-colors"
            >
              Read all
            </button>
          ) : null}
        </div>
      </div>

      {/* TWO-TAB SEGMENTED UNDERLINE SWITCHER: DRESS-UP | @MENTIONS */}
      <div
        role="tablist"
        aria-label="Activity tabs"
        className="grid grid-cols-2 bg-white border-b border-slate-200"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'dressup'}
          onClick={() => {
            onTriggerHaptic(5);
            setActiveTab('dressup');
          }}
          className={`min-h-[44px] px-3 text-[12px] font-extrabold tracking-[0.08em] uppercase whitespace-nowrap cursor-pointer transition-colors border-b-2 ${
            activeTab === 'dressup'
              ? 'border-[#0D2F8A] text-[#0D2F8A]'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <span>Dress-Up</span>
          {unreadDressUpCount > 0 && (
            <span className="ml-1.5 text-[#0D2F8A] tabular-nums">({unreadDressUpCount})</span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'mentions'}
          onClick={() => {
            onTriggerHaptic(5);
            setActiveTab('mentions');
          }}
          className={`min-h-[44px] px-3 text-[12px] font-extrabold tracking-[0.08em] uppercase whitespace-nowrap cursor-pointer transition-colors border-b-2 ${
            activeTab === 'mentions'
              ? 'border-[#0D2F8A] text-[#0D2F8A]'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <span>@Mentions</span>
          {(unreadMentionCount > 0 || totalMentionCount > 0) && (
            <span className="ml-1.5 tabular-nums">
              ({unreadMentionCount > 0 ? unreadMentionCount : totalMentionCount})
            </span>
          )}
        </button>
      </div>

      {activeTab === 'dressup' ? (
        <div>
          {/* QUIET UNBOXED CAREER FOLLOWER SUMMARY STRIP */}
          <div className="px-4 py-2.5 bg-[#FAF7F0] border-b border-slate-200/80 flex items-center justify-between gap-2 text-[12px]">
            <div className="text-slate-600 font-semibold tabular-nums truncate">
              <strong className="text-slate-900 font-extrabold">
                {formatFans(career.fans)} followers
              </strong>
              <span aria-hidden="true"> · </span>
              <span>{tier.id}-List</span>
              <span aria-hidden="true"> · </span>
              <span>Lv {level}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(6);
                onOpenDressUp();
              }}
              className="shrink-0 text-[12px] font-extrabold text-[#0D2F8A] hover:underline inline-flex items-center gap-0.5 whitespace-nowrap cursor-pointer"
            >
              <span>Play Dress-Up</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {items.length === 0 ? (
            <div className="px-6 py-12 text-center space-y-2.5 text-slate-500">
              <Bell className="w-6 h-6 mx-auto text-slate-400" />
              <div className="text-sm font-bold text-slate-900">No Dress-Up activity yet</div>
              <p className="text-xs max-w-xs mx-auto leading-relaxed">
                Complete gigs in Dress-Up Fame to see new followers, fit likes, level ups, and quest
                rewards here.
              </p>
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(6);
                  onOpenDressUp();
                }}
                className="mt-1 min-h-[40px] px-4 rounded-lg bg-[#0D2F8A] hover:bg-[#061D5C] text-white text-xs font-extrabold cursor-pointer transition-colors"
              >
                Open Dress-Up Studio
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200/80 max-h-[540px] overflow-y-auto">
              {items.map((item) => {
                const isMrbiggs = item.actorHandle.toLowerCase() === 'mrbiggs717o';
                const equipped = item.fitSnapshot
                  ? buildEquippedItemsForSocialFit(item.fitSnapshot.itemIds)
                  : null;

                return (
                  <li
                    key={item.id}
                    onClick={() => {
                      if (!item.isRead) {
                        setItems(markDressUpActivityRead(item.id));
                      }
                    }}
                    className={`min-h-[64px] px-3.5 py-2.5 flex items-center gap-3 transition-colors ${
                      item.isRead ? 'bg-white' : 'bg-[#EEF6FF]/75'
                    }`}
                  >
                    {/* LEFT: CIRCULAR AVATAR */}
                    {isMrbiggs ? (
                      <div className="w-10 h-10 rounded-full bg-[#FAF3E1] border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                        <img
                          src="/assets/aistudio/thewclubbiggs_logo.webp"
                          alt={item.actorName}
                          className="w-8 h-8 object-contain select-none"
                        />
                      </div>
                    ) : (
                      <div
                        className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center text-[13px] font-extrabold text-white select-none"
                        style={{ backgroundColor: item.avatarBg }}
                        aria-hidden="true"
                      >
                        {initialsFromHandle(item.actorHandle)}
                      </div>
                    )}

                    {/* MIDDLE: SINGLE-FLOW HANDLE + ACTION + TIMESTAMP */}
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] leading-snug text-slate-900">
                        <span className="font-extrabold text-[#0D2F8A]">{item.actorHandle}</span>{' '}
                        <span>{item.message}</span>{' '}
                        <span className="text-slate-400 font-medium tabular-nums whitespace-nowrap">
                          {formatCompactAgo(item.createdAt)}
                        </span>
                      </p>
                      {item.meta && (
                        <p className="text-[12px] text-slate-500 mt-0.5 tabular-nums truncate">
                          {item.meta}
                        </p>
                      )}
                    </div>

                    {/* RIGHT: FOLLOW TOGGLE, FIT THUMBNAIL, OR MILESTONE TILE */}
                    <div className="shrink-0">
                      {item.kind === 'follow' ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onTriggerHaptic(6);
                            setItems(toggleFollowBackActivity(item.id));
                          }}
                          aria-pressed={Boolean(item.followedBack)}
                          aria-label={
                            item.followedBack
                              ? `Following ${item.actorHandle}`
                              : `Follow ${item.actorHandle} back`
                          }
                          className={`min-h-[36px] min-w-[52px] px-2.5 rounded-md inline-flex items-center justify-center gap-1 text-xs font-extrabold cursor-pointer transition-colors ${
                            item.followedBack
                              ? 'bg-[#5CB82E] hover:bg-[#4FA325] text-white'
                              : 'bg-[#0D2F8A] hover:bg-[#061D5C] text-white'
                          }`}
                        >
                          {item.followedBack ? (
                            <UserCheck className="w-4 h-4" />
                          ) : (
                            <UserPlus className="w-4 h-4" />
                          )}
                        </button>
                      ) : item.fitSnapshot && equipped ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onTriggerHaptic(6);
                            if (!item.isRead) setItems(markDressUpActivityRead(item.id));
                            onOpenDressUp();
                          }}
                          aria-label="Open fit in Dress-Up Studio"
                          className="w-11 h-11 rounded-md border border-slate-200 bg-[#FAF3E1] overflow-hidden flex items-end justify-center p-0.5 cursor-pointer hover:border-[#0D2F8A] transition-colors"
                        >
                          <LookbookFigureThumb
                            equippedItems={equipped}
                            colorwayId={item.fitSnapshot.colorwayId}
                            modelBaseId={item.fitSnapshot.modelBaseId || 'base-1'}
                            poseId="default"
                            alt="Liked Dress-Up fit"
                          />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onTriggerHaptic(6);
                            if (!item.isRead) setItems(markDressUpActivityRead(item.id));
                            onOpenDressUp();
                          }}
                          aria-label="Open Dress-Up Career"
                          className={`w-11 h-11 rounded-md border flex flex-col items-center justify-center text-[11px] font-black leading-none cursor-pointer transition-colors ${
                            item.kind === 'tier_up'
                              ? 'bg-[#FFD23F] border-[#1E1B18] text-[#1B1815]'
                              : item.kind === 'quest_claimed'
                              ? 'bg-[#EAF3DE] border-[#34C786] text-[#1F7A4D]'
                              : 'bg-[#EEF3FF] border-[#0D2F8A]/30 text-[#0D2F8A]'
                          }`}
                        >
                          {item.kind === 'tier_up' ? (
                            <Crown className="w-4 h-4 mb-0.5" />
                          ) : item.kind === 'quest_claimed' ? (
                            <Trophy className="w-4 h-4 mb-0.5" />
                          ) : (
                            <Check className="w-3.5 h-3.5 mb-0.5" />
                          )}
                          <span className="tabular-nums">{item.badgeText || 'Fame'}</span>
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : (
        <div className="p-3.5">{mentionsContent}</div>
      )}
    </section>
  );
};
