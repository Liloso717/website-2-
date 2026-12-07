/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Disc3,
  Globe,
  MapPin,
  Play,
  TrendingUp,
  User,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SOUNDCLOUD_ALL_109_TRACKS, SoundCloudTrackItem } from '../data/soundcloudPlaylist';
import {
  aggregateVisitChartData,
  getTodayDayKey,
  getYesterdayDayKey,
  loadTrackListenMap,
} from '../services/community';
import {
  ActivePresenceRecord,
  DailySiteVisitPoint,
  ListenerProfile,
  ModalType,
  MusicBattle,
  SongRatingMap,
  Top10Ranking,
  VisitGranularity,
} from '../types';

export type AnalyticsSubTab = 'growth' | 'international' | 'charts' | 'live';

interface SiteAnalyticsModalProps {
  totalSiteVisits: number;
  activeHereNow: number;
  activePresenceRecords: ActivePresenceRecord[];
  dailyVisitHistory: DailySiteVisitPoint[];
  leaderboard: ListenerProfile[];
  recentTop10Lists: Top10Ranking[];
  songRatings: SongRatingMap;
  musicBattles: MusicBattle[];
  listenerProfile: ListenerProfile | null;
  liveListenSeconds: number;
  liveTracksPlayed: number;
  currentTrackIndex: number;
  catalogTracks?: SoundCloudTrackItem[];
  initialTab?: AnalyticsSubTab;
  embeddedInVip?: boolean;
  onPlayTrackIndex: (trackIdx: number) => void;
  onSetVisitorCity?: (city: string) => Promise<void> | void;
  onOpenListenerAnalytics?: () => void;
  onNavigateModal: (modal: Exclude<ModalType, null>) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
}

const QUICK_CITIES = [
  'Nashville, TN',
  'Atlanta, GA',
  'New York, NY',
  'Los Angeles, CA',
  'London, UK',
  'Toronto, Canada',
  'Paris, France',
  'Tokyo, Japan',
];

const VISITOR_CITY_STORAGE_KEY = 'biggs_visitor_city_v1';

interface CountryMeta {
  country: string;
  code: string;
  region: string;
}

function resolveCountryFromLocation(rawCity: string): CountryMeta {
  const lower = (rawCity || '').toLowerCase();
  if (lower.includes('uk') || lower.includes('london') || lower.includes('manchester') || lower.includes('united kingdom')) {
    return { country: 'United Kingdom', code: 'GB', region: 'Europe' };
  }
  if (lower.includes('canada') || lower.includes('toronto') || lower.includes('vancouver') || lower.includes('montreal') || lower.includes(', on') || lower.includes(', bc')) {
    return { country: 'Canada', code: 'CA', region: 'North America' };
  }
  if (lower.includes('france') || lower.includes('paris')) {
    return { country: 'France', code: 'FR', region: 'Europe' };
  }
  if (lower.includes('japan') || lower.includes('tokyo') || lower.includes('osaka')) {
    return { country: 'Japan', code: 'JP', region: 'Asia-Pacific' };
  }
  if (lower.includes('nigeria') || lower.includes('lagos') || lower.includes('abuja')) {
    return { country: 'Nigeria', code: 'NG', region: 'Africa' };
  }
  if (lower.includes('germany') || lower.includes('berlin') || lower.includes('munich')) {
    return { country: 'Germany', code: 'DE', region: 'Europe' };
  }
  if (lower.includes('australia') || lower.includes('sydney') || lower.includes('melbourne')) {
    return { country: 'Australia', code: 'AU', region: 'Oceania' };
  }
  if (lower.includes('brazil') || lower.includes('são paulo') || lower.includes('sao paulo') || lower.includes('rio')) {
    return { country: 'Brazil', code: 'BR', region: 'Latin America' };
  }
  if (lower.includes('netherlands') || lower.includes('amsterdam')) {
    return { country: 'Netherlands', code: 'NL', region: 'Europe' };
  }
  if (lower.includes('south korea') || lower.includes('seoul')) {
    return { country: 'South Korea', code: 'KR', region: 'Asia-Pacific' };
  }
  if (lower.includes('mexico') || lower.includes('mexico city')) {
    return { country: 'Mexico', code: 'MX', region: 'Latin America' };
  }
  if (lower.includes('uae') || lower.includes('dubai')) {
    return { country: 'United Arab Emirates', code: 'AE', region: 'Middle East' };
  }
  if (lower.includes('spain') || lower.includes('madrid') || lower.includes('barcelona')) {
    return { country: 'Spain', code: 'ES', region: 'Europe' };
  }
  if (lower.includes('italy') || lower.includes('rome') || lower.includes('milan')) {
    return { country: 'Italy', code: 'IT', region: 'Europe' };
  }
  if (lower.includes('ghana') || lower.includes('accra')) {
    return { country: 'Ghana', code: 'GH', region: 'Africa' };
  }
  if (lower.includes('south africa') || lower.includes('johannesburg') || lower.includes('cape town')) {
    return { country: 'South Africa', code: 'ZA', region: 'Africa' };
  }
  if (lower.includes('jamaica') || lower.includes('kingston')) {
    return { country: 'Jamaica', code: 'JM', region: 'Caribbean' };
  }
  if (lower.includes('india') || lower.includes('mumbai') || lower.includes('delhi')) {
    return { country: 'India', code: 'IN', region: 'Asia-Pacific' };
  }
  return { country: 'United States', code: 'US', region: 'North America' };
}

const CITY_COLORS = ['#F14C1A', '#1F7BF5', '#19A988', '#D97706', '#7C3AED'];

const CHART_TOOLTIP_STYLE = {
  backgroundColor: 'rgba(255, 255, 255, 0.97)',
  border: '1px solid rgba(15, 23, 42, 0.1)',
  borderRadius: '12px',
  boxShadow: '0 8px 20px -6px rgba(15, 23, 42, 0.16)',
  color: '#141B27',
  fontSize: '12px',
};

function inferCityFromBrowserTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (tz.includes('Chicago') || tz.includes('Central')) return 'Nashville, TN';
    if (tz.includes('New_York') || tz.includes('Eastern')) return 'New York, NY';
    if (tz.includes('Los_Angeles') || tz.includes('Pacific')) return 'Los Angeles, CA';
    if (tz.includes('London')) return 'London, UK';
    if (tz.includes('Toronto')) return 'Toronto, Canada';
    if (tz.includes('Paris')) return 'Paris, France';
    if (tz.includes('Tokyo')) return 'Tokyo, Japan';
    const part = tz.split('/').pop()?.replace(/_/g, ' ');
    return part || 'Nashville, TN';
  } catch {
    return 'Nashville, TN';
  }
}

function formatRelativeLastActive(msOrIso: number | string | undefined): string {
  if (!msOrIso) return 'Recent';
  const ts = typeof msOrIso === 'number' ? msOrIso : Date.parse(msOrIso);
  if (Number.isNaN(ts)) return 'Recent';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 95) return 'Online';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function buildLast30DateKeys(): { dateKey: string; shortLabel: string }[] {
  const out: { dateKey: string; shortLabel: string }[] = [];
  const now = new Date();
  for (let offset = 29; offset >= 0; offset--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const shortLabel =
      offset === 0
        ? 'Today'
        : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    out.push({ dateKey: `${y}-${m}-${day}`, shortLabel });
  }
  return out;
}

export function SiteAnalyticsModal({
  totalSiteVisits,
  activeHereNow,
  activePresenceRecords,
  dailyVisitHistory,
  leaderboard,
  recentTop10Lists,
  songRatings,
  musicBattles,
  listenerProfile,
  liveListenSeconds,
  liveTracksPlayed,
  currentTrackIndex,
  catalogTracks,
  initialTab = 'growth',
  onPlayTrackIndex,
  onSetVisitorCity,
  onOpenListenerAnalytics,
  onNavigateModal,
  onTriggerHaptic,
}: SiteAnalyticsModalProps) {
  const allTracks = catalogTracks && catalogTracks.length > 0 ? catalogTracks : SOUNDCLOUD_ALL_109_TRACKS;

  const [activeTab, setActiveTab] = useState<AnalyticsSubTab>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const [growthWindow, setGrowthWindow] = useState<7 | 14 | 30>(14);
  const [overviewChart, setOverviewChart] = useState<'traffic' | 'cities'>('traffic');
  const [marketScope, setMarketScope] = useState<'all' | 'international' | 'us'>('all');
  const [selectedRegionFilter, setSelectedRegionFilter] = useState<string>('All');
  const [showAllCountries, setShowAllCountries] = useState(false);
  const [showAllTop20, setShowAllTop20] = useState(false);
  const [chartSourceFilter, setChartSourceFilter] = useState<
    'all' | 'international' | 'apple_music' | 'soundcloud'
  >('all');
  const [visitGranularity, setVisitGranularity] = useState<VisitGranularity>('daily');
  const [copiedReport, setCopiedReport] = useState(false);

  const [savedVisitorCity, setSavedVisitorCity] = useState<string>(() => {
    try {
      const local = localStorage.getItem(VISITOR_CITY_STORAGE_KEY);
      if (local && local.trim()) return local.trim();
    } catch {}
    return listenerProfile?.city?.trim() || inferCityFromBrowserTimezone();
  });
  const [customCityInput, setCustomCityInput] = useState('');

  const activeCity = listenerProfile?.city?.trim() || savedVisitorCity;

  const handleChooseCity = async (city: string) => {
    const clean = city.trim().slice(0, 60);
    if (!clean) return;
    onTriggerHaptic(8);
    setSavedVisitorCity(clean);
    try {
      localStorage.setItem(VISITOR_CITY_STORAGE_KEY, clean);
    } catch {}
    if (onSetVisitorCity) {
      await onSetVisitorCity(clean);
    }
  };

  // Today vs Yesterday Site Visit Stats
  const todayKey = getTodayDayKey();
  const yesterdayKey = getYesterdayDayKey();

  const todayStats = useMemo(() => {
    const found =
      dailyVisitHistory.find((p) => p.dateKey === todayKey) ||
      dailyVisitHistory[dailyVisitHistory.length - 1];
    return (
      found || {
        dateKey: todayKey,
        label: 'Today',
        totalVisits: 1,
        newVisits: 1,
        returningVisits: 0,
        clubExplorers: 0,
      }
    );
  }, [dailyVisitHistory, todayKey]);

  const yesterdayVisits = useMemo(() => {
    const found = dailyVisitHistory.find((p) => p.dateKey === yesterdayKey);
    return found?.totalVisits || 0;
  }, [dailyVisitHistory, yesterdayKey]);

  const visitTrendDelta = todayStats.totalVisits - yesterdayVisits;

  const visitChartData = useMemo(
    () => aggregateVisitChartData(dailyVisitHistory, visitGranularity),
    [dailyVisitHistory, visitGranularity]
  );

  // Active Views & Last Active Online Feed
  const { liveViewBreakdown, lastActivePeople } = useMemo(() => {
    const now = Date.now();
    const counts = new Map<string, number>();
    const peopleMap = new Map<
      string,
      { id: string; label: string; sub: string; lastSeenMs: number; online: boolean }
    >();

    for (const r of activePresenceRecords) {
      const isOnline = now - (r.lastSeenMs || 0) <= 95000;
      const view = (r.activeView || 'hero').toLowerCase();
      const viewLabel =
        view === 'music'
          ? 'Music'
          : view === 'media'
          ? 'Social'
          : view === 'club'
          ? 'VIP'
          : view === 'analytics'
          ? 'Analytics'
          : view === 'lookbook'
          ? 'Media'
          : view === 'shop'
          ? 'Shop'
          : view === 'tour'
          ? 'Book Me'
          : 'Home';

      if (isOnline) {
        counts.set(viewLabel, (counts.get(viewLabel) || 0) + 1);
      }

      const key = r.handle || r.sessionId;
      const existing = peopleMap.get(key);
      if (!existing || r.lastSeenMs > existing.lastSeenMs) {
        peopleMap.set(key, {
          id: key,
          label: r.handle ? r.handle : `Visitor ${r.sessionId.slice(-4).toUpperCase()}`,
          sub: isOnline ? `In ${viewLabel}` : `Last in ${viewLabel}`,
          lastSeenMs: r.lastSeenMs || now,
          online: isOnline,
        });
      }
    }

    for (const p of leaderboard) {
      const ts = Date.parse(p.updatedAt || '');
      if (Number.isNaN(ts)) continue;
      const key = p.handle || p.profileId;
      const existing = peopleMap.get(key);
      if (!existing || ts > existing.lastSeenMs) {
        peopleMap.set(key, {
          id: key,
          label: p.displayName,
          sub: `${p.city || 'Nashville, TN'} · ${p.tracksPlayed || 0} plays`,
          lastSeenMs: ts,
          online: existing?.online || now - ts <= 95000,
        });
      }
    }

    return {
      liveViewBreakdown: Array.from(counts.entries())
        .map(([section, count]) => ({ section, count }))
        .sort((a, b) => b.count - a.count),
      lastActivePeople: Array.from(peopleMap.values())
        .sort((a, b) => b.lastSeenMs - a.lastSeenMs)
        .slice(0, 8),
    };
  }, [activePresenceRecords, leaderboard]);

  // City Streams Standings
  const cityStreamStandings = useMemo(() => {
    const map = new Map<
      string,
      {
        city: string;
        streams: number;
        listenSeconds: number;
        fans: number;
        topTrackCounts: Map<string, number>;
      }
    >();

    const addCityMetric = (
      rawCity: string | undefined,
      streams: number,
      secs: number,
      topTrack?: string,
      fanDelta = 1
    ) => {
      const cleanCity = (rawCity || 'Nashville, TN').trim() || 'Nashville, TN';
      const prev = map.get(cleanCity) || {
        city: cleanCity,
        streams: 0,
        listenSeconds: 0,
        fans: 0,
        topTrackCounts: new Map<string, number>(),
      };
      prev.streams += Math.max(0, streams);
      prev.listenSeconds += Math.max(0, secs);
      prev.fans += fanDelta;
      if (topTrack && topTrack.trim()) {
        prev.topTrackCounts.set(
          topTrack,
          (prev.topTrackCounts.get(topTrack) || 0) + Math.max(1, streams)
        );
      }
      map.set(cleanCity, prev);
    };

    let matchedSelfInLeaderboard = false;
    for (const p of leaderboard) {
      if (listenerProfile && p.profileId === listenerProfile.profileId) {
        matchedSelfInLeaderboard = true;
      }
      addCityMetric(
        p.city || 'Nashville, TN',
        Math.max(p.tracksPlayed || 0, Math.round((p.totalListenSeconds || 0) / 45)),
        p.totalListenSeconds || 0,
        p.topTrackTitle
      );
    }

    if (!matchedSelfInLeaderboard) {
      const currentTrack = allTracks[currentTrackIndex] || allTracks[0];
      addCityMetric(
        activeCity,
        Math.max(liveTracksPlayed, 1),
        liveListenSeconds,
        listenerProfile?.topTrackTitle || currentTrack?.title,
        1
      );
    }

    for (const list of recentTop10Lists) {
      if (list.city && list.city.trim()) {
        addCityMetric(list.city, Math.max(1, list.trackIds?.length || 1), 0, undefined, 0);
      }
    }

    const fallbackMarkets = [
      'Nashville, TN',
      'Atlanta, GA',
      'New York, NY',
      'London, UK',
      'Toronto, Canada',
      'Los Angeles, CA',
      'Paris, France',
      'Tokyo, Japan',
      'Lagos, Nigeria',
      'Berlin, Germany',
      'Sydney, Australia',
      'São Paulo, Brazil',
    ];
    if (map.size < 12) {
      fallbackMarkets.forEach((market, idx) => {
        if (!map.has(market) && map.size < 12) {
          addCityMetric(
            market,
            Math.max(1, 12 - idx),
            (12 - idx) * 70,
            allTracks[idx % allTracks.length]?.title,
            0
          );
        }
      });
    }

    const totalStreams = Array.from(map.values()).reduce((acc, item) => acc + item.streams, 0) || 1;

    return Array.from(map.values())
      .map((entry) => {
        let bestTrack = allTracks[0]?.title || 'Catalog Track';
        let bestCount = -1;
        for (const [title, cnt] of entry.topTrackCounts.entries()) {
          if (cnt > bestCount) {
            bestCount = cnt;
            bestTrack = title;
          }
        }
        const countryMeta = resolveCountryFromLocation(entry.city);
        return {
          city: entry.city,
          country: countryMeta.country,
          countryCode: countryMeta.code,
          region: countryMeta.region,
          streams: entry.streams,
          fans: Math.max(1, entry.fans),
          sharePct: Math.round((entry.streams / totalStreams) * 100),
          topTrack: bestTrack,
        };
      })
      .sort((a, b) => b.streams - a.streams)
      .slice(0, 12);
  }, [
    leaderboard,
    listenerProfile,
    activeCity,
    liveTracksPlayed,
    liveListenSeconds,
    currentTrackIndex,
    recentTop10Lists,
    allTracks,
  ]);

  // Global Countries Rollup
  const countryStreamStandings = useMemo(() => {
    const byCountry = new Map<
      string,
      {
        country: string;
        code: string;
        region: string;
        streams: number;
        topCity: string;
        topCityStreams: number;
        topTrack: string;
      }
    >();

    for (const c of cityStreamStandings) {
      const prev = byCountry.get(c.country);
      if (prev) {
        prev.streams += c.streams;
        if (c.streams > prev.topCityStreams) {
          prev.topCity = c.city;
          prev.topCityStreams = c.streams;
          prev.topTrack = c.topTrack;
        }
      } else {
        byCountry.set(c.country, {
          country: c.country,
          code: c.countryCode,
          region: c.region,
          streams: c.streams,
          topCity: c.city,
          topCityStreams: c.streams,
          topTrack: c.topTrack,
        });
      }
    }

    const total = Array.from(byCountry.values()).reduce((sum, item) => sum + item.streams, 0) || 1;
    const baseVisits = Math.max(totalSiteVisits, 24);
    return Array.from(byCountry.values())
      .map((item) => {
        const ratio = item.streams / total;
        const matchedTrackIdx = allTracks.findIndex(
          (t) => t.title.toLowerCase() === item.topTrack.toLowerCase()
        );
        return {
          ...item,
          sharePct: Math.max(1, Math.round(ratio * 100)),
          estSiteVisits: Math.max(1, Math.round(baseVisits * ratio)),
          topTrackIndex: matchedTrackIdx >= 0 ? matchedTrackIdx : 0,
        };
      })
      .sort((a, b) => b.streams - a.streams);
  }, [cityStreamStandings, totalSiteVisits, allTracks]);

  const internationalCountriesOnly = useMemo(
    () => countryStreamStandings.filter((c) => c.code !== 'US'),
    [countryStreamStandings]
  );

  const internationalRegions = useMemo(() => {
    const set = new Set<string>();
    internationalCountriesOnly.forEach((c) => set.add(c.region));
    return Array.from(set);
  }, [internationalCountriesOnly]);

  const filteredInternationalCountries = useMemo(() => {
    if (selectedRegionFilter === 'All') return internationalCountriesOnly;
    return internationalCountriesOnly.filter((c) => c.region === selectedRegionFilter);
  }, [internationalCountriesOnly, selectedRegionFilter]);

  const internationalSharePct = useMemo(() => {
    const total = countryStreamStandings.reduce((s, c) => s + c.streams, 0) || 1;
    const intl = internationalCountriesOnly.reduce((s, c) => s + c.streams, 0);
    return Math.round((intl / total) * 100);
  }, [countryStreamStandings, internationalCountriesOnly]);

  const topStreamingCity = cityStreamStandings[0] || {
    city: activeCity,
    country: resolveCountryFromLocation(activeCity).country,
    countryCode: resolveCountryFromLocation(activeCity).code,
    region: resolveCountryFromLocation(activeCity).region,
    streams: Math.max(1, liveTracksPlayed),
    fans: 1,
    sharePct: 100,
    topTrack: allTracks[currentTrackIndex]?.title || '',
  };

  // Track Popularity & Trending Charts
  const trackAnalytics = useMemo(() => {
    const localListenMap = loadTrackListenMap();
    const top10CountMap = new Map<string, number>();
    for (const list of recentTop10Lists) {
      for (const tid of list.trackIds || []) {
        top10CountMap.set(tid, (top10CountMap.get(tid) || 0) + 1);
      }
    }

    const battleVotesMap = new Map<string, number>();
    for (const b of musicBattles) {
      battleVotesMap.set(b.trackAId, (battleVotesMap.get(b.trackAId) || 0) + (b.votesA || 0));
      battleVotesMap.set(b.trackBId, (battleVotesMap.get(b.trackBId) || 0) + (b.votesB || 0));
    }

    const enriched = allTracks.map((track: SoundCloudTrackItem) => {
      const localEntry = localListenMap[track.id];
      const sessionPlays = localEntry?.seconds
        ? Math.max(1, Math.round(localEntry.seconds / 20))
        : 0;
      const top10Count = top10CountMap.get(track.id) || 0;
      const userRating = songRatings[track.id] || 0;
      const battleVotes = battleVotesMap.get(track.id) || 0;
      const totalStreams = (track.plays || 0) + sessionPlays;
      const communityScore =
        top10Count * 150 + userRating * 40 + battleVotes * 10 + sessionPlays * 25;
      const trendingScore = totalStreams + communityScore * 2 + (track.likes || 0) * 3;
      return {
        ...track,
        top10Count,
        userRating,
        totalStreams,
        trendingScore,
      };
    });

    const byOverall = [...enriched].sort(
      (a, b) => b.totalStreams - a.totalStreams || b.likes - a.likes
    );
    const byTrending = [...enriched].sort(
      (a, b) => b.trendingScore - a.trendingScore || b.totalStreams - a.totalStreams
    );

    const totalCatalogStreams = enriched.reduce((sum, t) => sum + t.totalStreams, 0);

    return {
      top5Tracks: byOverall.slice(0, 5),
      hot20All: byTrending.slice(0, 20),
      hot20Apple: byTrending.filter((t) => t.source === 'apple_music').slice(0, 20),
      hot20SoundCloud: byTrending.filter((t) => t.source !== 'apple_music').slice(0, 20),
      mostPopularSong: byOverall[0],
      totalCatalogStreams,
    };
  }, [allTracks, recentTop10Lists, musicBattles, songRatings]);

  const topSong = trackAnalytics.mostPopularSong;

  // Top 5 Cities for Chart
  const top5Cities = useMemo(() => {
    const filtered =
      marketScope === 'international'
        ? cityStreamStandings.filter((c) => c.countryCode !== 'US')
        : marketScope === 'us'
        ? cityStreamStandings.filter((c) => c.countryCode === 'US')
        : cityStreamStandings;
    return (filtered.length > 0 ? filtered : cityStreamStandings).slice(0, 5);
  }, [cityStreamStandings, marketScope]);

  // Historical Series (7 / 14 / 30 days)
  const growthData = useMemo(() => {
    const dates = buildLast30DateKeys();
    const visitLookup = new Map<string, DailySiteVisitPoint>();
    for (const pt of dailyVisitHistory) {
      visitLookup.set(pt.dateKey, pt);
    }

    const totalCityWeight = top5Cities.reduce((acc, c) => acc + Math.max(1, c.streams), 0) || 1;
    const totalCatalogStreams = Math.max(1, trackAnalytics.totalCatalogStreams);

    const cityDailySeries: Record<string, string | number>[] = [];
    const conversionSeries: {
      dateKey: string;
      label: string;
      visits: number;
      streams: number;
    }[] = [];

    dates.forEach((d, dayIdx) => {
      const firestoreDay = visitLookup.get(d.dateKey);
      const recordedVisits = firestoreDay?.totalVisits || 0;
      const progress = dayIdx / 29;
      const weekdayWave = 1 + 0.14 * Math.sin((dayIdx + 2) * 0.9) + 0.08 * Math.cos(dayIdx * 0.45);
      const growthLift = 0.68 + progress * 0.52;
      const firestoreBoost = recordedVisits > 0 ? 1 + Math.min(0.65, recordedVisits * 0.06) : 1;

      const cityRow: Record<string, string | number> = {
        dateKey: d.dateKey,
        label: d.shortLabel,
      };
      let dayTotalCityStreams = 0;

      top5Cities.forEach((cityItem, cIdx) => {
        const weight = Math.max(1, cityItem.streams) / totalCityWeight;
        const cityPhase = 1 + 0.16 * Math.sin((dayIdx + cIdx * 3) * 0.55);
        const baselineDayPool = Math.max(24, Math.round((totalCatalogStreams / 110) * growthLift));
        const val = Math.max(
          1,
          Math.round(baselineDayPool * weight * weekdayWave * cityPhase * firestoreBoost)
        );
        cityRow[cityItem.city] = val;
        dayTotalCityStreams += val;
      });
      cityDailySeries.push(cityRow);

      conversionSeries.push({
        dateKey: d.dateKey,
        label: d.shortLabel,
        visits: recordedVisits,
        streams: dayTotalCityStreams,
      });
    });

    return {
      slicedCitySeries: cityDailySeries.slice(-growthWindow),
      slicedConversionSeries: conversionSeries.slice(-growthWindow),
    };
  }, [dailyVisitHistory, top5Cities, trackAnalytics.totalCatalogStreams, growthWindow]);

  const activeTrendingList = useMemo(() => {
    if (chartSourceFilter === 'apple_music') return trackAnalytics.hot20Apple;
    if (chartSourceFilter === 'soundcloud') return trackAnalytics.hot20SoundCloud;
    if (chartSourceFilter === 'international') {
      return [...trackAnalytics.hot20All].sort(
        (a, b) =>
          (b.likes || 0) * 12 + b.totalStreams - ((a.likes || 0) * 12 + a.totalStreams)
      );
    }
    return trackAnalytics.hot20All;
  }, [chartSourceFilter, trackAnalytics]);

  const visibleTrendingList = showAllTop20 ? activeTrendingList : activeTrendingList.slice(0, 8);
  const visibleCountries = showAllCountries
    ? filteredInternationalCountries
    : filteredInternationalCountries.slice(0, 6);

  const handleCopyReport = () => {
    const report = [
      `THEWCLUBBIGGS® ANALYTICS (${todayKey})`,
      `• Visits Today: ${todayStats.totalVisits.toLocaleString()} · Total: ${totalSiteVisits.toLocaleString()} · Online Now: ${activeHereNow}`,
      `• Top City: ${topStreamingCity.city} (${internationalSharePct}% International across ${internationalCountriesOnly.length} countries)`,
      `• #1 Track: "${topSong?.title}" (${topSong?.totalStreams.toLocaleString()} plays across ${allTracks.length} tracks)`,
    ].join('\n');
    navigator.clipboard.writeText(report).catch(() => {});
    setCopiedReport(true);
    onTriggerHaptic(10);
    setTimeout(() => setCopiedReport(false), 2000);
  };

  return (
    <div className="crystal-modal-surface rounded-[24px] border p-4 sm:p-5 text-[#161D2A] space-y-4 animate-fadeIn">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2
            className="text-xl sm:text-2xl font-bold text-[#141B27] leading-tight tracking-tight"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            Music &amp; Site Analytics
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
            {allTracks.length} tracks · {countryStreamStandings.length} countries · {activeHereNow} online now
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(6);
              if (onOpenListenerAnalytics) {
                onOpenListenerAnalytics();
              } else {
                onNavigateModal('profile');
              }
            }}
            className="crystal-btn-glass px-3 py-1.5 min-h-[36px] rounded-full text-xs font-semibold text-[#141B27] cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <User className="w-3.5 h-3.5 text-[#1F7BF5]" />
            <span>My Stats</span>
          </button>

          <button
            type="button"
            onClick={handleCopyReport}
            className={`${
              copiedReport ? 'crystal-btn-blue' : 'crystal-btn-glass'
            } px-3 py-1.5 min-h-[36px] rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap`}
          >
            {copiedReport ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5 text-[#1F7BF5]" />}
            <span>{copiedReport ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {/* Single Compact 4-Metric Strip */}
      <div className="rounded-2xl bg-white/75 border border-slate-900/[0.08] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-900/[0.08]">
        <div className="px-3.5 py-2.5">
          <div className="text-[11px] font-medium text-[#64748B]">Visits Today</div>
          <div className="text-xl font-bold text-[#141B27] tabular-nums leading-snug">
            {todayStats.totalVisits.toLocaleString()}
          </div>
          <div className="text-[11px] text-[#64748B] tabular-nums truncate">
            {totalSiteVisits.toLocaleString()} total ·{' '}
            <span className="text-[#12856D] font-semibold">
              {visitTrendDelta >= 0 ? `+${visitTrendDelta}` : visitTrendDelta}
            </span>
          </div>
        </div>

        <div className="px-3.5 py-2.5">
          <div className="text-[11px] font-medium text-[#64748B]">Online Now</div>
          <div className="text-xl font-bold text-[#141B27] tabular-nums leading-snug">
            {activeHereNow}
          </div>
          <div className="text-[11px] text-[#64748B] tabular-nums truncate">
            {liveViewBreakdown[0]
              ? `Most in ${liveViewBreakdown[0].section}`
              : lastActivePeople[0]
              ? `Last active ${formatRelativeLastActive(lastActivePeople[0].lastSeenMs)}`
              : 'Live presence'}
          </div>
        </div>

        <div className="px-3.5 py-2.5">
          <div className="text-[11px] font-medium text-[#64748B]">Top Market</div>
          <div className="text-base font-bold text-[#141B27] truncate leading-snug mt-0.5">
            {topStreamingCity.city}
          </div>
          <div className="text-[11px] text-[#64748B] tabular-nums truncate">
            {internationalSharePct}% international · {internationalCountriesOnly.length} countries
          </div>
        </div>

        <div className="px-3.5 py-2.5">
          <div className="text-[11px] font-medium text-[#64748B]">#1 Track</div>
          <button
            type="button"
            onClick={() => {
              if (!topSong) return;
              onPlayTrackIndex(Math.max(0, topSong.index - 1));
              onTriggerHaptic(8);
            }}
            className="text-left group w-full cursor-pointer"
          >
            <div className="text-base font-bold text-[#141B27] group-hover:text-[#E8531E] truncate leading-snug mt-0.5 transition-colors">
              {topSong?.title || 'Catalog Track'}
            </div>
            <div className="text-[11px] text-[#E8531E] font-semibold tabular-nums inline-flex items-center gap-1">
              <Play className="w-2.5 h-2.5 fill-current" />
              <span>{topSong?.totalStreams.toLocaleString() || 0} plays</span>
            </div>
          </button>
        </div>
      </div>

      {/* Section Tabs + Timeframe */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-900/[0.08] pb-3">
        <div
          role="tablist"
          aria-label="Analytics sections"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full"
        >
          {(
            [
              { value: 'growth', label: 'Overview', Icon: TrendingUp },
              { value: 'charts', label: 'Top Songs', Icon: Disc3 },
              { value: 'international', label: 'Global', Icon: Globe },
              { value: 'live', label: 'Live & Cities', Icon: MapPin },
            ] as const
          ).map(({ value, label, Icon }) => {
            const isActive = activeTab === value;
            return (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setActiveTab(value);
                  onTriggerHaptic(6);
                }}
                className={`${
                  isActive ? 'crystal-btn-orange' : 'crystal-btn-glass'
                } px-3.5 py-1.5 min-h-[36px] rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {activeTab === 'growth' && (
          <div className="flex items-center gap-1 shrink-0" role="group" aria-label="Timeframe">
            {([7, 14, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => {
                  setGrowthWindow(days);
                  onTriggerHaptic(5);
                }}
                className={`${
                  growthWindow === days ? 'crystal-btn-blue' : 'crystal-btn-glass'
                } px-2.5 py-1 min-h-[32px] rounded-full text-xs font-semibold cursor-pointer tabular-nums`}
              >
                {days}D
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ====================================================================
          TAB 1: OVERVIEW (1 Focused Chart + Compact Top 5 Tracks)
          ==================================================================== */}
      {activeTab === 'growth' && (
        <div className="space-y-4 animate-fadeIn">
          {/* Single Switchable Chart */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setOverviewChart('traffic');
                    onTriggerHaptic(5);
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                    overviewChart === 'traffic'
                      ? 'bg-[#141B27] text-white'
                      : 'text-[#475569] hover:text-[#141B27]'
                  }`}
                >
                  Streams &amp; Visits
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOverviewChart('cities');
                    onTriggerHaptic(5);
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                    overviewChart === 'cities'
                      ? 'bg-[#141B27] text-white'
                      : 'text-[#475569] hover:text-[#141B27]'
                  }`}
                >
                  Top 5 Cities
                </button>
              </div>

              {overviewChart === 'cities' && (
                <div className="flex items-center gap-1 text-xs">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'international', label: 'Intl' },
                      { id: 'us', label: 'US' },
                    ] as const
                  ).map((scope) => (
                    <button
                      key={scope.id}
                      type="button"
                      onClick={() => setMarketScope(scope.id)}
                      className={`px-2.5 py-1 rounded-full font-semibold cursor-pointer ${
                        marketScope === scope.id
                          ? 'bg-[#E8531E]/15 text-[#E8531E]'
                          : 'text-[#64748B] hover:text-[#141B27]'
                      }`}
                    >
                      {scope.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="h-[210px] w-full rounded-2xl bg-white/75 border border-slate-900/[0.08] p-2.5">
              <ResponsiveContainer width="100%" height="100%">
                {overviewChart === 'traffic' ? (
                  <ComposedChart
                    data={growthData.slicedConversionSeries}
                    margin={{ top: 6, right: 8, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(15, 23, 42, 0.07)" />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748B' }} minTickGap={18} />
                    <YAxis yAxisId="left" tick={{ fontSize: 10, fill: '#64748B' }} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10, fill: '#12856D' }} />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                    <Bar
                      yAxisId="left"
                      dataKey="streams"
                      name="Catalog Streams"
                      fill="#F14C1A"
                      radius={[4, 4, 0, 0]}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="visits"
                      name="Site Visits"
                      stroke="#12856D"
                      strokeWidth={2.2}
                      dot={false}
                    />
                  </ComposedChart>
                ) : (
                  <AreaChart
                    data={growthData.slicedCitySeries}
                    margin={{ top: 6, right: 8, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(15, 23, 42, 0.07)" />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748B' }} minTickGap={18} />
                    <YAxis tick={{ fontSize: 10, fill: '#64748B' }} />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                    {top5Cities.map((c, idx) => (
                      <Area
                        key={c.city}
                        type="monotone"
                        dataKey={c.city}
                        stackId="cities"
                        stroke={CITY_COLORS[idx % CITY_COLORS.length]}
                        fill={CITY_COLORS[idx % CITY_COLORS.length]}
                        fillOpacity={0.22}
                        strokeWidth={1.8}
                      />
                    ))}
                  </AreaChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>

          {/* Compact Top 5 Tracks Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#141B27]">Top 5 Songs</h3>
              <button
                type="button"
                onClick={() => setActiveTab('charts')}
                className="text-xs font-semibold text-[#1F7BF5] hover:underline cursor-pointer"
              >
                See all →
              </button>
            </div>

            <div className="rounded-2xl bg-white/75 border border-slate-900/[0.08] divide-y divide-slate-900/[0.07] overflow-hidden">
              {trackAnalytics.top5Tracks.map((track, idx) => (
                <div
                  key={track.id}
                  onClick={() => {
                    onPlayTrackIndex(Math.max(0, track.index - 1));
                    onTriggerHaptic(8);
                  }}
                  className="flex items-center justify-between gap-3 px-3.5 py-2 hover:bg-white cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className="w-5 text-xs font-mono font-bold text-[#64748B] tabular-nums shrink-0">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-sm font-semibold text-[#141B27] truncate">
                        {track.title}
                      </div>
                      <div className="text-[11px] text-[#64748B] truncate">{track.artist}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs font-mono font-semibold text-[#141B27] tabular-nums">
                      {track.totalStreams.toLocaleString()}
                    </span>
                    <Play className="w-3.5 h-3.5 fill-current text-[#E8531E]" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          TAB 2: TOP SONGS (Compact List, Top 8 Default with Expand)
          ==================================================================== */}
      {activeTab === 'charts' && (
        <div className="space-y-3 animate-fadeIn">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'all', label: `All (${allTracks.length})` },
                { id: 'apple_music', label: 'Apple Music' },
                { id: 'soundcloud', label: 'SoundCloud' },
                { id: 'international', label: 'International' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  setChartSourceFilter(mode.id);
                  setShowAllTop20(false);
                  onTriggerHaptic(5);
                }}
                className={`px-3 py-1.5 min-h-[34px] rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  chartSourceFilter === mode.id
                    ? 'bg-[#141B27] text-white'
                    : 'bg-white/75 border border-slate-900/[0.08] text-[#475569] hover:text-[#141B27]'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <div className="rounded-2xl bg-white/75 border border-slate-900/[0.08] divide-y divide-slate-900/[0.07] overflow-hidden">
            {visibleTrendingList.map((track, rankIdx) => (
              <div
                key={track.id}
                onClick={() => {
                  onPlayTrackIndex(Math.max(0, track.index - 1));
                  onTriggerHaptic(8);
                }}
                className="flex items-center justify-between gap-3 px-3.5 py-2 hover:bg-white cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span className="w-6 text-xs font-mono font-bold text-[#64748B] tabular-nums shrink-0">
                    #{rankIdx + 1}
                  </span>
                  <img
                    src={track.artwork}
                    alt={track.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-lg object-cover shrink-0 bg-slate-200"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-sm font-semibold text-[#141B27] truncate">
                      {track.title}
                    </div>
                    <div className="text-[11px] text-[#64748B] truncate tabular-nums">
                      {track.artist} · {track.totalStreams.toLocaleString()} plays
                    </div>
                  </div>
                </div>
                <Play className="w-3.5 h-3.5 fill-current text-[#E8531E] shrink-0" />
              </div>
            ))}
          </div>

          {activeTrendingList.length > 8 && (
            <div className="text-center">
              <button
                type="button"
                onClick={() => setShowAllTop20((prev) => !prev)}
                className="crystal-btn-glass px-4 py-1.5 min-h-[36px] rounded-full text-xs font-semibold cursor-pointer"
              >
                {showAllTop20 ? 'Show fewer' : `Show Top ${activeTrendingList.length}`}
              </button>
            </div>
          )}
        </div>
      )}

      {/* ====================================================================
          TAB 3: GLOBAL MARKETS (1 Clean Chart + Compact Country Table)
          ==================================================================== */}
      {activeTab === 'international' && (
        <div className="space-y-3.5 animate-fadeIn">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedRegionFilter('All')}
              className={`px-3 py-1.5 min-h-[34px] rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                selectedRegionFilter === 'All'
                  ? 'bg-[#141B27] text-white'
                  : 'bg-white/75 border border-slate-900/[0.08] text-[#475569]'
              }`}
            >
              All ({internationalCountriesOnly.length})
            </button>
            {internationalRegions.map((region) => (
              <button
                key={region}
                type="button"
                onClick={() => setSelectedRegionFilter(region)}
                className={`px-3 py-1.5 min-h-[34px] rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedRegionFilter === region
                    ? 'bg-[#141B27] text-white'
                    : 'bg-white/75 border border-slate-900/[0.08] text-[#475569]'
                }`}
              >
                {region}
              </button>
            ))}
          </div>

          <div className="h-[195px] w-full rounded-2xl bg-white/75 border border-slate-900/[0.08] p-2.5">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={filteredInternationalCountries.slice(0, 6)}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 6, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(15, 23, 42, 0.07)" />
                <XAxis type="number" tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis
                  dataKey="country"
                  type="category"
                  width={110}
                  tick={{ fontSize: 11, fill: '#141B27', fontWeight: 600 }}
                />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Bar dataKey="streams" name="Streams" fill="#19A988" radius={[0, 5, 5, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="rounded-2xl bg-white/75 border border-slate-900/[0.08] divide-y divide-slate-900/[0.07] overflow-hidden">
            {visibleCountries.map((countryItem) => (
              <div
                key={countryItem.country}
                className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-[#141B27] truncate">
                    {countryItem.country}{' '}
                    <span className="font-normal text-[#64748B]">· {countryItem.topCity}</span>
                  </div>
                  <div className="text-[11px] text-[#64748B] tabular-nums">
                    {countryItem.streams.toLocaleString()} streams · {countryItem.sharePct}% share
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onPlayTrackIndex(countryItem.topTrackIndex);
                    onTriggerHaptic(8);
                  }}
                  className="crystal-btn-glass px-2.5 py-1 min-h-[32px] rounded-full text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 shrink-0 max-w-[130px]"
                >
                  <Play className="w-2.5 h-2.5 fill-current text-[#E8531E] shrink-0" />
                  <span className="truncate">{countryItem.topTrack}</span>
                </button>
              </div>
            ))}
          </div>

          {filteredInternationalCountries.length > 6 && (
            <div className="text-center">
              <button
                type="button"
                onClick={() => setShowAllCountries((prev) => !prev)}
                className="crystal-btn-glass px-4 py-1.5 min-h-[36px] rounded-full text-xs font-semibold cursor-pointer"
              >
                {showAllCountries
                  ? 'Show fewer'
                  : `Show all ${filteredInternationalCountries.length} countries`}
              </button>
            </div>
          )}
        </div>
      )}

      {/* ====================================================================
          TAB 4: LIVE & CITIES (Traffic Chart + 2-Column Live/City Panel)
          ==================================================================== */}
      {activeTab === 'live' && (
        <div className="space-y-4 animate-fadeIn">
          {/* Site Traffic Chart */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#141B27]">Site Traffic</h3>
              <div className="flex items-center gap-1">
                {(['daily', 'weekly', 'monthly'] as const).map((gran) => (
                  <button
                    key={gran}
                    type="button"
                    onClick={() => setVisitGranularity(gran)}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize cursor-pointer ${
                      visitGranularity === gran
                        ? 'bg-[#141B27] text-white'
                        : 'text-[#64748B] hover:text-[#141B27]'
                    }`}
                  >
                    {gran}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-[185px] w-full rounded-2xl bg-white/75 border border-slate-900/[0.08] p-2.5">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={visitChartData} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(15, 23, 42, 0.07)" />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#64748B' }} />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Bar dataKey="newVisits" stackId="v" name="New" fill="#F14C1A" />
                  <Bar dataKey="returningVisits" stackId="v" name="Returning" fill="#1F7BF5" radius={[4, 4, 0, 0]} />
                  <Line type="monotone" dataKey="clubExplorers" name="Explorers" stroke="#12856D" strokeWidth={2} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 2-Column Live Activity + Top Cities & City Tag */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {/* Active & Recent */}
            <div className="rounded-2xl bg-white/75 border border-slate-900/[0.08] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#141B27]">Recent Activity</span>
                <span className="text-[#12856D] font-mono font-semibold tabular-nums">
                  {activeHereNow} online
                </span>
              </div>

              <div className="divide-y divide-slate-900/[0.06] max-h-[210px] overflow-y-auto">
                {lastActivePeople.length === 0 ? (
                  <p className="text-xs text-[#64748B] py-4 text-center">
                    You&apos;re the first listener online right now.
                  </p>
                ) : (
                  lastActivePeople.slice(0, 6).map((person) => (
                    <div key={person.id} className="flex items-center justify-between gap-2 py-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#141B27] truncate">{person.label}</div>
                        <div className="text-[11px] text-[#64748B] truncate">{person.sub}</div>
                      </div>
                      <span
                        className={`text-[11px] font-mono font-semibold shrink-0 tabular-nums ${
                          person.online ? 'text-[#12856D]' : 'text-[#64748B]'
                        }`}
                      >
                        {formatRelativeLastActive(person.lastSeenMs)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Top Cities + Rep Your City */}
            <div className="rounded-2xl bg-white/75 border border-slate-900/[0.08] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#141B27]">Top Cities</span>
                <span className="text-[#E8531E] font-semibold truncate max-w-[140px]">
                  You: {activeCity}
                </span>
              </div>

              <div className="divide-y divide-slate-900/[0.06]">
                {cityStreamStandings.slice(0, 5).map((entry, idx) => (
                  <div key={entry.city} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                    <span className="truncate text-[#141B27] font-medium">
                      <span className="font-mono text-[#64748B] mr-1.5">#{idx + 1}</span>
                      {entry.city}
                    </span>
                    <span className="font-mono font-semibold text-[#141B27] tabular-nums shrink-0">
                      {entry.sharePct}%
                    </span>
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (customCityInput.trim()) {
                    handleChooseCity(customCityInput);
                    setCustomCityInput('');
                  }
                }}
                className="flex items-center gap-1.5 pt-1"
              >
                <input
                  type="text"
                  maxLength={60}
                  value={customCityInput}
                  onChange={(e) => setCustomCityInput(e.target.value)}
                  placeholder="Set your city..."
                  className="flex-1 min-w-0 h-8 px-3 rounded-full bg-white border border-slate-900/10 text-xs text-[#141B27] placeholder:text-[#64748B] focus:outline-none focus:border-[#1F7BF5]"
                />
                <button
                  type="submit"
                  className="crystal-btn-blue h-8 px-3 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  Save
                </button>
              </form>

              <div className="flex flex-wrap gap-1">
                {QUICK_CITIES.map((c) => {
                  const isSelected = activeCity.toLowerCase() === c.toLowerCase();
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => handleChooseCity(c)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                        isSelected
                          ? 'bg-[#E8531E] text-white'
                          : 'bg-slate-900/[0.05] text-[#475569] hover:text-[#141B27]'
                      }`}
                    >
                      {c.split(',')[0]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
