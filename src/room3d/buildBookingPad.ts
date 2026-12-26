/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { softBox } from './softBox';

/**
 * Biggs's clipboard for taking down a booking. Whatever is handed to `setNotes` gets written out
 * by hand, a letter at a time, with the pen following along. Changed answers are rubbed out back
 * to where they differ, then written again.
 */
export interface BookingNote {
  label: string;
  text: string;
}

export interface BookingPadHandle {
  group: THREE.Group;
  /** Where his hands go, in the clipboard's own space. The writing hand moves with the pen. */
  grip: { left: THREE.Vector3; right: THREE.Vector3 };
  setNotes: (notes: BookingNote[], sent: boolean) => void;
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
const LETTERS_PER_SECOND = 26;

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
  const pen = new THREE.Group();
  add(new THREE.CylinderGeometry(0.0055, 0.0055, 0.12, 10), board, 0, 0.076, 0, pen);
  add(new THREE.ConeGeometry(0.0055, 0.016, 10), gold, 0, 0.008, 0, pen).rotation.x = Math.PI;
  add(new THREE.CylinderGeometry(0.0062, 0.0062, 0.012, 10), gold, 0, 0.13, 0, pen);
  pen.rotation.set(1.05, 0, 2.5);
  group.add(pen);

  let notes: BookingNote[] = [];
  let written: string[] = [];
  let sent = false;
  let letters = 0;
  let writing = -1;
  const tip = new THREE.Vector3(0.09, -0.13, 0.03);
  const goal = tip.clone();
  const grip = { left: new THREE.Vector3(-0.1, -0.05, 0.1), right: new THREE.Vector3(PAGE_W / 2 + 0.01, -0.1, 0.0) };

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
    ctx.fillStyle = '#17757a';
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

  /** Puts the pen at the end of a line's ink */
  const aimAt = (i: number) => {
    if (!ctx) return;
    ctx.font = ink(inkSize(notes[i].text));
    const x = LEFT + ctx.measureText(written[i]).width;
    const y = FIRST_LINE + i * LINE_GAP;
    goal.set((x / PX_W - 0.5) * PAGE_W, (0.5 - y / PX_H) * PAGE_H - 0.004, 0.002);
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
      if (changed) draw();
    },
    update: (dt, elapsed) => {
      if (writing >= 0) {
        letters += dt * LETTERS_PER_SECOND;
        const count = Math.floor(letters);
        if (count > 0) {
          letters -= count;
          const full = notes[writing].text;
          written[writing] = full.slice(0, written[writing].length + count);
          aimAt(writing);
          if (written[writing] === full) writing = notes.findIndex((n, i) => written[i] !== n.text);
          draw();
        }
      }
      const busy = writing >= 0;
      if (!busy) {
        letters = 0;
        // Between answers, hand and pen wait beside the page so everything can be read
        goal.set(-PAGE_W / 2 - 0.035, -0.14, 0.03);
      }
      tip.lerp(goal, Math.min(1, dt * 16));
      pen.position.copy(tip);
      if (busy) {
        pen.position.x += Math.sin(elapsed * 31) * 0.003;
        pen.position.y += Math.sin(elapsed * 43) * 0.004;
      }
      // Fingers hold the pen from below, clear of the line being written
      grip.left.set(pen.position.x - 0.012, pen.position.y - 0.062, pen.position.z + 0.055);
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
      page.dispose();
      tex.dispose();
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}
