/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface BioSocialMetrics {
  youtubeSubs: string | null;
  youtubeViews: string | null;
  twitchFollowers: string | null;
  twitchLive: boolean;
  twitterFollowers: string | null;
  tiktokFollowers: string;
  instagramFollowers: string;
}

/** Shown until the live numbers arrive. TikTok and Instagram don't share theirs, so update those here. */
export const DEFAULT_SOCIAL_METRICS: BioSocialMetrics = {
  youtubeSubs: null,
  youtubeViews: null,
  twitchFollowers: null,
  twitchLive: false,
  twitterFollowers: '16.2K',
  tiktokFollowers: '4.5K',
  instagramFollowers: '1,009',
};

/** The live follower and view counts, or null if they can't be reached. */
export async function fetchSocialMetrics(): Promise<BioSocialMetrics | null> {
  try {
    const res = await fetch('/api/social-stats');
    if (!res.ok) return null;
    const data = await res.json();
    return {
      youtubeSubs: data?.youtube?.subscribers || null,
      youtubeViews: data?.youtube?.views || null,
      twitchFollowers: data?.twitch?.followers || null,
      twitchLive: Boolean(data?.twitch?.isLive),
      twitterFollowers: data?.twitter?.followers || DEFAULT_SOCIAL_METRICS.twitterFollowers,
      tiktokFollowers: data?.tiktok?.followers || DEFAULT_SOCIAL_METRICS.tiktokFollowers,
      instagramFollowers: data?.instagram?.followers || DEFAULT_SOCIAL_METRICS.instagramFollowers,
    };
  } catch {
    return null;
  }
}

/** "1,020,359" as "1.02M" and "16.20K" as "16.2K", short enough to read across a room. */
export function shortCount(value: string): string {
  const match = /^([\d.,]+)\s*([KMB]?)$/i.exec(value.trim());
  if (!match) return value;
  const scale = { '': 1, K: 1e3, M: 1e6, B: 1e9 }[match[2].toUpperCase()] ?? 1;
  const n = Number(match[1].replace(/,/g, '')) * scale;
  if (!Number.isFinite(n)) return value;
  if (n < 10_000 && !match[2]) return n.toLocaleString('en-US');
  const [size, unit] = n >= 1e9 ? [1e9, 'B'] : n >= 1e6 ? [1e6, 'M'] : [1e3, 'K'];
  return `${Math.floor((n / size) * 100 + 1e-6) / 100}${unit}`; // rounds down, never up
}
