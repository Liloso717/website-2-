/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import type { ModelPoseId } from '../types/wardrobe';

/**
 * Lookbook poses for 3D Biggs. A pose says where his hands go and how his weight sits; the arms are worked out
 * from that, and every joint glides to its new place on its own spring, so he moves like a person would:
 * hips first, then chest and head, with arms and fingers arriving last.
 */

type Triple = [x: number, y: number, z: number];

interface ArmPose {
  /** Where the wrist goes, from the middle of his chest joint, in metres. Leave out to let the arm hang */
  wrist?: Triple;
  /** Which way the elbow points */
  elbow?: Triple;
  /** Wrist bend, then twist */
  hand?: Triple;
  /** 0 = open hand, 1 = fist */
  curl?: number;
}

interface BodyPose {
  /** Turns all of him, to his left */
  turn?: number;
  /** Hips: sideways shift in metres, then tilt and twist */
  hips?: Triple;
  chest?: Triple;
  head?: Triple;
  /** Each leg: forward, twist, out. His right, then his left */
  legs?: [Triple, Triple];
  /** How far each knee bends */
  knees?: [number, number];
  /** His right arm, on the left as you face him */
  right?: ArmPose;
  left?: ArmPose;
}

const ON_HIP: ArmPose = { elbow: [1, 0.05, -0.55], hand: [0.15, 0, 0.5], curl: 0.55 };

export const POSES_3D: Record<ModelPoseId, BodyPose> = {
  default: {},
  'relaxed-stand': {
    turn: -0.14,
    hips: [0.028, 0.05, 0.1],
    chest: [0.01, -0.12, -0.075],
    head: [0.02, 0.12, 0.05],
    legs: [[-0.06, -0.16, 0.08], [0.02, 0.12, 0.0]],
    knees: [0.16, 0],
    right: { wrist: [-0.25, -0.02, 0.1], elbow: [-0.6, -0.1, -1], curl: 0.45 },
    left: { wrist: [0.215, 0.035, 0.17], elbow: [0.6, -0.1, -1], hand: [0.1, 0, 0.1], curl: 0.5 },
  },
  'bboy-cross': {
    hips: [0, 0, 0],
    chest: [-0.05, 0, 0],
    head: [0.02, 0.06, 0.07],
    legs: [[0, -0.2, 0.13], [0, 0.2, 0.13]],
    right: { wrist: [0.085, 0.165, 0.2], elbow: [-1, -0.5, 0.1], hand: [0, 0, 0.35], curl: 0.35 },
    left: { wrist: [-0.085, 0.2, 0.25], elbow: [1, -0.5, 0.2], hand: [0, 0, -0.35], curl: 0.4 },
  },
  'hip-pop': {
    turn: 0.1,
    hips: [-0.035, -0.08, -0.08],
    chest: [-0.03, 0.12, 0.1],
    head: [-0.02, -0.12, -0.07],
    legs: [[0.02, -0.12, 0.02], [-0.1, 0.22, 0.13]],
    knees: [0, 0.2],
    right: { ...ON_HIP, wrist: [-0.232, 0.015, -0.01], elbow: [-1, 0.05, -0.55], hand: [0.15, 0, -0.5] },
    left: { ...ON_HIP, wrist: [0.232, 0.015, -0.01] },
  },
  'chain-flex': {
    turn: -0.12,
    hips: [0.03, 0.06, 0.06],
    chest: [0, -0.1, -0.07],
    head: [0.1, 0.08, 0.07],
    legs: [[-0.08, -0.2, 0.1], [0, 0.14, 0.02]],
    knees: [0.18, 0],
    right: { wrist: [-0.105, 0.2, 0.225], elbow: [-1, -0.6, 0], hand: [-0.1, 0, -0.35], curl: 0.75 },
    left: { ...ON_HIP, wrist: [0.232, 0.015, -0.01] },
  },
  'shades-adjust': {
    turn: 0.12,
    hips: [-0.03, -0.05, -0.06],
    chest: [-0.02, 0.1, 0.06],
    head: [0.07, -0.06, -0.08],
    legs: [[0, -0.12, 0.02], [-0.07, 0.2, 0.1]],
    knees: [0, 0.15],
    right: { curl: 0.45 },
    left: { wrist: [0.165, 0.605, 0.165], elbow: [1, -0.6, 0.25], hand: [0.1, 0, -0.5], curl: 0.4 },
  },
  'hype-throw': {
    chest: [-0.07, 0, 0],
    head: [-0.1, 0, 0.04],
    legs: [[0, -0.22, 0.17], [0, 0.22, 0.17]],
    knees: [0.06, 0.06],
    right: { wrist: [-0.4, 0.61, 0.13], elbow: [-0.8, -1, 0.1], hand: [-0.15, 0, 0.12], curl: 0.12 },
    left: { wrist: [0.4, 0.61, 0.13], elbow: [0.8, -1, 0.1], hand: [-0.15, 0, -0.12], curl: 0.12 },
  },
  'cover-three-quarter': {
    turn: 0.72,
    hips: [0.02, 0.04, 0],
    chest: [-0.02, -0.16, -0.03],
    head: [0.02, -0.46, 0.05],
    legs: [[-0.12, -0.1, 0.05], [0.08, 0.14, 0.04]],
    knees: [0.12, 0.05],
    right: { wrist: [-0.21, 0.02, 0.15], elbow: [-0.6, 0, -1], curl: 0.55 },
    left: { ...ON_HIP, wrist: [0.232, 0.015, 0] },
  },
  'lookback-drip': {
    turn: 2.7,
    hips: [-0.02, -0.05, -0.1],
    chest: [0, -0.3, 0.03],
    head: [0.03, -0.8, 0.05],
    legs: [[-0.04, -0.1, 0.06], [-0.16, 0.18, 0.08]],
    knees: [0.03, 0.26],
    right: { wrist: [-0.255, -0.03, 0.05], curl: 0.45, elbow: [-0.5, 0, -1] },
    left: { ...ON_HIP, wrist: [0.232, 0.015, -0.01] },
  },
};

const UPPER = 0.24;
const LOWER = 0.215;
const q = new THREE.Quaternion();
const a = new THREE.Vector3();
const b = new THREE.Vector3();
const c = new THREE.Vector3();
const basis = new THREE.Matrix4();
const euler = new THREE.Euler();

/** Turns for the upper arm and the forearm that put the wrist at `to`, measured from the shoulder */
function bendArm(to: THREE.Vector3, elbow: Triple): [THREE.Quaternion, THREE.Quaternion] {
  const reach = Math.min(UPPER + LOWER - 0.003, Math.max(0.12, to.length()));
  const along = a.copy(to).normalize();
  // The elbow leans toward its side, square to the line from shoulder to wrist
  const out = b.set(...elbow);
  out.addScaledVector(along, -out.dot(along)).normalize();
  const near = (UPPER ** 2 + reach ** 2 - LOWER ** 2) / (2 * reach);
  const off = Math.sqrt(Math.max(0, UPPER ** 2 - near ** 2));
  const joint = new THREE.Vector3().copy(along).multiplyScalar(near).addScaledVector(out, off);
  const down = joint.clone().normalize();
  const fore = new THREE.Vector3().copy(along).multiplyScalar(reach).sub(joint).normalize();
  // His elbow is a hinge that folds forward, so the forearm has to swing in the upper arm's own front
  const front = fore.clone().addScaledVector(down, -fore.dot(down));
  if (front.lengthSq() < 1e-5) front.set(0, 0, 1).addScaledVector(down, -down.z);
  front.normalize();
  const up = down.clone().negate();
  const side = c.crossVectors(up, front).normalize();
  basis.makeBasis(side, up, front);
  const upper = new THREE.Quaternion().setFromRotationMatrix(basis);
  const bend = Math.acos(Math.min(1, Math.max(-1, down.dot(fore))));
  const lower = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -bend);
  return [upper, lower];
}

/** One joint on a spring: it speeds up, glides and settles without a jolt, whenever it's sent somewhere new */
class SpringTurn {
  private readonly goal = new THREE.Quaternion();
  private readonly spin = new THREE.Vector3();
  readonly now = new THREE.Quaternion();
  constructor(private readonly quick: number) {}
  aim(to: THREE.Quaternion) {
    this.goal.copy(to);
  }
  snap() {
    this.now.copy(this.goal);
    this.spin.set(0, 0, 0);
  }
  step(dt: number) {
    // What's left to turn, as an axis scaled by its angle
    q.copy(this.now).invert().premultiply(this.goal);
    if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
    const angle = 2 * Math.acos(Math.min(1, q.w));
    const s = Math.sqrt(Math.max(1e-9, 1 - q.w * q.w));
    const k = angle > 1e-4 ? angle / s : 2;
    a.set(q.x * k, q.y * k, q.z * k);
    // Slightly under-damped, for a little life at the end
    const w = this.quick;
    this.spin.addScaledVector(a, w * w * dt).multiplyScalar(1 / (1 + 1.84 * w * dt));
    const turn = this.spin.length() * dt;
    if (turn < 1e-6) return;
    this.now.premultiply(q.setFromAxisAngle(b.copy(this.spin).normalize(), turn)).normalize();
  }
}

const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky'];

export interface Poser {
  /** Sends him to a pose. Right away if `now`, otherwise at his own pace */
  strike: (id: ModelPoseId, now?: boolean) => void;
  /** How far the pose turns him */
  turn: () => number;
  /** Moves everything along. False once he has settled */
  step: (dt: number, seconds: number, calm: number) => void;
}

/** Runs the poses on his joints */
export function createPoser(joints: Record<string, THREE.Object3D>): Poser {
  const pelvisAt = { x: 0, y: joints.Pelvis.position.y };
  const springs = new Map<string, SpringTurn>();
  // Hips lead, hands and fingers trail
  const PACE: [RegExp, number][] = [[/Pelvis|Leg|Shin/, 8.5], [/Torso/, 7.6], [/Head/, 7], [/^Arm/, 7.2], [/Forearm/, 6.6], [/Wrist/, 6], [/./, 7.5]];
  const spring = (name: string) => {
    let s = springs.get(name);
    if (!s) springs.set(name, (s = new SpringTurn(PACE.find(([kind]) => kind.test(name))![1])));
    return s;
  };
  const face = (name: string, x: number, y: number, z: number) => spring(name).aim(q.setFromEuler(euler.set(x, y, z)));

  let turn = 0;
  let shift = 0;
  let dip = 0;
  let sway = { x: 0, dx: 0, y: 0, dy: 0 };

  const strike = (id: ModelPoseId, now = false) => {
    const pose = POSES_3D[id] ?? POSES_3D.default;
    turn = pose.turn ?? 0;
    const [hx, hz, hy] = pose.hips ?? [0, 0, 0];
    shift = hx;
    const [cx, cy, cz] = pose.chest ?? [0, 0, 0];
    face('Pelvis', 0, hy, hz);
    // His chest stays level over tilted hips
    face('Torso', cx, cy, cz);
    face('Head', ...((pose.head ?? [-0.02, 0, 0]) as Triple));
    const legs = pose.legs ?? [[0, 0, 0.035], [0, 0, 0.035]];
    const knees = pose.knees ?? [0, 0];
    dip = 0;
    (['L', 'R'] as const).forEach((S, i) => {
      const side = i ? 1 : -1;
      const [fx, fy, fz] = legs[i];
      const knee = knees[i];
      // Bending the knee brings the thigh forward, so the foot stays under him
      face(`Leg${S}`, fx - knee * 0.55, fy, side * fz - hz);
      face(`Shin${S}`, knee, 0, 0);
      dip = Math.max(dip, 0.72 * (1 - Math.cos(Math.max(fz, 0))) * 0.9);
      const arm = i ? pose.left : pose.right;
      const curl = arm?.curl ?? 0.3;
      if (arm?.wrist) {
        const to = new THREE.Vector3(...arm.wrist).sub(joints[`Arm${S}`].position);
        const [upper, lower] = bendArm(to, arm.elbow ?? [side * 0.5, -0.2, -1]);
        spring(`Arm${S}`).aim(upper);
        spring(`Forearm${S}`).aim(lower);
      } else {
        face(`Arm${S}`, 0.04, 0, side * 0.17);
        face(`Forearm${S}`, -0.2, 0, -side * 0.03);
      }
      face(`Wrist${S}`, ...((arm?.hand ?? [0, 0, 0]) as Triple));
      FINGERS.forEach((finger, f) => {
        face(`${finger}Base${S}`, 0, 0, -side * (0.06 + curl * (0.75 + f * 0.1)));
        face(`${finger}Mid${S}`, 0, 0, -side * (0.1 + curl * 0.95));
      });
      face(`ThumbBase${S}`, -curl * 0.35, 0, -side * curl * 0.45);
    });
    if (now) {
      springs.forEach((s) => s.snap());
      sway = { x: shift, dx: 0, y: dip, dy: 0 };
    }
  };
  strike('default', true);

  const extra = new THREE.Quaternion();
  const breathe = (name: string, x: number, y: number, z: number) => joints[name].quaternion.multiply(extra.setFromEuler(euler.set(x, y, z)));

  return {
    strike,
    turn: () => turn,
    step: (dt, t, calm) => {
      // Small steps keep the springs steady when the phone drops a frame
      const parts = Math.max(1, Math.ceil(dt / 0.02));
      const h = dt / parts;
      for (let i = 0; i < parts; i++) {
        springs.forEach((s) => s.step(h));
        const w = 8.5;
        sway.dx = (sway.dx + (shift - sway.x) * w * w * h) / (1 + 2 * w * h);
        sway.x += sway.dx * h;
        sway.dy = (sway.dy + (dip - sway.y) * w * w * h) / (1 + 2 * w * h);
        sway.y += sway.dy * h;
      }
      springs.forEach((s, name) => joints[name]?.quaternion.copy(s.now));
      // Never quite still: breath, a slow shift of weight, a look around
      const breath = Math.sin(t * 1.5) * calm;
      joints.Pelvis.position.x = pelvisAt.x + sway.x + Math.sin(t * 0.55) * 0.004 * calm;
      joints.Pelvis.position.y = pelvisAt.y - sway.y;
      breathe('Torso', breath * 0.008, Math.sin(t * 0.5) * 0.02 * calm, 0);
      breathe('Head', breath * 0.008, Math.sin(t * 0.42) * 0.06 * calm, Math.sin(t * 0.31) * 0.012 * calm);
      breathe('ArmL', 0, 0, -breath * 0.008);
      breathe('ArmR', 0, 0, breath * 0.008);
    },
  };
}
