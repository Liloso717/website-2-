/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** A video hanging on a wall in the villa (either a local IRL museum clip or a YouTube video) */
export interface WallVideo {
  id: string;
  title: string;
  note: string;
  coverUrl: string;
  /** Direct local video file URL (played via HTML5 <video> instead of YouTube iframe) */
  videoUrl?: string;
}

/** Real-life human Biggs IRL clips featured front-and-center on the 2F Museum Video Wall */
export const IRL_MUSEUM_VIDEOS: WallVideo[] = [
  {
    id: 'irl-video-batman-tower',
    title: 'Downtown Nashville Tower',
    note: 'Biggs IRL Video',
    coverUrl: '/assets/villa/irl-video-batman-tower.webp',
    videoUrl: '/assets/aistudio/16f09a75c0494db8a5f368d4fa37f1f2_285167fc.mov',
  },
  {
    id: 'irl-video-skyline-twilight',
    title: 'Skyline Window Twilight',
    note: 'Biggs IRL Video',
    coverUrl: '/assets/villa/irl-video-skyline-twilight.webp',
    videoUrl: '/assets/aistudio/bb1598610347490cac4df3cfeed77049_4d138849.mov',
  },
];

/** YouTube titles are packed with search words. This is what a museum card would call it. */
function cardTitle(title: string): string {
  const topics: [RegExp, string][] = [
    [/song|premiere|music video/i, 'Song premiere'],
    [/\blive\b|restream|stream/i, 'Live'],
    [/fit\s?check/i, 'Fitcheck'],
    [/smoothie|drink|mukbang|healthy/i, 'Healthy mix'],
    [/fitness|gym|workout|physique/i, 'Fitness'],
    [/vlog/i, 'Vlog'],
  ];
  const topic = topics.find(([pattern]) => pattern.test(title))?.[1];
  return topic ?? title.trim().split(/\s+/).slice(0, 3).join(' ');
}

/** The museum's IRL videos first, followed by the newest YouTube videos on the channel. */
export async function fetchWallVideos(count: number): Promise<WallVideo[]> {
  const local = IRL_MUSEUM_VIDEOS.slice(0, count);
  const remaining = Math.max(0, count - local.length);
  if (remaining === 0) return local;
  try {
    const res = await fetch('/api/media-feed');
    if (!res.ok) return local;
    const videos = (await res.json())?.youtube?.videos;
    if (!Array.isArray(videos)) return local;
    const remote = videos
      .filter((v) => typeof v?.id === 'string')
      .slice(0, remaining)
      .map((v) => ({
        id: v.id,
        title: cardTitle(String(v.title ?? '')),
        note: typeof v.views === 'number' ? `${v.views.toLocaleString('en-US')} views` : 'On YouTube',
        // Through our own server, because a 3D screen can't show a picture from another site
        coverUrl: `/api/youtube-cover/${encodeURIComponent(v.id)}`,
      }));
    return [...local, ...remote];
  } catch {
    return local;
  }
}
