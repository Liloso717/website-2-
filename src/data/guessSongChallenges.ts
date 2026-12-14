import { SOUNDCLOUD_ALL_109_TRACKS } from './soundcloudPlaylist';
import type { GuessSongChallenge } from '../types';

function findTrackById(id: string) {
  return SOUNDCLOUD_ALL_109_TRACKS.find((t) => t.id === id) || SOUNDCLOUD_ALL_109_TRACKS[0];
}

export const GUESS_SONG_CHALLENGES: GuessSongChallenge[] = (() => {
  const specs = [
    {
      id: 'gs_1',
      trackId: 'track-110-agentmdg007-timezones',
      clue: '30s Apple Music preview from "Shiddd Minus Well - EP".',
      options: ['Timezones', 'Nodebate', 'Tuneless', 'Big Stacks'],
      correctTitle: 'Timezones',
      xpValue: 65,
    },
    {
      id: 'gs_2',
      trackId: 'track-113-agentmdg007-fatmac',
      clue: 'High-energy 30s preview off "Shiddd Minus Well - EP" (6,400+ plays).',
      options: ['Bases Loaded', 'Fatmac', 'Blu Cheese', 'Betting'],
      correctTitle: 'Fatmac',
      xpValue: 65,
    },
    {
      id: 'gs_3',
      trackId: 'track-118-agentmdg007-takintrips',
      clue: 'Most streamed Apple Music single on the site (7,850+ plays).',
      options: ['Takin Trips', 'All Ye', 'What You Need', 'Tune-In'],
      correctTitle: 'Takin Trips',
      xpValue: 70,
    },
  ];
  return specs.map((s) => {
    const t = findTrackById(s.trackId);
    return {
      id: s.id,
      trackId: t.id,
      trackIndex: Math.max(0, t.index - 1),
      clue: s.clue,
      genre: t.genre,
      artist: t.artist,
      audioPreviewUrl: t.audioPreviewUrl,
      correctTitle: s.correctTitle,
      options: s.options,
      xpValue: s.xpValue,
    };
  });
})();
