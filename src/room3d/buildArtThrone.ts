/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import type { HandGrip } from './buildCharacter';
import { lightForGallery } from './galleryLight';
import { BIGGS_ART_BOOK, type ArtBookPiece } from './museumCatalog';
import { quads } from './quads';
import { softBox } from './softBox';
import { BODY, drawnSurface, HEADING, loadPicture, siteFonts, wrapText } from './wallPictures';

const FLOOR_Y = 3.6;

/**
 * Single source of truth for the 2F Museum King Jumbo Throne & Jumbo Art Album stand.
 * Tucked neatly into the front-glass corner freed by removing the chainlink statue so
 * Biggs looks out across the entire photo & video gallery without blocking any exhibits or walkways.
 */
export const KING_THRONE_LAYOUT = {
  /** Throne grounded pivot on the museum epoxy floor (freed chainlink statue corner) */
  x: -4.04,
  y: FLOOR_Y,
  z: 0.36,
  /** Facing back into the museum gallery, angled slightly toward the center exhibits */
  yaw: Math.PI - 0.24,
  /** Elevated jumbo seat cushion surface height in world space (matched to 0.88 scaled cushion top) */
  seatTop: FLOOR_Y + 0.51,
  /** Seated hip center offset slightly forward of the thick tufted backrest */
  seatOffsetZ: 0.08,
  /** Walkable approach spot cleanly in front of the throne dais */
  from: { x: -4.24, z: -0.68 },
  /** Ornate royal lectern holding the closed Jumbo Art Album right beside the throne */
  lecternX: -2.98,
  lecternZ: 0.42,
  lecternYaw: Math.PI + 0.28,
} as const;

export const KING_THRONE_SEAT_POS = {
  x: KING_THRONE_LAYOUT.x + Math.sin(KING_THRONE_LAYOUT.yaw) * KING_THRONE_LAYOUT.seatOffsetZ,
  z: KING_THRONE_LAYOUT.z + Math.cos(KING_THRONE_LAYOUT.yaw) * KING_THRONE_LAYOUT.seatOffsetZ,
} as const;

export interface ArtThroneMaterials {
  black: THREE.Material;
  gold: THREE.Material;
  walnut: THREE.Material;
}

export interface ArtThroneHandle {
  /** The sculpted King Jumbo Throne (tappable to sit royally) */
  throne: THREE.Group;
  /** The royal lectern displaying the closed Jumbo Art Album (tappable to sit & open the book) */
  artBookStand: THREE.Group;
  /** Obstacles for upstairs navigation */
  obstacles: THREE.Object3D[];
  /** The oversized open Jumbo Art Album Biggs holds in both hands */
  heldBook: THREE.Group;
  /** Two-handed seated + standing reading grip for Biggs's arms & gaze */
  heldBookGrip: HandGrip;
  /** Picks the Jumbo Art Album up off the lectern (true) or sets it back down (false) */
  setHeld: (held: boolean, page?: number) => void;
  /** Flips the 3D jumbo book to any plate index (0 .. BIGGS_ART_BOOK.length - 1) */
  turnTo: (page: number) => void;
  /** Advances smooth 3D page-turn animation */
  update: (dt: number) => void;
  /** Camera anchors square-on to the left page, right page, or full double-page spread */
  spots: { left: THREE.Object3D; right: THREE.Object3D; both: THREE.Object3D };
  /** Single-page physical size in metres (oversized jumbo collector's folio) */
  pageSize: { w: number; h: number };
  /** Total artworks/plates in the album */
  totalPages: number;
  /** Disposes owned textures, geometries, and materials */
  dispose: () => void;
}

// Jumbo folio book proportions — scaled up to match the King Jumbo Throne!
const PAGE_PX = { w: 768, h: 984 };
const PAGE_W = 0.285;
const PAGE_H = 0.365;
const BOARD_W = 0.308;
const BOARD_H = 0.39;
const HALF_ANGLE = 0.27;
const MAX_CACHED_IMAGES = 10;

/** Draws an artwork cleanly fitted inside a museum mat frame without cropping important art */
function drawContain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const nw = img.naturalWidth || img.width || 1;
  const nh = img.naturalHeight || img.height || 1;
  const scale = Math.min(w / nw, h / nh);
  const dw = nw * scale;
  const dh = nh * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

/** Builds a sculpted arched royal wingback outline for the King Jumbo Throne */
function createThroneBackShape(halfW: number, bottomY: number, shoulderY: number, crownY: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-halfW * 0.84, bottomY);
  s.lineTo(-halfW * 0.96, bottomY + 0.35);
  s.quadraticCurveTo(-halfW * 1.04, shoulderY - 0.22, -halfW * 0.86, shoulderY);
  s.quadraticCurveTo(-halfW * 0.56, crownY - 0.12, -halfW * 0.22, crownY - 0.04);
  s.quadraticCurveTo(0, crownY + 0.1, halfW * 0.22, crownY - 0.04);
  s.quadraticCurveTo(halfW * 0.56, crownY - 0.12, halfW * 0.86, shoulderY);
  s.quadraticCurveTo(halfW * 1.04, shoulderY - 0.22, halfW * 0.96, bottomY + 0.35);
  s.lineTo(halfW * 0.84, bottomY);
  s.closePath();
  return s;
}

/** Builds a curved royal armrest profile */
function createArmScrollGeo(length: number): THREE.BufferGeometry {
  const geo = softBox(0.18, 0.13, length, 0.045, 2);
  return geo;
}

/**
 * Builds the 2F Museum's centerpiece King Jumbo Throne, its companion royal reading lectern,
 * and the matching jumbo-proportioned interactive Biggs Art Album held in his hands.
 */
export function buildArtThrone(mats: ArtThroneMaterials): ArtThroneHandle {
  const ownedMats: THREE.Material[] = [];
  const ownedGeos: THREE.BufferGeometry[] = [];
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };

  // Rich luminous PBR palette: vibrant emerald-teal velvet, warm carved walnut, and gleaming 24K gold.
  // Moderate metalness + subtle warm emissive fill ensure the throne never crushes to black in the dim museum!
  const royalVelvet = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16857d,
      roughness: 0.72,
      metalness: 0.05,
      emissive: 0x0b433f,
      emissiveIntensity: 0.46,
    })
  );
  const royalVelvetDeep = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f625c,
      roughness: 0.78,
      metalness: 0.05,
      emissive: 0x08312e,
      emissiveIntensity: 0.4,
    })
  );
  const crownGold = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf6cf68,
      roughness: 0.28,
      metalness: 0.56,
      emissive: 0x6b4c14,
      emissiveIntensity: 0.4,
    })
  );
  const antiqueGold = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe0b54c,
      roughness: 0.34,
      metalness: 0.5,
      emissive: 0x52390e,
      emissiveIntensity: 0.34,
    })
  );
  const ebonyWalnut = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x724324,
      roughness: 0.48,
      metalness: 0.06,
      emissive: 0x2c170a,
      emissiveIntensity: 0.34,
    })
  );
  const rubyGem = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd92648,
      roughness: 0.16,
      metalness: 0.12,
      emissive: 0x6b0b1f,
      emissiveIntensity: 0.55,
    })
  );
  const emeraldGem = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x18c79b,
      roughness: 0.16,
      metalness: 0.12,
      emissive: 0x0a5945,
      emissiveIntensity: 0.55,
    })
  );
  const bookLeather = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x14383c,
      roughness: 0.52,
      metalness: 0.08,
      emissive: 0x0a1f22,
      emissiveIntensity: 0.38,
    })
  );
  const gildedEdge = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4da8e,
      roughness: 0.34,
      metalness: 0.45,
      emissive: 0x594416,
      emissiveIntensity: 0.34,
    })
  );
  const paperEdge = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf5ebd6,
      roughness: 0.82,
      metalness: 0.02,
      emissive: 0x2e281d,
      emissiveIntensity: 0.2,
    })
  );

  // Keep strong warm museum hero lighting (0.74 instead of dark wall 0.135) so every carved detail gleams
  [royalVelvet, royalVelvetDeep, crownGold, antiqueGold, ebonyWalnut, bookLeather, gildedEdge, paperEdge].forEach(
    (m) => lightForGallery(m, 0.74)
  );

  const addMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    parent: THREE.Object3D,
    castShadow = true
  ) => {
    const mesh = new THREE.Mesh(trackGeo(geo), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // =========================================================================
  // 1. KING JUMBO THRONE (grounded pivot at y = 0, ~1.28m W x 1.08m D x 2.30m H)
  // =========================================================================
  const throne = new THREE.Group();
  throne.name = 'KingJumboThrone';
  throne.position.set(KING_THRONE_LAYOUT.x, KING_THRONE_LAYOUT.y, KING_THRONE_LAYOUT.z);
  throne.rotation.y = KING_THRONE_LAYOUT.yaw;
  // Crisp corner-friendly royal scale: still grand & jumbo relative to Biggs without blocking exhibits
  throne.scale.set(0.88, 0.88, 0.88);

  // Grounding contact shadow disc beneath the dais
  const shadowTex = drawnSurface(128, 128, true);
  shadowTex.paint((ctx) => {
    const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
    g.addColorStop(0, 'rgba(4, 10, 12, 0.56)');
    g.addColorStop(0.7, 'rgba(4, 10, 12, 0.24)');
    g.addColorStop(1, 'rgba(4, 10, 12, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  shadowTex.material.depthWrite = false;
  const shadowDisc = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.75, 1.55)), shadowTex.material);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.set(0, 0.004, 0.04);
  shadowDisc.renderOrder = 3;
  throne.add(shadowDisc);

  // Stepped Royal Dais / Plinth + integrated royal footrest (so seated feet rest naturally)
  addMesh(softBox(1.36, 0.068, 1.18, 0.016, 2), ebonyWalnut, 0, 0.034, 0.04, throne);
  addMesh(softBox(1.4, 0.02, 1.22, 0.008, 1), crownGold, 0, 0.014, 0.04, throne, false);
  addMesh(softBox(1.24, 0.026, 1.06, 0.01, 1), antiqueGold, 0, 0.075, 0.02, throne, false);
  // Royal velvet footrest step at the front of the dais
  addMesh(softBox(0.76, 0.085, 0.24, 0.022, 2), ebonyWalnut, 0, 0.115, 0.49, throne);
  addMesh(softBox(0.7, 0.048, 0.2, 0.018, 2), royalVelvetDeep, 0, 0.165, 0.49, throne);
  addMesh(softBox(0.78, 0.018, 0.022, 0.006, 1), crownGold, 0, 0.155, 0.605, throne, false);

  // Four carved royal turned legs with gold ball-and-claw bases & ferrules
  const legPositions: [number, number][] = [
    [-0.48, 0.34],
    [0.48, 0.34],
    [-0.48, -0.34],
    [0.48, -0.34],
  ];
  legPositions.forEach(([lx, lz]) => {
    addMesh(new THREE.SphereGeometry(0.056, 14, 10), crownGold, lx, 0.125, lz, throne);
    addMesh(new THREE.CylinderGeometry(0.042, 0.054, 0.24, 14), ebonyWalnut, lx, 0.255, lz, throne);
    addMesh(new THREE.TorusGeometry(0.048, 0.014, 8, 18), crownGold, lx, 0.35, lz, throne).rotation.x = Math.PI / 2;
    addMesh(new THREE.CylinderGeometry(0.052, 0.046, 0.08, 14), antiqueGold, lx, 0.38, lz, throne);
  });

  // Heavy under-seat walnut frame & gilded royal apron
  addMesh(softBox(1.12, 0.14, 0.86, 0.024, 2), ebonyWalnut, 0, 0.42, 0.0, throne);
  addMesh(softBox(1.15, 0.028, 0.89, 0.01, 1), crownGold, 0, 0.365, 0.0, throne, false);
  addMesh(softBox(1.14, 0.024, 0.88, 0.01, 1), crownGold, 0, 0.482, 0.0, throne, false);
  // Front apron gold center crest gem
  addMesh(new THREE.OctahedronGeometry(0.048, 0), crownGold, 0, 0.42, 0.445, throne, false);
  addMesh(new THREE.OctahedronGeometry(0.028, 0), emeraldGem, 0, 0.42, 0.468, throne, false);

  // Jumbo Plush Tufted Seat Cushion (seat surface top = y = 0.56m local)
  addMesh(softBox(0.9, 0.16, 0.76, 0.055, 3), royalVelvet, 0, 0.515, 0.03, throne);
  // Gold cord welting around the jumbo cushion edge
  addMesh(softBox(0.91, 0.018, 0.77, 0.008, 1), crownGold, 0, 0.455, 0.03, throne, false);

  // Towering Sculpted Wingback Backrest (soaring from y = 0.46m up to y = 2.04m!)
  const outerBackShape = createThroneBackShape(0.62, 0.44, 1.48, 1.94);
  const outerBackGeo = trackGeo(
    new THREE.ExtrudeGeometry(outerBackShape, {
      depth: 0.13,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.032,
      bevelSegments: 3,
    })
  );
  const outerBack = new THREE.Mesh(outerBackGeo, ebonyWalnut);
  outerBack.position.set(0, 0, -0.45);
  outerBack.castShadow = true;
  outerBack.receiveShadow = true;
  throne.add(outerBack);

  // Gold filigree inner trim frame around the sculpted backrest arch
  const goldTrimShape = createThroneBackShape(0.565, 0.49, 1.46, 1.88);
  const goldTrimGeo = trackGeo(
    new THREE.ExtrudeGeometry(goldTrimShape, {
      depth: 0.045,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.018,
      bevelSegments: 2,
    })
  );
  const goldTrim = new THREE.Mesh(goldTrimGeo, crownGold);
  goldTrim.position.set(0, 0, -0.34);
  goldTrim.castShadow = true;
  throne.add(goldTrim);

  // Deep plush emerald velvet tufted inner upholstery
  const velvetBackShape = createThroneBackShape(0.495, 0.52, 1.42, 1.81);
  const velvetBackGeo = trackGeo(
    new THREE.ExtrudeGeometry(velvetBackShape, {
      depth: 0.075,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 3,
    })
  );
  const velvetBack = new THREE.Mesh(velvetBackGeo, royalVelvet);
  velvetBack.position.set(0, 0, -0.325);
  velvetBack.castShadow = true;
  velvetBack.receiveShadow = true;
  throne.add(velvetBack);

  // Diamond button-tufting gold studs across the tall backrest
  const tuftGeo = trackGeo(new THREE.SphereGeometry(0.016, 10, 8));
  const tuftRows: [number, number[]][] = [
    [0.74, [-0.28, 0, 0.28]],
    [0.95, [-0.36, -0.14, 0.14, 0.36]],
    [1.16, [-0.28, 0, 0.28]],
    [1.37, [-0.34, -0.13, 0.13, 0.34]],
    [1.56, [-0.22, 0, 0.22]],
  ];
  tuftRows.forEach(([ty, xs]) => {
    xs.forEach((tx) => {
      const btn = new THREE.Mesh(tuftGeo, crownGold);
      btn.position.set(tx, ty, -0.222);
      btn.scale.set(1, 1, 0.65);
      throne.add(btn);
    });
  });

  // Sculpted Royal Wing Bolsters flanking the upper backrest (signature King Throne silhouette)
  [-1, 1].forEach((side) => {
    const wing = addMesh(softBox(0.14, 0.86, 0.28, 0.045, 2), royalVelvetDeep, side * 0.54, 1.12, -0.26, throne);
    wing.rotation.y = side * -0.28;
    const wingTrim = addMesh(softBox(0.045, 0.9, 0.06, 0.016, 2), crownGold, side * 0.59, 1.12, -0.14, throne);
    wingTrim.rotation.y = side * -0.28;
    // Tall side pillar finials beside the shoulders
    addMesh(new THREE.CylinderGeometry(0.036, 0.044, 0.68, 12), ebonyWalnut, side * 0.56, 1.24, -0.37, throne);
    addMesh(new THREE.SphereGeometry(0.052, 12, 10), crownGold, side * 0.56, 1.62, -0.37, throne);
  });

  // Sculpted Jumbo Armrests (wide royal armrests with velvet elbow pads & gold scroll front medallions)
  [-1, 1].forEach((side) => {
    const ax = side * 0.54;
    // Solid carved side cheek panel under armrest
    addMesh(softBox(0.12, 0.34, 0.72, 0.02, 2), ebonyWalnut, ax, 0.62, -0.02, throne);
    addMesh(softBox(0.135, 0.22, 0.54, 0.016, 1), royalVelvetDeep, ax, 0.62, -0.02, throne);
    // Front turned gold-accented arm column
    addMesh(new THREE.CylinderGeometry(0.045, 0.055, 0.36, 14), antiqueGold, ax, 0.64, 0.33, throne);
    // Wide sweeping armrest top + plush velvet elbow bolster
    addMesh(createArmScrollGeo(0.84), ebonyWalnut, ax, 0.82, 0.02, throne);
    addMesh(softBox(0.13, 0.065, 0.64, 0.028, 2), royalVelvet, ax, 0.885, -0.02, throne);
    // Sculpted gold scroll finial at the front tip of each armrest
    const scroll = addMesh(new THREE.CylinderGeometry(0.072, 0.072, 0.19, 18), crownGold, ax, 0.835, 0.42, throne);
    scroll.rotation.z = Math.PI / 2;
    const boss = addMesh(new THREE.SphereGeometry(0.042, 12, 10), emeraldGem, ax, 0.835, 0.49, throne, false);
    boss.scale.set(1, 1, 0.55);
  });

  // 3D Sculpted KING CROWN + Embossed W-Club Medallion crowning the throne (y = 1.94 .. 2.30m)
  const crestGroup = new THREE.Group();
  crestGroup.position.set(0, 1.95, -0.34);
  throne.add(crestGroup);

  // Embossed gold W-Club circular medallion directly under the crown
  const medallion = addMesh(new THREE.CylinderGeometry(0.14, 0.14, 0.042, 24), crownGold, 0, -0.14, 0.1, crestGroup);
  medallion.rotation.x = Math.PI / 2;
  const medallionFace = drawnSurface(256, 256);
  const paintMedallion = () =>
    medallionFace.paint((ctx) => {
      const g = ctx.createRadialGradient(128, 112, 18, 128, 128, 124);
      g.addColorStop(0, '#fff0be');
      g.addColorStop(0.55, '#d9ab4e');
      g.addColorStop(1, '#8c6119');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#092422';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(128, 128, 106, 0, Math.PI * 2);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#092422';
      ctx.font = `900 108px ${HEADING}`;
      ctx.fillText('W', 128, 122);
      ctx.font = `800 22px ${BODY}`;
      ctx.fillText('KING BIGGS', 128, 198);
    });
  const medQuad = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.125, 24)), medallionFace.material);
  medQuad.position.set(0, -0.14, 0.125);
  crestGroup.add(medQuad);

  // Sculpted 3D Royal Crown sitting majestically on the throne peak
  const crown = new THREE.Group();
  crown.position.set(0, 0.06, 0.04);
  crestGroup.add(crown);
  // Crown base band + velvet cap
  addMesh(new THREE.CylinderGeometry(0.21, 0.18, 0.09, 24), crownGold, 0, 0.045, 0, crown);
  addMesh(new THREE.TorusGeometry(0.2, 0.022, 10, 24), antiqueGold, 0, 0.015, 0, crown).rotation.x = Math.PI / 2;
  addMesh(new THREE.SphereGeometry(0.165, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), royalVelvet, 0, 0.075, 0, crown);
  // 5 rising royal crown points + polished gold tip orbs + front jewels
  const pointAngles = [-0.88, -0.44, 0, 0.44, 0.88];
  pointAngles.forEach((ang, idx) => {
    const isCenter = idx === 2;
    const h = isCenter ? 0.24 : idx === 1 || idx === 3 ? 0.19 : 0.15;
    const px = Math.sin(ang) * 0.185;
    const pz = Math.cos(ang) * 0.165 - 0.02;
    const spike = addMesh(new THREE.ConeGeometry(isCenter ? 0.052 : 0.042, h, 8), crownGold, px, 0.08 + h / 2, pz, crown);
    spike.rotation.z = -ang * 0.22;
    addMesh(
      new THREE.SphereGeometry(isCenter ? 0.032 : 0.024, 10, 8),
      crownGold,
      px + Math.sin(ang) * 0.015,
      0.09 + h,
      pz,
      crown
    );
    addMesh(
      new THREE.OctahedronGeometry(isCenter ? 0.026 : 0.018, 0),
      isCenter ? emeraldGem : rubyGem,
      px * 1.06,
      0.05,
      pz + 0.022,
      crown,
      false
    );
  });
  // Top crown cross/orb finial
  addMesh(new THREE.SphereGeometry(0.038, 12, 10), crownGold, 0, 0.255, 0, crown);

  // =========================================================================
  // 2. ROYAL LECTERN + RESTING CLOSED JUMBO ART ALBUM (matching jumbo size!)
  // =========================================================================
  const artBookStand = new THREE.Group();
  artBookStand.name = 'JumboArtAlbumStand';
  artBookStand.position.set(KING_THRONE_LAYOUT.lecternX, FLOOR_Y, KING_THRONE_LAYOUT.lecternZ);
  artBookStand.rotation.y = KING_THRONE_LAYOUT.lecternYaw;

  // Heavy royal pedestal base & fluted column matching the throne
  addMesh(softBox(0.56, 0.06, 0.48, 0.014, 2), ebonyWalnut, 0, 0.03, 0, artBookStand);
  addMesh(softBox(0.46, 0.03, 0.38, 0.01, 1), crownGold, 0, 0.072, 0, artBookStand, false);
  addMesh(new THREE.CylinderGeometry(0.085, 0.105, 0.84, 16), ebonyWalnut, 0, 0.505, 0, artBookStand);
  addMesh(new THREE.TorusGeometry(0.095, 0.016, 8, 18), crownGold, 0, 0.5, 0, artBookStand, false).rotation.x = Math.PI / 2;
  addMesh(softBox(0.3, 0.036, 0.26, 0.01, 1), crownGold, 0, 0.94, 0, artBookStand, false);

  // Angled royal velvet-lined jumbo book cradle
  const lectern = new THREE.Group();
  lectern.position.set(0, 1.0, 0);
  lectern.rotation.x = 0.38;
  artBookStand.add(lectern);
  addMesh(softBox(0.62, 0.038, 0.52, 0.014, 2), ebonyWalnut, 0, 0, 0, lectern);
  addMesh(softBox(0.56, 0.016, 0.46, 0.006, 1), royalVelvet, 0, 0.022, 0, lectern, false);
  addMesh(softBox(0.62, 0.036, 0.028, 0.008, 1), crownGold, 0, 0.034, 0.246, lectern, false);

  // Resting Closed Jumbo Art Album (hides when Biggs picks it up into his hands!)
  const restingBook = new THREE.Group();
  restingBook.position.set(0, 0.062, -0.008);
  lectern.add(restingBook);

  // Exact jumbo folio dimensions: 0.40m wide x 0.064m thick x 0.48m tall
  addMesh(softBox(0.4, 0.064, 0.47, 0.01, 2), bookLeather, 0, 0, 0, restingBook);
  addMesh(softBox(0.376, 0.048, 0.448, 0.006, 1), gildedEdge, 0.01, 0, 0, restingBook, false);
  // Thick royal spine with 4 raised gold spine ribs
  addMesh(softBox(0.038, 0.068, 0.476, 0.01, 2), crownGold, -0.188, 0, 0, restingBook);
  [-0.15, -0.05, 0.05, 0.15].forEach((rz) => {
    addMesh(softBox(0.046, 0.072, 0.016, 0.004, 1), antiqueGold, -0.188, 0, rz, restingBook, false);
  });
  // Gold corner clasps on the resting jumbo cover
  [
    [0.182, 0.218],
    [0.182, -0.218],
  ].forEach(([cx, cz]) => {
    addMesh(softBox(0.042, 0.068, 0.042, 0.005, 1), crownGold, cx, 0, cz, restingBook, false);
  });

  // High-res gold-foiled Jumbo Art Album cover texture (shared by resting cover & held back/front cover)
  const coverSurface = drawnSurface(512, 640);
  const paintBookCover = () =>
    coverSurface.paint((ctx) => {
      const grad = ctx.createLinearGradient(0, 0, 512, 640);
      grad.addColorStop(0, '#071b1d');
      grad.addColorStop(0.5, '#0b2f30');
      grad.addColorStop(1, '#051214');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 640);

      // Ornate royal gold double-frame & corner ornaments
      ctx.strokeStyle = '#e5be62';
      ctx.lineWidth = 10;
      ctx.strokeRect(24, 24, 464, 592);
      ctx.lineWidth = 2.5;
      ctx.strokeRect(42, 42, 428, 556);

      // Crown glyph at top
      ctx.fillStyle = '#f3d27d';
      ctx.beginPath();
      ctx.moveTo(206, 118);
      ctx.lineTo(218, 82);
      ctx.lineTo(238, 102);
      ctx.lineTo(256, 72);
      ctx.lineTo(274, 102);
      ctx.lineTo(294, 82);
      ctx.lineTo(306, 118);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(204, 122, 104, 9);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#e5be62';
      ctx.font = `700 22px ${BODY}`;
      ctx.fillText('THE W CLUB · KING EDITION', 256, 162);

      ctx.fillStyle = '#fff0c4';
      ctx.font = `900 84px ${HEADING}`;
      ctx.fillText('BIGGS', 256, 258);

      ctx.fillStyle = '#ffffff';
      ctx.font = `800 46px ${HEADING}`;
      ctx.fillText('JUMBO ART', 256, 344);
      ctx.fillText('ALBUM', 256, 398);

      ctx.fillStyle = '#e5be62';
      ctx.fillRect(148, 446, 216, 3);

      ctx.fillStyle = '#b4deda';
      ctx.font = `600 23px ${BODY}`;
      ctx.fillText(`${BIGGS_ART_BOOK.length} COLLECTOR PLATES`, 256, 496);

      ctx.fillStyle = '#f3d27d';
      ctx.font = `700 20px ${BODY}`;
      ctx.fillText('SIT ON THRONE & FLIP THROUGH', 256, 548);
    });

  const restingCoverMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.355, 0.435)), coverSurface.material);
  restingCoverMesh.position.set(0.01, 0.034, 0);
  restingCoverMesh.rotation.x = -Math.PI / 2;
  restingBook.add(restingCoverMesh);

  // =========================================================================
  // 3. OPEN HELD JUMBO ART ALBUM (in Biggs's hands, live art pages + 3D flip)
  // =========================================================================
  const heldBook = new THREE.Group();
  heldBook.name = 'HeldJumboArtAlbum';

  // [0 = left page, 1 = right page] as Biggs & the reader see them
  const sheets = [drawnSurface(PAGE_PX.w, PAGE_PX.h), drawnSurface(PAGE_PX.w, PAGE_PX.h)];
  const spots = {
    left: new THREE.Object3D(),
    right: new THREE.Object3D(),
    both: new THREE.Object3D(),
  };

  // Bounded LRU cache of loaded artwork images so mobile RAM stays lean
  const imgCache = new Map<string, HTMLImageElement>();
  const loadingUrls = new Set<string>();
  let disposed = false;
  let currentPage = 0;
  let shownSpread = -1;

  const paintPlateOnSide = (side: 0 | 1, plateIdx: number) => {
    const piece: ArtBookPiece | undefined = BIGGS_ART_BOOK[plateIdx];
    const cachedImg = piece ? imgCache.get(piece.url) ?? null : null;

    sheets[side].paint((ctx, w, h) => {
      // Archival ivory gallery paper
      ctx.fillStyle = '#f7efe0';
      ctx.fillRect(0, 0, w, h);

      // Realistic crease shadow into the center spine gutter
      const fold = ctx.createLinearGradient(side ? 0 : w, 0, side ? 96 : w - 96, 0);
      fold.addColorStop(0, 'rgba(56, 38, 16, 0.34)');
      fold.addColorStop(0.45, 'rgba(56, 38, 16, 0.1)');
      fold.addColorStop(1, 'rgba(56, 38, 16, 0)');
      ctx.fillStyle = fold;
      ctx.fillRect(0, 0, w, h);

      // Gold archival gallery plate frame border
      ctx.strokeStyle = 'rgba(185, 138, 58, 0.55)';
      ctx.lineWidth = 3;
      ctx.strokeRect(30, 30, w - 60, h - 60);

      if (!piece) {
        // Colophon closing page when the final plate sits on the left
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#b98a3a';
        ctx.font = `800 54px ${HEADING}`;
        ctx.fillText('THE W CLUB', w / 2, h * 0.44);
        ctx.fillStyle = '#0c3a3d';
        ctx.font = `900 70px ${HEADING}`;
        ctx.fillText('BIGGS', w / 2, h * 0.52);
        ctx.fillStyle = '#6c5a3e';
        ctx.font = `600 26px ${BODY}`;
        ctx.fillText(`JUMBO ART ALBUM · ${BIGGS_ART_BOOK.length} PLATES`, w / 2, h * 0.61);
        return;
      }

      // Top header: Chapter eyebrow + Plate counter
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0d524e';
      ctx.font = `800 21px ${BODY}`;
      ctx.fillText(piece.chapter.toUpperCase(), 54, 72);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#997128';
      ctx.font = `800 21px ${BODY}`;
      ctx.fillText(
        `PLATE ${String(plateIdx + 1).padStart(2, '0')} / ${BIGGS_ART_BOOK.length}`,
        w - 54,
        72
      );

      // Artwork gallery mat stage
      const artX = 52;
      const artY = 96;
      const artW = w - 104;
      const artH = 682;

      ctx.save();
      ctx.fillStyle = '#111618';
      ctx.fillRect(artX, artY, artW, artH);
      ctx.strokeStyle = '#c89b3c';
      ctx.lineWidth = 4;
      ctx.strokeRect(artX, artY, artW, artH);

      if (cachedImg) {
        drawContain(ctx, cachedImg, artX + 10, artY + 10, artW - 20, artH - 20);
      } else {
        ctx.fillStyle = '#162426';
        ctx.fillRect(artX + 10, artY + 10, artW - 20, artH - 20);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#d8b15a';
        ctx.font = `700 28px ${HEADING}`;
        ctx.fillText('LOADING PLATE...', w / 2, artY + artH / 2);
      }

      if (piece.videoUrl) {
        // Callout ribbon for the 360° video reveal plate
        ctx.fillStyle = 'rgba(7, 27, 29, 0.88)';
        ctx.fillRect(artX + 22, artY + artH - 64, artW - 44, 44);
        ctx.strokeStyle = '#e5be62';
        ctx.lineWidth = 2;
        ctx.strokeRect(artX + 22, artY + artH - 64, artW - 44, 44);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#f8df96';
        ctx.font = `800 20px ${BODY}`;
        ctx.fillText('360° VIDEO PLATE · TAP FULL VIEW TO PLAY', w / 2, artY + artH - 42);
      }
      ctx.restore();

      // Title + Caption beneath the artwork
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#14191b';
      ctx.font = `800 34px ${HEADING}`;
      const titleLines = wrapText(ctx, piece.title, w - 108, 2);
      titleLines.forEach((line, idx) => {
        ctx.fillText(line, 54, 826 + idx * 38);
      });

      ctx.fillStyle = '#5a4d38';
      ctx.font = `500 23px ${BODY}`;
      const noteY = 826 + titleLines.length * 38 + 4;
      const noteLines = wrapText(ctx, piece.note, w - 108, 2);
      noteLines.forEach((line, idx) => {
        ctx.fillText(line, 54, noteY + idx * 29);
      });

      // Bottom centered page folio number
      ctx.textAlign = 'center';
      ctx.fillStyle = '#8b7753';
      ctx.font = `700 22px ${BODY}`;
      ctx.fillText(String(plateIdx + 1), w / 2, h - 42);
    });

    // Kick off async artwork image fetch & repaint once decoded
    if (piece && !cachedImg && !loadingUrls.has(piece.url)) {
      loadingUrls.add(piece.url);
      void loadPicture(piece.url).then((img) => {
        loadingUrls.delete(piece.url);
        if (disposed || !img) return;
        imgCache.set(piece.url, img);
        if (imgCache.size > MAX_CACHED_IMAGES) {
          const oldest = imgCache.keys().next().value;
          if (oldest && oldest !== piece.url) imgCache.delete(oldest);
        }
        // Repaint if this plate is still visible on left or right
        const leftIdx = currentPage - (currentPage % 2);
        if (plateIdx === leftIdx) paintPlateOnSide(0, plateIdx);
        else if (plateIdx === leftIdx + 1) paintPlateOnSide(1, plateIdx);
      });
    }
  };

  /** Preloads adjacent spread artwork so flipping pages feels instant */
  const prefetchSpread = (baseIdx: number) => {
    [baseIdx + 2, baseIdx + 3, baseIdx - 2, baseIdx - 1].forEach((idx) => {
      const piece = BIGGS_ART_BOOK[idx];
      if (!piece || imgCache.has(piece.url) || loadingUrls.has(piece.url)) return;
      loadingUrls.add(piece.url);
      void loadPicture(piece.url).then((img) => {
        loadingUrls.delete(piece.url);
        if (disposed || !img) return;
        imgCache.set(piece.url, img);
        if (imgCache.size > MAX_CACHED_IMAGES) {
          const oldest = imgCache.keys().next().value;
          if (oldest && oldest !== piece.url) imgCache.delete(oldest);
        }
      });
    });
  };

  const openSpreadAt = (pageIdx: number) => {
    const leftIdx = pageIdx - (pageIdx % 2);
    shownSpread = leftIdx;
    paintPlateOnSide(0, leftIdx);
    paintPlateOnSide(1, leftIdx + 1);
    prefetchSpread(leftIdx);
  };

  // Sculpted center royal spine joining the left and right jumbo boards
  addMesh(softBox(0.044, BOARD_H + 0.008, 0.026, 0.008, 2), crownGold, 0, 0, 0.008, heldBook);

  // Two open halves: pages face Biggs (-Z local), gilded royal cover faces outward (+Z local)
  [-1, 1].forEach((side) => {
    const half = new THREE.Group();
    half.rotation.y = side * HALF_ANGLE;

    // Rigid hardcover board
    const board = addMesh(
      softBox(BOARD_W, BOARD_H, 0.012, 0.004, 1),
      bookLeather,
      side * (BOARD_W / 2),
      0,
      0,
      half
    );
    board.castShadow = true;

    // Gold corner guards on the outer corners of each open cover
    [-1, 1].forEach((vy) => {
      addMesh(
        softBox(0.036, 0.036, 0.016, 0.003, 1),
        crownGold,
        side * (BOARD_W - 0.014),
        vy * (BOARD_H / 2 - 0.014),
        0,
        half,
        false
      );
    });

    // Thick gilded page stack block (gives that unmistakable heavy jumbo book thickness!)
    addMesh(
      softBox(PAGE_W + 0.012, PAGE_H + 0.01, 0.026, 0.005, 1),
      gildedEdge,
      side * (BOARD_W * 0.49),
      0,
      -0.018,
      half
    );

    // Live printed art page facing Biggs (-Z)
    const sheetIndex: 0 | 1 = side > 0 ? 0 : 1;
    half.add(
      quads(sheets[sheetIndex].material, [
        {
          width: PAGE_W,
          height: PAGE_H,
          at: new THREE.Matrix4()
            .makeRotationY(Math.PI)
            .setPosition(side * (BOARD_W * 0.49), 0, -0.0322),
        },
      ])
    );

    // Outer cover foil visible from Facing / 3rd-person / House views!
    if (side > 0) {
      const outerCover = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(BOARD_W * 0.92, BOARD_H * 0.92)),
        coverSurface.material
      );
      outerCover.position.set(BOARD_W * 0.5, 0, 0.0072);
      half.add(outerCover);
    } else {
      // Ornate gold border on back cover too
      const backFrame = addMesh(
        softBox(BOARD_W * 0.86, BOARD_H * 0.86, 0.004, 0.002, 1),
        antiqueGold,
        -BOARD_W * 0.5,
        0,
        0.006,
        half,
        false
      );
      addMesh(
        softBox(BOARD_W * 0.8, BOARD_H * 0.8, 0.005, 0.002, 1),
        bookLeather,
        -BOARD_W * 0.5,
        0,
        0.0065,
        half,
        false
      );
      backFrame.castShadow = false;
    }

    // Camera anchor squarely facing this page
    const spot = side > 0 ? spots.left : spots.right;
    spot.position.set(side * (BOARD_W * 0.49), 0, -0.0322);
    spot.rotation.y = Math.PI;
    half.add(spot);

    heldBook.add(half);
  });

  spots.both.position.set(0, 0, -0.075);
  spots.both.rotation.y = Math.PI;
  heldBook.add(spots.both);

  // Animated 3D turning leaf that arcs gracefully across the open jumbo book
  const turning = new THREE.Group();
  const turningLeafMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf7efe0,
      roughness: 0.88,
      side: THREE.DoubleSide,
    })
  );
  const looseLeaf = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(PAGE_W, PAGE_H)), turningLeafMat);
  looseLeaf.position.set(BOARD_W * 0.49, 0, 0);
  turning.add(looseLeaf);
  turning.position.set(0, 0, -0.036);
  turning.visible = false;
  heldBook.add(turning);

  let flip: { t: number; to: number; ahead: boolean } | null = null;

  // Wide two-handed grip cradling the heavy jumbo album while seated (and standing) + looking down at it
  const heldBookGrip: HandGrip = {
    left: new THREE.Vector3(-0.29, -0.16, -0.01),
    right: new THREE.Vector3(0.29, -0.16, -0.01),
    seated: true,
    reads: true,
  };

  // Paint initial medallion & book cover + repaint once custom web fonts finish loading
  const paintStaticFaces = () => {
    paintMedallion();
    paintBookCover();
    if (shownSpread >= 0) openSpreadAt(currentPage);
  };
  paintStaticFaces();
  void siteFonts().then(paintStaticFaces, () => undefined);

  return {
    throne,
    artBookStand,
    obstacles: [throne, artBookStand],
    heldBook,
    heldBookGrip,
    spots,
    pageSize: { w: PAGE_W, h: PAGE_H },
    totalPages: BIGGS_ART_BOOK.length,
    setHeld: (held, page) => {
      restingBook.visible = !held;
      flip = null;
      turning.visible = false;
      if (!held) return;
      if (typeof page === 'number') {
        currentPage = THREE.MathUtils.clamp(page, 0, BIGGS_ART_BOOK.length - 1);
      }
      openSpreadAt(currentPage);
    },
    turnTo: (n) => {
      const to = THREE.MathUtils.clamp(n, 0, BIGGS_ART_BOOK.length - 1);
      const from = currentPage;
      currentPage = to;
      if (Math.floor(to / 2) === Math.floor(from / 2)) {
        if (shownSpread !== to - (to % 2)) openSpreadAt(to);
        return;
      }
      if (flip) openSpreadAt(flip.to);
      flip = { t: 0, to, ahead: to > from };
      // Pre-paint the revealed page underneath as the leaf lifts
      if (flip.ahead) paintPlateOnSide(1, to - (to % 2) + 1);
      else paintPlateOnSide(0, to - (to % 2));
      turning.visible = true;
    },
    update: (dt) => {
      if (!flip) return;
      flip.t = Math.min(1, flip.t + dt * 2.45);
      const eased = flip.t * flip.t * (3 - 2 * flip.t);
      const over = flip.ahead ? eased : 1 - eased;
      turning.rotation.y = THREE.MathUtils.lerp(Math.PI - HALF_ANGLE, HALF_ANGLE, over);
      if (flip.t < 1) return;
      openSpreadAt(flip.to);
      turning.visible = false;
      flip = null;
    },
    dispose: () => {
      disposed = true;
      imgCache.clear();
      loadingUrls.clear();
      ownedGeos.forEach((g) => g.dispose());
      ownedMats.forEach((m) => m.dispose());
      shadowTex.material.map?.dispose();
      shadowTex.material.dispose();
      medallionFace.material.map?.dispose();
      medallionFace.material.dispose();
      coverSurface.material.map?.dispose();
      coverSurface.material.dispose();
      sheets.forEach((s) => {
        s.material.map?.dispose();
        s.material.dispose();
      });
    },
  };
}
