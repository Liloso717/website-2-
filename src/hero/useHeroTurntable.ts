import {
  useCallback,
  useRef,
  useState,
  useEffect,
  type RefObject,
} from 'react';
import {
  HERO_VIDEO_DURATION,
  angleToHeroVideoTime,
  HERO_START_ANGLE_DEG,
  normalizeHeroAngle,
} from '../components/HeroTurntableStage';
import { HeroPaparazziOverlayHandle } from '../components/HeroPaparazziOverlay';
import type { ModalType, PendingBooking } from '../types';
import type { HeroStage } from './useHeroStageState';

export interface HeroTurntableDeps {
  activateVideoOnce: () => void;
  activeModal: ModalType;
  activeModalRef: RefObject<ModalType>;
  effectivePosterOnlyRef: RefObject<boolean>;
  isUnlockingVideoRef: RefObject<boolean>;
  lastRotationSourceRef: RefObject<"scroll" | "manual">;
  lastUserInteractionRef: RefObject<number>;
  pendingBooking: PendingBooking | null;
  pendingBookingRef: RefObject<boolean>;
  prefersReducedMotion: boolean;
  smoothedVelocityRef: RefObject<number>;
  touchTargetTimeRef: RefObject<number>;
  touchVelocityRef: RefObject<number>;
  triggerHaptic: (pattern?: number | number[], minIntervalMs?: number) => void;
  triggerRotationDetentHaptic: (currentVideoTime: number, duration: number) => void;
  unlockListenerTask: (taskId: string) => Promise<void>;
  videoUnlockedRef: RefObject<boolean>;
  wakeTurntableLoopRef: RefObject<() => void>;
}

export function useHeroTurntable(hero: HeroStage, deps: HeroTurntableDeps) {
  const {
    angleVelocityRef,
    dragTargetAngleRef,
    heroAngleDegRef,
    heroStageRef,
    isHeroInViewport,
    isHeroInViewportRef,
    isMobileScreenRef,
    isSeekingRef,
    lastScrollProgressDegRef,
    lastSeekStartedAtRef,
    scrollBaseAngleOffsetRef,
    scrollChaseVelRef,
    scrollCoastOffsetRef,
    scrollMomentumRef,
    scrollTargetAngleRef,
    seekTimeoutRef,
    targetTimeRef,
    unlockGuardTimerRef,
    unwrappedHeroAngleRef,
    videoActiveRef,
    videoRef,
  } = hero;
  const {
    activateVideoOnce,
    activeModal,
    activeModalRef,
    effectivePosterOnlyRef,
    isUnlockingVideoRef,
    lastRotationSourceRef,
    lastUserInteractionRef,
    pendingBooking,
    pendingBookingRef,
    prefersReducedMotion,
    smoothedVelocityRef,
    touchTargetTimeRef,
    touchVelocityRef,
    triggerHaptic,
    triggerRotationDetentHaptic,
    unlockListenerTask,
    videoUnlockedRef,
    wakeTurntableLoopRef,
  } = deps;

  const attemptSeek = useCallback((preferFastSeek = false) => {
    if (effectivePosterOnlyRef.current) return;
    const video = videoRef.current;
    if (!video || video.readyState < 1) return;

    // Video layer is hidden behind 8K Left/Right plates from ~242° to 330° — skip decoder seeks completely
    const deg = heroAngleDegRef.current;
    if (deg > 242 && deg < 330) return;

    const dur =
      Number.isFinite(video.duration) && video.duration > 0.2
        ? video.duration
        : HERO_VIDEO_DURATION;
    const clampedTarget = Math.max(0.01, Math.min(dur - 0.05, targetTimeRef.current));

    // Behind Back plate (>= 330°), only pre-cue silently once back to 0.01s
    if (deg >= 330 && video.currentTime <= 0.08) return;

    if (!video.paused) {
      try {
        video.pause();
      } catch (_) {}
    }

    const now = performance.now();
    const seekStuck = now - lastSeekStartedAtRef.current > 160;
    if ((video.seeking || isSeekingRef.current) && !seekStuck) {
      if (!seekTimeoutRef.current) {
        seekTimeoutRef.current = setTimeout(() => {
          isSeekingRef.current = false;
          seekTimeoutRef.current = null;
          attemptSeek();
        }, 70);
      }
      return;
    }

    const minDelta = preferFastSeek ? 0.036 : 0.014;
    if (Math.abs(video.currentTime - clampedTarget) > minDelta) {
      isSeekingRef.current = true;
      lastSeekStartedAtRef.current = now;
      if (seekTimeoutRef.current) {
        clearTimeout(seekTimeoutRef.current);
        seekTimeoutRef.current = null;
      }
      seekTimeoutRef.current = setTimeout(() => {
        isSeekingRef.current = false;
        seekTimeoutRef.current = null;
      }, 140);

      try {
        if (
          preferFastSeek &&
          typeof (video as HTMLVideoElement & { fastSeek?: (time: number) => void }).fastSeek === 'function'
        ) {
          (video as HTMLVideoElement & { fastSeek: (time: number) => void }).fastSeek(clampedTarget);
        } else {
          video.currentTime = clampedTarget;
        }
      } catch (_) {
        isSeekingRef.current = false;
      }
    }
  }, []);

  const handleSeeked = useCallback(() => {
    isSeekingRef.current = false;
    activateVideoOnce();
    if (seekTimeoutRef.current) {
      clearTimeout(seekTimeoutRef.current);
      seekTimeoutRef.current = null;
    }
    if (!isHeroInViewportRef.current || effectivePosterOnlyRef.current) return;
    const deg = heroAngleDegRef.current;
    if (deg > 242 && deg < 330) return;
    const video = videoRef.current;
    if (video && Math.abs(video.currentTime - targetTimeRef.current) > 0.02) {
      attemptSeek(false);
    }
  }, [attemptSeek, activateVideoOnce]);

  const handleHeroVideoMetadata = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const nextTime = angleToHeroVideoTime(heroAngleDegRef.current, video.duration);
    targetTimeRef.current = nextTime;
    touchTargetTimeRef.current = nextTime;
    attemptSeek();
  }, [attemptSeek]);

  const handleHeroVideoReady = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    activateVideoOnce();
    if (!video.paused) {
      try {
        video.pause();
      } catch (_) {}
      videoUnlockedRef.current = true;
      isUnlockingVideoRef.current = false;
    }
    attemptSeek();
    if (
      autoSpin360Ref.current &&
      isHeroInViewportRef.current &&
      !activeModalRef.current &&
      !pendingBookingRef.current
    ) {
      wakeTurntableLoopRef.current();
    }
  }, [activateVideoOnce, attemptSeek]);

  const handleHeroVideoPlaying = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    videoUnlockedRef.current = true;
    isUnlockingVideoRef.current = false;
    if (unlockGuardTimerRef.current) {
      clearTimeout(unlockGuardTimerRef.current);
      unlockGuardTimerRef.current = null;
    }
    try {
      video.pause();
    } catch (_) {}
    activateVideoOnce();
    attemptSeek();
  }, [activateVideoOnce, attemptSeek]);

  // Call ONLY from real user gestures (touchstart/touchend/mousedown/keydown) so iOS Safari unlocks hardware decoding
  const unlockVideoDecoder = useCallback(() => {
    if (effectivePosterOnlyRef.current) return;
    const video = videoRef.current;
    if (!video) return;

    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.volume = 0;

    if (video.readyState === 0) {
      try {
        video.load();
      } catch (_) {}
    }

    if (videoUnlockedRef.current || isUnlockingVideoRef.current) {
      attemptSeek();
      return;
    }

    isUnlockingVideoRef.current = true;
    if (unlockGuardTimerRef.current) {
      clearTimeout(unlockGuardTimerRef.current);
    }
    unlockGuardTimerRef.current = setTimeout(() => {
      isUnlockingVideoRef.current = false;
      unlockGuardTimerRef.current = null;
    }, 350);

    try {
      const playPromise = video.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            videoUnlockedRef.current = true;
            isUnlockingVideoRef.current = false;
            if (unlockGuardTimerRef.current) {
              clearTimeout(unlockGuardTimerRef.current);
              unlockGuardTimerRef.current = null;
            }
            try {
              video.pause();
            } catch (_) {}
            activateVideoOnce();
            attemptSeek();
          })
          .catch(() => {
            // Do NOT mark videoUnlockedRef = true on failure so a subsequent real touch can still unlock
            isUnlockingVideoRef.current = false;
            if (unlockGuardTimerRef.current) {
              clearTimeout(unlockGuardTimerRef.current);
              unlockGuardTimerRef.current = null;
            }
            attemptSeek();
          });
      } else {
        isUnlockingVideoRef.current = false;
        videoUnlockedRef.current = true;
        try {
          video.pause();
        } catch (_) {}
        activateVideoOnce();
        attemptSeek();
      }
    } catch (_) {
      isUnlockingVideoRef.current = false;
      attemptSeek();
    }
  }, [activateVideoOnce, attemptSeek]);

  const autoSpin360Ref = useRef<boolean>(false);
  const isDraggingHeroRef = useRef<boolean>(false);
  const autoSpinResumeAtRef = useRef<number>(0);
  const [isRotatingHeroMobile, setIsRotatingHeroMobile] = useState<boolean>(false);
  const isRotatingHeroMobileRef = useRef<boolean>(false);
  const heroRotateClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [paparazziEnabled, setPaparazziEnabled] = useState<boolean>(true);
  const paparazziEnabledRef = useRef<boolean>(true);
  const paparazziRef = useRef<HeroPaparazziOverlayHandle | null>(null);
  const lastPaparazziQuadrantRef = useRef<number>(
    Math.floor(((HERO_START_ANGLE_DEG + 45) % 360) / 90)
  );
  const lastTurnFlashAtRef = useRef<number>(0);

  useEffect(() => {
    paparazziEnabledRef.current = paparazziEnabled;
  }, [paparazziEnabled]);

  useEffect(() => {
    return () => {
      if (heroRotateClearTimerRef.current) {
        clearTimeout(heroRotateClearTimerRef.current);
      }
    };
  }, []);

  const pulseMobileHeroRotation = useCallback(() => {
    if (!isMobileScreenRef.current) return;
    if (!isRotatingHeroMobileRef.current) {
      isRotatingHeroMobileRef.current = true;
      setIsRotatingHeroMobile(true);
    }
    if (heroRotateClearTimerRef.current) {
      clearTimeout(heroRotateClearTimerRef.current);
    }
    heroRotateClearTimerRef.current = setTimeout(() => {
      isRotatingHeroMobileRef.current = false;
      setIsRotatingHeroMobile(false);
      heroRotateClearTimerRef.current = null;
    }, 1800);
  }, []);

  const syncHeroAngleImmediate = useCallback(
    (nextRawDeg: number) => {
      const normalizedDeg = normalizeHeroAngle(nextRawDeg);
      heroAngleDegRef.current = normalizedDeg;
      // Direct 60–120fps GPU DOM update (zero React re-renders)
      heroStageRef.current?.syncAngle(normalizedDeg, videoActiveRef.current);

      const nextVideoTime = angleToHeroVideoTime(
        normalizedDeg,
        videoRef.current?.duration
      );
      targetTimeRef.current = nextVideoTime;
      touchTargetTimeRef.current = nextVideoTime;

      const now = performance.now();

      // Subtle red-carpet flash pop when rotating into a new 90° turnaround angle
      const quadrant = Math.floor(((normalizedDeg + 45) % 360) / 90);
      if (quadrant !== lastPaparazziQuadrantRef.current) {
        lastPaparazziQuadrantRef.current = quadrant;
        if (
          paparazziEnabledRef.current &&
          isHeroInViewportRef.current &&
          !activeModalRef.current &&
          !pendingBookingRef.current &&
          now - lastTurnFlashAtRef.current >= 650
        ) {
          lastTurnFlashAtRef.current = now;
          paparazziRef.current?.triggerFlash({
            intensity: 0.86,
          });
        }
      }
    },
    []
  );

  const toggleAutoSpin360 = useCallback(() => {
    const next = !autoSpin360Ref.current;
    autoSpin360Ref.current = next;
    if (next) {
      autoSpinResumeAtRef.current = 0;
      isHeroInViewportRef.current = true;
      unlockVideoDecoder();
      activateVideoOnce();
      wakeTurntableLoopRef.current();
      unlockListenerTask('spin_360').catch(() => {});
    }
    triggerHaptic(10);
  }, [unlockVideoDecoder, activateVideoOnce, triggerHaptic, unlockListenerTask]);

  const setHeroAngleDegrees = useCallback(
    (degrees: number) => {
      isHeroInViewportRef.current = true;
      lastUserInteractionRef.current = performance.now();
      pulseMobileHeroRotation();
      unlockVideoDecoder();
      lastRotationSourceRef.current = 'manual';
      angleVelocityRef.current = 0;
      touchVelocityRef.current = 0;
      smoothedVelocityRef.current = 0;
      autoSpinResumeAtRef.current = performance.now() + 900;

      scrollTargetAngleRef.current = null;
      dragTargetAngleRef.current = null;
      scrollMomentumRef.current = 0;
      scrollChaseVelRef.current = 0;
      unwrappedHeroAngleRef.current = degrees;
      scrollCoastOffsetRef.current = degrees - lastScrollProgressDegRef.current;
      syncHeroAngleImmediate(degrees);
      scrollBaseAngleOffsetRef.current = normalizeHeroAngle(
        heroAngleDegRef.current - lastScrollProgressDegRef.current
      );

      triggerHaptic(8, 35);
      activateVideoOnce();
      attemptSeek();
      wakeTurntableLoopRef.current();
      unlockListenerTask('spin_360').catch(() => {});
    },
    [
      attemptSeek,
      unlockVideoDecoder,
      activateVideoOnce,
      triggerHaptic,
      unlockListenerTask,
      syncHeroAngleImmediate,
      pulseMobileHeroRotation,
    ]
  );

  const rotateSubject = useCallback(
    (secondsDelta: number) => {
      isHeroInViewportRef.current = true;
      lastUserInteractionRef.current = performance.now();
      pulseMobileHeroRotation();
      unlockVideoDecoder();
      lastRotationSourceRef.current = 'manual';

      // Convert keyboard/step turn into degrees + gentle inertial momentum
      const deltaDeg = secondsDelta * 25;
      angleVelocityRef.current = deltaDeg * 0.088;
      touchVelocityRef.current = angleVelocityRef.current;

      scrollTargetAngleRef.current = null;
      dragTargetAngleRef.current = null;
      scrollMomentumRef.current = 0;
      scrollChaseVelRef.current = 0;
      const stepped = unwrappedHeroAngleRef.current + deltaDeg * 0.45;
      unwrappedHeroAngleRef.current = stepped;
      scrollCoastOffsetRef.current = stepped - lastScrollProgressDegRef.current;
      syncHeroAngleImmediate(stepped);
      scrollBaseAngleOffsetRef.current = normalizeHeroAngle(
        heroAngleDegRef.current - lastScrollProgressDegRef.current
      );

      triggerHaptic(10, 45);
      activateVideoOnce();
      attemptSeek();
      wakeTurntableLoopRef.current();
      unlockListenerTask('spin_360').catch(() => {});
    },
    [
      attemptSeek,
      unlockVideoDecoder,
      activateVideoOnce,
      triggerHaptic,
      unlockListenerTask,
      syncHeroAngleImmediate,
      pulseMobileHeroRotation,
    ]
  );

  useEffect(() => {
    let rafId = 0;
    let lastFrameAt = 0;
    let lastVideoSeekAt = 0;

    // Cinematic slow-motion 360° studio showcase speed (~0.22°/frame ≈ 13.2°/s, ~27s per full orbit)
    const SLOW_MOTION_SPIN_VEL = 0.22;

    // Non-linear physical flywheel decay:
    // 1. Quadratic viscous drag at high flick speeds gives fast spins weighty resistance
    // 2. High mid-range rotational inertia lets 360° glides carry naturally
    // 3. Stribeck / Coulomb low-speed settling friction tapers smoothly into rest or slow-motion
    const decayTurntableVelocity = (
      vel: number,
      dtScale: number,
      opts?: {
        peakSpeed?: number;
        baseRetention?: number;
        highSpeedDragMax?: number;
        lowSpeedKnee?: number;
        lowSpeedDragMax?: number;
        stopThreshold?: number;
      }
    ): number => {
      const peakSpeed = opts?.peakSpeed ?? 7.5;
      const baseRetention = opts?.baseRetention ?? 0.964;
      const highSpeedDragMax = opts?.highSpeedDragMax ?? 0.044;
      const lowSpeedKnee = opts?.lowSpeedKnee ?? 0.65;
      const lowSpeedDragMax = opts?.lowSpeedDragMax ?? 0.024;
      const stopThreshold = opts?.stopThreshold ?? 0.014;

      const speed = Math.abs(vel);
      if (speed <= stopThreshold) return 0;

      const speedNorm = Math.min(1, speed / peakSpeed);
      const highSpeedDrag = highSpeedDragMax * Math.pow(speedNorm, 1.45);

      const lowSpeedRatio = Math.min(1, speed / lowSpeedKnee);
      const lowSpeedSettlingDrag = lowSpeedDragMax * Math.pow(1 - lowSpeedRatio, 2);

      const effectiveRetention = Math.max(
        0.84,
        Math.min(0.974, baseRetention - highSpeedDrag - lowSpeedSettlingDrag)
      );
      const nextVel = vel * Math.pow(effectiveRetention, dtScale);
      return Math.abs(nextVel) <= stopThreshold ? 0 : nextVel;
    };

    const syncManualOffset = (currentDeg: number) => {
      scrollTargetAngleRef.current = null;
      scrollMomentumRef.current = 0;
      scrollChaseVelRef.current = 0;
      unwrappedHeroAngleRef.current = currentDeg;
      scrollCoastOffsetRef.current = currentDeg - lastScrollProgressDegRef.current;
      scrollBaseAngleOffsetRef.current = normalizeHeroAngle(
        currentDeg - lastScrollProgressDegRef.current
      );
    };

    const tickDamping = (now: number) => {
      rafId = 0;
      if (
        (typeof document !== 'undefined' && document.hidden) ||
        !isHeroInViewportRef.current ||
        activeModalRef.current ||
        pendingBookingRef.current
      ) {
        lastFrameAt = 0;
        return;
      }

      // True refresh-rate-independent delta (accurate across 60Hz, 120Hz, 144Hz, and 240Hz displays)
      const dtSec =
        lastFrameAt > 0
          ? Math.min(0.05, Math.max(0.002, (now - lastFrameAt) * 0.001))
          : 1 / 60;
      const dtScale = dtSec * 60;
      lastFrameAt = now;

      let scrollChaseActive = false;
      let activeAngularSpeed = 0;
      const hasScrollMotion =
        scrollTargetAngleRef.current !== null ||
        Math.abs(scrollMomentumRef.current) > 0.012 ||
        Math.abs(scrollChaseVelRef.current) > 0.012;

      if (isDraggingHeroRef.current) {
        // Coalesce raw pointermove events into display-synced exponential damping for butter-smooth drag
        smoothedVelocityRef.current = 0;
        const targetDragDeg = dragTargetAngleRef.current;
        if (targetDragDeg !== null) {
          const currentUnwrapped = unwrappedHeroAngleRef.current;
          const diff = targetDragDeg - currentUnwrapped;
          if (Math.abs(diff) > 0.01) {
            const dragAlpha = 1 - Math.exp(-32 * dtSec);
            const nextUnwrapped =
              Math.abs(diff) < 0.05 ? targetDragDeg : currentUnwrapped + diff * dragAlpha;
            activeAngularSpeed = Math.abs((nextUnwrapped - currentUnwrapped) / Math.max(0.1, dtScale));
            unwrappedHeroAngleRef.current = nextUnwrapped;
            scrollCoastOffsetRef.current = nextUnwrapped - lastScrollProgressDegRef.current;
            scrollBaseAngleOffsetRef.current = normalizeHeroAngle(
              nextUnwrapped - lastScrollProgressDegRef.current
            );
            syncHeroAngleImmediate(nextUnwrapped);
          }
        }
      } else if (hasScrollMotion) {
        // Velocity-based dampening with non-linear decay: fast scrolls impart weighted coasting
        // momentum that sheds excess speed gracefully and settles smoothly.
        if (Math.abs(scrollMomentumRef.current) > 0.012) {
          const momentumStep = scrollMomentumRef.current * dtScale;
          scrollCoastOffsetRef.current += momentumStep;
          const baseTarget =
            scrollTargetAngleRef.current !== null
              ? scrollTargetAngleRef.current
              : unwrappedHeroAngleRef.current;
          scrollTargetAngleRef.current = baseTarget + momentumStep;

          scrollMomentumRef.current = decayTurntableVelocity(scrollMomentumRef.current, dtScale, {
            peakSpeed: 2.6,
            baseRetention: 0.952,
            highSpeedDragMax: 0.038,
            lowSpeedKnee: 0.45,
            lowSpeedDragMax: 0.02,
            stopThreshold: 0.012,
          });
          scrollChaseActive = true;
        }

        const currentUnwrapped = unwrappedHeroAngleRef.current;
        const targetUnwrapped =
          scrollTargetAngleRef.current !== null ? scrollTargetAngleRef.current : currentUnwrapped;
        const diff = targetUnwrapped - currentUnwrapped;

        if (
          Math.abs(diff) <= 0.08 &&
          Math.abs(scrollMomentumRef.current) <= 0.012 &&
          Math.abs(scrollChaseVelRef.current) <= 0.015
        ) {
          unwrappedHeroAngleRef.current = targetUnwrapped;
          scrollChaseVelRef.current = 0;
          scrollTargetAngleRef.current = null;
          smoothedVelocityRef.current = 0;
          syncHeroAngleImmediate(targetUnwrapped);
        } else {
          // Critically-damped velocity tracking so angular speed ramps up smoothly and
          // tapers asymptotically to zero with zero snap or bounce-back.
          const positionAlpha = 1 - Math.exp(-0.115 * dtScale);
          const desiredStep = diff * positionAlpha;
          const velBlend = 1 - Math.exp(-0.24 * dtScale);
          scrollChaseVelRef.current += (desiredStep - scrollChaseVelRef.current) * velBlend;
          const nextUnwrapped = currentUnwrapped + scrollChaseVelRef.current;
          activeAngularSpeed = Math.abs(scrollChaseVelRef.current / Math.max(0.1, dtScale));
          unwrappedHeroAngleRef.current = nextUnwrapped;
          syncHeroAngleImmediate(nextUnwrapped);
          scrollChaseActive = true;
        }
      } else if (Math.abs(angleVelocityRef.current) > 0.014) {
        // Weighted non-linear drag/flick momentum — takes priority over ambient spin
        activeAngularSpeed = Math.abs(angleVelocityRef.current);
        const nextUnwrapped = unwrappedHeroAngleRef.current + angleVelocityRef.current * dtScale;
        syncHeroAngleImmediate(nextUnwrapped);
        syncManualOffset(nextUnwrapped);
        triggerRotationDetentHaptic(heroAngleDegRef.current, 360);

        const nextVel = decayTurntableVelocity(angleVelocityRef.current, dtScale);

        if (autoSpin360Ref.current && nextVel > 0 && nextVel <= SLOW_MOTION_SPIN_VEL) {
          // Seamless handoff: clockwise flick melts straight into slow-motion showcase orbit
          smoothedVelocityRef.current = nextVel;
          angleVelocityRef.current = 0;
          touchVelocityRef.current = 0;
          autoSpinResumeAtRef.current = 0;
        } else {
          angleVelocityRef.current = nextVel;
          touchVelocityRef.current = nextVel;
          if (nextVel === 0 && autoSpin360Ref.current) {
            smoothedVelocityRef.current = 0;
            autoSpinResumeAtRef.current = now + 700;
          }
        }
      } else if (autoSpin360Ref.current) {
        if (now >= autoSpinResumeAtRef.current) {
          // Smooth ease-in to continuous slow-motion 360° turntable rotation
          smoothedVelocityRef.current +=
            (SLOW_MOTION_SPIN_VEL - smoothedVelocityRef.current) * (1 - Math.exp(-0.048 * dtScale));
          activeAngularSpeed = Math.abs(smoothedVelocityRef.current);
          const nextUnwrapped =
            unwrappedHeroAngleRef.current + smoothedVelocityRef.current * dtScale;
          syncHeroAngleImmediate(nextUnwrapped);
          syncManualOffset(nextUnwrapped);
        } else {
          smoothedVelocityRef.current = 0;
        }
      } else {
        angleVelocityRef.current = 0;
        touchVelocityRef.current = 0;
        smoothedVelocityRef.current = 0;
        scrollMomentumRef.current = 0;
        scrollChaseVelRef.current = 0;
        syncHeroAngleImmediate(heroAngleDegRef.current);
      }

      // Match 30fps H.264 stream cadence without per-frame layout reads (zero redundant decoder seeks)
      const video = videoRef.current;
      const deg = heroAngleDegRef.current;
      const videoVisibleOrPreCue = deg <= 242 || deg >= 330;
      const preferFastSeek = activeAngularSpeed > 1.8;
      const seekIntervalMs = isMobileScreenRef.current
        ? (preferFastSeek ? 50 : 42)
        : (preferFastSeek ? 40 : 33);
      const minSeekDelta = preferFastSeek ? 0.036 : 0.016;
      if (
        videoVisibleOrPreCue &&
        video &&
        video.readyState >= 1 &&
        now - lastVideoSeekAt >= seekIntervalMs
      ) {
        if (Math.abs(video.currentTime - targetTimeRef.current) > minSeekDelta) {
          lastVideoSeekAt = now;
          attemptSeek(preferFastSeek);
        }
      }

      const stillMoving =
        isDraggingHeroRef.current ||
        scrollChaseActive ||
        autoSpin360Ref.current ||
        Math.abs(angleVelocityRef.current) > 0.014;

      if (stillMoving) {
        rafId = requestAnimationFrame(tickDamping);
      } else {
        lastFrameAt = 0;
      }
    };

    const wakeLoop = () => {
      if (!rafId) {
        lastFrameAt = 0;
        rafId = requestAnimationFrame(tickDamping);
      }
    };

    wakeTurntableLoopRef.current = wakeLoop;

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      wakeTurntableLoopRef.current = () => {};
    };
  }, [attemptSeek, triggerRotationDetentHaptic, syncHeroAngleImmediate]);

  useEffect(() => {
    if (prefersReducedMotion) {
      autoSpin360Ref.current = false;
      return;
    }
    if (!activeModal && !pendingBooking && isHeroInViewport && autoSpin360Ref.current) {
      activateVideoOnce();
      wakeTurntableLoopRef.current();
    }
  }, [activeModal, pendingBooking, isHeroInViewport, prefersReducedMotion, activateVideoOnce]);

  // Passive user-gesture video decoder unlock on mobile (zero touch blocking — pure native vertical scroll)
  useEffect(() => {
    const handleGestureUnlock = () => {
      if (activeModalRef.current || pendingBookingRef.current) return;
      unlockVideoDecoder();
    };
    window.addEventListener('touchstart', handleGestureUnlock, { passive: true });
    window.addEventListener('touchend', handleGestureUnlock, { passive: true });
    return () => {
      window.removeEventListener('touchstart', handleGestureUnlock);
      window.removeEventListener('touchend', handleGestureUnlock);
    };
  }, [unlockVideoDecoder]);

  return {
    attemptSeek,
    autoSpin360Ref,
    autoSpinResumeAtRef,
    handleHeroVideoMetadata,
    handleHeroVideoPlaying,
    handleHeroVideoReady,
    handleSeeked,
    isDraggingHeroRef,
    isRotatingHeroMobile,
    paparazziEnabled,
    paparazziRef,
    pulseMobileHeroRotation,
    rotateSubject,
    setHeroAngleDegrees,
    setPaparazziEnabled,
    syncHeroAngleImmediate,
    toggleAutoSpin360,
    unlockVideoDecoder,
  };
}
