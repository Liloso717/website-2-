/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { drawnSurface } from './wallPictures';

export interface PetBirdHandle {
  group: THREE.Group;
  /**
   * One frame of the bird's life: perching, hopping about on the ground,
   * flying loops round the property, and sometimes following Biggs when
   * he's outside. `biggs` is his position; `biggsOutside` whether he's
   * out on the property (yard, patio, roof, driveway) rather than indoors
   * or away in Nashville.
   */
  update: (dt: number, elapsed: number, biggs: THREE.Vector3, biggsOutside: boolean) => void;
  /** A happy chirp and a hop — only ever from a tap, never on its own. */
  chirp: () => void;
}

/** Where the bird lands: feet position, and whether it's a ground roam spot */
interface Spot {
  at: THREE.Vector3;
  ground?: boolean;
  label: string;
}

// Perches and roam spots round the property, all outside the house itself:
// rooftop deck and ledge, patio daybed and fire table, the runway over the
// water, the yard fences, the front pots and mailbox, and open ground.
const SPOTS: Spot[] = [
  { at: new THREE.Vector3(5.55, 7.62, -3.25), label: 'rooftop planter' },
  { at: new THREE.Vector3(1.75, 7.18, 5.35), ground: true, label: 'rooftop deck' },
  { at: new THREE.Vector3(-2.15, 7.72, 8.3), label: 'roof ledge' },
  { at: new THREE.Vector3(-4.38, 0.78, -5.75), label: 'patio daybed' },
  { at: new THREE.Vector3(4.2, 0.62, -9.35), label: 'fire table' },
  { at: new THREE.Vector3(-4.38, 0.34, -8.55), label: 'runway over the water' },
  { at: new THREE.Vector3(9.14, 1.64, -15), label: 'east fence' },
  { at: new THREE.Vector3(-9.44, 1.64, -15), label: 'west fence' },
  { at: new THREE.Vector3(0.5, 1.64, -30.85), label: 'far fence' },
  { at: new THREE.Vector3(-3.22, 0.82, 8.1), label: 'front planter' },
  { at: new THREE.Vector3(2.5, 1.28, 11.55), label: 'mailbox' },
  { at: new THREE.Vector3(0.6, 0.06, -7.2), ground: true, label: 'patio path' },
  { at: new THREE.Vector3(2.2, 0.06, -18.5), ground: true, label: 'the field' },
  { at: new THREE.Vector3(-3.4, 0.06, -20.5), ground: true, label: 'the field' },
  { at: new THREE.Vector3(-1.2, 0.06, 10.6), ground: true, label: 'driveway' },
];

// The house the bird must not clip: footprint and roof height. Flights over
// it cruise well above the roof and billboard; descents happen outside it
// or straight down onto the deck.
const HOUSE = { x0: -12.1, x1: 6.4, z0: -3.9, z1: 7.9, cruiseY: 9.6 };

const crossesHouse = (a: THREE.Vector3, b: THREE.Vector3) => {
  // Segment vs footprint, sampled — plenty for choosing a detour
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const x = a.x + (b.x - a.x) * t;
    const z = a.z + (b.z - a.z) * t;
    if (x > HOUSE.x0 && x < HOUSE.x1 && z > HOUSE.z0 && z < HOUSE.z1) return true;
  }
  return false;
};

/**
 * Biggs's pet bird (Mike's picture, 2026-12-30): green and orange with a
 * black-and-gold patterned belly, crest feathers, a big fan tail, amber
 * eyes, a dark beak and orange legs. It flies loops round the house and
 * property, lands and perches on the rooftop, patio, runway and fences,
 * hops and roams on the ground outside, and sometimes follows Biggs when
 * he's out there. Wing flap, tail fan and head turns throughout; silent
 * unless tapped. Phone-light: a few dozen small meshes, no textures but
 * one painted belly, no lights.
 */
export function buildPetBird(): PetBirdHandle {
  const group = new THREE.Group();
  const body = new THREE.Group(); // pitches and bobs; group carries position + heading
  group.add(body);

  const green = new THREE.MeshStandardMaterial({ color: 0x159947, roughness: 0.72 });
  const deepGreen = new THREE.MeshStandardMaterial({ color: 0x0b6e3c, roughness: 0.75 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.7 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9971c, roughness: 0.38, metalness: 0.55 });
  const black = new THREE.MeshStandardMaterial({ color: 0x17181c, roughness: 0.62 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.32, metalness: 0.25 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0xe8890c, roughness: 0.55 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.18, emissive: 0x92400e, emissiveIntensity: 0.35 });

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = body) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    to.add(mesh);
    return mesh;
  };
  const ball = (r: number, mat: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, to: THREE.Object3D = body) => {
    const mesh = add(new THREE.SphereGeometry(r, 20, 16), mat, x, y, z, to);
    mesh.scale.set(sx, sy, sz);
    return mesh;
  };

  // ---------- the bird, about 0.55m tall standing, facing +z ----------
  // Chubby green body, orange chest, black-and-gold patterned belly
  ball(0.17, green, 0, 0.3, 0, 0.92, 1.08, 1.02);
  ball(0.135, orange, 0, 0.37, 0.085, 0.82, 1.0, 0.72);
  const bellyPaint = drawnSurface(384, 384, true);
  bellyPaint.paint((ctx, W, H) => {
    ctx.fillStyle = '#101114';
    ctx.beginPath();
    ctx.ellipse(W / 2, H / 2, W * 0.48, H * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    // Gold tribal swirls over the black, like the picture
    ctx.strokeStyle = '#d9a521';
    ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      ctx.lineWidth = 7 - (i % 3);
      ctx.beginPath();
      const y = H * (0.16 + i * 0.085);
      ctx.moveTo(W * 0.14, y);
      ctx.bezierCurveTo(W * 0.38, y - H * 0.09, W * 0.62, y + H * 0.09, W * 0.86, y - H * 0.03);
      ctx.stroke();
    }
    ctx.fillStyle = '#d9a521';
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(W / 2 + Math.cos(a) * W * 0.36, H / 2 + Math.sin(a) * H * 0.36, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  const belly = new THREE.Mesh(
    new THREE.SphereGeometry(0.158, 24, 18, Math.PI * 0.22, Math.PI * 0.56, Math.PI * 0.34, Math.PI * 0.52),
    bellyPaint.material
  );
  belly.position.set(0, 0.28, 0.012);
  belly.scale.set(0.94, 1.1, 1.04);
  // Sphere phi range is already centred on +z, the bird's front
  body.add(belly);

  // Head: green crown, orange cheeks and brow, black throat, dark beak, amber eyes
  const head = new THREE.Group();
  head.position.set(0, 0.52, 0.07);
  body.add(head);
  ball(0.115, green, 0, 0.02, 0, 0.95, 0.98, 0.98, head);
  ball(0.085, orange, 0, -0.035, 0.055, 0.9, 0.85, 0.75, head);
  ball(0.055, black, 0, -0.085, 0.075, 0.85, 0.8, 0.6, head);
  [-1, 1].forEach((side) => {
    // Orange brow over each eye
    const brow = ball(0.045, orange, side * 0.062, 0.062, 0.075, 1.15, 0.5, 0.7, head);
    brow.rotation.z = -side * 0.35;
    ball(0.03, eyeMat, side * 0.068, 0.025, 0.088, 1, 1, 0.65, head);
    ball(0.016, black, side * 0.07, 0.028, 0.108, 1, 1, 0.5, head);
    const glint = ball(0.007, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), side * 0.062, 0.04, 0.118, 1, 1, 0.5, head);
    glint.castShadow = false;
  });
  // Hooked dark beak
  const beak = add(new THREE.ConeGeometry(0.045, 0.13, 14), beakMat, 0, -0.01, 0.15, head);
  beak.rotation.x = Math.PI / 2 + 0.38;
  beak.scale.set(0.85, 1, 1.15);
  const lowerBeak = add(new THREE.ConeGeometry(0.032, 0.08, 12), beakMat, 0, -0.055, 0.125, head);
  lowerBeak.rotation.x = Math.PI / 2 + 0.15;

  // Crest: four swept feathers, black with gold tips and one green
  const feather = (len: number, wide: number, mat: THREE.Material, tipMat?: THREE.Material) => {
    const f = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), mat);
    blade.scale.set(wide, len, 0.016);
    blade.position.y = len / 2;
    blade.castShadow = true;
    f.add(blade);
    if (tipMat) {
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), tipMat);
      tip.scale.set(wide * 0.82, len * 0.42, 0.018);
      tip.position.y = len * 0.8;
      tip.castShadow = true;
      f.add(tip);
    }
    return f;
  };
  const crest = new THREE.Group();
  crest.position.set(0, 0.1, -0.03);
  head.add(crest);
  [
    { turn: -0.95, tilt: -0.5, mat: black },
    { turn: -0.62, tilt: -0.72, mat: black },
    { turn: -0.3, tilt: -0.9, mat: deepGreen },
    { turn: 0.02, tilt: -1.02, mat: black },
  ].forEach(({ turn, tilt, mat }) => {
    const f = feather(0.3, 0.045, mat, gold);
    f.rotation.set(tilt, 0, turn);
    crest.add(f);
  });

  // Wings: layered green, orange and black feathers on a shoulder pivot
  const wings = [-1, 1].map((side) => {
    const wing = new THREE.Group();
    wing.position.set(side * 0.13, 0.42, 0.01);
    body.add(wing);
    const rows: [THREE.Material, number, number][] = [
      [green, 0.2, 0],
      [orange, 0.26, -0.07],
      [black, 0.34, -0.15],
    ];
    rows.forEach(([mat, len, dy], row) => {
      for (let i = 0; i < 4; i++) {
        const f = feather(len, 0.055, mat, row === 0 ? gold : undefined);
        f.position.set(side * (0.015 + i * 0.012), dy, 0.055 - i * 0.045);
        f.rotation.set(0.5 + i * 0.14, 0, side * (2.55 - row * 0.16));
        wing.add(f);
      }
    });
    wing.rotation.z = side * 0.18;
    return { wing, side };
  });

  // Fan tail: seven long feathers, green/orange/black with gold shafts
  const tail = new THREE.Group();
  tail.position.set(0, 0.3, -0.15);
  body.add(tail);
  const tailFeathers: THREE.Group[] = [];
  const tailMats = [black, orange, deepGreen, black, green, orange, black];
  for (let i = 0; i < 7; i++) {
    const spread = (i - 3) / 3;
    const f = feather(0.46 - Math.abs(spread) * 0.07, 0.062, tailMats[i], gold);
    f.rotation.set(-0.72, 0, spread * 0.52);
    f.userData.spread = spread;
    tail.add(f);
    tailFeathers.push(f);
  }

  // Orange legs and feet with black claws
  const legs = [-1, 1].map((side) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.07, 0.16, 0.02);
    body.add(leg);
    ball(0.055, deepGreen, 0, -0.01, 0, 0.9, 1.15, 0.9, leg);
    const shin = add(new THREE.CylinderGeometry(0.016, 0.013, 0.15, 8), legMat, 0, -0.1, 0, leg);
    shin.castShadow = false;
    [-0.5, 0, 0.5].forEach((turn) => {
      const toe = add(new THREE.CylinderGeometry(0.011, 0.008, 0.09, 6), legMat, Math.sin(turn) * 0.04, -0.175, 0.04 + Math.cos(turn) * 0.02, leg);
      toe.rotation.set(Math.PI / 2 - 0.12, turn, 0);
      toe.castShadow = false;
      const claw = add(new THREE.ConeGeometry(0.009, 0.035, 6), black, Math.sin(turn) * 0.075, -0.185, 0.095 + Math.cos(turn) * 0.02, leg);
      claw.rotation.set(Math.PI / 2 + 0.5, turn, 0);
      claw.castShadow = false;
    });
    const backToe = add(new THREE.CylinderGeometry(0.01, 0.008, 0.06, 6), legMat, 0, -0.175, -0.035, leg);
    backToe.rotation.x = Math.PI / 2;
    backToe.castShadow = false;
    return leg;
  });

  // ---------- behaviour ----------
  type Mode = 'perch' | 'roam' | 'fly' | 'follow';
  let mode: Mode = 'perch';
  let spot = SPOTS[3]; // starts on the patio daybed
  let timer = 7;
  let heading = 0.6;
  let hopT = 0;
  let roamTarget: THREE.Vector3 | null = null;
  let curve: THREE.CatmullRomCurve3 | null = null;
  let flyT = 0;
  let flyDur = 1;
  let flyTo: Spot | null = null;
  let followT = 0;
  let wantFollow = false;
  let lastBiggsOutside = false;
  let chirpHop = 0;
  const scratchPos = new THREE.Vector3();
  const scratchAhead = new THREE.Vector3();
  const scratchTarget = new THREE.Vector3();
  const scratchBefore = new THREE.Vector3();
  const scratchMove = new THREE.Vector3();
  const scratchDir = new THREE.Vector3();
  let audio: AudioContext | null = null;

  group.position.copy(spot.at);
  group.rotation.y = heading;

  const pickSpot = (near?: THREE.Vector3) => {
    const pool = SPOTS.filter((s) => s !== spot && (!near || s.at.distanceTo(near) < 16));
    return pool[Math.floor(Math.random() * pool.length)] ?? SPOTS[0];
  };

  const startFlight = (to: Spot) => {
    const from = group.position.clone();
    const dest = to.at.clone();
    const points: THREE.Vector3[] = [from];
    const liftY = Math.max(from.y, dest.y) + 1.6;
    points.push(new THREE.Vector3(from.x, Math.max(liftY, from.y + 1.2), from.z));
    if (crossesHouse(from, dest)) {
      // Round the house at cruise height, via the nearer pair of corners
      const corners = [
        new THREE.Vector3(HOUSE.x0 - 1.2, HOUSE.cruiseY, HOUSE.z0 - 1.2),
        new THREE.Vector3(HOUSE.x1 + 1.2, HOUSE.cruiseY, HOUSE.z0 - 1.2),
        new THREE.Vector3(HOUSE.x1 + 1.2, HOUSE.cruiseY, HOUSE.z1 + 1.2),
        new THREE.Vector3(HOUSE.x0 - 1.2, HOUSE.cruiseY, HOUSE.z1 + 1.2),
      ];
      const route = (order: number[]) =>
        order.reduce((sum, ci, i) => sum + corners[ci].distanceTo(i ? corners[order[i - 1]] : from), 0) +
        corners[order[order.length - 1]].distanceTo(dest);
      const orders = [
        [0, 1, 2, 3],
        [3, 2, 1, 0],
        [0, 3],
        [3, 0],
        [1, 2],
        [2, 1],
        [0, 1],
        [1, 0],
        [2, 3],
        [3, 2],
      ];
      const best = orders.reduce((a, b) => (route(a) < route(b) ? a : b));
      // Only detour as far as needed: stop at the first corner with a clear run in
      for (const ci of best) {
        points.push(corners[ci].clone());
        if (!crossesHouse(corners[ci], dest)) break;
      }
    } else if (from.distanceTo(dest) > 7) {
      // A loop out over the property on longer hops, not a straight dash
      const mid = from.clone().add(dest).multiplyScalar(0.5);
      mid.y = Math.max(liftY, 5.5);
      mid.x += (Math.random() - 0.5) * 5;
      mid.z += (Math.random() - 0.5) * 5;
      points.push(mid);
    }
    points.push(new THREE.Vector3(dest.x, Math.max(liftY, dest.y + 1.4), dest.z));
    points.push(dest);
    curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.4);
    flyDur = Math.max(2.2, curve.getLength() / 3.4);
    flyT = 0;
    flyTo = to;
    mode = 'fly';
  };

  const land = (at: Spot) => {
    spot = at;
    group.position.copy(at.at);
    mode = at.ground ? 'roam' : 'perch';
    timer = at.ground ? 9 + Math.random() * 7 : 8 + Math.random() * 10;
    roamTarget = null;
    curve = null;
    // Flew over to Biggs's side of the property to follow him: off it goes
    if (wantFollow && lastBiggsOutside) {
      wantFollow = false;
      mode = 'follow';
      followT = 11 + Math.random() * 6;
    }
  };

  /** Start following, flying round the house first if it's in the way */
  const beginFollow = (biggs: THREE.Vector3) => {
    if (crossesHouse(group.position, biggs) || group.position.distanceTo(biggs) > 9) {
      wantFollow = true;
      startFlight(pickSpot(biggs));
    } else {
      mode = 'follow';
      followT = 11 + Math.random() * 6;
    }
  };

  return {
    group,
    chirp: () => {
      chirpHop = 1;
      try {
        audio ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
        const t0 = audio.currentTime;
        [0, 0.16, 0.34].forEach((delay, i) => {
          const osc = audio!.createOscillator();
          const gain = audio!.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(2100 + i * 350, t0 + delay);
          osc.frequency.exponentialRampToValueAtTime(2900 + i * 300, t0 + delay + 0.09);
          gain.gain.setValueAtTime(0.0001, t0 + delay);
          gain.gain.exponentialRampToValueAtTime(0.06, t0 + delay + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + delay + 0.13);
          osc.connect(gain).connect(audio!.destination);
          osc.start(t0 + delay);
          osc.stop(t0 + delay + 0.15);
        });
      } catch {
        // No audio, no fuss — the hop still happens
      }
    },
    update: (dt, elapsed, biggs, biggsOutside) => {
      lastBiggsOutside = biggsOutside;
      const flying = mode === 'fly' || mode === 'follow';
      timer -= dt;

      if (mode === 'fly' && curve && flyTo) {
        flyT += dt / flyDur;
        const t = Math.min(1, flyT);
        // Ease in and out so take-off and landing are gentle
        const eased = t * t * (3 - 2 * t);
        const pos = curve.getPointAt(eased, scratchPos);
        const ahead = curve.getPointAt(Math.min(1, eased + 0.012), scratchAhead);
        group.position.copy(pos);
        const wantHeading = Math.atan2(ahead.x - pos.x, ahead.z - pos.z);
        let turn = wantHeading - heading;
        while (turn > Math.PI) turn -= Math.PI * 2;
        while (turn < -Math.PI) turn += Math.PI * 2;
        heading += turn * Math.min(1, dt * 5);
        group.rotation.y = heading;
        group.rotation.z = THREE.MathUtils.clamp(-turn * 0.7, -0.55, 0.55);
        body.rotation.x = 0.32 + Math.sin(elapsed * 9) * 0.04;
        if (flyT >= 1) {
          group.rotation.z = 0;
          land(flyTo);
        }
      } else if (mode === 'follow') {
        followT -= dt;
        // Loops round Biggs, a little above his head, never through the house:
        // only entered while he's outside, and it bails to a perch if he goes in
        const a = elapsed * 0.85;
        const target = scratchTarget.set(
          biggs.x + Math.cos(a) * 1.7,
          Math.max(biggs.y + 1.55 + Math.sin(elapsed * 1.7) * 0.25, 1.7),
          biggs.z + Math.sin(a) * 1.7
        );
        // Never through the house: if the loop would swing inside the
        // footprint below the roof, flatten it against the nearest wall
        if (target.y < 8.6 && target.x > HOUSE.x0 && target.x < HOUSE.x1 && target.z > HOUSE.z0 && target.z < HOUSE.z1) {
          const d0 = target.x - HOUSE.x0;
          const d1 = HOUSE.x1 - target.x;
          const d2 = target.z - HOUSE.z0;
          const d3 = HOUSE.z1 - target.z;
          const nearest = Math.min(d0, d1, d2, d3);
          if (nearest === d0) target.x = HOUSE.x0 - 0.4;
          else if (nearest === d1) target.x = HOUSE.x1 + 0.4;
          else if (nearest === d2) target.z = HOUSE.z0 - 0.4;
          else target.z = HOUSE.z1 + 0.4;
        }
        const before = scratchBefore.copy(group.position);
        group.position.lerp(target, Math.min(1, dt * 2.4));
        const move = scratchMove.copy(group.position).sub(before);
        if (move.lengthSq() > 0.000001) {
          const wantHeading = Math.atan2(move.x, move.z);
          let turn = wantHeading - heading;
          while (turn > Math.PI) turn -= Math.PI * 2;
          while (turn < -Math.PI) turn += Math.PI * 2;
          heading += turn * Math.min(1, dt * 6);
          group.rotation.y = heading;
          group.rotation.z = THREE.MathUtils.clamp(-turn * 0.8, -0.6, 0.6);
        }
        body.rotation.x = 0.3;
        if (followT <= 0 || !biggsOutside) {
          group.rotation.z = 0;
          startFlight(pickSpot(biggsOutside ? biggs : undefined));
        }
      } else if (mode === 'roam') {
        // Hops and struts about on the ground near its spot
        if (!roamTarget || group.position.distanceTo(roamTarget) < 0.08) {
          if (Math.random() < 0.45) {
            roamTarget = null;
            hopT = 0;
          } else {
            const next = spot.at.clone();
            next.x += (Math.random() - 0.5) * 2.6;
            next.z += (Math.random() - 0.5) * 2.6;
            next.y = spot.at.y;
            roamTarget = next;
          }
        }
        if (roamTarget) {
          hopT += dt * 2.6;
          const hop = Math.abs(Math.sin(hopT * Math.PI));
          const dir = scratchDir.copy(roamTarget).sub(group.position);
          dir.y = 0;
          const dist = dir.length();
          if (dist > 0.01) {
            dir.normalize();
            group.position.addScaledVector(dir, Math.min(dist, dt * 0.55 * (0.4 + hop)));
            heading = Math.atan2(dir.x, dir.z);
            group.rotation.y = heading;
          }
          body.position.y = hop * 0.07;
          body.rotation.x = 0.1 + hop * 0.12;
        } else {
          body.position.y = 0;
          body.rotation.x = 0.06;
        }
        if (timer <= 0) {
          body.position.y = 0;
          if (biggsOutside && Math.random() < 0.35) beginFollow(biggs);
          else startFlight(pickSpot());
        }
      } else {
        // Perched: settles, looks about, fans its tail now and then
        body.position.y = Math.sin(elapsed * 2.2) * 0.006;
        body.rotation.x = 0.05;
        if (timer <= 0) {
          if (biggsOutside && Math.random() < 0.35) beginFollow(biggs);
          else startFlight(pickSpot());
        }
      }

      // Wings: hard flap in flight (with glide pauses), folded otherwise
      const glide = flying && Math.sin(elapsed * 0.9) > 0.72;
      const flap = flying ? (glide ? 0.12 : Math.sin(elapsed * 17) * 0.95) : 0;
      wings.forEach(({ wing, side }) => {
        const target = flying ? side * (0.55 + flap) : side * 0.18;
        wing.rotation.z += (target - wing.rotation.z) * Math.min(1, dt * (flying ? 22 : 6));
        wing.rotation.x = flying ? -0.15 : 0;
      });
      // Tail fans wide when perched or showing off, streams in flight
      const fan = flying ? 0.35 : 1 + Math.sin(elapsed * 1.3) * 0.18 + chirpHop * 0.5;
      tailFeathers.forEach((f) => {
        f.rotation.z = (f.userData.spread as number) * 0.52 * fan;
        f.rotation.x = flying ? -0.25 : -0.72 - chirpHop * 0.2;
      });
      tail.rotation.x = flying ? 0.35 : 0;
      // Head turns: scanning when perched, steady into the wind when flying
      head.rotation.y = flying ? Math.sin(elapsed * 1.1) * 0.14 : Math.sin(elapsed * 0.7) * 0.55 + Math.sin(elapsed * 2.3) * 0.12;
      head.rotation.x = flying ? -0.18 : Math.sin(elapsed * 1.9) * 0.1 - chirpHop * 0.25;
      crest.rotation.x = Math.sin(elapsed * (flying ? 6 : 2.4)) * (flying ? 0.16 : 0.06) - chirpHop * 0.2;
      // Legs tuck in flight, dangle for landing, plant when down
      const tuck = mode === 'fly' && flyT > 0.12 && flyT < 0.82 ? 1 : mode === 'follow' ? 0.8 : 0;
      legs.forEach((leg) => {
        leg.rotation.x += (tuck * 1.15 - leg.rotation.x) * Math.min(1, dt * 7);
      });
      // Chirp hop
      if (chirpHop > 0) {
        chirpHop = Math.max(0, chirpHop - dt * 1.6);
        if (!flying) body.position.y += Math.sin(chirpHop * Math.PI) * 0.09;
      }
    },
  };
}
