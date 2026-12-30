import * as THREE from 'three';
import { buildEntryHall, type EntryHallHandle } from './buildEntryHall';
import { buildCloset, type ClosetHandle } from './buildCloset';
import { buildFrontRooms } from './buildFrontRooms';
import { buildShopClock, type ShopClockHandle } from './buildShopClock';
import { buildTourGlobe, type TourGlobeHandle } from './buildTourGlobe';
import { buildRoofDeck } from './buildRoofDeck';
import { buildFunSlide, type FunSlideHandle } from './buildFunSlide';
import { buildTelescope } from './buildTelescope';
import { buildBitcoinBoard, type BitcoinBoardHandle } from './buildBitcoinBoard';
import type { VillaTextures } from './textures';
import { softBox } from './softBox';
import { createContactShadows } from './contactShadows';
import { buildBookingFolder } from './buildBookingFolder';
import { buildMerchRack, type MerchRackHandle } from './buildMerchRack';
import crewCoverUrl from '../assets/images/lookbook/crew.webp';
import issueCoverUrl from '../assets/images/lookbook/cover.webp';
import lookbookCoverUrl from '../assets/images/lookbook_cover_fw_768.webp';
import { BACK_DOOR, buildBackyard, SQUAD_BATTLE, wallWithDoorway, type BackyardHandle } from './buildBackyard';
import { buildBioWall, type BioWallHandle } from './buildBioWall';
import { buildBrandDecor } from './buildBrandDecor';
import { buildActionFigure } from './buildActionFigure';
import { buildCornerTv, type CornerTvHandle } from './buildCornerTv';
import { buildLibrary, type LibraryHandle } from './buildLibrary';
import { buildMuseum, type MuseumHandle } from './buildMuseum';
import { buildScheduleWall, type ScheduleWallHandle } from './buildScheduleWall';
import { buildStorefrontSign } from './buildStorefrontSign';
import { buildUgcStudio, type UgcStudioHandle } from './buildUgcStudio';
import { buildVillaAudioProps, type VillaAudioPropsHandle } from './buildAudioProps';
import { JEWELRY_CASE, LOOKBOOK_SHELF, SHOP_RACK_AT, around, BACK_WAY, BACK_WINDOWS, DEEPER, FRONT_DOOR, FRONT_POTS, GARAGE, HALL_DOORWAY, TRAP_DOOR, LANDING_DOORWAY, ROOF, LANDING_WAY, SCHEDULE_WALL, STAIRS, STAIRWELL, TALL_HALL, wallPieces } from './houseSize';
import type { Rect } from './houseSize';
import { standIn } from './detailedRooms';
import { buildAdSpaces, type AdSpacesHandle } from './buildAdSpaces';
import { buildMailbox, type MailboxHandle } from './buildMailbox';
import { buildJewelry, type JewelryHandle } from './buildJewelry';
import type { MirrorSpec } from './mirrors';
import { createEpoxyFloorBacking, createEpoxyTigerFloor, createEpoxyTigerWall, createMarbleFloors, createSolidTigerEpoxyFloor } from './marble';
import { buildWallpaper } from './wallpaper';
import { createVideoCovers } from './videoCovers';
import { createVideoReel, type VideoReelHandle } from './videoReel';

export interface InteractiveZoneHit {
  action:
    | 'work'
    | 'window'
    | 'lounge'
    | 'sleep'
    | 'showroom'
    | 'lookbook'
    | 'radio'
    | 'ipod'
    | 'booking'
    | 'pc'
    | 'schedule'
    | 'page'
    | 'link'
    | 'exhibit'
    | 'tv'
    | 'museumBench'
    | 'library'
    | 'globe'
    | 'city'
    | 'clock'
    | 'jewelry'
    | 'ad'
    | 'mailbox'
    | 'bitcoin'
    | 'frontDoor'
    | 'feed'
    | 'roof'
    | 'slide'
    | 'bar'
    | 'studio'
    | 'yard'
    | 'patio';
  label: string;
  /** For 'page': which part of the site. For 'link': its web address. */
  to?: string;
}

export interface LockerBayHandle {
  index: number;
  worldX: number;
  bayGroup: THREE.Group;
  garmentMesh: THREE.Mesh;
  garmentMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
}

export interface VillaArchitectureHandle {
  group: THREE.Group;
  cutawayRoofGroup: THREE.Group;
  cutawayWallsGroup: THREE.Group;
  frontGlassMeshes: THREE.Mesh[];
  interiorLights: THREE.PointLight[];
  exteriorLights: THREE.PointLight[];
  emissiveWarmMaterials: THREE.MeshStandardMaterial[];
  cobblestoneMat: THREE.MeshStandardMaterial;
  monitorMat: THREE.MeshStandardMaterial;
  interactables: THREE.Object3D[];
  /** Furniture that isn't tappable but still has to be walked around */
  obstacles: THREE.Object3D[];
  merchRack: MerchRackHandle;
  /** Biggs's Book Me folder, standing on his desk beside the PC */
  bookingFolder: THREE.Group;
  bioWall: BioWallHandle;
  scheduleWall: ScheduleWallHandle;
  globe: TourGlobeHandle;
  shopClock: ShopClockHandle;
  /** The stairs' glass and rail, and where the rail runs, so it can get out of the camera's way */
  stairRail: { group: THREE.Group; foot: THREE.Vector3; end: THREE.Vector3 };
  museum: MuseumHandle;
  cornerTv: CornerTvHandle;
  library: LibraryHandle;
  studio: UgcStudioHandle;
  /** The rooftop trap door and fun slide into the cereal bowl */
  funSlide: FunSlideHandle;
  /** Out the back door, where he plays Star Struck */
  backyard: BackyardHandle;
  videoReel: VideoReelHandle;
  audioProps: VillaAudioPropsHandle;
  lockerBays: LockerBayHandle[];
  jewelry: JewelryHandle;
  /** Billboards and signs for sponsors */
  adSpaces: AdSpacesHandle;
  entryHall: EntryHallHandle;
  closet: ClosetHandle;
  bitcoinBoard: BitcoinBoardHandle;
  mailbox: MailboxHandle;
  /** Mike's four house mirrors: showroom, UGC studio wall, walk-in closet, bed ceiling */
  mirrors: MirrorSpec[];
  stairwayConfig: {
    xCenter: number;
    bottomZ: number;
    topZ: number;
    bottomY: number;
    topY: number;
  };
}

function tagInteractable(obj: THREE.Object3D, hit: InteractiveZoneHit, list: THREE.Object3D[]) {
  obj.userData.villaAction = hit.action;
  obj.userData.villaLabel = hit.label;
  if (hit.to) obj.userData.villaTo = hit.to;
  list.push(obj);
}

function shadowBox(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  cast = true,
  receive = true
): THREE.Mesh {
  // Furniture gets softened edges. Walls, slabs, glass and thin trims stay crisp
  const small = Math.max(w, h, d) <= 2.3 && Math.min(w, h, d) >= 0.04 && !mat.transparent;
  // Upholstery (sofa, bed, pillows) is matte, and rounder than wood or metal
  const cushioned = small && (mat.roughness ?? 0) >= 0.85 && !mat.map && Math.min(w, h, d) >= 0.1;
  const thin = Math.min(w, h, d);
  const m = new THREE.Mesh(
    small
      ? softBox(w, h, d, cushioned ? Math.min(thin * 0.45, 0.09) : Math.min(thin * 0.28, 0.022), cushioned ? 3 : 1)
      : new THREE.BoxGeometry(w, h, d),
    mat
  );
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

/**
 * One face of a see-through epoxy sheet. These used to be thin transparent
 * boxes, whose far face blended through the near one and flickered at
 * grazing angles (the showroom floor glitch). A sheet that shows from both
 * sides is two single-face planes at the old box's top and bottom, so from
 * either side exactly one face draws — same heights, same pattern, which
 * the shader pours in house metres either way.
 */
function sheetPlane(
  w: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  down: boolean,
  order: number,
  receive = false
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = down ? Math.PI / 2 : -Math.PI / 2;
  m.position.set(x, y, z);
  m.receiveShadow = receive;
  m.renderOrder = order;
  return m;
}

export function buildVillaArchitecture(textures: VillaTextures): VillaArchitectureHandle {
  const group = new THREE.Group();
  const cutawayRoofGroup = new THREE.Group();
  const cutawayWallsGroup = new THREE.Group();
  group.add(cutawayWallsGroup);
  const frontGlassMeshes: THREE.Mesh[] = [];
  const interiorLights: THREE.PointLight[] = [];
  const exteriorLights: THREE.PointLight[] = [];
  const emissiveWarmMaterials: THREE.MeshStandardMaterial[] = [];
  const interactables: THREE.Object3D[] = [];
  const lockerBays: LockerBayHandle[] = [];

  // Core architectural PBR materials matching IMG_4312
  const concreteLightMat = new THREE.MeshStandardMaterial({
    color: 0xe3dfd7,
    map: textures.concrete,
    bumpMap: textures.concreteBump,
    bumpScale: 0.012,
    roughness: 0.85,
    metalness: 0.02,
  });
  const concreteMidMat = new THREE.MeshStandardMaterial({
    color: 0xc2beb6,
    map: textures.concrete,
    bumpMap: textures.concreteBump,
    bumpScale: 0.014,
    roughness: 0.87,
    metalness: 0.03,
  });
  const concreteDarkPlinthMat = new THREE.MeshStandardMaterial({
    color: 0x363940,
    bumpMap: textures.concreteBump,
    bumpScale: 0.01,
    roughness: 0.82,
    metalness: 0.08,
  });
  const mullionMat = new THREE.MeshStandardMaterial({
    color: 0x1b1f26,
    roughness: 0.32,
    metalness: 0.78,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x22262d,
    roughness: 0.38,
    metalness: 0.68,
  });
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    roughness: 0.12,
    metalness: 0.96,
    clearcoat: 0.6,
    clearcoatRoughness: 0.08,
  });
  const brushedGoldMat = new THREE.MeshPhysicalMaterial({
    color: 0xdcb65e,
    roughness: 0.22,
    metalness: 0.92,
    clearcoat: 0.45,
    clearcoatRoughness: 0.16,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbdd4df,
    roughness: 0.05,
    metalness: 0.05,
    clearcoat: 0.72,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.2,
    transparent: true,
    opacity: 0.24,
    transmission: 0.0,
    reflectivity: 0.92,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const balconyGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x8fb4b8,
    roughness: 0.07,
    metalness: 0.06,
    clearcoat: 0.6,
    clearcoatRoughness: 0.07,
    envMapIntensity: 1.05,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  // Interior walls: the museum floor's see-through epoxy pour, tiger print kept over it
  const interiorWallMat = createEpoxyTigerWall();
  const walnutMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.walnutWood,
    bumpMap: textures.walnutBump,
    bumpScale: 0.009,
    roughness: 0.42,
    metalness: 0.06,
  });
  const marble = createMarbleFloors();
  const monogramWallMat = new THREE.MeshStandardMaterial({
    map: textures.biggsMonogramWall,
    bumpMap: textures.biggsMonogramBump,
    bumpScale: 0.015,
    roughness: 0.58,
    metalness: 0.14,
  });
  const cobblestoneMat = new THREE.MeshStandardMaterial({
    map: textures.cobblestone,
    bumpMap: textures.cobblestoneBump,
    bumpScale: 0.036,
    roughness: 0.86,
    metalness: 0.04,
  });
  const gravelMat = new THREE.MeshStandardMaterial({
    map: textures.gravel,
    bumpMap: textures.gravelBump,
    bumpScale: 0.022,
    roughness: 0.94,
    metalness: 0.0,
  });
  const lawnMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.lawn,
    bumpMap: textures.lawnBump,
    bumpScale: 0.014,
    roughness: 0.92,
    metalness: 0.0,
  });
  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff3dc,
    emissive: 0xffd28e,
    emissiveIntensity: 1.5,
    roughness: 0.3,
  });
  emissiveWarmMaterials.push(warmGlowMat);

  // Clear glass sections cut into walls and floors so every room sees the
  // ONE staircase fish tank (Mike: "Tank only at the staircase", visible
  // from inside each room). The tank stays at the staircase; these are
  // only sightline windows toward it — no water leaves the tank.
  const sightGlassMat = new THREE.MeshStandardMaterial({
    color: 0xa9dde0, // clear, tinted to match the teal epoxy floor/wall, blended in
    transparent: true,
    opacity: 0.06,
    roughness: 0.03,
    metalness: 0.1,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  /** A flush clear-glass window in a wall: axis 'x' = wall plane x=at spanning z c0..c1; 'z' = wall plane z=at spanning x c0..c1 */
  const sightWindow = (axis: 'x' | 'z', at: number, c0: number, c1: number, y0: number, y1: number, name: string, parent: THREE.Object3D = cutawayWallsGroup) => {
    const pane =
      axis === 'x'
        ? shadowBox(0.03, y1 - y0, c1 - c0, sightGlassMat, at, (y0 + y1) / 2, (c0 + c1) / 2, false, false)
        : shadowBox(c1 - c0, y1 - y0, 0.03, sightGlassMat, (c0 + c1) / 2, (y0 + y1) / 2, at, false, false);
    pane.name = name;
    pane.renderOrder = 6;
    pane.raycast = () => {};
    parent.add(pane);
    const frame = (w: number, h: number, d: number, x: number, y: number, z: number) => parent.add(shadowBox(w, h, d, mullionMat, x, y, z, false, false));
    if (axis === 'x') {
      frame(0.07, 0.07, c1 - c0 + 0.07, at, y0, (c0 + c1) / 2);
      frame(0.07, 0.07, c1 - c0 + 0.07, at, y1, (c0 + c1) / 2);
      frame(0.07, y1 - y0, 0.07, at, (y0 + y1) / 2, c0);
      frame(0.07, y1 - y0, 0.07, at, (y0 + y1) / 2, c1);
      frame(0.05, y1 - y0, 0.05, at, (y0 + y1) / 2, (c0 + c1) / 2);
    } else {
      frame(c1 - c0 + 0.07, 0.07, 0.07, (c0 + c1) / 2, y0, at);
      frame(c1 - c0 + 0.07, 0.07, 0.07, (c0 + c1) / 2, y1, at);
      frame(0.07, y1 - y0, 0.07, c0, (y0 + y1) / 2, at);
      frame(0.07, y1 - y0, 0.07, c1, (y0 + y1) / 2, at);
      frame(0.05, y1 - y0, 0.05, (c0 + c1) / 2, (y0 + y1) / 2, at);
    }
  };
  /** A flush clear-glass section in a floor, walk-on, with a steel frame */
  const sightFloor = (x0: number, x1: number, z0: number, z1: number, y: number, name: string, parent: THREE.Object3D = group, frameless = false) => {
    const pane = shadowBox(x1 - x0, 0.045, z1 - z0, sightGlassMat, (x0 + x1) / 2, y, (z0 + z1) / 2, false, false);
    pane.name = name;
    pane.renderOrder = 6;
    pane.raycast = () => {};
    parent.add(pane);
    if (frameless) return; // Mike: no black borders on the rooftop floor
    parent.add(
      shadowBox(x1 - x0 + 0.06, 0.055, 0.07, mullionMat, (x0 + x1) / 2, y, z0, false, false),
      shadowBox(x1 - x0 + 0.06, 0.055, 0.07, mullionMat, (x0 + x1) / 2, y, z1, false, false),
      shadowBox(0.07, 0.055, z1 - z0, mullionMat, x0, y, (z0 + z1) / 2, false, false),
      shadowBox(0.07, 0.055, z1 - z0, mullionMat, x1, y, (z0 + z1) / 2, false, false)
    );
  };

  // =========================================================
  // 1. ARCHITECTURAL DIORAMA PLINTH & LANDSCAPING (y <= 0)
  // =========================================================
  const groundSlab = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) =>
    group.add(shadowBox(w, h, d, mat, x, y, z, false, true));
  groundSlab(14.8, 0.56, 11.4 + DEEPER, concreteDarkPlinthMat, -0.3, -0.32, 0.95 + DEEPER / 2);
  groundSlab(14.92, 0.08, 11.52 + DEEPER, concreteMidMat, -0.3, -0.04, 0.95 + DEEPER / 2);
  // Subtle brushed-gold gallery reveal accent tucked cleanly beneath the plinth overhang
  groundSlab(14.85, 0.022, 11.45 + DEEPER, brushedGoldMat, -0.3, -0.091, 0.95 + DEEPER / 2);

  // The garage stands on more of the same, with its own bit of driveway and a strip of grass behind it
  const beside = { x0: GARAGE.x0 - 0.62, x1: -7.6 };
  const besideX = (beside.x0 + beside.x1) / 2;
  const besideW = beside.x1 - beside.x0;
  groundSlab(besideW, 0.56, 11.4 + DEEPER, concreteDarkPlinthMat, besideX, -0.32, 0.95 + DEEPER / 2);
  groundSlab(besideW + 0.06, 0.08, 11.52 + DEEPER, concreteMidMat, besideX - 0.03, -0.04, 0.95 + DEEPER / 2);
  groundSlab(besideW + 0.03, 0.022, 11.45 + DEEPER, brushedGoldMat, besideX - 0.015, -0.091, 0.95 + DEEPER / 2);
  group.add(
    shadowBox(besideW - 0.1, 0.04, 6.2, cobblestoneMat, besideX + 0.05, 0.01, 3.4 + DEEPER, false, true),
    shadowBox(besideW - 0.1, 0.045, GARAGE.z0 + 4.4, lawnMat, besideX + 0.05, 0.012, (GARAGE.z0 - 4.9) / 2, false, true)
  );

  // Main cobblestone driveway in front, and on round the side of the house
  const driveway = shadowBox(11.4, 0.04, 6, cobblestoneMat, -1.9, 0.01, 6.5 + DEEPER - 3, false, true);
  const sideDrive = shadowBox(0.9, 0.04, 11.1, cobblestoneMat, -7.15, 0.01, -4.6 + 5.55, false, true);
  group.add(driveway, sideDrive);

  // A painted bay for each car on the forecourt, so the elevator platform
  // is nobody's parking spot and every car always has somewhere to park
  const bayLineMat = new THREE.MeshStandardMaterial({ color: 0xd8b15a, roughness: 0.6, emissive: 0x8a6a20, emissiveIntensity: 0.25 });
  for (const bay of [
    { x: -5.9, z: 10.82, yaw: 1.5 },
    { x: -2.2, z: 10.82, yaw: 1.5 },
    { x: 1.6, z: 10.82, yaw: 1.5 },
  ]) {
    const bayGroup = new THREE.Group();
    bayGroup.position.set(bay.x, 0.045, bay.z);
    bayGroup.rotation.y = bay.yaw;
    for (const sx of [-1, 1]) {
      const line = shadowBox(0.09, 0.012, 3.9, bayLineMat, sx * 0.98, 0, 0, false, true);
      bayGroup.add(line);
    }
    const back = shadowBox(2.05, 0.012, 0.09, bayLineMat, 0, 0, -1.95, false, true);
    bayGroup.add(back);
    group.add(bayGroup);
  }

  // Crushed limestone gravel bed hugging the front-right glass showroom
  const gravelBed = shadowBox(4.7, 0.055, 2.35, gravelMat, 3.6, 0.015, 2.95 + DEEPER, false, true);
  group.add(gravelBed);
  // Concrete curb border along gravel bed
  const gravelCurbFront = shadowBox(4.75, 0.07, 0.1, concreteMidMat, 3.6, 0.025, 4.15 + DEEPER, true, true);
  const gravelCurbLeft = shadowBox(0.1, 0.07, 2.4, concreteMidMat, 1.25, 0.025, 2.95 + DEEPER, true, true);
  group.add(gravelCurbFront, gravelCurbLeft);

  // Right-side patio & lawn strip (matching bottom-right of IMG_4312). The
  // patio is the strip east of the showroom glass — it used to run under
  // the showroom slab too, which was invisible while that floor was solid
  // but would show through the see-through sheet now. Same see-through
  // construction as the other floors: offset backing, single-face sheet
  // at the old top height y = 0.04
  const rightPatioBacking = shadowBox(1.225, 0.02, 6.2 + DEEPER, createEpoxyFloorBacking(), 6.3875, 0, -1.4 + DEEPER / 2, false, true);
  const rightPatio = new THREE.Mesh(new THREE.PlaneGeometry(1.225, 6.2 + DEEPER), createEpoxyTigerFloor());
  rightPatio.rotation.x = -Math.PI / 2;
  rightPatio.position.set(6.3875, 0.04, -1.4 + DEEPER / 2);
  rightPatio.receiveShadow = true;
  rightPatio.renderOrder = 1;
  rightPatio.name = 'right patio, see-through epoxy tiger';
  group.add(rightPatioBacking, rightPatio);
  const lawnStrip = shadowBox(3.4, 0.045, 4.7, lawnMat, 5.3, 0.012, 4.1 + DEEPER, false, true);
  group.add(lawnStrip);

  // No street round the house: the garage car elevator takes him down to street
  // level in Nashville. The grounds end in lawn and a low hedge instead.
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x2e5d33, roughness: 0.95 });
  // Shortened garage/forecourt span: hedge pulled in close behind the bays
  // (the east sign keeps its deeper strip), so pickup is a short roll
  group.add(
    shadowBox(17.2, 0.045, 0.55, lawnMat, -3.8, 0.012, 11.95, false, true),
    shadowBox(2.3, 0.045, 0.55, lawnMat, 5.95, 0.012, 12.42, false, true),
    shadowBox(0.55, 0.045, 13.1, lawnMat, -12.14, 0.012, 6.05, false, true),
    shadowBox(17.2, 0.34, 0.3, hedgeMat, -3.8, 0.17, 12.1, true, true),
    shadowBox(2.3, 0.34, 0.3, hedgeMat, 5.95, 0.17, 12.56, true, true),
    shadowBox(0.3, 0.34, 13.1, hedgeMat, -12.28, 0.17, 6.05, true, true)
  );

  // 2 Modern rectangular concrete stepping stones on right lawn/gravel transition
  const step1 = shadowBox(1.55, 0.06, 0.62, concreteLightMat, 4.95, 0.032, 4.75 + DEEPER, true, true);
  step1.rotation.y = 0.08;
  const step2 = shadowBox(1.55, 0.06, 0.62, concreteLightMat, 4.55, 0.032, 5.65 + DEEPER, true, true);
  step2.rotation.y = 0.08;
  group.add(step1, step2);

  // Sleek low architectural pathway bollard lamps along the gravel curb & stepping stones
  const bollardCoords: [number, number, number][] = [
    [-3.0, 0.045, 3.92],
    [1.35, 0.045, 3.92],
    [3.65, 0.045, 3.92],
    [5.88, 0.035, 4.95],
  ];
  bollardCoords.forEach(([bx, by, frontZ]) => {
    const bz = frontZ + DEEPER;
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.025, 14), mullionMat);
    flange.position.set(bx, by + 0.012, bz);
    flange.receiveShadow = true;

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.32, 14), darkMetalMat);
    post.position.set(bx, by + 0.18, bz);
    post.castShadow = true;
    post.receiveShadow = true;

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.022, 14), brushedGoldMat);
    collar.position.set(bx, by + 0.345, bz);

    const diffuser = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.085, 14), warmGlowMat);
    diffuser.position.set(bx, by + 0.398, bz);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.024, 14), mullionMat);
    cap.position.set(bx, by + 0.452, bz);
    cap.castShadow = true;

    group.add(flange, post, collar, diffuser, cap);
  });

  // Ornamental grass tufts in the gravel bed (exact detail from IMG_4312)
  const tuftCoords: [number, number][] = [
    [0.4, 2.2],
    [1.6, 2.9],
    [2.6, 3.3],
    [4.15, 3.55],
    [5.55, 2.8],
  ];
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x5c6844, roughness: 0.85 });
  const dryGrassMat = new THREE.MeshStandardMaterial({ color: 0x8e7d5c, roughness: 0.88 });
  tuftCoords.forEach(([gx, gz], idx) => {
    const tuft = new THREE.Group();
    tuft.position.set(gx, 0.04, gz + DEEPER);
    for (let b = 0; b < 11; b++) {
      const angle = (b / 11) * Math.PI * 2 + idx * 0.4;
      const blade = new THREE.Mesh(
        new THREE.ConeGeometry(0.035, 0.34 + (b % 3) * 0.08, 4),
        b % 3 === 0 ? dryGrassMat : grassMat
      );
      blade.position.set(Math.cos(angle) * 0.09, 0.14, Math.sin(angle) * 0.09);
      blade.rotation.z = -Math.cos(angle) * 0.45;
      blade.rotation.x = Math.sin(angle) * 0.45;
      blade.castShadow = true;
      tuft.add(blade);
    }
    standIn('outside', tuft);
    group.add(tuft);
  });

  // =========================================================
  // 2. GROUND FLOOR STRUCTURE (y = 0.02 .. 3.20)
  // =========================================================
  // Left wing concrete back & side enclosure (Garage + Entry)
  cutawayWallsGroup.add(
    ...wallPieces({ x0: -6.9, x1: -0.5, y0: 0.02, y1: 3.2 }, [BACK_WINDOWS.studio]).map((p) =>
      shadowBox(p.x1 - p.x0, p.y1 - p.y0, 0.32, concreteMidMat, (p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, -3.76)
    ),
    shadowBox(0.32, 3.18, GARAGE.z0 + 3.8, concreteMidMat, -6.76, 1.61, (GARAGE.z0 - 3.8) / 2) // the garage carries on from there
  );
  // The front of this wing is the UGC studio's glass, where the garage door used to be

  // Cantilevered concrete carport beam extending left (iconic detail in IMG_4312)
  group.add(shadowBox(4.8, 0.28, 0.85, concreteLightMat, -5.0, 3.26, 1.72 + DEEPER));

  // Entry vestibule + dark front door + welcome mat + 2 tall dark planters
  group.add(
    shadowBox(2.3, 0.14, 1.7, concreteMidMat, -1.9, 0.07, 0.95 + DEEPER, true, true), // Entry step
    shadowBox(1.5, 0.025, 0.56, new THREE.MeshStandardMaterial({ color: 0x0e7c86, roughness: 0.95 }), -1.9, 0.155, 0.98 + DEEPER, false, true)
  );
  cutawayWallsGroup.add(
    // Dark entry facade, either side of the front door and over it
    ...[-1, 1].map((side) => {
      const wide = 1.35 - FRONT_DOOR.width / 2;
      return shadowBox(wide, 3.18, 0.22, darkMetalMat, FRONT_DOOR.x + side * (FRONT_DOOR.width / 2 + wide / 2), 1.61, 0.18 + DEEPER);
    }),
    shadowBox(FRONT_DOOR.width, 3.2 - FRONT_DOOR.top, 0.22, darkMetalMat, FRONT_DOOR.x, (3.2 + FRONT_DOOR.top) / 2, 0.18 + DEEPER)
  );
  // Two tall matte-black cylindrical planters either side of the walkway
  FRONT_POTS.x.forEach((px, idx) => {
    const planter = new THREE.Group();
    planter.position.set(px, 0.03, FRONT_POTS.z);
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.19, 0.68, 16),
      mullionMat
    );
    pot.position.y = 0.34;
    pot.castShadow = true;
    pot.receiveShadow = true;
    planter.add(pot);
    for (let s = 0; s < 14; s++) {
      const ang = (s / 14) * Math.PI * 2 + idx;
      const stalk = new THREE.Mesh(
        new THREE.ConeGeometry(0.025, 0.62 + (s % 4) * 0.1, 4),
        s % 2 === 0 ? grassMat : dryGrassMat
      );
      stalk.position.set(Math.cos(ang) * 0.07, 0.85, Math.sin(ang) * 0.07);
      stalk.rotation.z = -Math.cos(ang) * 0.3;
      stalk.rotation.x = Math.sin(ang) * 0.3;
      stalk.castShadow = true;
      planter.add(stalk);
    }
    standIn('outside', planter);
    group.add(planter);
  });

  // Partition pillar between entrance & glass showroom
  cutawayWallsGroup.add(shadowBox(0.45, 3.18, 0.52, concreteMidMat, -0.62, 1.61, 1.62 + DEEPER));
  // With a doorway behind the stairs to the UGC studio, right under the museum's
  // A clear glass section in this wall (z 1.35..2.7) so the entry hall and
  // the man cave see through the showroom to the staircase tank's low
  // segment and its glass floor, not only through the doorway
  cutawayWallsGroup.add(
    shadowBox(0.26, 3.18, 1.35 - BACK_WAY.z1, interiorWallMat, -0.68, 1.61, (1.35 + BACK_WAY.z1) / 2),
    shadowBox(0.26, 3.18, HALL_DOORWAY.z0 - 2.7, interiorWallMat, -0.68, 1.61, (HALL_DOORWAY.z0 + 2.7) / 2),
    shadowBox(0.26, 0.95, 2.7 - 1.35, interiorWallMat, -0.68, 0.475, (1.35 + 2.7) / 2),
    shadowBox(0.26, 3.18 - 2.55, 2.7 - 1.35, interiorWallMat, -0.68, (3.18 + 2.55) / 2, (1.35 + 2.7) / 2),
    shadowBox(0.26, 3.18, 1.5 + DEEPER - HALL_DOORWAY.z1, interiorWallMat, -0.68, 1.61, (1.5 + DEEPER + HALL_DOORWAY.z1) / 2),
    shadowBox(0.26, 3.2 - HALL_DOORWAY.top, HALL_DOORWAY.z1 - HALL_DOORWAY.z0, interiorWallMat, -0.68, (3.2 + HALL_DOORWAY.top) / 2, (HALL_DOORWAY.z0 + HALL_DOORWAY.z1) / 2),
    shadowBox(0.26, 0.85, BACK_WAY.z1 + 3.725, interiorWallMat, -0.68, 2.775, (BACK_WAY.z1 - 3.725) / 2)
  );
  sightWindow('x', -0.68, 1.35, 2.7, 0.95, 2.55, 'entry/man-cave to showroom sightline glass, toward staircase tank');

  // =========================================================
  // 3. GROUND FLOOR — BIGGS PRIVATE FASHION SHOWROOM
  //    (x: -0.55 .. +5.75, z: -3.72 .. +1.80)
  // =========================================================
  // See-through tiger epoxy, like the museum floor. It glitched as a
  // transparent box flush over its backing (its own bottom face blended
  // through the top, and the surfaces z-fought), so now it is built the
  // way that cannot glitch: an opaque offset-pour backing slab whose top
  // sits at y = 0.025, one single-face see-through sheet at y = 0.06 —
  // the same top height he has always walked on — 35mm of glassy depth
  // between them, drawn after opaque and before the shopfront glass, and
  // a slim dark edge round the perimeter so the slab reads as one thick
  // piece of epoxy glass from the side
  const showroomBacking = shadowBox(6.35, 0.025, 5.6 + DEEPER, createEpoxyFloorBacking(true), 2.6, 0.0125, -0.95 + DEEPER / 2, false, true);
  showroomBacking.name = 'showroom floor backing, offset epoxy pour';
  const showroomSheet = new THREE.Mesh(new THREE.PlaneGeometry(6.35, 5.6 + DEEPER), createEpoxyTigerFloor());
  showroomSheet.rotation.x = -Math.PI / 2;
  showroomSheet.position.set(2.6, 0.06, -0.95 + DEEPER / 2);
  showroomSheet.receiveShadow = false;
  showroomSheet.renderOrder = 1;
  showroomSheet.name = 'showroom floor, see-through epoxy tiger';
  group.add(showroomBacking, showroomSheet);
  const showroomEdge = (w: number, d: number, x: number, z: number) =>
    group.add(shadowBox(w, 0.06, d, mullionMat, x, 0.03, z, false, true));
  showroomEdge(6.39, 0.04, 2.6, -0.95 + DEEPER / 2 - (5.6 + DEEPER) / 2);
  showroomEdge(6.39, 0.04, 2.6, -0.95 + DEEPER / 2 + (5.6 + DEEPER) / 2);
  showroomEdge(0.04, 5.6 + DEEPER, 2.6 - 6.35 / 2, -0.95 + DEEPER / 2);
  showroomEdge(0.04, 5.6 + DEEPER, 2.6 + 6.35 / 2, -0.95 + DEEPER / 2);

  // Back wall: Iconic Navy "Biggs" Monogram Feature Wall!
  // With the back door in it, behind the stairs
  cutawayWallsGroup.add(...wallWithDoorway(monogramWallMat, 2.6, 1.61, -3.76, 6.4, 3.18, 0.24));
  // Right-back partial concrete corner wall (matches right pillar in IMG_4312)
  cutawayWallsGroup.add(shadowBox(0.32, 3.18, 1.25, concreteMidMat, 5.76, 1.61, -3.15));

  // Glowing Illuminated White "Biggs" Sign high on the monogram wall
  const neonSignMat = new THREE.MeshBasicMaterial({
    map: textures.biggsNeonSign,
    transparent: true,
    depthWrite: false,
  });
  const neonSign = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 0.64), neonSignMat);
  neonSign.position.set(2.55, 2.58, -3.59);
  group.add(neonSign);

  // Backlit Full-Length Showroom Mirror centered on the monogram wall (gold trim + backlit halo)
  const mirrorGroup = new THREE.Group();
  mirrorGroup.position.set(2.55, 1.26, -3.59);
  const mirrorBacklight = new THREE.Mesh(new THREE.BoxGeometry(0.98, 2.02, 0.04), warmGlowMat);
  const mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.94, 0.06), brushedGoldMat);
  mirrorFrame.position.z = 0.02;
  const mirrorGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.8, 1.84),
    new THREE.MeshPhysicalMaterial({
      color: 0xe4eef6,
      roughness: 0.04,
      metalness: 0.96,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.4,
    })
  );
  mirrorGlass.position.z = 0.055;
  standIn('showroom', mirrorFrame);
  mirrorGroup.add(mirrorBacklight, mirrorFrame, mirrorGlass);
  mirrorGroup.userData.navPassable = true;
  tagInteractable(mirrorGroup, { action: 'showroom', label: 'Backlit Showroom Mirror' }, interactables);
  group.add(mirrorGroup);

  // =========================================================
  // 1F ILLUMINATED GLASS JEWELRY-CASE LOCKER WALL (5 BAYS)
  // =========================================================
  const lockerSpruceMat = new THREE.MeshStandardMaterial({
    color: 0x0c3a3d,
    roughness: 0.36,
    metalness: 0.42,
  });
  const lockerMapleMat = new THREE.MeshStandardMaterial({
    color: 0xd39a5a,
    roughness: 0.56,
    metalness: 0.04,
  });
  const lockerGlassDoorMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6f4f5,
    roughness: 0.06,
    metalness: 0.08,
    transmission: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 0.9,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const lockerTapeMat = new THREE.MeshStandardMaterial({
    color: 0xf4eee0,
    roughness: 0.85,
  });
  const lockerXPositions = [1.02, 1.66, 3.46, 4.10, 4.74];

  lockerXPositions.forEach((lx, bayIdx) => {
    const bayGroup = new THREE.Group();
    bayGroup.position.set(lx, 0.06, -3.35);

    const bayW = 0.58;
    const bayH = 2.06;
    const bayD = 0.48;

    // Spruce steel exterior carcass + warm maple interior backing & shelf
    bayGroup.add(
      shadowBox(bayW, 0.24, bayD, lockerSpruceMat, 0, 0.12, 0),
      shadowBox(bayW + 0.02, 0.035, bayD + 0.02, brushedGoldMat, 0, 0.255, 0),
      shadowBox(bayW, 0.12, bayD, lockerSpruceMat, 0, bayH - 0.06, 0),
      shadowBox(bayW + 0.02, 0.03, bayD + 0.02, brushedGoldMat, 0, bayH, 0),
      shadowBox(0.035, bayH, bayD, lockerSpruceMat, -bayW / 2 + 0.0175, bayH / 2, 0),
      shadowBox(0.035, bayH, bayD, lockerSpruceMat, bayW / 2 - 0.0175, bayH / 2, 0),
      shadowBox(bayW - 0.07, bayH - 0.34, 0.03, lockerMapleMat, 0, 1.12, -bayD / 2 + 0.02),
      shadowBox(bayW - 0.08, 0.028, bayD - 0.08, lockerMapleMat, 0, 0.42, 0),
      // Athletic tape nameplate on header
      shadowBox(0.26, 0.045, 0.014, lockerTapeMat, 0, bayH - 0.055, bayD / 2 + 0.008, false, false)
    );

    // Recessed warm jewelry-case LED soffit bar (pulses when selected!)
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xfff5db,
      emissive: 0xffd27a,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    });
    const ledBar = new THREE.Mesh(new THREE.BoxGeometry(bayW - 0.12, 0.026, 0.06), accentMat);
    ledBar.position.set(0, bayH - 0.14, 0.04);
    bayGroup.add(ledBar);

    // Chrome hanging rod + miniature brushed-gold hanger inside the glass locker
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, bayW - 0.09, 10), chromeMat);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, 1.66, -0.02);
    bayGroup.add(rod);

    const hangerHook = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.085, 8), brushedGoldMat);
    hangerHook.position.set(0, 1.62, -0.015);
    const hangerLeft = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.012, 0.012), brushedGoldMat);
    hangerLeft.position.set(-0.068, 1.565, -0.015);
    hangerLeft.rotation.z = 0.24;
    const hangerRight = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.012, 0.012), brushedGoldMat);
    hangerRight.position.set(0.068, 1.565, -0.015);
    hangerRight.rotation.z = -0.24;
    bayGroup.add(hangerHook, hangerLeft, hangerRight);

    // Live-texturable transparent cutout hanging jersey display inside each glass locker bay
    const garmentMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.02,
      transparent: true,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
    });
    const garmentMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), garmentMat);
    garmentMesh.scale.set(0.42, 0.56, 1);
    garmentMesh.position.set(0, 1.28, -0.01);
    garmentMesh.castShadow = false;
    garmentMesh.visible = false;
    bayGroup.add(garmentMesh);

    // Transparent glass vitrine door + brushed-gold vertical frame strips + gold pull handle
    const doorPane = new THREE.Mesh(new THREE.BoxGeometry(bayW - 0.07, bayH - 0.36, 0.016), lockerGlassDoorMat);
    doorPane.position.set(0, 1.12, bayD / 2 - 0.01);
    bayGroup.add(
      doorPane,
      shadowBox(0.018, bayH - 0.36, 0.024, brushedGoldMat, -bayW / 2 + 0.045, 1.12, bayD / 2, false, false),
      shadowBox(0.018, bayH - 0.36, 0.024, brushedGoldMat, bayW / 2 - 0.045, 1.12, bayD / 2, false, false),
      shadowBox(0.018, 0.24, 0.032, brushedGoldMat, bayW / 2 - 0.085, 1.12, bayD / 2 + 0.022, false, false)
    );

    // The light bar, glass door and what hangs inside are live, so those stay
    const live: THREE.Object3D[] = [ledBar, garmentMesh, doorPane];
    standIn('showroom', ...bayGroup.children.filter((part) => !live.includes(part)));

    bayGroup.userData.villaAction = 'showroom';
    bayGroup.userData.villaLabel = `Jersey Locker #${bayIdx + 1}`;
    bayGroup.userData.lockerBayIndex = bayIdx;
    interactables.push(bayGroup);
    group.add(bayGroup);

    lockerBays.push({
      index: bayIdx,
      worldX: lx,
      bayGroup,
      garmentMesh,
      garmentMat,
      accentMat,
    });
  });

  // Angled corner frame on the right showroom wall. Mike keeps only four mirrors in
  // the house, so this is framed monogram art now, not a second showroom mirror.
  const cornerArtGroup = new THREE.Group();
  cornerArtGroup.position.set(5.32, 1.16, -2.32);
  cornerArtGroup.rotation.y = -Math.PI * 0.44;
  cornerArtGroup.add(
    new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.88, 0.04), warmGlowMat),
    standIn('showroom', shadowBox(0.78, 1.82, 0.05, brushedGoldMat, 0, 0, 0.02, false, false))
  );
  const cornerArtTex = textures.biggsMonogramWall.clone();
  cornerArtTex.repeat.set(1, 1);
  cornerArtTex.needsUpdate = true;
  const cornerArt = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 1.72),
    new THREE.MeshStandardMaterial({ map: cornerArtTex, roughness: 0.62, metalness: 0.05 })
  );
  cornerArt.position.z = 0.052;
  cornerArtGroup.add(cornerArt);
  cornerArtGroup.userData.navPassable = true;
  tagInteractable(cornerArtGroup, { action: 'showroom', label: 'Corner monogram art' }, interactables);
  group.add(cornerArtGroup);

  // Structural white cylindrical corner column inside front-right glass corner (IMG_4312!)
  const gfCornerCol = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 3.18, 20),
    concreteLightMat
  );
  gfCornerCol.position.set(5.36, 1.61, 1.42 + DEEPER);
  gfCornerCol.castShadow = true;
  gfCornerCol.receiveShadow = true;
  cutawayWallsGroup.add(gfCornerCol);

  // Glass Jewelry Display Vitrine Case (spaced out into the open center gallery)
  const jewelryCase = new THREE.Group();
  jewelryCase.position.set(JEWELRY_CASE.x, 0.06, JEWELRY_CASE.z);
  const darkMarbleMat = new THREE.MeshStandardMaterial({
    color: 0x1e2026,
    roughness: 0.25,
    metalness: 0.2,
  });
  // Clearer than the windows, so the pieces keep their colors
  const caseGlassMat = glassMat.clone();
  caseGlassMat.opacity = 0.07;
  jewelryCase.add(
    shadowBox(1.18, 0.66, 0.58, darkMarbleMat, 0, 0.33, 0),
    shadowBox(1.2, 0.04, 0.6, brushedGoldMat, 0, 0.67, 0),
    shadowBox(1.14, 0.44, 0.54, caseGlassMat, 0, 0.91, 0, false, false),
    shadowBox(1.16, 0.025, 0.56, mullionMat, 0, 1.13, 0, false, false)
  );
  standIn('showroom', ...jewelryCase.children.filter((part) => part.material !== caseGlassMat));
  // His real pieces, on the floor of the glass part
  const jewelry = buildJewelry(brushedGoldMat);
  jewelry.group.position.y = 0.692;
  jewelryCase.add(jewelry.group);
  tagInteractable(jewelryCase, { action: 'jewelry', label: 'Jewelry Display Case' }, interactables);
  group.add(jewelryCase);

  // Boutique shopping rack hung with real Shopify merch (framed neatly along mid-right glass with wide open lanes)
  const merchRack = buildMerchRack();
  const rackGroup = merchRack.group;
  rackGroup.position.set(SHOP_RACK_AT.x, 0.06, SHOP_RACK_AT.z);
  rackGroup.rotation.y = -0.06;
  tagInteractable(rackGroup, { action: 'showroom', label: 'the merch rack' }, interactables);
  group.add(rackGroup);

  // Interactive Lookbook Editorial Magazine Shelf (prominent inside 1F storefront!)
  const magazineCover = (url: string) => {
    const mat = new THREE.MeshStandardMaterial({ color: 0xd9d7d3, roughness: 0.32, metalness: 0.02 });
    let gone = false;
    mat.addEventListener('dispose', () => {
      gone = true;
    });
    new THREE.TextureLoader().load(url, (tex: THREE.Texture) => {
      if (gone) {
        tex.dispose();
        return;
      }
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      mat.color.set(0xffffff);
      mat.map = tex;
      // A little self-light keeps the cover readable inside the room
      mat.emissive.set(0xffffff);
      mat.emissiveMap = tex;
      mat.emissiveIntensity = 0.22;
      mat.needsUpdate = true;
      mat.addEventListener('dispose', () => tex.dispose());
    });
    return mat;
  };
  /** The issue you can open, and two others under it */
  const issueCoverMat = magazineCover(issueCoverUrl);
  const lookbookCoverMat = magazineCover(lookbookCoverUrl);
  const crewCoverMat = magazineCover(crewCoverUrl);
  const lookbookPagesMat = new THREE.MeshStandardMaterial({
    color: 0xf7f1e3,
    roughness: 0.72,
  });
  const lookbookSpineMat = new THREE.MeshStandardMaterial({
    color: 0x0c3a3d,
    roughness: 0.45,
  });

  const lookbookShelf = new THREE.Group();
  lookbookShelf.position.set(LOOKBOOK_SHELF.x, 0.06, LOOKBOOK_SHELF.z);
  lookbookShelf.rotation.y = LOOKBOOK_SHELF.turn;

  // Sleek 3-tier dark-walnut & brushed-gold boutique magazine console
  lookbookShelf.add(
    // Gold vertical side rails
    shadowBox(0.036, 1.18, 0.34, brushedGoldMat, -0.44, 0.59, 0),
    shadowBox(0.036, 1.18, 0.34, brushedGoldMat, 0.44, 0.59, 0),
    // Back frosted display panel
    shadowBox(0.86, 1.12, 0.024, lockerSpruceMat, 0, 0.58, -0.15),
    // 3 walnut shelves (bottom, mid, top editorial display)
    shadowBox(0.88, 0.045, 0.34, walnutMat, 0, 0.22, 0),
    shadowBox(0.88, 0.045, 0.34, walnutMat, 0, 0.64, 0),
    shadowBox(0.92, 0.05, 0.36, walnutMat, 0, 1.16, 0),
    // Subtle gold shelf edge trim & warm under-shelf accent glow
    shadowBox(0.92, 0.02, 0.025, brushedGoldMat, 0, 1.16, 0.18, false, false),
    shadowBox(0.76, 0.018, 0.03, warmGlowMat, 0, 1.12, 0.04, false, false),
    shadowBox(0.76, 0.018, 0.03, warmGlowMat, 0, 0.60, 0.04, false, false)
  );

  // Hero Upright/Tilted Glossy WCLUB LOOKBOOK Magazine on brushed-gold easel (top shelf)
  const heroMagGroup = new THREE.Group();
  heroMagGroup.position.set(0, 1.5, 0.02);
  heroMagGroup.rotation.x = -0.22;
  // Gold display stand behind magazine
  heroMagGroup.add(
    shadowBox(0.5, 0.022, 0.16, brushedGoldMat, 0, -0.32, -0.02, false, false),
    shadowBox(0.03, 0.5, 0.02, brushedGoldMat, 0, -0.06, -0.04, false, false)
  );
  // Same shape as the cover art, so nothing is cropped
  const heroMagBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.667, 0.03),
    [
      lookbookPagesMat, // right page edge
      lookbookSpineMat, // left spine
      lookbookPagesMat, // top
      lookbookPagesMat, // bottom
      issueCoverMat, // front glossy cover
      lookbookSpineMat, // back cover
    ]
  );
  heroMagBody.castShadow = true;
  heroMagGroup.add(heroMagBody);
  heroMagGroup.userData.navPassable = true;
  lookbookShelf.add(heroMagGroup);

  // Middle shelf: two upright archival Lookbook issues + gold binder box
  const midMag1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.3, 0.026),
    [lookbookPagesMat, lookbookSpineMat, lookbookPagesMat, lookbookPagesMat, lookbookCoverMat, lookbookSpineMat]
  );
  midMag1.position.set(-0.21, 0.82, 0.02);
  midMag1.rotation.x = -0.18;
  midMag1.rotation.y = 0.08;
  const midMag2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.225, 0.3, 0.026),
    [lookbookPagesMat, lookbookSpineMat, lookbookPagesMat, lookbookPagesMat, crewCoverMat, lookbookSpineMat]
  );
  midMag2.position.set(0.21, 0.82, 0.02);
  midMag2.rotation.x = -0.18;
  midMag2.rotation.y = -0.06;
  lookbookShelf.add(midMag1, midMag2);

  // Bottom shelf: neat archival lookbook stacks
  lookbookShelf.add(
    shadowBox(0.32, 0.12, 0.24, lookbookSpineMat, -0.2, 0.3, 0),
    shadowBox(0.32, 0.1, 0.24, lockerMapleMat, 0.2, 0.29, 0)
  );

  const magazines: THREE.Object3D[] = [heroMagGroup, midMag1, midMag2];
  standIn(
    'showroom',
    ...lookbookShelf.children.filter((part) => !magazines.includes(part) && part.material !== warmGlowMat),
    ...heroMagGroup.children.filter((part) => part !== heroMagBody)
  );
  tagInteractable(lookbookShelf, { action: 'lookbook', label: 'WCLUB Lookbook Magazine' }, interactables);
  group.add(lookbookShelf);

  // Showroom Design Worktable (mid-right of showroom) + Interactive 3D Radio & Classic iPod Dock
  const workTable = new THREE.Group();
  workTable.position.set(4.15, 0.06, -0.55);
  workTable.add(
    shadowBox(1.75, 0.08, 0.88, walnutMat, 0, 0.78, 0),
    shadowBox(0.06, 0.76, 0.06, mullionMat, -0.78, 0.38, -0.36),
    shadowBox(0.06, 0.76, 0.06, mullionMat, 0.78, 0.38, -0.36),
    shadowBox(0.06, 0.76, 0.06, mullionMat, -0.78, 0.38, 0.36),
    shadowBox(0.06, 0.76, 0.06, mullionMat, 0.78, 0.38, 0.36),
    // Folded streetwear stack tucked cleanly at back-center so Radio & iPod have clear display space
    shadowBox(0.36, 0.06, 0.28, new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.8 }), 0.06, 0.85, -0.22),
    shadowBox(0.3, 0.055, 0.24, new THREE.MeshStandardMaterial({ color: 0x1ea99f, roughness: 0.85 }), 0.08, 0.905, -0.22)
  );
  standIn('showroom', ...workTable.children);
  group.add(workTable);

  // Interactive 3D WCLUB 717 Boombox FM Radio & Classic Click-Wheel iPod Docks
  const audioProps = buildVillaAudioProps();

  // 1F Showroom Worktable (left side): Hero WCLUB Boombox Radio (grounded flush on tabletop y = 0.88)
  audioProps.radioGroup.position.set(3.74, 0.88, -0.44);
  audioProps.radioGroup.rotation.y = -0.22;
  audioProps.radioGroup.userData.navPassable = true;
  tagInteractable(audioProps.radioGroup, { action: 'radio', label: 'WCLUB 717 Studio Radio' }, interactables);
  group.add(audioProps.radioGroup);

  // 1F Showroom Worktable (right side): Classic Click-Wheel iPod on Brushed-Gold Speaker Dock
  audioProps.ipodShowroomGroup.position.set(4.56, 0.88, -0.40);
  audioProps.ipodShowroomGroup.rotation.y = -0.34;
  audioProps.ipodShowroomGroup.userData.navPassable = true;
  tagInteractable(audioProps.ipodShowroomGroup, { action: 'ipod', label: 'Biggs Classic iPod' }, interactables);
  group.add(audioProps.ipodShowroomGroup);

  // 2F Executive Studio Desk (left front): Classic Click-Wheel iPod on Dock (grounded at desk y = 4.378)
  audioProps.ipodStudioGroup.position.set(3.87, 4.378, 1.54);
  audioProps.ipodStudioGroup.rotation.y = Math.PI - 0.32;
  audioProps.ipodStudioGroup.userData.navPassable = true;
  tagInteractable(audioProps.ipodStudioGroup, { action: 'ipod', label: 'Studio Classic iPod' }, interactables);
  group.add(audioProps.ipodStudioGroup);

  // Plush Round Navy Velvet Accent Armchair with Gold Ring Base (front-right showroom lounge corner)
  const velvetChair = new THREE.Group();
  velvetChair.position.set(5.02, 0.06, 5.35);
  velvetChair.rotation.y = -2.35;
  const velvetMat = new THREE.MeshStandardMaterial({ color: 0x24344d, roughness: 0.88, metalness: 0.04 });
  const chairBase = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.45, 0.07, 20), brushedGoldMat);
  chairBase.position.y = 0.035;
  const chairSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.44, 0.34, 20), velvetMat);
  chairSeat.position.y = 0.24;
  chairSeat.castShadow = true;
  const chairBack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 0.42, 20, 1, true, Math.PI * 0.22, Math.PI * 1.56),
    new THREE.MeshStandardMaterial({ color: 0x24344d, roughness: 0.88, side: THREE.DoubleSide })
  );
  chairBack.position.y = 0.56;
  velvetChair.add(chairBase, chairSeat, chairBack);
  tagInteractable(velvetChair, { action: 'showroom', label: 'Velvet Showroom Chair' }, interactables);
  group.add(velvetChair);

  // Tailor's Dress Form Mannequin + Potted Ficus Tree (positioned cleanly clear of workTable and rack)
  const mannequin = new THREE.Group();
  mannequin.position.set(5.22, 0.06, 1.05);
  const manBase = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.04, 14), brushedGoldMat);
  manBase.position.y = 0.02;
  const manPole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.05, 10), brushedGoldMat);
  manPole.position.y = 0.54;
  const manTorso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.14, 0.62, 14),
    new THREE.MeshStandardMaterial({ color: 0x1d2028, roughness: 0.85 })
  );
  manTorso.position.y = 1.24;
  manTorso.castShadow = true;
  mannequin.add(manBase, manPole, manTorso);
  standIn('showroom', ...mannequin.children);
  tagInteractable(mannequin, { action: 'showroom', label: 'Showroom Mannequin' }, interactables);
  group.add(mannequin);

  // Potted Indoor Ficus Tree under the high end of the stairs
  const ficus = new THREE.Group();
  ficus.position.set(0.24, 0.06, -1.28); // tucked under the stairs, clear of the back door
  ficus.scale.setScalar(0.92);
  const ficusPot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.46, 14), concreteMidMat);
  ficusPot.position.y = 0.23;
  const ficusTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.9, 8), walnutMat);
  ficusTrunk.position.y = 0.78;
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b633c, roughness: 0.78 });
  const leafCoords: [number, number, number, number][] = [
    [0, 1.38, 0, 0.34],
    [0.18, 1.22, 0.12, 0.24],
    [-0.18, 1.25, -0.08, 0.26],
    [0.06, 1.56, -0.1, 0.22],
  ];
  leafCoords.forEach(([lx, ly, lz, r]) => {
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leafMat);
    crown.position.set(lx, ly, lz);
    crown.castShadow = true;
    crown.userData.navPassable = true;
    ficus.add(crown);
  });
  ficus.add(ficusPot, ficusTrunk);
  standIn('showroom', ...ficus.children);
  group.add(ficus);

  // Ground Floor Wrap-Around Glass Windows + Dark Aluminum Mullions
  // Front glass wall (z = 1.78, x from -0.4 to +5.72)
  const gfFrontGlass = new THREE.Mesh(new THREE.PlaneGeometry(6.12, 3.04), glassMat);
  gfFrontGlass.position.set(2.66, 1.62, 1.78 + DEEPER);
  cutawayWallsGroup.add(gfFrontGlass);
  frontGlassMeshes.push(gfFrontGlass);

  // Right glass wall (x = 5.74, z from -2.55 to +1.78)
  const gfRightGlass = new THREE.Mesh(new THREE.PlaneGeometry(4.33 + DEEPER, 3.04), glassMat);
  gfRightGlass.rotation.y = Math.PI / 2;
  gfRightGlass.position.set(5.74, 1.62, -0.38 + DEEPER / 2);
  cutawayWallsGroup.add(gfRightGlass);
  frontGlassMeshes.push(gfRightGlass);

  // Mullions for ground floor windows
  cutawayWallsGroup.add(
    shadowBox(6.18, 0.09, 0.1, mullionMat, 2.66, 0.08, 1.78 + DEEPER, false, false),
    shadowBox(6.18, 0.09, 0.1, mullionMat, 2.66, 3.16, 1.78 + DEEPER, false, false),
    shadowBox(0.1, 0.09, 4.4 + DEEPER, mullionMat, 5.74, 0.08, -0.38 + DEEPER / 2, false, false),
    shadowBox(0.1, 0.09, 4.4 + DEEPER, mullionMat, 5.74, 3.16, -0.38 + DEEPER / 2, false, false)
  );
  [-0.4, 1.15, 2.68, 4.2, 5.74].forEach((mx) => {
    cutawayWallsGroup.add(shadowBox(0.085, 3.16, 0.1, mullionMat, mx, 1.62, 1.78 + DEEPER));
  });
  [-2.52, -0.46, 1.6, 3.66, 5.72, 1.78 + DEEPER].forEach((mz) => {
    cutawayWallsGroup.add(shadowBox(0.1, 3.16, 0.085, mullionMat, 5.74, 1.62, mz));
  });

  // =========================================================
  // 4. THE STAIRS UP TO THE LOFT, wide enough to pass somebody on
  // =========================================================
  const stairwayConfig = { xCenter: STAIRS.x, bottomZ: STAIRS.foot, topZ: STAIRS.head, bottomY: 0.06, topY: 3.56 };
  const stairGroup = new THREE.Group();
  const stepCount = 16;
  const rise = (stairwayConfig.topY - stairwayConfig.bottomY) / stepCount;
  const going = (STAIRS.foot - STAIRS.head) / stepCount;
  const side = STAIRS.wide / 2;
  const stairGlassMat = new THREE.MeshStandardMaterial({ color: 0xdfecee, roughness: 0.04, transparent: true, opacity: 0.12, envMapIntensity: 0.4, depthWrite: false });
  // Thick tiger-epoxy treads matching the museum & showroom floor, each with a warm light tucked under its front
  const tigerFloorMat = createSolidTigerEpoxyFloor();
  for (let i = 0; i < stepCount; i++) {
    const top = stairwayConfig.bottomY + rise * (i + 0.5);
    const z = STAIRS.foot - going * (i + 0.5);
    stairGroup.add(
      shadowBox(STAIRS.wide, 0.085, going + 0.05, tigerFloorMat, STAIRS.x, top - 0.0425, z),
      shadowBox(STAIRS.wide - 0.12, 0.01, 0.022, warmGlowMat, STAIRS.x, top - 0.09, z + going / 2 - 0.02, false, false)
    );
  }
  const stairLen = Math.hypot(STAIRS.foot - STAIRS.head, stairwayConfig.topY - stairwayConfig.bottomY);
  const stairPitch = Math.atan2(stairwayConfig.topY - stairwayConfig.bottomY, STAIRS.foot - STAIRS.head);
  /** Something running up alongside the stairs, from the bottom to that far up them */
  const alongStairs = (w: number, h: number, mat: THREE.Material, x: number, over: number, upTo = 1, to: THREE.Object3D = stairGroup) => {
    const mesh = shadowBox(w, h, stairLen * upTo, mat, x, THREE.MathUtils.lerp(stairwayConfig.bottomY, stairwayConfig.topY, upTo / 2) + over, THREE.MathUtils.lerp(STAIRS.foot, STAIRS.head, upTo / 2));
    mesh.rotation.x = stairPitch;
    to.add(mesh);
    return mesh;
  };
  // One steel spine down the middle holds them up
  alongStairs(0.17, 0.2, mullionMat, STAIRS.x, -0.24);
  // Clear glass and a slim gold rail on the open side. They stop under the loft's floor, so nothing's in front of the
  // calendar, the tour map or the dates on the wall upstairs
  const RAIL_TO = 0.72;
  const railX = STAIRS.x + side + 0.02;
  const rail = new THREE.Group();
  alongStairs(0.014, 0.7, stairGlassMat, railX, 0.4, RAIL_TO, rail).castShadow = false;
  alongStairs(0.028, 0.028, brushedGoldMat, railX, 0.8, RAIL_TO, rail);
  const upStairs = (t: number, over: number) =>
    new THREE.Vector3(railX, THREE.MathUtils.lerp(stairwayConfig.bottomY, stairwayConfig.topY, t) + over, THREE.MathUtils.lerp(STAIRS.foot, STAIRS.head, t));
  [0.02, RAIL_TO - 0.01].forEach((t) => {
    const { x, y, z } = upStairs(t, 0.38);
    rail.add(shadowBox(0.026, 0.84, 0.026, brushedGoldMat, x, y, z));
  });
  stairGroup.add(rail);
  const stairRail = { group: rail, foot: upStairs(0, 0.8), end: upStairs(RAIL_TO, 0.8) };
  // Along the wall, a line of light to go up by
  alongStairs(0.012, 0.022, warmGlowMat, -0.535, 0.62, RAIL_TO).castShadow = false;
  group.add(stairGroup);

  // =========================================================
  // 5. MID-LEVEL CONCRETE SLAB (y = 3.20 .. 3.55) WITH STAIRWELL CUTOUT
  // =========================================================
  const slab = (r: Rect) => shadowBox(r.x1 - r.x0, 0.35, r.z1 - r.z0, concreteLightMat, (r.x0 + r.x1) / 2, 3.375, (r.z0 + r.z1) / 2);
  // Left wing, over the hall and the man cave. The museum floor is see-through
  // glass, so the slab is cut out under it and the studio shows through.
  [
    { x0: -7.12, x1: -0.32, z0: -3.85, z1: GARAGE.z0 },
    { x0: -6.62, x1: -0.32, z0: GARAGE.z0, z1: 2.05 + DEEPER },
  ]
    .flatMap((r) => around(r, { ...TALL_HALL, x0: -7.2 }))
    .flatMap((r) => around(r, STAIRWELL))
    .flatMap((r) => around(r, { x0: -6.77, x1: -3.47, z0: -3.675, z1: 0.975 }))
    .flatMap((r) => around(r, { x0: -3.515, x1: -0.765, z0: -3.675, z1: 5.675 }))
    .forEach((r) => {
      group.add(slab(r));
      // Tiger-epoxy skin on the slab top, matching the museum and loft floors
      group.add(shadowBox(r.x1 - r.x0, 0.04, r.z1 - r.z0, tigerFloorMat, (r.x0 + r.x1) / 2, 3.57, (r.z0 + r.z1) / 2, false, true));
    });
  // Right wing, over the shop
  // Cut out under Biggs's room like the museum's, so the showroom shows through its glass floor
  around({ x0: -0.32, x1: 6.08, z0: -3.85, z1: 2.1 + DEEPER }, STAIRWELL)
    .flatMap((r) => around(r, { x0: -0.2, x1: 5.68, z0: -3.64, z1: 1.68 + DEEPER }))
    .forEach((r) => group.add(slab(r)));
  // The W Club Biggs logo sign over the shopfront glass, fixed to the ledge between floors
  const storefrontSign = buildStorefrontSign();
  storefrontSign.position.set(2.95, 3.5, 2.32 + DEEPER);
  cutawayWallsGroup.add(storefrontSign);
  group.add(buildBrandDecor());
  const adSpaces = buildAdSpaces({ metal: mullionMat, gold: brushedGoldMat, concrete: concreteMidMat, glow: warmGlowMat });
  adSpaces.spaces.forEach(({ id, label, object }) => {
    object.userData.navPassable = true;
    tagInteractable(object, { action: 'ad', label, to: id }, interactables);
  });
  cutawayRoofGroup.add(adSpaces.billboard);
  group.add(adSpaces.others);

  // At the curb, clear of the shop window and the cars
  const mailbox = buildMailbox({ metal: mullionMat, gold: brushedGoldMat, concrete: concreteMidMat });
  mailbox.group.position.set(2.5, 0.03, 5.55 + DEEPER);
  mailbox.group.rotation.y = -0.3;
  mailbox.group.userData.navPassable = true;
  tagInteractable(mailbox.group, { action: 'mailbox', label: 'Newsletter Mailbox' }, interactables);
  group.add(mailbox.group);

  const entryHall = buildEntryHall({ black: mullionMat, gold: brushedGoldMat, glow: warmGlowMat, plaster: interiorWallMat, floor: marble.checked });
  const wallpaper = buildWallpaper();
  cutawayWallsGroup.add(wallpaper.shell);
  group.add(wallpaper.hall); // its wall stays up in the cut-away, so the paper does too
  tagInteractable(entryHall.door, { action: 'frontDoor', label: 'Front door' }, interactables);
  const frontRooms = buildFrontRooms();
  const globe = buildTourGlobe();
  tagInteractable(globe.group, { action: 'globe', label: 'Tour globe' }, interactables);
  const shopClock = buildShopClock();
  tagInteractable(shopClock.group, { action: 'clock', label: 'Shop clock' }, interactables);
  group.add(entryHall.group, frontRooms.group, globe.group, shopClock.group);
  const closet = buildCloset();
  tagInteractable(closet.mirror, { action: 'showroom', label: 'Closet mirror' }, interactables);
  tagInteractable(closet.rail.group, { action: 'showroom', label: 'Closet clothes' }, interactables);
  group.add(closet.group);
  cutawayRoofGroup.add(frontRooms.overhead);
  const roofDeck = buildRoofDeck();
  tagInteractable(roofDeck.steps, { action: 'roof', label: 'Steps to the roof deck' }, interactables);
  tagInteractable(roofDeck.sofa, { action: 'roof', label: 'Roof deck' }, interactables);
  tagInteractable(roofDeck.ledge, { action: 'roof', label: 'Roof ledge' }, interactables);
  tagInteractable(roofDeck.bar, { action: 'bar', label: 'Hydration bar' }, interactables);
  tagInteractable(roofDeck.pond, { action: 'roof', label: 'Roof glass floor' }, interactables); // sheet raycast is off, so it never shields taps below
  tagInteractable(roofDeck.aquarium, { action: 'feed', label: 'Staircase fish tank' }, interactables);
  const telescope = buildTelescope();
  tagInteractable(telescope, { action: 'city', label: 'Telescope' }, interactables);
  cutawayRoofGroup.add(telescope);
  group.add(roofDeck.steps);
  cutawayRoofGroup.add(roofDeck.top);
  // The trap door by the ledge and the fun slide under it, down to the cereal bowl.
  // The chute stays with the house in cutaway view; the door goes with the roof.
  const funSlide = buildFunSlide();
  tagInteractable(funSlide.trap, { action: 'slide', label: 'Trap door slide' }, interactables);
  group.add(funSlide.group);
  cutawayRoofGroup.add(funSlide.trap);

  const bitcoinBoard = buildBitcoinBoard({ metal: mullionMat, gold: brushedGoldMat, concrete: concreteMidMat });
  bitcoinBoard.group.userData.navPassable = true;
  tagInteractable(bitcoinBoard.group, { action: 'bitcoin', label: 'Bitcoin Billboard' }, interactables);
  group.add(bitcoinBoard.group);

  // Crisp cantilevered concrete eyebrow trim along front & right edges (IMG_4312!)
  group.add(
    shadowBox(10.0, 0.14, 0.28, concreteLightMat, 1.15, 3.34, 2.02 + DEEPER),
    shadowBox(0.28, 0.14, 6.0 + DEEPER, concreteLightMat, 6.08, 3.34, -0.88 + DEEPER / 2),
    // Recessed warm LED architectural under-slab cove strips tucked beneath the eyebrow
    shadowBox(9.6, 0.022, 0.05, mullionMat, 1.15, 3.268, 2.01 + DEEPER, false, false),
    shadowBox(9.5, 0.016, 0.032, warmGlowMat, 1.15, 3.258, 2.01 + DEEPER, false, false),
    shadowBox(0.05, 0.022, 5.7 + DEEPER, mullionMat, 6.05, 3.268, -0.88 + DEEPER / 2, false, false),
    shadowBox(0.032, 0.016, 5.6 + DEEPER, warmGlowMat, 6.05, 3.258, -0.88 + DEEPER / 2, false, false)
  );

  // =========================================================
  // 6. UPPER FLOOR STRUCTURE & BALCONY (y = 3.55 .. 6.60)
  // =========================================================
  // Upper-left wing: the photo & video museum, with the balcony recessed in front of its right half
  const videoReel = createVideoReel();
  const videoCovers = createVideoCovers();
  const museum = buildMuseum(
    {
      concrete: concreteMidMat,
      black: mullionMat,
      gold: brushedGoldMat,
      oak: marble.white,
      walnut: walnutMat,
      glass: glassMat,
    },
    videoCovers,
    videoReel
  );
  museum.exhibits.forEach(({ object, label }) =>
    tagInteractable(object, { action: 'exhibit', label, to: 'media' }, interactables)
  );
  museum.benches.forEach(({ object, label, zone }) =>
    tagInteractable(object, { action: 'museumBench', label, to: zone }, interactables)
  );
  // Nothing to see: it's what the museum's floating icon opens, bringing Biggs into the museum
  const gallery = new THREE.Object3D();
  tagInteractable(gallery, { action: 'exhibit', label: 'Museum', to: 'media' }, interactables);
  const library = buildLibrary();
  tagInteractable(library.group, { action: 'library', label: 'Library' }, interactables);
  group.add(museum.group, gallery, library.group);
  const cornerTv = buildCornerTv({ black: mullionMat, metal: darkMetalMat }, videoCovers, videoReel);
  tagInteractable(cornerTv.group, { action: 'tv', label: 'Shop TVs', to: 'media' }, interactables);
  tagInteractable(cornerTv.rooms.museum, { action: 'tv', label: 'Museum TV', to: 'museum' }, interactables);
  tagInteractable(cornerTv.rooms.loft, { action: 'tv', label: 'His room TV', to: 'loft' }, interactables);
  tagInteractable(cornerTv.rooms.cave, { action: 'tv', label: 'Man cave TV', to: 'cave' }, interactables);
  group.add(cornerTv.group, ...Object.values(cornerTv.rooms));
  cornerTv.setAd(adSpaces.tvAd);
  const studio = buildUgcStudio(
    {
      concrete: concreteMidMat,
      black: mullionMat,
      gold: brushedGoldMat,
      chrome: chromeMat,
      walnut: walnutMat,
      glass: glassMat,
      glow: warmGlowMat,
      floor: tigerFloorMat,
    },
    videoReel
  );
  studio.sets.forEach(({ object, set, label }) =>
    tagInteractable(object, { action: 'studio', label, to: set }, interactables)
  );
  group.add(studio.group);
  const backyard = buildBackyard();
  tagInteractable(backyard.door, { action: 'yard', label: BACK_DOOR }, interactables);
  tagInteractable(backyard.gate, { action: 'yard', label: SQUAD_BATTLE }, interactables);
  backyard.patio.spots.forEach(({ object, set, label }) =>
    tagInteractable(object, { action: 'patio', label, to: set }, interactables)
  );
  tagInteractable(cornerTv.outside, { action: 'patio', label: 'Riverside TV', to: 'tv' }, interactables);
  group.add(backyard.group, cornerTv.outside);
  cutawayWallsGroup.add(backyard.facade);
  // Concrete side cheek wall framing balcony & upstairs glass
  cutawayWallsGroup.add(shadowBox(0.68, 3.05, 0.95, concreteMidMat, -0.7, 5.08, 1.48 + DEEPER));
  // Frameless glass balcony balustrade (matching IMG_4312!)
  const balconyRail = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.98, 0.05), balconyGlassMat);
  balconyRail.position.set(-2.35, 4.06, 1.72 + DEEPER);
  cutawayWallsGroup.add(balconyRail);
  group.add(shadowBox(2.86, 0.05, 0.08, chromeMat, -2.35, 3.58, 1.72 + DEEPER, false, false));

  // Upper Floor Interior Walls (Back wall + left divider wall + right-back pillar)
  cutawayWallsGroup.add(
    ...wallPieces({ x0: -0.64, x1: 5.84, y0: 3.555, y1: 6.605 }, [BACK_WINDOWS.landing]).map((p) =>
      shadowBox(p.x1 - p.x0, p.y1 - p.y0, 0.26, interiorWallMat, (p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, -3.76)
    ),
    // Left divider wall, with a doorway to the museum at the back and a big
    // clear glass section (z 0.1..2.3) so the museum looks straight at the
    // staircase tank's west face from anywhere along the gallery
    shadowBox(0.24, 3.05, 0.1 - LANDING_WAY.z1, interiorWallMat, -0.68, 5.08, (0.1 + LANDING_WAY.z1) / 2),
    shadowBox(0.24, 3.05, LANDING_DOORWAY.z0 - 2.3, interiorWallMat, -0.68, 5.08, (LANDING_DOORWAY.z0 + 2.3) / 2),
    shadowBox(0.24, 4.15 - 3.555, 2.3 - 0.1, interiorWallMat, -0.68, (3.555 + 4.15) / 2, (0.1 + 2.3) / 2),
    shadowBox(0.24, 6.605 - 6.25, 2.3 - 0.1, interiorWallMat, -0.68, (6.25 + 6.605) / 2, (0.1 + 2.3) / 2),
    shadowBox(0.24, 3.05, 1.6 + DEEPER - LANDING_DOORWAY.z1, interiorWallMat, -0.68, 5.08, (1.6 + DEEPER + LANDING_DOORWAY.z1) / 2),
    shadowBox(0.24, 0.72, LANDING_DOORWAY.z1 - LANDING_DOORWAY.z0, interiorWallMat, -0.68, 6.245, (LANDING_DOORWAY.z0 + LANDING_DOORWAY.z1) / 2),
    shadowBox(0.24, 0.86, 3.8 + LANDING_WAY.z1, interiorWallMat, -0.68, 6.175, (LANDING_WAY.z1 - 3.8) / 2),
    shadowBox(0.32, 3.05, 1.25, concreteMidMat, 5.76, 5.08, -3.15)
  );
  sightWindow('x', -0.68, 0.1, 2.3, 4.15, 6.25, 'museum to staircase tank sightline glass');
  // The backing under Biggs's room floor: the same pour sampled a few
  // metres over and darker (createEpoxyFloorBacking), top at y = 3.57.
  // It used to be the plain pour flush under the sheet, pattern aligned,
  // which cancelled the see-through out and read as solid
  // Biggs's room floor, the museum floor exactly: the same see-through sheet
  // with the strong tiger print, nothing under it but the room below.
  // Same top he has always walked on; the walk-in closet sits on it too.
around({ x0: -0.39, x1: 5.8, z0: -3.76, z1: 1.8 + DEEPER }, STAIRWELL)
    // Cut out for the clear glass floor section the staircase tank is built
    // into: under its low segment and beside it, so the showroom below sees
    // the fish through its ceiling and Biggs's room sees down beside the tank
    .flatMap((r) => around(r, { x0: 0.57, x1: 1.75, z0: 1.82, z1: 4.6 }))
    .forEach((r) => {
      // Single faces each way, never one transparent box (glitch)
      const top = sheetPlane(r.x1 - r.x0, r.z1 - r.z0, createEpoxyTigerFloor(), (r.x0 + r.x1) / 2, 3.603, (r.z0 + r.z1) / 2, false, 2);
      top.name = "Biggs's room and closet floor, see-through epoxy tiger";
      const under = sheetPlane(r.x1 - r.x0, r.z1 - r.z0, createEpoxyTigerFloor(), (r.x0 + r.x1) / 2, 3.553, (r.z0 + r.z1) / 2, true, 2);
      under.name = "Showroom ceiling, see-through epoxy tiger";
      group.add(top, under);
    });
  sightFloor(0.57, 1.75, 1.82, 4.6, 3.578, 'clear glass floor section under staircase tank, showroom ceiling sightline');
  // Low glass round the stairwell, open at the back where the stairs come up. From across the room everything on the
  // wall behind it is above it
  const guard = (w: number, d: number, x: number, z: number) => {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(w, 0.42, d), stairGlassMat);
    pane.position.set(x, 3.81, z);
    group.add(pane, shadowBox(w + 0.03, 0.035, d + 0.03, mullionMat, x, 3.612, z));
  };
  guard(0.024, STAIRWELL.z1 - STAIRWELL.z0, STAIRWELL.x1, (STAIRWELL.z0 + STAIRWELL.z1) / 2);
  guard(STAIRWELL.x1 - STAIRWELL.x0, 0.024, (STAIRWELL.x0 + STAIRWELL.x1) / 2, STAIRWELL.z1);

  // Structural white cylindrical corner column upstairs (IMG_4312!)
  const ufCornerCol = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 3.05, 20),
    concreteLightMat
  );
  ufCornerCol.position.set(5.36, 5.08, 1.42 + DEEPER);
  ufCornerCol.castShadow = true;
  cutawayWallsGroup.add(ufCornerCol);

  // =========================================================
  // 7. UPPER FLOOR FURNITURE — STUDIO DESK, CHAIR, SOFA, BED, ART
  // =========================================================

  // 7A. Executive Studio Desk + Monitor + Tufted Leather Swivel Chair + Circular Halo Pendant Lamp (IMG_4312!)
  const deskGroup = new THREE.Group();
  deskGroup.position.set(4.40, 3.6, 1.72);
  // Desk slab & side legs
  deskGroup.add(
    shadowBox(1.55, 0.075, 0.72, walnutMat, 0, 0.74, 0),
    shadowBox(0.06, 0.72, 0.64, mullionMat, -0.7, 0.36, 0),
    shadowBox(0.06, 0.72, 0.64, mullionMat, 0.7, 0.36, 0),
    shadowBox(1.32, 0.28, 0.04, walnutMat, 0, 0.55, 0.28)
  );
  // Glowing Studio PC Widescreen Monitor displaying WClubBiggs VIP Social + brushed-gold trim + keyboard + speakers
  const monitorMat = new THREE.MeshStandardMaterial({
    map: textures.monitorScreen,
    emissive: 0x269aa6,
    emissiveMap: textures.monitorScreen,
    emissiveIntensity: 1.05,
    roughness: 0.16,
  });
  const monitorHousing = shadowBox(0.94, 0.52, 0.04, mullionMat, 0, 1.11, 0.15);
  const monitorTrim = shadowBox(0.955, 0.018, 0.044, brushedGoldMat, 0, 0.855, 0.15);
  const monitorPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.46), monitorMat);
  monitorPlane.position.set(0, 1.115, 0.128);
  monitorPlane.rotation.y = Math.PI;
  const monitorStand = shadowBox(0.085, 0.18, 0.06, chromeMat, 0, 0.86, 0.17);
  const monitorBase = shadowBox(0.28, 0.016, 0.16, chromeMat, 0, 0.782, 0.15);
  const keyboard = shadowBox(0.44, 0.025, 0.15, mullionMat, 0, 0.79, -0.1);
  const mouse = shadowBox(0.06, 0.02, 0.1, mullionMat, 0.31, 0.788, -0.1);
  // Pair of compact studio speakers flanking monitor
  [-0.63, 0.63].forEach((sx) => {
    deskGroup.add(
      shadowBox(0.18, 0.26, 0.18, mullionMat, sx, 0.91, 0.12),
      new THREE.Mesh(
        new THREE.CircleGeometry(0.055, 12),
        new THREE.MeshStandardMaterial({ color: 0xd8b15a, roughness: 0.4, metalness: 0.5 })
      )
    );
    const woofer = deskGroup.children[deskGroup.children.length - 1];
    woofer.position.set(sx, 0.87, 0.028);
    woofer.rotation.y = Math.PI;
  });
  const deskShapes = [...deskGroup.children, keyboard, mouse];
  deskGroup.add(monitorHousing, monitorTrim, monitorPlane, monitorStand, monitorBase, keyboard, mouse);
  tagInteractable(deskGroup, { action: 'pc', label: 'Biggs Studio PC · WClubBiggs VIP' }, interactables);
  group.add(deskGroup);

  // Biggs's Book Me folder on a little gold stand beside the PC, turned to his chair
  const bookingStand = new THREE.Group();
  bookingStand.position.set(4.98, 4.378, 1.54);
  bookingStand.rotation.y = Math.PI + 0.42;
  bookingStand.scale.setScalar(0.82);
  const bookingFolder = buildBookingFolder();
  bookingFolder.position.set(0, 0.25, 0);
  bookingFolder.rotation.x = -0.14;
  bookingStand.add(
    bookingFolder,
    shadowBox(0.26, 0.014, 0.16, brushedGoldMat, 0, 0.007, 0),
    shadowBox(0.26, 0.03, 0.014, brushedGoldMat, 0, 0.02, 0.066)
  );
  bookingStand.userData.navPassable = true;
  tagInteractable(bookingStand, { action: 'booking', label: 'Booking folder' }, interactables);
  group.add(bookingStand);

  // Plush Tufted Dark Espresso Leather Executive Swivel Chair (exact silhouette from IMG_4312!)
  const execChair = new THREE.Group();
  execChair.position.set(4.40, 3.6, 1.06);
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x2a2421, roughness: 0.45, metalness: 0.12 });
  // 5-star caster base
  for (let l = 0; l < 5; l++) {
    const a = (l / 5) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 0.34), chromeMat);
    leg.position.set(Math.sin(a) * 0.16, 0.07, Math.cos(a) * 0.16);
    leg.rotation.y = a;
    execChair.add(leg);
  }
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.34, 12), chromeMat);
  stem.position.y = 0.24;
  // Seat cushion + ribbed tufted tall backrest + curved chrome armrests
  const seat = shadowBox(0.56, 0.11, 0.54, leatherMat, 0, 0.44, 0);
  const backrestLower = shadowBox(0.54, 0.26, 0.12, leatherMat, 0, 0.64, -0.22);
  const backrestMid = shadowBox(0.54, 0.26, 0.12, leatherMat, 0, 0.89, -0.24);
  const headrest = shadowBox(0.46, 0.2, 0.11, leatherMat, 0, 1.11, -0.25);
  const armL = shadowBox(0.055, 0.24, 0.38, chromeMat, -0.29, 0.58, -0.02);
  const armR = shadowBox(0.055, 0.24, 0.38, chromeMat, 0.29, 0.58, -0.02);
  execChair.add(stem, seat, backrestLower, backrestMid, headrest, armL, armR);
  tagInteractable(execChair, { action: 'pc', label: 'Biggs Studio PC · WClubBiggs VIP' }, interactables);
  group.add(execChair);

  // Suspended Circular Halo Ring Pendant Lamp right over the desk (signature detail in IMG_4312!)
  const haloPendant = new THREE.Group();
  haloPendant.position.set(4.40, 5.56, 1.68);
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1.02, 8), chromeMat);
  wire.position.y = 0.51;
  const ringBody = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.025, 12, 32), brushedGoldMat);
  ringBody.rotation.x = Math.PI / 2;
  const ringGlow = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.018, 10, 32), warmGlowMat);
  ringGlow.rotation.x = Math.PI / 2;
  ringGlow.position.y = -0.018;
  haloPendant.add(wire, ringBody, ringGlow);
  cutawayRoofGroup.add(haloPendant);

  // 7B. Cozy Modern Linen Sofa + Plush Rug + Low Travertine Coffee Table (Center-Back)
  const loungeGroup = new THREE.Group();
  loungeGroup.position.set(3.4, 3.6, -0.88);
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0xf1ece3, roughness: 0.9 });
  const tealPillowMat = new THREE.MeshStandardMaterial({ color: 0x1ea99f, roughness: 0.85 });
  const rustPillowMat = new THREE.MeshStandardMaterial({ color: 0xc25d42, roughness: 0.85 });
  loungeGroup.add(
    // Sofa base & cushions
    shadowBox(1.88, 0.24, 0.82, walnutMat, 0, 0.14, 0),
    shadowBox(0.86, 0.16, 0.72, sofaMat, -0.44, 0.34, 0.03),
    shadowBox(0.86, 0.16, 0.72, sofaMat, 0.44, 0.34, 0.03),
    shadowBox(1.88, 0.52, 0.18, sofaMat, 0, 0.52, -0.34),
    shadowBox(0.18, 0.42, 0.82, sofaMat, -0.88, 0.42, 0),
    shadowBox(0.18, 0.42, 0.82, sofaMat, 0.88, 0.42, 0),
    // Accent pillows
    shadowBox(0.32, 0.28, 0.11, tealPillowMat, -0.62, 0.54, -0.18),
    shadowBox(0.3, 0.26, 0.11, rustPillowMat, 0.64, 0.53, -0.18),
    // Low sculptural travertine coffee table
    shadowBox(1.02, 0.06, 0.52, concreteLightMat, 0, 0.32, 0.92),
    shadowBox(0.2, 0.28, 0.24, concreteMidMat, -0.28, 0.15, 0.92),
    shadowBox(0.2, 0.28, 0.24, concreteMidMat, 0.28, 0.15, 0.92)
  );
  tagInteractable(loungeGroup, { action: 'lounge', label: 'Loft Sofa Lounge' }, interactables);
  group.add(loungeGroup);

  // 7C. Minimalist Platform Loft Bed (Back-Right Sleeping Alcove, x = 4.52, z = -2.62)
  const bedGroup = new THREE.Group();
  bedGroup.position.set(4.52, 3.6, -2.62);
  const beddingWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf7f5f0, roughness: 0.92 });
  const throwTealMat = new THREE.MeshStandardMaterial({ color: 0x1a7f86, roughness: 0.88 });
  bedGroup.add(
    // Walnut platform frame + upholstered headboard
    shadowBox(1.75, 0.18, 1.92, walnutMat, 0, 0.1, 0),
    shadowBox(1.82, 0.94, 0.12, new THREE.MeshStandardMaterial({ color: 0xd8d1c5, roughness: 0.9 }), 0, 0.52, -0.94),
    // Crisp mattress & duvet
    shadowBox(1.62, 0.22, 1.8, beddingWhiteMat, 0, 0.29, 0.02),
    // Folded teal accent throw blanket at foot of bed
    shadowBox(1.64, 0.06, 0.55, throwTealMat, 0, 0.41, 0.62),
    // Two soft pillows
    shadowBox(0.64, 0.14, 0.36, beddingWhiteMat, -0.38, 0.46, -0.64),
    shadowBox(0.64, 0.14, 0.36, beddingWhiteMat, 0.38, 0.46, -0.64),
    // Bedside floating nightstand + warm glowing globe lamp
    shadowBox(0.4, 0.16, 0.38, walnutMat, -1.12, 0.32, -0.72)
  );
  const bedShapes = [...bedGroup.children];
  const bedLampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.12, 12), brushedGoldMat);
  bedLampBase.position.set(-1.12, 0.46, -0.72);
  const bedLampGlobe = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), warmGlowMat);
  bedLampGlobe.position.set(-1.12, 0.58, -0.72);
  bedGroup.add(bedLampBase, bedLampGlobe);
  tagInteractable(bedGroup, { action: 'sleep', label: 'Loft Platform Bed' }, interactables);
  group.add(bedGroup);

  // Page 28 as a collectible action figure, on a shelf over the bedside table
  const actionFigure = buildActionFigure();
  actionFigure.position.set(3.28, 4.52, -3.44);
  group.add(actionFigure);

  // The bed ceiling mirror: one of Mike's four house mirrors, real reflection
  // looking down at the bed. It goes with the roof in cutaway view.
  const bedMirrorGroup = new THREE.Group();
  bedMirrorGroup.position.set(4.52, 6.575, -2.62);
  const bedMirrorGlow = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.03, 2.02), warmGlowMat);
  bedMirrorGlow.position.y = 0.012;
  const bedMirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.05, 1.92), brushedGoldMat);
  const bedMirrorGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.58, 1.78),
    new THREE.MeshStandardMaterial({ color: 0xdfeaf0, roughness: 0.05, metalness: 0.9 })
  );
  bedMirrorGlass.rotation.x = Math.PI / 2; // front (+z) faces down at the bed
  bedMirrorGlass.position.y = -0.028;
  bedMirrorGroup.add(bedMirrorGlow, bedMirrorFrame, bedMirrorGlass);
  bedMirrorGroup.userData.navPassable = true;
  tagInteractable(bedMirrorGroup, { action: 'sleep', label: 'Bed ceiling mirror' }, interactables);
  cutawayRoofGroup.add(bedMirrorGroup);

  // 7D. Back-Left Credenza, with Biggs's bio and socials on the wall above it
  group.add(shadowBox(1.65, 0.68, 0.44, walnutMat, 2.05, 3.94, -3.38));
  const bioWall = buildBioWall(brushedGoldMat);
  bioWall.group.position.set(2.2, 5.36, -3.62);
  bioWall.group.userData.navPassable = true;
  tagInteractable(bioWall.bioSign, { action: 'page', label: 'Artist Bio', to: 'bio' }, interactables);
  bioWall.plaques.forEach(({ object, name, href }) =>
    tagInteractable(object, { action: 'link', label: name, to: href }, interactables)
  );
  group.add(bioWall.group);

  // His Live Calendar and tour map, on the open east wall of his loft beside his desk (reachable on foot)
  const scheduleWall = buildScheduleWall(mullionMat);
  scheduleWall.group.position.set(SCHEDULE_WALL.x, SCHEDULE_WALL.y, SCHEDULE_WALL.z);
  scheduleWall.group.rotation.y = -Math.PI / 2;
  scheduleWall.group.userData.navPassable = true;
  tagInteractable(scheduleWall.calendar, { action: 'schedule', label: 'Live Calendar', to: 'calendar' }, interactables);
  tagInteractable(scheduleWall.map, { action: 'schedule', label: 'Tour Map', to: 'map' }, interactables);
  group.add(scheduleWall.group);

  // Sheer floor-to-ceiling cream curtains framing left of upstairs window (IMG_4312!)
  const curtainMat = new THREE.MeshStandardMaterial({
    color: 0xf0ebe1,
    roughness: 0.92,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  for (let f = 0; f < 4; f++) {
    const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.94, 8), curtainMat);
    fold.position.set(-0.24 + f * 0.13, 5.08, 1.62 + DEEPER);
    cutawayWallsGroup.add(fold);
  }

  // Clickable Window Overlook Hot-Spot Plate (invisible subtle floor pad)
  const windowSpot = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.08, 1.0),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  windowSpot.position.set(2.2, 3.64, 1.12 + DEEPER);
  tagInteractable(windowSpot, { action: 'window', label: 'Floor-to-Ceiling Window View' }, interactables);
  group.add(windowSpot);

  // Upper Floor Wrap-Around Glass Windows + Dark Aluminum Mullions
  const ufFrontGlass = new THREE.Mesh(new THREE.PlaneGeometry(6.12, 2.92), glassMat);
  ufFrontGlass.position.set(2.66, 5.08, 1.78 + DEEPER);
  cutawayWallsGroup.add(ufFrontGlass);
  frontGlassMeshes.push(ufFrontGlass);

  const ufRightGlass = new THREE.Mesh(new THREE.PlaneGeometry(4.33 + DEEPER, 2.92), glassMat);
  ufRightGlass.rotation.y = Math.PI / 2;
  ufRightGlass.position.set(5.74, 5.08, -0.38 + DEEPER / 2);
  cutawayWallsGroup.add(ufRightGlass);
  frontGlassMeshes.push(ufRightGlass);

  // Upper Floor Mullions (exact 3-bay front rhythm from IMG_4312!)
  cutawayWallsGroup.add(
    shadowBox(6.18, 0.09, 0.1, mullionMat, 2.66, 3.6, 1.78 + DEEPER, false, false),
    shadowBox(6.18, 0.09, 0.1, mullionMat, 2.66, 6.56, 1.78 + DEEPER, false, false),
    shadowBox(0.1, 0.09, 4.4 + DEEPER, mullionMat, 5.74, 3.6, -0.38 + DEEPER / 2, false, false),
    shadowBox(0.1, 0.09, 4.4 + DEEPER, mullionMat, 5.74, 6.56, -0.38 + DEEPER / 2, false, false)
  );
  [-0.4, 1.15, 2.68, 4.2, 5.74].forEach((mx) => {
    cutawayWallsGroup.add(shadowBox(0.085, 3.04, 0.1, mullionMat, mx, 5.08, 1.78 + DEEPER));
  });
  [-2.52, -0.46, 1.6, 3.66, 5.72, 1.78 + DEEPER].forEach((mz) => {
    cutawayWallsGroup.add(shadowBox(0.1, 3.04, 0.085, mullionMat, 5.74, 5.08, mz));
  });

  // =========================================================
  // 8. CANTILEVERED PARAPET ROOF SLAB (CUTAWAY-TOGGLEABLE)
  // =========================================================
  const roofMembraneMat = new THREE.MeshStandardMaterial({
    color: 0xc8c5be,
    map: textures.concrete,
    bumpMap: textures.concreteBump,
    bumpScale: 0.012,
    roughness: 0.92,
    metalness: 0.02,
  });
  cutawayRoofGroup.add(
    // With a hatch in it for the steps up to the deck
    ...around({ x0: -3.955, x1: 6.195, z0: -3.995, z1: 2.355 + DEEPER }, ROOF.hatch)
      .flatMap((r) => around(r, { x0: TRAP_DOOR.x - TRAP_DOOR.half, x1: TRAP_DOOR.x + TRAP_DOOR.half, z0: TRAP_DOOR.z - TRAP_DOOR.half, z1: TRAP_DOOR.z + TRAP_DOOR.half }))
      // Cut out under the WHOLE rooftop deck: the entire floor is
      // see-through glass over Biggs's room (Mike: whole floor)
      .flatMap((r) => around(r, ROOF.deck))
      // And over the staircase tank's top segment west of the deck: it is
      // built into the roof floor, clear glass over it (below)
      .flatMap((r) => around(r, { x0: 0.57, x1: 1.78, z0: -1.01, z1: 1.78 }))
      .map((r) =>
      shadowBox(r.x1 - r.x0, 0.48, r.z1 - r.z0, concreteLightMat, (r.x0 + r.x1) / 2, 6.84, (r.z0 + r.z1) / 2)
    ),
    ...around({ x0: -3.73, x1: 5.97, z0: -3.77, z1: 2.13 + DEEPER }, ROOF.hatch)
      .flatMap((r) => around(r, { x0: TRAP_DOOR.x - TRAP_DOOR.half, x1: TRAP_DOOR.x + TRAP_DOOR.half, z0: TRAP_DOOR.z - TRAP_DOOR.half, z1: TRAP_DOOR.z + TRAP_DOOR.half }))
      .flatMap((r) => around(r, ROOF.deck))
      .flatMap((r) => around(r, { x0: 0.57, x1: 1.78, z0: -1.01, z1: 1.78 }))
      .map((r) =>
      shadowBox(r.x1 - r.x0, 0.05, r.z1 - r.z0, roofMembraneMat, (r.x0 + r.x1) / 2, 7.1, (r.z0 + r.z1) / 2, false, true)
    ),
    shadowBox(3.45, 0.34, 5.15 + DEEPER, concreteMidMat, -5.2, 6.72, -1.42 + DEEPER / 2),
    // Parapet coping in light concrete (Mike: no black borders on the roof)
    shadowBox(10.22, 0.08, 0.14, concreteLightMat, 1.12, 7.12, 2.31 + DEEPER, false, false),
    shadowBox(10.22, 0.08, 0.14, concreteLightMat, 1.12, 7.12, -3.95, false, false),
    shadowBox(0.14, 0.08, 6.4 + DEEPER, concreteLightMat, 6.16, 7.12, -0.82 + DEEPER / 2, false, false),
    shadowBox(0.14, 0.08, 6.4 + DEEPER, concreteLightMat, -3.92, 7.12, -0.82 + DEEPER / 2, false, false)
  );

  // Biggs's ceiling matches the walls: see-through teal epoxy with the tiger
  // print, sheeted under the roof slab over his room (closet included).
  // Cut round the roof hatch and the bed ceiling mirror, which stays exactly
  // as it was; in the cutaway roof group, so it hides with the roof
  around({ x0: -0.39, x1: 5.8, z0: -3.76, z1: 1.8 + DEEPER }, ROOF.hatch)
    .flatMap((r) => around(r, { x0: 3.58, x1: 5.46, z0: -3.66, z1: -1.58 }))
    .flatMap((r) => around(r, { x0: 0.57, x1: 1.78, z0: -1.01, z1: 1.78 }))
    // Cut round the whole see-through rooftop floor, so the room and the
    // roof see each other two ways (bed mirror cut above stays)
    .flatMap((r) => around(r, ROOF.deck))
    .forEach((r) => {
      // Single faces, not thin boxes: the sheet at the old box's underside
      // (6.575), the offset pour behind it at its old underside (6.596)
      const sheet = sheetPlane(r.x1 - r.x0, r.z1 - r.z0, createEpoxyTigerFloor(), (r.x0 + r.x1) / 2, 6.575, (r.z0 + r.z1) / 2, true, 1, true);
      sheet.name = "Biggs's ceiling, see-through epoxy tiger";
      // The pour behind it, so the glass has the same depth and not bare concrete
      const behind = sheetPlane(r.x1 - r.x0, r.z1 - r.z0, createEpoxyFloorBacking(true), (r.x0 + r.x1) / 2, 6.596, (r.z0 + r.z1) / 2, true, 0);
      cutawayRoofGroup.add(sheet, behind);
    });

  // Walk-on clear glass floor section in the roof over the staircase tank's
  // top segment, flush with the roof surface: rooftop and hydration bar see
  // the fish through the deck, down into the one tank
  // West of the deck only: east of x1.5 the whole-deck glass already covers
  // the tank's widened top segment, so no double layer and no black frame
  // line crossing the rooftop floor
  sightFloor(0.57, ROOF.deck.x0, -1.01, 1.78, 7.1, 'clear glass roof floor over staircase tank top, rooftop sightline', cutawayRoofGroup, true);

  // Warm recessed ceiling downlight discs with machined dark trim bezels (upper ceiling)
  const recessedCoords: [number, number, number][] = [
    [1.6, 6.58, 0.6],
    [3.8, 6.58, 0.6],
    [1.6, 6.58, -1.8],
    [3.3, 6.58, -2.0], // clear of the bed ceiling mirror
    ...[3.2, 5.9].flatMap((lz): [number, number, number][] => [
      [1.6, 6.58, lz],
      [4.0, 6.58, lz],
    ]),
  ]; // none under the museum or Biggs's room: those floors are glass, so the showroom ceiling is too
  recessedCoords.filter(([lx, , lz]) => !(lx > ROOF.deck.x0 && lx < ROOF.deck.x1 && lz > ROOF.deck.z0 && lz < ROOF.deck.z1)).forEach(([lx, ly, lz]) => {
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.142, 0.018, 16), mullionMat);
    bezel.position.set(lx, ly + 0.006, lz);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.108, 0.026, 16), warmGlowMat);
    disc.position.set(lx, ly, lz);
    if (ly > 5) {
      cutawayRoofGroup.add(bezel, disc);
    } else {
      group.add(bezel, disc);
    }
  });
  group.add(cutawayRoofGroup);

  // =========================================================
  // 9. INTERIOR & EXTERIOR WARM ARCHITECTURAL LIGHTING
  // =========================================================
  const upperStudioLight = new THREE.PointLight(0xffdca8, 5.5, 11.5, 1.6);
  upperStudioLight.position.set(3.2, 6.1, -0.3);
  group.add(upperStudioLight);
  interiorLights.push(upperStudioLight);

  const upperBedLight = new THREE.PointLight(0xffcf94, 2.8, 8.5, 1.7);
  upperBedLight.position.set(3.3, 4.7, -2.7);
  group.add(upperBedLight);
  interiorLights.push(upperBedLight);

  const showroomMainLight = new THREE.PointLight(0xffe1b5, 6.2, 11.5, 1.5);
  showroomMainLight.position.set(2.8, 2.95, -0.6);
  group.add(showroomMainLight);
  interiorLights.push(showroomMainLight);

  const showroomMirrorLight = new THREE.PointLight(0xfff0d4, 3.6, 7.5, 1.6);
  showroomMirrorLight.position.set(2.55, 1.9, -2.8);
  group.add(showroomMirrorLight);
  interiorLights.push(showroomMirrorLight);

  const balconySconceLight = new THREE.PointLight(0xffcf8a, 2.6, 8.0, 1.8);
  balconySconceLight.position.set(-3.1, 5.1, 1.35 + DEEPER);
  group.add(balconySconceLight);
  exteriorLights.push(balconySconceLight);

  const entryLight = new THREE.PointLight(0xffd79e, 2.2, 7.0, 1.8);
  entryLight.position.set(-1.9, 2.85, 0.9 + DEEPER);
  group.add(entryLight);
  exteriorLights.push(entryLight);

  // =========================================================
  // 10. CONTACT SHADING (where furniture and walls meet the floor)
  // =========================================================
  const contact = createContactShadows();
  const FLOOR_1 = 0.079; // just above the showroom mat
  const FLOOR_2 = 3.624; // just above the loft rug
  contact.under(jewelryCase, FLOOR_1, 0.6);
  contact.under(lookbookShelf, FLOOR_1, 0.55);
  contact.under(workTable, FLOOR_1, 0.36);
  contact.under(velvetChair, FLOOR_1, 0.6);
  contact.under(mannequin, FLOOR_1, 0.5);
  contact.under(rackGroup, FLOOR_1, 0.3);
  contact.patch(ficus.position.x, ficus.position.z, 0.55, 0.55, FLOOR_1, 0.55);
  contact.patch(3.4, -0.88, 1.95, 0.9, FLOOR_2, 0.6); // sofa
  contact.patch(3.4, 0.04, 1.05, 0.55, FLOOR_2, 0.42); // coffee table
  contact.under(deskGroup, FLOOR_2, 0.42);
  contact.under(execChair, FLOOR_2, 0.45);
  contact.patch(4.52, -2.62, 1.85, 2.0, FLOOR_2, 0.62); // bed
  contact.patch(2.05, -3.38, 1.7, 0.5, FLOOR_2, 0.5); // credenza
  contact.alongWall(2.6, -3.63, 6.2, FLOOR_1);
  contact.alongWall(-0.55, 0.2, 6.2, FLOOR_1, Math.PI / 2);
  contact.alongWall(3.3, -3.6, 4.9, FLOOR_2);
  group.add(contact.group);

  standIn('loft', ...velvetChair.children, ...deskShapes, ...execChair.children, ...loungeGroup.children, ...bedShapes);

  return {
    group,
    cutawayRoofGroup,
    cutawayWallsGroup,
    frontGlassMeshes,
    interiorLights,
    exteriorLights,
    emissiveWarmMaterials,
    cobblestoneMat,
    monitorMat,
    interactables,
    merchRack,
    obstacles: [workTable, ficus, globe.footprint, ...frontRooms.obstacles, ...closet.obstacles, ...museum.obstacles, library.group, ...studio.obstacles],
    bookingFolder,
    bioWall,
    scheduleWall,
    globe,
    shopClock,
    stairRail,
    museum,
    cornerTv,
    library,
    studio,
    funSlide,
    backyard,
    videoReel,
    audioProps,
    lockerBays,
    jewelry,
    adSpaces,
    closet,
    entryHall,
    bitcoinBoard,
    mailbox,
    mirrors: [
      { mesh: mirrorGlass, x0: -0.4, x1: 0.4, y0: -0.92, y1: 0.92, z: 0 },
      studio.mirror,
      closet.mirrorGlass,
      { mesh: bedMirrorGlass, x0: -0.79, x1: 0.79, y0: -0.89, y1: 0.89, z: 0 },
    ],
    stairwayConfig,
  };
}
