/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import heroFrontWebp from '../assets/images/hero_front_1600.webp';
import heroLeftWebp from '../assets/images/hero_left_1600.webp';
import heroRightWebp from '../assets/images/hero_right_1600.webp';
import heroBackWebp from '../assets/images/hero_back_1600.webp';

export const HERO_VIDEO_DURATION = 12.23;
export const HERO_VIDEO_FRONT_TIME = 0.0;
export const HERO_START_ANGLE_DEG = 0;

export const HERO_TURNAROUND_ASSETS = {
  frontPoster: heroFrontWebp,
  leftProfile: heroLeftWebp,
  backView: heroBackWebp,
  rightProfile: heroRightWebp,
} as const;

export function normalizeHeroAngle(deg: number): number {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

/**
 * Continuous 0–360° looping sequence (forward on scroll down, reversed on scroll up):
 *   0°–2.2°   -> Razor-sharp 8K Front Master Plate (1:1 native pixel sharpness, zero video softness at rest)
 *   2.2°–225° -> Smooth 360° Hero Video Scrub (0.00s -> duration) with optical clarity tuning
 *   225°–270° -> 8K Left Profile Master Plate (video stays cued at end frame for reverse)
 *   270°–315° -> 8K Right Profile Master Plate
 *   315°–360° -> 8K Back View Master Plate (video pre-cues to 0.00s behind Back) -> Loops cleanly to 8K Front
 */
export function angleToHeroVideoTime(rawDeg: number, duration = HERO_VIDEO_DURATION): number {
  const deg = normalizeHeroAngle(rawDeg);
  const safeDuration =
    Number.isFinite(duration) && duration > 1
      ? Math.max(1, duration - 0.04)
      : HERO_VIDEO_DURATION - 0.04;

  if (deg <= 225) {
    return (deg / 225) * safeDuration;
  }
  if (deg < 305) {
    // Hold cleanly at end frame through Left photo so scrolling up reverses smoothly into video end
    return safeDuration;
  }
  // Pre-cue silently to 0.00s behind Right/Back photos so looping back into Hero Video has zero jump
  return 0.0;
}

export interface HeroTurntableStageHandle {
  syncAngle: (rawDeg: number, isVideoReady?: boolean) => void;
  setZoomTransform: (scale: number, panX: number, panY: number, immediate?: boolean) => void;
}

interface HeroTurntableStageProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  effectivePosterOnly: boolean;
  isMobileScreen: boolean;
  mobileVideoReady: boolean;
  videoActive: boolean;
  suspended?: boolean;
  initialAngleDeg?: number;
  zoomScale?: number;
  onSeeked: () => void;
  onVideoMetadata?: () => void;
  onVideoReady?: () => void;
  onVideoPlaying?: () => void;
}

function smootherstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

interface LayerStyleState {
  opacity: number;
  zIndex: number;
  translateX: number;
}

interface TurntableLayers {
  video: LayerStyleState;
  front: LayerStyleState;
  left: LayerStyleState;
  back: LayerStyleState;
  right: LayerStyleState;
}

interface CachedLayerDomStyle {
  visibility: string;
  opacity: string;
  zIndex: string;
  transform: string;
  willChange: string;
}

const domStyleCache = new WeakMap<HTMLElement, CachedLayerDomStyle>();

// Pre-allocated scratch layer records to avoid per-frame object allocations during 60-240fps rotation
const _scratchLayers: TurntableLayers = {
  video: { opacity: 0, zIndex: 1, translateX: 0 },
  front: { opacity: 0, zIndex: 1, translateX: 0 },
  left: { opacity: 0, zIndex: 1, translateX: 0 },
  back: { opacity: 0, zIndex: 1, translateX: 0 },
  right: { opacity: 0, zIndex: 1, translateX: 0 },
};

function resetLayer(layer: LayerStyleState) {
  layer.opacity = 0;
  layer.zIndex = 1;
  layer.translateX = 0;
}

function computeTurntableLayers(
  rawDeg: number,
  useVideoScrub: boolean
): TurntableLayers {
  const deg = normalizeHeroAngle(rawDeg);

  const { video, front, left, back, right } = _scratchLayers;
  resetLayer(video);
  resetLayer(front);
  resetLayer(left);
  resetLayer(back);
  resetLayer(right);

  // Pure crisp opacity + subtle horizontal glide with C2-continuous quintic easing
  const MAX_SHIFT_PCT = 2.4;
  const applyQuadrantTurn = (
    from: LayerStyleState,
    to: LayerStyleState,
    pRaw: number
  ) => {
    const p = Math.max(0, Math.min(1, pRaw));
    const ease = smootherstep(0, 1, p);

    from.opacity = 1 - smootherstep(0.5, 0.98, ease);
    from.zIndex = 2;
    from.translateX = -ease * MAX_SHIFT_PCT;

    to.opacity = smootherstep(0.03, 0.88, ease);
    to.zIndex = 3;
    to.translateX = (1 - ease) * MAX_SHIFT_PCT;
  };

  if (useVideoScrub) {
    // 0° -> 2.2°: Pure razor-sharp 8K Front Master Plate on top (zero video softness at resting hero view)
    if (deg <= 2.2) {
      video.opacity = 1;
      video.zIndex = 2;
      front.opacity = 1;
      front.zIndex = 5;
      return _scratchLayers;
    }

    // 2.2° -> 8.5°: Seamless dissolve from 8K Front Master Plate into live 360° scrub video
    if (deg < 8.5) {
      const blend = smootherstep(2.2, 8.5, deg);
      video.opacity = 1;
      video.zIndex = 4;
      front.opacity = 1 - blend;
      front.zIndex = 5;
      return _scratchLayers;
    }

    // 8.5° -> 225°: Full 360° Hero Video scrub arc
    if (deg < 225) {
      front.opacity = 0;
      front.zIndex = 1;
      video.opacity = 1;
      video.zIndex = 4;
      return _scratchLayers;
    }

    // 225° -> 240°: Smooth transition Hero Video end -> 8K Left Profile Plate
    if (deg < 240) {
      applyQuadrantTurn(video, left, (deg - 225) / 15);
      return _scratchLayers;
    }

    // 240° -> 270°: 8K Left Profile Master Plate
    if (deg < 270) {
      left.opacity = 1;
      left.zIndex = 4;
      return _scratchLayers;
    }

    // 270° -> 285°: Smooth transition 8K Left Profile -> 8K Right Profile Plate
    if (deg < 285) {
      applyQuadrantTurn(left, right, (deg - 270) / 15);
      return _scratchLayers;
    }

    // 285° -> 315°: 8K Right Profile Master Plate
    if (deg < 315) {
      right.opacity = 1;
      right.zIndex = 4;
      return _scratchLayers;
    }

    // 315° -> 330°: Smooth transition 8K Right Profile -> 8K Back Plate
    if (deg < 330) {
      applyQuadrantTurn(right, back, (deg - 315) / 15);
      return _scratchLayers;
    }

    // 330° -> 346°: 8K Back Master Plate (Hero Video silently pre-cues to 0.00s underneath)
    if (deg < 346) {
      back.opacity = 1;
      back.zIndex = 4;
      return _scratchLayers;
    }

    // 346° -> 360°: Smooth transition 8K Back Plate -> 8K Front Master Plate to complete the loop
    applyQuadrantTurn(back, front, (deg - 346) / 14);
    front.zIndex = 5;
    return _scratchLayers;
  }

  // Poster-only / reduced-motion mode: Pure 8K studio turnaround (Front -> Left -> Right -> Back -> Front)
  if (deg >= 0 && deg < 90) {
    applyQuadrantTurn(front, left, deg / 90);
  } else if (deg >= 90 && deg < 180) {
    applyQuadrantTurn(left, right, (deg - 90) / 90);
  } else if (deg >= 180 && deg < 270) {
    applyQuadrantTurn(right, back, (deg - 180) / 90);
  } else {
    applyQuadrantTurn(back, front, (deg - 270) / 90);
  }

  return _scratchLayers;
}

function applyStyleToEl(
  el: HTMLElement | null,
  state: LayerStyleState,
  keepDecoded = false
) {
  if (!el) return;
  let cached = domStyleCache.get(el);
  if (!cached) {
    cached = {
      visibility: '',
      opacity: '',
      zIndex: '',
      transform: '',
      willChange: '',
    };
    domStyleCache.set(el, cached);
  }

  const isHidden = state.opacity <= 0.002;
  const nextVisibility = isHidden && !keepDecoded ? 'hidden' : 'visible';
  if (cached.visibility !== nextVisibility) {
    cached.visibility = nextVisibility;
    el.style.visibility = nextVisibility;
  }

  const nextOpacity = isHidden ? '0' : state.opacity >= 0.998 ? '1' : state.opacity.toFixed(3);
  if (cached.opacity !== nextOpacity) {
    cached.opacity = nextOpacity;
    el.style.opacity = nextOpacity;
  }

  const nextZ = String(state.zIndex);
  if (cached.zIndex !== nextZ) {
    cached.zIndex = nextZ;
    el.style.zIndex = nextZ;
  }

  const isMoving = !isHidden && Math.abs(state.translateX) >= 0.04;
  const isTransitioning = !isHidden && (state.opacity < 0.998 || isMoving);

  // Promote GPU layer only during active crossfades/glides; drop to 'auto' + 'none' at rest for 1:1 8K sharpness
  const nextWillChange = isTransitioning ? 'transform, opacity' : 'auto';
  if (cached.willChange !== nextWillChange) {
    cached.willChange = nextWillChange;
    el.style.willChange = nextWillChange;
  }

  const nextTransform = isMoving
    ? `translate3d(${state.translateX.toFixed(3)}%, 0, 0)`
    : isTransitioning
      ? 'translate3d(0, 0, 0)'
      : 'none';
  if (cached.transform !== nextTransform) {
    cached.transform = nextTransform;
    el.style.transform = nextTransform;
  }
}

export const HeroTurntableStage = React.memo(
  forwardRef<HeroTurntableStageHandle, HeroTurntableStageProps>(function HeroTurntableStage(
    {
      videoRef,
      effectivePosterOnly,
      isMobileScreen,
      mobileVideoReady,
      videoActive,
      suspended = false,
      initialAngleDeg = HERO_START_ANGLE_DEG,
      onSeeked,
      onVideoMetadata,
      onVideoReady,
      onVideoPlaying,
    },
    ref
  ) {
    const frontRef = useRef<HTMLImageElement | null>(null);
    const leftRef = useRef<HTMLImageElement | null>(null);
    const backRef = useRef<HTMLImageElement | null>(null);
    const rightRef = useRef<HTMLImageElement | null>(null);
    const videoLayerRef = useRef<HTMLDivElement | null>(null);
    const zoomContainerRef = useRef<HTMLDivElement | null>(null);
    const lastAngleRef = useRef<number>(initialAngleDeg);
    const allowVideoArc = !effectivePosterOnly;
    const [secondaryMediaReady, setSecondaryMediaReady] = useState<boolean>(false);
    const [pageAppeared, setPageAppeared] = useState<boolean>(false);

    // Keep initial landing instant with ONLY the front WebP plate.
    // On mobile, load secondary angles/video strictly on user interaction (scroll/drag/spin).
    // On desktop, secondary plates wait for a quiet idle window in a visible tab so
    // startup stays lightweight and a backgrounded tab downloads nothing.
    useEffect(() => {
      if (typeof window === 'undefined') return;
      if (isMobileScreen) return;
      const conn = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } })
        .connection;
      if (conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g' || conn?.effectiveType === '3g') {
        return;
      }

      let idleId: number | undefined;
      let timerId: number | undefined;
      let cancelled = false;
      const appear = () => {
        if (cancelled) return;
        if (document.hidden) {
          // Wait until the tab is actually looked at before fetching the plates.
          document.addEventListener('visibilitychange', appear, { once: true });
          return;
        }
        setPageAppeared(true);
      };
      timerId = window.setTimeout(() => {
        const ric = (
          window as unknown as {
            requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
          }
        ).requestIdleCallback;
        if (typeof ric === 'function') {
          idleId = ric(appear, { timeout: 3000 });
        } else {
          appear();
        }
      }, 4200);
      return () => {
        cancelled = true;
        if (timerId !== undefined) window.clearTimeout(timerId);
        if (idleId !== undefined) {
          const cic = (window as unknown as { cancelIdleCallback?: (id: number) => void })
            .cancelIdleCallback;
          if (typeof cic === 'function') cic(idleId);
        }
        document.removeEventListener('visibilitychange', appear);
      };
    }, [isMobileScreen]);

    // Unlock secondary angles + streaming hero video on user scrub/rotate or after desktop quiet idle
    useEffect(() => {
      if (secondaryMediaReady) return;
      if (videoActive || (!isMobileScreen && pageAppeared)) {
        setSecondaryMediaReady(true);
      }
    }, [secondaryMediaReady, videoActive, pageAppeared, isMobileScreen]);

    const applyVisuals = (rawDeg: number, useVideo: boolean) => {
      lastAngleRef.current = rawDeg;
      if (Math.abs(normalizeHeroAngle(rawDeg)) > 1 && !secondaryMediaReady) {
        setSecondaryMediaReady(true);
      }
      const layers = computeTurntableLayers(rawDeg, allowVideoArc && useVideo);
      applyStyleToEl(videoLayerRef.current, layers.video, allowVideoArc);
      applyStyleToEl(frontRef.current, layers.front);
      applyStyleToEl(leftRef.current, layers.left);
      applyStyleToEl(backRef.current, layers.back);
      applyStyleToEl(rightRef.current, layers.right);
    };

    const applyZoomTransform = (
      scale: number,
      panX: number,
      panY: number,
      immediate = false
    ) => {
      const el = zoomContainerRef.current;
      if (!el) return;
      el.style.transition = immediate
        ? 'none'
        : 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1)';
      if (scale <= 1.001 && Math.abs(panX) < 0.5 && Math.abs(panY) < 0.5) {
        // Use 'none' at 1x rest so native 8K image pixels are never blurred by a composited transform layer
        el.style.transform = 'none';
      } else {
        el.style.transform = `translate3d(${Math.round(panX)}px, ${Math.round(panY)}px, 0) scale(${scale.toFixed(4)})`;
      }
    };

    // Decode front plate immediately, then gently pre-decode side/back plates on desktop (on mobile let browser decode lazily on demand)
    useEffect(() => {
      if (frontRef.current && typeof frontRef.current.decode === 'function') {
        frontRef.current.decode().catch(() => {});
      }
    }, []);

    useEffect(() => {
      if (!secondaryMediaReady || isMobileScreen) return;
      const timer = window.setTimeout(() => {
        for (const img of [leftRef.current, rightRef.current, backRef.current]) {
          if (img && typeof img.decode === 'function') {
            img.decode().catch(() => {});
          }
        }
      }, 220);
      return () => window.clearTimeout(timer);
    }, [secondaryMediaReady, isMobileScreen]);

    useEffect(() => {
      applyVisuals(lastAngleRef.current, allowVideoArc);
    }, [allowVideoArc, videoActive, secondaryMediaReady]);

    useImperativeHandle(
      ref,
      () => ({
        syncAngle: (rawDeg: number) => {
          applyVisuals(rawDeg, allowVideoArc);
        },
        setZoomTransform: (scale: number, panX: number, panY: number, immediate = false) => {
          applyZoomTransform(scale, panX, panY, immediate);
        },
      }),
      [allowVideoArc, secondaryMediaReady]
    );

    // The <video> element itself mounts only once the visitor actually scrubs/spins
    // (videoActive), on desktop too — a mounted element with a src can still pull
    // metadata/first chunks in some browsers even with preload="none", so visitors
    // who never rotate Biggs now download zero hero-video bytes. The front plate
    // (also the video poster) covers the first degrees while the file streams in,
    // exactly as mobile already behaved.
    const showVideoElement =
      secondaryMediaReady && allowVideoArc && (videoActive || (isMobileScreen && mobileVideoReady));
    // On a 3g-class connection serve the lighter mobile encode even on desktop
    // (501KB vs 962KB); the sharp front plate still covers the resting hero.
    const slowConnection =
      typeof navigator !== 'undefined' &&
      ['slow-2g', '2g', '3g'].includes(
        (navigator as unknown as { connection?: { effectiveType?: string } }).connection
          ?.effectiveType || ''
      );
    const videoSrc =
      isMobileScreen || slowConnection
        ? '/assets/aistudio/hero_scrub_mobile.mp4'
        : '/assets/aistudio/hero_scrub.mp4';

    useEffect(() => {
      const video = videoRef.current;
      if (!video || !showVideoElement) return;
      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;

      const onVisibilityChange = () => {
        if (document.hidden) {
          try {
            video.pause();
          } catch {}
        }
      };
      document.addEventListener('visibilitychange', onVisibilityChange);
      return () => document.removeEventListener('visibilitychange', onVisibilityChange);
    }, [videoSrc, showVideoElement, videoRef]);

    useEffect(() => {
      if (!suspended) return;
      const video = videoRef.current;
      if (video && !video.paused) {
        try {
          video.pause();
        } catch {}
      }
    }, [suspended, videoRef]);

    return (
      <div
        className="fixed inset-0 pointer-events-none hero-rotation-stage flex items-center justify-center bg-black"
        style={{ zIndex: 0, display: suspended ? 'none' : undefined }}
      >

        {/* Exact 1080:1608 aspect-locked 8K studio stage with clean headroom below TopHeader */}
        <div
          className="relative overflow-hidden bg-white w-full h-full sm:w-auto sm:h-auto"
          style={
            isMobileScreen
              ? {
                  width: '100vw',
                  height: '100dvh',
                  paddingTop: '46px',
                  contain: 'layout style paint',
                }
              : {
                  width: 'min(100vw, calc((100dvh - 48px) * 1080 / 1608))',
                  height: 'min(calc(100dvh - 48px), calc(100vw * 1608 / 1080))',
                  marginTop: '48px',
                  contain: 'layout style paint',
                }
          }
        >
          {/* Native-Resolution Zoom & Pan Wrapper (zero container filter so 8K pixels stay razor-sharp at every zoom level) */}
          <div
            ref={zoomContainerRef}
            className="relative w-full h-full pointer-events-none"
            style={{
              transform: 'none',
              transformOrigin: '50% 50%',
            }}
          >
            {/* 8K Front Master Plate — Tack-Sharp Primary Hero View (Sole High-Priority Initial Asset) */}
            <img
              ref={frontRef}
              src={HERO_TURNAROUND_ASSETS.frontPoster}
              alt="Mrbiggs717o 8K Front Studio Portrait"
              fetchPriority="high"
              loading="eager"
              decoding="async"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
              style={{
                objectPosition: isMobileScreen ? '50% 6%' : '50% 10%',
                opacity: 1,
                visibility: 'visible',
                zIndex: 5,
                transform: 'none',
                backfaceVisibility: 'hidden',
                imageRendering: 'auto',
              }}
            />

            {/* Secondary Turnaround Plates — Deferred until front plate finishes painting so initial load is instant */}
            {secondaryMediaReady && (
              <>
                {/* 8K Left Profile, Back and Right Profile Master Plates */}
                {(
                  [
                    [leftRef, HERO_TURNAROUND_ASSETS.leftProfile, 'Mrbiggs717o 8K Left Profile View'],
                    [backRef, HERO_TURNAROUND_ASSETS.backView, 'Mrbiggs717o 8K Back View'],
                    [rightRef, HERO_TURNAROUND_ASSETS.rightProfile, 'Mrbiggs717o 8K Right Profile View'],
                  ] as const
                ).map(([plateRef, src, alt]) => (
                  <img
                    key={alt}
                    ref={plateRef}
                    src={src}
                    alt={alt}
                    fetchPriority="low"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                    style={{
                      objectPosition: isMobileScreen ? '50% 6%' : '50% 10%',
                      opacity: 0,
                      visibility: 'hidden',
                      zIndex: 1,
                      transform: 'none',
                      backfaceVisibility: 'hidden',
                      imageRendering: 'auto',
                    }}
                  />
                ))}
              </>
            )}

            {/* Smooth 360° Scroll-Scrubbed Video Layer (Deferred until after front plate load) */}
            <div
              ref={videoLayerRef}
              className="absolute inset-0 w-full h-full pointer-events-none"
              style={{
                opacity: allowVideoArc ? 1 : 0,
                visibility: allowVideoArc ? 'visible' : 'hidden',
                zIndex: 2,
                transform: 'none',
                backfaceVisibility: 'hidden',
              }}
            >
              {showVideoElement && (
                <video
                  ref={videoRef}
                  src={videoSrc}
                  poster={HERO_TURNAROUND_ASSETS.frontPoster}
                  muted
                  playsInline
                  controls={false}
                  aria-hidden="true"
                  tabIndex={-1}
                  preload={videoActive ? 'auto' : 'none'}
                  disablePictureInPicture
                  disableRemotePlayback
                  onLoadedMetadata={onVideoMetadata}
                  onLoadedData={onVideoReady}
                  onCanPlay={onVideoReady}
                  onPlaying={onVideoPlaying}
                  onSeeked={onSeeked}
                  className="w-full h-full object-cover pointer-events-none select-none"
                  style={{
                    objectPosition: isMobileScreen ? '50% 6%' : '50% 10%',
                    backgroundColor: 'transparent',
                  }}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    );
  })
);
