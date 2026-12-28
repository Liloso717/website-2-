/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { BiggsPost } from '../room3d/socialScreens';

/** Without the hashtags and links, which nobody reads on a screen across a room */
const words = (raw: unknown) =>
  (typeof raw === 'string' ? raw : '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/#[\p{L}\p{N}_]+/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

const json = async (url: string) => {
  try {
    const res = await fetch(url);
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
};

/** His latest posts from X, Instagram and YouTube, taking turns, and the names of his newest videos. */
export async function fetchBiggsPosts(): Promise<{ posts: BiggsPost[]; videos: string[] }> {
  const [x, media] = await Promise.all([json('/api/twitter-feed'), json('/api/media-feed')]);
  const tweets: BiggsPost[] = (Array.isArray(x?.tweets) ? x.tweets : []).map((t: any) => ({ who: '@biggs717o', where: 'X', text: words(t?.text) }));
  const photos: BiggsPost[] = (Array.isArray(media?.instagram?.photos) ? media.instagram.photos : []).map((p: any) => ({ who: '@biggs717og', where: 'Instagram', text: words(p?.caption) }));
  const uploads: any[] = Array.isArray(media?.youtube?.videos) ? media.youtube.videos : [];
  const videos: BiggsPost[] = uploads.map((v) => ({
    who: '@thewclubbiggs',
    where: typeof v?.views === 'number' ? `YouTube, ${v.views.toLocaleString('en-US')} views` : 'YouTube',
    text: words(v?.title),
  }));
  const posts: BiggsPost[] = [];
  const feeds = [tweets, photos, videos].map((feed) => feed.filter((post) => post.text));
  for (let i = 0; posts.length < 8 && feeds.some((feed) => i < feed.length); i++) {
    feeds.forEach((feed) => feed[i] && posts.push(feed[i]));
  }
  return { posts, videos: videos.map((v) => v.text).filter(Boolean).slice(0, 6) };
}
