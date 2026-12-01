import {
  ArrowUpDown,
  Play,
  Search,
  Volume2,
  X,
} from 'lucide-react';
import type { SoundCloudTrackItem } from '../../data/soundcloudPlaylist';
import { type IpodPlatformFilter, type IpodSortMode, IPOD_SORT_LABELS } from './ipodConfig';
import { formatIpodPlays } from './ipodFormat';
import type { Dispatch, SetStateAction, RefObject, ReactNode } from 'react';

export interface SongsScreenProps {
  allPlatformFilter: IpodPlatformFilter;
  currentTrackIndex: number;
  cycleSongSortMode: () => void;
  filteredSongEntries: { track: SoundCloudTrackItem; originalIndex: number; }[];
  renderPlatformBadge: (track: SoundCloudTrackItem, isHighlighted: boolean, showRankWhenPopular?: boolean) => ReactNode;
  renderPlatformFilterChips: (active: IpodPlatformFilter, onChange: (next: IpodPlatformFilter) => void) => ReactNode;
  setAllPlatformFilter: Dispatch<SetStateAction<IpodPlatformFilter>>;
  setSongCursor: Dispatch<SetStateAction<number>>;
  setSongQuery: Dispatch<SetStateAction<string>>;
  songCursor: number;
  songQuery: string;
  songRowProps: (listIdx: number, originalIndex: number, isHighlighted: boolean) => { ref: RefObject<HTMLButtonElement | null> | null; type: "button"; onClick: () => void; onMouseEnter: () => void; className: string; style: { background: string; } | undefined; };
  songSearchInputRef: RefObject<HTMLInputElement | null>;
  songSortMode: IpodSortMode;
  tracks: SoundCloudTrackItem[];
}

export function SongsScreen({
  allPlatformFilter,
  currentTrackIndex,
  cycleSongSortMode,
  filteredSongEntries,
  renderPlatformBadge,
  renderPlatformFilterChips,
  setAllPlatformFilter,
  setSongCursor,
  setSongQuery,
  songCursor,
  songQuery,
  songRowProps,
  songSearchInputRef,
  songSortMode,
  tracks,
}: SongsScreenProps) {
  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="px-1.5 pt-1 pb-1 bg-[#DCE5F0] border-b border-[#B4C0CF] shrink-0 space-y-1">
        <div className="relative flex items-center">
          <Search className="w-2.5 h-2.5 text-[#475569] absolute left-1.5 pointer-events-none" />
          <input
            ref={songSearchInputRef}
            type="text"
            value={songQuery}
            onChange={(e) => {
              setSongQuery(e.target.value);
              setSongCursor(0);
            }}
            onClick={(e) => e.stopPropagation()}
            placeholder={`Search ${tracks.length} songs, SC, AM...`}
            aria-label="Search songs on iPod"
            className="w-full h-[21px] rounded-[4px] bg-white border border-[#94A3B8] pl-5 pr-5 text-[10px] text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:border-[#1E6CE0]"
          />
          {songQuery && (
            <button
              type="button"
              onClick={() => {
                setSongQuery('');
                setSongCursor(0);
              }}
              aria-label="Clear search"
              className="absolute right-1 text-[#475569] hover:text-[#0F172A] bg-transparent border-0 p-0 cursor-pointer"
            >
              <X className="w-2.5 h-2.5" />
            </button>
          )}
        </div>

        {/* Compact Platform Filter + 1-Tap Sort Bar */}
        <div className="flex items-center justify-between gap-1">
          {renderPlatformFilterChips(allPlatformFilter, setAllPlatformFilter)}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              cycleSongSortMode();
            }}
            title="Tap to sort: # Order · Top · Recent · A–Z · Likes"
            className="h-[17px] px-1.5 rounded-[3px] bg-white/90 hover:bg-white border border-[#94A3B8]/80 text-[8px] font-bold text-[#1E293B] inline-flex items-center gap-0.5 cursor-pointer shrink-0"
          >
            <ArrowUpDown className="w-2.5 h-2.5 text-[#1E6CE0]" strokeWidth={2.4} />
            <span>{IPOD_SORT_LABELS[songSortMode]}</span>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-[#CBD5E1]/70 text-left">
        {filteredSongEntries.length === 0 ? (
          <div className="px-2.5 py-6 text-center text-[10px] text-[#475569]">
            No matches for &ldquo;{songQuery}&rdquo;
          </div>
        ) : (
          filteredSongEntries.map(({ track, originalIndex }, listIdx) => {
            const isHighlighted = songCursor === listIdx;
            const isCurrent = currentTrackIndex === originalIndex;
            return (
              <button
                key={track.id || `${track.index}-${originalIndex}`}
                {...songRowProps(listIdx, originalIndex, isHighlighted)}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] leading-tight truncate">
                    <span
                      className={`font-mono tabular-nums mr-1 ${
                        isHighlighted ? 'text-white/80' : 'text-[#64748B]'
                      }`}
                    >
                      {songSortMode === 'order' ? `${originalIndex + 1}.` : `${listIdx + 1}.`}
                    </span>
                    {track.title}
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
                      · {track.album || track.artist || 'Mrbiggs717o'}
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
