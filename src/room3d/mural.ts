/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CONTINENT_POLYGONS } from '../components/worldMapData';
import { HEADING } from './wallPictures';

export const MURAL = { w: 1536, h: 1000 };

const PALETTE = { wall: '#0b2b2e', gold: '#f4b93a', cream: '#fff3da', teal: '#23b3ab', orange: '#ff7a33', deep: '#06191b' };

/** A globe with its land on it, turned to the Atlantic, for the O in WORLD */
function drawGlobe(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.teal;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = PALETTE.cream;
  const turn = -40;
  const tip = (12 * Math.PI) / 180;
  CONTINENT_POLYGONS.forEach(({ ring }) => {
    ctx.beginPath();
    let seen = false;
    ring.forEach(([lon, lat], i) => {
      const a = ((lon - turn) * Math.PI) / 180;
      const b = (lat * Math.PI) / 180;
      let gx = Math.cos(b) * Math.sin(a);
      let gy = Math.sin(b) * Math.cos(tip) - Math.cos(b) * Math.cos(a) * Math.sin(tip);
      const front = Math.sin(b) * Math.sin(tip) + Math.cos(b) * Math.cos(a) * Math.cos(tip);
      if (front > 0) seen = true;
      else {
        // Round the back: pushed out past the edge, where it's cut off
        const out = Math.hypot(gx, gy) || 1;
        gx = (gx / out) * 1.15;
        gy = (gy / out) * 1.15;
      }
      if (i) ctx.lineTo(x + gx * r, y - gy * r);
      else ctx.moveTo(x + gx * r, y - gy * r);
    });
    ctx.closePath();
    if (seen) ctx.fill();
  });
  ctx.strokeStyle = 'rgba(6,25,27,0.35)';
  ctx.lineWidth = r * 0.03;
  [0.36, 0.72].forEach((k) => {
    ctx.beginPath();
    ctx.ellipse(x, y, r * k, r, 0, 0, Math.PI * 2);
    ctx.stroke();
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      ctx.moveTo(x - r, y + s * r * k * 0.8);
      ctx.lineTo(x + r, y + s * r * k * 0.8);
      ctx.stroke();
    });
  });
  ctx.restore();
  ctx.lineWidth = r * 0.12;
  ctx.strokeStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.0, 0, Math.PI * 2);
  ctx.stroke();
}

/** "The world is yours", painted three lines tall, with the W wearing a crown and the world for an O. */
export function drawMural(ctx: CanvasRenderingContext2D) {
  const { w, h } = MURAL;
  ctx.fillStyle = PALETTE.wall;
  ctx.fillRect(0, 0, w, h);
  // Rays coming up from the bottom corner
  ctx.save();
  ctx.translate(w * 0.5, h * 1.12);
  for (let i = 0; i < 18; i += 1) {
    const a = Math.PI + (i / 18) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * w * 1.3, Math.sin(a) * w * 1.3);
    ctx.lineTo(Math.cos(a + Math.PI / 36) * w * 1.3, Math.sin(a + Math.PI / 36) * w * 1.3);
    ctx.closePath();
    ctx.fillStyle = 'rgba(35,179,171,0.16)';
    ctx.fill();
  }
  ctx.restore();

  /** One word stretched to fill its line, with a solid shadow thrown down to the right */
  const word = (text: string, x: number, base: number, wide: number, tall: number, color: string) => {
    ctx.save();
    ctx.font = `800 200px ${HEADING}`;
    const m = ctx.measureText(text);
    const cap = m.actualBoundingBoxAscent || 145;
    ctx.translate(x, base);
    ctx.scale(wide / m.width, tall / cap);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    for (let k = 14; k > 0; k -= 1) {
      ctx.fillStyle = PALETTE.deep;
      ctx.fillText(text, k, k);
    }
    ctx.strokeStyle = PALETTE.deep;
    ctx.lineWidth = 12;
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  };
  word('THE', 80, 262, 470, 180, PALETTE.gold);
  word('W', 80, 600, 400, 280, PALETTE.cream);
  drawGlobe(ctx, 640, 462, 142);
  word('RLD', 826, 600, 630, 280, PALETTE.cream);
  word('IS', 80, 912, 236, 250, PALETTE.orange);
  word('YOURS', 372, 912, 1084, 250, PALETTE.gold);

  // The crown, sitting over the end of the top line
  ctx.save();
  ctx.translate(1010, 262);
  const crown = new Path2D('M0 0 L-24 -168 L92 -78 L190 -196 L288 -78 L404 -168 L380 0 Z');
  ctx.translate(14, 14);
  ctx.fillStyle = PALETTE.deep;
  ctx.fill(crown);
  ctx.translate(-14, -14);
  ctx.lineWidth = 14;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = PALETTE.deep;
  ctx.stroke(crown);
  ctx.fillStyle = PALETTE.orange;
  ctx.fill(crown);
  ctx.fillStyle = PALETTE.cream;
  [[-24, -168], [190, -196], [404, -168]].forEach(([cx, cy]) => {
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fill();
  });
  ctx.fillRect(4, -44, 372, 20);
  ctx.restore();
}

const CAMO = ['#62b1b0', '#1f8079', '#0c4b5d', '#0a0d10'];

/** Teal camouflage that joins up with itself on every side */
export function drawCamo(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  ctx.fillStyle = CAMO[0];
  ctx.fillRect(0, 0, size, size);
  /** A patch with a few soft lobes, longer than it is wide */
  const blob = (r: number) => {
    const long = 1.2 + rand() * 0.7;
    const turn = (rand() - 0.5) * 1.7;
    const [a, b] = [rand() * 6.28, rand() * 6.28];
    const lobes = 2 + Math.floor(rand() * 2);
    const path = new Path2D();
    for (let i = 0; i < 40; i += 1) {
      const t = (i / 40) * Math.PI * 2;
      const out = r * (1 + 0.27 * Math.sin(lobes * t + a) + 0.16 * Math.sin((lobes + 2) * t + b));
      const [px, py] = [Math.cos(t) * out * long, Math.sin(t) * out];
      const x = px * Math.cos(turn) - py * Math.sin(turn);
      const y = px * Math.sin(turn) + py * Math.cos(turn);
      if (i) path.lineTo(x, y);
      else path.moveTo(x, y);
    }
    path.closePath();
    return path;
  };
  ([
    [1, 14, 0.092],
    [2, 12, 0.076],
    [1, 9, 0.042],
    [3, 12, 0.062],
  ] as const).forEach(([color, count, r]) => {
    // Spread out: each goes in the emptiest of a few spots
    const placed: [number, number][] = [];
    for (let i = 0; i < count; i += 1) {
      let [x, y] = [0, 0];
      let room = -1;
      for (let k = 0; k < 9; k += 1) {
        const [cx, cy] = [rand() * size, rand() * size];
        const near = placed.reduce((least, [px, py]) => {
          const dx = Math.abs(cx - px);
          const dy = Math.abs(cy - py);
          return Math.min(least, Math.hypot(Math.min(dx, size - dx), Math.min(dy, size - dy)));
        }, size);
        if (near > room) [x, y, room] = [cx, cy, near];
      }
      placed.push([x, y]);
      const shape = blob(size * r * (0.7 + rand() * 0.6));
      [-size, 0, size].forEach((ox) =>
        [-size, 0, size].forEach((oy) => {
          ctx.save();
          ctx.translate(x + ox, y + oy);
          ctx.lineWidth = size * 0.005;
          ctx.strokeStyle = CAMO[0];
          ctx.fillStyle = CAMO[color];
          ctx.fill(shape);
          ctx.stroke(shape);
          ctx.restore();
        })
      );
    }
  });
}
