/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { isMobileOrLowMemDevice } from '../dressup/utils/mobilePerf';
import { softBox } from './softBox';

/** Cut-outs of the three chains and the watch, side by side */
const PICTURE = '/assets/villa/jewelry.webp?v=2';

interface Piece {
  /** Where it is in the picture: left, top, right, bottom, from 0 to 1 */
  crop: [number, number, number, number];
  /** Width for each metre of height */
  shape: number;
  tall: number;
  /** Along the case */
  x: number;
  /** How far the middle stands out, and how far down from the top that starts (0 to 1) */
  bulge: number;
  from: number;
}

const PIECES: Piece[] = [
  { crop: [0.0059, 0.0117, 0.1963, 0.9883], shape: 0.39, tall: 0.36, x: -0.446, bulge: 0.028, from: 0.54 },
  { crop: [0.208, 0.0117, 0.4053, 0.9883], shape: 0.404, tall: 0.36, x: -0.232, bulge: 0.028, from: 0.44 },
  { crop: [0.7178, 0.0117, 0.96, 0.9883], shape: 0.497, tall: 0.36, x: 0.001, bulge: 0.028, from: 0.63 },
  { crop: [0.4365, 0.0117, 0.7061, 0.9883], shape: 0.551, tall: 0.27, x: 0.236, bulge: 0.018, from: 0 },
];
const RING_X = 0.449;
/** How far the boards lean back */
const LEAN = 0.27;

export interface JewelryHandle {
  group: THREE.Group;
  /** Fetches the picture. Kept back so the rest of the house appears first. */
  load: () => void;
}

/** A flat cut-out with a rounded middle, so light slides over it and it isn't paper-thin from the side */
function reliefGeometry({ crop: [l, t, r, b], shape, tall, bulge, from }: Piece): THREE.BufferGeometry {
  const wide = tall * shape;
  const geo = new THREE.PlaneGeometry(wide, tall, 12, 24);
  const at = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < at.count; i++) {
    const across = (at.getX(i) / wide) * 2;
    const down = 0.5 - at.getY(i) / tall;
    const part = from ? THREE.MathUtils.clamp((down - from) / (1 - from), 0, 1) : down;
    const swell = Math.sin(Math.PI * Math.min(1, part * 0.86 + 0.07)) * (down >= from ? 1 : 0);
    at.setZ(i, 0.004 + bulge * Math.sqrt(Math.max(0, 1 - across * across)) * swell);
    uv.setXY(i, l + (r - l) * (across / 2 + 0.5), 1 - (t + (b - t) * down));
  }
  geo.computeVertexNormals();
  return geo;
}

/** A platinum signet ring, about a metre across before it's scaled. Its face looks up. `fine` is for close-ups. */
export function buildSignetRing(platinum: THREE.Material, stones: THREE.Material, fine = 1): THREE.Group {
  const ring = new THREE.Group();
  // The band gets wider and thicker towards the face
  const steps = 56;
  const around = 12;
  const position: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const up = Math.pow(Math.max(0, Math.sin(a) * 0.5 + 0.5), 2.2);
    const half = 0.1 + up * 0.17;
    const thick = 0.045 + up * 0.075;
    for (let j = 0; j < around; j++) {
      const s = (j / around) * Math.PI * 2;
      const c = Math.cos(s);
      const d = Math.sin(s);
      // A rounded box cut through, flatter on the inside where it touches the finger
      const out = 0.4 + thick * (1 + Math.sign(c) * Math.pow(Math.abs(c), 0.6));
      position.push(Math.cos(a) * out, Math.sin(a) * out, half * Math.sign(d) * Math.pow(Math.abs(d), 0.55));
    }
  }
  for (let i = 0; i < steps; i++)
    for (let j = 0; j < around; j++) {
      const [p, q] = [i * around + j, i * around + ((j + 1) % around)];
      index.push(p, p + around, q, q, p + around, q + around);
    }
  const band = new THREE.BufferGeometry();
  band.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  band.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((position.length / 3) * 2).fill(0), 2));
  band.setIndex(index);
  band.computeVertexNormals();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = y;
    ring.add(mesh);
    return mesh;
  };
  add(band, platinum, 0);
  /** A square slab with rounded corners, lying flat with its top at `y` */
  const slab = (width: number, corner: number, height: number, bevel: number, mat: THREE.Material, y: number) => {
    const w = width / 2 - bevel;
    const shape = new THREE.Shape();
    shape.moveTo(-w + corner, -w);
    shape.lineTo(w - corner, -w);
    shape.quadraticCurveTo(w, -w, w, -w + corner);
    shape.lineTo(w, w - corner);
    shape.quadraticCurveTo(w, w, w - corner, w);
    shape.lineTo(-w + corner, w);
    shape.quadraticCurveTo(-w, w, -w, w - corner);
    shape.lineTo(-w, -w + corner);
    shape.quadraticCurveTo(-w, -w, -w + corner, -w);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(0.001, height - bevel * 2),
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 3 * fine,
      curveSegments: 6 * fine,
    });
    // Extruded pictures are measured in metres: spread it over the face once
    const uv = geo.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / width + 0.5, uv.getY(i) / width + 0.5);
    add(geo, mat, y - height + bevel).rotation.x = -Math.PI / 2;
  };
  slab(0.62, 0.13, 0.2, 0.045, platinum, 0.66);
  slab(0.56, 0.12, 0.06, 0.02, platinum, 0.69);
  slab(0.47, 0.09, 0.02, 0, stones, 0.698);
  return ring;
}

/** Rows of tiny set stones, for the face of the ring */
export function paveTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#54585e';
    ctx.fillRect(0, 0, size, size);
    const rows = 15;
    const cell = size / rows;
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < rows; j++) {
        const x = (i + 0.5) * cell;
        const y = (j + 0.5) * cell;
        const glint = ctx.createRadialGradient(x - cell * 0.16, y - cell * 0.18, 0, x, y, cell * 0.47);
        // The same sparkle every time
        const lit = 0.62 + (((i * 7 + j * 13) % 5) / 5) * 0.38;
        glint.addColorStop(0, `rgba(255,255,255,${lit})`);
        glint.addColorStop(0.55, `rgba(176,184,194,${lit})`);
        glint.addColorStop(1, 'rgba(96,102,110,1)');
        ctx.fillStyle = glint;
        ctx.beginPath();
        ctx.arc(x, y, cell * 0.46, 0, Math.PI * 2);
        ctx.fill();
      }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = isMobileOrLowMemDevice() ? 4 : 8;
  return map;
}

/**
 * Biggs's jewelry for the glass case in the showroom: his chains and gold watch on velvet
 * boards, and his signet ring on a cushion. The boards show the pieces on both sides, for people looking in
 * through the window and for Biggs behind the case. Sits with its floor at y 0 and the case's middle at x 0.
 */
export function buildJewelry(gold: THREE.Material): JewelryHandle {
  const group = new THREE.Group();
  const velvet = new THREE.MeshStandardMaterial({ color: 0x0f3f38, roughness: 0.96 });
  const picture = new THREE.MeshStandardMaterial({
    color: 0x4a4334,
    roughness: 0.42,
    metalness: 0.12,
    alphaTest: 0.5,
  });

  PIECES.forEach((piece) => {
    const wide = piece.tall * piece.shape;
    const relief = reliefGeometry(piece);
    const height = piece.tall + 0.03;
    const easel = new THREE.Group();
    easel.position.x = piece.x;
    group.add(easel);
    // The two boards lean against each other
    const foot = Math.sin(LEAN) * height;
    [0, Math.PI].forEach((turn) => {
      const side = new THREE.Group();
      side.rotation.y = turn;
      easel.add(side);
      const board = new THREE.Group();
      board.position.set(0, Math.cos(LEAN) * (height / 2) + 0.012, foot / 2 + 0.008);
      board.rotation.x = -LEAN;
      side.add(board);
      const back = new THREE.Mesh(softBox(wide + 0.045, height, 0.012, 0.005, 1), velvet);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(wide + 0.051, 0.006, 0.02), gold);
      trim.position.set(0, -height / 2, 0.004);
      const front = new THREE.Mesh(relief, picture);
      front.position.z = 0.0065;
      board.add(back, trim, front);
    });
  });

  const cushion = new THREE.Mesh(softBox(0.17, 0.07, 0.17, 0.03, 3), velvet);
  cushion.position.set(RING_X, 0.035, 0);
  const plinth = new THREE.Mesh(softBox(0.18, 0.012, 0.18, 0.004, 1), gold);
  plinth.position.set(RING_X, 0.006, 0);
  const platinum = new THREE.MeshStandardMaterial({ color: 0xa9adb3, roughness: 0.24, metalness: 0.95 });
  const pave = new THREE.MeshStandardMaterial({ map: paveTexture(), color: 0xc4c8ce, roughness: 0.25, metalness: 0.35 });
  const ring = buildSignetRing(platinum, pave);
  ring.scale.setScalar(0.125);
  // Standing in the cushion's slot, its face tipped towards the window
  ring.position.set(RING_X, 0.118, 0);
  ring.rotation.set(0.62, 0.45, 0, 'YXZ');
  group.add(plinth, cushion, ring);

  let asked = false;
  let gone = false;
  picture.addEventListener('dispose', () => {
    gone = true;
    picture.map?.dispose();
  });
  return {
    group,
    load: () => {
      if (asked) return;
      asked = true;
      new THREE.TextureLoader().load(PICTURE, (tex: THREE.Texture) => {
        if (gone) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = isMobileOrLowMemDevice() ? 4 : 8;
        picture.map = tex;
        picture.color.set(0xc9c5bd);
        // The case has its own light
        picture.emissive.set(0xffffff);
        picture.emissiveMap = tex;
        picture.emissiveIntensity = 0.1;
        picture.needsUpdate = true;
      });
    },
  };
}
