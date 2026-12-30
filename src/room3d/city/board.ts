/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { releaseCanvas } from '../../dressup/utils/mobilePerf';
import coverUrl from '../../assets/images/lookbook_cover_fw_768.webp';
import heroUrl from '../../assets/images/hero_front_1600.webp';
import logoUrl from '../../assets/images/wclub_storefront_logo.webp';
import { drawCover, HEADING, loadPicture } from '../wallPictures';
import { OLD_STADIUM } from './eastBank';

/** Where each one is on the picture: from the left, from the top, and how big */
type Patch = [x: number, y: number, w: number, h: number];
const WELCOME: Patch = [0, 0, 1024, 410];
const SCREENS: Patch[] = [
  [0, 414, 338, 610],
  [342, 414, 340, 610],
  [686, 414, 338, 610],
];
const SIZE = 1024;

/**
 * His boards round the city, all on one picture: the big one on the end of the old stadium that faces the house, 41 metres
 * across, and the three tall screens over Fifth and Broadway.
 */
export function buildBoards(light = false): { geometry: THREE.BufferGeometry; picture: THREE.CanvasTexture } {
  const scale = light ? 0.5 : 1;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.round(SIZE * scale);
  const ctx = canvas.getContext('2d');
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = light ? 4 : 8; // read at an angle from the roof; keep the lettering crisp
  let gone = false;
  picture.addEventListener('dispose', () => {
    gone = true;
    releaseCanvas(canvas);
  });

  const draw = (stripes: HTMLImageElement | null, logo: HTMLImageElement | null, hero: HTMLImageElement | null, cover: HTMLImageElement | null) => {
    if (!ctx || gone) return;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const tiger = ([x, y, w, h]: Patch, strength: number) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.fillStyle = '#0c3a44';
      ctx.fillRect(x, y, w, h);
      if (stripes) {
        const [tw, th] = [430, (430 * stripes.height) / stripes.width];
        ctx.globalAlpha = strength;
        for (let a = x; a < x + w; a += tw) for (let b = y; b < y + h; b += th) ctx.drawImage(stripes, a, b, tw, th);
      }
      ctx.restore();
    };
    tiger(WELCOME, 0.34);
    if (logo) ctx.drawImage(logo, 22, 14, 382, 382);
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.font = `700 58px ${HEADING}`;
    ctx.fillText('WELCOME TO', 700, 130, 540);
    // ca$hville in the same spot and size NASHVILLE had:
    // chunky white letters, green $, no outline, bouncing a little letter to letter
    const word = 'ca$hville';
    const rounded = `'Arial Rounded MT Bold', 'Nunito', ${HEADING}`;
    let size = 108;
    ctx.font = `900 ${size}px ${rounded}`;
    const widths = [...word].map((ch) => ctx.measureText(ch).width * 0.94);
    size = Math.floor((size * 570) / widths.reduce((a, b) => a + b, 0));
    ctx.font = `900 ${size}px ${rounded}`;
    const scaled = widths.map((w) => (w * size) / 108);
    let cursor = 700 - scaled.reduce((a, b) => a + b, 0) / 2;
    [...word].forEach((ch, i) => {
      const w = scaled[i];
      ctx.save();
      ctx.translate(cursor + w / 2, 238 + [3, -2, 1, -3, 2, -1, 3, -2, 2][i]);
      ctx.rotate([-0.045, 0.03, -0.02, 0.04, -0.035, 0.025, -0.03, 0.035, -0.04][i]);
      ctx.fillStyle = ch === '$' ? '#1faa3c' : '#ffffff';
      ctx.fillText(ch, 0, 0);
      ctx.restore();
      cursor += w;
    });
    ctx.fillStyle = '#f4b93a';
    ctx.fillRect(430, 322, 540, 9);

    // Him, his logo, and the lookbook
    const [him, mark, book] = SCREENS;
    ctx.fillStyle = '#f4b93a';
    ctx.fillRect(...him);
    if (hero) {
      // It's on white, which lets the gold through
      ctx.save();
      ctx.beginPath();
      ctx.rect(...him);
      ctx.clip();
      ctx.globalCompositeOperation = 'multiply';
      const h = 610 * 1.12;
      const w = (h * hero.width) / hero.height;
      ctx.drawImage(hero, him[0] + (him[2] - w) / 2, him[1] + 6, w, h);
      ctx.restore();
    }
    tiger(mark, 0.9);
    if (logo) ctx.drawImage(logo, mark[0] + 12, mark[1] + 146, 316, 316);
    ctx.fillStyle = '#e9e6df';
    ctx.fillRect(...book);
    if (cover) {
      drawCover(ctx, cover, book[0], book[1] + 176, book[2], 254, 0.4);
      ctx.fillStyle = '#0c3a44';
      ctx.font = `800 60px ${HEADING}`;
      ctx.fillText('LOOKBOOK', book[0] + book[2] / 2, book[1] + 92, 300);
      ctx.font = `700 34px ${HEADING}`;
      ctx.fillText('THE W CLUB', book[0] + book[2] / 2, book[1] + 508, 300);
    }
    picture.needsUpdate = true;
  };
  draw(null, null, null, null);
  void Promise.all(['/assets/villa/stripes.webp', logoUrl, heroUrl, coverUrl].map(loadPicture)).then(([stripes, logo, hero, cover]) => draw(stripes, logo, hero, cover));

  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  /** A flat board: its middle, which way is along it to the right as you read it, and its size */
  const board = ([x, y, w, h]: Patch, middle: [number, number, number], along: [number, number], wide: number, tall: number) => {
    const [ax, az] = along;
    const corner = (s: number, t: number) => [middle[0] + (ax * s * wide) / 2, middle[1] + (t * tall) / 2, middle[2] + (az * s * wide) / 2];
    const [u0, u1, v0, v1] = [x / SIZE, (x + w) / SIZE, 1 - (y + h) / SIZE, 1 - y / SIZE];
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      position.push(...corner(s, t));
      normal.push(-az, 0, ax);
      uv.push(s < 0 ? u0 : u1, t < 0 ? v0 : v1);
    }
  };
  board(WELCOME, [126.4 - OLD_STADIUM[0], 23, OLD_STADIUM[1]], [0, -1], 41, 16.4);
  board(SCREENS[0], [-14, 22.6, 538.4], [-1, 0], 12.4, 22.4);
  board(SCREENS[1], [-29.5, 22.6, 538.4], [-1, 0], 12.4, 22.4);
  board(SCREENS[2], [-45, 22.6, 538.4], [-1, 0], 12.4, 22.4);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return { geometry, picture };
}
