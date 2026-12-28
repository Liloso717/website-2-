/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { BOOK_ME_PRESETS } from '../components/tour/bookingPresets';
import { LIQUID_TAB_STYLES, SORTED_FOLDER_SECTIONS } from '../components/tour/bookingTabs';
import type { BookMeGroupId } from '../components/tour/types';
import { softBox } from './softBox';

/**
 * Biggs's Book Me folder: the same five coloured tabs, champagne pocket and paperclip as the
 * Book Me page, drawn from the page's own tab list. Both faces are printed. Centred on its middle.
 */

const WIDTH = 0.36;
/** The folder is laid out in a 360 by 460 grid */
const GRID_W = 360;
const GRID_H = 460;
const UNIT = WIDTH / GRID_W;
const SCALE = 1.5;

type Ctx = CanvasRenderingContext2D;

/** Turns the page's CSS gradient into the same gradient on a canvas. */
function cssGradient(ctx: Ctx, css: string, w: number, h: number): CanvasGradient {
  const g = ctx.createLinearGradient(0, 0, w, h * 0.6);
  for (const m of css.matchAll(/rgba\((\d+), (\d+), (\d+), [\d.]+\) (\d+)%/g)) {
    g.addColorStop(Number(m[4]) / 100, `rgb(${m[1]},${m[2]},${m[3]})`);
  }
  return g;
}

function roundedTop(ctx: Ctx, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.lineTo(w - r, 0);
  ctx.quadraticCurveTo(w, 0, w, r);
  ctx.lineTo(w, h);
  ctx.closePath();
}

const font = (px: number, weight = 800) => `${weight} ${px}px Inter, "Helvetica Neue", Arial, sans-serif`;

/** Lifts one tab out of the folder, on both faces, and settles the rest back in. Call it every frame. */
export function folderTabs(folder: THREE.Object3D) {
  const tabs: { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>; id: string; y: number; z: number }[] = [];
  folder.traverse((o) => {
    if (o.name.startsWith('tab-')) tabs.push({ mesh: o as never, id: o.name.slice(4), y: o.position.y, z: o.position.z });
  });
  return (open: BookMeGroupId | null, dt: number) =>
    tabs.forEach(({ mesh, id, y, z }) => {
      const up = open === id ? 1 : 0;
      mesh.position.y = THREE.MathUtils.damp(mesh.position.y, y + up * 13 * UNIT, 12, dt);
      // In front of the tabs it slides past, still behind the pocket
      mesh.position.z = up ? 0.0245 : z;
      mesh.material.emissiveIntensity = THREE.MathUtils.damp(mesh.material.emissiveIntensity, up ? 0.5 : open ? 0.06 : 0.22, 12, dt);
    });
}

export function buildBookingFolder(): THREE.Group {
  const folder = new THREE.Group();
  const face = new THREE.Group();

  /** One printed card in the stack. Position and size are in the 360 by 460 grid. */
  const layer = (x: number, y: number, w: number, h: number, z: number, draw: (ctx: Ctx) => void, name = '') => {
    const c = document.createElement('canvas');
    c.width = w * SCALE;
    c.height = h * SCALE;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.scale(SCALE, SCALE);
      draw(ctx);
    }
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const mat = new THREE.MeshStandardMaterial({
      map,
      emissive: 0xffffff,
      emissiveMap: map,
      emissiveIntensity: 0.22,
      roughness: 0.32,
      alphaTest: 0.5,
    });
    mat.addEventListener('dispose', () => map.dispose());
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w * UNIT, h * UNIT), mat);
    m.position.set((x + w / 2 - GRID_W / 2) * UNIT, (GRID_H / 2 - y - h / 2) * UNIT, z);
    m.name = name;
    face.add(m);
  };

  // Teal name tab
  layer(16, 0, 168, 44, 0.013, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 168, 20);
    g.addColorStop(0, '#0d9488');
    g.addColorStop(0.44, '#22d3ee');
    g.addColorStop(0.78, '#0f766e');
    g.addColorStop(1, '#2dd4bf');
    ctx.fillStyle = g;
    roundedTop(ctx, 168, 44, 16);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = font(17);
    ctx.fillText('TheWclubbiggs', 84, 27);
  });

  // The five tabs, each a step in front of the last
  SORTED_FOLDER_SECTIONS.forEach(({ group, count, idx }) => {
    const style = LIQUID_TAB_STYLES[group.id];
    layer(10, 48 + idx * 43, 340, 64, 0.0145 + idx * 0.002, (ctx) => {
      ctx.fillStyle = cssGradient(ctx, style.gradient, 340, 64);
      roundedTop(ctx, 340, 64, 18);
      ctx.fill();
      ctx.save();
      ctx.clip();
      const gloss = ctx.createLinearGradient(0, 0, 0, 14);
      gloss.addColorStop(0, 'rgba(255,255,255,0.75)');
      gloss.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gloss;
      ctx.fillRect(0, 0, 340, 14);
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = font(17, 700);
      ctx.fillText(String(idx + 1).padStart(2, '0'), 16, 32);
      ctx.fillStyle = '#ffffff';
      ctx.font = font(25);
      ctx.fillText(style.label, 48, 33);
      ctx.font = font(15, 600);
      ctx.textAlign = 'right';
      ctx.fillText(`${count} ${count === 1 ? 'service' : 'services'}`, 326, 32);
    }, `tab-${group.id}`);
  });

  // Champagne pocket
  layer(0, 263, GRID_W, 197, 0.026, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 360, 197);
    g.addColorStop(0, '#f2f0e8');
    g.addColorStop(0.36, '#e8dfc8');
    g.addColorStop(0.72, '#d4bf92');
    g.addColorStop(1, '#c3a66e');
    ctx.fillStyle = g;
    roundedTop(ctx, GRID_W, 197, 24);
    ctx.fill();
    ctx.fillStyle = '#2b251d';
    ctx.font = font(16, 600);
    ctx.fillText(`${BOOK_ME_PRESETS.length} services`, 26, 44);
    ctx.fillStyle = '#17130e';
    ctx.font = font(56, 900);
    ctx.fillText('Book Me', 24, 100);
    ctx.beginPath();
    ctx.roundRect(24, 126, 178, 44, 22);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = font(19);
    ctx.fillText('Quick Booking', 44, 155);
  });

  // Paperclip on the pocket's rim
  const clip = new THREE.Mesh(
    new THREE.TorusGeometry(0.013, 0.0022, 6, 20),
    new THREE.MeshStandardMaterial({ color: 0xe3e8ee, roughness: 0.2, metalness: 0.9 })
  );
  clip.scale.y = 2.3;
  clip.position.set(0.118, (GRID_H / 2 - 262) * UNIT, 0.029);
  clip.rotation.z = -0.07;
  face.add(clip);

  // Frosted sleeve, with the same print on the far side so you can read it while holding it
  const sleeve = new THREE.Mesh(
    softBox(WIDTH, 420 * UNIT, 0.024, 0.01),
    new THREE.MeshStandardMaterial({ color: 0xc3cad6, roughness: 0.35 })
  );
  sleeve.position.y = -20 * UNIT;
  sleeve.castShadow = true;
  const farFace = face.clone();
  farFace.rotation.y = Math.PI;
  folder.add(sleeve, face, farFace);
  return folder;
}
