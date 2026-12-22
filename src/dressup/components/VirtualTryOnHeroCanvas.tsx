import React, { useEffect, useRef, useState } from 'react';
import { EquippedItem, ModelPoseId, SuitColorwayId } from '../types/wardrobe';
import {
  DigitalTwinConfig,
  getCachedVirtualTryOnCanvas,
  getCanvasHeadroom,
  renderVirtualTryOnCanvas,
} from '../utils/virtualTryOnEngine';
import { AvatarModelBaseId, ModelAngle } from '../utils/modelBaseExtractor';
import { releaseCanvas } from '../utils/mobilePerf';

interface VirtualTryOnHeroCanvasProps {
  canvasRef?: React.MutableRefObject<HTMLCanvasElement | null>;
  equippedItems: EquippedItem[];
  colorwayId: SuitColorwayId;
  digitalTwin?: DigitalTwinConfig | null;
  angle?: ModelAngle;
  poseId?: ModelPoseId;
  modelBaseId?: AvatarModelBaseId;
  alt?: string;
  className?: string;
  showFitSweep?: boolean;
  enableNedo3D?: boolean;
  turntableDeg?: number;
  settlePulse?: number;
  overlayBehind?: React.ReactNode;
  overlayFront?: React.ReactNode;
}

/**
 * Renders the unified Virtual Try-On canvas on the full-body Avatar model
 * (including Y2K editorial poses) or a custom Digital Twin.
 *
 * Locks optional behind/front overlays to the exact rendered pixel box of the
 * figure so 3D/2D garments and accessories stay aligned across mobile & desktop.
 */
export const VirtualTryOnHeroCanvas: React.FC<VirtualTryOnHeroCanvasProps> = ({
  canvasRef,
  equippedItems,
  colorwayId,
  digitalTwin = null,
  angle = 'front',
  poseId = 'default',
  modelBaseId = 'base-1',
  alt = 'Mrbiggs717o virtual try-on hero',
  className = '',
  overlayBehind,
  overlayFront,
}) => {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const internalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const equippedRef = useRef(equippedItems);
  const twinRef = useRef(digitalTwin);
  equippedRef.current = equippedItems;
  twinRef.current = digitalTwin;

  const [ready, setReady] = useState(false);
  const [canvasDims, setCanvasDims] = useState<{ w: number; h: number; top: number } | null>(
    null
  );
  const [containerDims, setContainerDims] = useState<{ w: number; h: number } | null>(
    null
  );

  const setCanvasNode = (node: HTMLCanvasElement | null) => {
    internalCanvasRef.current = node;
    if (canvasRef) {
      canvasRef.current = node;
    }
  };

  useEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        setContainerDims((prev) =>
          prev && prev.w === w && prev.h === h ? prev : { w, h }
        );
      }
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const twinKey = digitalTwin
    ? `${digitalTwin.id}:${digitalTwin.removeBg ? 'cut' : 'full'}:${digitalTwin.fitProfile}:${poseId}`
    : `mrbiggs:${modelBaseId}:${angle}:${poseId}`;

  const fitSignature = `${twinKey}::${colorwayId}::${equippedItems
    .map((i) => i.itemId)
    .sort()
    .join(',')}`;

  useEffect(() => {
    let active = true;

    const paintCanvas = (rendered: HTMLCanvasElement) => {
      if (!active || !internalCanvasRef.current) return;
      const target = internalCanvasRef.current;
      if (target.width !== rendered.width || target.height !== rendered.height) {
        target.width = rendered.width;
        target.height = rendered.height;
      }
      const ctx = target.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, target.width, target.height);
      ctx.drawImage(rendered, 0, 0);
      // Size the figure without the hat headroom, so putting on a hat never shrinks it
      const top = getCanvasHeadroom(rendered);
      const h = rendered.height - top;
      setCanvasDims((prev) =>
        prev && prev.w === rendered.width && prev.h === h && prev.top === top
          ? prev
          : { w: rendered.width, h, top }
      );
      setReady(true);
    };

    const cached = getCachedVirtualTryOnCanvas(
      equippedRef.current,
      colorwayId,
      twinRef.current,
      angle,
      poseId,
      modelBaseId
    );
    if (cached) {
      paintCanvas(cached);
      return () => {
        active = false;
      };
    }

    renderVirtualTryOnCanvas(
      equippedRef.current,
      colorwayId,
      twinRef.current,
      angle,
      poseId,
      modelBaseId
    )
      .then((rendered) => {
        if (rendered) paintCanvas(rendered);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [fitSignature, colorwayId, angle, poseId, modelBaseId]);

  useEffect(() => {
    return () => {
      releaseCanvas(internalCanvasRef.current);
    };
  }, []);

  let fittedStyle: React.CSSProperties | undefined;
  if (canvasDims && containerDims && canvasDims.w > 0 && canvasDims.h > 0) {
    const heightScale = containerDims.h / canvasDims.h;
    const widthScale = containerDims.w / canvasDims.w;
    const scale = Math.min(heightScale, widthScale);
    fittedStyle = {
      width: `${Math.max(1, Math.round(canvasDims.w * scale))}px`,
      height: `${Math.max(1, Math.round(canvasDims.h * scale))}px`,
    };
  }

  return (
    <div
      ref={outerRef}
      className={`relative h-full w-full flex items-end justify-center ${className}`}
    >
      <div
        style={fittedStyle}
        className={`relative shrink-0 flex items-end justify-center overflow-visible ${
          fittedStyle ? '' : 'h-full w-full'
        }`}
      >
        {overlayBehind}
        {/* Grounded contact shadow beneath shoes instead of a floating paper-cutout drop-shadow */}
        <div
          aria-hidden="true"
          style={{
            opacity: ready ? 1 : 0,
            background:
              'radial-gradient(ellipse at center, rgba(10, 14, 24, 0.34) 0%, rgba(10, 14, 24, 0.12) 52%, rgba(10, 14, 24, 0) 76%)',
          }}
          className="pointer-events-none absolute bottom-[1%] left-1/2 -translate-x-1/2 w-[58%] h-[4.5%] min-h-[10px] rounded-full blur-[5px] z-[6] transition-opacity duration-200"
        />
        <canvas
          ref={setCanvasNode}
          role="img"
          aria-label={alt}
          style={{
            opacity: ready ? 1 : 0,
            ...(fittedStyle && canvasDims?.top
              ? { height: `${((canvasDims.h + canvasDims.top) / canvasDims.h) * 100}%` }
              : null),
          }}
          className={`relative z-10 ${
            fittedStyle
              ? 'w-full h-full'
              : 'h-full w-auto max-w-full object-contain'
          }`}
        />
        {overlayFront}
      </div>
    </div>
  );
};
