/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { softBox } from './softBox';

/**
 * Biggs's pearl-white & brushed-silver smartphone matching the reference design:
 * clean alabaster front bezel with top earpiece + selfie camera, bottom pill sensor,
 * normal rectangular WClubBiggs VIP Social display, and dual rear camera lenses.
 */
export interface SlidePhoneHandle {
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

function printed(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (ctx) draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const font = (px: number, weight = 800) => `${weight} ${px}px "Plus Jakarta Sans", -apple-system, Arial, sans-serif`;

function drawReferencePhoneScreen(ctx: CanvasRenderingContext2D, w: number, h: number) {
  // Clean warm cream WClubBiggs VIP Social display inside crisp rectangular screen
  ctx.fillStyle = '#faf3e1';
  ctx.fillRect(0, 0, w, h);

  // Dark starry top status bar matching reference (time left, weather/VIP right)
  ctx.fillStyle = '#0e1318';
  ctx.fillRect(0, 0, w, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = font(12, 700);
  ctx.fillText('10:40 am', 10, 19);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f4d482';
  ctx.fillText('83° · VIP', w - 10, 19);
  ctx.textAlign = 'left';

  // WClubBiggs VIP Social header
  ctx.fillStyle = '#17757a';
  ctx.fillRect(0, 28, w, 46);
  ctx.fillStyle = '#ffffff';
  ctx.font = font(19);
  ctx.fillText('WClubBiggs VIP', 14, 57);
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.roundRect(w - 54, 40, 42, 22, 11);
  ctx.fill();
  ctx.fillStyle = '#1b1815';
  ctx.font = font(11, 900);
  ctx.textAlign = 'center';
  ctx.fillText('VIP', w - 33, 55);
  ctx.textAlign = 'left';

  // Feed & VIP Lounge cards
  const card = (x: number, y: number, bw: number, color: string, lines: number[]) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, bw, 24 + lines.length * 16, 13);
    ctx.fill();
    ctx.strokeStyle = 'rgba(27,24,21,0.12)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = color === '#ffffff' ? '#1b1815' : '#ffffff';
    ctx.globalAlpha = 0.78;
    lines.forEach((lw, i) => ctx.fillRect(x + 14, y + 15 + i * 16, lw, 6));
    ctx.globalAlpha = 1;
  };
  card(12, 86, 188, '#ffffff', [144, 102]);
  card(56, 154, 188, '#248f60', [140, 92]);
  card(12, 222, 174, '#ffffff', [124, 86]);
  card(74, 290, 170, '#17757a', [122]);

  // Bottom social navigation bar
  ctx.fillStyle = '#0c3a3d';
  ctx.fillRect(0, h - 42, w, 42);
  ctx.fillStyle = '#f4d482';
  ctx.font = font(15, 800);
  ctx.textAlign = 'center';
  ctx.fillText('Feed   Fits   Chat', w / 2, h - 16);
  ctx.textAlign = 'left';
}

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

  const screenTex = printed(256, 390, drawReferencePhoneScreen);
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissive: 0xffffff,
    emissiveMap: screenTex,
    emissiveIntensity: 0.35,
    roughness: 0.14,
  });
  screenMat.addEventListener('dispose', () => screenTex.dispose());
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
  };
}
