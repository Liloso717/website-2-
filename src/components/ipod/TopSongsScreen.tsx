import { Flame, Play, Volume2 } from 'lucide-react';
import type { SoundCloudTrackItem } from '../../data/soundcloudPlaylist';
import { type IpodPlatformFilter, type IpodTopRankMode, IPOD_TOP_RANK_LABELS } from './ipodConfig';
import { formatIpodPlays } from './ipodFormat';
import type { Dispatch, SetStateAction, RefObject, ReactNode } from 'react';

export interface TopSongsScreenProps {
  currentTrackIndex: number;
  cycleTopRankMode: () => void;
  renderPlatformBadge: (track: SoundCloudTrackItem, isHighlighted: boolean, showRankWhenPopular?: boolean) => ReactNode;
  renderPlatformFilterChips: (active: IpodPlatformFilter, onChange: (next: IpodPlatformFilter) => void) => ReactNode;
  setTopPlatformFilter: Dispatch<SetStateAction<IpodPlatformFilter>>;
  songCursor: number;
  songRowProps: (listIdx: number, originalIndex: number, isHighlighted: boolean) => { ref: RefObject<HTMLButtonElement | null> | null; type: "button"; onClick: () => void; onMouseEnter: () => void; className: string; style: { background: string; } | undefined; };
  topDisplayEntries: { track: SoundCloudTrackItem; originalIndex: number; }[];
  topPlatformFilter: IpodPlatformFilter;
  topRankMode: IpodTopRankMode;
  trackInsights: { map: Map<string, { platform: "sc" | "am"; platformRank: number; heatPercent: number; likeHeatPercent: number; recencyScore: number; }>; scCount: number; amCount: number; };
}

export function TopSongsScreen({
  currentTrackIndex,
  cycleTopRankMode,
  renderPlatformBadge,
  renderPlatformFilterChips,
  setTopPlatformFilter,
  songCursor,
  songRowProps,
  topDisplayEntries,
  topPlatformFilter,
  topRankMode,
  trackInsights,
}: TopSongsScreenProps) {
  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Compact Platform Filter + Popularity Rank Mode Bar */}
      <div className="px-1.5 h-[22px] bg-[#DCE5F0] border-b border-[#B4C0CF] flex items-center justify-between gap-1 shrink-0">
        {renderPlatformFilterChips(topPlatformFilter, setTopPlatformFilter)}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            cycleTopRankMode();
          }}
          title="Switch Top ranking: Hot (SC+AM together) · Plays · Likes"
          className="h-[17px] px-1.5 rounded-[3px] bg-white/85 hover:bg-white border border-[#94A3B8]/80 text-[8px] font-bold text-[#1E293B] inline-flex items-center gap-0.5 cursor-pointer shrink-0"
        >
          <Flame className="w-2.5 h-2.5 text-[#EA580C]" strokeWidth={2.4} />
          <span>{IPOD_TOP_RANK_LABELS[topRankMode]}</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-[#CBD5E1]/70 text-left">
        {topDisplayEntries.map(({ track, originalIndex }, listIdx) => {
          const isHighlighted = songCursor === listIdx;
          const isCurrent = currentTrackIndex === originalIndex;
          const insight = trackInsights.map.get(track.id);
          const isAM = insight?.platform === 'am' || track.source === 'apple_music';
          const barPercent =
            topRankMode === 'likes'
              ? insight?.likeHeatPercent || 8
              : insight?.heatPercent || 8;
          const metricText =
            topRankMode === 'likes'
              ? `${formatIpodPlays(track.likes)}♥`
              : formatIpodPlays(track.plays);

          return (
            <button
              key={`top-${topPlatformFilter}-${track.id || originalIndex}`}
              {...songRowProps(listIdx, originalIndex, isHighlighted)}
            >
              <div className="min-w-0 flex-1">
                <div className="text-[10px] leading-tight truncate flex items-center gap-1">
                  <span
                    className={`font-mono tabular-nums font-bold shrink-0 ${
                      isHighlighted
                        ? 'text-white/90'
                        : listIdx < 3
                        ? isAM
                          ? 'text-[#E11D48]'
                          : 'text-[#EA580C]'
                        : 'text-[#64748B]'
                    }`}
                  >
                    #{listIdx + 1}
                  </span>
                  <span className="truncate">{track.title}</span>
                </div>
                <div className="mt-0.5 flex items-center gap-1">
                  {renderPlatformBadge(track, isHighlighted, true)}
                  <span
                    className={`text-[8px] font-mono tabular-nums shrink-0 ${
                      isHighlighted ? 'text-white/90' : 'text-[#475569]'
                    }`}
                  >
                    {metricText}
                  </span>
                  {/* Proportional platform popularity heat bar */}
                  <span
                    aria-hidden="true"
                    className={`flex-1 h-[3px] rounded-full overflow-hidden max-w-[68px] ${
                      isHighlighted ? 'bg-white/25' : 'bg-[#CBD5E1]'
                    }`}
                  >
                    <span
                      className="block h-full rounded-full"
                      style={{
                        width: `${barPercent}%`,
                        backgroundColor: isHighlighted
                          ? '#FFFFFF'
                          : isAM
                          ? '#E11D48'
                          : '#EA580C',
                      }}
                    />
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
                    isHighlighted
                      ? 'text-white/90'
                      : isAM
                      ? 'text-[#E11D48]/80'
                      : 'text-[#EA580C]/80'
                  }`}
                  strokeWidth={2.3}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
