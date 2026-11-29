import * as THREE from 'three';

/**
 * Procedural 3D PBR Wardrobe Asset Factory (Three.js).
 * Every single virtual wardrobe piece is assembled as a composite multi-part THREE.Group
 * with varied roughness/metalness, beveled extrusions, lathe profiles, tube curves,
 * and procedural CanvasTextures (zero external 404 texture URLs).
 */

export interface Asset3DAnatomy {
  /** Radial Z-offset in 3D units relative to the hero's spine axis (calibrated from T-pose turnaround) */
  depthOffset: number;
  /** Default uniform scale inside the stage 3D camera frustum */
  stageScale: number;
  /** Thumbnail camera distance */
  thumbDistance: number;
  /** Thumbnail showcase Euler rotation [x, y, z] */
  thumbRotation: [number, number, number];
}

export const ITEM_3D_ANATOMY: Record<string, Asset3DAnatomy> = {
  // Headwear (centered on skull crown)
  'iced-crown': { depthOffset: 0.04, stageScale: 0.92, thumbDistance: 2.35, thumbRotation: [0.22, -0.35, 0] },
  'chrome-trucker': { depthOffset: 0.12, stageScale: 0.95, thumbDistance: 2.55, thumbRotation: [0.18, -0.42, 0] },
  'velvet-durag': { depthOffset: -0.02, stageScale: 0.92, thumbDistance: 2.55, thumbRotation: [0.16, -0.38, 0] },
  'fuzzy-bucket': { depthOffset: 0.02, stageScale: 0.95, thumbDistance: 2.45, thumbRotation: [0.22, -0.3, 0] },
  'bling-fitted': { depthOffset: 0.12, stageScale: 0.94, thumbDistance: 2.55, thumbRotation: [0.18, -0.42, 0] },

  // Shades & Face (forward on nose bridge / jaw arc)
  'amber-rimless': { depthOffset: 0.36, stageScale: 0.88, thumbDistance: 2.3, thumbRotation: [0.16, -0.36, 0] },
  'ice-rimless': { depthOffset: 0.36, stageScale: 0.88, thumbDistance: 2.3, thumbRotation: [0.16, -0.36, 0] },
  'shutter-shades': { depthOffset: 0.37, stageScale: 0.9, thumbDistance: 2.35, thumbRotation: [0.16, -0.36, 0] },
  'rose-shield': { depthOffset: 0.38, stageScale: 0.9, thumbDistance: 2.35, thumbRotation: [0.16, -0.34, 0] },
  'vvs-grillz': { depthOffset: 0.35, stageScale: 0.82, thumbDistance: 2.1, thumbRotation: [0.12, -0.22, 0] },
  'cheek-patch': { depthOffset: 0.34, stageScale: 0.78, thumbDistance: 2.0, thumbRotation: [0.1, -0.25, -0.14] },

  // Bling & Chains (draping forward over chest / wrists)
  'dollar-spinner': { depthOffset: 0.42, stageScale: 0.95, thumbDistance: 2.65, thumbRotation: [0.12, -0.26, 0] },
  'iced-cross': { depthOffset: 0.42, stageScale: 0.92, thumbDistance: 2.65, thumbRotation: [0.12, -0.26, 0] },
  'webstepper-crest': { depthOffset: 0.44, stageScale: 0.96, thumbDistance: 2.65, thumbRotation: [0.12, -0.24, 0] },
  'cuban-stack': { depthOffset: 0.36, stageScale: 0.95, thumbDistance: 2.5, thumbRotation: [0.22, -0.22, 0] },
  'bussdown-watch': { depthOffset: 0.16, stageScale: 0.85, thumbDistance: 2.25, thumbRotation: [0.24, -0.45, 0.1] },
  'knuckle-rings': { depthOffset: 0.18, stageScale: 0.85, thumbDistance: 2.15, thumbRotation: [0.3, -0.38, 0] },

  // Fits & Gear
  'fur-stole': { depthOffset: 0.18, stageScale: 1.05, thumbDistance: 2.65, thumbRotation: [0.24, -0.22, 0] },
  'studded-belt': { depthOffset: 0.34, stageScale: 0.96, thumbDistance: 2.55, thumbRotation: [0.16, -0.28, 0] },
  'throwback-patch': { depthOffset: 0.36, stageScale: 0.86, thumbDistance: 2.35, thumbRotation: [0.14, -0.32, 0] },
  'monogram-bag': { depthOffset: 0.24, stageScale: 0.92, thumbDistance: 2.55, thumbRotation: [0.15, -0.42, 0] },
  'chrome-wings': { depthOffset: -0.34, stageScale: 1.12, thumbDistance: 3.1, thumbRotation: [0.08, -0.24, 0] },
  'vip-sash': { depthOffset: 0.32, stageScale: 0.98, thumbDistance: 2.65, thumbRotation: [0.12, -0.25, 0] },

  // Props & Collectibles
  'cash-sack': { depthOffset: 0.2, stageScale: 0.95, thumbDistance: 2.55, thumbRotation: [0.16, -0.34, 0] },
  'cash-band': { depthOffset: 0.22, stageScale: 0.9, thumbDistance: 2.35, thumbRotation: [0.28, -0.48, 0.08] },
  'chrome-flip': { depthOffset: 0.22, stageScale: 0.9, thumbDistance: 2.5, thumbRotation: [0.14, -0.48, 0.06] },
  'pink-flip': { depthOffset: 0.22, stageScale: 0.9, thumbDistance: 2.5, thumbRotation: [0.14, -0.48, 0.06] },
  'iced-chalice': { depthOffset: 0.22, stageScale: 0.92, thumbDistance: 2.5, thumbRotation: [0.16, -0.3, 0] },
  'boombox': { depthOffset: 0.16, stageScale: 1.0, thumbDistance: 2.7, thumbRotation: [0.16, -0.38, 0] },
  'tag-webstepper': { depthOffset: 0.32, stageScale: 0.96, thumbDistance: 2.55, thumbRotation: [0.1, -0.22, 0] },
  'tag-y2k': { depthOffset: 0.28, stageScale: 0.9, thumbDistance: 2.4, thumbRotation: [0.18, -0.35, 0] },
  'glint-burst': { depthOffset: 0.35, stageScale: 0.85, thumbDistance: 2.25, thumbRotation: [0.15, -0.35, 0] },
};

// Procedural texture cache (disposed never since shared across lifetime of app)
const textureCache = new Map<string, THREE.CanvasTexture>();

function makeCanvasTexture(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const existing = textureCache.get(key);
  if (existing) return existing;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

function getMoneyTexture(): THREE.CanvasTexture {
  return makeCanvasTexture('money-100', 256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#D2E2C2';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#315A34';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.strokeStyle = '#4B7B4D';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, w - 32, h - 32);
    ctx.fillStyle = '#294F2D';
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, 34, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E6F1D8';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('100', 46, 36);
    ctx.fillText('100', w - 46, h - 34);
    ctx.fillStyle = '#B8D4A6';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText('$', w / 2, h / 2 + 2);
  });
}

function getChinchillaTexture(): THREE.CanvasTexture {
  return makeCanvasTexture('chinchilla-fur', 256, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#EAECEF');
    grad.addColorStop(0.22, '#717882');
    grad.addColorStop(0.38, '#2B2F36');
    grad.addColorStop(0.55, '#D8DCE3');
    grad.addColorStop(0.75, '#4A505A');
    grad.addColorStop(1, '#F2F4F7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const x = (i * 73) % w;
      const y = (i * 137) % h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)';
      ctx.fillRect(x, y, 2, 9);
    }
  });
}

function getMonogramLeatherTexture(): THREE.CanvasTexture {
  return makeCanvasTexture('monogram-leather', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#4A2B18';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(217, 175, 114, 0.28)';
    ctx.lineWidth = 2;
    for (let x = -h; x < w + h; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + h, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    ctx.fillStyle = '#D9AF72';
    ctx.font = 'bold 18px serif';
    ctx.textAlign = 'center';
    for (let y = 24; y < h; y += 48) {
      for (let x = 24; x < w; x += 48) {
        ctx.fillText('W', x, y);
        ctx.fillText('✦', x + 24, y + 24);
      }
    }
  });
}

function getPlaqueTextTexture(text: string, bg: string, fg: string): THREE.CanvasTexture {
  return makeCanvasTexture(`plaque-${text}-${bg}`, 512, 160, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, bg);
    grad.addColorStop(0.5, '#1E293B');
    grad.addColorStop(1, bg);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = fg;
    ctx.font = '900 72px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 4);
  });
}

// Reusable PBR Material Constructors (with high roughness/metalness contrast)
function matGold(roughness = 0.16): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: 0xffca42,
    metalness: 0.96,
    roughness,
    clearcoat: 0.45,
    clearcoatRoughness: 0.12,
  });
}

function matChrome(color = 0xf1f5f9, roughness = 0.12): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.98,
    roughness,
    clearcoat: 0.7,
    clearcoatRoughness: 0.08,
  });
}

function matDiamond(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: 0xf4fbff,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.18,
    metalness: 0.25,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    flatShading: true,
  });
}

function matRuby(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: 0xe11d48,
    emissive: 0x881337,
    emissiveIntensity: 0.22,
    metalness: 0.2,
    roughness: 0.08,
    clearcoat: 1.0,
    flatShading: true,
  });
}

function matLeather(color = 0x5c361e): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: 0.06,
    roughness: 0.62,
  });
}

function matFabric(color: number, roughness = 0.86): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: 0.02,
    roughness,
  });
}

function matTintedLens(color: number, opacity = 0.72): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.12,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
  });
}

function addDiamondStudsAlongArc(
  parent: THREE.Group,
  count: number,
  radius: number,
  y: number,
  diamondMat: THREE.Material,
  size = 0.055
) {
  const gemGeo = new THREE.OctahedronGeometry(size, 0);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const gem = new THREE.Mesh(gemGeo, diamondMat);
    gem.position.set(Math.cos(a) * radius, y, Math.sin(a) * radius);
    gem.rotation.y = -a;
    parent.add(gem);
  }
}

function buildCubanChainLoop(
  linkCount: number,
  rx: number,
  ry: number,
  mat: THREE.Material,
  linkRadius = 0.068,
  tubeRadius = 0.028
): THREE.Group {
  const group = new THREE.Group();
  const linkGeo = new THREE.TorusGeometry(linkRadius, tubeRadius, 8, 16);
  for (let i = 0; i < linkCount; i++) {
    const t = (i / linkCount) * Math.PI * 2;
    const x = Math.sin(t) * rx;
    const y = Math.cos(t) * ry;
    // Slight drape forward at bottom of necklace
    const z = Math.max(0, -Math.cos(t)) * 0.14;
    const link = new THREE.Mesh(linkGeo, mat);
    link.position.set(x, y, z);
    link.rotation.z = -t;
    link.rotation.y = i % 2 === 0 ? 0.45 : -0.45;
    group.add(link);
  }
  return group;
}

function buildExtrudedDollar(mat: THREE.Material, diamondMat: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  const barGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.62, 12);
  const barL = new THREE.Mesh(barGeo, mat);
  barL.position.set(-0.048, 0, 0);
  const barR = new THREE.Mesh(barGeo, mat);
  barR.position.set(0.048, 0, 0);
  group.add(barL, barR);

  // Sculpted S-curve using TubeGeometry
  const sCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.16, 0.18, 0.02),
    new THREE.Vector3(0.0, 0.24, 0.04),
    new THREE.Vector3(-0.15, 0.14, 0.04),
    new THREE.Vector3(-0.04, 0.02, 0.05),
    new THREE.Vector3(0.14, -0.09, 0.04),
    new THREE.Vector3(0.0, -0.22, 0.04),
    new THREE.Vector3(-0.16, -0.15, 0.02),
  ]);
  const sMesh = new THREE.Mesh(new THREE.TubeGeometry(sCurve, 28, 0.052, 10, false), mat);
  group.add(sMesh);

  // Iced VVS diamond dots along S front face
  const gemGeo = new THREE.OctahedronGeometry(0.036, 0);
  for (let i = 0; i <= 10; i++) {
    const pt = sCurve.getPoint(i / 10);
    const gem = new THREE.Mesh(gemGeo, diamondMat);
    gem.position.set(pt.x, pt.y, pt.z + 0.048);
    group.add(gem);
  }
  return group;
}

function buildEyewearTemples(mat: THREE.Material, width = 0.72, y = 0.06): THREE.Group {
  const group = new THREE.Group();
  const armGeo = new THREE.BoxGeometry(0.038, 0.042, 0.76);
  const leftArm = new THREE.Mesh(armGeo, mat);
  leftArm.position.set(-width / 2, y, -0.38);
  const rightArm = new THREE.Mesh(armGeo, mat);
  rightArm.position.set(width / 2, y, -0.38);
  group.add(leftArm, rightArm);
  return group;
}

function buildFlipPhone(shellColor: number, isPink: boolean): THREE.Group {
  const g = new THREE.Group();
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: shellColor,
    metalness: isPink ? 0.52 : 0.92,
    roughness: isPink ? 0.2 : 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const screenMat = new THREE.MeshStandardMaterial({
    color: isPink ? 0xf9a8d4 : 0x38bdf8,
    emissive: isPink ? 0xec4899 : 0x0284c7,
    emissiveIntensity: 0.65,
    roughness: 0.12,
    metalness: 0.1,
  });
  const keyMat = matChrome(0xe2e8f0, 0.2);

  // Lower keypad body
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.08), shellMat);
  base.position.set(0, -0.28, 0);
  g.add(base);

  // Keypad glowing buttons (3x4 grid)
  const keyGeo = new THREE.BoxGeometry(0.09, 0.055, 0.025);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      const k = new THREE.Mesh(keyGeo, keyMat);
      k.position.set((col - 1) * 0.125, -0.14 - row * 0.1, 0.045);
      g.add(k);
    }
  }

  // Cylindrical chrome hinge
  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.48, 16), matChrome());
  hinge.rotation.z = Math.PI / 2;
  hinge.position.set(0, 0.05, 0);
  g.add(hinge);

  // Upper hinged flip screen lid angled open
  const lidGroup = new THREE.Group();
  lidGroup.position.set(0, 0.05, 0);
  lidGroup.rotation.x = -0.34;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.64, 0.07), shellMat);
  lid.position.set(0, 0.34, 0);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.44), screenMat);
  screen.position.set(0, 0.35, 0.038);
  const speaker = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.024, 0.02), matFabric(0x0f172a, 0.7));
  speaker.position.set(0, 0.6, 0.036);
  lidGroup.add(lid, screen, speaker);

  if (isPink) {
    // Bedazzled crystal gems on bezel + charm bead
    const gemMat = matDiamond();
    const gemGeo = new THREE.OctahedronGeometry(0.026, 0);
    for (let i = 0; i < 6; i++) {
      const gem = new THREE.Mesh(gemGeo, gemMat);
      gem.position.set(-0.18 + i * 0.072, 0.09, 0.042);
      lidGroup.add(gem);
    }
    const charm = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), gemMat);
    charm.position.set(0.28, -0.06, 0.04);
    g.add(charm);
  }

  g.add(lidGroup);
  return g;
}

/**
 * Builds a complete multi-part 3D PBR THREE.Group for any wardrobe item ID.
 */
export function build3DWardrobeItem(itemId: string): THREE.Group {
  const root = new THREE.Group();
  root.name = `item3d_${itemId}`;

  const gold = matGold();
  const chrome = matChrome();
  const diamond = matDiamond();

  switch (itemId) {
    case 'iced-crown': {
      // Base band + 6 royal spires + crimson velvet dome + 18 octahedral diamonds
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.5, 0.28, 28, 1, true), gold);
      band.material.side = THREE.DoubleSide;
      const rimBot = new THREE.Mesh(new THREE.TorusGeometry(0.51, 0.045, 10, 32), gold);
      rimBot.rotation.x = Math.PI / 2;
      rimBot.position.y = -0.14;
      const rimTop = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.035, 10, 32), gold);
      rimTop.rotation.x = Math.PI / 2;
      rimTop.position.y = 0.14;
      const velvet = new THREE.Mesh(
        new THREE.SphereGeometry(0.49, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
        new THREE.MeshPhysicalMaterial({ color: 0x7f1d1d, roughness: 0.85, sheen: 0.9 })
      );
      velvet.position.y = -0.02;
      root.add(band, rimBot, rimTop, velvet);

      const spireGeo = new THREE.ConeGeometry(0.11, 0.36, 4);
      const orbGeo = new THREE.OctahedronGeometry(0.065, 0);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const spire = new THREE.Mesh(spireGeo, gold);
        spire.position.set(Math.cos(a) * 0.53, 0.28, Math.sin(a) * 0.53);
        spire.rotation.y = -a;
        const orb = new THREE.Mesh(orbGeo, i % 2 === 0 ? diamond : matRuby());
        orb.position.set(Math.cos(a) * 0.53, 0.48, Math.sin(a) * 0.53);
        root.add(spire, orb);
      }
      addDiamondStudsAlongArc(root, 12, 0.54, 0.0, diamond, 0.048);
      break;
    }

    case 'chrome-trucker': {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.54, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.52),
        matFabric(0x181c28, 0.82)
      );
      const frontPanel = new THREE.Mesh(
        new THREE.SphereGeometry(0.548, 24, 16, -Math.PI * 0.32, Math.PI * 0.64, 0, Math.PI * 0.48),
        matFabric(0xf8fafc, 0.72)
      );
      const brim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.54, 0.62, 0.04, 28, 1, false, -Math.PI * 0.4, Math.PI * 0.8),
        matFabric(0x111827, 0.75)
      );
      brim.position.set(0, 0.02, 0.24);
      brim.scale.set(0.95, 1, 1.35);
      // Raised liquid-chrome 3D star crest on front panel
      const starShape = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 0.16 : 0.07;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      starShape.closePath();
      const star = new THREE.Mesh(
        new THREE.ExtrudeGeometry(starShape, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015 }),
        chrome
      );
      star.position.set(0, 0.26, 0.48);
      const button = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), chrome);
      button.position.set(0, 0.55, 0);
      root.add(dome, frontPanel, brim, star, button);
      root.position.y = -0.18;
      break;
    }

    case 'velvet-durag': {
      const satinMat = new THREE.MeshPhysicalMaterial({
        color: 0x7a122e,
        roughness: 0.34,
        metalness: 0.08,
        sheen: 1.0,
        sheenRoughness: 0.28,
        sheenColor: new THREE.Color(0xf472b6),
        clearcoat: 0.35,
      });
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.56),
        satinMat
      );
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.065, 12, 32), satinMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.02;
      // Twin sculpted satin tail drapes hanging in back
      const tailCurveL = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.1, 0.04, -0.52),
        new THREE.Vector3(-0.24, -0.26, -0.58),
        new THREE.Vector3(-0.18, -0.62, -0.44),
      ]);
      const tailCurveR = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.1, 0.04, -0.52),
        new THREE.Vector3(0.24, -0.28, -0.56),
        new THREE.Vector3(0.2, -0.66, -0.42),
      ]);
      const tailL = new THREE.Mesh(new THREE.TubeGeometry(tailCurveL, 20, 0.075, 10, false), satinMat);
      const tailR = new THREE.Mesh(new THREE.TubeGeometry(tailCurveR, 20, 0.075, 10, false), satinMat);
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), satinMat);
      knot.position.set(0, 0.04, -0.54);
      root.add(cap, band, tailL, tailR, knot);
      break;
    }

    case 'fuzzy-bucket': {
      const plushMat = new THREE.MeshStandardMaterial({
        color: 0xe6d4bc,
        roughness: 0.96,
        metalness: 0.0,
      });
      const points = [
        new THREE.Vector2(0.0, 0.42),
        new THREE.Vector2(0.42, 0.42),
        new THREE.Vector2(0.47, 0.36),
        new THREE.Vector2(0.53, 0.06),
        new THREE.Vector2(0.74, -0.14),
        new THREE.Vector2(0.68, -0.17),
        new THREE.Vector2(0.49, 0.02),
      ];
      const hatMesh = new THREE.Mesh(new THREE.LatheGeometry(points, 36), plushMat);
      const goldBand = new THREE.Mesh(new THREE.TorusGeometry(0.525, 0.032, 10, 32), gold);
      goldBand.rotation.x = Math.PI / 2;
      goldBand.position.y = 0.06;
      const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), gold);
      emblem.position.set(0, 0.16, 0.51);
      root.add(hatMesh, goldBand, emblem);
      root.position.y = -0.12;
      break;
    }

    case 'bling-fitted': {
      const navyMat = matFabric(0x162447, 0.88);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.54, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.52),
        navyMat
      );
      const brim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.62, 0.045, 28, 1, false, -Math.PI * 0.38, Math.PI * 0.76),
        matFabric(0x0f1a36, 0.8)
      );
      brim.position.set(0, 0.02, 0.25);
      brim.scale.set(0.95, 1, 1.32);
      // Raised chrome "00" double-ring crest
      const oGeo = new THREE.TorusGeometry(0.072, 0.022, 8, 18);
      const oL = new THREE.Mesh(oGeo, chrome);
      oL.position.set(-0.085, 0.25, 0.5);
      const oR = new THREE.Mesh(oGeo, chrome);
      oR.position.set(0.085, 0.25, 0.5);
      const sticker = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.01, 18), gold);
      sticker.position.set(0.18, 0.048, 0.58);
      const topBtn = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 12), chrome);
      topBtn.position.set(0, 0.55, 0);
      root.add(dome, brim, oL, oR, sticker, topBtn);
      root.position.y = -0.18;
      break;
    }

    case 'amber-rimless':
    case 'ice-rimless': {
      const isAmber = itemId === 'amber-rimless';
      const lensMat = matTintedLens(isAmber ? 0xf59e0b : 0x38bdf8, 0.74);
      const metal = isAmber ? gold : chrome;
      const lensGeo = new THREE.BoxGeometry(0.34, 0.21, 0.03);
      const lensL = new THREE.Mesh(lensGeo, lensMat);
      lensL.position.set(-0.21, 0, 0);
      const lensR = new THREE.Mesh(lensGeo, lensMat);
      lensR.position.set(0.21, 0, 0);
      const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 10), metal);
      bridge.rotation.z = Math.PI / 2;
      bridge.position.set(0, 0.04, 0.01);
      const studGeo = new THREE.OctahedronGeometry(0.028, 0);
      const sL = new THREE.Mesh(studGeo, diamond);
      sL.position.set(-0.37, 0.05, 0.02);
      const sR = new THREE.Mesh(studGeo, diamond);
      sR.position.set(0.37, 0.05, 0.02);
      root.add(lensL, lensR, bridge, sL, sR, buildEyewearTemples(metal, 0.76, 0.04));
      break;
    }

    case 'shutter-shades': {
      const frameGeo = new THREE.BoxGeometry(0.36, 0.25, 0.055);
      const lensL = new THREE.Mesh(frameGeo, chrome);
      lensL.position.set(-0.21, 0, 0);
      const lensR = new THREE.Mesh(frameGeo, chrome);
      lensR.position.set(0.21, 0, 0);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.055), chrome);
      bridge.position.set(0, 0.05, 0);
      root.add(lensL, lensR, bridge);
      // Physical recessed dark slats + chrome louvers
      const slatGeo = new THREE.BoxGeometry(0.3, 0.02, 0.075);
      const darkMat = matFabric(0x0f172a, 0.5);
      for (let i = 0; i < 4; i++) {
        const y = -0.075 + i * 0.05;
        const slL = new THREE.Mesh(slatGeo, darkMat);
        slL.position.set(-0.21, y, 0.005);
        const slR = new THREE.Mesh(slatGeo, darkMat);
        slR.position.set(0.21, y, 0.005);
        root.add(slL, slR);
      }
      root.add(buildEyewearTemples(chrome, 0.78, 0.04));
      break;
    }

    case 'rose-shield': {
      const visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.46, 0.26, 32, 1, true, -Math.PI * 0.38, Math.PI * 0.76),
        matTintedLens(0xf43f5e, 0.72)
      );
      visor.position.z = -0.34;
      const topBar = new THREE.Mesh(
        new THREE.TorusGeometry(0.46, 0.022, 8, 28, Math.PI * 0.76),
        chrome
      );
      topBar.rotation.x = Math.PI / 2;
      topBar.rotation.z = -Math.PI * 0.88;
      topBar.position.set(0, 0.13, -0.34);
      const gemL = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), diamond);
      gemL.position.set(-0.32, 0.05, 0.04);
      const gemR = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), diamond);
      gemR.position.set(0.32, 0.05, 0.04);
      root.add(visor, topBar, gemL, gemR, buildEyewearTemples(chrome, 0.8, 0.06));
      break;
    }

    case 'vvs-grillz': {
      // Curved dental platinum bar + 6 individual faceted VVS tooth caps
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.05, 10, 24, Math.PI * 0.7),
        chrome
      );
      arch.rotation.x = Math.PI / 2;
      arch.rotation.z = Math.PI * 0.15;
      arch.position.z = -0.22;
      root.add(arch);

      const toothGeo = new THREE.BoxGeometry(0.078, 0.11, 0.065);
      const gemGeo = new THREE.OctahedronGeometry(0.032, 0);
      for (let i = -2.5; i <= 2.5; i += 1) {
        const a = i * 0.22;
        const x = Math.sin(a) * 0.32;
        const z = Math.cos(a) * 0.32 - 0.22;
        const tooth = new THREE.Mesh(toothGeo, chrome);
        tooth.position.set(x, 0, z);
        tooth.rotation.y = a;
        const gem = new THREE.Mesh(gemGeo, diamond);
        gem.position.set(x, 0.01, z + 0.045);
        root.add(tooth, gem);
      }
      break;
    }

    case 'cheek-patch': {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.18, 0.03), matFabric(0xf8fafc, 0.9));
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.036), matFabric(0xe2e8f0, 0.95));
      root.add(strip, pad);
      break;
    }

    case 'dollar-spinner': {
      const chain = buildCubanChainLoop(24, 0.44, 0.56, gold, 0.064, 0.026);
      chain.position.y = 0.26;
      const bail = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.16, 12), chrome);
      bail.position.set(0, -0.34, 0.14);
      const spinnerGroup = new THREE.Group();
      spinnerGroup.position.set(0, -0.64, 0.16);
      const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 10, 28), gold);
      addDiamondStudsAlongArc(spinnerGroup, 14, 0.32, 0, diamond, 0.034);
      const dollar = buildExtrudedDollar(gold, diamond);
      dollar.scale.setScalar(0.85);
      spinnerGroup.add(outerRing, dollar);
      root.userData.spinPart = spinnerGroup;
      root.add(chain, bail, spinnerGroup);
      break;
    }

    case 'iced-cross': {
      const chain = buildCubanChainLoop(26, 0.42, 0.54, chrome, 0.048, 0.022);
      chain.position.y = 0.28;
      const cross = new THREE.Group();
      cross.position.set(0, -0.54, 0.15);
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.09), chrome);
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.16, 0.09), chrome);
      hBar.position.y = 0.1;
      cross.add(vBar, hBar);
      const gemGeo = new THREE.OctahedronGeometry(0.048, 0);
      for (let i = -2; i <= 2; i++) {
        const gV = new THREE.Mesh(gemGeo, diamond);
        gV.position.set(0, i * 0.11, 0.055);
        cross.add(gV);
      }
      for (const x of [-0.14, 0.14]) {
        const gH = new THREE.Mesh(gemGeo, diamond);
        gH.position.set(x, 0.1, 0.055);
        cross.add(gH);
      }
      root.add(chain, cross);
      break;
    }

    case 'webstepper-crest': {
      const chain = buildCubanChainLoop(22, 0.46, 0.54, gold, 0.072, 0.03);
      chain.position.y = 0.26;
      const medallion = new THREE.Group();
      medallion.position.set(0, -0.58, 0.16);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 32), matFabric(0x0f172a, 0.35));
      disc.rotation.x = Math.PI / 2;
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.055, 12, 32), gold);
      const innerHalo = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 10, 28), chrome);
      innerHalo.position.z = 0.03;
      // Sculpted 3D "W" bars
      const wBarGeo = new THREE.BoxGeometry(0.055, 0.32, 0.07);
      const wParts: [number, number][] = [
        [-0.14, 0.22],
        [-0.05, -0.22],
        [0.05, 0.22],
        [0.14, -0.22],
      ];
      for (const [x, rot] of wParts) {
        const bar = new THREE.Mesh(wBarGeo, gold);
        bar.position.set(x, 0, 0.05);
        bar.rotation.z = rot;
        medallion.add(bar);
      }
      addDiamondStudsAlongArc(medallion, 12, 0.36, 0, diamond, 0.032);
      medallion.add(disc, halo, innerHalo);
      root.add(chain, medallion);
      break;
    }

    case 'cuban-stack': {
      const topCollar = buildCubanChainLoop(20, 0.44, 0.32, chrome, 0.068, 0.03);
      topCollar.position.y = 0.16;
      const botCollar = buildCubanChainLoop(24, 0.54, 0.42, gold, 0.078, 0.034);
      botCollar.position.y = -0.06;
      root.add(topCollar, botCollar);
      break;
    }

    case 'bussdown-watch': {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.09, 10, 28), chrome);
      strap.scale.set(1, 0.85, 0.65);
      const caseBody = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.14, 28), chrome);
      caseBody.rotation.x = Math.PI / 2;
      caseBody.position.set(0, 0, 0.22);
      const dial = new THREE.Mesh(
        new THREE.CircleGeometry(0.2, 24),
        new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.4, clearcoat: 1.0 })
      );
      dial.position.set(0, 0, 0.295);
      const hand1 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.13, 0.015), gold);
      hand1.position.set(0.03, 0.04, 0.305);
      hand1.rotation.z = -0.5;
      const hand2 = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.09, 0.015), chrome);
      hand2.position.set(-0.03, 0.02, 0.308);
      hand2.rotation.z = 0.9;
      const bezelGems = new THREE.Group();
      bezelGems.position.set(0, 0, 0.28);
      bezelGems.rotation.x = Math.PI / 2;
      addDiamondStudsAlongArc(bezelGems, 14, 0.24, 0, diamond, 0.035);
      root.add(strap, caseBody, dial, hand1, hand2, bezelGems);
      break;
    }

    case 'knuckle-rings': {
      for (const offset of [-0.22, 0.22]) {
        const ring = new THREE.Group();
        ring.position.set(offset, offset * 0.15, 0);
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.045, 10, 24), chrome);
        const setting = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.06, 0.09, 8), gold);
        setting.position.set(0, 0.2, 0);
        const solitaire = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), diamond);
        solitaire.position.set(0, 0.28, 0);
        ring.add(band, setting, solitaire);
        root.add(ring);
      }
      break;
    }

    case 'fur-stole': {
      const furTex = getChinchillaTexture();
      const furMat = new THREE.MeshStandardMaterial({
        map: furTex,
        roughness: 0.94,
        metalness: 0.0,
      });
      const drapeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.36, -0.45, 0.24),
        new THREE.Vector3(-0.56, 0.1, 0.14),
        new THREE.Vector3(-0.34, 0.44, -0.22),
        new THREE.Vector3(0.0, 0.48, -0.34),
        new THREE.Vector3(0.34, 0.44, -0.22),
        new THREE.Vector3(0.56, 0.1, 0.14),
        new THREE.Vector3(0.36, -0.45, 0.24),
      ]);
      const stole = new THREE.Mesh(new THREE.TubeGeometry(drapeCurve, 44, 0.19, 14, false), furMat);
      root.add(stole);
      break;
    }

    case 'studded-belt': {
      const strap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.54, 0.54, 0.19, 32, 1, true),
        matLeather(0x3a2012)
      );
      strap.material.side = THREE.DoubleSide;
      const buckleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.08), chrome);
      buckleFrame.position.set(0, 0, 0.55);
      const buckleInner = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.15, 0.09), matFabric(0x111827, 0.5));
      buckleInner.position.set(0, 0, 0.555);
      const prong = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 8), gold);
      prong.rotation.z = Math.PI / 2;
      prong.position.set(-0.04, 0, 0.6);
      root.add(strap, buckleFrame, buckleInner, prong);
      addDiamondStudsAlongArc(root, 16, 0.56, 0.04, diamond, 0.032);
      addDiamondStudsAlongArc(root, 16, 0.56, -0.04, diamond, 0.032);
      break;
    }

    case 'throwback-patch': {
      const plaqueTex = getPlaqueTextTexture('00', '#1E3A8A', '#FACC15');
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.52, 0.08),
        new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.48, metalness: 0.18 })
      );
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.56, 0.05), gold);
      trim.position.z = -0.02;
      root.add(base, trim);
      break;
    }

    case 'monogram-bag': {
      const monoTex = getMonogramLeatherTexture();
      const bagMat = new THREE.MeshStandardMaterial({
        map: monoTex,
        roughness: 0.55,
        metalness: 0.08,
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.54, 0.28), bagMat);
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.24, 0.3), bagMat);
      flap.position.set(0, 0.18, 0.01);
      const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.07), gold);
      clasp.position.set(0, 0.05, 0.17);
      const strapCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.33, 0.24, 0),
        new THREE.Vector3(-0.36, 0.72, 0),
        new THREE.Vector3(0, 0.94, 0),
        new THREE.Vector3(0.36, 0.72, 0),
        new THREE.Vector3(0.33, 0.24, 0),
      ]);
      const strap = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 28, 0.032, 8, false), matLeather(0x3a2012));
      root.add(body, flap, clasp, strap);
      root.position.y = -0.2;
      break;
    }

    case 'chrome-wings': {
      const makeWingSide = (dir: -1 | 1) => {
        const wing = new THREE.Group();
        for (let i = 0; i < 5; i++) {
          const len = 0.88 - i * 0.11;
          const shape = new THREE.Shape();
          shape.moveTo(0, 0);
          shape.quadraticCurveTo(dir * len * 0.55, 0.18 - i * 0.04, dir * len, 0.05 - i * 0.14);
          shape.quadraticCurveTo(dir * len * 0.45, -0.08 - i * 0.06, 0, -0.09);
          shape.closePath();
          const feather = new THREE.Mesh(
            new THREE.ExtrudeGeometry(shape, {
              depth: 0.04,
              bevelEnabled: true,
              bevelThickness: 0.018,
              bevelSize: 0.016,
            }),
            i % 2 === 0 ? chrome : matChrome(0xdbeafe, 0.16)
          );
          feather.position.set(dir * 0.1, 0.22 - i * 0.14, -i * 0.02);
          feather.rotation.y = -dir * (0.26 + i * 0.05);
          wing.add(feather);
        }
        return wing;
      };
      const wingL = makeWingSide(-1);
      const wingR = makeWingSide(1);
      const hub = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), diamond);
      root.userData.wingLeft = wingL;
      root.userData.wingRight = wingR;
      root.add(wingL, wingR, hub);
      break;
    }

    case 'vip-sash': {
      const sashMat = new THREE.MeshPhysicalMaterial({
        color: 0x7c1d2e,
        roughness: 0.36,
        metalness: 0.1,
        sheen: 1.0,
        sheenColor: new THREE.Color(0xfef08a),
      });
      const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.18, 0.045), sashMat);
      ribbon.rotation.z = -0.58;
      const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.026, 1.18, 0.05), gold);
      trimL.position.set(-0.11, 0, 0);
      const trimR = new THREE.Mesh(new THREE.BoxGeometry(0.026, 1.18, 0.05), gold);
      trimR.position.set(0.11, 0, 0);
      ribbon.add(trimL, trimR);
      const rosette = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 16), gold);
      rosette.rotation.x = Math.PI / 2;
      rosette.position.set(0.26, -0.34, 0.05);
      const centerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), diamond);
      centerGem.position.set(0.26, -0.34, 0.09);
      root.add(ribbon, rosette, centerGem);
      break;
    }

    case 'cash-sack': {
      const canvasMat = matFabric(0xd8c39e, 0.92);
      const profile = [
        new THREE.Vector2(0.0, -0.52),
        new THREE.Vector2(0.42, -0.5),
        new THREE.Vector2(0.52, -0.22),
        new THREE.Vector2(0.44, 0.14),
        new THREE.Vector2(0.2, 0.34),
        new THREE.Vector2(0.32, 0.56),
        new THREE.Vector2(0.22, 0.56),
      ];
      const sack = new THREE.Mesh(new THREE.LatheGeometry(profile, 32), canvasMat);
      const rope = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.04, 10, 24), matLeather(0x7c4a21));
      rope.rotation.x = Math.PI / 2;
      rope.position.y = 0.34;
      const dollar = buildExtrudedDollar(gold, diamond);
      dollar.scale.setScalar(0.75);
      dollar.position.set(0, -0.1, 0.48);
      // Green cash bills poking out top
      const billTex = getMoneyTexture();
      const billMat = new THREE.MeshStandardMaterial({ map: billTex, roughness: 0.78 });
      for (let i = -1; i <= 1; i++) {
        const bill = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.03), billMat);
        bill.position.set(i * 0.09, 0.58, i * 0.04);
        bill.rotation.z = -i * 0.22;
        root.add(bill);
      }
      root.add(sack, rope, dollar);
      break;
    }

    case 'cash-band': {
      const billTex = getMoneyTexture();
      const billMat = new THREE.MeshStandardMaterial({ map: billTex, roughness: 0.76, metalness: 0.02 });
      const stack = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.28, 0.44), billMat);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.46), gold);
      root.add(stack, strap);
      break;
    }

    case 'chrome-flip': {
      root.add(buildFlipPhone(0xdbe4ef, false));
      break;
    }

    case 'pink-flip': {
      root.add(buildFlipPhone(0xec4899, true));
      break;
    }

    case 'iced-chalice': {
      const cupProfile = [
        new THREE.Vector2(0.0, -0.58),
        new THREE.Vector2(0.28, -0.58),
        new THREE.Vector2(0.24, -0.48),
        new THREE.Vector2(0.07, -0.34),
        new THREE.Vector2(0.11, -0.16),
        new THREE.Vector2(0.07, 0.0),
        new THREE.Vector2(0.36, 0.14),
        new THREE.Vector2(0.39, 0.56),
        new THREE.Vector2(0.34, 0.56),
        new THREE.Vector2(0.3, 0.18),
      ];
      const goblet = new THREE.Mesh(new THREE.LatheGeometry(cupProfile, 32), gold);
      const rubyMat = matRuby();
      addDiamondStudsAlongArc(root, 8, 0.385, 0.34, diamond, 0.042);
      addDiamondStudsAlongArc(root, 6, 0.37, 0.2, rubyMat, 0.046);
      root.add(goblet);
      break;
    }

    case 'boombox': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.62, 0.36), chrome);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.54, 0.38), matFabric(0x1e293b, 0.6));
      // Twin speakers with brushed woofer cones
      for (const x of [-0.36, 0.36]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.032, 10, 24), chrome);
        ring.position.set(x, -0.02, 0.195);
        const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.07, 0.08, 24), matFabric(0x0f172a, 0.72));
        cone.rotation.x = Math.PI / 2;
        cone.position.set(x, -0.02, 0.18);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 14), gold);
        cap.position.set(x, -0.02, 0.21);
        root.add(ring, cone, cap);
      }
      // Cassette window + cyan EQ LED bar
      const deck = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.04), matTintedLens(0x0f172a, 0.85));
      deck.position.set(0, -0.06, 0.19);
      const eq = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.08, 0.04),
        new THREE.MeshStandardMaterial({ color: 0x00e1ff, emissive: 0x00e1ff, emissiveIntensity: 0.75 })
      );
      eq.position.set(0, 0.14, 0.19);
      // Carry handle
      const handleL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.06), chrome);
      handleL.position.set(-0.42, 0.4, 0);
      const handleR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.06), chrome);
      handleR.position.set(0.42, 0.4, 0);
      const handleTop = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.07), chrome);
      handleTop.position.set(0, 0.48, 0);
      root.add(body, trim, deck, eq, handleL, handleR, handleTop);
      break;
    }

    case 'tag-webstepper': {
      const tex = getPlaqueTextTexture('WCLUB', '#3B2314', '#FACC15');
      const plaque = new THREE.Mesh(
        new THREE.BoxGeometry(1.16, 0.36, 0.09),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.32, metalness: 0.4 })
      );
      const bevel = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.42, 0.06), gold);
      bevel.position.z = -0.02;
      root.add(plaque, bevel);
      break;
    }

    case 'tag-y2k': {
      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.055, 12, 32), chrome);
      ring1.scale.set(1.25, 0.68, 1);
      ring1.rotation.z = -0.22;
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.032, 10, 28), matChrome(0x38bdf8, 0.1));
      ring2.rotation.x = 0.6;
      ring2.rotation.y = 0.5;
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), diamond);
      root.userData.spinPart = ring2;
      root.add(ring1, ring2, core);
      break;
    }

    case 'glint-burst':
    default: {
      const spikes: [number, number, number][] = [
        [0, 0, 0],
        [0, 0, Math.PI / 2],
        [Math.PI / 2, 0, 0],
      ];
      for (const [rx, ry, rz] of spikes) {
        const coneA = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.48, 4), diamond);
        coneA.position.y = 0.24;
        const coneB = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.48, 4), diamond);
        coneB.position.y = -0.24;
        coneB.rotation.z = Math.PI;
        const axis = new THREE.Group();
        axis.add(coneA, coneB);
        axis.rotation.set(rx, ry, rz);
        root.add(axis);
      }
      root.userData.twinkle = true;
      break;
    }
  }

  return root;
}

/**
 * Cleanly disposes all geometries and materials inside a procedural 3D group
 * (textures are intentionally cached & reused across the app lifetime).
 */
export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
}
