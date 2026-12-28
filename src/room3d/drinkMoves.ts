/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

/**
 * How Biggs has a bottle of Some Smooth, in seconds from when it's in his hand: he shakes it up, twists the cap off with
 * his other hand and pockets it, drinks, and the energy hits. After that it's a sip now and then from the open bottle.
 */
export const CAP_OFF = 3.72;
export const CHARGED = 8.75;
const ROUTINE = 10.5;
const NEXT_SIP = 9;

export interface DrinkPose {
  /** Where the middle of the bottle is on his chest, and how it's turned */
  at: THREE.Vector3;
  turn: THREE.Euler;
  /** 1 with the bottle at his mouth: `tip` is then how far it's tipped up */
  sip: number;
  tip: number;
  /** How far round the cap has been twisted, and how far it has come up its thread (0 to 1) */
  twist: number;
  /** His other hand: how much it has left what it was doing, 0 at the cap to 1 at his pocket, and a flex when the energy hits */
  other: number;
  pocket: number;
  flex: number;
  /** Looking down at the bottle while he opens it */
  look: number;
}

const ramp = (t: number, from: number, to: number) => THREE.MathUtils.smoothstep(t, from, to);
const during = (t: number, a: number, b: number, c: number, d: number) => ramp(t, a, b) - ramp(t, c, d);

export function newDrinkPose(): DrinkPose {
  return { at: new THREE.Vector3(), turn: new THREE.Euler(), sip: 0, tip: 0, twist: 0, other: 0, pocket: 0, flex: 0, look: 0 };
}

/** `hisEyes` is when you're looking out of them: he holds it further out and higher, where you can see it */
export function drinkPose(t: number, out: DrinkPose, hisEyes = false): DrinkPose {
  const shake = during(t, 0.3, 0.55, 2.0, 2.25);
  const open = during(t, 2.15, 2.6, 4.0, 4.5);
  const later = t > ROUTINE ? (t - ROUTINE) % NEXT_SIP : 0;
  const first = during(t, 4.75, 5.4, 8.0, 8.6);
  const sip = Math.max(first, during(later, 6.4, 7.0, 8.0, 8.7));

  // Held low, then up beside his shoulder for the shake, then in front of his chest to open it
  const { at, turn } = out;
  at.set(-0.19, 0.13, 0.3);
  at.lerp(hisEyes ? SHAKE_SEEN : SHAKE_AT, shake);
  at.lerp(hisEyes ? OPEN_SEEN : OPEN_AT, open);
  const beat = t * Math.PI * 2 * 4.4;
  at.y += Math.sin(beat) * 0.062 * shake;
  at.z += Math.cos(beat) * 0.018 * shake;
  turn.set(0.16 * open + (0.12 + Math.sin(beat + 0.9) * 0.34) * shake, 0.12 * (1 - Math.max(sip, open)), (0.2 + Math.sin(beat * 0.5) * 0.06) * shake);

  // The further he gets through it the higher it goes, with a little lift on each gulp
  const drunk = first > 0 ? ramp(t, 5.4, 8.0) : ramp(later, 7.0, 8.0) * 0.4;
  const gulp = Math.max(0, Math.sin((t - 5.4) * Math.PI * 2 * 1.35)) * (sip > 0.98 ? 1 : 0);
  out.sip = sip;
  out.tip = (hisEyes ? 1.24 + drunk * 0.16 : 1.7 + drunk * 0.55) + gulp * 0.05;

  // Two twists, letting go to take hold again in between
  out.twist = (ramp(t, 2.7, 3.08) + ramp(t, 3.32, 3.66)) / 2;
  out.other = during(t, 2.2, 2.65, 4.45, 4.85) + during(t, 8.75, 9.05, 9.75, 10.2);
  out.pocket = ramp(t, 3.86, 4.45);
  out.flex = t > 6 ? 1 : 0;
  out.look = open;
  return out;
}

const SHAKE_AT = new THREE.Vector3(-0.2, 0.34, 0.27);
const OPEN_AT = new THREE.Vector3(-0.05, 0.2, 0.3);
const SHAKE_SEEN = new THREE.Vector3(-0.1, 0.42, 0.4);
const OPEN_SEEN = new THREE.Vector3(-0.04, 0.37, 0.39);

/** Bolts that climb round him when the energy hits, and the drops that jump out as the cap comes off */
export function buildDrinkBursts() {
  const bolt = new THREE.Shape();
  [[0.018, 0.075], [-0.034, -0.008], [-0.006, -0.008], [-0.018, -0.075], [0.034, 0.012], [0.006, 0.012]].forEach(([x, y], i) => (i ? bolt.lineTo(x, y) : bolt.moveTo(x, y)));
  const COUNT = 12;
  const bolts = new THREE.InstancedMesh(new THREE.ShapeGeometry(bolt), new THREE.MeshBasicMaterial({ color: 0xffd23f, side: THREE.DoubleSide }), COUNT);
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0055, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff5c9b }), COUNT);
  const spot = new THREE.Object3D();
  [bolts, drops].forEach((mesh) => {
    mesh.frustumCulled = false;
    mesh.visible = false;
  });
  return {
    bolts,
    drops,
    /** `since` is how long ago the energy hit him, or a negative number when it hasn't */
    charge(since: number) {
      bolts.visible = since >= 0 && since < 2;
      if (!bolts.visible) return;
      for (let i = 0; i < COUNT; i++) {
        const t = THREE.MathUtils.clamp((since - (i % 4) * 0.09 - Math.floor(i / 4) * 0.2) / 1.25, 0, 1);
        const round = (i / COUNT) * Math.PI * 2 * 2.7 + t * 2.6;
        const out = 0.34 + Math.sin(t * Math.PI) * 0.12;
        spot.position.set(Math.sin(round) * out, 0.25 + t * 1.6, Math.cos(round) * out);
        spot.rotation.set(0, round, 0);
        spot.scale.setScalar(Math.sin(t * Math.PI) * (1.1 + (i % 3) * 0.25) + 1e-4);
        spot.updateMatrix();
        bolts.setMatrixAt(i, spot.matrix);
      }
      bolts.instanceMatrix.needsUpdate = true;
    },
    /** `since` is how long ago the cap came off */
    pop(since: number, lip: THREE.Vector3) {
      drops.visible = since >= 0 && since < 0.55;
      if (!drops.visible) return;
      for (let i = 0; i < COUNT; i++) {
        const round = i * 2.4;
        const out = (0.12 + (i % 4) * 0.05) * since;
        spot.position.set(lip.x + Math.sin(round) * out, lip.y + (0.55 + (i % 3) * 0.2) * since - 2.1 * since * since, lip.z + Math.cos(round) * out);
        spot.rotation.set(0, 0, 0);
        spot.scale.setScalar((1 - since / 0.55) * (0.7 + (i % 3) * 0.35) + 1e-4);
        spot.updateMatrix();
        drops.setMatrixAt(i, spot.matrix);
      }
      drops.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      [bolts, drops].forEach((mesh) => {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        mesh.dispose();
      });
    },
  };
}
