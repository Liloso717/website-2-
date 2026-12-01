import { Disc3, Volume1 } from 'lucide-react';
import type { SoundCloudTrackItem } from '../../data/soundcloudPlaylist';
import { formatIpodTime, formatIpodPlays } from './ipodFormat';
import type { Dispatch, SetStateAction, ReactNode, MouseEvent } from 'react';

export interface NowPlayingScreenProps {
  clampedPercent: number;
  currentMs: number;
  currentTrackIndex: number;
  currentTrackObj: SoundCloudTrackItem;
  durationMs: number;
  onOpenFullPlayer: () => void;
  onSeekBarClick: (e: MouseEvent<HTMLDivElement>) => void;
  playerVolume: number;
  remainingMs: number;
  renderPlatformBadge: (track: SoundCloudTrackItem, isHighlighted: boolean, showRankWhenPopular?: boolean) => ReactNode;
  setMobileOpen: Dispatch<SetStateAction<boolean>>;
  showVolumeHud: boolean;
  trackArtist: string;
  trackArtwork: string | undefined;
  trackTitle: string;
  tracks: SoundCloudTrackItem[];
}

export function NowPlayingScreen({
  clampedPercent,
  currentMs,
  currentTrackIndex,
  currentTrackObj,
  durationMs,
  onOpenFullPlayer,
  onSeekBarClick,
  playerVolume,
  remainingMs,
  renderPlatformBadge,
  setMobileOpen,
  showVolumeHud,
  trackArtist,
  trackArtwork,
  trackTitle,
  tracks,
}: NowPlayingScreenProps) {
  return (
    <div className="flex-1 flex flex-col justify-between px-2.5 pt-2.5 pb-2.5 min-h-0">
      <div className="flex items-center gap-2.5 min-h-0">
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            onOpenFullPlayer();
          }}
          title="Open Mixtapes Crate"
          className="relative w-[62px] h-[62px] rounded-[6px] overflow-hidden shrink-0 border border-black/20 shadow-md cursor-pointer bg-[#1E293B] p-0"
        >
          {trackArtwork ? (
            <img
              src={trackArtwork}
              alt={trackTitle}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#334155] to-[#0F172A]">
              <Disc3 className="w-5 h-5 text-[#F5D273]" />
            </span>
          )}
        </button>

        <div className="min-w-0 flex-1 text-left">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenFullPlayer();
            }}
            title="Open full Music catalog"
            className="text-left bg-transparent border-0 p-0 cursor-pointer group w-full"
          >
            <div className="text-[11.5px] font-bold text-[#0F172A] group-hover:text-[#1D6FE3] leading-[1.2] line-clamp-2 transition-colors">
              {trackTitle}
            </div>
          </button>
          <div className="text-[9.5px] font-medium text-[#475569] truncate mt-0.5">
            {trackArtist || 'Thewclubbiggs'}
          </div>
          <div className="flex items-center gap-1 mt-1 flex-wrap">
            {currentTrackObj && renderPlatformBadge(currentTrackObj, false, true)}
            {currentTrackObj && currentTrackObj.plays > 0 && (
              <span className="text-[8.5px] font-mono font-bold tabular-nums text-[#334155]">
                {formatIpodPlays(currentTrackObj.plays)} plays
              </span>
            )}
            <span className="text-[8.5px] font-mono tabular-nums text-[#64748B]">
              · {currentTrackIndex + 1}/{tracks.length}
            </span>
          </div>
        </div>
      </div>

      {showVolumeHud ? (
        <div className="animate-fadeIn">
          <div className="flex items-center gap-1.5">
            <Volume1 className="w-3 h-3 text-[#475569] shrink-0" />
            <div className="relative h-[8px] flex-1 rounded-[3px] bg-[#CBD5E1] overflow-hidden border border-[#94A3B8]/60">
              <div
                className="h-full transition-all duration-75"
                style={{
                  width: `${playerVolume}%`,
                  background:
                    'linear-gradient(180deg, #76B8FF 0%, #2678EB 52%, #1956BD 100%)',
                }}
              />
            </div>
            <span className="text-[9px] font-mono font-bold tabular-nums text-[#334155]">
              {Math.round(playerVolume)}%
            </span>
          </div>
        </div>
      ) : (
        <div>
          <div
            role="slider"
            aria-label="Scrub track playback position"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(clampedPercent)}
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onSeekBarClick(e);
            }}
            title="Click to seek · Spin Click Wheel for volume"
            className="py-1 -my-0.5 cursor-pointer w-full flex items-center"
          >
            <div className="relative h-[7px] w-full rounded-[3px] bg-[#CBD5E1] shadow-[inset_0_1px_2px_rgba(15,23,42,0.3)] overflow-hidden border border-[#94A3B8]/60">
              <div
                className="h-full transition-all duration-150"
                style={{
                  width: `${Math.max(2, clampedPercent)}%`,
                  background:
                    'linear-gradient(180deg, #76B8FF 0%, #2678EB 52%, #1956BD 100%)',
                }}
              />
            </div>
          </div>
          <div className="flex items-center justify-between text-[9px] font-mono font-semibold tabular-nums text-[#334155] mt-0.5">
            <span>{formatIpodTime(currentMs)}</span>
            <span>{durationMs > 0 ? `-${formatIpodTime(remainingMs)}` : '0:00'}</span>
          </div>
        </div>
      )}
    </div>
  );
}
