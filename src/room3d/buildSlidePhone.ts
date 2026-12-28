/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { drawPhoneFeed, type BiggsPost } from './socialScreens';
import { softBox } from './softBox';

/**
 * Biggs's pearl-white & brushed-silver smartphone matching the reference design:
 * clean alabaster front bezel with top earpiece + selfie camera, bottom pill sensor,
 * normal rectangular WClubBiggs VIP Social display, and dual rear camera lenses.
 */
export interface SlidePhoneHandle {
  /** What's on its screen */
  setPosts: (posts: BiggsPost[]) => void;
  group: THREE.Group;
  /** Front display assembly */
  top: THREE.Group;
  /** Generous invisible raycast collider for touch/mouse picking */
  hitProxy: THREE.Mesh;
  /** 0 is pocket/sleep, 1 is awake full brightness */
  setOpen: (amount: number) => void;
  getOpen: () => number;
}

const W = 0.088;
const H = 0.178;
const D = 0.011;

export function buildSlidePhone(): SlidePhoneHandle {
  const group = new THREE.Group();
  group.name = 'BiggsIphoneDuo';

  const silverRim = new THREE.MeshStandardMaterial({
    color: 0xb7bdc6,
    roughness: 0.24,
    metalness: 0.86,
  });
  const pearlWhite = new THREE.MeshStandardMaterial({
    color: 0xe6e4df,
    roughness: 0.26,
    metalness: 0.08,
  });
  const darkSlot = new THREE.MeshStandardMaterial({
    color: 0x181a1d,
    roughness: 0.35,
    metalness: 0.3,
  });
  const lensGlass = new THREE.MeshStandardMaterial({
    color: 0x070c14,
    roughness: 0.08,
    metalness: 0.85,
  });

  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  // Brushed silver metallic outer rim + pearl-white front & back body
  add(group, softBox(W, H, D, 0.0045), silverRim, 0, 0, 0);
  add(group, softBox(W - 0.0035, H - 0.0035, D + 0.0008, 0.0035), pearlWhite, 0, 0, 0);

  // Side metallic power & volume buttons
  add(group, new THREE.BoxGeometry(0.0022, 0.022, 0.004), silverRim, W / 2 + 0.0008, 0.028, 0);
  add(group, new THREE.BoxGeometry(0.0022, 0.016, 0.004), silverRim, -W / 2 - 0.0008, 0.036, 0);
  add(group, new THREE.BoxGeometry(0.0022, 0.016, 0.004), silverRim, -W / 2 - 0.0008, 0.014, 0);

  // Rear dual vertical camera island (iPhone Duo) + flash
  add(group, softBox(0.026, 0.052, 0.0042, 0.002), darkSlot, -0.021, 0.052, -D / 2 - 0.0018);
  [0.063, 0.041].forEach((ly) => {
    const ring = add(group, new THREE.CylinderGeometry(0.009, 0.009, 0.0035, 18), silverRim, -0.021, ly, -D / 2 - 0.0042);
    ring.rotation.x = Math.PI / 2;
    const lens = add(group, new THREE.CylinderGeometry(0.0068, 0.0068, 0.004, 16), lensGlass, -0.021, ly, -D / 2 - 0.0045);
    lens.rotation.x = Math.PI / 2;
  });
  const flash = add(
    group,
    new THREE.CylinderGeometry(0.003, 0.003, 0.002, 12),
    new THREE.MeshStandardMaterial({ color: 0xfff5d6, emissive: 0xffe4a0, emissiveIntensity: 0.25, roughness: 0.2 }),
    -0.002,
    0.052,
    -D / 2 - 0.0022
  );
  flash.rotation.x = Math.PI / 2;

  // Front face matching the reference: white top bezel (earpiece + selfie lens), crisp screen, white bottom chin (pill button)
  const top = new THREE.Group();
  top.name = 'BiggsIphoneDuoScreen';
  group.add(top);

  // Top earpiece slot & selfie camera lens on the pearl-white upper bezel
  add(top, new THREE.BoxGeometry(0.019, 0.0028, 0.0012), darkSlot, -0.002, H / 2 - 0.009, D / 2 + 0.0008);
  const selfieCam = add(top, new THREE.CylinderGeometry(0.0022, 0.0022, 0.0012, 12), lensGlass, 0.013, H / 2 - 0.009, D / 2 + 0.0008);
  selfieCam.rotation.x = Math.PI / 2;

  // Bottom pill home/speaker sensor on the pearl-white chin bezel
  add(top, new THREE.BoxGeometry(0.012, 0.0028, 0.0012), darkSlot, 0, -H / 2 + 0.0095, D / 2 + 0.0008);

  // The W Club feed, with his real posts once they've loaded
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 585;
  const ctx = canvas.getContext('2d');
  const screenTex = new THREE.CanvasTexture(canvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.anisotropy = 4;
  let gone = false;
  const setPosts = (posts: BiggsPost[]) => {
    if (!ctx || gone) return;
    ctx.setTransform(1.5, 0, 0, 1.5, 0, 0);
    drawPhoneFeed(ctx, 256, 390, posts);
    screenTex.needsUpdate = true;
  };
  setPosts([]);
  // Lit from inside, so its colours don't change with the room's light
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false });
  screenMat.addEventListener('dispose', () => {
    gone = true;
    screenTex.dispose();
  });
  add(top, new THREE.PlaneGeometry(W - 0.01, H - 0.036), screenMat, 0, 0.001, D / 2 + 0.0011);

  // Generous invisible collider for effortless raycast picking
  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(W * 2.2, H * 1.5, 0.08),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hitProxy.position.set(0, 0, 0.004);
  hitProxy.userData.isSlidePhoneHit = true;
  group.add(hitProxy);

  let currentOpen = 0;

  return {
    group,
    top,
    hitProxy,
    setOpen: (amount) => {
      currentOpen = THREE.MathUtils.clamp(amount, 0, 1);
      screenMat.emissiveIntensity = 0.22 + currentOpen * 0.85;
    },
    getOpen: () => currentOpen,
    setPosts,
  };
}
