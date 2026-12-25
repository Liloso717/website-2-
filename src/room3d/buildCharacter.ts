import * as THREE from 'three';
import type { VillaTextures } from './textures';
import type { BiggsOutfitId, MerchTryOnSlot } from './types';

export type BiggsClipName =
  | 'window'
  | 'work'
  | 'lounge'
  | 'showroom'
  | 'holdUp'
  | 'fitCheck'
  | 'walk'
  | 'climb'
  | 'sleep';

export interface HeldGarmentRenderSpec {
  frontTex: THREE.Texture | null;
  backTex?: THREE.Texture | null;
  flipped?: boolean;
  category?: MerchTryOnSlot;
}

export interface BiggsCharacterHandle {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  sleepZzzGroup: THREE.Group;
  setOutfit: (outfit: BiggsOutfitId) => void;
  setCarryingBag: (carrying: boolean, triggerPulse?: boolean) => void;
  setHeldGarment: (spec: HeldGarmentRenderSpec | null) => void;
  setHeldGarmentFlipped: (flipped: boolean) => void;
  applyLiveTryOn: (
    slot: MerchTryOnSlot,
    frontTex: THREE.Texture | null,
    backTex?: THREE.Texture | null,
    isLongSleeve?: boolean
  ) => void;
  clearLiveTryOn: () => void;
  setFirstPersonMode: (enabled: boolean) => void;
  getEyeWorldAnchor: (outEye: THREE.Vector3, outLookTarget: THREE.Vector3) => void;
  getOverheadWorldAnchor: (outWorld: THREE.Vector3) => void;
  setPlumbobEnergyRatio: (ratio: number) => void;
  playClip: (clip: BiggsClipName, fadeDuration?: number) => void;
  getCurrentClip: () => BiggsClipName;
  updateSecondaryMotion: (elapsed: number, isSleeping: boolean, dt?: number) => void;
}

export function buildBiggsCharacter(
  textures: VillaTextures,
  initialOutfit: BiggsOutfitId = 'teal-tank'
): BiggsCharacterHandle {
  const root = new THREE.Group();
  root.name = 'BiggsRoot';

  // Core shared character materials
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0x7b472b,
    roughness: 0.52,
    metalness: 0.04,
  });
  const locDarkMat = new THREE.MeshStandardMaterial({
    color: 0x351811,
    roughness: 0.78,
  });
  const locAuburnMat = new THREE.MeshStandardMaterial({
    color: 0x7a321e,
    roughness: 0.74,
  });
  const shadesLensMat = new THREE.MeshPhysicalMaterial({
    color: 0x6b1710,
    roughness: 0.08,
    metalness: 0.25,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.88,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xeabf4c,
    roughness: 0.18,
    metalness: 0.94,
  });
  const diamondSilverMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.12,
    metalness: 0.92,
    emissive: 0x384659,
    emissiveIntensity: 0.18,
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf6f7f9, roughness: 0.72 });
  const sockMat = new THREE.MeshStandardMaterial({ color: 0xf8f9fb, roughness: 0.85 });
  const tealSneakerMat = new THREE.MeshStandardMaterial({ color: 0x157a74, roughness: 0.52 });

  // Outfit-specific fabric materials
  const tankTopMat = new THREE.MeshStandardMaterial({
    map: textures.ribbedTankFabric,
    roughness: 0.86,
  });
  const tealShortsMat = new THREE.MeshStandardMaterial({
    map: textures.tealZebraFabric,
    roughness: 0.82,
  });
  const creamCrewMat = new THREE.MeshStandardMaterial({
    color: 0xefe2cc,
    roughness: 0.88,
  });
  const denimMat = new THREE.MeshStandardMaterial({
    map: textures.washedDenimFabric,
    roughness: 0.88,
  });
  const biggs717Mat = new THREE.MeshStandardMaterial({
    map: textures.biggs717Fabric,
    roughness: 0.72,
  });
  const beltTealBuckleMat = new THREE.MeshStandardMaterial({
    color: 0x189c94,
    roughness: 0.28,
    metalness: 0.75,
  });

  // =========================================================
  // ARTICULATED HIERARCHY (Named nodes for AnimationMixer!)
  // =========================================================
  const pelvis = new THREE.Group();
  pelvis.name = 'Pelvis';
  pelvis.position.set(0, 0.82, 0);
  root.add(pelvis);

  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, 0.08, 0);
  pelvis.add(torso);

  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 0.49, 0);
  torso.add(head);

  const armL = new THREE.Group();
  armL.name = 'ArmL';
  armL.position.set(-0.225, 0.39, 0);
  torso.add(armL);

  const forearmL = new THREE.Group();
  forearmL.name = 'ForearmL';
  forearmL.position.set(0, -0.24, 0);
  armL.add(forearmL);

  const armR = new THREE.Group();
  armR.name = 'ArmR';
  armR.position.set(0.225, 0.39, 0);
  torso.add(armR);

  const forearmR = new THREE.Group();
  forearmR.name = 'ForearmR';
  forearmR.position.set(0, -0.24, 0);
  armR.add(forearmR);

  const legL = new THREE.Group();
  legL.name = 'LegL';
  legL.position.set(-0.105, -0.02, 0);
  pelvis.add(legL);

  const shinL = new THREE.Group();
  shinL.name = 'ShinL';
  shinL.position.set(0, -0.36, 0);
  legL.add(shinL);

  const legR = new THREE.Group();
  legR.name = 'LegR';
  legR.position.set(0.105, -0.02, 0);
  pelvis.add(legR);

  const shinR = new THREE.Group();
  shinR.name = 'ShinR';
  shinR.position.set(0, -0.36, 0);
  legR.add(shinR);

  // =========================================================
  // HEAD, LOCS, SHADES, SMILE, CUBAN CHAIN & PORTRAIT PENDANT
  // =========================================================
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.12, 12), skinMat);
  neck.position.set(0, 0.45, 0);
  neck.castShadow = true;
  torso.add(neck);

  // Head sculpture
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 16), skinMat);
  skull.scale.set(0.92, 1.06, 0.96);
  skull.position.set(0, 0.12, 0);
  skull.castShadow = true;
  head.add(skull);

  // Ears
  [-0.132, 0.132].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), skinMat);
    ear.position.set(ex, 0.11, -0.01);
    head.add(ear);
  });

  // Sculpted nose
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.044, 0.036), skinMat);
  nose.position.set(0, 0.105, 0.135);
  head.add(nose);

  // Signature wide bright white smile (grillz / teeth)
  const smile = new THREE.Mesh(
    new THREE.BoxGeometry(0.088, 0.026, 0.024),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15, emissive: 0x333333, emissiveIntensity: 0.15 })
  );
  smile.position.set(0, 0.056, 0.13);
  head.add(smile);

  // Subtle goatee
  const goatee = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.026, 0.02), locDarkMat);
  goatee.position.set(0, 0.02, 0.128);
  head.add(goatee);

  // Tinted reddish-amber designer sunglasses (IMG_4644 & IMG_4685)
  const shades = new THREE.Group();
  shades.position.set(0, 0.142, 0.128);
  const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.042, 0.02), shadesLensMat);
  lensL.position.set(-0.046, 0, 0);
  const lensR = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.042, 0.02), shadesLensMat);
  lensR.position.set(0.046, 0, 0);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 0.018), goldMat);
  bridge.position.set(0, 0.008, 0.004);
  shades.add(lensL, lensR, bridge);
  head.add(shades);

  // 26 Sculpted Twisted Reddish-Brown Locs cascading around head & shoulders!
  const locsPivot = new THREE.Group();
  locsPivot.position.set(0, 0.18, 0);
  head.add(locsPivot);

  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.152, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), locDarkMat);
  hairCap.position.set(0, 0.02, -0.005);
  locsPivot.add(hairCap);

  const totalLocs = 24;
  for (let i = 0; i < totalLocs; i++) {
    const angle = (i / totalLocs) * Math.PI * 2;
    const isFrontBangs = Math.sin(angle) > 0.65;
    const locLen = isFrontBangs ? 0.16 : 0.36 + (i % 3) * 0.045;
    const radius = isFrontBangs ? 0.135 : 0.148;
    const lx = Math.cos(angle) * radius;
    const lz = Math.sin(angle) * radius;

    const strand = new THREE.Group();
    strand.position.set(lx, 0.04, lz);
    const upperLoc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.02, locLen * 0.58, 7),
      i % 2 === 0 ? locDarkMat : locAuburnMat
    );
    upperLoc.position.y = -locLen * 0.29;
    upperLoc.castShadow = true;

    const tipLoc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.016, locLen * 0.46, 7),
      locAuburnMat
    );
    tipLoc.position.y = -locLen * 0.78;
    tipLoc.castShadow = true;

    strand.add(upperLoc, tipLoc);
    // Slight natural outward flare at shoulders
    strand.rotation.z = -Math.cos(angle) * (isFrontBangs ? 0.05 : 0.16);
    strand.rotation.x = Math.sin(angle) * (isFrontBangs ? 0.06 : 0.14);
    locsPivot.add(strand);
  }

  // Signature Chunky Gold Cuban Link Chain + Large Iced-Out Portrait Pendant!
  const chainGroup = new THREE.Group();
  chainGroup.position.set(0, 0.39, 0.01);
  const cubanCollar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.024, 10, 22), goldMat);
  cubanCollar.rotation.x = Math.PI * 0.56;
  cubanCollar.position.set(0, 0.01, 0.03);
  chainGroup.add(cubanCollar);

  // Large Portrait Pendant hanging center-chest
  const pendantBail = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.042, 0.026), goldMat);
  pendantBail.position.set(0, -0.055, 0.135);
  const pendantBody = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.145, 4), diamondSilverMat);
  pendantBody.rotation.y = Math.PI / 4;
  pendantBody.scale.set(1.15, 1.0, 0.32);
  pendantBody.position.set(0, -0.14, 0.142);
  const pendantCrown = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.024, 0.032), goldMat);
  pendantCrown.position.set(0, -0.082, 0.146);
  chainGroup.add(pendantBail, pendantBody, pendantCrown);
  torso.add(chainGroup);

  // =========================================================
  // OUTFIT LAYER GROUPS (Clean live-swappable meshes!)
  // =========================================================
  const outfitMeshes: Record<BiggsOutfitId, THREE.Object3D[]> = {
    'teal-tank': [],
    'cream-denim': [],
    'biggs-717': [],
  };

  const addToOutfit = (outfit: BiggsOutfitId, parent: THREE.Object3D, mesh: THREE.Object3D) => {
    mesh.castShadow = true;
    parent.add(mesh);
    outfitMeshes[outfit].push(mesh);
  };

  // --- OUTFIT 1: TEAL TANK & SHORTS (IMG_4644.png) ---
  {
    const o: BiggsOutfitId = 'teal-tank';
    // Ribbed white athletic tank torso
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.21), tankTopMat);
    chest.position.set(0, 0.21, 0);
    addToOutfit(o, torso, chest);

    // Muscular bare shoulders, upper arms, forearms & hands
    const buildBareArm = (upperP: THREE.Group, foreP: THREE.Group) => {
      const delt = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), skinMat);
      addToOutfit(o, upperP, delt);
      const bicep = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.16, 6, 10), skinMat);
      bicep.position.y = -0.12;
      addToOutfit(o, upperP, bicep);
      const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.16, 6, 10), skinMat);
      fore.position.y = -0.11;
      addToOutfit(o, foreP, fore);
      const fist = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), skinMat);
      fist.position.y = -0.23;
      addToOutfit(o, foreP, fist);
    };
    buildBareArm(armL, forearmL);
    buildBareArm(armR, forearmR);

    // White & teal zebra belt + teal "B" buckle + teal zebra shorts pelvis
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.06, 0.22), whiteMat);
    belt.position.set(0, 0.04, 0);
    addToOutfit(o, pelvis, belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.075, 0.045), beltTealBuckleMat);
    buckle.position.set(0, 0.04, 0.115);
    addToOutfit(o, pelvis, buckle);

    const hipShorts = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.14, 0.21), tealShortsMat);
    hipShorts.position.set(0, -0.05, 0);
    addToOutfit(o, pelvis, hipShorts);

    // Legs: Teal zebra shorts thighs + athletic sculpted legs + white crew socks + teal/white Air Max 95s
    const buildShortsLeg = (upperP: THREE.Group, shinP: THREE.Group) => {
      const shortLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.088, 0.27, 12), tealShortsMat);
      shortLeg.position.y = -0.13;
      addToOutfit(o, upperP, shortLeg);
      const kneeBare = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.12, 6, 10), skinMat);
      kneeBare.position.y = -0.29;
      addToOutfit(o, upperP, kneeBare);
      const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.17, 6, 10), skinMat);
      calf.position.y = -0.11;
      addToOutfit(o, shinP, calf);
      const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.048, 0.16, 12), sockMat);
      sock.position.y = -0.28;
      addToOutfit(o, shinP, sock);
      // White & Teal Air Max 95 sneaker
      const shoeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.085, 0.24), whiteMat);
      shoeUpper.position.set(0, -0.37, 0.045);
      addToOutfit(o, shinP, shoeUpper);
      const shoeSole = new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.045, 0.255), tealSneakerMat);
      shoeSole.position.set(0, -0.415, 0.048);
      addToOutfit(o, shinP, shoeSole);
    };
    buildShortsLeg(legL, shinL);
    buildShortsLeg(legR, shinR);
  }

  // --- OUTFIT 2: CREAM CREWNECK & BAGGY DENIM (IMG_4685.png) ---
  {
    const o: BiggsOutfitId = 'cream-denim';
    // Oversized relaxed cream long-sleeve top
    const sweater = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.24), creamCrewMat);
    sweater.position.set(0, 0.2, 0);
    addToOutfit(o, torso, sweater);

    const buildLongSleeveArm = (upperP: THREE.Group, foreP: THREE.Group, sleeveMat: THREE.Material) => {
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), sleeveMat);
      addToOutfit(o, upperP, shoulder);
      const uSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.068, 0.24, 12), sleeveMat);
      uSleeve.position.y = -0.12;
      addToOutfit(o, upperP, uSleeve);
      const fSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.052, 0.22, 12), sleeveMat);
      fSleeve.position.y = -0.11;
      addToOutfit(o, foreP, fSleeve);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), skinMat);
      hand.position.y = -0.235;
      addToOutfit(o, foreP, hand);
    };
    buildLongSleeveArm(armL, forearmL, creamCrewMat);
    buildLongSleeveArm(armR, forearmR, creamCrewMat);

    const denimPelvis = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.23), denimMat);
    denimPelvis.position.set(0, -0.04, 0);
    addToOutfit(o, pelvis, denimPelvis);

    const buildBaggyLeg = (upperP: THREE.Group, shinP: THREE.Group, pantMat: THREE.Material) => {
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.118, 0.38, 12), pantMat);
      thigh.position.y = -0.19;
      addToOutfit(o, upperP, thigh);
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.116, 0.128, 0.39, 12), pantMat);
      lower.position.y = -0.19;
      addToOutfit(o, shinP, lower);
      // Crisp white low-top sneakers peeking beneath baggy jeans
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.085, 0.245), whiteMat);
      shoe.position.set(0, -0.4, 0.05);
      addToOutfit(o, shinP, shoe);
    };
    buildBaggyLeg(legL, shinL, denimMat);
    buildBaggyLeg(legR, shinR, denimMat);
  }

  // --- OUTFIT 3: BIGGS 717 RED/BLACK GRAPHIC SET (IMG_4312.jpeg) ---
  {
    const o: BiggsOutfitId = 'biggs-717';
    const jacket = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.48, 0.23), biggs717Mat);
    jacket.position.set(0, 0.2, 0);
    addToOutfit(o, torso, jacket);

    const buildJacketArm = (upperP: THREE.Group, foreP: THREE.Group) => {
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), biggs717Mat);
      addToOutfit(o, upperP, shoulder);
      const uSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.066, 0.24, 12), biggs717Mat);
      uSleeve.position.y = -0.12;
      addToOutfit(o, upperP, uSleeve);
      const fSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.052, 0.22, 12), biggs717Mat);
      fSleeve.position.y = -0.11;
      addToOutfit(o, foreP, fSleeve);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), skinMat);
      hand.position.y = -0.235;
      addToOutfit(o, foreP, hand);
    };
    buildJacketArm(armL, forearmL);
    buildJacketArm(armR, forearmR);

    const pantsPelvis = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.16, 0.22), biggs717Mat);
    pantsPelvis.position.set(0, -0.04, 0);
    addToOutfit(o, pelvis, pantsPelvis);

    const build717Leg = (upperP: THREE.Group, shinP: THREE.Group) => {
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.106, 0.11, 0.38, 12), biggs717Mat);
      thigh.position.y = -0.19;
      addToOutfit(o, upperP, thigh);
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.116, 0.39, 12), biggs717Mat);
      lower.position.y = -0.19;
      addToOutfit(o, shinP, lower);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.085, 0.245), whiteMat);
      shoe.position.set(0, -0.4, 0.05);
      addToOutfit(o, shinP, shoe);
    };
    build717Leg(legL, shinL);
    build717Leg(legR, shinR);
  }

  // Sculpted 3D WClub Luxury Shopping Bag (attached to Biggs' right hand while shopping 1F Showroom!)
  const shoppingBagPivot = new THREE.Group();
  shoppingBagPivot.name = 'BiggsShoppingBag';
  shoppingBagPivot.position.set(0.02, -0.24, 0.04);
  shoppingBagPivot.visible = false;

  const bagBodyMat = new THREE.MeshStandardMaterial({
    color: 0x12151c,
    roughness: 0.56,
    metalness: 0.14,
  });
  const bagCuffMat = new THREE.MeshStandardMaterial({
    color: 0x1ea99f,
    roughness: 0.42,
    metalness: 0.18,
  });
  const bagTissueMat = new THREE.MeshStandardMaterial({
    color: 0xf6f1e6,
    roughness: 0.9,
  });

  const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.22, 0.09), bagBodyMat);
  bagBody.position.y = -0.17;
  bagBody.castShadow = true;

  const bagCuff = new THREE.Mesh(new THREE.BoxGeometry(0.196, 0.036, 0.096), bagCuffMat);
  bagCuff.position.y = -0.072;
  bagCuff.castShadow = true;

  // Tissue paper peaks tucked inside top of shopping bag
  const tissueL = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.075, 4), bagTissueMat);
  tissueL.position.set(-0.035, -0.032, 0);
  tissueL.rotation.z = 0.28;
  const tissueR = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.082, 4), bagTissueMat);
  tissueR.position.set(0.03, -0.028, 0.008);
  tissueR.rotation.z = -0.22;

  // Twin braided gold rope handles arching into Biggs' hand
  const handleGeo = new THREE.TorusGeometry(0.044, 0.0085, 8, 16, Math.PI);
  const handleFront = new THREE.Mesh(handleGeo, goldMat);
  handleFront.position.set(0, -0.056, 0.032);
  const handleBack = new THREE.Mesh(handleGeo, goldMat);
  handleBack.position.set(0, -0.056, -0.032);

  // Gold WClub medallion emblem centered on both sides of the bag
  const badgeFront = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.01, 14), goldMat);
  badgeFront.rotation.x = Math.PI / 2;
  badgeFront.position.set(0, -0.17, 0.046);
  const badgeBack = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.01, 14), goldMat);
  badgeBack.rotation.x = Math.PI / 2;
  badgeBack.position.set(0, -0.17, -0.046);

  shoppingBagPivot.add(
    bagBody,
    bagCuff,
    tissueL,
    tissueR,
    handleFront,
    handleBack,
    badgeFront,
    badgeBack
  );
  forearmR.add(shoppingBagPivot);

  let carryingBag = false;
  let bagPulseTimer = 0;

  const setCarryingBag = (carrying: boolean, triggerPulse = false) => {
    carryingBag = carrying;
    shoppingBagPivot.visible = carrying;
    if (triggerPulse && carrying) {
      bagPulseTimer = 0.95;
    }
  };

  // =========================================================
  // SCULPTED 3D HELD GARMENT PROP (Biggs holds up live Shopify merch!)
  // =========================================================
  const heldGarmentPivot = new THREE.Group();
  heldGarmentPivot.name = 'BiggsHeldGarment';
  heldGarmentPivot.position.set(0, 0.45, 0.44);
  heldGarmentPivot.visible = false;

  const heldSpinGroup = new THREE.Group();
  heldGarmentPivot.add(heldSpinGroup);

  const hangerWoodMat = new THREE.MeshStandardMaterial({
    color: 0xd39a5a,
    roughness: 0.48,
    metalness: 0.08,
  });
  const hangerHook = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 8), goldMat);
  hangerHook.position.set(0, 0.09, 0);
  const hangerShoulderL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.022, 0.018), hangerWoodMat);
  hangerShoulderL.position.set(-0.085, 0.035, 0);
  hangerShoulderL.rotation.z = 0.22;
  const hangerShoulderR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.022, 0.018), hangerWoodMat);
  hangerShoulderR.position.set(0.085, 0.035, 0);
  hangerShoulderR.rotation.z = -0.22;
  const hangerCrossBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.014, 0.014), goldMat);
  hangerCrossBar.position.set(0, 0.01, 0);

  // Subtle fabric backing card + twin live-textured garment faces (visible from BOTH 3rd-POV and 1st-POV!)
  const heldBackingMat = new THREE.MeshStandardMaterial({
    color: 0xf4f1ea,
    roughness: 0.85,
  });
  const heldBacking = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.012), heldBackingMat);
  heldBacking.position.set(0, -0.23, 0);
  heldBacking.castShadow = true;

  const heldDisplayMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.04,
    transparent: true,
    alphaTest: 0.05,
  });
  const heldFaceOut = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.48), heldDisplayMat);
  heldFaceOut.position.set(0, -0.23, 0.008);
  const heldFaceIn = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.48), heldDisplayMat);
  heldFaceIn.position.set(0, -0.23, -0.008);
  heldFaceIn.rotation.y = Math.PI;

  heldSpinGroup.add(
    hangerHook,
    hangerShoulderL,
    hangerShoulderR,
    hangerCrossBar,
    heldBacking,
    heldFaceOut,
    heldFaceIn
  );
  torso.add(heldGarmentPivot);

  let heldFrontTex: THREE.Texture | null = null;
  let heldBackTex: THREE.Texture | null = null;
  let heldFlipped = false;
  let heldFlipTargetY = 0;

  const syncHeldTexture = () => {
    const activeTex = heldFlipped && heldBackTex ? heldBackTex : heldFrontTex;
    heldDisplayMat.map = activeTex;
    heldDisplayMat.needsUpdate = true;
  };

  const setHeldGarment = (spec: HeldGarmentRenderSpec | null) => {
    if (!spec) {
      heldGarmentPivot.visible = false;
      heldFrontTex = null;
      heldBackTex = null;
      heldFlipped = false;
      heldFlipTargetY = 0;
      return;
    }
    heldFrontTex = spec.frontTex;
    heldBackTex = spec.backTex ?? null;
    heldFlipped = Boolean(spec.flipped);
    heldFlipTargetY = heldFlipped ? Math.PI : 0;
    const isHat = spec.category === 'headwear';
    heldBacking.scale.set(isHat ? 0.78 : 1, isHat ? 0.72 : 1, 1);
    heldFaceOut.scale.set(isHat ? 0.78 : 1, isHat ? 0.72 : 1, 1);
    heldFaceIn.scale.set(isHat ? 0.78 : 1, isHat ? 0.72 : 1, 1);
    syncHeldTexture();
    heldGarmentPivot.visible = true;
  };

  const setHeldGarmentFlipped = (flipped: boolean) => {
    heldFlipped = flipped;
    heldFlipTargetY = flipped ? Math.PI : 0;
    syncHeldTexture();
  };

  // =========================================================
  // LIVE 3D TRY-ON GARMENT OVERLAYS DIRECTLY ON BIGGS!
  // =========================================================
  const tryOnSideMat = new THREE.MeshStandardMaterial({
    color: 0x1a1e25,
    roughness: 0.82,
    metalness: 0.04,
  });
  const tryOnFrontMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.04,
  });
  const tryOnBackMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.04,
  });

  // Live Try-On Torso (Tops / Hoodies / Tees)
  const tryOnTopMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.435, 0.505, 0.255),
    [tryOnSideMat, tryOnSideMat, tryOnSideMat, tryOnSideMat, tryOnFrontMat, tryOnBackMat]
  );
  tryOnTopMesh.position.set(0, 0.2, 0);
  tryOnTopMesh.castShadow = true;
  tryOnTopMesh.visible = false;
  torso.add(tryOnTopMesh);

  // Live Try-On Sleeves (visible when trying on long-sleeves/hoodies/jackets)
  const tryOnSleeveMeshes: THREE.Object3D[] = [];
  const buildTryOnSleeve = (upperP: THREE.Group, foreP: THREE.Group) => {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.086, 12, 10), tryOnSideMat);
    const up = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.072, 0.245, 12), tryOnSideMat);
    up.position.y = -0.12;
    const fo = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.056, 0.225, 12), tryOnSideMat);
    fo.position.y = -0.11;
    sh.visible = false;
    up.visible = false;
    fo.visible = false;
    sh.castShadow = true;
    up.castShadow = true;
    fo.castShadow = true;
    upperP.add(sh, up);
    foreP.add(fo);
    tryOnSleeveMeshes.push(sh, up, fo);
  };
  buildTryOnSleeve(armL, forearmL);
  buildTryOnSleeve(armR, forearmR);

  // Live Try-On Bottoms (Shorts / Pants / Boxers)
  const tryOnBottomMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.8,
  });
  const tryOnBottomMeshes: THREE.Object3D[] = [];
  const tryOnPelvisMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.395, 0.17, 0.242),
    [tryOnSideMat, tryOnSideMat, tryOnSideMat, tryOnSideMat, tryOnBottomMat, tryOnBottomMat]
  );
  tryOnPelvisMesh.position.set(0, -0.04, 0);
  tryOnPelvisMesh.visible = false;
  pelvis.add(tryOnPelvisMesh);
  tryOnBottomMeshes.push(tryOnPelvisMesh);

  [legL, legR].forEach((legGroup) => {
    const legWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.122, 0.36, 12), tryOnBottomMat);
    legWrap.position.y = -0.18;
    legWrap.castShadow = true;
    legWrap.visible = false;
    legGroup.add(legWrap);
    tryOnBottomMeshes.push(legWrap);
  });

  // Live Try-On Headwear (Caps / Beanies)
  const tryOnHatGroup = new THREE.Group();
  tryOnHatGroup.position.set(0, 0.245, 0.01);
  tryOnHatGroup.visible = false;
  const hatCrown = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.158, 0.12, 16),
    tryOnFrontMat
  );
  const hatBrim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.018, 0.16), tryOnSideMat);
  hatBrim.position.set(0, -0.052, 0.12);
  hatBrim.rotation.x = 0.08;
  tryOnHatGroup.add(hatCrown, hatBrim);
  head.add(tryOnHatGroup);

  let activeTryOnSlot: MerchTryOnSlot | null = null;
  let tryOnPulseTimer = 0;

  const clearLiveTryOn = () => {
    activeTryOnSlot = null;
    tryOnTopMesh.visible = false;
    tryOnSleeveMeshes.forEach((m) => {
      m.visible = false;
    });
    tryOnBottomMeshes.forEach((m) => {
      m.visible = false;
    });
    tryOnHatGroup.visible = false;
  };

  const applyLiveTryOn = (
    slot: MerchTryOnSlot,
    frontTex: THREE.Texture | null,
    backTex?: THREE.Texture | null,
    isLongSleeve = false
  ) => {
    clearLiveTryOn();
    activeTryOnSlot = slot;
    tryOnPulseTimer = 0.7;

    if (slot === 'tops') {
      tryOnFrontMat.map = frontTex;
      tryOnFrontMat.needsUpdate = true;
      tryOnBackMat.map = backTex ?? frontTex;
      tryOnBackMat.needsUpdate = true;
      tryOnTopMesh.visible = true;
      tryOnSleeveMeshes.forEach((m) => {
        m.visible = isLongSleeve;
      });
    } else if (slot === 'bottoms') {
      tryOnBottomMat.map = frontTex;
      tryOnBottomMat.needsUpdate = true;
      tryOnBottomMeshes.forEach((m) => {
        m.visible = true;
      });
    } else if (slot === 'headwear') {
      tryOnFrontMat.map = frontTex;
      tryOnFrontMat.needsUpdate = true;
      tryOnHatGroup.visible = true;
    }
  };

  // First-Person POV Head visibility & world eye anchor helpers
  let firstPersonMode = false;
  const eyeLocalOffset = new THREE.Vector3(0, 0.145, 0.08);
  const lookLocalOffset = new THREE.Vector3(0, 0.02, 1.35);

  const setFirstPersonMode = (enabled: boolean) => {
    firstPersonMode = enabled;
    head.visible = !enabled;
    plumbobPivot.visible = !enabled;
  };

  const getEyeWorldAnchor = (outEye: THREE.Vector3, outLookTarget: THREE.Vector3) => {
    root.updateMatrixWorld(true);
    outEye.copy(eyeLocalOffset);
    head.localToWorld(outEye);
    outLookTarget.copy(lookLocalOffset);
    head.localToWorld(outLookTarget);
  };

  // =========================================================
  // FLOATING 3D FACETED JADE-EMERALD CRYSTAL (PLUMBOB) ABOVE BIGGS
  // =========================================================
  const plumbobPivot = new THREE.Group();
  plumbobPivot.name = 'BiggsPlumbob';
  plumbobPivot.position.set(0, 2.02, 0);

  const plumbobOuterMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.72,
    roughness: 0.16,
    metalness: 0.25,
    flatShading: true,
    transparent: true,
    opacity: 0.94,
  });
  const plumbobGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.115, 0), plumbobOuterMat);
  plumbobGem.scale.set(0.76, 1.56, 0.76);
  plumbobPivot.add(plumbobGem);

  const plumbobCoreMat = new THREE.MeshBasicMaterial({
    color: 0xd1fae5,
    transparent: true,
    opacity: 0.55,
  });
  const plumbobCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), plumbobCoreMat);
  plumbobCore.scale.set(0.68, 1.38, 0.68);
  plumbobPivot.add(plumbobCore);

  const plumbobWireMat = new THREE.MeshBasicMaterial({
    color: 0xa7f3d0,
    wireframe: true,
    transparent: true,
    opacity: 0.42,
  });
  const plumbobWire = new THREE.Mesh(new THREE.OctahedronGeometry(0.118, 0), plumbobWireMat);
  plumbobWire.scale.set(0.77, 1.57, 0.77);
  plumbobPivot.add(plumbobWire);

  root.add(plumbobPivot);

  let plumbobEnergyRatio = 1;
  const setPlumbobEnergyRatio = (ratio: number) => {
    plumbobEnergyRatio = THREE.MathUtils.clamp(ratio, 0, 1);
    if (plumbobEnergyRatio >= 0.5) {
      plumbobOuterMat.color.setHex(0x10b981);
      plumbobOuterMat.emissive.setHex(0x059669);
      plumbobCoreMat.color.setHex(0xd1fae5);
      plumbobWireMat.color.setHex(0xa7f3d0);
    } else if (plumbobEnergyRatio > 0) {
      plumbobOuterMat.color.setHex(0xf59e0b);
      plumbobOuterMat.emissive.setHex(0xb45309);
      plumbobCoreMat.color.setHex(0xfef3c7);
      plumbobWireMat.color.setHex(0xfde68a);
    } else {
      plumbobOuterMat.color.setHex(0xf97316);
      plumbobOuterMat.emissive.setHex(0xc2410c);
      plumbobCoreMat.color.setHex(0xffedd5);
      plumbobWireMat.color.setHex(0xfdba74);
    }
  };

  const overheadLocalOffset = new THREE.Vector3(0, 0.58, 0);
  const getOverheadWorldAnchor = (outWorld: THREE.Vector3) => {
    root.updateMatrixWorld(true);
    outWorld.copy(overheadLocalOffset);
    head.localToWorld(outWorld);
  };

  // Floating Sleep "Zzz" Sprites (visible only while sleeping!)
  const sleepZzzGroup = new THREE.Group();
  sleepZzzGroup.visible = false;
  const zSpriteMat = new THREE.SpriteMaterial({
    map: textures.sleepZzzSprite,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const zSprite = new THREE.Sprite(zSpriteMat);
  zSprite.scale.set(0.45, 0.45, 1);
  zSprite.position.set(0.12, 1.05, 0);
  sleepZzzGroup.add(zSprite);
  root.add(sleepZzzGroup);

  const setOutfit = (outfit: BiggsOutfitId) => {
    clearLiveTryOn();
    (['teal-tank', 'cream-denim', 'biggs-717'] as BiggsOutfitId[]).forEach((id) => {
      const visible = id === outfit;
      outfitMeshes[id].forEach((m) => {
        m.visible = visible;
      });
    });
  };
  setOutfit(initialOutfit);

  // =========================================================
  // THREE.AnimationMixer + KEYFRAME CLIPS FOR EVERY POSE!
  // =========================================================
  const mixer = new THREE.AnimationMixer(root);

  const numTrack = (path: string, times: number[], values: number[]) =>
    new THREE.NumberKeyframeTrack(path, times, values);

  // 1. WINDOW POSE (IMG_4312 iconic confident folded-arms stance looking out glass!)
  const clipWindow = new THREE.AnimationClip('window', 3.6, [
    numTrack('Pelvis.position[y]', [0, 1.8, 3.6], [0.82, 0.835, 0.82]),
    numTrack('Pelvis.rotation[x]', [0, 3.6], [0, 0]),
    numTrack('Torso.rotation[x]', [0, 1.8, 3.6], [0, 0.03, 0]),
    numTrack('Torso.rotation[y]', [0, 1.8, 3.6], [-0.04, 0.04, -0.04]),
    numTrack('Head.rotation[y]', [0, 1.2, 2.5, 3.6], [-0.14, 0.16, 0.05, -0.14]),
    numTrack('Head.rotation[x]', [0, 1.8, 3.6], [0.04, -0.02, 0.04]),
    // Confident arms-crossed silhouette
    numTrack('ArmL.rotation[x]', [0, 1.8, 3.6], [-0.72, -0.68, -0.72]),
    numTrack('ArmL.rotation[z]', [0, 1.8, 3.6], [0.42, 0.44, 0.42]),
    numTrack('ForearmL.rotation[x]', [0, 1.8, 3.6], [-1.05, -1.0, -1.05]),
    numTrack('ForearmL.rotation[z]', [0, 1.8, 3.6], [0.95, 0.92, 0.95]),
    numTrack('ArmR.rotation[x]', [0, 1.8, 3.6], [-0.75, -0.71, -0.75]),
    numTrack('ArmR.rotation[z]', [0, 1.8, 3.6], [-0.42, -0.44, -0.42]),
    numTrack('ForearmR.rotation[x]', [0, 1.8, 3.6], [-1.0, -0.96, -1.0]),
    numTrack('ForearmR.rotation[z]', [0, 1.8, 3.6], [-0.92, -0.9, -0.92]),
    // Grounded confident stance
    numTrack('LegL.rotation[x]', [0, 3.6], [0, 0]),
    numTrack('LegL.rotation[z]', [0, 3.6], [-0.05, -0.05]),
    numTrack('ShinL.rotation[x]', [0, 3.6], [0, 0]),
    numTrack('LegR.rotation[x]', [0, 3.6], [0, 0]),
    numTrack('LegR.rotation[z]', [0, 3.6], [0.05, 0.05]),
    numTrack('ShinR.rotation[x]', [0, 3.6], [0, 0]),
  ]);

  // 2. WORK POSE (Seated at executive studio desk typing/producing & vibing to music)
  const clipWork = new THREE.AnimationClip('work', 1.6, [
    numTrack('Pelvis.position[y]', [0, 0.8, 1.6], [0.54, 0.555, 0.54]),
    numTrack('Pelvis.rotation[x]', [0, 1.6], [0, 0]),
    numTrack('Torso.rotation[x]', [0, 0.8, 1.6], [0.16, 0.21, 0.16]),
    numTrack('Torso.rotation[y]', [0, 0.8, 1.6], [-0.03, 0.03, -0.03]),
    numTrack('Head.rotation[x]', [0, 0.4, 0.8, 1.2, 1.6], [0.1, 0.18, 0.08, 0.17, 0.1]),
    numTrack('Head.rotation[y]', [0, 0.8, 1.6], [-0.06, 0.08, -0.06]),
    // Typing / beat-making hands forward over desk
    numTrack('ArmL.rotation[x]', [0, 0.4, 0.8, 1.2, 1.6], [-0.82, -0.74, -0.84, -0.72, -0.82]),
    numTrack('ArmL.rotation[z]', [0, 1.6], [0.14, 0.14]),
    numTrack('ForearmL.rotation[x]', [0, 0.4, 0.8, 1.2, 1.6], [-0.72, -0.86, -0.68, -0.84, -0.72]),
    numTrack('ForearmL.rotation[z]', [0, 1.6], [0.18, 0.18]),
    numTrack('ArmR.rotation[x]', [0, 0.4, 0.8, 1.2, 1.6], [-0.75, -0.85, -0.72, -0.82, -0.75]),
    numTrack('ArmR.rotation[z]', [0, 1.6], [-0.14, -0.14]),
    numTrack('ForearmR.rotation[x]', [0, 0.4, 0.8, 1.2, 1.6], [-0.84, -0.68, -0.86, -0.7, -0.84]),
    numTrack('ForearmR.rotation[z]', [0, 1.6], [-0.18, -0.18]),
    // Seated 90-degree bent legs
    numTrack('LegL.rotation[x]', [0, 1.6], [-1.42, -1.42]),
    numTrack('LegL.rotation[z]', [0, 1.6], [-0.08, -0.08]),
    numTrack('ShinL.rotation[x]', [0, 1.6], [1.4, 1.4]),
    numTrack('LegR.rotation[x]', [0, 1.6], [-1.42, -1.42]),
    numTrack('LegR.rotation[z]', [0, 1.6], [0.08, 0.08]),
    numTrack('ShinR.rotation[x]', [0, 1.6], [1.4, 1.4]),
  ]);

  // 3. LOUNGE POSE (Relaxed chill reclining on upstairs sofa)
  const clipLounge = new THREE.AnimationClip('lounge', 3.2, [
    numTrack('Pelvis.position[y]', [0, 1.6, 3.2], [0.48, 0.495, 0.48]),
    numTrack('Pelvis.rotation[x]', [0, 3.2], [0, 0]),
    numTrack('Torso.rotation[x]', [0, 1.6, 3.2], [-0.18, -0.14, -0.18]),
    numTrack('Torso.rotation[y]', [0, 1.6, 3.2], [0.05, -0.05, 0.05]),
    numTrack('Head.rotation[x]', [0, 1.6, 3.2], [0.06, -0.04, 0.06]),
    numTrack('Head.rotation[y]', [0, 1.6, 3.2], [-0.12, 0.14, -0.12]),
    numTrack('ArmL.rotation[x]', [0, 1.6, 3.2], [-0.25, -0.2, -0.25]),
    numTrack('ArmL.rotation[z]', [0, 1.6, 3.2], [0.46, 0.5, 0.46]),
    numTrack('ForearmL.rotation[x]', [0, 3.2], [-0.45, -0.45]),
    numTrack('ForearmL.rotation[z]', [0, 3.2], [0, 0]),
    numTrack('ArmR.rotation[x]', [0, 1.6, 3.2], [-0.28, -0.22, -0.28]),
    numTrack('ArmR.rotation[z]', [0, 1.6, 3.2], [-0.46, -0.5, -0.46]),
    numTrack('ForearmR.rotation[x]', [0, 3.2], [-0.42, -0.42]),
    numTrack('ForearmR.rotation[z]', [0, 3.2], [0, 0]),
    numTrack('LegL.rotation[x]', [0, 1.6, 3.2], [-1.32, -1.26, -1.32]),
    numTrack('LegL.rotation[z]', [0, 3.2], [-0.12, -0.12]),
    numTrack('ShinL.rotation[x]', [0, 1.6, 3.2], [1.22, 1.15, 1.22]),
    numTrack('LegR.rotation[x]', [0, 1.6, 3.2], [-1.25, -1.34, -1.25]),
    numTrack('LegR.rotation[z]', [0, 3.2], [0.14, 0.14]),
    numTrack('ShinR.rotation[x]', [0, 1.6, 3.2], [1.14, 1.26, 1.14]),
  ]);

  // 4. SHOWROOM POSE (Downstairs actively browsing hangers on left hand, holding WClub bag on right!)
  const clipShowroom = new THREE.AnimationClip('showroom', 3.6, [
    numTrack('Pelvis.position[y]', [0, 1.8, 3.6], [0.82, 0.842, 0.82]),
    numTrack('Pelvis.rotation[x]', [0, 3.6], [0, 0]),
    numTrack('Torso.rotation[x]', [0, 1.2, 2.4, 3.6], [0.02, 0.1, 0.05, 0.02]),
    numTrack('Torso.rotation[y]', [0, 1.1, 2.3, 3.6], [-0.14, 0.18, -0.04, -0.14]),
    numTrack('Head.rotation[y]', [0, 0.9, 1.8, 2.7, 3.6], [-0.2, 0.22, 0.06, -0.12, -0.2]),
    numTrack('Head.rotation[x]', [0, 1.2, 2.4, 3.6], [0.02, 0.12, -0.03, 0.02]),
    // Left arm reaches forward to inspect garments on the rack/table
    numTrack('ArmL.rotation[x]', [0, 0.9, 1.8, 2.7, 3.6], [-0.28, -0.92, -0.78, -0.42, -0.28]),
    numTrack('ArmL.rotation[z]', [0, 1.2, 2.4, 3.6], [0.12, 0.24, 0.06, 0.12]),
    numTrack('ForearmL.rotation[x]', [0, 0.9, 1.8, 2.7, 3.6], [-0.36, -0.68, -0.84, -0.48, -0.36]),
    numTrack('ForearmL.rotation[z]', [0, 3.6], [0, 0]),
    // Right arm carries the shopping bag comfortably at hip/mid level with natural shift
    numTrack('ArmR.rotation[x]', [0, 1.2, 2.4, 3.6], [-0.12, -0.28, -0.18, -0.12]),
    numTrack('ArmR.rotation[z]', [0, 1.2, 2.4, 3.6], [-0.14, -0.22, -0.16, -0.14]),
    numTrack('ForearmR.rotation[x]', [0, 1.2, 2.4, 3.6], [-0.28, -0.42, -0.32, -0.28]),
    numTrack('ForearmR.rotation[z]', [0, 3.6], [0, 0]),
    numTrack('LegL.rotation[x]', [0, 3.6], [0.04, 0.04]),
    numTrack('LegL.rotation[z]', [0, 3.6], [-0.04, -0.04]),
    numTrack('ShinL.rotation[x]', [0, 3.6], [0, 0]),
    numTrack('LegR.rotation[x]', [0, 3.6], [-0.04, -0.04]),
    numTrack('LegR.rotation[z]', [0, 3.6], [0.04, 0.04]),
    numTrack('ShinR.rotation[x]', [0, 3.6], [0, 0]),
  ]);

  // 5. WALK CYCLE (Smooth natural walking across floors)
  const clipWalk = new THREE.AnimationClip('walk', 0.88, [
    numTrack('Pelvis.position[y]', [0, 0.22, 0.44, 0.66, 0.88], [0.81, 0.855, 0.81, 0.855, 0.81]),
    numTrack('Pelvis.rotation[x]', [0, 0.88], [0, 0]),
    numTrack('Torso.rotation[x]', [0, 0.88], [0.06, 0.06]),
    numTrack('Torso.rotation[y]', [0, 0.22, 0.44, 0.66, 0.88], [0.09, 0, -0.09, 0, 0.09]),
    numTrack('Head.rotation[y]', [0, 0.44, 0.88], [-0.05, 0.05, -0.05]),
    numTrack('Head.rotation[x]', [0, 0.88], [0.02, 0.02]),
    numTrack('ArmL.rotation[x]', [0, 0.22, 0.44, 0.66, 0.88], [0.46, 0, -0.46, 0, 0.46]),
    numTrack('ArmL.rotation[z]', [0, 0.88], [0.08, 0.08]),
    numTrack('ForearmL.rotation[x]', [0, 0.44, 0.88], [-0.22, -0.5, -0.22]),
    numTrack('ForearmL.rotation[z]', [0, 0.88], [0, 0]),
    numTrack('ArmR.rotation[x]', [0, 0.22, 0.44, 0.66, 0.88], [-0.46, 0, 0.46, 0, -0.46]),
    numTrack('ArmR.rotation[z]', [0, 0.88], [-0.08, -0.08]),
    numTrack('ForearmR.rotation[x]', [0, 0.44, 0.88], [-0.5, -0.22, -0.5]),
    numTrack('ForearmR.rotation[z]', [0, 0.88], [0, 0]),
    numTrack('LegL.rotation[x]', [0, 0.22, 0.44, 0.66, 0.88], [-0.52, 0, 0.48, 0.08, -0.52]),
    numTrack('LegL.rotation[z]', [0, 0.88], [0, 0]),
    numTrack('ShinL.rotation[x]', [0, 0.22, 0.44, 0.66, 0.88], [0.15, 0.08, 0.42, 0.55, 0.15]),
    numTrack('LegR.rotation[x]', [0, 0.22, 0.44, 0.66, 0.88], [0.48, 0.08, -0.52, 0, 0.48]),
    numTrack('LegR.rotation[z]', [0, 0.88], [0, 0]),
    numTrack('ShinR.rotation[x]', [0, 0.22, 0.44, 0.66, 0.88], [0.42, 0.55, 0.15, 0.08, 0.42]),
  ]);

  // 6. STAIR CLIMB CYCLE (Higher knee lift & forward lean while going upstairs/downstairs!)
  const clipClimb = new THREE.AnimationClip('climb', 0.72, [
    numTrack('Pelvis.position[y]', [0, 0.18, 0.36, 0.54, 0.72], [0.8, 0.87, 0.8, 0.87, 0.8]),
    numTrack('Pelvis.rotation[x]', [0, 0.72], [0, 0]),
    numTrack('Torso.rotation[x]', [0, 0.72], [0.18, 0.18]),
    numTrack('Torso.rotation[y]', [0, 0.18, 0.36, 0.54, 0.72], [0.12, 0, -0.12, 0, 0.12]),
    numTrack('Head.rotation[x]', [0, 0.72], [-0.1, -0.1]),
    numTrack('Head.rotation[y]', [0, 0.72], [0, 0]),
    numTrack('ArmL.rotation[x]', [0, 0.18, 0.36, 0.54, 0.72], [0.58, 0, -0.62, 0, 0.58]),
    numTrack('ArmL.rotation[z]', [0, 0.72], [0.12, 0.12]),
    numTrack('ForearmL.rotation[x]', [0, 0.36, 0.72], [-0.4, -0.78, -0.4]),
    numTrack('ForearmL.rotation[z]', [0, 0.72], [0, 0]),
    numTrack('ArmR.rotation[x]', [0, 0.18, 0.36, 0.54, 0.72], [-0.62, 0, 0.58, 0, -0.62]),
    numTrack('ArmR.rotation[z]', [0, 0.72], [-0.12, -0.12]),
    numTrack('ForearmR.rotation[x]', [0, 0.36, 0.72], [-0.78, -0.4, -0.78]),
    numTrack('ForearmR.rotation[z]', [0, 0.72], [0, 0]),
    // Pronounced stair-step knee lift
    numTrack('LegL.rotation[x]', [0, 0.18, 0.36, 0.54, 0.72], [-0.88, -0.15, 0.42, -0.3, -0.88]),
    numTrack('LegL.rotation[z]', [0, 0.72], [0, 0]),
    numTrack('ShinL.rotation[x]', [0, 0.18, 0.36, 0.54, 0.72], [0.85, 0.25, 0.32, 0.95, 0.85]),
    numTrack('LegR.rotation[x]', [0, 0.18, 0.36, 0.54, 0.72], [0.42, -0.3, -0.88, -0.15, 0.42]),
    numTrack('LegR.rotation[z]', [0, 0.72], [0, 0]),
    numTrack('ShinR.rotation[x]', [0, 0.18, 0.36, 0.54, 0.72], [0.32, 0.95, 0.85, 0.25, 0.32]),
  ]);

  // 7. SLEEP POSE (Lying horizontally on the loft bed with slow peaceful breathing)
  const clipSleep = new THREE.AnimationClip('sleep', 4.0, [
    numTrack('Pelvis.position[y]', [0, 2.0, 4.0], [0.5, 0.525, 0.5]),
    numTrack('Pelvis.rotation[x]', [0, 4.0], [-Math.PI / 2, -Math.PI / 2]),
    numTrack('Torso.rotation[x]', [0, 2.0, 4.0], [0, 0.03, 0]),
    numTrack('Torso.rotation[y]', [0, 4.0], [0, 0]),
    numTrack('Head.rotation[y]', [0, 2.0, 4.0], [0.22, 0.26, 0.22]),
    numTrack('Head.rotation[x]', [0, 4.0], [0.06, 0.06]),
    numTrack('ArmL.rotation[x]', [0, 2.0, 4.0], [-0.25, -0.22, -0.25]),
    numTrack('ArmL.rotation[z]', [0, 4.0], [0.35, 0.35]),
    numTrack('ForearmL.rotation[x]', [0, 4.0], [-0.45, -0.45]),
    numTrack('ForearmL.rotation[z]', [0, 4.0], [0.2, 0.2]),
    numTrack('ArmR.rotation[x]', [0, 2.0, 4.0], [-0.15, -0.18, -0.15]),
    numTrack('ArmR.rotation[z]', [0, 4.0], [-0.28, -0.28]),
    numTrack('ForearmR.rotation[x]', [0, 4.0], [-0.35, -0.35]),
    numTrack('ForearmR.rotation[z]', [0, 4.0], [-0.2, -0.2]),
    numTrack('LegL.rotation[x]', [0, 4.0], [-0.1, -0.1]),
    numTrack('LegL.rotation[z]', [0, 4.0], [-0.06, -0.06]),
    numTrack('ShinL.rotation[x]', [0, 4.0], [0.18, 0.18]),
    numTrack('LegR.rotation[x]', [0, 4.0], [-0.04, -0.04]),
    numTrack('LegR.rotation[z]', [0, 4.0], [0.06, 0.06]),
    numTrack('ShinR.rotation[x]', [0, 4.0], [0.08, 0.08]),
  ]);

  // 4B. HOLD-UP INSPECTION POSE (Biggs raises both hands holding up a real Shopify piece!)
  const clipHoldUp = new THREE.AnimationClip('holdUp', 3.2, [
    numTrack('Pelvis.position[y]', [0, 1.6, 3.2], [0.82, 0.836, 0.82]),
    numTrack('Pelvis.rotation[x]', [0, 3.2], [0, 0]),
    numTrack('Torso.rotation[x]', [0, 1.6, 3.2], [-0.03, 0.02, -0.03]),
    numTrack('Torso.rotation[y]', [0, 1.6, 3.2], [-0.04, 0.04, -0.04]),
    numTrack('Head.rotation[y]', [0, 1.6, 3.2], [-0.06, 0.06, -0.06]),
    numTrack('Head.rotation[x]', [0, 1.6, 3.2], [0.06, 0.1, 0.06]),
    // Both arms lifted forward cleanly holding the garment hanger right in front of chest/eyes
    numTrack('ArmL.rotation[x]', [0, 1.6, 3.2], [-1.14, -1.24, -1.14]),
    numTrack('ArmL.rotation[z]', [0, 1.6, 3.2], [-0.14, -0.1, -0.14]),
    numTrack('ForearmL.rotation[x]', [0, 1.6, 3.2], [-0.36, -0.44, -0.36]),
    numTrack('ForearmL.rotation[z]', [0, 3.2], [0.1, 0.1]),
    numTrack('ArmR.rotation[x]', [0, 1.6, 3.2], [-1.14, -1.24, -1.14]),
    numTrack('ArmR.rotation[z]', [0, 1.6, 3.2], [0.14, 0.1, 0.14]),
    numTrack('ForearmR.rotation[x]', [0, 1.6, 3.2], [-0.36, -0.44, -0.36]),
    numTrack('ForearmR.rotation[z]', [0, 3.2], [-0.1, -0.1]),
    numTrack('LegL.rotation[x]', [0, 3.2], [0.03, 0.03]),
    numTrack('LegL.rotation[z]', [0, 3.2], [-0.05, -0.05]),
    numTrack('ShinL.rotation[x]', [0, 3.2], [0, 0]),
    numTrack('LegR.rotation[x]', [0, 3.2], [-0.03, -0.03]),
    numTrack('LegR.rotation[z]', [0, 3.2], [0.05, 0.05]),
    numTrack('ShinR.rotation[x]', [0, 3.2], [0, 0]),
  ]);

  // 4C. FIT-CHECK POSE (Confident mirror turn admiring the newly equipped live try-on piece!)
  const clipFitCheck = new THREE.AnimationClip('fitCheck', 3.4, [
    numTrack('Pelvis.position[y]', [0, 1.7, 3.4], [0.82, 0.845, 0.82]),
    numTrack('Pelvis.rotation[x]', [0, 3.4], [0, 0]),
    numTrack('Torso.rotation[x]', [0, 1.7, 3.4], [-0.04, 0.04, -0.04]),
    numTrack('Torso.rotation[y]', [0, 0.9, 1.8, 2.7, 3.4], [-0.26, 0.28, 0.1, -0.2, -0.26]),
    numTrack('Head.rotation[y]', [0, 0.9, 1.8, 2.7, 3.4], [0.16, -0.18, -0.06, 0.12, 0.16]),
    numTrack('Head.rotation[x]', [0, 1.7, 3.4], [-0.02, 0.06, -0.02]),
    numTrack('ArmL.rotation[x]', [0, 1.7, 3.4], [-0.16, -0.34, -0.16]),
    numTrack('ArmL.rotation[z]', [0, 1.7, 3.4], [0.22, 0.34, 0.22]),
    numTrack('ForearmL.rotation[x]', [0, 1.7, 3.4], [-0.52, -0.78, -0.52]),
    numTrack('ForearmL.rotation[z]', [0, 3.4], [0, 0]),
    numTrack('ArmR.rotation[x]', [0, 1.7, 3.4], [-0.2, -0.32, -0.2]),
    numTrack('ArmR.rotation[z]', [0, 1.7, 3.4], [-0.18, -0.26, -0.18]),
    numTrack('ForearmR.rotation[x]', [0, 1.7, 3.4], [-0.42, -0.56, -0.42]),
    numTrack('ForearmR.rotation[z]', [0, 3.4], [0, 0]),
    numTrack('LegL.rotation[x]', [0, 3.4], [0.06, 0.06]),
    numTrack('LegL.rotation[z]', [0, 3.4], [-0.06, -0.06]),
    numTrack('ShinL.rotation[x]', [0, 3.4], [0, 0]),
    numTrack('LegR.rotation[x]', [0, 3.4], [-0.05, -0.05]),
    numTrack('LegR.rotation[z]', [0, 3.4], [0.06, 0.06]),
    numTrack('ShinR.rotation[x]', [0, 3.4], [0, 0]),
  ]);

  const actions: Record<BiggsClipName, THREE.AnimationAction> = {
    window: mixer.clipAction(clipWindow),
    work: mixer.clipAction(clipWork),
    lounge: mixer.clipAction(clipLounge),
    showroom: mixer.clipAction(clipShowroom),
    holdUp: mixer.clipAction(clipHoldUp),
    fitCheck: mixer.clipAction(clipFitCheck),
    walk: mixer.clipAction(clipWalk),
    climb: mixer.clipAction(clipClimb),
    sleep: mixer.clipAction(clipSleep),
  };

  Object.values(actions).forEach((act) => {
    act.setLoop(THREE.LoopRepeat, Infinity);
  });

  let currentClip: BiggsClipName = 'window';
  actions.window.play();

  const playClip = (clip: BiggsClipName, fadeDuration = 0.32) => {
    if (clip === currentClip) return;
    const prev = actions[currentClip];
    const next = actions[clip];
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
    prev.crossFadeTo(next, fadeDuration, false);
    currentClip = clip;
  };

  const updateSecondaryMotion = (elapsed: number, isSleeping: boolean, dt = 0.016) => {
    // Subtle natural locs sway & chain bounce
    const isMoving = currentClip === 'walk' || currentClip === 'climb';
    const swayAmp = isMoving ? 0.08 : 0.025;
    locsPivot.rotation.z = Math.sin(elapsed * (isMoving ? 7.0 : 1.8)) * swayAmp;
    locsPivot.rotation.x = Math.cos(elapsed * (isMoving ? 7.0 : 1.4)) * (swayAmp * 0.6);
    chainGroup.rotation.x = Math.sin(elapsed * (isMoving ? 8.0 : 2.0)) * (isMoving ? 0.07 : 0.015);

    // Held garment smooth 180-degree front/back flip & subtle hand sway
    if (heldGarmentPivot.visible) {
      heldSpinGroup.rotation.y = THREE.MathUtils.lerp(
        heldSpinGroup.rotation.y,
        heldFlipTargetY,
        Math.min(1, dt * 8.5)
      );
      heldGarmentPivot.position.y =
        (firstPersonMode ? 0.5 : 0.45) + Math.sin(elapsed * 2.2) * 0.012;
      heldGarmentPivot.position.z = firstPersonMode ? 0.56 : 0.44;
      heldGarmentPivot.rotation.z = Math.sin(elapsed * 1.7) * 0.025;
    }

    // Subtle pop-in scale confirmation when a live try-on piece is equipped onto 3D Biggs
    if (tryOnPulseTimer > 0 && activeTryOnSlot) {
      tryOnPulseTimer = Math.max(0, tryOnPulseTimer - dt);
      const bump = 1 + Math.sin((1 - tryOnPulseTimer / 0.7) * Math.PI) * 0.07;
      if (activeTryOnSlot === 'tops') tryOnTopMesh.scale.set(bump, bump, bump);
      if (activeTryOnSlot === 'headwear') tryOnHatGroup.scale.set(bump, bump, bump);
    } else {
      tryOnTopMesh.scale.set(1, 1, 1);
      tryOnHatGroup.scale.set(1, 1, 1);
    }

    // Shopping bag natural pendulum swing + celebration pulse when a new piece is bagged!
    if (carryingBag) {
      const hideBagWhileHolding = heldGarmentPivot.visible && currentClip === 'holdUp';
      shoppingBagPivot.visible = !isSleeping && !hideBagWhileHolding;
      if (bagPulseTimer > 0) {
        bagPulseTimer = Math.max(0, bagPulseTimer - dt);
        const pulse = Math.sin((1 - bagPulseTimer / 0.95) * Math.PI);
        const sc = 1 + pulse * 0.24;
        shoppingBagPivot.scale.set(sc, sc, sc);
        shoppingBagPivot.rotation.z = Math.sin(elapsed * 16) * 0.22 * pulse;
        shoppingBagPivot.rotation.x = 0.25 + pulse * 0.35;
      } else {
        shoppingBagPivot.scale.set(1, 1, 1);
        shoppingBagPivot.rotation.x = isMoving
          ? 0.28 + Math.sin(elapsed * 7.0) * 0.16
          : 0.32 + Math.sin(elapsed * 2.1) * 0.05;
        shoppingBagPivot.rotation.z = Math.sin(elapsed * (isMoving ? 6.5 : 1.9)) * (isMoving ? 0.1 : 0.04);
      }
    }

    // Floating 3D faceted jade-emerald crystal (Plumbob) hovering cleanly above Biggs's head
    plumbobPivot.visible = !firstPersonMode && !isSleeping;
    if (plumbobPivot.visible) {
      const bob = Math.sin(elapsed * 2.6) * 0.045;
      plumbobPivot.position.set(0, 2.02 + bob, 0);
      plumbobPivot.rotation.y = elapsed * 1.45;
      plumbobPivot.rotation.z = Math.sin(elapsed * 1.3) * 0.06;
      plumbobOuterMat.emissiveIntensity = 0.62 + Math.sin(elapsed * 3.4) * 0.18;
    }

    sleepZzzGroup.visible = isSleeping;
    if (isSleeping) {
      const cycle = (elapsed * 0.55) % 1;
      zSprite.position.set(0.1 + Math.sin(elapsed * 2.1) * 0.08, 0.85 + cycle * 0.72, 0.08);
      zSpriteMat.opacity = Math.sin(cycle * Math.PI) * 0.92;
      const sc = 0.3 + cycle * 0.25;
      zSprite.scale.set(sc, sc, 1);
    }
  };

  return {
    root,
    mixer,
    sleepZzzGroup,
    setOutfit,
    setCarryingBag,
    setHeldGarment,
    setHeldGarmentFlipped,
    applyLiveTryOn,
    clearLiveTryOn,
    setFirstPersonMode,
    getEyeWorldAnchor,
    getOverheadWorldAnchor,
    setPlumbobEnergyRatio,
    playClip,
    getCurrentClip: () => currentClip,
    updateSecondaryMotion,
  };
}
