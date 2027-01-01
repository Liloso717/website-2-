/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Tv,
  X,
} from 'lucide-react';
import posterUrl from '../../assets/images/villa_reel_poster.webp';
import { JEWELRY_PIECES, MUSEUM_PHOTOS, type VillaExhibitSelection } from '../../room3d/museumCatalog';
import type { WallVideo } from '../../services/villaMedia';

const REEL_VIDEO_URL = '/assets/aistudio/reveal_video.mp4';

interface VillaExhibitLightboxProps {
  selection: VillaExhibitSelection;
  wallVideos: WallVideo[];
  onClose: () => void;
  onOpenFullVisuals?: (itemId?: string) => void;
  onOpenArtBook?: () => void;
  onTriggerHaptic?: (ms?: number) => void;
}

interface CinemaChannel {
  id: string;
  title: string;
  note: string;
  isReel: boolean;
  coverUrl: string;
  videoUrl?: string;
}

/**
 * Lightweight in-room Museum Photo & W Club TV Cinema overlay.
 * Keeps the 3D villa live behind it so fans can browse exhibits or watch videos
 * without jarringly cutting away to a separate full-page modal.
 */
export const VillaExhibitLightbox = React.memo(function VillaExhibitLightbox({
  selection,
  wallVideos,
  onClose,
  onOpenFullVisuals,
  onOpenArtBook,
  onTriggerHaptic,
}: VillaExhibitLightboxProps) {
  const isJewelry = selection.kind === 'photo' && selection.from === 'jewelry';
  const photos = isJewelry ? JEWELRY_PIECES : MUSEUM_PHOTOS;
  const [mode, setMode] = useState<'photo' | 'video'>(selection.kind);
  const [photoIdx, setPhotoIdx] = useState<number>(() => {
    if (selection.kind !== 'photo') return 0;
    const found = photos.findIndex((p) => p.item === selection.itemId);
    return found >= 0 ? found : 0;
  });

  const channels = useMemo<CinemaChannel[]>(() => {
    const list: CinemaChannel[] = [
      {
        id: 'reel',
        title: '360° Reveal Reel',
        note: 'W Club TV Feature',
        isReel: true,
        coverUrl: posterUrl,
      },
    ];
    wallVideos.forEach((v) => {
      list.push({
        id: v.id,
        title: v.title,
        note: v.note,
        isReel: false,
        coverUrl: v.coverUrl,
        videoUrl: v.videoUrl,
      });
    });
    return list;
  }, [wallVideos]);

  const [channelIdx, setChannelIdx] = useState<number>(() => {
    if (selection.kind !== 'video') return 0;
    if (selection.videoId === 'reel') return 0;
    const found = channels.findIndex((c) => c.id === selection.videoId);
    return found >= 0 ? found : 0;
  });

  useEffect(() => {
    setMode(selection.kind);
    if (selection.kind === 'photo') {
      const idx = photos.findIndex((p) => p.item === selection.itemId);
      setPhotoIdx(idx >= 0 ? idx : 0);
    } else {
      const idx =
        selection.videoId === 'reel'
          ? 0
          : channels.findIndex((c) => c.id === selection.videoId);
      setChannelIdx(idx >= 0 ? idx : 0);
    }
  }, [selection, photos, channels]);

  const stepPhoto = (delta: number) => {
    onTriggerHaptic?.(6);
    setPhotoIdx((i) => (i + delta + photos.length) % photos.length);
  };

  const stepChannel = (delta: number) => {
    onTriggerHaptic?.(6);
    setChannelIdx((i) => (i + delta + channels.length) % channels.length);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (mode === 'photo') setPhotoIdx((i) => (i - 1 + photos.length) % photos.length);
        else setChannelIdx((i) => (i - 1 + channels.length) % channels.length);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (mode === 'photo') setPhotoIdx((i) => (i + 1) % photos.length);
        else setChannelIdx((i) => (i + 1) % channels.length);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [mode, photos.length, channels.length, onClose]);

  // Keeps the picture you're on in sight in the row of small ones
  const stripRef = useRef<HTMLDivElement | null>(null);
  const stripIdx = mode === 'photo' ? photoIdx : channelIdx;
  useEffect(() => {
    const strip = stripRef.current;
    const thumb = strip?.children[stripIdx];
    if (!strip || !thumb) return;
    const [row, box] = [strip.getBoundingClientRect(), thumb.getBoundingClientRect()];
    strip.scrollLeft += box.left + box.width / 2 - (row.left + row.width / 2);
  }, [mode, stripIdx]);

  const activePhoto = photos[photoIdx] ?? photos[0];
  const activeChannel = channels[channelIdx] ?? channels[0];
  const isShopTv = selection.kind === 'video' && selection.source === 'shop-tv';

  return (
    <div
      data-villa-panel="true"
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center sm:p-5"
    >
      {/* Translucent non-blurred scrim keeps the live 3D villa visible behind the viewer */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-[#051012]/72"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'photo' ? (isJewelry ? 'Jewelry Case Viewer' : '2F Museum Photo Viewer') : isShopTv ? 'W Club TV Player' : '2F Museum Video Wall'}
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl bg-[#07191C] border border-[#D8B15A]/45 text-white shadow-[0_24px_64px_rgba(0,0,0,0.65)] pb-[env(safe-area-inset-bottom,0px)]"
      >
        {/* Header Bar */}
        <div className="shrink-0 flex items-center justify-between gap-2 px-4 py-2.5 border-b border-white/10 bg-[#0A2226]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-[#113A3F] border border-[#D8B15A]/40 text-[#F4D482] flex items-center justify-center shrink-0">
              {mode === 'photo' ? (
                <ImageIcon className="w-4 h-4" />
              ) : isShopTv ? (
                <Tv className="w-4 h-4" />
              ) : (
                <Film className="w-4 h-4" />
              )}
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold tracking-tight text-white truncate">
                {mode === 'photo' ? activePhoto.title : activeChannel.title}
              </h2>
              <p className="text-[11px] text-[#B7D6D8] truncate tabular-nums">
                {mode === 'photo'
                  ? `${isJewelry ? '1F Jewelry Case' : '2F Museum'} · ${activePhoto.note} · ${photoIdx + 1} / ${photos.length}`
                  : `${isShopTv ? '1F W Club TV' : '2F Video Wall'} · ${activeChannel.note} · ${channelIdx + 1} / ${channels.length}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Switch between Museum Photos & Videos right inside the viewer */}
            <div
              role="group"
              aria-label="Gallery mode"
              className="hidden sm:flex items-center gap-0.5 p-0.5 rounded-lg bg-[#051316] border border-white/10"
            >
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic?.(6);
                  setMode('photo');
                }}
                className={`min-h-[34px] px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'photo' ? 'bg-[#D8B15A] text-[#07191C]' : 'text-white/75 hover:text-white'
                }`}
              >
                {isJewelry ? 'Jewelry' : 'Photos'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic?.(6);
                  setMode('video');
                }}
                className={`min-h-[34px] px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'video' ? 'bg-[#D8B15A] text-[#07191C]' : 'text-white/75 hover:text-white'
                }`}
              >
                Videos
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onTriggerHaptic?.(6);
                onClose();
              }}
              aria-label="Close exhibit viewer"
              className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-xl bg-white/10 hover:bg-white/18 active:scale-95 text-white flex items-center justify-center transition-transform cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Mode Switcher (Compact single row) */}
        <div className="sm:hidden shrink-0 flex items-center gap-1 px-4 py-2 border-b border-white/10 bg-[#061518]">
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic?.(6);
              setMode('photo');
            }}
            className={`flex-1 min-h-[40px] rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'photo' ? 'bg-[#D8B15A] text-[#07191C]' : 'bg-white/8 text-white/80'
            }`}
          >
            {isJewelry ? 'Jewelry' : 'Photos'} ({photos.length})
          </button>
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic?.(6);
              setMode('video');
            }}
            className={`flex-1 min-h-[40px] rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'video' ? 'bg-[#D8B15A] text-[#07191C]' : 'bg-white/8 text-white/80'
            }`}
          >
            Videos ({channels.length})
          </button>
        </div>

        {/* Main Media Viewport */}
        <div className="relative flex-1 min-h-[300px] sm:min-h-[380px] bg-[#040E10] flex items-center justify-center overflow-hidden p-3 sm:p-4">
          {mode === 'photo' ? (
            <img
              key={activePhoto.item}
              src={activePhoto.url}
              alt={activePhoto.title}
              referrerPolicy="no-referrer"
              className="max-h-[54dvh] sm:max-h-[58dvh] max-w-full w-auto h-auto object-contain rounded-lg border border-white/10 shadow-[0_14px_36px_rgba(0,0,0,0.55)]"
            />
          ) : activeChannel.isReel || activeChannel.videoUrl ? (
            <video
              key={activeChannel.id}
              src={activeChannel.videoUrl ?? REEL_VIDEO_URL}
              poster={activeChannel.coverUrl || posterUrl}
              controls
              autoPlay
              muted={activeChannel.isReel}
              loop
              playsInline
              className="max-h-[54dvh] sm:max-h-[58dvh] max-w-full rounded-lg border border-white/10 bg-black shadow-[0_14px_36px_rgba(0,0,0,0.55)]"
            />
          ) : (
            <div className="w-full max-w-[340px] sm:max-w-[380px] aspect-[9/16] max-h-[56dvh] rounded-xl overflow-hidden border border-white/15 bg-black shadow-[0_14px_36px_rgba(0,0,0,0.55)]">
              <iframe
                key={activeChannel.id}
                src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(activeChannel.id)}?autoplay=1&mute=1&rel=0&modestbranding=1`}
                title={activeChannel.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full border-0"
              />
            </div>
          )}

          {/* Left / Right Steppers */}
          <button
            type="button"
            onClick={() => (mode === 'photo' ? stepPhoto(-1) : stepChannel(-1))}
            aria-label={mode === 'photo' ? 'Previous photo' : 'Previous video'}
            className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] rounded-full bg-[#07191C]/90 hover:bg-[#113A3F] border border-white/20 text-white flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => (mode === 'photo' ? stepPhoto(1) : stepChannel(1))}
            aria-label={mode === 'photo' ? 'Next photo' : 'Next video'}
            className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] rounded-full bg-[#07191C]/90 hover:bg-[#113A3F] border border-white/20 text-white flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* Thumbnail Strip + Footer Actions */}
        <div className="shrink-0 px-4 py-3 border-t border-white/10 bg-[#0A2226] flex flex-col gap-2.5">
          <div ref={stripRef} className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {mode === 'photo'
              ? photos.map((photo, idx) => {
                  const active = idx === photoIdx;
                  return (
                    <button
                      key={photo.item}
                      type="button"
                      onClick={() => {
                        onTriggerHaptic?.(5);
                        setPhotoIdx(idx);
                      }}
                      className={`relative shrink-0 w-12 h-14 rounded-lg overflow-hidden border-2 transition-transform active:scale-95 cursor-pointer ${
                        active ? 'border-[#D8B15A]' : 'border-white/15 opacity-70 hover:opacity-100'
                      }`}
                      aria-label={photo.title}
                    >
                      <img
                        src={photo.url}
                        alt={photo.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  );
                })
              : channels.map((ch, idx) => {
                  const active = idx === channelIdx;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        onTriggerHaptic?.(5);
                        setChannelIdx(idx);
                      }}
                      className={`shrink-0 flex items-center gap-2 min-h-[44px] pl-1.5 pr-3 rounded-xl border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#123D42] border-[#D8B15A] text-white'
                          : 'bg-white/6 border-white/12 text-white/80 hover:bg-white/12'
                      }`}
                    >
                      <img
                        src={ch.coverUrl}
                        alt={ch.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-8 h-10 rounded-md object-cover shrink-0 bg-black"
                      />
                      <div className="text-left min-w-0 max-w-[120px]">
                        <div className="text-[11px] font-bold truncate leading-tight">{ch.title}</div>
                        <div className="text-[10px] text-[#B7D6D8] truncate leading-tight">{ch.note}</div>
                      </div>
                    </button>
                  );
                })}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {!isJewelry && onOpenArtBook && (
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic?.(8);
                    onOpenArtBook();
                  }}
                  className="min-h-[44px] sm:min-h-[38px] px-3 rounded-xl bg-[#113A3F] hover:bg-[#174E54] border border-[#D8B15A]/45 text-[#F4D482] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span>Art Photo Book</span>
                </button>
              )}
              {onOpenFullVisuals && (
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic?.(8);
                    onOpenFullVisuals(
                      mode === 'photo'
                        ? activePhoto.item.startsWith('studio-photo') // the jewelry and extra prints are only in the house
                          ? activePhoto.item
                          : undefined
                        : activeChannel.isReel || activeChannel.videoUrl
                        ? undefined
                        : activeChannel.id
                    );
                  }}
                  className="min-h-[44px] sm:min-h-[38px] px-3 rounded-xl bg-white/10 hover:bg-white/16 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#F4D482] shrink-0" />
                  <span className="hidden sm:inline">Full Photo &amp; Visuals</span>
                  <span className="sm:hidden">Visuals</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                onTriggerHaptic?.(6);
                onClose();
              }}
              className="min-h-[44px] sm:min-h-[38px] px-4 rounded-xl bg-[#D8B15A] hover:bg-[#E5C372] active:scale-95 text-[#07191C] text-xs font-extrabold whitespace-nowrap transition-transform cursor-pointer"
            >
              Back to Villa
            </button>
          </div>
        </div>
      </section>
    </div>
  );
});
