/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { releaseCanvas } from './mobilePerf';
import type { AvatarModelBaseId, ModelAngle } from './modelBaseExtractor';

/**
 * Takes a model's own top off, so a shop shirt goes on his body and not over a sweater. His head and dreads,
 * bare arms and waistband are cut-out pictures in public/assets/dressup-tops, all on the same 760-tall frame as
 * the model pictures. They're only loaded when he puts a shop shirt on.
 */

const FOLDER = '/assets/dressup-tops/';
const VERSION = '?v=1';
/** The cut-outs stop here: below it is the model's own picture */
const CUT = 470;
const HAIR_END = 235;

/** Puts the body of #1 on this model: how much bigger, and where his middle and chin go */
interface Fit {
  sx: number;
  sy: number;
  x: number;
  chin: number;
}
type View = 'front' | 'side-right' | 'back' | 'tpose';
/** The middle and chin of #1 himself */
const OWN: Record<View, [x: number, chin: number]> = { front: [138.5, 120], 'side-right': [80, 121], back: [140, 120], tpose: [340, 116] };

const same: Record<View, Fit> = {
  front: { sx: 1, sy: 1, x: 138.5, chin: 120 },
  'side-right': { sx: 1, sy: 1, x: 80, chin: 121 },
  back: { sx: 1, sy: 1, x: 140, chin: 120 },
  tpose: { sx: 1, sy: 1, x: 340, chin: 116 },
};
const fits = (sx: number, sy: number, front: [number, number], side: [number, number], back: [number, number], tpose = front): Record<View, Fit> => ({
  front: { sx, sy, x: front[0], chin: front[1] },
  'side-right': { sx: sx * 0.99, sy, x: side[0], chin: side[1] },
  back: { sx, sy, x: back[0], chin: back[1] },
  tpose: { sx, sy, x: tpose[0], chin: tpose[1] },
});
const FITS: Record<AvatarModelBaseId, Record<View, Fit>> = {
  'base-1': same,
  'base-1-shades': same,
  'base-2': fits(1.08, 1.07, [344, 117], [73, 121], [340, 118]),
  'base-2-amber': fits(1.1, 1.09, [395, 123], [73, 121], [340, 118]),
  'base-3': fits(1.08, 1.05, [147, 129], [74, 132], [147, 129], [332, 131]),
  'base-4': fits(1.08, 1.09, [334, 129], [76, 129], [332, 129]),
  'base-5': fits(1.1, 1.1, [344, 116], [75, 121], [341, 117]),
  'base-5-sky': fits(1.1, 1.1, [345, 116], [75, 121], [341, 117]),
};
/** These only have arms-out pictures from the front and back, so there's empty space to trim at the sides */
const WIDE = new Set<AvatarModelBaseId>(['base-2', 'base-2-amber', 'base-4', 'base-5', 'base-5-sky']);

export interface BareModel extends Fit {
  view: View;
  /** Him without a top or his head, which goes on after the shirt. His arms are down unless it's for a pose */
  canvas: HTMLCanvasElement;
  /** How much was trimmed off the left */
  dx: number;
  /** Whether his near arm is a picture of its own, which goes in the sleeve */
  arm: boolean;
  drawHead: (ctx: CanvasRenderingContext2D, k: number, width: number) => void;
  /** From `from` down, on the body of #1: what's above it is inside the sleeve */
  drawArm: (ctx: CanvasRenderingContext2D, k: number, width: number, from: number) => void;
}

/** Where a point on the body of #1 is on this model, on a picture 760 tall */
export function fitBody({ view, sx, sy, x, chin, dx }: Fit & { view: View; dx: number }, px: number, py: number): [number, number] {
  const [ownX, ownChin] = OWN[view];
  return [x - dx + (px - ownX) * sx, chin + (py - ownChin) * sy];
}

/** The same, for when his own top couldn't be taken off */
export const wholeModel = (baseId: AvatarModelBaseId, view: View) => ({ ...FITS[baseId][view], view, dx: 0 });

const pictures = new Map<string, Promise<HTMLImageElement | null>>();
function load(name: string): Promise<HTMLImageElement | null> {
  const ready = pictures.get(name);
  if (ready) return ready;
  const job = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth ? img : null);
    img.onerror = () => resolve(null);
    img.src = `${FOLDER}${name}.webp${VERSION}`;
  });
  pictures.set(name, job);
  void job.then((img) => {
    if (!img) pictures.delete(name); // try again next time
  });
  if (pictures.size > 10) pictures.delete(pictures.keys().next().value as string);
  return job;
}

/** Null if a picture can't be loaded right now */
export async function takeTopOff(
  own: HTMLCanvasElement,
  baseId: AvatarModelBaseId,
  angle: ModelAngle,
  tpose: boolean
): Promise<BareModel | null> {
  const side = angle !== 'front' && angle !== 'back';
  const mirrored = angle.endsWith('left');
  const view: View = tpose ? 'tpose' : side ? 'side-right' : (angle as 'front' | 'back');
  const wide = WIDE.has(baseId);
  const [cut, body, arm] = await Promise.all([
    load(`${baseId}_${view === 'tpose' && wide ? 'front' : view}`),
    load(`body_${view}`),
    side ? load('arm_side-right') : null,
  ]);
  if (!cut || !body || (side && !arm)) return null;

  const k = own.height / 760;
  const fit = FITS[baseId][view];
  const trim = wide && (view === 'front' || view === 'back');
  const dx = trim ? Math.round(fit.x - 152) : 0;
  const canvas = document.createElement('canvas');
  canvas.width = trim ? Math.round(304 * k) : own.width;
  canvas.height = own.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.imageSmoothingQuality = 'high';

  /** Everything is drawn facing right, then turned round for the other side */
  const facing = (to: CanvasRenderingContext2D, width: number, draw: () => void) => {
    to.save();
    if (mirrored) {
      to.translate(width, 0);
      to.scale(-1, 1);
    }
    draw();
    to.restore();
  };
  const bare: BareModel = {
    ...fit,
    view,
    canvas,
    dx,
    arm: side,
    drawHead: (to, scale, width) =>
      facing(to, width, () => {
        const h = HAIR_END;
        // Stretched to the picture it goes on: phones have slightly different edges
        const across = (own.width / k / cut.naturalWidth) * scale;
        to.drawImage(cut, 0, 0, cut.naturalWidth, h, -dx * scale, 0, cut.naturalWidth * across, h * scale);
      }),
    drawArm: (to, scale, width, from) =>
      facing(to, width, () => {
        to.beginPath();
        to.rect(0, fitBody(bare, 0, from)[1] * scale, width, to.canvas.height);
        to.clip();
        putBody(to, arm!, scale);
      }),
  };
  const putBody = (to: CanvasRenderingContext2D, img: HTMLImageElement, scale: number) => {
    const [x, y] = fitBody(bare, 0, 0);
    to.drawImage(img, x * scale, y * scale, img.naturalWidth * bare.sx * scale, img.naturalHeight * bare.sy * scale);
  };

  // His own legs, then his waistband, body and head
  const cutY = Math.round(CUT * k);
  ctx.drawImage(own, 0, cutY, own.width, own.height - cutY, Math.round(-dx * k), cutY, own.width, own.height - cutY);
  facing(ctx, canvas.width, () => {
    const across = own.width / cut.naturalWidth;
    // The band first goes under his body, so his waist shows, then his hands go over it
    ctx.drawImage(cut, 0, HAIR_END, cut.naturalWidth, CUT - HAIR_END, -dx * k, HAIR_END * k, cut.naturalWidth * across, cutY - HAIR_END * k + 0.5);
    putBody(ctx, body, k);
  });
  return bare;
}

export function releaseBareModel(bare: BareModel | null | undefined) {
  releaseCanvas(bare?.canvas);
}
