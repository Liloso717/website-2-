/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import {
  computeNoteLayout,
  CONTINENT_POLYGONS,
  COUNTRY_BORDER_STENCILS,
  lonLatToSvg,
  placeName,
  polylineToPath,
  ringToPath,
  STATE_BORDER_STENCILS,
  STICKY_PALETTES,
  stopLine,
  SVG_H,
  SVG_W,
  tourStops,
  type StickyNotePin,
} from '../components/worldMapData';
import { EDITORIAL_MONTH_THEMES, toDateKey, type WallCard, type WallSchedule } from '../services/liveSchedule';
import { buildBookingCards, CARD_SHAPE, MAX_CARDS } from './buildBookingCards';
import { gridCrop, quads, type Quad } from './quads';
import { softBox } from './softBox';
import { BODY, drawCover, drawnSurface, fitText, HEADING, loadPicture, siteFonts } from './wallPictures';

// Biggs's Live Calendar and tour map, hung side by side on a wall that faces +Z.
// Same months, days, colours and sticky notes as the Live Calendar page.

const MONO = "ui-monospace, 'SF Mono', Menlo, monospace";

// ---------- Where things go, in metres from the middle of the wall display ----------
const CAL = { x: -0.82, y: 0.08, w: 1.18, h: 1.52 };
// Level with the top of the calendar, so the dates under it end above the floor
const MAP = { x: 0.82, y: 0.24, w: 1.92 };
/** The map's own units to metres */
const UNIT = MAP.w / SVG_W;
const MAP_BAR = 0.17;
const MAP_H = SVG_H * UNIT;
const MAP_TOTAL = MAP_H + MAP_BAR;

// ---------- The calendar page, in pixels ----------
const PAGE_W = 1080;
const PAGE_H = 1400;
const PHOTO_H = 392;
const HEAD_H = 168;
const DAYS_TOP = PHOTO_H + HEAD_H + 66;
const EDGE = 24;
const DAY_W = (PAGE_W - EDGE * 2) / 7;
const TURN = 150;
/** How far down each month's photo to crop, to keep his face in the strip */
const PHOTO_LEAN = [0.29, 0.34, 0.29, 0.5];
const TODAY = { x: PAGE_W - 224, y: PHOTO_H - 92, w: 196, h: 68 };

// ---------- The list of cities under the map ----------
const DATES_H = 0.92;
const DATES_PX = 1600;
const DATES_HEAD = 104;
const DATES_COLS = 2;
const DATES_ROWS = 5;

// ---------- Sticky notes on the map, in the map's units ----------
const NOTE_W = 172;
const NOTE_H = 84;
const NOTE_COLS = 4;
const NOTE_ROWS = 6;
const NOTE_PX = 2;

/** How wide this visitor's own cards are, in metres */
export const CARD_WIDTH = { calendar: 0.205, map: 0.33 };

export type ScheduleTap =
  | { kind: 'day'; dateKey: string }
  | { kind: 'turned' }
  /** A city's note or pin on the map, or its line in the list under it */
  | { kind: 'place'; id: string }
  | { kind: 'map' }
  | null;

export interface ScheduleWallHandle {
  group: THREE.Group;
  calendar: THREE.Object3D;
  map: THREE.Object3D;
  /** The parts that change, which must not be joined with the rest of the house */
  moving: THREE.Object3D[];
  setSchedule: (schedule: WallSchedule) => void;
  /** Circles a day, turning to its month first. Null clears it. */
  showDay: (dateKey: string | null) => void;
  /** What was tapped at this point in the world. Taps on the arrows turn the page. */
  tap: (point: THREE.Vector3) => ScheduleTap;
  /** The city at this point of the map. Null between them, and off the map */
  cityAt: (point: THREE.Vector3) => string | null;
  /** Rings a city's pin and outlines its note. Null clears it */
  showCity: (id: string | null) => void;
  /** Where to look to see a city's pin and note, in the world, and how much of the wall that takes. The whole map for null */
  cityView: (id: string | null, middle: THREE.Vector3) => { wide: number; tall: number };
  /** Keeps a card off the wall until Biggs has put it up. It can be asked before the card exists. */
  holdCard: (id: string) => void;
  /** A copy of the card for him to carry, `width` metres across. Null if there's no such card. */
  copyCard: (id: string, width: number) => THREE.Mesh | null;
  /** Turns the calendar to the card's month. False while the page is still moving. */
  turnToCard: (id: string) => boolean;
  /** Where the card goes on the wall, in the world */
  cardSpot: (id: string, part: 'calendar' | 'map', out: THREE.Object3D) => boolean;
  landCard: (id: string, part: 'calendar' | 'map') => void;
  update: (dt: number) => void;
}

interface Month {
  year: number;
  month: number;
}

const monthOf = (key: string): Month => ({ year: Number(key.slice(0, 4)), month: Number(key.slice(5, 7)) - 1 });
const sameMonth = (a: Month, b: Month) => a.year === b.year && a.month === b.month;
const shiftMonth = ({ year, month }: Month, by: number): Month => {
  const d = new Date(year, month + by, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
};
const themeOf = ({ month }: Month) => EDITORIAL_MONTH_THEMES[month % EDITORIAL_MONTH_THEMES.length];
/** Empty squares before the 1st, days, and rows needed */
const layoutOf = ({ year, month }: Month) => {
  const lead = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const rows = Math.ceil((lead + days) / 7);
  return { lead, days, rows, rowH: (PAGE_H - DAYS_TOP - 18) / rows };
};

export function buildScheduleWall(frame: THREE.Material): ScheduleWallHandle {
  const group = new THREE.Group();
  const calendar = new THREE.Group();
  calendar.position.set(CAL.x, CAL.y, 0);
  const map = new THREE.Group();
  map.position.set(MAP.x, MAP.y, 0);
  group.add(calendar, map);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  // Sleek studio display backing & matte-black vertical rail posts so the calendar and tour map
  // mount cleanly along the open east loft wall without floating on bare glass
  const backingMat = new THREE.MeshStandardMaterial({ color: 0x161a20, roughness: 0.78, metalness: 0.12 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4ad52, roughness: 0.3, metalness: 0.8 });
  add(new THREE.BoxGeometry(3.26, 2.02, 0.024), backingMat, 0.18, -0.02, -0.022, group);
  add(new THREE.BoxGeometry(3.30, 0.026, 0.036), brassMat, 0.18, 1.00, -0.018, group);
  add(new THREE.BoxGeometry(3.30, 0.026, 0.036), brassMat, 0.18, -1.04, -0.018, group);
  [-1.44, 0.18, 1.80].forEach((px) => {
    add(new THREE.BoxGeometry(0.038, 2.94, 0.038), frame, px, 0.16, -0.032, group);
  });

  const now = new Date();
  let schedule: WallSchedule = {
    todayKey: toDateKey(now.getFullYear(), now.getMonth(), now.getDate()),
    noteFor: () => null,
    countFor: () => 0,
    pins: [],
    cards: [],
  };
  let shown = monthOf(schedule.todayKey);
  let circled: string | null = null;

  // =========================================================
  // CALENDAR
  // =========================================================
  const paper = new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.95 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xc9d0d8, roughness: 0.2, metalness: 0.9 });
  add(new THREE.BoxGeometry(CAL.w, CAL.h, 0.02), paper, 0, 0, 0.01, calendar).castShadow = true;
  const page = drawnSurface(PAGE_W, PAGE_H);
  const pageMesh = add(new THREE.PlaneGeometry(CAL.w, CAL.h), page.material, 0, 0, 0.022, calendar);
  // The binder clip it hangs from
  add(softBox(0.46, 0.13, 0.06, 0.014, 2), chrome, 0, CAL.h / 2 - 0.01, 0.034, calendar).castShadow = true;
  add(new THREE.TorusGeometry(0.075, 0.012, 8, 20, Math.PI), chrome, 0, CAL.h / 2 + 0.05, 0.03, calendar);

  // The page being turned: a sheet that bends at the clip
  const ROWS = 18;
  const turning = drawnSurface(PAGE_W, PAGE_H, true);
  const sheetGeo = new THREE.PlaneGeometry(CAL.w, CAL.h, 1, ROWS);
  const sheet = new THREE.Group();
  sheet.position.z = 0.026;
  sheet.visible = false;
  calendar.add(sheet);
  add(sheetGeo, turning.material, 0, 0, 0, sheet);
  const backMat = new THREE.MeshBasicMaterial({ color: 0xf3efe6, side: THREE.BackSide, transparent: true, toneMapped: false });
  add(sheetGeo, backMat, 0, 0, 0, sheet);
  /** 0 lies flat on the wall, 1 is thrown up and over the clip */
  const bendSheet = (t: number) => {
    const pos = sheetGeo.getAttribute('position');
    const step = CAL.h / ROWS;
    let y = CAL.h / 2;
    let z = 0;
    for (let r = 0; r <= ROWS; r++) {
      pos.setY(r * 2, y);
      pos.setY(r * 2 + 1, y);
      pos.setZ(r * 2, z);
      pos.setZ(r * 2 + 1, z);
      const down = r / ROWS;
      const lift = t * 2.5 * Math.min(1, (r + 1) / 5) - Math.sin(t * Math.PI) * down * down * 0.9;
      y -= Math.cos(lift) * step;
      z += Math.sin(lift) * step;
    }
    pos.needsUpdate = true;
    sheetGeo.computeBoundingSphere();
    turning.material.opacity = backMat.opacity = 1 - THREE.MathUtils.smoothstep(t, 0.55, 0.95);
  };

  const photos = new Map<string, HTMLImageElement>();
  const asked = new Set<string>();
  const wantPhoto = (url: string) => {
    if (asked.has(url)) return;
    asked.add(url);
    void loadPicture(url).then((img) => {
      if (!img) return;
      photos.set(url, img);
      paintPage();
    });
  };

  const drawMonth = (ctx: CanvasRenderingContext2D, at: Month) => {
    const theme = themeOf(at);
    const { lead, days, rows, rowH } = layoutOf(at);
    const isThisMonth = sameMonth(at, monthOf(schedule.todayKey));

    // Photo
    ctx.fillStyle = theme.headerBg;
    ctx.fillRect(0, 0, PAGE_W, PHOTO_H);
    const photo = photos.get(theme.photo);
    if (photo) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, PAGE_W, PHOTO_H);
      ctx.clip();
      drawCover(ctx, photo, 0, 0, PAGE_W, PHOTO_H, PHOTO_LEAN[at.month % PHOTO_LEAN.length]);
      ctx.restore();
    }
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    if (!isThisMonth) {
      ctx.fillStyle = '#ee6b20';
      ctx.beginPath();
      ctx.roundRect(TODAY.x, TODAY.y, TODAY.w, TODAY.h, 34);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 36px ${BODY}`;
      ctx.fillText('Today', TODAY.x + TODAY.w / 2, TODAY.y + TODAY.h / 2 + 2);
    }

    // Month, with an arrow at each end
    ctx.fillStyle = theme.headerBg;
    ctx.fillRect(0, PHOTO_H, PAGE_W, HEAD_H);
    const mid = PHOTO_H + HEAD_H / 2;
    [-1, 1].forEach((side) => {
      const x = side < 0 ? 80 : PAGE_W - 80;
      ctx.fillStyle = 'rgba(12,16,22,0.82)';
      ctx.beginPath();
      ctx.arc(x, mid, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 9;
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(x - side * 8, mid - 18);
      ctx.lineTo(x + side * 10, mid);
      ctx.lineTo(x - side * 8, mid + 18);
      ctx.stroke();
    });
    ctx.fillStyle = theme.headerText;
    ctx.font = "700 50px 'Caveat', cursive";
    ctx.fillText('★ Mrbiggs717o ★', PAGE_W / 2, mid - 42);
    ctx.font = `800 68px ${HEADING}`;
    ctx.fillText(
      new Date(at.year, at.month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      PAGE_W / 2,
      mid + 24,
      PAGE_W - 300
    );

    // Days
    ctx.fillStyle = theme.sheetBg;
    ctx.fillRect(0, PHOTO_H + HEAD_H, PAGE_W, PAGE_H);
    ctx.fillStyle = theme.sheetInk;
    ctx.font = `700 31px ${MONO}`;
    ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].forEach((name, i) =>
      ctx.fillText(name, EDGE + DAY_W * (i + 0.5), DAYS_TOP - 30)
    );
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 3;
    ctx.setLineDash([3, 7]);
    for (let r = 0; r < rows; r++) {
      const y = DAYS_TOP + r * rowH - 2;
      ctx.beginPath();
      ctx.moveTo(EDGE, y);
      ctx.lineTo(PAGE_W - EDGE, y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    for (let day = 1; day <= days; day++) {
      const cell = lead + day - 1;
      const x = EDGE + (cell % 7) * DAY_W + 4;
      const y = DAYS_TOP + Math.floor(cell / 7) * rowH + 4;
      const w = DAY_W - 8;
      const h = rowH - 11;
      const key = toDateKey(at.year, at.month, day);
      const isToday = key === schedule.todayKey;
      const isPast = key < schedule.todayKey;
      ctx.fillStyle = isToday ? '#14181f' : `rgba(255,255,255,${isPast ? 0.18 : 0.38})`;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 14);
      ctx.fill();
      ctx.textAlign = 'left';
      ctx.globalAlpha = isPast ? 0.6 : 1;
      ctx.fillStyle = isToday ? '#f7df94' : theme.sheetInk;
      ctx.font = `800 34px ${BODY}`;
      ctx.fillText(String(day), x + 11, y + 23);
      ctx.globalAlpha = 1;
      const count = schedule.countFor(key);
      if (count > 1) {
        ctx.textAlign = 'right';
        ctx.font = `800 24px ${MONO}`;
        ctx.fillText(`+${count - 1}`, x + w - 9, y + 23);
      }

      const note = schedule.noteFor(key);
      if (note) {
        const nw = w - 12;
        const nh = h - 50;
        ctx.save();
        ctx.translate(x + w / 2, y + 43 + nh / 2);
        ctx.rotate((((day * 5) % 5) - 2) * 0.012);
        ctx.shadowColor = 'rgba(0,0,0,0.3)';
        ctx.shadowBlur = 7;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = note.bg;
        ctx.fillRect(-nw / 2, -nh / 2, nw, nh);
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = note.border;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(-nw / 2, -nh / 2, nw, nh);
        ctx.fillStyle = note.fold;
        ctx.beginPath();
        ctx.moveTo(nw / 2 - 17, nh / 2);
        ctx.lineTo(nw / 2, nh / 2 - 17);
        ctx.lineTo(nw / 2, nh / 2);
        ctx.fill();
        ctx.fillStyle = note.ink;
        ctx.textAlign = 'left';
        ctx.font = `800 29px ${BODY}`;
        const lines: string[] = [];
        if (note.subText) {
          // As many whole words as fit on two lines
          ctx.font = `700 23px ${BODY}`;
          const words = note.subText.replace(/^The W Club Live Tour — /, '').split(/\s+/);
          let line = '';
          words.forEach((word) => {
            const next = line ? `${line} ${word}` : word;
            if (line && ctx.measureText(next).width > nw - 14) {
              lines.push(line);
              line = word;
            } else line = next;
          });
          lines.push(line);
          const room = nh > 82 ? 2 : 1;
          if (lines.length > room) lines[room - 1] = `${lines[room - 1]}…`;
          lines.length = Math.min(lines.length, room);
        }
        const tall = 29 + lines.length * 25;
        let ty = -tall / 2 + 15;
        ctx.font = `800 29px ${BODY}`;
        ctx.fillText(fitText(ctx, note.topTag, nw - 12), -nw / 2 + 8, ty);
        ctx.font = `700 23px ${BODY}`;
        lines.forEach((text) => {
          ty += 25;
          ctx.fillText(fitText(ctx, text, nw - 12), -nw / 2 + 8, ty);
        });
        ctx.restore();
      }
      if (key === circled) {
        ctx.strokeStyle = '#d3202f';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h / 2, w * 0.56, h * 0.55, -0.06, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  };

  let turn: { from: number; to: number; t: number; after?: () => void } | null = null;
  function paintPage() {
    if (turn) return; // it's painted once the page has landed
    wantPhoto(themeOf(shown).photo);
    page.paint((ctx) => drawMonth(ctx, shown));
    showCards();
  }

  const turnTo = (next: Month) => {
    if (turn || sameMonth(next, shown)) return;
    const forward = next.year * 12 + next.month > shown.year * 12 + shown.month;
    wantPhoto(themeOf(next).photo);
    const old = shown;
    shown = next;
    // Forward throws this month over the clip. Back brings the earlier one down on top of it.
    turning.paint((ctx) => drawMonth(ctx, forward ? old : next));
    if (forward) page.paint((ctx) => drawMonth(ctx, next));
    turn = { from: forward ? 0 : 1, to: forward ? 1 : 0, t: 0 };
    bendSheet(turn.from);
    sheet.visible = true;
    showCards();
  };

  // =========================================================
  // TOUR MAP
  // =========================================================
  add(softBox(MAP.w + 0.09, MAP_TOTAL + 0.09, 0.05, 0.012, 2), frame, 0, 0, 0.025, map).castShadow = true;
  const PX = 1600 / SVG_W;
  const BAR_PX = Math.round((MAP_BAR / UNIT) * PX);
  const board = drawnSurface(1600, Math.round(SVG_H * PX) + BAR_PX);
  add(new THREE.PlaneGeometry(MAP.w, MAP_TOTAL), board.material, 0, 0, 0.0515, map);

  // ---------- every city and its dates, written out under the map ----------
  const datesY = -MAP_TOTAL / 2 - 0.09 - DATES_H / 2;
  add(softBox(MAP.w + 0.09, DATES_H + 0.06, 0.04, 0.012, 2), frame, 0, datesY, 0.02, map).castShadow = true;
  const datesBoard = drawnSurface(DATES_PX, Math.round((DATES_PX * DATES_H) / MAP.w));
  add(new THREE.PlaneGeometry(MAP.w, DATES_H), datesBoard.material, 0, datesY, 0.0415, map);
  let listed: StickyNotePin[] = [];
  const paintDates = () => {
    listed = tourStops(schedule.pins).slice(0, DATES_COLS * DATES_ROWS);
    datesBoard.paint((ctx, width, height) => {
      const k = width / DATES_PX;
      ctx.scale(k, k);
      const [w, h] = [width / k, height / k];
      ctx.fillStyle = '#efece4';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#1a1815';
      ctx.fillRect(0, 0, w, DATES_HEAD);
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 50px ${HEADING}`;
      ctx.fillText('Cities and dates', 34, DATES_HEAD / 2 + 2);
      const cellW = w / DATES_COLS;
      const cellH = (h - DATES_HEAD) / DATES_ROWS;
      listed.forEach((pin, i) => {
        const x = (i % DATES_COLS) * cellW;
        const y = DATES_HEAD + Math.floor(i / DATES_COLS) * cellH;
        ctx.fillStyle = 'rgba(26,24,21,0.14)';
        if (i >= DATES_COLS) ctx.fillRect(x + 28, y, cellW - 56, 2);
        ctx.fillStyle = STICKY_PALETTES[pin.tone].borderHex;
        ctx.beginPath();
        ctx.arc(x + 52, y + cellH * 0.36, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1a1815';
        ctx.font = `800 46px ${BODY}`;
        ctx.fillText(fitText(ctx, placeName(pin), cellW - 120), x + 88, y + cellH * 0.36);
        ctx.fillStyle = '#5b5346';
        ctx.font = `600 37px ${BODY}`;
        ctx.fillText(fitText(ctx, stopLine(pin), cellW - 120), x + 88, y + cellH * 0.72);
      });
      if (listed.length > 0) return;
      ctx.fillStyle = '#5b5346';
      ctx.font = `600 44px ${BODY}`;
      ctx.fillText('No dates yet. Ask for your city.', 40, DATES_HEAD + cellH / 2);
    });
  };

  const notesPrint = drawnSurface(NOTE_COLS * NOTE_W * NOTE_PX, NOTE_ROWS * NOTE_H * NOTE_PX);
  notesPrint.material.side = THREE.DoubleSide;
  let notesMesh = quads(notesPrint.material, []);
  const pinMat = new THREE.MeshStandardMaterial({ color: 0xc81e2e, roughness: 0.25, metalness: 0.05 });
  const pinHeads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), pinMat, NOTE_COLS * NOTE_ROWS * 2);
  pinHeads.count = 0;
  pinHeads.frustumCulled = false;
  const mapNotes = new THREE.Group();
  mapNotes.add(notesMesh, pinHeads);
  map.add(mapNotes);

  // Round the city that's being looked at
  const picked = new THREE.Group();
  picked.visible = false;
  const pickedMat = new THREE.MeshBasicMaterial({ color: 0xff7a1a, side: THREE.DoubleSide });
  const pickedRing = new THREE.Mesh(new THREE.RingGeometry(0.024, 0.034, 36), pickedMat);
  const pickedEdge = new THREE.Mesh(new THREE.PlaneGeometry(NOTE_W * UNIT + 0.03, NOTE_H * UNIT + 0.03), pickedMat);
  pickedEdge.matrixAutoUpdate = false;
  picked.add(pickedRing, pickedEdge);
  map.add(picked);
  let pickedCity: string | null = null;
  let pickedFor = 0;

  /** Map units to metres on the map */
  const toMap = (x: number, y: number) => ({ x: (x - SVG_W / 2) * UNIT, y: MAP_TOTAL / 2 - MAP_BAR - y * UNIT });
  const land = CONTINENT_POLYGONS.map((p) => new Path2D(ringToPath(p.ring)));
  const borders = COUNTRY_BORDER_STENCILS.map((line) => new Path2D(polylineToPath(line)));
  const states = STATE_BORDER_STENCILS.map((line) => new Path2D(polylineToPath(line)));
  /** Notes as they hang now, the last one on top */
  let hung: { id: string; x: number; y: number; pin: { x: number; y: number }; at?: THREE.Matrix4 }[] = [];
  const markCity = () => {
    const note = hung.find((n) => n.id === pickedCity);
    picked.visible = Boolean(note);
    if (!note) return;
    const pin = toMap(note.pin.x, note.pin.y);
    pickedRing.position.set(pin.x, pin.y, 0.0605);
    pickedEdge.visible = Boolean(note.at);
    if (!note.at) return;
    pickedEdge.matrix.copy(note.at).multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.0004));
  };
  const cityNear = (x: number, y: number, reach: number) =>
    [...hung].reverse().find((n) => x > n.x - 4 && x < n.x + NOTE_W + 4 && y > n.y - 4 && y < n.y + NOTE_H + 4) ??
    [...hung].sort((a, b) => Math.hypot(x - a.pin.x, y - a.pin.y) - Math.hypot(x - b.pin.x, y - b.pin.y)).find((n) => Math.hypot(x - n.pin.x, y - n.pin.y) < reach);
  /** The city at a spot on the map or the list under it, in metres from the middle of the map */
  const cityOn = (x: number, y: number, reach: number): string | null => {
    const below = datesY + DATES_H / 2 - y;
    if (below > 0) {
      const headH = (DATES_HEAD / DATES_PX) * MAP.w;
      const row = Math.floor((below - headH) / ((DATES_H - headH) / DATES_ROWS));
      const col = THREE.MathUtils.clamp(Math.floor((x / MAP.w + 0.5) * DATES_COLS), 0, DATES_COLS - 1);
      return (row < 0 ? undefined : listed[row * DATES_COLS + col])?.id ?? null;
    }
    return cityNear(x / UNIT + SVG_W / 2, (MAP_TOTAL / 2 - MAP_BAR - y) / UNIT, reach)?.id || null;
  };

  // This visitor's own cards. The ones Biggs is still carrying aren't up yet.
  const cardMaker = buildBookingCards();
  const held = { calendar: new Set<string>(), map: new Set<string>() };
  const dayCards = new THREE.Group();
  calendar.add(dayCards);
  const mapCards = new THREE.Group();
  map.add(mapCards);
  const cardPins = new THREE.SphereGeometry(0.011, 12, 8);
  let cards: WallCard[] = [];
  const mapSpots = new Map<string, { x: number; y: number }>();
  const spot = new THREE.Object3D();
  const placeOnDay = (card: WallCard, i: number, out: THREE.Object3D) => {
    const at = monthOf(card.dateKey);
    const { lead, rowH } = layoutOf(at);
    const cell = lead + Number(card.dateKey.slice(8, 10)) - 1;
    // Low in the square, so the day's number still shows. More on the same day fan out.
    const same = cards.slice(0, i).filter((other) => other.dateKey === card.dateKey).length;
    const x = EDGE + ((cell % 7) + 0.5) * DAY_W + same * 13;
    const y = DAYS_TOP + (Math.floor(cell / 7) + 0.6) * rowH + same * 13;
    out.position.set((x / PAGE_W - 0.5) * CAL.w, (0.5 - y / PAGE_H) * CAL.h, 0.032 + same * 0.004);
    out.rotation.set(-0.06, 0, ((i % 3) - 1) * 0.05 + 0.03);
  };
  const placeOnMap = (card: WallCard, i: number, out: THREE.Object3D) => {
    const at = mapSpots.get(card.id) ?? { x: SVG_W / 2, y: SVG_H / 2 };
    const mid = toMap(at.x + NOTE_W / 2, at.y + NOTE_H / 2);
    out.position.set(mid.x, mid.y, 0.086 + i * 0.004);
    out.rotation.set(-0.07, 0, ((i % 3) - 1) * 0.045 + 0.03);
  };
  const hangCards = () => {
    ([
      [dayCards, 'calendar', placeOnDay],
      [mapCards, 'map', placeOnMap],
    ] as const).forEach(([to, part, place]) => {
      to.children.slice().forEach((child: THREE.Object3D) => {
        to.remove(child);
        (child.children[0] as THREE.Mesh).geometry.dispose();
      });
      cards.forEach((card, i) => {
        const holder = new THREE.Group();
        const mesh = cardMaker.make(i, CARD_WIDTH[part]);
        const head = new THREE.Mesh(cardPins, pinMat);
        head.position.set(0, CARD_WIDTH[part] / CARD_SHAPE / 2 - 0.014, 0.008);
        holder.add(mesh, head);
        holder.userData.card = card;
        place(card, i, holder);
        to.add(holder);
      });
    });
    showCards();
  };
  function showCards() {
    dayCards.children.forEach((holder: THREE.Object3D) => {
      const card = holder.userData.card as WallCard;
      holder.visible = !turn && !held.calendar.has(card.id) && sameMonth(monthOf(card.dateKey), shown);
    });
    mapCards.children.forEach((holder: THREE.Object3D) => {
      holder.visible = !held.map.has((holder.userData.card as WallCard).id);
    });
  }
  const cardIndex = (id: string) => cards.findIndex((card) => card.id === id);

  const paintMap = () => {
    const pins: StickyNotePin[] = schedule.pins.slice(0, NOTE_COLS * NOTE_ROWS - cards.length);
    // The cards need room as well
    const spots = computeNoteLayout([...pins, ...cards.map((card) => ({ ...card, id: `card-${card.id}` }))], NOTE_W, NOTE_H);
    mapSpots.clear();
    cards.forEach((card) => mapSpots.set(card.id, spots.get(`card-${card.id}`)!));
    hung = pins.map((pin) => {
      const at = spots.get(pin.id)!;
      return { id: pin.id, x: at.x, y: at.y, pin: lonLatToSvg(pin.lon, pin.lat) };
    });
    const up = cards.filter((card) => !held.map.has(card.id));
    const strung = [...hung, ...up.map((card) => ({ id: card.opens, ...mapSpots.get(card.id)!, pin: lonLatToSvg(card.lon, card.lat) }))];

    board.paint((ctx, width) => {
      ctx.fillStyle = '#1a1815';
      ctx.fillRect(0, 0, width, BAR_PX);
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 54px ${HEADING}`;
      ctx.fillText('Tour Map · Book Me', 34, BAR_PX / 2 + 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#e2c59b';
      ctx.font = `700 38px ${BODY}`;
      const booked = pins.filter((p) => p.tone === 'confirmed' || p.tone === 'pending').length;
      ctx.fillText(
        pins.length ? `${pins.length} cities${booked ? `, ${booked} booked` : ''}` : 'Tap a city to book',
        width - 34,
        BAR_PX / 2 + 2
      );
      ctx.textAlign = 'left';

      ctx.translate(0, BAR_PX);
      ctx.scale(PX, PX);
      const linen = ctx.createRadialGradient(SVG_W / 2, SVG_H * 0.48, 0, SVG_W / 2, SVG_H * 0.48, SVG_W * 0.6);
      linen.addColorStop(0, '#efece4');
      linen.addColorStop(1, '#dcd7cb');
      ctx.fillStyle = linen;
      ctx.fillRect(0, 0, SVG_W, SVG_H);
      ctx.save();
      ctx.shadowColor = 'rgba(28,30,34,0.35)';
      ctx.shadowBlur = 9;
      ctx.shadowOffsetX = 4;
      ctx.shadowOffsetY = 7;
      ctx.fillStyle = '#b9bec5';
      land.forEach((path) => ctx.fill(path));
      ctx.restore();
      ctx.lineJoin = ctx.lineCap = 'round';
      ctx.strokeStyle = '#242830';
      ctx.lineWidth = 1.45;
      land.forEach((path) => ctx.stroke(path));
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = 0.78;
      states.forEach((path) => ctx.stroke(path));
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 1.15;
      borders.forEach((path) => ctx.stroke(path));
      ctx.globalAlpha = 1;

      // Threads from each city to its note, and the notes' shadows
      ctx.strokeStyle = '#b91c2c';
      ctx.lineWidth = 1.6;
      strung.forEach(({ x, y, pin }) => {
        ctx.beginPath();
        ctx.moveTo(pin.x, pin.y);
        ctx.quadraticCurveTo((pin.x + x + NOTE_W / 2) / 2, (pin.y + y + 7) / 2 + 12, x + NOTE_W / 2, y + 7);
        ctx.stroke();
      });
      ctx.shadowColor = 'rgba(20,19,17,0.5)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 9;
      ctx.fillStyle = 'rgba(20,19,17,0.25)';
      hung.forEach(({ x, y }) => ctx.fillRect(x + 4, y + 4, NOTE_W - 8, NOTE_H - 6));
    });

    notesPrint.paint((ctx) => {
      ctx.scale(NOTE_PX, NOTE_PX);
      ctx.textBaseline = 'alphabetic';
      pins.forEach((pin, i) => {
        const ink = STICKY_PALETTES[pin.tone];
        ctx.save();
        ctx.translate((i % NOTE_COLS) * NOTE_W, Math.floor(i / NOTE_COLS) * NOTE_H);
        ctx.fillStyle = ink.paperHex;
        ctx.fillRect(0, 0, NOTE_W, NOTE_H);
        ctx.fillStyle = 'rgba(255,255,255,0.36)';
        ctx.fillRect(0, 0, NOTE_W, 17);
        ctx.strokeStyle = ink.borderHex;
        ctx.lineWidth = 3;
        ctx.strokeRect(1, 1, NOTE_W - 2, NOTE_H - 2);
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.beginPath();
        ctx.moveTo(NOTE_W - 15, NOTE_H);
        ctx.lineTo(NOTE_W, NOTE_H - 15);
        ctx.lineTo(NOTE_W, NOTE_H);
        ctx.fill();
        ctx.fillStyle = ink.inkHex;
        ctx.font = `800 27px ${BODY}`;
        // Long names get a little smaller before they get cut
        const size = Math.max(21, Math.min(27, (27 * (NOTE_W - 20)) / ctx.measureText(pin.shortCity).width));
        ctx.font = `800 ${size}px ${BODY}`;
        ctx.fillText(fitText(ctx, pin.shortCity, NOTE_W - 18), 10, 45);
        ctx.fillStyle = ink.mutedInkHex;
        ctx.font = `700 18.5px ${BODY}`;
        ctx.fillText(fitText(ctx, pin.dateLabel, NOTE_W - 18), 10, 70);
        ctx.restore();
      });
    });

    const place = new THREE.Matrix4();
    const turnBy = new THREE.Matrix4();
    const list: Quad[] = hung.map(({ x, y }, i) => {
      const mid = toMap(x + NOTE_W / 2, y + NOTE_H / 2);
      // Held at the top by its pin, so the bottom stands a little off the wall
      place.makeTranslation(mid.x, mid.y, 0.066 + i * 0.0006);
      place.multiply(turnBy.makeRotationZ(THREE.MathUtils.degToRad(-pins[i].tiltDeg * 0.7)));
      place.multiply(turnBy.makeRotationX(-0.09));
      hung[i].at = place.clone();
      return { width: NOTE_W * UNIT, height: NOTE_H * UNIT, at: place.clone(), crop: gridCrop(i, NOTE_COLS, NOTE_ROWS) };
    });
    mapNotes.remove(notesMesh);
    notesMesh.geometry.dispose();
    notesMesh = quads(notesPrint.material, list);
    mapNotes.add(notesMesh);

    const head = new THREE.Matrix4();
    strung.forEach(({ x, y, pin }, i) => {
      const a = toMap(pin.x, pin.y);
      const b = toMap(x + NOTE_W / 2, y + 8);
      pinHeads.setMatrixAt(i * 2, head.makeScale(0.013, 0.013, 0.013).setPosition(a.x, a.y, 0.058));
      pinHeads.setMatrixAt(i * 2 + 1, head.makeScale(0.012, 0.012, 0.012).setPosition(b.x, b.y, 0.074 + i * 0.0006));
    });
    pinHeads.count = strung.length * 2;
    pinHeads.instanceMatrix.needsUpdate = true;
    hung = strung; // cards can be tapped like the notes
    markCity();
    hangCards();
  };

  paintPage();
  paintMap();
  paintDates();
  const paintCards = () => cardMaker.paint(cards);
  void siteFonts()
    .then(() => document.fonts?.load?.("700 50px 'Caveat'"))
    .catch(() => undefined)
    .then(() => {
      paintPage();
      paintMap();
      paintDates();
      paintCards();
    });

  const at = new THREE.Vector3();
  return {
    group,
    calendar,
    map,
    moving: [pageMesh, sheet, mapNotes, picked, dayCards, mapCards],
    setSchedule: (next) => {
      const newCards = JSON.stringify(next.cards.slice(0, MAX_CARDS)) !== JSON.stringify(cards);
      const newPins = newCards || JSON.stringify(next.pins) !== JSON.stringify(schedule.pins);
      schedule = next;
      if (newCards) {
        cards = next.cards.slice(0, MAX_CARDS);
        paintCards();
      }
      paintPage();
      if (newPins) {
        paintMap();
        paintDates();
      }
    },
    showDay: (dateKey) => {
      if (dateKey === circled) return;
      circled = dateKey;
      if (dateKey && !turn && !sameMonth(monthOf(dateKey), shown)) turnTo(monthOf(dateKey));
      else paintPage();
    },
    tap: (point) => {
      at.copy(point);
      group.worldToLocal(at);
      if (at.x < (CAL.x + CAL.w / 2 + MAP.x - MAP.w / 2) / 2) {
        if (turn) return null;
        const x = ((at.x - CAL.x) / CAL.w + 0.5) * PAGE_W;
        const y = (0.5 - (at.y - CAL.y) / CAL.h) * PAGE_H;
        if (y < PHOTO_H) {
          const today = monthOf(schedule.todayKey);
          if (sameMonth(shown, today)) return null;
          turnTo(today);
          return { kind: 'turned' };
        }
        if (y < PHOTO_H + HEAD_H) {
          if (x > TURN && x < PAGE_W - TURN) return null;
          turnTo(shiftMonth(shown, x <= TURN ? -1 : 1));
          return { kind: 'turned' };
        }
        const { lead, days, rowH } = layoutOf(shown);
        if (y < DAYS_TOP) return null;
        const col = THREE.MathUtils.clamp(Math.floor((x - EDGE) / DAY_W), 0, 6);
        const day = Math.floor((y - DAYS_TOP) / rowH) * 7 + col - lead + 1;
        if (day < 1 || day > days) return null;
        return { kind: 'day', dateKey: toDateKey(shown.year, shown.month, day) };
      }
      const id = cityOn(at.x - MAP.x, at.y - MAP.y, 40);
      return id ? { kind: 'place', id } : { kind: 'map' };
    },
    cityAt: (point) => {
      map.worldToLocal(at.copy(point));
      return Math.abs(at.x) > MAP.w / 2 + 0.05 ? null : cityOn(at.x, at.y, 60);
    },
    showCity: (id) => {
      pickedCity = id;
      pickedFor = 0;
      markCity();
    },
    cityView: (id, middle) => {
      const note = hung.find((n) => n.id === id);
      if (!note) {
        middle.set(0, 0, 0.05);
        map.localToWorld(middle);
        return { wide: MAP.w + 0.1, tall: MAP_TOTAL + 0.1 };
      }
      const from = toMap(Math.min(note.x, note.pin.x), Math.min(note.y, note.pin.y));
      const to = toMap(Math.max(note.x + NOTE_W, note.pin.x), Math.max(note.y + NOTE_H, note.pin.y));
      const wide = Math.max(1.05, to.x - from.x + 0.22);
      const tall = Math.max(0.6, from.y - to.y + 0.2);
      // Not past the edges of the map
      const [reachX, reachY] = [(MAP.w - wide) / 2, (MAP_TOTAL - tall) / 2];
      middle.set(
        reachX > 0 ? THREE.MathUtils.clamp((from.x + to.x) / 2, -reachX, reachX) : 0,
        reachY > 0 ? THREE.MathUtils.clamp((from.y + to.y) / 2, -reachY, reachY) : 0,
        0.05
      );
      map.localToWorld(middle);
      return { wide, tall };
    },
    holdCard: (id) => {
      held.calendar.add(id);
      held.map.add(id);
      if (cardIndex(id) >= 0) paintMap();
    },
    copyCard: (id, width) => {
      const i = cardIndex(id);
      return i < 0 ? null : cardMaker.make(i, width);
    },
    turnToCard: (id) => {
      const card = cards[cardIndex(id)];
      if (card && !turn && !sameMonth(monthOf(card.dateKey), shown)) turnTo(monthOf(card.dateKey));
      return !turn;
    },
    cardSpot: (id, part, out) => {
      const i = cardIndex(id);
      if (i < 0) return false;
      const parent = part === 'calendar' ? calendar : map;
      (part === 'calendar' ? placeOnDay : placeOnMap)(cards[i], i, spot);
      spot.updateMatrix();
      parent.updateWorldMatrix(true, false);
      out.matrix.multiplyMatrices(parent.matrixWorld, spot.matrix).decompose(out.position, out.quaternion, out.scale);
      return true;
    },
    landCard: (id, part) => {
      if (!held[part].delete(id)) return;
      if (part === 'map') paintMap();
      else showCards();
    },
    update: (dt) => {
      if (picked.visible) {
        pickedFor += dt;
        pickedRing.scale.setScalar(1.12 + Math.sin(pickedFor * 4.6) * 0.2);
      }
      if (!turn) return;
      turn.t = Math.min(1, turn.t + dt / 0.75);
      const ease = turn.t * turn.t * (3 - 2 * turn.t);
      bendSheet(turn.from + (turn.to - turn.from) * ease);
      if (turn.t < 1) return;
      turn = null;
      paintPage();
      sheet.visible = false;
      // Turned past the day that's open while the page was moving
      if (circled && !sameMonth(monthOf(circled), shown)) turnTo(monthOf(circled));
    },
  };
}
