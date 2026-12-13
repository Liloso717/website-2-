/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { SoundCloudTrackItem } from './soundcloudPlaylist';
import { DEFAULT_FEATURED_TRACK } from './featuredTrackStub';

let cachedMergedPromise: Promise<{
  tracks: SoundCloudTrackItem[];
  appleAlbums: string[];
}> | null = null;

/**
 * Lazily loads both the SoundCloud track catalog (~63KB) and the full 200-track
 * agentmdg007 Apple Music catalog (~168KB) on demand so initial page load stays light.
 */
export function loadFullCatalogTracks(): Promise<{
  tracks: SoundCloudTrackItem[];
  appleAlbums: string[];
}> {
  if (cachedMergedPromise) return cachedMergedPromise;

  cachedMergedPromise = Promise.all([
    import('./soundcloudPlaylist'),
    import('./appleMusicFullCatalog').catch(() => ({
      FULL_APPLE_MUSIC_CATALOG: [] as SoundCloudTrackItem[],
      APPLE_MUSIC_ALBUMS: [] as string[],
    })),
  ])
    .then(([{ SOUNDCLOUD_ALL_109_TRACKS }, { FULL_APPLE_MUSIC_CATALOG, APPLE_MUSIC_ALBUMS }]) => {
      const soundcloudCore = SOUNDCLOUD_ALL_109_TRACKS.filter(
        (t) => t.source !== 'apple_music'
      );

      const seenTitles = new Set<string>();
      const appleMerged: SoundCloudTrackItem[] = [];

      // Keep the 12 featured Apple Music tracks first (preserving existing IDs for saved tracks/Top 10s),
      // then append the rest of the 200-song full Apple Music catalog deduplicated by normalized title + album.
      const featuredApple = SOUNDCLOUD_ALL_109_TRACKS.filter(
        (t) => t.source === 'apple_music'
      );
      for (const item of featuredApple) {
        seenTitles.add(`${item.title.toLowerCase().trim()}|${(item.album || '').toLowerCase().trim()}`);
        appleMerged.push(item);
      }

      for (const item of FULL_APPLE_MUSIC_CATALOG) {
        const key = `${item.title.toLowerCase().trim()}|${(item.album || '').toLowerCase().trim()}`;
        if (seenTitles.has(key)) continue;
        seenTitles.add(key);
        appleMerged.push({
          ...item,
          index: 0,
        });
      }

      const combined = [...soundcloudCore, ...appleMerged].map((track, idx) => ({
        ...track,
        index: idx + 1,
      }));

      return {
        tracks: combined,
        appleAlbums: APPLE_MUSIC_ALBUMS,
      };
    })
    .catch(() => {
      cachedMergedPromise = null;
      return {
        tracks: [DEFAULT_FEATURED_TRACK],
        appleAlbums: [],
      };
    });

  return cachedMergedPromise;
}
