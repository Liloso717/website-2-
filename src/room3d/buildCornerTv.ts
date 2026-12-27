/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { quads } from './quads';
import { softBox } from './softBox';
import type { VideoCoversHandle } from './videoCovers';
import type { VideoReelHandle } from './videoReel';
import { BODY, drawnSurface, HEADING, siteFonts } from './wallPictures';

export interface CornerTvHandle {
  group: THREE.Group;
  setNowPlaying: (label: string) => void;
  dispose: () => void;
}

/**
 * The shop's TV, hung from the ceiling in the back corner and turned to the room. His videos are
 * tall, so three play side by side: the reel in the middle, the two newest on either side.
 */
export function buildCornerTv(
  mats: { black: THREE.Material; metal: THREE.Material },
  covers: VideoCoversHandle,
  reel: VideoReelHandle,
  ceilingY: number
): CornerTvHandle {
  const root = new THREE.Group();
  const tv = new THREE.Group();
  tv.position.set(4.92, 2.62, -2.62);
  tv.rotation.order = 'YXZ';
  tv.rotation.set(0.16, -0.62, 0);
  root.add(tv);

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  add(softBox(1.4, 0.81, 0.055, 0.016, 2), mats.black, 0, 0, 0, tv).castShadow = true;
  add(new THREE.BoxGeometry(0.3, 0.2, 0.05), mats.metal, 0, 0.05, -0.05, tv);

  const w = 0.443;
  const h = 0.675;
  const place = (x: number) => new THREE.Matrix4().makeTranslation(x, 0.0375, 0.0295);
  // The covers are taller than their slots here, so each loses a little off its top and bottom
  const trim = ([l, , r]: [number, number, number, number]): [number, number, number, number] => {
    const keep = (304 * h) / w / 540;
    return [l, 0.3 * (1 - keep), r, 0.3 * (1 - keep) + keep];
  };
  tv.add(
    quads(covers.material, [
      { width: w, height: h, at: place(-0.45), crop: trim(covers.crop(0)) },
      { width: w, height: h, at: place(0.45), crop: trim(covers.crop(1)) },
    ])
  );
  tv.add(quads(reel.material, [{ width: w, height: h, at: place(0) }]));

  const bar = drawnSurface(1024, 56);
  let nowPlayingText = 'Now playing: 360° reveal';
  const paint = () =>
    bar.paint((ctx, width, height) => {
      ctx.fillStyle = '#0c3a3d';
      ctx.fillRect(0, 0, width, height);
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#f4d482';
      ctx.font = `800 31px ${HEADING}`;
      ctx.fillText('W Club TV', 20, height / 2 + 1);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.font = `600 26px ${BODY}`;
      ctx.fillText(nowPlayingText, width - 20, height / 2 + 1, width - 260);
    });
  paint();
  void siteFonts().then(paint);
  add(new THREE.PlaneGeometry(1.343, 0.073), bar.material, 0, -0.3435, 0.0295, tv);

  // Pole from the ceiling to the back of the set
  tv.updateMatrixWorld(true);
  const mount = new THREE.Vector3(0, 0.05, -0.1).applyMatrix4(tv.matrixWorld);
  add(new THREE.CylinderGeometry(0.022, 0.022, ceilingY - mount.y, 12), mats.metal, mount.x, (ceilingY + mount.y) / 2, mount.z, root);
  add(new THREE.CylinderGeometry(0.1, 0.1, 0.025, 20), mats.metal, mount.x, ceilingY - 0.014, mount.z, root);

  return {
    group: root,
    setNowPlaying: (label: string) => {
      const cleaned = label.trim() || 'Now playing: 360° reveal';
      if (cleaned === nowPlayingText) return;
      nowPlayingText = cleaned;
      paint();
    },
    dispose: () => {
      bar.material.map?.dispose();
      bar.material.dispose();
    },
  };
}
