import React, { useEffect, useRef, useState } from 'react';
import { EquippedItem, ModelPoseId, SuitColorwayId } from '../types/wardrobe';
import {
  DigitalTwinConfig,
  renderVirtualTryOnCanvas,
} from '../utils/virtualTryOnEngine';
import { ModelAngle } from '../utils/modelBaseExtractor';
import { releaseCanvas } from '../utils/mobilePerf';

interface VirtualTryOnHeroCanvasProps {
  canvasRef?: React.MutableRefObject<HTMLCanvasElement | null>;
  equippedItems: EquippedItem[];
  colorwayId: SuitColorwayId;
  digitalTwin?: DigitalTwinConfig | null;
  angle?: ModelAngle;
  poseId?: ModelPoseId;
  alt?: string;
  className?: string;
  showFitSweep?: boolean;
  enableNedo3D?: boolean;
  turntableDeg?: number;
  settlePulse?: number;
}

/**
 * Renders the unified Virtual Try-On canvas at any of the 6 ultra-HD
 * orthographic Model Base turnaround angles, curated Y2K editorial poses,
 * or on the user's Digital Twin.
 */
export const VirtualTryOnHeroCanvas: React.FC<VirtualTryOnHeroCanvasProps> = ({
  canvasRef,
  equippedItems,
  colorwayId,
  digitalTwin = null,
  angle = 'front',
  poseId = 'default',
  alt = 'Mrbiggs717o virtual try-on hero',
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

  const twinKey = digitalTwin
    ? `${digitalTwin.id}:${digitalTwin.removeBg ? 'cut' : 'full'}:${digitalTwin.fitProfile}:${poseId}`
    : `mrbiggs:${angle}:${poseId}`;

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
      poseId
    ).then((rendered) => {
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
      setReady(true);
    });

    return () => {
      active = false;
    };
  }, [fitSignature, equippedItems, colorwayId, digitalTwin, angle, poseId]);

  useEffect(() => {
    return () => {
      releaseCanvas(internalCanvasRef.current);
    };
  }, []);

  return (
    <div className={`relative h-full w-full flex items-end justify-center ${className}`}>
      <canvas
        ref={setCanvasNode}
        role="img"
        aria-label={alt}
        style={{ opacity: ready ? 1 : 0 }}
        className="h-full w-auto max-w-full object-contain drop-shadow-[0_14px_18px_rgba(24,52,102,0.16)]"
      />
    </div>
  );
};
