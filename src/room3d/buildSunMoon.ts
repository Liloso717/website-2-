/**
 * Visible sun + moon discs for the real Nashville sky.
 *
 * Four sprites total (sun disc + glow, moon disc + glow), so phones
 * barely notice them. They sit on the true azimuth/elevation bearing
 * — the same mapping the directional light uses, so shadows line up
 * with the disc — anchored to whichever camera is live, far enough
 * out that buildings and terrain occlude them naturally as they
 * rise and set. The moon's phase is painted on a small canvas,
 * repainted only when the phase has actually moved.
 */
import * as THREE from 'three';
import type { MoonState, SunState } from './nashvilleSky';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (edge0: number, edge1: number, x: number) => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

/**
 * Azimuth/elevation (degrees, azimuth from north) to a scene direction.
 * City axes: east is -x (city right r = -x) and north is +z (city out
 * o = z - DEEPER), so azimuth 0 (north) points +z and azimuth 90
 * (east, sunrise) points -x. The old x=+sin/z=-cos mapping mirrored
 * the sky: sunrise showed in the west.
 */
function bearing(azimuthDeg: number, elevationDeg: number, out: THREE.Vector3) {
  const az = (azimuthDeg * Math.PI) / 180;
  const el = (elevationDeg * Math.PI) / 180;
  return out.set(-Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
}

function radialTexture(size: number, stops: [number, string][]): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (const [at, color] of stops) grad.addColorStop(at, color);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

export interface SunMoonSky {
  group: THREE.Group;
  update: (opts: {
    sun: SunState;
    moon: MoonState;
    /** Camera anchor the discs hang off (target in shell view, eye in POV) */
    anchor: THREE.Vector3;
    /** How far out to hang them — inside the live camera's far plane */
    distance: number;
    /** 0..1 weather cover (cloud/fog/precip already blended) */
    cover: number;
    visible: boolean;
  }) => void;
}

export function createSunMoon(): SunMoonSky {
  const group = new THREE.Group();
  group.name = 'sun-moon';

  const sunDiscMat = new THREE.SpriteMaterial({
    map: radialTexture(128, [
      [0, 'rgba(255,255,246,1)'],
      [0.42, 'rgba(255,246,214,1)'],
      [0.5, 'rgba(255,224,160,0.95)'],
      [0.56, 'rgba(255,196,110,0.35)'],
      [1, 'rgba(255,180,90,0)'],
    ]),
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const sunGlowMat = new THREE.SpriteMaterial({
    map: radialTexture(128, [
      [0, 'rgba(255,214,140,0.55)'],
      [0.35, 'rgba(255,190,105,0.22)'],
      [1, 'rgba(255,170,80,0)'],
    ]),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const moonGlowMat = new THREE.SpriteMaterial({
    map: radialTexture(128, [
      [0, 'rgba(205,220,248,0.4)'],
      [0.4, 'rgba(180,200,240,0.14)'],
      [1, 'rgba(170,195,240,0)'],
    ]),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });

  // Moon phase canvas, repainted only when the phase moves enough to see
  const moonCanvas = document.createElement('canvas');
  moonCanvas.width = moonCanvas.height = 160;
  const moonTex = new THREE.CanvasTexture(moonCanvas);
  moonTex.colorSpace = THREE.SRGBColorSpace;
  moonTex.generateMipmaps = false;
  moonTex.minFilter = THREE.LinearFilter;
  let paintedPhase = -1;
  const paintMoon = (moon: MoonState) => {
    if (Math.abs(moon.phase - paintedPhase) < 0.004) return;
    paintedPhase = moon.phase;
    const ctx = moonCanvas.getContext('2d');
    if (!ctx) return;
    const c = 80;
    const r = 62;
    ctx.clearRect(0, 0, 160, 160);
    // Earthshine: the dark side is never quite invisible
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(150,165,190,0.20)';
    ctx.fill();
    // Lit part: limb semicircle + terminator half-ellipse
    const k = Math.cos(moon.phase * Math.PI * 2); // 1 new, -1 full
    ctx.beginPath();
    if (moon.waxing) {
      ctx.arc(c, c, r, -Math.PI / 2, Math.PI / 2, false); // right limb, top to bottom
      ctx.ellipse(c, c, Math.max(0.01, Math.abs(k) * r), r, 0, Math.PI / 2, (3 * Math.PI) / 2, k > 0);
    } else {
      ctx.arc(c, c, r, Math.PI / 2, (3 * Math.PI) / 2, false); // left limb, bottom to top
      ctx.ellipse(c, c, Math.max(0.01, Math.abs(k) * r), r, 0, (3 * Math.PI) / 2, Math.PI / 2, k > 0);
    }
    ctx.closePath();
    const face = ctx.createRadialGradient(c - r * 0.35, c - r * 0.35, r * 0.1, c, c, r * 1.15);
    face.addColorStop(0, '#fdfdf4');
    face.addColorStop(0.75, '#e8e9dc');
    face.addColorStop(1, '#c9cabd');
    ctx.fillStyle = face;
    ctx.fill();
    // Maria, clipped to the lit part
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(140,148,158,0.35)';
    const maria: [number, number, number][] = [
      [-0.32, -0.3, 0.3],
      [0.08, -0.42, 0.2],
      [-0.12, 0.02, 0.36],
      [0.34, 0.18, 0.22],
      [-0.4, 0.34, 0.2],
      [0.12, 0.48, 0.18],
    ];
    for (const [mx, my, mr] of maria) {
      ctx.beginPath();
      ctx.arc(c + mx * r, c + my * r, mr * r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    moonTex.needsUpdate = true;
  };

  const moonDiscMat = new THREE.SpriteMaterial({
    map: moonTex,
    transparent: true,
    depthWrite: false,
    fog: false,
  });

  const sunGlow = new THREE.Sprite(sunGlowMat);
  const sunDisc = new THREE.Sprite(sunDiscMat);
  const moonGlow = new THREE.Sprite(moonGlowMat);
  const moonDisc = new THREE.Sprite(moonDiscMat);
  // Drawn before nearer glass/clouds so they blend over the discs
  for (const s of [sunGlow, sunDisc, moonGlow, moonDisc]) {
    s.renderOrder = -2;
    s.frustumCulled = false;
  }
  group.add(sunGlow, sunDisc, moonGlow, moonDisc);

  const dir = new THREE.Vector3();
  const warm = new THREE.Color(0xff7a2e);
  const noon = new THREE.Color(0xfff3d0);
  const tint = new THREE.Color();

  const update: SunMoonSky['update'] = ({ sun, moon, anchor, distance, cover, visible }) => {
    group.visible = visible;
    if (!visible) return;
    // Stylised angular sizes (real ones are pinpricks on a phone):
    // sun ~3.4 degrees across, moon a touch smaller, glows wide.
    const sunSize = distance * 0.06;
    const moonSize = distance * 0.052;

    const sunUp = smooth(-2.2, -0.2, sun.elevationDeg);
    const sunClear = 1 - cover * 0.88;
    bearing(sun.azimuthDeg, sun.elevationDeg, dir);
    sunDisc.position.copy(anchor).addScaledVector(dir, distance);
    sunGlow.position.copy(sunDisc.position);
    sunDisc.scale.setScalar(sunSize);
    sunGlow.scale.setScalar(sunSize * (3.4 + sun.golden * 2.2));
    // White-gold high up, deep orange sitting on the horizon
    tint.copy(warm).lerp(noon, smooth(0, 22, sun.elevationDeg));
    sunDiscMat.color.copy(tint);
    sunGlowMat.color.copy(tint);
    sunDiscMat.opacity = sunUp * sunClear;
    sunGlowMat.opacity = sunUp * (0.35 + sun.golden * 0.65) * (1 - cover * 0.8);
    sunDisc.visible = sunGlow.visible = sunUp > 0.01;

    const moonUp = smooth(-1.8, -0.1, moon.elevationDeg);
    // Bright at night, a pale ghost by day
    const moonPresence = 0.32 + (1 - sun.daylight) * 0.68;
    paintMoon(moon);
    bearing(moon.azimuthDeg, moon.elevationDeg, dir);
    moonDisc.position.copy(anchor).addScaledVector(dir, distance);
    moonGlow.position.copy(moonDisc.position);
    moonDisc.scale.setScalar(moonSize);
    moonGlow.scale.setScalar(moonSize * (2.6 + moon.illumination * 1.6));
    moonDiscMat.opacity = moonUp * moonPresence * (1 - cover * 0.9);
    moonGlowMat.opacity =
      moonUp * moon.illumination * (1 - sun.daylight) * 0.85 * (1 - cover * 0.85);
    moonDisc.visible = moonGlow.visible = moonUp > 0.01 && moon.illumination > 0.015;
  };

  return { group, update };
}
