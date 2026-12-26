/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type * as THREE from 'three';
import sealUrl from '../assets/images/villa_seal_512.webp';
import type { WallVideo } from '../services/villaMedia';
import { gridCrop } from './quads';
import { drawCover, drawnSurface, loadPicture } from './wallPictures';

/** How many of the newest videos hang in the villa */
export const COVER_COUNT = 5;
const CELL_W = 304;
const CELL_H = 540;

/** Covers of the newest videos, side by side in one picture that every screen shows a slice of. */
export interface VideoCoversHandle {
  material: THREE.MeshBasicMaterial;
  crop: (i: number) => [number, number, number, number];
  setVideos: (videos: WallVideo[]) => void;
  /** The picture itself, for screens that paint it into something else */
  picture: HTMLCanvasElement;
  /** Calls back whenever the covers change */
  onChange: (listener: () => void) => void;
}

export function createVideoCovers(): VideoCoversHandle {
  const { material, paint } = drawnSurface(CELL_W * COVER_COUNT, CELL_H);
  const covers: (HTMLImageElement | null)[] = Array(COVER_COUNT).fill(null);
  let seal: HTMLImageElement | null = null;
  let request = 0;

  const listeners: (() => void)[] = [];

  const draw = () => {
    paint((ctx) => {
      covers.forEach((img, i) => {
        const x = i * CELL_W;
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, 0, CELL_W, CELL_H);
        ctx.clip();
        ctx.fillStyle = '#0c332d';
        ctx.fillRect(x, 0, CELL_W, CELL_H);
        const mid = x + CELL_W / 2;
        if (img) {
          // YouTube frames a tall video inside a 4:3 cover: keep the tall middle
          const tall = document.createElement('canvas');
          tall.width = Math.round((img.height * CELL_W) / CELL_H);
          tall.height = img.height;
          tall.getContext('2d')?.drawImage(img, -(img.width - tall.width) / 2, 0);
          drawCover(ctx, tall, x, 0, CELL_W, CELL_H);
          tall.width = tall.height = 0;
        } else if (seal) {
          ctx.beginPath();
          ctx.arc(mid, CELL_H * 0.42, 92, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.drawImage(seal, mid - 86, CELL_H * 0.42 - 86, 172, 172);
        }
        // Play button
        const y = CELL_H * 0.84;
        ctx.beginPath();
        ctx.arc(mid, y, 38, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(8, 30, 32, 0.78)';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#f4d482';
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(mid - 11, y - 17);
        ctx.lineTo(mid + 19, y);
        ctx.lineTo(mid - 11, y + 17);
        ctx.fill();
        ctx.restore();
      });
    });
    listeners.forEach((listener) => listener());
  };

  draw();
  void loadPicture(sealUrl).then((img) => {
    seal = img;
    draw();
  });

  return {
    material,
    picture: material.map.image,
    onChange: (listener) => listeners.push(listener),
    crop: (i) => gridCrop(i, COVER_COUNT, 1),
    setVideos: (videos) => {
      const mine = ++request;
      void Promise.all(covers.map((_, i) => (videos[i] ? loadPicture(videos[i].coverUrl) : null))).then((loaded) => {
        if (mine !== request) return;
        loaded.forEach((img, i) => (covers[i] = img));
        draw();
      });
    },
  };
}
