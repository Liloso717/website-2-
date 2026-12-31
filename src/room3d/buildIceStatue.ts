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
 * plinth — with a jewelry casing set inside the ice between BIGGS and CLUB:
 * gold chains, a diamond pendant, rings and a watch behind glass, visible
 * through the frost. Frosted/cracked faces, cold glow, sparkle, melt drips.
 * Sits with its floor at y 0 and its middle at x 0, facing +z (the front
 * door, down the hall runner). No transmission material and no new lights,
 * so it stays phone-light; the casing lights itself with emissive strips.
 */
export function buildIceStatue(gold: THREE.Material): IceStatueHandle {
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
  const glass = new THREE.MeshStandardMaterial({
    color: 0xdff2f8,
    roughness: 0.05,
    metalness: 0.05,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });
  const velvet = new THREE.MeshStandardMaterial({ color: 0x0c2b33, roughness: 0.96 });
  const diamond = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.08,
    metalness: 0.35,
    emissive: 0xbfe6f5,
    emissiveIntensity: 0.85,
  });
  const glowStrip = new THREE.MeshBasicMaterial({ color: 0xbfe9f7, toneMapped: false });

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

  // ---------- the jewelry casing, set inside the ice ----------
  const caseY = 0.9; // casing band 0.67..1.13, between BIGGS and CLUB
  // Ice cheeks either side of the glass, so the case reads as inside the statue
  [-0.72, 0.72].forEach((x) => {
    const cheek = add(softBox(0.16, 0.46, 0.44, 0.025, 2), ice, x, caseY, 0);
    cheek.renderOrder = 3;
  });
  const caseBack = add(new THREE.BoxGeometry(1.3, 0.44, 0.03), velvet, 0, caseY, -0.17);
  caseBack.castShadow = false;
  // Gold trim round the glass, and a cold light strip over the pieces
  add(new THREE.BoxGeometry(1.34, 0.025, 0.4), gold, 0, caseY + 0.225, 0);
  add(new THREE.BoxGeometry(1.34, 0.025, 0.4), gold, 0, caseY - 0.225, 0);
  const strip = add(new THREE.BoxGeometry(1.2, 0.014, 0.05), glowStrip, 0, caseY + 0.2, 0.1);
  strip.castShadow = false;
  const caseGlass = add(new THREE.BoxGeometry(1.28, 0.42, 0.02), glass, 0, caseY, 0.2);
  caseGlass.castShadow = false;
  caseGlass.renderOrder = 6;

  const jewel = new THREE.Group();
  jewel.position.set(0, caseY, 0.02);
  group.add(jewel);
  const jAdd = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => add(geo, mat, x, y, z, jewel);

  // Two gold chains hanging in a curve, the big one carrying a diamond pendant
  const chain = (x: number, r: number, drop: number) => {
    const links = 22;
    for (let i = 0; i <= links; i++) {
      const t = i / links;
      const a = Math.PI * (0.08 + t * 0.84);
      const link = jAdd(new THREE.TorusGeometry(0.016, 0.0055, 6, 12), gold, x + Math.cos(a) * r, 0.16 - Math.sin(a) * drop, 0.05);
      link.rotation.set(0.4, t * Math.PI, 0);
      link.castShadow = false;
    }
  };
  chain(-0.34, 0.17, 0.3);
  chain(0.02, 0.13, 0.24);
  // Diamond pendant at the bottom of the big chain: a faceted drop on a gold bail
  const pendant = jAdd(new THREE.OctahedronGeometry(0.045, 0), diamond, -0.34, -0.19, 0.06);
  pendant.scale.set(0.8, 1.35, 0.8);
  pendant.castShadow = false;
  jAdd(new THREE.TorusGeometry(0.02, 0.007, 6, 14), gold, -0.34, -0.12, 0.06).castShadow = false;
  const smallPendant = jAdd(new THREE.OctahedronGeometry(0.03, 0), diamond, 0.02, -0.11, 0.06);
  smallPendant.scale.set(0.8, 1.3, 0.8);
  smallPendant.castShadow = false;

  // Rings standing on little velvet cushions
  [-0.02, 0.16].forEach((x) => {
    const cushion = jAdd(softBox(0.11, 0.045, 0.11, 0.02, 2), velvet, x + 0.24, -0.185, 0.03);
    cushion.castShadow = false;
    const ring = jAdd(new THREE.TorusGeometry(0.042, 0.011, 8, 24), gold, x + 0.24, -0.115, 0.03);
    ring.rotation.x = 0.25;
    ring.castShadow = false;
    const stone = jAdd(new THREE.OctahedronGeometry(0.02, 0), diamond, x + 0.24, -0.068, 0.045);
    stone.castShadow = false;
  });

  // A gold watch: round face, diamond bezel, strap curving away top and bottom
  const watch = new THREE.Group();
  watch.position.set(0.5, -0.02, 0.04);
  jewel.add(watch);
  const faceMesh = add(new THREE.CylinderGeometry(0.075, 0.075, 0.028, 28).rotateX(Math.PI / 2), gold, 0, 0, 0, watch);
  faceMesh.castShadow = false;
  const dial = add(
    new THREE.CircleGeometry(0.062, 28),
    new THREE.MeshStandardMaterial({ color: 0x0e2a33, roughness: 0.25, emissive: 0x1d4b5e, emissiveIntensity: 0.5 }),
    0,
    0,
    0.016,
    watch
  );
  dial.castShadow = false;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const stone = add(new THREE.OctahedronGeometry(0.008, 0), diamond, Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0.016, watch);
    stone.castShadow = false;
  }
  [-1, 1].forEach((side) => {
    for (let i = 0; i < 4; i++) {
      const seg = add(
        softBox(0.085 - i * 0.008, 0.045, 0.016, 0.006, 1),
        gold,
        0,
        side * (0.095 + i * 0.042),
        -0.012 - i * 0.014,
        watch
      );
      seg.rotation.x = side * (0.25 + i * 0.22);
      seg.castShadow = false;
    }
  });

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
