/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { SoundCloudTrackItem } from "./soundcloudPlaylist";
import appleMusicAlbums from "./apple-music-albums.json";
import appleMusicCatalog from "./apple-music-catalog.json";

// Full Apple Music catalog for agentmdg007 (Artist ID 1436720043) — lazy-loaded on demand
export const APPLE_MUSIC_ALBUMS: string[] = appleMusicAlbums;

export const FULL_APPLE_MUSIC_CATALOG = appleMusicCatalog as unknown as Omit<SoundCloudTrackItem, "index">[];
