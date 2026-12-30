import type { HeldClothes } from './heldClothes';
import * as THREE from 'three';
import { loadBiggsBody, mouthAt, type BiggsBody } from './biggsBody';
import { createMerchDresser, findWearable, getSavedFit, onFitChange, saveFit, type MerchDresser } from './biggsMerch';
import { createPoser, type Poser } from '../dressup/utils/poses3D';
import type { ModelPoseId } from '../dressup/types/wardrobe';
import { buildSlidePhone } from './buildSlidePhone';
import type { BiggsPost } from './socialScreens';
import { buildHandProps, GRIP_TO_CAP, GRIP_TO_LIP, type HandItem } from './buildHandProps';
import { buildDrinkBursts, CAP_OFF, CHARGED, drinkPose, newDrinkPose } from './drinkMoves';
import { softBox } from './softBox';
import { gradientColors, type IpodColorTheme } from '../utils/ipodColors';
import type { VillaTextures } from './textures';
import type { BiggsOutfitId, MerchTryOnSlot } from './types';
import { isMobileOrLowMemDevice } from '../dressup/utils/mobilePerf';

export type BiggsClipName =
  | 'window'
  | 'work'
  | 'lounge'
  | 'showroom'
  | 'holdUp'
  | 'fitCheck'
  | 'useIpod'
  | 'useRadio'
  | 'dance'
  | 'walk'
  | 'jog'
  | 'slide'
  | 'divePose'
  | 'climb'
  | 'sitFloor'
  | 'barSit'
  | 'recline'
  | 'feetUp'
  | 'sleep';

export type BiggsAudioHandGesture = 'tune' | 'press' | 'scroll';

export interface HeldIpodTrackDisplay {
  title?: string;
  artist?: string;
  isPlaying: boolean;
  percent?: number;
}

/** Where his hands take hold of a prop, in the prop's own space. Either hand may be omitted for one-handed props. */
export interface HandGrip {
  /** His right hand, on the left as you face him */
  left?: THREE.Vector3;
  /** His left hand, on the right as you face him */
  right?: THREE.Vector3;
  /** Holding a pen in his left hand: how far across the page it is, 0 to 1. His eyes go to it. */
  penAt?: number;
  /** Held in his lap while he's sitting back */
  seated?: boolean;
  /** Something he's reading, so he looks down at it */
  reads?: boolean;
}

export interface HeldGarmentRenderSpec {
  frontTex: THREE.Texture | null;
  backTex?: THREE.Texture | null;
  flipped?: boolean;
  category?: MerchTryOnSlot;
  /** The piece itself in 3D, instead of a picture of it. Undefined while it's still being made */
  clothes?: HeldClothes | null;
}

export interface BiggsReachPickupSpec {
  /** World-space position of the item Biggs is reaching out to grab */
  targetWorld: THREE.Vector3;
  /** Which hand(s) reach: anatomical right ('right' = ArmL), anatomical left ('left' = ArmR), or 'both' */
  hands: 'right' | 'left' | 'both';
  /** Optional horizontal hand separation in metres for two-handed grabs */
  spread?: number;
  /** Seconds to extend arm(s) & lean toward target */
  reachDuration?: number;
  /** Seconds fingers close & grip the item before pulling back */
  graspDuration?: number;
  /** Seconds to smoothly pull the item into Biggs's holding stance */
  retractDuration?: number;
  /** Fired once right when Biggs's fingers close onto the item */
  onGrasp?: () => void;
  /** Fired once when the reach-and-pull sequence finishes */
  onComplete?: () => void;
}

export interface BiggsCharacterHandle {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  sleepZzzGroup: THREE.Group;
  setOutfit: (outfit: BiggsOutfitId) => void;
  setCarryingBag: (carrying: boolean, triggerPulse?: boolean) => void;
  setHeldGarment: (spec: HeldGarmentRenderSpec | null) => void;
  setHeldGarmentFlipped: (flipped: boolean) => void;
  /** Takes his phone out of his pocket or tucks it smoothly back in. */
  setPhoneOut: (out: boolean) => void;
  /** What's on his phone's screen */
  setPhonePosts: (posts: BiggsPost[]) => void;
  /** Puts any prop in his raised hands, in place of a garment. */
  setHeldProp: (prop: THREE.Object3D | null, grip?: HandGrip | null) => void;
  /** Something in his right hand while he does whatever he's doing: he sips the drink, points the remote, sings into the mic, sketches with the red marker */
  setHandItem: (item: HandItem | null) => void;
  /** Aims Biggs's red marker hand while the user sketches on/around the fish tank or walls */
  setMarkerAim: (aim: { x: number; y: number; drawing: boolean } | null) => void;
  /** His thumb presses a button on the big square remote (0-14, row-major) */
  pressRemoteButton: (index: number) => void;
  /** He opens another bottle, when it's the drink he's holding */
  freshBottle: () => void;
  /** Called each time he finishes a drink and the energy hits */
  onCharged: (then: () => void) => void;
  /** What the booking card in his hand hangs from */
  handCard: THREE.Group;
  /** 0 holds the card in front of him, below 0 draws it back, 1 has flicked it away */
  flickCard: (amount: number) => void;
  /** Physically reaches out with 2-bone arm IK, torso lean, head gaze & finger grasp to pick up an item. */
  startReachPickup: (spec: BiggsReachPickupSpec) => void;
  cancelReachPickup: () => void;
  isReaching: () => boolean;
  /** Feeds live movement speed & turn angular velocity so stride, banking, and hair/chain inertia stay lifelike. */
  setMotionHints: (speedRatio: number, turnRate?: number) => void;
  /** Hides the marker over his head for a photo */
  setPlumbobVisible: (visible: boolean) => void;
  setAudioInteractionMode: (mode: 'radio' | 'ipod' | null) => void;
  updateHeldIpodTrack: (info: HeldIpodTrackDisplay) => void;
  /** The live Now Playing picture, shared with the docked iPods */
  ipodScreen: THREE.Texture;
  /** The lit screen of the iPod in his hand, so the camera can look at it */
  ipodFace: THREE.Object3D;
  setIpodColor: (color: IpodColorTheme) => void;
  /** Turns the iPod in his hand to face whoever is looking */
  showIpodTo: (viewer: THREE.Vector3 | null) => void;
  triggerAudioHandGesture: (kind: BiggsAudioHandGesture) => void;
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
  /** One of the dress-up game's poses, held until the next one. Null lets go of it. Returns how far it turns him round */
  strikePose: (pose: ModelPoseId | null) => number;
  /** Called with the pieces he ended up in, each time he's changed clothes */
  onDressed: (then: (itemIds: string[]) => void) => void;
  updateSecondaryMotion: (
    elapsed: number,
    isSleeping: boolean,
    dt?: number,
    isPlayingMusic?: boolean
  ) => void;
  dispose: () => void;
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
  const nose = new THREE.Mesh(softBox(0.032, 0.044, 0.036), skinMat);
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
  const goatee = new THREE.Mesh(softBox(0.052, 0.026, 0.02), locDarkMat);
  goatee.position.set(0, 0.02, 0.128);
  head.add(goatee);

  // Tinted reddish-amber designer sunglasses (IMG_4644 & IMG_4685)
  const shades = new THREE.Group();
  shades.position.set(0, 0.142, 0.128);
  const lensL = new THREE.Mesh(softBox(0.068, 0.042, 0.02), shadesLensMat);
  lensL.position.set(-0.046, 0, 0);
  const lensR = new THREE.Mesh(softBox(0.068, 0.042, 0.02), shadesLensMat);
  lensR.position.set(0.046, 0, 0);
  const bridge = new THREE.Mesh(softBox(0.03, 0.012, 0.018), goldMat);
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
  const pendantBail = new THREE.Mesh(softBox(0.036, 0.042, 0.026), goldMat);
  pendantBail.position.set(0, -0.055, 0.135);
  const pendantBody = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.145, 4), diamondSilverMat);
  pendantBody.rotation.y = Math.PI / 4;
  pendantBody.scale.set(1.15, 1.0, 0.32);
  pendantBody.position.set(0, -0.14, 0.142);
  const pendantCrown = new THREE.Mesh(softBox(0.092, 0.024, 0.032), goldMat);
  pendantCrown.position.set(0, -0.082, 0.146);
  chainGroup.add(pendantBail, pendantBody, pendantCrown);
  torso.add(chainGroup);

  // The simple head, chain and hands stand in until his sculpted body has loaded
  const simpleHead: THREE.Object3D[] = [...head.children];
  const simpleHands: THREE.Object3D[] = [];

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
    const chest = new THREE.Mesh(softBox(0.36, 0.44, 0.21, 0.075, 3), tankTopMat);
    chest.position.set(0, 0.21, 0);
    addToOutfit(o, torso, chest);

    // Muscular bare shoulders, upper arms & forearms (articulated human hands attached globally)
    const buildBareArm = (upperP: THREE.Group, foreP: THREE.Group) => {
      const delt = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), skinMat);
      addToOutfit(o, upperP, delt);
      const bicep = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.16, 6, 10), skinMat);
      bicep.position.y = -0.12;
      addToOutfit(o, upperP, bicep);
      const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.16, 6, 10), skinMat);
      fore.position.y = -0.11;
      addToOutfit(o, foreP, fore);
    };
    buildBareArm(armL, forearmL);
    buildBareArm(armR, forearmR);

    // White & teal zebra belt + teal "B" buckle + teal zebra shorts pelvis
    const belt = new THREE.Mesh(softBox(0.35, 0.06, 0.22), whiteMat);
    belt.position.set(0, 0.04, 0);
    addToOutfit(o, pelvis, belt);
    const buckle = new THREE.Mesh(softBox(0.095, 0.075, 0.045), beltTealBuckleMat);
    buckle.position.set(0, 0.04, 0.115);
    addToOutfit(o, pelvis, buckle);

    const hipShorts = new THREE.Mesh(softBox(0.35, 0.14, 0.21, 0.05, 3), tealShortsMat);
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
      const shoeUpper = new THREE.Mesh(softBox(0.115, 0.085, 0.24, 0.036, 3), whiteMat);
      shoeUpper.position.set(0, -0.37, 0.045);
      addToOutfit(o, shinP, shoeUpper);
      const shoeSole = new THREE.Mesh(softBox(0.122, 0.045, 0.255, 0.018, 3), tealSneakerMat);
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
    const sweater = new THREE.Mesh(softBox(0.42, 0.5, 0.24, 0.09, 3), creamCrewMat);
    sweater.position.set(0, 0.2, 0);
    addToOutfit(o, torso, sweater);

    const buildLongSleeveArm = (upperP: THREE.Group, foreP: THREE.Group, sleeveMat: THREE.Material) => {
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), sleeveMat);
      addToOutfit(o, upperP, shoulder);
      const uSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.068, 0.24, 12), sleeveMat);
      uSleeve.position.y = -0.12;
      addToOutfit(o, upperP, uSleeve);
      const fSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.048, 0.21, 12), sleeveMat);
      fSleeve.position.y = -0.105;
      addToOutfit(o, foreP, fSleeve);
    };
    buildLongSleeveArm(armL, forearmL, creamCrewMat);
    buildLongSleeveArm(armR, forearmR, creamCrewMat);

    const denimPelvis = new THREE.Mesh(softBox(0.38, 0.16, 0.23, 0.055, 3), denimMat);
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
      const shoe = new THREE.Mesh(softBox(0.12, 0.085, 0.245, 0.036, 3), whiteMat);
      shoe.position.set(0, -0.4, 0.05);
      addToOutfit(o, shinP, shoe);
    };
    buildBaggyLeg(legL, shinL, denimMat);
    buildBaggyLeg(legR, shinR, denimMat);
  }

  // --- OUTFIT 3: BIGGS 717 RED/BLACK GRAPHIC SET (IMG_4312.jpeg) ---
  {
    const o: BiggsOutfitId = 'biggs-717';
    const jacket = new THREE.Mesh(softBox(0.41, 0.48, 0.23, 0.085, 3), biggs717Mat);
    jacket.position.set(0, 0.2, 0);
    addToOutfit(o, torso, jacket);

    const buildJacketArm = (upperP: THREE.Group, foreP: THREE.Group) => {
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), biggs717Mat);
      addToOutfit(o, upperP, shoulder);
      const uSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.066, 0.24, 12), biggs717Mat);
      uSleeve.position.y = -0.12;
      addToOutfit(o, upperP, uSleeve);
      const fSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.048, 0.21, 12), biggs717Mat);
      fSleeve.position.y = -0.105;
      addToOutfit(o, foreP, fSleeve);
    };
    buildJacketArm(armL, forearmL);
    buildJacketArm(armR, forearmR);

    const pantsPelvis = new THREE.Mesh(softBox(0.37, 0.16, 0.22, 0.055, 3), biggs717Mat);
    pantsPelvis.position.set(0, -0.04, 0);
    addToOutfit(o, pelvis, pantsPelvis);

    const build717Leg = (upperP: THREE.Group, shinP: THREE.Group) => {
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.106, 0.11, 0.38, 12), biggs717Mat);
      thigh.position.y = -0.19;
      addToOutfit(o, upperP, thigh);
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.116, 0.39, 12), biggs717Mat);
      lower.position.y = -0.19;
      addToOutfit(o, shinP, lower);
      const shoe = new THREE.Mesh(softBox(0.12, 0.085, 0.245, 0.036, 3), whiteMat);
      shoe.position.set(0, -0.4, 0.05);
      addToOutfit(o, shinP, shoe);
    };
    build717Leg(legL, shinL);
    build717Leg(legR, shinR);
  }

  // =========================================================
  // ARTICULATED 5-FINGER HUMAN HANDS + GOLD WATCH + HANDHELD 3D IPOD
  //   Note: ArmL (-X) is Biggs's anatomical right hand; ArmR (+X) is Biggs's anatomical left hand.
  // =========================================================
  const palmInnerMat = new THREE.MeshStandardMaterial({
    color: 0x915a3b,
    roughness: 0.58,
    metalness: 0.02,
  });

  interface ArticulatedHandRig {
    wrist: THREE.Group;
    palm: THREE.Group;
    thumbBase: THREE.Group;
    thumbTip: THREE.Group;
    indexBase: THREE.Group;
    indexMid: THREE.Group;
    middleBase: THREE.Group;
    middleMid: THREE.Group;
    ringBase: THREE.Group;
    ringMid: THREE.Group;
    pinkyBase: THREE.Group;
    pinkyMid: THREE.Group;
  }

  const buildArticulatedHumanHand = (
    forearmParent: THREE.Group,
    side: -1 | 1, // -1 = ArmL (-X, anatomical right hand), +1 = ArmR (+X, anatomical left hand)
    hasWatch: boolean
  ): ArticulatedHandRig => {
    const inward = -side; // +X for ArmL (-1), -X for ArmR (+1)

    const wrist = new THREE.Group();
    wrist.name = side === -1 ? 'HandL' : 'HandR';
    wrist.position.set(0, -0.215, 0);
    forearmParent.add(wrist);

    // Sculpted wrist cuff & joint
    const wristJoint = new THREE.Mesh(
      new THREE.CylinderGeometry(0.031, 0.029, 0.036, 10),
      skinMat
    );
    wristJoint.position.set(0, -0.008, 0);
    wristJoint.castShadow = true;
    wrist.add(wristJoint);

    simpleHands.push(wristJoint);

    // Sleek brushed-gold luxury wristwatch on Biggs's left wrist
    if (hasWatch) {
      const watchBand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.039, 0.039, 0.024, 14),
        goldMat
      );
      watchBand.position.set(0, 0.014, 0);
      const watchFace = new THREE.Mesh(
        new THREE.CylinderGeometry(0.019, 0.019, 0.01, 14),
        new THREE.MeshStandardMaterial({ color: 0x0c3a3d, roughness: 0.14, metalness: 0.65 })
      );
      watchFace.rotation.z = Math.PI / 2;
      watchFace.position.set(side * 0.036, 0.014, 0.006);
      const watchBezel = new THREE.Mesh(
        new THREE.TorusGeometry(0.019, 0.004, 8, 18),
        goldMat
      );
      watchBezel.rotation.y = Math.PI / 2;
      watchBezel.position.set(side * 0.04, 0.014, 0.006);
      // Close-up 1st-person micro-details: gold crown stem, dial hands & 12/6 indices
      const watchCrown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0038, 0.0038, 0.008, 8),
        goldMat
      );
      watchCrown.position.set(side * 0.039, 0.014, 0.027);
      watchCrown.rotation.x = Math.PI / 2;
      const watchHandH = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.011, 0.0022), goldMat);
      watchHandH.position.set(side * 0.042, 0.017, 0.006);
      watchHandH.rotation.x = 0.45;
      const watchHandM = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.014, 0.0018), goldMat);
      watchHandM.position.set(side * 0.0425, 0.014, 0.011);
      watchHandM.rotation.x = 1.45;
      wrist.add(watchBand, watchFace, watchBezel, watchCrown, watchHandH, watchHandM);
    }

    const palm = new THREE.Group();
    palm.position.set(0, -0.024, 0);
    wrist.add(palm);

    // Tapered human palm back + warmer inner palm pad + rounded knuckle ridge
    const palmBack = new THREE.Mesh(softBox(0.028, 0.068, 0.068), skinMat);
    palmBack.position.set(0, -0.034, 0);
    palmBack.castShadow = true;
    palm.add(palmBack);

    const palmPad = new THREE.Mesh(softBox(0.012, 0.058, 0.058), palmInnerMat);
    palmPad.position.set(inward * 0.012, -0.034, 0.002);
    palm.add(palmPad);

    const knuckleBar = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.013, 0.054, 5, 8),
      skinMat
    );
    knuckleBar.rotation.x = Math.PI / 2;
    knuckleBar.position.set(0, -0.066, 0);
    palm.add(knuckleBar);

    const nailMat = new THREE.MeshStandardMaterial({
      color: 0xc99c80,
      roughness: 0.24,
      metalness: 0.06,
    });

    // Helper to build a realistic 2-phalanx articulated finger with close-up fingernail detail
    const buildFinger = (
      zOffset: number,
      proxLen: number,
      distLen: number,
      radius: number
    ) => {
      const base = new THREE.Group();
      base.position.set(0, -0.068, zOffset);
      palm.add(base);

      const prox = new THREE.Mesh(
        new THREE.CapsuleGeometry(radius, Math.max(0.008, proxLen - radius * 1.4), 5, 8),
        skinMat
      );
      prox.position.set(0, -proxLen * 0.5, 0);
      prox.castShadow = true;
      base.add(prox);

      const mid = new THREE.Group();
      mid.position.set(0, -proxLen, 0);
      base.add(mid);

      const dist = new THREE.Mesh(
        new THREE.CapsuleGeometry(radius * 0.88, Math.max(0.006, distLen - radius * 1.2), 5, 8),
        skinMat
      );
      dist.position.set(0, -distLen * 0.5, 0);
      dist.castShadow = true;
      mid.add(dist);

      // Subtle close-up fingernail plate on dorsal tip
      const nail = new THREE.Mesh(
        new THREE.BoxGeometry(0.003, distLen * 0.42, radius * 1.18),
        nailMat
      );
      nail.position.set(side * (radius * 0.78), -distLen * 0.74, 0);
      mid.add(nail);

      return { base, mid };
    };

    const indexF = buildFinger(0.024, 0.036, 0.03, 0.0082);
    const middleF = buildFinger(0.008, 0.04, 0.033, 0.0084);
    const ringF = buildFinger(-0.009, 0.037, 0.03, 0.008);
    const pinkyF = buildFinger(-0.025, 0.029, 0.024, 0.0072);

    // 18K gold signet pinky ring on Biggs's right hand (visible up close in 1st-person!)
    if (side === -1) {
      const pinkyRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.0086, 0.0026, 8, 16),
        goldMat
      );
      pinkyRing.rotation.x = Math.PI / 2;
      pinkyRing.position.set(0, -0.013, 0);
      const signetFace = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.008, 0.008), goldMat);
      signetFace.position.set(-0.009, -0.013, 0);
      const ring = new THREE.Group();
      ring.name = 'PinkyRing';
      ring.add(pinkyRing, signetFace);
      pinkyF.base.add(ring);
    }

    // Opposable articulated Thumb (front-inner edge of palm!)
    const thumbBase = new THREE.Group();
    thumbBase.position.set(inward * 0.014, -0.026, 0.034);
    palm.add(thumbBase);

    const thumbProx = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.02, 5, 8), skinMat);
    thumbProx.position.set(0, -0.016, 0.008);
    thumbProx.rotation.x = 0.45;
    thumbProx.castShadow = true;
    thumbBase.add(thumbProx);

    const thumbTip = new THREE.Group();
    thumbTip.position.set(0, -0.03, 0.016);
    thumbBase.add(thumbTip);

    const thumbDist = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.018, 5, 8), skinMat);
    thumbDist.position.set(0, -0.014, 0.006);
    thumbDist.rotation.x = 0.35;
    thumbDist.castShadow = true;
    thumbTip.add(thumbDist);

    const thumbNail = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.011, 0.01), nailMat);
    thumbNail.position.set(side * 0.0068, -0.018, 0.009);
    thumbNail.rotation.x = 0.35;
    thumbTip.add(thumbNail);

    palm.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).material !== goldMat) simpleHands.push(o);
    });

    return {
      wrist,
      palm,
      thumbBase,
      thumbTip,
      indexBase: indexF.base,
      indexMid: indexF.mid,
      middleBase: middleF.base,
      middleMid: middleF.mid,
      ringBase: ringF.base,
      ringMid: ringF.mid,
      pinkyBase: pinkyF.base,
      pinkyMid: pinkyF.mid,
    };
  };

  const handL = buildArticulatedHumanHand(forearmL, -1, false);
  const handR = buildArticulatedHumanHand(forearmR, 1, true);

  // =========================================================
  // SCULPTED 3D HANDHELD CLASSIC CLICK-WHEEL IPOD (Live LCD + Printed Click Wheel!)
  // =========================================================
  const isMobileChar = isMobileOrLowMemDevice();
  const ipodScreenScale = isMobileChar ? 0.5 : 1;
  const ipodScreenCanvas = document.createElement('canvas');
  ipodScreenCanvas.width = Math.round(512 * ipodScreenScale);
  ipodScreenCanvas.height = Math.round(400 * ipodScreenScale);
  const ipodScreenCtx = ipodScreenCanvas.getContext('2d');
  const handheldIpodScreenTex = new THREE.CanvasTexture(ipodScreenCanvas);
  handheldIpodScreenTex.colorSpace = THREE.SRGBColorSpace;
  handheldIpodScreenTex.anisotropy = isMobileChar ? 2 : 4;

  let lastIpodScreenKey = '';
  const redrawHeldIpodScreen = (info: HeldIpodTrackDisplay) => {
    if (!ipodScreenCtx) return;
    const title = (info.title || 'WCLUB RADIO').trim().slice(0, 22);
    const artist = (info.artist || 'mrbiggs717o').trim().slice(0, 24);
    const pct = Math.max(0, Math.min(100, Math.round((info.percent ?? 42) / 2) * 2));
    const key = `${title}|${artist}|${info.isPlaying ? 1 : 0}|${pct}`;
    if (key === lastIpodScreenKey) return;
    lastIpodScreenKey = key;

    const ctx = ipodScreenCtx;
    ctx.setTransform(ipodScreenScale, 0, 0, ipodScreenScale, 0, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, 400);
    bg.addColorStop(0, '#f0f6fd');
    bg.addColorStop(1, '#d3e3f4');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 400);

    // Classic glossy dark status header
    const bar = ctx.createLinearGradient(0, 0, 0, 66);
    bar.addColorStop(0, '#243247');
    bar.addColorStop(0.5, '#131d2e');
    bar.addColorStop(1, '#0b1220');
    ctx.fillStyle = bar;
    ctx.fillRect(0, 0, 512, 66);

    ctx.fillStyle = info.isPlaying ? '#34d399' : '#fbbf24';
    ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(info.isPlaying ? '▶ Now Playing' : '❚❚ Paused', 24, 43);

    // Detailed battery icon top-right
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.strokeRect(430, 22, 52, 24);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(482, 28, 6, 12);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(436, 28, 38, 12);

    // Album cover tile (WCLUB emerald + gold emblem)
    const art = ctx.createLinearGradient(28, 92, 198, 262);
    art.addColorStop(0, '#092e31');
    art.addColorStop(1, '#14646b');
    ctx.fillStyle = art;
    ctx.fillRect(28, 92, 170, 170);
    ctx.strokeStyle = '#d8b15a';
    ctx.lineWidth = 6;
    ctx.strokeRect(32, 96, 162, 162);

    ctx.fillStyle = '#f4d482';
    ctx.font = '900 62px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('W', 113, 194);
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('717 CLUB', 113, 236);

    // Live track title & artist
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 30px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(title, 218, 146);

    ctx.fillStyle = '#334155';
    ctx.font = '600 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(artist, 218, 186);

    // Mini animated-style EQ bars on LCD
    ctx.fillStyle = '#059669';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(info.isPlaying ? 'LIVE · WCLUB AUDIO' : 'TAP WHEEL TO PLAY', 218, 234);

    // Crisp classic blue/emerald progress scrubber
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(28, 304, 456, 22);
    const fillW = Math.max(12, Math.round((456 * pct) / 100));
    const prog = ctx.createLinearGradient(28, 304, 28 + fillW, 304);
    prog.addColorStop(0, '#10b981');
    prog.addColorStop(1, '#2563eb');
    ctx.fillStyle = prog;
    ctx.fillRect(28, 304, fillW, 22);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 304, 456, 22);

    ctx.fillStyle = '#475569';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText(`${pct}%`, 28, 362);
    ctx.textAlign = 'right';
    ctx.fillText('CLICK WHEEL', 484, 362);

    handheldIpodScreenTex.needsUpdate = true;
  };
  redrawHeldIpodScreen({ title: 'WCLUB RADIO', artist: 'mrbiggs717o', isPlaying: false, percent: 38 });

  // Printed Click Wheel CanvasTexture (shows crisp MENU / ⏮ / ⏭ / ⏯ markings in 1st-person POV!)
  const wheelScale = isMobileChar ? 1 : 3;
  const wheelCanvas = document.createElement('canvas');
  wheelCanvas.width = wheelCanvas.height = 256 * wheelScale;
  const handheldWheelTex = new THREE.CanvasTexture(wheelCanvas);
  handheldWheelTex.colorSpace = THREE.SRGBColorSpace;
  handheldWheelTex.anisotropy = isMobileChar ? 2 : 8;
  const paintClickWheel = (light: string, dark: string, marks: string) => {
    const ctx = wheelCanvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(wheelScale, 0, 0, wheelScale, 0, 0);
    const shade = ctx.createLinearGradient(30, 10, 226, 246);
    shade.addColorStop(0, light);
    shade.addColorStop(1, dark);
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 256, 256);
    // A soft edge, and a dip where the button is
    [
      [126, 'rgba(15,23,42,0.16)', 3],
      [50, 'rgba(15,23,42,0.22)', 2.5],
    ].forEach(([radius, color, wide]) => {
      ctx.strokeStyle = String(color);
      ctx.lineWidth = Number(wide);
      ctx.beginPath();
      ctx.arc(128, 128, Number(radius), 0, Math.PI * 2);
      ctx.stroke();
    });

    ctx.fillStyle = marks;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('MENU', 128, 40);
    // Drawn, since phones show these characters as coloured emoji
    const arrow = (x: number, y: number, way: 1 | -1, size = 8) => {
      ctx.beginPath();
      ctx.moveTo(x - way * size * 0.75, y - size);
      ctx.lineTo(x + way * size * 0.75, y);
      ctx.lineTo(x - way * size * 0.75, y + size);
      ctx.fill();
    };
    const bar = (x: number, y: number) => ctx.fillRect(x - 1.5, y - 8, 3, 16);
    arrow(40, 128, -1);
    arrow(51, 128, -1);
    bar(31, 128);
    arrow(205, 128, 1);
    arrow(216, 128, 1);
    bar(225, 128);
    arrow(119, 216, 1);
    bar(132, 216);
    bar(139, 216);
    handheldWheelTex.needsUpdate = true;
  };
  paintClickWheel('#FFFFFF', '#ECEFF4', '#64748B');

  const handheldIpodAlumMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.9,
  });
  const handheldIpodChromeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.08,
    metalness: 0.96,
  });
  const handheldIpodBezelMat = new THREE.MeshStandardMaterial({
    color: 0x161a21,
    roughness: 0.4,
    metalness: 0.2,
  });
  const handheldIpodScreenMat = new THREE.MeshStandardMaterial({
    envMapIntensity: 0.25,
    map: handheldIpodScreenTex,
    emissive: 0x93c5fd,
    emissiveMap: handheldIpodScreenTex,
    emissiveIntensity: 0.85,
    roughness: 0.08,
    metalness: 0.04,
  });
  const handheldWheelMat = new THREE.MeshStandardMaterial({
    map: handheldWheelTex,
    roughness: 0.44,
    metalness: 0.04,
  });
  const handheldCenterMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    emissive: 0x38bdf8,
    emissiveIntensity: 0,
    roughness: 0.2,
    metalness: 0.84,
  });

  // Seated snugly in Biggs's anatomical left palm (handR.palm, inward = -X!)
  const heldIpodPivot = new THREE.Group();
  heldIpodPivot.name = 'BiggsHeldIpod';
  const IPOD_IN_PALM = new THREE.Vector3(-0.028, -0.045, 0.006);
  const ipodSpot = new THREE.Vector3();
  const ipodReach = new THREE.Vector3();
  heldIpodPivot.position.copy(IPOD_IN_PALM);
  heldIpodPivot.rotation.set(0, -Math.PI / 2, 0);
  heldIpodPivot.visible = false;

  const heldIpodBody = new THREE.Mesh(
    softBox(0.115, 0.192, 0.02),
    handheldIpodAlumMat
  );
  heldIpodBody.castShadow = true;
  heldIpodPivot.add(heldIpodBody);

  // Polished chrome rear shell + top orange HOLD switch + 3.5mm jack detail
  const heldIpodBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.111, 0.188, 0.005),
    handheldIpodChromeMat
  );
  heldIpodBack.position.set(0, 0, -0.0095);
  const holdSwitch = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.004, 0.007),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 })
  );
  holdSwitch.position.set(-0.028, 0.097, 0);
  const jackRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.006, 0.004, 12),
    handheldIpodBezelMat
  );
  jackRing.position.set(0.026, 0.097, 0);
  heldIpodPivot.add(heldIpodBack, holdSwitch, jackRing);

  const heldIpodScreenBezel = new THREE.Mesh(
    new THREE.BoxGeometry(0.098, 0.078, 0.005),
    handheldIpodBezelMat
  );
  heldIpodScreenBezel.position.set(0, 0.042, 0.01);
  const heldIpodScreenFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.092, 0.072),
    handheldIpodScreenMat
  );
  heldIpodScreenFace.position.set(0, 0.042, 0.0135);
  heldIpodPivot.add(heldIpodScreenBezel, heldIpodScreenFace);

  const heldIpodWheel = new THREE.Mesh(
    new THREE.CircleGeometry(0.041, 72),
    handheldWheelMat
  );
  heldIpodWheel.position.set(0, -0.044, 0.0118);

  const heldIpodCenterBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 0.006, 40),
    handheldCenterMat
  );
  heldIpodCenterBtn.rotation.x = Math.PI / 2;
  heldIpodCenterBtn.position.set(0, -0.044, 0.0115);
  heldIpodPivot.add(heldIpodWheel, heldIpodCenterBtn);

  handR.palm.add(heldIpodPivot);

  // His iPhone Duo: tucked in his right pocket until he pulls it out in one hand (and tucks smoothly back!)
  const phone = buildSlidePhone();
  const phoneGrip: HandGrip = {
    left: new THREE.Vector3(0, -0.048, -0.012),
  };
  let phoneOut = false;
  let phoneStowing = false;
  let phoneSlide = 0;
  const setPhoneOut = (out: boolean) => {
    if (out) {
      phoneOut = true;
      phoneStowing = false;
      phoneSlide = 0;
      phone.setOpen(0);
      setHeldProp(phone.group, phoneGrip);
    } else if (phoneOut || phoneStowing) {
      phoneOut = false;
      phoneStowing = true;
      // Smoothly arcs back into his pocket over ~0.26s before hiding
    } else {
      phoneOut = false;
      phoneStowing = false;
      phoneSlide = 0;
      phone.setOpen(0);
      if (heldProp === phone.group) setHeldProp(null);
    }
  };

  let ipodViewer: THREE.Vector3 | null = null;
  let audioInteractionMode: 'radio' | 'ipod' | null = null;
  let audioGestureKind: BiggsAudioHandGesture = 'press';
  let audioGestureTimer = 0;

  const setAudioInteractionMode = (mode: 'radio' | 'ipod' | null) => {
    audioInteractionMode = mode;
    heldIpodPivot.visible = mode === 'ipod';
    if (mode === 'ipod') {
      audioGestureKind = 'scroll';
      audioGestureTimer = 0.7;
    } else if (mode === 'radio') {
      audioGestureKind = 'tune';
      audioGestureTimer = 0.75;
    }
  };

  const triggerAudioHandGesture = (kind: BiggsAudioHandGesture) => {
    audioGestureKind = kind;
    audioGestureTimer = kind === 'tune' ? 0.65 : 0.48;
  };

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

  const bagBody = new THREE.Mesh(softBox(0.19, 0.22, 0.09), bagBodyMat);
  bagBody.position.y = -0.17;
  bagBody.castShadow = true;

  const bagCuff = new THREE.Mesh(softBox(0.196, 0.036, 0.096), bagCuffMat);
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
  /** Whatever he holds in place of the picture */
  let heldClothes: HeldClothes | null = null;

  const hangerWoodMat = new THREE.MeshStandardMaterial({
    color: 0xd39a5a,
    roughness: 0.48,
    metalness: 0.08,
  });
  const hangerHook = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(
        [[0, 0.045], [0, 0.068], [0.012, 0.08], [0.021, 0.096], [0.012, 0.115], [-0.008, 0.117], [-0.019, 0.103]].map(
          ([x, y]) => new THREE.Vector3(x, y, 0)
        )
      ),
      24,
      0.0036,
      8
    ),
    goldMat
  );
  const hangerShoulderL = new THREE.Mesh(softBox(0.18, 0.022, 0.018), hangerWoodMat);
  hangerShoulderL.position.set(-0.085, 0.035, 0);
  hangerShoulderL.rotation.z = 0.22;
  const hangerShoulderR = new THREE.Mesh(softBox(0.18, 0.022, 0.018), hangerWoodMat);
  hangerShoulderR.position.set(0.085, 0.035, 0);
  hangerShoulderR.rotation.z = -0.22;
  const hangerCrossBar = new THREE.Mesh(softBox(0.32, 0.014, 0.014), goldMat);
  hangerCrossBar.position.set(0, 0.01, 0);

  // Subtle fabric backing card + twin live-textured garment faces (visible from BOTH 3rd-POV and 1st-POV!)
  const heldBackingMat = new THREE.MeshStandardMaterial({
    color: 0xf4f1ea,
    roughness: 0.85,
  });
  const heldBacking = new THREE.Mesh(softBox(0.42, 0.48, 0.012), heldBackingMat);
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

  const hanger = [hangerHook, hangerShoulderL, hangerShoulderR];
  const heldPicture = [hangerCrossBar, heldBacking, heldFaceOut, heldFaceIn];
  heldSpinGroup.add(...hanger, ...heldPicture);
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

  let heldProp: THREE.Object3D | null = null;
  let heldGrip: HandGrip | null = null;
  let penGaze = 0;
  const setHeldGarment = (spec: HeldGarmentRenderSpec | null) => {
    if (heldClothes && heldClothes !== spec?.clothes) heldSpinGroup.remove(heldClothes.object);
    heldClothes = spec?.clothes ?? null;
    if (heldClothes) heldSpinGroup.add(heldClothes.object);
    if (!spec) {
      if (!heldProp) heldGrip = null;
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
    // Never the picture first: an empty hanger until the piece itself is ready
    const picture = spec.clothes === null;
    heldPicture.forEach((part) => {
      part.visible = picture;
    });
    hanger.forEach((part) => {
      part.visible = !heldClothes || heldClothes.onHanger;
    });
    if (!heldProp) heldGrip = heldClothes?.grip ?? null;
    heldGarmentPivot.visible = true;
  };

  // One-handed things. They ride with his chest and his right arm goes to them
  const { props: handProps, cap: bottleCap, remoteButtons } = buildHandProps();
  let remotePressT = 0;
  let remotePressIdx = -1;
  const bursts = buildDrinkBursts();
  root.add(bursts.bolts);
  torso.add(bursts.drops);
  const drinking = newDrinkPose();
  const CAP_ON = bottleCap.position.clone();
  const mouth = new THREE.Vector3();
  const otherAt = new THREE.Vector3();
  const capAt = new THREE.Vector3();
  const propTurn = new THREE.Quaternion();
  /** How long ago the energy from his drink hit him, or -1 */
  let charged = -1;
  let whenCharged: (() => void) | null = null;
  /** How far his other hand is into helping: at the cap, or flexing */
  let otherHand = 0;
  let handItem: HandItem | null = null;
  let handShown: HandItem | null = null;
  let handIn = 0;
  let handClock = 0;
  let flick = 0;
  let markerAimTargetX = 0;
  let markerAimTargetY = 0;
  let markerAimX = 0;
  let markerAimY = 0;
  let markerSketching = false;
  const handAt = new THREE.Vector3();
  Object.values(handProps).forEach((prop) => {
    prop.visible = false;
    torso.add(prop);
  });
  const CAP_LIFT = new THREE.Vector3(0.14, 0.36, 0.3);
  const POCKET = new THREE.Vector3(0.235, -0.08, 0.1);
  const FLEX = new THREE.Vector3(0.36, 0.5, 0.13);
  /** From the cap to the heel of the hand that's on it */
  const PINCH = new THREE.Vector3(0.048, 0.018, -0.022);
  const setHandItem = (item: HandItem | null) => {
    if (item === handItem) return;
    handItem = item;
    handClock = 0; // a drink always starts with a fresh bottle
  };
  /** Another one, unless he's still in the middle of opening the last */
  const freshBottle = () => {
    if (handClock > CHARGED + 1.5) handClock = 0;
  };
  /** Puts the item where it belongs this moment, and his arm on it */
  const poseHandItem = (dt: number, elapsed: number) => {
    const busy = activeReach || heldProp || heldClothes || phoneOut || phoneStowing;
    const clipFits = ['showroom', 'window', 'walk', 'jog', 'climb', 'lounge', 'barSit', 'recline', 'feetUp', 'dance', 'holdUp', 'fitCheck'].includes(currentClip);
    const wanted = !busy && clipFits ? handItem : null;
    if (wanted !== handShown && handIn <= 0.02) {
      if (handShown) handProps[handShown].visible = false;
      handShown = wanted;
      if (handShown) handProps[handShown].visible = true;
    }
    handIn = THREE.MathUtils.clamp(handIn + dt * (wanted && wanted === handShown ? 3.2 : -5), 0, 1);
    otherHand = 0;
    if (charged >= 0) charged = charged > 2 ? -1 : charged + dt;
    bursts.charge(charged);
    if (handShown !== 'drink') bursts.pop(-1, mouth);
    if (!handShown) return;
    const prop = handProps[handShown];
    const before = handClock;
    if (handIn > 0.95 || handShown !== 'drink') handClock += dt;
    if (handShown === 'drink') {
      const d = drinkPose(handClock, drinking, firstPersonMode);
      if (before < CHARGED && handClock >= CHARGED) {
        charged = 0;
        whenCharged?.();
      }
      // His head goes back with it, and the lip of the bottle stays at his mouth
      head.rotation.x += (0.2 * d.look - 0.3 * d.sip) * handIn;
      mouth.set(0, 0.062, 0.128).applyQuaternion(head.quaternion).add(head.position);
      prop.position.set(mouth.x - 0.012, mouth.y - Math.cos(d.tip) * GRIP_TO_LIP, mouth.z + Math.sin(d.tip) * GRIP_TO_LIP);
      prop.position.lerpVectors(d.at, prop.position, d.sip);
      prop.rotation.set(THREE.MathUtils.lerp(d.turn.x, -d.tip, d.sip * d.sip), d.turn.y, d.turn.z);
      // The cap: on the bottle, then in his other hand on its way to his pocket
      propTurn.setFromEuler(prop.rotation);
      capAt.set(0, GRIP_TO_CAP + d.twist * 0.006, 0).applyQuaternion(propTurn).add(prop.position);
      bursts.pop(handClock - CAP_OFF, capAt);
      const off = handClock >= CAP_OFF;
      if (off) capAt.lerp(CAP_LIFT, THREE.MathUtils.smoothstep(handClock, CAP_OFF, CAP_OFF + 0.2)).lerp(POCKET, d.pocket);
      bottleCap.visible = d.pocket < 0.97;
      bottleCap.rotation.y = d.twist * 5.2;
      bottleCap.position.copy(CAP_ON).setY(CAP_ON.y + d.twist * 0.006);
      if (off) {
        // Its own origin is the bottle's base, so it's moved by how far the cap is from where it was screwed on
        const home = mouth.set(0, GRIP_TO_CAP, 0);
        bottleCap.position.copy(capAt).sub(prop.position).applyQuaternion(propTurn.invert()).sub(home).add(CAP_ON);
      }
      otherHand = d.other * handIn;
      if (otherHand > 0.001) {
        if (d.flex) otherAt.copy(FLEX);
        else otherAt.copy(capAt).add(PINCH);
        solveTwoBoneArm(armR, forearmR, otherAt.sub(armR.position), otherHand, 1);
      }
    } else if (handShown === 'remote') {
      // Idle pointing, plus a real thumb press when a button is tapped
      remotePressT = Math.max(0, remotePressT - dt * 3.2);
      const press = Math.max(Math.max(0, Math.sin(elapsed * 0.9)) ** 24, Math.sin(remotePressT * Math.PI));
      prop.position.set(-0.15, 0.22, 0.33 + press * 0.025);
      prop.rotation.set(1.05 + press * 0.16, 0, 0.05);
      remoteButtons.forEach((mat, i) => {
        mat.emissiveIntensity = i === remotePressIdx && remotePressT > 0 ? 1.6 : i < 3 ? 0.5 : 0.12;
      });
    } else if (handShown === 'card') {
      const back = Math.max(0, -flick);
      const out = Math.max(0, flick);
      prop.position.set(-0.13 + back * 0.05 + out * 0.03, 0.34 + back * 0.06 + out * 0.16, 0.36 - back * 0.16 + out * 0.2);
      prop.rotation.set(-0.12 - back * 0.5 + out * 0.5, 0.1, 0.06);
    } else if (handShown === 'marker') {
      // Biggs holds the red marker forward at sketch height and tracks the user's stroke
      markerAimX = THREE.MathUtils.damp(markerAimX, markerSketching ? markerAimTargetX : 0, 14, dt);
      markerAimY = THREE.MathUtils.damp(markerAimY, markerSketching ? markerAimTargetY : 0, 14, dt);
      const idleBob = markerSketching ? Math.sin(elapsed * 14) * 0.008 : Math.sin(elapsed * 2.4) * 0.01;
      const reachOut = markerSketching ? 0.075 : 0;
      prop.position.set(
        -0.13 - markerAimX * 0.14,
        0.36 + markerAimY * 0.14 + idleBob,
        0.34 + reachOut
      );
      // Tilt marker forward so the glowing red felt tip aims straight out at the glass/wall
      prop.rotation.set(
        1.14 - markerAimY * 0.28 + (markerSketching ? 0.12 : 0),
        -markerAimX * 0.32,
        -0.14 - markerAimX * 0.16
      );
      head.rotation.x += (-0.08 - markerAimY * 0.16) * handIn;
      head.rotation.y += (-markerAimX * 0.22) * handIn;
    } else {
      prop.position.set(-0.05, 0.4 + Math.sin(elapsed * 3.1) * 0.006, 0.235);
      prop.rotation.set(-0.72, 0, -0.12);
    }
    prop.scale.setScalar(0.4 + 0.6 * handIn);
    handAt.copy(prop.position).sub(armL.position);
    handAt.y -= handShown === 'mic' ? 0.03 : handShown === 'marker' ? 0.018 : 0.012;
    handAt.x -= handShown === 'drink' ? 0.03 : handShown === 'card' ? 0.085 : 0.004;
    solveTwoBoneArm(armL, forearmL, handAt, handIn, -1);
  };

  const setHeldProp = (prop: THREE.Object3D | null, grip: HandGrip | null = null) => {
    if (heldProp) heldGarmentPivot.remove(heldProp);
    heldProp = prop;
    heldGrip = grip;
    if (prop) heldGarmentPivot.add(prop);
    heldSpinGroup.visible = !prop;
    heldGarmentPivot.visible = Boolean(prop);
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
  const hatBrim = new THREE.Mesh(softBox(0.24, 0.018, 0.16), tryOnSideMat);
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
    dress();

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

  let plumbobOn = true;
  const setFirstPersonMode = (enabled: boolean) => {
    firstPersonMode = enabled;
    head.visible = !enabled;
    if (body) body.head.visible = !enabled;
    plumbobPivot.visible = plumbobOn && !enabled;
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

  // =========================================================
  // SCULPTED BODY (his real face, locs, hands and tank-and-shorts outfit)
  // =========================================================
  let body: BiggsBody | null = null;
  let wearing: BiggsOutfitId = initialOutfit;
  let dresser: MerchDresser | null = null;
  let bodyDisposed = false;

  /** His other outfits, and clothes he's trying on, keep their own shapes, with his real head, chain and hands */
  const dress = () => {
    const tryingClothes = activeTryOnSlot === 'tops' || activeTryOnSlot === 'bottoms';
    const sculpted = Boolean(body) && (wearing === 'teal-tank' || Boolean(dresser?.isWearing())) && !tryingClothes;
    (['teal-tank', 'cream-denim', 'biggs-717'] as BiggsOutfitId[]).forEach((id) => {
      const visible = id === wearing && !sculpted;
      outfitMeshes[id].forEach((m) => {
        m.visible = visible;
      });
    });
    if (body) body.outfit.visible = sculpted;
  };

  const fingerJoints = (S: 'L' | 'R', hand: ArticulatedHandRig) => ({
    [`Palm${S}`]: hand.palm,
    [`ThumbBase${S}`]: hand.thumbBase,
    [`ThumbTip${S}`]: hand.thumbTip,
    [`IndexBase${S}`]: hand.indexBase,
    [`IndexMid${S}`]: hand.indexMid,
    [`MiddleBase${S}`]: hand.middleBase,
    [`MiddleMid${S}`]: hand.middleMid,
    [`RingBase${S}`]: hand.ringBase,
    [`RingMid${S}`]: hand.ringMid,
    [`PinkyBase${S}`]: hand.pinkyBase,
    [`PinkyMid${S}`]: hand.pinkyMid,
  });
  void loadBiggsBody(root, {
    Pelvis: pelvis,
    Torso: torso,
    Head: head,
    Locs: locsPivot,
    ArmL: armL,
    ForearmL: forearmL,
    LegL: legL,
    ShinL: shinL,
    FootL: shinL,
    ArmR: armR,
    ForearmR: forearmR,
    LegR: legR,
    ShinR: shinR,
    FootR: shinR,
    ...fingerJoints('L', handL),
    ...fingerJoints('R', handR),
  }).then((loaded) => {
    if (!loaded) return;
    if (bodyDisposed) {
      loaded.dispose();
      return;
    }
    body = loaded;
    [...simpleHead, neck, chainGroup, ...simpleHands].forEach((o) => {
      o.visible = false;
    });
    // His own fingers are a touch thicker and wider apart
    const ring = handL.pinkyBase.getObjectByName('PinkyRing');
    ring?.position.set(0, 0, -0.011);
    ring?.scale.setScalar(1.3);
    body.head.visible = !firstPersonMode;
    dress();
    // The fit picked in the dress-up game comes along
    dresser = createMerchDresser(root, body);
    void wearFit(getSavedFit());
  });

  let changes = 0;
  let whenDressed: ((itemIds: string[]) => void) | null = null;
  const wearFit = async (itemIds: string[]) => {
    const mine = ++changes;
    const items = await findWearable(itemIds);
    if (!dresser || bodyDisposed) return;
    const worn = await dresser.wear(items);
    dress();
    if (mine === changes && !bodyDisposed) whenDressed?.(worn);
  };
  const stopFitChanges = onFitChange((itemIds) => void wearFit(itemIds));

  const setOutfit = (outfit: BiggsOutfitId) => {
    clearLiveTryOn();
    wearing = outfit;
    // Picking one of his own outfits takes the merch off
    if (dresser?.isWearing()) saveFit([]);
    dress();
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

  // Sitting on the floor, one knee up higher than the other and his arms over them
  const clipSitFloor = new THREE.AnimationClip('sitFloor', 4.0, [
    numTrack('Pelvis.position[y]', [0, 2, 4], [0.15, 0.158, 0.15]),
    numTrack('Pelvis.rotation[x]', [0, 4], [-0.1, -0.1]),
    numTrack('Torso.rotation[x]', [0, 2, 4], [0.24, 0.29, 0.24]),
    numTrack('Torso.rotation[y]', [0, 2, 4], [0.03, -0.04, 0.03]),
    numTrack('Head.rotation[x]', [0, 1.4, 2.8, 4], [-0.1, -0.02, -0.14, -0.1]),
    numTrack('Head.rotation[y]', [0, 1.4, 2.8, 4], [-0.16, 0.2, 0.04, -0.16]),
    numTrack('ArmL.rotation[x]', [0, 2, 4], [-0.98, -0.94, -0.98]),
    numTrack('ArmL.rotation[z]', [0, 4], [0.16, 0.16]),
    numTrack('ForearmL.rotation[x]', [0, 2, 4], [-0.42, -0.46, -0.42]),
    numTrack('ForearmL.rotation[z]', [0, 4], [0, 0]),
    numTrack('ArmR.rotation[x]', [0, 2, 4], [-0.86, -0.82, -0.86]),
    numTrack('ArmR.rotation[z]', [0, 4], [-0.18, -0.18]),
    numTrack('ForearmR.rotation[x]', [0, 2, 4], [-0.36, -0.4, -0.36]),
    numTrack('ForearmR.rotation[z]', [0, 4], [0, 0]),
    numTrack('LegL.rotation[x]', [0, 4], [-2.36, -2.36]),
    numTrack('LegL.rotation[z]', [0, 4], [-0.2, -0.2]),
    numTrack('ShinL.rotation[x]', [0, 4], [2.12, 2.12]),
    numTrack('LegR.rotation[x]', [0, 2, 4], [-2.1, -2.08, -2.1]),
    numTrack('LegR.rotation[z]', [0, 4], [0.24, 0.24]),
    numTrack('ShinR.rotation[x]', [0, 2, 4], [1.5, 1.48, 1.5]),
  ]);

  // Up at a bar: his feet back on the stool's ring and his arms on the counter
  const clipBarSit = new THREE.AnimationClip('barSit', 4.4, [
    numTrack('Pelvis.position[y]', [0, 2.2, 4.4], [0.573, 0.58, 0.573]),
    numTrack('Pelvis.rotation[x]', [0, 4.4], [0.04, 0.04]),
    numTrack('Torso.rotation[x]', [0, 2.2, 4.4], [0.13, 0.17, 0.13]),
    numTrack('Torso.rotation[y]', [0, 1.5, 3, 4.4], [0.04, -0.07, 0.06, 0.04]),
    numTrack('Head.rotation[x]', [0, 1.5, 3, 4.4], [-0.04, 0.04, -0.08, -0.04]),
    numTrack('Head.rotation[y]', [0, 1.5, 3, 4.4], [-0.24, 0.26, 0.05, -0.24]),
    numTrack('ArmL.rotation[x]', [0, 2.2, 4.4], [-0.86, -0.83, -0.86]),
    numTrack('ArmL.rotation[z]', [0, 4.4], [0.2, 0.2]),
    numTrack('ForearmL.rotation[x]', [0, 2.2, 4.4], [-0.98, -1.02, -0.98]),
    numTrack('ForearmL.rotation[z]', [0, 4.4], [-0.34, -0.34]),
    numTrack('ArmR.rotation[x]', [0, 2.2, 4.4], [-0.82, -0.86, -0.82]),
    numTrack('ArmR.rotation[z]', [0, 4.4], [-0.22, -0.22]),
    numTrack('ForearmR.rotation[x]', [0, 2.2, 4.4], [-1.0, -0.96, -1.0]),
    numTrack('ForearmR.rotation[z]', [0, 4.4], [0.3, 0.3]),
    numTrack('LegL.rotation[x]', [0, 4.4], [-1.16, -1.16]),
    numTrack('LegL.rotation[z]', [0, 4.4], [-0.16, -0.16]),
    numTrack('ShinL.rotation[x]', [0, 4.4], [1.57, 1.57]),
    numTrack('LegR.rotation[x]', [0, 4.4], [-1.16, -1.16]),
    numTrack('LegR.rotation[z]', [0, 4.4], [0.16, 0.16]),
    numTrack('ShinR.rotation[x]', [0, 4.4], [1.57, 1.57]),
  ]);

  // Legs out in front of him with one knee up, leaning back this far from upright
  type ArmPose = { swing: number; inward: number; bend: number; turn?: number };
  const legsOut = (name: BiggsClipName, back: number, left: ArmPose, right: ArmPose) => {
    const hips = -back * 0.41;
    return new THREE.AnimationClip(name, 5.2, [
      numTrack('Pelvis.position[y]', [0, 2.6, 5.2], [0.125, 0.13, 0.125]),
      numTrack('Pelvis.rotation[x]', [0, 5.2], [hips, hips]),
      numTrack('Torso.rotation[x]', [0, 2.6, 5.2], [-back * 0.59, -back * 0.59 + 0.03, -back * 0.59]),
      numTrack('Torso.rotation[y]', [0, 5.2], [0, 0]),
      numTrack('Head.rotation[x]', [0, 2.6, 5.2], [back * 0.5, back * 0.5 - 0.06, back * 0.5]),
      numTrack('Head.rotation[y]', [0, 1.8, 3.6, 5.2], [-0.12, 0.16, 0.02, -0.12]),
      numTrack('ArmL.rotation[x]', [0, 2.6, 5.2], [left.swing, left.swing + 0.03, left.swing]),
      numTrack('ArmL.rotation[z]', [0, 5.2], [left.inward, left.inward]),
      numTrack('ForearmL.rotation[x]', [0, 5.2], [left.bend, left.bend]),
      numTrack('ForearmL.rotation[z]', [0, 5.2], [left.turn ?? 0, left.turn ?? 0]),
      numTrack('ArmR.rotation[x]', [0, 2.6, 5.2], [right.swing, right.swing + 0.03, right.swing]),
      numTrack('ArmR.rotation[z]', [0, 5.2], [-right.inward, -right.inward]),
      numTrack('ForearmR.rotation[x]', [0, 5.2], [right.bend, right.bend]),
      numTrack('ForearmR.rotation[z]', [0, 5.2], [0, 0]),
      numTrack('LegL.rotation[x]', [0, 5.2], [-1.55 - hips, -1.55 - hips]),
      numTrack('LegL.rotation[z]', [0, 5.2], [-0.08, -0.08]),
      numTrack('ShinL.rotation[x]', [0, 5.2], [0.04, 0.04]),
      numTrack('LegR.rotation[x]', [0, 2.6, 5.2], [-2 - hips, -1.97 - hips, -2 - hips]),
      numTrack('LegR.rotation[z]', [0, 5.2], [0.1, 0.1]),
      numTrack('ShinR.rotation[x]', [0, 2.6, 5.2], [1.1, 1.06, 1.1]),
    ]);
  };
  // Stretched out on a lounger, and back against the cushions of the daybed
  // One hand on his stomach, the other along the edge of it
  const clipRecline = legsOut('recline', 0.85, { swing: -0.02, inward: -0.2, bend: -1.62, turn: 0.85 }, { swing: 0.3, inward: -0.3, bend: -0.3 });
  const clipFeetUp = legsOut('feetUp', 0.42, { swing: -0.12, inward: 0.4, bend: -0.6 }, { swing: -0.16, inward: 0.4, bend: -0.68 });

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

  // 6B. JOG CYCLE (Faster and springier than the walk: bigger swing, bent elbows pumping,
  // a forward lean and a real bounce between strides)
  const clipJog = new THREE.AnimationClip('jog', 0.62, [
    numTrack('Pelvis.position[y]', [0, 0.155, 0.31, 0.465, 0.62], [0.79, 0.885, 0.79, 0.885, 0.79]),
    numTrack('Pelvis.rotation[x]', [0, 0.62], [0.1, 0.1]),
    numTrack('Torso.rotation[x]', [0, 0.62], [0.17, 0.17]),
    numTrack('Torso.rotation[y]', [0, 0.155, 0.31, 0.465, 0.62], [0.14, 0, -0.14, 0, 0.14]),
    numTrack('Head.rotation[y]', [0, 0.31, 0.62], [-0.04, 0.04, -0.04]),
    numTrack('Head.rotation[x]', [0, 0.62], [-0.06, -0.06]),
    // Elbows bent near ninety degrees, fists pumping cheek-to-pocket
    numTrack('ArmL.rotation[x]', [0, 0.155, 0.31, 0.465, 0.62], [0.72, 0.05, -0.78, 0.05, 0.72]),
    numTrack('ArmL.rotation[z]', [0, 0.62], [0.14, 0.14]),
    numTrack('ForearmL.rotation[x]', [0, 0.155, 0.31, 0.465, 0.62], [-1.35, -1.05, -1.5, -1.05, -1.35]),
    numTrack('ForearmL.rotation[z]', [0, 0.62], [-0.12, -0.12]),
    numTrack('ArmR.rotation[x]', [0, 0.155, 0.31, 0.465, 0.62], [-0.78, 0.05, 0.72, 0.05, -0.78]),
    numTrack('ArmR.rotation[z]', [0, 0.62], [-0.14, -0.14]),
    numTrack('ForearmR.rotation[x]', [0, 0.155, 0.31, 0.465, 0.62], [-1.5, -1.05, -1.35, -1.05, -1.5]),
    numTrack('ForearmR.rotation[z]', [0, 0.62], [0.12, 0.12]),
    // Long strides with a proper knee drive and heel kick
    numTrack('LegL.rotation[x]', [0, 0.155, 0.31, 0.465, 0.62], [-0.92, -0.1, 0.72, 0.25, -0.92]),
    numTrack('LegL.rotation[z]', [0, 0.62], [-0.02, -0.02]),
    numTrack('ShinL.rotation[x]', [0, 0.155, 0.31, 0.465, 0.62], [0.55, 0.3, 1.15, 1.35, 0.55]),
    numTrack('LegR.rotation[x]', [0, 0.155, 0.31, 0.465, 0.62], [0.72, 0.25, -0.92, -0.1, 0.72]),
    numTrack('LegR.rotation[z]', [0, 0.62], [0.02, 0.02]),
    numTrack('ShinR.rotation[x]', [0, 0.155, 0.31, 0.465, 0.62], [1.15, 1.35, 0.55, 0.3, 1.15]),
  ]);

  // 6C. FUN SLIDE (Seated, leaning back, legs out front, both hands up — held for the ride,
  // with a little whoop bounce so he doesn't look frozen)
  const clipSlide = new THREE.AnimationClip('slide', 1.1, [
    numTrack('Pelvis.position[y]', [0, 0.28, 0.55, 0.83, 1.1], [0.17, 0.2, 0.16, 0.2, 0.17]),
    numTrack('Pelvis.rotation[x]', [0, 1.1], [-0.32, -0.32]),
    numTrack('Torso.rotation[x]', [0, 0.55, 1.1], [-0.3, -0.24, -0.3]),
    numTrack('Torso.rotation[y]', [0, 0.55, 1.1], [-0.08, 0.08, -0.08]),
    numTrack('Head.rotation[x]', [0, 0.55, 1.1], [0.34, 0.28, 0.34]),
    numTrack('Head.rotation[y]', [0, 0.55, 1.1], [-0.14, 0.14, -0.14]),
    numTrack('ArmL.rotation[x]', [0, 0.28, 0.55, 0.83, 1.1], [-2.75, -2.6, -2.85, -2.6, -2.75]),
    numTrack('ArmL.rotation[z]', [0, 1.1], [0.42, 0.42]),
    numTrack('ForearmL.rotation[x]', [0, 0.55, 1.1], [-0.25, -0.45, -0.25]),
    numTrack('ForearmL.rotation[z]', [0, 1.1], [0, 0]),
    numTrack('ArmR.rotation[x]', [0, 0.28, 0.55, 0.83, 1.1], [-2.6, -2.85, -2.6, -2.85, -2.6]),
    numTrack('ArmR.rotation[z]', [0, 1.1], [-0.42, -0.42]),
    numTrack('ForearmR.rotation[x]', [0, 0.55, 1.1], [-0.45, -0.25, -0.45]),
    numTrack('ForearmR.rotation[z]', [0, 1.1], [0, 0]),
    numTrack('LegL.rotation[x]', [0, 0.55, 1.1], [-1.42, -1.36, -1.42]),
    numTrack('LegL.rotation[z]', [0, 1.1], [-0.09, -0.09]),
    numTrack('ShinL.rotation[x]', [0, 0.55, 1.1], [0.14, 0.24, 0.14]),
    numTrack('LegR.rotation[x]', [0, 0.55, 1.1], [-1.36, -1.44, -1.36]),
    numTrack('LegR.rotation[z]', [0, 1.1], [0.09, 0.09]),
    numTrack('ShinR.rotation[x]', [0, 0.55, 1.1], [0.24, 0.12, 0.24]),
  ]);

  // 6D. CEREAL DIVE (Streamlined, arms overhead together, toes pointed — the launch off the lip)
  const clipDivePose = new THREE.AnimationClip('divePose', 1.2, [
    numTrack('Pelvis.position[y]', [0, 1.2], [0.84, 0.84]),
    numTrack('Pelvis.rotation[x]', [0, 1.2], [0.06, 0.06]),
    numTrack('Torso.rotation[x]', [0, 1.2], [0.1, 0.1]),
    numTrack('Torso.rotation[y]', [0, 1.2], [0, 0]),
    numTrack('Head.rotation[x]', [0, 1.2], [0.3, 0.3]),
    numTrack('Head.rotation[y]', [0, 1.2], [0, 0]),
    numTrack('ArmL.rotation[x]', [0, 1.2], [-3.05, -3.05]),
    numTrack('ArmL.rotation[z]', [0, 1.2], [-0.06, -0.06]),
    numTrack('ForearmL.rotation[x]', [0, 1.2], [-0.06, -0.06]),
    numTrack('ForearmL.rotation[z]', [0, 1.2], [0, 0]),
    numTrack('ArmR.rotation[x]', [0, 1.2], [-3.05, -3.05]),
    numTrack('ArmR.rotation[z]', [0, 1.2], [0.06, 0.06]),
    numTrack('ForearmR.rotation[x]', [0, 1.2], [-0.06, -0.06]),
    numTrack('ForearmR.rotation[z]', [0, 1.2], [0, 0]),
    numTrack('LegL.rotation[x]', [0, 1.2], [0.05, 0.05]),
    numTrack('LegL.rotation[z]', [0, 1.2], [-0.03, -0.03]),
    numTrack('ShinL.rotation[x]', [0, 1.2], [0.04, 0.04]),
    numTrack('LegR.rotation[x]', [0, 1.2], [0.05, 0.05]),
    numTrack('LegR.rotation[z]', [0, 1.2], [0.03, 0.03]),
    numTrack('ShinR.rotation[x]', [0, 1.2], [0.04, 0.04]),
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

  // 4D. USE IPOD POSE (Left hand cradles glowing Classic iPod; right hand hovers over Click Wheel!)
  const clipUseIpod = new THREE.AnimationClip('useIpod', 2.8, [
    numTrack('Pelvis.position[y]', [0, 0.7, 1.4, 2.1, 2.8], [0.82, 0.838, 0.82, 0.838, 0.82]),
    numTrack('Pelvis.rotation[x]', [0, 2.8], [0, 0]),
    numTrack('Torso.rotation[x]', [0, 1.4, 2.8], [0.05, 0.08, 0.05]),
    numTrack('Torso.rotation[y]', [0, 1.4, 2.8], [-0.04, 0.04, -0.04]),
    // Head tilted down looking at the iPod screen, nodding subtly to the track
    numTrack('Head.rotation[x]', [0, 0.7, 1.4, 2.1, 2.8], [0.24, 0.31, 0.22, 0.3, 0.24]),
    numTrack('Head.rotation[y]', [0, 1.4, 2.8], [-0.04, 0.05, -0.04]),
    // ArmR (+X, anatomical left arm): raised naturally holding iPod in left palm
    numTrack('ArmR.rotation[x]', [0, 1.4, 2.8], [-0.74, -0.79, -0.74]),
    numTrack('ArmR.rotation[z]', [0, 1.4, 2.8], [0.16, 0.18, 0.16]),
    numTrack('ForearmR.rotation[x]', [0, 1.4, 2.8], [-1.04, -1.09, -1.04]),
    numTrack('ForearmR.rotation[z]', [0, 1.4, 2.8], [0.46, 0.49, 0.46]),
    // ArmL (-X, anatomical right arm): brought across chest to scroll & tap the Click Wheel
    numTrack('ArmL.rotation[x]', [0, 0.7, 1.4, 2.1, 2.8], [-0.78, -0.82, -0.76, -0.81, -0.78]),
    numTrack('ArmL.rotation[z]', [0, 1.4, 2.8], [-0.18, -0.21, -0.18]),
    numTrack('ForearmL.rotation[x]', [0, 0.7, 1.4, 2.1, 2.8], [-1.06, -1.11, -1.04, -1.1, -1.06]),
    numTrack('ForearmL.rotation[z]', [0, 1.4, 2.8], [-0.52, -0.56, -0.52]),
    // Relaxed music-listening stance
    numTrack('LegL.rotation[x]', [0, 2.8], [0.04, 0.04]),
    numTrack('LegL.rotation[z]', [0, 2.8], [-0.06, -0.06]),
    numTrack('ShinL.rotation[x]', [0, 2.8], [0, 0]),
    numTrack('LegR.rotation[x]', [0, 2.8], [-0.04, -0.04]),
    numTrack('LegR.rotation[z]', [0, 2.8], [0.06, 0.06]),
    numTrack('ShinR.rotation[x]', [0, 2.8], [0, 0]),
  ]);

  // 4E. USE RADIO POSE (Leans toward 1F Boombox; left hand rests/taps cabinet, right hand tunes gold FM knob!)
  const clipUseRadio = new THREE.AnimationClip('useRadio', 3.0, [
    numTrack('Pelvis.position[y]', [0, 0.75, 1.5, 2.25, 3.0], [0.81, 0.826, 0.81, 0.826, 0.81]),
    numTrack('Pelvis.rotation[x]', [0, 3.0], [0, 0]),
    numTrack('Torso.rotation[x]', [0, 1.5, 3.0], [0.16, 0.2, 0.16]),
    numTrack('Torso.rotation[y]', [0, 1.5, 3.0], [-0.05, 0.03, -0.05]),
    numTrack('Head.rotation[x]', [0, 0.75, 1.5, 2.25, 3.0], [0.18, 0.25, 0.16, 0.24, 0.18]),
    numTrack('Head.rotation[y]', [0, 1.5, 3.0], [-0.06, 0.06, -0.06]),
    // ArmR (+X, anatomical left arm): reaches forward onto left top edge of Boombox Radio
    numTrack('ArmR.rotation[x]', [0, 1.5, 3.0], [-0.94, -0.99, -0.94]),
    numTrack('ArmR.rotation[z]', [0, 1.5, 3.0], [-0.06, -0.09, -0.06]),
    numTrack('ForearmR.rotation[x]', [0, 1.5, 3.0], [-0.42, -0.48, -0.42]),
    numTrack('ForearmR.rotation[z]', [0, 3.0], [0.08, 0.08]),
    // ArmL (-X, anatomical right arm): reaches right onto the gold rotary FM tuning knob & buttons
    numTrack('ArmL.rotation[x]', [0, 0.75, 1.5, 2.25, 3.0], [-1.02, -1.08, -0.98, -1.06, -1.02]),
    numTrack('ArmL.rotation[z]', [0, 1.5, 3.0], [-0.08, -0.14, -0.08]),
    numTrack('ForearmL.rotation[x]', [0, 0.75, 1.5, 2.25, 3.0], [-0.44, -0.36, -0.5, -0.38, -0.44]),
    numTrack('ForearmL.rotation[z]', [0, 1.5, 3.0], [-0.06, -0.1, -0.06]),
    // Grounded leaning stance
    numTrack('LegL.rotation[x]', [0, 3.0], [0.05, 0.05]),
    numTrack('LegL.rotation[z]', [0, 3.0], [-0.06, -0.06]),
    numTrack('ShinL.rotation[x]', [0, 3.0], [0.04, 0.04]),
    numTrack('LegR.rotation[x]', [0, 3.0], [-0.05, -0.05]),
    numTrack('LegR.rotation[z]', [0, 3.0], [0.06, 0.06]),
    numTrack('ShinR.rotation[x]', [0, 3.0], [0.04, 0.04]),
  ]);

  // 4F. BEAT-SYNCED DANCE GROOVE (118 BPM 4-beat hip-hop bounce, shoulder pops, head nod & footwork!)
  const clipDance = new THREE.AnimationClip('dance', 2.04, [
    // Crisp 4-beat knee-dip bounce + alternating left-right hip sway
    numTrack(
      'Pelvis.position[y]',
      [0, 0.255, 0.51, 0.765, 1.02, 1.275, 1.53, 1.785, 2.04],
      [0.82, 0.755, 0.835, 0.76, 0.82, 0.755, 0.835, 0.76, 0.82]
    ),
    numTrack('Pelvis.position[x]', [0, 0.51, 1.02, 1.53, 2.04], [-0.042, 0.042, -0.042, 0.042, -0.042]),
    numTrack('Pelvis.rotation[x]', [0, 2.04], [0, 0]),
    // Rhythmic chest pop + shoulder groove sway
    numTrack('Torso.rotation[x]', [0, 0.255, 0.51, 1.02, 1.275, 1.53, 2.04], [0.02, 0.14, 0.0, 0.02, 0.14, 0.0, 0.02]),
    numTrack('Torso.rotation[y]', [0, 0.51, 1.02, 1.53, 2.04], [-0.22, 0.22, -0.2, 0.24, -0.22]),
    numTrack('Torso.rotation[z]', [0, 0.51, 1.02, 1.53, 2.04], [0.09, -0.09, 0.09, -0.09, 0.09]),
    // Confident on-beat head nod
    numTrack(
      'Head.rotation[x]',
      [0, 0.255, 0.51, 0.765, 1.02, 1.275, 1.53, 1.785, 2.04],
      [0.02, 0.22, -0.02, 0.2, 0.02, 0.23, -0.02, 0.19, 0.02]
    ),
    numTrack('Head.rotation[y]', [0, 0.51, 1.02, 1.53, 2.04], [0.16, -0.16, 0.14, -0.18, 0.16]),
    // Expressive hip-hop alternating arm bounce & club groove
    numTrack('ArmL.rotation[x]', [0, 0.255, 0.51, 1.02, 1.275, 1.53, 2.04], [-0.62, -0.96, -0.42, -0.78, -0.46, -0.98, -0.62]),
    numTrack('ArmL.rotation[z]', [0, 0.51, 1.02, 1.53, 2.04], [0.24, 0.44, 0.18, 0.42, 0.24]),
    numTrack('ForearmL.rotation[x]', [0, 0.255, 0.51, 1.02, 1.275, 1.53, 2.04], [-0.88, -1.24, -0.72, -1.16, -0.76, -1.22, -0.88]),
    numTrack('ForearmL.rotation[z]', [0, 0.51, 1.02, 1.53, 2.04], [0.22, -0.12, 0.26, -0.1, 0.22]),
    numTrack('ArmR.rotation[x]', [0, 0.255, 0.51, 1.02, 1.275, 1.53, 2.04], [-0.78, -0.46, -0.98, -0.62, -0.96, -0.42, -0.78]),
    numTrack('ArmR.rotation[z]', [0, 0.51, 1.02, 1.53, 2.04], [-0.42, -0.22, -0.46, -0.24, -0.42]),
    numTrack('ForearmR.rotation[x]', [0, 0.255, 0.51, 1.02, 1.275, 1.53, 2.04], [-1.14, -0.74, -1.24, -0.88, -1.22, -0.72, -1.14]),
    numTrack('ForearmR.rotation[z]', [0, 0.51, 1.02, 1.53, 2.04], [0.1, -0.26, 0.12, -0.22, 0.1]),
    // Grounded knee-bounce footwork synchronized to pelvis dips
    numTrack(
      'LegL.rotation[x]',
      [0, 0.255, 0.51, 0.765, 1.02, 1.275, 1.53, 1.785, 2.04],
      [-0.08, -0.34, -0.04, -0.28, -0.08, -0.36, -0.04, -0.28, -0.08]
    ),
    numTrack('LegL.rotation[z]', [0, 0.51, 1.02, 1.53, 2.04], [-0.08, -0.04, -0.09, -0.04, -0.08]),
    numTrack(
      'ShinL.rotation[x]',
      [0, 0.255, 0.51, 0.765, 1.02, 1.275, 1.53, 1.785, 2.04],
      [0.14, 0.58, 0.08, 0.48, 0.14, 0.62, 0.08, 0.48, 0.14]
    ),
    numTrack(
      'LegR.rotation[x]',
      [0, 0.255, 0.51, 0.765, 1.02, 1.275, 1.53, 1.785, 2.04],
      [-0.08, -0.28, -0.04, -0.36, -0.08, -0.28, -0.04, -0.34, -0.08]
    ),
    numTrack('LegR.rotation[z]', [0, 0.51, 1.02, 1.53, 2.04], [0.04, 0.09, 0.04, 0.08, 0.04]),
    numTrack(
      'ShinR.rotation[x]',
      [0, 0.255, 0.51, 0.765, 1.02, 1.275, 1.53, 1.785, 2.04],
      [0.14, 0.48, 0.08, 0.62, 0.14, 0.48, 0.08, 0.58, 0.14]
    ),
  ]);

  const actions: Record<BiggsClipName, THREE.AnimationAction> = {
    window: mixer.clipAction(clipWindow),
    work: mixer.clipAction(clipWork),
    lounge: mixer.clipAction(clipLounge),
    showroom: mixer.clipAction(clipShowroom),
    holdUp: mixer.clipAction(clipHoldUp),
    fitCheck: mixer.clipAction(clipFitCheck),
    useIpod: mixer.clipAction(clipUseIpod),
    useRadio: mixer.clipAction(clipUseRadio),
    dance: mixer.clipAction(clipDance),
    walk: mixer.clipAction(clipWalk),
    jog: mixer.clipAction(clipJog),
    slide: mixer.clipAction(clipSlide),
    divePose: mixer.clipAction(clipDivePose),
    climb: mixer.clipAction(clipClimb),
    sleep: mixer.clipAction(clipSleep),
    sitFloor: mixer.clipAction(clipSitFloor),
    barSit: mixer.clipAction(clipBarSit),
    recline: mixer.clipAction(clipRecline),
    feetUp: mixer.clipAction(clipFeetUp),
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

  // Smooth procedural helper to set natural finger curl on an articulated human hand
  const dampHandPose = (
    hand: ArticulatedHandRig,
    side: -1 | 1,
    t: {
      wx: number;
      wy: number;
      wz: number;
      thumbX: number;
      thumbZ: number;
      thumbTipZ: number;
      indexCurl: number;
      middleCurl: number;
      ringCurl: number;
      pinkyCurl: number;
    },
    alpha: number
  ) => {
    const inward = -side; // +1 for handL (curls toward +X), -1 for handR (curls toward -X)
    hand.wrist.rotation.x = THREE.MathUtils.lerp(hand.wrist.rotation.x, t.wx, alpha);
    hand.wrist.rotation.y = THREE.MathUtils.lerp(hand.wrist.rotation.y, t.wy, alpha);
    hand.wrist.rotation.z = THREE.MathUtils.lerp(hand.wrist.rotation.z, t.wz, alpha);

    hand.thumbBase.rotation.x = THREE.MathUtils.lerp(hand.thumbBase.rotation.x, t.thumbX, alpha);
    hand.thumbBase.rotation.z = THREE.MathUtils.lerp(
      hand.thumbBase.rotation.z,
      inward * t.thumbZ,
      alpha
    );
    hand.thumbTip.rotation.z = THREE.MathUtils.lerp(
      hand.thumbTip.rotation.z,
      inward * t.thumbTipZ,
      alpha
    );

    hand.indexBase.rotation.z = THREE.MathUtils.lerp(
      hand.indexBase.rotation.z,
      inward * t.indexCurl,
      alpha
    );
    hand.indexMid.rotation.z = THREE.MathUtils.lerp(
      hand.indexMid.rotation.z,
      inward * (t.indexCurl * 0.95),
      alpha
    );
    hand.middleBase.rotation.z = THREE.MathUtils.lerp(
      hand.middleBase.rotation.z,
      inward * t.middleCurl,
      alpha
    );
    hand.middleMid.rotation.z = THREE.MathUtils.lerp(
      hand.middleMid.rotation.z,
      inward * (t.middleCurl * 0.98),
      alpha
    );
    hand.ringBase.rotation.z = THREE.MathUtils.lerp(
      hand.ringBase.rotation.z,
      inward * t.ringCurl,
      alpha
    );
    hand.ringMid.rotation.z = THREE.MathUtils.lerp(
      hand.ringMid.rotation.z,
      inward * (t.ringCurl * 1.02),
      alpha
    );
    hand.pinkyBase.rotation.z = THREE.MathUtils.lerp(
      hand.pinkyBase.rotation.z,
      inward * t.pinkyCurl,
      alpha
    );
    hand.pinkyMid.rotation.z = THREE.MathUtils.lerp(
      hand.pinkyMid.rotation.z,
      inward * (t.pinkyCurl * 1.05),
      alpha
    );
  };

  // Pre-allocated pose structs so updateSecondaryMotion allocates zero GC objects per frame
  const leftHandPose = {
    wx: 0,
    wy: 0,
    wz: 0,
    thumbX: 0,
    thumbZ: 0.25,
    thumbTipZ: 0.2,
    indexCurl: 0.3,
    middleCurl: 0.36,
    ringCurl: 0.42,
    pinkyCurl: 0.48,
  };
  const rightHandPose = {
    wx: 0,
    wy: 0,
    wz: 0,
    thumbX: 0,
    thumbZ: 0.25,
    thumbTipZ: 0.2,
    indexCurl: 0.3,
    middleCurl: 0.36,
    ringCurl: 0.42,
    pinkyCurl: 0.48,
  };

  // ---------- Reaching & Full-Body Pickup IK Engine ----------
  const UPPER_ARM = 0.24;
  const LOWER_ARM = 0.25;
  const DOWN = new THREE.Vector3();
  const reachTarget = new THREE.Vector3();
  const reachTargetSide = new THREE.Vector3();
  const reachDirNorm = new THREE.Vector3();
  const reachTurn = new THREE.Quaternion();
  const reachPoleTwist = new THREE.Quaternion();
  const reachBend = new THREE.Quaternion();
  const X_AXIS = new THREE.Vector3(1, 0, 0);
  const targetLocalRoot = new THREE.Vector3();
  const graspStartLocal = new THREE.Vector3();
  const desiredHoldPos = new THREE.Vector3();
  const reachJoints = [armL, forearmL, armR, forearmR, torso, head, pelvis].map((joint) => ({
    joint,
    beforeRot: new THREE.Euler(),
    afterRot: new THREE.Euler(),
    beforePosY: 0,
    afterPosY: 0,
  }));
  let reach = 0;
  let proceduralDirty = false;

  // Live motion quality hints fed from locomotion controller
  let motionSpeedRatio = 0;
  let motionTurnRate = 0;
  let smoothedTurnBank = 0;
  let smoothedHeadLead = 0;
  let dynamicHairLag = 0;
  let dynamicChainLag = 0;

  const setMotionHints = (speedRatio: number, turnRate = 0) => {
    motionSpeedRatio = THREE.MathUtils.clamp(speedRatio, 0, 2.1);
    motionTurnRate = THREE.MathUtils.clamp(turnRate, -6, 6);
  };

  interface ActiveReachState {
    targetWorld: THREE.Vector3;
    hands: 'right' | 'left' | 'both';
    spread: number;
    phase: 'extend' | 'grasp' | 'retract';
    timer: number;
    reachDuration: number;
    graspDuration: number;
    retractDuration: number;
    grasped: boolean;
    hasGraspAnchor: boolean;
    onGrasp?: () => void;
    onComplete?: () => void;
  }
  let activeReach: ActiveReachState | null = null;
  let heldPullBlend = 0; // 1 = at world grasp point, 0 = settled in chest hold pose

  const startReachPickup = (spec: BiggsReachPickupSpec) => {
    activeReach = {
      targetWorld: spec.targetWorld.clone(),
      hands: spec.hands,
      spread: spec.spread ?? 0.115,
      phase: 'extend',
      timer: 0,
      reachDuration: spec.reachDuration ?? 0.36,
      graspDuration: spec.graspDuration ?? 0.14,
      retractDuration: spec.retractDuration ?? 0.34,
      grasped: false,
      hasGraspAnchor: false,
      onGrasp: spec.onGrasp,
      onComplete: spec.onComplete,
    };
    heldPullBlend = 0;
  };

  const cancelReachPickup = () => {
    activeReach = null;
    heldPullBlend = 0;
  };

  const isReaching = () => activeReach !== null;

  const solveTwoBoneArm = (
    arm: THREE.Group,
    forearm: THREE.Group,
    localShoulderToTarget: THREE.Vector3,
    weight: number,
    side: -1 | 1 // -1 = ArmL (anatomical right), +1 = ArmR (anatomical left)
  ) => {
    if (weight <= 0.001) return;
    const dist = THREE.MathUtils.clamp(
      localShoulderToTarget.length(),
      0.11,
      UPPER_ARM + LOWER_ARM - 0.004
    );
    const inner = (UPPER_ARM ** 2 + LOWER_ARM ** 2 - dist ** 2) / (2 * UPPER_ARM * LOWER_ARM);
    const bend = Math.PI - Math.acos(THREE.MathUtils.clamp(inner, -1, 1));
    // Where the hand lands with elbow bent forward (-X) and shoulder at rest
    DOWN.set(0, -UPPER_ARM - LOWER_ARM * Math.cos(bend), LOWER_ARM * Math.sin(bend)).normalize();
    reachDirNorm.copy(localShoulderToTarget).normalize();
    reachTurn.setFromUnitVectors(DOWN, reachDirNorm);
    // Subtle natural outward elbow flare so reaches look athletic rather than robotic
    reachPoleTwist.setFromAxisAngle(reachDirNorm, side * 0.18 * Math.min(1, bend / 1.2));
    reachTurn.premultiply(reachPoleTwist);
    reachBend.setFromAxisAngle(X_AXIS, -bend);
    arm.quaternion.slerp(reachTurn, weight);
    forearm.quaternion.slerp(reachBend, weight);
  };

  const reachWith = (
    arm: THREE.Group,
    forearm: THREE.Group,
    point: THREE.Vector3,
    weight: number,
    side: -1 | 1
  ) => {
    reachTarget.copy(point);
    (heldProp ?? heldGarmentPivot).localToWorld(reachTarget);
    torso.worldToLocal(reachTarget).sub(arm.position);
    solveTwoBoneArm(arm, forearm, reachTarget, weight, side);
  };

  const reachArmToWorld = (
    arm: THREE.Group,
    forearm: THREE.Group,
    worldPos: THREE.Vector3,
    lateralOffset: number,
    weight: number,
    side: -1 | 1
  ) => {
    reachTargetSide.copy(worldPos);
    torso.worldToLocal(reachTargetSide);
    reachTargetSide.x += lateralOffset;
    reachTargetSide.sub(arm.position);
    solveTwoBoneArm(arm, forearm, reachTargetSide, weight, side);
  };

  /** Restore any joint channels overwritten by procedural IK/lean last frame so AnimationMixer stays clean. */
  const undoProceduralPose = () => {
    if (!proceduralDirty) return;
    proceduralDirty = false;
    reachJoints.forEach(({ joint, beforeRot, afterRot, beforePosY, afterPosY }) => {
      (['x', 'y', 'z'] as const).forEach((axis) => {
        if (joint.rotation[axis] === afterRot[axis]) joint.rotation[axis] = beforeRot[axis];
      });
      if (joint.position.y === afterPosY) joint.position.y = beforePosY;
    });
  };

  const relaxedArmRQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, 0, -0.1));
  const relaxedForearmRQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.24, 0, 0));
  const relaxedArmLQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, 0, 0.1));
  const relaxedForearmLQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.24, 0, 0));

  const snapshotProceduralBefore = () => {
    reachJoints.forEach((entry) => {
      entry.beforeRot.copy(entry.joint.rotation);
      entry.beforePosY = entry.joint.position.y;
    });
  };

  const snapshotProceduralAfter = () => {
    reachJoints.forEach((entry) => {
      entry.afterRot.copy(entry.joint.rotation);
      entry.afterPosY = entry.joint.position.y;
    });
    proceduralDirty = true;
  };

  const applyReachAndQualityPose = (dt: number, elapsed: number, isSleeping: boolean) => {
    const isMoving = currentClip === 'walk' || currentClip === 'jog' || currentClip === 'climb';
    const isPhoneActive = phoneOut || phoneStowing;
    const wantedPropReach =
      (heldProp || heldClothes) && heldGrip && (currentClip === 'holdUp' || (heldGrip.seated && currentClip === 'lounge') || phoneStowing || (isMoving && heldClothes)) ? 1 : 0;

    // Smooth ease-in AND ease-out (eliminates hard arm snap when releasing props!)
    if (wantedPropReach) {
      reach = Math.min(1, reach + dt * 4.2);
    } else {
      reach = Math.max(0, reach - dt * 4.6);
    }

    // Advance active reach-to-pickup choreography
    let pickupWeight = 0;
    if (activeReach) {
      const r = activeReach;
      r.timer += dt;
      if (r.phase === 'extend') {
        const u = Math.min(1, r.timer / Math.max(0.05, r.reachDuration));
        // Smooth cubic ease-out with slight anticipation curve
        pickupWeight = 1 - Math.pow(1 - u, 3);
        if (u >= 1) {
          r.phase = 'grasp';
          r.timer = 0;
          pickupWeight = 1;
        }
      } else if (r.phase === 'grasp') {
        const u = Math.min(1, r.timer / Math.max(0.04, r.graspDuration));
        pickupWeight = 1;
        if (!r.grasped && u >= 0.42) {
          r.grasped = true;
          r.onGrasp?.();
          // Capture world target in torso space so the newly picked garment/prop glides smoothly from the shelf/locker to chest!
          root.updateMatrixWorld(true);
          graspStartLocal.copy(r.targetWorld);
          torso.worldToLocal(graspStartLocal);
          graspStartLocal.z = THREE.MathUtils.clamp(graspStartLocal.z, 0.34, 0.78);
          graspStartLocal.y = THREE.MathUtils.clamp(graspStartLocal.y, 0.05, 0.62);
          graspStartLocal.x = THREE.MathUtils.clamp(graspStartLocal.x, -0.34, 0.34);
          r.hasGraspAnchor = true;
          heldPullBlend = 1;
        }
        if (u >= 1) {
          r.phase = 'retract';
          r.timer = 0;
        }
      } else {
        const u = Math.min(1, r.timer / Math.max(0.05, r.retractDuration));
        // Smooth ease-in-out pull-back to natural hold pose
        const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        pickupWeight = 1 - ease;
        heldPullBlend = 1 - ease;
        if (u >= 1) {
          const done = r.onComplete;
          activeReach = null;
          pickupWeight = 0;
          heldPullBlend = 0;
          done?.();
        }
      }
    } else if (heldPullBlend > 0) {
      heldPullBlend = Math.max(0, heldPullBlend - dt * 5);
    }

    // Damped locomotion turn-bank & head-turn-lead
    const targetBank = isMoving ? THREE.MathUtils.clamp(-motionTurnRate * 0.055, -0.12, 0.12) : 0;
    const targetHeadLead = isMoving ? THREE.MathUtils.clamp(motionTurnRate * 0.09, -0.24, 0.24) : 0;
    smoothedTurnBank = THREE.MathUtils.damp(smoothedTurnBank, targetBank, 9, dt);
    smoothedHeadLead = THREE.MathUtils.damp(smoothedHeadLead, targetHeadLead, 10, dt);

    // 1) Organic subtle breathing & locomotion turn banking / head lead
    if (!isSleeping) {
      const idleBreath = Math.sin(elapsed * 1.85) * 0.012;
      if (!isMoving && currentClip !== 'dance') {
        torso.rotation.x += idleBreath;
      }
      if (Math.abs(smoothedTurnBank) > 0.001) {
        torso.rotation.z += smoothedTurnBank;
        pelvis.rotation.z += smoothedTurnBank * 0.35;
      }
      if (Math.abs(smoothedHeadLead) > 0.001) {
        head.rotation.y += smoothedHeadLead;
      }
      // Looks down at what he's writing
      const penAt = currentClip === 'holdUp' ? heldGrip?.penAt : undefined;
      penGaze = THREE.MathUtils.damp(penGaze, penAt === undefined && !heldGrip?.reads ? 0 : 1, 5, dt);
      if (penGaze > 0.01) {
        head.rotation.x += 0.24 * penGaze;
        head.rotation.y += ((penAt ?? 0.5) - 0.5) * 0.36 * penGaze;
      }
    }

    // 2) Full-body lean, pelvis dip, head gaze & 2-bone arm IK while reaching for an item!
    if (activeReach && pickupWeight > 0.001) {
      const r = activeReach;
      root.updateMatrixWorld(true);
      targetLocalRoot.copy(r.targetWorld);
      root.worldToLocal(targetLocalRoot);

      // Torso leans naturally toward target height & forward distance
      const shoulderY = 1.29;
      const dy = targetLocalRoot.y - shoulderY;
      const forwardLean = THREE.MathUtils.clamp(
        0.16 + Math.max(0, targetLocalRoot.z - 0.38) * 0.42 + Math.max(0, -dy) * 0.55,
        0.04,
        0.38
      );
      const sideBias = r.hands === 'right' ? 0.16 : r.hands === 'left' ? -0.16 : 0;
      const yawToTarget = THREE.MathUtils.clamp(
        Math.atan2(targetLocalRoot.x, Math.max(0.25, targetLocalRoot.z)) * 0.55 + sideBias,
        -0.42,
        0.42
      );
      torso.rotation.x += forwardLean * pickupWeight;
      torso.rotation.y += yawToTarget * pickupWeight;

      // Subtle knee/pelvis dip when reaching low (e.g. table iPod dock), slight lift when reaching high (locker hanger)
      const pelvisShift = THREE.MathUtils.clamp(dy * 0.14, -0.065, 0.024);
      pelvis.position.y += pelvisShift * pickupWeight;

      // Head tracks directly onto the item Biggs is grabbing!
      const headLookYaw = THREE.MathUtils.clamp(
        Math.atan2(targetLocalRoot.x, Math.max(0.25, targetLocalRoot.z)) * 0.45,
        -0.38,
        0.38
      );
      const headLookPitch = THREE.MathUtils.clamp(-dy * 0.65 + 0.06, -0.24, 0.38);
      head.rotation.y += headLookYaw * pickupWeight;
      head.rotation.x += headLookPitch * pickupWeight;

      // Recompute matrices after torso/pelvis lean so the 2-bone arm IK lands accurately on the world target!
      root.updateMatrixWorld(true);

      const useRight = r.hands === 'right' || r.hands === 'both'; // ArmL (-X)
      const useLeft = r.hands === 'left' || r.hands === 'both'; // ArmR (+X)
      const spreadX = r.hands === 'both' ? r.spread : 0;

      if (useRight) {
        reachArmToWorld(armL, forearmL, r.targetWorld, -spreadX, pickupWeight, -1);
      }
      if (useLeft) {
        reachArmToWorld(armR, forearmR, r.targetWorld, spreadX, pickupWeight, 1);
      }
    } else if (reach > 0.001 && (heldProp || heldClothes) && heldGrip) {
      // Held-prop 2-bone IK (phone in right hand, booking clipboard, etc.)
      root.updateMatrixWorld(true);
      const propWeight = isPhoneActive ? reach * Math.max(0.35, 1 - Math.pow(1 - phoneSlide, 2) * 0.4) : reach;
      if (heldGrip.left) {
        reachWith(armL, forearmL, heldGrip.left, propWeight, -1);
      } else {
        armL.quaternion.slerp(relaxedArmLQuat, reach);
        forearmL.quaternion.slerp(relaxedForearmLQuat, reach);
      }
      if (heldGrip.right) {
        reachWith(armR, forearmR, heldGrip.right, propWeight, 1);
      } else {
        armR.quaternion.slerp(relaxedArmRQuat, reach);
        forearmR.quaternion.slerp(relaxedForearmRQuat, reach);
      }
    }
    poseHandItem(dt, elapsed);

    snapshotProceduralAfter();
  };

  // ---------- The dress-up game's poses, over whatever clip he's in ----------
  const poseJoints: Record<string, THREE.Object3D> = {
    Pelvis: pelvis,
    Torso: torso,
    Head: head,
    ArmL: armL,
    ForearmL: forearmL,
    WristL: handL.wrist,
    LegL: legL,
    ShinL: shinL,
    ArmR: armR,
    ForearmR: forearmR,
    WristR: handR.wrist,
    LegR: legR,
    ShinR: shinR,
    ...fingerJoints('L', handL),
    ...fingerJoints('R', handR),
  };
  const poseLayer = Object.values(poseJoints).map((joint) => ({
    joint,
    clip: new THREE.Quaternion(),
    before: new THREE.Euler(),
    after: new THREE.Euler(),
  }));
  const pelvisBefore = new THREE.Vector3();
  const pelvisAfter = new THREE.Vector3();
  const posedTurn = new THREE.Quaternion();
  let poser: Poser | null = null;
  let posed = false;
  let poseIn = 0;
  let poseShown = false;

  const strikePose = (pose: ModelPoseId | null): number => {
    posed = pose !== null;
    if (!pose) return 0;
    if (!poser) {
      const { y } = pelvis.position;
      pelvis.position.y = 0.82; // measured from how high he stands
      poser = createPoser(poseJoints);
      pelvis.position.y = y;
    }
    poser.strike(pose, poseIn < 0.05);
    return poser.turn();
  };
  /** Puts every joint back how the clip had it, except where the clip has moved it since */
  const undoPose = () => {
    if (!poseShown) return;
    poseShown = false;
    poseLayer.forEach(({ joint, before, after }) => {
      (['x', 'y', 'z'] as const).forEach((axis) => {
        if (joint.rotation[axis] === after[axis]) joint.rotation[axis] = before[axis];
      });
    });
    (['x', 'y'] as const).forEach((axis) => {
      if (pelvis.position[axis] === pelvisAfter[axis]) pelvis.position[axis] = pelvisBefore[axis];
    });
  };
  const applyPose = (dt: number, elapsed: number) => {
    poseIn = THREE.MathUtils.clamp(poseIn + (posed ? dt : -dt) * 2.8, 0, 1);
    if (!poser || poseIn === 0) return;
    const share = THREE.MathUtils.smoothstep(poseIn, 0, 1);
    poseLayer.forEach((entry) => {
      entry.clip.copy(entry.joint.quaternion);
      entry.before.copy(entry.joint.rotation);
    });
    pelvisBefore.copy(pelvis.position);
    poser.step(dt, elapsed, 1);
    poseLayer.forEach(({ joint, clip, after }) => {
      if (share < 1) joint.quaternion.copy(clip.slerp(posedTurn.copy(joint.quaternion), share));
      after.copy(joint.rotation);
    });
    pelvis.position.lerpVectors(pelvisBefore, pelvis.position, share);
    pelvisAfter.copy(pelvis.position);
    poseShown = true;
  };

  const updateSecondaryMotion = (
    elapsed: number,
    isSleeping: boolean,
    dt = 0.016,
    isPlayingMusic = false
  ) => {
    // Restore procedural channels before layering this frame's secondary motion & IK,
    // then snapshot clean AnimationMixer baseline so unkeyframed channels never accumulate drift.
    undoPose();
    undoProceduralPose();
    snapshotProceduralBefore();

    const isMoving = currentClip === 'walk' || currentClip === 'jog' || currentClip === 'climb';
    const isDancing = currentClip === 'dance';
    const musicGroove = isPlayingMusic && !isSleeping && !isMoving && !activeReach;
    const beatPhase = elapsed * 6.18; // ~118 BPM beat clock
    body?.setMouth(mouthAt(elapsed, isSleeping ? 'asleep' : isPlayingMusic ? 'music' : 'calm'));
    const beatPulse = Math.pow(Math.abs(Math.sin(beatPhase)), 3);

    // Sync walk/climb animation cadence to actual smoothed ground speed (zero foot skating!)
    if (currentClip === 'walk') {
      const targetScale = 0.52 + 0.56 * THREE.MathUtils.clamp(motionSpeedRatio, 0, 1.25);
      actions.walk.setEffectiveTimeScale(
        THREE.MathUtils.damp(actions.walk.getEffectiveTimeScale(), targetScale, 12, dt)
      );
    } else if (currentClip === 'jog') {
      const targetScale = 0.72 + 0.34 * THREE.MathUtils.clamp(motionSpeedRatio - 1, 0, 1);
      actions.jog.setEffectiveTimeScale(
        THREE.MathUtils.damp(actions.jog.getEffectiveTimeScale(), targetScale, 12, dt)
      );
    } else if (currentClip === 'climb') {
      const targetScale = 0.6 + 0.45 * THREE.MathUtils.clamp(motionSpeedRatio, 0, 1.2);
      actions.climb.setEffectiveTimeScale(
        THREE.MathUtils.damp(actions.climb.getEffectiveTimeScale(), targetScale, 12, dt)
      );
    }

    // Damped locs & Cuban chain inertial follow-through (reacts to turns, speed, reaching & music!)
    const targetHairLag = THREE.MathUtils.clamp(
      -motionTurnRate * 0.065 + (activeReach ? 0.04 : 0),
      -0.18,
      0.18
    );
    const targetChainLag = THREE.MathUtils.clamp(
      motionSpeedRatio * 0.09 + (activeReach ? 0.07 : 0),
      -0.06,
      0.16
    );
    dynamicHairLag = THREE.MathUtils.damp(dynamicHairLag, targetHairLag, 7.5, dt);
    dynamicChainLag = THREE.MathUtils.damp(dynamicChainLag, targetChainLag, 8.5, dt);

    const swayAmp = isDancing
      ? 0.11
      : isMoving
      ? 0.035 + 0.06 * Math.min(1, motionSpeedRatio)
      : musicGroove
      ? 0.055
      : 0.022;
    locsPivot.rotation.z =
      Math.sin(elapsed * (isDancing || musicGroove ? 6.18 : isMoving ? 7.0 : 1.8)) * swayAmp +
      dynamicHairLag;
    locsPivot.rotation.x =
      Math.cos(elapsed * (isDancing || musicGroove ? 6.18 : isMoving ? 7.0 : 1.4)) * (swayAmp * 0.65) +
      (musicGroove ? beatPulse * 0.05 : 0) +
      dynamicChainLag * 0.45;
    chainGroup.rotation.x =
      Math.sin(elapsed * (isDancing || musicGroove ? 6.18 : isMoving ? 8.0 : 2.0)) *
        (isDancing ? 0.11 : isMoving ? 0.04 + 0.05 * Math.min(1, motionSpeedRatio) : musicGroove ? 0.055 : 0.015) +
      dynamicChainLag * 0.55;

    // Layer musical beat nod & torso vibe onto non-dance clips whenever music plays!
    if (musicGroove && !isDancing) {
      head.rotation.x += beatPulse * 0.095;
      torso.rotation.z += Math.sin(beatPhase * 0.5) * 0.032;
      if (!['lounge', 'work', 'sitFloor', 'barSit', 'recline', 'feetUp'].includes(currentClip)) {
        pelvis.position.y -= beatPulse * 0.016;
      }
    }
    if (!isDancing) {
      pelvis.position.x = THREE.MathUtils.lerp(pelvis.position.x, 0, Math.min(1, dt * 10));
    }

    // Decay reactive hand interaction pulse timer
    if (audioGestureTimer > 0) {
      audioGestureTimer = Math.max(0, audioGestureTimer - dt);
    }
    const gesturePulse =
      audioGestureTimer > 0
        ? Math.sin((1 - audioGestureTimer / (audioGestureKind === 'tune' ? 0.65 : 0.48)) * Math.PI)
        : 0;

    // ---------------------------------------------------------
    // EXPRESSIVE HUMAN HAND & FINGER CHOREOGRAPHY
    //   handR (+X) = Biggs's anatomical left hand (holds iPod / rests on Radio)
    //   handL (-X) = Biggs's anatomical right hand (scrolls Click Wheel / tunes Radio knob / holds Phone)
    // ---------------------------------------------------------
    const handAlpha = Math.min(1, dt * 14);
    const showHeldIpod = audioInteractionMode === 'ipod' && currentClip === 'useIpod';
    heldIpodPivot.visible = showHeldIpod;

    // Smooth pocket-draw & pocket-stow arc for Biggs's iPhone Duo
    if (phoneOut && phoneSlide < 1) {
      phoneSlide = Math.min(1, phoneSlide + dt * 2.35);
      phone.setOpen(1 - (1 - phoneSlide) ** 3);
    } else if (phoneStowing) {
      phoneSlide = Math.max(0, phoneSlide - dt * 3.8);
      phone.setOpen(phoneSlide * phoneSlide);
      if (phoneSlide <= 0.01) {
        phoneStowing = false;
        phoneSlide = 0;
        phone.setOpen(0);
        if (heldProp === phone.group) setHeldProp(null);
      }
    }
    if (phoneOut || phoneStowing) {
      const drawT = 1 - (1 - phoneSlide) ** 3;
      const targetX = firstPersonMode ? -0.11 : -0.16;
      const targetY = firstPersonMode ? -0.04 : -0.08;
      const targetZ = firstPersonMode ? -0.08 : -0.02;
      const pocketX = -0.22;
      const pocketY = -0.36;
      const pocketZ = -0.14;
      phone.group.position.set(
        THREE.MathUtils.lerp(pocketX, targetX, drawT),
        THREE.MathUtils.lerp(pocketY, targetY, drawT),
        THREE.MathUtils.lerp(pocketZ, targetZ, drawT)
      );
      phone.group.rotation.set(
        // The screen's turned up to his face, whoever's looking
        THREE.MathUtils.lerp(0.65, firstPersonMode ? 0.32 : 0.5, drawT),
        THREE.MathUtils.lerp(0.55, Math.PI - (firstPersonMode ? 0.14 : 0.3), drawT),
        THREE.MathUtils.lerp(-0.22, 0.04, drawT)
      );
      phone.group.scale.setScalar(firstPersonMode ? 0.96 : 1.16);
    }

    if (activeReach) {
      // Tactile 5-finger reach pre-shaping: fingers open wide while reaching out, then firmly close on grasp!
      const isGraspingOrPulling = activeReach.phase === 'grasp' || activeReach.phase === 'retract';
      const gripCurl = isGraspingOrPulling ? 0.84 : 0.12;
      const thumbCurl = isGraspingOrPulling ? 0.62 : 0.16;
      const rightActive = activeReach.hands === 'right' || activeReach.hands === 'both';
      const leftActive = activeReach.hands === 'left' || activeReach.hands === 'both';

      if (rightActive) {
        leftHandPose.wx = isGraspingOrPulling ? 0.12 : -0.16;
        leftHandPose.wy = 0.28;
        leftHandPose.wz = 0;
        leftHandPose.thumbX = isGraspingOrPulling ? -0.04 : -0.16;
        leftHandPose.thumbZ = thumbCurl;
        leftHandPose.thumbTipZ = thumbCurl * 0.72;
        leftHandPose.indexCurl = gripCurl * 0.92;
        leftHandPose.middleCurl = gripCurl;
        leftHandPose.ringCurl = gripCurl * 1.04;
        leftHandPose.pinkyCurl = gripCurl * 1.06;
      } else {
        leftHandPose.wx = 0.04;
        leftHandPose.wy = 0;
        leftHandPose.wz = 0;
        leftHandPose.thumbX = 0;
        leftHandPose.thumbZ = 0.25;
        leftHandPose.thumbTipZ = 0.2;
        leftHandPose.indexCurl = 0.28;
        leftHandPose.middleCurl = 0.35;
        leftHandPose.ringCurl = 0.42;
        leftHandPose.pinkyCurl = 0.48;
      }

      if (leftActive) {
        rightHandPose.wx = isGraspingOrPulling ? 0.12 : -0.16;
        rightHandPose.wy = -0.28;
        rightHandPose.wz = 0;
        rightHandPose.thumbX = isGraspingOrPulling ? -0.04 : -0.16;
        rightHandPose.thumbZ = thumbCurl;
        rightHandPose.thumbTipZ = thumbCurl * 0.72;
        rightHandPose.indexCurl = gripCurl * 0.92;
        rightHandPose.middleCurl = gripCurl;
        rightHandPose.ringCurl = gripCurl * 1.04;
        rightHandPose.pinkyCurl = gripCurl * 1.06;
      } else {
        rightHandPose.wx = 0.04;
        rightHandPose.wy = 0;
        rightHandPose.wz = 0;
        rightHandPose.thumbX = 0;
        rightHandPose.thumbZ = 0.25;
        rightHandPose.thumbTipZ = 0.2;
        rightHandPose.indexCurl = 0.28;
        rightHandPose.middleCurl = 0.35;
        rightHandPose.ringCurl = 0.42;
        rightHandPose.pinkyCurl = 0.48;
      }
    } else if (handShown && handIn > 0.3) {
      // Closed round it, thumb on top
      leftHandPose.wx = 0.1;
      leftHandPose.wy = 0.5;
      leftHandPose.wz = 0;
      leftHandPose.thumbX = -0.1;
      leftHandPose.thumbZ = 0.5;
      leftHandPose.thumbTipZ = 0.4;
      const wrap = handShown === 'drink' ? 0.28 : 0;
      leftHandPose.indexCurl = handShown === 'remote' ? 0.5 : 0.7 + wrap;
      leftHandPose.middleCurl = 0.8 + wrap;
      leftHandPose.ringCurl = 0.84 + wrap;
      leftHandPose.pinkyCurl = 0.88 + wrap;
      if (otherHand > 0.05) {
        // Finger and thumb round the cap, or a fist
        const fist = drinking.flex;
        rightHandPose.wx = fist ? 0.05 : 0.18;
        rightHandPose.wy = fist ? 0 : -0.5;
        rightHandPose.wz = 0;
        rightHandPose.thumbX = -0.05;
        rightHandPose.thumbZ = 0.62;
        rightHandPose.thumbTipZ = 0.42;
        rightHandPose.indexCurl = fist ? 1.5 : 1.02;
        rightHandPose.middleCurl = fist ? 1.55 : 1.08;
        rightHandPose.ringCurl = fist ? 1.6 : 1.14;
        rightHandPose.pinkyCurl = fist ? 1.6 : 1.2;
      } else {
        rightHandPose.wx = 0.04;
        rightHandPose.wy = rightHandPose.wz = rightHandPose.thumbX = 0;
        rightHandPose.thumbZ = 0.26;
        rightHandPose.thumbTipZ = 0.22;
        rightHandPose.indexCurl = 0.28;
        rightHandPose.middleCurl = 0.36;
        rightHandPose.ringCurl = 0.44;
        rightHandPose.pinkyCurl = 0.52;
      }
    } else if (currentClip === 'useIpod') {
      // Elevate arms gently in 1st-person POV so Biggs's hands & glowing iPod sit right in view!
      if (firstPersonMode) {
        armR.rotation.x -= 0.22;
        forearmR.rotation.x -= 0.1;
        armL.rotation.x -= 0.22;
        forearmL.rotation.x -= 0.1;
      }

      // Anatomical LEFT hand (handR): open palm facing up cradling the Classic iPod, fingers hugging edges!
      const ipodRecoil = gesturePulse * (audioGestureKind === 'press' ? 0.09 : 0.04);
      rightHandPose.wx = 0.22 + ipodRecoil;
      rightHandPose.wy = -1.16;
      rightHandPose.wz = -0.18;
      rightHandPose.thumbX = -0.12;
      rightHandPose.thumbZ = 0.44;
      rightHandPose.thumbTipZ = 0.34;
      rightHandPose.indexCurl = 0.68;
      rightHandPose.middleCurl = 0.74;
      rightHandPose.ringCurl = 0.78;
      rightHandPose.pinkyCurl = 0.82;

      // Anatomical RIGHT hand (handL): hovers cleanly over Click Wheel, thumb tracing circular scroll + tactile taps!
      const scrollFreq = audioGestureTimer > 0 && audioGestureKind === 'scroll' ? 11.5 : isPlayingMusic ? 4.2 : 2.6;
      const wheelCos = Math.cos(elapsed * scrollFreq);
      const wheelSin = Math.sin(elapsed * scrollFreq);
      const tapDip =
        audioGestureTimer > 0 && audioGestureKind === 'press'
          ? gesturePulse * 0.42
          : Math.pow(Math.max(0, Math.sin(elapsed * 2.1)), 10) * 0.24;

      leftHandPose.wx = -0.24 - tapDip * 0.35 + wheelSin * 0.05;
      leftHandPose.wy = 0.94 + wheelCos * 0.1;
      leftHandPose.wz = 0.12 + wheelSin * 0.06;
      leftHandPose.thumbX = -0.14 + wheelCos * 0.28;
      leftHandPose.thumbZ = 0.38 + wheelSin * 0.18 + tapDip;
      leftHandPose.thumbTipZ = 0.26 + tapDip * 0.85;
      leftHandPose.indexCurl = 0.46 + wheelSin * 0.06;
      leftHandPose.middleCurl = 0.74;
      leftHandPose.ringCurl = 0.84;
      leftHandPose.pinkyCurl = 0.9;

      // Tactile LCD brightness & center select button glow when thumb taps!
      handheldIpodScreenMat.emissiveIntensity =
        (isPlayingMusic ? 1.05 : 0.68) + gesturePulse * 0.45;
      handheldCenterMat.emissiveIntensity =
        audioGestureKind === 'press' ? gesturePulse * 1.4 : gesturePulse * 0.4;
      heldIpodPivot.position.copy(IPOD_IN_PALM);
      if (ipodViewer) {
        // Held out towards whoever is looking, with his fingers behind it instead of over the screen
        heldIpodPivot.updateWorldMatrix(true, false);
        heldIpodPivot.getWorldPosition(ipodSpot);
        ipodReach.copy(ipodViewer).sub(ipodSpot).normalize().multiplyScalar(0.085);
        ipodSpot.add(ipodReach);
        ipodSpot.y += 0.045;
        handR.palm.worldToLocal(ipodSpot);
        heldIpodPivot.position.copy(ipodSpot);
        heldIpodPivot.lookAt(ipodViewer);
      } else heldIpodPivot.rotation.z = Math.sin(elapsed * 2.2) * 0.03 - ipodRecoil * 0.6;
    } else if (currentClip === 'useRadio') {
      // Elevate slightly in 1st-person POV so reaching hands over Boombox Radio are clearly framed
      if (firstPersonMode) {
        armR.rotation.x -= 0.08;
        armL.rotation.x -= 0.08;
      }

      // Anatomical LEFT hand (handR): palm-down resting on top-left edge of Boombox, tapping rhythm with fingers!
      const tapSpeed = isPlayingMusic ? 6.18 : 1.6;
      const tapAmp = isPlayingMusic ? 0.32 : 0.06;
      rightHandPose.wx = 0.22;
      rightHandPose.wy = 1.38;
      rightHandPose.wz = 0.04;
      rightHandPose.thumbX = 0.1;
      rightHandPose.thumbZ = 0.16;
      rightHandPose.thumbTipZ = 0.12;
      rightHandPose.indexCurl = 0.26 + Math.max(0, Math.sin(elapsed * tapSpeed)) * tapAmp;
      rightHandPose.middleCurl = 0.24 + Math.max(0, Math.sin(elapsed * tapSpeed - 0.65)) * tapAmp;
      rightHandPose.ringCurl = 0.28 + Math.max(0, Math.sin(elapsed * tapSpeed - 1.3)) * tapAmp;
      rightHandPose.pinkyCurl = 0.34 + Math.max(0, Math.sin(elapsed * tapSpeed - 1.85)) * (tapAmp * 0.75);

      // Anatomical RIGHT hand (handL): thumb + index pinch-turning the gold rotary FM tuning knob,
      // switching to crisp index-finger press when clicking station/play buttons!
      const isPressingBtn = audioGestureTimer > 0 && audioGestureKind === 'press';
      const isTuningKnob = audioGestureTimer > 0 && audioGestureKind === 'tune';
      const twistWave = isTuningKnob
        ? Math.sin(elapsed * 16) * 0.44 * gesturePulse
        : Math.sin(elapsed * 2.4) * 0.22;

      if (isPressingBtn) {
        leftHandPose.wx = 0.18 + gesturePulse * 0.28;
        leftHandPose.wy = -1.25;
        leftHandPose.wz = -0.04;
        leftHandPose.thumbX = 0.05;
        leftHandPose.thumbZ = 0.46;
        leftHandPose.thumbTipZ = 0.35;
        // Extended index finger pressing down onto radio preset button!
        leftHandPose.indexCurl = 0.08 + gesturePulse * 0.38;
        leftHandPose.middleCurl = 0.88;
        leftHandPose.ringCurl = 0.94;
        leftHandPose.pinkyCurl = 0.98;
      } else {
        // Classic human thumb+index rotary knob pinch twist!
        leftHandPose.wx = 0.24;
        leftHandPose.wy = -0.96 + twistWave;
        leftHandPose.wz = twistWave * 0.45;
        leftHandPose.thumbX = 0.08;
        leftHandPose.thumbZ = 0.68;
        leftHandPose.thumbTipZ = 0.44;
        leftHandPose.indexCurl = 0.72;
        leftHandPose.middleCurl = 0.84;
        leftHandPose.ringCurl = 0.9;
        leftHandPose.pinkyCurl = 0.94;
      }
    } else if (currentClip === 'dance') {
      // Expressive rhythmic club-dance hand grooves & snare-beat finger snaps!
      const snapL = Math.pow(Math.max(0, Math.sin(beatPhase)), 6);
      const snapR = Math.pow(Math.max(0, Math.sin(beatPhase + Math.PI)), 6);
      leftHandPose.wx = -0.12 + Math.sin(beatPhase) * 0.24;
      leftHandPose.wy = 0.28 + Math.cos(beatPhase * 0.5) * 0.35;
      leftHandPose.wz = Math.sin(beatPhase) * 0.22;
      leftHandPose.thumbX = 0.14;
      leftHandPose.thumbZ = 0.32 + snapL * 0.45;
      leftHandPose.thumbTipZ = 0.25 + snapL * 0.35;
      leftHandPose.indexCurl = 0.18 + (1 - snapL) * 0.22;
      leftHandPose.middleCurl = 0.26 + snapL * 0.68;
      leftHandPose.ringCurl = 0.48 + snapL * 0.32;
      leftHandPose.pinkyCurl = 0.52 + snapL * 0.26;

      rightHandPose.wx = -0.12 + Math.sin(beatPhase + Math.PI) * 0.24;
      rightHandPose.wy = -0.28 - Math.cos(beatPhase * 0.5) * 0.35;
      rightHandPose.wz = -Math.sin(beatPhase) * 0.22;
      rightHandPose.thumbX = 0.14;
      rightHandPose.thumbZ = 0.32 + snapR * 0.45;
      rightHandPose.thumbTipZ = 0.25 + snapR * 0.35;
      rightHandPose.indexCurl = 0.18 + (1 - snapR) * 0.22;
      rightHandPose.middleCurl = 0.26 + snapR * 0.68;
      rightHandPose.ringCurl = 0.48 + snapR * 0.32;
      rightHandPose.pinkyCurl = 0.52 + snapR * 0.26;
    } else if (currentClip === 'holdUp') {
      if (phoneOut || phoneStowing) {
        // One-handed palm grip on his iPhone Duo (right hand holds & thumb scrolls; left hand hangs relaxed)
        const thumbScroll = Math.sin(elapsed * 2.8) * 0.08;
        const slidePush = phoneSlide * 0.24;
        leftHandPose.wx = 0.22;
        leftHandPose.wy = 0.56;
        leftHandPose.wz = -0.08;
        leftHandPose.thumbX = -0.18 + slidePush + thumbScroll;
        leftHandPose.thumbZ = 0.42 + thumbScroll * 0.5;
        leftHandPose.thumbTipZ = 0.32;
        leftHandPose.indexCurl = 0.78;
        leftHandPose.middleCurl = 0.84;
        leftHandPose.ringCurl = 0.88;
        leftHandPose.pinkyCurl = 0.92;

        // Free anatomical left hand (handR) rests naturally at his side
        const breath = Math.sin(elapsed * 1.9) * 0.04;
        rightHandPose.wx = 0.04;
        rightHandPose.wy = 0;
        rightHandPose.wz = 0;
        rightHandPose.thumbX = 0;
        rightHandPose.thumbZ = 0.24;
        rightHandPose.thumbTipZ = 0.2;
        rightHandPose.indexCurl = 0.26 + breath;
        rightHandPose.middleCurl = 0.34 + breath;
        rightHandPose.ringCurl = 0.42 + breath;
        rightHandPose.pinkyCurl = 0.5 + breath;
      } else {
        const holdsPen = heldGrip?.penAt !== undefined;
        // Gripping the wooden merch hanger shoulders / booking folder cleanly with two hands
        leftHandPose.wx = 0.1;
        leftHandPose.wy = 0.3;
        leftHandPose.wz = 0;
        leftHandPose.thumbX = 0;
        leftHandPose.thumbZ = 0.62;
        leftHandPose.thumbTipZ = 0.4;
        leftHandPose.indexCurl = 0.72;
        leftHandPose.middleCurl = 0.78;
        leftHandPose.ringCurl = 0.82;
        leftHandPose.pinkyCurl = 0.85;
        rightHandPose.wx = 0.1;
        rightHandPose.wy = -0.3;
        rightHandPose.wz = 0;
        rightHandPose.thumbX = 0;
        rightHandPose.thumbZ = 0.62;
        rightHandPose.thumbTipZ = 0.4;
        rightHandPose.indexCurl = 0.72;
        rightHandPose.middleCurl = 0.78;
        rightHandPose.ringCurl = 0.82;
        rightHandPose.pinkyCurl = 0.85;
        if (holdsPen) {
          // Pinched between thumb and first finger, the rest tucked under
          rightHandPose.thumbZ = 0.72;
          rightHandPose.thumbTipZ = 0.55;
          rightHandPose.indexCurl = 0.98;
          rightHandPose.middleCurl = 1.12;
          rightHandPose.ringCurl = 1.25;
          rightHandPose.pinkyCurl = 1.3;
        }
      }
    } else if (currentClip === 'work') {
      // Typing / producing beats on the 2F studio desk keyboard!
      leftHandPose.wx = 0.24;
      leftHandPose.wy = -1.2;
      leftHandPose.wz = 0;
      leftHandPose.thumbX = 0;
      leftHandPose.thumbZ = 0.25;
      leftHandPose.thumbTipZ = 0.2;
      leftHandPose.indexCurl = 0.35 + Math.max(0, Math.sin(elapsed * 9.2)) * 0.35;
      leftHandPose.middleCurl = 0.35 + Math.max(0, Math.sin(elapsed * 9.2 + 1.4)) * 0.35;
      leftHandPose.ringCurl = 0.4 + Math.max(0, Math.sin(elapsed * 9.2 + 2.6)) * 0.32;
      leftHandPose.pinkyCurl = 0.48;

      rightHandPose.wx = 0.24;
      rightHandPose.wy = 1.2;
      rightHandPose.wz = 0;
      rightHandPose.thumbX = 0;
      rightHandPose.thumbZ = 0.25;
      rightHandPose.thumbTipZ = 0.2;
      rightHandPose.indexCurl = 0.35 + Math.max(0, Math.sin(elapsed * 8.4 + 0.8)) * 0.35;
      rightHandPose.middleCurl = 0.35 + Math.max(0, Math.sin(elapsed * 8.4 + 2.1)) * 0.35;
      rightHandPose.ringCurl = 0.4 + Math.max(0, Math.sin(elapsed * 8.4 + 3.4)) * 0.32;
      rightHandPose.pinkyCurl = 0.48;
    } else {
      // Natural relaxed human hand posture (subtle organic finger curve, grips bag when carrying!)
      const breath = Math.sin(elapsed * 1.9) * 0.04;
      leftHandPose.wx = 0.04;
      leftHandPose.wy = 0;
      leftHandPose.wz = 0;
      leftHandPose.thumbX = 0;
      leftHandPose.thumbZ = 0.26;
      leftHandPose.thumbTipZ = 0.22;
      leftHandPose.indexCurl = 0.28 + breath;
      leftHandPose.middleCurl = 0.36 + breath;
      leftHandPose.ringCurl = 0.44 + breath;
      leftHandPose.pinkyCurl = 0.52 + breath;

      const bagGrip = carryingBag && shoppingBagPivot.visible ? 0.55 : 0;
      rightHandPose.wx = 0.04;
      rightHandPose.wy = 0;
      rightHandPose.wz = 0;
      rightHandPose.thumbX = 0;
      rightHandPose.thumbZ = 0.26 + bagGrip * 0.6;
      rightHandPose.thumbTipZ = 0.22 + bagGrip * 0.5;
      rightHandPose.indexCurl = 0.28 + breath + bagGrip;
      rightHandPose.middleCurl = 0.36 + breath + bagGrip;
      rightHandPose.ringCurl = 0.44 + breath + bagGrip;
      rightHandPose.pinkyCurl = 0.52 + breath + bagGrip;
    }

    dampHandPose(handL, -1, leftHandPose, handAlpha);
    dampHandPose(handR, 1, rightHandPose, handAlpha);

    // Apply reach-and-grab IK + locomotion banking BEFORE positioning held garment pull-in!
    applyReachAndQualityPose(dt, elapsed, isSleeping);
    applyPose(dt, elapsed);

    // Held garment smooth 180-degree front/back flip, pull-in from grasp point & subtle hand sway
    if (heldGarmentPivot.visible) {
      heldSpinGroup.rotation.y = THREE.MathUtils.lerp(
        heldSpinGroup.rotation.y,
        // Through his own eyes the front of a shirt faces him
        heldFlipTargetY + (firstPersonMode && heldClothes ? Math.PI : 0),
        Math.min(1, dt * 8.5)
      );
      desiredHoldPos.set(
        0,
        (firstPersonMode ? 0.5 : 0.45) + Math.sin(elapsed * 2.2) * 0.012,
        firstPersonMode ? 0.56 : 0.44
      );
      if (heldPullBlend > 0.001 && !phoneOut && !phoneStowing) {
        heldGarmentPivot.position.lerpVectors(desiredHoldPos, graspStartLocal, heldPullBlend);
        heldGarmentPivot.scale.setScalar(THREE.MathUtils.lerp(1, 0.88, heldPullBlend));
      } else {
        heldGarmentPivot.position.copy(desiredHoldPos);
        heldGarmentPivot.scale.setScalar(1);
      }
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
      const hideBagWhileHandsBusy =
        (heldGarmentPivot.visible && currentClip === 'holdUp') ||
        Boolean(activeReach) ||
        currentClip === 'useIpod' ||
        currentClip === 'useRadio';
      shoppingBagPivot.visible = !isSleeping && !hideBagWhileHandsBusy;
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
          ? 0.28 + Math.sin(elapsed * 7.0) * 0.16 * Math.min(1, motionSpeedRatio)
          : 0.32 + Math.sin(elapsed * 2.1) * 0.05;
        shoppingBagPivot.rotation.z =
          Math.sin(elapsed * (isMoving ? 6.5 : 1.9)) * (isMoving ? 0.1 : 0.04) + dynamicHairLag * 0.6;
      }
    }

    // Floating 3D faceted jade-emerald crystal (Plumbob) hovering cleanly above Biggs's head
    plumbobPivot.visible = plumbobOn && !firstPersonMode && !isSleeping;
    if (plumbobPivot.visible) {
      const bob = Math.sin(elapsed * 2.6) * 0.045;
      plumbobPivot.position.set(0, 2.02 + bob, 0);
      plumbobPivot.rotation.y = elapsed * 1.45;
      plumbobPivot.rotation.z = Math.sin(elapsed * 1.3) * 0.06;
      const lift = charged >= 0 ? Math.sin(Math.min(1, charged / 1.6) * Math.PI) : 0;
      plumbobOuterMat.emissiveIntensity = 0.62 + Math.sin(elapsed * 3.4) * 0.18 + lift * 1.6;
      plumbobPivot.scale.setScalar(1 + lift * 0.45);
      plumbobPivot.rotation.y += lift * 5;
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

  const dispose = () => {
    bodyDisposed = true;
    bursts.dispose();
    stopFitChanges();
    dresser?.dispose();
    body?.dispose();
    handheldIpodScreenTex.dispose();
    handheldWheelTex.dispose();
  };

  return {
    root,
    mixer,
    sleepZzzGroup,
    setOutfit,
    setCarryingBag,
    setHeldGarment,
    setPhoneOut,
    setHeldProp,
    setPhonePosts: phone.setPosts,
    setHandItem,
    setMarkerAim: (aim) => {
      if (!aim) {
        markerSketching = false;
        markerAimTargetX = 0;
        markerAimTargetY = 0;
        return;
      }
      markerSketching = aim.drawing;
      markerAimTargetX = THREE.MathUtils.clamp(aim.x, -1, 1);
      markerAimTargetY = THREE.MathUtils.clamp(aim.y, -1, 1);
    },
    pressRemoteButton: (index: number) => { remotePressIdx = index; remotePressT = 1; },
    freshBottle,
    onCharged: (then) => {
      whenCharged = then;
    },
    handCard: handProps.card,
    flickCard: (amount) => {
      flick = amount;
    },
    startReachPickup,
    cancelReachPickup,
    isReaching,
    setMotionHints,
    setPlumbobVisible: (visible) => {
      plumbobOn = visible;
      plumbobPivot.visible = visible && !firstPersonMode;
    },
    setHeldGarmentFlipped,
    setAudioInteractionMode,
    updateHeldIpodTrack: redrawHeldIpodScreen,
    ipodScreen: handheldIpodScreenTex,
    ipodFace: heldIpodScreenFace,
    setIpodColor: ({ shellBg, wheelBg, wheelIconColor, centerBg }) => {
      const wheel = gradientColors(wheelBg);
      paintClickWheel(wheel[0], wheel[wheel.length - 1], wheelIconColor);
      handheldIpodAlumMat.color.set(gradientColors(shellBg)[1] ?? gradientColors(shellBg)[0]);
      handheldCenterMat.color.set(gradientColors(centerBg)[0]);
    },
    showIpodTo: (viewer) => {
      ipodViewer = viewer;
    },
    triggerAudioHandGesture,
    applyLiveTryOn,
    clearLiveTryOn: () => {
      clearLiveTryOn();
      dress();
    },
    setFirstPersonMode,
    getEyeWorldAnchor,
    getOverheadWorldAnchor,
    setPlumbobEnergyRatio,
    playClip,
    getCurrentClip: () => currentClip,
    strikePose,
    onDressed: (then) => {
      whenDressed = then;
    },
    updateSecondaryMotion,
    dispose,
  };
}
