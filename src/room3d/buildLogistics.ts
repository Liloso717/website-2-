/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { drawnSurface, siteFonts } from './wallPictures';

/**
 * Cheese crackers + logistics (Mike, 2026-12-31): finish the cheese
 * crackers box & branding, and the space in back of the showroom —
 * through the doorway where the showroom mirror was — is logistics.
 * Logistics is his Printful Shopify merch store fulfillment (Mike,
 * same day): racks of the exact Printful store items (official merch
 * ids in src/dressup/data/productArt.ts, names in wardrobe.ts) with
 * product labels, print-on-demand packing (printed, packed, shipped)
 * with order slips, and delivery staging.
 * Cheese crackers stay as a product on the east rack.
 *
 * The room is an annex behind the showroom's back wall (z -3.76):
 * x 0.95..5.85, z -6.55..-3.88. The patio bar/grill that sat along
 * that wall shifts south to clear it (buildPatio). Phone-light: shared
 * canvas branding painted once, no new point lights, static geometry
 * joins in batchStatic; only the conveyor parcels move.
 */
export const LOGISTICS = { x0: 0.95, x1: 5.85, z0: -6.55, z1: -3.88, top: 3.18 };
/** Doorway in the showroom back wall, where the mirror was (x 2.55) */
export const LOGISTICS_DOOR = { x0: 2.05, x1: 3.05, top: 2.35 };
/** Delivery door out the south wall, west end, clear of the patio grill */
export const DELIVERY_DOOR = { x0: 1.2, x1: 2.0, top: 2.2 };
/** What Biggs walks round in logistics: x0, x1, z0, z1 */
export const LOGISTICS_SOLID: [number, number, number, number][] = [
  [LOGISTICS.x0 - 0.12, LOGISTICS.x0, LOGISTICS.z0, LOGISTICS.z1], // west wall
  [LOGISTICS.x1, LOGISTICS.x1 + 0.12, LOGISTICS.z0, LOGISTICS.z1], // east wall
  [LOGISTICS.x0, DELIVERY_DOOR.x0, LOGISTICS.z0 - 0.12, LOGISTICS.z0], // south wall, west of delivery door
  [DELIVERY_DOOR.x1, LOGISTICS.x1, LOGISTICS.z0 - 0.12, LOGISTICS.z0], // south wall, east of it
  [1.08, 1.52, -5.9, -4.15], // west rack (merch, clear of delivery door)
  [5.28, 5.72, -6.35, -4.15], // east rack (crackers)
  [3.62, 5.2, -5.55, -4.72], // packing table
  [2.15, 4.35, -6.42, -5.95], // conveyor, staging to delivery
  [4.35, 5.55, -6.42, -5.78], // delivery staging pallet
  [1.62, 2.12, -4.62, -4.12], // hand cart by the doorway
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
    const lines = ['Baked cheddar crackers, packed', 'in Biggs logistics and shipped', 'out of ca$hville with love.', '', 'Scan the club. Join the club.', 'thewclubbiggs'];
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
// Logistics room
// ------------------------------------------------------------------

export interface LogisticsHandle {
  group: THREE.Group;
  /** Conveyor parcels rolling toward delivery. Cheap: 4 parcels. */
  update: (dt: number, elapsed: number) => void;
}

export function buildLogistics(): LogisticsHandle {
  const group = new THREE.Group();
  const { x0, x1, z0, z1, top } = LOGISTICS;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const concrete = new THREE.MeshStandardMaterial({ color: 0x8d9299, roughness: 0.85 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.8 });
  const teal = new THREE.MeshStandardMaterial({ color: 0x0e7c86, roughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x24282f, roughness: 0.55, metalness: 0.35 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xb9c0c7, roughness: 0.32, metalness: 0.8 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xe5c158, roughness: 0.3, metalness: 0.75 });
  const cardboard = new THREE.MeshStandardMaterial({ color: 0xb98a56, roughness: 0.9 });
  const cardboardLight = new THREE.MeshStandardMaterial({ color: 0xcfa06a, roughness: 0.9 });
  const tape = new THREE.MeshStandardMaterial({ color: 0xe8e0cc, roughness: 0.6 });
  const glowStrip = new THREE.MeshStandardMaterial({
    color: 0xfff3dc,
    emissive: 0xffd28e,
    emissiveIntensity: 1.5,
    roughness: 0.35,
  });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = group) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    to.add(mesh);
    return mesh;
  };
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, to?: THREE.Object3D) =>
    add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, to);

  // Floor: warehouse concrete with a gold aisle line from doorway to delivery
  box(x1 - x0 + 0.24, 0.06, z1 - z0 + 0.24, concrete, cx, 0.03, cz);
  box(0.09, 0.012, z1 - z0 - 0.3, gold, 1.95, 0.066, cz);
  box(0.09, 0.012, z1 - z0 - 0.3, gold, 3.2, 0.066, cz);
  // Walls (north is the showroom back wall itself) + teal stripe + ceiling
  box(0.12, top, z1 - z0, wallMat, x0 - 0.06, top / 2, cz);
  box(0.12, top, z1 - z0, wallMat, x1 + 0.06, top / 2, cz);
  box(DELIVERY_DOOR.x0 - x0, top, 0.12, wallMat, (x0 + DELIVERY_DOOR.x0) / 2, top / 2, z0 - 0.06);
  box(x1 - DELIVERY_DOOR.x1, top, 0.12, wallMat, (DELIVERY_DOOR.x1 + x1) / 2, top / 2, z0 - 0.06);
  box(DELIVERY_DOOR.x1 - DELIVERY_DOOR.x0, top - DELIVERY_DOOR.top, 0.12, wallMat, (DELIVERY_DOOR.x0 + DELIVERY_DOOR.x1) / 2, (top + DELIVERY_DOOR.top) / 2, z0 - 0.06);
  box(0.03, 0.22, z1 - z0, teal, x0 + 0.015, 2.45, cz);
  box(0.03, 0.22, z1 - z0, teal, x1 - 0.015, 2.45, cz);
  box(x1 - x0, 0.22, 0.03, teal, cx, 2.45, z0 + 0.015);
  const ceiling = box(x1 - x0 + 0.24, 0.1, z1 - z0 + 0.24, dark, cx, top + 0.05, cz);
  ceiling.castShadow = false;
  for (const bx of [1.7, 3.4, 5.1]) box(0.14, 0.16, z1 - z0, dark, bx, top - 0.08, cz);
  for (const lx of [2.2, 4.6]) box(1.5, 0.04, 0.14, glowStrip, lx, top - 0.18, cz);

  const sign = (text: string, sub: string, w: number, x: number, y: number, z: number, ry: number) => {
    const surface = drawnSurface(1024, 256);
    surface.paint((ctx, W, H) => {
      ctx.fillStyle = '#0b2e33';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#e5c158';
      ctx.fillRect(0, H - 14, W, 14);
      ctx.textAlign = 'center';
      ctx.font = `900 ${H * 0.42}px Syne, sans-serif`;
      ctx.fillText(text, W / 2, H * 0.52);
      ctx.fillStyle = '#f4eee0';
      ctx.font = `700 ${H * 0.2}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillText(sub, W / 2, H * 0.82);
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), surface.material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    group.add(mesh);
    return mesh;
  };
  sign('PRINTFUL • SHOPIFY MERCH', 'LOGISTICS • PRINTED • PACKED • SHIPPED', 2.2, cx, 2.72, z0 + 0.04, 0);
  sign('OUT FOR DELIVERY', 'THE W CLUB BIGGS', 1.15, (DELIVERY_DOOR.x0 + DELIVERY_DOOR.x1) / 2, 2.48, z0 + 0.04, 0);
  // Delivery door: roller shutter, part-raised, gold frame
  box(0.07, DELIVERY_DOOR.top, 0.1, gold, DELIVERY_DOOR.x0 + 0.035, DELIVERY_DOOR.top / 2, z0 - 0.02);
  box(0.07, DELIVERY_DOOR.top, 0.1, gold, DELIVERY_DOOR.x1 - 0.035, DELIVERY_DOOR.top / 2, z0 - 0.02);
  for (let i = 0; i < 5; i++) {
    box(DELIVERY_DOOR.x1 - DELIVERY_DOOR.x0 - 0.1, 0.09, 0.04, steel, (DELIVERY_DOOR.x0 + DELIVERY_DOOR.x1) / 2, DELIVERY_DOOR.top - 0.08 - i * 0.1, z0 - 0.04);
  }

  // His exact Printful Shopify store items: official merch ids in
  // src/dressup/data/productArt.ts (OFFICIAL_MERCH_IDS), names from
  // src/dressup/data/wardrobe.ts where pinned, store titles otherwise.
  // Print-on-demand: printed to order, then packed and shipped here.
  const PRINTFUL_ITEMS = [
    { name: 'Premium Basketball Jersey', short: 'PREMIUM BASKETBALL JERSEY', color: 0x1d4e89, trim: 0xe5c158 },
    { name: 'Recycled Hockey Fan Jersey', short: 'RECYCLED HOCKEY FAN JERSEY', color: 0x0e7c86, trim: 0xf4eee0 },
    { name: 'Unisex Mesh Shorts', short: 'UNISEX MESH SHORTS', color: 0x24282f, trim: 0xe2703a },
    { name: 'Unisex Classic Tee', short: 'UNISEX CLASSIC TEE', color: 0xf4eee0, trim: 0x0e7c86 },
    { name: 'Boxer Briefs', short: 'BOXER BRIEFS', color: 0x1a2440, trim: 0xe5c158 },
    { name: 'All-Over Print Unisex Wide-Leg Pants', short: 'WIDE-LEG PANTS', color: 0x3fbfbf, trim: 0x0b2e33 },
    { name: 'All-Over Print Unisex Athletic Long Shorts', short: 'ATHLETIC LONG SHORTS', color: 0xe2703a, trim: 0x0e7c86 },
    { name: 'All-Over Print Beanie', short: 'ALL-OVER PRINT BEANIE', color: 0x0b5a63, trim: 0xe5c158 },
    { name: 'Boxy Football Jersey', short: 'BOXY FOOTBALL JERSEY', color: 0x2743a6, trim: 0xf4eee0 },
    { name: 'Long Sleeve Fitted Crew', short: 'LONG SLEEVE FITTED CREW', color: 0xf7f3e8, trim: 0x1d4e89 },
    { name: 'W Club Biggs Boxer Briefs · Teal Tiger', short: 'BOXER BRIEFS TEAL TIGER', color: 0x1f7f86, trim: 0xe5c158 },
    { name: 'W Club Biggs Boxer Briefs · Orange Tiger', short: 'BOXER BRIEFS ORANGE TIGER', color: 0xd98a4b, trim: 0x0e7c86 },
    { name: 'W Club Biggs Bandana', short: 'W CLUB BIGGS BANDANA', color: 0x0e7c86, trim: 0xf4eee0 },
    { name: 'W Club Tiger Knit Quarter Zip', short: 'TIGER KNIT QUARTER ZIP', color: 0x0b5a63, trim: 0xe5c158 },
  ] as const;
  const HANGING_MERCH = [
    { name: 'Premium Basketball Jersey', color: 0x1d4e89, trim: 0xe5c158 },
    { name: 'Boxy Football Jersey', color: 0x2743a6, trim: 0xf4eee0 },
    { name: 'W Club Tiger Knit Quarter Zip', color: 0x0b5a63, trim: 0xe5c158 },
  ] as const;

  /** Small printed label/sign face, painted once and shared */
  const printedLabel = (w: number, h: number, draw: (ctx: CanvasRenderingContext2D, W: number, H: number) => void) => {
    const surface = drawnSurface(512, Math.max(64, Math.round(512 * (h / w))));
    painted(surface, draw);
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), surface.material);
  };
  const shelfLabel = (text: string, sub: string) =>
    printedLabel(0.72, 0.13, (ctx, W, H) => {
      ctx.fillStyle = '#f7f3e8';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#0e7c86';
      ctx.fillRect(0, 0, W * 0.045, H);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#17323a';
      ctx.font = `900 ${H * 0.34}px Syne, sans-serif`;
      ctx.fillText(text, W * 0.08, H * 0.48);
      ctx.fillStyle = '#8a6d1f';
      ctx.font = `700 ${H * 0.26}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillText(sub, W * 0.08, H * 0.82);
    });

  // Racks: uprights + shelves. West = Printful items, east = crackers
  const rack = (rackX: number, kind: 'merch' | 'crackers', half = 1.05) => {
    for (const dz of [-half, half]) {
      for (const dx of [-0.2, 0.2]) box(0.06, 2.3, 0.06, dark, rackX + dx, 1.21, cz + dz);
    }
    for (let level = 0; level < 4; level++) {
      const shelfY = 0.28 + level * 0.55;
      box(0.46, 0.04, half * 2 + 0.1, steel, rackX, shelfY, cz);
      for (let i = 0; i < 5; i++) {
        const itemZ = cz + (i - 2) * half * 0.42;
        if (kind === 'crackers') {
          const crackerBox = buildCheeseCrackerBox();
          crackerBox.position.set(rackX, shelfY + 0.22, itemZ);
          crackerBox.rotation.y = rackX < cx ? Math.PI / 2 : -Math.PI / 2;
          group.add(crackerBox);
        } else {
          // Folded stack of this shelf's Shopify product, trim stripe on top
          const product = PRINTFUL_ITEMS[(level * 2 + (i > 2 ? 1 : 0)) % PRINTFUL_ITEMS.length];
          const mat = new THREE.MeshStandardMaterial({ color: product.color, roughness: 0.85 });
          const trimMat = new THREE.MeshStandardMaterial({ color: product.trim, roughness: 0.7 });
          box(0.36, 0.13, 0.36, mat, rackX, shelfY + 0.09, itemZ);
          box(0.34, 0.11, 0.34, mat, rackX, shelfY + 0.21, itemZ);
          box(0.35, 0.025, 0.1, trimMat, rackX, shelfY + 0.275, itemZ);
        }
      }
    }
    box(0.5, 0.05, half * 2 + 0.14, gold, rackX, 2.38, cz);
  };
  rack(1.3, 'merch', 0.83); // south end clear of the delivery door
  rack(5.5, 'crackers');

  // Rack headers + shelf-edge product labels, aisle-facing
  const rackHeader = (text: string, sub: string, x: number, ry: number) => {
    const header = shelfLabel(text, sub);
    header.scale.set(1.35, 1.6, 1);
    header.position.set(x, 2.56, cz);
    header.rotation.y = ry;
    group.add(header);
  };
  rackHeader('PRINTFUL • SHOPIFY', 'PRINT ON DEMAND • THE W CLUB BIGGS', 1.56, Math.PI / 2);
  rackHeader('CHEESE CRACKERS', 'BIGGS • BAKED CHEDDAR', 5.24, -Math.PI / 2);
  for (let level = 0; level < 4; level++) {
    for (let half = 0; half < 2; half++) {
      const product = PRINTFUL_ITEMS[level * 2 + half];
      const labelMesh = shelfLabel(product.short, 'PRINTFUL • PRINT TO ORDER');
      labelMesh.scale.setScalar(0.82);
      labelMesh.position.set(1.545, 0.28 + level * 0.55 + 0.02, cz + (half === 0 ? -0.42 : 0.42));
      labelMesh.rotation.y = Math.PI / 2;
      group.add(labelMesh);
    }
  }
  const crackerShelfLabel = shelfLabel('BIGGS CHEESE CRACKERS', 'BIGGS • IN STOCK');
  crackerShelfLabel.position.set(5.255, 0.85, cz);
  crackerShelfLabel.rotation.y = -Math.PI / 2;
  group.add(crackerShelfLabel);

  // Hanging Printful items on a rail at the west rack's north end
  const railZ = cz + 0.83;
  const rail = add(new THREE.CylinderGeometry(0.02, 0.02, 0.44, 10), steel, 1.3, 2.24, railZ + 0.1);
  rail.rotation.z = Math.PI / 2;
  HANGING_MERCH.forEach((product, i) => {
    const hx = 1.14 + i * 0.16;
    const garment = new THREE.Group();
    garment.position.set(hx, 2.22, railZ + 0.1);
    const cloth = new THREE.MeshStandardMaterial({ color: product.color, roughness: 0.85 });
    const trimMat = new THREE.MeshStandardMaterial({ color: product.trim, roughness: 0.7 });
    box(0.3, 0.03, 0.03, steel, 0, -0.03, 0, garment); // hanger bar
    box(0.34, 0.62, 0.045, cloth, 0, -0.38, 0, garment); // garment body
    box(0.34, 0.09, 0.05, trimMat, 0, -0.14, 0, garment); // chest stripe
    box(0.34, 0.06, 0.05, trimMat, 0, -0.66, 0, garment); // hem stripe
    group.add(garment);
  });

  // Printful shipping label: order number, product inside, barcode
  const shippingLabel = (product: string, order: string) =>
    printedLabel(0.3, 0.2, (ctx, W, H) => {
      ctx.fillStyle = '#f7f3e8';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#0b2e33';
      ctx.fillRect(0, 0, W, H * 0.24);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#e5c158';
      ctx.font = `900 ${H * 0.17}px Syne, sans-serif`;
      ctx.fillText('PRINTFUL • SHOPIFY', W * 0.05, H * 0.18);
      ctx.fillStyle = '#17323a';
      ctx.font = `800 ${H * 0.15}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillText(order, W * 0.05, H * 0.45);
      ctx.font = `700 ${H * 0.14}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillText(product, W * 0.05, H * 0.64);
      let x = W * 0.05;
      let s = 717;
      ctx.fillStyle = '#17323a';
      while (x < W * 0.62) {
        s = (s * 16807) % 2147483647;
        const bw = 2 + (s % 5);
        ctx.fillRect(x, H * 0.74, bw, H * 0.18);
        x += bw + 3;
      }
      ctx.font = `800 ${H * 0.15}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillText('ca$hville →', W * 0.68, H * 0.88);
    });

  // Shipping parcel: cardboard, tape cross, Printful order label
  let parcelCount = 0;
  const parcel = (w: number, h: number, d: number) => {
    const p = new THREE.Group();
    box(w, h, d, parcelCount % 2 ? cardboard : cardboardLight, 0, 0, 0, p);
    box(w + 0.004, 0.012, d * 0.22, tape, 0, h / 2 + 0.002, 0, p);
    const product = [...PRINTFUL_ITEMS.map((m) => m.short), 'BIGGS CHEESE CRACKERS'][parcelCount % 7];
    const labelMesh = shippingLabel(product, `#717${String(100 + parcelCount)}`);
    labelMesh.scale.setScalar(Math.min(1, w / 0.42));
    labelMesh.position.set(-w * 0.08, 0.01, d / 2 + 0.004);
    p.add(labelMesh);
    parcelCount++;
    return p;
  };

  // Packing table: bought items in, packaged parcels out
  box(1.58, 0.07, 0.83, steel, 4.41, 0.92, -5.14);
  for (const [lx, lz] of [[3.7, -5.48], [5.12, -5.48], [3.7, -4.8], [5.12, -4.8]] as const) {
    box(0.06, 0.9, 0.06, dark, lx, 0.45, lz);
  }
  box(1.52, 0.04, 0.78, dark, 4.41, 0.3, -5.14);
  const tableParcel = parcel(0.52, 0.34, 0.42);
  tableParcel.position.set(4.05, 1.13, -5.18);
  tableParcel.rotation.y = 0.18;
  group.add(tableParcel);
  const tableCrackers = buildCheeseCrackerBox();
  tableCrackers.position.set(4.72, 1.16, -5.3);
  tableCrackers.rotation.y = -0.3;
  group.add(tableCrackers);
  // Folded merch waiting to go in, tape dispenser, label roll, scale
  box(0.4, 0.1, 0.36, teal, 5.12, 1.01, -4.95);
  box(0.38, 0.09, 0.34, gold, 5.12, 1.1, -4.95);
  const tapeRoll = add(new THREE.TorusGeometry(0.07, 0.028, 8, 20), tape, 4.42, 1.0, -4.88);
  tapeRoll.rotation.x = Math.PI / 2;
  box(0.34, 0.05, 0.3, dark, 3.85, 0.98, -4.9);
  box(0.2, 0.14, 0.03, glowStrip, 3.85, 1.08, -4.78);
  // Flat-pack boxes stacked under the table
  for (let i = 0; i < 4; i++) box(0.72, 0.035, 0.55, cardboardLight, 4.15, 0.36 + i * 0.04, -5.14);
  // Printful order slips on the table: printed to order, getting packaged
  const orderSlip = (order: string, lines: string[]) =>
    printedLabel(0.34, 0.44, (ctx, W, H) => {
      ctx.fillStyle = '#fbf8ef';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#0e7c86';
      ctx.fillRect(0, 0, W, H * 0.13);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#f4eee0';
      ctx.font = `900 ${H * 0.075}px Syne, sans-serif`;
      ctx.fillText('PRINTFUL ORDER', W * 0.07, H * 0.095);
      ctx.fillStyle = '#17323a';
      ctx.font = `800 ${H * 0.062}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillText(order, W * 0.07, H * 0.22);
      ctx.font = `600 ${H * 0.055}px 'Plus Jakarta Sans', sans-serif`;
      lines.forEach((line, i) => ctx.fillText(line, W * 0.07, H * (0.33 + i * 0.1)));
      ctx.fillStyle = '#8a6d1f';
      ctx.font = `800 ${H * 0.058}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillText('PRINTED • PACKED • SHIPPED', W * 0.07, H * 0.9);
    });
  const slipA = orderSlip('#717104', ['1× Premium Basketball Jersey', '1× All-Over Print Beanie']);
  slipA.rotation.set(-Math.PI / 2, 0, 0.15);
  slipA.position.set(4.48, 0.962, -5.42);
  group.add(slipA);
  const slipB = orderSlip('#717105', ['1× W Club Tiger Knit Quarter Zip', '2× Biggs Cheese Crackers']);
  slipB.rotation.set(-Math.PI / 2, 0, -0.1);
  slipB.position.set(4.86, 0.962, -5.08);
  group.add(slipB);
  // Teal poly mailers with gold W, ready for merch orders
  for (let i = 0; i < 3; i++) {
    const mailer = box(0.42, 0.025, 0.32, teal, 3.82, 0.97 + i * 0.028, -5.42);
    mailer.rotation.y = (i - 1) * 0.08;
  }
  const mailerMark = printedLabel(0.2, 0.14, (ctx, W, H) => {
    ctx.fillStyle = '#0e7c86';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e5c158';
    ctx.font = `900 ${H * 0.62}px Syne, sans-serif`;
    ctx.fillText('W', W / 2, H * 0.72);
  });
  mailerMark.rotation.set(-Math.PI / 2, 0, 0.08);
  mailerMark.position.set(3.82, 1.045, -5.42);
  group.add(mailerMark);
  // Hanging sign over the packing table, aisle-facing
  const packingSign = shelfLabel('PRINTFUL ORDERS', 'PRINT • PACK • SHIP');
  packingSign.scale.set(1.5, 1.9, 1);
  packingSign.position.set(3.58, 2.05, -5.14);
  packingSign.rotation.y = -Math.PI / 2;
  group.add(packingSign);
  for (const dz of [-0.4, 0.4]) box(0.02, 0.95, 0.02, dark, 3.58, 2.68, -5.14 + dz);

  // Conveyor to delivery, parcels rolling west toward the door
  box(2.24, 0.08, 0.5, dark, 3.25, 0.78, -6.18);
  for (const lx of [2.22, 4.28]) box(0.06, 0.76, 0.44, steel, lx, 0.38, -6.18);
  for (let i = 0; i < 11; i++) {
    const roller = add(new THREE.CylinderGeometry(0.035, 0.035, 0.44, 10), steel, 2.28 + i * 0.19, 0.83, -6.18);
    roller.rotation.x = Math.PI / 2;
  }
  const rolling: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const p = parcel(0.36, 0.26, 0.32);
    p.position.set(2.3 + i * 0.42, 0.99, -6.18);
    p.userData.noJoin = true;
    p.traverse((o) => {
      o.userData.noJoin = true;
    });
    group.add(p);
    rolling.push(p);
  }

  // Delivery staging pallet, stacked parcels ready to go out
  for (let i = 0; i < 5; i++) box(1.14, 0.035, 0.13, cardboard, 4.95, 0.1, -6.32 + i * 0.14);
  const staged: [number, number, number, number][] = [
    [4.68, 0.32, -6.18, 0.1],
    [5.28, 0.32, -6.12, -0.14],
    [4.95, 0.68, -6.16, 0.3],
    [4.7, 0.98, -6.2, -0.2],
  ];
  for (const [px, py, pz, turn] of staged) {
    const p = parcel(0.5, 0.36, 0.42);
    p.position.set(px, py, pz);
    p.rotation.y = turn;
    group.add(p);
  }
  const stagingLabel = shelfLabel('PRINTFUL DELIVERY', 'PRINTED • PACKED • GOING OUT');
  stagingLabel.position.set(4.95, 1.55, z0 + 0.04);
  group.add(stagingLabel);
  // Manifest board: every exact Printful store item, south wall
  const manifest = printedLabel(1.45, 0.95, (ctx, W, H) => {
    ctx.fillStyle = '#0b2e33';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e5c158';
    ctx.font = `900 ${H * 0.062}px Syne, sans-serif`;
    ctx.fillText('PRINTFUL STORE ITEMS', W * 0.05, H * 0.085);
    ctx.fillStyle = '#f4eee0';
    ctx.font = `600 ${H * 0.045}px 'Plus Jakarta Sans', sans-serif`;
    PRINTFUL_ITEMS.forEach((item, i) => {
      ctx.fillText(`• ${item.name}`, W * 0.05, H * (0.16 + i * 0.058));
    });
  });
  manifest.position.set(5.05, 2.0, z0 + 0.04);
  group.add(manifest);

  const stagedCrackers = buildCheeseCrackerBox();
  stagedCrackers.position.set(5.32, 0.72, -6.24);
  stagedCrackers.rotation.y = 0.5;
  group.add(stagedCrackers);

  // Hand cart by the doorway, one parcel on it
  const cart = new THREE.Group();
  cart.position.set(1.87, 0.06, -4.37);
  cart.rotation.y = 0.5;
  box(0.44, 0.04, 0.4, steel, 0, 0.08, 0.08, cart);
  for (const dx of [-0.19, 0.19]) {
    box(0.04, 1.05, 0.04, steel, dx, 0.55, -0.1, cart);
    const wheel = add(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 14), dark, dx, 0.11, -0.1, cart);
    wheel.rotation.z = Math.PI / 2;
  }
  box(0.42, 0.04, 0.04, gold, 0, 1.08, -0.1, cart);
  const cartParcel = parcel(0.4, 0.34, 0.34);
  cartParcel.position.set(0, 0.3, 0.06);
  cart.add(cartParcel);
  group.add(cart);

  let roll = 0;
  return {
    group,
    update: (dt) => {
      roll = (roll + dt * 0.22) % 2.2;
      rolling.forEach((p, i) => {
        p.position.x = 4.32 - ((roll + i * 0.55) % 2.2);
      });
    },
  };
}
