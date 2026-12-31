/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { Joiner, place, tint, type Tint } from '../squads/shapes';
import { buildSmoothBottle } from './buildHandProps';
import { createSolidTigerEpoxyFloor } from './marble';
import { softBox } from './softBox';
import { BODY, drawnSurface, HEADING, siteFonts } from './wallPictures';

/**
 * Spatial envelope for the VIP Members Lounge on the rooftop deck.
 * - West (x0 = 2.24): clear of the roof hatch and stairs.
 * - East (x1 = 5.20): clear of the east parapet.
 * - North (z0 = -1.42): clears loft bed (z1 = -1.65) and keeps x ∈ [1.80, 2.52] open to bed & Bio Wall.
 * - South (z1 = 0.50): clears Studio Desk chair (z0 ≈ 0.78) and keeps Pool Table / Calendar walkway open.
 * - Wall height (1.24m, top at y = 4.88): keeps bedroom camera sightline clean over the partition.
 */
export const VIP_LOUNGE = {
  x0: 1.74,
  x1: 4.70,
  z0: -3.47,
  z1: -1.55,
  floor: 7.18,
  daisHeight: 0.04,
  wallHeight: 1.24,
} as const;
/** Geometry is built in the old loft-local frame, then offset onto the north end of the rooftop deck. */
const LOCAL = { x0: 2.24, x1: 5.20, z0: -1.42, z1: 0.50, floor: 3.6, daisHeight: 0.04, wallHeight: 1.24 } as const;
export const VIP_OFFSET = { x: VIP_LOUNGE.x0 - LOCAL.x0, y: VIP_LOUNGE.floor - LOCAL.floor, z: VIP_LOUNGE.z0 - LOCAL.z0 } as const;

export interface VipLoungeMaterials {
  gold: THREE.Material;
  walnut: THREE.Material;
  chrome: THREE.Material;
  black: THREE.Material;
  glow: THREE.MeshStandardMaterial;
  /** Optional glossy tabletop slab material (defaults to white-veined marble) */
  tableTop?: THREE.Material;
}

export interface VipLoungeHandle {
  group: THREE.Group;
  /** Twin suspended gold halo pendants — mount into cutawayRoofGroup */
  overhead: THREE.Group;
  /** Solid floor-standing partitions & furniture Biggs walks around */
  obstacles: THREE.Object3D[];
  /** Tappable VIP lounge core (banquette, bottle-service table, signage) */
  interactable: THREE.Group;
  /** Warm emissive materials (LED strips, lantern, pendant diffusers) for day/night control */
  glowMaterials: THREE.MeshStandardMaterial[];
  /** Centre banquette seat: flips forward/down into the secret attic passage (tappable) */
  flipCouch: THREE.Group;
  /** Flip the couch 0 upright .. 1 flipped down into the shaft */
  setFlip: (t: number) => void;
}

/**
 * Builds the red-and-gold VIP Members Lounge on the north end of the rooftop deck: red carpet
 * dais + runner over the glass deck, L-shaped red tufted banquette, bottle-service table,
 * velvet-rope entry. Biggs's room stays open — no couch blocking his walkway.
 */
export function buildVipLounge(mats: VipLoungeMaterials): VipLoungeHandle {
  const group = new THREE.Group();
  group.name = 'VIP Members Lounge';
  const overhead = new THREE.Group();
  overhead.name = 'VIP Lounge Overhead Pendants';
  const interactable = new THREE.Group();
  interactable.name = 'VIP Lounge Booth & Bottle Service';
  const obstacles: THREE.Object3D[] = [];
  const glowMaterials: THREE.MeshStandardMaterial[] = [];
  group.add(interactable);

  // Shared house epoxy materials (world-metre continuous pour & tiger print)
  const solidTigerEpoxyMat = createSolidTigerEpoxyFloor();

  // Batched PBR vertex-color materials for mobile-light draw calls
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56, metalness: 0.08 });
  const velvet = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.03 });
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.88 });

  // Warm emissive materials (no extra PointLights)
  const vipLedMat = new THREE.MeshStandardMaterial({
    color: 0xfff1d6,
    emissive: 0xffce82,
    emissiveIntensity: 1.45,
    roughness: 0.25,
  });
  const vipAmberGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe8ba,
    emissive: 0xffb85c,
    emissiveIntensity: 1.65,
    roughness: 0.22,
  });
  const vipPendantGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff5e0,
    emissive: 0xffd592,
    emissiveIntensity: 1.55,
    roughness: 0.24,
  });
  glowMaterials.push(vipLedMat, vipAmberGlowMat, vipPendantGlowMat);

  // Crystal glass & velvet rope accents
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4fbfc,
    roughness: 0.07,
    metalness: 0.06,
    transparent: true,
    opacity: 0.42,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    depthWrite: false,
  });
  const iceCubeMat = new THREE.MeshPhysicalMaterial({
    color: 0xdff6fb,
    roughness: 0.1,
    metalness: 0.02,
    transparent: true,
    opacity: 0.72,
    clearcoat: 1.0,
    depthWrite: false,
  });
  const ropeVelvetMat = new THREE.MeshStandardMaterial({
    color: 0xa31621,
    roughness: 0.84,
    metalness: 0.04,
  });
  const tableMarbleMat =
    mats.tableTop ??
    new THREE.MeshPhysicalMaterial({
      color: 0xf3efe6,
      roughness: 0.1,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.15,
    });

  // Palette tints
  const ink = tint(0x161b21);
  const deepTeal = tint(0x7f1d1d); // deep VIP red
  const jewelTeal = tint(0xb91c1c); // VIP red
  const aquaTeal = tint(0xdc2626); // bright red accent
  const cream = tint(0xf3ede1);
  const warmCream = tint(0xe8decc);
  const brass = tint(0xdab35c);
  const terracotta = tint(0xc85c3d);
  const amberDrink = tint(0xd6892e);

  type BoxFn = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    color: Tint,
    round?: number,
    turn?: number
  ) => void;

  const piece = (
    draw: (box: BoxFn, join: Joiner) => void,
    { solid = true, mat = paint as THREE.Material, to = group as THREE.Object3D, cast = true } = {}
  ) => {
    const join = new Joiner();
    draw(
      (w, h, d, x, y, z, color, round = 0.014, turn = 0) =>
        join.add(place(softBox(w, h, d, Math.min(round, w / 3, h / 3, d / 3), 2), x, y, z, turn), color),
      join
    );
    const mesh = new THREE.Mesh(join.build(), mat);
    mesh.castShadow = cast && (mat === paint || mat === velvet || mat === metal);
    mesh.receiveShadow = mat === paint || mat === velvet || mat === metal;
    to.add(mesh);
    if (solid) obstacles.push(mesh);
    else mesh.userData.navPassable = true;
    return mesh;
  };

  const { x0, x1, z0, z1, floor: U, daisHeight: D, wallHeight: H } = LOCAL;
  const Y = U + D; // 3.64m — walkable dais surface
  const wallTop = Y + H; // 4.88m — clears bedroom camera sightline
  const wide = x1 - x0; // 2.96m
  const deep = z1 - z0; // 1.92m
  const midX = (x0 + x1) / 2; // 3.72m
  const midZ = (z0 + z1) / 2; // -0.46m

  // =========================================================
  // 1. MATCHING ROOM FLOOR PATTERN — RAISED 4CM EPOXY TIGER DAIS
  // =========================================================
  // Opaque offset epoxy pour backing slab (y = 3.602..3.634)
  const carpetMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.96, metalness: 0.0 });
  const daisBacking = new THREE.Mesh(new THREE.BoxGeometry(wide, 0.032, deep), carpetMat);
  daisBacking.position.set(midX, 3.618, midZ);
  daisBacking.receiveShadow = true;
  daisBacking.userData.navPassable = true;
  daisBacking.name = 'VIP Dais Epoxy Backing';
  group.add(daisBacking);

  // Single-face see-through epoxy tiger-print floor plane at y = 3.642 (exact house-metre match)
  const daisTopSheet = new THREE.Mesh(new THREE.PlaneGeometry(wide, deep), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.98 }));
  daisTopSheet.rotation.x = -Math.PI / 2;
  daisTopSheet.position.set(midX, 3.642, midZ);
  daisTopSheet.renderOrder = 2;
  daisTopSheet.receiveShadow = true;
  daisTopSheet.userData.navPassable = true;
  daisTopSheet.name = 'VIP Red Carpet';
  group.add(daisTopSheet);

  // Brushed-gold step nosing skirt & sleek perimeter floor inlay frame (y = 3.643)
  piece(
    (box) => {
      // Outer architectural brushed-gold step edge
      box(0.026, D + 0.002, deep + 0.008, x0, U + D / 2 + 0.001, midZ, brass, 0.004);
      box(0.026, D + 0.002, deep + 0.008, x1, U + D / 2 + 0.001, midZ, brass, 0.004);
      box(wide + 0.008, D + 0.002, 0.026, midX, U + D / 2 + 0.001, z0, brass, 0.004);
      box(wide + 0.008, D + 0.002, 0.026, midX, U + D / 2 + 0.001, z1, brass, 0.004);
      // Recessed flush perimeter inlay border on top of the epoxy dais
      const inset = 0.095;
      const inY = 3.643;
      box(0.014, 0.003, deep - inset * 2, x0 + inset, inY, midZ, brass, 0);
      box(0.014, 0.003, deep - inset * 2, x1 - inset, inY, midZ, brass, 0);
      box(wide - inset * 2, 0.003, 0.014, midX, inY, z0 + inset, brass, 0);
      box(wide - inset * 2, 0.003, 0.014, midX, inY, z1 - inset, brass, 0);
      // Corner brass medallions on the inlay frame
      [x0 + inset, x1 - inset].forEach((cx) =>
        [z0 + inset, z1 - inset].forEach((cz) => box(0.042, 0.0035, 0.042, cx, inY + 0.0005, cz, brass, 0))
      );
    },
    { solid: false, mat: metal, cast: false }
  );

  // Warm recessed LED under-step glow strip around the open dais skirt
  const addLedStrip = (w: number, h: number, d: number, x: number, y: number, z: number, parent: THREE.Object3D = group) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), vipLedMat);
    strip.position.set(x, y, z);
    strip.userData.navPassable = true;
    parent.add(strip);
    return strip;
  };
  addLedStrip(0.012, 0.011, deep - 0.08, x0 - 0.015, U + 0.011, midZ);
  addLedStrip(wide - 0.08, 0.011, 0.012, midX, U + 0.011, z1 + 0.015);
  addLedStrip(0.32, 0.011, 0.012, x0 + 0.18, U + 0.011, z0 - 0.015);

  // =========================================================
  // 2. MATCHING ROOM WALL PATTERN — NORTH BACKDROP & EAST WING
  // =========================================================
  // North VIP feature backdrop wall: z = -1.42, x ∈ [2.54, 5.18], y = 3.64..4.84 (+ 4cm cap to 4.88)
  const northX0 = 2.54;
  const northX1 = 5.18;
  const northW = northX1 - northX0; // 2.64m
  const northMidX = (northX0 + northX1) / 2; // 3.86m
  const glassH = H - 0.04; // 1.20m (3.64..4.84), cap brings total to 4.88m
  const glassMidY = Y + glassH / 2; // 4.24m

  const northWall = new THREE.Mesh(new THREE.BoxGeometry(northW, glassH, 0.08), new THREE.MeshStandardMaterial({ color: 0x450a0a, roughness: 0.72, metalness: 0.08 }));
  northWall.position.set(northMidX, glassMidY, z0);
  northWall.renderOrder = 1;
  northWall.receiveShadow = true;
  northWall.name = 'VIP North Epoxy Tiger Feature Wall';
  group.add(northWall);
  obstacles.push(northWall);

  // East VIP accent return wing: x = 5.16, z ∈ [-1.38, 0.46] (clears NE corner overlap cleanly)
  const eastX = 5.16;
  const eastZ0 = -1.38;
  const eastZ1 = 0.46;
  const eastD = eastZ1 - eastZ0; // 1.84m
  const eastMidZ = (eastZ0 + eastZ1) / 2; // -0.46m

  const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.07, glassH, eastD), new THREE.MeshStandardMaterial({ color: 0x450a0a, roughness: 0.72, metalness: 0.08 }));
  eastWall.position.set(eastX, glassMidY, eastMidZ);
  eastWall.renderOrder = 1;
  eastWall.receiveShadow = true;
  eastWall.name = 'VIP East Epoxy Tiger Accent Wing';
  group.add(eastWall);
  obstacles.push(eastWall);

  // Brushed-gold vertical pilasters, baseboards & upper reveal trims
  piece(
    (box) => {
      // North wall pilasters (framing both faces cleanly)
      [northX0 + 0.02, 3.42, 4.30, eastX].forEach((px) =>
        box(0.042, glassH + 0.004, 0.098, px, glassMidY, z0, brass, 0.005)
      );
      // North wall baseboard & top gold reveal bar
      box(northW + 0.02, 0.056, 0.096, northMidX, Y + 0.028, z0, brass, 0.004);
      box(northW + 0.02, 0.018, 0.096, northMidX, Y + glassH - 0.009, z0, brass, 0.002);

      // East wing pilasters (mid & SE terminal)
      [eastMidZ, eastZ1 - 0.015].forEach((pz) =>
        box(0.088, glassH + 0.004, 0.042, eastX, glassMidY, pz, brass, 0.005)
      );
      // East wing baseboard & top gold reveal bar
      box(0.086, 0.056, eastD + 0.02, eastX, Y + 0.028, eastMidZ, brass, 0.004);
      box(0.086, 0.018, eastD + 0.02, eastX, Y + glassH - 0.009, eastMidZ, brass, 0.002);
    },
    { solid: false, mat: metal }
  );

  // Dark walnut architectural cap molding (top exactly at y = 4.88)
  const capY = wallTop - 0.02; // 4.86m, height 0.04m -> top 4.88m
  const northCap = new THREE.Mesh(softBox(northW + 0.06, 0.04, 0.118, 0.008, 1), mats.walnut);
  northCap.position.set(northMidX + 0.01, capY, z0);
  northCap.castShadow = northCap.receiveShadow = true;
  northCap.userData.navPassable = true;

  const eastCap = new THREE.Mesh(softBox(0.112, 0.04, eastD + 0.09, 0.008, 1), mats.walnut);
  eastCap.position.set(eastX, capY, eastMidZ + 0.005);
  eastCap.castShadow = eastCap.receiveShadow = true;
  eastCap.userData.navPassable = true;
  group.add(northCap, eastCap);

  // Warm recessed top LED cove strips tucked directly beneath the walnut cap on interior faces
  addLedStrip(northW - 0.12, 0.013, 0.014, northMidX, wallTop - 0.048, z0 + 0.052);
  addLedStrip(0.014, 0.013, eastD - 0.12, eastX - 0.048, wallTop - 0.048, eastMidZ);

  // =========================================================
  // 3. GLOWING "WCLUB VIP" MARQUEE & "717 VIP" NW CORNER TOTEM
  // =========================================================
  const marqueeSurface = drawnSurface(768, 128);
  const paintMarquee = () =>
    marqueeSurface.paint((ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#1a0505');
      grad.addColorStop(0.5, '#7f1d1d');
      grad.addColorStop(1, '#1a0505');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      // Double brushed-gold border
      ctx.strokeStyle = '#E0BA62';
      ctx.lineWidth = 6;
      ctx.strokeRect(7, 7, w - 14, h - 14);
      ctx.strokeStyle = 'rgba(244, 218, 144, 0.42)';
      ctx.lineWidth = 2;
      ctx.strokeRect(16, 16, w - 32, h - 32);
      // Flanking gold diamond pips
      [54, w - 54].forEach((dx) => {
        ctx.fillStyle = '#F2D27C';
        ctx.beginPath();
        ctx.moveTo(dx, h / 2 - 14);
        ctx.lineTo(dx + 12, h / 2);
        ctx.lineTo(dx, h / 2 + 14);
        ctx.lineTo(dx - 12, h / 2);
        ctx.closePath();
        ctx.fill();
      });
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FAF0CF';
      ctx.font = `900 42px ${HEADING}`;
      ctx.fillText('WCLUB VIP', w / 2, 46);
      ctx.fillStyle = '#F2D27C';
      ctx.font = `700 21px ${BODY}`;
      ctx.fillText('MEMBERS LOUNGE · 717', w / 2, 92);
    });
  paintMarquee();

  // Marquee housing centered on the North wall walnut cap (y = 4.88..5.075)
  const marqueeY = wallTop + 0.098; // 4.978m
  const marqueeFrame = new THREE.Mesh(softBox(1.26, 0.196, 0.056, 0.008, 1), mats.gold);
  marqueeFrame.position.set(northMidX, marqueeY, z0);
  marqueeFrame.castShadow = true;
  marqueeFrame.userData.navPassable = true;

  const marqueeFront = new THREE.Mesh(new THREE.PlaneGeometry(1.19, 0.168), marqueeSurface.material);
  marqueeFront.position.set(northMidX, marqueeY, z0 + 0.03);
  marqueeFront.userData.navPassable = true;

  const marqueeBack = new THREE.Mesh(new THREE.PlaneGeometry(1.19, 0.168), marqueeSurface.material);
  marqueeBack.position.set(northMidX, marqueeY, z0 - 0.03);
  marqueeBack.rotation.y = Math.PI;
  marqueeBack.userData.navPassable = true;

  const marqueeGlowBar = addLedStrip(1.20, 0.012, 0.022, northMidX, wallTop + 0.006, z0 + 0.026, interactable);
  marqueeGlowBar.name = 'VIP Marquee Under-Glow';
  interactable.add(marqueeFrame, marqueeFront, marqueeBack);

  // Sleek "717 VIP" vertical corner totem on the NW post (2.56, -1.42) up to y = 5.20
  const totemX = 2.57;
  const totemZ = z0;
  const totemTop = 5.20;
  const totemH = totemTop - Y; // 1.56m
  const totemMidY = Y + totemH / 2;

  piece(
    (box) => {
      // Deep obsidian architectural core column
      box(0.088, totemH - 0.04, 0.088, totemX, totemMidY, totemZ, ink, 0.008);
    },
    { solid: false, mat: paint, to: interactable }
  );
  piece(
    (box) => {
      // Four brushed-gold vertical corner rails + stepped finial cap at y = 5.20
      [-0.042, 0.042].forEach((dx) =>
        [-0.042, 0.042].forEach((dz) => box(0.016, totemH - 0.02, 0.016, totemX + dx, totemMidY, totemZ + dz, brass, 0.003))
      );
      box(0.112, 0.026, 0.112, totemX, totemTop - 0.013, totemZ, brass, 0.005);
      box(0.068, 0.018, 0.068, totemX, totemTop + 0.006, totemZ, brass, 0.004);
      box(0.106, 0.022, 0.106, totemX, Y + 0.011, totemZ, brass, 0.004);
    },
    { solid: false, mat: metal, to: interactable }
  );
  // Subtle warm LED glow crown band on the totem
  addLedStrip(0.094, 0.014, 0.094, totemX, totemTop - 0.036, totemZ, interactable);

  const totemSurface = drawnSurface(128, 384);
  const paintTotem = () =>
    totemSurface.paint((ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#1a0505');
      grad.addColorStop(0.5, '#991b1b');
      grad.addColorStop(1, '#1a0505');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#E0BA62';
      ctx.lineWidth = 5;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      // Top gold diamond crest
      ctx.fillStyle = '#F2D27C';
      ctx.beginPath();
      ctx.moveTo(w / 2, 34);
      ctx.lineTo(w / 2 + 16, 56);
      ctx.lineTo(w / 2, 78);
      ctx.lineTo(w / 2 - 16, 56);
      ctx.closePath();
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FAF0CF';
      ctx.font = `900 44px ${HEADING}`;
      ctx.fillText('717', w / 2, 134);
      // Gold divider line
      ctx.fillStyle = '#D8B15A';
      ctx.fillRect(24, 174, w - 48, 3);
      ctx.fillStyle = '#F2D27C';
      ctx.font = `900 40px ${HEADING}`;
      ctx.fillText('V', w / 2, 224);
      ctx.fillText('I', w / 2, 272);
      ctx.fillText('P', w / 2, 320);
    });
  paintTotem();

  // Totem faces visible from West (roof deck) and South (studio/pool table)
  const totemSignY = 4.78;
  const totemWest = new THREE.Mesh(new THREE.PlaneGeometry(0.072, 0.56), totemSurface.material);
  totemWest.position.set(totemX - 0.047, totemSignY, totemZ);
  totemWest.rotation.y = -Math.PI / 2;
  totemWest.userData.navPassable = true;

  const totemSouth = new THREE.Mesh(new THREE.PlaneGeometry(0.072, 0.56), totemSurface.material);
  totemSouth.position.set(totemX, totemSignY, totemZ + 0.047);
  totemSouth.userData.navPassable = true;
  interactable.add(totemWest, totemSouth);

  // =========================================================
  // 4. L-SHAPED VIP TUFTED BANQUETTE (grounded on dais y = 3.64)
  //    Seat 1 (NW): (3.12, -0.96), yaw = 0, top = 4.05
  //    Seat 2 (NE): (4.02, -0.96), yaw = 0, top = 4.05
  //    Seat 3 (East): (4.66, -0.24), yaw = -PI/2, top = 4.05
  // =========================================================
  // Brushed-gold kick plinth & piping accents
  piece(
    (box) => {
      // Recessed gold plinth base under North run & East return
      box(2.26, 0.095, 0.62, 3.84, Y + 0.048, -1.03, brass, 0.008);
      box(0.62, 0.095, 1.00, 4.77, Y + 0.048, -0.22, brass, 0.008);
      // Horizontal brushed-gold piping trim around seat deck edge
      box(2.30, 0.014, 0.016, 3.82, Y + 0.272, -0.68, brass, 0.002);
      box(0.016, 0.014, 0.99, 4.42, Y + 0.272, -0.19, brass, 0.002);
      // Fine gold vertical piping strips accentuating the channel-tufted backrests
      for (let i = 0; i < 8; i++) {
        box(0.009, 0.50, 0.016, 2.94 + i * 0.265, Y + 0.66, -1.168, brass, 0.002);
      }
      for (let i = 0; i < 5; i++) {
        box(0.016, 0.50, 0.009, 4.908, Y + 0.66, -0.96 + i * 0.265, brass, 0.002);
      }
      // Armrest brushed-gold end accents
      box(0.125, 0.014, 0.67, 2.70, Y + 0.615, -1.02, brass, 0.003);
      box(0.68, 0.014, 0.125, 4.76, Y + 0.615, 0.24, brass, 0.003);
    },
    { solid: false, mat: metal, to: interactable }
  );

  // Warm recessed under-banquette floor glow strips
  addLedStrip(2.14, 0.011, 0.014, 3.80, Y + 0.012, -0.71, interactable);
  addLedStrip(0.014, 0.011, 0.92, 4.45, Y + 0.012, -0.22, interactable);

  // Plush deep-teal velvet body + cream tufted seat cushions (top = Y + 0.41 = 4.05m) + channel-tufted backs + pillows.
  // Split into two separate batched meshes (North run + East return) so villaNav AABBs stay tight to the L-shape
  // and leave the open interior lounge floor in front of the seats 100% walkable!
  piece(
    (box) => {
      // North run velvet lower seat deck
      box(2.34, 0.175, 0.68, 3.84, Y + 0.183, -1.02, deepTeal, 0.022);
      // Plush cream tufted seat cushions — exact top at Y + 0.41 = 4.05m!
      box(0.75, 0.14, 0.52, 3.13, Y + 0.34, -0.94, cream, 0.052);
      box(0.54, 0.14, 0.52, 4.65, Y + 0.34, -0.94, cream, 0.052);
      // North backrest frame + 8 channel-tufted vertical bolsters
      box(2.26, 0.66, 0.15, 3.88, Y + 0.60, -1.29, deepTeal, 0.036);
      for (let i = 0; i < 8; i++) {
        box(0.245, 0.54, 0.068, 2.84 + i * 0.265, Y + 0.65, -1.205, i % 2 ? deepTeal : jewelTeal, 0.028);
      }
      // West end sculpted armrest
      box(0.12, 0.34, 0.68, 2.70, Y + 0.44, -1.02, deepTeal, 0.038);
      // Accent throw pillows along North run
      box(0.28, 0.26, 0.12, 2.86, Y + 0.53, -1.09, terracotta, 0.052, 0.36);
      box(0.28, 0.26, 0.12, 4.66, Y + 0.53, -1.08, aquaTeal, 0.052, -0.35);
    },
    { solid: true, mat: velvet, to: interactable }
  );

  piece(
    (box) => {
      // East return velvet lower seat deck
      box(0.69, 0.175, 0.98, 4.765, Y + 0.183, -0.19, deepTeal, 0.022);
      // Seat 3 cushion on East return centered at x = 4.68, z = -0.24
      box(0.52, 0.14, 0.84, 4.68, Y + 0.34, -0.24, cream, 0.052);
      // East backrest frame + 5 channel-tufted bolsters
      box(0.15, 0.66, 1.48, 5.03, Y + 0.60, -0.47, deepTeal, 0.036);
      for (let i = 0; i < 5; i++) {
        box(0.068, 0.54, 0.245, 4.945, Y + 0.65, -0.98 + i * 0.265, i % 2 ? deepTeal : jewelTeal, 0.028);
      }
      // South end sculpted armrest
      box(0.69, 0.34, 0.12, 4.765, Y + 0.44, 0.24, deepTeal, 0.038);
      // Accent throw pillows along East return
      box(0.12, 0.25, 0.26, 4.82, Y + 0.53, -0.78, warmCream, 0.05, 0.26);
      box(0.12, 0.26, 0.28, 4.81, Y + 0.53, 0.06, terracotta, 0.052, -0.32);
    },
    { solid: true, mat: velvet, to: interactable }
  );

  // =========================================================
  // 5. VIP BOTTLE-SERVICE TABLE AT (3.56, 3.64, -0.18) (1.04m × 0.50m, h = 0.44m)
  // =========================================================
  const tx = 3.56;
  const tz = -0.18;
  const tableH = 0.44;
  const surfaceY = Y + tableH; // 4.08m

  // Glossy white-marble slab top
  const tableSlab = new THREE.Mesh(softBox(1.04, 0.044, 0.50, 0.018, 2), tableMarbleMat);
  tableSlab.position.set(tx, surfaceY - 0.022, tz);
  tableSlab.castShadow = tableSlab.receiveShadow = true;
  tableSlab.name = 'VIP Bottle-Service Table Top';
  interactable.add(tableSlab);
  obstacles.push(tableSlab);

  // Flush glossy solid-tiger-epoxy center inlay runner tying the table to Biggs's epoxy room
  const tableInlay = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.005, 0.20), solidTigerEpoxyMat);
  tableInlay.position.set(tx, surfaceY + 0.001, tz);
  tableInlay.receiveShadow = true;
  tableInlay.userData.navPassable = true;
  interactable.add(tableInlay);

  // Brushed-gold bezel rim, inlay frame, base plinth & twin fluted dark-teal/gold pedestals
  piece(
    (box, join) => {
      // Gold bezel wrapping the marble slab edge
      box(1.064, 0.022, 0.524, tx, surfaceY - 0.035, tz, brass, 0.008);
      // Hairline gold border framing the epoxy center runner
      box(0.78, 0.006, 0.01, tx, surfaceY + 0.001, tz - 0.104, brass, 0);
      box(0.78, 0.006, 0.01, tx, surfaceY + 0.001, tz + 0.104, brass, 0);
      box(0.01, 0.006, 0.218, tx - 0.385, surfaceY + 0.001, tz, brass, 0);
      box(0.01, 0.006, 0.218, tx + 0.385, surfaceY + 0.001, tz, brass, 0);
      // Sculpted gold floor plinth plate
      box(0.80, 0.032, 0.34, tx, Y + 0.016, tz, brass, 0.01);
      // Twin fluted pedestals (gold collars + 8 vertical gold flutes around each column)
      [-0.27, 0.27].forEach((dx) => {
        const px = tx + dx;
        join.add(place(new THREE.TorusGeometry(0.094, 0.011, 8, 22).rotateX(Math.PI / 2), px, Y + 0.045, tz), brass);
        join.add(place(new THREE.TorusGeometry(0.090, 0.011, 8, 22).rotateX(Math.PI / 2), px, surfaceY - 0.056, tz), brass);
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          join.add(
            place(
              new THREE.CylinderGeometry(0.007, 0.007, 0.34, 6),
              px + Math.cos(a) * 0.088,
              Y + 0.215,
              tz + Math.sin(a) * 0.088
            ),
            brass
          );
        }
      });
    },
    { solid: true, mat: metal, to: interactable }
  );
  // Twin deep-teal pedestal cores
  piece(
    (_, join) => {
      [-0.27, 0.27].forEach((dx) => {
        join.add(place(new THREE.CylinderGeometry(0.084, 0.088, 0.36, 18), tx + dx, Y + 0.215, tz), deepTeal);
      });
    },
    { solid: true, mat: paint, to: interactable }
  );

  // --- VIP Bottle-Service Tabletop Props (all navPassable = true) ---
  const bucketX = tx - 0.20; // 3.36
  const bucketZ = tz - 0.04; // -0.22
  const lanternX = tx + 0.02; // 3.58
  const lanternZ = tz + 0.11; // -0.07
  const trayX = tx - 0.38; // 3.18
  const trayZ = tz + 0.12; // -0.06
  const cardX = tx + 0.25; // 3.81
  const cardZ = tz + 0.13; // -0.05

  // Brushed-gold ice bucket, lantern frame, velvet-tray rim, fanned gold VIP pass cards & reserved tent frame
  piece(
    (box, join) => {
      // Chilled brushed-gold ice bucket + rolled rim + twin side ring handles
      join.add(place(new THREE.CylinderGeometry(0.112, 0.078, 0.185, 22), bucketX, surfaceY + 0.093, bucketZ), brass);
      join.add(place(new THREE.TorusGeometry(0.113, 0.010, 8, 24).rotateX(Math.PI / 2), bucketX, surfaceY + 0.185, bucketZ), brass);
      [-1, 1].forEach((side) => {
        join.add(
          place(new THREE.TorusGeometry(0.022, 0.005, 6, 14), bucketX + side * 0.104, surfaceY + 0.135, bucketZ, Math.PI / 2),
          brass
        );
      });

      // Glowing brass tabletop lantern frame (base, 4 slim cage posts, cap & top ring)
      join.add(place(new THREE.CylinderGeometry(0.044, 0.052, 0.026, 16), lanternX, surfaceY + 0.013, lanternZ), brass);
      join.add(place(new THREE.CylinderGeometry(0.046, 0.046, 0.016, 16), lanternX, surfaceY + 0.138, lanternZ), brass);
      join.add(place(new THREE.TorusGeometry(0.018, 0.004, 6, 14), lanternX, surfaceY + 0.162, lanternZ), brass);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        join.add(
          place(
            new THREE.CylinderGeometry(0.0035, 0.0035, 0.115, 6),
            lanternX + Math.cos(a) * 0.040,
            surfaceY + 0.08,
            lanternZ + Math.sin(a) * 0.040
          ),
          brass
        );
      }

      // Brushed-gold lip around dark velvet pass tray + 3 fanned gold WClub VIP pass cards
      box(0.205, 0.012, 0.132, trayX, surfaceY + 0.006, trayZ, brass, 0.003, 0.14);
      [
        { dx: -0.028, dz: 0.004, dy: 0.014, turn: 0.36 },
        { dx: 0.002, dz: -0.004, dy: 0.018, turn: 0.12 },
        { dx: 0.032, dz: 0.006, dy: 0.022, turn: -0.14 },
      ].forEach(({ dx, dz, dy, turn }) => {
        box(0.086, 0.0035, 0.054, trayX + dx, surfaceY + dy, trayZ + dz, brass, 0.001, turn);
      });

      // Gold "VIP 717 · RESERVED" tent card body
      box(0.116, 0.068, 0.042, cardX, surfaceY + 0.034, cardZ, brass, 0.004, -0.26);
    },
    { solid: false, mat: metal, to: interactable }
  );

  // Dark-teal velvet pad inside the pass tray + warm amber cocktail slugs inside the 3 tumblers
  const tumblerSpots: [number, number][] = [
    [tx - 0.38, tz - 0.13], // Seat 1 tumbler
    [tx + 0.18, tz - 0.12], // Seat 2 tumbler
    [tx + 0.38, tz + 0.04], // Seat 3 tumbler
  ];
  piece(
    (box, join) => {
      box(0.188, 0.011, 0.116, trayX, surfaceY + 0.007, trayZ, deepTeal, 0.002, 0.14);
      tumblerSpots.forEach(([gx, gz]) => {
        join.add(place(new THREE.CylinderGeometry(0.028, 0.023, 0.042, 14), gx, surfaceY + 0.026, gz), amberDrink);
      });
    },
    { solid: false, mat: velvet, to: interactable, cast: false }
  );

  // Ice bed + glistening ice cubes inside the bucket
  const iceBed = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.092, 0.028, 18), iceCubeMat);
  iceBed.position.set(bucketX, surfaceY + 0.158, bucketZ);
  iceBed.userData.navPassable = true;
  interactable.add(iceBed);
  [
    [-0.052, 0.022, 0.3],
    [0.054, -0.024, -0.4],
    [0.005, 0.054, 0.5],
    [-0.045, -0.046, 0.2],
    [0.042, 0.042, -0.25],
    [0.002, -0.056, 0.6],
  ].forEach(([dx, dz, rot]) => {
    const cube = new THREE.Mesh(softBox(0.028, 0.024, 0.026, 0.005, 1), iceCubeMat);
    cube.position.set(bucketX + dx, surfaceY + 0.174, bucketZ + dz);
    cube.rotation.set(rot, rot * 1.4, -rot * 0.8);
    cube.userData.navPassable = true;
    interactable.add(cube);
  });

  // Two chilled Some Smooth bottles nestled in the gold ice bucket
  [
    { dx: -0.030, dz: -0.014, rx: 0.15, ry: 0.45, rz: 0.22 },
    { dx: 0.032, dz: 0.020, rx: -0.14, ry: -0.65, rz: -0.20 },
  ].forEach(({ dx, dz, rx, ry, rz }) => {
    const bottle = buildSmoothBottle();
    bottle.position.set(bucketX + dx, surfaceY + 0.112, bucketZ + dz);
    bottle.rotation.set(rx, ry, rz);
    bottle.userData.navPassable = true;
    interactable.add(bottle);
  });

  // Three crystal tumblers with brushed-gold rims
  tumblerSpots.forEach(([gx, gz]) => {
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.026, 0.090, 16), crystalMat);
    glass.position.set(gx, surfaceY + 0.045, gz);
    glass.userData.navPassable = true;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.003, 6, 16).rotateX(Math.PI / 2), mats.gold);
    rim.position.set(gx, surfaceY + 0.090, gz);
    rim.userData.navPassable = true;
    interactable.add(glass, rim);
  });

  // Glowing amber core inside the brass lantern
  const lanternCore = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.102, 16), vipAmberGlowMat);
  lanternCore.position.set(lanternX, surfaceY + 0.078, lanternZ);
  lanternCore.userData.navPassable = true;
  interactable.add(lanternCore);

  // Crisp "VIP 717 · RESERVED" faceplate on the gold tent card
  const reservedSurface = drawnSurface(256, 128);
  const paintReserved = () =>
    reservedSurface.paint((ctx, w, h) => {
      ctx.fillStyle = '#092D31';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#E0BA62';
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FAF0CF';
      ctx.font = `900 38px ${HEADING}`;
      ctx.fillText('VIP 717', w / 2, 46);
      ctx.fillStyle = '#F2D27C';
      ctx.font = `700 22px ${BODY}`;
      ctx.fillText('RESERVED', w / 2, 92);
    });
  paintReserved();
  const reservedFace = new THREE.Mesh(new THREE.PlaneGeometry(0.104, 0.056), reservedSurface.material);
  reservedFace.position.set(cardX + Math.sin(-0.26) * 0.023, surfaceY + 0.034, cardZ + Math.cos(-0.26) * 0.023);
  reservedFace.rotation.y = -0.26;
  reservedFace.userData.navPassable = true;
  interactable.add(reservedFace);

  // =========================================================
  // 6. VIP ENTRY VELVET-ROPE STANCHIONS & THRESHOLD MEDALLION (navPassable)
  // =========================================================
  const stanchionA: [number, number] = [4.38, 0.46];
  const stanchionB: [number, number] = [5.06, 0.46];

  piece(
    (_, join) => {
      [stanchionA, stanchionB].forEach(([sx, sz]) => {
        // Weighted stepped brushed-gold base
        join.add(place(new THREE.CylinderGeometry(0.105, 0.118, 0.026, 20), sx, Y + 0.013, sz), brass);
        join.add(place(new THREE.CylinderGeometry(0.042, 0.072, 0.022, 16), sx, Y + 0.034, sz), brass);
        // Tapered gold post & rope collar
        join.add(place(new THREE.CylinderGeometry(0.018, 0.021, 0.78, 14), sx, Y + 0.43, sz), brass);
        join.add(place(new THREE.TorusGeometry(0.026, 0.006, 8, 16).rotateX(Math.PI / 2), sx, Y + 0.78, sz), brass);
        // Polished gold ball-top finial
        join.add(place(new THREE.SphereGeometry(0.036, 16, 12), sx, Y + 0.85, sz), brass);
      });
    },
    { solid: false, mat: metal }
  );

  // Draped deep-teal velvet rope using CatmullRomCurve3 (never QuadraticBezierCurve3)
  const ropeY = Y + 0.765;
  const ropeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(stanchionA[0] + 0.02, ropeY, stanchionA[1]),
    new THREE.Vector3(stanchionA[0] + 0.18, ropeY - 0.10, stanchionA[1]),
    new THREE.Vector3((stanchionA[0] + stanchionB[0]) / 2, ropeY - 0.145, stanchionA[1]),
    new THREE.Vector3(stanchionB[0] - 0.18, ropeY - 0.10, stanchionB[1]),
    new THREE.Vector3(stanchionB[0] - 0.02, ropeY, stanchionB[1]),
  ]);
  const velvetRope = new THREE.Mesh(new THREE.TubeGeometry(ropeCurve, 22, 0.017, 10, false), ropeVelvetMat);
  velvetRope.castShadow = true;
  velvetRope.userData.navPassable = true;
  velvetRope.name = 'VIP Entry Velvet Rope';
  group.add(velvetRope);

  // Gold-trimmed "VIP" entry threshold medallion on the open west/south approach
  const medX = 2.66;
  const medZ = 0.24;
  const medallionSurface = drawnSurface(256, 256, true);
  const paintMedallion = () =>
    medallionSurface.paint((ctx, w) => {
      const r = w / 2;
      ctx.beginPath();
      ctx.arc(r, r, r - 6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(7, 36, 41, 0.92)';
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#DFB960';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r, r, r - 22, 0, Math.PI * 2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(244, 218, 144, 0.55)';
      ctx.stroke();
      // Small crown diamond
      ctx.fillStyle = '#F2D27C';
      ctx.beginPath();
      ctx.moveTo(r, 46);
      ctx.lineTo(r + 14, 62);
      ctx.lineTo(r, 78);
      ctx.lineTo(r - 14, 62);
      ctx.closePath();
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FAF0CF';
      ctx.font = `900 58px ${HEADING}`;
      ctx.fillText('VIP', r, r + 4);
      ctx.fillStyle = '#F2D27C';
      ctx.font = `700 24px ${BODY}`;
      ctx.fillText('WCLUB · 717', r, r + 54);
    });
  paintMedallion();

  const medallionRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.185, 0.008, 8, 32).rotateX(Math.PI / 2),
    mats.gold
  );
  medallionRing.position.set(medX, 3.645, medZ);
  medallionRing.userData.navPassable = true;

  const medallionDisc = new THREE.Mesh(new THREE.CircleGeometry(0.182, 32), medallionSurface.material);
  medallionDisc.rotation.x = -Math.PI / 2;
  medallionDisc.position.set(medX, 3.646, medZ);
  medallionDisc.renderOrder = 3;
  medallionDisc.userData.navPassable = true;
  group.add(medallionRing, medallionDisc);

  // =========================================================
  // 7. OVERHEAD TWIN BRUSHED-GOLD HALO PENDANTS (cutawayRoofGroup)
  //    Positions: (3.22, 5.72, -0.40) and (4.42, 5.72, -0.40), rods up to y = 6.56
  // =========================================================
  const pendantY = 5.72;
  const pendantTop = 6.56;
  const rodH = pendantTop - pendantY; // 0.84m
  const pendantZ = -0.40;

  [3.22, 4.42].forEach((px) => {
    const fixture = new THREE.Group();
    fixture.position.set(px, pendantY, pendantZ);
    fixture.userData.navPassable = true;

    // Slim chrome suspension rod extending cleanly up to y = 6.56
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, rodH, 10), mats.chrome);
    rod.position.y = rodH / 2;
    rod.userData.navPassable = true;

    // Brushed-gold ceiling canopy cup & lower spider hub
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.022, 16), mats.gold);
    canopy.position.y = rodH - 0.011;
    canopy.userData.navPassable = true;

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.024, 14), mats.gold);
    hub.position.y = 0.08;
    hub.userData.navPassable = true;

    // Three delicate suspension spokes linking the hub to the halo ring
    for (let s = 0; s < 3; s++) {
      const a = (s / 3) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.29, 6), mats.gold);
      spoke.position.set(Math.cos(a) * 0.135, 0.042, Math.sin(a) * 0.135);
      spoke.rotation.z = Math.PI / 2 - 0.28;
      spoke.rotation.y = -a;
      spoke.userData.navPassable = true;
      fixture.add(spoke);
    }

    // Brushed-gold halo ring body & warm LED underside diffuser
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.020, 12, 36), mats.gold);
    haloRing.rotation.x = Math.PI / 2;
    haloRing.userData.navPassable = true;

    const diffuser = new THREE.Mesh(new THREE.TorusGeometry(0.272, 0.013, 10, 36), vipPendantGlowMat);
    diffuser.rotation.x = Math.PI / 2;
    diffuser.position.y = -0.015;
    diffuser.userData.navPassable = true;

    fixture.add(rod, canopy, hub, haloRing, diffuser);
    overhead.add(fixture);
  });

  // Red carpet runner south from the VIP entrance across the glass deck (glass stays visible either side)
  const runner = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.7), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.98 }));
  runner.rotation.x = -Math.PI / 2;
  runner.position.set(2.72, U + 0.013, z1 + 0.85);
  runner.receiveShadow = true;
  runner.userData.navPassable = true;
  runner.name = 'VIP Red Carpet Runner';
  group.add(runner);
  piece((box) => {
    box(0.035, 0.006, 1.7, 2.72 - 0.445, U + 0.014, z1 + 0.85, brass, 0);
    box(0.035, 0.006, 1.7, 2.72 + 0.445, U + 0.014, z1 + 0.85, brass, 0);
  }, { solid: false, mat: metal, cast: false });

  // =========================================================
  // VIP FLIP COUCH: centre seat flips forward/down, opening the
  // secret passage shaft to the attic. Code-gated; VIP members
  // get the code. Red carpet / lounge look unchanged; the couch
  // returns upright after Biggs rides it through.
  // =========================================================
  const flipCouch = new THREE.Group();
  flipCouch.name = 'VIP flip couch';
  flipCouch.userData.noJoin = true; // animated flip
  flipCouch.userData.navPassable = true;
  flipCouch.position.set(3.94, Y + 0.27, -0.68); // hinge on the seat's front edge
  piece(
    (box) => {
      box(0.84, 0.14, 0.52, 0, 0.07, -0.26, cream, 0.052); // seat cushion
      box(0.84, 0.2, 0.62, 0, -0.08, -0.28, deepTeal, 0.022); // seat deck under it
      [-0.27, 0, 0.27].forEach((dx, i) => box(0.245, 0.54, 0.068, dx, 0.38, -0.525, i % 2 ? jewelTeal : deepTeal, 0.028)); // back bolsters
      box(0.27, 0.24, 0.11, -0.39, 0.25, -0.43, brass, 0.05, -0.14); // throw pillow
      box(0.86, 0.035, 0.05, 0, -0.19, -0.02, brass, 0.006); // gold hinge bar
    },
    { solid: false, mat: velvet, to: flipCouch }
  );
  // Code pad on the couch's east end (glowing keys)
  piece(
    (box) => {
      box(0.16, 0.05, 0.24, 0.52, 0.02, -0.2, brass, 0.008);
      box(0.13, 0.055, 0.2, 0.52, 0.035, -0.2, tint(0x1b1f26), 0.006);
    },
    { solid: false, mat: metal, to: flipCouch }
  );
  interactable.add(flipCouch);
  const setFlip = (t: number) => {
    flipCouch.rotation.x = -THREE.MathUtils.clamp(t, 0, 1) * Math.PI;
  };
  setFlip(0);

  // Move the whole lounge onto the rooftop deck (north end); pendants stay off (no ceiling up there)
  group.position.set(VIP_OFFSET.x, VIP_OFFSET.y, VIP_OFFSET.z);
  overhead.clear();

  // Repaint typography cleanly once site fonts finish loading
  void siteFonts().then(() => {
    paintMarquee();
    paintTotem();
    paintReserved();
    paintMedallion();
  });

  return { group, overhead, obstacles, interactable, glowMaterials, flipCouch, setFlip };
}
