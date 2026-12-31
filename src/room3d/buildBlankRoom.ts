/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { drawnSurface, siteFonts } from './wallPictures';

/**
 * Cheese crackers + blank back room (Mike, 2026-12-31): finished
 * cheese crackers box & branding (showroom display), and the space
 * in back of the showroom through the doorway where the mirror was
 * is an empty blank room — plain walls, floor and ceiling, nothing
 * in it. Annex behind the showroom back wall (z -3.76):
 * x 0.95..5.85, z -6.55..-3.88. Phone-light, no new point lights.
 */
export const BLANK_ROOM = { x0: 0.95, x1: 5.85, z0: -6.55, z1: -3.88, top: 3.18 };
/** Doorway in the showroom back wall, where the mirror was (x 2.55) */
export const BLANK_ROOM_DOOR = { x0: 2.05, x1: 3.05, top: 2.35 };
/** What Biggs walks round in the blank room: its walls only */
export const BLANK_ROOM_SOLID: [number, number, number, number][] = [
  [BLANK_ROOM.x0 - 0.12, BLANK_ROOM.x0, BLANK_ROOM.z0, BLANK_ROOM.z1], // west wall
  [BLANK_ROOM.x1, BLANK_ROOM.x1 + 0.12, BLANK_ROOM.z0, BLANK_ROOM.z1], // east wall
  [BLANK_ROOM.x0, BLANK_ROOM.x1, BLANK_ROOM.z0 - 0.12, BLANK_ROOM.z0], // south wall, solid
];

// ------------------------------------------------------------------
// Cheese crackers box & branding — painted once, shared everywhere
// ------------------------------------------------------------------

interface CrackerBranding {
  front: THREE.Material;
  back: THREE.Material;
  side: THREE.Material;
  top: THREE.Material;
}
let branding: CrackerBranding | null = null;

/** Scene dispose kills the shared materials/canvases; drop the cache so
 *  reopening the house repaints instead of showing blank cracker boxes. */
export function clearCrackerBrandingCache() {
  branding = null;
}

/** Paint now, repaint once the site typefaces land (like the ice statue) */
function painted(surface: ReturnType<typeof drawnSurface>, draw: (ctx: CanvasRenderingContext2D, W: number, H: number) => void) {
  const paint = () => surface.paint(draw);
  paint();
  void siteFonts().then(paint, () => undefined);
}

function crackerBranding(): CrackerBranding {
  if (branding) return branding;
  const tigerStripes = (ctx: CanvasRenderingContext2D, W: number, H: number, alpha: number) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#0b2e33';
    for (let i = -2; i < 9; i++) {
      ctx.beginPath();
      const x = i * (W / 6);
      ctx.moveTo(x, 0);
      ctx.lineTo(x + W * 0.09, 0);
      ctx.lineTo(x + W * 0.02, H);
      ctx.lineTo(x - W * 0.07, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };
  const cracker = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, turn: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.fillStyle = '#f2a93b';
    ctx.strokeStyle = '#c9741a';
    ctx.lineWidth = r * 0.09;
    ctx.beginPath();
    ctx.roundRect(-r, -r, r * 2, r * 2, r * 0.28);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d98a24';
    for (const [dx, dy] of [[-0.45, -0.45], [0, -0.45], [0.45, -0.45], [-0.45, 0], [0, 0], [0.45, 0], [-0.45, 0.45], [0, 0.45], [0.45, 0.45]] as const) {
      ctx.beginPath();
      ctx.arc(dx * r, dy * r, r * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
  const front = drawnSurface(600, 800);
  painted(front, (ctx, W, H) => {
    ctx.fillStyle = '#0e7c86';
    ctx.fillRect(0, 0, W, H);
    tigerStripes(ctx, W, H, 0.35);
    ctx.fillStyle = '#e5c158';
    ctx.fillRect(0, 0, W, H * 0.045);
    ctx.fillRect(0, H * 0.955, W, H * 0.045);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f4eee0';
    ctx.font = `700 ${W * 0.085}px Syne, sans-serif`;
    ctx.fillText('THE W CLUB', W / 2, H * 0.14);
    ctx.font = `900 ${W * 0.34}px Syne, sans-serif`;
    ctx.fillStyle = '#e5c158';
    ctx.fillText('W', W / 2, H * 0.42);
    ctx.fillStyle = '#f4eee0';
    ctx.font = `900 ${W * 0.16}px Syne, sans-serif`;
    ctx.fillText('BIGGS', W / 2, H * 0.55);
    ctx.fillStyle = '#f2a93b';
    ctx.beginPath();
    ctx.roundRect(W * 0.08, H * 0.6, W * 0.84, H * 0.17, 24);
    ctx.fill();
    ctx.fillStyle = '#3a1c05';
    ctx.font = `900 ${W * 0.115}px Syne, sans-serif`;
    ctx.fillText('CHEESE', W / 2, H * 0.675);
    ctx.fillText('CRACKERS', W / 2, H * 0.755);
    cracker(ctx, W * 0.16, H * 0.86, W * 0.085, -0.3);
    cracker(ctx, W * 0.84, H * 0.86, W * 0.085, 0.35);
    ctx.fillStyle = '#f4eee0';
    ctx.font = `700 ${W * 0.052}px 'Plus Jakarta Sans', sans-serif`;
    ctx.fillText('BAKED CHEDDAR • NASHVILLE, TN', W / 2, H * 0.855);
    ctx.font = `600 ${W * 0.045}px 'Plus Jakarta Sans', sans-serif`;
    ctx.fillText('mrbiggs717o', W / 2, H * 0.915);
  });
  const back = drawnSurface(600, 800);
  painted(back, (ctx, W, H) => {
    ctx.fillStyle = '#f4eee0';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#0e7c86';
    ctx.fillRect(0, 0, W, H * 0.16);
    tigerStripes(ctx, W, H * 0.16, 0.3);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e5c158';
    ctx.font = `900 ${W * 0.09}px Syne, sans-serif`;
    ctx.fillText('THE W CLUB BIGGS', W / 2, H * 0.105);
    ctx.fillStyle = '#17323a';
    ctx.font = `700 ${W * 0.055}px 'Plus Jakarta Sans', sans-serif`;
    ctx.fillText('From the house to your house.', W / 2, H * 0.24);
    ctx.font = `500 ${W * 0.045}px 'Plus Jakarta Sans', sans-serif`;
    const lines = ['Baked cheddar crackers, made', 'from Biggs house in ca$hville', 'out of ca$hville with love.', '', 'Scan the club. Join the club.', 'thewclubbiggs'];
    lines.forEach((line, i) => ctx.fillText(line, W / 2, H * (0.31 + i * 0.055)));
    // Nutrition-ish panel
    ctx.strokeStyle = '#17323a';
    ctx.lineWidth = 3;
    ctx.strokeRect(W * 0.12, H * 0.68, W * 0.42, H * 0.24);
    ctx.textAlign = 'left';
    ctx.font = `800 ${W * 0.045}px 'Plus Jakarta Sans', sans-serif`;
    ctx.fillText('Nutrition', W * 0.15, H * 0.725);
    ctx.font = `500 ${W * 0.038}px 'Plus Jakarta Sans', sans-serif`;
    ['Serving 30g', 'Baked cheddar', 'ca$hville made', 'Biggs 717'].forEach((line, i) =>
      ctx.fillText(line, W * 0.15, H * (0.77 + i * 0.045))
    );
    // Barcode
    ctx.fillStyle = '#17323a';
    let x = W * 0.62;
    let s = 717;
    while (x < W * 0.88) {
      s = (s * 16807) % 2147483647;
      const w = 2 + (s % 5);
      ctx.fillRect(x, H * 0.72, w, H * 0.14);
      x += w + 3;
    }
    ctx.textAlign = 'center';
    ctx.font = `600 ${W * 0.04}px 'Plus Jakarta Sans', sans-serif`;
    ctx.fillText('7 17071 7', W * 0.75, H * 0.9);
  });
  const side = drawnSurface(160, 800);
  painted(side, (ctx, W, H) => {
    ctx.fillStyle = '#0b5a63';
    ctx.fillRect(0, 0, W, H);
    tigerStripes(ctx, W, H, 0.35);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e5c158';
    ctx.font = `900 ${W * 0.34}px Syne, sans-serif`;
    ctx.fillText('BIGGS CHEESE CRACKERS', 0, W * 0.12);
    ctx.restore();
    cracker(ctx, W / 2, H * 0.1, W * 0.3, 0.2);
    cracker(ctx, W / 2, H * 0.9, W * 0.3, -0.25);
  });
  const top = drawnSurface(750, 200);
  painted(top, (ctx, W, H) => {
    ctx.fillStyle = '#e5c158';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0b2e33';
    ctx.font = `900 ${H * 0.42}px Syne, sans-serif`;
    ctx.fillText('W • BIGGS', W / 2, H * 0.62);
  });
  branding = { front: front.material, back: back.material, side: side.material, top: top.material };
  return branding;
}

const crackerCore = new THREE.MeshStandardMaterial({ color: 0x0e7c86, roughness: 0.55 });

/** One finished cheese crackers box, centred, front facing +z */
export function buildCheeseCrackerBox(w = 0.3, h = 0.4, d = 0.08): THREE.Group {
  const brand = crackerBranding();
  const box = new THREE.Group();
  const core = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), crackerCore);
  core.castShadow = true;
  core.receiveShadow = true;
  box.add(core);
  const face = (mat: THREE.Material, pw: number, ph: number, x: number, y: number, z: number, ry = 0, rx = 0) => {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), mat);
    plane.position.set(x, y, z);
    plane.rotation.set(rx, ry, 0);
    box.add(plane);
  };
  face(brand.front, w, h, 0, 0, d / 2 + 0.001);
  face(brand.back, w, h, 0, 0, -d / 2 - 0.001, Math.PI);
  face(brand.side, d, h, -w / 2 - 0.001, 0, 0, -Math.PI / 2);
  face(brand.side, d, h, w / 2 + 0.001, 0, 0, Math.PI / 2);
  face(brand.top, w, d, 0, h / 2 + 0.001, 0, 0, -Math.PI / 2);
  return box;
}

/** Showroom display stand of cheese crackers, facing +z, floor at y 0 */
export function buildCrackerDisplay(): THREE.Group {
  const stand = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x17323a, roughness: 0.45, metalness: 0.3 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xe5c158, roughness: 0.3, metalness: 0.75 });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    stand.add(mesh);
    return mesh;
  };
  add(new THREE.BoxGeometry(1.06, 0.08, 0.42), dark, 0, 0.04, 0);
  add(new THREE.BoxGeometry(1.06, 1.72, 0.05), dark, 0, 0.92, -0.19);
  add(new THREE.BoxGeometry(1.1, 0.05, 0.46), gold, 0, 1.78, 0);
  for (const shelfY of [0.14, 0.62, 1.1]) {
    add(new THREE.BoxGeometry(1.02, 0.035, 0.38), gold, 0, shelfY, 0);
    for (let i = 0; i < 3; i++) {
      const box = buildCheeseCrackerBox();
      box.position.set(-0.34 + i * 0.34, shelfY + 0.22, 0.04);
      box.rotation.y = (i - 1) * 0.06;
      stand.add(box);
    }
  }
  const sign = drawnSurface(768, 160);
  painted(sign, (ctx, W, H) => {
    ctx.fillStyle = '#0e7c86';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e5c158';
    ctx.font = `900 ${H * 0.44}px Syne, sans-serif`;
    ctx.fillText('BIGGS CHEESE CRACKERS', W / 2, H * 0.64);
  });
  const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.217), sign.material);
  signMesh.position.set(0, 1.94, 0.02);
  stand.add(signMesh);
  return stand;
}

// ------------------------------------------------------------------
// Empty blank room behind the showroom — plain shell, nothing in it
// ------------------------------------------------------------------

export interface BlankRoomHandle {
  group: THREE.Group;
}

export function buildBlankRoom(): BlankRoomHandle {
  const group = new THREE.Group();
  const { x0, x1, z0, z1, top } = BLANK_ROOM;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.9 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe3ded2, roughness: 0.85 });
  const ceilingMat = new THREE.MeshStandardMaterial({ color: 0xf2efe7, roughness: 0.9 });
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  // Plain floor, walls and ceiling — north wall plain inside, doorway cut
  box(x1 - x0 + 0.24, 0.12, z1 - z0 + 0.24, floorMat, cx, 0, cz); // top y 0.06, over the epoxy walkway
  box(0.12, top, z1 - z0, wallMat, x0 - 0.06, top / 2, cz);
  box(0.12, top, z1 - z0, wallMat, x1 + 0.06, top / 2, cz);
  box(x1 - x0 + 0.24, top, 0.12, wallMat, cx, top / 2, z0 - 0.06);
  // North wall (blank inside; showroom monogram/window stay on their side)
  box(BLANK_ROOM_DOOR.x0 - x0, top, 0.08, wallMat, (x0 + BLANK_ROOM_DOOR.x0) / 2, top / 2, z1 + 0.04);
  box(x1 - BLANK_ROOM_DOOR.x1, top, 0.08, wallMat, (BLANK_ROOM_DOOR.x1 + x1) / 2, top / 2, z1 + 0.04);
  box(BLANK_ROOM_DOOR.x1 - BLANK_ROOM_DOOR.x0, top - BLANK_ROOM_DOOR.top, 0.08, wallMat, (BLANK_ROOM_DOOR.x0 + BLANK_ROOM_DOOR.x1) / 2, (top + BLANK_ROOM_DOOR.top) / 2, z1 + 0.04);
  const ceiling = box(x1 - x0 + 0.24, 0.1, z1 - z0 + 0.24, ceilingMat, cx, top + 0.05, cz);
  ceiling.castShadow = false;
  return { group };
}
