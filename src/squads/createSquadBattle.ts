/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { detectSoftwareWebGL, isMobileOrLowMemDevice, releaseCanvas } from '../dressup/utils/mobilePerf';
import { createSafeWebGLRenderer } from '../utils/safeWebGL';
import { buildArena, FIELD } from './arena';
import { createFieldNav } from './fieldNav';
import { loadFighterKit, type FighterKit, type FighterModel, type Team } from './fighters';

/**
 * Star Struck, in Biggs's backyard: three orange squads against three purple squads, four to a squad, with Biggs leading
 * Orange A. First side to WIN_SCORE takedowns wins, or whoever is ahead when the clock runs out.
 */

export const WIN_SCORE = 60;
export const MATCH_SECONDS = 180;
const SQUAD_SIZE = 4;
const SQUADS = 3;
const RESPAWN = 4;
const BLAST_WAIT = 8;
const BLAST_RADIUS = 4.4;
const SEE = 17;

export type SquadPhase = 'loading' | 'ready' | 'count' | 'play' | 'end' | 'failed';

export interface SquadHud {
  phase: SquadPhase;
  orange: number;
  purple: number;
  seconds: number;
  /** 3, 2, 1 before the whistle */
  countdown: number;
  /** Biggs's health, 0 to 1 */
  health: number;
  /** Seconds until he's back on the field, 0 if he's in it */
  backIn: number;
  /** 0 just used, 1 ready */
  blast: number;
  onMe: boolean;
  takedowns: number;
}

export interface SquadBattleOptions {
  container: HTMLElement;
  onHud: (hud: SquadHud) => void;
  /** Something worth a line on screen */
  onCall?: (text: string, team: Team) => void;
  onHaptic?: (pattern: number) => void;
}

export interface SquadBattle {
  start: () => void;
  setStick: (x: number, y: number) => void;
  setFiring: (firing: boolean) => void;
  blast: () => void;
  /** Squad A stays with Biggs, or goes for the nearest purple squad */
  toggleOnMe: () => void;
  setPaused: (paused: boolean) => void;
  dispose: () => void;
}

interface Fighter {
  team: Team;
  squad: number;
  slot: number;
  hero: boolean;
  model: FighterModel;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  /** Seconds since they went down */
  downFor: number;
  downTurn: number;
  hurtAt: number;
  safeUntil: number;
  stride: number;
  kick: number;
  target: Fighter | null;
  thinkIn: number;
  route: [number, number][];
  strafe: number;
  burst: number;
  shotIn: number;
}

interface Shot {
  live: boolean;
  team: Team;
  from: Fighter | null;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  left: number;
  damage: number;
}

const other = (team: Team): Team => (team === 'orange' ? 'purple' : 'orange');
const turnTo = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

export function createSquadBattle({ container, onHud, onCall, onHaptic }: SquadBattleOptions): SquadBattle {
  const lite = isMobileOrLowMemDevice();
  const software = detectSoftwareWebGL();
  const renderer = createSafeWebGLRenderer({ antialias: !software, alpha: false, powerPreference: lite ? 'default' : 'high-performance' });
  if (!renderer) {
    throw new Error('WebGL unavailable');
  }
  const canvas = renderer.domElement;
  canvas.style.display = 'block';
  canvas.setAttribute('aria-hidden', 'true');
  let sharp = Math.min(window.devicePixelRatio || 1, lite ? 1.6 : 1.75);
  renderer.setPixelRatio(sharp);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = !software;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xe79a86, 46, 150);
  const camera = new THREE.PerspectiveCamera(46, 1, 0.3, 320);
  const arena = buildArena(lite);
  scene.add(arena.group);
  const nav = createFieldNav(arena.blocks);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(arena.skyScene, 0, 0.1, 300);
  pmrem.dispose();
  scene.environment = env.texture;
  scene.environmentIntensity = 0.55;

  scene.add(new THREE.HemisphereLight(0xffd9c2, 0x5b7a4a, 0.9));
  const sun = new THREE.DirectionalLight(0xffe2bd, 3.1);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(lite ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 17, bottom: -17, near: 4, far: 60 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);

  // ---------- shots, sparks and rings ----------
  const shots: Shot[] = Array.from({ length: 90 }, () => ({ live: false, team: 'orange', from: null, x: 0, y: 0, z: 0, vx: 0, vz: 0, left: 0, damage: 0 }));
  const shotMesh = new THREE.InstancedMesh(
    new THREE.CapsuleGeometry(0.062, 0.8, 5, 12).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    shots.length
  );
  shotMesh.frustumCulled = false;
  shotMesh.count = 0;
  scene.add(shotMesh);
  const GLOW: Record<Team, THREE.Color> = { orange: new THREE.Color(1, 0.36, 0.03), purple: new THREE.Color(0.42, 0.1, 1) };
  shots.forEach((_, i) => shotMesh.setColorAt(i, GLOW.orange));

  const dot = document.createElement('canvas');
  dot.width = dot.height = 64;
  const dg = dot.getContext('2d');
  if (dg) {
    const fade = dg.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, 'rgba(255,255,255,1)');
    fade.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    dg.fillStyle = fade;
    dg.fillRect(0, 0, 64, 64);
  }
  const dotTex = new THREE.CanvasTexture(dot);
  const SPARKS = 420;
  const sparkPos = new Float32Array(SPARKS * 3).fill(-99);
  const sparkCol = new Float32Array(SPARKS * 3);
  const sparkVel = new Float32Array(SPARKS * 4);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3));
  const sparkMesh = new THREE.Points(
    sparkGeo,
    new THREE.PointsMaterial({ map: dotTex, size: 0.3, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
  );
  sparkMesh.frustumCulled = false;
  scene.add(sparkMesh);
  let nextSpark = 0;
  const sparks = (x: number, y: number, z: number, team: Team, n: number, power: number) => {
    for (let i = 0; i < n; i++) {
      const k = nextSpark;
      nextSpark = (nextSpark + 1) % SPARKS;
      const a = Math.random() * Math.PI * 2;
      const up = Math.random();
      sparkPos.set([x, y, z], k * 3);
      sparkVel.set([Math.cos(a) * power * (1 - up * 0.5) * Math.random(), up * power * 0.9, Math.sin(a) * power * (1 - up * 0.5) * Math.random(), 0.35 + Math.random() * 0.4], k * 4);
      const c = GLOW[team];
      sparkCol.set([c.r, c.g, c.b], k * 3);
    }
  };

  const flat = (geo: THREE.BufferGeometry) => geo.rotateX(-Math.PI / 2);
  const ringMat = (color: number, opacity: number) =>
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
  const heroRing = new THREE.Mesh(flat(new THREE.RingGeometry(0.56, 0.68, 48)), ringMat(0xffa24a, 0.95));
  const aimRing = new THREE.Mesh(flat(new THREE.RingGeometry(0.62, 0.72, 4, 1, 0.3, Math.PI * 2)), ringMat(0xffffff, 0.95));
  const wave = new THREE.Mesh(flat(new THREE.RingGeometry(0.86, 1, 64)), ringMat(0xffa040, 0));
  heroRing.position.y = aimRing.position.y = 0.035;
  wave.position.y = 0.09;
  aimRing.visible = wave.visible = false;
  scene.add(heroRing, aimRing, wave);
  const flash = new THREE.PointLight(0xff8a30, 0, 12, 1.8);
  scene.add(flash);
  let waveAge = 9;

  // ---------- the squads ----------
  const fighters: Fighter[] = [];
  let hero: Fighter | null = null;
  let kit: FighterKit | null = null;
  const base = (team: Team) => (team === 'orange' ? 1 : -1) * (FIELD.l / 2 - 3.4);
  const place = (f: Fighter) => {
    // Squad A in the middle, B and C either side
    const lane = [0, -9, 9][f.squad];
    f.x = f.hero ? 0 : lane + ((f.slot % 2) * 2 - 1) * 1.1;
    f.z = base(f.team) + (f.team === 'orange' ? 1 : -1) * (f.slot > 1 ? 1.4 : 0);
    nav.settle(f, 0.45);
    f.vx = f.vz = 0;
    f.yaw = f.team === 'orange' ? Math.PI : 0;
    f.hp = f.maxHp;
    f.alive = true;
    f.downFor = 0;
    f.target = null;
    f.route = [];
    f.thinkIn = Math.random() * 0.4;
    f.burst = 0;
    f.shotIn = 0.5 + Math.random();
    f.safeUntil = clock + 1.6;
    f.model.root.visible = true;
    f.model.root.rotation.set(0, f.yaw, 0);
    f.model.root.scale.setScalar(1);
  };

  let clock = 0;
  let phase: SquadPhase = 'loading';
  let left = MATCH_SECONDS;
  let countdown = 0;
  const score: Record<Team, number> = { orange: 0, purple: 0 };
  let takedowns = 0;
  let onMe = true;
  let blastAt = -99;
  const stick = { x: 0, y: 0 };
  let firing = false;
  let paused = false;
  let gone = false;
  let shakeFor = 0;

  const hud = () =>
    onHud({
      phase,
      orange: score.orange,
      purple: score.purple,
      seconds: Math.max(0, Math.ceil(left)),
      countdown: Math.ceil(countdown),
      health: hero ? Math.max(0, hero.hp / hero.maxHp) : 1,
      backIn: hero && !hero.alive ? Math.max(1, Math.ceil(RESPAWN - hero.downFor)) : 0,
      blast: Math.min(1, (clock - blastAt) / BLAST_WAIT),
      onMe,
      takedowns,
    });

  const muzzle = new THREE.Vector3();
  const shoot = (f: Fighter, yaw: number, damage: number) => {
    const s = shots.find((q) => !q.live);
    if (!s) return;
    muzzle.copy(f.model.muzzle).applyAxisAngle(THREE.Object3D.DEFAULT_UP, f.yaw);
    s.live = true;
    s.team = f.team;
    s.from = f;
    // Up against cover, the barrel pokes through it: start the shot from the chest instead
    const poking = !nav.clear(f.x, f.z, f.x + muzzle.x, f.z + muzzle.z);
    s.x = f.x + (poking ? 0 : muzzle.x);
    s.z = f.z + (poking ? 0 : muzzle.z);
    s.y = muzzle.y;
    s.vx = Math.sin(yaw) * 36;
    s.vz = Math.cos(yaw) * 36;
    s.left = 0.62;
    s.damage = damage;
    f.kick = 1;
    sparks(s.x, s.y, s.z, f.team, 2, 1.2);
  };

  const down = (f: Fighter, by: Fighter | null) => {
    f.alive = false;
    f.downFor = 0;
    f.downTurn = Math.random() < 0.5 ? 1 : -1;
    f.target = null;
    if (phase !== 'play') return;
    score[other(f.team)] += 1;
    sparks(f.x, 1.1, f.z, other(f.team), 22, 5);
    if (by?.hero) {
      takedowns += 1;
      onHaptic?.(12);
      if (takedowns % 5 === 0) onCall?.(`${takedowns} takedowns`, 'orange');
    }
    if (f.hero) {
      onHaptic?.(30);
      onCall?.('You’re down. Back in a few seconds', 'purple');
    } else if (!fighters.some((q) => q.team === f.team && q.squad === f.squad && q.alive)) {
      const name = `${f.team === 'orange' ? 'Orange' : 'Purple'} ${'ABC'[f.squad]}`;
      onCall?.(`${name} wiped out`, other(f.team));
    }
    if (score.orange >= WIN_SCORE || score.purple >= WIN_SCORE) finish();
    hud();
  };

  const hurt = (f: Fighter, damage: number, by: Fighter | null) => {
    if (!f.alive || clock < f.safeUntil) return;
    f.hp -= damage;
    f.hurtAt = clock;
    if (!f.target && by?.alive) f.thinkIn = 0;
    if (f.hp <= 0) down(f, by);
  };

  const finish = () => {
    phase = 'end';
    firing = false;
    aimRing.visible = false;
    onHaptic?.(score.orange > score.purple ? 40 : 15);
    hud();
  };

  // ---------- how the squads think ----------
  const nearestSeen = (f: Fighter, range: number, facing?: number) => {
    let best: Fighter | null = null;
    let bestScore = 1e9;
    fighters.forEach((q) => {
      if (q.team === f.team || !q.alive) return;
      const dx = q.x - f.x;
      const dz = q.z - f.z;
      const d = Math.hypot(dx, dz);
      if (d > range) return;
      const off = facing === undefined ? 0 : Math.abs(turnTo(0, Math.atan2(dx, dz) - facing, 1));
      const s = d + off * 4 + (q === f.target ? -2 : 0);
      if (s >= bestScore || !nav.clear(f.x, f.z, q.x, q.z)) return;
      best = q;
      bestScore = s;
    });
    return best as Fighter | null;
  };

  const think = (f: Fighter) => {
    f.thinkIn = 0.3 + Math.random() * 0.3;
    f.target = nearestSeen(f, SEE);
    if (Math.random() < 0.35) f.strafe = Math.random() * 2 - 1;
    const withHero = f.team === 'orange' && f.squad === 0 && onMe && hero;
    let gx = 0;
    let gz = 0;
    if (withHero && hero) {
      // A fan behind and beside Biggs
      const a = hero.yaw + Math.PI + [0, -0.85, 0.85, 0][f.slot];
      const r = f.slot === 3 ? 3.6 : 2.6;
      gx = hero.x + Math.sin(a) * r;
      gz = hero.z + Math.cos(a) * r;
    } else {
      // Their squad's nearest opponents, each member off to their own side
      const mates = fighters.filter((q) => q.team === f.team && q.squad === f.squad && q.alive);
      const mx = mates.reduce((n, q) => n + q.x, 0) / Math.max(1, mates.length);
      const mz = mates.reduce((n, q) => n + q.z, 0) / Math.max(1, mates.length);
      let near = 1e9;
      fighters.forEach((q) => {
        if (q.team === f.team || !q.alive) return;
        const d = Math.hypot(q.x - mx, q.z - mz) + Math.abs(q.squad - f.squad) * 3;
        if (d < near) {
          near = d;
          gx = q.x;
          gz = q.z;
        }
      });
      gx += ((f.slot % 2) * 2 - 1) * 1.8;
      gz += (f.team === 'orange' ? 1 : -1) * (f.slot > 1 ? 2.2 : 0.4);
    }
    const spot = { x: gx, z: gz };
    nav.settle(spot, 0.5);
    f.route = Math.hypot(spot.x - f.x, spot.z - f.z) < 0.7 ? [] : nav.path(f.x, f.z, spot.x, spot.z);
  };

  const runSoldier = (f: Fighter, dt: number) => {
    if ((f.thinkIn -= dt) <= 0) think(f);
    let wx = 0;
    let wz = 0;
    let speed = 3.9;
    const t = f.target && f.target.alive ? f.target : null;
    const step = f.route[0];
    if (step) {
      const dx = step[0] - f.x;
      const dz = step[1] - f.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.45) f.route.shift();
      else {
        wx = dx / d;
        wz = dz / d;
      }
    }
    if (t) {
      const dx = t.x - f.x;
      const dz = t.z - f.z;
      const d = Math.hypot(dx, dz) || 1;
      const keep = f.team === 'orange' && f.squad === 0 && onMe && hero && Math.hypot(hero.x - f.x, hero.z - f.z) > 5.5;
      if (!keep) {
        // Hold the range, sliding side to side
        const push = d > 11 ? 1 : d < 5.5 ? -0.8 : 0;
        wx = (dx / d) * push + (dz / d) * f.strafe * 0.8;
        wz = (dz / d) * push - (dx / d) * f.strafe * 0.8;
        speed = 2.7;
      }
      const aim = Math.atan2(dx, dz);
      f.yaw = turnTo(f.yaw, aim, 1 - Math.exp(-9 * dt));
      f.shotIn -= dt;
      if (f.shotIn <= 0 && Math.abs(turnTo(0, aim - f.yaw, 1)) < 0.25 && d < SEE) {
        if (f.burst <= 0) f.burst = 3 + Math.floor(Math.random() * 3);
        const lead = d / 36;
        const spread = (Math.random() - 0.5) * 0.17;
        shoot(f, Math.atan2(t.x + t.vx * lead - f.x, t.z + t.vz * lead - f.z) + spread, 9);
        f.burst -= 1;
        f.shotIn = f.burst > 0 ? 0.13 : 0.75 + Math.random() * 0.75;
      }
    } else if (wx || wz) {
      f.yaw = turnTo(f.yaw, Math.atan2(wx, wz), 1 - Math.exp(-8 * dt));
    }
    walk(f, wx * speed, wz * speed, dt);
  };

  const walk = (f: Fighter, wx: number, wz: number, dt: number) => {
    const k = 1 - Math.exp(-10 * dt);
    f.vx += (wx - f.vx) * k;
    f.vz += (wz - f.vz) * k;
    const ox = f.x;
    const oz = f.z;
    f.x += f.vx * dt;
    f.z += f.vz * dt;
    // Room between bodies
    fighters.forEach((q) => {
      if (q === f || !q.alive) return;
      const dx = f.x - q.x;
      const dz = f.z - q.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.95 || d < 1e-4) return;
      const shove = ((0.95 - d) / d) * (f.hero ? 0.1 : 0.4);
      f.x += dx * shove;
      f.z += dz * shove;
    });
    nav.settle(f, 0.42);
    const moved = Math.hypot(f.x - ox, f.z - oz);
    const forward = Math.sin(f.yaw) * (f.x - ox) + Math.cos(f.yaw) * (f.z - oz) >= -moved * 0.35 ? 1 : -1;
    f.stride += moved * 2.35 * forward;
    const pace = Math.min(1, moved / Math.max(dt, 1e-3) / (f.hero ? 4.6 : 3.9));
    f.model.pose(f.stride, pace, f.kick, clock + f.slot * 1.7 + f.squad);
  };

  let heroShotIn = 0;
  const runHero = (f: Fighter, dt: number) => {
    const push = Math.min(1, Math.hypot(stick.x, stick.y));
    const wx = stick.x * 5.1;
    const wz = -stick.y * 5.1;
    if (clock - f.hurtAt > 3.2) f.hp = Math.min(f.maxHp, f.hp + 26 * dt);
    const facing = push > 0.15 ? Math.atan2(stick.x, -stick.y) : f.yaw;
    f.target = nearestSeen(f, SEE + 1, facing);
    const aim = f.target ? Math.atan2(f.target.x - f.x, f.target.z - f.z) : facing;
    f.yaw = turnTo(f.yaw, firing ? aim : facing, 1 - Math.exp(-(firing ? 18 : 11) * dt));
    heroShotIn -= dt;
    if (firing && heroShotIn <= 0 && Math.abs(turnTo(0, aim - f.yaw, 1)) < 0.4) {
      heroShotIn = 0.13;
      let yaw = f.yaw;
      if (f.target) {
        const lead = Math.hypot(f.target.x - f.x, f.target.z - f.z) / 36;
        yaw = Math.atan2(f.target.x + f.target.vx * lead * 0.8 - f.x, f.target.z + f.target.vz * lead * 0.8 - f.z);
      }
      shoot(f, yaw + (Math.random() - 0.5) * 0.03, 17);
    }
    walk(f, wx, wz, dt);
    aimRing.visible = Boolean(f.target);
    if (f.target) {
      aimRing.position.set(f.target.x, 0.04, f.target.z);
      aimRing.rotation.y += dt * 2.4;
    }
  };

  const blast = () => {
    if (phase !== 'play' || !hero?.alive || clock - blastAt < BLAST_WAIT) return;
    blastAt = clock;
    // It lands on whoever he's aiming at, or a few steps ahead
    const t = hero.target;
    const reach = t ? Math.min(9, Math.hypot(t.x - hero.x, t.z - hero.z)) : 5;
    const a = t ? Math.atan2(t.x - hero.x, t.z - hero.z) : hero.yaw;
    const x = hero.x + Math.sin(a) * reach;
    const z = hero.z + Math.cos(a) * reach;
    wave.position.set(x, 0.09, z);
    flash.position.set(x, 1.6, z);
    waveAge = 0;
    shakeFor = 0.35;
    sparks(x, 0.5, z, 'orange', 90, 11);
    onHaptic?.(25);
    const by = hero;
    fighters.forEach((q) => {
      if (q.team === 'orange' || !q.alive) return;
      const d = Math.hypot(q.x - x, q.z - z);
      if (d > BLAST_RADIUS) return;
      const out = 7 * (1 - d / (BLAST_RADIUS + 2));
      q.vx += ((q.x - x) / (d || 1)) * out;
      q.vz += ((q.z - z) / (d || 1)) * out;
      hurt(q, 120 * (1 - (d / BLAST_RADIUS) * 0.45), by);
    });
    hud();
  };

  // ---------- each frame ----------
  const spin = new THREE.Matrix4();
  const turnQ = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const spot = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const eye = new THREE.Vector3(0, 12, FIELD.l / 2 + 8);
  const look = new THREE.Vector3(0, 0, FIELD.l / 2 - 8);
  const wantEye = new THREE.Vector3();
  const wantLook = new THREE.Vector3();

  const simulate = (dt: number) => {
    clock += dt;
    if (phase === 'count' && (countdown -= dt) <= 0) {
      phase = 'play';
      onCall?.('Go!', 'orange');
      hud();
    }
    if (phase === 'play' && (left -= dt) <= 0) finish();
    fighters.forEach((f) => {
      f.kick = Math.max(0, f.kick - dt * 9);
      if (!f.alive) {
        f.downFor += dt;
        const fall = Math.min(1, f.downFor / 0.38);
        const { root } = f.model;
        root.rotation.set(-(Math.PI / 2) * fall * fall, f.yaw, 0);
        root.position.set(f.x, 0.14 * fall, f.z);
        const fade = THREE.MathUtils.clamp((f.downFor - 1.3) / 0.4, 0, 1);
        root.scale.setScalar(Math.max(0.001, 1 - fade));
        root.visible = fade < 1;
        if (f.downFor > RESPAWN && phase === 'play') place(f);
        return;
      }
      if (phase === 'play') {
        if (f.hero) runHero(f, dt);
        else runSoldier(f, dt);
      } else {
        f.vx = f.vz = 0;
        f.model.pose(f.stride, 0, 0, clock + f.slot * 1.7 + f.squad);
      }
      f.model.root.position.set(f.x, 0, f.z);
      f.model.root.rotation.set(0, f.yaw, 0);
      f.model.root.visible = clock > f.safeUntil || phase !== 'play' || Math.sin(clock * 26) > -0.4;
    });

    let n = 0;
    shots.forEach((s) => {
      if (!s.live) return;
      const nx = s.x + s.vx * dt;
      const nz = s.z + s.vz * dt;
      s.left -= dt;
      let hit: Fighter | null = null;
      let near = 1e9;
      const len2 = (nx - s.x) ** 2 + (nz - s.z) ** 2 || 1;
      fighters.forEach((q) => {
        if (q.team === s.team || !q.alive) return;
        const t = THREE.MathUtils.clamp(((q.x - s.x) * (nx - s.x) + (q.z - s.z) * (nz - s.z)) / len2, 0, 1);
        const d = Math.hypot(s.x + (nx - s.x) * t - q.x, s.z + (nz - s.z) * t - q.z);
        if (d < 0.46 && t < near) {
          near = t;
          hit = q;
        }
      });
      if (!nav.clear(s.x, s.z, nx, nz)) {
        s.live = false;
        sparks(s.x, s.y, s.z, s.team, 4, 2.4);
        return;
      }
      if (hit) {
        s.live = false;
        const struck = hit as Fighter;
        sparks(struck.x, s.y, struck.z, s.team, 5, 2.6);
        hurt(struck, s.damage, s.from);
        return;
      }
      s.x = nx;
      s.z = nz;
      if (s.left <= 0 || Math.abs(nx) > FIELD.w / 2 + 2 || Math.abs(nz) > FIELD.l / 2 + 2) {
        s.live = false;
        return;
      }
      turnQ.setFromAxisAngle(up, Math.atan2(s.vx, s.vz));
      spin.compose(spot.set(s.x, s.y, s.z), turnQ, one);
      shotMesh.setMatrixAt(n, spin);
      shotMesh.setColorAt(n, GLOW[s.team]);
      n += 1;
    });
    shotMesh.count = n;
    shotMesh.instanceMatrix.needsUpdate = true;
    if (shotMesh.instanceColor) shotMesh.instanceColor.needsUpdate = true;

    for (let i = 0; i < SPARKS; i++) {
      if (sparkVel[i * 4 + 3] <= 0) continue;
      sparkVel[i * 4 + 3] -= dt;
      sparkVel[i * 4 + 1] -= 9 * dt;
      for (let k = 0; k < 3; k++) sparkPos[i * 3 + k] += sparkVel[i * 4 + k] * dt;
      if (sparkPos[i * 3 + 1] < 0.03) sparkPos[i * 3 + 1] = 0.03;
      const dim = Math.exp(-3.2 * dt);
      for (let k = 0; k < 3; k++) sparkCol[i * 3 + k] *= dim;
      if (sparkVel[i * 4 + 3] <= 0) sparkPos[i * 3 + 1] = -99;
    }
    sparkGeo.attributes.position.needsUpdate = true;
    sparkGeo.attributes.color.needsUpdate = true;

    waveAge += dt;
    const w = Math.min(1, waveAge / 0.45);
    wave.visible = w < 1;
    wave.scale.setScalar(0.3 + BLAST_RADIUS * (1 - (1 - w) ** 3));
    (wave.material as THREE.MeshBasicMaterial).opacity = (1 - w) * 0.95;
    flash.intensity = Math.max(0, 1 - waveAge / 0.3) * 160;
  };

  const aimCamera = (dt: number) => {
    const wide = camera.aspect > 1;
    const { x, z } = hero ?? { x: 0, z: base('orange') };
    const before = phase === 'ready' || phase === 'loading';
    if (before) {
      // Biggs up front with his squad behind him, seen from the field
      const sway = Math.sin(clock * 0.35) * 0.5;
      wantEye.set(x + 0.5 + sway, 1.25, z - (wide ? 3.9 : 5));
      wantLook.set(x + (wide ? 1.75 : 0), wide ? 1.25 : 1.15, z + 0.6);
    } else {
      const d = wide ? 1 : 1.12;
      wantEye.set(x * 0.9, 7.1 * d, z + 7.4 * d);
      wantLook.set(x * 0.9, 0.5, z - (wide ? 2.2 : 2.9));
    }
    const k = before && phase === 'loading' ? 1 : 1 - Math.exp(-(phase === 'count' ? 2.6 : 7) * dt);
    eye.lerp(wantEye, k);
    look.lerp(wantLook, k);
    camera.position.copy(eye);
    if (shakeFor > 0) {
      shakeFor -= dt;
      camera.position.x += (Math.random() - 0.5) * shakeFor * 0.6;
      camera.position.y += (Math.random() - 0.5) * shakeFor * 0.6;
    }
    camera.lookAt(look);
    sun.target.position.set(x * 0.7, 0, z - (before ? 0 : 3));
    sun.position.copy(sun.target.position).add(spot.set(-11, 19, 9));
    heroRing.visible = Boolean(hero?.alive) && !before;
    heroRing.position.set(x, 0.035, z);
    fighters.forEach((f) => {
      if (!f.hero) f.model.setFar(Math.hypot(f.x - eye.x, f.z - eye.z) > (lite ? 12 : 18));
    });
  };

  let raf = 0;
  let last = 0;
  let hudIn = 0;
  let slowFor = 0;
  let frames = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const real = Math.min(0.25, (now - last) / 1000);
    last = now;
    const dt = Math.min(0.05, real);
    simulate(dt);
    if (gone) return;
    aimCamera(dt);
    renderer.render(scene, camera);
    if ((hudIn -= dt) <= 0 && phase !== 'loading') {
      hudIn = 0.12;
      hud();
    }
    // A phone that can't keep up gets a softer picture, not a slower game
    if (++frames > 40) {
      slowFor = real > 0.03 ? slowFor + real : Math.max(0, slowFor - real * 0.5);
      if (slowFor > 1.6 && sharp > 1) {
        slowFor = 0;
        sharp = Math.max(1, sharp - 0.25);
        renderer.setPixelRatio(sharp);
      }
    }
  };
  const run = () => {
    cancelAnimationFrame(raf);
    if (gone || paused || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  const resize = () => {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = w > h ? 44 : 54;
    camera.updateProjectionMatrix();
    if (kit) renderer.render(scene, camera);
  };
  const watcher = new ResizeObserver(resize);
  watcher.observe(container);
  resize();
  document.addEventListener('visibilitychange', run);

  const fail = () => {
    if (gone) return;
    phase = 'failed';
    hud();
  };
  canvas.addEventListener('webglcontextlost', fail);

  hud();
  void (async () => {
    try {
      const loaded = await loadFighterKit(lite);
      if (gone) {
        loaded.dispose();
        return;
      }
      kit = loaded;
      const star = (await loaded.biggs()) ?? loaded.trooper('orange');
      if (gone) {
        loaded.dispose();
        return;
      }
      (['orange', 'purple'] as Team[]).forEach((team) => {
        for (let squad = 0; squad < SQUADS; squad++)
          for (let slot = 0; slot < SQUAD_SIZE; slot++) {
            const isHero = team === 'orange' && squad === 0 && slot === 0;
            const maxHp = isHero ? 170 : 100;
            const model = isHero ? star : loaded.trooper(team);
            const f: Fighter = {
              team, squad, slot, hero: isHero, model, maxHp, hp: maxHp,
              x: 0, z: 0, vx: 0, vz: 0, yaw: 0, alive: true, downFor: 0, downTurn: 1, hurtAt: -99, safeUntil: 0,
              stride: Math.random() * 6, kick: 0, target: null, thinkIn: 0, route: [], strafe: 0, burst: 0, shotIn: 1,
            };
            scene.add(model.root);
            fighters.push(f);
            if (isHero) hero = f;
          }
      });
      lineUp();
      phase = 'ready';
      clock += 2;
      simulate(0);
      aimCamera(10);
      hud();
      run();
    } catch {
      fail();
    }
  })();

  function lineUp() {
    fighters.forEach(place);
    // Squad A stands round Biggs
    fighters.forEach((f) => {
      if (f.team !== 'orange' || f.squad !== 0 || f.hero || !hero) return;
      f.x = hero.x + [0, -1.35, 1.35, 0][f.slot];
      f.z = hero.z + (f.slot === 3 ? 2 : 1.1);
      nav.settle(f, 0.45);
    });
  }

  return {
    start: () => {
      if (phase !== 'ready' && phase !== 'end') return;
      score.orange = score.purple = takedowns = 0;
      left = MATCH_SECONDS;
      countdown = 3;
      blastAt = clock - BLAST_WAIT;
      onMe = true;
      firing = false;
      shots.forEach((s) => (s.live = false));
      lineUp();
      phase = 'count';
      hud();
    },
    setStick: (x, y) => {
      stick.x = x;
      stick.y = y;
    },
    setFiring: (next) => {
      firing = next;
    },
    blast,
    toggleOnMe: () => {
      onMe = !onMe;
      onCall?.(onMe ? 'Squad A, on me' : 'Squad A, attack!', 'orange');
      hud();
    },
    setPaused: (next) => {
      paused = next;
      if (kit) run();
    },
    dispose: () => {
      gone = true;
      cancelAnimationFrame(raf);
      watcher.disconnect();
      document.removeEventListener('visibilitychange', run);
      canvas.removeEventListener('webglcontextlost', fail);
      kit?.dispose();
      arena.dispose();
      env.dispose();
      [shotMesh, sparkMesh, heroRing, aimRing, wave].forEach((o) => {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      });
      shotMesh.dispose();
      dotTex.dispose();
      releaseCanvas(dot);
      sun.shadow.map?.dispose();
      renderer.dispose();
      releaseCanvas(canvas);
      canvas.remove();
    },
  };
}

