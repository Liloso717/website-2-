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
interface GummiesBranding {
  tropicalFront: THREE.Material;
  berryFront: THREE.Material;
  back: THREE.Material;
  jarLabel: THREE.Material;
}
let branding: CrackerBranding | null = null;
let gummiesCache: GummiesBranding | null = null;

/** Scene dispose kills the shared materials/canvases; drop the cache so
 *  reopening the house repaints instead of showing blank snack boxes/pouches. */
export function clearCrackerBrandingCache() {
  branding = null;
  gummiesCache = null;
}

/** Paint now, repaint once the site typefaces land (like the ice statue) */
function painted(surface: ReturnType<typeof drawnSurface>, draw: (ctx: CanvasRenderingContext2D, W: number, H: number) => void) {
  const paint = () => surface.paint(draw);
  paint();
  void siteFonts().then(paint, () => undefined);
}

function drawTigerStripes(ctx: CanvasRenderingContext2D, W: number, H: number, alpha: number, color = '#0b2e33') {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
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
}

function crackerBranding(): CrackerBranding {
  if (branding) return branding;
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
    drawTigerStripes(ctx, W, H, 0.35);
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
    drawTigerStripes(ctx, W, H * 0.16, 0.3);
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
    drawTigerStripes(ctx, W, H, 0.35);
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

// ------------------------------------------------------------------
// Biggs Gummies pouch & jar branding — painted once, shared everywhere
// ------------------------------------------------------------------

function gummiesBranding(): GummiesBranding {
  if (gummiesCache) return gummiesCache;

  const drawGummyBear = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    color: string,
    turn: number
  ) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.fillStyle = color;
    // Ears
    ctx.beginPath();
    ctx.arc(-r * 0.52, -r * 0.85, r * 0.28, 0, Math.PI * 2);
    ctx.arc(r * 0.52, -r * 0.85, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    // Head
    ctx.beginPath();
    ctx.arc(0, -r * 0.48, r * 0.56, 0, Math.PI * 2);
    ctx.fill();
    // Torso
    ctx.beginPath();
    ctx.roundRect(-r * 0.58, -r * 0.05, r * 1.16, r * 1.02, r * 0.45);
    ctx.fill();
    // Paws
    ctx.beginPath();
    ctx.arc(-r * 0.68, r * 0.24, r * 0.24, 0, Math.PI * 2);
    ctx.arc(r * 0.68, r * 0.24, r * 0.24, 0, Math.PI * 2);
    ctx.arc(-r * 0.36, r * 0.92, r * 0.26, 0, Math.PI * 2);
    ctx.arc(r * 0.36, r * 0.92, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
    // Gloss highlight
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.18, -r * 0.56, r * 0.16, r * 0.1, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-r * 0.2, r * 0.28, r * 0.12, r * 0.22, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const paintPouchFront = (
    surface: ReturnType<typeof drawnSurface>,
    cfg: { bgTop: string; bgBot: string; stripe: string; badgeBg: string; badgeInk: string; subtitle: string; bearColors: [string, string, string] }
  ) => {
    painted(surface, (ctx, W, H) => {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, cfg.bgTop);
      grad.addColorStop(1, cfg.bgBot);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      drawTigerStripes(ctx, W, H, 0.28, cfg.stripe);

      // Gold foil top reseal strip & bottom accent bar
      ctx.fillStyle = '#e5c158';
      ctx.fillRect(0, 0, W, H * 0.085);
      ctx.fillStyle = 'rgba(11,46,51,0.35)';
      ctx.fillRect(0, H * 0.072, W, H * 0.014);
      ctx.fillStyle = '#e5c158';
      ctx.fillRect(0, H * 0.955, W, H * 0.045);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#0b2e33';
      ctx.font = `800 ${W * 0.055}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillText('RESEALABLE • THE W CLUB', W / 2, H * 0.054);

      ctx.fillStyle = '#e5c158';
      ctx.font = `900 ${W * 0.30}px Syne, sans-serif`;
      ctx.fillText('W', W / 2, H * 0.34);

      ctx.fillStyle = '#f4eee0';
      ctx.font = `900 ${W * 0.175}px Syne, sans-serif`;
      ctx.fillText('BIGGS', W / 2, H * 0.485);

      // Gummies badge banner
      ctx.fillStyle = cfg.badgeBg;
      ctx.beginPath();
      ctx.roundRect(W * 0.08, H * 0.535, W * 0.84, H * 0.145, 28);
      ctx.fill();
      ctx.strokeStyle = '#e5c158';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.fillStyle = cfg.badgeInk;
      ctx.font = `900 ${W * 0.13}px Syne, sans-serif`;
      ctx.fillText('GUMMIES', W / 2, H * 0.635);

      // Playful glossy gummy bears across the lower window area
      drawGummyBear(ctx, W * 0.23, H * 0.775, W * 0.088, cfg.bearColors[0], -0.28);
      drawGummyBear(ctx, W * 0.50, H * 0.79, W * 0.095, cfg.bearColors[1], 0.08);
      drawGummyBear(ctx, W * 0.77, H * 0.775, W * 0.088, cfg.bearColors[2], 0.3);

      ctx.fillStyle = '#f4eee0';
      ctx.font = `700 ${W * 0.052}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillText(cfg.subtitle, W / 2, H * 0.905);
      ctx.font = `600 ${W * 0.044}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillStyle = '#e5c158';
      ctx.fillText('NASHVILLE, TN • mrbiggs717o', W / 2, H * 0.945);
    });
  };

  const tropicalFront = drawnSurface(512, 680);
  paintPouchFront(tropicalFront, {
    bgTop: '#0b6d78',
    bgBot: '#093f4c',
    stripe: '#05252b',
    badgeBg: '#f43f82',
    badgeInk: '#fffaf0',
    subtitle: 'TROPICAL GOLD FRUIT CHEWS',
    bearColors: ['#f5c542', '#34d399', '#fb7185'],
  });

  const berryFront = drawnSurface(512, 680);
  paintPouchFront(berryFront, {
    bgTop: '#8e1b5c',
    bgBot: '#3f0e3a',
    stripe: '#220620',
    badgeBg: '#14b8a6',
    badgeInk: '#06282b',
    subtitle: 'CA$HVILLE BERRY PUNCH',
    bearColors: ['#f472b6', '#fbbf24', '#38bdf8'],
  });

  const back = drawnSurface(512, 680);
  painted(back, (ctx, W, H) => {
    ctx.fillStyle = '#f4eee0';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#0b6d78';
    ctx.fillRect(0, 0, W, H * 0.16);
    drawTigerStripes(ctx, W, H * 0.16, 0.25);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e5c158';
    ctx.font = `900 ${W * 0.088}px Syne, sans-serif`;
    ctx.fillText('BIGGS GUMMIES', W / 2, H * 0.105);
    ctx.fillStyle = '#17323a';
    ctx.font = `700 ${W * 0.052}px 'Plus Jakarta Sans', sans-serif`;
    ctx.fillText('Sweet from the house to yours.', W / 2, H * 0.245);
    ctx.font = `500 ${W * 0.044}px 'Plus Jakarta Sans', sans-serif`;
    ['Soft fruit gummies, made', 'from Biggs house in ca$hville', 'out of ca$hville with love.', '', 'thewclubbiggs'].forEach((line, i) =>
      ctx.fillText(line, W / 2, H * (0.32 + i * 0.058))
    );
    ctx.strokeStyle = '#17323a';
    ctx.lineWidth = 3;
    ctx.strokeRect(W * 0.12, H * 0.68, W * 0.42, H * 0.23);
    ctx.textAlign = 'left';
    ctx.font = `800 ${W * 0.044}px 'Plus Jakarta Sans', sans-serif`;
    ctx.fillText('Nutrition', W * 0.15, H * 0.725);
    ctx.font = `500 ${W * 0.036}px 'Plus Jakarta Sans', sans-serif`;
    ['Serving 32g', 'Fruit chews', 'ca$hville made', 'Biggs 717'].forEach((line, i) =>
      ctx.fillText(line, W * 0.15, H * (0.77 + i * 0.043))
    );
    ctx.fillStyle = '#17323a';
    let x = W * 0.62;
    let s = 717;
    while (x < W * 0.88) {
      s = (s * 16807) % 2147483647;
      const w = 2 + (s % 5);
      ctx.fillRect(x, H * 0.72, w, H * 0.13);
      x += w + 3;
    }
    ctx.textAlign = 'center';
    ctx.font = `600 ${W * 0.038}px 'Plus Jakarta Sans', sans-serif`;
    ctx.fillText('7 17071 7', W * 0.75, H * 0.895);
  });

  const jarLabel = drawnSurface(512, 160);
  painted(jarLabel, (ctx, W, H) => {
    ctx.fillStyle = '#0c3a3d';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#e5c158';
    ctx.fillRect(0, 0, W, H * 0.12);
    ctx.fillRect(0, H * 0.88, W, H * 0.12);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e5c158';
    ctx.font = `900 ${H * 0.34}px Syne, sans-serif`;
    ctx.fillText('BIGGS GUMMIES', W / 2, H * 0.56);
    ctx.fillStyle = '#f4eee0';
    ctx.font = `700 ${H * 0.18}px 'Plus Jakarta Sans', sans-serif`;
    ctx.fillText('THE W CLUB • NASHVILLE', W / 2, H * 0.80);
  });

  gummiesCache = {
    tropicalFront: tropicalFront.material,
    berryFront: berryFront.material,
    back: back.material,
    jarLabel: jarLabel.material,
  };
  return gummiesCache;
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

/** One stand-up glossy Biggs Gummies mylar pouch, bottom at y = 0, front facing +z */
export function buildGummyPouch(flavor: 'tropical' | 'berry', w = 0.16, h = 0.225, d = 0.052): THREE.Group {
  const brand = gummiesBranding();
  const pouch = new THREE.Group();
  const bodyColor = flavor === 'tropical' ? 0x0b6d78 : 0x7a1650;
  const foilMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.3, metalness: 0.18 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xe5c158, roughness: 0.26, metalness: 0.72 });

  // Slightly tapered gusseted pouch body (wider at bottom, slimmer toward top seal)
  const bodyH = h * 0.88;
  const bodyGeo = new THREE.BoxGeometry(w, bodyH, d);
  const pos = bodyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > 0) {
      pos.setZ(i, pos.getZ(i) * 0.42);
    }
  }
  bodyGeo.computeVertexNormals();
  const body = new THREE.Mesh(bodyGeo, foilMat);
  body.position.y = bodyH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  pouch.add(body);

  // Crimped gold top header & resealable zip rib
  const headerH = h * 0.12;
  const header = new THREE.Mesh(new THREE.BoxGeometry(w + 0.002, headerH, d * 0.34), goldTrimMat);
  header.position.y = bodyH + headerH / 2;
  header.castShadow = true;
  pouch.add(header);

  // Front & back graphic faces aligned cleanly to the tapered pouch slope
  const slopeAngle = Math.atan2((d - d * 0.42) / 2, bodyH);
  const faceLen = Math.hypot(bodyH, (d - d * 0.42) / 2);
  const zMid = (d + d * 0.42) / 4 + 0.0014;
  const frontMat = flavor === 'tropical' ? brand.tropicalFront : brand.berryFront;

  const frontPlane = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.96, faceLen * 0.97), frontMat);
  frontPlane.position.set(0, bodyH / 2, zMid);
  frontPlane.rotation.x = -slopeAngle;
  pouch.add(frontPlane);

  const backPlane = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.96, faceLen * 0.97), brand.back);
  backPlane.position.set(0, bodyH / 2, -zMid);
  backPlane.rotation.set(slopeAngle, Math.PI, 0);
  pouch.add(backPlane);

  return pouch;
}

/** Clear glass tasting jar filled with colorful glossy Biggs Gummies, bottom at y = 0 */
function buildGummyJar(): THREE.Group {
  const brand = gummiesBranding();
  const jar = new THREE.Group();
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4fbfc,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.28,
    clearcoat: 1.0,
    depthWrite: false,
  });
  const goldLidMat = new THREE.MeshStandardMaterial({ color: 0xe5c158, roughness: 0.26, metalness: 0.8 });

  // Colorful glossy gummy drops packed inside the jar
  const gummyPalette = [0xf5c542, 0xf43f82, 0x14b8a6, 0xfb923c, 0x84cc16, 0xc084fc];
  const gummyMats = gummyPalette.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.22, metalness: 0.04 })
  );
  const gummyGeo = new THREE.SphereGeometry(0.013, 8, 6);
  const spots: [number, number, number, number][] = [
    [-0.018, 0.018, 0.014, 0], [0.016, 0.018, 0.018, 1], [0.0, 0.019, -0.02, 2],
    [-0.022, 0.022, -0.012, 3], [0.022, 0.022, -0.01, 4], [0.0, 0.022, 0.0, 5],
    [-0.016, 0.042, 0.016, 2], [0.018, 0.044, 0.012, 0], [-0.002, 0.044, -0.018, 1],
    [-0.02, 0.046, -0.008, 4], [0.02, 0.046, -0.012, 3], [0.0, 0.064, 0.012, 5],
    [-0.016, 0.066, -0.008, 0], [0.015, 0.066, -0.006, 1], [0.0, 0.082, 0.0, 2],
  ];
  spots.forEach(([x, y, z, ci]) => {
    const piece = new THREE.Mesh(gummyGeo, gummyMats[ci % gummyMats.length]);
    piece.position.set(x, y, z);
    piece.scale.set(1, 1.25, 0.85);
    jar.add(piece);
  });

  // Glass cylinder body + gold twist lid + wrap-around brand band
  const vessel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 18), glassMat);
  vessel.position.y = 0.062;
  vessel.renderOrder = 2;
  jar.add(vessel);

  const labelBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0512, 0.0512, 0.04, 18, 1, true, -Math.PI * 0.55, Math.PI * 1.1),
    brand.jarLabel
  );
  labelBand.position.y = 0.068;
  jar.add(labelBand);

  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.048, 0.02, 18), goldLidMat);
  lid.position.y = 0.13;
  lid.castShadow = true;
  jar.add(lid);

  return jar;
}

/** Small gold-rimmed slate tasting dish with 3D baked cheddar crackers, bottom at y = 0 */
function buildCrackerDish(): THREE.Group {
  const dish = new THREE.Group();
  const slateMat = new THREE.MeshStandardMaterial({ color: 0x17323a, roughness: 0.42, metalness: 0.28 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe5c158, roughness: 0.28, metalness: 0.78 });
  const cheddarMat = new THREE.MeshStandardMaterial({ color: 0xf2a93b, roughness: 0.76, metalness: 0.02 });
  const dockMat = new THREE.MeshStandardMaterial({ color: 0xc9741a, roughness: 0.85 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.066, 0.01, 20), slateMat);
  base.position.y = 0.005;
  base.receiveShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.071, 0.0045, 8, 24), goldMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.011;
  dish.add(base, rim);

  const crackerGeo = new THREE.BoxGeometry(0.044, 0.006, 0.044);
  const dotGeo = new THREE.CylinderGeometry(0.0025, 0.0025, 0.001, 6);
  const makeCracker = (x: number, y: number, z: number, ry: number, rz = 0) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(crackerGeo, cheddarMat);
    body.castShadow = true;
    g.add(body);
    for (const [dx, dz] of [[-0.011, -0.011], [0.011, -0.011], [0, 0], [-0.011, 0.011], [0.011, 0.011]] as const) {
      const dot = new THREE.Mesh(dotGeo, dockMat);
      dot.position.set(dx, 0.0033, dz);
      g.add(dot);
    }
    g.position.set(x, y, z);
    g.rotation.set(0, ry, rz);
    dish.add(g);
  };
  makeCracker(-0.016, 0.013, -0.008, 0.25);
  makeCracker(0.018, 0.013, 0.012, -0.4);
  makeCracker(-0.002, 0.019, 0.004, 0.72, 0.08);
  makeCracker(0.016, 0.02, -0.014, -0.18, -0.1);
  makeCracker(-0.02, 0.019, 0.02, 0.45, 0.06);

  return dish;
}

/**
 * Tabletop Biggs Cheese Crackers & Biggs Gummies showcase for the showroom worktable.
 * Local y = 0 sits flush on the tabletop (world y = 0.88), positioned cleanly on the
 * east/back-right side of the table clear of the radio, iPod dock, and folded merch.
 */
export function buildTabletopSnacks(): THREE.Group {
  const snacks = new THREE.Group();
  snacks.name = 'BiggsTabletopSnacks';

  // Two upright Biggs Cheese Crackers boxes at the back-right of the tabletop
  const box1 = buildCheeseCrackerBox(0.21, 0.29, 0.064);
  box1.position.set(-0.18, 0.145, -0.26);
  box1.rotation.y = -0.14;
  snacks.add(box1);

  const box2 = buildCheeseCrackerBox(0.21, 0.29, 0.064);
  box2.position.set(0.09, 0.145, -0.23);
  box2.rotation.y = -0.38;
  snacks.add(box2);

  // Clear glass Biggs Gummies jar right in front of the crackers
  const gummyJar = buildGummyJar();
  gummyJar.position.set(-0.08, 0, -0.10);
  gummyJar.rotation.y = -0.24;
  snacks.add(gummyJar);

  // Gold-rimmed slate tasting dish of baked cheddar crackers
  const dish = buildCrackerDish();
  dish.position.set(0.16, 0, -0.04);
  snacks.add(dish);

  // Two vibrant glossy stand-up Biggs Gummies pouches along the right-front edge
  const tropicalPouch = buildGummyPouch('tropical', 0.16, 0.225, 0.052);
  tropicalPouch.position.set(0.16, 0, 0.16);
  tropicalPouch.rotation.y = -0.42;
  snacks.add(tropicalPouch);

  const berryPouch = buildGummyPouch('berry', 0.155, 0.215, 0.05);
  berryPouch.position.set(0.15, 0, 0.34);
  berryPouch.rotation.y = -0.56;
  snacks.add(berryPouch);

  // Two snug invisible hitboxes (split so they never overlap the iPod dock's hitbox)
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const crackersHit = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.34, 0.28), hitMat);
  crackersHit.position.set(-0.02, 0.17, -0.18);
  const gummiesHit = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.52), hitMat);
  gummiesHit.position.set(0.155, 0.14, 0.16);
  snacks.add(crackersHit, gummiesHit);

  return snacks;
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
