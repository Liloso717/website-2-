/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import boardPhotoUrl from '../assets/images/art/rock-on.webp';
import signPhotoUrl from '../assets/images/art/peace-suit.webp';
import { BILLBOARD, DEEPER } from './houseSize';
import { VILLA_AD_SPACES, type VillaAd, type VillaAdSpace, type VillaAdSpaceId } from './adSpaces';
import { quads } from './quads';
import { softBox } from './softBox';
import { BODY, drawCover, drawnSurface, HEADING, loadPicture, siteFonts } from './wallPictures';

const GREEN = '#0c3a3d';
const GOLD = '#f4d482';
const PAPER = '#fbf6ea';

/** Biggs in the corner of the ads for the empty spaces */
const PHOTOS: Partial<Record<VillaAdSpaceId, string>> = { billboard: boardPhotoUrl, 'street-sign': signPhotoUrl, 'shop-tv': boardPhotoUrl };

export interface AdSpacesHandle {
  /** The billboard. It stands on the roof, so it comes off with it. */
  billboard: THREE.Group;
  /** The street sign and the studio banner */
  others: THREE.Group;
  /** Each space, for tapping */
  spaces: { id: VillaAdSpaceId; label: string; object: THREE.Object3D }[];
  /** What the TVs show before the show */
  tvAd: THREE.Material;
  /** What's up now. Spaces without an ad go back to saying they're for rent. */
  setAds: (ads: VillaAd[]) => void;
  /** Fetches the pictures. Kept back so the rest of the house appears first. */
  load: () => void;
}

interface AdSpaceMaterials {
  metal: THREE.Material;
  gold: THREE.Material;
  concrete: THREE.Material;
  glow: THREE.Material;
}

/** The biggest type that fits, on as few lines as it needs. Gives back where the text ended. */
function headline(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
  biggest: number,
  family = HEADING,
  weight = 800
): number {
  const words = text.split(/\s+/).filter(Boolean);
  let size = biggest;
  let lines: string[] = [];
  for (; size > 16; size -= 4) {
    ctx.font = `${weight} ${size}px ${family}`;
    lines = [];
    let line = '';
    words.forEach((word) => {
      const longer = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(longer).width > width) {
        lines.push(line);
        line = word;
      } else line = longer;
    });
    if (line) lines.push(line);
    if (lines.length * size * 1.04 <= height && lines.every((l) => ctx.measureText(l).width <= width)) break;
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  lines.forEach((l, i) => ctx.fillText(l, x, y + size * (0.84 + i * 1.04), width));
  return y + lines.length * size * 1.04;
}

function pill(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, px: number, back: string, ink: string) {
  ctx.font = `600 ${px}px ${BODY}`;
  const wide = ctx.measureText(text).width + px * 1.6;
  ctx.fillStyle = back;
  ctx.beginPath();
  ctx.roundRect(x, y, wide, px * 2.1, px * 1.05);
  ctx.fill();
  ctx.fillStyle = ink;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + px * 0.8, y + px * 1.1);
}

/** What an empty space says */
function paintForRent(ctx: CanvasRenderingContext2D, space: VillaAdSpace, photo: HTMLImageElement | null) {
  const { width: w, height: h, id } = space;
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = GREEN;
  if (id === 'street-sign') {
    if (photo) drawCover(ctx, photo, 0, h * 0.44, w, h * 0.56, 0);
    else ctx.fillRect(0, h * 0.44, w, h * 0.56);
    ctx.fillStyle = GREEN;
    const end = headline(ctx, 'Your brand here', 44, 44, w - 88, h * 0.29, 128);
    pill(ctx, 'Tap to advertise', 44, end + 16, 34, GREEN, PAPER);
    return;
  }
  if (id === 'studio-banner') {
    ctx.fillRect(0, h - 26, w, 26);
    headline(ctx, 'Your brand in the studio', 56, 46, w * 0.86, h * 0.62, 150);
    pill(ctx, 'Tap to advertise', 56, h - 128, 36, GREEN, PAPER);
    return;
  }
  const side = w * 0.37;
  if (photo) drawCover(ctx, photo, w - side, 0, side, h, 0.1);
  else ctx.fillRect(w - side, 0, side, h);
  ctx.fillStyle = GREEN;
  const tv = id === 'shop-tv';
  const end = headline(ctx, tv ? 'Advertise your brand here' : 'Your brand here', 56, 60, w - side - 100, h * 0.62, tv ? 120 : 190);
  pill(ctx, tv ? 'Tap the TV to watch' : 'Rent this billboard', 56, Math.min(end + 26, h - 130), 40, GREEN, PAPER);
}

function paintAd(ctx: CanvasRenderingContext2D, space: VillaAdSpace, ad: VillaAd, art: HTMLImageElement | null) {
  const { width: w, height: h } = space;
  if (art) {
    drawCover(ctx, art, 0, 0, w, h, 0.5);
  } else {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = GREEN;
    const pad = Math.min(w, h) * 0.1;
    const end = headline(ctx, ad.brandName, pad, pad, w - pad * 2, h * (ad.tagline ? 0.46 : 0.66), h * 0.34);
    if (ad.tagline) headline(ctx, ad.tagline, pad, end + pad * 0.35, w - pad * 2, h * 0.24, h * 0.11, BODY, 600);
  }
  // Always says so when someone paid to be there
  const px = Math.round(Math.min(w, h) * 0.034);
  pill(
    ctx,
    ad.exclusiveTakeover ? 'Exclusive Takeover' : 'Sponsored',
    px * 0.8,
    h - px * 2.9,
    px,
    ad.exclusiveTakeover ? 'rgba(20,19,17,0.88)' : 'rgba(12,20,22,0.72)',
    ad.exclusiveTakeover ? '#F7DF94' : '#ffffff'
  );
}

/** A rooftop billboard, a street sign on the lawn, a banner in the studio and the TVs' ad break, all for rent. */
export function buildAdSpaces({ metal, gold, concrete, glow }: AdSpaceMaterials): AdSpacesHandle {
  const billboard = new THREE.Group();
  const others = new THREE.Group();
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  /** A bar from one point to another */
  const bar = (parent: THREE.Object3D, from: [number, number, number], to: [number, number, number], thick: number) => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const mesh = add(parent, new THREE.BoxGeometry(thick, thick, a.distanceTo(b)), metal, 0, 0, 0);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    parent.updateWorldMatrix(true, false);
    mesh.lookAt(b.applyMatrix4(parent.matrixWorld));
  };
  const front = (z: number) => new THREE.Matrix4().makeTranslation(0, 0, z);
  const back = (z: number) => new THREE.Matrix4().makeRotationY(Math.PI).multiply(front(z));

  const boards = VILLA_AD_SPACES.filter((space) => space.id !== 'vip-phone').map((space) => ({
    space,
    surface: drawnSurface(space.width, space.height),
    ad: null as VillaAd | null,
    art: null as HTMLImageElement | null,
    photo: null as HTMLImageElement | null,
  }));
  const board = (id: VillaAdSpaceId) => boards.find((b) => b.space.id === id)!;

  // ---------- On the roof, turned to the driveway ----------
  const BOARD_W = 3.6;
  const BOARD_H = 1.8;
  billboard.position.set(BILLBOARD.x, 7.12, BILLBOARD.z);
  billboard.rotation.y = BILLBOARD.turn;
  const middle = 0.62 + BOARD_H / 2;
  add(billboard, softBox(BOARD_W + 0.16, BOARD_H + 0.16, 0.16, 0.02, 1), metal, 0, middle, 0);
  add(billboard, new THREE.BoxGeometry(BOARD_W + 0.07, BOARD_H + 0.07, 0.172), gold, 0, middle, 0);
  const faces = quads(board('billboard').surface.material, [
    { width: BOARD_W, height: BOARD_H, at: front(0.088) },
    { width: BOARD_W, height: BOARD_H, at: back(0.088) },
  ]);
  faces.position.y = middle;
  billboard.add(faces);
  [-1.35, 0, 1.35].forEach((x) => {
    add(billboard, new THREE.BoxGeometry(0.1, 0.62, 0.1), metal, x, 0.31, 0);
    add(billboard, new THREE.BoxGeometry(0.26, 0.04, 0.9), metal, x, 0.02, 0);
    bar(billboard, [x, 0.03, 0.4], [x, 0.58, 0.03], 0.045);
    bar(billboard, [x, 0.03, -0.4], [x, 0.58, -0.03], 0.045);
  });
  add(billboard, new THREE.BoxGeometry(BOARD_W, 0.035, 0.24), metal, 0, 0.55, 0.22);
  // Lamps along the bottom, aimed up at it
  [-1.2, 0, 1.2].forEach((x) => {
    bar(billboard, [x, 0.56, 0.3], [x, 0.6, 0.52], 0.025);
    add(billboard, softBox(0.34, 0.06, 0.1, 0.02, 1), metal, x, 0.62, 0.54);
    const lamp = add(billboard, new THREE.BoxGeometry(0.28, 0.02, 0.06), glow, x, 0.655, 0.535);
    lamp.castShadow = false;
  });

  // ---------- On the lawn, by the shop window ----------
  const sign = new THREE.Group();
  sign.position.set(5.5, 0.035, 3.3 + DEEPER);
  sign.rotation.y = -0.22;
  others.add(sign);
  const SIGN_W = 0.86;
  const SIGN_H = SIGN_W * (1120 / 640);
  add(sign, softBox(1.12, 0.12, 0.42, 0.02, 1), concrete, 0, 0.06, 0);
  add(sign, softBox(SIGN_W + 0.12, SIGN_H + 0.34, 0.15, 0.03, 2), metal, 0, 0.12 + (SIGN_H + 0.34) / 2, 0);
  add(sign, new THREE.BoxGeometry(SIGN_W + 0.13, 0.03, 0.16), gold, 0, 0.3, 0);
  const signFaces = quads(board('street-sign').surface.material, [
    { width: SIGN_W, height: SIGN_H, at: front(0.077) },
    { width: SIGN_W, height: SIGN_H, at: back(0.077) },
  ]);
  signFaces.position.y = 0.36 + SIGN_H / 2;
  sign.add(signFaces);

  // ---------- In the studio, on the wall by the pool ----------
  const banner = new THREE.Group();
  banner.position.set(-6.565, 2.38, -2.05);
  banner.rotation.y = Math.PI / 2;
  others.add(banner);
  const BANNER_W = 2.7;
  const BANNER_H = BANNER_W * (480 / 1280);
  add(banner, new THREE.BoxGeometry(BANNER_W + 0.07, BANNER_H + 0.07, 0.03), metal, 0, 0, 0.005);
  banner.add(quads(board('studio-banner').surface.material, [{ width: BANNER_W, height: BANNER_H, at: front(0.0215) }]));

  const paint = (b: (typeof boards)[number]) =>
    b.surface.paint((ctx) => (b.ad ? paintAd(ctx, b.space, b.ad, b.art) : paintForRent(ctx, b.space, b.photo)));
  boards.forEach(paint);

  let asked = false;
  return {
    billboard,
    others,
    spaces: [
      { id: 'billboard', label: 'Rooftop Billboard', object: billboard },
      { id: 'street-sign', label: 'Street Sign', object: sign },
      { id: 'studio-banner', label: 'Studio Banner', object: banner },
    ],
    tvAd: board('shop-tv').surface.material,
    setAds: (ads) =>
      boards.forEach((b) => {
        const ad = ads.find((a) => a.spaceId === b.space.id) ?? null;
        if (
          ad?.updatedAt === b.ad?.updatedAt &&
          ad?.brandName === b.ad?.brandName &&
          ad?.exclusiveTakeover === b.ad?.exclusiveTakeover
        ) {
          return;
        }
        b.ad = ad;
        b.art = null;
        if (!ad?.imageDataUrl) {
          paint(b);
          return;
        }
        void loadPicture(ad.imageDataUrl).then((art) => {
          if (b.ad !== ad) return;
          b.art = art;
          paint(b);
        });
      }),
    load: () => {
      if (asked) return;
      asked = true;
      void siteFonts().then(() =>
        boards.forEach((b) => {
          paint(b);
          const url = PHOTOS[b.space.id];
          if (!url) return;
          void loadPicture(url).then((photo) => {
            b.photo = photo;
            if (!b.ad) paint(b);
          });
        })
      );
    },
  };
}
