/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { Joiner, place, tint } from '../squads/shapes';
import { HALL_DOORWAY, STAIRS } from './houseSize';
import { softBox } from './softBox';
import { BODY, drawnSurface, HEADING, siteFonts } from './wallPictures';

export interface ShopClockHandle {
  group: THREE.Group;
  /** The hands, which turn */
  moving: THREE.Object3D[];
  /** How many times the site's been visited, or null when that isn't known yet */
  setVisits: (visits: number | null) => void;
  update: (dt: number) => void;
}

export const SHOP_CLOCK = { x: -0.54, y: 2.28, z: (STAIRS.foot + HALL_DOORWAY.z0) / 2 };
const RADIUS = 0.245;
const UP = 0.19;
const DOWN = -0.235;
const PX = { w: 900, h: 300 };

/**
 * The shop's clock, on the wall at the foot of the stairs, with Nashville time. Under it is a counter of the site's
 * visits that rolls over each time someone comes in.
 */
export function buildShopClock(): ShopClockHandle {
  const group = new THREE.Group();
  group.position.set(SHOP_CLOCK.x, SHOP_CLOCK.y, SHOP_CLOCK.z);
  group.rotation.y = Math.PI / 2;
  group.userData.navPassable = true;

  const ink = tint(0x16191d);
  const brass = tint(0xd8ab4c);
  const solid = new Joiner();
  solid.add(place(new THREE.CylinderGeometry(RADIUS + 0.03, RADIUS + 0.03, 0.07, 56).rotateX(Math.PI / 2), 0, UP, 0.035), ink);
  solid.add(place(new THREE.TorusGeometry(RADIUS + 0.012, 0.016, 10, 64), 0, UP, 0.072), brass);
  solid.add(place(softBox(0.05, 0.12, 0.05, 0.01, 1), 0, -0.08, 0.03), ink);
  solid.add(place(softBox(0.78, 0.27, 0.07, 0.018, 2), 0, DOWN, 0.035), ink);
  const body = new THREE.Mesh(solid.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35 }));
  body.castShadow = true;
  group.add(body);

  const face = drawnSurface(512, 512);
  const paintFace = () =>
    face.paint((ctx) => {
      ctx.fillStyle = '#fbf5e6';
      ctx.fillRect(0, 0, 512, 512);
      ctx.translate(256, 256);
      ctx.fillStyle = '#16191d';
      for (let i = 0; i < 60; i += 1) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 30);
        const hour = i % 5 === 0;
        ctx.fillRect(hour ? -5 : -2, -236, hour ? 10 : 4, hour ? 30 : 14);
        ctx.restore();
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 58px ${HEADING}`;
      for (let n = 1; n <= 12; n += 1) {
        const a = (n * Math.PI) / 6;
        ctx.fillText(String(n), Math.sin(a) * 168, -Math.cos(a) * 168 + 4);
      }
      ctx.fillStyle = '#0c3a3d';
      ctx.font = `800 34px ${HEADING}`;
      ctx.fillText('The W Club', 0, -78);
      ctx.font = `700 26px ${BODY}`;
      ctx.fillText('Nashville', 0, 84);
    });
  paintFace();
  const dial = new THREE.Mesh(new THREE.CircleGeometry(RADIUS, 56), face.material);
  dial.position.set(0, UP, 0.0715);
  group.add(dial);

  const black = new THREE.MeshBasicMaterial({ color: 0x16191d });
  const orange = new THREE.MeshBasicMaterial({ color: 0xe2622a });
  const hand = (wide: number, long: number, mat: THREE.Material, z: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(wide, long, 0.004).translate(0, long / 2 - 0.03, 0), mat);
    mesh.position.set(0, UP, z);
    group.add(mesh);
    return mesh;
  };
  const hours = hand(0.02, 0.155, black, 0.076);
  const minutes = hand(0.014, 0.225, black, 0.08);
  const seconds = hand(0.006, 0.24, orange, 0.084);

  // ---------- the counter ----------
  const board = drawnSurface(PX.w, PX.h);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.74 * (PX.h / PX.w)), board.material);
  plate.position.set(0, DOWN, 0.0715);
  group.add(plate);
  let visits: number | null = null;
  let shown = 0;
  let painted = '';
  const paintBoard = () => {
    const figures = Math.max(6, String(Math.ceil(shown)).length);
    const key = visits === null ? 'none' : `${figures}:${shown.toFixed(2)}`;
    if (key === painted) return;
    painted = key;
    board.paint((ctx) => {
      ctx.fillStyle = '#16191d';
      ctx.fillRect(0, 0, PX.w, PX.h);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f4d482';
      ctx.font = `800 50px ${BODY}`;
      ctx.fillText('Live site visits', PX.w / 2, 42);
      const gap = 12;
      const wide = Math.min(132, (PX.w - 40 - gap * (figures - 1)) / figures);
      const left = (PX.w - wide * figures - gap * (figures - 1)) / 2;
      const [top, tall] = [84, 196];
      ctx.font = `800 ${Math.min(166, wide * 1.24)}px ${HEADING}`;
      let rolling = shown % 1;
      for (let i = 0; i < figures; i += 1) {
        const x = left + (figures - 1 - i) * (wide + gap);
        const unit = 10 ** i;
        const digit = Math.floor(shown / unit) % 10;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x, top, wide, tall, 14);
        ctx.clip();
        ctx.fillStyle = '#2a2f36';
        ctx.fillRect(x, top, wide, tall);
        ctx.fillStyle = visits === null || (shown < unit && i > 0) ? 'rgba(255,255,255,0.22)' : '#ffffff';
        if (visits === null) ctx.fillText('-', x + wide / 2, top + tall / 2);
        else {
          ctx.fillText(String(digit), x + wide / 2, top + tall / 2 + 6 - rolling * tall);
          if (rolling > 0) ctx.fillText(String((digit + 1) % 10), x + wide / 2, top + tall / 2 + 6 + (1 - rolling) * tall);
        }
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillRect(x, top + tall / 2 - 2, wide, 4);
        ctx.restore();
        // The next one along only rolls over with this one on its way from 9 to 0
        if (digit !== 9) rolling = 0;
      }
    });
  };
  paintBoard();
  void siteFonts().then(() => {
    paintFace();
    painted = '';
    paintBoard();
  });

  // Nashville's own time, whatever the visitor's is
  let ahead = 0;
  try {
    const now = new Date();
    const there = new Date(now.toLocaleString('en-US', { timeZone: 'America/Chicago' }));
    ahead = Math.round((there.getTime() - now.getTime()) / 60000) * 60000;
  } catch {
    // Without time zones it shows theirs
  }

  let lastBoardPaintMs = 0;
  return {
    group,
    moving: [hours, minutes, seconds],
    setVisits: (next) => {
      if (next === null || next === visits) return;
      // The first time, it rolls up the last few to get there
      if (visits === null) shown = Math.max(0, next - 6);
      visits = next;
    },
    update: (dt) => {
      const now = new Date(Date.now() + ahead);
      const s = now.getSeconds();
      const m = now.getMinutes() + s / 60;
      seconds.rotation.z = (-s * Math.PI) / 30;
      minutes.rotation.z = (-m * Math.PI) / 30;
      hours.rotation.z = (-((now.getHours() % 12) + m / 60) * Math.PI) / 6;
      if (visits === null || shown === visits) return;
      const left = visits - shown;
      shown = Math.abs(left) < 0.02 ? visits : left < 0 ? visits : shown + Math.min(left, dt * Math.max(1.3, left * 1.6));
      const nowMs = performance.now();
      if (shown === visits || nowMs - lastBoardPaintMs >= 110) {
        lastBoardPaintMs = nowMs;
        paintBoard();
      }
    },
  };
}
