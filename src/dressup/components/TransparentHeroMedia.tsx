import React, { useEffect, useRef, useState } from 'react';
import { renderTransparentImageToCanvas } from '../utils/chromaKey';
import { isMobileOrLowMemDevice, releaseCanvas } from '../utils/mobilePerf';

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
