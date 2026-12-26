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
  /** 0 is closed, 1 is slid open */
  setOpen: (amount: number) => void;
}

const W = 0.098;
const H = 0.17;
const SLIDE = 0.07;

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

const font = (px: number, weight = 800) => `${weight} ${px}px Inter, "Helvetica Neue", Arial, sans-serif`;

function drawSocialScreen(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#faf3e1';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#17757a';
  ctx.fillRect(0, 0, w, 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = font(27);
  ctx.fillText('W Club Social', 16, 41);
  // Chat bubbles, in the app's own colours
  const bubble = (x: number, y: number, bw: number, color: string, lines: number[]) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, bw, 22 + lines.length * 17, 15);
    ctx.fill();
    ctx.fillStyle = color === '#ffffff' ? '#1b1815' : '#ffffff';
    ctx.globalAlpha = 0.75;
    lines.forEach((lw, i) => ctx.fillRect(x + 15, y + 15 + i * 17, lw, 7));
    ctx.globalAlpha = 1;
  };
  bubble(14, 78, 168, '#ffffff', [130, 92]);
  bubble(76, 146, 166, '#34a86c', [128, 74]);
  bubble(14, 214, 142, '#ffffff', [104]);
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(0, h - 48, w, 48);
  ctx.fillStyle = '#1b1815';
  ctx.font = font(19);
  ctx.textAlign = 'center';
  ctx.fillText('Chat    Looks    Deals', w / 2, h - 17);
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
    emissiveIntensity: 0.25,
    roughness: 0.5,
  });
  keysMat.addEventListener('dispose', () => keysTex.dispose());
  add(group, new THREE.PlaneGeometry(W * 0.9, SLIDE * 0.94), keysMat, 0, -H / 2 + SLIDE / 2 + 0.002, -0.0007);

  // Upper half: screen and W button, sliding up over the keypad
  const top = new THREE.Group();
  group.add(top);
  add(top, softBox(W, H, 0.011, 0.005), dark, 0, 0, 0.0055);
  add(top, softBox(W + 0.003, H + 0.003, 0.004, 0.0018), gold, 0, 0, 0.0055);
  const screenTex = printed(256, 320, drawSocialScreen);
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissive: 0xffffff,
    emissiveMap: screenTex,
    emissiveIntensity: 0.6,
    roughness: 0.2,
  });
  screenMat.addEventListener('dispose', () => screenTex.dispose());
  add(top, new THREE.PlaneGeometry(W * 0.86, W * 0.86 * 1.25), screenMat, 0, 0.022, 0.0114);
  const button = add(top, softBox(0.026, 0.026, 0.004, 0.0018), gold, 0, -0.058, 0.0122);
  button.rotation.z = Math.PI / 4;
  [-1, 1].forEach((s) => add(top, softBox(0.022, 0.011, 0.003, 0.0014), stripes, s * 0.033, -0.058, 0.0118));
  add(top, new THREE.BoxGeometry(0.026, 0.0025, 0.001), gold, 0, H / 2 - 0.006, 0.0114);

  return {
    group,
    setOpen: (amount) => {
      top.position.y = THREE.MathUtils.clamp(amount, 0, 1) * SLIDE;
    },
  };
}
