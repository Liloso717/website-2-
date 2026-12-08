import soundcloudTracks from './soundcloud-tracks.json';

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

export const SOUNDCLOUD_ALL_109_TRACKS = soundcloudTracks as unknown as SoundCloudTrackItem[];

