/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

export type ClothFabricId = 'leather' | 'silk' | 'velour' | 'cotton';
export type ClothGarmentId = 'coat' | 'drape' | 'banner';

export interface ClothFabricSpec {
  id: ClothFabricId;
  label: string;
  stiffness: number;
  bendStiffness: number;
  damping: number;
  mass: number;
  windScale: number;
  roughness: number;
  metalness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  sheen: number;
  sheenRoughness: number;
}

export const CLOTH_FABRICS: Record<ClothFabricId, ClothFabricSpec> = {
  leather: {
    id: 'leather',
    label: 'Croc Leather',
    stiffness: 0.96,
    bendStiffness: 0.58,
    damping: 0.965,
    mass: 1.55,
    windScale: 0.52,
    roughness: 0.42,
    metalness: 0.08,
    clearcoat: 0.55,
    clearcoatRoughness: 0.28,
    sheen: 0.15,
    sheenRoughness: 0.6,
  },
  silk: {
    id: 'silk',
    label: 'Champagne Silk',
    stiffness: 0.88,
    bendStiffness: 0.14,
    damping: 0.985,
    mass: 0.58,
    windScale: 1.55,
    roughness: 0.26,
    metalness: 0.14,
    clearcoat: 0.22,
    clearcoatRoughness: 0.22,
    sheen: 0.95,
    sheenRoughness: 0.28,
  },
  velour: {
    id: 'velour',
    label: 'Plush Velour',
    stiffness: 0.92,
    bendStiffness: 0.34,
    damping: 0.972,
    mass: 1.15,
    windScale: 0.85,
    roughness: 0.84,
    metalness: 0.02,
    clearcoat: 0,
    clearcoatRoughness: 0.6,
    sheen: 1.0,
    sheenRoughness: 0.42,
  },
  cotton: {
    id: 'cotton',
    label: 'Heavy Cotton',
    stiffness: 0.94,
    bendStiffness: 0.42,
    damping: 0.974,
    mass: 1.05,
    windScale: 0.95,
    roughness: 0.9,
    metalness: 0.0,
    clearcoat: 0,
    clearcoatRoughness: 0.7,
    sheen: 0.35,
    sheenRoughness: 0.75,
  },
};

interface DistanceConstraint {
  a: number;
  b: number;
  rest: number;
  isBend: boolean;
}

interface SphereCollider {
  cx: number;
  cy: number;
  cz: number;
  r: number;
}

const _grabTarget = new THREE.Vector3();

/**
 * Real-time Verlet / Position-Based Dynamics cloth solver with structural,
 * shear, and bending constraints, directional wind aerodynamics, mannequin
 * shoulder/torso collisions, and direct 3D grab interaction.
 */
export class ClothSimulator {
  readonly segsX: number;
  readonly segsY: number;
  readonly cols: number;
  readonly rows: number;
  readonly count: number;

  readonly pos: Float32Array;
  readonly prev: Float32Array;
  readonly pinned: Uint8Array;
  readonly constraints: DistanceConstraint[] = [];
  readonly geometry: THREE.BufferGeometry;

  private garment: ClothGarmentId;
  private fabric: ClothFabricSpec;
  private colliders: SphereCollider[] = [];

  private grabIndex = -1;
  private gustStrength = 0;
  private elapsed = 0;

  constructor(segsX = 24, segsY = 28, garment: ClothGarmentId = 'coat', fabricId: ClothFabricId = 'velour') {
    this.segsX = segsX;
    this.segsY = segsY;
    this.cols = segsX + 1;
    this.rows = segsY + 1;
    this.count = this.cols * this.rows;
    this.garment = garment;
    this.fabric = CLOTH_FABRICS[fabricId];

    this.pos = new Float32Array(this.count * 3);
    this.prev = new Float32Array(this.count * 3);
    this.pinned = new Uint8Array(this.count);

    this.geometry = new THREE.BufferGeometry();
    this.buildMeshAndConstraints(garment);
  }

  setFabric(fabricId: ClothFabricId) {
    this.fabric = CLOTH_FABRICS[fabricId];
  }

  setGarment(garment: ClothGarmentId) {
    this.garment = garment;
    this.grabIndex = -1;
    this.buildMeshAndConstraints(garment);
  }

  triggerGust(amount = 16) {
    this.gustStrength = Math.min(26, this.gustStrength + amount);
  }

  reset() {
    this.grabIndex = -1;
    this.gustStrength = 0;
    this.buildMeshAndConstraints(this.garment);
  }

  startGrab(worldPoint: THREE.Vector3): boolean {
    let bestIdx = -1;
    let bestDistSq = 0.28 * 0.28;
    for (let i = 0; i < this.count; i++) {
      if (this.pinned[i]) continue;
      const dx = this.pos[i * 3] - worldPoint.x;
      const dy = this.pos[i * 3 + 1] - worldPoint.y;
      const dz = this.pos[i * 3 + 2] - worldPoint.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0) {
      this.grabIndex = bestIdx;
      _grabTarget.copy(worldPoint);
      return true;
    }
    return false;
  }

  moveGrab(worldPoint: THREE.Vector3) {
    if (this.grabIndex < 0) return;
    _grabTarget.copy(worldPoint);
  }

  endGrab() {
    this.grabIndex = -1;
  }

  private idx(x: number, y: number): number {
    return y * this.cols + x;
  }

  private buildMeshAndConstraints(garment: ClothGarmentId) {
    this.constraints.length = 0;
    this.pinned.fill(0);

    const width = garment === 'banner' ? 1.55 : garment === 'drape' ? 1.68 : 1.85;
    const height = garment === 'banner' ? 2.15 : garment === 'drape' ? 1.72 : 2.02;
    const topY = garment === 'banner' ? 2.48 : 2.34;

    // Configure mannequin collision spheres matching the tailor's dress form
    if (garment === 'banner') {
      this.colliders = [];
    } else {
      this.colliders = [
        // Upper chest / shoulder core
        { cx: 0, cy: 1.98, cz: -0.02, r: 0.36 },
        // Left & right shoulder caps
        { cx: -0.34, cy: 2.06, cz: -0.03, r: 0.23 },
        { cx: 0.34, cy: 2.06, cz: -0.03, r: 0.23 },
        // Mid torso & waist
        { cx: 0, cy: 1.58, cz: -0.02, r: 0.31 },
        // Lower hip form
        { cx: 0, cy: 1.18, cz: -0.02, r: 0.34 },
      ];
    }

    const uvs = new Float32Array(this.count * 2);

    for (let y = 0; y < this.rows; y++) {
      const v = y / this.segsY;
      for (let x = 0; x < this.cols; x++) {
        const u = x / this.segsX;
        const i = this.idx(x, y);

        let px: number;
        let py: number;
        let pz: number;

        if (garment === 'coat') {
          // Wrap gently around the back & shoulders of the dressmaker torso
          const angle = (u - 0.5) * Math.PI * 1.12;
          const radiusX = 0.48 + v * 0.22;
          const radiusZ = 0.36 + v * 0.16;
          px = Math.sin(angle) * radiusX;
          py = topY - v * height;
          pz = -Math.cos(angle) * radiusZ * 0.72 + 0.14;

          // Pin shoulder yoke vertices along top edge
          if (y === 0 && u >= 0.14 && u <= 0.86) {
            this.pinned[i] = 1;
            py = 2.24 - Math.abs(u - 0.5) * 0.16;
            pz = -Math.cos(angle) * 0.24 + 0.1;
          }
        } else if (garment === 'drape') {
          // Front-facing sculptural silk runway tunic draped over shoulders
          const flare = 0.78 + v * 0.34;
          px = (u - 0.5) * width * flare;
          py = topY - v * height;
          pz = 0.36 + Math.cos((u - 0.5) * Math.PI) * 0.14 - v * 0.06;

          // Pin left and right shoulder straps + center collar
          if (y === 0 && (Math.abs(u - 0.24) < 0.12 || Math.abs(u - 0.76) < 0.12)) {
            this.pinned[i] = 1;
            py = 2.26;
            pz = 0.08;
          }
        } else {
          // Studio Hanger Banner pinned at 5 clamp points along top chrome bar
          px = (u - 0.5) * width;
          py = topY - v * height;
          pz = 0.04 * Math.sin(u * Math.PI * 3);
          if (y === 0 && (x === 0 || x === this.segsX || x === Math.round(this.segsX * 0.25) || x === Math.round(this.segsX * 0.5) || x === Math.round(this.segsX * 0.75))) {
            this.pinned[i] = 1;
          }
        }

        this.pos[i * 3] = px;
        this.pos[i * 3 + 1] = py;
        this.pos[i * 3 + 2] = pz;

        this.prev[i * 3] = px;
        this.prev[i * 3 + 1] = py;
        this.prev[i * 3 + 2] = pz;

        uvs[i * 2] = u;
        uvs[i * 2 + 1] = 1 - v;
      }
    }

    const addConstraint = (a: number, b: number, isBend: boolean) => {
      const dx = this.pos[b * 3] - this.pos[a * 3];
      const dy = this.pos[b * 3 + 1] - this.pos[a * 3 + 1];
      const dz = this.pos[b * 3 + 2] - this.pos[a * 3 + 2];
      const rest = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (rest > 1e-5) {
        this.constraints.push({ a, b, rest, isBend });
      }
    };

    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const i = this.idx(x, y);
        // Structural constraints
        if (x + 1 < this.cols) addConstraint(i, this.idx(x + 1, y), false);
        if (y + 1 < this.rows) addConstraint(i, this.idx(x, y + 1), false);
        // Shear constraints
        if (x + 1 < this.cols && y + 1 < this.rows) {
          addConstraint(i, this.idx(x + 1, y + 1), false);
          addConstraint(this.idx(x + 1, y), this.idx(x, y + 1), false);
        }
        // Bending constraints (skip-1)
        if (x + 2 < this.cols) addConstraint(i, this.idx(x + 2, y), true);
        if (y + 2 < this.rows) addConstraint(i, this.idx(x, y + 2), true);
      }
    }

    // Build triangle indices
    const indices: number[] = [];
    for (let y = 0; y < this.segsY; y++) {
      for (let x = 0; x < this.segsX; x++) {
        const a = this.idx(x, y);
        const b = this.idx(x + 1, y);
        const c = this.idx(x, y + 1);
        const d = this.idx(x + 1, y + 1);
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }

    this.geometry.setIndex(indices);
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.geometry.computeVertexNormals();
    this.geometry.computeBoundingSphere();
  }

  step(deltaSec: number, windStrength: number) {
    const dt = Math.min(deltaSec, 1 / 30);
    const subSteps = 2;
    const subDt = dt / subSteps;
    const dt2 = subDt * subDt;

    this.elapsed += dt;
    this.gustStrength = Math.max(0, this.gustStrength - dt * 11);

    const { damping, mass, windScale, stiffness, bendStiffness } = this.fabric;
    const gravity = -9.6;
    const totalWind = (windStrength + this.gustStrength) * windScale;

    for (let s = 0; s < subSteps; s++) {
      // 1. Verlet integration + wind turbulence
      for (let i = 0; i < this.count; i++) {
        if (this.pinned[i]) continue;

        const ix = i * 3;
        const px = this.pos[ix];
        const py = this.pos[ix + 1];
        const pz = this.pos[ix + 2];

        const vx = (px - this.prev[ix]) * damping;
        const vy = (py - this.prev[ix + 1]) * damping;
        const vz = (pz - this.prev[ix + 2]) * damping;

        this.prev[ix] = px;
        this.prev[ix + 1] = py;
        this.prev[ix + 2] = pz;

        // Multi-frequency billowing wind
        const wave1 = Math.sin(this.elapsed * 2.8 + px * 2.6 + py * 1.9);
        const wave2 = Math.cos(this.elapsed * 4.3 - py * 3.1 + pz * 2.2);
        const wx = (totalWind * 0.65 + wave1 * totalWind * 0.42) / mass;
        const wy = gravity + (wave2 * totalWind * 0.14) / mass;
        const wz = (totalWind * 0.55 * (0.45 + 0.55 * wave1) + wave2 * totalWind * 0.35) / mass;

        this.pos[ix] = px + vx + wx * dt2;
        this.pos[ix + 1] = py + vy + wy * dt2;
        this.pos[ix + 2] = pz + vz + wz * dt2;
      }

      // 2. Apply direct pointer grab with soft neighborhood falloff
      if (this.grabIndex >= 0) {
        const gRow = Math.floor(this.grabIndex / this.cols);
        const gCol = this.grabIndex % this.cols;
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const nr = gRow + dy;
            const nc = gCol + dx;
            if (nr < 0 || nr >= this.rows || nc < 0 || nc >= this.cols) continue;
            const ni = this.idx(nc, nr);
            if (this.pinned[ni]) continue;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist > 2.2) continue;
            const weight = Math.max(0, 1 - dist / 2.4) * 0.55;
            const ix = ni * 3;
            this.pos[ix] += (_grabTarget.x - this.pos[ix]) * weight;
            this.pos[ix + 1] += (_grabTarget.y - this.pos[ix + 1]) * weight;
            this.pos[ix + 2] += (_grabTarget.z - this.pos[ix + 2]) * weight;
          }
        }
      }

      // 3. Relax distance constraints (PBD iterations)
      const iterations = 9;
      for (let iter = 0; iter < iterations; iter++) {
        for (let c = 0; c < this.constraints.length; c++) {
          const con = this.constraints[c];
          const a3 = con.a * 3;
          const b3 = con.b * 3;

          const dx = this.pos[b3] - this.pos[a3];
          const dy = this.pos[b3 + 1] - this.pos[a3 + 1];
          const dz = this.pos[b3 + 2] - this.pos[a3 + 2];
          const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
          const diff = (len - con.rest) / len;
          const k = con.isBend ? bendStiffness : stiffness;

          const pinA = this.pinned[con.a] === 1;
          const pinB = this.pinned[con.b] === 1;

          if (pinA && pinB) continue;

          if (pinA) {
            this.pos[b3] -= dx * diff * k;
            this.pos[b3 + 1] -= dy * diff * k;
            this.pos[b3 + 2] -= dz * diff * k;
          } else if (pinB) {
            this.pos[a3] += dx * diff * k;
            this.pos[a3 + 1] += dy * diff * k;
            this.pos[a3 + 2] += dz * diff * k;
          } else {
            const half = diff * 0.5 * k;
            this.pos[a3] += dx * half;
            this.pos[a3 + 1] += dy * half;
            this.pos[a3 + 2] += dz * half;
            this.pos[b3] -= dx * half;
            this.pos[b3 + 1] -= dy * half;
            this.pos[b3 + 2] -= dz * half;
          }
        }

        // 4. Floor & Mannequin torso collision resolution
        for (let i = 0; i < this.count; i++) {
          if (this.pinned[i]) continue;
          const ix = i * 3;

          if (this.pos[ix + 1] < 0.04) {
            this.pos[ix + 1] = 0.04;
          }

          for (let j = 0; j < this.colliders.length; j++) {
            const col = this.colliders[j];
            const dx = this.pos[ix] - col.cx;
            const dy = this.pos[ix + 1] - col.cy;
            const dz = this.pos[ix + 2] - col.cz;
            const distSq = dx * dx + dy * dy + dz * dz;
            const minR = col.r + 0.03;
            if (distSq < minR * minR) {
              const dist = Math.sqrt(distSq) || 1e-5;
              const push = minR / dist;
              this.pos[ix] = col.cx + dx * push;
              this.pos[ix + 1] = col.cy + dy * push;
              this.pos[ix + 2] = col.cz + dz * push;
            }
          }
        }
      }
    }

    const posAttr = this.geometry.attributes.position as THREE.BufferAttribute;
    posAttr.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }

  dispose() {
    this.geometry.dispose();
  }
}

/**
 * Generates procedural fabric albedo + bump canvas textures tailored to each
 * fabric type and colorway (zero external image dependencies).
 */
export function createFabricTextures(
  fabricId: ClothFabricId,
  baseHex: string,
  accentHex: string,
  maxAnisotropy: number
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;

  // Albedo canvas
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Bump canvas
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  if (fabricId === 'leather') {
    // Sculpted crocodile-embossed luxury scales
    const cellW = 36;
    const cellH = 26;
    for (let row = 0; row < size / cellH + 1; row++) {
      for (let col = 0; col < size / cellW + 1; col++) {
        const offsetX = row % 2 === 0 ? 0 : cellW * 0.5;
        const cx = col * cellW + offsetX;
        const cy = row * cellH;
        const w = cellW - 5;
        const h = cellH - 5;

        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.roundRect(cx - w * 0.5, cy - h * 0.5, w, h, 6);
        ctx.fill();

        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.beginPath();
        ctx.roundRect(cx - w * 0.44, cy - h * 0.44, w * 0.88, h * 0.72, 5);
        ctx.fill();

        bCtx.fillStyle = '#2a2a2a';
        bCtx.fillRect(cx - cellW * 0.5, cy - cellH * 0.5, cellW, cellH);
        const grad = bCtx.createRadialGradient(cx, cy, 2, cx, cy, w * 0.55);
        grad.addColorStop(0, '#f2f2f2');
        grad.addColorStop(0.75, '#b8b8b8');
        grad.addColorStop(1, '#303030');
        bCtx.fillStyle = grad;
        bCtx.beginPath();
        bCtx.roundRect(cx - w * 0.48, cy - h * 0.48, w * 0.96, h * 0.92, 6);
        bCtx.fill();
      }
    }
  } else if (fabricId === 'silk') {
    // Fine diagonal satin twill + subtle gold/accent monogram weave
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 1;
    bCtx.strokeStyle = '#9a9a9a';
    bCtx.lineWidth = 1;
    for (let i = -size; i < size * 2; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();

      bCtx.beginPath();
      bCtx.moveTo(i, 0);
      bCtx.lineTo(i + size, size);
      bCtx.stroke();
    }
    // Subtle woven WCLUB monogram diamond border
    ctx.strokeStyle = accentHex;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 2;
    for (let y = 48; y < size; y += 96) {
      for (let x = 48; x < size; x += 96) {
        ctx.beginPath();
        ctx.moveTo(x, y - 16);
        ctx.lineTo(x + 16, y);
        ctx.lineTo(x, y + 16);
        ctx.lineTo(x - 16, y);
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  } else if (fabricId === 'velour') {
    // Plush velvet microfiber nap
    for (let i = 0; i < 6500; i++) {
      const x = (i * 97) % size;
      const y = (i * 193) % size;
      const light = i % 2 === 0;
      ctx.fillStyle = light ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(x, y, 2, 4);
      bCtx.fillStyle = light ? '#9e9e9e' : '#656565';
      bCtx.fillRect(x, y, 2, 4);
    }
  } else {
    // Heavyweight French terry / cotton cross-weave
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    bCtx.fillStyle = '#969696';
    for (let y = 0; y < size; y += 6) {
      ctx.fillRect(0, y, size, 1);
      bCtx.fillRect(0, y, size, 2);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    bCtx.fillStyle = '#6c6c6c';
    for (let x = 0; x < size; x += 6) {
      ctx.fillRect(x, 0, 1, size);
      bCtx.fillRect(x, 0, 2, size);
    }
  }

  // Subtle woven brand hem stripe near bottom
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.72;
  ctx.fillRect(0, size - 22, size, 5);
  ctx.globalAlpha = 0.35;
  ctx.fillRect(0, size - 30, size, 2);
  ctx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/**
 * Builds a composite 8-part atelier tailor's dress form & brushed-chrome studio
 * garment stand pivoted cleanly at Y = 0 on the studio floor.
 */
export function buildAtelierMannequinRig(): {
  root: THREE.Group;
  mannequinGroup: THREE.Group;
  hangerGroup: THREE.Group;
} {
  const root = new THREE.Group();

  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6eaf0,
    metalness: 0.94,
    roughness: 0.16,
    anisotropy: 0.75,
  });
  const brassMat = new THREE.MeshPhysicalMaterial({
    color: 0xc99c52,
    metalness: 0.9,
    roughness: 0.22,
  });
  const walnutMat = new THREE.MeshStandardMaterial({
    color: 0x3b2618,
    roughness: 0.56,
    metalness: 0.05,
  });
  const linenMat = new THREE.MeshStandardMaterial({
    color: 0xe9dfd0,
    roughness: 0.92,
    metalness: 0.0,
  });

  // 1. Tiered studio pedestal base (grounded at Y = 0)
  const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.06, 40), chromeMat);
  basePlate.position.y = 0.03;
  basePlate.receiveShadow = true;
  basePlate.castShadow = true;
  root.add(basePlate);

  const baseCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.1, 28), brassMat);
  baseCollar.position.y = 0.11;
  baseCollar.castShadow = true;
  root.add(baseCollar);

  // 2. Telescoping chrome stand pole
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 1.15, 20), chromeMat);
  pole.position.y = 0.72;
  pole.castShadow = true;
  root.add(pole);

  // --- Dressmaker Mannequin Group (visible for Coat & Silk Drape modes) ---
  const mannequinGroup = new THREE.Group();

  // Sculpted LatheGeometry torso silhouette
  const torsoProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.28, 0.02),
    new THREE.Vector2(0.35, 0.18),
    new THREE.Vector2(0.29, 0.44),
    new THREE.Vector2(0.27, 0.62),
    new THREE.Vector2(0.36, 0.92),
    new THREE.Vector2(0.34, 1.08),
    new THREE.Vector2(0.14, 1.16),
    new THREE.Vector2(0.11, 1.24),
    new THREE.Vector2(0.0, 1.26),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 36);
  torsoGeo.scale(1.04, 1.0, 0.74);
  const torsoMesh = new THREE.Mesh(torsoGeo, linenMat);
  torsoMesh.position.y = 1.02;
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  mannequinGroup.add(torsoMesh);

  // Shoulder pads to give tailored coat silhouette
  const shoulderGeo = new THREE.SphereGeometry(0.19, 20, 16);
  shoulderGeo.scale(1.18, 0.72, 0.85);
  const leftShoulder = new THREE.Mesh(shoulderGeo, linenMat);
  leftShoulder.position.set(-0.34, 2.04, -0.02);
  leftShoulder.castShadow = true;
  mannequinGroup.add(leftShoulder);

  const rightShoulder = new THREE.Mesh(shoulderGeo, linenMat);
  rightShoulder.position.set(0.34, 2.04, -0.02);
  rightShoulder.castShadow = true;
  mannequinGroup.add(rightShoulder);

  // Brass waist tape & neck ring
  const waistRing = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.008, 12, 40), brassMat);
  waistRing.rotation.x = Math.PI / 2;
  waistRing.scale.set(1.04, 0.74, 1);
  waistRing.position.y = 1.56;
  mannequinGroup.add(waistRing);

  const neckCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.07, 24), brassMat);
  neckCollar.position.y = 2.27;
  mannequinGroup.add(neckCollar);

  // Turned dark walnut neck finial
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.095, 24, 18), walnutMat);
  finial.scale.set(1, 1.32, 1);
  finial.position.y = 2.41;
  finial.castShadow = true;
  mannequinGroup.add(finial);

  root.add(mannequinGroup);

  // --- Chrome Garment Hanger Rail Group (visible for Studio Banner / Fabric Swatch mode) ---
  const hangerGroup = new THREE.Group();
  const railHeight = 2.52;

  const leftUpright = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, railHeight, 16), chromeMat);
  leftUpright.position.set(-0.92, railHeight / 2, 0);
  leftUpright.castShadow = true;
  hangerGroup.add(leftUpright);

  const rightUpright = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, railHeight, 16), chromeMat);
  rightUpright.position.set(0.92, railHeight / 2, 0);
  rightUpright.castShadow = true;
  hangerGroup.add(rightUpright);

  const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.92, 20), chromeMat);
  topRail.rotation.z = Math.PI / 2;
  topRail.position.set(0, railHeight, 0);
  topRail.castShadow = true;
  hangerGroup.add(topRail);

  // Brass clamp clips along top rail
  for (const frac of [-0.775, -0.388, 0, 0.388, 0.775]) {
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.075, 0.055), brassMat);
    clip.position.set(frac, railHeight - 0.035, 0);
    clip.castShadow = true;
    hangerGroup.add(clip);
  }

  // Left & right weighted floor feet
  for (const xPos of [-0.92, 0.92]) {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.04, 24), chromeMat);
    foot.position.set(xPos, 0.02, 0);
    foot.receiveShadow = true;
    hangerGroup.add(foot);
  }

  hangerGroup.visible = false;
  root.add(hangerGroup);

  return { root, mannequinGroup, hangerGroup };
}

/**
 * Generates a soft radial contact shadow texture for grounding on the studio floor.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.15)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
