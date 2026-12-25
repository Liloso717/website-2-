/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BarChart3,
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
  | 'leaderboard'
  | 'talent';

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
          className="px-3.5 py-2 min-h-[38px] rounded-full text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer transition-all shrink-0 shadow-[0_8px_20px_rgba(59,130,246,0.28)] hover:brightness-105"
          style={{ background: 'linear-gradient(135deg, #7C3AED 0%, #3B82F6 100%)' }}
        >
          <img
            src="/assets/aistudio/thewclubbiggs_logo.webp"
            alt=""
            draggable={false}
            className="w-5 h-5 object-contain select-none shrink-0"
          />
          <span>{unreadMentionCount > 0 ? `WClub Social (${unreadMentionCount})` : 'Open WClub Social'}</span>
        </button>
      </div>

      {/* VIP COMMUNITY HUB TILES (Talent Market is Blended Inside WClub Social) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {[
          {
            title: 'WClub Social · Talent & Deals',
            desc: 'For You pics, videos, Dress-Up fits, Talent Market, collabs & chat',
            sub: unreadMentionCount > 0 ? `${unreadMentionCount} new · Blended Social & Market` : 'Mini Social App + Talent Market',
            iconBg: 'linear-gradient(135deg, #FAF3E1 0%, #F3E4CD 100%)',
            Icon: Camera,
            logoSrc: '/assets/aistudio/thewclubbiggs_logo.webp',
            featured: true,
            onClick: () => onOpenVipSubView('social'),
          },
          {
            title: 'Leaderboards',
            desc: 'Score, Points & W club rankings',
            sub: `${leaderboardCount} ranked`,
            iconBg: 'linear-gradient(135deg, #A78BFA 0%, #7C3AED 100%)',
            Icon: Trophy,
            logoSrc: undefined,
            featured: false,
            onClick: () => openLeaderboard('score'),
          },
          {
            title: 'Analytics',
            desc: 'Live site traffic, cities & catalog trends',
            sub: `${totalSiteVisits.toLocaleString()} visits`,
            iconBg: 'linear-gradient(135deg, #FDBA74 0%, #F97316 100%)',
            Icon: BarChart3,
            logoSrc: undefined,
            featured: false,
            onClick: () => onOpenVipSubView('analytics'),
          },
        ].map((tile) => (
          <button
            key={tile.title}
            type="button"
            onClick={() => {
              onTriggerHaptic(8);
              tile.onClick();
            }}
            className={`group rounded-[24px] bg-white/78 hover:bg-white/95 backdrop-blur-md border border-white/90 p-4 sm:p-5 text-left shadow-[0_12px_28px_rgba(30,27,75,0.06)] cursor-pointer transition-all hover:-translate-y-0.5 flex items-center justify-between gap-3 ${
              tile.featured ? 'sm:col-span-2' : ''
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span
                className={`w-11 h-11 rounded-2xl text-white flex items-center justify-center shadow-md shrink-0 ${
                  tile.logoSrc ? 'p-1 border border-[#1E1B18]/15' : ''
                }`}
                style={{ background: tile.iconBg }}
              >
                {tile.logoSrc ? (
                  <img
                    src={tile.logoSrc}
                    alt="WClub Social"
                    draggable={false}
                    className="w-full h-full object-contain select-none"
                  />
                ) : (
                  <tile.Icon className="w-5 h-5" strokeWidth={2.3} />
                )}
              </span>
              <div className="min-w-0">
                <div className="text-sm sm:text-[15px] font-extrabold text-[#16192C] leading-tight truncate">
                  {tile.title}
                </div>
                <div className="text-xs text-slate-500 mt-0.5 truncate">{tile.desc}</div>
                <div className="text-[13px] font-bold text-violet-600 mt-1 tabular-nums">
                  {tile.sub}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-violet-600 transition-colors shrink-0" />
          </button>
        ))}
      </div>

      {/* SUBTLE FOOTER LINK (STREAM MUSIC) */}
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
      </div>
    </div>
  );
}
