import compactTracks from './soundcloud-tracks.json';

export interface SoundCloudTrackItem {
  index: number;
  scId: number;
  id: string;
  title: string;
  artist: string;
  artistHandle: string;
  streamUrl: string;
  permalink: string;
  artwork: string;
  durationMs: number;
  durationFormatted: string;
  genre: string;
  plays: number;
  likes: number;
  appleMusicUrl?: string;
  album?: string;
  releaseDate?: string;
  audioPreviewUrl?: string;
  source?: 'soundcloud' | 'apple_music';
}

export const AGENTMDG007_APPLE_MUSIC_URL = 'https://music.apple.com/us/artist/agentmdg007/1436720043';

// Stored compactly (artist/genre dictionaries + tuples, streamUrl ===
// permalink) so the repo and lazy chunk stay light; decoded losslessly.
type CompactTracks = {
  a: Array<[artist: string, artistHandle: string]>;
  g: string[];
  t: Array<
    [
      index: number,
      scId: number,
      id: string,
      title: string,
      artistIndex: number,
      source: 0 | 1,
      permalink: string,
      artwork: string,
      durationMs: number,
      durationFormatted: string,
      genreIndex: number,
      plays: number,
      likes: number,
      audioPreviewUrl?: string,
      album?: string,
    ]
  >;
};

const compact = compactTracks as unknown as CompactTracks;

export const SOUNDCLOUD_ALL_109_TRACKS: SoundCloudTrackItem[] = compact.t.map(
  ([index, scId, id, title, artistIndex, source, permalink, artwork, durationMs, durationFormatted, genreIndex, plays, likes, audioPreviewUrl, album]) => {
    const [artist, artistHandle] = compact.a[artistIndex];
    const track: SoundCloudTrackItem = {
      index,
      scId,
      id,
      title,
      artist,
      artistHandle,
      source: source === 0 ? 'soundcloud' : 'apple_music',
      streamUrl: permalink,
      permalink,
      artwork,
      durationMs,
      durationFormatted,
      genre: compact.g[genreIndex],
      plays,
      likes,
    };
    if (source === 1) {
      track.appleMusicUrl = permalink;
      track.audioPreviewUrl = audioPreviewUrl;
      track.album = album;
    }
    return track;
  },
);

