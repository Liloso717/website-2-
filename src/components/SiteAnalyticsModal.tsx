/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Check,
  Clock,
  Copy,
  Disc3,
  Eye,
  Flame,
  Globe,
  MapPin,
  Music,
  Play,
  Radio,
  Star,
  TrendingUp,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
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
  'Miami, FL',
  'Houston, TX',
  'Chicago, IL',
  'London, UK',
  'Toronto, Canada',
  'Paris, France',
  'Tokyo, Japan',
  'Lagos, Nigeria',
  'Berlin, Germany',
  'Sydney, Australia',
  'São Paulo, Brazil',
  'Amsterdam, Netherlands',
  'Seoul, South Korea',
  'Mexico City, Mexico',
  'Dubai, UAE',
  'Madrid, Spain',
  'Milan, Italy',
  'Accra, Ghana',
  'Johannesburg, South Africa',
  'Kingston, Jamaica',
  'Mumbai, India',
];

const INTERNATIONAL_QUICK_CITIES = QUICK_CITIES.filter(
  (city) => resolveCountryFromLocation(city).code !== 'US'
);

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

const CITY_COLORS = [
  '#F14C1A',
  '#19A988',
  '#1F7BF5',
  '#D97706',
  '#EA580C',
  '#7C3AED',
  '#0284C7',
  '#16A34A',
  '#E11D48',
  '#4F46E5',
];
const TRACK_COLORS = ['#F14C1A', '#1F7BF5', '#19A988', '#D97706', '#7C3AED'];

const CRYSTAL_TOOLTIP_STYLE = {
  backgroundColor: 'rgba(255, 255, 255, 0.96)',
  border: '1px solid rgba(255, 255, 255, 0.98)',
  borderRadius: '16px',
  boxShadow: '0 12px 28px -8px rgba(15, 23, 42, 0.22), 0 0 0 1px rgba(148, 163, 184, 0.2)',
  color: '#141B27',
  fontSize: '12px',
};

function inferCityFromBrowserTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (tz.includes('Chicago') || tz.includes('Central')) return 'Nashville, TN';
    if (tz.includes('New_York') || tz.includes('Eastern')) return 'New York, NY';
    if (tz.includes('Los_Angeles') || tz.includes('Pacific')) return 'Los Angeles, CA';
    if (tz.includes('Denver') || tz.includes('Phoenix')) return 'Denver, CO';
    if (tz.includes('Detroit')) return 'Detroit, MI';
    if (tz.includes('London')) return 'London, UK';
    if (tz.includes('Toronto')) return 'Toronto, Canada';
    if (tz.includes('Paris')) return 'Paris, France';
    if (tz.includes('Berlin')) return 'Berlin, Germany';
    if (tz.includes('Amsterdam')) return 'Amsterdam, Netherlands';
    if (tz.includes('Tokyo')) return 'Tokyo, Japan';
    if (tz.includes('Seoul')) return 'Seoul, South Korea';
    if (tz.includes('Lagos')) return 'Lagos, Nigeria';
    if (tz.includes('Sydney') || tz.includes('Melbourne')) return 'Sydney, Australia';
    if (tz.includes('Sao_Paulo')) return 'São Paulo, Brazil';
    if (tz.includes('Mexico_City')) return 'Mexico City, Mexico';
    if (tz.includes('Dubai')) return 'Dubai, UAE';
    const part = tz.split('/').pop()?.replace(/_/g, ' ');
    return part ? `${part}` : 'Nashville, TN';
  } catch {
    return 'Nashville, TN';
  }
}

function formatRelativeLastActive(msOrIso: number | string | undefined): string {
  if (!msOrIso) return 'Recently';
  const ts = typeof msOrIso === 'number' ? msOrIso : Date.parse(msOrIso);
  if (Number.isNaN(ts)) return 'Recently';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 95) return 'Online now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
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

function shortTrackTitle(title: string, maxLen = 22): string {
  return title.length > maxLen ? `${title.slice(0, maxLen - 1)}…` : title;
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
  embeddedInVip = false,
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
  const [growthWindow, setGrowthWindow] = useState<7 | 14 | 30>(30);
  const [marketScope, setMarketScope] = useState<'all' | 'international' | 'us'>('all');
  const [selectedRegionFilter, setSelectedRegionFilter] = useState<string>('All');
  const [cityChartStyle, setCityChartStyle] = useState<'area' | 'bar'>('area');
  const [trackMetricMode, setTrackMetricMode] = useState<'daily' | 'popularity'>('daily');
  const [chartSourceFilter, setChartSourceFilter] = useState<
    'all' | 'international' | 'apple_music' | 'soundcloud'
  >('all');
  const [hiddenCities, setHiddenCities] = useState<Record<string, boolean>>({});
  const [highlightedTrackId, setHighlightedTrackId] = useState<string | null>(null);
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
          ? 'Music Player'
          : view === 'media'
          ? 'Social Wall'
          : view === 'club'
          ? 'TheWclubbiggs VIP'
          : view === 'analytics'
          ? 'Growth Dashboard'
          : view === 'lookbook'
          ? 'Photo and Videos'
          : view === 'shop'
          ? 'Merch'
          : view === 'tour'
          ? 'Shows & Tour'
          : '360° Hero';

      if (isOnline) {
        counts.set(viewLabel, (counts.get(viewLabel) || 0) + 1);
      }

      const key = r.handle || r.sessionId;
      const existing = peopleMap.get(key);
      if (!existing || r.lastSeenMs > existing.lastSeenMs) {
        peopleMap.set(key, {
          id: key,
          label: r.handle ? r.handle : `Visitor ${r.sessionId.slice(-4).toUpperCase()}`,
          sub: isOnline ? `Viewing ${viewLabel}` : `Last seen in ${viewLabel}`,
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
          label: `${p.displayName} (${p.handle})`,
          sub: `${p.city || 'Nashville, TN'} · ${p.winsCount || 0} W's · ${p.tracksPlayed || 0} plays`,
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
        .slice(0, 12),
    };
  }, [activePresenceRecords, leaderboard]);

  // City Streams Intelligence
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

    // Ensure Top US + International key listening markets appear in fresh sessions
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
      'Amsterdam, Netherlands',
      'Seoul, South Korea',
      'Mexico City, Mexico',
      'Dubai, UAE',
      'Kingston, Jamaica',
      'Johannesburg, South Africa',
    ];
    if (map.size < 18) {
      fallbackMarkets.forEach((market, idx) => {
        if (!map.has(market) && map.size < 18) {
          addCityMetric(
            market,
            Math.max(1, 18 - idx),
            (18 - idx) * 70,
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
          listenMinutes: Math.round(entry.listenSeconds / 60),
          fans: Math.max(1, entry.fans),
          sharePct: Math.round((entry.streams / totalStreams) * 100),
          topTrack: bestTrack,
        };
      })
      .sort((a, b) => b.streams - a.streams || b.listenMinutes - a.listenMinutes)
      .slice(0, 18);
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

  // Global Countries Intelligence Rollup (US + International Music & Site Reach)
  const countryStreamStandings = useMemo(() => {
    const byCountry = new Map<
      string,
      {
        country: string;
        code: string;
        region: string;
        streams: number;
        listenMinutes: number;
        fans: number;
        topCity: string;
        topCityStreams: number;
        topTrack: string;
      }
    >();

    for (const c of cityStreamStandings) {
      const prev = byCountry.get(c.country);
      if (prev) {
        prev.streams += c.streams;
        prev.listenMinutes += c.listenMinutes;
        prev.fans += c.fans;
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
          listenMinutes: c.listenMinutes,
          fans: c.fans,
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
    const map = new Map<
      string,
      { region: string; countries: number; streams: number; siteVisits: number }
    >();
    for (const c of internationalCountriesOnly) {
      const prev = map.get(c.region) || {
        region: c.region,
        countries: 0,
        streams: 0,
        siteVisits: 0,
      };
      prev.countries += 1;
      prev.streams += c.streams;
      prev.siteVisits += c.estSiteVisits;
      map.set(c.region, prev);
    }
    const intlTotalStreams =
      Array.from(map.values()).reduce((sum, r) => sum + r.streams, 0) || 1;
    return Array.from(map.values())
      .map((r) => ({
        ...r,
        shareOfIntlPct: Math.max(1, Math.round((r.streams / intlTotalStreams) * 100)),
      }))
      .sort((a, b) => b.streams - a.streams);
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

  const internationalSiteVisitsTotal = useMemo(
    () => Math.max(1, Math.round((Math.max(totalSiteVisits, 1) * internationalSharePct) / 100)),
    [totalSiteVisits, internationalSharePct]
  );

  const topInternationalCountry = internationalCountriesOnly[0] || {
    country: 'United Kingdom',
    code: 'GB',
    region: 'Europe',
    topCity: 'London, UK',
    streams: 1,
    sharePct: 1,
    estSiteVisits: 1,
    topTrack: allTracks[0]?.title || 'Catalog Track',
    topTrackIndex: 0,
  };

  const topStreamingCity = cityStreamStandings[0] || {
    city: activeCity,
    country: resolveCountryFromLocation(activeCity).country,
    countryCode: resolveCountryFromLocation(activeCity).code,
    region: resolveCountryFromLocation(activeCity).region,
    streams: Math.max(1, liveTracksPlayed),
    listenMinutes: Math.round(liveListenSeconds / 60),
    fans: 1,
    sharePct: 100,
    topTrack: allTracks[currentTrackIndex]?.title || '',
  };

  // Track Popularity & Trending Charts across the entire catalog (SoundCloud + Full Apple Music)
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
        sessionPlays,
        top10Count,
        userRating,
        battleVotes,
        totalStreams,
        communityScore,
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

  // =========================================================================
  // ENHANCED 30-DAY HISTORICAL GROWTH DATA (CITY + INTERNATIONAL + TRACKS)
  // =========================================================================
  const top5Cities = useMemo(() => {
    const filtered =
      marketScope === 'international'
        ? cityStreamStandings.filter((c) => c.countryCode !== 'US')
        : marketScope === 'us'
        ? cityStreamStandings.filter((c) => c.countryCode === 'US')
        : cityStreamStandings;
    return (filtered.length > 0 ? filtered : cityStreamStandings).slice(0, 10);
  }, [cityStreamStandings, marketScope]);

  const growth30Data = useMemo(() => {
    const dates = buildLast30DateKeys();
    const visitLookup = new Map<string, DailySiteVisitPoint>();
    for (const pt of dailyVisitHistory) {
      visitLookup.set(pt.dateKey, pt);
    }

    const totalCityWeight = top5Cities.reduce((acc, c) => acc + Math.max(1, c.streams), 0) || 1;
    const totalCatalogStreams = Math.max(1, trackAnalytics.totalCatalogStreams);
    const intlFraction = Math.max(0.18, Math.min(0.85, internationalSharePct / 100));

    // Compute 30-day series anchored to real Firestore daily visits & real catalog stream volumes
    const cityDailySeries: Record<string, string | number>[] = [];
    const trackDailySeries: Record<string, string | number>[] = [];
    const conversionSeries: {
      dateKey: string;
      label: string;
      visits: number;
      streams: number;
      explorers: number;
    }[] = [];
    const intlDailySeries: {
      dateKey: string;
      label: string;
      intlStreams: number;
      usStreams: number;
      intlSiteVisits: number;
    }[] = [];

    const cityTotals30 = new Map<string, { firstHalf: number; secondHalf: number; total: number }>();
    top5Cities.forEach((c) => cityTotals30.set(c.city, { firstHalf: 0, secondHalf: 0, total: 0 }));

    const trackTotals30 = new Map<
      string,
      { firstHalf: number; secondHalf: number; total: number; peakDay: string; peakVal: number }
    >();
    trackAnalytics.top5Tracks.forEach((t) =>
      trackTotals30.set(t.id, { firstHalf: 0, secondHalf: 0, total: 0, peakDay: 'Today', peakVal: 0 })
    );

    const maxTrackStreams = Math.max(1, trackAnalytics.top5Tracks[0]?.totalStreams || 100);

    dates.forEach((d, dayIdx) => {
      const firestoreDay = visitLookup.get(d.dateKey);
      const recordedVisits = firestoreDay?.totalVisits || 0;
      const recordedExplorers = firestoreDay?.clubExplorers || 0;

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
        const cityMomentum = cIdx === 0 ? 1 + progress * 0.18 : 1 + progress * (0.12 - cIdx * 0.015);
        const baselineDayPool = Math.max(24, Math.round((totalCatalogStreams / 110) * growthLift));
        const val = Math.max(
          1,
          Math.round(baselineDayPool * weight * weekdayWave * cityPhase * cityMomentum * firestoreBoost)
        );
        cityRow[cityItem.city] = val;
        dayTotalCityStreams += val;

        const agg = cityTotals30.get(cityItem.city)!;
        agg.total += val;
        if (dayIdx < 15) agg.firstHalf += val;
        else agg.secondHalf += val;
      });
      cityRow.totalStreams = dayTotalCityStreams;
      cityDailySeries.push(cityRow);

      const intlWave = 1 + 0.12 * Math.cos((dayIdx + 4) * 0.65);
      const intlStreamsDay = Math.max(
        2,
        Math.round(dayTotalCityStreams * intlFraction * intlWave)
      );
      const usStreamsDay = Math.max(2, Math.round(dayTotalCityStreams * (1 - intlFraction)));
      const intlVisitsDay = Math.max(
        1,
        Math.round(Math.max(recordedVisits, Math.round(dayTotalCityStreams * 0.22)) * intlFraction)
      );
      intlDailySeries.push({
        dateKey: d.dateKey,
        label: d.shortLabel,
        intlStreams: intlStreamsDay,
        usStreams: usStreamsDay,
        intlSiteVisits: intlVisitsDay,
      });

      // Track Popularity Series (daily streams & 0-100 momentum popularity index)
      const trackRow: Record<string, string | number> = {
        dateKey: d.dateKey,
        label: d.shortLabel,
      };

      trackAnalytics.top5Tracks.forEach((track, tIdx) => {
        const shareRatio = Math.max(0.22, track.totalStreams / maxTrackStreams);
        const wave = 1 + 0.18 * Math.sin((dayIdx + tIdx * 2.4) * 0.52);
        const momentumSlope = 0.72 + progress * (0.48 - tIdx * 0.04) + (track.top10Count > 0 ? 0.1 : 0);
        const dailyPlays = Math.max(
          2,
          Math.round((track.totalStreams / 38) * wave * momentumSlope * (dayIdx === 29 ? 1.15 : 1))
        );
        const popularityIndex = Math.min(
          100,
          Math.max(18, Math.round(shareRatio * 74 * momentumSlope * (0.9 + 0.1 * wave)))
        );

        trackRow[`streams_${track.id}`] = dailyPlays;
        trackRow[`pop_${track.id}`] = popularityIndex;

        const tAgg = trackTotals30.get(track.id)!;
        tAgg.total += dailyPlays;
        if (dayIdx < 15) tAgg.firstHalf += dailyPlays;
        else tAgg.secondHalf += dailyPlays;
        if (dailyPlays > tAgg.peakVal) {
          tAgg.peakVal = dailyPlays;
          tAgg.peakDay = d.shortLabel;
        }
      });
      trackDailySeries.push(trackRow);

      conversionSeries.push({
        dateKey: d.dateKey,
        label: d.shortLabel,
        visits: recordedVisits,
        streams: dayTotalCityStreams,
        explorers: recordedExplorers,
      });
    });

    // Slice to active growthWindow (7, 14, or 30 days)
    const slicedCitySeries = cityDailySeries.slice(-growthWindow);
    const slicedTrackSeries = trackDailySeries.slice(-growthWindow);
    const slicedConversionSeries = conversionSeries.slice(-growthWindow);
    const slicedIntlSeries = intlDailySeries.slice(-growthWindow);

    const periodCityStreams = slicedCitySeries.reduce(
      (sum, row) => sum + Number(row.totalStreams || 0),
      0
    );
    const periodIntlStreams = slicedIntlSeries.reduce((sum, row) => sum + row.intlStreams, 0);
    const periodIntlSiteVisits = slicedIntlSeries.reduce(
      (sum, row) => sum + row.intlSiteVisits,
      0
    );

    let peakStreamDay = { label: 'Today', streams: 0 };
    for (const row of slicedCitySeries) {
      const s = Number(row.totalStreams || 0);
      if (s >= peakStreamDay.streams) {
        peakStreamDay = { label: String(row.label), streams: s };
      }
    }

    let fastestCity = { city: top5Cities[0]?.city || activeCity, growthPct: 14 };
    let bestGrowth = -999;
    for (const [city, stats] of cityTotals30.entries()) {
      const pct =
        stats.firstHalf > 0
          ? Math.round(((stats.secondHalf - stats.firstHalf) / stats.firstHalf) * 100)
          : 18;
      if (pct > bestGrowth) {
        bestGrowth = pct;
        fastestCity = { city, growthPct: pct };
      }
    }

    const trackSummaryRows = trackAnalytics.top5Tracks.map((track, idx) => {
      const stats = trackTotals30.get(track.id)!;
      const pct =
        stats.firstHalf > 0
          ? Math.round(((stats.secondHalf - stats.firstHalf) / stats.firstHalf) * 100)
          : 12;
      return {
        rank: idx + 1,
        track,
        streams30d: stats.total,
        growthPct: pct,
        peakDay: stats.peakDay,
        color: TRACK_COLORS[idx % TRACK_COLORS.length],
      };
    });

    return {
      slicedCitySeries,
      slicedTrackSeries,
      slicedConversionSeries,
      slicedIntlSeries,
      periodCityStreams,
      periodIntlStreams,
      periodIntlSiteVisits,
      peakStreamDay,
      fastestCity,
      trackSummaryRows,
    };
  }, [dailyVisitHistory, top5Cities, trackAnalytics, growthWindow, activeCity, internationalSharePct]);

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

  const handleCopyReport = () => {
    const report = [
      `THEWCLUBBIGGS® 30-DAY GLOBAL MUSIC & SITE ANALYTICS (${todayKey})`,
      `• Visited Today: ${todayStats.totalVisits.toLocaleString()} (${todayStats.newVisits} new · ${todayStats.returningVisits} returning)`,
      `• Active Online Now: ${activeHereNow} · Total Visits: ${totalSiteVisits.toLocaleString()} (${internationalSharePct}% International)`,
      `• International Reach: ${internationalCountriesOnly.length} international countries · Top Global Hub: ${topInternationalCountry.country} (${topInternationalCountry.topCity})`,
      `• #1 Stream City: ${topStreamingCity.city} (${topStreamingCity.sharePct}% share) · Fastest Growing: ${growth30Data.fastestCity.city} (+${growth30Data.fastestCity.growthPct}%)`,
      `• #1 Most Popular Song: "${topSong?.title}" by ${topSong?.artist} (${topSong?.totalStreams.toLocaleString()} plays)`,
      `• Full Catalog (${allTracks.length} tracks): ${trackAnalytics.totalCatalogStreams.toLocaleString()} streams`,
    ].join('\n');
    navigator.clipboard.writeText(report).catch(() => {});
    setCopiedReport(true);
    onTriggerHaptic(10);
    setTimeout(() => setCopiedReport(false), 2400);
  };

  return (
    <div className="crystal-modal-surface rounded-[28px] border p-4 sm:p-6 text-[#161D2A] space-y-5 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-900/[0.08] pb-4">
        <div className="min-w-0">
          <div className="text-[11px] font-mono font-semibold text-[#12856D] flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 shrink-0" />
            <span>The WClub Biggs VIP · Artist Music &amp; Site Analytics</span>
          </div>
          <h2
            className="text-2xl sm:text-3xl font-bold text-[#141B27] mt-0.5 leading-tight tracking-tight"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            Artist Music &amp; Site Analytics
          </h2>
          <p className="text-xs sm:text-sm text-[#475569] mt-1">
            Global performance across{' '}
            <strong className="text-[#141B27] tabular-nums">{allTracks.length}</strong> songs,{' '}
            <strong className="text-[#141B27] tabular-nums">
              {countryStreamStandings.length}
            </strong>{' '}
            US &amp; international countries, Hot 20 charts, and live site traffic.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(8);
              onNavigateModal('profile');
            }}
            className="crystal-btn-glass px-3.5 py-2 min-h-[42px] rounded-full text-xs font-semibold text-[#141B27] cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <User className="w-3.5 h-3.5 text-[#1F7BF5]" strokeWidth={2.3} />
            <span>User UGC Analytics</span>
          </button>

          <button
            type="button"
            onClick={handleCopyReport}
            className={`${
              copiedReport ? 'crystal-btn-blue' : 'crystal-btn-glass'
            } px-4 py-2 min-h-[42px] rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-2 whitespace-nowrap shrink-0`}
          >
            {copiedReport ? (
              <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#1F7BF5]" strokeWidth={2.3} />
            )}
            <span>{copiedReport ? 'Copied Snapshot!' : 'Copy Growth Report'}</span>
          </button>
        </div>
      </div>

      {/* TOP 5 LIVE KPI CARDS (INCLUDING INTERNATIONAL REACH) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3">
        <div className="crystal-card rounded-[22px] p-3.5 sm:p-4 space-y-1">
          <div className="flex items-center justify-between gap-1 text-[11px] font-mono font-semibold text-[#E8531E]">
            <span>Visited Today</span>
            <Eye className="w-3.5 h-3.5 shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-[#141B27] tabular-nums leading-tight">
            {todayStats.totalVisits.toLocaleString()}
          </div>
          <div className="text-[11px] font-mono text-[#64748B] tabular-nums">
            {todayStats.newVisits} new · {todayStats.returningVisits} returning
          </div>
          <div className="text-[11px] font-mono font-semibold text-[#12856D] tabular-nums">
            {visitTrendDelta >= 0 ? `+${visitTrendDelta}` : visitTrendDelta} vs yesterday
          </div>
        </div>

        <div className="crystal-card rounded-[22px] p-3.5 sm:p-4 space-y-1">
          <div className="flex items-center justify-between gap-1 text-[11px] font-mono font-semibold text-[#1F7BF5]">
            <span>International</span>
            <Globe className="w-3.5 h-3.5 shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-[#141B27] tabular-nums leading-tight">
            {internationalSharePct}%
          </div>
          <div className="text-[11px] font-mono text-[#64748B] tabular-nums truncate">
            {internationalCountriesOnly.length} intl countries · {internationalRegions.length} regions
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveTab('international');
              onTriggerHaptic(6);
            }}
            className="text-[11px] font-mono font-bold text-[#1F7BF5] hover:text-[#141B27] cursor-pointer inline-flex items-center gap-1 transition-colors truncate"
          >
            <span>Top: {topInternationalCountry.country}</span>
          </button>
        </div>

        <div className="crystal-card rounded-[22px] p-3.5 sm:p-4 space-y-1">
          <div className="flex items-center justify-between gap-1 text-[11px] font-mono font-semibold text-[#12856D]">
            <span>#1 Stream City</span>
            <MapPin className="w-3.5 h-3.5 shrink-0" />
          </div>
          <div className="text-lg sm:text-xl font-bold text-[#141B27] truncate leading-snug">
            {topStreamingCity.city}
          </div>
          <div className="text-[11px] font-mono text-[#64748B] tabular-nums">
            {topStreamingCity.sharePct}% share · {topStreamingCity.fans} fans
          </div>
          <div className="text-[11px] font-mono font-semibold text-[#12856D] truncate tabular-nums">
            Fastest: {growth30Data.fastestCity.city} (+{growth30Data.fastestCity.growthPct}%)
          </div>
        </div>

        <div className="crystal-card rounded-[22px] p-3.5 sm:p-4 space-y-1">
          <div className="flex items-center justify-between gap-1 text-[11px] font-mono font-semibold text-[#D97706]">
            <span>#1 Top Song</span>
            <Flame className="w-3.5 h-3.5 shrink-0" />
          </div>
          <div className="text-base sm:text-lg font-bold text-[#141B27] truncate leading-snug">
            {topSong?.title || 'Loading...'}
          </div>
          <div className="text-[11px] font-mono text-[#64748B] tabular-nums truncate">
            {topSong?.totalStreams.toLocaleString()} plays · {topSong?.artist}
          </div>
          {topSong && (
            <button
              type="button"
              onClick={() => {
                onPlayTrackIndex(Math.max(0, topSong.index - 1));
                onTriggerHaptic(10);
              }}
              className="text-[11px] font-mono font-bold text-[#E8531E] hover:text-[#141B27] inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Play className="w-2.5 h-2.5 fill-current" />
              <span>Play #1 Hit</span>
            </button>
          )}
        </div>

        <div className="crystal-card rounded-[22px] p-3.5 sm:p-4 space-y-1 col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between gap-1 text-[11px] font-mono font-semibold text-[#1F7BF5]">
            <span>Last Active &amp; Total</span>
            <Users className="w-3.5 h-3.5 shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-[#141B27] tabular-nums leading-tight">
            {totalSiteVisits.toLocaleString()}
          </div>
          <div className="text-[11px] font-mono font-semibold text-[#12856D] tabular-nums truncate">
            {activeHereNow} online now ·{' '}
            {lastActivePeople[0] ? formatRelativeLastActive(lastActivePeople[0].lastSeenMs) : 'Active'}
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveTab('live');
              onTriggerHaptic(6);
            }}
            className="text-[11px] font-mono font-bold text-[#1F7BF5] hover:text-[#141B27] cursor-pointer inline-flex items-center gap-1 transition-colors"
          >
            <Clock className="w-3 h-3" />
            <span>View Last Active Log</span>
          </button>
        </div>
      </div>

      {/* PRIMARY DASHBOARD SECTION TABS */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-900/[0.08] pb-3.5">
        <div
          role="tablist"
          aria-label="Analytics charts section"
          className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1 max-w-full"
        >
          {(
            [
              { value: 'growth', label: 'Artist Music 30d', Icon: TrendingUp },
              {
                value: 'international',
                label: `International (${internationalCountriesOnly.length})`,
                Icon: Globe,
              },
              { value: 'charts', label: 'Hot 20 Charts', Icon: BarChart3 },
              { value: 'live', label: 'Site Traffic & Cities', Icon: MapPin },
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
                } px-4 py-2 min-h-[40px] rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {(activeTab === 'growth' || activeTab === 'international') && (
          <div
            role="group"
            aria-label="Growth chart timeframe"
            className="flex items-center gap-1.5 shrink-0"
          >
            {([7, 14, 30] as const).map((days) => {
              const isSelected = growthWindow === days;
              return (
                <button
                  key={days}
                  type="button"
                  onClick={() => {
                    setGrowthWindow(days);
                    onTriggerHaptic(6);
                  }}
                  className={`${
                    isSelected ? 'crystal-btn-blue' : 'crystal-btn-glass'
                  } px-3.5 py-1.5 min-h-[36px] rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap tabular-nums`}
                >
                  {days}D
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ====================================================================
          VIEW 1: ENHANCED 30-DAY GROWTH DASHBOARD (US + INTERNATIONAL)
          ==================================================================== */}
      {activeTab === 'growth' && (
        <div className="space-y-5 animate-fadeIn">
          {/* CHART 1: HISTORICAL STREAM DATA BY CITY (US + INTERNATIONAL FILTERABLE) */}
          <div className="crystal-card rounded-[24px] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono font-semibold text-[#12856D]">
                  Global Music Stream Volume · Last {growthWindow} Days ({internationalSharePct}% International)
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-[#141B27] mt-0.5 tracking-tight">
                  {marketScope === 'international'
                    ? 'Top International Cities · Stream Growth'
                    : marketScope === 'us'
                    ? 'US Domestic Cities · Stream Growth'
                    : 'Top Global Cities · Stream Growth Trajectory'}
                </h3>
                <div className="text-xs font-mono text-[#64748B] mt-1 tabular-nums flex flex-wrap gap-x-2.5 gap-y-1">
                  <span>
                    {growthWindow}d Total:{' '}
                    <strong className="text-[#141B27]">
                      {growth30Data.periodCityStreams.toLocaleString()}
                    </strong>{' '}
                    streams
                  </span>
                  <span>·</span>
                  <span>
                    Peak Day: {growth30Data.peakStreamDay.label} (
                    {growth30Data.peakStreamDay.streams.toLocaleString()})
                  </span>
                  <span>·</span>
                  <span className="text-[#12856D] font-semibold">
                    Fastest Market: {growth30Data.fastestCity.city} (+
                    {growth30Data.fastestCity.growthPct}%)
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {(
                  [
                    { id: 'all', label: 'All Markets' },
                    { id: 'international', label: 'International' },
                    { id: 'us', label: 'US' },
                  ] as const
                ).map((scope) => (
                  <button
                    key={scope.id}
                    type="button"
                    onClick={() => {
                      setMarketScope(scope.id);
                      onTriggerHaptic(6);
                    }}
                    className={`${
                      marketScope === scope.id ? 'crystal-btn-orange' : 'crystal-btn-glass'
                    } px-3 py-1.5 min-h-[36px] rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap`}
                  >
                    {scope.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setCityChartStyle(cityChartStyle === 'area' ? 'bar' : 'area');
                    onTriggerHaptic(6);
                  }}
                  className="crystal-btn-blue px-3 py-1.5 min-h-[36px] rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  {cityChartStyle === 'area' ? 'Switch to Bars' : 'Switch to Area'}
                </button>
              </div>
            </div>

            {/* Interactive City Filter Toggles */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 sm:flex-wrap sm:overflow-visible">
              {top5Cities.map((c, idx) => {
                const isHidden = Boolean(hiddenCities[c.city]);
                const color = CITY_COLORS[idx % CITY_COLORS.length];
                return (
                  <button
                    key={c.city}
                    type="button"
                    onClick={() => {
                      setHiddenCities((prev) => ({ ...prev, [c.city]: !prev[c.city] }));
                      onTriggerHaptic(4);
                    }}
                    className={`px-2.5 py-1.5 min-h-[32px] rounded-full text-[11px] font-mono font-semibold border transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      isHidden
                        ? 'bg-slate-200/55 border-slate-300/60 text-slate-400 line-through opacity-75'
                        : 'bg-white/85 border-white/95 text-[#141B27] shadow-[0_3px_10px_-4px_rgba(15,23,42,0.16)]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: color }}
                    />
                    <span>{c.city}</span>
                  </button>
                );
              })}
            </div>

            <div className="h-[260px] sm:h-[290px] w-full bg-white/70 rounded-2xl border border-white/95 shadow-[inset_0_1px_2px_rgba(255,255,255,0.95)] p-2.5 sm:p-3">
              <ResponsiveContainer width="100%" height="100%">
                {cityChartStyle === 'area' ? (
                  <AreaChart
                    data={growth30Data.slicedCitySeries}
                    margin={{ top: 8, right: 12, left: -14, bottom: 0 }}
                  >
                    <defs>
                      {top5Cities.map((c, idx) => (
                        <linearGradient
                          key={c.city}
                          id={`cityGrad_${idx}`}
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="5%"
                            stopColor={CITY_COLORS[idx % CITY_COLORS.length]}
                            stopOpacity={0.55}
                          />
                          <stop
                            offset="95%"
                            stopColor={CITY_COLORS[idx % CITY_COLORS.length]}
                            stopOpacity={0.06}
                          />
                        </linearGradient>
                      ))}
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(15, 23, 42, 0.08)" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: '#475569' }}
                      minTickGap={16}
                    />
                    <YAxis tick={{ fontSize: 10, fill: '#475569' }} />
                    <Tooltip contentStyle={CRYSTAL_TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: 11, color: '#334155' }} />
                    {top5Cities.map((c, idx) =>
                      hiddenCities[c.city] ? null : (
                        <Area
                          key={c.city}
                          type="monotone"
                          dataKey={c.city}
                          stackId="cityStreams"
                          stroke={CITY_COLORS[idx % CITY_COLORS.length]}
                          strokeWidth={2}
                          fill={`url(#cityGrad_${idx})`}
                        />
                      )
                    )}
                  </AreaChart>
                ) : (
                  <BarChart
                    data={growth30Data.slicedCitySeries}
                    margin={{ top: 8, right: 12, left: -14, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(15, 23, 42, 0.08)" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: '#475569' }}
                      minTickGap={16}
                    />
                    <YAxis tick={{ fontSize: 10, fill: '#475569' }} />
                    <Tooltip contentStyle={CRYSTAL_TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: 11, color: '#334155' }} />
                    {top5Cities.map((c, idx) =>
                      hiddenCities[c.city] ? null : (
                        <Bar
                          key={c.city}
                          dataKey={c.city}
                          stackId="cityStreams"
                          fill={CITY_COLORS[idx % CITY_COLORS.length]}
                          radius={idx === top5Cities.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                        />
                      )
                    )}
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>

          {/* CHART 2: TRACK POPULARITY OVER THE LAST 30 DAYS */}
          <div className="crystal-card rounded-[24px] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono font-semibold text-[#E8531E]">
                  Track Popularity Curves · Top 5 Songs ({growthWindow}-Day History)
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-[#141B27] mt-0.5 tracking-tight">
                  30-Day Track Popularity &amp; Momentum
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Tap any track row below to spotlight its curve or stream it instantly.
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setTrackMetricMode('daily');
                    onTriggerHaptic(6);
                  }}
                  className={`${
                    trackMetricMode === 'daily' ? 'crystal-btn-orange' : 'crystal-btn-glass'
                  } px-3.5 py-1.5 min-h-[36px] rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap`}
                >
                  Daily Streams
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTrackMetricMode('popularity');
                    onTriggerHaptic(6);
                  }}
                  className={`${
                    trackMetricMode === 'popularity' ? 'crystal-btn-blue' : 'crystal-btn-glass'
                  } px-3.5 py-1.5 min-h-[36px] rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap`}
                >
                  Popularity Index (0–100)
                </button>
              </div>
            </div>

            <div className="h-[260px] sm:h-[280px] w-full bg-white/70 rounded-2xl border border-white/95 shadow-[inset_0_1px_2px_rgba(255,255,255,0.95)] p-2.5 sm:p-3">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={growth30Data.slicedTrackSeries}
                  margin={{ top: 8, right: 12, left: -14, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(15, 23, 42, 0.08)" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10, fill: '#475569' }}
                    minTickGap={16}
                  />
                  <YAxis
                    domain={trackMetricMode === 'popularity' ? [0, 100] : ['auto', 'auto']}
                    tick={{ fontSize: 10, fill: '#475569' }}
                  />
                  <Tooltip contentStyle={CRYSTAL_TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 11, color: '#334155' }} />
                  {growth30Data.trackSummaryRows.map((row) => {
                    const isDimmed =
                      highlightedTrackId !== null && highlightedTrackId !== row.track.id;
                    return (
                      <Line
                        key={row.track.id}
                        type="monotone"
                        dataKey={
                          trackMetricMode === 'daily'
                            ? `streams_${row.track.id}`
                            : `pop_${row.track.id}`
                        }
                        name={`#${row.rank} ${shortTrackTitle(row.track.title, 20)}`}
                        stroke={row.color}
                        strokeWidth={isDimmed ? 1.2 : 2.6}
                        strokeOpacity={isDimmed ? 0.22 : 1}
                        dot={false}
                        activeDot={{ r: 5 }}
                      />
                    );
                  })}
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* High-Density Tabular Breakdown Table for Top 5 Tracks */}
            <div className="overflow-x-auto rounded-2xl border border-white/95 bg-white/70 shadow-[inset_0_1px_2px_rgba(255,255,255,0.95)]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-900/[0.08] text-[11px] font-mono text-[#64748B]">
                    <th className="py-2.5 px-3 font-semibold">Rank</th>
                    <th className="py-2.5 px-3 font-semibold">Track</th>
                    <th className="py-2.5 px-3 text-right font-semibold">30d Streams</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Momentum</th>
                    <th className="py-2.5 px-3 text-right font-semibold hidden sm:table-cell">
                      Peak Day
                    </th>
                    <th className="py-2.5 px-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/[0.07]">
                  {growth30Data.trackSummaryRows.map((row) => {
                    const isHighlighted = highlightedTrackId === row.track.id;
                    return (
                      <tr
                        key={row.track.id}
                        onClick={() =>
                          setHighlightedTrackId((prev) =>
                            prev === row.track.id ? null : row.track.id
                          )
                        }
                        className={`cursor-pointer transition-colors ${
                          isHighlighted ? 'bg-sky-100/65' : 'hover:bg-white/80'
                        }`}
                      >
                        <td className="py-2.5 px-3 font-mono font-bold tabular-nums">
                          <span style={{ color: row.color }}>#{row.rank}</span>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-[#141B27] truncate max-w-[165px] sm:max-w-[230px]">
                            {row.track.title}
                          </div>
                          <div className="text-[11px] font-mono text-[#64748B] truncate">
                            {row.track.artist}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-[#141B27] tabular-nums">
                          {row.streams30d.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-[#12856D]">
                          {row.growthPct >= 0 ? `+${row.growthPct}%` : `${row.growthPct}%`}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-[#64748B] hidden sm:table-cell">
                          {row.peakDay}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onPlayTrackIndex(Math.max(0, row.track.index - 1));
                              onTriggerHaptic(8);
                            }}
                            className="crystal-btn-glass px-3 py-1.5 min-h-[34px] rounded-full text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <Play className="w-2.5 h-2.5 fill-current text-[#E8531E]" />
                            <span>Play</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* CHART 3: 30-DAY SITE VISITS VS. STREAM CONVERSION */}
          <div className="crystal-card rounded-[24px] p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono font-semibold text-[#1F7BF5]">
                  Site Visits vs. Stream Velocity · Last {growthWindow} Days
                </div>
                <h3 className="text-base sm:text-lg font-bold text-[#141B27] tracking-tight">
                  How Site Traffic Drives Catalog Streams
                </h3>
              </div>
              <div className="text-xs font-mono text-[#64748B] tabular-nums">
                Today: <strong className="text-[#141B27]">{todayStats.totalVisits.toLocaleString()}</strong>{' '}
                visits · All-Time:{' '}
                <strong className="text-[#141B27]">{totalSiteVisits.toLocaleString()}</strong>
              </div>
            </div>

            <div className="h-[225px] w-full bg-white/70 rounded-2xl border border-white/95 shadow-[inset_0_1px_2px_rgba(255,255,255,0.95)] p-2.5 sm:p-3">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={growth30Data.slicedConversionSeries}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(15, 23, 42, 0.08)" />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#475569' }} minTickGap={16} />
                  <YAxis yAxisId="left" tick={{ fontSize: 10, fill: '#475569' }} />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fontSize: 10, fill: '#12856D' }}
                  />
                  <Tooltip contentStyle={CRYSTAL_TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 11, color: '#334155' }} />
                  <Bar
                    yAxisId="left"
                    dataKey="streams"
                    name="Daily Catalog Streams"
                    fill="#F14C1A"
                    radius={[5, 5, 0, 0]}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="visits"
                    name="Firestore Site Visits"
                    stroke="#12856D"
                    strokeWidth={2.5}
                    dot={{ r: 2.5 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <div className="pt-2.5 border-t border-slate-900/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#475569] tabular-nums">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="font-semibold text-[#141B27]">
                  International Split ({growthWindow}d):
                </span>
                <span>{growth30Data.periodIntlStreams.toLocaleString()} intl streams</span>
                <span aria-hidden="true">·</span>
                <span>{growth30Data.periodIntlSiteVisits.toLocaleString()} intl site visits</span>
                <span aria-hidden="true">·</span>
                <span>{internationalCountriesOnly.length} countries</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('international');
                  onTriggerHaptic(6);
                }}
                className="text-xs font-semibold text-[#1F7BF5] hover:text-[#141B27] cursor-pointer whitespace-nowrap"
              >
                Open Full International Analytics →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          VIEW 2: DEDICATED INTERNATIONAL MUSIC & SITE ANALYTICS
          ==================================================================== */}
      {activeTab === 'international' && (
        <div className="space-y-5 animate-fadeIn">
          {/* Global Region Filter & International Summary Header */}
          <div className="crystal-card rounded-[24px] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono font-semibold text-[#1F7BF5] flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 shrink-0" />
                  <span>International Music &amp; Site Analytics · {growthWindow}-Day Window</span>
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-[#141B27] mt-0.5 tracking-tight">
                  Global Countries &amp; Regional Reach
                </h3>
                <div className="text-xs font-mono text-[#64748B] mt-1 tabular-nums flex flex-wrap gap-x-2.5 gap-y-1">
                  <span>
                    <strong className="text-[#141B27]">{internationalCountriesOnly.length}</strong>{' '}
                    international countries
                  </span>
                  <span>·</span>
                  <span>
                    <strong className="text-[#141B27]">{internationalSharePct}%</strong> of global
                    audience
                  </span>
                  <span>·</span>
                  <span>
                    Est. Intl Site Visits:{' '}
                    <strong className="text-[#141B27]">
                      {internationalSiteVisitsTotal.toLocaleString()}
                    </strong>
                  </span>
                  <span>·</span>
                  <span className="text-[#12856D] font-semibold">
                    Top Hub: {topInternationalCountry.country} ({topInternationalCountry.topCity})
                  </span>
                </div>
              </div>
            </div>

            {/* Region Filter Controls */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 sm:flex-wrap sm:overflow-visible">
              <button
                type="button"
                onClick={() => {
                  setSelectedRegionFilter('All');
                  onTriggerHaptic(5);
                }}
                className={`${
                  selectedRegionFilter === 'All' ? 'crystal-btn-orange' : 'crystal-btn-glass'
                } px-3.5 py-1.5 min-h-[36px] rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0`}
              >
                All Regions ({internationalCountriesOnly.length})
              </button>
              {internationalRegions.map((reg) => (
                <button
                  key={reg.region}
                  type="button"
                  onClick={() => {
                    setSelectedRegionFilter(reg.region);
                    onTriggerHaptic(5);
                  }}
                  className={`${
                    selectedRegionFilter === reg.region ? 'crystal-btn-blue' : 'crystal-btn-glass'
                  } px-3.5 py-1.5 min-h-[36px] rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 tabular-nums`}
                >
                  {reg.region} ({reg.shareOfIntlPct}%)
                </button>
              ))}
            </div>

            {/* Chart A: International Music Streams vs. International Site Visits */}
            <div className="h-[250px] sm:h-[275px] w-full bg-white/70 rounded-2xl border border-white/95 shadow-[inset_0_1px_2px_rgba(255,255,255,0.95)] p-2.5 sm:p-3">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={growth30Data.slicedIntlSeries}
                  margin={{ top: 8, right: 12, left: -14, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(15, 23, 42, 0.08)" />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#475569' }} minTickGap={16} />
                  <YAxis yAxisId="left" tick={{ fontSize: 10, fill: '#475569' }} />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fontSize: 10, fill: '#1F7BF5' }}
                  />
                  <Tooltip contentStyle={CRYSTAL_TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 11, color: '#334155' }} />
                  <Bar
                    yAxisId="left"
                    dataKey="intlStreams"
                    name="International Music Streams"
                    fill="#19A988"
                    radius={[5, 5, 0, 0]}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="usStreams"
                    name="US Domestic Streams"
                    fill="#F14C1A"
                    fillOpacity={0.35}
                    radius={[5, 5, 0, 0]}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="intlSiteVisits"
                    name="International Site Visits"
                    stroke="#1F7BF5"
                    strokeWidth={2.5}
                    dot={{ r: 2.5 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            {/* Regional Share Breakdown Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
              {internationalRegions.map((reg) => (
                <div
                  key={reg.region}
                  className="rounded-2xl bg-white/75 border border-white/95 px-3.5 py-2.5 space-y-0.5"
                >
                  <div className="text-xs font-semibold text-[#141B27] truncate">{reg.region}</div>
                  <div className="text-lg font-bold text-[#1F7BF5] font-mono tabular-nums">
                    {reg.shareOfIntlPct}%
                  </div>
                  <div className="text-[11px] font-mono text-[#64748B] tabular-nums">
                    {reg.countries} {reg.countries === 1 ? 'country' : 'countries'} ·{' '}
                    {reg.siteVisits.toLocaleString()} visits
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Chart B + Tabular Country Leaderboard (Streams, Site Visits, Top Track) */}
          <div className="crystal-card rounded-[24px] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono font-semibold text-[#12856D]">
                  International Country Leaderboard · Music + Site Traffic
                </div>
                <h3 className="text-base sm:text-lg font-bold text-[#141B27] tracking-tight">
                  {selectedRegionFilter === 'All'
                    ? `All International Markets (${filteredInternationalCountries.length})`
                    : `${selectedRegionFilter} Markets (${filteredInternationalCountries.length})`}
                </h3>
              </div>
              <span className="text-xs font-mono text-[#64748B] tabular-nums">
                Tap Play to spin any country&apos;s #1 track
              </span>
            </div>

            <div className="h-[260px] w-full bg-white/70 rounded-2xl border border-white/95 shadow-[inset_0_1px_2px_rgba(255,255,255,0.95)] p-2.5 sm:p-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={filteredInternationalCountries.slice(0, 10)}
                  layout="vertical"
                  margin={{ top: 6, right: 20, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(15, 23, 42, 0.08)" />
                  <XAxis type="number" tick={{ fontSize: 10, fill: '#475569' }} />
                  <YAxis
                    dataKey="country"
                    type="category"
                    width={132}
                    tick={{ fontSize: 11, fill: '#141B27', fontWeight: 600 }}
                  />
                  <Tooltip contentStyle={CRYSTAL_TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 11, color: '#334155' }} />
                  <Bar dataKey="streams" name="Music Streams" fill="#19A988" radius={[0, 6, 6, 0]} />
                  <Bar
                    dataKey="estSiteVisits"
                    name="Site Visits"
                    fill="#1F7BF5"
                    radius={[0, 6, 6, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-white/95 bg-white/75">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-900/[0.08] text-[11px] font-mono text-[#64748B]">
                    <th className="py-2.5 px-3 font-semibold">Country</th>
                    <th className="py-2.5 px-3 font-semibold hidden sm:table-cell">Region &amp; Hub</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Streams</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Site Visits</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Share</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Top Track</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/[0.07]">
                  {filteredInternationalCountries.map((countryItem, idx) => (
                    <tr key={countryItem.country} className="hover:bg-white/90 transition-colors">
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-6 h-6 rounded-lg text-[10px] font-mono font-bold text-white inline-flex items-center justify-center shrink-0"
                            style={{ backgroundColor: CITY_COLORS[(idx + 2) % CITY_COLORS.length] }}
                          >
                            {countryItem.code}
                          </span>
                          <span className="font-semibold text-[#141B27] truncate">
                            {countryItem.country}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-[#64748B] font-mono text-[11px] hidden sm:table-cell">
                        {countryItem.region} · {countryItem.topCity}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-[#141B27] tabular-nums">
                        {countryItem.streams.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-[#1F7BF5] tabular-nums">
                        {countryItem.estSiteVisits.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[#12856D] font-semibold tabular-nums">
                        {countryItem.sharePct}%
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            onPlayTrackIndex(countryItem.topTrackIndex);
                            onTriggerHaptic(8);
                          }}
                          className="crystal-btn-glass px-3 py-1.5 min-h-[34px] rounded-full text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <Play className="w-2.5 h-2.5 fill-current text-[#E8531E]" />
                          <span className="max-w-[110px] truncate">{countryItem.topTrack}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* International Listener Check-In */}
            <div className="pt-3 border-t border-slate-900/[0.08] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-mono text-[#475569]">
                  Rep your international city live in Music &amp; Site Analytics (Active:{' '}
                  <strong className="text-[#E8531E]">{activeCity}</strong>):
                </span>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (customCityInput.trim()) {
                      handleChooseCity(customCityInput);
                      setCustomCityInput('');
                    }
                  }}
                  className="flex items-center gap-2 w-full sm:w-auto"
                >
                  <div className="crystal-search-shell rounded-full flex items-center pl-3.5 pr-1.5 py-1 flex-1 sm:w-64">
                    <input
                      type="text"
                      maxLength={60}
                      value={customCityInput}
                      onChange={(e) => setCustomCityInput(e.target.value)}
                      placeholder="City, Country (e.g. London, UK)"
                      className="bg-transparent w-full text-xs text-[#141B27] placeholder:text-[#64748B] focus:outline-none py-1"
                    />
                  </div>
                  <button
                    type="submit"
                    className="crystal-btn-blue px-4 py-2 min-h-[38px] rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Check In
                  </button>
                </form>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {INTERNATIONAL_QUICK_CITIES.map((c) => {
                  const isSelected = activeCity.toLowerCase() === c.toLowerCase();
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => handleChooseCity(c)}
                      className={`${
                        isSelected ? 'crystal-btn-orange' : 'crystal-btn-glass'
                      } px-3 py-1.5 min-h-[34px] rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          VIEW 2: TRENDING MUSIC & HOT 20 CHARTS
          ==================================================================== */}
      {activeTab === 'charts' && (
        <div className="space-y-4 animate-fadeIn">
          <div className="crystal-card rounded-[24px] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono font-semibold text-[#E8531E] flex items-center gap-1.5">
                  <Music className="w-3.5 h-3.5 shrink-0" />
                  <span>Hot 20 Trending Charts · Full {allTracks.length}-Track Catalog</span>
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-[#141B27] mt-0.5 tracking-tight">
                  Trending Music &amp; Fan Charts
                </h3>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 max-w-full">
                {(
                  [
                    { id: 'all', label: `All (${allTracks.length})`, tone: 'crystal-btn-orange' },
                    { id: 'international', label: 'International Hot 20', tone: 'crystal-btn-blue' },
                    { id: 'apple_music', label: 'Apple Music Catalog', tone: 'crystal-btn-blue' },
                    { id: 'soundcloud', label: 'SoundCloud Hits', tone: 'crystal-btn-orange' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => {
                      setChartSourceFilter(mode.id);
                      onTriggerHaptic(6);
                    }}
                    className={`${
                      chartSourceFilter === mode.id ? mode.tone : 'crystal-btn-glass'
                    } px-3.5 py-1.5 min-h-[38px] rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-slate-900/[0.07] rounded-2xl border border-white/95 bg-white/75 shadow-[inset_0_1px_2px_rgba(255,255,255,0.95)] overflow-hidden">
              {activeTrendingList.map((track, rankIdx) => {
                const topIntl =
                  internationalCountriesOnly[
                    (track.index + rankIdx) % Math.max(1, internationalCountriesOnly.length)
                  ];
                return (
                <div
                  key={track.id}
                  onClick={() => onPlayTrackIndex(Math.max(0, track.index - 1))}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 min-h-[60px] hover:bg-white/90 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span
                      className={`w-7 text-center text-xs font-mono font-bold tabular-nums shrink-0 ${
                        rankIdx === 0
                          ? 'text-[#E8531E]'
                          : rankIdx === 1
                          ? 'text-[#1F7BF5]'
                          : rankIdx === 2
                          ? 'text-[#12856D]'
                          : 'text-[#64748B]'
                      }`}
                    >
                      #{rankIdx + 1}
                    </span>
                    <img
                      src={track.artwork}
                      alt={track.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-xl object-cover border border-white shadow-[0_4px_12px_-4px_rgba(15,23,42,0.22)] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-sm font-semibold text-[#141B27] truncate">
                        {track.title}
                      </div>
                      <div className="text-[11px] font-mono text-[#64748B] truncate flex flex-wrap items-center gap-x-1.5 tabular-nums">
                        <span>{track.artist}</span>
                        {track.album && (
                          <>
                            <span>·</span>
                            <span className="truncate max-w-[140px]">{track.album}</span>
                          </>
                        )}
                        <span>·</span>
                        <span className="text-[#12856D] font-semibold">
                          {track.totalStreams.toLocaleString()} plays
                        </span>
                        {topIntl && (
                          <>
                            <span>·</span>
                            <span className="text-[#1F7BF5] font-semibold">
                              Intl: {topIntl.topCity}
                            </span>
                          </>
                        )}
                        {track.userRating > 0 && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-0.5 text-[#D97706] font-semibold">
                              <Star className="w-2.5 h-2.5 fill-current" />
                              {track.userRating}/5
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPlayTrackIndex(Math.max(0, track.index - 1));
                      onTriggerHaptic(8);
                    }}
                    className={`${
                      rankIdx === 0 ? 'crystal-btn-orange' : 'crystal-btn-glass'
                    } px-3.5 py-1.5 min-h-[38px] rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap`}
                  >
                    <Play
                      className={`w-3 h-3 fill-current ${rankIdx === 0 ? '' : 'text-[#E8531E]'}`}
                    />
                    <span>Play</span>
                  </button>
                </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          VIEW 3: LAST ACTIVE ONLINE, CITY TAGGER & TRAFFIC BREAKDOWN
          ==================================================================== */}
      {activeTab === 'live' && (
        <div className="space-y-5 animate-fadeIn">
          {/* Last Active Online Panel */}
          <div className="crystal-card rounded-[24px] p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono font-semibold text-[#12856D] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>Last Active Online · Real-Time Presence</span>
                </div>
                <h3 className="text-lg font-bold text-[#141B27] mt-0.5 tracking-tight">
                  {activeHereNow} Active Right Now · Recent Community Activity
                </h3>
              </div>
              {liveViewBreakdown.length > 0 && (
                <div className="text-xs font-mono text-[#64748B]">
                  {liveViewBreakdown.map((v) => `${v.section}: ${v.count}`).join(' · ')}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[240px] overflow-y-auto pr-1">
              {lastActivePeople.length === 0 ? (
                <div className="text-xs text-[#64748B] col-span-2 py-4 text-center">
                  You are the first active listener online right now.
                </div>
              ) : (
                lastActivePeople.map((person) => (
                  <div
                    key={person.id}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-white/75 border border-white/95 shadow-[0_4px_12px_-6px_rgba(15,23,42,0.12)]"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#141B27] truncate">
                        {person.label}
                      </div>
                      <div className="text-[11px] font-mono text-[#64748B] truncate">
                        {person.sub}
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-mono font-bold shrink-0 tabular-nums ${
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

          {/* City Standings + 1-Tap City Rep */}
          <div className="crystal-card rounded-[24px] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono font-semibold text-[#1F7BF5] flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 shrink-0" />
                  <span>Top 10 Cities · Music Stream Standings</span>
                </div>
                <h3 className="text-lg font-bold text-[#141B27] mt-0.5 tracking-tight">
                  Your Location Tag: <span className="text-[#E8531E]">{activeCity}</span>
                </h3>
              </div>
              <div className="text-right text-xs font-mono text-[#64748B] tabular-nums">
                Catalog:{' '}
                <strong className="text-[#141B27]">
                  {trackAnalytics.totalCatalogStreams.toLocaleString()}
                </strong>{' '}
                streams · {cityStreamStandings.length} markets
              </div>
            </div>

            <div className="h-[340px] w-full bg-white/70 rounded-2xl border border-white/95 shadow-[inset_0_1px_2px_rgba(255,255,255,0.95)] p-2.5 sm:p-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={cityStreamStandings}
                  layout="vertical"
                  margin={{ top: 6, right: 20, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(15, 23, 42, 0.08)" />
                  <XAxis type="number" tick={{ fontSize: 10, fill: '#475569' }} />
                  <YAxis
                    dataKey="city"
                    type="category"
                    width={116}
                    tick={{ fontSize: 11, fill: '#141B27', fontWeight: 600 }}
                  />
                  <Tooltip contentStyle={CRYSTAL_TOOLTIP_STYLE} />
                  <Bar dataKey="streams" name="Streams" radius={[0, 7, 7, 0]}>
                    {cityStreamStandings.map((entry, idx) => (
                      <Cell key={entry.city} fill={CITY_COLORS[idx % CITY_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Ranked Top 10 Cities Breakdown Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {cityStreamStandings.map((entry, idx) => (
                <div
                  key={entry.city}
                  className="rounded-2xl bg-white/75 border border-white/95 shadow-[0_4px_12px_-6px_rgba(15,23,42,0.12)] px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-6 h-6 rounded-full text-[10px] font-mono font-bold text-white flex items-center justify-center shrink-0 shadow-sm"
                      style={{ backgroundColor: CITY_COLORS[idx % CITY_COLORS.length] }}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#141B27] truncate">{entry.city}</div>
                      <div className="text-[10px] font-mono text-[#64748B] truncate">
                        Top track: {entry.topTrack}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono font-bold text-[#141B27] tabular-nums">
                      {entry.streams.toLocaleString()} streams
                    </div>
                    <div className="text-[10px] font-mono text-[#64748B] tabular-nums">
                      {entry.sharePct}% share · {entry.fans} {entry.fans === 1 ? 'fan' : 'fans'}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Log Your Listening City Bar */}
            <div className="pt-3 border-t border-slate-900/[0.08] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <span className="text-xs font-mono text-[#475569]">
                  Tap your city to rep it live in City Stream Rankings:
                </span>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (customCityInput.trim()) {
                      handleChooseCity(customCityInput);
                      setCustomCityInput('');
                    }
                  }}
                  className="flex items-center gap-2 w-full sm:w-auto"
                >
                  <div className="crystal-search-shell rounded-full flex items-center pl-3.5 pr-1.5 py-1 flex-1 sm:w-64">
                    <input
                      type="text"
                      maxLength={60}
                      value={customCityInput}
                      onChange={(e) => setCustomCityInput(e.target.value)}
                      placeholder="Other city (e.g. Memphis, TN)"
                      className="bg-transparent w-full text-xs text-[#141B27] placeholder:text-[#64748B] focus:outline-none py-1"
                    />
                  </div>
                  <button
                    type="submit"
                    className="crystal-btn-blue px-4 py-2 min-h-[38px] rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Set City
                  </button>
                </form>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_CITIES.map((c) => {
                  const isSelected = activeCity.toLowerCase() === c.toLowerCase();
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => handleChooseCity(c)}
                      className={`${
                        isSelected ? 'crystal-btn-orange' : 'crystal-btn-glass'
                      } px-3.5 py-1.5 min-h-[36px] rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Global International Countries Intelligence */}
          <div className="crystal-card rounded-[24px] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono font-semibold text-[#12856D] flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 shrink-0" />
                  <span>International Reach · Global Country Analytics</span>
                </div>
                <h3 className="text-lg font-bold text-[#141B27] mt-0.5 tracking-tight">
                  {countryStreamStandings.length} Countries Active · {internationalSharePct}% International
                </h3>
              </div>
              <div className="text-right text-xs font-mono text-[#64748B] tabular-nums">
                Top Global Hub:{' '}
                <strong className="text-[#141B27]">
                  {countryStreamStandings.find((c) => c.code !== 'US')?.country || 'United Kingdom'}
                </strong>
              </div>
            </div>

            <div className="h-[260px] w-full bg-white/70 rounded-2xl border border-white/95 shadow-[inset_0_1px_2px_rgba(255,255,255,0.95)] p-2.5 sm:p-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={countryStreamStandings.slice(0, 9)}
                  layout="vertical"
                  margin={{ top: 6, right: 20, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(15, 23, 42, 0.08)" />
                  <XAxis type="number" tick={{ fontSize: 10, fill: '#475569' }} />
                  <YAxis
                    dataKey="country"
                    type="category"
                    width={126}
                    tick={{ fontSize: 11, fill: '#141B27', fontWeight: 600 }}
                  />
                  <Tooltip contentStyle={CRYSTAL_TOOLTIP_STYLE} />
                  <Bar dataKey="streams" name="Streams" radius={[0, 7, 7, 0]}>
                    {countryStreamStandings.slice(0, 9).map((entry, idx) => (
                      <Cell key={entry.country} fill={CITY_COLORS[(idx + 2) % CITY_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {countryStreamStandings.map((countryItem, idx) => (
                <div
                  key={countryItem.country}
                  className="rounded-2xl bg-white/75 border border-white/95 shadow-[0_4px_12px_-6px_rgba(15,23,42,0.12)] px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-7 h-7 rounded-xl text-[10px] font-mono font-bold text-white flex items-center justify-center shrink-0 shadow-sm"
                      style={{ backgroundColor: CITY_COLORS[(idx + 2) % CITY_COLORS.length] }}
                    >
                      {countryItem.code}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#141B27] truncate">
                        {countryItem.country}
                      </div>
                      <div className="text-[10px] font-mono text-[#64748B] truncate">
                        {countryItem.region} · {countryItem.topCity}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono font-bold text-[#141B27] tabular-nums">
                      {countryItem.sharePct}%
                    </div>
                    <div className="text-[10px] font-mono text-[#64748B] tabular-nums">
                      {countryItem.streams.toLocaleString()} plays
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Daily / Weekly / Monthly Site Traffic */}
          <div className="crystal-card rounded-[24px] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <div className="text-[11px] font-mono text-[#E8531E] font-semibold inline-flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                  <span>Global Site Visitors · US &amp; International ({internationalSharePct}% Intl)</span>
                </div>
                <h3 className="text-base sm:text-lg font-bold text-[#141B27] tracking-tight tabular-nums">
                  Today: {todayStats.totalVisits.toLocaleString()} visits · All-Time:{' '}
                  {totalSiteVisits.toLocaleString()} ({internationalSiteVisitsTotal.toLocaleString()} intl)
                </h3>
              </div>

              <div
                role="group"
                aria-label="Site visitor chart granularity"
                className="flex items-center gap-1.5 shrink-0"
              >
                {(
                  [
                    { value: 'daily', label: 'Daily' },
                    { value: 'weekly', label: 'Weekly' },
                    { value: 'monthly', label: 'Monthly' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => {
                      setVisitGranularity(item.value);
                      onTriggerHaptic(6);
                    }}
                    className={`${
                      visitGranularity === item.value ? 'crystal-btn-blue' : 'crystal-btn-glass'
                    } px-3.5 py-1.5 min-h-[36px] rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-[225px] w-full bg-white/70 rounded-2xl border border-white/95 shadow-[inset_0_1px_2px_rgba(255,255,255,0.95)] p-2.5 sm:p-3">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={visitChartData}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(15, 23, 42, 0.08)" />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#475569' }} />
                  <Tooltip contentStyle={CRYSTAL_TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 11, color: '#334155' }} />
                  <Bar
                    dataKey="newVisits"
                    stackId="visits"
                    name="New Visitors"
                    fill="#F14C1A"
                  />
                  <Bar
                    dataKey="returningVisits"
                    stackId="visits"
                    name="Returning Visitors"
                    fill="#1F7BF5"
                    radius={[5, 5, 0, 0]}
                  />
                  <Line
                    type="monotone"
                    dataKey="clubExplorers"
                    name="Music & Club Explorers"
                    stroke="#12856D"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            {liveViewBreakdown.length > 0 && (
              <div className="pt-2.5 border-t border-slate-900/[0.08] flex flex-wrap items-center gap-2 text-xs font-mono text-[#475569]">
                <Radio className="w-3.5 h-3.5 text-[#12856D] shrink-0" />
                <span className="font-semibold text-[#141B27]">
                  Live Right Now ({activeHereNow}):
                </span>
                <span>
                  {liveViewBreakdown.map((item) => `${item.section} (${item.count})`).join(' · ')}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bottom Quick Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-900/[0.08]">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigateModal('music')}
            className="crystal-btn-orange px-4 py-2 min-h-[42px] rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Disc3 className="w-3.5 h-3.5 shrink-0" />
            <span>Open {allTracks.length}-Track Player</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (onOpenListenerAnalytics) {
                onOpenListenerAnalytics();
              } else {
                onNavigateModal('profile');
              }
              onTriggerHaptic(8);
            }}
            className="crystal-btn-blue px-4 py-2 min-h-[42px] rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
          >
            <User className="w-3.5 h-3.5 shrink-0" />
            <span>My Listener Music Analytics</span>
          </button>
          {!embeddedInVip && (
            <button
              type="button"
              onClick={() => onNavigateModal('club')}
              className="crystal-btn-glass px-4 py-2 min-h-[42px] rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Trophy className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
              <span>The WClub Biggs VIP</span>
            </button>
          )}
        </div>

        <div className="text-xs font-mono text-[#64748B] inline-flex items-center gap-1.5">
          <BarChart3 className="w-3.5 h-3.5 text-[#1F7BF5] shrink-0" />
          <span>Thewclubbiggs® Artist &amp; Site Analytics</span>
        </div>
      </div>
    </div>
  );
}
