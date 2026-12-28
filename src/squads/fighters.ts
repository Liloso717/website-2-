/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { buildBiggsJoints, loadBiggsBody } from '../room3d/biggsBody';
import { softBox } from '../room3d/softBox';
import { Joiner } from './shapes';

export type Team = 'orange' | 'purple';

/** Someone who can be posed: walking, shooting, or knocked down */
export interface FighterModel {
  root: THREE.Group;
  /** Where shots come out, in the root's own space */
  muzzle: THREE.Vector3;
  /** `stride` runs on as they move, `pace` is 0 standing to 1 flat out, `kick` is the gun's recoil */
  pose: (stride: number, pace: number, kick: number, time: number) => void;
  /** Swaps to a lighter copy when they're far away */
  setFar: (far: boolean) => void;
}

export interface FighterKit {
  trooper: (team: Team) => FighterModel;
  biggs: () => Promise<FighterModel | null>;
  dispose: () => void;
}

interface TrooperFile {
  p: string;
  n: string;
  u: string;
  b: string;
  w: string;
  t: string;
  i: string;
  l: string;
  joints: number[][];
}

const FILES = '/assets/squads/trooper';

/** Armor, helmet and shoulder paint. It multiplies the worn metal underneath, so dark cloth stays dark. */
const COAT: Record<Team, [number, number, number][]> = {
  orange: [[1, 0.5, 0.2], [1.25, 0.36, 0.02], [1.25, 0.33, 0.01]],
  purple: [[0.5, 0.3, 1.05], [0.42, 0.07, 1.35], [0.4, 0.06, 1.35]],
};
const VISOR: Record<Team, THREE.Color> = {
  orange: new THREE.Color(1, 0.62, 0.12),
  purple: new THREE.Color(0.78, 0.4, 1),
};

function bytes(text: string): ArrayBuffer {
  const raw = atob(text);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out.buffer;
}

function rifle(): THREE.BufferGeometry {
  const j = new Joiner();
  const gunmetal: [number, number, number] = [0.05, 0.053, 0.06];
  const black: [number, number, number] = [0.018, 0.019, 0.022];
  const at = (geo: THREE.BufferGeometry, x: number, y: number, z: number) => geo.translate(x, y, z);
  const barrel = (r0: number, r1: number, len: number) => new THREE.CylinderGeometry(r0, r1, len, 12).rotateX(Math.PI / 2);
  j.add(at(softBox(0.055, 0.1, 0.42, 0.014), 0, 0, 0.33), gunmetal);
  j.add(at(softBox(0.05, 0.03, 0.46, 0.008, 1), 0, 0.06, 0.36), black);
  j.add(at(softBox(0.058, 0.062, 0.4, 0.012), 0, 0.005, 0.57), black);
  for (let i = 0; i < 6; i++) j.add(at(softBox(0.062, 0.03, 0.03, 0.006, 1), 0, 0.008, 0.44 + i * 0.056), gunmetal);
  j.add(at(barrel(0.015, 0.015, 0.24), 0, 0.012, 0.86), gunmetal);
  j.add(at(barrel(0.025, 0.023, 0.09), 0, 0.012, 0.97), black);
  j.add(at(softBox(0.036, 0.17, 0.062, 0.01).rotateX(0.25), 0, -0.12, 0.34), black);
  j.add(at(softBox(0.034, 0.11, 0.045, 0.01).rotateX(-0.3), 0, -0.09, 0.235), black);
  j.add(at(softBox(0.04, 0.05, 0.2, 0.012), 0, 0.005, 0.07), gunmetal);
  j.add(at(softBox(0.045, 0.13, 0.05, 0.014), 0, -0.025, -0.01), black);
  j.add(at(barrel(0.024, 0.024, 0.15), 0, 0.11, 0.33), black);
  j.add(at(barrel(0.03, 0.026, 0.04), 0, 0.11, 0.42), gunmetal);
  j.add(at(softBox(0.02, 0.05, 0.06, 0.006, 1), 0, 0.08, 0.33), gunmetal);
  return j.build();
}

/** Biggs's own blaster: gold and teal, with an orange charge running down it */
function blaster(): { metal: THREE.BufferGeometry; charge: THREE.BufferGeometry } {
  const j = new Joiner();
  const g = new Joiner();
  const gold: [number, number, number] = [0.72, 0.42, 0.1];
  const teal: [number, number, number] = [0.01, 0.09, 0.1];
  const black: [number, number, number] = [0.02, 0.02, 0.024];
  const tube = (r0: number, r1: number, len: number, z: number, y = 0) =>
    new THREE.CylinderGeometry(r0, r1, len, 28).rotateX(Math.PI / 2).translate(0, y, z);
  j.add(softBox(0.09, 0.13, 0.4, 0.035, 3).translate(0, 0, 0.02), teal);
  j.add(softBox(0.095, 0.03, 0.34, 0.012, 2).translate(0, 0.066, 0.03), gold);
  j.add(tube(0.05, 0.058, 0.3, 0.32), teal);
  [0.2, 0.28, 0.36, 0.44].forEach((z) => j.add(new THREE.TorusGeometry(0.058, 0.0085, 10, 30).translate(0, 0, z), gold));
  j.add(tube(0.066, 0.05, 0.07, 0.49), gold);
  j.add(tube(0.036, 0.036, 0.02, 0.52), black);
  j.add(softBox(0.05, 0.15, 0.06, 0.02, 2).rotateX(-0.28).translate(0, -0.115, -0.06), black);
  j.add(softBox(0.05, 0.1, 0.05, 0.02, 2).translate(0, -0.085, 0.27), black);
  j.add(softBox(0.06, 0.1, 0.17, 0.028, 3).translate(0, -0.012, -0.24), teal);
  j.add(tube(0.02, 0.02, 0.16, 0.05, 0.105), black);
  j.add(new THREE.TorusGeometry(0.022, 0.006, 8, 22).translate(0, 0.105, 0.13), gold);
  g.add(tube(0.03, 0.03, 0.005, 0.531), [3.4, 1.3, 0.25]);
  [-1, 1].forEach((s) => {
    g.add(softBox(0.004, 0.022, 0.3, 0.0015, 1).translate(s * 0.046, 0.01, 0.03), [3, 1.1, 0.2]);
    for (let i = 0; i < 3; i++) g.add(new THREE.SphereGeometry(0.009, 8, 6).translate(s * 0.046, -0.034, -0.04 + i * 0.05), [3, 1.6, 0.5]);
  });
  return { metal: j.build(), charge: g.build() };
}

export async function loadFighterKit(lite: boolean): Promise<FighterKit> {
  const res = await fetch(`${FILES}.json?v=1`);
  if (!res.ok) throw new Error('Troopers did not load');
  const file = (await res.json()) as TrooperFile;
  const loader = new THREE.TextureLoader();
  const picture = async (name: string, color = false) => {
    const tex = await loader.loadAsync(`${FILES}-${name}.webp?v=1`);
    tex.flipY = false;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    if (color) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  const [map, normalMap, orm] = await Promise.all([picture('map', true), picture('nrm'), picture('orm')]);

  const packed = new Int16Array(bytes(file.p));
  const position = new Float32Array(packed.length);
  for (let i = 0; i < packed.length; i++) position[i] = (packed[i] / 32767) * 2;
  const shared: Record<string, THREE.BufferAttribute> = {
    position: new THREE.BufferAttribute(position, 3),
    normal: new THREE.BufferAttribute(new Float32Array(Array.from(new Int8Array(bytes(file.n)), (v) => v / 127)), 3),
    uv: new THREE.BufferAttribute(new Uint16Array(bytes(file.u)), 2, true),
    skinIndex: new THREE.BufferAttribute(new Uint8Array(bytes(file.b)), 4),
    skinWeight: new THREE.BufferAttribute(new Uint8Array(bytes(file.w)), 4, true),
  };
  const nearIndex = new THREE.BufferAttribute(new Uint16Array(bytes(file.i)), 1);
  const farIndex = new THREE.BufferAttribute(new Uint16Array(bytes(file.l)), 1);
  const paint = new Uint8Array(bytes(file.t));
  const reach = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0.15), 1.4);

  const body = new THREE.MeshStandardMaterial({
    map,
    normalMap,
    roughnessMap: orm,
    metalnessMap: orm,
    roughness: 1,
    metalness: 0.35,
    vertexColors: true,
  });
  body.normalScale.set(1, -1);
  const coats = {} as Record<Team, { near: THREE.BufferGeometry; far: THREE.BufferGeometry; visor: THREE.MeshBasicMaterial }>;
  (['orange', 'purple'] as Team[]).forEach((team) => {
    const color = new Float32Array(paint.length * 3);
    paint.forEach((zone, i) => color.set(COAT[team][zone], i * 3));
    const coat = new THREE.BufferAttribute(color, 3);
    const make = (index: THREE.BufferAttribute) => {
      const geo = new THREE.BufferGeometry();
      Object.entries(shared).forEach(([name, attr]) => geo.setAttribute(name, attr));
      geo.setAttribute('color', coat);
      geo.setIndex(index);
      geo.boundingSphere = reach;
      return geo;
    };
    coats[team] = { near: make(nearIndex), far: make(farIndex), visor: new THREE.MeshBasicMaterial({ color: VISOR[team], toneMapped: false }) };
  });
  const gunGeo = rifle();
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.6 });
  const visorGeo = softBox(0.13, 0.012, 0.01, 0.004, 1).translate(0, 1.708, 0.176);
  const skeletons: THREE.Skeleton[] = [];
  const extras: { dispose: () => void }[] = [];

  const trooper = (team: Team): FighterModel => {
    const coat = coats[team];
    const root = new THREE.Group();
    const hull = new THREE.Group();
    root.add(hull);
    const mesh = new THREE.SkinnedMesh(coat.near, body);
    const base = new THREE.Bone();
    const bones: THREE.Bone[] = [base];
    hull.add(base);
    const legs = file.joints.map(([hx, hy, hz, kx, ky, kz]) => {
      const thigh = new THREE.Bone();
      const shin = new THREE.Bone();
      thigh.position.set(hx, hy, hz);
      shin.position.set(kx - hx, ky - hy, kz - hz);
      hull.add(thigh);
      thigh.add(shin);
      bones.push(thigh, shin);
      return { thigh, shin };
    });
    mesh.castShadow = true;
    mesh.receiveShadow = !lite;
    mesh.boundingSphere = reach;
    hull.add(mesh);
    root.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(bones);
    skeletons.push(skeleton);
    mesh.bind(skeleton);
    const gun = new THREE.Mesh(gunGeo, metal);
    gun.position.set(0.12, 1.33, 0.1);
    gun.castShadow = !lite;
    hull.add(gun, new THREE.Mesh(visorGeo, coat.visor));
    return {
      root,
      muzzle: new THREE.Vector3(0.12, 1.34, 1.15),
      pose: (stride, pace, kick, time) => {
        const s = Math.sin(stride);
        legs[0].thigh.rotation.x = s * 0.62 * pace;
        legs[1].thigh.rotation.x = -s * 0.62 * pace;
        legs[0].shin.rotation.x = Math.max(0, -Math.cos(stride)) * 0.95 * pace;
        legs[1].shin.rotation.x = Math.max(0, Math.cos(stride)) * 0.95 * pace;
        hull.position.y = Math.abs(Math.cos(stride)) * 0.035 * pace + Math.sin(time * 1.8) * 0.004 * (1 - pace);
        hull.rotation.x = 0.07 * pace - kick * 0.035;
        gun.position.z = 0.1 - kick * 0.05;
      },
      setFar: (far) => {
        mesh.geometry = far ? coat.far : coat.near;
      },
    };
  };

  const biggs = async (): Promise<FighterModel | null> => {
    const { root: bones, joints } = buildBiggsJoints();
    const root = new THREE.Group();
    root.add(bones);
    const loaded = await loadBiggsBody(bones, joints, { maxTextureSize: lite ? 768 : 1024 });
    if (!loaded) return null;
    extras.push(loaded);
    loaded.setMouth(0.6);

    const { metal: metalGeo, charge: chargeGeo } = blaster();
    const chargeMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const gun = new THREE.Group();
    const frame = new THREE.Mesh(metalGeo, metal);
    frame.castShadow = true;
    gun.add(frame, new THREE.Mesh(chargeGeo, chargeMat));
    extras.push(metalGeo, chargeGeo, chargeMat);
    joints.Torso.add(gun);
    const rest = new THREE.Vector3(0.1, 0.27, 0.27);
    gun.position.copy(rest);

    // His hands go to the grip and the handle under the barrel, bending at the elbow
    const down = new THREE.Vector3(0, -1, 0);
    const toHand = new THREE.Vector3();
    const upperDir = new THREE.Vector3();
    const lowerDir = new THREE.Vector3();
    const elbow = new THREE.Vector3();
    const out = new THREE.Vector3();
    const turn = new THREE.Quaternion();
    const reachFor = (side: 'L' | 'R', grip: THREE.Vector3) => {
      const arm = joints[`Arm${side}`];
      const forearm = joints[`Forearm${side}`];
      const upper = 0.24;
      const lower = 0.255;
      toHand.copy(grip).add(gun.position).sub(arm.position);
      const d = Math.min(toHand.length(), upper + lower - 0.004);
      toHand.normalize();
      const along = (upper * upper - lower * lower + d * d) / (2 * d);
      const lift = Math.sqrt(Math.max(0, upper * upper - along * along));
      out.set(side === 'L' ? -0.75 : 0.75, -1, -0.15);
      out.addScaledVector(toHand, -out.dot(toHand)).normalize();
      elbow.copy(toHand).multiplyScalar(along).addScaledVector(out, lift);
      upperDir.copy(elbow).normalize();
      lowerDir.copy(toHand).multiplyScalar(d).sub(elbow).normalize();
      arm.quaternion.setFromUnitVectors(down, upperDir);
      turn.copy(arm.quaternion).invert();
      lowerDir.applyQuaternion(turn);
      forearm.quaternion.setFromUnitVectors(down, lowerDir);
    };
    (['L', 'R'] as const).forEach((side) => {
      const inward = side === 'L' ? 1 : -1;
      ['Index', 'Middle', 'Ring', 'Pinky'].forEach((finger) => {
        joints[`${finger}Base${side}`].rotation.z = inward * 0.95;
        joints[`${finger}Mid${side}`].rotation.z = inward * 1.15;
      });
    });
    const gripBack = new THREE.Vector3(0.01, -0.09, -0.05);
    const gripFront = new THREE.Vector3(-0.015, -0.075, 0.2);

    return {
      root,
      muzzle: new THREE.Vector3(0.1, 1.17, 0.85),
      pose: (stride, pace, kick, time) => {
        const s = Math.sin(stride);
        joints.LegL.rotation.x = s * 0.66 * pace;
        joints.LegR.rotation.x = -s * 0.66 * pace;
        joints.FootL.rotation.x = 0.06 + Math.max(0, -Math.cos(stride)) * 1.05 * pace;
        joints.FootR.rotation.x = 0.06 + Math.max(0, Math.cos(stride)) * 1.05 * pace;
        joints.Pelvis.position.y = 0.815 + Math.abs(Math.cos(stride)) * 0.04 * pace + Math.sin(time * 1.9) * 0.004;
        joints.Pelvis.rotation.y = s * 0.09 * pace;
        joints.Torso.rotation.set(0.05 + pace * 0.09 - kick * 0.04, -s * 0.09 * pace, 0);
        joints.Head.rotation.set(-0.05 - pace * 0.07, 0, 0);
        joints.Locs.rotation.set(-pace * 0.12 + Math.sin(time * 6) * 0.03 * pace, 0, s * 0.04 * pace);
        gun.position.set(rest.x, rest.y + Math.sin(time * 1.9) * 0.003, rest.z - kick * 0.05);
        gun.rotation.x = -(0.05 + pace * 0.09) - kick * 0.05;
        reachFor('R', gripBack);
        reachFor('L', gripFront);
      },
      setFar: () => {},
    };
  };

  return {
    trooper,
    biggs,
    dispose: () => {
      [map, normalMap, orm].forEach((tex) => tex.dispose());
      Object.values(coats).forEach(({ near, far, visor }) => {
        near.dispose();
        far.dispose();
        visor.dispose();
      });
      [body, metal, gunGeo, visorGeo, ...skeletons, ...extras].forEach((x) => x.dispose());
    },
  };
}
