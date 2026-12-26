/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type * as THREE from 'three';
import onsetUrl from '../assets/images/villa_photo_onset.webp';
import portraitUrl from '../assets/images/villa_photo_portrait.webp';
import sessionUrl from '../assets/images/villa_photo_session.webp';
import type { VideoCoversHandle } from './videoCovers';
import { BODY, drawCover, drawnSurface, HEADING, loadPicture, siteFonts } from './wallPictures';

const TABS = ['Music', 'Photo & Visuals', 'Social', 'Merch', 'Book Me'];
const OPEN_TAB = 1;

/** The studio PC, with the site open on Photo & Visuals: newest videos and his photos. */
export function createPcScreen(covers: VideoCoversHandle): THREE.MeshBasicMaterial {
  const { material, paint } = drawnSurface(1120, 576);
  const photos: (HTMLImageElement | null)[] = [null, null, null];

  const draw = () =>
    paint((ctx, w, h) => {
      ctx.fillStyle = '#eceafa';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, 74);
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#0c3a3d';
      ctx.font = `800 31px ${HEADING}`;
      ctx.fillText('The W Club Biggs', 28, 39, 370);
      let x = w - 28;
      ctx.font = `700 23px ${BODY}`;
      for (let i = TABS.length - 1; i >= 0; i--) {
        const width = ctx.measureText(TABS[i]).width;
        x -= width;
        ctx.fillStyle = i === OPEN_TAB ? '#138a86' : '#4d5570';
        ctx.fillText(TABS[i], x, 39);
        if (i === OPEN_TAB) ctx.fillRect(x, 68, width, 6);
        x -= 26;
      }
      ctx.fillStyle = '#16182b';
      ctx.font = `800 40px ${HEADING}`;
      ctx.fillText('Photo & Visuals', 28, 122);

      const tile = 168;
      for (let i = 0; i < 6; i++) {
        const left = 28 + i * (tile + 11.2);
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(left, 166, tile, 374, 16);
        ctx.clip();
        ctx.fillStyle = '#c9c6e2';
        ctx.fillRect(left, 166, tile, 374);
        const photo = photos[(i - 1) / 2];
        if (i % 2 === 0) {
          const [l, , r] = covers.crop(i / 2);
          const sheet = covers.picture;
          const cell = (r - l) * sheet.width;
          const slice = (sheet.height * tile) / 374;
          ctx.drawImage(sheet, l * sheet.width + (cell - slice) / 2, 0, slice, sheet.height, left, 166, tile, 374);
        } else if (photo) {
          drawCover(ctx, photo, left, 166, tile, 374);
        }
        ctx.restore();
      }
    });

  draw();
  covers.onChange(draw);
  void siteFonts().then(draw);
  void Promise.all([sessionUrl, portraitUrl, onsetUrl].map(loadPicture)).then((loaded) => {
    loaded.forEach((img, i) => (photos[i] = img));
    draw();
  });
  return material;
}
