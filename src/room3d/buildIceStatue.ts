/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { softBox } from './softBox';
import { drawnSurface, siteFonts } from './wallPictures';

export interface IceStatueHandle {
  group: THREE.Group;
  /** Sparkle twinkle and melt drips. Cheap: one Points cloud, a few drops. */
  update: (dt: number, elapsed: number) => void;
}

/**
 * The ice statue at the end of the entry hall (Mike's picture, 2026-12-30):
 * stacked translucent ice blocks — THE on top, a giant W, CLUB, BIGGS on a
 * plinth, solid ice all the way through (casing removed at Mike's
 * word, 2026-12-30). Frosted/cracked faces, cold glow, sparkle, melt
 * drips. Sits with its floor at y 0 and its middle at x 0, facing +z (the
 * front door, down the hall runner). No transmission material and no new
 * lights, so it stays phone-light.
 */
export function buildIceStatue(): IceStatueHandle {
  const group = new THREE.Group();

  const ice = new THREE.MeshStandardMaterial({
    color: 0xcfe9f4,
    roughness: 0.16,
    metalness: 0.02,
    transparent: true,
    opacity: 0.62,
    emissive: 0x1d4b5e,
    emissiveIntensity: 0.42,
    depthWrite: false,
  });
  const iceCore = new THREE.MeshStandardMaterial({
    color: 0xe8f5fa,
    roughness: 0.34,
    metalness: 0,
    transparent: true,
    opacity: 0.34,
    emissive: 0x2a637c,
    emissiveIntensity: 0.3,
    depthWrite: false,
  });
  const iceEdge = new THREE.LineBasicMaterial({ color: 0xeaf7fc, transparent: true, opacity: 0.85 });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = group) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    to.add(mesh);
    return mesh;
  };

  /** Etched frosted letters + cracks, painted once per block face */
  const face = (text: string, w: number, h: number, seed: number) => {
    const surface = drawnSurface(768, Math.max(96, Math.round((768 * h) / w)), true);
    const paint = () =>
      surface.paint((ctx, W, H) => {
        let s = seed;
        const rand = () => {
          s = (s * 16807) % 2147483647;
          return s / 2147483647;
        };
        // Frost gathering at the edges
        const frost = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.72);
        frost.addColorStop(0, 'rgba(240,250,253,0.05)');
        frost.addColorStop(1, 'rgba(240,250,253,0.5)');
        ctx.fillStyle = frost;
        ctx.fillRect(0, 0, W, H);
        // Hairline cracks in the ice
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        for (let i = 0; i < 26; i++) {
          ctx.lineWidth = 0.8 + rand() * 1.4;
          ctx.beginPath();
          let x = rand() * W;
          let y = rand() * H;
          ctx.moveTo(x, y);
          const legs = 3 + Math.floor(rand() * 4);
          for (let leg = 0; leg < legs; leg++) {
            x += (rand() - 0.5) * W * 0.24;
            y += (rand() - 0.5) * H * 0.5;
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        if (!text) return; // the W gets cracks and frost only, no frame
        // Etched frame line, like the carved border in Mike's picture
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 4;
        ctx.strokeRect(14, 14, W - 28, H - 28);
        // The letters, carved: pale fill with a bright rim
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `700 ${Math.round(H * 0.66)}px Georgia, 'Times New Roman', serif`;
        ctx.shadowColor = 'rgba(255,255,255,0.9)';
        ctx.shadowBlur = 7;
        ctx.fillStyle = 'rgba(244,251,253,0.92)';
        ctx.fillText(text, W / 2, H / 2 + H * 0.03, W - 70);
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(190,220,232,0.85)';
        ctx.lineWidth = 1.6;
        ctx.strokeText(text, W / 2, H / 2 + H * 0.03, W - 70);
      });
    paint();
    void siteFonts().then(paint, () => undefined);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), surface.material);
    mesh.renderOrder = 4;
    return mesh;
  };

  /** One stacked ice block: shell, frosty core, bright edges, etched face */
  const block = (text: string, w: number, h: number, d: number, y: number, seed: number) => {
    const shell = add(softBox(w, h, d, 0.028, 2), ice, 0, y, 0);
    shell.renderOrder = 3;
    const core = add(softBox(w - 0.14, h - 0.1, d - 0.12, 0.04, 1), iceCore, 0, y, -0.02);
    core.renderOrder = 2;
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), iceEdge);
    edges.position.set(0, y, 0);
    edges.renderOrder = 5;
    group.add(edges);
    const front = face(text, w - 0.06, h - 0.04, seed);
    front.position.set(0, y, d / 2 + 0.006);
    group.add(front);
    return shell;
  };

  // ---------- the stack (floor at y 0, about 2.6m tall) ----------
  // Plinth slab, wider than everything, with a melt sheen on top
  const plinth = add(softBox(1.82, 0.17, 0.58, 0.03, 2), ice, 0, 0.085, 0);
  plinth.renderOrder = 3;
  const plinthEdges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.82, 0.17, 0.58)), iceEdge);
  plinthEdges.position.y = 0.085;
  plinthEdges.renderOrder = 5;
  group.add(plinthEdges);
  const sheen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 0.48),
    new THREE.MeshStandardMaterial({ color: 0xdff3fa, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.5, depthWrite: false })
  );
  sheen.rotation.x = -Math.PI / 2;
  sheen.position.y = 0.172;
  sheen.renderOrder = 4;
  group.add(sheen);
  // Cold glow spilling from under the plinth onto the hall floor
  const spill = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 0.95),
    new THREE.MeshBasicMaterial({ color: 0x7fd4ee, transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false })
  );
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(0, 0.012, 0.18);
  spill.renderOrder = 1;
  group.add(spill);

  block('BIGGS', 1.6, 0.5, 0.44, 0.42, 717); // 0.17..0.67

  // Solid ice band where the casing used to sit (removed 2026-12-30):
  // plain frosted block, no text, keeping the stack's full height.
  block('', 1.6, 0.46, 0.44, 0.9, 555); // 0.67..1.13, between BIGGS and CLUB

  block('CLUB', 1.38, 0.44, 0.42, 1.35, 331); // 1.13..1.57

  // ---------- the giant W, carved as one piece of ice ----------
  const wShape = new THREE.Shape();
  // Serif W outline, 1.66 wide and 0.66 tall before scaling, centred on x 0
  const pts: [number, number][] = [
    [-0.83, 0.66], [-0.55, 0.66], [-0.4, 0.14], [-0.16, 0.66], [0.16, 0.66],
    [0.4, 0.14], [0.55, 0.66], [0.83, 0.66], [0.58, 0], [0.34, 0],
    [0, 0.42], [-0.34, 0], [-0.58, 0],
  ];
  wShape.moveTo(pts[0][0], pts[0][1]);
  pts.slice(1).forEach(([x, y]) => wShape.lineTo(x, y));
  wShape.closePath();
  const wGeo = new THREE.ExtrudeGeometry(wShape, {
    depth: 0.3,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  const bigW = add(wGeo, ice, 0, 1.57, -0.15);
  bigW.scale.y = 1.32; // 0.66 * 1.32 = 0.87 tall: 1.57..2.44
  bigW.renderOrder = 3;
  const wCore = add(wGeo, iceCore, 0, 1.6, -0.1);
  wCore.scale.set(0.94, 1.24, 0.62);
  wCore.renderOrder = 2;
  // Frosted crack lines across the W's face
  const wFace = face('', 1.6, 0.84, 911);
  wFace.position.set(0, 2.0, 0.185);
  group.add(wFace);

  block('THE', 1.04, 0.38, 0.38, 2.63, 129); // 2.44..2.82, under the hall lamps

  // ---------- sparkle in the ice and melt drips off the edges ----------
  const sparkCount = 110;
  const sparkPos = new Float32Array(sparkCount * 3);
  let seed = 4242;
  const srand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < sparkCount; i++) {
    sparkPos[i * 3] = (srand() - 0.5) * 1.7;
    sparkPos[i * 3 + 1] = 0.15 + srand() * 2.55;
    sparkPos[i * 3 + 2] = 0.1 + srand() * 0.18;
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({
    color: 0xeaf9ff,
    size: 0.02,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
    toneMapped: false,
  });
  const sparkle = new THREE.Points(sparkGeo, sparkMat);
  sparkle.renderOrder = 7;
  group.add(sparkle);

  const dripMat = new THREE.MeshStandardMaterial({
    color: 0xd8f1fa,
    roughness: 0.05,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
  });
  const drips = Array.from({ length: 9 }, (_, i) => {
    const drop = add(new THREE.SphereGeometry(0.013, 10, 8), dripMat, -0.7 + (i % 5) * 0.35, 0, 0.24);
    drop.scale.y = 1.7;
    drop.castShadow = false;
    drop.renderOrder = 6;
    return { drop, from: [1.57, 1.13, 0.67][i % 3], phase: srand(), speed: 0.25 + srand() * 0.3 };
  });

  return {
    group,
    update: (dt, elapsed) => {
      void dt;
      sparkMat.opacity = 0.55 + Math.sin(elapsed * 2.6) * 0.3;
      sparkMat.size = 0.017 + Math.sin(elapsed * 3.7) * 0.005;
      drips.forEach(({ drop, from, phase, speed }) => {
        const t = (elapsed * speed + phase) % 1;
        // Grows on the edge, then falls to the plinth and is gone
        const fall = Math.max(0, t - 0.55) / 0.45;
        drop.position.y = from - 0.02 - fall * fall * (from - 0.2);
        const s = t < 0.55 ? 0.4 + t : Math.max(0.15, 1 - fall * 0.7);
        drop.scale.set(s, s * 1.7, s);
        drop.visible = t > 0.08;
      });
    },
  };
}
