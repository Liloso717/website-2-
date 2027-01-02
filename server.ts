/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT =
  process.env.NODE_ENV === 'production'
    ? Number(process.env.PORT) || 3000
    : 3000;
const CACHE_TTL_MS = 5 * 60 * 1000;
const REFRESH_COOLDOWN_MS = 15 * 1000;

export interface YouTubeChannelStats {
  ok: boolean;
  handle: string;
  channelName: string;
  url: string;
  subscribers: string | null;
  videos: string | null;
  views: string | null;
  joined: string | null;
}

export interface TwitchLiveStream {
  id: string;
  title: string;
  createdAt: string;
  viewersCount: number;
  game: string | null;
  url: string;
}

export interface TwitchRecentStream {
  id: string;
  title: string;
  url: string;
  createdAt: string;
  lengthSeconds: number;
  viewCount: number;
  game: string | null;
}

export interface TwitchChannelStats {
  ok: boolean;
  handle: string;
  url: string;
  followers: string | null;
  isLive: boolean;
  uptime: string | null;
  game: string | null;
  viewers: string | null;
  liveStream: TwitchLiveStream | null;
  recentStreams: TwitchRecentStream[];
}

export interface TikTokChannelStats {
  ok: boolean;
  liveStatsAvailable: boolean;
  handle: string;
  url: string;
  embedUrl: string;
  followers: string | null;
  following: string | null;
  likes: string | null;
  videos: string | null;
}

export interface InstagramChannelStats {
  ok: boolean;
  liveStatsAvailable: boolean;
  handle: string;
  url: string;
  embedUrl: string;
  followers: string | null;
  following: string | null;
  posts: string | null;
}

export interface TwitterChannelStats {
  ok: boolean;
  liveStatsAvailable: boolean;
  handle: string;
  name?: string | null;
  url: string;
  followers: string | null;
  following: string | null;
  posts: string | null;
  likes?: string | null;
}

export interface SocialStatsPayload {
  fetchedAt: string;
  cached: boolean;
  youtube: YouTubeChannelStats;
  twitch: TwitchChannelStats;
  instagram: InstagramChannelStats;
  twitter: TwitterChannelStats;
  tiktok: TikTokChannelStats;
}

export interface YouTubeVideoItem {
  id: string;
  title: string;
  url: string;
  embedUrl: string;
  thumbnail: string;
  publishedAt: string;
  publishedLabel?: string;
  views: number | null;
  isShort: boolean;
  sourceTab?: 'rss' | 'videos' | 'shorts';
  description: string;
}

export interface InstagramPhotoItem {
  id: string;
  shortcode: string;
  caption: string;
  imageUrl: string;
  permalink: string;
  timestamp: string;
  likes: number | null;
  comments: number | null;
}

export interface MediaFeedPayload {
  fetchedAt: string;
  cached: boolean;
  youtube: {
    ok: boolean;
    handle: string;
    channelId: string;
    channelUrl: string;
    videos: YouTubeVideoItem[];
  };
  instagram: {
    ok: boolean;
    handle: string;
    profileUrl: string;
    embedUrl: string;
    source: 'graph_api' | 'public_api' | 'embed';
    photos: InstagramPhotoItem[];
  };
}

export interface TweetFeedItem {
  id: string;
  author: string;
  handle: string;
  text: string;
  createdAt: string;
  url: string;
  likes: string;
  replies: string;
  reposts: string;
  mediaUrl?: string;
  avatarUrl?: string;
}

export interface TwitterFeedPayload {
  fetchedAt: string;
  cached: boolean;
  live: boolean;
  chronological: boolean;
  startDate: string;
  requiresApiToken?: boolean;
  handle: string;
  profileUrl: string;
  tweets: TweetFeedItem[];
}

let cachedPayload: SocialStatsPayload | null = null;
let cachedAtMs = 0;
let socialStatsInFlight: Promise<SocialStatsPayload> | null = null;
let cachedMediaFeed: MediaFeedPayload | null = null;
let cachedMediaFeedAtMs = 0;
let mediaFeedInFlight: Promise<MediaFeedPayload> | null = null;
let cachedTwitterFeed: TwitterFeedPayload | null = null;
let cachedTwitterFeedAtMs = 0;
let twitterFeedInFlight: Promise<TwitterFeedPayload> | null = null;
let resolvedYouTubeChannelId = 'UCXZiK_pvp47d0wWDnv2uWCA';

function formatCompactCount(value: number): string {
  if (!Number.isFinite(value)) return '0';
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(2).replace(/\.00$/, '')}K`;
  return value.toLocaleString('en-US');
}

function formatUptimeFromIso(iso: string): string | null {
  const startMs = Date.parse(iso);
  if (!Number.isFinite(startMs)) return null;
  const elapsedMinutes = Math.max(1, Math.floor((Date.now() - startMs) / 60_000));
  const hours = Math.floor(elapsedMinutes / 60);
  const minutes = elapsedMinutes % 60;
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h`;
  return `${minutes}m`;
}

async function fetchTextWithTimeout(url: string, headers: Record<string, string> = {}, timeoutMs = 7000): Promise<string> {
  const response = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
      ...headers,
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} for ${url}`);
  }
  return response.text();
}

async function fetchYouTubeStats(): Promise<YouTubeChannelStats> {
  const base: YouTubeChannelStats = {
    ok: false,
    handle: '@thewclubbiggs',
    channelName: 'Mr Biggs717o',
    url: 'https://www.youtube.com/@thewclubbiggs',
    subscribers: null,
    videos: null,
    views: null,
    joined: null,
  };

  try {
    const html = await fetchTextWithTimeout('https://www.youtube.com/@thewclubbiggs/about', {
      Cookie: 'CONSENT=YES+cb.20210328-17-p0.en+FX+667',
    });

    const ogTitleMatch = html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i);
    const subMatch = html.match(/"subscriberCountText"\s*:\s*"([^"]+)"/);
    const videoMatch = html.match(/"videoCountText"\s*:\s*"([^"]+)"/);
    const viewMatch = html.match(/"viewCountText"\s*:\s*"([^"]+)"/);
    const joinedMatch = html.match(/"joinedDateText"\s*:\s*\{\s*"content"\s*:\s*"([^"]+)"/);

    const subscribers = subMatch?.[1]?.replace(/\s*subscribers?/i, '').trim() || null;
    const videos = videoMatch?.[1]?.replace(/\s*videos?/i, '').trim() || null;
    const views = viewMatch?.[1]?.replace(/\s*views?/i, '').trim() || null;
    const joined = joinedMatch?.[1]?.trim() || null;
    const channelName = ogTitleMatch?.[1]?.trim() || base.channelName;

    return {
      ...base,
      ok: Boolean(subscribers || videos || views),
      channelName,
      subscribers,
      videos,
      views,
      joined,
    };
  } catch {
    return base;
  }
}

interface TwitchGqlStreamNode {
  id?: string;
  title?: string;
  createdAt?: string;
  viewersCount?: number;
  game?: { name?: string | null } | null;
}

interface TwitchGqlVideoNode {
  id?: string;
  title?: string;
  createdAt?: string;
  lengthSeconds?: number;
  viewCount?: number;
  game?: { name?: string | null } | null;
}

interface TwitchGqlPayload {
  data?: {
    user?: {
      stream?: TwitchGqlStreamNode | null;
      videos?: {
        edges?: Array<{ node?: TwitchGqlVideoNode | null }>;
      } | null;
    } | null;
  };
}

async function fetchTwitchGql(handle: string): Promise<TwitchGqlPayload | null> {
  try {
    const query = `query { user(login: "${handle}") { stream { id title createdAt viewersCount game { name } } videos(first: 20, type: ARCHIVE) { edges { node { id title createdAt lengthSeconds viewCount game { name } } } } } }`;
    const response = await fetch('https://gql.twitch.tv/gql', {
      method: 'POST',
      headers: {
        'Client-ID': 'kimne78kx3ncx6brgo4mv6wki5h1ko',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    return (await response.json()) as TwitchGqlPayload;
  } catch {
    return null;
  }
}

async function fetchTwitchStats(): Promise<TwitchChannelStats> {
  const handle = 'biggs717o';
  const channelUrl = `https://www.twitch.tv/${handle}`;
  const base: TwitchChannelStats = {
    ok: false,
    handle,
    url: channelUrl,
    followers: null,
    isLive: false,
    uptime: null,
    game: null,
    viewers: null,
    liveStream: null,
    recentStreams: [],
  };

  try {
    const fetchDecapi = async (endpoint: string) => {
      try {
        return await fetchTextWithTimeout(`https://decapi.me/twitch/${endpoint}/${handle}`, {}, 10000);
      } catch {
        return await fetchTextWithTimeout(`https://decapi.me/twitch/${endpoint}/${handle}`, {}, 10000).catch(() => '');
      }
    };

    const [gqlData, followRaw, uptimeRaw, gameRaw, viewerRaw] = await Promise.all([
      fetchTwitchGql(handle),
      fetchDecapi('followcount'),
      fetchDecapi('uptime'),
      fetchDecapi('game'),
      fetchDecapi('viewercount'),
    ]);

    const followTrim = followRaw.trim();
    const followNum = Number(followTrim.replace(/,/g, ''));
    const followers =
      Number.isFinite(followNum) && followTrim.length > 0
        ? followNum.toLocaleString('en-US')
        : cachedPayload?.twitch.followers ?? null;

    const uptimeTrim = uptimeRaw.trim();
    const decapiIsLive =
      Boolean(uptimeTrim) &&
      !/offline/i.test(uptimeTrim) &&
      !/error/i.test(uptimeTrim) &&
      !/not found/i.test(uptimeTrim);

    const gameTrim = gameRaw.trim();
    const decapiGame =
      gameTrim && !/error/i.test(gameTrim) && !/not found/i.test(gameTrim)
        ? gameTrim
        : cachedPayload?.twitch.game ?? null;

    const viewerTrim = viewerRaw.trim();
    const viewerNum = Number(viewerTrim.replace(/,/g, ''));
    const decapiViewers =
      decapiIsLive && Number.isFinite(viewerNum) && viewerTrim.length > 0
        ? viewerNum.toLocaleString('en-US')
        : null;

    const gqlUser = gqlData?.data?.user ?? null;
    const gqlResolved = Boolean(gqlUser);

    let liveStream: TwitchLiveStream | null = null;
    let isLive = false;
    let uptime: string | null = null;
    let game: string | null = decapiGame;
    let viewers: string | null = null;

    if (gqlResolved) {
      if (gqlUser?.stream && gqlUser.stream.id && gqlUser.stream.createdAt) {
        isLive = true;
        const viewersCount =
          typeof gqlUser.stream.viewersCount === 'number' && Number.isFinite(gqlUser.stream.viewersCount)
            ? gqlUser.stream.viewersCount
            : 0;
        const liveGame = gqlUser.stream.game?.name?.trim() || decapiGame || null;
        liveStream = {
          id: gqlUser.stream.id,
          title: gqlUser.stream.title?.trim() || `${handle} Live Stream`,
          createdAt: gqlUser.stream.createdAt,
          viewersCount,
          game: liveGame,
          url: channelUrl,
        };
        game = liveGame;
        viewers = viewersCount.toLocaleString('en-US');
        uptime = decapiIsLive ? uptimeTrim : formatUptimeFromIso(gqlUser.stream.createdAt);
      } else {
        isLive = false;
        liveStream = null;
        uptime = null;
        viewers = null;
      }
    } else if (decapiIsLive) {
      isLive = true;
      uptime = uptimeTrim;
      viewers = decapiViewers;
      liveStream = {
        id: `live-${Date.now()}`,
        title: decapiGame ? `Live Now · ${decapiGame}` : `${handle} Live Stream`,
        createdAt: new Date().toISOString(),
        viewersCount: Number.isFinite(viewerNum) ? viewerNum : 0,
        game: decapiGame,
        url: channelUrl,
      };
    }

    const liveStartMs = liveStream ? Date.parse(liveStream.createdAt) : NaN;
    let recentStreams: TwitchRecentStream[] = cachedPayload?.twitch.recentStreams ?? [];

    if (gqlResolved && Array.isArray(gqlUser?.videos?.edges)) {
      recentStreams = gqlUser.videos.edges
        .map((edge) => edge?.node)
        .filter((node): node is TwitchGqlVideoNode => Boolean(node?.id && node?.createdAt))
        .filter((node) => {
          // Skip the in-progress VOD duplicate of the currently live stream
          if (Number.isFinite(liveStartMs) && node.createdAt) {
            const vodStartMs = Date.parse(node.createdAt);
            if (Number.isFinite(vodStartMs) && Math.abs(vodStartMs - liveStartMs) <= 180_000) {
              return false;
            }
          }
          return true;
        })
        .map((node) => ({
          id: String(node.id),
          title: node.title?.trim() || 'Twitch Past Broadcast',
          url: `https://www.twitch.tv/videos/${node.id}`,
          createdAt: String(node.createdAt),
          lengthSeconds:
            typeof node.lengthSeconds === 'number' && Number.isFinite(node.lengthSeconds)
              ? Math.max(0, Math.round(node.lengthSeconds))
              : 0,
          viewCount:
            typeof node.viewCount === 'number' && Number.isFinite(node.viewCount)
              ? Math.max(0, Math.round(node.viewCount))
              : 0,
          game: node.game?.name?.trim() || null,
        }));
    }

    return {
      ...base,
      ok: Boolean(followers || game || isLive || recentStreams.length > 0),
      followers,
      isLive,
      uptime,
      game,
      viewers,
      liveStream,
      recentStreams,
    };
  } catch {
    return cachedPayload?.twitch ?? base;
  }
}

async function fetchTikTokStats(): Promise<TikTokChannelStats> {
  const base: TikTokChannelStats = {
    ok: true,
    liveStatsAvailable: false,
    handle: '@thewclubbiggs',
    url: 'https://www.tiktok.com/@thewclubbiggs',
    embedUrl: 'https://www.tiktok.com/embed/@thewclubbiggs',
    followers: null,
    following: null,
    likes: null,
    videos: null,
  };

  try {
    const html = await fetchTextWithTimeout('https://www.tiktok.com/@thewclubbiggs');
    const scriptMatch = html.match(
      /<script\s+id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/i
    );
    if (!scriptMatch?.[1]) {
      return base;
    }

    const parsed = JSON.parse(scriptMatch[1]);
    const userDetail = parsed?.__DEFAULT_SCOPE__?.['webapp.user-detail'];
    const stats = userDetail?.userInfo?.stats;
    if (!stats || typeof stats.followerCount !== 'number') {
      return base;
    }

    return {
      ...base,
      liveStatsAvailable: true,
      followers: formatCompactCount(stats.followerCount),
      following:
        typeof stats.followingCount === 'number' ? formatCompactCount(stats.followingCount) : null,
      likes: typeof stats.heartCount === 'number' ? formatCompactCount(stats.heartCount) : null,
      videos: typeof stats.videoCount === 'number' ? stats.videoCount.toLocaleString('en-US') : null,
    };
  } catch {
    return base;
  }
}

async function fetchInstagramStats(): Promise<InstagramChannelStats> {
  const username = 'biggs717og';
  const base: InstagramChannelStats = {
    ok: true,
    liveStatsAvailable: false,
    handle: `@${username}`,
    url: `https://www.instagram.com/${username}/`,
    embedUrl: `https://www.instagram.com/${username}/embed`,
    followers: null,
    following: null,
    posts: null,
  };

  // 1. Official Instagram Graph API if token configured
  const igToken = process.env.INSTAGRAM_ACCESS_TOKEN?.trim();
  if (igToken) {
    try {
      const apiRes = await fetch(
        `https://graph.instagram.com/me?fields=username,followers_count,follows_count,media_count&access_token=${encodeURIComponent(igToken)}`,
        { signal: AbortSignal.timeout(6000) }
      );
      if (apiRes.ok) {
        const json = (await apiRes.json()) as {
          followers_count?: number;
          follows_count?: number;
          media_count?: number;
        };
        if (typeof json.followers_count === 'number') {
          return {
            ...base,
            liveStatsAvailable: true,
            followers: formatCompactCount(json.followers_count),
            following:
              typeof json.follows_count === 'number' ? formatCompactCount(json.follows_count) : null,
            posts:
              typeof json.media_count === 'number'
                ? json.media_count.toLocaleString('en-US')
                : null,
          };
        }
      }
    } catch {
      // Fall through to public web profile attempt
    }
  }

  // 2. Public Instagram web profile API
  try {
    const res = await fetch(
      `https://www.instagram.com/api/v1/users/web_profile_info/?username=${username}`,
      {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          'x-ig-app-id': '936619743392459',
          Accept: '*/*',
        },
        signal: AbortSignal.timeout(5500),
      }
    );
    if (res.ok) {
      const json = (await res.json()) as {
        data?: {
          user?: {
            edge_followed_by?: { count?: number };
            edge_follow?: { count?: number };
            edge_owner_to_timeline_media?: { count?: number };
          };
        };
      };
      const user = json?.data?.user;
      if (typeof user?.edge_followed_by?.count === 'number') {
        return {
          ...base,
          liveStatsAvailable: true,
          followers: formatCompactCount(user.edge_followed_by.count),
          following:
            typeof user.edge_follow?.count === 'number'
              ? formatCompactCount(user.edge_follow.count)
              : null,
          posts:
            typeof user.edge_owner_to_timeline_media?.count === 'number'
              ? user.edge_owner_to_timeline_media.count.toLocaleString('en-US')
              : null,
        };
      }
    }
  } catch {
    // Fall through to public profile HTML meta check
  }

  // 3. Public Instagram HTML meta description ("X Followers, Y Following, Z Posts")
  try {
    const html = await fetchTextWithTimeout(`https://www.instagram.com/${username}/`, {}, 5500);
    const metaMatch = html.match(
      /content="([0-9.,KMBkmb]+)\s+Followers,\s+([0-9.,KMBkmb]+)\s+Following,\s+([0-9.,KMBkmb]+)\s+Posts/i
    );
    if (metaMatch) {
      return {
        ...base,
        liveStatsAvailable: true,
        followers: metaMatch[1],
        following: metaMatch[2],
        posts: metaMatch[3],
      };
    }
  } catch {
    // Keep liveStatsAvailable = false
  }

  return cachedPayload?.instagram ?? base;
}

async function fetchTwitterStats(): Promise<TwitterChannelStats> {
  const screenName = 'biggs717o';
  const knownUserId = '29606992'; // Verified @biggs717o X account ID
  const base: TwitterChannelStats = {
    ok: true,
    liveStatsAvailable: false,
    handle: `@${screenName}`,
    name: 'Mrbiggs717o',
    url: `https://x.com/${screenName}`,
    followers: null,
    following: null,
    posts: null,
    likes: null,
  };

  // 0. Official X API v2 user lookup when X_BEARER_TOKEN is configured
  const rawBearer = (process.env.X_BEARER_TOKEN || '').replace(/^Bearer\s+/i, '').trim();
  const bearerToken =
    rawBearer && !/^your[_-]/i.test(rawBearer) && !/^<.*>$/.test(rawBearer) ? rawBearer : '';
  if (bearerToken) {
    try {
      const apiRes = await fetch(
        `https://api.x.com/2/users/${knownUserId}?user.fields=name,public_metrics`,
        {
          headers: { Authorization: `Bearer ${bearerToken}` },
          signal: AbortSignal.timeout(6500),
        }
      );
      if (apiRes.ok) {
        const apiJson = (await apiRes.json()) as {
          data?: {
            name?: string;
            public_metrics?: {
              followers_count?: number;
              following_count?: number;
              tweet_count?: number;
              like_count?: number;
            };
          };
        };
        const pm = apiJson?.data?.public_metrics;
        if (pm && typeof pm.followers_count === 'number') {
          return {
            ...base,
            liveStatsAvailable: true,
            name: apiJson.data?.name?.trim() || base.name,
            followers: formatCompactCount(pm.followers_count),
            following: typeof pm.following_count === 'number' ? formatCompactCount(pm.following_count) : null,
            posts: typeof pm.tweet_count === 'number' ? formatCompactCount(pm.tweet_count) : null,
            likes: typeof pm.like_count === 'number' ? formatCompactCount(pm.like_count) : null,
          };
        }
      }
    } catch {
      // Fall through to public endpoints
    }
  }

  // 1. Live public X profile metadata via fxtwitter
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const fxRes = await fetch(`https://api.fxtwitter.com/${screenName}`, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(7000),
      });
      if (fxRes.ok) {
        const fxJson = (await fxRes.json()) as {
          user?: {
            name?: string;
            followers?: number;
            following?: number;
            tweets?: number;
            likes?: number;
          };
        };
        const user = fxJson?.user;
        if (user && typeof user.followers === 'number') {
          return {
            ...base,
            liveStatsAvailable: true,
            name: user.name?.trim() || base.name,
            followers: formatCompactCount(user.followers),
            following: typeof user.following === 'number' ? formatCompactCount(user.following) : null,
            posts: typeof user.tweets === 'number' ? formatCompactCount(user.tweets) : null,
            likes: typeof user.likes === 'number' ? formatCompactCount(user.likes) : null,
          };
        }
      }
    } catch {
      // Retry once, then fall through to syndication profile
    }
  }

  // 2. Live fallback: X syndication timeline-profile __NEXT_DATA__ (reliable when fxtwitter 404s)
  for (const syndUrl of [
    `https://syndication.twitter.com/srv/timeline-profile/user-id/${knownUserId}`,
    `https://syndication.twitter.com/srv/timeline-profile/screen-name/${screenName}`,
  ]) {
    try {
      const syndRes = await fetch(syndUrl, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml',
        },
        signal: AbortSignal.timeout(7000),
      });
      if (!syndRes.ok) continue;
      const html = await syndRes.text();
      const match = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
      if (!match) continue;
      const parsed = JSON.parse(match[1]) as {
        props?: {
          pageProps?: {
            timeline?: {
              entries?: Array<{
                content?: {
                  tweet?: {
                    user?: {
                      name?: string;
                      screen_name?: string;
                      followers_count?: number;
                      friends_count?: number;
                      statuses_count?: number;
                      favourites_count?: number;
                    };
                  };
                };
              }>;
            };
          };
        };
      };
      const entries = parsed?.props?.pageProps?.timeline?.entries ?? [];
      for (const entry of entries) {
        const u = entry?.content?.tweet?.user;
        if (
          u &&
          String(u.screen_name ?? '').toLowerCase() === screenName &&
          typeof u.followers_count === 'number'
        ) {
          return {
            ...base,
            liveStatsAvailable: true,
            name: u.name?.trim() || base.name,
            followers: formatCompactCount(u.followers_count),
            following: typeof u.friends_count === 'number' ? formatCompactCount(u.friends_count) : null,
            posts: typeof u.statuses_count === 'number' ? formatCompactCount(u.statuses_count) : null,
            likes: typeof u.favourites_count === 'number' ? formatCompactCount(u.favourites_count) : null,
          };
        }
      }
    } catch {
      // Try next fallback URL
    }
  }

  return cachedPayload?.twitter?.followers ? cachedPayload.twitter : base;
}

async function fetchLatestTweets(forceRefresh = false): Promise<TwitterFeedPayload> {
  const screenName = 'biggs717o';
  const knownUserId = '29606992'; // Verified @biggs717o X account ID
  const feedStartIso = '2026-11-24T00:00:00Z';
  const feedStartDate = '2026-11-24';
  const feedStartMs = Date.parse(feedStartIso);
  const now = Date.now();
  if (
    !forceRefresh &&
    cachedTwitterFeed &&
    now - cachedTwitterFeedAtMs < CACHE_TTL_MS
  ) {
    return { ...cachedTwitterFeed, cached: true };
  }

  if (twitterFeedInFlight) {
    return twitterFeedInFlight;
  }

  twitterFeedInFlight = (async (): Promise<TwitterFeedPayload> => {
    const rawBearer = (process.env.X_BEARER_TOKEN || '')
      .replace(/^Bearer\s+/i, '')
      .trim();
    const bearerToken =
      rawBearer && !/^your[_-]/i.test(rawBearer) && !/^<.*>$/.test(rawBearer)
        ? rawBearer
        : '';
    let apiAuthSucceeded = false;

    const fallbackPayload: TwitterFeedPayload = {
      fetchedAt: new Date().toISOString(),
      cached: false,
      live: false,
      chronological: false,
      startDate: feedStartDate,
      requiresApiToken: true,
      handle: `@${screenName}`,
      profileUrl: `https://x.com/${screenName}?s=11`,
      tweets: [],
    };

    try {
      // 1. Official X API v2 (true chronological timeline starting 2026-11-24T00:00:00Z)
      if (bearerToken) {
        const baseUrl = `https://api.x.com/2/users/${knownUserId}/tweets?exclude=retweets&max_results=20&tweet.fields=created_at,public_metrics,attachments&expansions=attachments.media_keys,author_id&user.fields=name,username,profile_image_url&media.fields=url,preview_image_url`;
        let tweetsRes = await fetch(
          `${baseUrl}&start_time=${encodeURIComponent(feedStartIso)}`,
          {
            headers: { Authorization: `Bearer ${bearerToken}` },
            signal: AbortSignal.timeout(7000),
          }
        );
        if (tweetsRes.status === 400) {
          tweetsRes = await fetch(baseUrl, {
            headers: { Authorization: `Bearer ${bearerToken}` },
            signal: AbortSignal.timeout(7000),
          });
        }
        if (tweetsRes.ok) {
          apiAuthSucceeded = true;
          const tweetsJson = (await tweetsRes.json()) as {
            data?: Array<{
              id: string;
              text: string;
              created_at?: string;
              public_metrics?: {
                like_count?: number;
                reply_count?: number;
                retweet_count?: number;
              };
              attachments?: { media_keys?: string[] };
            }>;
            includes?: {
              users?: Array<{
                id?: string;
                name?: string;
                username?: string;
                profile_image_url?: string;
              }>;
              media?: Array<{
                media_key: string;
                url?: string;
                preview_image_url?: string;
              }>;
            };
          };
          const mediaMap = new Map<string, string>();
          for (const m of tweetsJson?.includes?.media ?? []) {
            const img = m.url || m.preview_image_url;
            if (m.media_key && img && img.startsWith('https://')) {
              mediaMap.set(m.media_key, img);
            }
          }
          const authorUser = tweetsJson?.includes?.users?.[0];
          const authorHandle = authorUser?.username || screenName;
          const authorName = authorUser?.name || 'biggs717o';
          const rawAvatar = authorUser?.profile_image_url;
          const avatarUrl =
            rawAvatar && rawAvatar.startsWith('https://')
              ? rawAvatar.replace('_normal.', '_bigger.')
              : undefined;

          const apiTweets = (tweetsJson?.data ?? [])
            .filter((tw) => {
              const ts = Date.parse(tw.created_at || '');
              return Number.isFinite(ts) && ts >= feedStartMs;
            })
            .sort(
              (a, b) =>
                Date.parse(b.created_at || '') - Date.parse(a.created_at || '')
            )
            .slice(0, 12)
            .map((tw): TweetFeedItem => {
              const firstKey = tw.attachments?.media_keys?.[0];
              const mediaUrl = firstKey ? mediaMap.get(firstKey) : undefined;
              return {
                id: tw.id,
                author: authorName,
                handle: `@${authorHandle}`,
                text: tw.text.replace(/https:\/\/t\.co\/\S+$/g, '').trim(),
                createdAt: tw.created_at || new Date().toISOString(),
                url: `https://x.com/${authorHandle}/status/${tw.id}`,
                likes: formatCompactCount(Number(tw.public_metrics?.like_count || 0)),
                replies: formatCompactCount(Number(tw.public_metrics?.reply_count || 0)),
                reposts: formatCompactCount(Number(tw.public_metrics?.retweet_count || 0)),
                ...(mediaUrl ? { mediaUrl } : {}),
                ...(avatarUrl ? { avatarUrl } : {}),
              };
            });

          const apiPayload: TwitterFeedPayload = {
            fetchedAt: new Date().toISOString(),
            cached: false,
            live: true,
            chronological: true,
            startDate: feedStartDate,
            requiresApiToken: false,
            handle: `@${authorHandle}`,
            profileUrl: `https://x.com/${authorHandle}?s=11`,
            tweets: apiTweets,
          };
          cachedTwitterFeed = apiPayload;
          cachedTwitterFeedAtMs = Date.now();
          return apiPayload;
        }
      }

      // 2. Public X syndication timeline by numeric user-id (strictly filtered >= 2026-11-24)
      let html = '';
      for (const endpoint of [
        `https://syndication.twitter.com/srv/timeline-profile/user-id/${knownUserId}`,
        `https://syndication.twitter.com/srv/timeline-profile/screen-name/${screenName}`,
      ]) {
        try {
          const candidate = await fetchTextWithTimeout(
            endpoint,
            {
              Accept: 'text/html,application/xhtml+xml',
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
            },
            7000
          );
          if (candidate.includes('__NEXT_DATA__')) {
            html = candidate;
            break;
          }
        } catch {
          // Try next endpoint
        }
      }

      const nextDataMatch = html.match(
        /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/
      );
      if (!nextDataMatch?.[1]) {
        return cachedTwitterFeed ? { ...cachedTwitterFeed, cached: true } : fallbackPayload;
      }

      const parsed = JSON.parse(nextDataMatch[1]) as {
        props?: {
          pageProps?: {
            timeline?: {
              entries?: Array<{
                type?: string;
                content?: {
                  tweet?: {
                    id_str?: string;
                    full_text?: string;
                    text?: string;
                    created_at?: string;
                    favorite_count?: number;
                    reply_count?: number;
                    retweet_count?: number;
                    retweeted_status?: unknown;
                    user?: {
                      name?: string;
                      screen_name?: string;
                      profile_image_url_https?: string;
                    };
                    entities?: {
                      media?: Array<{ media_url_https?: string }>;
                    };
                    extended_entities?: {
                      media?: Array<{ media_url_https?: string }>;
                    };
                  };
                };
              }>;
            };
          };
        };
      };

      const decodeTweetEntities = (str: string) =>
        str
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'")
          .replace(/&apos;/g, "'");

      const entries = parsed?.props?.pageProps?.timeline?.entries ?? [];
      const collected: Array<{ item: TweetFeedItem; ts: number }> = [];

      for (const entry of entries) {
        if (entry?.type !== 'tweet') continue;
        const tw = entry?.content?.tweet;
        if (!tw || tw.retweeted_status) continue;
        const id = tw.id_str?.trim();
        const createdAt = tw.created_at || '';
        const ts = Date.parse(createdAt);
        // Only include posts starting from 11/24/2026 onward
        if (!Number.isFinite(ts) || ts < feedStartMs) continue;

        const rawText = decodeTweetEntities(
          (tw.full_text || tw.text || '')
            .replace(/https:\/\/t\.co\/\S+$/g, '')
            .trim()
        );
        if (!id || !rawText) continue;

        const mediaUrl =
          tw.extended_entities?.media?.[0]?.media_url_https ||
          tw.entities?.media?.[0]?.media_url_https;

        const rawAvatar = tw.user?.profile_image_url_https;
        const avatarUrl =
          rawAvatar && rawAvatar.startsWith('https://')
            ? rawAvatar.replace('_normal.', '_bigger.')
            : undefined;

        const authorHandle = tw.user?.screen_name || screenName;

        collected.push({
          ts,
          item: {
            id,
            author: tw.user?.name || 'biggs717o',
            handle: `@${authorHandle}`,
            text: rawText.slice(0, 420),
            createdAt,
            url: `https://x.com/${authorHandle}/status/${id}`,
            likes: formatCompactCount(Number(tw.favorite_count || 0)),
            replies: formatCompactCount(Number(tw.reply_count || 0)),
            reposts: formatCompactCount(Number(tw.retweet_count || 0)),
            ...(mediaUrl && mediaUrl.startsWith('https://') ? { mediaUrl } : {}),
            ...(avatarUrl ? { avatarUrl } : {}),
          },
        });
      }

      // Strictly chronological (newest first, >= 11/24/2026)
      collected.sort((a, b) => b.ts - a.ts);
      const tweets = collected.slice(0, 12).map((entry) => entry.item);

      const payload: TwitterFeedPayload = {
        fetchedAt: new Date().toISOString(),
        cached: false,
        live: tweets.length > 0,
        chronological: tweets.length > 0,
        startDate: feedStartDate,
        requiresApiToken: !apiAuthSucceeded && tweets.length === 0,
        handle: `@${screenName}`,
        profileUrl: `https://x.com/${screenName}?s=11`,
        tweets,
      };

      if (tweets.length > 0) {
        cachedTwitterFeed = payload;
        cachedTwitterFeedAtMs = Date.now();
      }
      return payload;
    } catch {
      return cachedTwitterFeed ? { ...cachedTwitterFeed, cached: true } : fallbackPayload;
    } finally {
      twitterFeedInFlight = null;
    }
  })();

  return twitterFeedInFlight;
}

async function refreshSocialStatsInBackground(): Promise<SocialStatsPayload> {
  if (socialStatsInFlight) return socialStatsInFlight;
  socialStatsInFlight = (async () => {
    const [youtube, twitch, instagram, twitter, tiktok] = await Promise.all([
      fetchYouTubeStats(),
      fetchTwitchStats(),
      fetchInstagramStats(),
      fetchTwitterStats(),
      fetchTikTokStats(),
    ]);

    const payload: SocialStatsPayload = {
      fetchedAt: new Date().toISOString(),
      cached: false,
      youtube,
      twitch,
      instagram,
      twitter,
      tiktok,
    };

    cachedPayload = payload;
    cachedAtMs = Date.now();
    return payload;
  })().finally(() => {
    socialStatsInFlight = null;
  });
  return socialStatsInFlight;
}

const BTC_TTL_MS = 20_000;
const BTC_STALE_MS = 5 * 60_000;
interface BtcPriceNow {
  usd: number;
  change24h: number | null;
  at: number;
}
let btcPrice: BtcPriceNow | null = null;
let btcInFlight: Promise<BtcPriceNow> | null = null;

/** Last trade and 24-hour change from Coinbase's public market data, which needs no key */
async function getBtcPrice(): Promise<BtcPriceNow> {
  if (btcPrice && Date.now() - btcPrice.at < BTC_TTL_MS) return btcPrice;
  btcInFlight ??= (async () => {
    const res = await fetch('https://api.exchange.coinbase.com/products/BTC-USD/stats', {
      headers: { Accept: 'application/json', 'User-Agent': 'thewclubbiggs' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) throw new Error(`Coinbase answered ${res.status}`);
    const stats = (await res.json()) as { last?: string; open?: string };
    const usd = Number(stats.last);
    const open = Number(stats.open);
    if (!(usd > 0)) throw new Error('No price');
    const now = { usd, change24h: open > 0 ? ((usd - open) / open) * 100 : null, at: Date.now() };
    btcPrice = now;
    return now;
  })().finally(() => {
    btcInFlight = null;
  });
  try {
    return await btcInFlight;
  } catch (error) {
    // The last one will do for a few minutes
    if (btcPrice && Date.now() - btcPrice.at < BTC_STALE_MS) return btcPrice;
    throw error;
  }
}

/** What's on his YouTube channel's Live tab: the stream that's going out now, or the last one to watch back */
export interface YouTubeLiveNow {
  live: boolean;
  videoId: string;
  title: string;
  seconds: number;
  when: string;
}

const YOUTUBE_LIVE_TTL_MS = 45_000;
const YOUTUBE_LIVE_STALE_MS = 10 * 60_000;
let youtubeLive: (YouTubeLiveNow & { at: number }) | null = null;
let youtubeLiveInFlight: Promise<YouTubeLiveNow & { at: number }> | null = null;

/** Reads the Live tab. The newest is first. Ones that haven't started, or are for members only, don't count */
export function parseYouTubeLiveTabHtml(html: string): YouTubeLiveNow | null {
  const data = extractYtInitialData(html);
  if (!data) return null;
  const found: YouTubeLiveNow[] = [];
  const add = (id: unknown, title: string, words: string[], raw: string) => {
    if (typeof id !== 'string' || !/^[\w-]{11}$/.test(id) || found.some((video) => video.videoId === id)) return;
    if (/MEMBERS_ONLY|_STYLE_UPCOMING|"UPCOMING"/i.test(raw) || words.some((word) => /\bwaiting\b|^scheduled\b|^premieres\b/i.test(word))) return;
    const live = /_STYLE_LIVE\b|"LIVE_NOW"|_LIVE_NOW"|"style":"LIVE"/.test(raw) || words.some((word) => /^[\d.,]+\s*[KMB]?\s+watching\b/i.test(word));
    const clock = raw.match(/"(?:text|simpleText)":"(\d{1,2}(?::\d{2}){1,2})"/)?.[1];
    found.push({
      live,
      videoId: id,
      title: title.trim() || 'Live on YouTube',
      seconds: live || !clock ? 0 : clock.split(':').reduce((total, part) => total * 60 + Number(part), 0),
      when: live ? '' : words.find((word) => /\bago\b/i.test(word)) ?? '',
    });
  };
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    const obj = node as Record<string, any>;
    const lockup = obj.lockupViewModel;
    if (lockup) {
      const meta = lockup.metadata?.lockupMetadataViewModel;
      const words = ((meta?.metadata?.contentMetadataViewModel?.metadataRows ?? []) as any[])
        .flatMap((row) => row?.metadataParts ?? [])
        .map((part: any) => String(part?.text?.content ?? '').trim());
      add(lockup.contentId, String(meta?.title?.content ?? ''), words, JSON.stringify(lockup));
    }
    const video = obj.videoRenderer;
    if (video) {
      const text = (part: any) => String(part?.simpleText ?? (part?.runs ?? []).map((run: any) => run?.text ?? '').join('')).trim();
      add(video.videoId, text(video.title), [text(video.publishedTimeText), text(video.viewCountText)], JSON.stringify(video));
    }
    Object.values(obj).forEach(walk);
  };
  walk(data);
  return found.find((video) => video.live) ?? found[0] ?? null;
}

async function getYouTubeLive(): Promise<YouTubeLiveNow & { at: number }> {
  if (youtubeLive && Date.now() - youtubeLive.at < YOUTUBE_LIVE_TTL_MS) return youtubeLive;
  youtubeLiveInFlight ??= (async () => {
    const cookie = { Cookie: 'CONSENT=YES+cb.20210328-17-p0.en+FX+667' };
    const [tab, page] = await Promise.allSettled([
      fetchTextWithTimeout('https://www.youtube.com/@thewclubbiggs/streams', cookie, 7500),
      // While he's live this address is the stream itself, which is a second way to tell
      fetchTextWithTimeout(`https://www.youtube.com/channel/${encodeURIComponent(resolvedYouTubeChannelId)}/live`, cookie, 7500),
    ]);
    let now = tab.status === 'fulfilled' ? parseYouTubeLiveTabHtml(tab.value) : null;
    if (!now?.live && page.status === 'fulfilled') {
      const html = page.value;
      const id = html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/)?.[1];
      if (id && /"isLive(?:Now)?":true/.test(html) && !/"isUpcoming":true/.test(html)) {
        const title = html.match(/<meta\s+(?:property="og:title"|name="title")\s+content="([^"]*)"/i)?.[1] ?? '';
        now = { live: true, videoId: id, title: decodeXmlEntities(title) || 'Live on YouTube', seconds: 0, when: '' };
      }
    }
    if (!now) throw new Error("Couldn't read his Live tab");
    youtubeLive = { ...now, at: Date.now() };
    return youtubeLive;
  })().finally(() => {
    youtubeLiveInFlight = null;
  });
  try {
    return await youtubeLiveInFlight;
  } catch (error) {
    if (youtubeLive && Date.now() - youtubeLive.at < YOUTUBE_LIVE_STALE_MS) return youtubeLive;
    throw error;
  }
}

async function getSocialStats(forceRefresh = false): Promise<SocialStatsPayload> {
  const now = Date.now();
  const withinTtl = cachedPayload && now - cachedAtMs < CACHE_TTL_MS;
  const withinCooldown = cachedPayload && now - cachedAtMs < REFRESH_COOLDOWN_MS;

  if (withinTtl && (!forceRefresh || withinCooldown)) {
    return { ...cachedPayload!, cached: true };
  }

  // Stale-while-revalidate: serve warm cache immediately (< 2ms) while refreshing silently in background
  if (cachedPayload && !forceRefresh) {
    refreshSocialStatsInBackground().catch(() => {});
    return { ...cachedPayload, cached: true };
  }

  return refreshSocialStatsInBackground();
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, '/');
}

function parseCompactYouTubeViews(raw?: string | null): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/views?/i, '').replace(/,/g, '').trim();
  const match = cleaned.match(/^(\d+(?:\.\d+)?)\s*([KMB])?$/i);
  if (!match) return null;
  const base = Number(match[1]);
  if (!Number.isFinite(base)) return null;
  const unit = (match[2] || '').toUpperCase();
  const mult = unit === 'B' ? 1_000_000_000 : unit === 'M' ? 1_000_000 : unit === 'K' ? 1_000 : 1;
  return Math.round(base * mult);
}

function extractYtInitialData(html: string): Record<string, unknown> | null {
  const match = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
  if (!match?.[1]) return null;
  try {
    return JSON.parse(match[1]) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function parseYouTubeVideosTabHtml(html: string): YouTubeVideoItem[] {
  const data = extractYtInitialData(html);
  if (!data) return [];
  const results: YouTubeVideoItem[] = [];
  const seen = new Set<string>();

  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    const obj = node as Record<string, unknown>;

    // Modern YouTube /videos lockupViewModel
    const lockup = obj.lockupViewModel as Record<string, unknown> | undefined;
    if (lockup && typeof lockup.contentId === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(lockup.contentId)) {
      const id = lockup.contentId;
      if (!seen.has(id)) {
        seen.add(id);
        const meta = (lockup.metadata as Record<string, unknown> | undefined)
          ?.lockupMetadataViewModel as Record<string, unknown> | undefined;
        const title = String(
          ((meta?.title as Record<string, unknown> | undefined)?.content as string | undefined) || 'YouTube Video'
        ).trim();
        const rows = (
          ((meta?.metadata as Record<string, unknown> | undefined)
            ?.contentMetadataViewModel as Record<string, unknown> | undefined)
            ?.metadataRows as Array<Record<string, unknown>> | undefined
        ) || [];
        const parts = rows
          .flatMap((r) => ((r.metadataParts as Array<Record<string, unknown>> | undefined) || []))
          .map((p) => String(((p.text as Record<string, unknown> | undefined)?.content as string) || '').trim())
          .filter(Boolean);
        const viewsPart = parts.find((p) => /^\d[\d.,]*\s*[KMB]?(\s*views?)?$/i.test(p));
        const timePart = parts.find((p) => /\b(ago|streamed|premiered)\b/i.test(p));
        const sources = (
          ((lockup.contentImage as Record<string, unknown> | undefined)
            ?.thumbnailViewModel as Record<string, unknown> | undefined)
            ?.image as Record<string, unknown> | undefined
        )?.sources as Array<{ url?: string }> | undefined;
        const thumb = sources?.[sources.length - 1]?.url || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

        results.push({
          id,
          title,
          url: `https://www.youtube.com/watch?v=${id}`,
          embedUrl: `https://www.youtube.com/embed/${id}?rel=0`,
          thumbnail: thumb,
          publishedAt: '',
          publishedLabel: timePart || undefined,
          views: parseCompactYouTubeViews(viewsPart),
          isShort: false,
          sourceTab: 'videos',
          description: '',
        });
      }
    }

    // Legacy YouTube videoRenderer fallback
    const vr = obj.videoRenderer as Record<string, unknown> | undefined;
    if (vr && typeof vr.videoId === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(vr.videoId)) {
      const id = vr.videoId;
      if (!seen.has(id)) {
        seen.add(id);
        const titleObj = vr.title as { runs?: Array<{ text?: string }>; simpleText?: string } | undefined;
        const title = String(titleObj?.runs?.[0]?.text || titleObj?.simpleText || 'YouTube Video').trim();
        const publishedLabel = String(
          (vr.publishedTimeText as { simpleText?: string } | undefined)?.simpleText || ''
        ).trim();
        const viewsText = String(
          (vr.viewCountText as { simpleText?: string } | undefined)?.simpleText ||
            (vr.shortViewCountText as { simpleText?: string } | undefined)?.simpleText ||
            ''
        ).trim();
        results.push({
          id,
          title,
          url: `https://www.youtube.com/watch?v=${id}`,
          embedUrl: `https://www.youtube.com/embed/${id}?rel=0`,
          thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
          publishedAt: '',
          publishedLabel: publishedLabel || undefined,
          views: parseCompactYouTubeViews(viewsText),
          isShort: false,
          sourceTab: 'videos',
          description: '',
        });
      }
    }

    for (const val of Object.values(obj)) walk(val);
  };

  walk(data);
  return results;
}

function parseYouTubeShortsTabHtml(html: string): YouTubeVideoItem[] {
  const data = extractYtInitialData(html);
  if (!data) return [];
  const results: YouTubeVideoItem[] = [];
  const seen = new Set<string>();

  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    const obj = node as Record<string, unknown>;
    const shortVm = obj.shortsLockupViewModel as Record<string, unknown> | undefined;
    if (shortVm) {
      const id = (
        ((shortVm.onTap as Record<string, unknown> | undefined)
          ?.innertubeCommand as Record<string, unknown> | undefined)
          ?.reelWatchEndpoint as Record<string, unknown> | undefined
      )?.videoId;
      if (typeof id === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(id) && !seen.has(id)) {
        seen.add(id);
        const overlayMeta = shortVm.overlayMetadata as Record<string, unknown> | undefined;
        const title = String(
          ((overlayMeta?.primaryText as Record<string, unknown> | undefined)?.content as string) ||
            (shortVm.accessibilityText as string) ||
            'YouTube Short'
        )
          .replace(/,\s*[\d.,KMB]+\s*views?\s*-\s*play\s*Short$/i, '')
          .trim();
        const viewsText = String(
          ((overlayMeta?.secondaryText as Record<string, unknown> | undefined)?.content as string) || ''
        ).trim();
        results.push({
          id,
          title,
          url: `https://www.youtube.com/shorts/${id}`,
          embedUrl: `https://www.youtube.com/embed/${id}?rel=0`,
          thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
          publishedAt: '',
          views: parseCompactYouTubeViews(viewsText),
          isShort: true,
          sourceTab: 'shorts',
          description: '',
        });
      }
    }

    for (const val of Object.values(obj)) walk(val);
  };

  walk(data);
  return results;
}

async function fetchYouTubeChannelVideos(): Promise<MediaFeedPayload['youtube']> {
  const handle = '@thewclubbiggs';
  const channelUrl = 'https://www.youtube.com/@thewclubbiggs';
  let channelId = resolvedYouTubeChannelId;
  const ytHeaders = { Cookie: 'CONSENT=YES+cb.20210328-17-p0.en+FX+667' };

  let videosTabItems: YouTubeVideoItem[] = [];
  let shortsTabItems: YouTubeVideoItem[] = [];

  // Fetch /videos and /shorts in parallel (also resolves channelId from /videos HTML)
  const [videosHtmlRes, shortsHtmlRes] = await Promise.allSettled([
    fetchTextWithTimeout('https://www.youtube.com/@thewclubbiggs/videos', ytHeaders, 7500),
    fetchTextWithTimeout('https://www.youtube.com/@thewclubbiggs/shorts', ytHeaders, 7500),
  ]);

  if (videosHtmlRes.status === 'fulfilled') {
    const channelHtml = videosHtmlRes.value;
    const idMatch =
      channelHtml.match(/"externalId"\s*:\s*"(UC[a-zA-Z0-9_-]+)"/) ||
      channelHtml.match(/channel_id=(UC[a-zA-Z0-9_-]+)/);
    if (idMatch?.[1]) {
      channelId = idMatch[1];
      resolvedYouTubeChannelId = channelId;
    }
    videosTabItems = parseYouTubeVideosTabHtml(channelHtml).slice(0, 20);
  }

  if (shortsHtmlRes.status === 'fulfilled') {
    shortsTabItems = parseYouTubeShortsTabHtml(shortsHtmlRes.value).slice(0, 36);
  }

  let rssVideos: YouTubeVideoItem[] = [];
  try {
    const rssXml = await fetchTextWithTimeout(
      `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
      {},
      8000
    );
    const entryMatches = [...rssXml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)];
    rssVideos = entryMatches
      .map((match): YouTubeVideoItem | null => {
        const block = match[1];
        const id = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]?.trim() || '';
        if (!id) return null;
        const rawTitle = block.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim() || 'YouTube Video';
        const publishedAt = block.match(/<published>([^<]+)<\/published>/)?.[1]?.trim() || '';
        const link =
          block.match(/<link[^>]*href="([^"]+)"/)?.[1]?.trim() ||
          `https://www.youtube.com/watch?v=${id}`;
        const viewsRaw = block.match(/<media:statistics[^>]*views="(\d+)"/)?.[1];
        const viewsNum = viewsRaw ? Number(viewsRaw) : null;
        const rawDesc =
          block.match(/<media:description>([\s\S]*?)<\/media:description>/)?.[1]?.trim() || '';
        const thumbUrl =
          block.match(/<media:thumbnail[^>]*url="([^"]+)"/)?.[1]?.trim() ||
          `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

        return {
          id,
          title: decodeXmlEntities(rawTitle),
          url: link,
          embedUrl: `https://www.youtube.com/embed/${id}?rel=0`,
          thumbnail: thumbUrl,
          publishedAt,
          views: viewsNum !== null && Number.isFinite(viewsNum) ? viewsNum : null,
          isShort: link.includes('/shorts/'),
          sourceTab: 'rss',
          description: decodeXmlEntities(rawDesc).slice(0, 260),
        };
      })
      .filter((v): v is YouTubeVideoItem => v !== null);
  } catch {
    // Fall back to /videos and /shorts tab extractions if RSS temporarily fails
  }

  // Merge newest RSS uploads first, then additional /shorts and /videos items without duplicates
  const merged: YouTubeVideoItem[] = [];
  const seenIds = new Set<string>();
  const pushUnique = (list: YouTubeVideoItem[]) => {
    for (const item of list) {
      if (!item.id || seenIds.has(item.id)) continue;
      seenIds.add(item.id);
      merged.push(item);
    }
  };

  pushUnique(rssVideos);
  pushUnique(shortsTabItems);
  pushUnique(videosTabItems);

  if (merged.length > 0) {
    return {
      ok: true,
      handle,
      channelId,
      channelUrl,
      videos: merged,
    };
  }

  return (
    cachedMediaFeed?.youtube ?? {
      ok: false,
      handle,
      channelId,
      channelUrl,
      videos: [],
    }
  );
}

async function fetchInstagramFeedPhotos(): Promise<MediaFeedPayload['instagram']> {
  const handle = '@biggs717og';
  const username = 'biggs717og';
  const profileUrl = 'https://www.instagram.com/biggs717og/';
  const embedUrl = 'https://www.instagram.com/biggs717og/embed';

  // 1. Official Instagram Graph / Basic Display API (if token configured in environment)
  const igToken = process.env.INSTAGRAM_ACCESS_TOKEN?.trim();
  if (igToken) {
    try {
      const apiRes = await fetch(
        `https://graph.instagram.com/me/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink,timestamp&limit=24&access_token=${encodeURIComponent(igToken)}`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (apiRes.ok) {
        const json = (await apiRes.json()) as {
          data?: Array<{
            id?: string;
            caption?: string;
            media_type?: string;
            media_url?: string;
            thumbnail_url?: string;
            permalink?: string;
            timestamp?: string;
          }>;
        };
        const photos: InstagramPhotoItem[] = (json.data || [])
          .filter((item) => item.media_type === 'IMAGE' || item.media_type === 'CAROUSEL_ALBUM')
          .filter((item) => Boolean(item.id && (item.media_url || item.thumbnail_url)))
          .map((item) => {
            const rawImg = item.media_url || item.thumbnail_url || '';
            return {
              id: String(item.id),
              shortcode: String(item.id),
              caption: (item.caption || '').trim().slice(0, 280),
              imageUrl: `/api/ig-image?url=${encodeURIComponent(rawImg)}`,
              permalink: item.permalink || profileUrl,
              timestamp: item.timestamp || '',
              likes: null,
              comments: null,
            };
          });
        if (photos.length > 0) {
          return {
            ok: true,
            handle,
            profileUrl,
            embedUrl,
            source: 'graph_api',
            photos,
          };
        }
      }
    } catch {
      // Fall through to public profile fetch / official embed
    }
  }

  // 2. Public Instagram web profile timeline attempt (non-video photo posts)
  try {
    const res = await fetch(
      `https://www.instagram.com/api/v1/users/web_profile_info/?username=${username}`,
      {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          'x-ig-app-id': '936619743392459',
          Accept: '*/*',
        },
        signal: AbortSignal.timeout(6000),
      }
    );
    if (res.ok) {
      const json = (await res.json()) as {
        data?: {
          user?: {
            edge_owner_to_timeline_media?: {
              edges?: Array<{
                node?: {
                  id?: string;
                  shortcode?: string;
                  is_video?: boolean;
                  display_url?: string;
                  taken_at_timestamp?: number;
                  edge_media_to_caption?: { edges?: Array<{ node?: { text?: string } }> };
                  edge_liked_by?: { count?: number };
                  edge_media_to_comment?: { count?: number };
                };
              }>;
            };
          };
        };
      };
      const edges = json?.data?.user?.edge_owner_to_timeline_media?.edges || [];
      const photos: InstagramPhotoItem[] = edges
        .map((e) => e.node)
        .filter((node): node is NonNullable<typeof node> => Boolean(node?.shortcode && node?.display_url && !node.is_video))
        .slice(0, 18)
        .map((node) => ({
          id: String(node.id || node.shortcode),
          shortcode: String(node.shortcode),
          caption: (node.edge_media_to_caption?.edges?.[0]?.node?.text || '').trim().slice(0, 280),
          imageUrl: `/api/ig-image?url=${encodeURIComponent(String(node.display_url))}`,
          permalink: `https://www.instagram.com/p/${node.shortcode}/`,
          timestamp: node.taken_at_timestamp
            ? new Date(node.taken_at_timestamp * 1000).toISOString()
            : '',
          likes: typeof node.edge_liked_by?.count === 'number' ? node.edge_liked_by.count : null,
          comments:
            typeof node.edge_media_to_comment?.count === 'number'
              ? node.edge_media_to_comment.count
              : null,
        }));

      if (photos.length > 0) {
        return {
          ok: true,
          handle,
          profileUrl,
          embedUrl,
          source: 'public_api',
          photos,
        };
      }
    }
  } catch {
    // Fall back to live official Instagram embed
  }

  return {
    ok: true,
    handle,
    profileUrl,
    embedUrl,
    source: 'embed',
    photos: cachedMediaFeed?.instagram.photos ?? [],
  };
}

async function refreshMediaFeedInBackground(): Promise<MediaFeedPayload> {
  if (mediaFeedInFlight) return mediaFeedInFlight;
  mediaFeedInFlight = (async () => {
    const [youtube, instagram] = await Promise.all([
      fetchYouTubeChannelVideos(),
      fetchInstagramFeedPhotos(),
    ]);

    const payload: MediaFeedPayload = {
      fetchedAt: new Date().toISOString(),
      cached: false,
      youtube,
      instagram,
    };

    cachedMediaFeed = payload;
    cachedMediaFeedAtMs = Date.now();
    return payload;
  })().finally(() => {
    mediaFeedInFlight = null;
  });
  return mediaFeedInFlight;
}

async function getMediaFeed(forceRefresh = false): Promise<MediaFeedPayload> {
  const now = Date.now();
  const withinTtl = cachedMediaFeed && now - cachedMediaFeedAtMs < CACHE_TTL_MS;
  const withinCooldown = cachedMediaFeed && now - cachedMediaFeedAtMs < REFRESH_COOLDOWN_MS;

  if (withinTtl && (!forceRefresh || withinCooldown)) {
    return { ...cachedMediaFeed!, cached: true };
  }

  // Stale-while-revalidate: serve warm cache immediately (< 2ms) while refreshing silently in background
  if (cachedMediaFeed && !forceRefresh) {
    refreshMediaFeedInBackground().catch(() => {});
    return { ...cachedMediaFeed, cached: true };
  }

  return refreshMediaFeedInBackground();
}

let cachedGenAIClient: GoogleGenAI | null = null;
let cachedGenAIApiKey = '';

function getServerGenAI(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  if (!cachedGenAIClient || cachedGenAIApiKey !== apiKey) {
    cachedGenAIClient = new GoogleGenAI({ apiKey });
    cachedGenAIApiKey = apiKey;
  }
  return cachedGenAIClient;
}

// ---------- Shopify shop: products, prices and checkout ----------
// Reads the store's public Storefront API, so no secret key is needed. Until
// SHOPIFY_STORE_DOMAIN is set, the site keeps linking to the Printful store.

/**
 * Known merch IDs that also have static fallback artwork if Shopify is temporarily unreachable.
 * Any additional products published in the Shopify store sync automatically via products(first: 50).
 */
const SHOP_HANDLE_RE = /^[a-z0-9][a-z0-9-]{0,120}$/;
const SHOP_API_VERSION = '2026-10';
const SHOP_CACHE_MS = 60 * 1000;
const SHOP_REFRESH_COOLDOWN_MS = 15 * 1000;
const SHOP_MAX_LINES = 20;
const SHOP_MAX_QTY = 10;

const SHOP_FALLBACK_IMAGES: Record<string, string> = {
  'all-over-print-unisex-wide-leg-pants':
    'https://cdn.shopify.com/s/files/1/0809/3142/2430/files/all-over-print-unisex-wide-leg-pants-white-front-6b2c5e411b9bf.jpg?v=1798069859',
  'all-over-print-unisex-athletic-long-shorts-4':
    'https://cdn.shopify.com/s/files/1/0809/3142/2430/files/all-over-print-unisex-athletic-long-shorts-white-front-6b2c4ce29d52c.jpg?v=1798065389',
  'all-over-print-beanie':
    'https://cdn.shopify.com/s/files/1/0809/3142/2430/files/all-over-print-beanie-white-front-6b2c3a0a58735.jpg?v=1798060589',
  'boxy-football-jersey':
    'https://cdn.shopify.com/s/files/1/0809/3142/2430/files/all-over-print-boxy-football-jersey-white-front-6b2c259919943.jpg?v=1798055377',
  'long-sleeve-fitted-crew':
    'https://cdn.shopify.com/s/files/1/0809/3142/2430/files/mens-fitted-long-sleeve-shirt-white-front-6b2c0e3f6a709.jpg?v=1798049367',
  'wcb-printful-boxer-teal': 'https://cdn.printful.me/t/quick-stores/variants/213178886b274464c87f0',
  'wcb-printful-boxer-orange': 'https://cdn.printful.me/t/quick-stores/variants/213179836b2744e7afe07',
  'wcb-printful-bandana': 'https://cdn.printful.me/t/quick-stores/variants/213178106b27441634a60',
  'wcb-printful-quarter-zip': 'https://cdn.printful.me/t/quick-stores/variants/213194016b274f765359b',
};

interface ShopProductImage {
  index: number;
  label: string;
  url: string;
  proxyUrl: string;
}
interface ShopVariant {
  id: string;
  size: string;
  price: number;
  currency: string;
  available: boolean;
}
interface ShopProduct {
  itemId: string;
  title: string;
  description?: string;
  productType?: string;
  imageUrl?: string;
  backImageUrl?: string;
  images: ShopProductImage[];
  productUrl?: string;
  variants: ShopVariant[];
  /** Set for his courses, which go in the 3D house's library and never on the clothes rack */
  course?: { about: string; lessons: { title: string; note: string }[] };
}
interface ShopCatalog {
  storeUrl: string;
  products: ShopProduct[];
}

let shopCache: { domain: string; catalog: ShopCatalog; at: number } | null = null;

function getShopDomain(): string | null {
  const raw = (process.env.SHOPIFY_STORE_DOMAIN || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '');
  return /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(raw) ? raw : null;
}

function isSafeHttpsUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string' || !raw.trim()) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isAllowedShopImageUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string' || !raw.trim()) return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.hostname === 'cdn.shopify.com') return true;
    if (parsed.hostname === 'cdn.printful.me' && parsed.pathname.startsWith('/t/quick-stores/')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Derives a human-readable angle label and optional dedupe key from a Shopify product mockup URL.
 * Per-size duplicate images (e.g. quarter-zip 2XS..3XL front/back) collapse to one Front & Back,
 * while genuinely distinct non-sized front/back shots (e.g. flat + lifestyle) are both preserved.
 */
function classifyShopImage(
  url: string,
  altText?: string | null
): { label: string; dedupeKey: string | null; isBack: boolean } {
  const filename = url.split('?')[0].split('/').pop()?.toLowerCase() || '';
  if (filename.includes('-right-back-')) return { label: 'Right Back', dedupeKey: 'right-back', isBack: false };
  if (filename.includes('-left-back-')) return { label: 'Left Back', dedupeKey: 'left-back', isBack: false };
  if (filename.includes('-left-front-')) return { label: 'Left 3/4', dedupeKey: 'left-front', isBack: false };
  if (filename.includes('-right-front-')) return { label: 'Right 3/4', dedupeKey: 'right-front', isBack: false };

  // Bandana size-specific views (S / M / L)
  const bandanaSize = filename.match(/bandana-[^-]+-(s|m|l)-front-/);
  if (bandanaSize) {
    const sz = bandanaSize[1].toUpperCase();
    return { label: `Front · ${sz}`, dedupeKey: `front-${sz}`, isBack: false };
  }

  // Per-size duplicated garment mockups (e.g. sweater-custom-2xs-front-, -xs-back-, etc.)
  const sizedAngle = filename.match(/-(2xs|xs|s|m|l|xl|2xl|3xl|4xl)-(front|back)-/);
  if (sizedAngle) {
    const side = sizedAngle[2];
    return side === 'back'
      ? { label: 'Back', dedupeKey: 'sized-back', isBack: true }
      : { label: 'Front', dedupeKey: 'sized-front', isBack: false };
  }

  if (filename.includes('-back-')) return { label: 'Back', dedupeKey: null, isBack: true };
  if (filename.includes('-top-')) return { label: 'Top', dedupeKey: 'top', isBack: false };
  if (filename.includes('-right-')) return { label: 'Right Side', dedupeKey: 'right', isBack: false };
  if (filename.includes('-left-')) return { label: 'Left Side', dedupeKey: 'left', isBack: false };
  if (filename.includes('-front-')) return { label: 'Front', dedupeKey: null, isBack: false };

  const cleanAlt = (altText || '').trim();
  if (cleanAlt) {
    return {
      label: cleanAlt.slice(0, 28),
      dedupeKey: null,
      isBack: /\bback\b/i.test(cleanAlt),
    };
  }
  return { label: 'View', dedupeKey: null, isBack: false };
}

/** "S (pet)", "xxl" and "2XL" style size names compared on equal terms. */
function normalizeShopSize(raw: string): string {
  const s = raw.replace(/\(.*?\)/g, '').replace(/\s+/g, '').toUpperCase();
  const x = /^(X{2,})(S|L)$/.exec(s);
  return x ? `${x[1].length}X${x[2]}` : s;
}

async function shopifyRequest<T>(
  domain: string,
  query: string,
  variables: Record<string, unknown>,
  buyerIp?: string
): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (buyerIp) headers['Shopify-Storefront-Buyer-IP'] = buyerIp;
  const res = await fetch(`https://${domain}/api/${SHOP_API_VERSION}/graphql.json`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Shopify answered ${res.status}`);
  const body = (await res.json()) as { data?: T; errors?: { message?: string }[] };
  if (!body.data || body.errors?.length) {
    throw new Error(body.errors?.[0]?.message || 'Shopify sent no data');
  }
  return body.data;
}

interface ShopProductNode {
  handle: string;
  title: string;
  description?: string | null;
  descriptionHtml?: string | null;
  productType?: string | null;
  onlineStoreUrl?: string | null;
  featuredImage?: { url?: string | null; altText?: string | null } | null;
  images?: {
    nodes: { url?: string | null; altText?: string | null }[];
  } | null;
  variants: {
    nodes: {
      id: string;
      title: string;
      availableForSale: boolean;
      price: { amount: string; currencyCode: string };
      selectedOptions: { name: string; value: string }[];
    }[];
  };
}

interface SiteMerchQueryData {
  shop?: { primaryDomain?: { url?: string | null } | null } | null;
  products?: { nodes?: (ShopProductNode | null)[] } | null;
}

/** Plain words from a bit of a product's description */
function plainWords(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s*(?:&rarr;|→)\s*/g, ', then ')
    .replace(/&deg;/g, '°')
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/&rsquo;|&lsquo;/g, '’')
    .replace(/&[lr]dquo;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#(\d{1,6});/g, (_all, code) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

/** A course is any product whose type says so ("Digital Course", "Class", "Ebook"), or with no type, that calls itself one */
export function readCourse(title: string, productType: string, html: string): ShopProduct['course'] {
  if (!/\b(courses?|class(?:es)?|masterclass|lessons?|workshops?|e-?books?)\b/i.test(productType) && (productType || !/\b(course|masterclass|e-?book)\b/i.test(title))) return undefined;
  // What's in it: each line of the list, with the part in bold as its name
  const lessons = [...html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)]
    .map(([, line]) => {
      const bold = line.match(/^\s*(?:<p[^>]*>)?\s*<(strong|b)[^>]*>([\s\S]*?)<\/\1>/i);
      const name = plainWords(bold ? bold[2] : line).replace(/[:–—-]\s*$/, '').trim();
      const note = bold ? plainWords(line.slice(line.indexOf(bold[0]) + bold[0].length)).replace(/^[:–—-]\s*/, '') : '';
      return { title: name.slice(0, 120), note: note.slice(0, 400) };
    })
    .filter((lesson) => lesson.title)
    .slice(0, 40);
  const first = html.match(/<p[^>]*>([\s\S]*?)<\/p>/i)?.[1] ?? html.split(/<(?:ul|ol|h\d)\b/i)[0];
  return { about: plainWords(first).slice(0, 600), lessons };
}

async function loadShopCatalog(domain: string, maxAgeMs: number, buyerIp?: string): Promise<ShopCatalog> {
  if (shopCache && shopCache.domain === domain && Date.now() - shopCache.at < maxAgeMs) {
    return shopCache.catalog;
  }
  const data = await shopifyRequest<SiteMerchQueryData>(
    domain,
    `query SiteMerch {
      shop { primaryDomain { url } }
      products(first: 50, sortKey: CREATED_AT, reverse: true) {
        nodes {
          handle
          title
          description
          descriptionHtml
          productType
          onlineStoreUrl
          featuredImage { url altText }
          images(first: 20) {
            nodes { url altText }
          }
          variants(first: 50) {
            nodes { id title availableForSale price { amount currencyCode } selectedOptions { name value } }
          }
        }
      }
    }`,
    {},
    buyerIp
  );
  const rawPrimaryUrl = data.shop?.primaryDomain?.url;
  const storeUrl = isSafeHttpsUrl(rawPrimaryUrl) ? rawPrimaryUrl.replace(/\/+$/, '') : `https://${domain}`;
  const productNodes = data.products?.nodes ?? [];

  const products = productNodes.flatMap((node): ShopProduct[] => {
    if (!node || !node.handle || !SHOP_HANDLE_RE.test(node.handle) || !node.variants?.nodes) {
      return [];
    }
    const itemId = node.handle;
    const onlineUrl = node.onlineStoreUrl;

    // Collect & curate all unique angle mockups from Shopify's product gallery
    const rawImages: { url: string; altText?: string | null }[] = [];
    if (isAllowedShopImageUrl(node.featuredImage?.url)) {
      rawImages.push({ url: node.featuredImage.url, altText: node.featuredImage.altText });
    }
    for (const imgNode of node.images?.nodes ?? []) {
      if (isAllowedShopImageUrl(imgNode?.url)) {
        rawImages.push({ url: imgNode.url, altText: imgNode.altText });
      }
    }

    const seenKeys = new Set<string>();
    const seenUrls = new Set<string>();
    const labelCounts = new Map<string, number>();
    const curatedImages: ShopProductImage[] = [];
    let backImageUrl: string | undefined;

    for (const entry of rawImages) {
      if (seenUrls.has(entry.url)) continue;
      seenUrls.add(entry.url);
      const { label: baseLabel, dedupeKey, isBack } = classifyShopImage(entry.url, entry.altText);
      if (dedupeKey && seenKeys.has(dedupeKey)) continue;
      if (dedupeKey) seenKeys.add(dedupeKey);

      const seenCount = (labelCounts.get(baseLabel) ?? 0) + 1;
      labelCounts.set(baseLabel, seenCount);
      const label = seenCount > 1 ? `${baseLabel} · ${seenCount}` : baseLabel;

      const index = curatedImages.length;
      curatedImages.push({
        index,
        label,
        url: entry.url,
        proxyUrl: `/api/shop/image/${encodeURIComponent(itemId)}?index=${index}`,
      });
      if (isBack && !backImageUrl) {
        backImageUrl = entry.url;
      }
    }

    const cleanDescription = (node.description || '').replace(/\s+/g, ' ').trim();
    const cleanProductType = (node.productType || '').trim();
    const course = readCourse(node.title, cleanProductType, node.descriptionHtml || '');

    return [
      {
        itemId,
        title: node.title,
        ...(cleanDescription ? { description: cleanDescription.slice(0, 600) } : {}),
        ...(cleanProductType ? { productType: cleanProductType.slice(0, 60) } : {}),
        ...(course ? { course } : {}),
        imageUrl: curatedImages[0]?.url,
        backImageUrl,
        images: curatedImages,
        productUrl: isSafeHttpsUrl(onlineUrl) ? onlineUrl : `${storeUrl}/products/${encodeURIComponent(itemId)}`,
        variants: node.variants.nodes.map((v) => ({
          id: v.id,
          size: normalizeShopSize(
            v.selectedOptions.find((o) => /size/i.test(o.name))?.value ?? v.title
          ),
          price: Number(v.price.amount),
          currency: v.price.currencyCode,
          available: v.availableForSale,
        })),
      },
    ];
  });
  const catalog: ShopCatalog = { storeUrl, products };
  shopCache = { domain, catalog, at: Date.now() };
  return catalog;
}

async function loadShopProducts(domain: string, maxAgeMs: number, buyerIp?: string): Promise<ShopProduct[]> {
  const catalog = await loadShopCatalog(domain, maxAgeMs, buyerIp);
  return catalog.products;
}

type ShopCheckoutResult =
  | { ok: true; checkoutUrl: string }
  | { ok: false; status: number; error: string };

/** Turns the visitor's bag into a Shopify cart. Prices always come from Shopify, never from the visitor. */
async function createShopCheckout(
  domain: string,
  rawLines: unknown,
  buyerIp?: string
): Promise<ShopCheckoutResult> {
  if (!Array.isArray(rawLines) || rawLines.length === 0 || rawLines.length > SHOP_MAX_LINES) {
    return { ok: false, status: 400, error: 'Your bag is empty.' };
  }
  const products = await loadShopProducts(domain, 0, buyerIp);
  const quantities = new Map<string, number>();
  for (const raw of rawLines) {
    const line = (raw ?? {}) as { itemId?: unknown; size?: unknown; qty?: unknown };
    const product = products.find((p) => p.itemId === line.itemId);
    if (!product) {
      return { ok: false, status: 409, error: "One of these pieces isn't in the shop right now." };
    }
    const size = normalizeShopSize(String(line.size ?? ''));
    const variant =
      product.variants.find((v) => v.size === size) ??
      (product.variants.length === 1 ? product.variants[0] : undefined);
    if (!variant || !variant.available) {
      return { ok: false, status: 409, error: `${product.title} is sold out in ${String(line.size ?? 'that size').slice(0, 20)}.` };
    }
    const qty = Math.min(SHOP_MAX_QTY, Math.max(1, Math.round(Number(line.qty)) || 1));
    quantities.set(variant.id, Math.min(SHOP_MAX_QTY, (quantities.get(variant.id) ?? 0) + qty));
  }

  const data = await shopifyRequest<{
    cartCreate: { cart: { checkoutUrl: string } | null; userErrors: { message: string }[] } | null;
  }>(
    domain,
    `mutation SiteCheckout($lines: [CartLineInput!]!) {
      cartCreate(input: { lines: $lines }) {
        cart { checkoutUrl }
        userErrors { message }
      }
    }`,
    { lines: [...quantities].map(([merchandiseId, quantity]) => ({ merchandiseId, quantity })) },
    buyerIp
  );
  const url = data.cartCreate?.cart?.checkoutUrl;
  if (!url || !url.startsWith('https://')) {
    return {
      ok: false,
      status: 409,
      error: data.cartCreate?.userErrors[0]?.message || "Checkout couldn't start. Please try again.",
    };
  }
  return { ok: true, checkoutUrl: url };
}

const SHOP_RATE_WINDOW_MS = 5 * 60 * 1000;
const SHOP_RATE_MAX = 20;
const shopRateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkShopRateLimit(ipKey: string): boolean {
  const now = Date.now();
  if (shopRateBuckets.size > 500) {
    for (const [key, bucket] of shopRateBuckets) if (bucket.resetAt <= now) shopRateBuckets.delete(key);
  }
  const bucket = shopRateBuckets.get(ipKey);
  if (!bucket || bucket.resetAt <= now) {
    shopRateBuckets.set(ipKey, { count: 1, resetAt: now + SHOP_RATE_WINDOW_MS });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= SHOP_RATE_MAX;
}
// ---------- end Shopify shop ----------

const CHAT_RATE_WINDOW_MS = 5 * 60 * 1000;
const CHAT_RATE_MAX_REQUESTS = 25;
const chatRateBuckets = new Map<string, { count: number; resetAt: number }>();

// Site-wide backstop so rotating IPs can't run up the Gemini bill.
const CHAT_GLOBAL_MAX_REQUESTS = 400;
let chatGlobalBucket = { count: 0, resetAt: 0 };

function checkChatRateLimit(ipKey: string): boolean {
  const now = Date.now();
  if (chatGlobalBucket.resetAt <= now) {
    chatGlobalBucket = { count: 0, resetAt: now + CHAT_RATE_WINDOW_MS };
  }
  if (chatGlobalBucket.count >= CHAT_GLOBAL_MAX_REQUESTS) {
    return false;
  }
  if (chatRateBuckets.size > 500) {
    for (const [key, bucket] of chatRateBuckets.entries()) {
      if (bucket.resetAt <= now) chatRateBuckets.delete(key);
    }
  }
  const existing = chatRateBuckets.get(ipKey);
  if (!existing || existing.resetAt <= now) {
    chatRateBuckets.set(ipKey, { count: 1, resetAt: now + CHAT_RATE_WINDOW_MS });
    chatGlobalBucket.count += 1;
    return true;
  }
  if (existing.count >= CHAT_RATE_MAX_REQUESTS) {
    return false;
  }
  existing.count += 1;
  chatGlobalBucket.count += 1;
  return true;
}

const VALID_BOOKING_TYPES = [
  'Music Feature',
  'Music Collabs',
  'Brand Collabs',
  'Billboards',
  'Commercial',
  'Consultations',
  'Endorsements',
  'Model',
  'Pay Me to Post',
  'Promo / Advertising',
  'Guest Speaker (Talk Shows / Podcasts)',
  'Actor Roles',
  'Walk Through',
  'Stream Cameo',
  'Appearance in Commercial',
  'Reels / Shorts',
  'Video / Music Video',
  'Host IRL Meetup',
] as const;

const VALID_BOOKING_SUBVIEWS = ['book-me', 'tickets', 'billboard', 'commercial', 'collab'] as const;
const VALID_SUGGESTED_ACTIONS = [
  'open_music',
  'search_song',
  'open_booking',
  'open_calendar',
  'open_vip',
  'open_merch',
  'open_lookbook',
  'open_contact',
] as const;

interface ChatHistoryTurn {
  role: 'user' | 'model';
  text: string;
}

const FAN_CHAT_SESSIONS = new Map<string, { updatedAt: number; turns: ChatHistoryTurn[] }>();
const MAX_CHAT_SESSIONS = 300;
const CHAT_SESSION_TTL_MS = 30 * 60 * 1000;

function getOrPruneChatHistory(sessionId?: string): ChatHistoryTurn[] {
  const now = Date.now();
  if (FAN_CHAT_SESSIONS.size > MAX_CHAT_SESSIONS) {
    for (const [k, v] of FAN_CHAT_SESSIONS.entries()) {
      if (now - v.updatedAt > CHAT_SESSION_TTL_MS) FAN_CHAT_SESSIONS.delete(k);
    }
  }
  if (!sessionId) return [];
  const entry = FAN_CHAT_SESSIONS.get(sessionId);
  if (!entry || now - entry.updatedAt > CHAT_SESSION_TTL_MS) return [];
  return entry.turns;
}

function appendChatHistory(sessionId: string, userMsg: string, modelReply: string) {
  const prev = getOrPruneChatHistory(sessionId);
  const next = [
    ...prev,
    { role: 'user' as const, text: userMsg.slice(0, 400) },
    { role: 'model' as const, text: modelReply.slice(0, 400) },
  ].slice(-8);
  FAN_CHAT_SESSIONS.set(sessionId, { updatedAt: Date.now(), turns: next });
}

function buildFanBookingSystemInstruction(context: {
  mode: 'all' | 'fan' | 'booking';
  currentTrackTitle?: string;
  totalTracks?: number;
}): string {
  const trackContext = context.currentTrackTitle
    ? `Now playing: "${context.currentTrackTitle}".`
    : '';
  const catalogContext =
    typeof context.totalTracks === 'number' && context.totalTracks > 0
      ? `Catalog: ${context.totalTracks} tracks (SoundCloud & Apple Music, including "Just Heat").`
      : 'Catalog: SoundCloud & Apple Music mixtapes including "Just Heat".';

  return [
    'You are the fast, friendly AI concierge for mrbiggs717o (Thewclubbiggs® / The W Club Biggs LLC), Nashville Rap & Pop artist.',
    catalogContext,
    trackContext,
    'Facts: Email biggs717o@gmail.com | Links: IG @biggs717og, TikTok/YT @thewclubbiggs, X @biggs717o.',
    'Sections: Music (Latest + Mixtapes + All Songs; the Classic iPod and radio live inside the 3D house only, never as a floating widget on the home screen), Live Calendar (upcoming events, experiences, past Twitch livestreams on calendar dates & Tour Dates button to request city, song & country), Book Me (grouped In-Person, Social Media, Music & Products/Brand bookings), Photo & Visuals (3D Carousel of Recent Social Photos & Vids, Photos, Music Videos, YT Shorts, Health & Fitness), Profile (includes optional Paid Member Sign Up for Courses, 4K Music Videos & Exclusive Behind-the-Scenes Vids), Merch (with top-right Bag cart button), WClub VIP, and Menu.',
    `Book Me categories: ${VALID_BOOKING_TYPES.join(', ')}.`,
    'Rules: Reply in 2-3 punchy sentences. Never invent tour dates (say there are no tour dates right now and invite them to request their city & song). For bookings, populate bookingDraft quickly. Always return 2-3 short followUps (<36 chars).',
  ]
    .filter(Boolean)
    .join('\n');
}

const FAN_CHAT_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    reply: {
      type: Type.STRING,
      description: 'Short, friendly reply (2-3 sentences).',
    },
    intent: {
      type: Type.STRING,
      description: '"fan" or "booking".',
    },
    bookingDraft: {
      type: Type.OBJECT,
      description: 'Populate only for booking/collab/promo/endorsement/consultation inquiries.',
      properties: {
        bookingType: {
          type: Type.STRING,
          description: `Closest match from: ${VALID_BOOKING_TYPES.join(', ')}.`,
        },
        subView: {
          type: Type.STRING,
          description: 'One of: book-me, tickets, billboard, commercial, collab.',
        },
        city: {
          type: Type.STRING,
          description: 'City/state or "Remote" if mentioned, otherwise empty string.',
        },
        venue: {
          type: Type.STRING,
          description: 'Venue, show, podcast, or brand name if mentioned, otherwise empty string.',
        },
        date: {
          type: Type.STRING,
          description: 'Target date in YYYY-MM-DD format if clearly given, otherwise empty string.',
        },
        notes: {
          type: Type.STRING,
          description: 'Short 1-sentence summary of the inquiry details.',
        },
      },
      required: ['bookingType', 'subView', 'notes'],
    },
    suggestedAction: {
      type: Type.OBJECT,
      description: 'Optional one-click site navigation action relevant to the reply.',
      properties: {
        type: {
          type: Type.STRING,
          description:
            'One of: open_music, search_song, open_booking, open_calendar, open_vip, open_merch, open_lookbook, open_contact.',
        },
        label: {
          type: Type.STRING,
          description: 'Short button label (2-4 words).',
        },
        query: {
          type: Type.STRING,
          description: 'Optional song search keyword when type is search_song.',
        },
      },
      required: ['type', 'label'],
    },
    followUps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2 to 3 short follow-up suggestions under 42 characters.',
    },
  },
  required: ['reply', 'intent', 'followUps'],
};

function sanitizeBookingDraft(raw: unknown) {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const rawType = typeof obj.bookingType === 'string' ? obj.bookingType.trim() : '';
  const bookingType = (VALID_BOOKING_TYPES as readonly string[]).includes(rawType)
    ? rawType
    : 'Music Feature';
  const rawSubView = typeof obj.subView === 'string' ? obj.subView.trim() : 'book-me';
  const subView = (VALID_BOOKING_SUBVIEWS as readonly string[]).includes(rawSubView)
    ? rawSubView
    : 'book-me';
  const city = typeof obj.city === 'string' ? obj.city.trim().slice(0, 80) : '';
  const venue = typeof obj.venue === 'string' ? obj.venue.trim().slice(0, 100) : '';
  const rawDate = typeof obj.date === 'string' ? obj.date.trim() : '';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : '';
  const notes = typeof obj.notes === 'string' ? obj.notes.trim().slice(0, 320) : '';
  if (!notes && !city && !venue) return null;
  return { bookingType, subView, city, venue, date, notes };
}

function sanitizeSuggestedAction(raw: unknown) {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const type = typeof obj.type === 'string' ? obj.type.trim() : '';
  if (!(VALID_SUGGESTED_ACTIONS as readonly string[]).includes(type)) return null;
  const label = typeof obj.label === 'string' ? obj.label.trim().slice(0, 40) : '';
  if (!label) return null;
  const query = typeof obj.query === 'string' ? obj.query.trim().slice(0, 60) : undefined;
  return query ? { type, label, query } : { type, label };
}

function classifyGeminiApiError(error: unknown): { status: number; message: string } {
  const errObj = error as { status?: number; code?: number; message?: string } | null;
  const rawStatus = Number(errObj?.status || errObj?.code || 0);
  const rawMessage = typeof errObj?.message === 'string' ? errObj.message : '';

  if (
    rawStatus === 400 ||
    rawStatus === 403 ||
    /API_KEY_INVALID|PERMISSION_DENIED|API key not valid/i.test(rawMessage)
  ) {
    return {
      status: 403,
      message:
        'Chat requires a valid Gemini API key configured in Settings > Secrets. Please verify the key and try again.',
    };
  }
  if (rawStatus === 429 || /RESOURCE_EXHAUSTED|quota|rate limit/i.test(rawMessage)) {
    return {
      status: 429,
      message:
        'The chat concierge is temporarily busy due to API rate limits. Please wait a moment and try again.',
    };
  }
  if (rawStatus === 404 || /NOT_FOUND/i.test(rawMessage)) {
    return {
      status: 404,
      message: 'The conversation session expired or the configured model was unavailable. Starting a fresh chat may resolve this.',
    };
  }
  return {
    status: 502,
    message: 'Unable to reach the chat service right now. Please try again in a moment.',
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  // Trust exactly one proxy hop (the hosting load balancer). req.ip then uses the
  // address that hop saw, not a client-supplied X-Forwarded-For value.
  app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS ?? 1));
  app.use(express.json({ limit: '1mb' }));

  // Long-lived browser caching for hero videos & media assets in both dev & production
  app.use('/assets/aistudio', (_req, res, next) => {
    res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
    res.setHeader('Accept-Ranges', 'bytes');
    next();
  });

  // Zero-dependency Gzip compression for JSON API & production text/JS/CSS payloads (> 1KB)
  app.use((req, res, next) => {
    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    if (!/\bgzip\b/i.test(acceptEncoding)) {
      next();
      return;
    }
    const origJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      const serialized = JSON.stringify(body);
      if (serialized.length < 1024) {
        return origJson(body);
      }
      const compressed = zlib.gzipSync(serialized, { level: 6 });
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader('Content-Length', String(compressed.length));
      return res.send(compressed);
    }) as typeof res.json;
    next();
  });

  app.get('/healthz', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ ok: true, uptimeSec: Math.round(process.uptime()) });
  });

  app.get('/sitemap.xml', (req, res) => {
    const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'https';
    const host = req.get('host') || 'localhost:3000';
    const baseUrl = `${proto}://${host}/`;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.status(200).send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${baseUrl}</loc>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>\n</urlset>\n`
    );
  });

  app.get('/api/social-stats', async (req, res) => {
    try {
      const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
      const data = await getSocialStats(forceRefresh);
      res.setHeader('Cache-Control', 'public, max-age=60');
      res.json(data);
    } catch (error) {
      res.status(500).json({
        error: 'Unable to fetch social stats',
        message: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  });

  // The Bitcoin price on the billboard outside the 3D villa. Everyone shares one lookup every 20 seconds
  app.get('/api/btc-price', async (_req, res) => {
    try {
      const price = await getBtcPrice();
      res.setHeader('Cache-Control', 'public, max-age=15');
      res.json(price);
    } catch {
      res.status(502).json({ error: 'No Bitcoin price right now' });
    }
  });

  // His own channel on the TVs in the 3D villa: live when he's live. Everyone shares one look every 45 seconds
  app.get('/api/youtube-live', async (_req, res) => {
    try {
      const { live, videoId, title, seconds, when } = await getYouTubeLive();
      res.setHeader('Cache-Control', 'public, max-age=20');
      res.json({ live, videoId, title, seconds, when });
    } catch {
      res.status(502).json({ error: "Couldn't check YouTube right now" });
    }
  });

  app.get('/api/media-feed', async (req, res) => {
    try {
      const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
      const data = await getMediaFeed(forceRefresh);
      res.setHeader('Cache-Control', 'public, max-age=60');
      res.json(data);
    } catch (error) {
      res.status(500).json({
        error: 'Unable to fetch media feed',
        message: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  });

  // YouTube covers for the screens in the 3D villa, which can only show pictures from this site
  app.get('/api/youtube-cover/:videoId', async (req, res) => {
    const videoId = typeof req.params.videoId === 'string' ? req.params.videoId : '';
    if (!/^[\w-]{11}$/.test(videoId)) {
      res.status(404).send('Unknown video');
      return;
    }
    try {
      const upstream = await fetch(`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`, {
        signal: AbortSignal.timeout(8000),
      });
      const contentType = upstream.headers.get('content-type') || '';
      if (!upstream.ok || !contentType.toLowerCase().startsWith('image/')) {
        res.status(404).send('Cover unavailable');
        return;
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.byteLength > 1024 * 1024) {
        res.status(413).send('Image too large');
        return;
      }
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
      res.send(buf);
    } catch {
      res.status(502).send('Failed to load cover');
    }
  });

  // Iron Meridian, served from this site so the man cave TV can load the real game
  // when Mike taps to play (same-origin lets the house keep it silent until he turns
  // sound on). Nothing loads in the background. The game itself lives in its own
  // repo on GitHub Pages; this only mirrors its static files.
  const IRON_MERIDIAN_TYPES: Record<string, string> = {
    html: 'text/html; charset=utf-8',
    js: 'text/javascript; charset=utf-8',
    css: 'text/css; charset=utf-8',
    json: 'application/json',
    webmanifest: 'application/manifest+json',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    ico: 'image/x-icon',
  };
  app.get('/api/iron-meridian/*', async (req, res) => {
    const wildcard = (req.params as Record<string, string | string[]>)['0'];
    const rest = typeof wildcard === 'string' ? wildcard : '';
    const clean = rest.replace(/^\/+/, '') || 'index.html';
    const ext = clean.split('.').pop()?.toLowerCase() || '';
    if (
      clean.includes('..') ||
      !/^[\w.-]+(\/[\w.-]+)*$/.test(clean) ||
      !IRON_MERIDIAN_TYPES[ext]
    ) {
      res.status(404).send('Unknown file');
      return;
    }
    try {
      const upstream = await fetch(`https://liloso717.github.io/Liloso717-diff/${clean}`, {
        signal: AbortSignal.timeout(20000),
      });
      if (!upstream.ok) {
        res.status(upstream.status === 404 ? 404 : 502).send('Game file unavailable');
        return;
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.byteLength > 16 * 1024 * 1024) {
        res.status(413).send('Game file too large');
        return;
      }
      res.setHeader('Content-Type', IRON_MERIDIAN_TYPES[ext]);
      res.setHeader(
        'Cache-Control',
        ext === 'html'
          ? 'public, max-age=300, stale-while-revalidate=3600'
          : 'public, max-age=86400, stale-while-revalidate=604800'
      );
      res.send(buf);
    } catch {
      res.status(502).send('Failed to load game file');
    }
  });

  app.get('/api/twitter-feed', async (req, res) => {
    try {
      const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
      const data = await fetchLatestTweets(forceRefresh);
      res.setHeader('Cache-Control', 'public, max-age=60');
      res.json(data);
    } catch (error) {
      res.status(500).json({
        error: 'Unable to fetch latest tweets',
        message: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  });

  app.get('/api/ig-image', async (req, res) => {
    try {
      const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
      const parsed = new URL(rawUrl);
      const allowedHost =
        parsed.protocol === 'https:' &&
        (/(^|\.)cdninstagram\.com$/i.test(parsed.hostname) ||
          /(^|\.)fbcdn\.net$/i.test(parsed.hostname));
      if (!allowedHost) {
        res.status(400).send('Invalid image host');
        return;
      }
      const upstream = await fetch(parsed.toString(), {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        },
        signal: AbortSignal.timeout(8000),
      });
      if (!upstream.ok) {
        res.status(upstream.status).send('Upstream error');
        return;
      }
      const contentType = upstream.headers.get('content-type') || '';
      if (!contentType.toLowerCase().startsWith('image/')) {
        res.status(415).send('Unsupported upstream media type');
        return;
      }
      const contentLengthHeader = Number(upstream.headers.get('content-length') || 0);
      if (Number.isFinite(contentLengthHeader) && contentLengthHeader > 6 * 1024 * 1024) {
        res.status(413).send('Image too large');
        return;
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.byteLength > 6 * 1024 * 1024) {
        res.status(413).send('Image too large');
        return;
      }
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
      res.send(buf);
    } catch {
      res.status(502).send('Failed to load image');
    }
  });

  // Official Printful store photos, served from our origin so the dress-up game can
  // cut out their white background on a canvas (virtual merch pieces).
  app.get('/api/printful-image', async (req, res) => {
    try {
      const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
      const parsed = new URL(rawUrl);
      const allowed =
        parsed.protocol === 'https:' &&
        parsed.hostname === 'cdn.printful.me' &&
        parsed.pathname.startsWith('/t/quick-stores/');
      if (!allowed) {
        res.status(400).send('Invalid image host');
        return;
      }
      const upstream = await fetch(parsed.toString(), { signal: AbortSignal.timeout(8000) });
      if (!upstream.ok) {
        res.status(upstream.status).send('Upstream error');
        return;
      }
      const contentType = upstream.headers.get('content-type') || '';
      if (!contentType.toLowerCase().startsWith('image/')) {
        res.status(415).send('Unsupported upstream media type');
        return;
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.byteLength > 6 * 1024 * 1024) {
        res.status(413).send('Image too large');
        return;
      }
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
      res.send(buf);
    } catch {
      res.status(502).send('Failed to load image');
    }
  });

  // Bounded in-memory cache for resized shop product images (avoids repeat upstream Shopify fetches on mobile).
  const shopImageCache = new Map<string, { buf: Buffer; contentType: string; expiresAt: number }>();
  const SHOP_IMAGE_CACHE_MAX = 48;
  const SHOP_IMAGE_CACHE_MAX_BYTES = 512 * 1024;
  const SHOP_IMAGE_CACHE_TTL_MS = 30 * 60 * 1000;

  // Same-origin product image proxy keyed strictly by validated live Shopify handles:
  // serves the product's live Shopify CDN mockup photos (?index=N or ?side=back)
  // when Shopify is connected, falling back to the backup mockup URL for index 0.
  app.get('/api/shop/image/:itemId', async (req, res) => {
    try {
      const itemId = typeof req.params.itemId === 'string' ? req.params.itemId.trim().toLowerCase() : '';
      if (!SHOP_HANDLE_RE.test(itemId)) {
        res.status(404).send('Unknown product');
        return;
      }

      const rawSide = typeof req.query.side === 'string' ? req.query.side.trim().toLowerCase() : '';
      const rawIndex = typeof req.query.index === 'string' ? req.query.index.trim() : '';
      let requestedIndex = 0;
      if (rawIndex !== '') {
        if (!/^\d+$/.test(rawIndex)) {
          res.status(400).send('Invalid image index');
          return;
        }
        requestedIndex = Number.parseInt(rawIndex, 10);
      }

      const width = ['360', '720', '1024'].find((w) => w === req.query.w);
      const cacheKey = `${itemId}|${rawSide}|${requestedIndex}|${width ?? 'full'}`;
      const cachedImg = shopImageCache.get(cacheKey);
      if (cachedImg && cachedImg.expiresAt > Date.now()) {
        // Refresh LRU order
        shopImageCache.delete(cacheKey);
        shopImageCache.set(cacheKey, cachedImg);
        res.setHeader('Content-Type', cachedImg.contentType);
        res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
        res.send(cachedImg.buf);
        return;
      }
      if (cachedImg) shopImageCache.delete(cacheKey);

      let targetUrl: string | undefined;
      let knownProduct = Object.prototype.hasOwnProperty.call(SHOP_FALLBACK_IMAGES, itemId);
      const domain = getShopDomain();
      if (domain) {
        try {
          const catalog = await loadShopCatalog(domain, SHOP_CACHE_MS, req.ip);
          const product = catalog.products.find((p) => p.itemId === itemId);
          if (product) {
            knownProduct = true;
            if (rawSide === 'back') {
              targetUrl = product.backImageUrl;
            } else if (rawIndex !== '') {
              targetUrl = product.images[requestedIndex]?.url;
            } else {
              targetUrl = product.imageUrl ?? product.images[0]?.url;
            }
          }
        } catch {
          // Fall back cleanly if Shopify image lookup fails transiently
        }
      }
      if (!knownProduct) {
        res.status(404).send('Unknown product');
        return;
      }
      if (!targetUrl && rawSide !== 'back' && requestedIndex === 0) {
        targetUrl = SHOP_FALLBACK_IMAGES[itemId];
      }
      if (!isAllowedShopImageUrl(targetUrl)) {
        res.status(404).send('Image unavailable');
        return;
      }
      // ?w=360, ?w=720, or ?w=1024 asks Shopify for a right-sized copy instead of the full mockup
      let fetchUrl = targetUrl;
      if (width && new URL(targetUrl).hostname === 'cdn.shopify.com') {
        const sized = new URL(targetUrl);
        sized.searchParams.set('width', width);
        fetchUrl = sized.toString();
      }
      const upstream = await fetch(fetchUrl, { signal: AbortSignal.timeout(8000) });
      if (!upstream.ok) {
        res.status(upstream.status).send('Upstream error');
        return;
      }
      const contentType = upstream.headers.get('content-type') || '';
      if (!contentType.toLowerCase().startsWith('image/')) {
        res.status(415).send('Unsupported upstream media type');
        return;
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.byteLength > 6 * 1024 * 1024) {
        res.status(413).send('Image too large');
        return;
      }
      if (buf.byteLength <= SHOP_IMAGE_CACHE_MAX_BYTES) {
        shopImageCache.set(cacheKey, {
          buf,
          contentType,
          expiresAt: Date.now() + SHOP_IMAGE_CACHE_TTL_MS,
        });
        while (shopImageCache.size > SHOP_IMAGE_CACHE_MAX) {
          const oldestKey = shopImageCache.keys().next().value;
          if (oldestKey === undefined) break;
          shopImageCache.delete(oldestKey);
        }
      }
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
      res.send(buf);
    } catch {
      res.status(502).send('Failed to load image');
    }
  });

  app.get('/api/shop/products', async (req, res) => {
    const domain = getShopDomain();
    if (!domain) {
      res.setHeader('Cache-Control', 'no-store');
      res.json({ storeUrl: null, products: [] });
      return;
    }
    try {
      const wantsRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
      const maxAgeMs = wantsRefresh ? SHOP_REFRESH_COOLDOWN_MS : SHOP_CACHE_MS;
      const catalog = await loadShopCatalog(domain, maxAgeMs, req.ip);
      res.setHeader('Cache-Control', wantsRefresh ? 'no-store' : 'public, max-age=60');
      res.json({
        storeUrl: catalog.storeUrl,
        products: catalog.products.filter((product) => !product.course),
        courses: catalog.products.filter((product) => product.course),
      });
    } catch (error) {
      console.warn('[shop] products:', error instanceof Error ? error.message : error);
      res.setHeader('Cache-Control', 'no-store');
      res.status(502).json({ storeUrl: null, products: [] });
    }
  });

  app.post('/api/shop/checkout', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const domain = getShopDomain();
    if (!domain) {
      res.status(503).json({ error: "Checkout isn't open yet." });
      return;
    }
    if (!checkShopRateLimit(req.ip || 'unknown')) {
      res.status(429).json({ error: 'Too many tries. Please wait a few minutes.' });
      return;
    }
    try {
      const result = await createShopCheckout(domain, req.body?.lines, req.ip);
      if (result.ok === false) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ checkoutUrl: result.checkoutUrl });
    } catch (error) {
      console.warn('[shop] checkout:', error instanceof Error ? error.message : error);
      res.status(502).json({ error: "Checkout couldn't start. Please try again." });
    }
  });

  app.post('/api/fan-chat', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';

    if (!checkChatRateLimit(clientIp)) {
      res.status(429).json({
        error: 'Too many chat messages in a short time. Please wait a minute and try again.',
      });
      return;
    }

    const ai = getServerGenAI();
    if (!ai) {
      res.status(503).json({
        error:
          'Chat is not configured yet. Please add a valid GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
    if (rawMessage.length < 1 || rawMessage.length > 800) {
      res.status(400).json({ error: 'Please enter a message between 1 and 800 characters.' });
      return;
    }

    const mode: 'all' | 'fan' | 'booking' =
      body.mode === 'booking' ? 'booking' : body.mode === 'fan' ? 'fan' : 'all';
    const rawPrevId =
      typeof body.previousInteractionId === 'string' ? body.previousInteractionId.trim() : '';
    const previousInteractionId =
      rawPrevId && /^[a-zA-Z0-9_.:/-]{4,180}$/.test(rawPrevId) ? rawPrevId : undefined;
    const currentTrackTitle =
      typeof body.currentTrackTitle === 'string'
        ? body.currentTrackTitle.replace(/[\r\n]+/g, ' ').trim().slice(0, 120)
        : undefined;
    const totalTracksRaw = Number(body.totalTracks);
    const totalTracks =
      Number.isFinite(totalTracksRaw) && totalTracksRaw > 0
        ? Math.min(2000, Math.round(totalTracksRaw))
        : undefined;

    const systemInstruction = buildFanBookingSystemInstruction({
      mode,
      currentTrackTitle,
      totalTracks,
    });

    const sessionId =
      previousInteractionId ||
      `chat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const historyTurns = getOrPruneChatHistory(previousInteractionId);
    const contents = [
      ...historyTurns.map((turn) => ({
        role: turn.role,
        parts: [{ text: turn.text }],
      })),
      {
        role: 'user',
        parts: [{ text: rawMessage }],
      },
    ];

    try {
      let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
      const timeoutPromise = new Promise<never>((_resolve, reject) => {
        timeoutHandle = setTimeout(() => {
          reject(new Error('Request timed out'));
        }, 18000);
      });
      const response = await Promise.race([
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: FAN_CHAT_RESPONSE_SCHEMA,
            maxOutputTokens: 340,
          },
        }),
        timeoutPromise,
      ]).finally(() => {
        if (timeoutHandle) clearTimeout(timeoutHandle);
      });

      const rawText = (response.text || '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'The chat service returned an empty response. Please try again.' });
        return;
      }

      let parsed: Record<string, unknown> | null = null;
      try {
        parsed = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        const jsonMatch =
          rawText.match(/```json\s*([\s\S]*?)\s*```/) || rawText.match(/(\{[\s\S]*\})/);
        if (jsonMatch?.[1]) {
          try {
            parsed = JSON.parse(jsonMatch[1]) as Record<string, unknown>;
          } catch {
            parsed = null;
          }
        }
      }

      const replyText =
        parsed && typeof parsed.reply === 'string' && parsed.reply.trim()
          ? parsed.reply.trim()
          : rawText;
      const intent: 'fan' | 'booking' =
        parsed?.intent === 'booking' ? 'booking' : mode === 'booking' ? 'booking' : 'fan';
      const bookingDraft = sanitizeBookingDraft(parsed?.bookingDraft);
      const suggestedAction = sanitizeSuggestedAction(parsed?.suggestedAction);
      const followUps = Array.isArray(parsed?.followUps)
        ? parsed.followUps
            .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
            .map((item) => item.trim().slice(0, 60))
            .slice(0, 3)
        : [];

      appendChatHistory(sessionId, rawMessage, replyText);

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        interactionId: sessionId,
        reply: replyText,
        intent,
        bookingDraft,
        suggestedAction,
        followUps,
        activityTrace: [],
      });
    } catch (error) {
      const classified = classifyGeminiApiError(error);
      res.status(classified.status).json({ error: classified.message });
    }
  });

  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ ok: true });
  });

  app.use('/api', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(404).json({ error: 'API endpoint not found' });
  });

  const server = http.createServer(app);
  const isDevMode = process.env.NODE_ENV !== 'production';

  const mountProductionStatic = (router: express.Router) => {
    const distDir = path.resolve(__dirname, 'dist');
    const MIME_TYPES: Record<string, string> = {
      '.js': 'application/javascript; charset=utf-8',
      '.mjs': 'application/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.html': 'text/html; charset=utf-8',
      '.svg': 'image/svg+xml; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.webmanifest': 'application/manifest+json; charset=utf-8',
      '.glb': 'model/gltf-binary',
    };
    const compressedAssetCache = new Map<string, { buf: Buffer; mtimeMs: number }>();
    const MAX_COMPRESSED_CACHE_ENTRIES = 96;

    // Backward-compatible fallback: serve .webp when legacy Firestore/cached URLs request converted .jpeg assets
    router.use('/assets/aistudio', (req, _res, next) => {
      if ((req.method === 'GET' || req.method === 'HEAD') && /\.jpeg$/i.test(req.path)) {
        const webpRel = req.path.replace(/\.jpeg$/i, '.webp');
        const webpCandidate = path.resolve(distDir, 'assets', 'aistudio', `.${webpRel}`);
        const aistudioRoot = path.resolve(distDir, 'assets', 'aistudio');
        if (webpCandidate.startsWith(aistudioRoot + path.sep) && fs.existsSync(webpCandidate)) {
          req.url = req.url.replace(/\.jpeg(?=\?|$)/i, '.webp');
        }
      }
      next();
    });

    // Fast Brotli/Gzip middleware for production text/JS/CSS/HTML payloads (cuts mobile transfer by ~75%)
    router.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      const cleanPath = req.path === '/' ? '/index.html' : req.path;
      const ext = path.extname(cleanPath).toLowerCase();
      const contentType = MIME_TYPES[ext];
      if (!contentType) {
        next();
        return;
      }
      const acceptEncoding = String(req.headers['accept-encoding'] || '');
      const encoding = /\bbr\b/i.test(acceptEncoding)
        ? 'br'
        : /\bgzip\b/i.test(acceptEncoding)
        ? 'gzip'
        : null;
      if (!encoding) {
        next();
        return;
      }

      const resolved = path.resolve(distDir, `.${cleanPath}`);
      if (!resolved.startsWith(distDir + path.sep) && resolved !== path.join(distDir, 'index.html')) {
        next();
        return;
      }

      fs.stat(resolved, (statErr, stats) => {
        if (statErr || !stats.isFile() || stats.size < 1024) {
          next();
          return;
        }
        const cacheKey = `${encoding}:${resolved}`;
        const etag = `W/"${stats.size.toString(16)}-${Math.floor(stats.mtimeMs).toString(16)}-${encoding}"`;
        const cached = compressedAssetCache.get(cacheKey);
        const setStaticHeaders = () => {
          res.setHeader('Content-Type', contentType);
          res.setHeader('Content-Encoding', encoding);
          res.setHeader('Vary', 'Accept-Encoding');
          res.setHeader('ETag', etag);
          res.setHeader('X-Content-Type-Options', 'nosniff');
          if (ext === '.html') {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (resolved.includes(`${path.sep}assets${path.sep}aistudio${path.sep}`) ||
            resolved.includes(`${path.sep}assets${path.sep}dressup-hd${path.sep}`) ||
            resolved.includes(`${path.sep}assets${path.sep}dressup-3d${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
          } else if (resolved.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        };

        const ifNoneMatch = req.headers['if-none-match'];
        if (typeof ifNoneMatch === 'string' && ifNoneMatch.includes(etag)) {
          setStaticHeaders();
          res.status(304).end();
          return;
        }

        const sendCompressed = (buf: Buffer) => {
          setStaticHeaders();
          res.setHeader('Content-Length', String(buf.length));
          res.status(200);
          if (req.method === 'HEAD') {
            res.end();
          } else {
            res.end(buf);
          }
        };

        if (cached && cached.mtimeMs === stats.mtimeMs) {
          sendCompressed(cached.buf);
          return;
        }

        fs.readFile(resolved, (readErr, raw) => {
          if (readErr) {
            next();
            return;
          }
          const done = (compErr: Error | null, compressed: Buffer) => {
            if (compErr || !compressed) {
              next();
              return;
            }
            if (compressedAssetCache.size >= MAX_COMPRESSED_CACHE_ENTRIES) {
              const oldestKey = compressedAssetCache.keys().next().value;
              if (oldestKey) compressedAssetCache.delete(oldestKey);
            }
            compressedAssetCache.set(cacheKey, { buf: compressed, mtimeMs: stats.mtimeMs });
            sendCompressed(compressed);
          };

          if (encoding === 'br') {
            zlib.brotliCompress(
              raw,
              { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 8 } },
              done
            );
          } else {
            zlib.gzip(raw, { level: 9 }, done);
          }
        });
      });
    });

    router.use(
      express.static(distDir, {
        index: 'index.html',
        etag: true,
        lastModified: true,
        setHeaders(res, filePath) {
          res.setHeader('X-Content-Type-Options', 'nosniff');
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (filePath.includes(`${path.sep}assets${path.sep}aistudio${path.sep}`) ||
            filePath.includes(`${path.sep}assets${path.sep}dressup-hd${path.sep}`) ||
            filePath.includes(`${path.sep}assets${path.sep}dressup-3d${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    router.get('*', (req, res) => {
      if (
        req.path.startsWith('/assets/') ||
        /\.(?:js|mjs|css|map|wasm|png|jpe?g|webp|svg|ico|woff2?)$/i.test(req.path)
      ) {
        res.status(404).end();
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.status(200).sendFile(path.join(distDir, 'index.html'));
    });
  };

  if (isDevMode) {
    app.use('/assets/aistudio', (req, _res, next) => {
      if ((req.method === 'GET' || req.method === 'HEAD') && /\.jpeg$/i.test(req.path)) {
        const webpRel = req.path.replace(/\.jpeg$/i, '.webp');
        const aistudioRoot = path.resolve(__dirname, 'public', 'assets', 'aistudio');
        const webpCandidate = path.resolve(aistudioRoot, `.${webpRel}`);
        if (webpCandidate.startsWith(aistudioRoot + path.sep) && fs.existsSync(webpCandidate)) {
          req.url = req.url.replace(/\.jpeg(?=\?|$)/i, '.webp');
        }
      }
      next();
    });
    app.use(
      '/assets/aistudio',
      express.static(path.resolve(__dirname, 'public', 'assets', 'aistudio'), {
        etag: true,
        lastModified: true,
        maxAge: '1d',
        setHeaders(res) {
          res.setHeader(
            'Cache-Control',
            'public, max-age=86400, stale-while-revalidate=604800'
          );
        },
      })
    );
    app.use(
      '/assets/dressup-3d',
      express.static(path.resolve(__dirname, 'public', 'assets', 'dressup-3d'), {
        etag: true,
        lastModified: true,
        maxAge: '1d',
        setHeaders(res) {
          res.setHeader(
            'Cache-Control',
            'public, max-age=86400, stale-while-revalidate=604800'
          );
        },
      })
    );
    app.use(
      '/assets/dressup-hd',
      express.static(path.resolve(__dirname, 'public', 'assets', 'dressup-hd'), {
        etag: true,
        lastModified: true,
        maxAge: '1d',
        setHeaders(res) {
          res.setHeader(
            'Cache-Control',
            'public, max-age=86400, stale-while-revalidate=604800'
          );
        },
      })
    );
    app.use(
      '/assets/villa',
      express.static(path.resolve(__dirname, 'public', 'assets', 'villa'), {
        etag: true,
        lastModified: true,
        maxAge: '1d',
        setHeaders(res) {
          res.setHeader(
            'Cache-Control',
            'public, max-age=86400, stale-while-revalidate=604800'
          );
        },
      })
    );

    // Initialize Vite dev middleware asynchronously so port 3000 binds immediately without cold-start timeouts
    const frontendHandlerPromise: Promise<express.RequestHandler> = (async () => {
      try {
        const { createServer: createViteServer } = await import('vite');
        const vite = await createViteServer({
          server: {
            middlewareMode: true,
            ws: false,
            hmr: false,
          },
          appType: 'spa',
        });
        const devRouter = express.Router();
        const srcRoot = path.resolve(__dirname, 'src');
        const publicRoot = path.resolve(__dirname, 'public');
        const devServerBootMs = Date.now();
        const fileMtimeCache = new Map<string, number>();
        let lastGraphSyncAt = 0;
        let activeGraphSync: Promise<boolean> | null = null;

        const invalidateIfFileChanged = async (absPath: string): Promise<boolean> => {
          try {
            const stats = await fs.promises.stat(absPath);
            if (!stats.isFile()) return false;
            const prev = fileMtimeCache.get(absPath);
            fileMtimeCache.set(absPath, stats.mtimeMs);
            const mods = vite.moduleGraph.getModulesByFile(absPath);
            // Invalidate if mtime changed since last check OR if the module is already in Vite's
            // graph and was modified after server boot before its baseline mtime was recorded.
            const changedSincePrev = prev !== undefined && prev !== stats.mtimeMs;
            const changedBeforeFirstTrack =
              prev === undefined && !!mods && mods.size > 0 && stats.mtimeMs >= devServerBootMs;
            if (changedSincePrev || changedBeforeFirstTrack) {
              if (mods) {
                const seen = new Set<any>();
                const now = Date.now();
                for (const mod of mods) {
                  vite.moduleGraph.invalidateModule(mod, seen, now, true);
                }
              }
              return true;
            }
          } catch {
            // File may have been deleted or renamed; clear cached entry and any stale graph nodes
            if (fileMtimeCache.delete(absPath)) {
              const mods = vite.moduleGraph.getModulesByFile(absPath);
              if (mods) {
                const seen = new Set<any>();
                const now = Date.now();
                for (const mod of mods) {
                  vite.moduleGraph.invalidateModule(mod, seen, now, true);
                }
              }
              return true;
            }
          }
          return false;
        };

        const syncLoadedGraphFiles = async (force = false): Promise<boolean> => {
          const now = Date.now();
          if (!force && now - lastGraphSyncAt < 150) return false;
          if (activeGraphSync) return activeGraphSync;
          lastGraphSyncAt = now;
          activeGraphSync = (async () => {
            const candidates = new Set<string>(fileMtimeCache.keys());
            for (const filePath of vite.moduleGraph.fileToModulesMap.keys()) {
              if (filePath.startsWith(srcRoot + path.sep)) {
                candidates.add(filePath);
              }
            }
            if (candidates.size === 0) return false;
            const results = await Promise.all(
              Array.from(candidates).map((filePath) => invalidateIfFileChanged(filePath))
            );
            return results.some(Boolean);
          })().finally(() => {
            activeGraphSync = null;
          });
          return activeGraphSync;
        };

        // When DISABLE_HMR=true disables Vite's file watcher (watch: null), check file mtimes across
        // the loaded module graph on demand and disable browser module caching on /src/* so Safari
        // never serves stale transforms or caches a transient module script failure.
        devRouter.use(async (req, res, next) => {
          const reqPath = req.path || '';
          // Return clean 404 instead of HTML SPA fallback for stale production hashed JS/CSS chunks
          if (/^\/assets\/.+-[A-Za-z0-9_-]{6,}\.(?:js|mjs|css)$/i.test(reqPath)) {
            const pubCandidate = path.resolve(publicRoot, `.${reqPath}`);
            if (!pubCandidate.startsWith(publicRoot + path.sep) || !fs.existsSync(pubCandidate)) {
              res.status(404).end();
              return;
            }
          }

          const lockNoStore = () => {
            delete req.headers['if-none-match'];
            delete req.headers['if-modified-since'];
            res.setHeader('Cache-Control', 'no-store');
            const origSetHeader = res.setHeader.bind(res);
            res.setHeader = ((name: string, value: number | string | readonly string[]) => {
              if (name.toLowerCase() === 'cache-control') {
                return origSetHeader(name, 'no-store');
              }
              return origSetHeader(name, value);
            }) as typeof res.setHeader;
          };

          if (reqPath === '/' || reqPath === '/index.html') {
            await syncLoadedGraphFiles(true);
            lockNoStore();
            next();
            return;
          }

          if (reqPath.startsWith('/src/')) {
            const absPath = path.resolve(__dirname, `.${reqPath}`);
            await syncLoadedGraphFiles(false);
            if (absPath.startsWith(srcRoot + path.sep)) {
              await invalidateIfFileChanged(absPath);
            }
            // Bypass conditional 304 and disable browser disk caching on dev /src/* modules
            // so Safari/WebKit never reuses stale transforms or stale ?v= dep specifiers.
            lockNoStore();
          }

          next();
        });

        let patchedViteClientCode: string | null = null;
        devRouter.get('/@vite/client', async (_req, res, next) => {
          try {
            if (!patchedViteClientCode) {
              const transformed = await vite.transformRequest('/@vite/client');
              if (transformed?.code) {
                patchedViteClientCode = transformed.code.replace(
                  'transport.connect(createHMRHandler(handleMessage));',
                  'void transport;'
                );
              }
            }
            if (patchedViteClientCode) {
              res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
              res.setHeader('Cache-Control', 'no-cache');
              res.status(200).send(patchedViteClientCode);
              return;
            }
            next();
          } catch (err) {
            next(err);
          }
        });
        devRouter.use(vite.middlewares as unknown as express.RequestHandler);
        return devRouter as unknown as express.RequestHandler;
      } catch (err) {
        console.error('Vite dev middleware failed to initialize, falling back to dist:', err);
        const fallbackRouter = express.Router();
        mountProductionStatic(fallbackRouter);
        return fallbackRouter;
      }
    })();

    let resolvedFrontendHandler: express.RequestHandler | null = null;
    void frontendHandlerPromise.then((handler) => {
      resolvedFrontendHandler = handler;
    });

    app.use((req, res, next) => {
      if (resolvedFrontendHandler) {
        resolvedFrontendHandler(req, res, next);
        return;
      }
      // Respond immediately to readiness probes while Vite finishes cold-start pre-bundling
      if (req.method === 'HEAD' && (req.path === '/' || req.path === '/index.html')) {
        res.status(200).end();
        return;
      }
      if (req.method === 'GET' && (req.path === '/' || req.path === '/index.html')) {
        let settled = false;
        const timer = setTimeout(() => {
          if (settled || res.headersSent) return;
          settled = true;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.status(200).send(
            '<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="refresh" content="1"><title>Loading…</title></head><body style="background:#0F0C0A;color:#FAF7F0;font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0"><p style="font-size:14px;opacity:.75">Starting studio…</p></body></html>'
          );
        }, 1500);
        frontendHandlerPromise
          .then((handler) => {
            clearTimeout(timer);
            if (settled || res.headersSent) return;
            settled = true;
            handler(req, res, next);
          })
          .catch((err) => {
            clearTimeout(timer);
            if (settled || res.headersSent) return;
            settled = true;
            next(err);
          });
        return;
      }
      frontendHandlerPromise
        .then((handler) => handler(req, res, next))
        .catch(next);
    });
  } else {
    const prodRouter = express.Router();
    mountProductionStatic(prodRouter);
    app.use(prodRouter);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
    // Silently pre-warm social & media feeds after startup so Live Calendar & Visuals respond quickly
    setTimeout(() => {
      refreshSocialStatsInBackground().catch(() => {});
      refreshMediaFeedInBackground().catch(() => {});
    }, 12000);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
