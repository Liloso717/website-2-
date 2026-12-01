import {
  ArrowUpDown,
  Heart,
  Play,
  Volume2,
} from 'lucide-react';
import type { SoundCloudTrackItem } from '../../data/soundcloudPlaylist';
import { type IpodPlatformFilter, type IpodSortMode, IPOD_SORT_LABELS } from './ipodConfig';
import { formatIpodPlays } from './ipodFormat';
import type { Dispatch, SetStateAction, RefObject, ReactNode } from 'react';

export interface SavedScreenProps {
  currentTrackIndex: number;
  cycleSongSortMode: () => void;
  renderPlatformBadge: (track: SoundCloudTrackItem, isHighlighted: boolean, showRankWhenPopular?: boolean) => ReactNode;
  renderPlatformFilterChips: (active: IpodPlatformFilter, onChange: (next: IpodPlatformFilter) => void) => ReactNode;
  savedPlatformFilter: IpodPlatformFilter;
  savedSongEntries: { track: SoundCloudTrackItem; originalIndex: number; }[];
  savedTrackIds: string[];
  setSavedPlatformFilter: Dispatch<SetStateAction<IpodPlatformFilter>>;
  songCursor: number;
  songRowProps: (listIdx: number, originalIndex: number, isHighlighted: boolean) => { ref: RefObject<HTMLButtonElement | null> | null; type: "button"; onClick: () => void; onMouseEnter: () => void; className: string; style: { background: string; } | undefined; };
  songSortMode: IpodSortMode;
}

export function SavedScreen({
  currentTrackIndex,
  cycleSongSortMode,
  renderPlatformBadge,
  renderPlatformFilterChips,
  savedPlatformFilter,
  savedSongEntries,
  savedTrackIds,
  setSavedPlatformFilter,
  songCursor,
  songRowProps,
  songSortMode,
}: SavedScreenProps) {
  return (
    <div className="flex-1 flex flex-col min-h-0">
      {savedTrackIds.length > 0 && (
        <div className="px-1.5 h-[22px] bg-[#DCE5F0] border-b border-[#B4C0CF] flex items-center justify-between gap-1 shrink-0">
          {renderPlatformFilterChips(savedPlatformFilter, setSavedPlatformFilter)}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              cycleSongSortMode();
            }}
            title="Sort saved songs"
            className="h-[17px] px-1.5 rounded-[3px] bg-white/90 hover:bg-white border border-[#94A3B8]/80 text-[8px] font-bold text-[#1E293B] inline-flex items-center gap-0.5 cursor-pointer shrink-0"
          >
            <ArrowUpDown className="w-2.5 h-2.5 text-[#1E6CE0]" strokeWidth={2.4} />
            <span>{IPOD_SORT_LABELS[songSortMode]}</span>
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-[#CBD5E1]/70 text-left">
        {savedSongEntries.length === 0 ? (
          <div className="px-3 py-6 text-center space-y-1.5">
            <Heart className="w-4 h-4 mx-auto text-[#94A3B8]" />
            <div className="text-[10px] font-semibold text-[#334155]">
              {savedTrackIds.length > 0 ? 'No Saved Tracks on This Platform' : 'No Saved Songs Yet'}
            </div>
            <div className="text-[8.5px] text-[#64748B] leading-snug">
              {savedTrackIds.length > 0
                ? 'Switch to All to see your other saved tracks.'
                : 'Tap Save below the iPod while listening to pin your favorite tracks here.'}
            </div>
          </div>
        ) : (
          savedSongEntries.map(({ track, originalIndex }, listIdx) => {
            const isHighlighted = songCursor === listIdx;
            const isCurrent = currentTrackIndex === originalIndex;
            return (
              <button
                key={`saved-${track.id || originalIndex}`}
                {...songRowProps(listIdx, originalIndex, isHighlighted)}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] leading-tight truncate flex items-center gap-1">
                    <Heart
                      className={`w-2.5 h-2.5 shrink-0 fill-current ${
                        isHighlighted ? 'text-white' : 'text-[#EA580C]'
                      }`}
                    />
                    <span className="truncate">{track.title}</span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1">
                    {renderPlatformBadge(track, isHighlighted, true)}
                    {track.plays > 0 && (
                      <span
                        className={`text-[8px] font-mono tabular-nums shrink-0 ${
                          isHighlighted ? 'text-white/90' : 'text-[#475569]'
                        }`}
                      >
                        {formatIpodPlays(track.plays)}
                      </span>
                    )}
                    <span
                      className={`text-[8px] truncate ${
                        isHighlighted ? 'text-white/75' : 'text-[#64748B]'
                      }`}
                    >
                      · {track.artist || 'Mrbiggs717o'}
                    </span>
                  </div>
                </div>
                {isCurrent ? (
                  <Volume2
                    className={`w-3 h-3 shrink-0 ${
                      isHighlighted ? 'text-white' : 'text-[#1E6CE0]'
                    }`}
                    strokeWidth={2.5}
                  />
                ) : (
                  <Play
                    className={`w-2.5 h-2.5 shrink-0 ${
                      isHighlighted ? 'text-white/90' : 'text-[#64748B]/70'
                    }`}
                    strokeWidth={2.3}
                  />
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
