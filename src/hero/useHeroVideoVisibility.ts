import { useEffect, type RefObject } from 'react';
import type { HeroStage } from './useHeroStageState';

export interface HeroVideoVisibilityDeps {
  effectivePosterOnly: boolean;
  mobileVideoReady: boolean;
  smoothedVelocityRef: RefObject<number>;
  touchVelocityRef: RefObject<number>;
}

export function useHeroVideoVisibility(hero: HeroStage, deps: HeroVideoVisibilityDeps) {
  const {
    angleVelocityRef,
    heroSectionRef,
    isHeroInViewportRef,
    isMobileScreen,
    isSeekingRef,
    scrollChaseVelRef,
    scrollMomentumRef,
    seekTimeoutRef,
    setIsHeroInViewport,
    videoActive,
    videoRef,
  } = hero;
  const {
    effectivePosterOnly,
    mobileVideoReady,
    smoothedVelocityRef,
    touchVelocityRef,
  } = deps;

  // Keep video properties primed on mount/mode change without eagerly downloading the entire video up front
  useEffect(() => {
    if (effectivePosterOnly) return;
    if (isMobileScreen && !mobileVideoReady && !videoActive) return;
    const video = videoRef.current;
    if (!video) return;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.preload = videoActive ? 'auto' : 'none';
  }, [isMobileScreen, mobileVideoReady, effectivePosterOnly, videoActive]);

  useEffect(() => {
    const videoEl = videoRef.current;
    const heroEl = heroSectionRef.current;
    const intersectionState = new Map<Element, boolean>();

    const pauseHeroVideoWork = () => {
      const video = videoRef.current;
      if (video && !video.paused) {
        try {
          video.pause();
        } catch (_) {}
      }
      if (seekTimeoutRef.current) {
        clearTimeout(seekTimeoutRef.current);
        seekTimeoutRef.current = null;
      }
      isSeekingRef.current = false;
      touchVelocityRef.current = 0;
      angleVelocityRef.current = 0;
      smoothedVelocityRef.current = 0;
      scrollMomentumRef.current = 0;
      scrollChaseVelRef.current = 0;
    };

    const syncHeroVisibility = () => {
      const isTabVisible = typeof document === 'undefined' || !document.hidden;
      const anyIntersecting =
        intersectionState.size === 0 ||
        Array.from(intersectionState.values()).some((inView) => inView);
      const nextInViewport = isTabVisible && anyIntersecting;

      if (isHeroInViewportRef.current !== nextInViewport) {
        isHeroInViewportRef.current = nextInViewport;
        setIsHeroInViewport(nextInViewport);
      }
      if (!nextInViewport) {
        pauseHeroVideoWork();
      }
    };

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            intersectionState.set(
              entry.target,
              entry.isIntersecting || entry.intersectionRatio > 0
            );
          }
          syncHeroVisibility();
        },
        {
          root: null,
          threshold: [0, 0.01],
        }
      );

      if (videoEl) observer.observe(videoEl);
      if (heroEl) observer.observe(heroEl);
    }

    const handleVisibilityChange = () => {
      syncHeroVisibility();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (observer) {
        observer.disconnect();
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);
}
