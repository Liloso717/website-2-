import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EquippedItem, ModelPoseId, SuitColorwayId } from '../types/wardrobe';
import {
  DigitalTwinConfig,
  getRigLandmarks,
  renderVirtualTryOnCanvas,
} from '../utils/virtualTryOnEngine';
import { measureLandmarksFromAlpha, RigLandmarks } from '../utils/liveRig';
import {
  createLiveRigHandle,
  LiveModelRig,
  LiveRigContext,
} from './LiveModelRig';
import { AvatarModelBaseId, ModelAngle } from '../utils/modelBaseExtractor';
import { isMobileOrLowMemDevice, releaseCanvas } from '../utils/mobilePerf';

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
  /**
   * Brings the picture to life: breathing, leaning toward your finger, a
   * bounce on tap, and swinging chains. Off when the user prefers less motion.
   */
  liveMotion?: boolean;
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
  liveMotion = false,
  settlePulse = 0,
}) => {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const internalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [ready, setReady] = useState(false);
  const [drawVersion, setDrawVersion] = useState(0);
  const [rigLandmarks, setRigLandmarks] = useState<RigLandmarks | null>(null);
  const [rigActive, setRigActive] = useState(false);
  const rigHandle = useMemo(() => createLiveRigHandle(), []);
  const [canvasDims, setCanvasDims] = useState<{ w: number; h: number } | null>(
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

    renderVirtualTryOnCanvas(
      equippedItems,
      colorwayId,
      digitalTwin,
      angle,
      poseId,
      modelBaseId
    )
      .then((rendered) => {
        if (!active || !rendered || !internalCanvasRef.current) return;
        const target = internalCanvasRef.current;
        if (target.width !== rendered.width || target.height !== rendered.height) {
          target.width = rendered.width;
          target.height = rendered.height;
        }
        const ctx = target.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, target.width, target.height);
        ctx.drawImage(rendered, 0, 0);
        if (liveMotion) {
          setRigLandmarks(
            getRigLandmarks(rendered) ?? measureLandmarksFromAlpha(target)
          );
          setDrawVersion((n) => n + 1);
        }
        setCanvasDims((prev) =>
          prev && prev.w === rendered.width && prev.h === rendered.height
            ? prev
            : { w: rendered.width, h: rendered.height }
        );
        setReady(true);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [
    fitSignature,
    equippedItems,
    colorwayId,
    digitalTwin,
    angle,
    poseId,
    modelBaseId,
    liveMotion,
  ]);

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
        <LiveRigContext.Provider value={liveMotion && rigActive ? rigHandle : null}>
          {overlayBehind}
          <canvas
            ref={setCanvasNode}
            role="img"
            aria-label={alt}
            style={{ opacity: ready && !(liveMotion && rigActive) ? 1 : 0 }}
            className={`relative z-10 drop-shadow-[0_14px_18px_rgba(24,52,102,0.16)] ${
              fittedStyle
                ? 'w-full h-full'
                : 'h-full w-auto max-w-full object-contain'
            }`}
          />
          {liveMotion && ready && (
            <LiveModelRig
              handle={rigHandle}
              sourceRef={internalCanvasRef}
              version={drawVersion}
              landmarks={rigLandmarks}
              settlePulse={settlePulse}
              onActiveChange={setRigActive}
              className={
                isMobileOrLowMemDevice()
                  ? 'z-10'
                  : 'z-10 drop-shadow-[0_14px_18px_rgba(24,52,102,0.16)]'
              }
            />
          )}
          {overlayFront}
        </LiveRigContext.Provider>
      </div>
    </div>
  );
};
