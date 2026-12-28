/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { BITCOIN_LOGO } from '../data/bitcoin';
import { formatBtcUsd, type BtcPrice } from '../services/btcPrice';
import { DEEPER } from './houseSize';
import { quads } from './quads';
import { softBox } from './softBox';
import { BODY, drawnSurface, HEADING, siteFonts } from './wallPictures';

/**
 * Where the billboard stands: the front corner of the lawn. It's drawn at `size`, so it stays smaller and lower than
 * the ad spaces and never stands in front of them. `middle` is before that, `eye` after.
 */
const SIZE = 0.34;
const MIDDLE = 1.5;
export const BITCOIN_BOARD = { x: 6.22, z: 6.2 + DEEPER, turn: -0.3, size: SIZE, middle: MIDDLE, eye: 0.035 + MIDDLE * SIZE };
const BOARD_W = 2.6;
const BOARD_H = 1.44;
const PX_W = 1300;
const PX_H = 720;

export interface BitcoinBoardHandle {
  group: THREE.Group;
  /** The coin on top, which sways */
  coin: THREE.Object3D;
  /** Null until there's a live price */
  setPrice: (price: BtcPrice | null) => void;
  update: (elapsed: number) => void;
}

interface BoardMaterials {
  metal: THREE.Material;
  gold: THREE.Material;
  concrete: THREE.Material;
}

/** A billboard outside with the live Bitcoin price on both sides. Tap it to tip Biggs. */
export function buildBitcoinBoard({ metal, gold, concrete }: BoardMaterials): BitcoinBoardHandle {
  const group = new THREE.Group();
  group.position.set(BITCOIN_BOARD.x, 0.035, BITCOIN_BOARD.z);
  group.rotation.y = BITCOIN_BOARD.turn;
  group.scale.setScalar(BITCOIN_BOARD.size);
  const add = (to: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    to.add(mesh);
    return mesh;
  };
  const middle = BITCOIN_BOARD.middle;
  const under = middle - BOARD_H / 2;
  [-0.85, 0.85].forEach((x) => {
    add(group, softBox(0.42, 0.12, 0.42, 0.02, 1), concrete, x, 0.06, 0);
    add(group, new THREE.BoxGeometry(0.11, under, 0.11), metal, x, 0.06 + under / 2, 0);
  });
  add(group, softBox(BOARD_W + 0.14, BOARD_H + 0.14, 0.15, 0.03, 2), metal, 0, middle, 0);
  add(group, new THREE.BoxGeometry(BOARD_W + 0.05, BOARD_H + 0.05, 0.158), gold, 0, middle, 0);
  const screen = drawnSurface(PX_W, PX_H);
  const faces = quads(screen.material, [
    { width: BOARD_W, height: BOARD_H, at: new THREE.Matrix4().makeTranslation(0, middle, 0.0805) },
    { width: BOARD_W, height: BOARD_H, at: new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, middle, -0.0805) },
  ]);
  group.add(faces);

  // The coin
  const COIN_R = 0.42;
  const coin = new THREE.Group();
  coin.position.y = middle + BOARD_H / 2 + 0.17 + COIN_R;
  group.add(coin);
  add(group, new THREE.CylinderGeometry(0.03, 0.03, 0.14, 12), metal, 0, middle + BOARD_H / 2 + 0.12, 0);
  const edge = new THREE.MeshStandardMaterial({ color: 0xc46a08, roughness: 0.35, metalness: 0.55 });
  add(coin, new THREE.CylinderGeometry(COIN_R, COIN_R, 0.09, 48).rotateX(Math.PI / 2), edge, 0, 0, 0);
  const face = drawnSurface(512, 512);
  const drawLogo = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / BITCOIN_LOGO.size, size / BITCOIN_LOGO.size);
    const half = BITCOIN_LOGO.size / 2;
    ctx.fillStyle = BITCOIN_LOGO.orange;
    ctx.beginPath();
    ctx.arc(half, half, half, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fill(new Path2D(BITCOIN_LOGO.b));
    ctx.restore();
  };
  face.paint((ctx, w, h) => {
    ctx.fillStyle = BITCOIN_LOGO.orange;
    ctx.fillRect(0, 0, w, h);
    drawLogo(ctx, 0, 0, w);
  });
  [0, Math.PI].forEach((turn) => {
    const disc = add(coin, new THREE.CircleGeometry(COIN_R - 0.005, 48), face.material, 0, 0, turn ? -0.046 : 0.046);
    disc.rotation.y = turn;
    disc.castShadow = false;
  });

  let price: BtcPrice | null = null;
  const paint = () =>
    screen.paint((ctx, w, h) => {
      ctx.fillStyle = '#101418';
      ctx.fillRect(0, 0, w, h);
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      drawLogo(ctx, 60, 56, 128);
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 82px ${HEADING}`;
      ctx.fillText('Bitcoin', 218, 146);
      const live = price !== null;
      ctx.textAlign = 'right';
      ctx.font = `700 44px ${BODY}`;
      ctx.fillStyle = live ? '#ffffff' : '#9aa4ae';
      ctx.fillText(live ? 'Live' : 'Waiting for price', w - 62, 138);
      if (live) {
        ctx.fillStyle = '#2fd07f';
        ctx.beginPath();
        ctx.arc(w - 62 - ctx.measureText('Live').width - 30, 123, 13, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 236px ${HEADING}`;
      ctx.fillText(price ? formatBtcUsd(price.usd) : '$ –', 54, 414, w - 108);
      if (price && price.change24h !== null) {
        const up = price.change24h >= 0;
        ctx.fillStyle = up ? '#2fd07f' : '#ff6b5e';
        ctx.beginPath();
        ctx.moveTo(62, up ? 510 : 472);
        ctx.lineTo(108, up ? 510 : 472);
        ctx.lineTo(85, up ? 470 : 512);
        ctx.fill();
        ctx.font = `800 62px ${BODY}`;
        const text = `${Math.abs(price.change24h).toFixed(2)}%`;
        ctx.fillText(text, 128, 512);
        const past = 128 + ctx.measureText(text).width + 24;
        ctx.fillStyle = '#c3ccd4';
        ctx.font = `600 50px ${BODY}`;
        ctx.fillText(up ? 'up in 24 hours' : 'down in 24 hours', past, 511);
      }
      ctx.fillStyle = BITCOIN_LOGO.orange;
      ctx.fillRect(0, h - 138, w, 138);
      ctx.fillStyle = '#17120a';
      ctx.font = `800 72px ${HEADING}`;
      ctx.textAlign = 'center';
      ctx.fillText('Tip Biggs in Bitcoin', w / 2, h - 44);
    });
  paint();
  void siteFonts().then(paint, () => undefined);

  return {
    group,
    coin,
    setPrice: (next) => {
      price = next;
      paint();
    },
    update: (elapsed) => {
      coin.rotation.y = Math.sin(elapsed * 0.7) * 0.75;
    },
  };
}
