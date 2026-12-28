/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import type { WallCard } from '../services/liveSchedule';
import { gridCrop, quads } from './quads';
import { BODY, drawnSurface, HEADING } from './wallPictures';

// This visitor's Quick Booking requests as cards, in the colour they picked. Biggs carries one from
// the form to his wall, and they stay up on the calendar and the tour map.

export const MAX_CARDS = 6;
const COLS = 2;
const ROWS = 3;
const W = 400;
const H = 250;
/** A card is this many times as wide as it's tall */
export const CARD_SHAPE = W / H;

export interface BookingCardsHandle {
  paint: (cards: WallCard[]) => void;
  /** Card `i` at this width in metres, readable from both sides */
  make: (i: number, width: number) => THREE.Mesh;
}

export function buildBookingCards(): BookingCardsHandle {
  const print = drawnSurface(COLS * W, ROWS * H);
  const wrap = (ctx: CanvasRenderingContext2D, text: string, width: number, most: number) => {
    const lines: string[] = [];
    let line = '';
    text.split(/\s+/).forEach((word) => {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > width) {
        lines.push(line);
        line = word;
      } else line = next;
    });
    lines.push(line);
    if (lines.length > most) {
      lines.length = most;
      lines[most - 1] = `${lines[most - 1]}…`;
    }
    return lines;
  };
  return {
    paint: (cards) =>
      print.paint((ctx) => {
        ctx.textBaseline = 'alphabetic';
        cards.slice(0, MAX_CARDS).forEach((card, i) => {
          ctx.save();
          ctx.translate((i % COLS) * W, Math.floor(i / COLS) * H);
          ctx.beginPath();
          ctx.rect(0, 0, W, H);
          ctx.clip();
          ctx.fillStyle = card.hex;
          ctx.fillRect(0, 0, W, H);
          ctx.strokeStyle = 'rgba(255,255,255,0.55)';
          ctx.lineWidth = 4;
          ctx.strokeRect(11, 11, W - 22, H - 22);
          ctx.fillStyle = 'rgba(255,255,255,0.86)';
          ctx.font = `700 25px ${BODY}`;
          ctx.fillText('Booking request', 28, 50);
          ctx.fillStyle = '#ffffff';
          ctx.font = `800 41px ${HEADING}`;
          wrap(ctx, card.service, W - 56, 2).forEach((line, n) => ctx.fillText(line, 28, 98 + n * 43, W - 56));
          ctx.font = `800 31px ${BODY}`;
          ctx.fillText(card.when, 28, 187, W - 56);
          ctx.font = `700 27px ${BODY}`;
          ctx.fillText(card.city, 28, 220, W - 56);
          ctx.restore();
        });
      }),
    make: (i, width) => {
      const crop = gridCrop(i, COLS, ROWS);
      const size = { width, height: width / CARD_SHAPE, crop };
      return quads(print.material, [
        { ...size, at: new THREE.Matrix4().makeTranslation(0, 0, 0.001) },
        { ...size, at: new THREE.Matrix4().makeRotationY(Math.PI) },
      ]);
    },
  };
}
