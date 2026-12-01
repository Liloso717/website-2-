import { Clock, Play, Volume2 } from 'lucide-react';
import type { SoundCloudTrackItem } from '../../data/soundcloudPlaylist';
import type { IpodPlatformFilter, IpodRecentMode } from './ipodConfig';
import { formatIpodPlays } from './ipodFormat';
import type { Dispatch, SetStateAction, RefObject, ReactNode } from 'react';

export interface RecentScreenProps {
  currentTrackIndex: number;
  onTriggerHaptic: (pattern?: number | number[] | undefined) => void;
  recentDisplayEntries: { track: SoundCloudTrackItem; originalIndex: number; }[];
  recentMode: IpodRecentMode;
  recentPlatformFilter: IpodPlatformFilter;
  renderPlatformBadge: (track: SoundCloudTrackItem, isHighlighted: boolean, showRankWhenPopular?: boolean) => ReactNode;
  renderPlatformFilterChips: (active: IpodPlatformFilter, onChange: (next: IpodPlatformFilter) => void) => ReactNode;
  setRecentMode: Dispatch<SetStateAction<IpodRecentMode>>;
  setRecentPlatformFilter: Dispatch<SetStateAction<IpodPlatformFilter>>;
  setSongCursor: Dispatch<SetStateAction<number>>;
  songCursor: number;
  songRowProps: (listIdx: number, originalIndex: number, isHighlighted: boolean) => { ref: RefObject<HTMLButtonElement | null> | null; type: "button"; onClick: () => void; onMouseEnter: () => void; className: string; style: { background: string; } | undefined; };
}

export function RecentScreen({
  currentTrackIndex,
  onTriggerHaptic,
  recentDisplayEntries,
  recentMode,
  recentPlatformFilter,
  renderPlatformBadge,
  renderPlatformFilterChips,
  setRecentMode,
  setRecentPlatformFilter,
  setSongCursor,
  songCursor,
  songRowProps,
}: RecentScreenProps) {
  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="px-1.5 h-[22px] bg-[#DCE5F0] border-b border-[#B4C0CF] flex items-center justify-between gap-1 shrink-0">
        <div className="inline-flex items-center gap-0.5 bg-[#C5D2E2] p-[1.5px] rounded-[4px] shrink-0">
          {(
            [
              { id: 'drops' as const, label: 'Drops' },
              { id: 'played' as const, label: 'Played' },
            ]
          ).map((mode) => {
            const selected = recentMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onTriggerHaptic(5);
                  setRecentMode(mode.id);
                  setSongCursor(0);
                }}
                className={`px-1.5 h-[16px] rounded-[3px] text-[8px] font-extrabold tracking-tight cursor-pointer border-0 transition-colors leading-none ${
                  selected
                    ? 'bg-[#1E6CE0] text-white'
                    : 'bg-transparent text-[#334155] hover:bg-white/60'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>
        {renderPlatformFilterChips(recentPlatformFilter, setRecentPlatformFilter)}
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-[#CBD5E1]/70 text-left">
        {recentDisplayEntries.length === 0 ? (
          <div className="px-3 py-6 text-center space-y-1">
            <Clock className="w-4 h-4 mx-auto text-[#94A3B8]" />
            <div className="text-[10px] font-semibold text-[#334155]">
              No Recently Played Yet
            </div>
            <div className="text-[8.5px] text-[#64748B]">
              Play any track or switch to Drops to see the newest releases.
            </div>
          </div>
        ) : (
          recentDisplayEntries.map(({ track, originalIndex }, listIdx) => {
            const isHighlighted = songCursor === listIdx;
            const isCurrent = currentTrackIndex === originalIndex;
            return (
              <button
                key={`recent-${recentMode}-${track.id || originalIndex}`}
                {...songRowProps(listIdx, originalIndex, isHighlighted)}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] leading-tight truncate flex items-center gap-1">
                    {recentMode === 'drops' && listIdx < 8 && (
                      <span
                        className={`text-[7px] font-extrabold uppercase px-1 rounded-[2px] shrink-0 ${
                          isHighlighted
                            ? 'bg-white/25 text-white'
                            : 'bg-[#0EA5E9]/15 text-[#0369A1]'
                        }`}
                      >
                        NEW
                      </span>
                    )}
                    <span className="truncate">{track.title}</span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1">
                    {renderPlatformBadge(track, isHighlighted, true)}
                    <span
                      className={`text-[8px] truncate ${
                        isHighlighted ? 'text-white/80' : 'text-[#64748B]'
                      }`}
                    >
                      {track.album || track.artist || 'Mrbiggs717o'}
                    </span>
                    {track.plays > 0 && (
                      <span
                        className={`text-[8px] font-mono tabular-nums shrink-0 ${
                          isHighlighted ? 'text-white/90' : 'text-[#475569]'
                        }`}
                      >
                        · {formatIpodPlays(track.plays)}
                      </span>
                    )}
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
                      isHighlighted ? 'text-white/90' : 'text-[#64748B]/75'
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
