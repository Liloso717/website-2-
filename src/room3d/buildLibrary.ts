/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import type { ShopCourse } from '../services/shopifyShop';
import { Joiner, place, seeded, tint, type Tint } from '../squads/shapes';
import type { HandGrip } from './buildCharacter';
import { LIBRARY } from './houseSize';
import { quads } from './quads';
import { softBox } from './softBox';
import { BODY, drawCover, drawnSurface, HEADING, loadPicture, siteFonts } from './wallPictures';

/** How many stand face out on the shelf. Any more than this are still in the list that opens */
const ON_SHELF = 5;
const FLOOR_Y = 3.6;
const COVER = { w: 0.33, h: 0.45, px: 440 };
const CELL_H = Math.round((COVER.px * COVER.h) / COVER.w);
/** The cloth each cover is bound in, and its paler ink */
const CLOTH = [
  ['#0f4f4a', '#9fe0d6'],
  ['#8a2f12', '#ffc9a8'],
  ['#2b2a5e', '#c9c7ff'],
  ['#5a1638', '#ffc0d6'],
  ['#26401a', '#cfe8b6'],
];

export interface LibraryHandle {
  group: THREE.Group;
  setCourses: (courses: ShopCourse[]) => void;
  /** The one Biggs holds open while he reads */
  book: THREE.Group;
  bookGrip: HandGrip;
  /** Takes a course off the shelf and puts its cover on the book in his hands, or puts it back */
  take: (index: number | null) => void;
}

/** Breaks a title over as many lines as it needs */
function wrap(ctx: CanvasRenderingContext2D, words: string, width: number, most: number): string[] {
  const lines: string[] = [];
  let line = '';
  words.split(' ').forEach((word) => {
    const longer = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(longer).width > width) {
      lines.push(line);
      line = word;
    } else line = longer;
  });
  if (line) lines.push(line);
  if (lines.length > most) {
    lines.length = most;
    lines[most - 1] = `${lines[most - 1].replace(/[\s,.:&-]+$/, '')}…`;
  }
  return lines;
}

/** The part of a title before its colon goes big on the cover, and the rest under it */
export function splitTitle(title: string): [string, string] {
  const at = title.search(/:\s/);
  return at > 3 ? [title.slice(0, at), title.slice(at + 1).trim()] : [title, ''];
}

/**
 * The library in the museum: a walnut bookcase across from the doorway, with his courses from Shopify standing face out
 * at eye level under their own light. It fills itself from the store.
 */
export function buildLibrary(): LibraryHandle {
  const group = new THREE.Group();
  // Built facing forwards, then turned to face the doorway from the loft
  group.position.set(LIBRARY.x, FLOOR_Y, LIBRARY.z);
  group.rotation.y = Math.PI / 2;
  const { wide: W, deep: D, high: H } = LIBRARY;
  const rand = seeded(717);
  const wood = new Joiner();
  const gold = new Joiner();
  const glow = new Joiner();
  const walnut = tint(0x7a4c2b, 1.25);
  const dark = tint(0x4a2c18, 1.2);
  const brass = tint(0xd9ab4e);
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: Tint, to = wood, round = 0.006, tip = 0) =>
    to.add(place(softBox(w, h, d, Math.min(round, w / 3, h / 3, d / 3), 1).rotateZ(tip), x, y, z), color);

  // ---------- the case: cupboards, four shelves, and a cornice with its name on ----------
  box(W, H, 0.03, 0, H / 2, -D / 2 + 0.015, dark);
  [-1, 1].forEach((side) => box(0.06, H, D, side * (W / 2 - 0.03), H / 2, 0, walnut));
  box(W, 0.36, D - 0.02, 0, 0.18, 0, walnut);
  for (let i = 0; i < 4; i++) {
    const x = -W / 2 + 0.06 + ((i + 0.5) * (W - 0.12)) / 4;
    box((W - 0.12) / 4 - 0.02, 0.28, 0.02, x, 0.19, D / 2 - 0.004, tint(0x8a5833, 1.25));
    box(0.012, 0.07, 0.014, x + (i % 2 ? -1 : 1) * 0.2, 0.2, D / 2 + 0.012, brass, gold, 0.003);
  }
  const boards = [0.36, 0.71, 1.06, 1.66];
  const TOP = H - 0.27;
  boards.forEach((y, i) => {
    box(W - 0.1, 0.03, D, 0, y + 0.015, 0, walnut);
    box(W - 0.12, 0.007, 0.007, 0, y + 0.015, D / 2 + 0.003, brass, gold, 0.002);
    // A strip of light under the board above
    const under = i < 3 ? boards[i + 1] : TOP;
    box(W - 0.16, 0.008, 0.014, 0, under - 0.006, D / 2 - 0.05, tint(0xffd9a0, 1.5), glow, 0.002);
  });
  box(W + 0.05, 0.27, D + 0.04, 0, TOP + 0.135, 0, tint(0x0d3b38));
  [0, 1].forEach((up) => box(W + 0.07, 0.014, D + 0.06, 0, TOP + 0.007 + up * 0.256, 0, brass, gold, 0.004));

  // ---------- plain books on the other shelves, a few leaning, with a gap here and there ----------
  const spines = [0x0f4f4a, 0x17938e, 0xc2531f, 0xe2872a, 0xe9dcc0, 0x14191e, 0x5a1638, 0xb98a3a, 0x2b2a5e, 0xd8cbb0];
  const fill = (y: number, from: number, to: number, tall: number) => {
    let x = from;
    while (x < to - 0.03) {
      if (rand() < 0.07) {
        x += 0.09 + rand() * 0.06;
        continue;
      }
      const w = 0.022 + rand() * 0.03;
      const h = tall * (0.72 + rand() * 0.28);
      const d = 0.17 + rand() * 0.05;
      if (x + w > to) break;
      const color = spines[Math.floor(rand() * spines.length)];
      const lean = rand() < 0.06 ? 0.12 : 0;
      box(w, h, d, x + w / 2 + lean * h * 0.4, y + 0.03 + h / 2, D / 2 - 0.05 - d / 2, tint(color, 0.95 + rand() * 0.3), wood, 0.004, -lean);
      if (rand() < 0.4) [0.2, 0.8].forEach((up) => box(w + 0.001, 0.006, 0.002, x + w / 2 + lean * h * (0.9 - up), y + 0.03 + h * up, D / 2 - 0.049, brass, gold, 0));
      x += w + 0.002 + lean * h;
    }
  };
  const [L, R] = [-W / 2 + 0.08, W / 2 - 0.08];
  fill(boards[0], L, R, 0.28);
  fill(boards[1], L, R, 0.28);
  fill(boards[3], L, -0.42, 0.27);
  fill(boards[3], 0.42, R, 0.27);
  // Between them on the top shelf: a pile lying flat, and a gold record on a stand
  [[0.3, 0x0f4f4a], [0.27, 0xe2872a], [0.24, 0xe9dcc0]].forEach(([w, color], i) => box(w, 0.036, 0.2, -0.2, boards[3] + 0.049 + i * 0.037, 0.02, tint(color, 1.15), wood, 0.005));
  gold.add(place(new THREE.CylinderGeometry(0.115, 0.115, 0.007, 36).rotateX(Math.PI / 2 - 0.12), 0.17, boards[3] + 0.155, 0.03), brass);
  wood.add(place(new THREE.CylinderGeometry(0.036, 0.036, 0.009, 24).rotateX(Math.PI / 2 - 0.12), 0.17, boards[3] + 0.155, 0.031), tint(0x0d3b38, 1.3));
  box(0.13, 0.018, 0.07, 0.17, boards[3] + 0.04, 0.03, tint(0x14191e));

  const finish = (joiner: Joiner, mat: THREE.Material, shadow: boolean) => {
    const mesh = new THREE.Mesh(joiner.build(), mat);
    mesh.castShadow = mesh.receiveShadow = shadow;
    group.add(mesh);
  };
  finish(wood, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.02 }), true);
  finish(gold, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.55 }), false);
  finish(glow, new THREE.MeshBasicMaterial({ vertexColors: true }), false);

  // ---------- its name ----------
  const sign = drawnSurface(768, 128, true);
  group.add(quads(sign.material, [{ width: 1.2, height: 0.2, at: new THREE.Matrix4().makeTranslation(0, TOP + 0.137, D / 2 + 0.024) }]));

  // ---------- his courses ----------
  const covers = drawnSurface(COVER.px * 3, CELL_H * 2);
  const cell = (i: number): [number, number, number, number] => [(i % 3) / 3, Math.floor(i / 3) / 2, (i % 3 + 1) / 3, (Math.floor(i / 3) + 1) / 2];
  const pages = new THREE.MeshStandardMaterial({ color: 0xf1e7d2, roughness: 0.9 });
  const stands = new THREE.MeshStandardMaterial({ color: 0xd9ab4e, roughness: 0.3, metalness: 0.55 });
  const slots: THREE.Group[] = [];
  let courses: ShopCourse[] = [];
  let pictures: (HTMLImageElement | null)[] = [];
  let taken: number | null = null;

  const paintCover = (ctx: CanvasRenderingContext2D, i: number, title: string, note: string) => {
    const x = (i % 3) * COVER.px;
    const y = Math.floor(i / 3) * CELL_H;
    const w = COVER.px;
    const [cloth, ink] = CLOTH[i % CLOTH.length];
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, CELL_H);
    ctx.clip();
    ctx.fillStyle = cloth;
    ctx.fillRect(x, y, w, CELL_H);
    const picture = pictures[i];
    if (picture) {
      drawCover(ctx, picture, x, y, w, CELL_H * 0.52);
    } else {
      // Rings, as on a record
      ctx.strokeStyle = ink;
      ctx.globalAlpha = 0.2;
      ctx.lineWidth = 7;
      for (let r = 40; r < 420; r += 27) {
        ctx.beginPath();
        ctx.arc(x + w * 0.86, y + 74, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = '#d9ab4e';
    ctx.lineWidth = 6;
    ctx.strokeRect(x + 20, y + 20, w - 40, CELL_H - 40);
    const [big, small] = splitTitle(title);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    let size = 50;
    let lines: string[] = [];
    do {
      ctx.font = `800 ${size}px ${HEADING}`;
      lines = wrap(ctx, big, w - 88, 5);
      size -= 3;
    } while ((lines.length > 4 || lines.some((line) => ctx.measureText(line).width > w - 88)) && size > 26);
    const step = size * 1.16;
    ctx.font = `600 25px ${BODY}`;
    const under = small ? wrap(ctx, small, w - 88, 3) : [];
    const bottom = y + CELL_H - 100;
    under.forEach((line, k) => {
      ctx.fillStyle = ink;
      ctx.fillText(line, x + 44, bottom - (under.length - 1 - k) * 32);
    });
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${size + 3}px ${HEADING}`;
    const base = bottom - under.length * 32 - (under.length ? 18 : 0);
    lines.forEach((line, k) => ctx.fillText(line, x + 44, base - (lines.length - 1 - k) * step));
    ctx.fillStyle = '#f4d482';
    ctx.font = `700 25px ${BODY}`;
    ctx.fillText(note, x + 44, y + CELL_H - 48);
    ctx.restore();
  };

  const paint = () => {
    sign.paint((ctx) => {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f4d482';
      ctx.font = `800 104px ${HEADING}`;
      ctx.fillText('Library', 384, 68);
    });
    covers.paint((ctx) => {
      if (courses.length === 0) paintCover(ctx, 0, 'Courses: New ones land here', 'Mrbiggs717o');
      courses.slice(0, ON_SHELF).forEach((course, i) => paintCover(ctx, i, course.title, 'Mrbiggs717o'));
    });
  };

  const stock = () => {
    slots.splice(0).forEach((slot) => {
      slot.traverse((o: any) => o.geometry?.dispose());
      group.remove(slot);
    });
    const n = Math.max(1, Math.min(ON_SHELF, courses.length));
    for (let i = 0; i < n; i++) {
      const slot = new THREE.Group();
      slot.position.set((i - (n - 1) / 2) * 0.4, boards[2] + 0.045, D / 2 - 0.1);
      slot.rotation.x = -0.13;
      const block = new THREE.Mesh(softBox(COVER.w - 0.012, COVER.h - 0.012, 0.036, 0.004, 1), pages);
      block.position.set(0, COVER.h / 2, -0.022);
      const stand = new THREE.Mesh(softBox(COVER.w * 0.7, 0.014, 0.05, 0.004, 1), stands);
      stand.position.set(0, -0.007, 0.004);
      block.castShadow = true;
      slot.add(block, stand, quads(covers.material, [{ width: COVER.w, height: COVER.h, at: new THREE.Matrix4().makeTranslation(0, COVER.h / 2, 0), crop: cell(i) }]));
      slot.children.forEach((part: THREE.Object3D) => (part.userData.course = i));
      group.add(slot);
      slots.push(slot);
    }
    if (taken !== null) take(taken);
  };

  // ---------- the open one in his hands: pages towards him, cover towards you ----------
  const book = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: 0x0f4f4a, roughness: 0.7 });
  const lines = drawnSurface(256, 340);
  lines.paint((ctx) => {
    ctx.fillStyle = '#f6eedb';
    ctx.fillRect(0, 0, 256, 340);
    ctx.fillStyle = '#b9ac92';
    for (let i = 0; i < 17; i++) ctx.fillRect(26, 34 + i * 16.5, i % 6 === 5 ? 120 : 204, 4);
  });
  [-1, 1].forEach((side) => {
    const half = new THREE.Group();
    half.rotation.y = side * 0.3;
    const board = new THREE.Mesh(softBox(COVER.w * 0.62, COVER.h * 0.62, 0.008, 0.003, 1), cloth);
    board.position.set(side * COVER.w * 0.31, 0, 0);
    board.castShadow = true;
    const leaf = new THREE.Mesh(softBox(COVER.w * 0.59, COVER.h * 0.58, 0.016, 0.005, 1), pages);
    leaf.position.set(side * COVER.w * 0.3, 0, -0.012);
    half.add(board, leaf, quads(lines.material, [{ width: COVER.w * 0.56, height: COVER.h * 0.55, at: new THREE.Matrix4().makeRotationY(Math.PI).setPosition(side * COVER.w * 0.3, 0, -0.0208) }]));
    book.add(half);
  });
  const front = new THREE.Group();
  front.rotation.y = 0.3;
  book.add(front);
  const bookGrip: HandGrip = { left: new THREE.Vector3(-0.19, -0.075, -0.03), right: new THREE.Vector3(0.19, -0.075, -0.03), reads: true };

  function take(index: number | null) {
    taken = index;
    slots.forEach((slot, i) => {
      slot.visible = i !== index;
    });
    front.children.slice().forEach((old: any) => {
      old.geometry.dispose();
      front.remove(old);
    });
    if (index === null) return;
    const i = Math.min(index, ON_SHELF - 1);
    cloth.color.set(CLOTH[i % CLOTH.length][0]);
    front.add(quads(covers.material, [{ width: COVER.w * 0.62, height: COVER.h * 0.62, at: new THREE.Matrix4().makeTranslation(COVER.w * 0.31, 0, 0.0045), crop: cell(i) }]));
  }

  stock();
  paint();
  void siteFonts().then(paint, () => undefined);

  return {
    group,
    book,
    bookGrip,
    take,
    setCourses: (next) => {
      const same = next.length === courses.length && next.every((course, i) => course.itemId === courses[i].itemId && course.title === courses[i].title);
      courses = next;
      if (same) return;
      pictures = [];
      stock();
      paint();
      next.slice(0, ON_SHELF).forEach((course, i) => {
        // Through our own server, because a 3D surface can't show a picture from another site
        const url = course.images?.[0]?.proxyUrl;
        if (!url) return;
        void loadPicture(url).then((picture) => {
          if (courses !== next || !picture) return;
          pictures[i] = picture;
          paint();
        });
      });
    },
  };
}
