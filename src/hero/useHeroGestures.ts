import { useEffect, type RefObject } from 'react';
import type { ModalType } from '../types';
import type { HeroStage } from './useHeroStageState';

export interface HeroGesturesDeps {
  activateVideoOnce: () => void;
  activeModal: ModalType;
  activeModalRef: RefObject<ModalType>;
  attemptSeek: () => void;
  autoSpin360Ref: RefObject<boolean>;
  autoSpinResumeAtRef: RefObject<number>;
  isDraggingHeroRef: RefObject<boolean>;
  lastRotationSourceRef: RefObject<"scroll" | "manual">;
  lastUserInteractionRef: RefObject<number>;
  mainContainerRef: RefObject<HTMLDivElement | null>;
  pendingBookingRef: RefObject<boolean>;
  pulseMobileHeroRotation: () => void;
  smoothedVelocityRef: RefObject<number>;
  syncHeroAngleImmediate: (nextRawDeg: number) => void;
  touchVelocityRef: RefObject<number>;
  unlockListenerTask: (taskId: string) => Promise<void>;
  unlockVideoDecoder: () => void;
  wakeTurntableLoopRef: RefObject<() => void>;
}

export function useHeroGestures(hero: HeroStage, deps: HeroGesturesDeps) {
  const {
    angleVelocityRef,
    applyHeroZoom,
    dragTargetAngleRef,
    focusHeroSpecsZoom,
    heroForegroundRef,
    heroPanRef,
    heroScrimRef,
    heroScrollOpacityRef,
    heroSectionRef,
    heroZoomRef,
    isHeroInViewportRef,
    lastScrollProgressDegRef,
    lastScrollSampleAtRef,
    resetHeroZoom,
    scrollChaseVelRef,
    scrollCoastOffsetRef,
    scrollMomentumRef,
    scrollTargetAngleRef,
    setHeroScrollOpacity,
    unwrappedHeroAngleRef,
  } = hero;
  const {
    activateVideoOnce,
    activeModal,
    activeModalRef,
    autoSpin360Ref,
    autoSpinResumeAtRef,
    isDraggingHeroRef,
    lastRotationSourceRef,
    lastUserInteractionRef,
    mainContainerRef,
    pendingBookingRef,
    pulseMobileHeroRotation,
    smoothedVelocityRef,
    touchVelocityRef,
    unlockListenerTask,
    unlockVideoDecoder,
    wakeTurntableLoopRef,
  } = deps;

  // Reset hero zoom smoothly whenever a modal or drawer opens, or on Escape key
  useEffect(() => {
    if (activeModal && heroZoomRef.current > 1.03) {
      resetHeroZoom();
    }
  }, [activeModal, resetHeroZoom]);

  useEffect(() => {
    const onEscZoomReset = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !activeModalRef.current && heroZoomRef.current > 1.03) {
        resetHeroZoom();
      }
    };
    window.addEventListener('keydown', onEscZoomReset);
    return () => window.removeEventListener('keydown', onEscZoomReset);
  }, [resetHeroZoom]);

  // Interactive 360° drag/swipe-to-spin + 1080p Hero Specs Zoom & Pan (pinch, double-tap, drag-pan, Ctrl+wheel)
  useEffect(() => {
    const heroEl = heroSectionRef.current;
    if (!heroEl) return;

    let pointerId: number | null = null;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastY = 0;
    let lastMoveAt = 0;
    let isHorizontalDragging = false;
    let isZoomPanning = false;
    let decidedAxis = false;

    // Pinch-to-zoom & double-tap tracking
    let isPinching = false;
    let pinchStartDist = 0;
    let pinchStartScale = 1;
    let pinchStartPan = { x: 0, y: 0 };
    let pinchStartMid = { x: 0, y: 0 };
    let lastTapTime = 0;
    let lastTapX = 0;
    let lastTapY = 0;

    const isInteractiveTarget = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return false;
      return Boolean(
        target.closest(
          '[data-no-scrub], button, a, input, textarea, select, [role="button"], [role="dialog"]'
        )
      );
    };

    const onPointerDown = (e: PointerEvent) => {
      if (activeModalRef.current || pendingBookingRef.current) return;
      if (isPinching) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (isInteractiveTarget(e.target)) return;

      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      lastX = e.clientX;
      lastY = e.clientY;
      lastMoveAt = performance.now();

      // When zoomed in (> 1.05x), drag pans smoothly around the 1080p hero specs
      if (heroZoomRef.current > 1.05) {
        isZoomPanning = true;
        isHorizontalDragging = false;
        decidedAxis = true;
        isDraggingHeroRef.current = true;
        return;
      }

      isZoomPanning = false;
      isHorizontalDragging = e.pointerType === 'mouse';
      decidedAxis = e.pointerType === 'mouse';

      if (isHorizontalDragging) {
        // Grabbing the turntable with the mouse physically catches/steadies the platter
        isDraggingHeroRef.current = true;
        dragTargetAngleRef.current = unwrappedHeroAngleRef.current;
        angleVelocityRef.current = 0;
        touchVelocityRef.current = 0;
        smoothedVelocityRef.current = 0;
        scrollTargetAngleRef.current = null;
        scrollMomentumRef.current = 0;
        scrollChaseVelRef.current = 0;
      }

      unlockVideoDecoder();
      activateVideoOnce();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isPinching) return;
      if (pointerId === null || e.pointerId !== pointerId) return;
      if (activeModalRef.current || pendingBookingRef.current) {
        pointerId = null;
        isZoomPanning = false;
        isDraggingHeroRef.current = false;
        dragTargetAngleRef.current = null;
        return;
      }

      // Smooth 1:1 pan when zoomed in on hero specs
      if (isZoomPanning) {
        const dxPan = e.clientX - lastX;
        const dyPan = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        if (Math.abs(dxPan) < 0.2 && Math.abs(dyPan) < 0.2) return;
        applyHeroZoom(
          heroZoomRef.current,
          heroPanRef.current.x + dxPan,
          heroPanRef.current.y + dyPan,
          true
        );
        return;
      }

      const dxTotal = e.clientX - startX;
      const dyTotal = e.clientY - startY;

      if (!decidedAxis) {
        if (Math.hypot(dxTotal, dyTotal) < 7) return;
        decidedAxis = true;
        // Let vertical finger swipes scroll natively; capture horizontal swipes to spin 360°
        isHorizontalDragging = Math.abs(dxTotal) > Math.abs(dyTotal) * 1.1;
        if (!isHorizontalDragging) {
          pointerId = null;
          isDraggingHeroRef.current = false;
          dragTargetAngleRef.current = null;
          return;
        }
        isDraggingHeroRef.current = true;
        dragTargetAngleRef.current = unwrappedHeroAngleRef.current;
        angleVelocityRef.current = 0;
        touchVelocityRef.current = 0;
        smoothedVelocityRef.current = 0;
      }

      if (!isHorizontalDragging) return;

      const now = performance.now();
      const dx = e.clientX - lastX;
      const dt = Math.max(8, now - lastMoveAt);
      lastX = e.clientX;
      lastY = e.clientY;
      lastMoveAt = now;

      if (Math.abs(dx) < 0.25) return;

      // Natural turntable sensitivity: ~320px horizontal drag = full 360° rotation
      const degPerPx = window.innerWidth < 768 ? 0.85 : 0.62;
      const deltaDeg = dx * degPerPx;

      isHeroInViewportRef.current = true;
      lastUserInteractionRef.current = now;
      lastRotationSourceRef.current = 'manual';
      pulseMobileHeroRotation();

      scrollTargetAngleRef.current = null;
      scrollMomentumRef.current = 0;
      scrollChaseVelRef.current = 0;

      const baseDragDeg =
        dragTargetAngleRef.current !== null
          ? dragTargetAngleRef.current
          : unwrappedHeroAngleRef.current;
      dragTargetAngleRef.current = baseDragDeg + deltaDeg;

      // Weighted inertial velocity capture for smooth non-linear flywheel coast on release
      const instVel = Math.max(-8.2, Math.min(8.2, (deltaDeg / dt) * 16.67));
      angleVelocityRef.current = angleVelocityRef.current * 0.52 + instVel * 0.48;
      touchVelocityRef.current = angleVelocityRef.current;

      // Coalesce visual updates & video seeking into the display-synced rAF turntable loop
      wakeTurntableLoopRef.current();
    };

    const endDrag = (e: PointerEvent) => {
      if (pointerId === null || e.pointerId !== pointerId) return;
      const totalMove = Math.hypot(e.clientX - startX, e.clientY - startY);
      const wasZoomPan = isZoomPanning;
      const wasDragging = isHorizontalDragging && Math.abs(e.clientX - startX) > 6;
      const holdMs = performance.now() - lastMoveAt;
      pointerId = null;
      isZoomPanning = false;
      isHorizontalDragging = false;
      decidedAxis = false;
      isDraggingHeroRef.current = false;
      dragTargetAngleRef.current = null;

      // Double-tap touch gesture to toggle 2.4x 1080p Specs close-up
      if (e.pointerType === 'touch' && totalMove < 10 && !isPinching) {
        const now = performance.now();
        if (
          now - lastTapTime < 310 &&
          Math.hypot(e.clientX - lastTapX, e.clientY - lastTapY) < 42
        ) {
          lastTapTime = 0;
          focusHeroSpecsZoom(e.clientX, e.clientY);
          return;
        }
        lastTapTime = now;
        lastTapX = e.clientX;
        lastTapY = e.clientY;
      }

      if (wasZoomPan) return;

      if (wasDragging) {
        // Attenuate release velocity if user paused/held the platter still before letting go
        if (holdMs > 125) {
          angleVelocityRef.current = 0;
        } else if (holdMs > 45) {
          const holdFactor = Math.max(0, 1 - (holdMs - 45) / 80);
          angleVelocityRef.current *= holdFactor * holdFactor;
        }
        touchVelocityRef.current = angleVelocityRef.current;
        if (Math.abs(angleVelocityRef.current) <= 0.014) {
          autoSpinResumeAtRef.current = performance.now() + 750;
        }
        unlockListenerTask('spin_360').catch(() => {});
      } else if (autoSpin360Ref.current) {
        autoSpinResumeAtRef.current = performance.now() + 350;
      }
      wakeTurntableLoopRef.current();
    };

    // Desktop double-click on hero toggles 2.4x Specs Zoom at cursor
    const onDoubleClick = (e: MouseEvent) => {
      if (activeModalRef.current || pendingBookingRef.current) return;
      if (isInteractiveTarget(e.target)) return;
      focusHeroSpecsZoom(e.clientX, e.clientY);
    };

    // 2-finger pinch-to-zoom on touch screens
    const onTouchStart = (e: TouchEvent) => {
      if (activeModalRef.current || pendingBookingRef.current) return;
      if (e.touches.length === 2 && !isInteractiveTarget(e.target)) {
        isPinching = true;
        pointerId = null;
        isHorizontalDragging = false;
        isZoomPanning = false;
        isDraggingHeroRef.current = true;
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        pinchStartDist = Math.max(12, Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY));
        pinchStartScale = heroZoomRef.current;
        pinchStartPan = { ...heroPanRef.current };
        pinchStartMid = {
          x: (t1.clientX + t2.clientX) * 0.5,
          y: (t1.clientY + t2.clientY) * 0.5,
        };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!isPinching || e.touches.length < 2) return;
      e.preventDefault();
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.max(12, Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY));
      const midX = (t1.clientX + t2.clientX) * 0.5;
      const midY = (t1.clientY + t2.clientY) * 0.5;
      const ratio = dist / pinchStartDist;
      const nextScale = Math.max(1, Math.min(3.5, pinchStartScale * ratio));
      const cx = window.innerWidth * 0.5;
      const cy = window.innerHeight * 0.5;
      const scaleFactor = nextScale / pinchStartScale;
      const nextPanX =
        pinchStartPan.x * scaleFactor +
        (midX - pinchStartMid.x) +
        (cx - pinchStartMid.x) * (scaleFactor - 1);
      const nextPanY =
        pinchStartPan.y * scaleFactor +
        (midY - pinchStartMid.y) +
        (cy - pinchStartMid.y) * (scaleFactor - 1);
      applyHeroZoom(nextScale, nextPanX, nextPanY, true);
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (isPinching && e.touches.length < 2) {
        isPinching = false;
        isDraggingHeroRef.current = false;
        if (heroZoomRef.current <= 1.06) {
          applyHeroZoom(1, 0, 0, false);
        }
      }
    };

    // Desktop trackpad pinch / Ctrl+Wheel smooth zoom on hero
    const onWheelZoom = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      if (activeModalRef.current || pendingBookingRef.current) return;
      e.preventDefault();
      const curScale = heroZoomRef.current;
      const delta = -e.deltaY * 0.006;
      const nextScale = Math.max(1, Math.min(3.5, curScale + delta));
      if (nextScale <= 1.03) {
        applyHeroZoom(1, 0, 0, true);
        return;
      }
      const cx = window.innerWidth * 0.5;
      const cy = window.innerHeight * 0.5;
      const ratio = nextScale / curScale;
      const nextPanX = heroPanRef.current.x * ratio + (cx - e.clientX) * (ratio - 1);
      const nextPanY = heroPanRef.current.y * ratio + (cy - e.clientY) * (ratio - 1);
      applyHeroZoom(nextScale, nextPanX, nextPanY, true);
    };

    heroEl.addEventListener('pointerdown', onPointerDown, { passive: true });
    heroEl.addEventListener('dblclick', onDoubleClick);
    heroEl.addEventListener('touchstart', onTouchStart, { passive: true });
    heroEl.addEventListener('touchmove', onTouchMove, { passive: false });
    heroEl.addEventListener('touchend', onTouchEnd, { passive: true });
    heroEl.addEventListener('touchcancel', onTouchEnd, { passive: true });
    heroEl.addEventListener('wheel', onWheelZoom, { passive: false });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', endDrag, { passive: true });
    window.addEventListener('pointercancel', endDrag, { passive: true });

    return () => {
      isDraggingHeroRef.current = false;
      dragTargetAngleRef.current = null;
      heroEl.removeEventListener('pointerdown', onPointerDown);
      heroEl.removeEventListener('dblclick', onDoubleClick);
      heroEl.removeEventListener('touchstart', onTouchStart);
      heroEl.removeEventListener('touchmove', onTouchMove);
      heroEl.removeEventListener('touchend', onTouchEnd);
      heroEl.removeEventListener('touchcancel', onTouchEnd);
      heroEl.removeEventListener('wheel', onWheelZoom);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
    };
  }, [
    activateVideoOnce,
    applyHeroZoom,
    focusHeroSpecsZoom,
    pulseMobileHeroRotation,
    unlockListenerTask,
    unlockVideoDecoder,
  ]);

  // Priority passive slow 360° scroll-driven hero movement + direct-DOM foreground fade (zero React re-renders during scroll)
  useEffect(() => {
    const container = mainContainerRef.current;
    const heroEl = heroSectionRef.current;
    const FADE_DISTANCE = 220;
    let rafId: number | null = null;
    let lastAppliedUiOpacity = '';
    let lastAppliedPointerEvents = '';

    // Cache scroll runway dimensions via ResizeObserver so scroll rAF never triggers forced layout
    let cachedViewportH = container ? container.clientHeight : window.innerHeight;
    let cachedScrollRunway = Math.max(
      cachedViewportH * 0.45,
      heroEl ? heroEl.offsetHeight - cachedViewportH : cachedViewportH * 0.8
    );

    const measureScrollRunway = () => {
      const vh = container ? container.clientHeight : window.innerHeight;
      const curHeroEl = heroSectionRef.current;
      cachedViewportH = Math.max(1, vh);
      cachedScrollRunway = Math.max(
        cachedViewportH * 0.45,
        curHeroEl ? curHeroEl.offsetHeight - cachedViewportH : cachedViewportH * 0.8
      );
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(measureScrollRunway)
        : null;
    if (resizeObserver) {
      if (container) resizeObserver.observe(container);
      if (heroEl) resizeObserver.observe(heroEl);
    }
    window.addEventListener('resize', measureScrollRunway, { passive: true });

    const syncScrollHero = () => {
      rafId = null;
      const currentScrollY = Math.max(container ? container.scrollTop : 0, window.scrollY || 0);
      const nextOpacity = Math.max(0, Math.min(1, 1 - currentScrollY / FADE_DISTANCE));

      // Direct GPU opacity update on foreground elements so hero rotation never stalls on React re-renders
      const effectiveUiOpacity = heroZoomRef.current > 1.05 ? 0.04 : nextOpacity;
      const opacityStr = effectiveUiOpacity.toFixed(3);
      const pointerEventsStr = effectiveUiOpacity < 0.15 ? 'none' : 'auto';
      if (opacityStr !== lastAppliedUiOpacity || pointerEventsStr !== lastAppliedPointerEvents) {
        lastAppliedUiOpacity = opacityStr;
        lastAppliedPointerEvents = pointerEventsStr;
        const scrimEl = heroScrimRef.current;
        const fgEl = heroForegroundRef.current;
        if (scrimEl) {
          scrimEl.style.opacity = opacityStr;
        }
        if (fgEl) {
          fgEl.style.opacity = opacityStr;
          fgEl.style.pointerEvents = pointerEventsStr;
        }
      }

      // Only notify React state when crossing the Top-pill visibility threshold (0.25) or endpoints
      const prevBelowTop = heroScrollOpacityRef.current < 0.25;
      const nextBelowTop = nextOpacity < 0.25;
      if (
        prevBelowTop !== nextBelowTop ||
        (nextOpacity === 0 && heroScrollOpacityRef.current !== 0) ||
        (nextOpacity === 1 && heroScrollOpacityRef.current !== 1)
      ) {
        heroScrollOpacityRef.current = nextOpacity;
        setHeroScrollOpacity(nextOpacity);
      } else {
        heroScrollOpacityRef.current = nextOpacity;
      }

      if (activeModalRef.current || pendingBookingRef.current) return;

      const scrollProgress = Math.max(0, Math.min(1, currentScrollY / cachedScrollRunway));
      // Scroll down drives one crisp full loop (Hero Video -> Left -> Right -> Back -> Video); scroll up reverses smoothly
      const progressDeg = scrollProgress * 360;

      const deltaDeg = progressDeg - lastScrollProgressDegRef.current;
      if (Math.abs(deltaDeg) >= 0.04) {
        const now = performance.now();
        const prevSampleAt = lastScrollSampleAtRef.current;
        const dtMs = prevSampleAt > 0 ? Math.min(180, Math.max(8, now - prevSampleAt)) : 16.67;
        lastScrollSampleAtRef.current = now;
        lastScrollProgressDegRef.current = progressDeg;

        // Instantaneous scroll angular velocity (degrees per 60fps frame)
        const instVelDegPerFrame = (deltaDeg / dtMs) * 16.67;

        // Reversing scroll direction cancels opposing residual momentum immediately
        if (
          scrollMomentumRef.current !== 0 &&
          Math.sign(deltaDeg) !== Math.sign(scrollMomentumRef.current)
        ) {
          scrollMomentumRef.current = 0;
        }

        // Fast scrolls (> 0.75°/frame) impart a gentle, capped coasting momentum
        const FAST_SCROLL_THRESHOLD = 0.75;
        const MAX_MOMENTUM_DEG_PER_FRAME = 2.15;
        if (Math.abs(instVelDegPerFrame) > FAST_SCROLL_THRESHOLD) {
          const excess = Math.abs(instVelDegPerFrame) - FAST_SCROLL_THRESHOLD;
          const targetImpulse =
            Math.sign(deltaDeg) *
            Math.min(MAX_MOMENTUM_DEG_PER_FRAME, excess * 0.24);
          scrollMomentumRef.current =
            scrollMomentumRef.current * 0.62 + targetImpulse * 0.38;
        }

        activateVideoOnce();
        isHeroInViewportRef.current = true;
        lastRotationSourceRef.current = 'scroll';
        angleVelocityRef.current = 0;
        touchVelocityRef.current = 0;
        smoothedVelocityRef.current = 0;
        autoSpinResumeAtRef.current = now + 900;

        // Track continuous unwrapped target (scroll position + accumulated gentle momentum coast)
        scrollTargetAngleRef.current = progressDeg + scrollCoastOffsetRef.current;
        wakeTurntableLoopRef.current();
      }
    };

    let scrollIdleTimer: ReturnType<typeof setTimeout> | null = null;
    let isScrollingAttrSet = false;
    const handleScroll = () => {
      if (!isScrollingAttrSet) {
        isScrollingAttrSet = true;
        document.documentElement.setAttribute('data-scrolling', 'true');
      }
      if (scrollIdleTimer !== null) {
        clearTimeout(scrollIdleTimer);
      }
      scrollIdleTimer = setTimeout(() => {
        isScrollingAttrSet = false;
        document.documentElement.removeAttribute('data-scrolling');
        scrollIdleTimer = null;
      }, 200);

      if (rafId === null) {
        rafId = window.requestAnimationFrame(syncScrollHero);
      }
    };

    if (container) {
      container.addEventListener('scroll', handleScroll, { passive: true });
    }
    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (scrollIdleTimer !== null) clearTimeout(scrollIdleTimer);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', measureScrollRunway);
      if (isScrollingAttrSet) {
        document.documentElement.removeAttribute('data-scrolling');
      }
      if (container) {
        container.removeEventListener('scroll', handleScroll);
      }
      window.removeEventListener('scroll', handleScroll);
    };
  }, [activateVideoOnce]);
}
