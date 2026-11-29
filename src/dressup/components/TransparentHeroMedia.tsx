import React, { useEffect, useRef, useState } from 'react';
import {
  createKeyerBuffers,
  KeyerBuffers,
  keyOutStudioWhite,
  renderTransparentImageToCanvas,
} from '../utils/chromaKey';
import { isMobileOrLowMemDevice, releaseCanvas } from '../utils/mobilePerf';

interface TransparentVideoCanvasProps {
  videoRef: React.MutableRefObject<HTMLVideoElement | null>;
  canvasRef?: React.MutableRefObject<HTMLCanvasElement | null>;
  src: string;
  fallbackSrc?: string;
  cssFilter: string;
  autoPlay?: boolean;
  onLoadedMetadata?: () => void;
  onError?: () => void;
  className?: string;
}

/**
 * Plays a studio-white 3D turnaround video into a live transparent <canvas>
 * by keying out the white background & neutral shadows in real time while
 * preserving enclosed highlights (VVS grillz, silver medallion, watch face).
 */
export const TransparentVideoCanvas: React.FC<TransparentVideoCanvasProps> = ({
  videoRef,
  canvasRef,
  src,
  fallbackSrc,
  cssFilter,
  autoPlay = true,
  onLoadedMetadata,
  onError,
  className = '',
}) => {
  const internalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const buffersRef = useRef<KeyerBuffers | null>(null);
  const lastRenderedTimeRef = useRef<number>(-1);
  const [hasDrawnFrame, setHasDrawnFrame] = useState(false);

  const setCanvasNode = (node: HTMLCanvasElement | null) => {
    internalCanvasRef.current = node;
    if (canvasRef) {
      canvasRef.current = node;
    }
  };

  useEffect(() => {
    let rafId = 0;
    let cancelled = false;

    const renderFrame = (force = false) => {
      if (cancelled) return;
      const vid = videoRef.current;
      const canvas = internalCanvasRef.current;
      if (!vid || !canvas || vid.readyState < 2 || vid.videoWidth === 0) return;

      if (!force && Math.abs(vid.currentTime - lastRenderedTimeRef.current) < 0.001) {
        return;
      }

      // Lower working width on mobile to keep WebKit memory & per-frame chroma-key fast
      const maxWorkW = isMobileOrLowMemDevice() ? 280 : 420;
      const targetW = Math.min(maxWorkW, vid.videoWidth);
      const targetH = Math.max(2, Math.round((vid.videoHeight / vid.videoWidth) * targetW));

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        buffersRef.current = createKeyerBuffers(targetW, targetH);
      }
      if (!buffersRef.current) {
        buffersRef.current = createKeyerBuffers(targetW, targetH);
      }

      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      ctx.clearRect(0, 0, targetW, targetH);
      ctx.drawImage(vid, 0, 0, targetW, targetH);
      try {
        const imageData = ctx.getImageData(0, 0, targetW, targetH);
        keyOutStudioWhite(imageData, buffersRef.current);
        ctx.putImageData(imageData, 0, 0);
        lastRenderedTimeRef.current = vid.currentTime;
        setHasDrawnFrame(true);
      } catch {
        // Fallback if canvas ever hits a transient security error
      }
    };

    const vid = videoRef.current;
    const onSeekedOrLoaded = () => {
      renderFrame(true);
      if (autoPlay && vid && vid.paused) {
        vid.play().catch(() => {});
      }
    };

    if (vid) {
      vid.addEventListener('loadeddata', onSeekedOrLoaded);
      vid.addEventListener('seeked', onSeekedOrLoaded);
      vid.addEventListener('canplay', onSeekedOrLoaded);
      if (vid.readyState >= 2) {
        renderFrame(true);
      }
    }

    const loop = () => {
      if (cancelled) return;
      if (!document.hidden && vid && (!vid.paused || lastRenderedTimeRef.current !== vid.currentTime)) {
        renderFrame(false);
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      buffersRef.current = null;
      releaseCanvas(internalCanvasRef.current);
      if (vid) {
        try {
          vid.pause();
        } catch {}
        vid.removeEventListener('loadeddata', onSeekedOrLoaded);
        vid.removeEventListener('seeked', onSeekedOrLoaded);
        vid.removeEventListener('canplay', onSeekedOrLoaded);
      }
    };
  }, [src, videoRef, autoPlay]);

  return (
    <div className="relative h-full w-full flex items-center justify-center">
      {/* Instant visible hero fallback while video decodes frame 1 */}
      {fallbackSrc && !hasDrawnFrame && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-[8]">
          <TransparentImageCanvas
            src={fallbackSrc}
            alt="TheWclubbiggs 3D hero model"
            cssFilter={cssFilter}
          />
        </div>
      )}
      {/* Full-size invisible decoder video so mobile/desktop browsers never throttle frame decode */}
      <video
        ref={videoRef}
        src={src}
        autoPlay={autoPlay}
        loop
        muted
        playsInline
        preload="auto"
        onLoadedMetadata={onLoadedMetadata}
        onError={onError}
        className="pointer-events-none absolute inset-0 h-full w-full object-contain opacity-0"
        aria-hidden="true"
      />
      <canvas
        ref={setCanvasNode}
        style={{
          filter: cssFilter === 'none' ? undefined : cssFilter,
          opacity: hasDrawnFrame ? 1 : 0,
        }}
        className={`relative z-10 h-full w-auto max-w-full object-contain transition-opacity duration-200 drop-shadow-[0_14px_18px_rgba(24,52,102,0.16)] ${className}`}
        aria-label="TheWclubbiggs 3D hero model"
      />
    </div>
  );
};

interface TransparentImageCanvasProps {
  canvasRef?: React.MutableRefObject<HTMLCanvasElement | null>;
  src: string;
  alt: string;
  cssFilter: string;
  autoTrim?: boolean;
  className?: string;
}

/**
 * Loads a studio-white character image and keys its background once onto a crisp
 * transparent <canvas> so it integrates seamlessly onto the Sims 4 layout background.
 */
export const TransparentImageCanvas: React.FC<TransparentImageCanvasProps> = ({
  canvasRef,
  src,
  alt,
  cssFilter,
  autoTrim = false,
  className = '',
}) => {
  const internalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [ready, setReady] = useState(false);

  const setCanvasNode = (node: HTMLCanvasElement | null) => {
    internalCanvasRef.current = node;
    if (canvasRef) {
      canvasRef.current = node;
    }
  };

  useEffect(() => {
    let active = true;
    setReady(false);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      if (!active || !internalCanvasRef.current) return;
      renderTransparentImageToCanvas(
        img,
        internalCanvasRef.current,
        isMobileOrLowMemDevice() ? 520 : 960,
        autoTrim
      );
      setReady(true);
    };
    img.src = src;

    return () => {
      active = false;
      releaseCanvas(internalCanvasRef.current);
    };
  }, [src, autoTrim]);

  return (
    <canvas
      ref={setCanvasNode}
      role="img"
      aria-label={alt}
      style={{
        filter: cssFilter === 'none' ? undefined : cssFilter,
        opacity: ready ? 1 : 0,
      }}
      className={`h-full w-auto max-w-full object-contain transition-opacity duration-200 drop-shadow-[0_14px_18px_rgba(24,52,102,0.16)] ${className}`}
    />
  );
};
