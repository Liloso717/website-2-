/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { useRichGraphics } from './graphicsDetail';
import sealUrl from '../assets/images/villa_seal_512.webp';
import { Joiner, leaves, palm, place, seeded, tint, type Tint } from '../squads/shapes';
import { buildSmoothBottle } from './buildHandProps';
import { BRIDGE, bridgeHeight, buildRiver, RIVER } from './buildRiver';
import { softBox } from './softBox';
import type { StudioSet } from './types';
import { drawnSurface, HEADING, loadPicture, siteFonts } from './wallPictures';
import { quads } from './quads';
import { createEpoxyFloorBacking, createEpoxyTigerFloor, createEpoxyTigerWall } from './marble';

/** How far the patio pushes the field back from the house */
export const PATIO = 9.8;
/** Where it starts and ends, and the edge of the field beyond */
export const PATIO_Z = { near: -4.75, far: -4.75 - PATIO };

/** Where he gets into the river, by the runway: the edge he steps off, and where he lands */
export const RIVER_STEPS = { edge: [-1.86, -8.95], on: [-2.55, -9.1] } as const;
/** The stage at the start of the field. `top` is how high he stands on it */
export const STAGE = { x0: -7.02, x1: -1.74, z0: -13.55, z1: -11.05, top: 0.82 };
/** The runway out from it over the water: how wide it is, and the square at the end where he poses */
export const RUNWAY = { x: -4.38, half: 0.7, end: { half: 0.98, z0: -9.35, z1: -7.95 } };
/** The steps up its side, from the path */
export const STAGE_STEPS = { x0: STAGE.x1, x1: STAGE.x1 + 1.26, z0: -12.6, z1: -11.3 };
/** Middle of the big screen, hung over the stage, and how wide its picture is */
export const PATIO_TV = { x: -4.38, y: 3.55, z: -13.05, width: 4.5 };
/** The daybed, across the water from the screen */
export const DAYBED = { x: -4.38, z: -5.75 };
/** The round fire table on the other side of the path */
const FIRE = { x: 4.2, z: -9.35 };

/** What Biggs walks round: x0, x1, z0, z1 */
export const PATIO_SOLID: [number, number, number, number][] = [
  // The water either side of the runway and past the end of it
  [-9.6, RUNWAY.x - RUNWAY.half - 0.04, STAGE.z1 - 0.02, RUNWAY.end.z0],
  [RUNWAY.x + RUNWAY.half + 0.04, RIVER.lagoon.x1 + 0.08, STAGE.z1 - 0.02, RUNWAY.end.z0],
  [-9.6, RUNWAY.x - RUNWAY.end.half - 0.04, RUNWAY.end.z0, RUNWAY.end.z1 + 0.04],
  [RUNWAY.x + RUNWAY.end.half + 0.04, RIVER.lagoon.x1 + 0.08, RUNWAY.end.z0, RUNWAY.end.z1 + 0.04],
  [-9.6, RIVER.lagoon.x1 + 0.08, RUNWAY.end.z1 + 0.04, RIVER.lagoon.z1 + 0.08],
  // The river in front of the field, but for the bridge, and the bridge's rails
  [-9.6, BRIDGE.x - BRIDGE.half + 0.06, RIVER.near[0] - 0.08, RIVER.near[1] + 0.08],
  [BRIDGE.x + BRIDGE.half - 0.06, 9.4, RIVER.near[0] - 0.08, RIVER.near[1] + 0.08],
  [BRIDGE.x - BRIDGE.half - 0.04, BRIDGE.x - BRIDGE.half + 0.06, BRIDGE.z0, BRIDGE.z1],
  [BRIDGE.x + BRIDGE.half - 0.06, BRIDGE.x + BRIDGE.half + 0.04, BRIDGE.z0, BRIDGE.z1],
  // Round the edge of the stage, leaving the steps open
  [STAGE.x0, STAGE.x1, STAGE.z0, -13.15],
  [STAGE.x0 - 0.1, STAGE.x0 + 0.1, STAGE.z0, STAGE.z1],
  [STAGE.x1 - 0.06, STAGE.x1 + 0.08, STAGE.z0, STAGE_STEPS.z0 - 0.02],
  [STAGE_STEPS.x0, STAGE_STEPS.x1 - 0.05, STAGE_STEPS.z0 - 0.08, STAGE_STEPS.z0],
  [STAGE_STEPS.x0, STAGE_STEPS.x1 - 0.05, STAGE_STEPS.z1, STAGE_STEPS.z1 + 0.08],
  // The speakers on it
  [-6.86, -6.14, -13.05, -12.5],
  [-2.62, -1.9, -13.05, -12.5],
  [DAYBED.x - 1.05, DAYBED.x + 1.05, DAYBED.z - 0.6, DAYBED.z + 0.55],
  [-7.1, -6.05, -6.45, -4.9], // loungers either side of it
  [-2.7, -1.85, -6.45, -4.9],
  [2.6, 6.7, -7.95, -6.7], // bar and kitchen (shifted south for blank room annex)
  [2.95, 5.35, -8.55, -8.1], // stools
  [FIRE.x - 0.62, FIRE.x + 0.62, FIRE.z - 0.62, FIRE.z + 0.62],
  [2.2, 6.6, -11.75, -10.75], // sofa, back and side
  [5.55, 6.6, -10.75, -8.1],
];

/** How high the ground is out on the patio: over the bridge, up the steps, across the stage and down the runway */
export function patioHeight(x: number, z: number): number {
  const over = bridgeHeight(x, z);
  if (over !== null) return over;
  const { end } = RUNWAY;
  const across = Math.abs(x - RUNWAY.x);
  if (z >= STAGE.z1 && z <= end.z1 && across <= (z >= end.z0 ? end.half : RUNWAY.half)) return STAGE.top;
  if (x >= STAGE.x0 && x <= STAGE.x1 && z >= STAGE.z0 && z <= STAGE.z1) return STAGE.top;
  const s = STAGE_STEPS;
  if (x > s.x0 && x < s.x1 + 0.12 && z > s.z0 - 0.1 && z < s.z1 + 0.1) return 0.06 + (STAGE.top - 0.06) * Math.min(1, (s.x1 + 0.12 - x) / (s.x1 + 0.12 - s.x0 - 0.1));
  return 0.06;
}

export interface PatioHandle {
  group: THREE.Group;
  /** Kept apart from the pieces that never move */
  moving: THREE.Object3D[];
  spots: { object: THREE.Object3D; set: StudioSet; label: string }[];
  /** Where the float he lies on is, which way it's headed, and how it's bobbing */
  setFloat: (x: number, z: number, yaw: number, bob: number) => void;
  update: (elapsed: number, seen: boolean) => void;
}

/**
 * Biggs's patio, between the house and the field: a runway out over the lazy river with a big screen behind it, a
 * daybed and loungers, a bar with a grill, and a sofa round a fire under a pergola. The TV itself comes from buildCornerTv.
 */
export function buildPatio(): PatioHandle {
  const group = new THREE.Group();
  const rand = seeded(99);
  const solid = new Joiner();
  const green = new Joiner();
  const glow = new Joiner();
  const shiny = new Joiner();

  const black = tint(0x1b1f26);
  const cream = tint(0xf1e8d8);
  const white = tint(0xf8f5ee);
  const teal = tint(0x17938e);
  const deepTeal = tint(0x0f5257);
  const orange = tint(0xe2703a);
  const teak = tint(0xa87348);
  const stone = tint(0xd8cfbf);
  const gold = tint(0xd2a24c);
  const steel = tint(0xb9c0c7);
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: Tint, round = 0.02, to = solid, turn = 0) =>
    to.add(place(softBox(w, h, d, Math.min(round, w / 3, h / 3, d / 3), 1), x, y, z, turn), color);
  const post = (r: number, h: number, x: number, z: number, color: Tint, y = h / 2, to = solid) =>
    to.add(place(new THREE.CylinderGeometry(r, r, h, 14), x, y, z), color);
  // ---------- pool deck / patio along the water ----------
  // The see-through teal epoxy pour with the tiger print over it. The deck
  // is a floor, so it wears the floor version — stronger print, clearer
  // field — as one single-face sheet over an offset-pour backing, the same
  // construction as the showroom and Biggs's room floors, so the depth
  // shows and no transparent box face blends through the top. The water
  // itself stays water. Same footprint and top height (y = 0.085) as the
  // old teak planks, so walking is unchanged.
  const deck = { x0: -9.4, x1: -1.15, z0: -13.7, z1: -5 };
  const { lagoon } = RIVER;
  const epoxyTiger = createEpoxyTigerWall();
  const sheet = (x0: number, x1: number, z0: number, z1: number, y: number) => {
    // One top face at the old box's top, over the stage body below — a
    // transparent box's bottom face blended through its top and z-fought
    // the body it sat flush on
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), epoxyTiger);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((x0 + x1) / 2, y + 0.025, (z0 + z1) / 2);
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;
    group.add(mesh);
    return mesh;
  };
  const deckSheet = (x0: number, x1: number, z0: number, z1: number) => {
    const backing = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), createEpoxyFloorBacking(true));
    backing.rotation.x = -Math.PI / 2;
    backing.position.set((x0 + x1) / 2, 0.04, (z0 + z1) / 2);
    backing.receiveShadow = true;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), createEpoxyTigerFloor());
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((x0 + x1) / 2, 0.085, (z0 + z1) / 2);
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;
    group.add(backing, mesh);
    return mesh;
  };
  deckSheet(lagoon.x0 + 0.28, deck.x1, deck.z0, lagoon.z0 - 0.2);
  deckSheet(lagoon.x1 + 0.24, deck.x1, lagoon.z0 - 0.2, lagoon.z1 + 0.2);
  deckSheet(deck.x0, deck.x1, lagoon.z1 + 0.2, deck.z1);
  box(0.08, 0.07, deck.z1 - deck.z0 + 0.08, deck.x1 + 0.04, 0.062, (deck.z0 + deck.z1) / 2, black, 0);
  // Rails to get in and out by
  [-8.55, -9.35].forEach((z) => {
    const { x1 } = lagoon;
    const arch = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x1 + 0.3, 0.08, z), new THREE.Vector3(x1 + 0.26, 0.72, z), new THREE.Vector3(x1 + 0.04, 0.86, z),
      new THREE.Vector3(x1 - 0.2, 0.7, z), new THREE.Vector3(x1 - 0.24, -0.4, z),
    ]);
    shiny.add(new THREE.TubeGeometry(arch, 24, 0.024, 8), steel);
  });

  const river = buildRiver();
  const float = river.float;
  group.add(river.group);
  // Its pillow is at the back
  const setFloat = (x: number, z: number, yaw: number, bob: number) => {
    float.position.set(x, RIVER.water + 0.04 + bob, z);
    float.rotation.y = yaw - Math.PI;
  };
  setFloat(...RIVER_STEPS.on, 0, 0);

  // ---------- the stage, with the screen hung over it from a lighting rig ----------
  const sx = (STAGE.x0 + STAGE.x1) / 2; // the runway's middle too
  const sw = STAGE.x1 - STAGE.x0;
  const sz = (STAGE.z0 + STAGE.z1) / 2;
  const sd = STAGE.z1 - STAGE.z0;
  box(sw, STAGE.top - 0.1, sd, sx, 0.05 + (STAGE.top - 0.1) / 2, sz, black, 0.01);
  // The stage surface: the same see-through epoxy tiger sheet, top at the same height he stands on
  sheet(STAGE.x0 - 0.03, STAGE.x1 + 0.03, STAGE.z0, STAGE.z1, STAGE.top - 0.025);
  // Front: tiger stripes between two lines of light
  box(sw - 0.1, 0.46, 0.03, sx, 0.4, STAGE.z1 + 0.01, teal, 0.01);
  for (let i = 0; i < 19; i++) {
    const x = STAGE.x0 + 0.25 + (i * (sw - 0.5)) / 18;
    solid.add(place(new THREE.ConeGeometry(0.075, 0.34, 3).scale(1, i % 2 ? -1 : 1, 0.12), x, i % 2 ? 0.45 : 0.35, STAGE.z1 + 0.026), deepTeal);
  }
  [0.15, 0.66].forEach((y) => box(sw - 0.1, 0.026, 0.02, sx, y, STAGE.z1 + 0.03, tint(0xffc27a, 1.7), 0, glow));
  // Steps up the side
  const { x0: sx0, x1: sx1, z0: sz0, z1: sz1 } = STAGE_STEPS;
  const tread = (sx1 - sx0) / 3;
  [0.21, 0.41, 0.61].forEach((h, i) => {
    box(tread + 0.02, h, sz1 - sz0, sx1 - (i + 0.5) * tread, h / 2 + 0.05, (sz0 + sz1) / 2, tint(0x2a2f37), 0.015);
    box(0.03, 0.02, sz1 - sz0 - 0.08, sx1 - i * tread - 0.02, h + 0.055, (sz0 + sz1) / 2, tint(0xffc27a, 1.6), 0, glow);
  });
  // Rig: two towers and a beam across, all lattice
  const RIG = 5.05;
  const truss = (ax: number, ay: number, bx: number, by: number, z: number) => {
    const upright = Math.abs(by - ay) > Math.abs(bx - ax);
    const len = upright ? by - ay : bx - ax;
    [-0.09, 0.09].forEach((i) =>
      [-0.09, 0.09].forEach((k) =>
        shiny.add(place(new THREE.CylinderGeometry(0.018, 0.018, len, 8).rotateZ(upright ? 0 : Math.PI / 2), (ax + bx) / 2 + (upright ? i : 0), (ay + by) / 2 + (upright ? 0 : i), z + k), steel)
      )
    );
    const n = Math.round(len / 0.3);
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) * len) / n;
      const bar = new THREE.CylinderGeometry(0.009, 0.009, 0.33, 6).rotateZ((i % 2 ? 1 : -1) * 0.62 + (upright ? 0 : Math.PI / 2));
      [-0.09, 0.09].forEach((k) => shiny.add(place(bar.clone(), upright ? ax : ax + t, upright ? ay + t : ay, z + k), steel));
      bar.dispose();
    }
  };
  const rigZ = PATIO_TV.z - 0.2;
  [STAGE.x0 + 0.16, STAGE.x1 - 0.16].forEach((x) => truss(x, 0.05, x, RIG, rigZ));
  truss(STAGE.x0 + 0.05, RIG, STAGE.x1 - 0.05, RIG, rigZ);
  [-1.5, 1.5].forEach((dx) => box(0.03, 0.4, 0.03, PATIO_TV.x + dx, RIG - 0.2, rigZ + 0.08, black, 0));
  // Curtain below and behind the screen, and the back of it all as seen from the field
  for (let i = 0; i < 34; i++)
    solid.add(place(new THREE.CylinderGeometry(0.085, 0.085, 4.05, 8, 1).scale(1, 1, 0.5), STAGE.x0 + 0.4 + (i * (sw - 0.8)) / 33, STAGE.top + 2.02, STAGE.z0 + 0.12), i % 2 ? deepTeal : tint(0x0b3f43));
  // Lamps on the beam
  [-2.3, -1.15, 0, 1.15, 2.3].forEach((dx, i) => {
    const x = PATIO_TV.x + dx;
    shiny.add(place(new THREE.CylinderGeometry(0.09, 0.12, 0.24, 16).rotateX(-0.7), x, RIG - 0.18, rigZ + 0.32), black);
    glow.add(place(new THREE.CylinderGeometry(0.105, 0.105, 0.012, 16).rotateX(-0.7), x, RIG - 0.28, rigZ + 0.4), tint([0xff7a1a, 0x7df3ff, 0xfff1cf, 0x7df3ff, 0xff7a1a][i], 1.7));
  });
  // Speaker stacks and floor monitors
  [-1, 1].forEach((side) => {
    const x = sx + side * (sw / 2 - 0.52);
    [0.42, 1.18].forEach((y) => {
      box(0.62, 0.74, 0.5, x, STAGE.top + y - 0.04, -12.78, tint(0x23262d), 0.03);
      solid.add(place(new THREE.CylinderGeometry(0.23, 0.18, 0.03, 28).rotateX(Math.PI / 2), x, STAGE.top + y - 0.1, -12.53), tint(0x6b7280));
      solid.add(place(new THREE.TorusGeometry(0.235, 0.016, 6, 28), x, STAGE.top + y - 0.1, -12.52), gold);
      solid.add(place(new THREE.CylinderGeometry(0.07, 0.05, 0.03, 18).rotateX(Math.PI / 2), x, STAGE.top + y + 0.23, -12.53), tint(0x8b939c));
    });
  });

  // ---------- the runway: gloss white over the water, with light down both sides ----------
  const { end } = RUNWAY;
  const T = STAGE.top;
  const walk = end.z0 - STAGE.z1;
  const slab = (w: number, d: number, z: number) => {
    box(w, 0.13, d, sx, T - 0.085, z, white, 0.02);
    box(w - 0.24, 0.1, d - 0.04, sx, T - 0.19, z, black, 0.01);
  };
  slab(RUNWAY.half * 2, walk + 0.04, STAGE.z1 + walk / 2);
  slab(end.half * 2, end.z1 - end.z0, (end.z0 + end.z1) / 2);
  // It stands in the river on black legs
  [-10.4, -9.0, -8.3].forEach((z) => [-0.5, 0.5].forEach((dx) => box(0.09, T + 0.34, 0.09, sx + dx, (T - 0.5) / 2 - 0.12, z, black, 0.01)));
  // A glow on the water from underneath
  box(RUNWAY.half * 2 - 0.3, 0.012, walk - 0.1, sx, T - 0.25, STAGE.z1 + walk / 2, tint(0x7df3ff, 1.4), 0, glow);
  box(end.half * 2 - 0.3, 0.012, end.z1 - end.z0 - 0.3, sx, T - 0.25, (end.z0 + end.z1) / 2, tint(0x7df3ff, 1.4), 0, glow);
  // Little lamps along both edges
  for (let i = 0; i < 7; i++) {
    const z = STAGE.z1 + 0.12 + i * 0.245;
    [-1, 1].forEach((side) => {
      shiny.add(place(new THREE.CylinderGeometry(0.035, 0.045, 0.045, 12), sx + side * (RUNWAY.half - 0.06), T + 0.005, z), black);
      glow.add(place(new THREE.SphereGeometry(0.026, 10, 8), sx + side * (RUNWAY.half - 0.06), T + 0.035, z), tint(0xfff1cf, 1.7));
    });
  }
  // Its floor: black gloss, tiger stripes down the sides, the name along it and the seal at the end
  const floorLong = walk + (end.z1 - end.z0);
  const floorArt = drawnSurface(Math.round((1240 * end.half * 2) / floorLong), 1240);
  const paintFloor = (seal: HTMLImageElement | null) =>
    floorArt.paint((ctx, w, h) => {
      const px = h / floorLong;
      ctx.fillStyle = '#101418';
      ctx.fillRect(0, 0, w, h);
      const stripes = (x0: number, x1: number, y0: number, y1: number, dir: number) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x0, y0, x1 - x0, y1 - y0);
        ctx.clip();
        ctx.fillStyle = '#17938e';
        ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
        ctx.fillStyle = '#0b3f43';
        for (let y = y0 - 40; y < y1 + 40; y += 34) {
          ctx.beginPath();
          ctx.moveTo(dir > 0 ? x0 : x1, y);
          ctx.quadraticCurveTo((x0 + x1) / 2, y + 26, dir > 0 ? x1 : x0, y + 12);
          ctx.quadraticCurveTo((x0 + x1) / 2, y + 36, dir > 0 ? x0 : x1, y + 17);
          ctx.fill();
        }
        ctx.restore();
      };
      // The picture is as wide as the square at the end, so the walk is the middle of it
      const inset = (end.half - RUNWAY.half) * px;
      const walkH = walk * px;
      stripes(inset, inset + 46, 0, walkH, 1);
      stripes(w - inset - 46, w - inset, 0, walkH, -1);
      ctx.fillStyle = '#d9ab4e';
      ctx.fillRect(inset + 46, 0, 5, walkH);
      ctx.fillRect(w - inset - 51, 0, 5, walkH);
      ctx.save();
      ctx.translate(w / 2, walkH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 112px ${HEADING}`;
      ctx.fillText('W Club Biggs', 0, 6, walkH - 60);
      ctx.restore();
      const cy = walkH + (h - walkH) / 2;
      ctx.strokeStyle = '#d9ab4e';
      ctx.lineWidth = 12;
      ctx.strokeRect(16, walkH + 14, w - 32, h - walkH - 30);
      ctx.beginPath();
      ctx.arc(w / 2, cy, 206, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.stroke();
      if (!seal) return;
      ctx.beginPath();
      ctx.arc(w / 2, cy, 196, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(seal, w / 2 - 200, cy - 200, 400, 400);
    });
  paintFloor(null);
  void Promise.all([loadPicture(sealUrl), siteFonts()]).then(([img]) => paintFloor(img), () => undefined);
  floorArt.material.color.set(0xd6d6d6);
  const lay = (width: number, height: number, z: number, crop: [number, number, number, number]) => ({ width, height, at: new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(sx, T - 0.016, z), crop });
  const insetU = (end.half - RUNWAY.half) / (end.half * 2);
  group.add(
    quads(floorArt.material, [
      lay(RUNWAY.half * 2 - 0.05, walk, STAGE.z1 + walk / 2, [insetU, 0, 1 - insetU, walk / floorLong]),
      lay(end.half * 2 - 0.05, end.z1 - end.z0 - 0.03, (end.z0 + end.z1) / 2, [0, walk / floorLong, 1, 1]),
    ])
  );
  // Lines of light that chase towards the end
  const dashes = drawnSurface(256, 8);
  dashes.paint((ctx) => {
    const run = ctx.createLinearGradient(0, 0, 256, 0);
    run.addColorStop(0, '#7a4a12');
    run.addColorStop(0.55, '#ffb45c');
    run.addColorStop(0.8, '#fff3d6');
    run.addColorStop(0.82, '#7a4a12');
    run.addColorStop(1, '#7a4a12');
    ctx.fillStyle = run;
    ctx.fillRect(0, 0, 256, 8);
  });
  const chase = dashes.material.map as THREE.Texture;
  chase.wrapS = THREE.RepeatWrapping;
  const edge = (w: number, x: number, z: number, turn: number, from: number) => {
    const n = w / 1.15;
    return { width: w, height: 0.045, at: new THREE.Matrix4().makeRotationY(turn).setPosition(x, T - 0.075, z), crop: [from, 0, from + n, 1] as [number, number, number, number] };
  };
  const mid = STAGE.z1 + walk / 2;
  const endMid = (end.z0 + end.z1) / 2;
  const chasers = quads(dashes.material, [
    edge(walk, sx + RUNWAY.half + 0.004, mid, Math.PI / 2, 0),
    edge(walk, sx - RUNWAY.half - 0.004, mid, -Math.PI / 2, 0),
    edge(end.z1 - end.z0, sx + end.half + 0.004, endMid, Math.PI / 2, 0),
    edge(end.z1 - end.z0, sx - end.half - 0.004, endMid, -Math.PI / 2, 0),
    edge(end.half * 2, sx, end.z1 + 0.004, 0, 0),
  ]);
  group.add(chasers);

  // ---------- daybed and loungers ----------
  const daybed = (x: number, z: number) => {
    box(1.9, 0.24, 1.08, x, 0.22, z, teak, 0.03);
    box(1.82, 0.18, 1, x, 0.43, z, cream, 0.07);
    box(1.82, 0.4, 0.2, x, 0.68, z + 0.43, cream, 0.08);
    [-0.68, 0.62].forEach((dx, i) => box(0.46, 0.38, 0.16, x + dx, 0.7, z + 0.3, i ? orange : teal, 0.07, solid, i ? -0.12 : 0.14));
    // Posts at the back only, so nothing's in front of the screen
    [[-0.92, 0.5], [0.92, 0.5]].forEach(([dx, dz]) => box(0.06, 2.2, 0.06, x + dx, 1.13, z + dz, black, 0.01));
    box(2.0, 0.05, 1.16, x, 2.24, z, black, 0.01);
    for (let i = 0; i < 9; i++) box(1.9, 0.035, 0.07, x, 2.28, z - 0.52 + i * 0.13, teak, 0.01);
    // Curtains, tied at the back posts
    [-0.9, 0.9].forEach((dx) =>
      [0, 1, 2].forEach((k) => solid.add(place(new THREE.CylinderGeometry(0.045, 0.06, 2.05, 8), x + dx, 1.18, z + 0.44 - k * 0.075), tint(0xfaf6ec, 0.94 + (k % 2) * 0.08)))
    );
  };
  daybed(DAYBED.x, DAYBED.z);
  const lounger = (x: number, z: number, towel: Tint) => {
    box(0.62, 0.07, 1.2, x, 0.3, z - 0.12, white, 0.03);
    solid.add(place(softBox(0.62, 0.07, 0.72, 0.02, 1).rotateX(-0.72).translate(0, 0.24, 0.28), x, 0.3, z + 0.42), white);
    box(0.44, 0.03, 0.95, x, 0.35, z - 0.18, towel, 0.012);
    box(0.36, 0.12, 0.14, x, 0.41, z - 0.55, towel, 0.05);
    [[-0.26, -0.6], [0.26, -0.6], [-0.26, 0.4], [0.26, 0.4]].forEach(([dx, dz]) => box(0.05, 0.28, 0.05, x + dx, 0.17, z + dz, steel, 0.01, shiny));
  };
  lounger(-6.58, -5.65, teal);
  lounger(-2.28, -5.65, orange);
  // Parasols over them
  [[-6.95, -5.05, 0], [-1.72, -5.05, 1]].forEach(([x, z, k]) => {
    post(0.03, 2.35, x, z, black);
    post(0.2, 0.07, x, z, black, 0.11);
    const cover = new THREE.ConeGeometry(0.98, 0.36, 8, 1, true);
    solid.add(place(cover, x + (k ? -0.3 : 0.3), 2.32, z - 0.35), k ? orange : teal, (y) => (y > 2.25 ? 1 : 0.85));
    solid.add(place(new THREE.SphereGeometry(0.04, 10, 8), x + (k ? -0.3 : 0.3), 2.52, z - 0.35), gold);
  });

  // ---------- bar and grill, south of the blank room annex ----------
  // (shifted south 2026-12-31: the blank room took the back-of-showroom strip)
  const barX = 4.15;
  box(3.1, 0.92, 0.5, barX, 0.52, -7.75, stone, 0.02);
  for (let i = 0; i < 21; i++) box(0.09, 0.84, 0.03, barX - 1.45 + i * 0.145, 0.5, -8.01, teak, 0.01);
  box(3.3, 0.06, 0.74, barX, 1.02, -7.81, tint(0x24282f), 0.015, shiny);
  box(3.0, 0.02, 0.02, barX, 0.955, -8.05, tint(0xffb066, 1.6), 0, glow);
  // Grill, fridge and sink behind, against the house
  box(4.0, 0.9, 0.56, 4.6, 0.51, -6.97, tint(0x3a3f47), 0.02);
  box(4.05, 0.05, 0.6, 4.6, 0.985, -6.97, stone, 0.012);
  box(0.95, 0.3, 0.46, 5.75, 1.16, -6.97, steel, 0.05, shiny);
  box(0.75, 0.025, 0.03, 5.75, 1.2, -7.23, black, 0.01, shiny);
  [0, 1, 2, 3].forEach((i) => shiny.add(place(new THREE.CylinderGeometry(0.028, 0.028, 0.03, 12).rotateX(Math.PI / 2), 5.42 + i * 0.22, 1.06, -7.21), black));
  box(0.62, 0.78, 0.02, 3.3, 0.5, -7.26, steel, 0.02, shiny);
  box(0.02, 0.5, 0.03, 3.54, 0.55, -7.29, black, 0.005, shiny);
  // Some Smooth on the bar and in the ice, and glasses
  const bottles = new THREE.Group();
  [[3.0, 1.05, -7.67, 0.1], [3.16, 1.05, -7.69, -0.2], [3.08, 1.05, -7.55, 0.3], [4.62, 1.05, -7.73, -0.1], [4.45, 0.49, -9.0, -0.6], [-2.62, 0.09, -6.3, 0.4]].forEach(([x, y, z, turn]) => {
    const bottle = buildSmoothBottle();
    bottle.position.set(x, y, z);
    bottle.rotation.y = turn + (z > -8 && x > 0 ? Math.PI : 0);
    bottles.add(bottle);
  });
  group.add(bottles);
  [[3.4, 0xe2703a], [4.2, 0x17938e], [5, 0xe2703a]].forEach(([x, hex]) => {
    shiny.add(place(new THREE.CylinderGeometry(0.04, 0.03, 0.13, 14), x, 1.115, -7.9), tint(hex));
    solid.add(place(new THREE.TorusGeometry(0.03, 0.01, 6, 14), x + 0.045, 1.185, -7.9), tint(0xf4d482));
  });
  [3.25, 4.15, 5.05].forEach((x) => {
    post(0.025, 0.62, x, -8.32, steel, 0.36, shiny);
    post(0.18, 0.03, x, -8.32, steel, 0.075, shiny);
    shiny.add(place(new THREE.TorusGeometry(0.15, 0.012, 6, 28).rotateX(Math.PI / 2), x, 0.28, -8.32), steel);
    solid.add(place(new THREE.CylinderGeometry(0.2, 0.18, 0.09, 20), x, 0.71, -8.32), deepTeal);
  });
  // Roof over the bar, with lamps
  [[2.7, -8.15], [6.6, -8.15]].forEach(([x, z]) => box(0.09, 2.5, 0.09, x, 1.28, z, black, 0.01));
  box(4.2, 0.09, 1.55, 4.65, 2.55, -7.45, black, 0.01);
  for (let i = 0; i < 24; i++) box(0.11, 0.05, 1.7, 2.65 + i * 0.174, 2.62, -7.45, tint(0xa87348, 0.86 + rand() * 0.26), 0.01);
  [3.3, 4.15, 5].forEach((x) => {
    post(0.008, 0.36, x, -7.9, black, 2.33);
    glow.add(place(new THREE.SphereGeometry(0.075, 14, 10), x, 2.12, -7.9), tint(0xffc98a, 1.6));
    solid.add(place(new THREE.ConeGeometry(0.13, 0.12, 16, 1, true), x, 2.21, -7.9), gold);
  });

  // ---------- fire table and the sofa round it, under a pergola ----------
  const rug = { x0: 2.3, x1: 6.5, z0: -11.6, z1: -8 };
  box(rug.x1 - rug.x0, 0.025, rug.z1 - rug.z0, (rug.x0 + rug.x1) / 2, 0.066, (rug.z0 + rug.z1) / 2, cream, 0.01);
  for (let i = 0; i < 9; i++) box(rug.x1 - rug.x0 - 0.3, 0.01, 0.1, (rug.x0 + rug.x1) / 2, 0.082, rug.z0 + 0.3 + i * 0.38, i % 2 ? teal : deepTeal, 0);
  const seat = (w: number, d: number, x: number, z: number) => {
    box(w, 0.2, d, x, 0.2, z, teak, 0.02);
    box(w - 0.04, 0.2, d - 0.04, x, 0.4, z, cream, 0.07);
  };
  seat(4.2, 0.85, 4.45, -11.22);
  seat(0.85, 2.4, 6.12, -9.55);
  for (let i = 0; i < 4; i++) box(0.98, 0.42, 0.2, 2.92 + i * 1.02, 0.66, -11.52, cream, 0.08);
  for (let i = 0; i < 2; i++) box(0.2, 0.42, 1.1, 6.42, 0.66, -10.1 + i * 1.14, cream, 0.08);
  [[2.75, -11.3, teal, 0.2], [4.4, -11.3, orange, -0.1], [5.85, -11.25, teal, -0.5], [6.25, -8.75, orange, 1.4]].forEach(([x, z, c, t]) =>
    box(0.42, 0.38, 0.15, x as number, 0.66, z as number, c as Tint, 0.07, solid, t as number)
  );
  solid.add(place(new THREE.CylinderGeometry(0.58, 0.5, 0.42, 36), FIRE.x, 0.27, FIRE.z), tint(0x4a4e55));
  solid.add(place(new THREE.TorusGeometry(0.5, 0.075, 10, 40).rotateX(Math.PI / 2), FIRE.x, 0.49, FIRE.z), stone);
  for (let i = 0; i < 46; i++) {
    const a = rand() * 9;
    const r = Math.sqrt(rand()) * 0.4;
    solid.add(place(new THREE.IcosahedronGeometry(0.045 + rand() * 0.02, 0), FIRE.x + Math.cos(a) * r, 0.47, FIRE.z + Math.sin(a) * r), tint(rand() < 0.4 ? 0xffa35c : 0x59616b));
  }
  [[2.2, -11.75], [6.75, -11.75], [2.2, -7.95], [6.75, -7.95]].forEach(([x, z]) => box(0.11, 2.7, 0.11, x, 1.38, z, black, 0.01));
  [-11.75, -7.95].forEach((z) => box(4.8, 0.13, 0.1, 4.47, 2.72, z, black, 0.01));
  for (let i = 0; i < 15; i++) box(0.06, 0.13, 4.1, 2.35 + i * 0.304, 2.84, -9.85, teak, 0.01);

  // String lights under the pergola and over the path
  const string = (a: THREE.Vector3, b: THREE.Vector3, bulbs: number, sag: number) => {
    const at = (t: number) => a.clone().lerp(b, t).add(new THREE.Vector3(0, -4 * t * (1 - t) * sag, 0));
    solid.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map(at)), 20, 0.008, 4), black);
    for (let i = 0; i < bulbs; i++) {
      const p = at((i + 0.5) / bulbs);
      glow.add(place(new THREE.SphereGeometry(0.045, 8, 6), p.x, p.y - 0.05, p.z), tint(0xffcf94, 1.7));
    }
  };
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  string(v(2.25, 2.68, -7.95), v(6.7, 2.68, -11.75), 12, 0.3);
  string(v(6.7, 2.68, -7.95), v(2.25, 2.68, -11.75), 12, 0.3);
  string(v(-1.55, 4.7, -11.3), v(2.2, 2.72, -7.95), 11, 0.4);
  string(v(-1.72, 2.4, -5.05), v(2.7, 2.6, -8.15), 11, 0.35);

  // ---------- planting, lamps along the path, and a towel stand ----------
  palm(rand, solid, green, 1.75, -11.9, 3.7, 0.48);
  palm(rand, solid, green, 6.95, -7.3, 3.5, 0.46);
  const planter = (x: number, z: number, w: number, d: number) => {
    box(w, 0.42, d, x, 0.25, z, tint(0x2a2f37), 0.03);
    const many = Math.round(Math.max(w, d) / 0.3);
    for (let i = 0; i < many; i++) {
      const t = (i + 0.5) / many - 0.5;
      green.add(
        place(leaves(rand, 0.2 + rand() * 0.06, 2, 40, useRichGraphics()), x + (w > d ? t * w : 0), 0.56 + rand() * 0.08, z + (w > d ? 0 : t * d)),
        tint(rand() < 0.5 ? 0x4f9440 : 0x3d7f3b, 0.9 + rand() * 0.4),
        (y) => 0.55 + y * 0.7
      );
    }
  };
  planter(1.75, -9.9, 0.34, 2.6);
  [-7.4, -9.4, -11.4, -13.4].forEach((z) =>
    [-0.98, 1.38].forEach((x) => {
      post(0.05, 0.46, x, z, black, 0.28);
      glow.add(place(new THREE.CylinderGeometry(0.052, 0.052, 0.07, 14), x, 0.44, z), tint(0xffcf94, 1.7));
    })
  );
  [0, 1, 2].forEach((i) => solid.add(place(new THREE.CylinderGeometry(0.075, 0.075, 0.42, 14).rotateZ(Math.PI / 2), -1.42, 0.2 + i * 0.15, -6.1), i === 1 ? orange : i ? white : teal));

  const wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.66, metalness: 0.03, side: THREE.DoubleSide });
  const leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, side: THREE.DoubleSide });
  const lit = new THREE.MeshBasicMaterial({ vertexColors: true });
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.55 });
  const finish = (joiner: Joiner, mat: THREE.Material, shadow: boolean) => {
    const mesh = new THREE.Mesh(joiner.build(), mat);
    mesh.castShadow = mesh.receiveShadow = shadow;
    group.add(mesh);
  };
  finish(solid, wood, true);
  finish(green, leaf, true);
  finish(shiny, metal, true);
  finish(glow, lit, false);

  // ---------- fire: a few tongues that flicker ----------
  const flames = new THREE.Group();
  flames.position.set(FIRE.x, 0.5, FIRE.z);
  const flame = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const tongue = new Joiner();
  tongue.add(new THREE.ConeGeometry(0.1, 0.44, 7, 3, true).translate(0, 0.22, 0), tint(0xff7a1a), (y) => 1.15 - y * 1.7);
  tongue.add(new THREE.ConeGeometry(0.055, 0.3, 7, 2, true).translate(0, 0.15, 0), tint(0xffd98a), (y) => 1.1 - y * 1.6);
  const tongueShape = tongue.build();
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(tongueShape, flame);
    const a = (i / 6) * Math.PI * 2;
    if (i) m.position.set(Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22);
    m.renderOrder = 4;
    flames.add(m);
  }
  group.add(flames);

  // ---------- where a finger lands ----------
  const spots: PatioHandle['spots'] = [];
  const touch = (set: StudioSet, label: string, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
    );
    mesh.position.set(x, y, z);
    mesh.userData.navPassable = true;
    group.add(mesh);
    spots.push({ object: mesh, set, label });
  };
  touch('swim', 'Lazy river', lagoon.x1 - RIVER.left[0], 0.3, lagoon.z1 - lagoon.z0, (lagoon.x1 + RIVER.left[0]) / 2, -0.05, (lagoon.z0 + lagoon.z1) / 2);
  touch('stage', 'Runway', STAGE.x1 - STAGE.x0, 1.1, STAGE.z1 - STAGE.z0, sx, 0.75, (STAGE.z0 + STAGE.z1) / 2);
  touch('stage', 'Runway end', end.half * 2, 0.5, end.z1 - STAGE.z1, sx, 0.72, (end.z1 + STAGE.z1) / 2);
  touch('daybed', 'Riverside daybed', 2, 2.2, 1.15, DAYBED.x, 1.1, DAYBED.z);
  touch('fire', 'Fire pit lounge', 4.4, 0.9, 3.6, 4.5, 0.45, -9.9);

  return {
    group,
    moving: [river.group, flames, chasers],
    spots,
    setFloat,
    update: (elapsed, seen) => {
      if (!seen) return;
      river.update(elapsed);
      chase.offset.x = -(elapsed * 0.9) % 1;
      flames.children.forEach((f, i) => {
        const k = 0.75 + 0.35 * Math.sin(elapsed * (7 + i) + i * 2.1) * Math.sin(elapsed * 3.1 + i);
        f.scale.set(1, (i ? 0.75 : 1.15) * k, 1);
        f.rotation.y = elapsed * 1.5 + i;
      });
    },
  };
}
