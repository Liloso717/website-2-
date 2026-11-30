/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BarChart3,
  Briefcase,
  Camera,
  ChevronRight,
  Disc3,
  Trophy,
} from 'lucide-react';
import {
  DailyActivityEntry,
  ListenerProfile,
  ModalType,
  Top10Ranking,
} from '../types';
import { SoundCloudTrackItem } from '../data/soundcloudPlaylist';

export type VipHubSubView =
  | 'menu'
  | 'analytics'
  | 'social'
  | 'leaderboard';

interface VipLifeOsHubProps {
  profile: ListenerProfile | null;
  allCatalog: SoundCloudTrackItem[];
  totalSiteVisits: number;
  activeHereNow: number;
  topCityName: string;
  leaderboardCount: number;
  userRank: number | null;
  recentTop10Lists: Top10Ranking[];
  unreadMentionCount: number;
  effectiveTracksPlayed: number;
  xpScore: number;
  clubPoints: number;
  xpToNext: number;
  nextLevel: number | null;
  levelTitle: string;
  levelPercent: number;
  levelNumber: number;
  streakDays: number;
  checkedInToday: boolean;
  currentTrackTitle: string;
  dailyActivityData: DailyActivityEntry[];
  onDailyCheckIn?: () => Promise<void>;
  onOpenVipSubView: (view: VipHubSubView) => void;
  onOpenLeaderboardCategory?: (category: 'score' | 'xp' | 'wins') => void;
  onNavigateModal: (modal: Exclude<ModalType, null>) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
}

export function VipLifeOsHub({
  allCatalog,
  totalSiteVisits,
  activeHereNow,
  leaderboardCount,
  unreadMentionCount,
  onOpenVipSubView,
  onOpenLeaderboardCategory,
  onNavigateModal,
  onTriggerHaptic,
}: VipLifeOsHubProps) {
  const openLeaderboard = (cat: 'score' | 'xp' | 'wins') => {
    onTriggerHaptic(8);
    if (onOpenLeaderboardCategory) {
      onOpenLeaderboardCategory(cat);
    } else {
      onOpenVipSubView('leaderboard');
    }
  };

  return (
    <div className="space-y-4 text-[#16192C] animate-fadeIn">
      {/* CLEAN COMMUNITY VIP HEADER (Personal Profile & Stats Live Exclusively in User Profile) */}
      <div className="rounded-[26px] bg-white/75 backdrop-blur-md border border-white/90 px-5 py-4 shadow-[0_14px_36px_rgba(30,27,75,0.06)] flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2
            className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-[#141729] leading-tight"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            TheWclubbiggs VIP
          </h2>
          <p className="text-xs text-slate-500 font-medium mt-0.5 tabular-nums">
            {activeHereNow} live now · {leaderboardCount} club members
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            onTriggerHaptic(8);
            onOpenVipSubView('social');
          }}
          className="px-4 py-2 min-h-[38px] rounded-full text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer transition-all shrink-0 shadow-[0_8px_20px_rgba(59,130,246,0.28)] hover:brightness-105"
          style={{ background: 'linear-gradient(135deg, #7C3AED 0%, #3B82F6 100%)' }}
        >
          <Camera className="w-3.5 h-3.5" strokeWidth={2.4} />
          <span>{unreadMentionCount > 0 ? `Live Chat (${unreadMentionCount})` : 'Open Live Chat'}</span>
        </button>
      </div>

      {/* 2x2 VIP COMMUNITY HUB TILES */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {[
          {
            title: 'Leaderboards',
            desc: 'Score, Points, W rankings & Talent Marketplace deals',
            sub: `${leaderboardCount} ranked`,
            iconBg: 'linear-gradient(135deg, #A78BFA 0%, #7C3AED 100%)',
            Icon: Trophy,
            onClick: () => openLeaderboard('score'),
          },
          {
            title: 'Live Chat',
            desc: 'Group chat, notes, forum & music battles',
            sub: unreadMentionCount > 0 ? `${unreadMentionCount} new` : 'Social Wall',
            iconBg: 'linear-gradient(135deg, #60A5FA 0%, #2563EB 100%)',
            Icon: Camera,
            onClick: () => onOpenVipSubView('social'),
          },
          {
            title: 'Analytics',
            desc: 'Live site traffic, cities & catalog trends',
            sub: `${totalSiteVisits.toLocaleString()} visits`,
            iconBg: 'linear-gradient(135deg, #FDBA74 0%, #F97316 100%)',
            Icon: BarChart3,
            onClick: () => onOpenVipSubView('analytics'),
          },
        ].map((tile, idx, arr) => (
          <button
            key={tile.title}
            type="button"
            onClick={() => {
              onTriggerHaptic(8);
              tile.onClick();
            }}
            className={`group rounded-[24px] bg-white/78 hover:bg-white/95 backdrop-blur-md border border-white/90 p-4 sm:p-5 text-left shadow-[0_12px_28px_rgba(30,27,75,0.06)] cursor-pointer transition-all hover:-translate-y-0.5 flex items-center justify-between gap-3 ${
              arr.length % 2 === 1 && idx === arr.length - 1 ? 'sm:col-span-2' : ''
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span
                className="w-11 h-11 rounded-2xl text-white flex items-center justify-center shadow-md shrink-0"
                style={{ background: tile.iconBg }}
              >
                <tile.Icon className="w-5 h-5" strokeWidth={2.3} />
              </span>
              <div className="min-w-0">
                <div className="text-sm sm:text-[15px] font-extrabold text-[#16192C] leading-tight truncate">
                  {tile.title}
                </div>
                <div className="text-xs text-slate-500 mt-0.5 truncate">{tile.desc}</div>
                <div className="text-[11px] font-bold text-violet-600 mt-1 tabular-nums">
                  {tile.sub}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-violet-600 transition-colors shrink-0" />
          </button>
        ))}
      </div>

      {/* SUBTLE 2-LINK FOOTER STRIP (STREAM MUSIC & TALENT MARKET) */}
      <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
        <button
          type="button"
          onClick={() => {
            onTriggerHaptic(6);
            onNavigateModal('music');
          }}
          className="px-3.5 py-1.5 rounded-full bg-white/70 hover:bg-white border border-white/90 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
        >
          <Disc3 className="w-3.5 h-3.5 text-blue-600" />
          <span>Stream Music ({allCatalog.length}+)</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onTriggerHaptic(6);
            onNavigateModal('talent');
          }}
          className="px-3.5 py-1.5 rounded-full bg-white/70 hover:bg-white border border-white/90 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
        >
          <Briefcase className="w-3.5 h-3.5 text-teal-600" />
          <span>Talent Market</span>
        </button>
      </div>
    </div>
  );
}
