/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SOUNDCLOUD_ALL_109_TRACKS, SoundCloudTrackItem } from './soundcloudPlaylist';

let cachedMergedPromise: Promise<{
  tracks: SoundCloudTrackItem[];
  appleAlbums: string[];
}> | null = null;

/**
 * Lazily loads the full 200-track agentmdg007 Apple Music catalog chunk and merges it
 * with the 108 SoundCloud tracks (deduplicated & re-indexed) without inflating initial load.
 */
export function loadFullCatalogTracks(): Promise<{
  tracks: SoundCloudTrackItem[];
  appleAlbums: string[];
}> {
  if (cachedMergedPromise) return cachedMergedPromise;

  cachedMergedPromise = import('./appleMusicFullCatalog')
    .then(({ FULL_APPLE_MUSIC_CATALOG, APPLE_MUSIC_ALBUMS }) => {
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
        tracks: SOUNDCLOUD_ALL_109_TRACKS,
        appleAlbums: [],
      };
    });

  return cachedMergedPromise;
}
