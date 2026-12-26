/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { softBox } from './softBox';

/**
 * Biggs's W Club slide phone, an original design: tiger-stripe teal shell, gold trim, square
 * gold W button, and a keypad that slides out. The screen shows the W Club Social app.
 */
export interface SlidePhoneHandle {
  group: THREE.Group;
  /** Upper sliding face (screen + gold W button) */
  top: THREE.Group;
  /** Generous invisible raycast collider so mobile thumbs & cursors easily grab the phone */
  hitProxy: THREE.Mesh;
  /** 0 is closed, 1 is slid open */
  setOpen: (amount: number) => void;
  getOpen: () => number;
  /** The lit screen, so the camera can look at it */
  screen: THREE.Object3D;
  /** Puts the newest videos on the W Club Social feed */
  setFeed: (feed: PhoneFeed) => void;
}

export interface PhoneFeed {
  /** Covers side by side, `count` of them */
  picture: HTMLCanvasElement;
  count: number;
  posts: { title: string; note: string }[];
}

const W = 0.098;
const H = 0.17;
const SLIDE = 0.074;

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

function drawSocialScreen(ctx: CanvasRenderingContext2D, w: number, h: number, feed?: PhoneFeed) {
  // Warm cream W Club Social canvas
  ctx.fillStyle = '#faf3e1';
  ctx.fillRect(0, 0, w, h);

  // Top status & W Club Social brand header
  ctx.fillStyle = '#0c3a3d';
  ctx.fillRect(0, 0, w, 18);
  ctx.fillStyle = '#f4d482';
  ctx.font = font(11, 700);
  ctx.fillText('WCLUB 5G', 10, 13);
  ctx.textAlign = 'right';
  ctx.fillText('100%', w - 10, 13);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#17757a';
  ctx.fillRect(0, 18, w, 46);
  ctx.fillStyle = '#ffffff';
  ctx.font = font(23);
  ctx.fillText('W Club Social', 14, 49);

  // Two posts side by side: his newest videos, or blank cards until they arrive
  [0, 1].forEach((i) => {
    const post = feed?.posts[i];
    const x = 12 + i * 119;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, 74, 113, 158, 10);
    ctx.clip();
    ctx.fillStyle = '#17757a';
    ctx.fillRect(x, 74, 113, 158);
    if (feed && post) {
      const cell = feed.picture.width / feed.count;
      const tall = (cell * 158) / 113;
      ctx.drawImage(feed.picture, i * cell, (feed.picture.height - tall) * 0.35, cell, tall, x, 74, 113, 158);
    }
    ctx.restore();
    ctx.fillStyle = '#1b1815';
    ctx.font = font(14);
    ctx.fillText(post?.title ?? 'Loading', x + 2, 249, 109);
    ctx.fillStyle = '#6b5f4f';
    ctx.font = font(11, 600);
    ctx.fillText(post?.note ?? '@mrbiggs717o', x + 2, 264, 109);
  });

  // Subtle slide-up prompt bar above gold tab bar
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(0, h - 46, w, 46);
  ctx.fillStyle = '#1b1815';
  ctx.font = font(18);
  ctx.textAlign = 'center';
  ctx.fillText('Fits   For You   Profile', w / 2, h - 17);
}

function drawStripes(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#2a9d9a';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#0c3a3d';
  for (let i = 0; i < 9; i++) {
    const y = i * (h / 8) - 8;
    const left = i % 2 === 0;
    const x = left ? 0 : w;
    const reach = w * (0.5 + 0.18 * Math.sin(i * 2.3)) * (left ? 1 : -1);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + reach * 0.55, y - 12, x + reach, y + 20);
    ctx.quadraticCurveTo(x + reach * 0.5, y + 12, x, y + 20);
    ctx.fill();
  }
}

export function buildSlidePhone(): SlidePhoneHandle {
  const group = new THREE.Group();
  group.name = 'BiggsSlidePhone';
  const gold = new THREE.MeshStandardMaterial({ color: 0xd8b15a, roughness: 0.24, metalness: 0.88 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0c3a3d, roughness: 0.4, metalness: 0.2 });
  const stripesTex = printed(128, 224, drawStripes);
  const stripes = new THREE.MeshStandardMaterial({ map: stripesTex, roughness: 0.3, metalness: 0.15 });
  stripes.addEventListener('dispose', () => stripesTex.dispose());

  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  // Lower half: the keypad stays in the hand
  add(group, softBox(W, H, 0.012, 0.005), stripes, 0, 0, -0.007);
  const keysTex = printed(256, 200, (ctx, w, h) => {
    ctx.fillStyle = '#0c3a3d';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.font = font(26);
    '123456789*0#'.split('').forEach((key, i) => {
      const x = 12 + (i % 3) * 79;
      const y = 10 + Math.floor(i / 3) * 46;
      ctx.fillStyle = '#f4eee0';
      ctx.beginPath();
      ctx.roundRect(x, y, 73, 39, 9);
      ctx.fill();
      ctx.fillStyle = '#0c3a3d';
      ctx.fillText(key, x + 36, y + 29);
    });
  });
  const keysMat = new THREE.MeshStandardMaterial({
    map: keysTex,
    emissive: 0xffffff,
    emissiveMap: keysTex,
    emissiveIntensity: 0.08,
    roughness: 0.5,
  });
  keysMat.addEventListener('dispose', () => keysTex.dispose());
  add(group, new THREE.PlaneGeometry(W * 0.9, SLIDE * 0.94), keysMat, 0, -H / 2 + SLIDE / 2 + 0.002, -0.0007);

  // Upper half: screen and W button, sliding up over the keypad
  const top = new THREE.Group();
  top.name = 'BiggsSlidePhoneTop';
  group.add(top);
  add(top, softBox(W, H, 0.011, 0.005), dark, 0, 0, 0.0055);
  add(top, softBox(W + 0.003, H + 0.003, 0.004, 0.0018), gold, 0, 0, 0.0055);
  // Drawn at 256 by 320, printed at twice that so it stays crisp up close
  const paintScreen = (ctx: CanvasRenderingContext2D, feed?: PhoneFeed) => {
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.textAlign = 'left';
    drawSocialScreen(ctx, 256, 320, feed);
  };
  const screenTex = printed(512, 640, (ctx) => paintScreen(ctx));
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissive: 0xffffff,
    emissiveMap: screenTex,
    emissiveIntensity: 0.34,
    roughness: 0.2,
  });
  screenMat.addEventListener('dispose', () => screenTex.dispose());
  const screen = add(top, new THREE.PlaneGeometry(W * 0.86, W * 0.86 * 1.25), screenMat, 0, 0.022, 0.0114);
  const button = add(top, softBox(0.026, 0.026, 0.004, 0.0018), gold, 0, -0.058, 0.0122);
  button.rotation.z = Math.PI / 4;
  [-1, 1].forEach((s) => add(top, softBox(0.022, 0.011, 0.003, 0.0014), stripes, s * 0.033, -0.058, 0.0118));
  add(top, new THREE.BoxGeometry(0.026, 0.0025, 0.001), gold, 0, H / 2 - 0.006, 0.0114);

  // Generous invisible collider box for effortless touch/mouse drag-up picking
  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(W * 2.2, (H + SLIDE) * 1.85, 0.085),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hitProxy.position.set(0, SLIDE * 0.3, 0.006);
  hitProxy.userData.isSlidePhoneHit = true;
  group.add(hitProxy);

  let currentOpen = 0;

  return {
    group,
    top,
    hitProxy,
    setOpen: (amount) => {
      currentOpen = THREE.MathUtils.clamp(amount, 0, 1);
      top.position.y = currentOpen * SLIDE;
      screenMat.emissiveIntensity = 0.34 + currentOpen * 0.68;
      keysMat.emissiveIntensity = 0.08 + currentOpen * 0.5;
    },
    getOpen: () => currentOpen,
    screen,
    setFeed: (feed) => {
      const ctx = screenTex.image.getContext('2d');
      if (!ctx) return;
      paintScreen(ctx, feed);
      screenTex.needsUpdate = true;
    },
  };
}
