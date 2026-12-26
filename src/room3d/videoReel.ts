/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import posterUrl from '../assets/images/villa_reel_poster.webp';
import { drawCover, loadPicture } from './wallPictures';

const REEL_URL = '/assets/aistudio/reveal_video.mp4';

/** The 360° reveal playing silently on the villa's screens. One video feeds every screen. */
export interface VideoReelHandle {
  material: THREE.MeshBasicMaterial;
  setPlaying: (playing: boolean) => void;
  dispose: () => void;
}

export function createVideoReel(): VideoReelHandle {
  const video = document.createElement('video');
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = 'none';
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.src = REEL_URL;

  // A still until it plays, and if the phone won't play it (Low Power Mode can refuse)
  const still = document.createElement('canvas');
  still.width = 480;
  still.height = 716;
  const poster = new THREE.CanvasTexture(still);
  poster.colorSpace = THREE.SRGBColorSpace;
  const moving = new THREE.VideoTexture(video);
  moving.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map: poster, color: 0xe9e9e9, toneMapped: false });

  let gone = false;
  let wanted = false;
  void loadPicture(posterUrl).then((img) => {
    const ctx = still.getContext('2d');
    if (gone || !img || !ctx) return;
    drawCover(ctx, img, 0, 0, still.width, still.height, 0.5);
    poster.needsUpdate = true;
  });
  video.addEventListener('playing', () => {
    if (!gone) material.map = moving;
  });

  return {
    material,
    setPlaying: (playing) => {
      if (gone || playing === wanted) return;
      wanted = playing;
      if (playing) void video.play().catch(() => undefined);
      else video.pause();
    },
    dispose: () => {
      gone = true;
      video.pause();
      video.removeAttribute('src');
      video.load();
      moving.dispose();
      poster.dispose();
      still.width = still.height = 0;
    },
  };
}
