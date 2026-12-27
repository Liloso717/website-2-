/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { getShopCatalog } from '../services/shopifyShop';
import { buildBiggsJoints } from './biggsBody';
import { getWearableMerch, makeLooseMerch, type MerchPart } from './biggsMerch';
import type { HandGrip } from './buildCharacter';

/** A shop piece for Biggs to hold up: the same 3D clothes he wears, with nobody in them */
export interface HeldClothes {
  /** Hangs from where the hanger is. Its front faces +z */
  object: THREE.Object3D;
  /** Where he takes hold of it */
  grip: HandGrip;
  /** Shirts are on a hanger. The rest he just holds */
  onHanger: boolean;
  dispose: () => void;
}

/**
 * How each kind is held. `from` is the height on him, in metres, that hangs level with the hanger; `deep` is
 * how much of its depth is left with nobody inside; `hand` is how far out and up he holds it.
 */
const HOLD: Record<MerchPart, { from: number; scale: number; deep: number; hand: [number, number] }> = {
  top: { from: 1.395, scale: 0.84, deep: 0.42, hand: [0.185, -0.03] },
  bottom: { from: 0.961, scale: 0.86, deep: 0.5, hand: [0.15, -0.02] },
  under: { from: 0.961, scale: 0.92, deep: 0.5, hand: [0.15, -0.02] },
  head: { from: 1.74, scale: 1.05, deep: 0.8, hand: [0.115, -0.13] },
};

/** Null if there's no 3D shape for it, or it can't be loaded */
export async function makeHeldClothes(itemId: string, castShadow: boolean): Promise<HeldClothes | null> {
  try {
    const { products } = await getShopCatalog();
    const product = products.find((p) => p.itemId === itemId);
    const item = product ? getWearableMerch(product) : null;
    if (!item) return null;
    const { root, joints } = buildBiggsJoints();
    // Sleeves hang a little out from the sides
    joints.ArmL.rotation.z = -0.2;
    joints.ArmR.rotation.z = 0.2;
    const merch = await makeLooseMerch(item, joints);
    if (!merch) return null;
    merch.meshes.forEach((mesh) => {
      mesh.castShadow = castShadow;
      mesh.frustumCulled = false;
    });
    root.add(...merch.meshes);
    const { from, scale, deep, hand } = HOLD[item.part];
    const object = new THREE.Group();
    root.position.y = -from;
    object.add(root);
    object.scale.set(scale, scale, scale * deep);
    const [out, up] = hand;
    return {
      object,
      grip: { left: new THREE.Vector3(-out, up, 0.01), right: new THREE.Vector3(out, up, 0.01) },
      onHanger: item.part === 'top',
      dispose: merch.dispose,
    };
  } catch {
    return null;
  }
}
