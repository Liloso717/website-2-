/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { Eye, Heart, UserPlus, Users } from 'lucide-react';
import { subscribeProfileInsights, type ProfileInsightsDay } from '../services/profileInsights';
import { ensureGuestAuth } from '../firebase';

type Range = 7 | 30;

interface Totals {
  impressions: number;
  profileVisits: number;
  likes: number;
  reposts: number;
  replies: number;
  engagements: number;
  netFollowers: number;
  follows: number;
}

const sumDays = (days: ProfileInsightsDay[]): Totals => {
  const t = days.reduce(
    (acc, d) => ({
      impressions: acc.impressions + (d.impressions || 0),
      profileVisits: acc.profileVisits + (d.profileVisits || 0),
      likes: acc.likes + (d.likes || 0),
      reposts: acc.reposts + (d.reposts || 0),
      replies: acc.replies + (d.replies || 0),
      follows: acc.follows + (d.follows || 0),
      unfollows: acc.unfollows + (d.unfollows || 0),
    }),
    { impressions: 0, profileVisits: 0, likes: 0, reposts: 0, replies: 0, follows: 0, unfollows: 0 }
  );
  return {
    ...t,
    engagements: t.likes + t.reposts + t.replies,
    netFollowers: t.follows - t.unfollows,
  };
};

function changeLabel(curr: number, prev: number): { text: string; tone: 'up' | 'down' | 'flat' } {
  if (prev === 0 && curr === 0) return { text: '—', tone: 'flat' };
  if (prev === 0) return { text: 'New', tone: 'up' };
  const pct = Math.round(((curr - prev) / Math.abs(prev)) * 100);
  if (pct === 0) return { text: '0%', tone: 'flat' };
  return { text: `${pct > 0 ? '+' : ''}${pct}%`, tone: pct > 0 ? 'up' : 'down' };
}

const fmt = (n: number) => (Math.abs(n) >= 10000 ? `${(n / 1000).toFixed(1)}K` : n.toLocaleString());

export const ProfileInsightsCard: React.FC<{ profileId: string }> = ({ profileId }) => {
  const [range, setRange] = useState<Range>(7);
  const [series, setSeries] = useState<ProfileInsightsDay[]>([]);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    let active = true;
    let unsub: (() => void) | null = null;
    setBlocked(false);
    void ensureGuestAuth().then((uid) => {
      if (!active) return;
      if (!uid) {
        setBlocked(true);
        return;
      }
      // Fetch twice the range so we can compare with the previous period
      unsub = subscribeProfileInsights(profileId, range * 2, setSeries, () => setBlocked(true));
    });
    return () => {
      active = false;
      unsub?.();
    };
  }, [profileId, range]);

  const { current, previous, currentDays } = useMemo(() => {
    const currentDays = series.slice(-range);
    const previousDays = series.slice(0, Math.max(0, series.length - range));
    return { current: sumDays(currentDays), previous: sumDays(previousDays), currentDays };
  }, [series, range]);

  const tiles = [
    { label: 'Impressions', value: current.impressions, prev: previous.impressions, Icon: Eye },
    { label: 'Profile visits', value: current.profileVisits, prev: previous.profileVisits, Icon: Users },
    { label: 'Engagements', value: current.engagements, prev: previous.engagements, Icon: Heart },
    { label: 'Net followers', value: current.netFollowers, prev: previous.netFollowers, Icon: UserPlus },
  ];

  const maxBar = Math.max(1, ...currentDays.map((d) => d.impressions || 0));
  const engagementRate =
    current.impressions > 0 ? ((current.engagements / current.impressions) * 100).toFixed(1) : '0.0';

  return (
    <section
      aria-label="Profile insights"
      className="rounded-[24px] bg-white border border-slate-200/80 p-4 shadow-[0_10px_28px_rgba(15,23,42,0.05)] space-y-4"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-slate-900">Profile Insights</h3>
          <p className="text-xs text-slate-500">Only you can see this</p>
        </div>
        <div className="flex p-1 rounded-full bg-slate-100" role="tablist" aria-label="Insights range">
          {([7, 30] as Range[]).map((r) => (
            <button
              key={r}
              type="button"
              role="tab"
              aria-selected={range === r}
              onClick={() => setRange(r)}
              className={`min-h-[34px] px-3.5 rounded-full text-xs font-bold cursor-pointer ${
                range === r ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              {r} days
            </button>
          ))}
        </div>
      </div>

      {blocked ? (
        <p className="text-sm text-slate-500">
          Insights aren&apos;t available yet. They start counting once your profile is synced.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            {tiles.map(({ label, value, prev, Icon }) => {
              const change = changeLabel(value, prev);
              return (
                <div key={label} className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </div>
                  <div className="mt-1 text-2xl font-black tabular-nums text-slate-900 leading-tight">
                    {value > 0 && label === 'Net followers' ? '+' : ''}
                    {fmt(value)}
                  </div>
                  <div
                    className={`text-xs font-bold tabular-nums ${
                      change.tone === 'up'
                        ? 'text-emerald-600'
                        : change.tone === 'down'
                        ? 'text-rose-600'
                        : 'text-slate-400'
                    }`}
                  >
                    {change.text} <span className="font-medium text-slate-400">vs previous {range}d</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Daily impressions */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-700">Impressions per day</span>
              <span className="text-xs text-slate-500 tabular-nums">Engagement rate {engagementRate}%</span>
            </div>
            <div className="h-24 flex items-end gap-[3px]" role="img" aria-label="Daily impressions chart">
              {currentDays.map((d) => {
                const h = Math.round(((d.impressions || 0) / maxBar) * 100);
                return (
                  <div
                    key={d.dayKey}
                    title={`${d.dayKey}: ${d.impressions || 0} impressions`}
                    className="flex-1 rounded-t-md bg-sky-500/85 min-h-[3px]"
                    style={{ height: `${Math.max(3, h)}%` }}
                  />
                );
              })}
            </div>
            <div className="mt-1 flex justify-between text-[11px] text-slate-400 tabular-nums">
              <span>{currentDays[0]?.dayKey.slice(5)}</span>
              <span>Today</span>
            </div>
          </div>

          {/* Engagement breakdown */}
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              { label: 'Likes', value: current.likes },
              { label: 'Reposts', value: current.reposts },
              { label: 'Replies', value: current.replies },
            ].map((s) => (
              <div key={s.label} className="rounded-xl bg-slate-50 border border-slate-200/70 py-2">
                <div className="text-base font-extrabold tabular-nums text-slate-900">{fmt(s.value)}</div>
                <div className="text-xs text-slate-500">{s.label}</div>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
};

export default ProfileInsightsCard;
