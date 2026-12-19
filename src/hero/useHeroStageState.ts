import { useRef, useState, useCallback } from 'react';
import { HeroTurntableStageHandle, HERO_START_ANGLE_DEG } from '../components/HeroTurntableStage';
import { HERO_FRONT_OFFSET } from './heroConstants';
import { playIpodSound } from '../utils/ipodSounds';

export function useHeroStageState() {
  const heroSectionRef = useRef<HTMLElement | null>(null);
  const heroStageRef = useRef<HeroTurntableStageHandle | null>(null);
  const heroScrimRef = useRef<HTMLDivElement | null>(null);
  const heroForegroundRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const heroAngleDegRef = useRef<number>(HERO_START_ANGLE_DEG);
  const angleVelocityRef = useRef<number>(0);
  const targetTimeRef = useRef<number>(HERO_FRONT_OFFSET);
  const isSeekingRef = useRef<boolean>(false);
  const lastSeekStartedAtRef = useRef<number>(0);
  const seekTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unlockGuardTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isHeroInViewport, setIsHeroInViewport] = useState<boolean>(true);
  const isHeroInViewportRef = useRef<boolean>(true);

  const [videoActive, setVideoActive] = useState(false);
  const videoActiveRef = useRef<boolean>(false);

  const [heroScrollOpacity, setHeroScrollOpacity] = useState<number>(1);
  const heroScrollOpacityRef = useRef<number>(1);
  const [heroZoom, setHeroZoom] = useState<number>(1);
  const heroZoomRef = useRef<number>(1);
  const heroPanRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const scrollMomentumRef = useRef<number>(0);
  const scrollChaseVelRef = useRef<number>(0);
  const scrollCoastOffsetRef = useRef<number>(HERO_START_ANGLE_DEG);
  const unwrappedHeroAngleRef = useRef<number>(HERO_START_ANGLE_DEG);
  const lastScrollSampleAtRef = useRef<number>(0);
  const scrollTargetAngleRef = useRef<number | null>(null);
  const dragTargetAngleRef = useRef<number | null>(null);
  const scrollBaseAngleOffsetRef = useRef<number>(HERO_START_ANGLE_DEG);
  const lastScrollProgressDegRef = useRef<number>(0);

  const [isMobileScreen, setIsMobileScreen] = useState<boolean>(() => {
    return typeof window !== 'undefined' && window.innerWidth < 768;
  });
  const isMobileScreenRef = useRef<boolean>(isMobileScreen);

  const clampHeroPan = useCallback((x: number, y: number, scale: number) => {
    if (scale <= 1.01 || typeof window === 'undefined') {
      return { x: 0, y: 0 };
    }
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const stageW = vw < 768 ? vw : Math.min(vw, (vh * 1080) / 1608);
    const stageH = vw < 768 ? vh : Math.min(vh, (vw * 1608) / 1080);
    const maxX = Math.max(0, (stageW * (scale - 1)) * 0.5);
    const maxY = Math.max(0, (stageH * (scale - 1)) * 0.5);
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  }, []);

  const applyHeroZoom = useCallback(
    (nextScaleRaw: number, nextPanX: number, nextPanY: number, immediate = false) => {
      const nextScale =
        nextScaleRaw <= 1.03 ? 1 : Math.max(1, Math.min(3.5, Number(nextScaleRaw.toFixed(3))));
      const clamped = clampHeroPan(nextPanX, nextPanY, nextScale);
      heroZoomRef.current = nextScale;
      heroPanRef.current = clamped;
      heroStageRef.current?.setZoomTransform(nextScale, clamped.x, clamped.y, immediate);

      const displayScale = nextScale <= 1.03 ? 1 : Math.round(nextScale * 10) / 10;
      setHeroZoom((prev) => (Math.abs(prev - displayScale) >= 0.05 ? displayScale : prev));

      // Gently clear foreground text & scrim while inspecting zoomed-in 1080p hero specs
      const isZoomed = nextScale > 1.05;
      const baseOpacity = heroScrollOpacityRef.current;
      const targetOpacity = isZoomed ? 0.04 : baseOpacity;
      if (heroScrimRef.current) {
        heroScrimRef.current.style.opacity = targetOpacity.toFixed(3);
      }
      if (heroForegroundRef.current) {
        heroForegroundRef.current.style.opacity = targetOpacity.toFixed(3);
        heroForegroundRef.current.style.pointerEvents = targetOpacity < 0.15 ? 'none' : 'auto';
      }
    },
    [clampHeroPan]
  );

  const resetHeroZoom = useCallback(() => {
    applyHeroZoom(1, 0, 0, false);
  }, [applyHeroZoom]);

  const focusHeroSpecsZoom = useCallback(
    (focusClientX?: number, focusClientY?: number) => {
      if (heroZoomRef.current > 1.15) {
        playIpodSound('menu');
        applyHeroZoom(1, 0, 0, false);
        return;
      }
      playIpodSound('select');
      const targetScale = 2.4;
      if (
        typeof focusClientX === 'number' &&
        typeof focusClientY === 'number' &&
        typeof window !== 'undefined'
      ) {
        const cx = window.innerWidth * 0.5;
        const cy = window.innerHeight * 0.5;
        const panX = (cx - focusClientX) * (targetScale - 1);
        const panY = (cy - focusClientY) * (targetScale - 1);
        applyHeroZoom(targetScale, panX, panY, false);
      } else {
        // One-tap Specs preset centers cleanly on the upper-center glasses/portrait detail zone
        const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
        applyHeroZoom(targetScale, 0, Math.round(vh * 0.24), false);
      }
    },
    [applyHeroZoom]
  );

  const stepHeroZoom = useCallback(
    (delta: number) => {
      const current = heroZoomRef.current;
      const next = Math.max(1, Math.min(3.5, Number((current + delta).toFixed(2))));
      if (Math.abs(next - current) < 0.01) return;
      playIpodSound('click', { dir: delta > 0 ? 1 : -1 });
      if (next <= 1.03) {
        applyHeroZoom(1, 0, 0, false);
        return;
      }
      if (current <= 1.03 && delta > 0) {
        // Zooming in from 1.0x biases gently toward the upper portrait/specs area
        const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
        applyHeroZoom(next, 0, Math.round(vh * 0.14 * (next - 1)), false);
        return;
      }
      const ratio = (next - 1) / Math.max(0.05, current - 1);
      applyHeroZoom(next, heroPanRef.current.x * ratio, heroPanRef.current.y * ratio, false);
    },
    [applyHeroZoom]
  );

  return {
    heroSectionRef,
    heroStageRef,
    heroScrimRef,
    heroForegroundRef,
    videoRef,
    heroAngleDegRef,
    angleVelocityRef,
    targetTimeRef,
    isSeekingRef,
    lastSeekStartedAtRef,
    seekTimeoutRef,
    unlockGuardTimerRef,
    isHeroInViewport,
    setIsHeroInViewport,
    isHeroInViewportRef,
    videoActive,
    setVideoActive,
    videoActiveRef,
    heroScrollOpacity,
    setHeroScrollOpacity,
    heroScrollOpacityRef,
    heroZoom,
    setHeroZoom,
    heroZoomRef,
    heroPanRef,
    scrollMomentumRef,
    scrollChaseVelRef,
    scrollCoastOffsetRef,
    unwrappedHeroAngleRef,
    lastScrollSampleAtRef,
    scrollTargetAngleRef,
    dragTargetAngleRef,
    scrollBaseAngleOffsetRef,
    lastScrollProgressDegRef,
    isMobileScreen,
    setIsMobileScreen,
    isMobileScreenRef,
    clampHeroPan,
    applyHeroZoom,
    resetHeroZoom,
    focusHeroSpecsZoom,
    stepHeroZoom,
  };
}

export type HeroStage = ReturnType<typeof useHeroStageState>;
