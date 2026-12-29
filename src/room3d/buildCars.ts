import * as THREE from 'three';
import { buildDually } from './buildDually';
import { DEEPER, TRUCK } from './houseSize';
import { standIn } from './detailedRooms';
import { softBox } from './softBox';

export interface DrivewayCarsHandle {
  group: THREE.Group;
  headlightMaterials: THREE.MeshStandardMaterial[];
  taillightMaterials: THREE.MeshStandardMaterial[];
  headlightSpots: THREE.PointLight[];
  carClickTargets: THREE.Object3D[];
  /** Dark window glass, shared by all of them */
  glass: THREE.Material;
}

function makeWheel(radius: number, width: number, rimColor: number): THREE.Group {
  const wheel = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.86, metalness: 0.08 });
  const rimMat = new THREE.MeshStandardMaterial({ color: rimColor, roughness: 0.24, metalness: 0.85 });

  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 22), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  wheel.add(tire);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.66, radius * 0.66, width + 0.014, 18), rimMat);
  rim.rotation.z = Math.PI / 2;
  wheel.add(rim);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.028, 12), rimMat);
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);

  return wheel;
}


/** A steering wheel in front of the driver, turned by the driving code */
function steeringWheel(x: number, y: number, z: number): THREE.Group {
  const wheel = new THREE.Group();
  wheel.position.set(x, y, z);
  wheel.rotation.x = -0.42;
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.17, 0.022, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0x1c1f24, roughness: 0.55 })
  );
  wheel.add(rim);
  const spoke = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.035, 0.03),
    new THREE.MeshStandardMaterial({ color: 0x2c3038, roughness: 0.4, metalness: 0.4 })
  );
  wheel.add(spoke);
  wheel.userData.steeringWheel = true;
  wheel.userData.noJoin = true;
  return wheel;
}

export function buildDrivewayCars(): DrivewayCarsHandle {
  const group = new THREE.Group();
  const headlightMaterials: THREE.MeshStandardMaterial[] = [];
  const taillightMaterials: THREE.MeshStandardMaterial[] = [];
  const headlightSpots: THREE.PointLight[] = [];
  const carClickTargets: THREE.Object3D[] = [];

  const tintedGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x151c26,
    roughness: 0.12,
    metalness: 0.18,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe6ecf2,
    roughness: 0.16,
    metalness: 0.92,
  });

  // =========================================================
  // CAR 1: TWO-TONE ROSE-COPPER & CHAMPAGNE LUXURY SEDAN (MAYBACH)
  // Parked front left on the cobblestone driveway, its side to the opening view. This simple one makes way for the
  // detailed car from scripts/house/build_cars.py, as does the supercar below.
  // =========================================================
  const maybach = new THREE.Group();
  maybach.position.set(-6.12, 0.02, 4.32);
  maybach.rotation.y = 0.52;
  maybach.userData.carName = 'Maybach Two-Tone';

  const champagneLowerMat = new THREE.MeshPhysicalMaterial({
    color: 0xdecbb5,
    roughness: 0.26,
    metalness: 0.55,
    clearcoat: 0.85,
    clearcoatRoughness: 0.16,
  });
  const copperUpperMat = new THREE.MeshPhysicalMaterial({
    color: 0x9b644a,
    roughness: 0.24,
    metalness: 0.62,
    clearcoat: 0.88,
    clearcoatRoughness: 0.14,
  });

  // Lower champagne body
  const mLower = new THREE.Mesh(softBox(1.36, 0.34, 3.16, 0.1, 3), champagneLowerMat);
  mLower.position.set(0, 0.38, 0);
  mLower.castShadow = true;
  mLower.receiveShadow = true;
  maybach.add(mLower);

  // Sculpted rose-copper hood & upper body beltline
  const mUpper = new THREE.Mesh(softBox(1.3, 0.19, 3.06, 0.07, 3), copperUpperMat);
  mUpper.position.set(0, 0.61, -0.02);
  mUpper.castShadow = true;
  maybach.add(mUpper);

  // Tapered luxury sedan greenhouse (sloped front windshield + sloped rear window)
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-0.98, 0);
  cabinShape.lineTo(0.86, 0);
  cabinShape.lineTo(0.36, 0.43);
  cabinShape.lineTo(-0.56, 0.43);
  cabinShape.closePath();
  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: 1.08,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  cabinGeo.center();
  const mCabin = new THREE.Mesh(cabinGeo, tintedGlassMat);
  mCabin.rotation.y = -Math.PI / 2;
  mCabin.position.set(0, 0.88, -0.18);
  mCabin.castShadow = true;
  maybach.add(mCabin);

  const mRoofCap = new THREE.Mesh(softBox(1.06, 0.045, 0.96, 0.02, 3), copperUpperMat);
  mRoofCap.position.set(0, 1.11, -0.25);
  maybach.add(mRoofCap);

  // Iconic vertical-slat chrome Maybach grille
  const mGrilleFrame = new THREE.Mesh(softBox(0.68, 0.28, 0.07), chromeMat);
  mGrilleFrame.position.set(0, 0.44, 1.58);
  maybach.add(mGrilleFrame);
  const darkGrillBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.22, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.5 })
  );
  darkGrillBack.position.set(0, 0.44, 1.585);
  maybach.add(darkGrillBack);
  for (let s = -2; s <= 2; s++) {
    const slat = new THREE.Mesh(softBox(0.025, 0.22, 0.09), chromeMat);
    slat.position.set(s * 0.11, 0.44, 1.59);
    maybach.add(slat);
  }
  const mBumper = new THREE.Mesh(softBox(1.24, 0.065, 0.08), chromeMat);
  mBumper.position.set(0, 0.24, 1.58);
  maybach.add(mBumper);

  // Headlights & Taillights
  const mHeadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff3d4,
    emissiveIntensity: 0.4,
    roughness: 0.15,
  });
  headlightMaterials.push(mHeadMat);
  const mTailMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });
  taillightMaterials.push(mTailMat);

  [-0.47, 0.47].forEach((hx) => {
    const hl = new THREE.Mesh(softBox(0.24, 0.11, 0.06), mHeadMat);
    hl.position.set(hx, 0.5, 1.57);
    maybach.add(hl);
    const tl = new THREE.Mesh(softBox(0.32, 0.09, 0.06), mTailMat);
    tl.position.set(hx, 0.52, -1.57);
    maybach.add(tl);
  });

  // 4 copper-champagne wheels
  [
    [-0.67, 0.26, 0.98],
    [0.67, 0.26, 0.98],
    [-0.67, 0.26, -0.98],
    [0.67, 0.26, -0.98],
  ].forEach(([wx, wy, wz]) => {
    const w = makeWheel(0.26, 0.2, 0xcba182);
    w.position.set(wx, wy, wz);
    w.userData.wheel = { front: wz > 0, radius: 0.26 };
    w.userData.noJoin = true;
    maybach.add(w);
  });

  standIn('outside', ...maybach.children);
  // Not a stand-in: the detailed car has no steering wheel of its own, so this one stays
  maybach.add(steeringWheel(-0.32, 0.72, 0.3));
  const mBeam = new THREE.PointLight(0xfff0cc, 0, 5.5, 1.7);
  mBeam.position.set(0, 0.5, 2.25);
  maybach.add(mBeam);
  headlightSpots.push(mBeam);

  maybach.userData.driveVehicle = true;
  carClickTargets.push(maybach);
  group.add(maybach);

  // =========================================================
  // CAR 2: TURQUOISE / CYAN EXOTIC SUPERCAR
  // Parked foreground-center on cobblestone driveway with clean gap (IMG_4312!)
  // =========================================================
  const supercar = new THREE.Group();
  supercar.position.set(0.6, 0.02, 4.75);
  supercar.rotation.y = 0.58;
  supercar.userData.carName = 'Turquoise Supercar';

  const tealPaintMat = new THREE.MeshPhysicalMaterial({
    color: 0x16a7be,
    roughness: 0.26,
    metalness: 0.42,
    clearcoat: 0.72,
    clearcoatRoughness: 0.22,
  });
  const darkIntakeMat = new THREE.MeshStandardMaterial({
    color: 0x14181e,
    roughness: 0.65,
    metalness: 0.28,
  });

  // Smooth aerodynamic supercar chassis built from clean layered sculpted forms (no harsh bevel glare!)
  const scLowerChassis = new THREE.Mesh(softBox(1.42, 0.24, 2.86, 0.09, 3), tealPaintMat);
  scLowerChassis.position.set(0, 0.3, 0);
  scLowerChassis.castShadow = true;
  scLowerChassis.receiveShadow = true;
  supercar.add(scLowerChassis);

  // Low tapered supercar front nose hood
  const scHood = new THREE.Mesh(softBox(1.36, 0.16, 1.12, 0.07, 3), tealPaintMat);
  scHood.position.set(0, 0.42, 0.86);
  scHood.rotation.x = 0.11;
  scHood.castShadow = true;
  supercar.add(scHood);

  // Rounded front bumper lip
  const scNose = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 1.38, 14), tealPaintMat);
  scNose.rotation.z = Math.PI / 2;
  scNose.position.set(0, 0.3, 1.38);
  scNose.castShadow = true;
  supercar.add(scNose);

  // Muscular rear engine haunches + deck
  const scRearDeck = new THREE.Mesh(softBox(1.4, 0.26, 1.24, 0.1, 3), tealPaintMat);
  scRearDeck.position.set(0, 0.48, -0.78);
  scRearDeck.rotation.x = -0.06;
  scRearDeck.castShadow = true;
  supercar.add(scRearDeck);

  // Sculpted front/rear wheel fender flares
  [
    [-0.62, 0.4, 0.88],
    [0.62, 0.4, 0.88],
    [-0.64, 0.44, -0.88],
    [0.64, 0.44, -0.88],
  ].forEach(([fx, fy, fz]) => {
    const fender = new THREE.Mesh(softBox(0.24, 0.22, 0.72, 0.09, 3), tealPaintMat);
    fender.position.set(fx, fy, fz);
    supercar.add(fender);
  });

  // Teardrop dark glass cockpit canopy
  const scCanopy = new THREE.Mesh(new THREE.SphereGeometry(0.58, 20, 14), tintedGlassMat);
  scCanopy.scale.set(0.9, 0.46, 1.35);
  scCanopy.position.set(0, 0.62, 0.05);
  scCanopy.castShadow = true;
  supercar.add(scCanopy);

  // Side aero air intakes & rear louver vent
  [-0.72, 0.72].forEach((sx) => {
    const intake = new THREE.Mesh(softBox(0.06, 0.16, 0.56), darkIntakeMat);
    intake.position.set(sx, 0.39, -0.26);
    supercar.add(intake);
  });
  const rearVent = new THREE.Mesh(softBox(0.76, 0.04, 0.48), darkIntakeMat);
  rearVent.position.set(0, 0.63, -0.92);
  supercar.add(rearVent);

  // Supercar headlights & sleek rear tail strip
  const scHeadMat = new THREE.MeshStandardMaterial({
    color: 0xeefbff,
    emissive: 0xdff7ff,
    emissiveIntensity: 0.45,
    roughness: 0.15,
  });
  headlightMaterials.push(scHeadMat);
  const scTailMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xff2a3c,
    emissiveIntensity: 0.4,
    roughness: 0.18,
  });
  taillightMaterials.push(scTailMat);

  [-0.46, 0.46].forEach((hx) => {
    const hlPod = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), scHeadMat);
    hlPod.scale.set(1.0, 0.45, 1.45);
    hlPod.position.set(hx, 0.43, 1.24);
    supercar.add(hlPod);
  });
  const tailBar = new THREE.Mesh(softBox(1.18, 0.075, 0.06), scTailMat);
  tailBar.position.set(0, 0.5, -1.44);
  supercar.add(tailBar);

  // 4 silver 5-spoke supercar wheels
  [
    [-0.7, 0.24, 0.88],
    [0.7, 0.24, 0.88],
    [-0.7, 0.24, -0.88],
    [0.7, 0.24, -0.88],
  ].forEach(([wx, wy, wz]) => {
    const w = makeWheel(0.24, 0.22, 0xdce3ec);
    w.position.set(wx, wy, wz);
    w.userData.wheel = { front: wz > 0, radius: 0.24 };
    w.userData.noJoin = true;
    supercar.add(w);
  });

  standIn('outside', ...supercar.children);
  supercar.add(steeringWheel(-0.3, 0.5, 0.28));
  const scBeam = new THREE.PointLight(0xdff8ff, 0, 5.5, 1.7);
  scBeam.position.set(0, 0.42, 2.15);
  supercar.add(scBeam);
  headlightSpots.push(scBeam);

  supercar.userData.driveVehicle = true;
  carClickTargets.push(supercar);
  group.add(supercar);

  // =========================================================
  // TRUCK: LIFTED DUALLY, in the studio's garage, nose to the door
  // =========================================================
  const dually = buildDually({ glass: tintedGlassMat, chrome: chromeMat, head: mHeadMat, tail: mTailMat });
  dually.position.set(TRUCK.x, 0.1, TRUCK.z - DEEPER); // all of the cars are that much further on
  dually.add(steeringWheel(-0.34, 1.28, 0.52));
  const truckBeam = new THREE.PointLight(0xfff0cc, 0, 6.5, 1.7);
  truckBeam.position.set(0, 1.05, 2.6);
  dually.add(truckBeam);
  headlightSpots.push(truckBeam);
  dually.userData.driveVehicle = true;
  carClickTargets.push(dually);
  group.add(dually);

  return {
    group,
    headlightMaterials,
    taillightMaterials,
    headlightSpots,
    carClickTargets,
    glass: tintedGlassMat,
  };
}
