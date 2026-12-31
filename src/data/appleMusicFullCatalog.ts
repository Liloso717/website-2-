/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { SoundCloudTrackItem } from "./soundcloudPlaylist";
import appleMusicAlbums from "./apple-music-albums.json";
import compactCatalog from "./apple-music-catalog.json";

// Full Apple Music catalog for agentmdg007 (Artist ID 1436720043) — lazy-loaded
// on demand. Stored compactly (album/artwork/releaseDate dictionary + tuples,
// constant artist/genre/source, id derived from the permalink) so the repo and
// the lazy chunk stay light; decoded losslessly to the original track shape.
export const APPLE_MUSIC_ALBUMS: string[] = appleMusicAlbums;

type CompactAppleCatalog = {
  a: Array<[album: string, artwork: string, releaseDate: string]>;
  t: Array<
    [
      title: string,
      albumIndex: number,
      durationMs: number,
      durationFormatted: string,
      plays: number,
      likes: number,
      permalinkSuffix: string,
      audioPreviewUrl: string,
    ]
  >;
};

const compact = compactCatalog as unknown as CompactAppleCatalog;

export const FULL_APPLE_MUSIC_CATALOG: Omit<SoundCloudTrackItem, "index">[] =
  compact.t.map(
    ([title, albumIndex, durationMs, durationFormatted, plays, likes, suffix, audioPreviewUrl]) => {
      const [album, artwork, releaseDate] = compact.a[albumIndex];
      const permalink = `https://music.apple.com/us/album/${suffix}`;
      return {
        id: `am-${suffix.split("i=")[1].split("&")[0]}`,
        scId: 0,
        title,
        artist: "agentmdg007",
        artistHandle: "agentmdg007",
        genre: "Hip-Hop/Rap",
        durationMs,
        durationFormatted,
        plays,
        likes,
        artwork,
        permalink,
        streamUrl: permalink,
        audioPreviewUrl,
        appleMusicUrl: permalink,
        album,
        releaseDate,
        source: "apple_music" as const,
      };
    },
  );
