import * as THREE from 'three';
import type { VillaTextures } from './textures';
import type { BiggsOutfitId, BiggsResolvedPose } from './types';

export type BiggsClipName =
  | 'window'
  | 'work'
  | 'lounge'
  | 'showroom'
  | 'walk'
  | 'climb'
  | 'sleep';

export interface BiggsCharacterHandle {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  sleepZzzGroup: THREE.Group;
  setOutfit: (outfit: BiggsOutfitId) => void;
  playClip: (clip: BiggsClipName, fadeDuration?: number) => void;
  getCurrentClip: () => BiggsClipName;
  updateSecondaryMotion: (elapsed: number, isSleeping: boolean) => void;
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

  // 4. SHOWROOM POSE (Downstairs browsing the streetwear rack & checking fit in backlit mirror)
  const clipShowroom = new THREE.AnimationClip('showroom', 3.4, [
    numTrack('Pelvis.position[y]', [0, 1.7, 3.4], [0.82, 0.84, 0.82]),
    numTrack('Pelvis.rotation[x]', [0, 3.4], [0, 0]),
    numTrack('Torso.rotation[x]', [0, 1.7, 3.4], [0.02, 0.08, 0.02]),
    numTrack('Torso.rotation[y]', [0, 1.1, 2.3, 3.4], [-0.14, 0.16, 0.04, -0.14]),
    numTrack('Head.rotation[y]', [0, 1.1, 2.3, 3.4], [-0.22, 0.24, 0.06, -0.22]),
    numTrack('Head.rotation[x]', [0, 1.7, 3.4], [0, 0.08, 0]),
    numTrack('ArmL.rotation[x]', [0, 1.7, 3.4], [-0.18, -0.35, -0.18]),
    numTrack('ArmL.rotation[z]', [0, 1.7, 3.4], [0.12, 0.18, 0.12]),
    numTrack('ForearmL.rotation[x]', [0, 1.7, 3.4], [-0.35, -0.58, -0.35]),
    numTrack('ForearmL.rotation[z]', [0, 3.4], [0, 0]),
    numTrack('ArmR.rotation[x]', [0, 1.2, 2.4, 3.4], [-0.2, -0.95, -0.52, -0.2]),
    numTrack('ArmR.rotation[z]', [0, 1.2, 3.4], [-0.1, -0.25, -0.1]),
    numTrack('ForearmR.rotation[x]', [0, 1.2, 2.4, 3.4], [-0.3, -0.82, -0.45, -0.3]),
    numTrack('ForearmR.rotation[z]', [0, 3.4], [0, 0]),
    numTrack('LegL.rotation[x]', [0, 3.4], [0.04, 0.04]),
    numTrack('LegL.rotation[z]', [0, 3.4], [-0.04, -0.04]),
    numTrack('ShinL.rotation[x]', [0, 3.4], [0, 0]),
    numTrack('LegR.rotation[x]', [0, 3.4], [-0.04, -0.04]),
    numTrack('LegR.rotation[z]', [0, 3.4], [0.04, 0.04]),
    numTrack('ShinR.rotation[x]', [0, 3.4], [0, 0]),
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

  const actions: Record<BiggsClipName, THREE.AnimationAction> = {
    window: mixer.clipAction(clipWindow),
    work: mixer.clipAction(clipWork),
    lounge: mixer.clipAction(clipLounge),
    showroom: mixer.clipAction(clipShowroom),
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

  const updateSecondaryMotion = (elapsed: number, isSleeping: boolean) => {
    // Subtle natural locs sway & chain bounce
    const isMoving = currentClip === 'walk' || currentClip === 'climb';
    const swayAmp = isMoving ? 0.08 : 0.025;
    locsPivot.rotation.z = Math.sin(elapsed * (isMoving ? 7.0 : 1.8)) * swayAmp;
    locsPivot.rotation.x = Math.cos(elapsed * (isMoving ? 7.0 : 1.4)) * (swayAmp * 0.6);
    chainGroup.rotation.x = Math.sin(elapsed * (isMoving ? 8.0 : 2.0)) * (isMoving ? 0.07 : 0.015);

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
    playClip,
    getCurrentClip: () => currentClip,
    updateSecondaryMotion,
  };
}
