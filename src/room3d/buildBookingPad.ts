/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { softBox } from './softBox';

/**
 * Biggs's clipboard for taking down a booking. Whatever is handed to `setNotes` gets written out
 * by hand, stroke by stroke, behind the tip of his pen. Changed answers are rubbed out back
 * to where they differ, then written again.
 */
export interface BookingNote {
  label: string;
  text: string;
}

export interface BookingPadHandle {
  group: THREE.Group;
  /** Where his hands go, in the clipboard's own space, with the page facing him. He's left-handed: `right` in there is his left hand, and moves with the pen. */
  grip: { left: THREE.Vector3; right: THREE.Vector3; penAt: number };
  /** How high up the page the line he's on is, in the clipboard's own space */
  lineY: () => number;
  setNotes: (notes: BookingNote[], sent: boolean) => void;
  /** The board takes the colour of the card they've picked */
  setColor: (hex: string) => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

const PAGE_W = 0.34;
const PAGE_H = 0.42;
const PX_W = 512;
const PX_H = 632;
const LEFT = 30;
const FIRST_LINE = 150;
const LINE_GAP = 92;
/** An unhurried hand. He speeds up when he falls behind, so he's never more than a moment late. */
const LETTERS_PER_SECOND = 7;
const FASTEST = 30;
/** Drawing the page again costs a phone, so the ink catches up with the pen this often */
const REDRAW_EVERY = 0.045;
/** He keeps the pen by the last word this long, in case there's more coming */
const LINGER = 1.8;
/** Which way the pen leans: out of the page and back into his hand */
const PEN_LEAN = new THREE.Vector3(-0.46, -0.4, 0.8).normalize();

const ink = (px: number) => `700 ${px}px Caveat, "Bradley Hand", "Segoe Print", cursive`;
const print = (px: number) => `800 ${px}px Inter, "Helvetica Neue", Arial, sans-serif`;

export function buildBookingPad(): BookingPadHandle {
  const group = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = group) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    to.add(m);
    return m;
  };
  const gold = new THREE.MeshStandardMaterial({ color: 0xd8b15a, roughness: 0.25, metalness: 0.88 });
  const board = new THREE.MeshStandardMaterial({ color: 0x17757a, roughness: 0.5 });
  add(softBox(PAGE_W + 0.03, PAGE_H + 0.04, 0.012, 0.006), board, 0, 0, -0.008).castShadow = true;
  add(softBox(0.12, 0.03, 0.016, 0.006), gold, 0, PAGE_H / 2 + 0.004, 0.006);

  const canvas = document.createElement('canvas');
  canvas.width = PX_W;
  canvas.height = PX_H;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const page = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: 0.3,
    roughness: 0.85,
  });
  page.addEventListener('dispose', () => tex.dispose());
  add(new THREE.PlaneGeometry(PAGE_W, PAGE_H), page, 0, -0.004, 0.0005);

  // Pen, standing on its tip so it can be placed right on the ink
  const barrel = new THREE.MeshStandardMaterial({ color: 0x16337a, roughness: 0.3 });
  const pen = new THREE.Group();
  add(new THREE.CylinderGeometry(0.0075, 0.0075, 0.13, 12), barrel, 0, 0.087, 0, pen).castShadow = true;
  add(new THREE.ConeGeometry(0.0075, 0.022, 12), gold, 0, 0.011, 0, pen).rotation.x = Math.PI;
  add(new THREE.CylinderGeometry(0.0083, 0.0083, 0.016, 12), gold, 0, 0.158, 0, pen);
  pen.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), PEN_LEAN);
  group.add(pen);

  let color = '#17757a';
  let notes: BookingNote[] = [];
  let written: string[] = [];
  let sent = false;
  /** How far through the next letter the pen is, from 0 to 1 */
  let letter = 0;
  let writing = -1;
  let lastLine = 0;
  let resting = 9;
  let redrawIn = 0;
  let inkDry = true;
  const tip = new THREE.Vector3(0.09, -0.13, 0.03);
  const goal = tip.clone();
  const grip = { left: new THREE.Vector3(PAGE_W / 2 + 0.012, -0.05, 0), right: new THREE.Vector3(-0.1, -0.05, 0.1), penAt: 0 };

  /** Handwriting size that fits the line */
  const inkSize = (text: string) => {
    if (!ctx) return 60;
    ctx.font = ink(64);
    const w = ctx.measureText(text).width;
    return Math.max(30, Math.min(64, (64 * (PX_W - LEFT * 2)) / Math.max(1, w)));
  };

  const draw = () => {
    if (!ctx) return;
    ctx.fillStyle = '#fbf6e9';
    ctx.fillRect(0, 0, PX_W, PX_H);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, PX_W, 74);
    ctx.fillStyle = '#ffffff';
    ctx.font = print(34);
    ctx.fillText('Book Biggs', LEFT, 52);
    notes.forEach((note, i) => {
      const y = FIRST_LINE + i * LINE_GAP;
      ctx.fillStyle = '#8a8171';
      ctx.font = print(19);
      ctx.fillText(note.label, LEFT, y - 48);
      ctx.fillStyle = '#cfc5ae';
      ctx.fillRect(LEFT, y + 14, PX_W - LEFT * 2, 2.5);
      ctx.fillStyle = '#16337a';
      ctx.font = ink(inkSize(note.text || written[i]));
      ctx.fillText(written[i], LEFT, y + 2);
      if (i === writing && letter > 0) {
        // The letter under the pen, as far as he's got with it
        const from = LEFT + ctx.measureText(written[i]).width;
        const next = note.text.slice(0, written[i].length + 1);
        ctx.save();
        ctx.beginPath();
        ctx.rect(from, y - 60, (LEFT + ctx.measureText(next).width - from) * letter, 84);
        ctx.clip();
        ctx.fillText(next, LEFT, y + 2);
        ctx.restore();
      }
    });
    if (sent) {
      ctx.save();
      ctx.translate(PX_W - 128, PX_H - 74);
      ctx.rotate(-0.2);
      ctx.strokeStyle = '#1c9a55';
      ctx.fillStyle = '#1c9a55';
      ctx.lineWidth = 7;
      ctx.strokeRect(-98, -40, 196, 78);
      ctx.textAlign = 'center';
      ctx.font = print(46);
      ctx.fillText('SENT', 0, 17);
      ctx.restore();
    }
    tex.needsUpdate = true;
  };

  const lineAt = (i: number) => (0.5 - (FIRST_LINE + i * LINE_GAP) / PX_H) * PAGE_H - 0.004;

  /** Puts the pen on the ink: up and down through the letter being written, or just past the last one */
  const aimAt = (i: number, lifted: number) => {
    if (!ctx) return;
    const text = notes[i].text;
    const size = inkSize(text);
    ctx.font = ink(size);
    const done = ctx.measureText(written[i]).width;
    const next = ctx.measureText(text.slice(0, written[i].length + 1)).width;
    const x = LEFT + done + (next - done) * letter + (lifted ? 14 : 0);
    // Two strokes to a letter, tall ones for tall letters
    const char = text[written[i].length] ?? '';
    const tall = /[A-Z0-9bdfhklt]/.test(char) ? 0.62 : /\s/.test(char) ? 0 : 0.36;
    const stroke = lifted ? 0.2 : tall * (0.5 - 0.5 * Math.cos(letter * Math.PI * 4));
    goal.set((x / PX_W - 0.5) * PAGE_W, lineAt(i) + (stroke * size * PAGE_H) / PX_H, 0.002 + lifted);
  };

  draw();
  // Redraw once the handwriting font has arrived
  void document.fonts?.load?.(ink(64)).then(draw, () => undefined);

  return {
    group,
    grip,
    setNotes: (next, isSent) => {
      const justSent = isSent !== sent;
      sent = isSent;
      written = next.map((note, i) => {
        const had = written[i] ?? '';
        let same = 0;
        while (same < had.length && had[same] === note.text[same]) same++;
        return had.slice(0, same);
      });
      const changed = justSent || next.length !== notes.length || next.some((n, i) => n.text !== notes[i]?.text);
      notes = next;
      // Go on with the line being typed right now, or the first one still to write
      if (writing < 0 || !notes[writing] || written[writing] === notes[writing].text) {
        writing = notes.findIndex((n, i) => written[i] !== n.text);
      }
      if (changed) {
        letter = 0;
        draw();
      }
    },
    setColor: (hex) => {
      if (hex === color) return;
      color = hex;
      board.color.set(hex);
      draw();
    },
    lineY: () => lineAt(writing >= 0 ? writing : lastLine),
    update: (dt, elapsed) => {
      if (writing >= 0) {
        const behind = notes.reduce((sum, n, i) => sum + Math.max(0, n.text.length - (written[i] ?? '').length), 0);
        aimAt(writing, 0);
        // The pen has to get there before any ink does
        const reached = Math.hypot(goal.x - tip.x, goal.y - tip.y) < 0.035;
        if (reached) letter += dt * Math.min(FASTEST, LETTERS_PER_SECOND + behind * 0.9);
        resting = 0;
        lastLine = writing;
        inkDry = false;
        while (writing >= 0 && letter >= 1) {
          letter -= 1;
          const full = notes[writing].text;
          written[writing] = full.slice(0, written[writing].length + 1);
          if (written[writing] === full) {
            letter = 0;
            lastLine = writing;
            writing = notes.findIndex((n, i) => written[i] !== n.text);
          }
        }
      }
      redrawIn -= dt;
      if (!inkDry && redrawIn <= 0) {
        redrawIn = REDRAW_EVERY;
        inkDry = writing < 0;
        draw();
      }
      const busy = writing >= 0;
      if (busy) {
        aimAt(writing, 0);
      } else {
        letter = 0;
        resting += dt;
        if (resting < LINGER && notes[lastLine]?.text) aimAt(lastLine, 0.012 + Math.sin(elapsed * 3) * 0.002);
        // Between answers, hand and pen wait beside the page so everything can be read
        else goal.set(-PAGE_W / 2 + 0.012, -0.12, 0.02);
      }
      const gap = Math.hypot(goal.x - tip.x, goal.y - tip.y);
      // Lifts off the paper to move, comes down to write
      if (gap > 0.03) goal.z += 0.022;
      tip.lerp(goal, Math.min(1, dt * (busy && gap < 0.03 ? 34 : 9)));
      pen.position.copy(tip);
      // His palm stays under the line, so his fingertips meet the pen and his own hand doesn't hide the ink
      grip.right.set(tip.x - 0.088, tip.y - 0.062, tip.z + 0.05);
      grip.penAt = Math.min(1, Math.max(0, 0.5 - tip.x / PAGE_W));
    },
    dispose: () => {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose?.();
        }
      });
      gold.dispose();
      board.dispose();
      barrel.dispose();
      page.dispose();
      tex.dispose();
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}
