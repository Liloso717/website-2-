import type { ClubScoreProgress } from '../../services/community';
import { SOUNDCLOUD_ALL_109_TRACKS, type SoundCloudTrackItem } from '../../data/soundcloudPlaylist';
import type { ListenerProfile } from '../../types';
import { WrappedArchiveFolder, type WrappedExportPayload } from '../WrappedArchiveFolder';
import type { Dispatch, SetStateAction } from 'react';

export interface WrappedSectionProps {
  catalogTracks: SoundCloudTrackItem[] | undefined;
  clubScoreProgress: ClubScoreProgress;
  copiedKey: string | null;
  currentTrackTitle: string;
  effectiveListenSeconds: number;
  handleDownloadWrappedPng: (payload: WrappedExportPayload) => Promise<void>;
  onPlayTrackIndex: ((trackIdx: number) => void) | undefined;
  onShareWrapped: (text: string) => void;
  onTriggerHaptic: (pattern?: number | number[] | undefined) => void;
  playlistsMade: number;
  profile: ListenerProfile | null;
  savedTrackCount: number;
  savedTrackIds: string[];
  setWrappedPngPreview: Dispatch<SetStateAction<string | null>>;
  trackListenMap: Record<string, { seconds: number; title: string; artist: string; genre: string; }> | undefined;
  wrappedPngPreview: string | null;
  wrappedShareText: string;
  xpScore: number;
}

export function WrappedSection({
  catalogTracks,
  clubScoreProgress,
  copiedKey,
  currentTrackTitle,
  effectiveListenSeconds,
  handleDownloadWrappedPng,
  onPlayTrackIndex,
  onShareWrapped,
  onTriggerHaptic,
  playlistsMade,
  profile,
  savedTrackCount,
  savedTrackIds,
  setWrappedPngPreview,
  trackListenMap,
  wrappedPngPreview,
  wrappedShareText,
  xpScore,
}: WrappedSectionProps) {
  return (
    <WrappedArchiveFolder
      profile={profile}
      effectiveListenSeconds={effectiveListenSeconds}
      savedTrackCount={savedTrackCount}
      score={clubScoreProgress.score}
      points={xpScore}
      wins={profile?.winsCount || 0}
      playlistsMade={playlistsMade}
      currentTrackTitle={currentTrackTitle}
      catalogTracks={
        catalogTracks && catalogTracks.length > 0
          ? catalogTracks
          : SOUNDCLOUD_ALL_109_TRACKS
      }
      savedTrackIds={savedTrackIds}
      trackListenMap={trackListenMap}
      copiedKey={copiedKey}
      wrappedPngPreview={wrappedPngPreview}
      onDismissPreview={() => setWrappedPngPreview(null)}
      onShareWrapped={() => onShareWrapped(wrappedShareText)}
      onDownloadWrappedPng={handleDownloadWrappedPng}
      onPlayTrackIndex={onPlayTrackIndex}
      onTriggerHaptic={onTriggerHaptic}
    />
  );
}
