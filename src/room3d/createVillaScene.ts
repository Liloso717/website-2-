import * as THREE from 'three';
import { createSafeWebGLRenderer } from '../utils/safeWebGL';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { folderTabs } from './buildBookingFolder';
import { createSunMoon } from './buildSunMoon';
import { SORTED_FOLDER_SECTIONS } from '../components/tour/bookingTabs';
import { buildBookingPad, type BookingNote } from './buildBookingPad';
import type { BookMeGroupId } from '../components/tour/types';
import { buildPropMarker, MARKER_PX, type PropIcon } from './buildPropMarkers';
import { roomBehind } from './cameraWalls';
import { createVillaNav, type NavFloor, type NavPoint } from './villaNav';
import { createMirrors } from './mirrors';
import { makeHeldClothes, type HeldClothes } from './heldClothes';
import { detailedRooms, findStandIns } from './detailedRooms';
import type { TvRoom } from './buildCornerTv';
import type { ModelPoseId } from '../dressup/types/wardrobe';
import type { BiggsPost } from './socialScreens';
import { batchStatic, TAP_ONLY_LAYER } from './staticBatch';
import { createContactShadows } from './contactShadows';
import type { SkylineHandle } from './buildSkyline';
import { CITY_PLACES, type CityPlace } from './city/places';
import { STREET } from './city/shaders';
import { createVillaTextures } from './textures';
import { BODY, HEADING, siteFonts } from './wallPictures';
import type { VillaAd, VillaAdSpaceId } from './adSpaces';
import { buildVillaArchitecture } from './buildArchitecture';
import { buildDrivewayCars } from './buildCars';
import type { CarInteriorHandle } from './buildCarInterior';
import { CAR_BAYS, CITY_BAY, CITY_EXIT_SPOT, CITY_SPARE_BAYS, elevatorBusy, footprintOf, footprintSeparation, inCityWalkCorridor, planAutoMove, PLATFORM_SPOT, resolveVehicleCollision, sameDriveLevel, SPARE_BAYS, stageCityCar, stepAutoMove, stepVehicle, type AutoMoveRun, type CarBay, type DriveBoundary, type SolidRect, type VehicleSpec, type VehicleState } from './driveVehicles';
import { NAV_DESTINATIONS, planRoute, planRouteToPoint, routeProgress, type NavProgress, type NavRoute } from './cityNav';
import { buildCarElevator } from './buildCarElevator';
import { BUS_FARE, BUS_STOPS, buildBus, buildBusStopSign, buildChauffeur, buildUberCar, uberFare } from './passengerTransport';
import {
  buildCitySolidIndex,
  cityGroundY,
  citySolidsNear,
  CITY_STREET_Y,
  createCityBoundary,
  ELEVATOR,
  isCityWalkable,
  isOnHighwayDeck,
  toState,
} from './cityDrive';
import { HIGHWAY_RAMPS, HIGHWAY_ROUTES } from './city/highwayData';
import {
  buildBiggsCharacter,
  type BiggsAudioHandGesture,
  type BiggsClipName,
} from './buildCharacter';
import {
  detectSoftwareWebGL,
  detectWeakGpu,
  isMobileOrLowMemDevice,
  releaseCanvas,
} from '../dressup/utils/mobilePerf';
import { getMerchCutout } from '../dressup/utils/merchCutouts';
import { getProductArtUrl } from '../dressup/data/productArt';
import type { BioSocialMetrics } from '../services/socialStats';
import type { WallSchedule } from '../services/liveSchedule';
import type { ShopTvVisualState } from '../services/cable99';
import type { WallVideo } from '../services/villaMedia';
import type { ShopCourse } from '../services/shopifyShop';
import { BACK_DOOR, FIELD_EDGE_Z, OUTSIDE_Z, PATIO_SPOT, SQUAD_BATTLE, YARD_SPOT } from './buildBackyard';
import { BLANK_ROOM, clearCrackerBrandingCache } from './buildBlankRoom';
import { DAYBED, PATIO, PATIO_TV, RIVER_STEPS, RUNWAY, STAGE, patioHeight } from './buildPatio';
import { driftSpot, RIVER } from './buildRiver';
import type { HandItem } from './buildHandProps';
import { BITCOIN_BOARD } from './buildBitcoinBoard';
import type { BtcPrice } from '../services/btcPrice';
import { CARD_WIDTH } from './buildScheduleWall';
import type { IpodColorTheme } from '../utils/ipodColors';
import { SEAT_HEIGHT, SEATS, type Seat } from './seats';
import { SHOP_CLOCK } from './buildShopClock';
import { CAVE_SOFA, DONUT, IRON_MERIDIAN, POOL, STUDIO_ROOM, TREADMILL } from './buildUgcStudio';
import { BAR, GARAGE, GLOBE, LEDGE, SCOPE, TRUCK, JEWELRY_CASE, LANDING_WAY, SCHEDULE_WALL, STAIRS, STAIRWELL, LIBRARY, LOOKBOOK_SHELF, SHOP_RACK_AT, BOWL, CLOSET, DEEPER, DIVE, FRONT_DOOR, HALL, ROOF, TALL_HALL, TRAP_DOOR } from './houseSize';
import { VIP_LOUNGE } from './buildVipLounge';
import { lightAllForGallery, PERSON_IN_GALLERY } from './galleryLight';
import { JEWELRY_PIECES, MUSEUM_PHOTOS, type VillaExhibitSelection } from './museumCatalog';
import type {
  BiggsActivityMode,
  BiggsOutfitId,
  BiggsResolvedPose,
  CameraPreset,
  DriveHudState,
  PlayerOverheadScreenAnchor,
  RoomRuntimeSync,
  RoomSceneStateSnapshot,
  ShopTvScreenProjection,
  StudioSet,
  ShowroomMerchSpec,
  ShowroomPovMode,
  VillaView,
  TimeOfDayMode,
  VillaFloor,
  VillaPage,
} from './types';
import {
  FALLBACK_WEATHER,
  WEATHER_REFRESH_MS,
  fetchNashvilleWeather,
  nashvilleMoon,
  nashvilleSun,
  skyReadout,
  type NashvilleWeather,
} from './nashvilleSky';
import {
  DEFAULT_LIGHTING_REMOTE,
  LIGHTING_ZONES,
  normalizeLightingRemote,
  type LightingRemoteState,
  type LightingZone,
} from './lightingRemote';

/**
 * Nearest interstate/ramp centreline to a vehicle-state point, with the deck
 * height there. Used for barrier containment on the viaduct (never drive off
 * the edge onto the street below) and for spotting the ground-level I-440.
 */
function nearestHighway(
  x: number,
  z: number,
  includeRamps: boolean
): { dist: number; half: number; y: number; elevated: boolean } | null {
  const r = -x;
  const o = z - DEEPER;
  let best: { dist: number; half: number; y: number; elevated: boolean } | null = null;
  const scan = (pts: [number, number, number][], half: number, elevated: boolean) => {
    for (let i = 1; i < pts.length; i += 1) {
      const a = pts[i - 1];
      const b = pts[i];
      const dr = b[0] - a[0];
      const d0 = b[1] - a[1];
      const len2 = dr * dr + d0 * d0;
      const t = len2 > 0 ? Math.min(1, Math.max(0, ((r - a[0]) * dr + (o - a[1]) * d0) / len2)) : 0;
      const d = Math.hypot(r - (a[0] + dr * t), o - (a[1] + d0 * t));
      if (!best || d < best.dist) best = { dist: d, half, y: a[2] + (b[2] - a[2]) * t, elevated };
    }
  };
  for (const route of HIGHWAY_ROUTES) scan(route.points, route.half, route.elevated);
  if (includeRamps) for (const ramp of HIGHWAY_RAMPS) scan(ramp.points, ramp.half, true);
  return best;
}

/** On a route/ramp surface at roughly this height (not the street under it) */
function onHighwaySurface(x: number, z: number, yAboveStreet: number, slack = 0): boolean {
  const near = nearestHighway(x, z, true);
  return !!near && near.dist <= near.half + slack && Math.abs(yAboveStreet - near.y) < 3;
}

interface Waypoint {
  x: number;
  y: number;
  z: number;
  isStair?: boolean;
}

interface PoseTarget {
  floor: 'upstairs' | 'downstairs';
  pos: THREE.Vector3;
  facingY: number;
  clip: BiggsClipName;
  label: string;
}

export interface VillaSceneController {
  setActivityMode: (mode: BiggsActivityMode) => void;
  setOutfit: (outfit: BiggsOutfitId) => void;
  setCutaway: (enabled: boolean) => void;
  /** House lighting remote: lights on/off per room; on follows real Nashville sunset/sunrise */
  setLightingRemote: (state: LightingRemoteState) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  /** One of the four fixed cameras */
  setView: (view: VillaView) => void;
  goToYard: () => void;
  /** Beside the truck in his garage */
  goToGarage: () => void;
  /** Sends him out of the front door */
  goToFrontDoor: () => void;
  /** Hands him a bottle of Some Smooth: he shakes it, opens it and drinks up */
  haveADrink: () => void;
  /** Sits down on the floor wherever he is, or gets back up */
  sitHere: () => void;
  setShowroomCatalog: (items: ShowroomMerchSpec[]) => void;
  holdUpShowroomItem: (spec: ShowroomMerchSpec, slotIndex?: number) => void;
  putDownShowroomItem: () => void;
  toggleHeldItemFlip: () => boolean;
  tryOnShowroomItem: (spec: ShowroomMerchSpec) => void;
  clearLiveTryOn: () => void;
  setRuntimeSync: (sync: RoomRuntimeSync) => void;
  goToFloor: (floor: 'upstairs' | 'downstairs') => void;
  enterShowroomShop: (spotIndex?: number) => void;
  inspectShowroomItem: (slotIndex: number, itemTitle: string) => void;
  setShoppingBagState: (bagCount: number, justBagged?: boolean) => void;
  setCareerEnergyRatio: (ratio: number) => void;
  setAudioInteraction: (device: 'radio' | 'ipod' | null) => void;
  setAudioWidgetOpen: (open: boolean) => void;
  /** The colour of his iPods, the same as the one on the site */
  setIpodColor: (color: IpodColorTheme) => void;
  triggerAudioGesture: (kind: BiggsAudioHandGesture) => void;
  /** To the mirror on the floor he's on, or right where he is if he's outside. onMirrorReached fires once he's facing the glass. */
  goToMirror: () => void;
  /** He turns to you, at the mirror or wherever he is, with the close camera on all of him. What he was holding is put away */
  startDressing: () => void;
  /** Turned round by a finger, in pixels */
  turnBiggs: (dx: number) => void;
  /** Round to show his back, or his front again. True when it's his back */
  turnAround: () => boolean;
  /** From head to toe (0) to his face and chest (1) */
  setDressingClose: (close: number) => void;
  /** Holds one of the dress-up game's poses, for `seconds` or until the next one */
  poseBiggs: (pose: ModelPoseId, seconds?: number) => void;
  /** Pixels of the screen left above the panel, or null when it isn't over him */
  setDressingRoom: (room: number | null) => void;
  leaveDressing: () => void;
  /** Cuts to his runway, for a job. He walks down it to the end */
  startShow: () => void;
  /** Each pose of the job: a good one if it was hit */
  strikeOnStage: (hit: boolean) => void;
  /** Cuts back to where he was getting dressed */
  endShow: () => void;
  /** Into the walk-in closet and up to its mirror */
  goToCloset: () => void;
  /** Into the 2F WClub VIP Members Lounge */
  goToVipLounge: () => void;
  /** Biggs walks to his Book Me folder, picks it up and holds it out. */
  showBookingFolder: () => void;
  putAwayBookingFolder: () => void;
  /** Lifts one of the tabs on the folder he's holding */
  setFolderTab: (tab: BookMeGroupId | null) => void;
  /** Swaps the folder for a clipboard so he can take a booking down, and back again. */
  setWriting: (writing: boolean) => void;
  /** Pixels of the villa left in sight above the form while an answer is typed, or null for the usual view */
  setWritingRoom: (room: number | null) => void;
  setBookingNotes: (notes: BookingNote[], sent: boolean, color?: string) => void;
  /** Keeps a new booking's card off the wall until he pins it */
  holdBookingCard: (id: string) => void;
  /** He carries the card up to his room and puts it on the calendar, then the tour map. False if there's no such card. */
  pinBookingCard: (id: string) => boolean;
  /** The numbers on the plaques in his bedroom */
  setSocialStats: (metrics: BioSocialMetrics) => void;
  /** The newest videos, for the screens in the museum */
  setWallVideos: (videos: WallVideo[]) => void;
  /** His real posts, for the phone in his hand and the studio PC */
  setPosts: (posts: BiggsPost[], videos: string[]) => void;
  /** Syncs both 1F Shop TVs to Cable 99 live channels, standby, or W Club TV */
  setShopTvState: (state: ShopTvVisualState) => void;
  /** Whether the player has a picture. Until it does, the TVs show their still one */
  setTvPicture: (on: boolean) => void;
  /** What's on the wall calendar and tour map */
  setSchedule: (schedule: WallSchedule) => void;
  /** The site's visits, for the counter under the shop's clock */
  setVisits: (visits: number | null) => void;
  /** The live price on the billboard outside. Null when there isn't one. */
  setBtcPrice: (price: BtcPrice | null) => void;
  /** The sponsors' ads that are up now */
  setAds: (ads: VillaAd[]) => void;
  /** Circles a day on the wall calendar, or clears it */
  showScheduleDay: (dateKey: string | null) => void;
  goToSchedule: (part: 'calendar' | 'map') => void;
  /** Biggs heads into the UGC studio, or straight to one of its props */
  goToStudio: (set?: StudioSet) => void;
  /** Walks him out the back door for Star Struck; onOpenSquadBattle fires once he's on the field. Again on the way there: no wait */
  playSquadBattle: () => void;
  /** Off whatever prop he's on */
  leaveStudioSet: () => void;
  /** Up off the roof sofa, to walk about up there */
  walkRoof: () => void;
  /** Up to the roof to walk about, to sit on the sofa, or to the bar, with its menu open or not */
  goToRoof: (plan: RoofPlan) => void;
  /** A picture of what's on screen now, without the icons, ready to save. Null if it can't be taken. */
  takePhoto: () => Promise<Blob | null>;
  /** Biggs walks to his museum, and the view follows */
  goToMuseum: () => void;
  /** He walks over to the bookcase in the museum and picks up a course to read */
  goToLibrary: () => void;
  /** Which course he's holding */
  readCourse: (index: number) => void;
  /** Turns the pages of the course he's holding */
  turnPage: (page: number) => void;
  /** Pixels of the screen above the panel while he's reading, or null when it isn't in the way */
  setReadingRoom: (room: number | null) => void;
  leaveLibrary: () => void;
  /** Over to the shop's clock, with the live visits under it */
  goToClock: () => void;
  /** Through the old mirror doorway into the empty blank room */
  goToBlankRoom: () => void;
  /** Over to the tour globe, to turn it to a place */
  goToGlobe: (placeId?: string | null) => void;
  /** Turns the globe round to that place */
  showOnGlobe: (placeId: string) => void;
  /** Pushed round by a finger, in pixels */
  spinGlobe: (dx: number, dy: number) => void;
  /** The pin at that spot on the screen, or null */
  tapGlobe: (x: number, y: number) => string | null;
  /** Pixels of the screen left above the panel, or null when it isn't over the globe */
  setGlobeRoom: (room: number | null) => void;
  leaveGlobe: () => void;
  /** Out over the city to that place, as if through the telescope on the roof. True if it's dark out */
  seeCity: (placeId: string) => boolean;
  /** Pushed round by a finger, in pixels */
  turnCity: (dx: number, dy: number) => void;
  /** Closer in above 1 */
  zoomCity: (factor: number) => void;
  /** Lit up after dark, or by day. The house goes back to its own time when it's left */
  /** Pixels of the screen left above the panel, or null when it isn't over the city */
  setCityRoom: (room: number | null) => void;
  leaveCity: () => void;
  /** In on a city on his tour map, or back to the whole map for null */
  showOnMap: (placeId: string | null) => void;
  /** Pushed along by a finger, in pixels */
  moveMap: (dx: number, dy: number) => void;
  /** Closer in above 1, further out below it */
  zoomMap: (factor: number) => void;
  /** The city at that spot on the screen, or null */
  tapMap: (x: number, y: number) => string | null;
  /** Pixels of the screen left above the panel, or null when it isn't over the map */
  setMapRoom: (room: number | null) => void;
  leaveMap: () => void;
  /** His courses from the shop, for the shelf */
  setCourses: (courses: ShopCourse[]) => void;
  /** Biggs takes out his phone; onPhoneReady fires once it's open in his hand. */
  /** Opens his ring of choices, as if he'd been tapped */
  openChoices: () => void;
  /** Does whatever the prompt on screen says */
  usePrompt: () => void;
  /** Does whatever the prompt's smaller second button says, when it has one */
  useSecondaryPrompt: () => void;
  /** Picks one of the prompt's big choices (Choose your car) by index */
  usePromptChoice: (index: number) => void;
  playMusic: () => void;
  /** Over to the radio in the shop */
  playRadio: () => void;
  takeOutPhone: () => void;
  putAwayPhone: () => void;
  /** Big square TV remote out in his hand, camera in his POV looking down at it */
  takeOutRemote: () => void;
  putAwayRemote: () => void;
  pressRemoteButton: (index: number) => void;
  /** Biggs heads to his 2F Studio PC; onPcReady fires once he's seated at the glowing WClubBiggs VIP monitor. */
  openStudioPc: () => void;
  closeStudioPc: () => void;
  /** Stops drawing and frees most of the picture memory while something covers the villa. */
  setPaused: (paused: boolean) => void;
  /** Walks Biggs by hand. x is right and y is up the screen, each -1 to 1. (0, 0) lets go. */
  setJoystick: (x: number, y: number) => void;
  /** Hold to jog: faster than walking, with a jog. Shift does the same on a keyboard. */
  setJogging: (on: boolean) => void;
  /** Switch between interior Driver POV and exterior Chase camera while driving. */
  setDriverPov: (on: boolean) => void;
  toggleDriverPov: () => void;
  /** GPS destination by id (see NAV_DESTINATIONS), or null to clear the route */
  setNavDestination: (id: string | null) => void;
  /** Free-roam waypoint in city coords [right, out], or null to clear */
  setNavWaypoint: (at: [number, number] | null) => void;
  /** Back to the chase camera behind the car/Biggs */
  recenterCamera: () => void;
  /** Smoothly zoom/pan in or out in any active POV (1st, 2nd, or 3rd person). */
  zoomCamera: (direction: 'in' | 'out', factor?: number) => void;
  resetCamera: () => void;
  dispose: () => void;
}

export interface VillaSceneOptions {
  container: HTMLElement;
  initialOutfit?: BiggsOutfitId;
  initialActivity?: BiggsActivityMode;
  initialCutaway?: boolean;
  initialBagCount?: number;
  runtimeSync: RoomRuntimeSync;
  onStateChange?: (snapshot: RoomSceneStateSnapshot) => void;
  onToast?: (message: string) => void;
  /** He bumped the car into something, for a buzz on the phone */
  onDriveBump?: () => void;
  /** Someone tapped the 3D dashboard radio screen from Driver POV */
  onCarRadioTap?: () => void;
  /** Live driving position for the mini map, a few times a second; null on foot */
  onDriveHud?: (hud: DriveHudState | null) => void;
  /** He's finished a Some Smooth. `asked` is false when it was just the one he has with him on a lounger */
  onDrank?: (asked: boolean) => void;
  /** The Bitcoin billboard was tapped */
  onOpenBitcoin?: () => void;
  /** A sent booking's card has landed on the calendar, or on the tour map */
  onCardPinned?: (part: 'calendar' | 'map') => void;
  onOpenShowroomShop?: (spotLabel: string, slotIndex?: number, merchItemId?: string) => void;
  onOpenLookbook?: () => void;
  /** Opens part of the site over the villa. `item` is the photo or video that was tapped. */
  onOpenPage?: (page: VillaPage, item?: string) => void;
  /** Opens the sleek in-room Museum / W Club TV viewer right over the live 3D villa */
  onOpenExhibit?: (exhibit: VillaExhibitSelection) => void;
  /** Biggs is out on the field, ready to play Star Struck */
  onOpenSquadBattle?: () => void;
  /** Someone tapped a billboard or sign */
  onOpenAd?: (spaceId: VillaAdSpaceId) => void;
  /** The menu on the hydration bar was opened */
  onOpenHouseMenu?: () => void;
  /** The library's list of courses, starting with this one */
  onOpenLibrary?: (index: number) => void;
  /** Biggs is going to the tour globe, to that place on it if one was picked */
  onOpenGlobe?: (placeId: string | null) => void;
  /** The telescope on the roof was tapped */
  onOpenCity?: () => void;
  /** A city was tapped on his tour map, or the map itself */
  onOpenMap?: (placeId: string | null) => void;
  /** The course is open in his hands, and has this many pages. Null once it's back on the shelf */
  onBookOpen?: (pages: number | null) => void;
  /** A bio-wall social plaque was tapped. The house shows its own sheet first; leaving is a second, explicit tap there */
  onOpenLink?: (href: string, label: string) => void;
  /** A day was tapped on his wall calendar */
  onOpenDay?: (dateKey: string) => void;
  /** The wall calendar's page was turned */
  onPageTurn?: () => void;
  onMirrorReached?: (heldItemId: string | null) => void;
  /** He's changed clothes: the pieces he ended up in */
  onDressed?: (itemIds: string[]) => void;
  onPhoneReady?: () => void;
  onPcReady?: () => void;
  /** Biggs was tapped, with his place on screen */
  onBiggsTapped?: (at: { x: number; y: number }) => void;
  /** What he can do where he's standing, or null. Called every frame. */
  onPromptUpdate?: (
    prompt: {
      label: string;
      x: number;
      y: number;
      secondary?: string | null;
      disabled?: boolean;
      /** Big tap targets under the label (Choose your car), picked by index */
      choices?: string[] | null;
    } | null
  ) => void;
  /** Open the Nashville destination picker / map (e.g. upon entering a car or tapping the pick-destination prompt) */
  onOpenDestinationPicker?: () => void;
  onOpenAudioDevice?: (device: 'radio' | 'ipod') => void;
  /** Where the screen of the iPod in his hand is, in pixels: its middle and how wide. Null when it's put away */
  onIpodPlace?: (at: { x: number; y: number; width: number } | null) => void;
  onPlayerOverheadUpdate?: (anchor: PlayerOverheadScreenAnchor) => void;
  onShopTvScreenUpdate?: (projection: ShopTvScreenProjection) => void;
  /** The GPU dropped the house (common on phones under memory pressure), or gave it back */
  onContextLostChange?: (lost: boolean) => void;
}

const UPPER_Y = 3.6;
const LOWER_Y = 0.06;

// In the clear by the front glass, where nothing hides him or what he's holding
const OPEN_SPOT = new THREE.Vector3(1.2, LOWER_Y, 6.05);
const RADIO_SPOT = new THREE.Vector3(4.2, LOWER_Y, 0.22);
// Open spot directly in front of the boutique rack with clear line of sight
const RACK_SPOT = new THREE.Vector3(3.98, LOWER_Y, 1.52);

const SHOWROOM_SHOP_STOPS: PoseTarget[] = [
  {
    floor: 'downstairs',
    pos: OPEN_SPOT,
    facingY: 0.2,
    clip: 'showroom',
    label: '1F Showroom',
  },
  {
    floor: 'downstairs',
    pos: new THREE.Vector3(3.75, LOWER_Y, -2.05),
    facingY: -0.15,
    clip: 'showroom',
    label: '1F Glass Lockers',
  },
  {
    floor: 'downstairs',
    pos: new THREE.Vector3(2.55, LOWER_Y, -2.18),
    facingY: 0.2,
    clip: 'showroom',
    label: 'Blank Room doorway',
  },
  {
    floor: 'downstairs',
    pos: new THREE.Vector3(JEWELRY_CASE.x, LOWER_Y, JEWELRY_CASE.z - 0.93),
    facingY: 0.1,
    clip: 'showroom',
    label: 'Jewelry Display Case',
  },
];

/** The jewelry case, in the list above */
const JEWELRY_STOP = SHOWROOM_SHOP_STOPS.findIndex((stop) => stop.label === 'Jewelry Display Case');

// Standing in front of the dress-up mirror in his walk-in closet (the
// showroom mirror became the blank room doorway, 2026-12-31; the bed
// ceiling mirror isn't a dress-up stop)
const MIRROR_STOPS: Record<'closet', PoseTarget> = {
  closet: {
    floor: 'upstairs',
    pos: new THREE.Vector3(CLOSET.x0 + 1.2, UPPER_Y, CLOSET.mirrorZ),
    facingY: Math.PI / 2,
    clip: 'window',
    label: 'In his closet',
  },
};

// Inside the empty blank room behind the showroom
const BLANK_ROOM_STOP: PoseTarget = {
  floor: 'downstairs',
  pos: new THREE.Vector3(2.55, LOWER_Y, -5.05),
  facingY: -0.9,
  clip: 'showroom',
  label: 'In the blank room',
};


const scheduleStop = (z: number, lookZ: number, label: string): PoseTarget => ({
  floor: 'upstairs',
  pos: new THREE.Vector3(SCHEDULE_WALL.x - 0.62, UPPER_Y, z),
  facingY: Math.atan2(0.62, lookZ - z),
  clip: 'window',
  label,
});
const FLAT_SPIN = new THREE.Vector3(0, 0, 1);
const SCHEDULE_STOPS = {
  calendar: scheduleStop(SCHEDULE_WALL.calendarZ, SCHEDULE_WALL.calendarZ, 'Checking the live calendar'),
  map: scheduleStop(SCHEDULE_WALL.mapZ, SCHEDULE_WALL.mapZ, 'Looking over the tour map'),
};

const MUSEUM_STOP: PoseTarget = {
  floor: 'upstairs',
  // Between two photos, so he doesn't hide either, and turned to the big one
  pos: new THREE.Vector3(-5.66, UPPER_Y, -2.15),
  facingY: 2.76,
  clip: 'showroom',
  label: 'In the photo museum',
};

// In front of the art wall, between the bench and the glass
const ART_STOP: PoseTarget = {
  floor: 'upstairs',
  pos: new THREE.Vector3(-5.2, UPPER_Y, -0.75),
  facingY: -1.95,
  clip: 'showroom',
  label: 'In the art gallery',
};

// Beside the bookcase, half turned to whoever's come in by the doorway
// In front of the shop's clock
const CLOCK_STOP: PoseTarget = {
  floor: 'downstairs',
  pos: new THREE.Vector3(SHOP_CLOCK.x + 1.5, LOWER_Y, SHOP_CLOCK.z + 0.5),
  facingY: Math.atan2(-1.5, -0.5),
  clip: 'showroom',
  label: 'Checking the time',
};

// By the driver's door of the truck in his garage
const GARAGE_STOP: PoseTarget = {
  floor: 'downstairs',
  pos: new THREE.Vector3(TRUCK.x + 1.62, LOWER_Y, TRUCK.z + 0.1),
  facingY: 0.25,
  clip: 'showroom',
  label: 'In his garage',
};

// Beside the tour globe with his hands on it, clear of the view from the front
const GLOBE_STOP: PoseTarget = {
  floor: 'upstairs',
  pos: new THREE.Vector3(GLOBE.x + 0.86, UPPER_Y, GLOBE.z - 0.12),
  facingY: -Math.PI / 2 - 0.06,
  clip: 'window',
  label: 'At the tour globe',
};

const LIBRARY_STOP: PoseTarget = {
  floor: 'upstairs',
  pos: new THREE.Vector3(LIBRARY.x + 0.72, UPPER_Y, LIBRARY.z + LIBRARY.wide / 2 + 0.3),
  facingY: 1.75,
  clip: 'showroom',
  label: 'In the library',
};

const MUSEUM_VIDEO_STOP: PoseTarget = {
  floor: 'upstairs',
  pos: new THREE.Vector3(-2.12, UPPER_Y, -2.35),
  facingY: Math.PI,
  clip: 'showroom',
  label: 'Watching the video wall',
};

const MUSEUM_BENCH_STOPS: Record<'photos' | 'videos', PoseTarget> = {
  photos: {
    floor: 'upstairs',
    pos: new THREE.Vector3(-5.08, UPPER_Y, -1.35),
    facingY: Math.PI,
    clip: 'lounge',
    label: 'Seated in the Photo Gallery',
  },
  videos: {
    floor: 'upstairs',
    pos: new THREE.Vector3(-2.12, UPPER_Y, -1.75),
    facingY: Math.PI,
    clip: 'lounge',
    label: 'Seated at the Video Wall',
  },
};

const SHOP_TV_STOP: PoseTarget = {
  floor: 'downstairs',
  pos: new THREE.Vector3(3.82, LOWER_Y, -1.58),
  facingY: 2.48,
  clip: 'showroom',
  label: 'Watching House TV',
};

/** What he goes up on the roof for: a look round, the sofa, the front edge, the bar, or its menu */
type RoofPlan = 'stand' | 'sit' | 'ledge' | 'bar' | 'menu' | 'vip';

// ---------- The UGC studio under the museum ----------
interface StudioMove {
  to: [number, number, number];
  /** Which way he ends up facing */
  yaw: number;
  seconds: number;
  clip: BiggsClipName;
  /** Height of the jump in metres, if it is one */
  hop?: number;
}
interface StudioAct {
  stand: [number, number];
  label: string;
  preset: CameraPreset;
  toast: string;
  moves: StudioMove[];
  /** What he keeps doing once he's there */
  clip: BiggsClipName;
  /** What's in his hand meanwhile */
  holds?: HandItem;
  /** He gets on it from the loft, not the ground floor */
  fromLoft?: boolean;
}
/** From the middle of the stage to the square at the end of the runway, where he poses */
const RUNWAY_WALK = { back: -12.1, end: (RUNWAY.end.z0 + RUNWAY.end.z1) / 2 };
/** Down onto the edge of the roof, with his feet over the side */
const LEDGE_SIT: StudioMove = { to: [LEDGE.x, LEDGE.y - 0.35, LEDGE.z - 0.1], yaw: 0, seconds: 0.8, clip: 'lounge' };
const STUDIO_SETS: Record<StudioSet, StudioAct> = {
  pool: {
    stand: [-4.75, -1.44],
    label: 'Floating in the pool',
    preset: 'pool',
    toast: 'Pool time',
    moves: [
      { to: [-4.85, POOL.rim, POOL.z1 - 0.1], yaw: Math.PI, seconds: 0.65, clip: 'climb', hop: 0.12 },
      { to: [-5.4, 0.18, -2.75], yaw: 0.75, seconds: 0.85, clip: 'lounge', hop: 0.25 },
    ],
    clip: 'lounge',
  },
  dive: {
    stand: [DIVE.x, 0.05],
    label: 'In the giant cereal bowl',
    preset: 'high-dive',
    toast: 'Running out from the museum for a head-first dive!',
    moves: [
      // Sprint out of the museum doorway along the elevated walkway
      { to: [DIVE.x, UPPER_Y, DIVE.z], yaw: 0, seconds: 0.85, clip: 'jog' },
      // Sprint down the springboard to the launch tip
      { to: [DIVE.x, DIVE.y + 0.02, DIVE.tip - 0.14], yaw: 0, seconds: 0.62, clip: 'jog' },
      // Athletic spring hurdle off the tip into a streamlined dive
      { to: [DIVE.x, DIVE.y + 0.08, DIVE.tip + 0.06], yaw: 0, seconds: 0.22, clip: 'divePose', hop: 0.14 },
      // Head-first parabolic dive straight down into the giant cereal bowl pit
      { to: [BOWL.x, BOWL.milk - 1.85, BOWL.z], yaw: 0, seconds: 0.92, clip: 'divePose', hop: 0.72 },
      // Pop back up upright in the milk & splash around
      { to: [BOWL.x, BOWL.milk - 1.02, BOWL.z], yaw: 0, seconds: 0.72, clip: 'dance' },
    ],
    clip: 'dance',
    fromLoft: true,
  },
  roof: {
    stand: [ROOF.steps.x, ROOF.steps.foot + 0.28],
    label: 'Up on the roof deck',
    preset: 'roof',
    toast: 'Up to the roof',
    moves: [
      { to: [ROOF.steps.x, ROOF.y, ROOF.steps.head], yaw: Math.PI, seconds: 2.6, clip: 'climb' },
      { to: [ROOF.deck.x0 + 0.3, ROOF.y, ROOF.steps.head], yaw: Math.PI / 2, seconds: 0.9, clip: 'walk' },
      { to: [ROOF.deck.x0 + 0.5, ROOF.y, ROOF.seat.z - 0.75], yaw: Math.PI * 0.8, seconds: 0.7, clip: 'walk' },
      { to: [ROOF.seat.x - 0.25, ROOF.y, ROOF.seat.z - 0.62], yaw: Math.PI / 2, seconds: 0.8, clip: 'walk' },
      { to: [ROOF.seat.x - 0.25, ROOF.y, ROOF.seat.z - 0.02], yaw: Math.PI, seconds: 0.6, clip: 'lounge' },
    ],
    clip: 'lounge',
    holds: 'drink',
    fromLoft: true,
  },
  treadmill: {
    stand: [-2.98, -1.58],
    label: 'On the treadmill',
    preset: 'run',
    toast: 'Getting his steps in',
    moves: [
      { to: [-3.1, 0.06, -2.05], yaw: -2.2, seconds: 0.45, clip: 'walk' },
      { to: [TREADMILL.x, TREADMILL.deck, TREADMILL.z + 0.05], yaw: 0, seconds: 0.7, clip: 'climb', hop: 0.08 },
    ],
    clip: 'walk',
  },
  lift: {
    stand: [-2.15, -1.85],
    label: 'Pressing the giant dumbbell',
    preset: 'gym',
    toast: 'Light work',
    moves: [],
    clip: 'holdUp',
  },
  selfie: {
    stand: [DONUT.x + 0.52, DONUT.z],
    label: 'Selfie at the giant donut',
    preset: 'selfie',
    toast: 'Selfie at the giant donut',
    moves: [],
    clip: 'holdUp',
  },
  cave: {
    stand: [-1.75, -0.47],
    label: 'On the controller in the man cave',
    preset: 'mancave',
    toast: 'Kicking back in the man cave',
    moves: [
      { to: [-1.46, 0.06, CAVE_SOFA.z], yaw: 0, seconds: 0.7, clip: 'walk' },
      { to: [CAVE_SOFA.x + 0.1, 0.06, CAVE_SOFA.z], yaw: Math.PI / 2, seconds: 0.6, clip: 'lounge' },
    ],
    clip: 'lounge',
  },
  swim: {
    stand: [-1.34, -8.95],
    label: 'Floating down the lazy river',
    preset: 'patio',
    toast: 'River time. Kick back',
    moves: [
      { to: [RIVER_STEPS.edge[0], 0.1, RIVER_STEPS.edge[1]], yaw: -Math.PI / 2, seconds: 0.6, clip: 'climb', hop: 0.08 },
      { to: [RIVER_STEPS.on[0], RIVER.water - 0.25, RIVER_STEPS.on[1]], yaw: 0, seconds: 1, clip: 'lounge', hop: 0.45 },
    ],
    clip: 'lounge',
    holds: 'drink',
  },
  daybed: {
    stand: [DAYBED.x, -6.62],
    label: 'On the daybed, watching the big screen',
    preset: 'daybed',
    toast: 'Best seat in the house',
    moves: [{ to: [DAYBED.x, 0.52, DAYBED.z + 0.15], yaw: Math.PI, seconds: 0.8, clip: 'feetUp', hop: 0.1 }],
    clip: 'feetUp',
    holds: 'remote',
  },
  fire: {
    stand: [2.75, -9.9],
    label: 'By the fire',
    preset: 'fire-pit',
    toast: 'Lighting the fire',
    moves: [
      { to: [3.5, 0.06, -10.35], yaw: 2.2, seconds: 0.5, clip: 'walk' },
      { to: [4.2, 0.12, -11.05], yaw: 0, seconds: 0.7, clip: 'lounge' },
    ],
    clip: 'lounge',
    holds: 'drink',
  },
  stage: {
    stand: [RUNWAY.x, RUNWAY_WALK.back],
    label: 'Walking the runway',
    preset: 'stage',
    toast: 'Runway time',
    moves: [{ to: [RUNWAY.x, STAGE.top, RUNWAY_WALK.end], yaw: 0, seconds: 2.9, clip: 'walk' }],
    clip: 'fitCheck',
  },
};
/** Sets out by the river, which is a different way home from the studio's */
const POOLSIDE: StudioSet[] = ['swim', 'daybed', 'fire', 'stage'];
/** Just inside, by the middle of the room */
const STUDIO_STOP: PoseTarget = {
  floor: 'downstairs',
  pos: new THREE.Vector3(-3.95, LOWER_Y, -1.5),
  facingY: 0.1,
  clip: 'showroom',
  label: 'In TheWclubbiggs VIP',
};

/** Out the back door, with the river on his right */
const PATIO_STOP: PoseTarget = {
  floor: 'downstairs',
  pos: new THREE.Vector3(PATIO_SPOT[0], LOWER_Y, PATIO_SPOT[1]),
  facingY: Math.PI + 0.62,
  clip: 'showroom',
  label: 'Out by the lazy river',
};

/** Out the back door and through the orange gate, looking down the field */
const YARD_STOP: PoseTarget = {
  floor: 'downstairs',
  pos: new THREE.Vector3(YARD_SPOT[0], LOWER_Y, YARD_SPOT[1]),
  facingY: Math.PI,
  clip: 'showroom',
  label: 'Out back in the yard',
};

/** Outside the front door, on the walkway, turned back to the house */
const FRONT_STOP: PoseTarget = {
  floor: 'downstairs',
  pos: new THREE.Vector3(FRONT_DOOR.x, LOWER_Y, 2.7 + DEEPER),
  facingY: 0.25,
  clip: 'showroom',
  label: 'Out front',
};

const POSE_TARGETS: Record<Exclude<BiggsResolvedPose, 'walk'>, PoseTarget> = {
  window: {
    floor: 'upstairs',
    pos: new THREE.Vector3(2.7, UPPER_Y, 1.05 + DEEPER),
    facingY: 0,
    clip: 'window',
    label: 'Looking out the upstairs glass',
  },
  work: {
    floor: 'upstairs',
    pos: new THREE.Vector3(4.40, UPPER_Y, 1.24),
    facingY: 0,
    clip: 'work',
    label: 'On WClubBiggs VIP · Studio PC',
  },
  lounge: {
    floor: 'upstairs', // VIP booth is on the roof; commandPose routes via goToVipLounge, never buildPathTo
    pos: new THREE.Vector3(2.62, ROOF.y + VIP_LOUNGE.daisHeight, -3.01),
    facingY: 0,
    clip: 'lounge',
    label: 'Chilling in the WClub VIP Lounge',
  },
  sleep: {
    floor: 'upstairs',
    pos: new THREE.Vector3(4.52, UPPER_Y + 0.04, -2.52),
    facingY: 0,
    clip: 'sleep',
    label: 'Sleeping in the loft bed',
  },
  showroom: SHOWROOM_SHOP_STOPS[0],
};

// Cached 20s: this was constructing Intl formatters ~1,000×/min via snapshot
// polls and per-frame car-interior reads. Sky slot/label lag ≤20s is invisible.
let liveSunCache: ReturnType<typeof nashvilleSun> | null = null;
let liveSunCacheAt = 0;
const liveSun = () => {
  const now = Date.now();
  if (!liveSunCache || now - liveSunCacheAt > 20_000) {
    liveSunCache = nashvilleSun(new Date(now));
    liveSunCacheAt = now;
  }
  return liveSunCache;
};
const liveSkySlot = (): TimeOfDayMode => liveSun().slot;

const TIME_PALETTES: Record<
  TimeOfDayMode,
  {
    bgTop: number;
    bgHorizon: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    sunColor: number;
    sunIntensity: number;
    sunPos: [number, number, number];
    rimColor: number;
    rimIntensity: number;
    interiorBoost: number;
    exteriorBoost: number;
    carLightsOn: boolean;
    starsOpacity: number;
    exposure: number;
  }
> = {
  morning: {
    bgTop: 0xb7d4f0,
    bgHorizon: 0xf4e4cf,
    hemiSky: 0xfff0dd,
    hemiGround: 0x8b8278,
    hemiIntensity: 1.05,
    sunColor: 0xffe4be,
    sunIntensity: 1.95,
    sunPos: [14, 15, 11],
    rimColor: 0xffe8c7,
    rimIntensity: 0.44,
    interiorBoost: 0.72,
    exteriorBoost: 0.35,
    carLightsOn: false,
    starsOpacity: 0,
    exposure: 1.08,
  },
  afternoon: {
    bgTop: 0xa9c9eb,
    bgHorizon: 0xe6eff8,
    hemiSky: 0xeef5ff,
    hemiGround: 0x8f887d,
    hemiIntensity: 1.15,
    sunColor: 0xfff8ec,
    sunIntensity: 2.1,
    sunPos: [-9, 19, 14],
    rimColor: 0xdbeaff,
    rimIntensity: 0.48,
    interiorBoost: 0.95,
    exteriorBoost: 0.25,
    carLightsOn: false,
    starsOpacity: 0,
    exposure: 1.07,
  },
  sunset: {
    bgTop: 0x1e1938,
    bgHorizon: 0xf08a5d,
    hemiSky: 0xffa776,
    hemiGround: 0x453b4a,
    hemiIntensity: 0.8,
    sunColor: 0xff8b4d,
    sunIntensity: 1.9,
    sunPos: [-17, 7, 10],
    rimColor: 0xffa66b,
    rimIntensity: 0.62,
    interiorBoost: 1.52,
    exteriorBoost: 1.35,
    carLightsOn: true,
    starsOpacity: 0.42,
    exposure: 1.06,
  },
  night: {
    bgTop: 0x050914,
    bgHorizon: 0x17284a,
    hemiSky: 0x4f6aa6,
    hemiGround: 0x191d29,
    hemiIntensity: 0.46,
    sunColor: 0x99b8ff,
    sunIntensity: 0.82,
    sunPos: [-12, 16, 9],
    rimColor: 0x769ce0,
    rimIntensity: 0.28,
    interiorBoost: 1.95,
    exteriorBoost: 2.1,
    carLightsOn: true,
    starsOpacity: 0.96,
    exposure: 1.08,
  },
};

interface CameraView {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  zoom?: number;
  /** Width and height in metres to fit on screen, instead of a fixed zoom */
  fit?: [number, number];
  /** Standing in the room: whatever is behind the camera is left out, walls included */
  inside?: boolean;
}

const CAMERA_PRESETS: Record<CameraPreset, CameraView> = {
  'corner-fl': {
    pos: new THREE.Vector3(-12.2, 9.2, 15.4),
    target: new THREE.Vector3(-0.2, 2.35, 0.4),
    fit: [14.8, 10.2],
  },
  'corner-fr': {
    pos: new THREE.Vector3(14.4, 8.8, 13.8),
    target: new THREE.Vector3(0.4, 2.35, 0.2),
    fit: [14.6, 10.2],
  },
  'corner-br': {
    pos: new THREE.Vector3(13.8, 9.2, -13.6),
    target: new THREE.Vector3(0.0, 2.45, -0.4),
    fit: [14.8, 10.2],
  },
  'corner-bl': {
    pos: new THREE.Vector3(-13.6, 9.2, -13.4),
    target: new THREE.Vector3(-0.4, 2.45, -0.4),
    fit: [14.8, 10.2],
  },
  // Front view, turned a little from the south-east so Biggs sees the
  // AQUARIUM and the STAIRS together: both rectangle tanks' room-side
  // glass, the arched top under the roof stairs and both stair flights
  // read in frame (square-on from the front the tanks were edge-on
  // slivers behind the divider). Sightlines pass over the closet corner
  // and through the front glass; calendar/map and walkways untouched.
  front: {
    pos: new THREE.Vector3(11.7, 6.8, 11.8 + DEEPER),
    target: new THREE.Vector3(-0.3, 3.9, 0.9),
    fit: [16, 9.5],
  },
  side: {
    pos: new THREE.Vector3(15.5, 6.4, 9 + DEEPER),
    target: new THREE.Vector3(1.2, 2.9, 0.2 + 3),
    fit: [12.5, 9.5],
  },
  above: {
    pos: new THREE.Vector3(-3, 18, 7 + DEEPER),
    target: new THREE.Vector3(-0.2, 1.5, 0.8 + 3),
    fit: [15, 13],
  },
  'shop-corner': {
    pos: new THREE.Vector3(5.32, 2.7, 1.46),
    target: new THREE.Vector3(1.5, 1.18, -2.1),
    fit: [4.5, 3.05],
    inside: true,
  },
  rack: {
    pos: new THREE.Vector3(3.23, 1.95, -0.73),
    target: new THREE.Vector3(3.88, 1.22, 2.19),
    fit: [2.35, 2.5],
    inside: true,
  },
  lockers: {
    pos: new THREE.Vector3(2.9, 2.2, 0.35),
    target: new THREE.Vector3(2.75, 1.42, -3.4),
    fit: [4.4, 3.2],
    inside: true,
  },
  blankRoom: {
    pos: new THREE.Vector3(1.35, 2.35, -4.15),
    target: new THREE.Vector3(4.1, 1.05, -5.6),
    fit: [4.6, 3.0],
    inside: true,
  },
  'loft-corner': {
    pos: new THREE.Vector3(5.32, 6.06, 1.44),
    target: new THREE.Vector3(1.55, 4.65, -2.05),
    fit: [4.55, 3.15],
    inside: true,
  },
  'vip-lounge': {
    pos: new THREE.Vector3(1.85, 9.05, 0.35),
    target: new THREE.Vector3(3.42, 7.75, -2.60),
    fit: [3.2, 2.5],
    inside: true,
  },
  studio: {
    pos: new THREE.Vector3(1.95, 5.87, -0.82),
    target: new THREE.Vector3(4.35, 4.5, 1.75),
    fit: [2.6, 2.6],
    inside: true,
  },
  bedroom: {
    pos: new THREE.Vector3(2.8, 5.75, -0.2),
    target: new THREE.Vector3(4.4, 4.6, -2.9),
    fit: [3.1, 3.2],
    inside: true,
  },
  bio: {
    pos: new THREE.Vector3(2.2, 5.36, -0.5),
    target: new THREE.Vector3(2.2, 5.36, -3.6),
    fit: [2.7, 2.3],
    inside: true,
  },
  tv: {
    pos: new THREE.Vector3(4.09, 2.36, -1.46),
    target: new THREE.Vector3(4.92, 2.56, -2.62),
    fit: [1.62, 1.5],
    inside: true,
  },
  calendar: {
    pos: new THREE.Vector3(3.35, 5.02, SCHEDULE_WALL.calendarZ),
    target: new THREE.Vector3(SCHEDULE_WALL.x, 5.02, SCHEDULE_WALL.calendarZ),
    fit: [1.55, 2.05],
    inside: true,
  },
  map: {
    pos: new THREE.Vector3(3.35, 4.94, SCHEDULE_WALL.mapZ),
    target: new THREE.Vector3(SCHEDULE_WALL.x, 4.86, SCHEDULE_WALL.mapZ),
    fit: [2.25, 2.45],
    inside: true,
  },
  photos: {
    pos: new THREE.Vector3(-5.1, 5.18, 0.2), // past the chain and the plant in the corners
    target: new THREE.Vector3(-5.1, 5.04, -3.6),
    fit: [3.2, 3.1],
    inside: true,
  },
  // Past the bench, facing the wall of art
  art: {
    pos: new THREE.Vector3(-5.82, 5.05, -1.42),
    target: new THREE.Vector3(-6.67, 5.05, -1.42),
    fit: [3.55, 2.8],
    inside: true,
  },
  // Right in front of the glass, past Biggs if he's standing there
  jewelry: {
    pos: new THREE.Vector3(JEWELRY_CASE.x, 1.04, JEWELRY_CASE.z + 0.38),
    target: new THREE.Vector3(JEWELRY_CASE.x, 0.94, JEWELRY_CASE.z),
    fit: [1.22, 0.7],
    inside: true,
  },
  videos: {
    pos: new THREE.Vector3(-2.12, 5.16, -0.45),
    target: new THREE.Vector3(-2.12, 5.04, -3.6),
    fit: [2.55, 3.1],
    inside: true,
  },
  // From the doorway, with room for Biggs beside the shelves
  library: {
    pos: new THREE.Vector3(-1.0, 5.05, LIBRARY.z + 0.4),
    target: new THREE.Vector3(LIBRARY.x, 4.7, LIBRARY.z + 0.4),
    fit: [2.9, 2.7],
    inside: true,
  },
  // The list of courses is over the bottom of a phone, so the shelves and Biggs go above it
  'library-open': {
    pos: new THREE.Vector3(-1.0, 4.12, LIBRARY.z + 0.45),
    target: new THREE.Vector3(LIBRARY.x, 3.77, LIBRARY.z + 0.45),
    fit: [2.9, 3.4],
    inside: true,
  },
  // From over the pool table, with Biggs beside it
  globe: {
    pos: new THREE.Vector3(GLOBE.x + 0.3, 5.5, 2.6),
    target: new THREE.Vector3(GLOBE.x + 0.3, 4.75, GLOBE.z),
    fit: [2.3, 2.5],
    inside: true,
  },
  // The shop's clock and the visits under it
  clock: {
    pos: new THREE.Vector3(2.4, SHOP_CLOCK.y - 0.12, SHOP_CLOCK.z),
    target: new THREE.Vector3(SHOP_CLOCK.x, SHOP_CLOCK.y - 0.12, SHOP_CLOCK.z),
    fit: [1.15, 1.5],
    inside: true,
  },
  'museum-corner': {
    pos: new THREE.Vector3(-1.08, 6.02, 0.84),
    target: new THREE.Vector3(-5.25, 4.92, -2.55),
    fit: [4.35, 3.05],
    inside: true,
  },
  // The ad on the shop's TV
  'shop-tv': {
    pos: new THREE.Vector3(4.09, 2.36, -1.46),
    target: new THREE.Vector3(4.92, 2.56, -2.62),
    fit: [1.62, 1.5],
    inside: true,
  },
  // In the studio, each view starts just in front of its prop, past anything that would be in the way
  // The length of it, from the bowl of cereal back to the pool
  ugc: {
    pos: new THREE.Vector3(-4.57, 3.37, 4.95), // past the windows
    target: new THREE.Vector3(-4.75, 1.7, 1.6),
    fit: [4.2, 5.6],
    inside: true,
  },
  'studio-corner': {
    pos: new THREE.Vector3(-1.05, 2.72, 1.12),
    target: new THREE.Vector3(-4.85, 1.12, -2.15),
    fit: [4.65, 3.15],
    inside: true,
  },
  pool: {
    pos: new THREE.Vector3(-4.05, 2.05, -0.95),
    target: new THREE.Vector3(-5.42, 0.85, -2.75),
    fit: [2.35, 2.4],
    inside: true,
  },
  // The museum doorway, walkway, springboard, head-first dive arc, and cereal pit
  'high-dive': {
    pos: new THREE.Vector3(-4.12, 3.88, 5.42),
    target: new THREE.Vector3(BOWL.x, 2.75, 2.95),
    fit: [4.2, 7.6],
    inside: true,
  },
  // In the bowl with him, once he's landed
  'in-bowl': {
    pos: new THREE.Vector3(-5.05, 1.79, 5.47), // past the windows and the ring light
    target: new THREE.Vector3(BOWL.x, 0.95, BOWL.z),
    fit: [3.1, 3.1],
    inside: true,
  },
  // Over his shoulder height, out across the pool and the field
  roof: {
    pos: new THREE.Vector3(2.4, 9.3, 3.6),
    target: new THREE.Vector3(3.6, 7.95, -0.4),
    fit: [4.4, 5],
    inside: true, // past the billboard
  },
  // From out over the driveway: him on the edge, with his feet hanging over the front of the house
  ledge: {
    pos: new THREE.Vector3(LEDGE.x + 2.2, 8.9, 16.5),
    target: new THREE.Vector3(LEDGE.x + 0.15, 7.35, LEDGE.z),
    fit: [3.4, 3.6],
  },
  // From the deck, along the counter to the menu and the shelves behind it
  bar: {
    pos: new THREE.Vector3(0.9, 10.3, 1.4),
    target: new THREE.Vector3(4.5, 8.42, BAR.z),
    fit: [3.5, 3.4],
    inside: true,
  },
  // Looking down on the whole roof while he walks about on it, over the billboard
  'roof-walk': {
    pos: new THREE.Vector3(0.6, 14.6, 8),
    target: new THREE.Vector3(2.6, 7.9, 0.2),
    fit: [6, 6.4],
  },
  // From the doorway's near side, across the rail to the mirror
  closet: {
    pos: new THREE.Vector3(CLOSET.x0 + 0.1, 5.3, CLOSET.z1 - 0.3),
    target: new THREE.Vector3(CLOSET.x0 + 1.55, 4.72, CLOSET.mirrorZ - 0.35),
    fit: [2.2, 2.8],
    inside: true,
  },
  'front-door': {
    pos: new THREE.Vector3(-2.6, 2.3, 9.2 + DEEPER),
    target: new THREE.Vector3(-1.9, 1.45, 0.9 + DEEPER),
    fit: [3.6, 4.4],
  },
  hall: {
    pos: new THREE.Vector3(-1.96, 2.08, HALL.z1 - 0.8), // past the front doors
    target: new THREE.Vector3(-2.0, 1.35, HALL.z0),
    fit: [2.6, 3.4],
    inside: true,
  },
  gym: {
    pos: new THREE.Vector3(-2.55, 1.24, -1.25),
    target: new THREE.Vector3(-2.55, 1.2, -3.2),
    fit: [2.05, 2.6],
    inside: true,
  },
  run: {
    pos: new THREE.Vector3(-3.3, 1.24, -1.3),
    target: new THREE.Vector3(-3.42, 1.2, -3.2),
    fit: [1.75, 2.5],
    inside: true,
  },
  selfie: {
    pos: new THREE.Vector3(DONUT.x + 1.6, 1.1, DONUT.z + 0.02),
    target: new THREE.Vector3(DONUT.x, 1.05, DONUT.z + 0.02),
    fit: [1.65, 2.3],
    inside: true,
  },
  mancave: {
    // Past his shoulder, with him and the TV he's playing on
    pos: new THREE.Vector3(-2.72, 1.95, -0.73),
    target: new THREE.Vector3(-1.45, 1.12, 0.53),
    fit: [1.95, 2.5],
    inside: true,
  },
  // Square on to the TV with Iron Meridian on it
  'game-tv': {
    pos: new THREE.Vector3(-2.6, 1.5, 0.49),
    target: new THREE.Vector3(-0.9, 1.5, 0.49),
    fit: [1.46, 1.3],
    inside: true,
  },
  // In the garage, from beside the bowl: the truck with the smiley behind it
  truck: {
    pos: new THREE.Vector3(TRUCK.x + 1.5, 2.9, GARAGE.z1 - 1.3),
    target: new THREE.Vector3(TRUCK.x + 0.1, 2.55, 1.2),
    fit: [4.2, 5.3],
    inside: true,
  },
  // From just over the back door, across the water to the big screen
  patio: {
    // Nearly overhead, clear of the house, so it can go along with him down the river
    pos: new THREE.Vector3(-1.9, 12.5, -5.1),
    target: new THREE.Vector3(-4.3, 0.3, -9.9),
    fit: [7.6, 8.4],
    inside: true,
  },
  // From the front row, looking up the runway at the big screen
  stage: {
    pos: new THREE.Vector3(-2.9, 2.35, -6.7),
    target: new THREE.Vector3(PATIO_TV.x, 1.95, -11),
    fit: [4.6, 5.2],
    inside: true,
  },
  daybed: {
    pos: new THREE.Vector3(-1.5, 2.1, -8.7),
    target: new THREE.Vector3(DAYBED.x, 0.95, DAYBED.z),
    fit: [2.9, 3],
    inside: true,
  },
  'fire-pit': {
    pos: new THREE.Vector3(3.3, 1.75, -8.1),
    target: new THREE.Vector3(4.3, 1.05, -10.9),
    fit: [2.5, 2.8],
    inside: true,
  },
  // From over the far fence, with the back of the house behind the field
  backyard: {
    pos: new THREE.Vector3(-4.6, 9.6, -27 - PATIO),
    target: new THREE.Vector3(-0.2, 1.7, -9.2 - PATIO),
    fit: [10.6, 9.4],
  },
  hero: {
    pos: new THREE.Vector3(-12.2, 9.6, 15.8 + DEEPER),
    target: new THREE.Vector3(-0.2, 2.35, 0.55 + DEEPER * 0.62),
    zoom: 0.86,
  },
  upstairs: {
    pos: new THREE.Vector3(3.5, 5.75, CLOSET.z0 - 0.45), // just this side of the closet
    target: new THREE.Vector3(2.75, 4.95, 0.2),
    fit: [6.6, 5.6],
    inside: true,
  },
  showroom: {
    pos: new THREE.Vector3(3.0, 2.4, 1.5 + DEEPER),
    target: new THREE.Vector3(2.15, 1.4, 0.5),
    fit: [6.6, 5.4],
    inside: true,
  },
  // The places brands can rent
  billboard: {
    pos: new THREE.Vector3(-3.6, 9.4, 11 + DEEPER),
    target: new THREE.Vector3(0.75, 8.55, 0.35 + DEEPER),
    fit: [4.5, 3.4],
  },
  'street-sign': {
    pos: new THREE.Vector3(3.9, 1.9, 10.4 + DEEPER),
    target: new THREE.Vector3(5.5, 1.05, 3.3 + DEEPER),
    fit: [2.2, 2.7],
  },
  bitcoin: {
    pos: new THREE.Vector3(BITCOIN_BOARD.x + Math.sin(BITCOIN_BOARD.turn) * 5, 1.5, BITCOIN_BOARD.z + Math.cos(BITCOIN_BOARD.turn) * 5),
    target: new THREE.Vector3(BITCOIN_BOARD.x, BITCOIN_BOARD.eye + 0.02, BITCOIN_BOARD.z),
    fit: [1.14, 1.43],
  },
  mailbox: {
    pos: new THREE.Vector3(1.2, 2.2, 10.2 + DEEPER),
    target: new THREE.Vector3(2.5, 0.86, 5.55 + DEEPER),
    fit: [1.9, 2.3],
  },
  'studio-banner': {
    pos: new THREE.Vector3(-4.6, 2.3, -2.05),
    target: new THREE.Vector3(-6.56, 2.15, -2.05),
    fit: [3.1, 1.9],
    inside: true,
  },
  // From the left, so the sedan's side and the supercar's nose both show
  cars: {
    pos: new THREE.Vector3(-8.0, 3.2, 11.8 + DEEPER),
    target: new THREE.Vector3(-3.55, 0.6, 4.3 + DEEPER),
    fit: [8.1, 2.6],
  },
};

/** What can be tapped from the backyard */
const OUT_BACK = ['yard', 'patio', 'bird', 'blankRoom'];
/** Spots with nowhere for Biggs to stand */
const AWAY_FROM_HIM: CameraPreset[] = ['billboard', 'street-sign', 'studio-banner', 'shop-tv', 'mailbox', 'bitcoin', 'hero'];

const SHOWROOM_PHONE_VIEW = {
  pos: new THREE.Vector3(3.85, 3.6, 13.8 + DEEPER),
  target: new THREE.Vector3(2.45, 1.05, 4.2),
  zoom: 2.5,
};

// Renamed when the steps changed, so nobody keeps a too-blurry level saved by the old ones
const QUALITY_KEY = 'wcb-villa-sharpness';

/** Starts one step above where this device settled last time: close enough not to stutter, never stuck low. */
function loadQuality(levels: number): number {
  try {
    const saved = Number(window.localStorage.getItem(QUALITY_KEY));
    return Number.isInteger(saved) ? Math.min(Math.max(saved - 1, 0), levels - 1) : 0;
  } catch {
    return 0;
  }
}

function saveQuality(level: number) {
  try {
    window.localStorage.setItem(QUALITY_KEY, String(level));
  } catch {
    // Private browsing: it just measures again next time
  }
}

export async function createVillaScene(options: VillaSceneOptions): Promise<VillaSceneController> {
  const { container } = options;
  let disposed = false;
  // False until the whole build finishes: async callbacks (weather,
  // visibility, context restore) must not touch state declared later
  // in this 12k-line build (TDZ ReferenceErrors during load).
  let sceneBuildReady = false;
  // Chunked build: yield to the main thread between heavy blocks so the
  // loading spinner keeps spinning instead of freezing for the whole build.
  let lastBuildYield = performance.now();
  const yieldBuild = async () => {
    if (performance.now() - lastBuildYield < 12) return;
    const scheduler = (window as unknown as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
    if (scheduler?.yield) await scheduler.yield();
    else await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
    lastBuildYield = performance.now();
  };
  const isMobile = isMobileOrLowMemDevice() || window.innerWidth < 768;
  const isSoftwareGpu = detectSoftwareWebGL();
  const isWeakGpu = isSoftwareGpu || detectWeakGpu();

  // =========================================================
  // RENDERER, SCENE, DUAL CAMERAS (ORTHO 3RD + PERSPECTIVE 1ST/2ND)
  // =========================================================
  const createdRenderer = createSafeWebGLRenderer({
    // MSAA is one of the priciest things a phone GPU can be asked for, and the pixel
    // ratio below already smooths edges — desktop keeps antialiasing, phones skip it
    antialias: !isWeakGpu && !isMobile,
    alpha: true, // the TVs are windows onto the player, which plays behind all this
    powerPreference: isMobile || isWeakGpu ? 'default' : 'high-performance',
  });
  if (!createdRenderer) {
    throw new Error('WebGL unavailable');
  }
  const renderer: THREE.WebGLRenderer = createdRenderer;
  // Suppress false-positive "Shader Error 0 / 1282 - VALIDATE_STATUS false" console
  // noise when a browser/GPU evicts or loses the WebGL context mid-frame (all logs empty);
  // real GLSL compile/link errors with non-empty logs still report normally.
  renderer.debug.onShaderError = (
    gl: WebGLRenderingContext | WebGL2RenderingContext,
    program: WebGLProgram,
    glVertexShader: WebGLShader,
    glFragmentShader: WebGLShader
  ) => {
    if (gl.isContextLost()) return;
    const programLog = (gl.getProgramInfoLog(program) || '').trim();
    const vertLog = (gl.getShaderInfoLog(glVertexShader) || '').trim();
    const fragLog = (gl.getShaderInfoLog(glFragmentShader) || '').trim();
    if (!programLog && !vertLog && !fragLog) return;
    console.error(
      'THREE.WebGLProgram: Shader Error',
      gl.getError(),
      programLog,
      vertLog,
      fragLog
    );
  };
  const isGlLost = () => contextLost || disposed || renderer.getContext().isContextLost();
  // Steady crisp pixel ratio: never reallocates framebuffers on camera start/stop (watchSpeed adjusts only if sustained FPS drops)
  const screenRatio = window.devicePixelRatio || 1;
  const RATIO_STEPS = (
    isWeakGpu
      ? [1, 0.85, 0.7]
      : isMobile
      ? [1.2, 1.05, 0.9, 0.75]
      : [1.75, 1.4, 1.15, 1]
  ).map((q) => Math.min(screenRatio, q));
  let quality = loadQuality(RATIO_STEPS.length);
  const STILL_STEPS = RATIO_STEPS;
  let stillStep = Math.min(quality, STILL_STEPS.length - 1);
  let viewW = container.clientWidth || window.innerWidth;
  let viewH = Math.max(1, container.clientHeight || window.innerHeight);
  renderer.setPixelRatio(RATIO_STEPS[quality]);
  renderer.setSize(viewW, viewH);
  renderer.shadowMap.enabled = !isSoftwareGpu;
  // Soft shadows sample the shadow map many times per pixel; phones get plain PCF
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // Redrawn only when something that casts one has moved (see updateShadows)
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = !isSoftwareGpu;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.07;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xe6eff8, 240, 1400);
  // Lightweight architectural vertical sky gradient backdrop (works cleanly in both Ortho & Perspective)
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 4;
  skyCanvas.height = 256;
  const skyCtx = skyCanvas.getContext('2d');
  const skyTexture = new THREE.CanvasTexture(skyCanvas);
  skyTexture.colorSpace = THREE.SRGBColorSpace;
  skyTexture.minFilter = THREE.LinearFilter;
  skyTexture.magFilter = THREE.LinearFilter;
  skyTexture.generateMipmaps = false;
  let lastSkyTopHex = -1;
  let lastSkyHorizonHex = -1;
  const skyUpperScratch = new THREE.Color();
  const skyMidScratch = new THREE.Color();
  const skyGlowScratch = new THREE.Color();
  const skyGroundScratch = new THREE.Color();
  const skyWhiteScratch = new THREE.Color(0xffffff);
  const paintSkyBackdrop = (topColor: THREE.Color, horizonColor: THREE.Color) => {
    const topHex = topColor.getHex();
    const horizonHex = horizonColor.getHex();
    if (topHex === lastSkyTopHex && horizonHex === lastSkyHorizonHex) return;
    lastSkyTopHex = topHex;
    lastSkyHorizonHex = horizonHex;
    if (!skyCtx) return;
    const grad = skyCtx.createLinearGradient(0, 0, 0, skyCanvas.height);
    skyUpperScratch.copy(topColor).lerp(horizonColor, 0.22);
    skyMidScratch.copy(topColor).lerp(horizonColor, 0.56);
    skyGlowScratch.copy(horizonColor).lerp(skyWhiteScratch, 0.14);
    skyGroundScratch.copy(horizonColor).lerp(topColor, 0.14);
    grad.addColorStop(0, `#${topColor.getHexString()}`);
    grad.addColorStop(0.28, `#${skyUpperScratch.getHexString()}`);
    grad.addColorStop(0.62, `#${skyMidScratch.getHexString()}`);
    grad.addColorStop(0.86, `#${skyGlowScratch.getHexString()}`);
    grad.addColorStop(1, `#${skyGroundScratch.getHexString()}`);
    skyCtx.fillStyle = grad;
    skyCtx.fillRect(0, 0, skyCanvas.width, skyCanvas.height);
    skyTexture.needsUpdate = true;
  };
  const currentBgTop = new THREE.Color(0xa9c9eb);
  const currentBgHorizon = new THREE.Color(0xe6eff8);
  paintSkyBackdrop(currentBgTop, currentBgHorizon);
  scene.background = skyTexture;

  // Something for glass, chrome, gold and car paint to reflect
  const buildReflections = (): THREE.WebGLRenderTarget | null => {
    try {
      // PMREM renders into a half-float target. Old Intel Macs (Mike's 2012
      // Mac) often can't render to half-float in WebGL2, and instead of
      // failing cleanly the environment comes back wrong-coloured — a warm
      // wash over every glossy surface, worst on the clearcoat epoxy floor.
      // No environment beats a brown one; lights still carry the gloss
      if (!renderer.extensions.has('EXT_color_buffer_half_float')) return null;
      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      const target = pmrem.fromScene(roomEnv, 0.03);
      roomEnv.dispose();
      pmrem.dispose();
      return target;
    } catch {
      return null;
    }
  };
  let reflections = isWeakGpu ? null : buildReflections();
  scene.environment = reflections?.texture ?? null;
  scene.environmentIntensity = 0.34;

  const baseFrustumSize = 13.8;
  const getAspect = () => Math.max(0.35, viewW / viewH);
  const getFrustumForAspect = (aspect: number) =>
    aspect < 1 ? baseFrustumSize * Math.min(1.65, 1.02 / aspect) : baseFrustumSize;

  const initAspect = getAspect();
  const initFrustum = getFrustumForAspect(initAspect);
  const startsInShowroom = (options.initialActivity ?? 'showroom') === 'showroom';
  const startPreset = startsInShowroom
    ? initAspect < 0.8
      ? SHOWROOM_PHONE_VIEW
      : CAMERA_PRESETS.showroom
    : CAMERA_PRESETS.hero;

  const camera = new THREE.OrthographicCamera(
    (-initFrustum * initAspect) / 2,
    (initFrustum * initAspect) / 2,
    initFrustum / 2,
    -initFrustum / 2,
    -40,
    90
  );
  camera.position.copy(startPreset.pos);
  camera.zoom = startPreset.zoom ?? 1;
  camera.updateProjectionMatrix();

  const fpCamera = new THREE.PerspectiveCamera(56, initAspect, 0.025, 6000);
  // Subtle near-field fill light active only in 1st-person POV so close-up hands, watch, iPod LCD & locker details gleam
  const fpDetailLight = new THREE.PointLight(0xfff5e6, 0, 2.6, 2);
  scene.add(fpDetailLight);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;
  controls.target.copy(startPreset.target);
  controls.minZoom = 0.62;
  controls.maxZoom = 12;
  controls.minAzimuthAngle = -Infinity;
  controls.maxAzimuthAngle = Infinity;
  controls.minPolarAngle = 0.14;
  controls.maxPolarAngle = Math.PI * 0.485;
  // Every view starts from its own angle, and can be turned from there
  controls.enablePan = false;
  controls.enableRotate = true;
  controls.screenSpacePanning = true;
  controls.panSpeed = 0.56;
  controls.rotateSpeed = 0.52;
  controls.zoomSpeed = 0.52;
  controls.update();

  // =========================================================
  // BUILD SCENE MODULES (TEXTURES, ARCHITECTURE, CARS, BIGGS)
  // =========================================================
  const textures = createVillaTextures(isMobile);
  await yieldBuild();
  const villa = buildVillaArchitecture(textures);
  await yieldBuild();
  const cars = buildDrivewayCars();
  // Every house point light except the two outdoor lamps (those already toggle
  // on phones after dark): the four interior lamps plus the museum tank's two blue
  // spills. Collected once so they can all switch off together in Nashville,
  // where the street sits ~62m below them and their reach is at most 11.5m —
  // down there they add exactly nothing to the picture but still cost every
  // pixel of the city its share of eleven point lights.
  const houseCoreLights: THREE.PointLight[] = [];
  villa.group.traverse((obj: any) => {
    if (obj.isPointLight && !villa.exteriorLights.includes(obj)) houseCoreLights.push(obj);
  });
  const biggs = buildBiggsCharacter(textures, options.initialOutfit ?? 'teal-tank');
  await yieldBuild();

  scene.add(villa.group);
  scene.add(cars.group);
  let skyline: SkylineHandle | null = null;
  let skylineLoading: Promise<void> | null = null;
  let citySolidIndex: ReturnType<typeof buildCitySolidIndex> | null = null;
  const ensureSkyline = (): SkylineHandle | null => {
    if (skyline) return skyline;
    if (!skylineLoading && !disposed) {
      skylineLoading = import('./buildSkyline')
        .then(({ buildSkyline }) => {
          if (disposed || skyline) return;
          skyline = buildSkyline(isMobile);
          skyline.group.visible = false;
          scene.add(skyline.group);
          citySolidIndex = buildCitySolidIndex(skyline.colliders);
        })
        .catch(() => {
          skylineLoading = null;
        });
    }
    return skyline;
  };
  const getCitySolidsNear = (x: number, z: number) => {
    if (!citySolidIndex) ensureSkyline();
    return citySolidIndex ? citySolidsNear(citySolidIndex, x, z) : [];
  };
  // On desktop, warm the Nashville city chunk only after the house settles so opening the Villa stays instant; on phones, defer until POV/driving/elevator
  if (!isMobile) {
    window.setTimeout(() => {
      if (disposed) return;
      const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
      if (ric) ric(() => { if (!disposed) ensureSkyline(); }, { timeout: 2500 });
      else ensureSkyline();
    }, 4000);
  }
  const carElevator = buildCarElevator();
  scene.add(carElevator.group);
  const carShade = createContactShadows();
  const carShadows = cars.carClickTargets.map((car) => carShade.under(car, 0.045, 0.72, -0.1));
  scene.add(carShade.group);
  cars.group.position.z = carShade.group.position.z = DEEPER;
  scene.add(biggs.root);

  const initialSpawn = startsInShowroom ? SHOWROOM_SHOP_STOPS[0] : POSE_TARGETS.window;
  biggs.root.position.copy(initialSpawn.pos);
  biggs.root.rotation.y = initialSpawn.facingY;
  villa.audioProps.setIpodScreen(biggs.ipodScreen);
  villa.audioProps.setTrack(options.runtimeSync.isPlayingMusic ? options.runtimeSync.currentTrackTitle ?? null : null);
  biggs.updateHeldIpodTrack({
    title: options.runtimeSync.currentTrackTitle,
    artist: options.runtimeSync.currentTrackArtist,
    isPlaying: options.runtimeSync.isPlayingMusic,
    percent: options.runtimeSync.playbackPercent,
  });

  // =========================================================
  // LIGHTING, STARS, CLOUDS & 3D RAIN SYSTEM
  // =========================================================
  const hemiLight = new THREE.HemisphereLight(0xeef5ff, 0x8f887d, 1.15);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff8ec, 2.1);
  sunLight.position.set(-9, 19, 14);
  sunLight.castShadow = true;
  const shadowRes = isWeakGpu ? 512 : isMobile ? 1024 : 2048;
  sunLight.shadow.mapSize.set(shadowRes, shadowRes);
  sunLight.shadow.camera.left = -12;
  sunLight.shadow.camera.right = 12;
  sunLight.shadow.camera.top = 12;
  sunLight.shadow.camera.bottom = -12;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 48;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.02;
  sunLight.shadow.radius = 2.5;
  scene.add(sunLight, sunLight.target);
  /** Where the shadows are drawn: round the house, or out over the backyard */
  let sunOver = 0;

  const rimLight = new THREE.DirectionalLight(0xdbeaff, 0.48);
  rimLight.position.set(14, 10, -12);
  scene.add(rimLight, rimLight.target);

  // Night key/fill so Biggs never reads as a silhouette after dark when
  // the room he's in has its lights on (Mike: rooftop first, then
  // "lighting in general too" — house-wide). One capped warm point light
  // that follows him (rooftop, indoors, outside the house), plus the
  // existing rim light re-aimed as a camera-side fill and a small
  // hemisphere/exposure lift in updateEnvironment. It only exists at
  // dusk/night (visible=false by day and down in Nashville), so phones
  // pay for exactly one extra point light, only after dark.
  const biggsNightLight = new THREE.PointLight(0xffd9a3, 0, 8.5, 1.55);
  biggsNightLight.visible = false;
  biggsNightLight.name = 'Biggs night key light';
  scene.add(biggsNightLight);
  const nightCamDir = new THREE.Vector3(0, 0, 1);
  const nightLightPos = new THREE.Vector3();
  const rimDesiredPos = new THREE.Vector3();
  const rimDesiredTarget = new THREE.Vector3();
  const warmFillColor = new THREE.Color(0xffd9a3);

  // Night Starfield
  const starCount = 240;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42;
    const r = 24 + Math.random() * 10;
    starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    starPos[i * 3 + 1] = Math.cos(phi) * r + 2;
    starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xe6f0ff,
    size: 0.16,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const starField = new THREE.Points(starGeo, starMat);
  scene.add(starField);

  // Low-poly drifting clouds
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fb,
    roughness: 0.96,
    transparent: true,
    opacity: 0.85,
  });
  const cloudDefs: [number, number, number, number][] = [
    [-7.5, 10.6, -4.5, 1.15],
    [1.5, 11.4, -5.8, 1.35],
    [8.2, 10.2, -2.5, 0.95],
    [-2.5, 10.8, 5.2, 1.0],
  ];
  const clouds: THREE.Group[] = [];
  cloudDefs.forEach(([cx, cy, cz, sc]) => {
    const c = new THREE.Group();
    c.position.set(cx, cy, cz);
    c.scale.setScalar(sc);
    const p1 = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 10), cloudMat);
    const p2 = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), cloudMat);
    p2.position.set(0.85, -0.12, 0.1);
    const p3 = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8), cloudMat);
    p3.position.set(-0.82, -0.15, -0.1);
    c.add(p1, p2, p3);
    cloudGroup.add(c);
    clouds.push(c);
  });
  cloudGroup.visible = false;
  scene.add(cloudGroup);

  // Visible sun + moon discs on their true bearings (rise/set for real)
  const sunMoon = createSunMoon();
  scene.add(sunMoon.group);

  // 3D Rain Streak System
  const rainCount = isMobile ? 220 : 420;
  const rainPositions = new Float32Array(rainCount * 6);
  const rainSeeds = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    const rx = (Math.random() - 0.5) * 18;
    const ry = Math.random() * 13;
    const rz = (Math.random() - 0.5) * 22 + DEEPER / 2;
    rainSeeds[i * 3] = rx;
    rainSeeds[i * 3 + 1] = ry;
    rainSeeds[i * 3 + 2] = rz;
    rainPositions[i * 6] = rx;
    rainPositions[i * 6 + 1] = ry;
    rainPositions[i * 6 + 2] = rz;
    rainPositions[i * 6 + 3] = rx - 0.08;
    rainPositions[i * 6 + 4] = ry - 0.52;
    rainPositions[i * 6 + 5] = rz;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.Float32BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xbddcff,
    transparent: true,
    opacity: 0.52,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.visible = false;
  scene.add(rainLines);

  // Subtle ambient golden sun-motes drifting through the showroom & loft light beams
  const moteCount = isMobile ? 28 : 56;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    const upstairs = i % 2 === 0;
    const mx = 0.2 + Math.random() * 5.2;
    const my = upstairs ? 4.0 + Math.random() * 2.2 : 0.45 + Math.random() * 2.4;
    const mz = -3.1 + Math.random() * (4.5 + DEEPER);
    motePos[i * 3] = mx;
    motePos[i * 3 + 1] = my;
    motePos[i * 3 + 2] = mz;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.Float32BufferAttribute(motePos, 3));
  const moteCanvas = document.createElement('canvas');
  moteCanvas.width = moteCanvas.height = 32;
  const moteCtx = moteCanvas.getContext('2d');
  if (moteCtx) {
    const mg = moteCtx.createRadialGradient(16, 16, 1, 16, 16, 16);
    mg.addColorStop(0, 'rgba(255,244,214,0.95)');
    mg.addColorStop(0.45, 'rgba(255,232,184,0.35)');
    mg.addColorStop(1, 'rgba(255,232,184,0)');
    moteCtx.fillStyle = mg;
    moteCtx.fillRect(0, 0, 32, 32);
  }
  const moteTex = new THREE.CanvasTexture(moteCanvas);
  moteTex.colorSpace = THREE.SRGBColorSpace;
  const moteMat = new THREE.PointsMaterial({
    map: moteTex,
    color: 0xffe9ba,
    size: 0.11,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sunMotes = new THREE.Points(moteGeo, moteMat);
  scene.add(sunMotes);

  // =========================================================
  // MULTI-FLOOR PATHFINDING, POV & SHOWROOM STATE
  // =========================================================
  let activityMode: BiggsActivityMode = options.initialActivity ?? 'showroom';
  // Real Nashville sky: daylight from the sun, weather from Open-Meteo.
  // No toggles — it just matches outside. Weather eases between readings.
  let skyWeather: NashvilleWeather = FALLBACK_WEATHER;
  const skyBlend = { cloud: 0.08, precip: 0, fog: 0, snow: 0, storm: 0 };
  let skySnapped = false;
  // Sun/palette change meaningfully once a minute; recomputing NOAA trig +
  // Intl formatting 60x/sec is pure phone heat. Cache for 20 seconds.
  let cachedSun: ReturnType<typeof nashvilleSun> | null = null;
  let cachedMoon: ReturnType<typeof nashvilleMoon> | null = null;
  let cachedPal: ReturnType<typeof blendedPalette> | null = null;
  let cachedSunAt = 0;
  // Lighting remote (house-only HUD), room basis: just on/off per room.
  // Default every room on, following the real Nashville sunset/sunrise
  // palette below; switching a room off fades only that room's lights.
  // Levels ease toward on/off so there are no hard cuts. No new point
  // lights (phone-light): existing lamps are mapped to their rooms, and
  // each room gets a slim emissive fixture strip + its existing glow
  // materials, cloned per room so shared materials don't leak across rooms.
  let lightingRemote: LightingRemoteState = { ...DEFAULT_LIGHTING_REMOTE };
  const lightingLevel = Object.fromEntries(
    LIGHTING_ZONES.map(({ id }) => [id, 1]),
  ) as Record<LightingZone, number>;
  const houseGlowBase = new Map<THREE.PointLight, number>();
  for (const l of houseCoreLights) {
    if (!villa.interiorLights.includes(l)) houseGlowBase.set(l, l.intensity);
  }
  const zoneOf = (x: number, y: number, z: number): LightingZone => {
    if (y > 7.05 && x > 3.3 && z > 2.4) return 'kitchenBar';
    if (y > 7.05 && z < -1.35 && x > 1.4) return 'vip';
    if (y > 7.05) return 'rooftop';
    if (x >= 3.3 && x <= 5.7 && z >= 5.3 && z <= 7.7 && y > 3.4) return 'closet';
    if (x >= -6.6 && x <= -4.2 && z >= -3.7 && z <= -1.8) return 'poolPatio';
    if (x >= 0.95 && x <= 5.85 && z >= -6.55 && z < -3.76 && y < 3.4) return 'blankRoom';
    if (z < -3.8) return 'poolPatio';
    if (x < -6.7) return 'garage';
    if (z > 7.75) return 'outside';
    if (y > 3.4 && x < -0.45) return 'museum';
    if (y > 3.4) return 'biggs';
    if (x < -0.75) return 'mancave';
    return 'showroom';
  };
  // Existing glow materials (warm downlights, VIP strips, tank edges…),
  // cloned per room and faded with that room. Screens/signs keep their
  // own light: anything with an emissive map is left alone.
  const zoneGlow: { zone: LightingZone; mat: THREE.MeshStandardMaterial; base: number }[] = [];
  {
    villa.group.updateMatrixWorld(true);
    const clones = new Map<string, THREE.MeshStandardMaterial>();
    const pos = new THREE.Vector3();
    villa.group.traverse((obj: any) => {
      if (!obj.isMesh || !obj.material || Array.isArray(obj.material)) return;
      const mat = obj.material as THREE.MeshStandardMaterial;
      if (mat.userData?.noZoneGlow) return;
      // THREE.Material.clone() drops onBeforeCompile & customProgramCacheKey,
      // which would strip custom epoxy swirl/tiger shaders back to plain white.
      if (mat.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) return;
      if (!mat.emissive || mat.emissiveIntensity < 0.35 || mat.emissiveMap) return;
      if (mat.emissive.r + mat.emissive.g + mat.emissive.b < 0.05) return;
      obj.getWorldPosition(pos);
      const blue = mat.emissive.b > mat.emissive.r * 1.6 && pos.y > 3;
      const zone: LightingZone = blue ? 'tank' : zoneOf(pos.x, pos.y, pos.z);
      const key = `${zone}:${mat.uuid}`;
      let clone: THREE.MeshStandardMaterial | undefined = clones.get(key);
      if (!clone) {
        clone = mat.clone() as THREE.MeshStandardMaterial;
        clones.set(key, clone);
        zoneGlow.push({ zone, mat: clone, base: mat.emissiveIntensity });
      }
      obj.material = clone;
    });
  }
  // One slim fixture strip per room (shared geometry, own material), so
  // every room visibly has lights to switch even where it shares a lamp.
  const zoneFixtures: { zone: LightingZone; mat: THREE.MeshStandardMaterial }[] = [];
  {
    const stripGeo = new THREE.BoxGeometry(1.15, 0.035, 0.09);
    const spots: Record<LightingZone, [number, number, number, number][]> = {
      biggs: [[3.3, 6.52, -1.4, 0], [2.1, 6.52, 2.2, 0]],
      museum: [[-2.15, 6.52, 1.5, 0]],
      mancave: [[-2.1, 3.18, 0.6, 0]],
      showroom: [[2.8, 3.22, 2.0, 0], [2.8, 3.22, -1.8, 0]],
      blankRoom: [[3.4, 3.02, -5.2, 0]],
      garage: [[-9.15, 6.28, 3.2, 0]],
      rooftop: [[3.7, 7.32, 5.55, 0], [5.78, 7.32, 0.6, Math.PI / 2]],
      poolPatio: [[-5.4, 1.05, -2.75, 0], [0.4, 2.65, -5.6, 0]],
      kitchenBar: [[4.62, 8.62, 5.42, 0]],
      closet: [[4.46, 5.98, 6.56, 0]],
      vip: [[3.2, 8.72, -3.42, 0]],
      tank: [[-0.42, 6.48, 1.55, Math.PI / 2], [-0.42, 6.48, 6.4, Math.PI / 2]],
      outside: [[-1.9, 2.95, 8.42, 0], [-3.1, 5.42, 7.5, 0]],
    };
    for (const { id } of LIGHTING_ZONES) {
      const mat = new THREE.MeshStandardMaterial({
        color: id === 'tank' ? 0xbfeaff : 0xfff3dc,
        emissive: id === 'tank' ? 0x2fa8d8 : 0xffd28e,
        emissiveIntensity: 1.6,
        roughness: 0.35,
      });
      zoneFixtures.push({ zone: id, mat });
      for (const [x, y, z, ry] of spots[id]) {
        const strip = new THREE.Mesh(stripGeo, mat);
        strip.position.set(x, y, z);
        strip.rotation.y = ry;
        strip.name = `${id} room light fixture`;
        strip.raycast = () => {};
        villa.group.add(strip);
      }
    }
  }
  const wTarget = { cloud: 0, precip: 0, fog: 0, snow: 0, storm: 0 };
  let lightningTimer = 4 + Math.random() * 6;
  let lightningFlash = 0;
  const refreshSkyWeather = () => {
    // No background work while the tab is hidden — the next tick catches up
    if (typeof document !== 'undefined' && document.hidden) return;
    void fetchNashvilleWeather().then((w) => {
      if (disposed) return;
      skyWeather = w;
      emitStateSnapshot(true);
    });
  };
  refreshSkyWeather();
  const skyWeatherTimer = window.setInterval(refreshSkyWeather, WEATHER_REFRESH_MS);
  let cutawayEnabled = options.initialCutaway ?? false;
  let runtimeSync: RoomRuntimeSync = { ...options.runtimeSync };

  let currentFloor: VillaFloor = startsInShowroom ? 'downstairs' : 'upstairs';
  let activePose: BiggsResolvedPose = startsInShowroom ? 'showroom' : 'window';
  let targetPose: Exclude<BiggsResolvedPose, 'walk'> = startsInShowroom ? 'showroom' : 'window';
  let waypoints: Waypoint[] = [];
  let arrivalClip: BiggsClipName = startsInShowroom ? 'showroom' : 'window';
  let arrivalFacingY = initialSpawn.facingY;
  let arrivalFloor: 'upstairs' | 'downstairs' = startsInShowroom ? 'downstairs' : 'upstairs';
  let patrolTimer = 0;
  let patrolIndex = 0;
  let showroomStopIndex = 0;
  let showroomWanderTimer = 0;
  let showroomFocusHoldTimer = 0;
  /** Seconds spent facing the mirror, or null when he isn't on his way to one. */
  let mirrorWait: number | null = null;
  /** Walking up to a mirror by hand opens it once, until you step away again. */
  let mirrorArmed = true;
  /** The piece he's come to the mirror to try on, tapped on the closet's rail */
  let mirrorItem: string | null = null;
  let paused = false;
  let docHidden = typeof document !== 'undefined' ? document.hidden : false;
  let contextLost = false;
  const isLoopHalted = () => disposed || paused || docHidden || contextLost;
  /** Seconds left of the first-person view turning with him */
  let fpFollow = 0;
  let userLookedDuringWalk = false;
  let inspectedItemLabel: string | null = null;
  let highlightedLockerBayIndex = -1;
  let bagItemCount = Math.max(0, options.initialBagCount ?? 0);

  let povMode: ShowroomPovMode = 'third-person';
  /** Which side of him the close camera is fixed to */
  let closeSide: 'behind' | 'facing' = 'behind';
  const currentView = (): VillaView =>
    povMode === 'third-person' ? 'house' : povMode === 'first-person' ? 'eyes' : closeSide;
  /** How far up the close camera sits, in radians, and how far away in metres */
  const CLOSE_VIEW = {
    behind: { pitch: 0.2, away: 2.75 },
    facing: { pitch: 0.08, away: 2.3 },
  };
  const isPerspectivePov = () => povMode === 'first-person' || povMode === 'second-person';
  let fpPendingEnter = false;
  let fpYawOffset = 0;
  let fpTargetYaw = 0;
  let fpPitchOffset = -0.04;
  let fpTargetPitch = -0.04;
  let fpTargetFov = 64;
  let fpTargetDolly = 0;
  let fpDolly = 0;
  let spOrbitDist = 2.25;
  let spTargetOrbitDist = 2.25;
  /** World-space free-orbit yaw in 2nd-person so Biggs turning never whips the camera around */
  let spOrbitFreeYaw: number | null = null;
  /** You've turned the close camera yourself. It keeps that angle, following him, until a view is picked again */
  let freeLook = false;
  let wasShowingYou = false;
  /** Sent across the floor by a tap: the house view keeps him in the picture */
  let followWalk = false;
  /** The house view has been turned by hand */
  let houseTurned = false;
  let spCurrentWorldYaw = 0;
  let spWorldYawInitialized = false;
  const spSmoothedPivot = new THREE.Vector3();
  let spPivotInitialized = false;
  let thirdPersonZoomTarget: number | null = null;
  const povPanOffset = new THREE.Vector3();
  const povPanTarget = new THREE.Vector3();
  const povPanRight = new THREE.Vector3();
  const povPanUp = new THREE.Vector3(0, 1, 0);
  const targetClampDelta = new THREE.Vector3();
  const activePointers = new Map<number, { x: number; y: number }>();
  let pinchPrevDist = 0;
  let pinchPrevMidX = 0;
  let pinchPrevMidY = 0;
  let pinchMoved = false;
  let multiTouchUsed = false;
  let pointerMaxTravel = 0;
  let controlsMovedDuringPress = false;
  let orbitDragging = false;
  let userCamNavUntil = 0;
  let lastWheelAt = 0;
  let markersZoomShown = false;
  let studioVisHold = false;
  let museumVisHold = false;
  let fpDragActive = false;
  let fpPanDragActive = false;
  let fpLastPointerX = 0;
  let fpLastPointerY = 0;
  const pressedKeys = new Set<string>();
  /** Where the on-screen joystick is pushed */
  const joystick = { x: 0, y: 0 };
  /** The JOG button held on screen; Shift on a keyboard does the same */
  let jogButton = false;
  const jogHeld = () => jogButton || pressedKeys.has('ShiftLeft') || pressedKeys.has('ShiftRight');
  /** Walk and jog top speeds on foot in the house, and loose in Nashville */
  const WALK_TOP = 2.15;
  const JOG_TOP = 3.95;
  const CITY_WALK_TOP = 3.4;
  const CITY_JOG_TOP = 5.7;
  /** The joystick is moving him, so the view follows along */
  let steering = false;
  // Driving: the vehicle he's in, if any, and every vehicle he can take
  interface DriveVehicle {
    name: string;
    group: THREE.Group;
    shade: THREE.Group;
    spec: VehicleSpec;
    citySpec: VehicleSpec;
    /** City spec with interstate top speed/accel, blended in on the highway */
    highwaySpec: VehicleSpec;
    /** Mutable spec actually stepped with while the blend is mid-way */
    blendedSpec: VehicleSpec;
    cityBoundary: DriveBoundary;
    state: VehicleState;
    home: { x: number; z: number; yaw: number };
    seat: { x: number; y: number; z: number; scale: number };
    wheels: { group: THREE.Object3D; front: boolean; radius: number; spin: number }[];
    steeringWheel: THREE.Object3D | null;
    interior: CarInteriorHandle | null;
    chauffeur?: THREE.Group;
  }
  const driveVehicles: DriveVehicle[] = [];
  let driving: DriveVehicle | null = null;
  /** Chauffeur trip bookkeeping: destination reached, waiting to park/exit */
  let chauffeurArrived: string | null = null;
  interface PassengerRide {
    kind: 'uber' | 'bus';
    group: THREE.Group;
    points: { x: number; z: number }[];
    seg: number;
    segDist: number;
    phase: 'arriving' | 'riding' | 'leaving';
    destName: string;
    fare: number;
    startedAt: number;
    wait: number;
    yaw: number;
  }
  let passengerRide: PassengerRide | null = null;
  let pendingRide: 'uber' | 'bus' | null = null;
  let uberMesh: THREE.Group | null = null;
  let busMesh: THREE.Group | null = null;
  /** 0 on streets, 1 up on the interstate: eases top speed/camera in and out */
  let highwayBlend = 0;
  let driverPov = false;
  let driverLookYaw = 0;
  let driverLookPitch = 0;
  let driverLookTargetYaw = 0;
  let driverLookTargetPitch = 0;
  let driverLookHeldUntil = 0;
  // The car elevator in the garage floor, and whether Biggs is loose in Nashville on foot
  const elevator = {
    phase: 'idle' as 'idle' | 'closing' | 'moving' | 'opening',
    y: 0,
    fromY: 0,
    toY: 0,
    t: 0,
    rails: 0,
    walkRider: false,
    /** The car assigned to the platform; never reset/move the platform under it */
    occupant: null as DriveVehicle | null,
    /** Turntable the car round on the ride, so it always faces the way out */
    turntable: false,
    fromYaw: 0,
    /** Fired once the rails are down at the far end */
    onArrive: null as (() => void) | null,
    quiet: false,
  };
  let cityWalk = false;
  /**
   * ONE auto-move job at a time, ONE car moving at a time. Biggs walks to
   * the chosen car himself and hops in; the car then rolls itself to the
   * platform (and back to its bay on return) with him in it. The only
   * driverless moves are elevator sole-occupancy blockers on the level
   * Biggs can't reach — a blocker on his own level refuses with a toast
   * naming the car, and he moves it himself. Spots (each car's bay,
   * platform) are single-occupancy reservations checked by full
   * footprint — a car only settles in a spot reserved for it and
   * verified empty, so two cars can never end up stacked.
   */
  interface AutoMoveJob {
    vehicle: DriveVehicle;
    why: string;
    dest: CarBay;
    onDone?: () => void;
    quiet?: boolean;
    /** Who is in the driver's seat for this move: Biggs, or nobody (blocker clearing only) */
    driver: 'biggs' | 'none';
    run?: AutoMoveRun;
    t: number;
    overlapFor: number;
  }
  let autoMove: AutoMoveJob | null = null;
  const autoMoveQueue: AutoMoveJob[] = [];
  type PickupPhase =
    | 'toCar'
    | 'toCityCar'
    | 'ready'
    | 'toPlatform'
    | 'descending'
    | 'returnToPlatform'
    | 'ascending'
    | 'parkBay';
  let pickupTrip: { vehicle: DriveVehicle; phase: PickupPhase; age: number; status: string; step?: string; walkPath?: { x: number; z: number }[]; stuck?: number } | null = null;
  /** How fast he's falling after stepping off something high in Nashville */
  let cityFallSpeed = 0;
  /**
   * One owner for which level he's on. Every house<->street transition
   * bumps the generation, so a stale elevator arrival or camera move from
   * the trip before can never throw him back to street level after he's
   * already inside. The lock stops a double-tap on arrival (the prompt
   * flips to the chauffeur prompt under the same finger) re-entering a car and
   * riding straight back down.
   */
  let levelGen = 0;
  let levelLockUntil = 0;
  // GPS route for the mini map and the car's centre screen
  let navRoute: NavRoute | null = null;
  let navProgress: NavProgress | null = null;
  let navCheckAge = 0;
  let driveHudAge = 0;
  let driveStuckFor = 0;
  let promptSpamAt = 0;
  /**
   * A short eased camera move between two framings (walk -> chase, chase <->
   * driver POV, elevator, telescope exit...). The target framing is worked
   * out fresh every frame and the blend chases it, so driving input is never
   * locked out; a fixed target is only for landing back on the house view.
   */
  interface CamBlend {
    t: number;
    dur: number;
    age: number;
    fromPos: THREE.Vector3;
    fromQuat: THREE.Quaternion;
    fromFov: number;
    lift: number;
    fixedPos: THREE.Vector3 | null;
    fixedQuat: THREE.Quaternion | null;
  }
  let camBlend: CamBlend | null = null;
  /** Biggs easing into (or out of) the driver's seat over ~300ms */
  interface BiggsBlend {
    t: number;
    dur: number;
    fromPos: THREE.Vector3;
    fromYaw: number;
    fromScale: number;
    /** Where he steps out to; null while getting in (the seat is the target) */
    exitPos: THREE.Vector3 | null;
    exitYaw: number;
  }
  let biggsBlend: BiggsBlend | null = null;
  let garageDoorAmount = 0;
  let driveBumpCooldown = 0;
  /** You walked him to where he's standing, so the view stays how it was when you let go */
  let parked = false;
  /** Seconds until the newsletter comes up, once the mailbox has been tapped */
  let mailboxOpens: number | null = null;
  /** The view has already come in close enough to see him since the last camera pick */
  let steerFramed = false;
  const markUserCameraNav = (holdMs = 420) => {
    const until = performance.now() + holdMs;
    if (until > userCamNavUntil) userCamNavUntil = until;
    if (showroomFocusHoldTimer < 3.5) showroomFocusHoldTimer = 3.5;
  };

  /** Where he took what he's holding from, so it goes back there */
  let takenFrom: { stand: THREE.Vector3; target: THREE.Vector3; facingY: number; spread: number; bayIdx?: number } | null = null;

  interface PendingPickup {
    kind: 'garment' | 'hangUp' | 'ipod' | 'lookbook';
    label: string;
    targetWorld: THREE.Vector3;
    hands: 'right' | 'left' | 'both';
    spread?: number;
    faceAfterYaw: number;
    reachStarted: boolean;
    bayIdx?: number;
    spec?: ShowroomMerchSpec;
    dock?: 'showroom' | 'studio';
  }

  let holdingItemSpec: ShowroomMerchSpec | null = null;
  let holdingFolder = false;
  /** About to pull the folder out, as soon as he's standing still */
  let fetchingFolder = false;
  /** 0 is behind his back, 1 is held up in both hands */
  let folderOut = 0;
  /** On his way to a prop in the studio */
  let actComing: StudioSet | null = null;
  /** He's on his way out back to play Star Struck */
  let squadBattleNext = false;
  let wasInYard = false;
  /** What he's doing on it: `step` counts through its moves, then stays at the end */
  let act: { set: StudioSet; step: number; t: number; from: THREE.Vector3; fromYaw: number; since: number; /** How far down the river */ drifted?: number } | null = null;
  /** On the roof and on his feet, free to walk about: where he's been sent, if anywhere, and whether he sits down there */
  let roofWalk: { route: NavPoint[]; then: 'stand' | 'sit' | 'ledge' | 'bar' | 'scope' | 'slide' } | null = null;
  /** Sitting on the front edge of the roof, not the sofa */
  let onLedge = false;
  /** What he does once he's up the steps */
  let roofPlan: RoofPlan = 'stand';
  let atSchedule: 'coming' | 'there' | null = null;
  let schedulePart: 'calendar' | 'map' = 'calendar';
  /** The view was switched while he's there, and each view needs its own spot */
  let scheduleViewChanged = false;
  /** Queued physical reach-and-grab choreography executed once Biggs walks up & faces the item */
  let pendingPickup: PendingPickup | null = null;
  /** Locker bay index whose hanging jersey Biggs currently took off the hook, or -1 */
  let takenLockerBayIndex = -1;
  /** Tracks whether the last 3D merch click targeted a specific Glass Locker bay or the rolling rack */
  let lastTappedMerchSource: { kind: 'locker' | 'rack'; bayIdx?: number; at: number } | null = null;
  /** Smoothed current locomotion speed (m/s) for natural acceleration/deceleration */
  let walkSpeedCurrent = 0;
  /** Taking a Quick Booking down on his clipboard */
  let writing = false;
  const bookingPad = buildBookingPad();
  let usingPhone = false;
  /** Seconds since the phone came out, or null when there's nothing left to wait for */
  let phoneWait: number | null = null;
  let usingPc = false;
  /** Seconds since Biggs sat at his 2F Studio PC, or null when idle */
  let pcWait: number | null = null;
  const heldFolder = villa.bookingFolder.clone();
  heldFolder.rotation.set(0, 0, 0);
  const liftFolderTab = folderTabs(heldFolder);
  let folderTab: BookMeGroupId | null = null;
  // Held like a folder: his left hand under it, his right on its edge, or on the tab that's open
  const folderGrip = { left: new THREE.Vector3(-0.185, -0.06, 0), right: new THREE.Vector3(0.09, -0.235, -0.005) };
  const folderHand = new THREE.Vector3();
  let holdingItemFlipped = false;
  let tryingOnItemId: string | null = null;
  let autoCycleTimer = 0;
  let autoCycleStep = 0;
  let carFlashTimer = 0;
  let lastNotifiedKey = '';

  function restoreTakenLockerBay() {
    if (takenLockerBayIndex < 0) return;
    const bay = villa.lockerBays[takenLockerBayIndex];
    if (bay && bay.bayGroup.userData.merchItemId) {
      bay.garmentMesh.visible = true;
    }
    takenLockerBayIndex = -1;
  }

  function letGoOfGarment() {
    restoreTakenLockerBay();
    takenFrom = null;
    holdingItemSpec = null;
    holdingItemFlipped = false;
    inspectedItemLabel = null;
    highlightedLockerBayIndex = -1;
    biggs.setHeldGarment(null);
    dropHeldPiece();
  }

  function cancelPendingPickup() {
    if (!pendingPickup && !biggs.isReaching()) return;
    const hangingUp = pendingPickup?.kind === 'hangUp';
    pendingPickup = null;
    biggs.cancelReachPickup();
    if (hangingUp) letGoOfGarment(); // sent off before he got there: it's back on its hanger anyway
  }

  // Cached TextureLoader for live Shopify merch photos mapped onto glass lockers, held prop, & 3D try-on
  const textureLoader = new THREE.TextureLoader();
  textureLoader.setCrossOrigin('anonymous');
  const merchTextureCache = new Map<string, THREE.Texture>();
  const merchTexturePending = new Map<string, Promise<THREE.Texture | null>>();

  const loadMerchTexture = (url?: string | null): Promise<THREE.Texture | null> => {
    if (!url) return Promise.resolve(null);
    const cached = merchTextureCache.get(url);
    if (cached) return Promise.resolve(cached);
    const pending = merchTexturePending.get(url);
    if (pending) return pending;

    const promise = new Promise<THREE.Texture | null>((resolve) => {
      textureLoader.load(
        url,
        (tex: THREE.Texture) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.needsUpdate = true;
          merchTextureCache.set(url, tex);
          merchTexturePending.delete(url);
          resolve(tex);
        },
        undefined,
        () => {
          merchTexturePending.delete(url);
          resolve(null);
        }
      );
    });
    merchTexturePending.set(url, promise);
    return promise;
  };

  /** Returns a transparent-background cutout texture for a garment (keying out white Shopify studio backdrops). */
  const loadMerchCutoutTexture = (
    itemId: string,
    url?: string | null
  ): Promise<THREE.Texture | null> => {
    const builtInArt = getProductArtUrl(itemId);
    if (builtInArt) return loadMerchTexture(builtInArt);
    if (!url) return Promise.resolve(null);
    const cacheKey = `cutout::${itemId}::${url}`;
    const cached = merchTextureCache.get(cacheKey);
    if (cached) return Promise.resolve(cached);
    const pending = merchTexturePending.get(cacheKey);
    if (pending) return pending;

    const promise = (async (): Promise<THREE.Texture | null> => {
      const cutoutUrl = await getMerchCutout(itemId, url).catch(() => null);
      if (disposed) return null;
      const finalSrc = cutoutUrl || url;
      return new Promise<THREE.Texture | null>((resolve) => {
        textureLoader.load(
          finalSrc,
          (tex: THREE.Texture) => {
            if (disposed) {
              tex.dispose();
              resolve(null);
              return;
            }
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.needsUpdate = true;
            merchTextureCache.set(cacheKey, tex);
            resolve(tex);
          },
          undefined,
          () => resolve(null)
        );
      });
    })().finally(() => {
      merchTexturePending.delete(cacheKey);
    });
    merchTexturePending.set(cacheKey, promise);
    return promise;
  };

  // The piece he's holding, in 3D
  let heldPiece: { itemId: string; ready: Promise<HeldClothes | null>; clothes?: HeldClothes | null } | null = null;
  const dropHeldPiece = () => {
    const old = heldPiece;
    heldPiece = null;
    void old?.ready.then((clothes) => clothes?.dispose());
  };
  /** Starts on the piece as he walks over, so it's there when he picks it up */
  const fetchHeldPiece = (itemId: string) => {
    dropHeldPiece();
    const piece: NonNullable<typeof heldPiece> = { itemId, ready: makeHeldClothes(itemId, !isMobile) };
    heldPiece = piece;
    void piece.ready.then((clothes) => {
      piece.clothes = clothes;
      if (!disposed && heldPiece === piece && holdingItemSpec?.itemId === itemId) showHeldPiece(holdingItemSpec);
    });
  };
  const showHeldPiece = (spec: ShowroomMerchSpec) => {
    biggs.setHeldGarment({
      frontTex: merchTextureCache.get(spec.frontImageUrl) ?? null,
      backTex: spec.backImageUrl ? merchTextureCache.get(spec.backImageUrl) ?? null : null,
      flipped: holdingItemFlipped,
      category: spec.category,
      clothes: heldPiece?.itemId === spec.itemId ? heldPiece.clothes : null,
    });
    if (heldPiece?.clothes && !isSoftwareGpu) renderer.shadowMap.needsUpdate = true;
  };

  let lockerCatalogGen = 0;

  const isJerseyMerchSpec = (item: ShowroomMerchSpec): boolean => {
    const hay = `${item.title} ${item.itemId}`.toLowerCase();
    if (!/\bjerseys?\b/.test(hay)) return false;
    if (/\b(pants?|shorts?|boxers?|briefs?|beanies?|hats?|caps?|bandanas?|socks?)\b/.test(hay)) {
      return false;
    }
    return true;
  };

  let bagShownUntil = 0;
  function syncBiggsShoppingBag(pulse = false) {
    // Only for a moment after something goes in it. He doesn't carry a full cart round the house
    if (pulse) bagShownUntil = performance.now() + 7000;
    biggs.setCarryingBag(bagItemCount > 0 && currentFloor === 'downstairs' && performance.now() < bagShownUntil, pulse);
  }
  syncBiggsShoppingBag(false);

  const { xCenter: sx, bottomZ: sbz, topZ: stz, bottomY: sby, topY: sty } = villa.stairwayConfig;

  function walkToMirror(item: string | null = null) {
    if (activeAudioInteraction) applyAudioInteraction(null);
    activityMode = 'window';
    targetPose = 'window';
    activePose = 'window';
    showroomWanderTimer = 0;
    showroomFocusHoldTimer = 14;
    buildPathTo(MIRROR_STOPS.closet);
    mirrorWait = 0;
    mirrorItem = item;
    mirrorArmed = false;
    if (povMode === 'third-person') triggerCameraPreset('closet');
    options.onToast?.('Heading to his closet');
  }

  function goToBlankRoom() {
    activityMode = 'showroom';
    targetPose = 'showroom';
    activePose = 'showroom';
    showroomFocusHoldTimer = 14;
    buildPathTo(BLANK_ROOM_STOP);
    if (povMode === 'third-person') triggerCameraPreset('blankRoom');
    options.onToast?.('Heading to the blank room');
    emitStateSnapshot(true);
  }

  /** Close third-person view of Biggs: `width` metres across, his chest at `height` of the screen from the top, and `aside` metres left of centre. */
  function focusOnHands(width: number, height: number, aside = 0) {
    const bx = biggs.root.position.x;
    const by = biggs.root.position.y;
    const bz = biggs.root.position.z;
    const zoom = (camera.right - camera.left) / width;
    const tall = (camera.top - camera.bottom) / zoom;
    const y = by + 1.3 - (0.5 - height) * tall;
    setViewInside(false);
    camTransition = {
      startPos: camera.position.clone(),
      endPos: new THREE.Vector3(bx + 1.7 + aside, y + 1.7, bz + 9.2),
      startTarget: controls.target.clone(),
      endTarget: new THREE.Vector3(bx + aside, y, bz),
      startZoom: camera.zoom,
      endZoom: zoom,
      t: 0,
      speed: 2.5,
    };
  }

  /** Like focusOnHands, but from right in front of him, so nothing in the room can get in between. */
  function focusOnHeld(width: number, height: number, aside = 0, standing: THREE.Vector3 = biggs.root.position) {
    const zoom = (camera.right - camera.left) / width;
    const tall = (camera.top - camera.bottom) / zoom;
    const ahead = new THREE.Vector3(Math.sin(arrivalFacingY), 0, Math.cos(arrivalFacingY));
    const target = standing.clone();
    target.y += 1.3 - (0.5 - height) * tall;
    target.x += ahead.z * aside;
    target.z -= ahead.x * aside;
    const endPos = target.clone().addScaledVector(ahead, 1.12);
    endPos.y += 0.16;
    setViewInside(false);
    camTransition = {
      startPos: camera.position.clone(),
      endPos,
      startTarget: controls.target.clone(),
      endTarget: target,
      startZoom: camera.zoom,
      endZoom: zoom,
      t: 0,
      speed: 2.5,
      onComplete: () => setViewInside(true, 0.45), // past the front glass, which would haze him over
    };
  }

  /** Pixels of the screen left above the form while an answer is typed on a phone */
  let writingRoom: number | null = null;
  /** The view to go back to: he's watched over his shoulder while he writes, whichever view it was */
  let povBeforeWriting: ShowroomPovMode | null = null;
  const padSpot = new THREE.Vector3();
  const padFrom = new THREE.Vector3();
  const padRight = new THREE.Vector3();
  const padUp = new THREE.Vector3();
  let padLineY = 0;
  /** The camera leans its head too, so his words don't slope as much */
  const SHOULDER_TILT = -0.34;
  /** How far you've dragged that view round him, up or down, and how far out you've pinched it */
  const writeView = { turn: 0, tilt: 0, out: 1 };
  const writeNow = { turn: 0, tilt: 0, out: 1 };
  let writeRoll = SHOULDER_TILT;

  /** Behind and above his right shoulder, looking down at the page, with his writing hand on the far side */
  function overShoulder(dt: number) {
    const phoneScreen = getAspect() < 0.8;
    // The whole page while there's room for it, or the line he's on
    padLineY = THREE.MathUtils.damp(padLineY, writingRoom ? bookingPad.lineY() - 0.015 : 0.01, 5, dt);
    padSpot.set(0, padLineY, 0);
    bookingPad.group.updateWorldMatrix(true, false);
    bookingPad.group.localToWorld(padSpot);
    (['turn', 'tilt', 'out'] as const).forEach((k) => {
      writeNow[k] = THREE.MathUtils.damp(writeNow[k], writeView[k], 10, dt);
    });
    // From over his shoulder, unless you've gone round to look from somewhere else
    const round = Math.abs(shortestAngleDelta(0, writeNow.turn));
    const moved = THREE.MathUtils.smoothstep(Math.max(round, Math.abs(writeNow.tilt) * 1.6), 0.1, 1.1);
    writeRoll = SHOULDER_TILT * (1 - moved);
    const up = THREE.MathUtils.clamp(0.91 + writeNow.tilt, 0.05, 1.4);
    padFrom
      .set(-0.837 * Math.cos(up), Math.sin(up), -0.547 * Math.cos(up))
      .applyAxisAngle(fpRotAxisY, biggs.root.rotation.y + writeNow.turn);
    padSpot.y += 0.12 * moved;
    const room = phoneScreen ? (writingRoom ?? viewH * 0.54) : viewH;
    const seen = writingRoom ? Math.min(0.42, writingRoom / 780) : 0.58; // metres of page, top to bottom
    const pixelsPerMetre = Math.min((room * 0.86) / seen, viewW / 0.42);
    const lens = 2 * Math.tan(THREE.MathUtils.degToRad(fpCamera.fov / 2));
    const away = Math.max(0.62 + 0.55 * moved, viewH / (pixelsPerMetre * lens)) * writeNow.out;
    // The form is under him on a phone, and to the right on a wide screen
    padRight.copy(padFrom).negate().cross(fpRotAxisY).normalize();
    padUp.copy(padFrom).negate().cross(padRight).negate();
    padUp.multiplyScalar(Math.cos(writeRoll)).addScaledVector(padRight, -Math.sin(writeRoll));
    const metres = (away * lens) / viewH;
    spLookTarget
      .copy(padSpot)
      .addScaledVector(padUp, phoneScreen ? -(viewH / 2 - room / 2) * metres : 0)
      .addScaledVector(padRight, phoneScreen ? 0 : viewW * 0.14 * metres);
    spCamPos.copy(spLookTarget).addScaledVector(padFrom, away);
    const walls = moved > 0 && currentFloor !== 'stairs' ? closeWalls() : null;
    if (walls) {
      spCamPos.x = THREE.MathUtils.clamp(spCamPos.x, walls[0], walls[1]);
      spCamPos.z = THREE.MathUtils.clamp(spCamPos.z, walls[2], walls[3]);
      spCamPos.y = Math.max(spCamPos.y, biggs.root.position.y + 0.25);
    }
  }

  function setWritingRoom(room: number | null) {
    writingRoom = room;
  }

  function endWritingView() {
    if (!povBeforeWriting) return;
    const back = povBeforeWriting;
    povBeforeWriting = null;
    applyPovMode(back, false);
  }

  function setWriting(next: boolean) {
    if (next === writing || !holdingFolder) return;
    writing = next;
    if (writing) {
      bookingPad.setNotes([], false);
      biggs.setHeldProp(bookingPad.group, bookingPad.grip);
      writingRoom = null;
      padLineY = 0;
      writeView.turn = writeView.tilt = writeNow.turn = writeNow.tilt = 0;
      writeView.out = writeNow.out = 1;
      povBeforeWriting = povMode;
      applyPovMode('second-person', false);
      // Starts a little further back and glides in
      overShoulder(0);
      fpCamera.position.copy(spCamPos).addScaledVector(padFrom, 0.5);
    } else {
      biggs.setHeldProp(heldFolder, folderGrip);
      endWritingView();
      if (povMode === 'third-person') focusOnHeld(getAspect() < 0.8 ? 1.3 : 3.4, getAspect() < 0.8 ? 0.33 : 0.42);
      else fpTargetPitch = povMode === 'first-person' ? -0.2 : 0.2;
    }
    emitStateSnapshot(true);
  }

  function releaseFolder() {
    fetchingFolder = false;
    writing = false;
    endWritingView();
    if (!holdingFolder) return;
    holdingFolder = false;
    folderTab = null;
    liftFolderTab(null, 10);
    biggs.setHeldProp(null);
    villa.bookingFolder.visible = true;
  }

  /** At the library: on his way over, or with a course open in his hands */
  let libraryVisit: 'soon' | 'now' | null = null;
  let readingCourse = 0;
  let bookOut = 0;
  let readingRoom: number | null = null;
  /** The view to go back to: you read it through his eyes, whichever view it was */
  let povBeforeReading: ShowroomPovMode | null = null;
  let readingPage = 0;
  const bookEye = new THREE.Vector3();
  const bookAxis = new THREE.Vector3();
  const bookTurn = new THREE.Quaternion();
  const bookEyeNow = new THREE.Vector3();
  const bookTurnNow = new THREE.Quaternion();
  let bookSeen = false;
  villa.library.onPages((pages) => {
    if (libraryVisit === 'now') options.onBookOpen?.(pages);
  });

  /** Square on to the page, as big as it goes in the room above the panel: one page at a time on a phone, both on a wide screen */
  function lookAtPage(dt: number) {
    const { spots, pageSize, book } = villa.library;
    const phoneScreen = getAspect() < 0.8;
    const spot = phoneScreen ? (readingPage % 2 ? spots.right : spots.left) : spots.both;
    spot.updateWorldMatrix(true, false);
    spot.getWorldPosition(bookEye);
    spot.getWorldQuaternion(bookTurn);
    const size = book.scale.x;
    const top = phoneScreen ? 64 : 84; // clear of the buttons along the top
    // With the text open over most of it, the page stays the size it was
    const room = phoneScreen ? Math.max(readingRoom ?? 0, viewH * 0.56) : viewH;
    const across = phoneScreen ? viewW : Math.max(420, viewW - 480);
    const tall = Math.max(160, room - top - 10);
    const pixelsPerMetre = Math.min((across * 0.97) / ((phoneScreen ? pageSize.w : pageSize.w * 2.12) * size), tall / (pageSize.h * size));
    const lens = 2 * Math.tan(THREE.MathUtils.degToRad(fpCamera.fov / 2));
    bookEye.addScaledVector(bookAxis.set(0, 0, 1).applyQuaternion(bookTurn), viewH / (pixelsPerMetre * lens));
    bookEye.addScaledVector(bookAxis.set(0, 1, 0).applyQuaternion(bookTurn), -(viewH / 2 - (top + tall / 2)) / pixelsPerMetre);
    if (!phoneScreen) bookEye.addScaledVector(bookAxis.set(1, 0, 0).applyQuaternion(bookTurn), (viewW - across) / 2 / pixelsPerMetre);
    if (!bookSeen) {
      bookSeen = true;
      bookEyeNow.copy(fpCamera.position);
      bookTurnNow.copy(fpCamera.quaternion);
    }
    const ease = 1 - Math.exp(-7 * dt);
    bookEyeNow.lerp(bookEye, ease);
    bookTurnNow.slerp(bookTurn, ease);
    fpCamera.position.copy(bookEyeNow);
    fpCamera.quaternion.copy(bookTurnNow);
  }

  function goToLibrary(index = 0) {
    activityMode = 'window';
    targetPose = 'window';
    activePose = 'window';
    const there = libraryVisit === 'now';
    readingCourse = index;
    if (there) {
      readingPage = 0;
      options.onBookOpen?.(villa.library.take(index));
    }
    else {
      buildPathTo(LIBRARY_STOP);
      libraryVisit = 'soon';
    }
    if (povMode === 'third-person') triggerCameraPreset(getAspect() < 0.8 ? 'library-open' : 'library');
    options.onOpenLibrary?.(index);
    emitStateSnapshot(true);
  }

  function putBookBack() {
    if (libraryVisit === 'now') {
      biggs.setHeldProp(null);
      villa.library.take(null);
      options.onBookOpen?.(null);
    }
    libraryVisit = null;
    readingRoom = null;
    if (!povBeforeReading) return;
    const back = povBeforeReading;
    povBeforeReading = null;
    applyPovMode(back, false);
  }

  /** Once he's there he takes it off the shelf and opens it */
  function updateReading(dt: number) {
    if (!libraryVisit) return;
    if (libraryVisit === 'soon') {
      if (waypoints.length > 0) return;
      libraryVisit = 'now';
      bookOut = 0;
      const pages = villa.library.take(readingCourse);
      readingPage = 0;
      bookSeen = false;
      povBeforeReading = povMode;
      if (povMode !== 'first-person') applyPovMode('first-person', false);
      options.onBookOpen?.(pages);
      biggs.setHeldProp(villa.library.book, villa.library.bookGrip);
      arrivalClip = 'holdUp';
      biggs.playClip('holdUp', 0.26);
      emitStateSnapshot(true);
    }
    villa.library.update(dt);
    bookOut = Math.min(1, bookOut + dt * 2);
    const out = 1 - (1 - bookOut) ** 3;
    const close = povMode === 'first-person';
    const { book } = villa.library;
    book.scale.setScalar(THREE.MathUtils.lerp(0.45, close ? 0.85 : 1.15, out));
    book.position.set(0, THREE.MathUtils.lerp(-0.42, close ? -0.02 : -0.2, out), THREE.MathUtils.lerp(-0.2, close ? 0 : -0.09, out));
    book.rotation.set(THREE.MathUtils.lerp(1.1, 0.42, out), 0, 0);
  }

  function goToClock() {
    activityMode = 'showroom';
    targetPose = 'showroom';
    activePose = 'showroom';
    showroomFocusHoldTimer = 14;
    buildPathTo(CLOCK_STOP);
    if (povMode === 'third-person') triggerCameraPreset('clock');
    emitStateSnapshot(true);
  }

  /** At the tour globe: on his way over, or turning it */
  let globeVisit: 'soon' | 'now' | null = null;
  let globePlace: string | null = null;
  let globeRoom: number | null = null;
  let povBeforeGlobe: ShowroomPovMode | null = null;

  function goToGlobe(placeId: string | null = null) {
    globePlace = placeId;
    if (globeVisit === 'now') {
      if (placeId) villa.globe.show(placeId);
    } else {
      activityMode = 'window';
      targetPose = 'window';
      activePose = 'window';
      buildPathTo(GLOBE_STOP);
      globeVisit = 'soon';
      if (povMode === 'third-person') triggerCameraPreset('globe');
    }
    options.onOpenGlobe?.(placeId);
    emitStateSnapshot(true);
  }

  function letGoOfGlobe() {
    if (!globeVisit) return;
    globeVisit = null;
    globeRoom = null;
    villa.globe.show(null);
    if (!povBeforeGlobe) return;
    const back = povBeforeGlobe;
    povBeforeGlobe = null;
    applyPovMode(back, false);
  }

  /** Once he's there he puts his hands on it, and it comes round to the place that's picked */
  function updateGlobe(dt: number) {
    villa.globe.update(dt, globeVisit === 'now');
    if (globeVisit !== 'soon' || waypoints.length > 0) return;
    globeVisit = 'now';
    povBeforeGlobe = povMode;
    if (povMode !== 'second-person') applyPovMode('second-person', false);
    if (globePlace) villa.globe.show(globePlace);
    arrivalClip = 'useRadio';
    biggs.playClip('useRadio', 0.34);
    emitStateSnapshot(true);
  }

  /** From the front, as big as it goes in the room the panel leaves, with him at the side of it */
  function frameGlobe() {
    const phoneScreen = getAspect() < 0.8;
    const top = phoneScreen ? 64 : 84;
    const room = phoneScreen ? Math.max(globeRoom ?? viewH * 0.5, viewH * 0.32) : viewH;
    const across = phoneScreen ? viewW : Math.max(420, viewW - 480);
    const tall = Math.max(150, room - top - 8);
    const lens = 2 * Math.tan(THREE.MathUtils.degToRad(fpCamera.fov / 2));
    const pixelsPerMetre = Math.min(across / 1.72, tall / 1.42);
    const away = Math.min(6.2, viewH / (pixelsPerMetre * lens));
    const x = GLOBE.x + 0.2;
    spCamPos.set(x, 5.22, GLOBE.z - away);
    spLookTarget.set(x - (viewW - across) / 2 / pixelsPerMetre, GLOBE.y + 0.05 - (viewH / 2 - (top + tall / 2)) / pixelsPerMetre, GLOBE.z);
  }

  /** Out over Nashville, as if through the telescope: where, how far it's been turned by hand, and how far along the flight there is */
  let cityVisit: { place: CityPlace; yaw: number; pitch: number; zoom: number; still: number; t: number; seconds: number; back: ShowroomPovMode } | null = null;
  let cityRoom: number | null = null;
  const calmMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const cityFrom = { at: new THREE.Vector3(), turn: new THREE.Quaternion(), fov: 52 };
  const cityEye = new THREE.Vector3();
  const cityTo = new THREE.Vector3();
  const cityTurn = new THREE.Quaternion();
  /** He's by the telescope when it's used from the roof */
  const SCOPE_SIDE: NavPoint = { x: SCOPE.x, z: SCOPE.z - 0.62 };

  /** What time it looks like outside: real Nashville time, everywhere */
  const timeOut = (): TimeOfDayMode => liveSkySlot();

  function seeCity(placeId: string) {
    const place = CITY_PLACES.find(({ id }) => id === placeId) ?? CITY_PLACES[0];
    if (cityVisit?.place === place) return timeOut() === 'night';
    if (!cityVisit) {
      const back = povMode;
      const fromHouse = !isPerspectivePov();
      if (fromHouse) applyPovMode('second-person', false);
      cityVisit = { place, yaw: 0, pitch: 0, zoom: 1, still: 0, t: 0, seconds: 0, back };
      if (fromHouse) {
        // From just over the front of the roof
        fpCamera.position.set(SCOPE.x, SCOPE.y + 1.6, SCOPE.z + 0.6);
        fpCamera.lookAt(SCOPE.x, SCOPE.y - 2, SCOPE.z + 60);
      }
      if (onRoof() && act?.set === 'roof') walkRoofTo(SCOPE_SIDE, 'scope');
    }
    cityFrom.at.copy(fpCamera.position);
    cityFrom.turn.copy(fpCamera.quaternion);
    cityFrom.fov = fpCamera.fov;
    const [r, up, o] = place.from;
    const far = cityFrom.at.distanceTo(cityEye.set(-r, STREET + up, o));
    Object.assign(cityVisit, { place, yaw: 0, pitch: 0, zoom: 1, still: 0, t: 0, seconds: calmMotion ? 0.01 : THREE.MathUtils.clamp(1.3 + far / 700, 1.4, 3) });
    emitStateSnapshot(true);
    return timeOut() === 'night';
  }

  function leaveCity() {
    if (!cityVisit) return;
    const { back } = cityVisit;
    cityVisit = null;
    cityRoom = null;
    fpCamera.near = 0.025;
    fpCamera.updateProjectionMatrix();
    if (back !== 'third-person') glideFromHere();
    else {
      // Ease back onto the house framing instead of cutting from the telescope
      startCamBlend(0.45, housePose({ pos: new THREE.Vector3(), quat: new THREE.Quaternion() }));
      applyPovMode(back, false);
    }
    emitStateSnapshot(true);
  }

  /** What the finger adds to where it's looking. The slow sway starts again from there */
  const citySway = () => (cityVisit && !calmMotion ? Math.sin(cityVisit.still * 0.15) * 0.15 : 0);
  function turnCity(dx: number, dy: number) {
    if (!cityVisit || cityVisit.t < 0.6) return;
    cityVisit.yaw = THREE.MathUtils.clamp(cityVisit.yaw + citySway() - dx * 0.0042, -1.25, 1.25);
    cityVisit.pitch = THREE.MathUtils.clamp(cityVisit.pitch + dy * 0.003, -0.5, 0.6);
    cityVisit.still = 0;
  }

  function frameCity(dt: number) {
    if (!cityVisit) return;
    const { place, zoom } = cityVisit;
    cityVisit.t = Math.min(1, cityVisit.t + dt / cityVisit.seconds);
    if (cityVisit.t >= 1) cityVisit.still += dt;
    const [tr, tup, to] = place.to;
    const [fr, fup, fo] = place.from;
    cityTo.set(-tr, STREET + tup, to);
    cityEye.set(-fr, STREET + fup, fo).sub(cityTo);
    const away = cityEye.length() * zoom;
    const yaw = Math.atan2(cityEye.x, cityEye.z) + cityVisit.yaw + citySway();
    const pitch = THREE.MathUtils.clamp(Math.asin(cityEye.y / cityEye.length()) + cityVisit.pitch, 0.04, 1.3);
    cityEye.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(away).add(cityTo);
    // On a tall screen the view's taller too, so as much fits across it
    const wide = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(20)) / getAspect()));
    const fov = THREE.MathUtils.clamp(Math.max(place.lens, wide), 34, 74);
    const e = cityVisit.t * cityVisit.t * (3 - 2 * cityVisit.t);
    fpCamera.fov = THREE.MathUtils.lerp(cityFrom.fov, fov, e);
    // There's nothing close by out there, and what's far off sorts itself out better this way
    fpCamera.near = THREE.MathUtils.lerp(0.05, 1.5, Math.min(1, e * 5));
    fpCamera.clearViewOffset();
    fpCamera.updateProjectionMatrix();
    // Up over whatever's in the way, then down to it
    fpCamera.position.lerpVectors(cityFrom.at, cityEye, e);
    fpCamera.position.y += Math.sin(Math.PI * e) * Math.min(150, cityFrom.at.distanceTo(cityEye) * 0.2);
    fpCamera.lookAt(cityTo);
    // In the middle of what the panel leaves
    const lower = (viewH - Math.max(cityRoom ?? viewH * 0.7, viewH * 0.3)) / 2;
    fpCamera.rotateX(-Math.atan((2 * lower * Math.tan(THREE.MathUtils.degToRad(fpCamera.fov / 2))) / viewH));
    if (cityVisit.t < 1) {
      cityTurn.copy(fpCamera.quaternion);
      fpCamera.quaternion.copy(cityFrom.turn).slerp(cityTurn, THREE.MathUtils.smoothstep(cityVisit.t, 0, 0.55));
    }
  }

  /** Up close to the tour map on his wall: the city it's in on, or null for all of it */
  let mapVisit: { place: string | null; moved: boolean } | null = null;
  let mapRoom: number | null = null;
  /** What's in the middle of the part of the screen that's free, and how many pixels a metre of the wall is */
  const mapNow = { y: 0, z: 0, scale: 160, tilt: 0 };
  const mapMiddle = new THREE.Vector3();
  const mapRay = new THREE.Vector3();
  const mapPlane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0);
  /** The close cameras glide there and back, from wherever they were */
  const glide = { from: new THREE.Vector3(), turn: new THREE.Quaternion(), to: new THREE.Quaternion(), t: 1 };
  function glideFromHere() {
    if (isPerspectivePov()) {
      glide.from.copy(fpCamera.position);
      glide.turn.copy(fpCamera.quaternion);
    } else {
      // The house's camera has no distance to speak of: from as far off as makes things the size they are now
      const away = (camera.top - camera.bottom) / camera.zoom / (2 * Math.tan(THREE.MathUtils.degToRad(fpCamera.fov / 2)));
      glide.from.subVectors(camera.position, controls.target).setLength(away).add(controls.target);
      glide.turn.copy(camera.quaternion);
    }
    glide.t = 0;
  }
  function updateGlide(dt: number) {
    if (glide.t >= 1 || !isPerspectivePov()) return;
    glide.t = Math.min(1, glide.t + dt * 2);
    const t = glide.t * glide.t * (3 - 2 * glide.t);
    glide.to.copy(fpCamera.quaternion);
    fpCamera.position.lerpVectors(glide.from, fpCamera.position, t);
    fpCamera.quaternion.copy(glide.turn).slerp(glide.to, t);
  }

  function openMap(placeId: string | null) {
    if (!atSchedule || schedulePart !== 'map') goToSchedule('map');
    if (!mapVisit) {
      if (isPerspectivePov()) glideFromHere();
      else {
        // The house's camera goes in from the view it has now
        camTransition = null;
        controls.enabled = false;
        setViewInside(true);
        mapNow.y = controls.target.y;
        mapNow.z = controls.target.z;
        mapNow.scale = (viewH * camera.zoom) / (camera.top - camera.bottom);
        mapNow.tilt = camera.position.y - controls.target.y;
      }
      mapVisit = { place: placeId, moved: false };
      if (isPerspectivePov()) frameMap(9);
    }
    mapVisit.place = placeId;
    mapVisit.moved = false;
    villa.scheduleWall.showCity(placeId);
    // Through his own eyes he'd be standing in front of it
    biggs.root.visible = povMode !== 'first-person';
    options.onOpenMap?.(placeId);
    emitStateSnapshot(true);
  }

  function letGoOfMap() {
    if (!mapVisit) return;
    mapVisit = null;
    mapRoom = null;
    villa.scheduleWall.showCity(null);
    biggs.root.visible = true;
    if (isPerspectivePov()) glideFromHere();
    else controls.enabled = true;
  }

  /** The part of the screen that's free for the map */
  function mapSpace() {
    const phoneScreen = getAspect() < 0.8;
    const top = phoneScreen ? 64 : 84;
    const room = phoneScreen ? Math.max(mapRoom ?? viewH * 0.5, viewH * 0.32) : viewH;
    return { across: phoneScreen ? viewW : Math.max(420, viewW - 480), top, tall: Math.max(150, room - top - 8) };
  }
  /** As far out as it goes: the whole map */
  const wholeMapScale = () => {
    const { across, tall } = mapSpace();
    const { wide, tall: high } = villa.scheduleWall.cityView(null, mapMiddle);
    return Math.min(across / wide, tall / high);
  };
  /** Never off the edge of the map */
  function keepOnMap() {
    const { across, tall } = mapSpace();
    const { wide, tall: high } = villa.scheduleWall.cityView(null, mapMiddle);
    const [z, y] = [(wide - across / mapNow.scale) / 2, (high - tall / mapNow.scale) / 2].map((reach) => Math.max(0, reach));
    mapNow.z = THREE.MathUtils.clamp(mapNow.z, mapMiddle.z - z, mapMiddle.z + z);
    mapNow.y = THREE.MathUtils.clamp(mapNow.y, mapMiddle.y - y, mapMiddle.y + y);
  }

  /** Square on to the map, with the city as big as it goes in the room above the panel */
  function frameMap(dt: number) {
    if (!mapVisit) return;
    const { across, top, tall } = mapSpace();
    const ease = 1 - Math.exp(-6.5 * dt);
    if (!mapVisit.moved) {
      const { wide, tall: high } = villa.scheduleWall.cityView(mapVisit.place, mapMiddle);
      mapNow.scale = THREE.MathUtils.lerp(mapNow.scale, Math.min(across / wide, tall / high), ease);
      mapNow.y = THREE.MathUtils.lerp(mapNow.y, mapMiddle.y, ease);
      mapNow.z = THREE.MathUtils.lerp(mapNow.z, mapMiddle.z, ease);
    }
    mapNow.tilt *= 1 - ease;
    // Looking at the east wall (+X), right on the screen is +Z
    const y = mapNow.y - (viewH / 2 - (top + tall / 2)) / mapNow.scale;
    const z = mapNow.z + (viewW - across) / 2 / mapNow.scale;
    if (isPerspectivePov()) {
      const lens = 2 * Math.tan(THREE.MathUtils.degToRad(fpCamera.fov / 2));
      fpCamera.position.set(mapMiddle.x - viewH / (mapNow.scale * lens), y, z);
      fpCamera.lookAt(mapMiddle.x, y, z);
      return;
    }
    const { pos, target } = CAMERA_PRESETS.map;
    camera.position.set(pos.x, y + mapNow.tilt, z);
    controls.target.set(target.x, y, z);
    camera.lookAt(controls.target);
    camera.zoom = (mapNow.scale * (camera.top - camera.bottom)) / viewH;
    camera.updateProjectionMatrix();
  }

  /**
   * The close camera square on to him, in the part of the screen a panel leaves: getting dressed at the mirror or
   * wherever he is, or up on the runway for a job. Whatever's between the two of them is left out of the picture.
   */
  interface Portrait {
    on: 'dressing' | 'show';
    /** Which side of him the camera's on, and how far round he's been turned from facing it */
    yaw: number;
    spin: number;
    /** From head to toe (0) to his face and chest (1) */
    close: number;
    /** The camera waits here for him to walk up. Left out, it's on him */
    at?: THREE.Vector3;
    /** The view to go back to */
    back: ShowroomPovMode;
    /** He's there, and turned round */
    ready: boolean;
    /** The view goes straight there, rather than gliding over */
    cut?: boolean;
  }
  let portrait: Portrait | null = null;
  let portraitRoom: number | null = null;
  /** How far the pose he's in turns him, and how long he still holds it */
  let poseTurn = 0;
  let poseFor = Infinity;
  /** Where the picture's shifted to, how many pixels a metre is, and how close in it is, on their way there */
  const portraitLens = { x: 0, y: 0, scale: 0, close: 0 };
  const portraitAt = new THREE.Vector3();
  /** Nothing nearer the camera than this far in front of him is drawn */
  const PORTRAIT_CLEAR = 1.1;
  /** Off to one side of the mirror, so his back shows in it next to him */
  const MIRROR_SIDE = 0.34;
  const SHOW_POSES: ModelPoseId[] = ['chain-flex', 'hip-pop', 'cover-three-quarter', 'bboy-cross', 'shades-adjust', 'hype-throw'];
  let showPose = 0;
  /** Where he was getting dressed before the show */
  let showFrom: { stop: PoseTarget; yaw: number; back: ShowroomPovMode } | null = null;

  /** On the way he's going when he's on the stairs */
  const mirrorAhead = () => 'closet' as const;
  const mirrorHere = () =>
    Object.values(MIRROR_STOPS).find((stop) => stop.floor === currentFloor && Math.hypot(biggs.root.position.x - stop.pos.x, biggs.root.position.z - stop.pos.z) < 0.6);

  function holdPose(pose: ModelPoseId, seconds = Infinity) {
    poseTurn = biggs.strikePose(pose);
    poseFor = seconds;
  }

  function startDressing() {
    if (portrait) return;
    if (activeAudioInteraction) applyAudioInteraction(null);
    cancelPendingPickup();
    releasePhone();
    releasePc();
    releaseFolder();
    letGoOfGarment(); // he's putting it on
    mirrorWait = null;
    mirrorItem = null;
    // On his feet first
    if (act && !roofWalk) {
      if (act.set === 'roof') standOnRoof();
      else leaveStudioSet();
    } else if (roofWalk) roofWalk.route = [];
    else if (seat || satDown) getUp();
    else if (['sleep', 'lounge', 'work'].includes(activePose) && currentFloor !== 'stairs') {
      const spot = nav.nearest(currentFloor, biggs.root.position.x, biggs.root.position.z);
      activityMode = targetPose = activePose = currentFloor === 'downstairs' ? 'showroom' : 'window';
      buildPathTo({
        floor: currentFloor,
        pos: new THREE.Vector3(spot.x, groundAt(currentFloor, spot.x, spot.z), spot.z),
        facingY: biggs.root.rotation.y,
        clip: 'showroom',
        label: 'Getting dressed',
      });
    } else if (currentFloor !== 'stairs') {
      waypoints = [];
      arrivalFacingY = biggs.root.rotation.y;
    }
    // Nobody gets dressed on the stairs
    const cut = currentFloor === 'stairs' && !act;
    if (cut) appearAt(MIRROR_STOPS[mirrorAhead()]);
    portrait = { on: 'dressing', yaw: 0, spin: 0, close: 0, back: povMode, ready: false, cut };
    emitStateSnapshot(true);
  }

  /** Once he's on his feet he turns to the camera, which comes round to him */
  function updatePortrait(dt: number) {
    if (!portrait) return;
    showroomFocusHoldTimer = 30; // he stays put
    if (!portrait.ready) {
      const busy = waypoints.length > 0 || currentFloor === 'stairs' || seat !== null || satDown || actComing !== null || biggs.isReaching() || (act !== null && !roofWalk) || Boolean(roofWalk?.route.length);
      if (busy || fpPendingEnter) return;
      const mirror = mirrorHere();
      if (mirror) portrait.yaw = mirror.facingY + Math.PI + MIRROR_SIDE;
      else if (povMode === 'first-person') portrait.yaw = biggs.root.rotation.y;
      else {
        // He turns to whichever side you're on
        const from = isPerspectivePov() ? fpCamera.position : portraitAt.subVectors(camera.position, controls.target).add(biggs.root.position);
        portrait.yaw = Math.atan2(from.x - biggs.root.position.x, from.z - biggs.root.position.z);
      }
      portrait.back = povMode;
      portrait.ready = true;
      portraitLens.scale = portraitLens.close = 0;
      if (povMode === 'first-person' || portrait.cut) glide.t = 1; // out of his own eyes, it cuts
      else glideFromHere();
      if (povMode !== 'second-person') applyPovMode('second-person', false);
      arrivalClip = 'showroom';
      biggs.playClip('showroom', 0.3);
      biggs.setPlumbobVisible(false);
      holdPose('relaxed-stand');
    }
    if (poseFor < Infinity) {
      poseFor -= dt;
      if (poseFor <= 0) holdPose('relaxed-stand');
    }
    if (act && !roofWalk && act.step < movesOf(act.set).length) return; // still walking up to it
    arrivalFacingY = portrait.yaw + portrait.spin + poseTurn;
  }

  /** The camera on all of him in that part of the screen, or closer in, straight away or on its way there */
  function aimPortrait({ yaw, close, at }: Portrait, space: { x: number; y: number; wide: number; tall: number }, ease: number) {
    const lens = portraitLens;
    const go = (from: number, to: number) => from + (to - from) * ease;
    lens.close = go(lens.close, close);
    const mix = (far: number, near: number) => THREE.MathUtils.lerp(far, near, lens.close);
    const scale = Math.min(space.wide / mix(1.12, 0.84), space.tall / mix(2.05, 0.94));
    lens.scale = lens.scale ? go(lens.scale, scale) : scale;
    lens.x = go(lens.x, viewW / 2 - (space.x + space.wide / 2));
    lens.y = go(lens.y, viewH / 2 - (space.y + space.tall / 2));
    const middle = portraitAt.copy(at ?? biggs.root.position);
    middle.y += mix(0.965, 1.4);
    const away = viewH / (lens.scale * 2 * Math.tan(THREE.MathUtils.degToRad(fpCamera.fov / 2)));
    fpCamera.position.set(middle.x + Math.sin(yaw) * away, middle.y + 0.12, middle.z + Math.cos(yaw) * away);
    fpCamera.lookAt(middle);
  }

  /** The picture's shifted rather than the camera, so he's never looked at from the floor */
  function setPortraitLens(near: number) {
    const { x, y } = portraitLens;
    fpCamera.near = near;
    if (Math.abs(x) + Math.abs(y) > 0.5) fpCamera.setViewOffset(viewW, viewH, x, y, viewW, viewH);
    else fpCamera.clearViewOffset();
    fpCamera.updateProjectionMatrix();
  }

  /** Above the panel on a phone, and beside it on anything wider */
  function portraitSpace() {
    const phoneScreen = viewW < 640;
    const top = phoneScreen ? 58 : 28;
    const bottom = phoneScreen ? Math.max(portraitRoom ?? viewH * 0.55, viewH * 0.32) : viewH;
    return { x: 0, y: top, wide: phoneScreen ? viewW : Math.max(240, viewW - 480), tall: Math.max(170, bottom - top - 12) };
  }

  const PLAIN_NEAR = 0.025;
  function framePortrait(dt: number) {
    if (portrait?.ready && isPerspectivePov()) {
      aimPortrait(portrait, portraitSpace(), 1 - Math.exp(-7 * dt));
      updateGlide(dt);
      setPortraitLens(Math.max(PLAIN_NEAR, fpCamera.position.distanceTo(portraitAt) - PORTRAIT_CLEAR));
      return;
    }
    const gliding = glide.t < 1;
    updateGlide(dt);
    if (portraitLens.x === 0 && portraitLens.y === 0 && fpCamera.near === PLAIN_NEAR) return;
    // On its way back to the usual view of him
    const ease = isPerspectivePov() ? Math.exp(-9 * dt) : 0;
    portraitLens.x = Math.abs(portraitLens.x) < 1 ? 0 : portraitLens.x * ease;
    portraitLens.y = Math.abs(portraitLens.y) < 1 ? 0 : portraitLens.y * ease;
    portraitAt.copy(biggs.root.position).setY(biggs.root.position.y + 1);
    setPortraitLens(gliding && isPerspectivePov() ? Math.max(PLAIN_NEAR, fpCamera.position.distanceTo(portraitAt) - PORTRAIT_CLEAR) : PLAIN_NEAR);
  }

  function endPortrait() {
    if (!portrait) return;
    const { back, ready, yaw, at } = portrait;
    portrait = null;
    portraitRoom = null;
    poseFor = Infinity;
    poseTurn = 0;
    biggs.strikePose(null);
    if (!ready) return;
    biggs.setPlumbobVisible(true);
    if (waypoints.length === 0) {
      // He turns back to the mirror, so the view from behind has the room at its back and not the wall
      const mirror = mirrorHere();
      if (mirror) arrivalFacingY = mirror.facingY;
      else if (back === 'second-person' && closeSide === 'behind') arrivalFacingY = yaw + Math.PI;
      else if (!act) arrivalFacingY = biggs.root.rotation.y;
    }
    if (back !== 'third-person') {
      if (back === 'first-person') {
        biggs.root.rotation.y = arrivalFacingY; // it cuts, so he's round already
        applyPovMode(back, false);
      } else {
        glideFromHere();
        spCurrentWorldYaw = spOrbitFreeYaw = yaw;
        spWorldYawInitialized = true;
        markUserCameraNav(1100); // it waits where it is while he turns
      }
      return;
    }
    // The house's camera takes over from right there
    const { scale, x, y } = portraitLens;
    applyPovMode(back, false);
    const middle = portraitAt.copy(at ?? biggs.root.position);
    middle.y += 0.965 - y / scale;
    middle.x += (Math.cos(yaw) * x) / scale;
    middle.z -= (Math.sin(yaw) * x) / scale;
    controls.target.copy(middle);
    camera.position.set(middle.x + Math.sin(yaw) * 1.05, middle.y, middle.z + Math.cos(yaw) * 1.05);
    camera.zoom = (scale * (camera.top - camera.bottom)) / viewH;
    camera.updateProjectionMatrix();
  }

  /** There in a blink, the way a film cuts to the next place */
  function appearAt(target: PoseTarget) {
    buildPathTo(target);
    waypoints = [];
    biggs.root.position.copy(target.pos);
    biggs.root.rotation.y = arrivalFacingY = target.facingY;
    currentFloor = target.floor;
    activityMode = targetPose = activePose = currentFloor === 'downstairs' ? 'showroom' : 'window';
    walkSpeedCurrent = 0;
    wasInYard = inYard();
    spPivotInitialized = spWorldYawInitialized = false;
    biggs.playClip(target.clip, 0.01);
  }

  function startShow() {
    // Again, from backstage: he's still going back to where he got dressed
    if (portrait?.on !== 'show') {
      const { x, z } = biggs.root.position;
      const mirror = mirrorHere();
      const floor = currentFloor === 'upstairs' ? 'upstairs' : 'downstairs';
      showFrom = {
        stop: mirror ?? (onRoof() || currentFloor === 'stairs' ? MIRROR_STOPS.closet : { floor, pos: new THREE.Vector3(x, groundAt(floor, x, z), z), facingY: biggs.root.rotation.y, clip: 'showroom', label: 'Getting dressed' }),
        yaw: portrait?.ready ? portrait.yaw : biggs.root.rotation.y,
        back: portrait?.back ?? povMode,
      };
      if (onRoof()) showFrom.yaw = MIRROR_STOPS.closet.facingY + Math.PI + MIRROR_SIDE;
    }
    portrait = null; // the view goes straight there
    const start = new THREE.Vector3(RUNWAY.x, STAGE.top, RUNWAY_WALK.end - 2.2);
    appearAt({ floor: 'downstairs', pos: start, facingY: 0, clip: 'walk', label: 'On the runway' });
    act = { set: 'stage', step: 0, t: 0.24, from: start.clone().setZ(RUNWAY_WALK.end - 2.9), fromYaw: 0, since: 0 };
    biggs.strikePose(null);
    poseTurn = 0;
    poseFor = Infinity;
    showPose = Math.floor(Math.random() * SHOW_POSES.length);
    portrait = { on: 'show', yaw: 0.14, spin: 0, close: 0, at: new THREE.Vector3(RUNWAY.x, STAGE.top, RUNWAY_WALK.end), back: showFrom?.back ?? 'third-person', ready: true };
    portraitLens.scale = portraitLens.close = 0;
    glide.t = 1;
    if (povMode !== 'second-person') applyPovMode('second-person', false);
    biggs.setPlumbobVisible(false);
    emitStateSnapshot(true);
  }

  function endShow() {
    if (portrait?.on !== 'show' || !showFrom) return;
    const { stop, yaw, back } = showFrom;
    showFrom = null;
    portrait = null;
    biggs.strikePose(null);
    appearAt(stop);
    portrait = { on: 'dressing', yaw, spin: 0, close: 0, back, ready: true };
    portraitLens.scale = portraitLens.close = 0;
    glide.t = 1;
    biggs.root.rotation.y = arrivalFacingY = yaw;
    arrivalClip = 'showroom';
    biggs.playClip('showroom', 0.01);
    holdPose('relaxed-stand');
    emitStateSnapshot(true);
  }

  function releasePhone() {
    phoneWait = null;
    if (!usingPhone) return;
    usingPhone = false;
    biggs.setPhoneOut(false);
  }

  function releasePc() {
    pcWait = null;
    usingPc = false;
  }

  /** He stays sat down for his phone */
  const onASeat = () => (seat !== null && seat.part !== 'off') || (act === null && activePose === 'lounge' && waypoints.length === 0);

  function takeOutRemote() {
    if (driving || slideRide || cityWalk) return;
    releasePhone();
    remoteOut = true;
    // His POV: camera glides in over his shoulder looking down at the remote in his hand
    if (povMode === 'third-person') focusOnHands(getAspect() < 0.85 ? 1.15 : 1.7, 0.22, 0);
  }
  function putAwayRemote() {
    remoteOut = false;
  }
  function takeOutPhone() {
    if (activeAudioInteraction) applyAudioInteraction(null);
    cancelPendingPickup();
    restoreTakenLockerBay();
    releaseFolder();
    releasePc();
    holdingItemSpec = null;
    holdingItemFlipped = false;
    inspectedItemLabel = null;
    highlightedLockerBayIndex = -1;
    biggs.setHeldGarment(null);
    if (roofWalk) roofWalk.route = [];
    if (act && !roofWalk) leaveStudioSet();
    // Pull straight out of his pocket right where he's standing (only finish stairs if mid-climb)
    else if (currentFloor !== 'stairs') {
      waypoints = [];
      arrivalFacingY = biggs.root.rotation.y;
      if (!onASeat()) {
        arrivalClip = 'holdUp';
        const floor = currentFloor;
        activityMode = floor === 'downstairs' ? 'showroom' : 'window';
        targetPose = activityMode;
        activePose = activityMode;
      }
    }
    phoneWait = 0;
    options.onToast?.('Biggs pulled out his iPhone Duo');
    emitStateSnapshot(true);
  }

  /** Runs right on the spot: pull iPhone Duo out of pocket, wake screen, then open WClub Social. */
  function updatePhone(dt: number) {
    if (phoneWait === null) return;
    if (!usingPhone) {
      usingPhone = true;
      biggs.setPhoneOut(true);
      if (!onASeat()) biggs.playClip('holdUp', 0.24);
      if (povMode === 'third-person') {
        const aspect = getAspect();
        // Over his shoulder: head/shoulder frame the left edge, his phone sits right of centre
        if (aspect < 0.85) focusOnHands(1.18, 0.3, 0.3);
        else focusOnHands(2.2, 0.52, 0.72);
      } else if (povMode === 'first-person') {
        fpTargetYaw = arrivalFacingY;
        fpTargetPitch = -0.16;
      } else {
        fpTargetYaw = 0;
        fpTargetPitch = 0.1;
      }
      emitStateSnapshot(true);
    }
    phoneWait += dt;
    if (phoneWait > 0.65) {
      phoneWait = null;
      options.onPhoneReady?.();
    }
  }

  function openStudioPc() {
    if (activeAudioInteraction) applyAudioInteraction(null);
    cancelPendingPickup();
    restoreTakenLockerBay();
    releaseFolder();
    releasePhone();
    holdingItemSpec = null;
    holdingItemFlipped = false;
    inspectedItemLabel = null;
    highlightedLockerBayIndex = -1;
    biggs.setHeldGarment(null);
    activityMode = 'work';
    targetPose = 'work';
    activePose = 'work';
    buildPathTo(POSE_TARGETS.work);
    pcWait = 0;
    if (povMode === 'third-person') triggerCameraPreset('studio');
    options.onToast?.('Biggs is opening WClubBiggs VIP on his Studio PC');
    emitStateSnapshot(true);
  }

  /** Runs once Biggs reaches his 2F Studio PC: sit & type, frame the screen, then open the PC display. */
  function updatePc(dt: number) {
    if (pcWait === null) return;
    if (!usingPc) {
      usingPc = true;
      biggs.playClip('work', 0.28);
      if (povMode === 'third-person') {
        triggerCameraPreset('studio');
      } else if (povMode === 'first-person') {
        fpTargetYaw = 0;
        fpTargetPitch = -0.06;
      } else {
        fpTargetYaw = secondPersonYaw(); // over his shoulder, where the screen shows
        fpTargetPitch = 0.18;
      }
      emitStateSnapshot(true);
    }
    pcWait += dt;
    if (pcWait > 0.75) {
      pcWait = null;
      options.onPcReady?.();
    }
  }

  /** The museum is left of this, through the doorway behind the stairs */
  const MUSEUM_EDGE_X = -0.6;
  /** Top of the stairs, on the way to that doorway */
  const LANDING = { x: STAIRS.x, z: STAIRWELL.z0 - 0.6 };
  /** And on the way into the loft */
  const INTO_LOFT = { x: STAIRWELL.x1 + 0.4, z: STAIRWELL.z0 - 0.45 };
  /** Out on top of the house, over all the rooms */
  const onRoof = () => biggs.root.position.y > ROOF.y - 0.45; // sitting on the ledge he's a little lower
  const inMuseum = () => currentFloor === 'upstairs' && !onRoof() && biggs.root.position.x < MUSEUM_EDGE_X;
  /** The studio is left of this, through the doorway behind the stairs */
  const STUDIO_EDGE_X = -0.55;
  /** In the blank room, behind the showroom (not the yard, though it's past the back wall) */
  const inBlankRoom = () => {
    const { x, y, z } = biggs.root.position;
    return y < 1.85 && x >= BLANK_ROOM.x0 && x <= BLANK_ROOM.x1 && z >= BLANK_ROOM.z0 && z <= BLANK_ROOM.z1;
  };
  /** Out the back door */
  const inYard = () => biggs.root.position.y < 1.85 && biggs.root.position.z < OUTSIDE_Z && !inBlankRoom();
  const inCloset = () => currentFloor === 'upstairs' && act?.set !== 'roof' && !onRoof() && biggs.root.position.x > CLOSET.x0 - 0.1 && biggs.root.position.z > CLOSET.z0;
  const inVipLounge = () => {
    const { x, z } = biggs.root.position;
    return (
      onRoof() &&
      x >= VIP_LOUNGE.x0 - 0.08 &&
      x <= VIP_LOUNGE.x1 + 0.08 &&
      z >= VIP_LOUNGE.z0 - 0.08 &&
      z <= VIP_LOUNGE.z1 + 1.05
    );
  };
  const onField = () => inYard() && biggs.root.position.z < FIELD_EDGE_Z;
  /** In the entry hall, behind the front door */
  const inHall = () => {
    const { x, y, z } = biggs.root.position;
    return y < 1.85 && x > -3.24 && x < -0.68 && z > HALL.z0 - 0.05 && z < FRONT_DOOR.z;
  };
  /** Out of the front door, on the driveway */
  const outFront = () => {
    const { x, y, z } = biggs.root.position;
    return y < 1.85 && z > (x > -3.24 && x < -0.5 ? FRONT_DOOR.z : x < 0 ? TALL_HALL.z1 : 1.8 + DEEPER);
  };
  /** On the high dive he's as high up as the loft, but still in the studio */
  const inStudio = () => act?.set === 'dive' || (biggs.root.position.y < 1.85 && biggs.root.position.x < STUDIO_EDGE_X && !inYard() && !inHall() && !outFront());
  const inGarage = () => inStudio() && act === null && biggs.root.position.x < GARAGE.x1 && biggs.root.position.z > GARAGE.z0;
  /** The ground under him: the patio's stage, VIP dais and steps are higher than the rest */
  const groundAt = (floor: NavFloor, x: number, z: number) =>
    floor === 'upstairs'
      ? UPPER_Y
      : floor === 'roof'
      ? x >= VIP_LOUNGE.x0 && x <= VIP_LOUNGE.x1 && z >= VIP_LOUNGE.z0 && z <= VIP_LOUNGE.z1
        ? ROOF.y + VIP_LOUNGE.daisHeight
        : roofHeight(x, z)
      : z < OUTSIDE_Z && !(x >= BLANK_ROOM.x0 && x <= BLANK_ROOM.x1 && z >= BLANK_ROOM.z0 && z <= BLANK_ROOM.z1)
      ? patioHeight(x, z)
      : LOWER_Y;
  /** The deck and the path to it stand a little proud of the gravel */
  const roofHeight = (x: number, z: number) => {
    const { deck, hatch, steps } = ROOF;
    const onDeck = x > deck.x0 - 0.05 && x < deck.x1 && z > deck.z0 && z < deck.z1;
    const onPath = x > hatch.x0 && x <= deck.x0 && Math.abs(z - steps.head) < 0.45;
    return onDeck ? ROOF.y : onPath ? ROOF.y - 0.01 : ROOF.y - 0.055;
  };
  /** The floor he's walking on */
  const floorUnder = (): NavFloor => (onRoof() ? 'roof' : currentFloor === 'downstairs' ? 'downstairs' : 'upstairs');

  /** Sends him to one of the studio's props, where he climbs on, jumps in or picks it up. */
  function goToStudio(set?: StudioSet) {
    if (set && act?.set === set) {
      if (set === 'roof') goToRoof('sit');
      return;
    }
    if (activeAudioInteraction) applyAudioInteraction(null);
    restoreTakenLockerBay();
    holdingItemSpec = null;
    holdingItemFlipped = false;
    inspectedItemLabel = null;
    highlightedLockerBayIndex = -1;
    biggs.setHeldGarment(null);
    activityMode = 'showroom';
    targetPose = 'showroom';
    activePose = 'showroom';
    if (set) {
      const { stand, preset, label, toast, fromLoft } = STUDIO_SETS[set];
      if (fromLoft) activityMode = targetPose = activePose = 'window';
      const first = STUDIO_SETS[set].moves[0];
      buildPathTo({
        floor: fromLoft ? 'upstairs' : 'downstairs',
        pos: new THREE.Vector3(stand[0], fromLoft ? UPPER_Y : LOWER_Y, stand[1]),
        facingY: first ? Math.atan2(first.to[0] - stand[0], first.to[2] - stand[1]) : set === 'selfie' ? -Math.PI / 2 : 0,
        clip: 'showroom',
        label,
      });
      actComing = set;
      options.onToast?.(toast);
      if (povMode === 'third-person') triggerCameraPreset(preset);
    } else {
      buildPathTo(STUDIO_STOP);
      if (povMode === 'third-person') triggerCameraPreset('ugc');
    }
    emitStateSnapshot(true);
  }

  function playSquadBattle() {
    if (squadBattleNext) {
      // Asked again on the way there: he's on the field already
      waypoints = [];
      currentFloor = arrivalFloor = 'downstairs';
      biggs.root.position.copy(YARD_STOP.pos);
      biggs.root.rotation.y = arrivalFacingY = YARD_STOP.facingY;
      biggs.playClip(YARD_STOP.clip, 0.1);
      openSquadBattle();
      return;
    }
    goToYard(YARD_STOP);
    squadBattleNext = true;
    emitStateSnapshot(true);
  }

  function openSquadBattle() {
    squadBattleNext = false;
    emitStateSnapshot(true);
    options.onOpenSquadBattle?.();
  }

  /** Sends him through the shop and out the back door */
  function goToYard(stop: PoseTarget = PATIO_STOP) {
    if (activeAudioInteraction) applyAudioInteraction(null);
    restoreTakenLockerBay();
    holdingItemSpec = null;
    holdingItemFlipped = false;
    inspectedItemLabel = null;
    highlightedLockerBayIndex = -1;
    biggs.setHeldGarment(null);
    activityMode = 'showroom';
    targetPose = 'showroom';
    activePose = 'showroom';
    buildPathTo(stop);
    if (povMode === 'third-person' && stop !== FRONT_STOP) triggerCameraPreset(stop === YARD_STOP ? 'backyard' : 'patio');
    emitStateSnapshot(true);
  }

  /** Out through the front door and onto the walkway */
  function goToFrontDoor() {
    goToYard(FRONT_STOP);
    if (povMode === 'third-person') triggerCameraPreset('front-door');
  }

  /** Puts down whatever the act had him holding or running. He's still on the prop until he walks off. */
  function endAct() {
    if (!act) return;
    const { set } = act;
    act = null;
    roofWalk = null;
    onLedge = false;
    if (set === 'lift') {
      biggs.setHeldProp(null);
      villa.studio.setLifting(false);
    }
    if (set === 'selfie') biggs.setPhoneOut(false);
    if (set === 'cave') {
      biggs.setHeldProp(null);
      villa.studio.setGaming(false);
    }
    if (set === 'treadmill') villa.studio.setRunning(false);
    villa.studio.bendBoard(0);
    biggs.root.rotation.x = 0;
    biggs.root.rotation.z = 0;
  }

  /** Beside the roof sofa, where he sits down from */
  /** Just behind the cushion on the front edge */
  const LEDGE_SIDE: NavPoint = { x: LEDGE.x, z: LEDGE.z - 0.62 };
  const ROOF_SEAT_SIDE: NavPoint = { x: ROOF.seat.x - 0.25, z: ROOF.seat.z - 0.62 };

  /** Gets him on his feet up on the roof, to be walked anywhere on it. He stays up there until he takes the hatch or is sent somewhere else. */
  function standOnRoof() {
    if (act?.set !== 'roof' || !onRoof()) return;
    if (roofWalk) {
      roofWalk.route = [];
      roofWalk.then = 'stand';
      return;
    }
    // Up off the edge first
    roofWalk = { route: onLedge ? [LEDGE_SIDE] : [], then: 'stand' };
    onLedge = false;
    arrivalFacingY = biggs.root.rotation.y;
    arrivalClip = 'window';
    biggs.playClip('window', 0.3);
    if (povMode === 'third-person') triggerCameraPreset('roof-walk');
    emitStateSnapshot(true);
  }

  /** Where he stands at the bar, and whether the menu opens once he's there */
  const BAR_SPOT: NavPoint = { x: BAR.standX, z: BAR.z };
  const atBar = () => onRoof() && Math.hypot(biggs.root.position.x - BAR_SPOT.x, biggs.root.position.z - BAR_SPOT.z) < 0.3;
  let menuNext = false;

  /** Up to the roof: to stand about, sit on the sofa, or go to the bar and maybe open its menu */
  function goToRoof(plan: RoofPlan) {
    roofPlan = plan;
    if (act?.set !== 'roof') {
      goToStudio('roof');
      return;
    }
    if (!onRoof() || act.step === 0) return; // still on his way up
    if (plan === 'vip') {
      walkRoofTo({ x: 2.22, z: -0.95 }, 'stand'); // red carpet apron
    } else if (plan === 'sit') {
      if (roofWalk || onLedge) walkRoofTo(ROOF_SEAT_SIDE, 'sit');
    } else if (plan === 'ledge') {
      if (!onLedge || roofWalk) walkRoofTo(LEDGE_SIDE, 'ledge');
    } else if (plan === 'stand') standOnRoof();
    else {
      walkRoofTo(BAR_SPOT, 'bar');
      menuNext = plan === 'menu';
      if (povMode === 'third-person') triggerCameraPreset('bar');
    }
  }

  function walkRoofTo(spot: NavPoint, then: 'stand' | 'sit' | 'ledge' | 'bar' | 'scope' | 'slide' = 'stand') {
    const offSeat = seat?.spot.from;
    seat = seatNext = null;
    satDown = false;
    standOnRoof();
    if (!roofWalk) return;
    cancelPendingPickup();
    releaseFolder();
    releasePhone();
    const { x, z } = biggs.root.position;
    const from = offSeat ?? nav.nearest('roof', x, z);
    const route = nav.path('roof', from, spot);
    if (!route.length && Math.hypot(spot.x - from.x, spot.z - from.z) > 0.25) {
      // No way there without crossing something solid: he stays put
      options.onToast?.("Can't get there from here");
      roofWalk.route = [];
      roofWalk.then = 'stand';
      emitStateSnapshot(true);
      return;
    }
    roofWalk.route = [...(Math.hypot(from.x - x, from.z - z) > 0.05 ? [from] : []), ...route];
    roofWalk.then = then;
    menuNext = false;
    emitStateSnapshot(true);
  }

  const movesOf = (set: StudioSet) => (set === 'roof' && onLedge ? [...STUDIO_SETS.roof.moves.slice(0, -1), LEDGE_SIT] : STUDIO_SETS[set].moves);

  /** One frame of walking to where he was sent on the roof */
  function updateRoofWalk(dt: number) {
    if (!act || !roofWalk || roofWalk.route.length === 0) return;
    const { root } = biggs;
    const { x, z } = roofWalk.route[0];
    const last = roofWalk.route.length === 1;
    const gap = Math.hypot(x - root.position.x, z - root.position.z);
    const roofTop = jogHeld() ? JOG_TOP : WALK_TOP;
    const step = (last ? THREE.MathUtils.clamp(gap * 4, 0.7, roofTop) : roofTop) * dt;
    if (gap > step + 0.02) {
      const yaw = Math.atan2(x - root.position.x, z - root.position.z);
      root.position.x += Math.sin(yaw) * step;
      root.position.z += Math.cos(yaw) * step;
      root.position.y = groundAt('roof', root.position.x, root.position.z);
      root.rotation.y += shortestAngleDelta(root.rotation.y, yaw) * Math.min(1, dt * 9.5);
      arrivalFacingY = root.rotation.y;
      biggs.playClip(jogHeld() ? 'jog' : 'walk', 0.2);
      biggs.setMotionHints(roofTop / WALK_TOP, 0);
      return;
    }
    root.position.set(x, groundAt('roof', x, z), z);
    roofWalk.route.shift();
    if (roofWalk.route.length > 0) return;
    if (roofWalk.then === 'sit' || roofWalk.then === 'ledge') {
      // The last of his moves up here is sitting down
      onLedge = roofWalk.then === 'ledge';
      const moves = movesOf('roof');
      roofWalk = null;
      act.step = moves.length - 1;
      act.t = 0;
      act.from.copy(root.position);
      act.fromYaw = root.rotation.y;
      biggs.playClip(moves[act.step].clip, 0.25);
      if (povMode === 'third-person') triggerCameraPreset(onLedge ? 'ledge' : 'roof');
    } else if (roofWalk.then === 'slide') {
      roofWalk = null;
      startSlideRide();
      return;
    } else {
      if (roofWalk.then === 'bar') arrivalFacingY = Math.PI / 2; // to the counter
      if (roofWalk.then === 'scope') arrivalFacingY = 0; // to the view
      biggs.playClip('window', 0.28);
      if (menuNext) {
        menuNext = false;
        options.onOpenHouseMenu?.();
      }
    }
    emitStateSnapshot(true);
  }

  /** Out of the river: the closest spot on dry land that he can walk from */
  const nearestBank = () => nav.nearest('downstairs', biggs.root.position.x, biggs.root.position.z);

  function leaveStudioSet() {
    if (!act) return;
    if (act.set === 'swim') {
      const bank = nearestBank();
      const byField = bank.z < FIELD_EDGE_Z;
      buildPathTo({
        floor: 'downstairs',
        pos: new THREE.Vector3(bank.x, groundAt('downstairs', bank.x, bank.z), bank.z),
        facingY: biggs.root.rotation.y,
        clip: 'showroom',
        label: (byField ? YARD_STOP : PATIO_STOP).label,
      });
      if (povMode === 'third-person') triggerCameraPreset(byField ? 'backyard' : 'patio');
      emitStateSnapshot(true);
      return;
    }
    const { set } = act;
    const { stand: [x, z], fromLoft } = STUDIO_SETS[set];
    if (set === 'dive' && biggs.root.position.y < 1.85) {
      buildPathTo({ floor: 'downstairs', pos: new THREE.Vector3(-4.02, LOWER_Y, BOWL.z), facingY: 0.3, clip: 'showroom', label: STUDIO_STOP.label });
      if (povMode === 'third-person') triggerCameraPreset('ugc');
      emitStateSnapshot(true);
      return;
    }
    if (fromLoft) {
      buildPathTo({ floor: 'upstairs', pos: new THREE.Vector3(1.75, UPPER_Y, 4.2), facingY: 0.3, clip: 'window', label: 'Back in the loft' });
      if (povMode === 'third-person') triggerCameraPreset('upstairs');
      emitStateSnapshot(true);
      return;
    }
    const outdoors = POOLSIDE.includes(set);
    buildPathTo({ floor: 'downstairs', pos: new THREE.Vector3(x, LOWER_Y, z), facingY: 0.3, clip: 'showroom', label: (outdoors ? PATIO_STOP : STUDIO_STOP).label });
    if (povMode === 'third-person') triggerCameraPreset(outdoors ? 'patio' : 'ugc');
    emitStateSnapshot(true);
  }

  /** Something he was asked to hold, and until when */
  let asked: HandItem | null = null;
  let askedUntil = 0;
  /** He was told to have a drink, rather than having one because he sat down */
  let wantsEnergy = false;
  biggs.onDressed((itemIds) => options.onDressed?.(itemIds));
  biggs.onCharged(() => {
    options.onDrank?.(wantsEnergy);
    wantsEnergy = false;
  });
  const askToHold = (item: HandItem, seconds: number) => {
    asked = item;
    askedUntil = performance.now() + seconds * 1000;
  };
  let remoteOut = false;
  const inHand = (): HandItem | null => {
    if (remoteOut && !driving && !slideRide && !usingPhone) return 'remote';
    if (cardTrip) return 'card';
    if (act && !roofWalk) return act.step >= STUDIO_SETS[act.set].moves.length ? STUDIO_SETS[act.set].holds ?? null : null;
    if (asked && performance.now() < askedUntil && currentFloor !== 'stairs') return asked;
    // At a bar or on a lounger he has a Some Smooth
    return seat?.part === 'sat' && seat.spot.clip !== 'lounge' && !usingPhone ? 'drink' : null;
  };

  /** A sent booking's card on its way to the calendar, then the map */
  let cardTrip: { id: string; part: 'calendar' | 'map'; t: number; flying: THREE.Mesh | null } | null = null;
  const flyFrom = new THREE.Vector3();
  const flyTo = new THREE.Object3D();
  const flySpin = new THREE.Quaternion();
  const CARD_IN_HAND = 0.17;
  const CARD_PIN_PRESS = 0.28;
  const emptyHand = () => {
    biggs.handCard.children.slice().forEach((card: THREE.Object3D) => {
      biggs.handCard.remove(card);
      (card as THREE.Mesh).geometry.dispose();
    });
    biggs.flickCard(0);
  };
  const cardTargetZ = (id: string, part: 'calendar' | 'map') => {
    if (villa.scheduleWall.cardSpot(id, part, flyTo)) {
      return THREE.MathUtils.clamp(flyTo.position.z, 2.34, 5.02);
    }
    return part === 'calendar' ? SCHEDULE_WALL.calendarZ : SCHEDULE_WALL.mapZ;
  };
  function pinBookingCard(id: string): boolean {
    endCardTrip();
    const card = villa.scheduleWall.copyCard(id, CARD_IN_HAND);
    if (!card) {
      villa.scheduleWall.landCard(id, 'calendar');
      villa.scheduleWall.landCard(id, 'map');
      return false;
    }
    villa.scheduleWall.turnToCard(id);
    goToSchedule('calendar', cardTargetZ(id, 'calendar'));
    biggs.handCard.add(card);
    cardTrip = { id, part: 'calendar', t: 0, flying: null };
    return true;
  }
  /** Whatever happens, the card ends up on the wall */
  function endCardTrip() {
    if (!cardTrip) return;
    const { id, flying } = cardTrip;
    cardTrip = null;
    if (flying) {
      scene.remove(flying);
      flying.geometry.dispose();
    }
    emptyHand();
    villa.scheduleWall.landCard(id, 'calendar');
    villa.scheduleWall.landCard(id, 'map');
  }
  function updateCardTrip(dt: number, turnLeft: number) {
    if (!cardTrip) return;
    // Sent somewhere else on the way
    if (!atSchedule || schedulePart !== cardTrip.part) return endCardTrip();
    if (atSchedule !== 'there' || waypoints.length > 0) return;
    const { id, part } = cardTrip;
    const wall = villa.scheduleWall;
    if (cardTrip.t === 0 && (Math.abs(turnLeft) > 0.2 || (part === 'calendar' && !wall.turnToCard(id)))) return;
    cardTrip.t += dt;
    const t = cardTrip.t;
    // Stands right in front of the wall, raises the card cleanly, and reaches forward to press-pin it straight onto the board
    const RAISE = 0.28;
    const REACH = 0.78;
    if (t < REACH) {
      const reachK = t < RAISE ? THREE.MathUtils.smoothstep(t, 0, RAISE) * -0.25 : THREE.MathUtils.mapLinear(THREE.MathUtils.smoothstep(t, RAISE, REACH), 0, 1, -0.25, 1.0);
      biggs.flickCard(reachK);
      return;
    }
    if (t < REACH + CARD_PIN_PRESS) {
      if (!cardTrip.flying) {
        const flying = wall.copyCard(id, CARD_WIDTH[part]);
        if (!flying) return endCardTrip();
        biggs.handCard.getWorldPosition(flyFrom);
        scene.add(flying);
        cardTrip.flying = flying;
        biggs.handCard.children[0].visible = false;
      }
      const card = cardTrip.flying;
      if (!wall.cardSpot(id, part, flyTo)) return endCardTrip();
      const k = THREE.MathUtils.smoothstep((t - REACH) / CARD_PIN_PRESS, 0, 1);
      card.position.lerpVectors(flyFrom, flyTo.position, k);
      card.quaternion.copy(flyTo.quaternion).multiply(flySpin.setFromAxisAngle(FLAT_SPIN, (1 - k) * 0.22));
      card.scale.setScalar(THREE.MathUtils.lerp(CARD_IN_HAND / CARD_WIDTH[part], 1, k));
      biggs.flickCard(THREE.MathUtils.lerp(1.0, 0.35, k));
      return;
    }
    if (cardTrip.flying) {
      scene.remove(cardTrip.flying);
      cardTrip.flying.geometry.dispose();
      cardTrip.flying = null;
      wall.landCard(id, part);
      if (part === 'map') emptyHand();
      else biggs.flickCard(0);
      options.onCardPinned?.(part);
    }
    if (part === 'map') {
      cardTrip = null;
    } else if (t > REACH + CARD_PIN_PRESS + 0.95) {
      goToSchedule('map', cardTargetZ(id, 'map'));
      cardTrip = { id, part: 'map', t: 0, flying: null };
      biggs.handCard.children[0].visible = true; // the one for the map
    }
  }

  const actTo = new THREE.Vector3();
  let diveSplashed = false;
  function launchDiveFromBoard() {
    if (act || slideRide) return;
    const { root } = biggs;
    steering = false;
    waypoints = [];
    seat = seatNext = null;
    satDown = false;
    diveSplashed = false;
    act = { set: 'dive', step: 2, t: 0, from: root.position.clone(), fromYaw: root.rotation.y, since: 0 };
    biggs.playClip('divePose', 0.12);
    if (povMode === 'third-person') triggerCameraPreset('high-dive');
    options.onToast?.('Head-first dive into the cereal pit! 🥣');
    emitStateSnapshot(true);
  }
  function updateAct(dt: number, elapsed: number) {
    const { root } = biggs;
    if (actComing) {
      const set = actComing;
      actComing = null;
      diveSplashed = false;
      act = { set, step: 0, t: 0, from: root.position.clone(), fromYaw: root.rotation.y, since: 0 };
      freeLook = false;
      if (set === 'lift') {
        villa.studio.setLifting(true);
        biggs.setHeldProp(villa.studio.dumbbell, villa.studio.dumbbellGrip);
      }
      if (set === 'swim') villa.backyard.patio.setFloat(...RIVER_STEPS.on, 0, 0);
      if (set === 'selfie') biggs.setPhoneOut(true);
      if (set === 'cave') {
        villa.studio.setGaming(true);
        biggs.setHeldProp(villa.studio.controller, villa.studio.controllerGrip);
      }
      if (STUDIO_SETS[set].moves.length === 0) biggs.playClip(STUDIO_SETS[set].clip, 0.3);
      else biggs.playClip(STUDIO_SETS[set].moves[0].clip, 0.2);
      emitStateSnapshot(true);
    }
    if (!act) return;
    if (roofWalk) {
      updateRoofWalk(dt);
      return;
    }
    const { clip } = STUDIO_SETS[act.set];
    const moves = movesOf(act.set);
    const move = moves[act.step];
    if (move) {
      act.t = Math.min(1, act.t + dt / move.seconds);
      const t =
        move.clip === 'walk' || move.clip === 'jog' || move.clip === 'climb' || move.clip === 'divePose'
          ? act.t
          : act.t * act.t * (3 - 2 * act.t);
      root.position.lerpVectors(act.from, actTo.set(...move.to), t);
      if (move.hop) root.position.y += move.hop * 4 * act.t * (1 - act.t);
      const turn = Math.atan2(Math.sin(move.yaw - act.fromYaw), Math.cos(move.yaw - act.fromYaw));
      arrivalFacingY = root.rotation.y = act.fromYaw + turn * Math.min(1, act.t * 1.6);
      if (act.set === 'dive') {
        // Springboard flex on sprint & launch hurdle
        villa.studio.bendBoard(
          act.step === 1
            ? act.t * 0.42
            : act.step === 2
              ? 0.42 + 0.58 * Math.sin(act.t * Math.PI)
              : act.step === 3
                ? Math.max(0, 1 - act.t * 3.5) * Math.cos(act.t * 22) * 0.35
                : 0
        );
        // True head-first dive rotation: hurdle pitch -> horizontal swan dive -> steep head-first needle plunge -> upright bob
        if (act.step === 2) {
          root.rotation.x = THREE.MathUtils.lerp(0, 0.58, THREE.MathUtils.smoothstep(act.t, 0, 1));
        } else if (act.step === 3) {
          root.rotation.x = THREE.MathUtils.lerp(0.58, 2.78, THREE.MathUtils.smoothstep(act.t, 0, 0.86));
          if (!diveSplashed && root.position.y < BOWL.milk + 0.45) {
            diveSplashed = true;
            currentFloor = 'downstairs';
            villa.studio.splash(BOWL.x, BOWL.z);
            villa.funSlide.splash();
          }
        } else if (act.step === 4) {
          root.rotation.x = THREE.MathUtils.lerp(2.78, 0, THREE.MathUtils.smoothstep(act.t, 0, 0.55));
        } else {
          root.rotation.x = 0;
        }
      }
      biggs.setMotionHints(
        move.clip === 'jog' ? 1.55 : move.clip === 'walk' || move.clip === 'climb' ? 0.8 : move.clip === 'divePose' ? 1.35 : 0,
        0
      );
      if (act.t < 1) return;
      if (act.set === 'dive' && act.step === 3 && !diveSplashed) {
        diveSplashed = true;
        currentFloor = 'downstairs';
        villa.studio.splash(BOWL.x, BOWL.z);
      }
      act.step += 1;
      // Up the steps and onto the deck. Only the sofa has the rest of the moves
      if (act.set === 'roof' && act.step === 2 && roofPlan !== 'sit') {
        const plan = roofPlan;
        standOnRoof();
        if (plan !== 'stand') goToRoof(plan);
        return;
      }
      // Follow him down into the cereal bowl as he dives in
      if (act.set === 'dive' && act.step === 3 && povMode === 'third-person') triggerCameraPreset('in-bowl');
      if (act.set === 'dive' && act.step >= moves.length) {
        root.rotation.x = 0;
        currentFloor = 'downstairs';
      }
      act.t = 0;
      act.from.copy(root.position);
      act.fromYaw = root.rotation.y;
      const next = moves[act.step];
      biggs.playClip(next ? next.clip : clip, next?.clip === 'divePose' ? 0.1 : 0.22);
      if (!next) {
        if (act.set === 'treadmill') villa.studio.setRunning(true);
        emitStateSnapshot(true);
      }
      return;
    }

    act.since += dt;
    if (act.set === 'treadmill') {
      biggs.setMotionHints(1.15, 0);
    } else if (act.set === 'pool') {
      root.position.y = moves[1].to[1] + villa.studio.float.position.y - (POOL.water + 0.05);
      arrivalFacingY = 0.75 + Math.sin(elapsed * 0.35) * 0.22;
    } else if (act.set === 'swim') {
      // Off with the current, round the end of the runway and then the field, for as long as he likes
      const pace = 0.85 * THREE.MathUtils.smoothstep(act.drifted ?? 0, -1.2, 1.5);
      act.drifted = (act.drifted ?? 0) + pace * dt;
      const yaw = driftSpot(act.drifted, root.position);
      root.position.y = moves[1].to[1] + Math.sin(elapsed * 1.3) * 0.02;
      root.rotation.y += shortestAngleDelta(root.rotation.y, yaw) * Math.min(1, dt * 2);
      arrivalFacingY = root.rotation.y;
      villa.backyard.patio.setFloat(root.position.x, root.position.z, root.rotation.y, Math.sin(elapsed * 1.3) * 0.02);
    } else if (act.set === 'stage') {
      if (portrait?.on === 'show') {
        // Working: he stays at the end for his poses
        if (act.since === dt) holdPose('relaxed-stand');
        biggs.playClip('showroom', 0.25);
        biggs.setMotionHints(0, 0);
        return;
      }
      // Holds his pose, walks back, turns, and comes down again
      const { back, end } = RUNWAY_WALK;
      const leg = Math.abs(back - end) / 1.35;
      const t = act.since;
      const walking = (from: number, to: number, k: number, yaw: number) => {
        root.position.set(RUNWAY.x, STAGE.top, THREE.MathUtils.lerp(from, to, k));
        arrivalFacingY = yaw;
        biggs.playClip('walk', 0.22);
        biggs.setMotionHints(0.64, 0);
      };
      if (t < 3.4) biggs.playClip('fitCheck', 0.3);
      else if (t < 3.4 + leg) walking(end, back, (t - 3.4) / leg, Math.PI);
      else if (t < 4.6 + leg) {
        arrivalFacingY = 0;
        biggs.playClip('showroom', 0.25);
      } else if (t < 4.6 + leg * 2) walking(back, end, (t - 4.6 - leg) / leg, 0);
      else act.since = 0;
    } else if (act.set === 'dive') {
      // He keeps splashing about
      if (act.since > 2.4) {
        act.since = 0;
        villa.studio.splash(root.position.x + Math.sin(elapsed * 3) * 0.5, root.position.z + Math.cos(elapsed * 2) * 0.4);
      }
    } else if (act.set === 'lift') {
      // From his chest to over his head, and a breath at each end
      const swing = Math.sin(elapsed * 1.7) * 0.72;
      const up = THREE.MathUtils.smoothstep(swing, -0.5, 0.5);
      const near = povMode === 'first-person' ? 0.8 : 1;
      villa.studio.dumbbell.position.set(0, THREE.MathUtils.lerp(-0.08, 0.5, up), THREE.MathUtils.lerp(-0.03, -0.3, up));
      villa.studio.dumbbell.scale.setScalar(near);
    }
  }

  // =========================================================
  // TRAP DOOR FUN SLIDE: step on the door by the ledge, fall through,
  // ride the chute over the tall hall, launch off the lip into the cereal.
  // One state machine owns him for the whole ride; anything that sends him
  // somewhere else (a tap, the stick home) cancels it cleanly.
  // =========================================================
  type SlidePhase = 'step' | 'drop' | 'ride' | 'dive' | 'settle';
  let slideRide: {
    phase: SlidePhase;
    t: number;
    gen: number;
    from: THREE.Vector3;
    fromYaw: number;
    vel: THREE.Vector3;
    splashed: boolean;
    /** Camera mode before the ride, restored after the splash settles */
    povBack: ShowroomPovMode;
    /** Smoothed tracking-shot target, camera spot and zoom */
    camTarget: THREE.Vector3;
    camPos: THREE.Vector3;
    camZoom: number;
    camVel: THREE.Vector3;
  } | null = null;
  // The ride is filmed from out front, east and above, looking back at the
  // tall hall: the whole chute, hairpin and bowl stay in shot and he never
  // slides behind the roof or the museum glass. The near plane sits just in
  // front of him, so the front glass and facade clip away dollhouse-style.
  const SLIDE_CAM_DIR = new THREE.Vector3(0.42, 0.34, 1).normalize();
  const SLIDE_CAM_DIST = 11;
  const slideCamDesired = new THREE.Vector3();
  const slideCamLead = new THREE.Vector3();
  let slideGen = 0;
  let trapDoorOpen = 0;
  const setTrapDoor = (open: number) => {
    trapDoorOpen = THREE.MathUtils.clamp(open, 0, 1);
    villa.funSlide.setDoor(trapDoorOpen);
  };
  const slidePoint = new THREE.Vector3();
  const slideTangent = new THREE.Vector3();
  const slidePrev = new THREE.Vector3();
  const BOWL_LAND = new THREE.Vector3(BOWL.x, BOWL.milk - 0.55, BOWL.z);

  function cancelSlideRide() {
    if (!slideRide) return;
    slideRide = null;
    slideGen += 1;
    biggs.root.rotation.x = 0;
    biggs.root.rotation.z = 0;
    // Hand the camera back clean: orbit on, no dollhouse clipping left over.
    // Whatever sent him elsewhere frames its own view from here.
    controls.enabled = povMode === 'third-person';
    setViewInside(false);
  }

  function startSlideRide() {
    if (slideRide || driving || cityWalk || elevator.phase !== 'idle') return;
    if (!onRoof()) {
      goToRoof('stand');
      options.onToast?.("Trap door's up on the roof, by the ledge");
      return;
    }
    if (activeAudioInteraction) applyAudioInteraction(null);
    cancelPendingPickup();
    releaseFolder();
    releasePhone();
    waypoints = [];
    seat = seatNext = null;
    satDown = false;
    steering = false;
    roofWalk = null;
    onLedge = false;
    // Film the ride from outside him, even if he was in his own eyes:
    // third-person tracking shot for the drop, chute, dive and splash,
    // then his old camera comes back once he's settled in the bowl.
    const povBack = povMode;
    if (isPerspectivePov()) applyPovMode('third-person', false);
    camTransition = null;
    thirdPersonZoomTarget = null;
    followWalk = houseTurned = false;
    steerFramed = false;
    controls.enabled = false;
    slideRide = {
      phase: 'step',
      t: 0,
      gen: ++slideGen,
      from: biggs.root.position.clone(),
      fromYaw: biggs.root.rotation.y,
      vel: new THREE.Vector3(),
      splashed: false,
      povBack,
      camTarget: biggs.root.position.clone().add(new THREE.Vector3(0, 0.85, 0)),
      camPos: camera.position.clone(),
      camZoom: camera.zoom,
      camVel: new THREE.Vector3(),
    };
    biggs.playClip('walk', 0.18);
    options.onToast?.('Trap door slide! 🛝');
    emitStateSnapshot(true);
  }

  function updateSlideRide(dt: number) {
    if (!slideRide) {
      if (trapDoorOpen > 0) setTrapDoor(Math.max(0, trapDoorOpen - dt * 2.2));
      return;
    }
    const ride = slideRide;
    const { root } = biggs;
    slidePrev.copy(root.position);
    const curve = villa.funSlide.curve;

    if (ride.phase === 'step') {
      ride.t = Math.min(1, ride.t + dt / 0.5);
      const k = ride.t * ride.t * (3 - 2 * ride.t);
      root.position.lerpVectors(ride.from, slidePoint.set(TRAP_DOOR.x, ROOF.y, TRAP_DOOR.z), k);
      root.rotation.y = ride.fromYaw + shortestAngleDelta(ride.fromYaw, -Math.PI / 2) * k;
      arrivalFacingY = root.rotation.y;
      setTrapDoor(THREE.MathUtils.smoothstep(ride.t, 0.55, 1));
      biggs.setMotionHints(0.7, 0);
      if (ride.t >= 1) {
        ride.phase = 'drop';
        ride.t = 0;
        ride.from.copy(root.position);
        currentFloor = 'downstairs';
        biggs.playClip('slide', 0.16);
      }
    } else if (ride.phase === 'drop') {
      ride.t = Math.min(1, ride.t + dt / 0.62);
      const start = curve.getPointAt(0, slidePoint);
      root.position.x = THREE.MathUtils.lerp(ride.from.x, start.x, ride.t);
      root.position.z = THREE.MathUtils.lerp(ride.from.z, start.z, ride.t);
      root.position.y = THREE.MathUtils.lerp(ride.from.y, start.y + 0.03, ride.t * ride.t);
      root.rotation.x = THREE.MathUtils.damp(root.rotation.x, -0.34, 7, dt);
      setTrapDoor(1 - THREE.MathUtils.smoothstep(ride.t, 0.3, 0.95));
      biggs.setMotionHints(1.2, 0);
      if (ride.t >= 1) {
        ride.phase = 'ride';
        ride.t = 0;
      }
    } else if (ride.phase === 'ride') {
      const seconds = 3.6;
      ride.t = Math.min(1, ride.t + dt / seconds);
      // Slow off the drop, faster and faster to the lip
      const u = 0.25 * ride.t + 0.75 * ride.t * ride.t;
      curve.getPointAt(u, slidePoint);
      curve.getTangentAt(u, slideTangent);
      root.position.copy(slidePoint);
      root.position.y += 0.03;
      const yaw = Math.atan2(slideTangent.x, slideTangent.z);
      const turn = shortestAngleDelta(root.rotation.y, yaw) * Math.min(1, dt * 10);
      root.rotation.y += turn;
      arrivalFacingY = root.rotation.y;
      const slope = Math.atan2(slideTangent.y, Math.hypot(slideTangent.x, slideTangent.z));
      root.rotation.x = THREE.MathUtils.damp(root.rotation.x, slope * 0.9 - 0.14, 8, dt);
      biggs.playClip('slide', 0.2);
      biggs.setMotionHints(1.3, turn / Math.max(dt, 0.001));
      if (ride.t >= 1) {
        ride.phase = 'dive';
        ride.t = 0;
        ride.from.copy(root.position);
        // Ballistic arc off the lip, dead centre into the bowl
        const flight = 0.85;
        ride.vel.set(
          (BOWL_LAND.x - ride.from.x) / flight,
          (BOWL_LAND.y - ride.from.y + 4.9 * flight * flight) / flight,
          (BOWL_LAND.z - ride.from.z) / flight
        );
        biggs.playClip('divePose', 0.14);
        options.onToast?.('Cereal dive! 🥣');
      }
    } else if (ride.phase === 'dive') {
      const flight = 0.85;
      ride.t = Math.min(1, ride.t + dt / flight);
      const t = ride.t * flight;
      root.position.set(
        ride.from.x + ride.vel.x * t,
        ride.from.y + ride.vel.y * t - 4.9 * t * t,
        ride.from.z + ride.vel.z * t
      );
      const vy = ride.vel.y - 9.8 * t;
      const vh = Math.hypot(ride.vel.x, ride.vel.z);
      root.rotation.x = THREE.MathUtils.clamp(Math.atan2(-vy, vh), -0.5, 1.0);
      root.rotation.y += shortestAngleDelta(root.rotation.y, Math.atan2(ride.vel.x, ride.vel.z)) * Math.min(1, dt * 8);
      arrivalFacingY = root.rotation.y;
      biggs.setMotionHints(1.4, 0);
      if (!ride.splashed && root.position.y < BOWL.milk + 0.3) {
        ride.splashed = true;
        villa.studio.splash(BOWL.x, BOWL.z);
        villa.funSlide.splash();
      }
      if (ride.t >= 1) {
        ride.phase = 'settle';
        ride.t = 0;
        root.position.copy(BOWL_LAND);
        // Hand him to the cereal-bowl act, settled and splashing, so the
        // stick and taps climb him out exactly like the high dive does
        act = {
          set: 'dive',
          step: STUDIO_SETS.dive.moves.length,
          t: 0,
          from: root.position.clone(),
          fromYaw: root.rotation.y,
          since: 0,
        };
        currentFloor = 'downstairs';
        biggs.playClip('dance', 0.3);
        if (povMode === 'third-person') triggerCameraPreset('in-bowl');
        emitStateSnapshot(true);
      }
    } else {
      // settle: bob in the milk, upright again, then hand control back
      ride.t = Math.min(1, ride.t + dt / 0.9);
      root.position.y = BOWL_LAND.y + Math.sin(ride.t * Math.PI) * 0.14;
      root.rotation.x = THREE.MathUtils.damp(root.rotation.x, 0, 8, dt);
      biggs.setMotionHints(0.4, 0);
      if (ride.t >= 1) {
        root.position.y = BOWL_LAND.y;
        root.rotation.x = 0;
        const povBack = ride.povBack;
        slideRide = null;
        controls.enabled = povMode === 'third-person';
        // Back to the camera he had before the ride (the in-bowl glide
        // already landed for third-person; eyes/close views return here)
        if (povBack !== 'third-person') applyPovMode(povBack, false);
        options.onToast?.('Splash! In the cereal 🥣');
        emitStateSnapshot(true);
      }
    }

    // Cinematic tracking shot: the camera swings out front and follows him
    // the whole way — trap door, chute, hairpin, launch, dive, splash —
    // so the ride is never missed. (The old follow just shifted whatever
    // roof view he had by his movement, which left him behind the house.)
    // The settle hands over to the in-bowl preset glide instead.
    if (slideRide && ride.phase !== 'settle') {
      if (dt > 0) {
        slideCamLead.subVectors(root.position, slidePrev).divideScalar(dt);
        ride.camVel.lerp(slideCamLead, Math.min(1, dt * 8));
      }
      // Aim at his chest with a little lead room in the direction of travel
      slideCamLead.copy(ride.camVel).multiplyScalar(0.18);
      if (slideCamLead.length() > 0.7) slideCamLead.setLength(0.7);
      slideCamDesired.copy(root.position).add(slideCamLead);
      slideCamDesired.y += 0.85;
      ride.camTarget.x = THREE.MathUtils.damp(ride.camTarget.x, slideCamDesired.x, 6, dt);
      ride.camTarget.y = THREE.MathUtils.damp(ride.camTarget.y, slideCamDesired.y, 6, dt);
      ride.camTarget.z = THREE.MathUtils.damp(ride.camTarget.z, slideCamDesired.z, 6, dt);
      // Swing out to the filming spot over the step and drop, then lock on
      const swing = ride.phase === 'step' || ride.phase === 'drop' ? 2.4 : 8;
      slideCamDesired.copy(ride.camTarget).addScaledVector(SLIDE_CAM_DIR, SLIDE_CAM_DIST);
      ride.camPos.x = THREE.MathUtils.damp(ride.camPos.x, slideCamDesired.x, swing, dt);
      ride.camPos.y = THREE.MathUtils.damp(ride.camPos.y, slideCamDesired.y, swing, dt);
      ride.camPos.z = THREE.MathUtils.damp(ride.camPos.z, slideCamDesired.z, swing, dt);
      // Frame him big on a portrait phone without cropping the chute out
      const portrait = getAspect() < 0.8;
      const fitZoom = Math.min(
        (camera.top - camera.bottom) / (portrait ? 6.6 : 5.2),
        (camera.right - camera.left) / (portrait ? 3.6 : 5.2)
      );
      ride.camZoom = THREE.MathUtils.damp(ride.camZoom, fitZoom, 1.8, dt);
      camera.position.copy(ride.camPos);
      controls.target.copy(ride.camTarget);
      camera.zoom = ride.camZoom;
      // Clip everything more than a body-length in front of him: front
      // glass, facade and roof edge vanish, he and the chute stay whole
      camera.near = Math.max(0.1, ride.camPos.distanceTo(ride.camTarget) - 2.3);
      camera.updateProjectionMatrix();
      camera.lookAt(ride.camTarget);
    }
  }

  /** Book Me comes out wherever he is, like his phone. Its home is the stand on his desk. */
  function takeOutFolder() {
    if (holdingFolder || fetchingFolder) return;
    if (activeAudioInteraction) applyAudioInteraction(null);
    cancelPendingPickup();
    restoreTakenLockerBay();
    releasePhone();
    releasePc();
    mirrorWait = null;
    atSchedule = null;
    holdingItemSpec = null;
    holdingItemFlipped = false;
    inspectedItemLabel = null;
    highlightedLockerBayIndex = -1;
    biggs.setHeldGarment(null);
    // On the stairs he finishes the climb first
    if (roofWalk) {
      roofWalk.route = seat ? [seat.spot.from] : [];
      seat = seatNext = null;
      satDown = false;
      arrivalClip = 'holdUp';
    } else if (currentFloor !== 'stairs') {
      const settled = act !== null || seat !== null || activePose === 'sleep' || activePose === 'lounge' || activePose === 'work';
      activityMode = currentFloor === 'downstairs' ? 'showroom' : 'window';
      targetPose = activityMode;
      activePose = activityMode;
      const at = biggs.root.position;
      if (settled) {
        // Up off the bed, sofa or chair
        const spot = nav.nearest(currentFloor, at.x, at.z);
        buildPathTo({
          floor: currentFloor,
          pos: new THREE.Vector3(spot.x, currentFloor === 'upstairs' ? UPPER_Y : LOWER_Y, spot.z),
          facingY: 0,
          clip: 'holdUp',
          label: 'Getting Book Me out',
        });
      } else {
        waypoints = [];
      }
      arrivalClip = 'holdUp';
    }
    fetchingFolder = true;
    options.onToast?.('Biggs pulled out Book Me');
    emitStateSnapshot(true);
  }

  /** Turns him to you if there's room in front of him there, or to the clearest side. */
  function facingWithRoom(): number {
    const { x, z } = biggs.root.position;
    const floor = floorUnder();
    const toYou = Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z);
    const hasRoom = (yaw: number) =>
      [0.5, 0.8, 1.1].every((d) => {
        const ax = x + Math.sin(yaw) * d;
        const az = z + Math.cos(yaw) * d;
        return nav.contains(floor, ax, az) && nav.isOpen(floor, ax, az);
      });
    for (const turnBy of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI]) {
      if (hasRoom(toYou + turnBy)) return toYou + turnBy;
    }
    return 0.2;
  }

  /** Runs once he's standing still: the folder swings out from behind him into both hands. */
  function updateFolder(dt: number) {
    if (fetchingFolder) {
      fetchingFolder = false;
      holdingFolder = true;
      arrivalClip = 'holdUp';
      folderOut = 0;
      villa.bookingFolder.visible = false;
      biggs.setHeldProp(heldFolder, folderGrip);
      biggs.playClip('holdUp', 0.24);
      if (povMode === 'third-person') {
        arrivalFacingY = facingWithRoom();
        const phoneScreen = getAspect() < 0.8;
        focusOnHeld(phoneScreen ? 1.3 : 3.4, phoneScreen ? 0.33 : 0.42);
      } else if (povMode === 'first-person') {
        arrivalFacingY = fpTargetYaw;
        fpTargetPitch = -0.2;
      } else {
        arrivalFacingY = biggs.root.rotation.y;
        fpTargetYaw = 0;
        fpTargetPitch = 0.2;
      }
      emitStateSnapshot(true);
    }
    if (!holdingFolder) return;
    liftFolderTab(folderTab, dt);
    const tabAt = SORTED_FOLDER_SECTIONS.findIndex(({ group }) => group.id === folderTab);
    if (tabAt < 0) folderHand.set(-0.185, -0.06, 0);
    else folderHand.set(-0.15, 0.165 - tabAt * 0.043, 0.035);
    folderGrip.left.lerp(folderHand, 1 - Math.exp(-9 * dt));
    // Through his own eyes it stays in front of him when you look round
    if (povMode === 'first-person' && !fpDragActive) arrivalFacingY = fpTargetYaw;
    folderOut = Math.min(1, folderOut + dt * 2.2);
    const out = 1 - (1 - folderOut) ** 3;
    // Smaller and higher in first person, or it would fill the screen right in front of your eyes
    const close = povMode === 'first-person';
    // Otherwise held at his chest, under his face
    heldFolder.scale.setScalar(THREE.MathUtils.lerp(0.4, close ? 0.6 : 0.95, out));
    heldFolder.position.set(
      THREE.MathUtils.lerp(-0.34, 0, out),
      THREE.MathUtils.lerp(-0.42, close ? 0.02 : -0.27, out),
      THREE.MathUtils.lerp(-0.3, 0, out)
    );
    // Leaning back a little against his arm
    heldFolder.rotation.set(THREE.MathUtils.lerp(0.5, close ? 0 : -0.2, out), THREE.MathUtils.lerp(-1.3, 0.08, out), 0.045 * out);
  }

  function triggerPendingPickupReach(pickup: PendingPickup) {
    pickup.reachStarted = true;
    emitStateSnapshot(true);

    if (pickup.kind === 'hangUp') {
      biggs.startReachPickup({
        targetWorld: pickup.targetWorld,
        hands: pickup.hands,
        spread: pickup.spread ?? 0.12,
        reachDuration: 0.42,
        graspDuration: 0.16,
        retractDuration: 0.36,
        onGrasp: () => {
          if (pendingPickup !== pickup) return;
          letGoOfGarment();
          arrivalClip = 'showroom';
          biggs.playClip('showroom', 0.25);
          emitStateSnapshot(true);
        },
        onComplete: () => {
          if (pendingPickup !== pickup) return;
          pendingPickup = null;
          emitStateSnapshot(true);
        },
      });
      return;
    }

    if (pickup.kind === 'garment' && pickup.spec) {
      const spec = pickup.spec;
      biggs.startReachPickup({
        targetWorld: pickup.targetWorld,
        hands: pickup.hands,
        spread: pickup.spread ?? 0.12,
        reachDuration: 0.42,
        graspDuration: 0.16,
        retractDuration: 0.36,
        onGrasp: () => {
          if (pendingPickup !== pickup) return;
          if (typeof pickup.bayIdx === 'number') {
            const bay = villa.lockerBays[pickup.bayIdx];
            if (bay) bay.garmentMesh.visible = false;
            takenLockerBayIndex = pickup.bayIdx;
          }
          holdingItemSpec = spec;
          holdingItemFlipped = false;
          arrivalClip = 'holdUp';
          showHeldPiece(spec);
          biggs.playClip('holdUp', 0.22);
          emitStateSnapshot(true);
        },
        onComplete: () => {
          if (pendingPickup !== pickup) return;
          pendingPickup = null;
          arrivalFacingY = pickup.faceAfterYaw;
          const stand = biggs.root.position.clone();
          if (typeof pickup.bayIdx !== 'number' && povMode === 'third-person' && biggs.root.position.z < SHOP_RACK_AT.z) {
            // From outside the rack would be in front of him, so he steps out from behind it. Up close he stays put
            const open = nav.nearest('downstairs', 2.65, 1.15);
            stand.set(open.x, LOWER_Y, open.z);
            buildPathTo({
              floor: 'downstairs',
              pos: stand,
              facingY: pickup.faceAfterYaw,
              clip: 'holdUp',
              label: `Holding up ${spec.title}`,
            });
          }
          if (povMode === 'third-person') {
            focusOnHeld(getAspect() < 0.8 ? 1.7 : 4.2, getAspect() < 0.8 ? 0.42 : 0.4, 0, stand);
          } else if (povMode === 'first-person') {
            fpTargetYaw = pickup.faceAfterYaw;
            fpTargetPitch = -0.14;
          } else {
            fpTargetYaw = 0;
            fpTargetPitch = 0.06;
          }
          emitStateSnapshot(true);
        },
      });
      return;
    }

    if (pickup.kind === 'ipod') {
      biggs.startReachPickup({
        targetWorld: pickup.targetWorld,
        hands: pickup.hands,
        reachDuration: 0.36,
        graspDuration: 0.14,
        retractDuration: 0.3,
        onGrasp: () => {
          if (pendingPickup !== pickup) return;
          if (pickup.dock) {
            villa.audioProps.setIpodPickedUp(pickup.dock);
          }
          biggs.setAudioInteractionMode('ipod');
          arrivalClip = 'useIpod';
          biggs.playClip('useIpod', 0.26);
          emitStateSnapshot(true);
        },
        onComplete: () => {
          if (pendingPickup !== pickup) return;
          pendingPickup = null;
          arrivalFacingY = pickup.faceAfterYaw;
          frameAudioInteraction();
          emitStateSnapshot(true);
        },
      });
      return;
    }

    if (pickup.kind === 'lookbook') {
      biggs.startReachPickup({
        targetWorld: pickup.targetWorld,
        hands: pickup.hands,
        reachDuration: 0.34,
        graspDuration: 0.14,
        retractDuration: 0.28,
        onComplete: () => {
          if (pendingPickup !== pickup) return;
          pendingPickup = null;
          arrivalFacingY = pickup.faceAfterYaw;
          emitStateSnapshot(true);
        },
      });
    }
  }

  /** On the shop floor in front of the stairs */
  const STAIR_FOOT = { x: sx, z: sbz + 0.62 };

  interface Steps {
    /** From the bottom to the top */
    points: THREE.Vector3[];
    /** How far along each of them is */
    starts: number[];
    length: number;
  }
  const flight = (...points: THREE.Vector3[]): Steps => {
    const starts = [0];
    points.slice(1).forEach((p, i) => starts.push(starts[i] + p.distanceTo(points[i])));
    return { points, starts: starts.slice(0, -1), length: starts[starts.length - 1] };
  };
  const HOUSE_STAIRS = flight(new THREE.Vector3(sx, LOWER_Y, sbz + 0.62), new THREE.Vector3(sx, sby, sbz + 0.25), new THREE.Vector3(sx, UPPER_Y, stz - 0.35));
  const ROOF_STEPS = flight(
    new THREE.Vector3(ROOF.steps.x, UPPER_Y, ROOF.steps.foot + 0.52),
    new THREE.Vector3(ROOF.steps.x, UPPER_Y, ROOF.steps.foot + 0.08),
    new THREE.Vector3(ROOF.steps.x, ROOF.y, ROOF.steps.head),
    new THREE.Vector3(ROOF.hatch.x1 + 0.28, ROOF.y - 0.01, ROOF.steps.head)
  );
  /**
   * On a flight of steps by the joystick, how far up it he is, and how far from the middle of it. `heading` is 1 on his
   * way up and -1 on his way down, for as long as the stick's held where it was then, at `stick`
   */
  let onSteps: { way: Steps; at: number; lane: number; heading: number; stick: number } | null = null;
  /** The house's stairs are wide enough to walk up either side of */
  const STAIR_LANE = STAIRS.wide / 2 - 0.28;

  /** On the roof, just off the steps */
  const ROOF_HATCH: NavPoint = { x: ROOF.hatch.x1 + 0.28, z: ROOF.steps.head };

  function buildPathTo(destination: PoseTarget) {
    if (driving) return; // he's in a car; park first
    cancelSlideRide(); // sent somewhere else: the ride is over
    cancelPendingPickup();
    userLookedDuringWalk = false;
    if (atSchedule && povMode === 'first-person') fpTargetFov = 64;
    atSchedule = null;
    releaseFolder(); // it goes back to its stand
    putBookBack();
    letGoOfGlobe();
    letGoOfMap();
    if (portrait?.ready) endPortrait();
    releasePhone();
    mirrorWait = null; // any new destination cancels a mirror visit
    actComing = null;
    squadBattleNext = false;
    seatNext = null;
    const offSeat = seat?.spot.from;
    seat = null;
    satDown = false;
    const path: Waypoint[] = [];
    let roofNoRoute = false;
    const inDiveBowl = act?.set === 'dive' && biggs.root.position.y < 1.85;
    const stepOff = offSeat
      ? ([offSeat.x, offSeat.z] as const)
      : inDiveBowl
        ? ([-4.02, BOWL.z] as const)
        : act
          ? STUDIO_SETS[act.set].stand
          : null;
    const offLoft = Boolean(act && STUDIO_SETS[act.set].fromLoft && !inDiveBowl);
    const inRiver = act?.set === 'swim' ? nearestBank() : null;
    const offRoof = onRoof();
    const onRoofSteps = act?.set !== 'dive' && !offRoof && biggs.root.position.y > UPPER_Y + 0.15 && Math.abs(biggs.root.position.x - ROOF.steps.x) < 0.5;
    endAct();
    const start = biggs.root.position.clone();
    if (offRoof || onRoofSteps) {
      // In by the hatch first, and down the steps to the loft
      if (offRoof) {
        const from = offSeat ?? nav.nearest('roof', start.x, start.z);
        const roofRoute = nav.path('roof', from, ROOF_HATCH);
        if (!roofRoute.length && Math.hypot(ROOF_HATCH.x - from.x, ROOF_HATCH.z - from.z) > 0.25) roofNoRoute = true;
        [from, ...roofRoute].forEach(({ x, z }) => path.push({ x, y: groundAt('roof', x, z), z }));
        path.push({ x: ROOF.steps.x, y: ROOF.y, z: ROOF.steps.head });
      }
      start.set(STUDIO_SETS.roof.stand[0], UPPER_Y, STUDIO_SETS.roof.stand[1]);
      path.push({ x: start.x, y: start.y, z: start.z, isStair: true });
    } else if (onSteps) {
      // Finishes the flight he's on, whichever way he's headed
      const { points } = onSteps.way;
      const off = destination.floor === 'upstairs' ? [points[points.length - 1]] : [points[1], points[0]];
      off.forEach(({ x, y, z }) => path.push({ x, y, z, isStair: true }));
      start.copy(off[off.length - 1]);
    } else if (stepOff) {
      // Off the prop first, back to where he got on, or out of the river onto the nearest bank
      const [ox, oz] = inRiver ? [inRiver.x, inRiver.z] : stepOff;
      start.set(ox, groundAt((offSeat ? start.y > 1.85 : offLoft) ? 'upstairs' : 'downstairs', ox, oz), oz);
      path.push({ x: start.x, y: start.y, z: start.z });
    }
    onSteps = null;
    const startFloor: 'upstairs' | 'downstairs' = start.y > 1.85 ? 'upstairs' : 'downstairs';
    // A leg with no route (a sealed-off patch of floor) stops the whole trip:
    // walking the remaining legs anyway would cut straight through walls
    let noRoute = roofNoRoute;
    const leg = (floor: NavFloor, a: NavPoint, b: NavPoint) => {
      const route = nav.path(floor, a, b);
      if (!route.length && Math.hypot(a.x - b.x, a.z - b.z) > 0.25) noRoute = true;
      return route;
    };

    if (startFloor === destination.floor) {
      leg(startFloor, { x: start.x, z: start.z }, { x: destination.pos.x, z: destination.pos.z })
        .forEach(({ x, z }) => path.push({ x, y: destination.pos.y, z }));
    } else if (startFloor === 'upstairs' && destination.floor === 'downstairs') {
      const topEntry = start.x < MUSEUM_EDGE_X ? LANDING : INTO_LOFT;
      leg('upstairs', { x: start.x, z: start.z }, topEntry)
        .forEach(({ x, z }) => path.push({ x, y: UPPER_Y, z }));
      path.push({ x: sx, y: sty, z: stz - 0.35 });
      path.push({ x: sx, y: sby, z: sbz + 0.25, isStair: true });
      const bottomExit = STAIR_FOOT;
      path.push({ x: bottomExit.x, y: LOWER_Y, z: bottomExit.z });
      leg('downstairs', bottomExit, { x: destination.pos.x, z: destination.pos.z })
        .forEach(({ x, z }) => path.push({ x, y: destination.pos.y, z }));
    } else {
      const bottomEntry = STAIR_FOOT;
      leg('downstairs', { x: start.x, z: start.z }, bottomEntry)
        .forEach(({ x, z }) => path.push({ x, y: LOWER_Y, z }));
      path.push({ x: sx, y: sby, z: sbz + 0.25 });
      path.push({ x: sx, y: sty, z: stz - 0.35, isStair: true });
      const topExit = destination.pos.x < MUSEUM_EDGE_X ? LANDING : INTO_LOFT;
      path.push({ x: topExit.x, y: UPPER_Y, z: topExit.z });
      leg('upstairs', topExit, { x: destination.pos.x, z: destination.pos.z })
        .forEach(({ x, z }) => path.push({ x, y: destination.pos.y, z }));
    }

    if (noRoute) {
      waypoints = [];
      arrivalFacingY = biggs.root.rotation.y;
      options.onToast?.("Can't get there from here");
      return;
    }
    if (destination.floor === 'downstairs') path.forEach((spot) => !spot.isStair && spot.y === LOWER_Y && (spot.y = groundAt('downstairs', spot.x, spot.z)));
    waypoints = path;
    arrivalClip = destination.clip;
    arrivalFacingY = destination.facingY;
    arrivalFloor = destination.floor;
  }

  let activeAudioInteraction: 'radio' | 'ipod' | null = null;
  let audioWidgetOpen = false;

  // Whatever he's using, the camera looks at its screen, in every view
  /** Looking around by hand turns this off until he picks something up again */
  let watchDevice = false;
  let deviceFramed = false;
  let frameDeviceIn = 0;
  const devicePos = new THREE.Vector3();
  const deviceDir = new THREE.Vector3();
  const ipodViewer = new THREE.Vector3();

  /** The lit screen he's using right now and how wide it is, once he's standing still with it */
  function deviceInUse(): { kind: 'ipod' | 'radio'; screen: THREE.Object3D; width: number } | null {
    if (waypoints.length > 0) return null;
    if (activeAudioInteraction === 'ipod' && biggs.getCurrentClip() === 'useIpod') {
      return { kind: 'ipod', screen: biggs.ipodFace, width: 0.115 };
    }
    if (activeAudioInteraction === 'radio' && biggs.getCurrentClip() === 'useRadio') {
      return { kind: 'radio', screen: villa.audioProps.dialFace, width: 0.42 };
    }
    return null;
  }

  /** Which way to look at it from: the iPod over his right shoulder, the radio from the side he isn't on */
  function deviceViewFrom(kind: 'ipod' | 'radio') {
    if (kind === 'radio') return deviceDir.set(-0.34, 0.3, 0.89).normalize();
    // Behind him, off his right shoulder and above it: shoulder/head frame the
    // left of the shot, the iPod he tilts up sits right of centre, house around
    const turn = biggs.root.rotation.y;
    const fx = Math.sin(turn);
    const fz = Math.cos(turn);
    return deviceDir.set(-fx * 0.82 - fz * 0.34, 0.36, -fz * 0.82 + fx * 0.34).normalize();
  }

  /** The view to go back to once the iPod's put away: you use it up close, whichever view it was */
  let povBeforeIpod: ShowroomPovMode | null = null;
  const ipodEdge = new THREE.Vector3();
  let ipodPlaced = false;
  let ipodSteady = 0;

  /** Keeps the iPod's own screen and wheel on the one he's holding */
  function placeIpod() {
    const showing = povBeforeIpod !== null && povMode === 'second-person' && deviceInUse()?.kind === 'ipod' && fpCamera.position.distanceTo(spCamPos) < 0.2;
    if (!showing) {
      if (ipodPlaced) options.onIpodPlace?.(null);
      ipodPlaced = false;
      return;
    }
    ipodPlaced = true;
    const [half, y] = [0.046, 0];
    biggs.ipodFace.localToWorld(ipodEdge.set(-half, y, 0)).project(fpCamera);
    const [ax, ay] = [ipodEdge.x, ipodEdge.y];
    biggs.ipodFace.localToWorld(ipodEdge.set(half, y, 0)).project(fpCamera);
    options.onIpodPlace?.({
      x: ((ax + ipodEdge.x) / 4 + 0.5) * viewW,
      y: (0.5 - (ay + ipodEdge.y) / 4) * viewH,
      width: 1.015 * Math.hypot(((ax - ipodEdge.x) / 2) * viewW, ((ay - ipodEdge.y) / 2) * viewH),
    });
  }

  /** Third person: fills the screen's width with the device, higher up when the player panel is open. */
  function focusOnDevice() {
    const device = deviceInUse();
    if (!device) return;
    device.screen.getWorldPosition(devicePos);
    const isPortrait = getAspect() < 0.8;
    const width = device.width * (isPortrait ? 1.9 : device.kind === 'radio' ? 4.4 : 9);
    const zoom = (camera.right - camera.left) / width;
    const tall = (camera.top - camera.bottom) / zoom;
    const height = audioWidgetOpen && isPortrait ? 0.24 : 0.44;
    const aside = audioWidgetOpen && !isPortrait ? width * 0.24 : 0;
    const target = new THREE.Vector3(devicePos.x + aside, devicePos.y - (0.5 - height) * tall, devicePos.z);
    setViewInside(false);
    camTransition = {
      startPos: camera.position.clone(),
      endPos: target.clone().addScaledVector(deviceViewFrom(device.kind), device.kind === 'radio' ? 1.5 : 1.1),
      startTarget: controls.target.clone(),
      endTarget: target,
      startZoom: camera.zoom,
      endZoom: zoom,
      t: 0,
      speed: 2.5,
      onComplete: () => setViewInside(true),
    };
  }

  /** Points the view at the iPod or Radio he's just started using, or makes room for its panel. */
  function frameAudioInteraction() {
    if (!activeAudioInteraction) return;
    watchDevice = true;
    if (activeAudioInteraction === 'ipod' && !povBeforeIpod) {
      povBeforeIpod = povMode;
      if (povMode !== 'second-person') applyPovMode('second-person', false);
    }
    if (povMode === 'third-person') frameDeviceIn = 0.45; // once his hands have settled
  }

  function applyAudioInteraction(
    device: 'radio' | 'ipod' | null,
    preferUpstairsIpod?: boolean
  ) {
    if (!device) {
      if (pendingPickup?.kind === 'ipod') cancelPendingPickup();
      const wasAudio = activeAudioInteraction !== null;
      activeAudioInteraction = null;
      audioWidgetOpen = false;
      villa.audioProps.setIpodPickedUp(null);
      biggs.setAudioInteractionMode(null);
      if (povBeforeIpod) {
        const back = povBeforeIpod;
        povBeforeIpod = null;
        if (back !== povMode) applyPovMode(back, false);
      }
      // He stood at his desk for the upstairs one
      if (wasAudio && activePose === 'work' && !usingPc) activityMode = targetPose = activePose = 'window';
      if (wasAudio && (biggs.getCurrentClip() === 'useIpod' || biggs.getCurrentClip() === 'useRadio')) {
        arrivalClip = currentFloor === 'upstairs' ? 'window' : 'showroom';
        biggs.playClip(arrivalClip, 0.32);
        if (povMode === 'third-person') {
          triggerCameraPreset(currentFloor === 'upstairs' ? 'upstairs' : 'showroom');
        }
      }
      emitStateSnapshot(true);
      return;
    }

    // Release any held garment so Biggs's hands are free for the Radio or iPod
    cancelPendingPickup();
    restoreTakenLockerBay();
    if (holdingItemSpec) {
      holdingItemSpec = null;
      holdingItemFlipped = false;
      biggs.setHeldGarment(null);
    }

    activeAudioInteraction = device;
    povBeforeIpod = null;
    showroomFocusHoldTimer = 24;

    if (device === 'radio') {
      villa.audioProps.setIpodPickedUp(null);
      biggs.setAudioInteractionMode('radio');
      activityMode = 'showroom';
      targetPose = 'showroom';
      activePose = 'showroom';
      // Stand beside the worktable radio, so his hands reach the knobs and the lit dial stays in view
      const radioStand = RADIO_SPOT;
      const radioFacing = Math.PI + 0.62;
      buildPathTo({
        floor: 'downstairs',
        pos: radioStand,
        facingY: radioFacing,
        clip: 'useRadio',
        label: 'Tuning WCLUB 717 Radio',
      });
      if (biggs.root.position.distanceTo(radioStand) < 0.35 && currentFloor === 'downstairs') {
        waypoints = [];
        biggs.playClip('useRadio', 0.28);
        frameAudioInteraction();
      } else if (povMode === 'first-person') {
        fpTargetYaw = radioFacing;
        fpTargetPitch = -0.22;
      } else if (povMode === 'third-person') {
        triggerCameraPreset('showroom');
      }
      emitStateSnapshot(true);
      return;
    }

    // Classic iPod interaction: walk up facing the dock, physically reach out left hand, then lift iPod!
    const useStudioIpod =
      typeof preferUpstairsIpod === 'boolean'
        ? preferUpstairsIpod
        : currentFloor === 'upstairs';
    villa.audioProps.setIpodPickedUp(null);
    biggs.setAudioInteractionMode(null);

    if (useStudioIpod) {
      activityMode = 'work';
      targetPose = 'work';
      activePose = 'work';
      const stand = nav.nearest('upstairs', 3.81, 0.96);
      const studioStand = new THREE.Vector3(stand.x, UPPER_Y, stand.z);
      const dockTarget = new THREE.Vector3(3.87, 4.46, 1.54);
      const faceDockYaw = Math.atan2(dockTarget.x - studioStand.x, dockTarget.z - studioStand.z);
      buildPathTo({
        floor: 'upstairs',
        pos: studioStand,
        facingY: faceDockYaw,
        clip: 'window',
        label: 'Reaching for Studio Classic iPod',
      });
      if (biggs.root.position.distanceTo(studioStand) < 0.35 && currentFloor === 'upstairs') {
        waypoints = [];
        arrivalFacingY = faceDockYaw;
      }
      pendingPickup = {
        kind: 'ipod',
        label: 'Studio Classic iPod',
        targetWorld: dockTarget,
        hands: 'left',
        faceAfterYaw: 0.24,
        reachStarted: false,
        dock: 'studio',
      };
      if (povMode === 'first-person') {
        fpTargetYaw = faceDockYaw;
        fpTargetPitch = -0.26;
      } else if (povMode === 'third-person') {
        triggerCameraPreset('upstairs');
      }
    } else {
      activityMode = 'showroom';
      targetPose = 'showroom';
      activePose = 'showroom';
      const stand = nav.nearest('downstairs', 4.38, 0.12);
      const ipodStand = new THREE.Vector3(stand.x, LOWER_Y, stand.z);
      const dockTarget = new THREE.Vector3(4.56, 0.96, -0.40);
      const faceDockYaw = Math.atan2(dockTarget.x - ipodStand.x, dockTarget.z - ipodStand.z);
      buildPathTo({
        floor: 'downstairs',
        pos: ipodStand,
        facingY: faceDockYaw,
        clip: 'showroom',
        label: 'Reaching for Classic iPod',
      });
      if (biggs.root.position.distanceTo(ipodStand) < 0.35 && currentFloor === 'downstairs') {
        waypoints = [];
        arrivalFacingY = faceDockYaw;
      }
      pendingPickup = {
        kind: 'ipod',
        label: 'Classic iPod',
        targetWorld: dockTarget,
        hands: 'left',
        faceAfterYaw: 0.38,
        reachStarted: false,
        dock: 'showroom',
      };
      if (povMode === 'first-person') {
        fpTargetYaw = faceDockYaw;
        fpTargetPitch = -0.26;
      } else if (povMode === 'third-person') {
        triggerCameraPreset('showroom');
      }
    }
    emitStateSnapshot(true);
  }

  function commandShowroomStop(stopIdx: number, itemLabel?: string) {
    showroomStopIndex = ((stopIdx % SHOWROOM_SHOP_STOPS.length) + SHOWROOM_SHOP_STOPS.length) % SHOWROOM_SHOP_STOPS.length;
    showroomWanderTimer = 0;
    if (itemLabel) {
      inspectedItemLabel = itemLabel;
      showroomFocusHoldTimer = 10;
    }
    targetPose = 'showroom';
    activePose = 'showroom';
    buildPathTo(SHOWROOM_SHOP_STOPS[showroomStopIndex]);
    syncBiggsShoppingBag(false);
  }

  function commandPose(pose: Exclude<BiggsResolvedPose, 'walk'>) {
    if (pose === 'showroom') {
      commandShowroomStop(showroomStopIndex);
      return;
    }
    cancelPendingPickup();
    restoreTakenLockerBay();
    holdingItemSpec = null;
    holdingItemFlipped = false;
    biggs.setHeldGarment(null);
    inspectedItemLabel = null;
    highlightedLockerBayIndex = -1;
    targetPose = pose;
    activePose = pose;
    if (pose === 'lounge') {
      goToVipLounge();
      return;
    } else buildPathTo(POSE_TARGETS[pose]);
    syncBiggsShoppingBag(false);
  }

  function goToVipLounge() {
    activityMode = 'lounge';
    goToRoof('vip');
    if (povMode === 'third-person') triggerCameraPreset('vip-lounge');
    emitStateSnapshot(true);
  }

  const PATROL_STOPS: { floor: 'upstairs' | 'downstairs'; pos: THREE.Vector3; facingY: number; clip: BiggsClipName }[] = [
    { floor: 'upstairs', pos: new THREE.Vector3(2.7, UPPER_Y, 1.05 + DEEPER), facingY: 0, clip: 'window' },
    { floor: 'downstairs', pos: SHOWROOM_SHOP_STOPS[0].pos.clone(), facingY: SHOWROOM_SHOP_STOPS[0].facingY, clip: 'showroom' },
    { floor: 'downstairs', pos: SHOWROOM_SHOP_STOPS[1].pos.clone(), facingY: SHOWROOM_SHOP_STOPS[1].facingY, clip: 'showroom' },
    { floor: 'upstairs', pos: new THREE.Vector3(1.75, UPPER_Y, 4.2), facingY: 1.4, clip: 'window' },
  ];

  function resolveAutoTarget(): Exclude<BiggsResolvedPose, 'walk'> {
    const timeSlot = liveSkySlot();
    if (timeSlot === 'night') return 'sleep';
    if (runtimeSync.isPlayingMusic) return 'work';
    const cycle: Exclude<BiggsResolvedPose, 'walk'>[] = ['window', 'showroom', 'work']; // VIP booth is on the roof now — no auto roof trips
    return cycle[autoCycleStep % cycle.length];
  }

  function applyActivityMode(mode: BiggsActivityMode) {
    activityMode = mode;
    if (mode === 'auto') {
      const next = resolveAutoTarget();
      commandPose(next);
    } else if (mode === 'walk') {
      cancelPendingPickup();
      restoreTakenLockerBay();
      activePose = 'walk';
      patrolTimer = 0;
      inspectedItemLabel = null;
      holdingItemSpec = null;
      biggs.setHeldGarment(null);
      const stop = PATROL_STOPS[patrolIndex % PATROL_STOPS.length];
      buildPathTo({ ...stop, label: 'Walking around the villa' });
      syncBiggsShoppingBag(false);
    } else {
      commandPose(mode);
    }
    emitStateSnapshot(true);
  }

  function computeStatusText(): string {
    if (driving) return `Riding passenger · ${driving.name}`;
    if (writing) return 'Writing down your booking';
    if (holdingFolder) return 'Holding the booking folder';
    if (usingPhone) return 'On WClubBiggs VIP · Phone';
    if (usingPc) return 'On WClubBiggs VIP · Studio PC';
    if (pendingPickup && (pendingPickup.reachStarted || biggs.isReaching())) {
      return `Reaching for ${pendingPickup.label}`;
    }
    const resolvedTime = liveSkySlot();
    if (onSteps) return 'On the stairs';
    if (currentFloor === 'stairs') {
      return arrivalFloor === 'downstairs' ? 'Heading downstairs to 1F Glass Lockers' : 'Heading upstairs to Studio';
    }
    if (waypoints.length === 0 && inBlankRoom()) return BLANK_ROOM_STOP.label;
    if (waypoints.length === 0 && inMuseum()) return MUSEUM_STOP.label;
    if (atSchedule === 'there') return 'Checking the live calendar';
    if (roofWalk && !seat) return 'Out on the roof';
    if (seat || seatNext) return (seat?.spot ?? seatNext)!.doing;
    if (act) return STUDIO_SETS[act.set].label;
    if (waypoints.length === 0 && inStudio()) return STUDIO_STOP.label;
    if (squadBattleNext) return 'Heading out back for Star Struck';
    if (inYard()) return (onField() ? YARD_STOP : PATIO_STOP).label;
    if (waypoints.length > 0) {
      if (pendingPickup) {
        return `Walking over to grab ${pendingPickup.label}`;
      }
      if (arrivalFloor === 'downstairs') {
        return inspectedItemLabel
          ? `Walking to grab ${inspectedItemLabel}`
          : 'Heading to 1F Glass-Locker Showroom';
      }
      return 'Moving through Upstairs Loft';
    }
    if (biggs.getCurrentClip() === 'dance' && runtimeSync.isPlayingMusic) {
      return runtimeSync.currentTrackTitle
        ? `Dancing · ♪ ${runtimeSync.currentTrackTitle}`
        : 'Dancing to the beat';
    }
    if (activePose === 'showroom') {
      if (povMode === 'first-person') {
        return holdingItemSpec
          ? `1st POV · Holding ${holdingItemSpec.title}`
          : '1st POV · Inside 1F Glass-Locker Showroom';
      }
      if (povMode === 'second-person') {
        if (holdingItemSpec) return `2nd POV · Biggs showing ${holdingItemSpec.title}`;
        if (tryingOnItemId && inspectedItemLabel) return `2nd POV · Mirror Fit Check · ${inspectedItemLabel}`;
        return '2nd POV · Face-to-Face in 1F Showroom';
      }
      if (holdingItemSpec) return `Holding up · ${holdingItemSpec.title}`;
      if (tryingOnItemId && inspectedItemLabel) return `Trying on · ${inspectedItemLabel}`;
      if (inspectedItemLabel) return `Inspecting · ${inspectedItemLabel}`;
      if (runtimeSync.isPlayingMusic && runtimeSync.currentTrackTitle) {
        return `♪ ${runtimeSync.currentTrackTitle}`;
      }
      return SHOWROOM_SHOP_STOPS[showroomStopIndex % SHOWROOM_SHOP_STOPS.length].label;
    }
    if (runtimeSync.isPlayingMusic && runtimeSync.currentTrackTitle) {
      return `♪ ${runtimeSync.currentTrackTitle}`;
    }
    if (activityMode === 'auto') {
      if (resolvedTime === 'night') return 'Sleeping · Night Auto-Sync';
      if (runtimeSync.isPlayingMusic) {
        return 'Studio Session · Music Playing';
      }
    }
    if (activePose === 'walk') return 'Exploring Upstairs & Downstairs';
    return POSE_TARGETS[targetPose].label;
  }

  let focusedPropLabel: string | null = null;
  let fpFocusProbeTimer = 0;
  const centerNdc = new THREE.Vector2(0, 0);

  function emitStateSnapshot(force = false) {
    if (!sceneBuildReady) return;
    const resolvedTimeSlot = liveSkySlot();
    const isDancing = biggs.getCurrentClip() === 'dance' && runtimeSync.isPlayingMusic;
    const snap: RoomSceneStateSnapshot = {
      resolvedPose: activePose,
      floor: currentFloor,
      isMoving: waypoints.length > 0 || Boolean(roofWalk?.route.length),
      resolvedTimeSlot,
      skyLabel: skyReadout(liveSun(), skyWeather),
      statusText: computeStatusText(),
      shoppingSpotLabel: SHOWROOM_SHOP_STOPS[showroomStopIndex % SHOWROOM_SHOP_STOPS.length].label,
      baggedCount: bagItemCount,
      povMode,
      view: currentView(),
      holdingItemId: holdingItemSpec?.itemId ?? null,
      holdingItemFlipped,
      holdingBookingFolder: holdingFolder,
      readingWall: readingWall(),
      studioSet: act && !roofWalk && !STUDIO_SETS[act.set].moves[act.step] ? act.set : null,
      roamingRoof: roofWalk !== null,
      canSit: canSitHere() && seatNear() !== null && !promptedSeat(),
      sitLabel: seatNear()?.label,
      sittingDown: (satDown && seat?.part !== 'off') || lyingBack(),
      inYard: inYard(),
      place: inBlankRoom() ? 'blankRoom' : inVipLounge() ? 'vip' : act?.set === 'roof' ? 'roof' : outFront() || inHall() ? 'front' : inYard() ? 'yard' : inMuseum() ? 'museum' : inCloset() ? 'closet' : inGarage() ? 'garage' : inStudio() ? 'studio' : currentFloor === 'upstairs' ? 'loft' : 'shop',
      usingPhone,
      writingBooking: writing,
      tryingOnItemId,
      focusedPropLabel: povMode === 'first-person' ? focusedPropLabel : null,
      isDancing,
      driving: driving ? { name: driving.name, speedMph: Math.round(Math.abs(driving.state.speed) * (driving.state.y < -10 ? 2.24 : 6)), driverPov } : null,
      cityWalk,
      passengerRide: passengerRide ? { kind: passengerRide.kind, destName: passengerRide.destName } : null,
      awayFromHouse: driving !== null || cityWalk || elevator.phase !== 'idle',
    };
    const key = `${snap.resolvedPose}|${snap.floor}|${snap.isMoving}|${snap.resolvedTimeSlot}|${snap.skyLabel}|${snap.statusText}|${snap.shoppingSpotLabel ?? ''}|${snap.baggedCount}|${snap.povMode ?? ''}|${snap.view}|${snap.holdingItemId}|${snap.holdingItemFlipped}|${snap.holdingBookingFolder}|${snap.readingWall}|${snap.studioSet}|${snap.roamingRoof}|${snap.canSit}|${snap.sitLabel}|${snap.sittingDown}|${snap.inYard}|${snap.place}|${snap.usingPhone}|${snap.writingBooking}|${snap.tryingOnItemId}|${snap.focusedPropLabel ?? ''}|${snap.isDancing}|${snap.driving ? `${snap.driving.name}:${snap.driving.driverPov ? 1 : 0}` : ''}|${snap.cityWalk ? 1 : 0}|${snap.passengerRide ? `${snap.passengerRide.kind}:${snap.passengerRide.destName}` : ''}|${snap.awayFromHouse ? 1 : 0}`;
    // force means "check now", not "re-render the whole modal regardless":
    // 115 forced call sites were bypassing the key gate during play.
    void force;
    if (key !== lastNotifiedKey) {
      lastNotifiedKey = key;
      options.onStateChange?.(snap);
    }
  }

  // =========================================================
  // CAMERA PRESETS & 1ST / 2ND / 3RD POV CHOREOGRAPHY
  // =========================================================
  let camTransition: {
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
    startTarget: THREE.Vector3;
    endTarget: THREE.Vector3;
    startZoom: number;
    endZoom: number;
    t: number;
    speed?: number;
    onComplete?: () => void;
  } | null = null;

  const fpEyePos = new THREE.Vector3();
  const fpEyeTarget = new THREE.Vector3();
  const fpLookDir = new THREE.Vector3();
  const fpRotAxisY = new THREE.Vector3(0, 1, 0);
  const spCamPos = new THREE.Vector3();
  const spLookTarget = new THREE.Vector3();

  /** The calendar, and the map with its list of cities under it: how high the middle of each is, and half its height */
  const WALL_BOARDS = { calendar: [5.35, 0.94], map: [4.95, 1.38] };
  /** What's along the top and the bottom of the screen, in pixels. On a phone that's the music bar, the view buttons and the small joystick */
  const PHONE_BARS = [68, 174];
  const WIDE_BARS = [48, 88];

  /** How far in the last indoor view was. Zoomed out past that, the walls come back. */
  let insideZoom = 1.9;
  function triggerCameraPreset(preset: CameraPreset) {
    if (preset === 'shop-tv') villa.cornerTv.showAd(20); // Advertise Here stays up until someone interacts with a TV
    if (isPerspectivePov()) {
      applyPovMode('third-person', false);
    }
    thirdPersonZoomTarget = null;
    steerFramed = false;
    const p: CameraView = CAMERA_PRESETS[preset];
    // The two big rooms are wider than a phone, so it looks at the part he's most likely in
    const wide = getAspect() < 0.8 && (preset === 'showroom' || preset === 'upstairs') ? 0.6 : 1;
    let zoom = p.fit
      ? Math.min((camera.right - camera.left) / (p.fit[0] * wide), (camera.top - camera.bottom) / p.fit[1])
      : (p.zoom ?? 1) * (preset === 'hero' && getAspect() < 0.8 ? 0.94 : 1);
    // The calendar and map sit between the top bar and the buttons, with no day or city under them
    let drop = 0;
    if (preset === 'calendar' || preset === 'map') {
      const phoneScreen = getAspect() < 0.8;
      const [middle, half] = WALL_BOARDS[preset];
      const [above, below] = phoneScreen ? PHONE_BARS : WIDE_BARS;
      const pixelsPerMetre = () => (viewH * zoom) / (camera.top - camera.bottom);
      zoom *= THREE.MathUtils.clamp((viewH - above - below) / (half * 2 * pixelsPerMetre()), phoneScreen ? 0.9 : 0.8, 1);
      drop = p.target.y - middle + Math.max(phoneScreen ? 26 : 0, half * pixelsPerMetre() + below - viewH / 2) / pixelsPerMetre();
    }
    // The tip panel comes up over the lower half, so the price goes in the upper one
    if (preset === 'in-bowl' && getAspect() < 0.8) drop = ((camera.top - camera.bottom) / zoom) * 0.12;
    if (preset === 'bitcoin' && getAspect() < 0.8) drop = ((camera.top - camera.bottom) / zoom) * 0.17;
    // The whole house doesn't fit across a phone. Lean right, to where the billboard is
    const aside = preset === 'hero' && getAspect() < 0.8 ? 2.7 : 0;
    const lean = new THREE.Vector3(p.pos.x - p.target.x, 0, p.pos.z - p.target.z).normalize();
    lean.set(lean.z * aside, 0, -lean.x * aside);
    setViewInside(false);
    followWalk = houseTurned = false;
    camTransition = {
      startPos: camera.position.clone(),
      endPos: p.pos.clone().setY(p.pos.y - drop).add(lean),
      startTarget: controls.target.clone(),
      endTarget: p.target.clone().setY(p.target.y - drop).add(lean),
      startZoom: camera.zoom,
      endZoom: zoom,
      t: 0,
      onComplete: () => {
        insideZoom = zoom;
        setViewInside(Boolean(p.inside));
        // In a room there's a wall behind you, so it only turns part of the way round
        if (p.inside && !cutawayEnabled) turnLimits(Math.atan2(p.pos.x - p.target.x, p.pos.z - p.target.z));
      },
    };
  }

  function turnLimits(from: number | null) {
    controls.minAzimuthAngle = from === null ? -Infinity : from - 0.95;
    controls.maxAzimuthAngle = from === null ? Infinity : from + 0.95;
  }

  const shortestAngleDelta = (from: number, to: number) =>
    Math.atan2(Math.sin(to - from), Math.cos(to - from));

  function zoomCamera(direction: 'in' | 'out', factor = 1) {
    const step = Math.max(0.2, Math.min(2.5, factor));
    markUserCameraNav(550);
    if (povMode === 'third-person') {
      camTransition = null;
      const base = thirdPersonZoomTarget ?? camera.zoom;
      const mult = Math.pow(1.18, step);
      const nextZoom = THREE.MathUtils.clamp(
        direction === 'in' ? base * mult : base / mult,
        controls.minZoom,
        controls.maxZoom
      );
      thirdPersonZoomTarget = nextZoom;
      if (direction === 'out' && camera.near > 0 && nextZoom < 2.0) {
        setViewInside(false);
      }
      return;
    }
    watchDevice = false;
    if (povMode === 'first-person') {
      fpTargetFov = THREE.MathUtils.clamp(
        fpTargetFov + (direction === 'in' ? -6.5 : 6.5) * step,
        34,
        76
      );
    } else {
      const mult = Math.pow(1.16, step);
      spTargetOrbitDist = THREE.MathUtils.clamp(
        direction === 'in' ? spTargetOrbitDist / mult : spTargetOrbitDist * mult,
        1.0,
        5.8
      );
    }
  }

  /** Normally the camera also draws what's behind it, which from inside a room would be the wall. */
  function setViewInside(inside: boolean, from = 0.01) {
    camera.near = inside ? from : -40;
    camera.updateProjectionMatrix();
  }

  /** `lift` moves Biggs up the screen, clear of a tall panel at the bottom. */
  function triggerThirdPersonBiggsFocus(zoomLevel = 2.18, lift = 0) {
    setViewInside(false);
    const bx = biggs.root.position.x;
    const bz = biggs.root.position.z;
    const endTarget = new THREE.Vector3(bx, 1.05 - lift, bz - 0.15);
    const endPos = new THREE.Vector3(bx + 2.3, 2.95 - lift, bz + 9.2);
    camTransition = {
      startPos: camera.position.clone(),
      endPos,
      startTarget: controls.target.clone(),
      endTarget,
      startZoom: camera.zoom,
      endZoom: getAspect() < 0.8 ? Math.max(zoomLevel, 2.55) : zoomLevel,
      t: 0,
      speed: 2.5,
    };
  }

  /** 2nd person normally faces Biggs. At a mirror that spot is inside the wall, so look over his shoulder. */
  const watchingBig = () => act?.set === 'daybed' || (act?.set === 'roof' && !roofWalk && !onLedge);
  /** Chest-deep in the cereal, with the bowl's rim all round him */
  const inBowl = () => act?.set === 'dive' && biggs.root.position.y < 0.2;
  function secondPersonYaw(): number {
    const atMirror =
      Object.values(MIRROR_STOPS).some(
        (stop) =>
          stop.floor === currentFloor &&
          arrivalFacingY === stop.facingY &&
          Math.hypot(biggs.root.position.x - stop.pos.x, biggs.root.position.z - stop.pos.z) < 0.6
      );
    // Same in the museum and at his calendar, where he's looking at what's on the wall
    // and at his desk, where that shows his screen
    const atDesk = activePose === 'work' && currentFloor === 'upstairs' && waypoints.length === 0;
    // He's playing: you see the game over his shoulder
    if (act?.set === 'cave') return closeSide === 'facing' ? -0.9 : Math.PI + 0.32;
    // The big screen's in front of him
    if (watchingBig()) return closeSide === 'facing' ? 0 : Math.PI;
    // And so's the city, from the edge of the roof
    if (onLedge && act && !roofWalk) return closeSide === 'facing' ? 0 : Math.PI;
    // Up on stage you're in the crowd, whichever side you picked
    // He turns at each end of the runway. The view stays with the crowd, or backstage
    if (act?.set === 'stage') return (closeSide === 'facing' ? 0 : Math.PI) - biggs.root.rotation.y;
    if (atMirror || atSchedule || (atDesk && !activeAudioInteraction)) return Math.PI + 0.45;
    // At a bar there's a wall in front of him, so it's from the side
    if (seat?.spot.sides) return closeSide === 'facing' ? seat.spot.sides[0] * 1.15 : seat.spot.sides[1] * (Math.PI - 0.5);
    if (seat) return closeSide === 'facing' || !seat.spot.openBack ? 0 : Math.PI;
    // Lying down or sitting back, there's a sofa or a wall behind him
    const settled = (act !== null && act.set !== 'dive' && act.set !== 'swim' && !roofWalk) || ((activePose === 'sleep' || activePose === 'lounge') && waypoints.length === 0);
    return closeSide === 'facing' || settled ? 0 : Math.PI;
  }

  let closeAside = 1;
  /** How far back the close camera is right now */
  let spReach = 2.2;
  const camOff = new THREE.Vector3();
  const camOffLast = new THREE.Vector3();
  const camGlide = new THREE.Vector3();
  const pivotWas = new THREE.Vector3();
  /** Which way he's going, and how fast, so the view can get ready for a doorway */
  const spMoving = new THREE.Vector3();
  let camOffReady = false;
  // Never yank the mobile camera automatically at 1.6s while the user is about to move
  let settledIn = isMobile;
  /** Where the close camera may go in the room he's in: x from and to, z from and to */
  function closeWalls(): [number, number, number, number] | null {
    const { x, z } = biggs.root.position;
    if (inBlankRoom()) return [BLANK_ROOM.x0 + 0.1, BLANK_ROOM.x1 - 0.1, BLANK_ROOM.z0 + 0.1, x > 1.9 && x < 3.2 ? -2.9 : BLANK_ROOM.z1 - 0.07];
    if (inYard()) return [-9.3, 9, act?.set === 'stage' ? STAGE.z0 + 0.6 : -30.7, -4.25];
    // Nothing in the way up on the roof, and it can hang out over the edge
    if (onRoof()) {
      const atCounter = x > 2.6 && x < BAR.x && Math.abs(z - BAR.z) < BAR.long / 2 + 0.7;
      return [-6.5, atCounter ? BAR.back - 0.4 : 8.6, -6.4, 4.6 + DEEPER];
    }
    // Along the strip of floor behind the stairs, through the doorways
    const below = biggs.root.position.y < 1.85;
    if (z < (below ? -2.1 : LANDING_WAY.z1 - 0.05) && x > -1.3 && x < -0.3) return [-6.4, 5.6, -3.5, below ? -2.15 : LANDING_WAY.z1 - 0.1];
    if (outFront()) return [-12, 6.8, (x > -3.2 && x < -0.6 ? 0.5 : 1.95) + DEEPER, 8.4 + DEEPER];
    if (inHall()) return [HALL.x0 + 0.12, HALL.x1 - 0.12, HALL.z0 + 0.45, HALL.z1 - 0.12];
    if (inStudio()) {
      const left = z > GARAGE.z0 ? GARAGE.x0 + 0.15 : STUDIO_ROOM.x0 + 0.1;
      const back = x < GARAGE.x1 ? GARAGE.z0 + 0.15 : STUDIO_ROOM.z0 + 0.1;
      return z < 1.9 && x > GARAGE.x1 ? [left, STUDIO_ROOM.x1 - 0.12, back, x > -3.3 ? 1.9 : 4.6] : [left, -3.36, back, TALL_HALL.z1 - 0.12];
    }
    if (inMuseum()) return [x > -3.4 && z > 0.9 ? LIBRARY.x + LIBRARY.deep / 2 + 0.1 : -6.55, -0.95, -3.5, x > -3.4 ? DEEPER - 0.42 : 0.9];
    // In through the closet's open side
    if (inCloset()) return [1.2, CLOSET.x1 - 0.14, z > CLOSET.door.z0 && z < CLOSET.door.z1 ? CLOSET.door.z0 + 0.1 : CLOSET.z0 + 0.1, z > CLOSET.door.z0 && z < CLOSET.door.z1 ? CLOSET.door.z1 - 0.1 : CLOSET.z1 - 0.1];
    // The front is glass, so it can look in from outside
    const upstairs = currentFloor === 'upstairs';
    // Clear of the lockers downstairs and the sideboard upstairs
    return [upstairs || x < 1 || z > STAIRS.foot ? -0.45 : 1.15, 5.6, upstairs ? -3.4 : -2.9, 4.2 + DEEPER];
  }

  /** A flight of steps, and the hole in the floor above that it comes out through */
  interface Climb {
    hole: { x0: number; x1: number; z0: number; z1: number };
    /** The underside of that floor, and its top */
    edges: [number, number];
    /** The camera stays under this until he's between these heights */
    under: number;
    rise: [number, number];
    /** Once his head's over this, the camera can be anywhere */
    clear: number;
    foot: { y: number; z: number };
    head: { y: number; z: number };
    /** Too steep to look down from far behind him: it comes in till it can see him over the treads */
    steep?: boolean;
  }
  const TO_THE_LOFT: Climb = { hole: STAIRWELL, edges: [3.2, UPPER_Y], under: 3.02, rise: [2.65, 3.15], clear: 4.4, foot: { y: sby, z: sbz }, head: { y: sty, z: stz } };
  const TO_THE_ROOF: Climb = {
    hole: ROOF.hatch,
    edges: [6.58, 7.15],
    under: 6.42,
    rise: [6.9, 7.6],
    clear: 8,
    foot: { y: UPPER_Y, z: ROOF.steps.foot },
    head: { y: ROOF.y, z: ROOF.steps.head },
    steep: true,
  };
  /** The one he's on, if he is */
  const climbing = (): Climb | null => {
    const { x, y, z } = biggs.root.position;
    // Just off the foot of the roof steps counts too, with the steps still over him
    const byRoofSteps = Math.abs(y - UPPER_Y) < 0.1 && Math.abs(x - ROOF.steps.x) < 0.7 && z > ROOF.steps.foot - 0.1 && z < ROOF.steps.foot + 2;
    if (byRoofSteps) return TO_THE_ROOF;
    if (currentFloor !== 'stairs' && !(act?.set === 'roof' && act.step === 0)) return null;
    return y > UPPER_Y + 0.02 ? TO_THE_ROOF : Math.abs(x - sx) < STAIRS.wide ? TO_THE_LOFT : null;
  };

  /**
   * On the stairs the floor above can get between him and the camera behind him. It stays down under that floor while
   * he's low, comes in close as he goes up through the opening, and coming down it keeps clear of the steps above him.
   */
  function upThrough({ hole, edges, under, rise, clear, foot, head, steep }: Climb, back: number, wantedY: number): [number, number] {
    const { x, y, z } = spSmoothedPivot;
    const [dx, dz] = [Math.sin(spCurrentWorldYaw), Math.cos(spCurrentWorldYaw)];
    const up = THREE.MathUtils.smoothstep(y, ...rise);
    const heightFor = (r: number) => {
      const at = z + dz * r;
      const step = at < hole.z0 ? edges[1] : THREE.MathUtils.mapLinear(THREE.MathUtils.clamp(at, head.z, foot.z), foot.z, head.z, foot.y, head.y);
      return Math.max(at > z ? THREE.MathUtils.lerp(Math.min(wantedY, under), wantedY, up) : wantedY, step + 0.8);
    };
    const open = (r: number) => {
      const camY = heightFor(r);
      // On this side of the glass round the opening, until he's up there
      if (camY > edges[0] - 0.1 && y < clear && z + dz * r > hole.z1 - 0.12) return false;
      if (steep && dz < 0 && camY - y > 1.6) return false;
      // His head and shoulders in sight, and on the steep ones most of the rest of him
      return (steep ? [y, y - 0.7] : [y]).every((to) =>
        edges.every((edge) => {
          const t = (edge - to) / (camY - to || 1e-6);
          if (t <= 0 || t >= 1) return true;
          const at = z + dz * r * t;
          const across = x + dx * r * t;
          return at > hole.z0 + 0.06 && at < hole.z1 - 0.1 && across > hole.x0 - 0.1 && across < hole.x1 + 0.1;
        })
      );
    };
    let r = back;
    while (r > 0.7 && !open(r)) r -= 0.1;
    return [r, heightFor(r)];
  }

  /** How far round to swing from `yaw` to get a clear metre and a half between the walls */
  function roomToSee(yaw: number, away: number): number {
    // Straight behind him, or the big screen's off to one side
    if (watchingBig()) return 0;
    const walls = currentFloor === 'stairs' ? null : closeWalls();
    if (!walls) return 0;
    const { x, z } = biggs.root.position;
    const gapAt = (a: number) =>
      Math.hypot(
        THREE.MathUtils.clamp(x + Math.sin(a) * away, walls[0], walls[1]) - x,
        THREE.MathUtils.clamp(z + Math.cos(a) * away, walls[2], walls[3]) - z
      );
    const wanted = Math.min(away, 1.6);
    return [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05].find((turn) => gapAt(yaw + turn) >= wanted) ?? 0;
  }

  /** The outside view of whichever room he's in */
  const houseView = (): CameraPreset =>
    act
      ? roofWalk ? (inVipLounge() ? 'vip-lounge' : atBar() ? 'bar' : 'roof-walk') : act.set === 'roof' && onLedge ? 'ledge' : inBowl() ? 'in-bowl' : STUDIO_SETS[act.set].preset
      : inBlankRoom()
      ? 'blankRoom'
      : inYard()
      ? onField()
        ? 'backyard'
        : 'patio'
      : outFront()
      ? 'front-door'
      : inHall()
      ? 'hall'
      : inMuseum()
      ? 'photos'
      : inCloset()
      ? 'closet'
      : inVipLounge()
      ? 'vip-lounge'
      : inGarage()
      ? 'truck'
      : inStudio()
      ? 'ugc'
      : currentFloor === 'upstairs'
      ? 'upstairs'
      : 'showroom';

  function setView(view: VillaView) {
    settledIn = true;
    if (driving) {
      setDriverPov(view === 'eyes');
      return;
    }
    if (view === 'house') {
      applyPovMode('third-person', false);
      triggerCameraPreset(houseView());
      emitStateSnapshot(true);
      return;
    }
    if (view === 'eyes') {
      if (povMode !== 'first-person') applyPovMode('first-person', true);
      return;
    }
    closeSide = view;
    freeLook = parked = false;
    if (povMode === 'second-person') {
      spOrbitFreeYaw = null;
      userCamNavUntil = 0;
      spTargetOrbitDist = CLOSE_VIEW[view].away;
      emitStateSnapshot(true);
    } else {
      applyPovMode('second-person', true);
    }
  }

  function applyPovMode(nextMode: ShowroomPovMode, animateZoom = true) {
    thirdPersonZoomTarget = null;
    povPanOffset.set(0, 0, 0);
    povPanTarget.set(0, 0, 0);
    fpTargetDolly = 0;
    fpDolly = 0;
    spOrbitFreeYaw = null;
    freeLook = parked = false;
    spWorldYawInitialized = false;
    spPivotInitialized = false;
    userLookedDuringWalk = false;
    activePointers.clear();
    pinchPrevDist = 0;
    pinchMoved = false;
    multiTouchUsed = false;
    pointerMaxTravel = 0;
    controlsMovedDuringPress = false;
    fpDragActive = false;
    fpPanDragActive = false;

    if (nextMode === 'first-person') {
      const fromSecondPerson = povMode === 'second-person';
      // From his usual spot by the glass he strolls in to the clothes, with the view following
      const byGlass =
        !holdingFolder && !usingPhone && !satDown && biggs.root.position.distanceTo(OPEN_SPOT) < 0.5;
      const initialYaw = byGlass ? 2.3 : biggs.root.rotation.y;
      const strollIn = () => {
        if (!byGlass) return;
        activityMode = 'showroom';
        buildPathTo({ floor: 'downstairs', pos: RACK_SPOT, facingY: 0.2, clip: 'showroom', label: 'Clothes rack' });
      };
      fpYawOffset = initialYaw;
      fpTargetYaw = initialYaw;
      fpPitchOffset = holdingItemSpec ? -0.14 : -0.04;
      fpTargetPitch = fpPitchOffset;
      fpTargetFov = holdingItemSpec ? 56 : 66;
      if (animateZoom && povMode === 'third-person') {
        fpPendingEnter = true;
        const bx = biggs.root.position.x;
        const by = biggs.root.position.y;
        const bz = biggs.root.position.z;
        camTransition = {
          startPos: camera.position.clone(),
          endPos: new THREE.Vector3(bx + 0.6, by + 2.2, bz + (inYard() ? -4.8 : 4.8)),
          startTarget: controls.target.clone(),
          endTarget: new THREE.Vector3(bx, by + 1.38, bz + 0.2),
          startZoom: camera.zoom,
          endZoom: 3.05,
          t: 0,
          speed: 3.2,
          onComplete: () => {
            fpPendingEnter = false;
            povMode = 'first-person';
            fpYawOffset = initialYaw;
            fpTargetYaw = fpYawOffset;
            biggs.getEyeWorldAnchor(fpEyePos, fpEyeTarget);
            fpCamera.position.copy(fpEyePos);
            fpCamera.fov = fpTargetFov;
            fpCamera.updateProjectionMatrix();
            controls.enabled = false;
            biggs.setFirstPersonMode(true);
            strollIn();
            emitStateSnapshot(true);
          },
        };
      } else {
        fpPendingEnter = false;
        povMode = 'first-person';
        if (!fromSecondPerson) {
          biggs.getEyeWorldAnchor(fpEyePos, fpEyeTarget);
          fpCamera.position.copy(fpEyePos);
        }
        fpCamera.fov = fpTargetFov;
        fpCamera.updateProjectionMatrix();
        controls.enabled = false;
        biggs.setFirstPersonMode(true);
        strollIn();
        emitStateSnapshot(true);
      }
    } else if (nextMode === 'second-person') {
      const fromFirstPerson = povMode === 'first-person';
      fpYawOffset = secondPersonYaw();
      fpTargetYaw = fpYawOffset;
      fpPitchOffset = CLOSE_VIEW[closeSide].pitch;
      fpTargetPitch = fpPitchOffset;
      spOrbitDist = holdingItemSpec ? 1.85 : CLOSE_VIEW[closeSide].away;
      spTargetOrbitDist = spOrbitDist;
      if (animateZoom && povMode === 'third-person') {
        fpPendingEnter = true;
        const bx = biggs.root.position.x;
        const by = biggs.root.position.y;
        const bz = biggs.root.position.z;
        camTransition = {
          startPos: camera.position.clone(),
          endPos: new THREE.Vector3(bx + 0.85, by + 2.05, bz + (inYard() ? -5.2 : 5.2)),
          startTarget: controls.target.clone(),
          endTarget: new THREE.Vector3(bx, by + 1.15, bz),
          startZoom: camera.zoom,
          endZoom: 2.95,
          t: 0,
          speed: 3.0,
          onComplete: () => {
            fpPendingEnter = false;
            povMode = 'second-person';
            const angle = biggs.root.rotation.y + fpTargetYaw;
            fpCamera.position.set(
              biggs.root.position.x + Math.sin(angle) * spOrbitDist,
              biggs.root.position.y + 1.24,
              biggs.root.position.z + Math.cos(angle) * spOrbitDist
            );
            fpCamera.fov = 54;
            fpCamera.updateProjectionMatrix();
            controls.enabled = false;
            biggs.setFirstPersonMode(false);
            emitStateSnapshot(true);
          },
        };
      } else {
        fpPendingEnter = false;
        povMode = 'second-person';
        biggs.setFirstPersonMode(false);
        controls.enabled = false;
        if (!fromFirstPerson) {
          const angle = biggs.root.rotation.y + fpTargetYaw;
          fpCamera.position.set(
            biggs.root.position.x + Math.sin(angle) * spOrbitDist,
            biggs.root.position.y + 1.22,
            biggs.root.position.z + Math.cos(angle) * spOrbitDist
          );
        }
        fpCamera.fov = fromFirstPerson ? 54 : 50;
        fpCamera.updateProjectionMatrix();
        emitStateSnapshot(true);
      }
    } else {
      const wasClosePov = isPerspectivePov() || fpPendingEnter;
      fpPendingEnter = false;
      povMode = 'third-person';
      biggs.setFirstPersonMode(false);
      controls.enabled = true;
      if (animateZoom && wasClosePov) {
        const bx = biggs.root.position.x;
        const by = biggs.root.position.y;
        const bz = biggs.root.position.z;
        camera.position.set(bx + 1.0, by + 2.35, bz + 5.6);
        controls.target.set(bx, by + 1.2, bz);
        camera.zoom = 2.95;
        camera.updateProjectionMatrix();
        triggerThirdPersonBiggsFocus(2.15);
      } else if (animateZoom) {
        triggerThirdPersonBiggsFocus(2.15);
      }
      emitStateSnapshot(true);
    }
  }

  const onControlsStart = () => {
    settledIn = true;
    if (povMode === 'third-person' && !fpPendingEnter) {
      camTransition = null;
      thirdPersonZoomTarget = null;
      orbitDragging = true;
      markUserCameraNav(500);
    }
  };
  const onControlsChange = () => {
    if (povMode !== 'third-person' || fpPendingEnter || camTransition) return;
    if (orbitDragging || activePointers.size > 0 || performance.now() - lastWheelAt < 300) {
      controlsMovedDuringPress = true;
      if (orbitDragging) houseTurned = true;
      markUserCameraNav(420);
      // Restore full orthographic near plane once zooming out freely from an inside room preset
      if (camera.near > 0 && camera.zoom < 2.0) {
        setViewInside(false);
      }
    }
  };
  const onControlsEnd = () => {
    orbitDragging = false;
    markUserCameraNav(320);
  };
  controls.addEventListener('start', onControlsStart);
  controls.addEventListener('change', onControlsChange);
  controls.addEventListener('end', onControlsEnd);

  // =========================================================
  // THINGS TO USE: floating icons, a prompt when he's next to one, and rings on the floor
  // =========================================================
  await yieldBuild();
  const nav = createVillaNav([
    ...villa.interactables.filter((o) => o.userData.villaAction !== 'window'),
    ...villa.obstacles,
  ]);
  /** The billboard goes with the roof, and can't be tapped while that's hidden */
  const tappable = () =>
    cutawayEnabled ? villa.interactables.filter((o) => o !== villa.adSpaces.billboard) : villa.interactables;
  /** Out back, the house's own things are behind a wall */
  const inReach = () =>
    onRoof() && act?.set === 'roof'
      ? villa.interactables.filter((o) => o === villa.adSpaces.billboard || o.userData.villaLabel === 'Roof deck' || o.userData.villaLabel === 'Roof ledge' || o.userData.villaLabel === 'Trap door slide' || o.userData.villaAction === 'bar' || o.userData.villaAction === 'vip' || o.userData.villaAction === 'city' || o.userData.villaAction === 'bird') // the rooms are under his feet
      : yardInView()
      ? tappable().filter((o) => OUT_BACK.includes(o.userData.villaAction as string))
      : tappable().filter((o) => o.userData.villaAction !== 'patio');
  const prop = (label: string) => villa.interactables.find((o) => o.userData.villaLabel === label);
  const studioStand = (set: StudioSet) => new THREE.Vector3(STUDIO_SETS[set].stand[0], groundAt(STUDIO_SETS[set].fromLoft ? 'upstairs' : 'downstairs', ...STUDIO_SETS[set].stand), STUDIO_SETS[set].stand[1]);
  const markers = (
    [
      ['tag', 'Blank Room doorway', 'Empty room behind the showroom', BLANK_ROOM_STOP.pos, [2.55, 2.55, -3.6]],
      ['tag', 'Biggs Cheese Crackers', 'Cheese crackers', new THREE.Vector3(4.65, LOWER_Y, -1.7), [5.25, 2.15, -0.9]],
      ['shirt', 'Closet mirror', 'Dress up in his closet', MIRROR_STOPS.closet.pos, [CLOSET.x1 - 0.3, UPPER_Y + 2.26, CLOSET.mirrorZ]],
      ['tag', 'the merch rack', 'Browse clothes', RACK_SPOT, [4.15, 2.22, 2.55]],
      ['magazine', 'WCLUB Lookbook Magazine', 'Read the Lookbook', new THREE.Vector3(LOOKBOOK_SHELF.x + 0.86, LOWER_Y, LOOKBOOK_SHELF.z), [LOOKBOOK_SHELF.x + 0.1, 2.05, LOOKBOOK_SHELF.z]],
      ['music', 'WCLUB 717 Studio Radio', 'Play the radio', RADIO_SPOT, [3.98, 1.62, -0.44]],
      ['music', 'Studio Classic iPod', 'Play music', new THREE.Vector3(3.77, UPPER_Y, 0.88), [3.87, 4.86, 1.54]],
      ['gem', 'Jewelry Display Case', 'See the jewelry', new THREE.Vector3(JEWELRY_CASE.x, LOWER_Y, JEWELRY_CASE.z - 0.93), [JEWELRY_CASE.x + 0.43, 1.42, JEWELRY_CASE.z]],
      ['photos', 'Museum', 'Photos & videos', MUSEUM_STOP.pos, [-4.55, 5.9, -3.3]],
      ['magazine', 'Library', 'See the courses', new THREE.Vector3(LIBRARY.x + 0.95, UPPER_Y, LIBRARY.z), [LIBRARY.x + 0.24, UPPER_Y + LIBRARY.high + 0.12, LIBRARY.z]],
      ['person', 'Artist Bio', 'Read my bio', new THREE.Vector3(2.2, UPPER_Y, -2.6), [3.53, 6.02, -3.4]],
      ['book', 'Booking folder', 'Book Me', new THREE.Vector3(5.12, UPPER_Y, 0.98), [5.01, 4.99, 1.50]],
      ['sofa', 'Steps to the roof deck', 'Up to the roof deck', studioStand('roof'), [ROOF.steps.x + 0.1, 5.55, ROOF.steps.foot - 0.3]],
      ['sofa', 'Roof deck', 'Sit down', new THREE.Vector3(ROOF_SEAT_SIDE.x, ROOF.y, ROOF_SEAT_SIDE.z), [ROOF.seat.x - 0.25, ROOF.y + 1.05, ROOF.seat.z + 0.2]],
      ['telescope', 'Telescope', 'See the city', new THREE.Vector3(SCOPE_SIDE.x, ROOF.y, SCOPE_SIDE.z), [SCOPE.x, SCOPE.y + 1.78, SCOPE.z]],
      ['waves', 'Museum fish tank', 'Feed the fish', new THREE.Vector3(-1.45, UPPER_Y, 1.55), [-0.84, 5.2, 1.55]],
      ['waves', 'Biggs fish tank', 'Feed Biggs fish', new THREE.Vector3(1.45, UPPER_Y, -1.2), [-0.5, 5.2, -1.2]],
      ['waves', 'Pillar fish tank', 'Feed the pillar fish', new THREE.Vector3(1.7, UPPER_Y, 4.0), [1.08, 5.2, 4.0]],
      ['cup', 'Hydration bar', 'See the menu', new THREE.Vector3(BAR_SPOT.x, ROOF.y, BAR_SPOT.z), [BAR.x - 0.2, ROOF.y + 1.98, BAR.menuZ]],
      ['slide', 'Trap door slide', 'Trap door slide', new THREE.Vector3(TRAP_DOOR.stand.x, ROOF.y, TRAP_DOOR.stand.z), [TRAP_DOOR.x, ROOF.y + 1.5, TRAP_DOOR.z]],
      ['calendar', 'Live Calendar', 'Live Calendar', SCHEDULE_STOPS.calendar.pos, [SCHEDULE_WALL.x - 0.12, 5.95, SCHEDULE_WALL.calendarZ]],
      ['globe', 'Tour globe', 'Spin the tour globe', new THREE.Vector3(GLOBE.x + 0.86, UPPER_Y, GLOBE.z - 0.6), [GLOBE.x, GLOBE.y + GLOBE.r + 0.26, GLOBE.z]],
      ['globe', 'Tour Map', 'Tour Map', SCHEDULE_STOPS.map.pos, [SCHEDULE_WALL.x - 0.12, 5.95, SCHEDULE_WALL.mapZ]],
      ['bitcoin', 'Bitcoin Billboard', 'Tip in Bitcoin', new THREE.Vector3(BITCOIN_BOARD.x, LOWER_Y, BITCOIN_BOARD.z), [BITCOIN_BOARD.x, 0.6, BITCOIN_BOARD.z]],
      ['mail', 'Newsletter Mailbox', 'Get the newsletter', new THREE.Vector3(2.1, LOWER_Y, 5.6 + DEEPER), [2.5, 1.62, 5.55 + DEEPER]],
      ['door', 'Front door', 'Front door', new THREE.Vector3(FRONT_DOOR.x, LOWER_Y, 0.95 + DEEPER), [FRONT_DOOR.x - 0.1, 1.75, FRONT_DOOR.z + 0.25]],
      ['waves', 'Indoor pool', 'Hop in the pool', studioStand('pool'), [-5.4, 1.75, -3.1]],
      ['balls', 'Giant cereal bowl', 'Dive into the cereal', studioStand('dive'), [BOWL.x, 1.55, BOWL.z]],
      ['dumbbell', 'Treadmill', 'Run on the treadmill', studioStand('treadmill'), [-3.55, 1.72, -2.3]],
      ['dumbbell', 'Giant dumbbell', 'Lift the giant dumbbell', studioStand('lift'), [-2.15, 0.98, -2.52]],
      ['camera', 'Giant donut', 'Selfie at the donut', studioStand('selfie'), [DONUT.x + 0.05, 1.86, DONUT.z]],
      ['sofa', 'Man cave', 'Chill in the man cave', studioStand('cave'), [CAVE_SOFA.x, 1.42, CAVE_SOFA.z]],
      ['door', BACK_DOOR, 'Go out back', new THREE.Vector3(0.12, LOWER_Y, -3.25), [0.12, 1.75, -3.5]],
      ['swords', SQUAD_BATTLE, 'Play Star Struck', YARD_STOP.pos, [YARD_STOP.pos.x, 3.15, -7.15 - PATIO]],
      ['waves', 'Lazy river', 'Float down the river', studioStand('swim'), [-2.6, 0.95, -8.9]],
      ['sofa', 'Riverside daybed', 'Watch the big screen', studioStand('daybed'), [DAYBED.x, 2.62, DAYBED.z]],
      ['star', 'Runway', 'Walk the runway', studioStand('stage'), [RUNWAY.x, 1.6, -10.2]],
      ['sofa', 'Fire pit lounge', 'Sit by the fire', studioStand('fire'), [4.2, 1.45, -9.35]],
      ['gamepad', IRON_MERIDIAN, 'Play Iron Meridian', new THREE.Vector3(-1.28, LOWER_Y, -0.37), [-0.98, 2.24, 0.49]],
      ['pc', 'Biggs Studio PC · WClubBiggs VIP', 'WClubBiggs VIP on PC', POSE_TARGETS.work.pos, [4.40, 5.18, 1.84]],
    ] as [PropIcon, string, string, THREE.Vector3, [number, number, number]][]
  ).flatMap(([icon, name, label, stand, at]) => {
    const target = prop(name);
    if (!target) return [];
    const marker = buildPropMarker(icon, { target, label, stand }, new THREE.Vector3(...at));
    marker.sprite.userData.baseY = at[1];
    scene.add(marker.sprite);
    return [marker];
  });

  const floorRing = (inner: number, outer: number, color: number) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(inner, outer, 40),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    scene.add(ring);
    return ring;
  };
  /** Glows under Biggs so he reads as someone you can tap */
  const biggsRing = floorRing(0.3, 0.345, 0x2dd4bf);
  /** Marks where he was told to walk */
  const tapRing = floorRing(0.13, 0.18, 0xf4d482);
  let tapRingAge = 9;
  const promptVec = new THREE.Vector3();
  const lastPromptEmitted: {
    label: string | null;
    x: number;
    y: number;
    secondary: string | null;
    disabled: boolean;
    choices: string | null;
  } = { label: null, x: -999, y: -999, secondary: null, disabled: false, choices: null };
  let latestFeaturedVideoTitle: string | null = null;
  let promptMarker: (typeof markers)[number] | null = null;

  const updateThingsToUse = (cam: any, dt: number, elapsed: number) => {
    const w = viewW;
    const h = viewH;
    // Driving has its own prompt: get in, or park and get out
    const drivePrompt = drivePromptLabel();
    if (drivePrompt) {
      promptMarker = null;
      markers.forEach((m) => { m.sprite.visible = false; m.sprite.material.opacity = 0; });
      if (options.onPromptUpdate) {
        const at = driving
          ? { x: Math.round(w / 2), y: Math.round(h - 92) }
          : (() => {
              const v = driveVehicles.find((car) => `Chauffeur · ${car.name}` === drivePrompt);
              if (!v) return { x: Math.round(w / 2), y: Math.round(h - 92) };
              promptVec.set(v.state.x, v.state.y + 1.5, v.state.z).project(cam);
              return {
                x: Math.round(((promptVec.x * 0.5 + 0.5) * w) * 2) / 2,
                y: Math.round(((-promptVec.y * 0.5 + 0.5) * h) * 2) / 2,
              };
            })();
        const secondary = driveSecondaryPromptLabel();
        const disabled = drivePromptDisabled();
        const choices = drivePromptChoices();
        const choicesKey = choices ? choices.join('|') : null;
        if (
          lastPromptEmitted.label !== drivePrompt ||
          lastPromptEmitted.secondary !== secondary ||
          lastPromptEmitted.disabled !== disabled ||
          lastPromptEmitted.choices !== choicesKey ||
          Math.abs(lastPromptEmitted.x - at.x) >= 0.75 ||
          Math.abs(lastPromptEmitted.y - at.y) >= 0.75
        ) {
          lastPromptEmitted.label = drivePrompt;
          lastPromptEmitted.secondary = secondary;
          lastPromptEmitted.disabled = disabled;
          lastPromptEmitted.choices = choicesKey;
          lastPromptEmitted.x = at.x;
          lastPromptEmitted.y = at.y;
          options.onPromptUpdate({ label: drivePrompt, x: at.x, y: at.y, secondary, disabled, choices });
        }
      }
      biggsRing.visible = false;
      return;
    }
    const handsFree =
      !holdingFolder &&
      !fetchingFolder &&
      libraryVisit !== 'now' &&
      !globeVisit &&
      !mapVisit &&
      !cityVisit &&
      !portrait &&
      !pendingPickup &&
      !biggs.isReaching() &&
      !usingPhone &&
      phoneWait === null &&
      !usingPc &&
      pcWait === null &&
      !holdingItemSpec &&
      (!act || roofWalk !== null) &&
      !roofWalk?.route.length &&
      !actComing &&
      !activeAudioInteraction;
    const still = waypoints.length === 0 && currentFloor !== 'stairs' && activePose !== 'sleep';

    // Nearest thing within reach
    promptMarker = null;
    if (handsFree && still) {
      let nearest = 0.75;
      markers.forEach((m) => {
        const at = biggs.root.position;
        // The clothes can be got at from anywhere along the rack, either side of it
        const gap =
          m.label === 'Browse clothes'
            ? Math.hypot(Math.max(0, Math.abs(at.x - SHOP_RACK_AT.x) - SHOP_RACK_AT.half), at.y > 1.8 ? 9 : 0, Math.max(0, Math.abs(at.z - SHOP_RACK_AT.z) - 0.9)) + 0.05
            : Math.hypot(m.stand.x - at.x, (m.stand.y - at.y) * 4, m.stand.z - at.z);
        if (gap < nearest) {
          nearest = gap;
          promptMarker = m;
        }
      });
    }

    const navigatingCam =
      orbitDragging || fpDragActive || activePointers.size > 0 || performance.now() < userCamNavUntil;
    if (!isPerspectivePov()) {
      if (camera.zoom > 1.65) markersZoomShown = true;
      else if (camera.zoom < 1.35) markersZoomShown = false;
    }
    const closeEnough = isPerspectivePov() || markersZoomShown;
    const reading = readingWall();
    const yardShown = yardInView();
    markers.forEach((m, i) => {
      const { sprite } = m;
      const sameFloor = m.stand.y > 1.8 === biggs.root.position.y > 1.8 && m.stand.y > ROOF.y - 0.3 === onRoof();
      // The studio is full of them, so they only show from inside it
      const forStudio = m.target.userData.villaAction === 'studio';
      const forYard = m.target.userData.villaLabel === SQUAD_BATTLE || m.target.userData.villaAction === 'patio';
      const shown =
        !reading &&
        !navigatingCam &&
        handsFree &&
        !(inCloset() && m.target === villa.closet.mirror) && // he has a button for it there
        (closeEnough || (forYard && yardShown)) &&
        forYard === yardShown &&
        (!(isPerspectivePov() || onRoof()) || sameFloor) &&
        forStudio === studioInView();
      sprite.material.opacity = THREE.MathUtils.lerp(sprite.material.opacity, shown ? 0.92 : 0, Math.min(1, dt * 8));
      sprite.visible = sprite.material.opacity > 0.05;
      if (!sprite.visible) return;
      sprite.position.y = navigatingCam
        ? sprite.userData.baseY
        : sprite.userData.baseY + Math.sin(elapsed * 2 + i) * 0.014;
      const metresPerPixel = isPerspectivePov()
        ? (2 * Math.tan(THREE.MathUtils.degToRad(fpCamera.fov / 2)) * fpCamera.position.distanceTo(sprite.position)) / h
        : (camera.top - camera.bottom) / camera.zoom / h;
      sprite.scale.setScalar(metresPerPixel * MARKER_PX * (m === promptMarker ? 1.2 : 1));
    });

    if (options.onPromptUpdate) {
      const m = navigatingCam ? null : (promptMarker as (typeof markers)[number] | null);
      if (m && m.sprite.visible) {
        promptVec.copy(m.sprite.position).project(cam);
        const seen = Math.abs(promptVec.x) < 0.95 && Math.abs(promptVec.y) < 0.9 && promptVec.z < 1;
        if (seen) {
          const px = Math.round(((promptVec.x * 0.5 + 0.5) * w) * 2) / 2;
          const py = Math.round(((-promptVec.y * 0.5 + 0.5) * h) * 2) / 2;
          if (lastPromptEmitted.label !== m.label || Math.abs(lastPromptEmitted.x - px) >= 0.75 || Math.abs(lastPromptEmitted.y - py) >= 0.75) {
            lastPromptEmitted.label = m.label;
            lastPromptEmitted.x = px;
            lastPromptEmitted.y = py;
            lastPromptEmitted.secondary = null;
            lastPromptEmitted.disabled = false;
            lastPromptEmitted.choices = null;
            options.onPromptUpdate({ label: m.label, x: px, y: py, secondary: null, disabled: false, choices: null });
          }
        } else if (lastPromptEmitted.label !== null) {
          lastPromptEmitted.label = null;
          lastPromptEmitted.secondary = null;
          lastPromptEmitted.disabled = false;
          lastPromptEmitted.choices = null;
          options.onPromptUpdate(null);
        }
      } else if (lastPromptEmitted.label !== null) {
        lastPromptEmitted.label = null;
        lastPromptEmitted.secondary = null;
        lastPromptEmitted.disabled = false;
        lastPromptEmitted.choices = null;
        options.onPromptUpdate(null);
      }
    }

    const onFeet = currentFloor !== 'stairs' && activePose !== 'sleep' && activePose !== 'lounge';
    biggsRing.visible = povMode === 'third-person' && onFeet;
    if (biggsRing.visible) {
      biggsRing.position.set(biggs.root.position.x, biggs.root.position.y + 0.032, biggs.root.position.z);
      biggsRing.material.opacity = 0.55 + Math.sin(elapsed * 2.6) * 0.2;
    }
    tapRingAge += dt;
    tapRing.visible = tapRingAge < 0.9;
    if (tapRing.visible) {
      const t = tapRingAge / 0.9;
      tapRing.scale.setScalar(0.7 + t * 0.8);
      tapRing.material.opacity = 1 - t;
    }
  };

  // =========================================================
  // RAYCAST CLICK-TO-INTERACT & FULL 360° 1ST/2ND-POV CONTROLS
  // =========================================================
  const raycaster = new THREE.Raycaster();
  const pointerDownPos = new THREE.Vector2();
  const ndc = new THREE.Vector2();

  const applyPovPanDelta = (dx: number, dy: number) => {
    fpCamera.getWorldDirection(fpLookDir);
    povPanRight.crossVectors(fpLookDir, povPanUp).normalize();
    const scale = povMode === 'first-person' ? 0.0016 : 0.0024 * (spOrbitDist / 2.2);
    povPanTarget.addScaledVector(povPanRight, -dx * scale);
    povPanTarget.y += dy * scale;
    const maxXZ = povMode === 'first-person' ? 0.55 : 1.75;
    const maxY = povMode === 'first-person' ? 0.3 : 1.05;
    povPanTarget.x = THREE.MathUtils.clamp(povPanTarget.x, -maxXZ, maxXZ);
    povPanTarget.z = THREE.MathUtils.clamp(povPanTarget.z, -maxXZ, maxXZ);
    povPanTarget.y = THREE.MathUtils.clamp(povPanTarget.y, -maxY, maxY);
  };

  const onPointerDown = (ev: PointerEvent) => {
    settledIn = true;
    if (activePointers.size === 0) {
      pointerDownPos.set(ev.clientX, ev.clientY);
      pointerMaxTravel = 0;
      controlsMovedDuringPress = false;
      multiTouchUsed = false;
    }
    activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (activePointers.size >= 2) {
      multiTouchUsed = true;
      pinchMoved = true;
    }
    if ((driving && !driverPov) || cityWalk) {
      // Street-level free orbit: drag swings round the car/Biggs
      if (activePointers.size === 1) {
        const now = performance.now();
        if (now - streetOrbit.lastTapAt < 350 && streetOrbit.active) {
          recenterCamera();
          streetOrbit.lastTapAt = 0;
          return;
        }
        streetOrbit.lastTapAt = now;
        if (!streetOrbit.active) {
          const t = streetOrbitTarget();
          streetOrbit.yaw = Math.atan2(fpCamera.position.x - t.x, fpCamera.position.z - t.z);
          streetOrbit.dist = THREE.MathUtils.clamp(
            Math.hypot(fpCamera.position.x - t.x, fpCamera.position.z - t.z),
            4,
            24
          );
          streetOrbit.pitch = 0.42;
        }
        streetOrbit.dragging = true;
        fpLastPointerX = ev.clientX;
        fpLastPointerY = ev.clientY;
      } else if (activePointers.size === 2) {
        const pts = [...activePointers.values()];
        pinchPrevDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        streetOrbit.dragging = false;
      }
    }
    if (isPerspectivePov() || (driving && driverPov)) {
      if (activePointers.size === 2) {
        const pts = [...activePointers.values()];
        pinchPrevDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        pinchPrevMidX = (pts[0].x + pts[1].x) * 0.5;
        pinchPrevMidY = (pts[0].y + pts[1].y) * 0.5;
        fpDragActive = false;
        fpPanDragActive = false;
      } else if (activePointers.size === 1) {
        pinchMoved = false;
        fpDragActive = true;
        fpPanDragActive = ev.button === 2 || ev.button === 1 || ev.shiftKey;
        fpLastPointerX = ev.clientX;
        fpLastPointerY = ev.clientY;
      }
    }
  };

  const onPointerMove = (ev: PointerEvent) => {
    if (activePointers.has(ev.pointerId)) {
      activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      const travel = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (travel > pointerMaxTravel) pointerMaxTravel = travel;
    }
    if ((driving && !driverPov) || cityWalk) {
      if (activePointers.size >= 2 && pinchPrevDist > 0) {
        const pts = [...activePointers.values()];
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        streetOrbit.active = true;
        streetOrbit.dist = THREE.MathUtils.clamp(streetOrbit.dist * (pinchPrevDist / Math.max(1, dist)), 3.5, 28);
        streetOrbit.lastDragAt = performance.now();
        pinchPrevDist = dist;
        camBlend = null;
        return;
      }
      if (!streetOrbit.dragging || activePointers.size !== 1) return;
      const dx = ev.clientX - fpLastPointerX;
      const dy = ev.clientY - fpLastPointerY;
      fpLastPointerX = ev.clientX;
      fpLastPointerY = ev.clientY;
      if (pointerMaxTravel > 6) {
        streetOrbit.active = true;
        streetOrbit.yaw -= dx * 0.0052;
        streetOrbit.pitch = THREE.MathUtils.clamp(streetOrbit.pitch + dy * 0.0042, 0.06, 1.18);
        streetOrbit.lastDragAt = performance.now();
        camBlend = null; // user drag always wins instantly
        markUserCameraNav(420);
      }
      return;
    }
    if (driving && driverPov) {
      if (!fpDragActive || activePointers.size !== 1) return;
      const dx = ev.clientX - fpLastPointerX;
      const dy = ev.clientY - fpLastPointerY;
      fpLastPointerX = ev.clientX;
      fpLastPointerY = ev.clientY;
      if (pointerMaxTravel > 6) {
        driverLookTargetYaw = THREE.MathUtils.clamp(driverLookTargetYaw - dx * 0.0052, -1.15, 1.15);
        driverLookTargetPitch = THREE.MathUtils.clamp(driverLookTargetPitch - dy * 0.0036, -0.38, 0.28);
        driverLookHeldUntil = performance.now() + 2600;
      }
      return;
    }
    if (!isPerspectivePov()) return;
    if (activePointers.size >= 2) {
      watchDevice = false;
      markUserCameraNav(480);
      const pts = [...activePointers.values()];
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) * 0.5;
      const midY = (pts[0].y + pts[1].y) * 0.5;
      if (pinchPrevDist > 0) {
        const deltaDist = dist - pinchPrevDist;
        const midDx = midX - pinchPrevMidX;
        const midDy = midY - pinchPrevMidY;
        const midMove = Math.hypot(midDx, midDy);
        // Separate pinch-zoom from two-finger pan so fingers don't jitter sideways while zooming
        if (Math.abs(deltaDist) > 1.2 && Math.abs(deltaDist) >= midMove * 0.75) {
          if (writing) {
            writeView.out = THREE.MathUtils.clamp(writeView.out - deltaDist * 0.004, 0.6, 2.6);
          } else if (povMode === 'first-person') {
            fpTargetFov = THREE.MathUtils.clamp(fpTargetFov - deltaDist * 0.085, 34, 76);
          } else {
            spTargetOrbitDist = THREE.MathUtils.clamp(spTargetOrbitDist - deltaDist * 0.0055, 1.0, 5.8);
          }
        } else if (midMove > 1.2) {
          applyPovPanDelta(midDx, midDy);
        }
      }
      pinchPrevDist = dist;
      pinchPrevMidX = midX;
      pinchPrevMidY = midY;
      pinchMoved = true;
      return;
    }

    if (!fpDragActive) return;
    const dx = ev.clientX - fpLastPointerX;
    const dy = ev.clientY - fpLastPointerY;
    fpLastPointerX = ev.clientX;
    fpLastPointerY = ev.clientY;
    if (pointerMaxTravel > 6) {
      watchDevice = false;
      markUserCameraNav(420);
    }

    if (fpPanDragActive || (ev.buttons & 2) !== 0 || ev.shiftKey) {
      applyPovPanDelta(dx, dy);
      return;
    }

    if (writing) {
      writeView.turn -= dx * 0.0062;
      writeView.tilt = THREE.MathUtils.clamp(writeView.tilt + dy * 0.0046, -0.86, 0.48);
      return;
    }
    if (povMode === 'first-person') {
      userLookedDuringWalk = true;
      fpFollow = 0;
      fpTargetYaw -= dx * 0.0042;
      fpTargetPitch = THREE.MathUtils.clamp(fpTargetPitch - dy * 0.0036, -1.15, 1.12);
    } else {
      // Lock 2nd-person free orbit in world space so Biggs turning never spins the camera
      const baseYaw =
        spOrbitFreeYaw ??
        (spWorldYawInitialized ? spCurrentWorldYaw : biggs.root.rotation.y + fpYawOffset);
      spOrbitFreeYaw = baseYaw - dx * 0.0044;
      if (pointerMaxTravel > 6) freeLook = true;
      fpTargetPitch = THREE.MathUtils.clamp(fpTargetPitch + dy * 0.0036, -0.32, 0.78);
    }
  };

  const onWheel = (ev: WheelEvent) => {
    lastWheelAt = performance.now();
    markUserCameraNav(520);
    if (!isPerspectivePov()) return;
    ev.preventDefault();
    watchDevice = false;
    const clampedDelta = THREE.MathUtils.clamp(ev.deltaY, -90, 90);
    if (writing) {
      writeView.out = THREE.MathUtils.clamp(writeView.out + clampedDelta * 0.0016, 0.6, 2.6);
      return;
    }
    if (povMode === 'first-person') {
      fpTargetFov = THREE.MathUtils.clamp(fpTargetFov + clampedDelta * 0.022, 34, 76);
    } else {
      spTargetOrbitDist = THREE.MathUtils.clamp(spTargetOrbitDist + clampedDelta * 0.0019, 1.0, 5.8);
    }
  };

  const onContextMenu = (ev: MouseEvent) => {
    if (isPerspectivePov()) ev.preventDefault();
  };

  const onKeyDown = (ev: KeyboardEvent) => {
    if (paused || usingPhone || usingPc || portrait) return;
    if (document.querySelector('[data-villa-submodal="true"]')) return; // a note is open on top
    const target = ev.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
      return;
    }
    pressedKeys.add(ev.code);
  };

  const onKeyUp = (ev: KeyboardEvent) => {
    pressedKeys.delete(ev.code);
  };

  /** The calendar and map are big enough on screen to tap a day or a city */
  const canReadSchedule = () => {
    if (isPerspectivePov()) {
      // Behind and Facing stand back to fit the wall in, further than he'd be able to read it from on his own
      if (atSchedule === 'there' && watchDevice) return true;
      return (
        currentFloor === 'upstairs' &&
        fpCamera.position.x > 2.2 &&
        fpCamera.position.x < 5.6 &&
        fpCamera.position.z > 1.4 &&
        fpCamera.position.z < 5.8
      );
    }
    const facing = Math.abs(camera.position.x - controls.target.x) > Math.abs(camera.position.z - controls.target.z);
    return facing && (camera.right - camera.left) / camera.zoom < Math.max(4.6, 5.4 * getAspect());
  };

  /** The calendar or map is what's being looked at, so anything drawn over it should move out of the way */
  function readingWall(): boolean {
    if (!atSchedule || holdingFolder) return false;
    return povMode === 'third-person' ? canReadSchedule() : atSchedule === 'there' && watchDevice;
  }

  const goToSchedule = (part: 'calendar' | 'map', exactZ?: number) => {
    activityMode = 'window';
    targetPose = 'window';
    activePose = 'window';
    const baseStop = SCHEDULE_STOPS[part];
    const targetZ = exactZ ?? (part === 'calendar' ? SCHEDULE_WALL.calendarZ : SCHEDULE_WALL.mapZ);
    const reachStop: PoseTarget = exactZ !== undefined
      ? {
          ...baseStop,
          pos: new THREE.Vector3(SCHEDULE_WALL.x - 0.56, UPPER_Y, targetZ),
          facingY: Math.PI / 2,
        }
      : baseStop;
    if (povMode === 'third-person') {
      buildPathTo(reachStop);
      triggerCameraPreset(part);
    } else if (povMode === 'second-person') {
      buildPathTo(reachStop);
    } else {
      // Stand just far enough back in first-person so the whole board fits cleanly in view (or close when pinning)
      const desiredX = exactZ !== undefined ? SCHEDULE_WALL.x - 0.72 : 3.85;
      const spot = nav.nearest('upstairs', desiredX, targetZ);
      buildPathTo({
        ...reachStop,
        pos: new THREE.Vector3(spot.x, UPPER_Y, spot.z),
        facingY: Math.atan2(SCHEDULE_WALL.x - spot.x, targetZ - spot.z),
      });
    }
    atSchedule = 'coming';
    schedulePart = part;
    scheduleViewChanged = false;
    watchDevice = true;
    emitStateSnapshot(true);
  };

  /** The view is in the UGC studio, or looking into it from close by (with smooth hysteresis) */
  const studioInView = () => {
    if (isPerspectivePov()) return inStudio();
    const { x, y, z } = controls.target;
    if (yardInView()) return (studioVisHold = false);
    if (studioVisHold) {
      studioVisHold = x < STUDIO_EDGE_X + 0.5 && y < 2.9 && z < TALL_HALL.z1 && !(x > -3.2 && z > HALL.z0) && camera.zoom > 1.1;
    } else {
      studioVisHold = x < STUDIO_EDGE_X - 0.15 && y < 2.45 && z < TALL_HALL.z1 - 0.4 && !(x > -3.2 && z > HALL.z0) && camera.zoom > 1.35;
    }
    return studioVisHold;
  };

  /** The view is out in the backyard */
  const yardInView = () =>
    !inBlankRoom() && (isPerspectivePov() ? inYard() : controls.target.z < -5 || (inYard() && camera.position.z < controls.target.z));

  /** The same for the museum upstairs (with smooth hysteresis) */
  const museumInView = () => {
    if (isPerspectivePov()) return inMuseum();
    const { x, y } = controls.target;
    if (museumVisHold) {
      museumVisHold = x < MUSEUM_EDGE_X + 0.6 && y > 2.9 && camera.zoom > 1.1;
    } else {
      museumVisHold = x < MUSEUM_EDGE_X && y > 3.3 && camera.zoom > 1.35;
    }
    return museumVisHold;
  };

  /** Loft detailed furniture only when upstairs/in view — not at showroom boot */
  const loftInView = () => {
    if (isPerspectivePov()) return currentFloor !== 'downstairs' && !inMuseum() && !onRoof();
    const { y } = controls.target;
    return (y > 3.3 && camera.zoom > 1.1 && !museumInView()) || currentFloor !== 'downstairs';
  };

  /** Uses whatever was tapped, or anything on it. `at` is the exact point. False if it's just decoration. */
  const interactWith = (hit: THREE.Object3D, at?: THREE.Vector3): boolean => {
    let obj: THREE.Object3D | null = hit;
    let merchLabel: string | undefined;
    let merchItemId: string | undefined;
    let merchSlotIndex: number | undefined;
    while (obj && !obj.userData.villaAction) {
      merchLabel ??= obj.userData.merchLabel;
      merchItemId ??= obj.userData.merchItemId;
      if (typeof merchSlotIndex !== 'number' && typeof obj.userData.merchSlotIndex === 'number') {
        merchSlotIndex = obj.userData.merchSlotIndex;
      }
      obj = obj.parent;
    }
    if (obj?.userData.villaAction) {
      const rawAction = obj.userData.villaAction as
        | Exclude<BiggsResolvedPose, 'walk'>
        | 'vip'
        | 'lookbook'
        | 'radio'
        | 'ipod'
        | 'booking'
        | 'pc'
        | 'schedule'
        | 'page'
        | 'link'
        | 'exhibit'
        | 'jewelry'
        | 'bird'
        | 'ad'
        | 'mailbox'
        | 'bitcoin'
        | 'frontDoor'
        | 'roof'
        | 'slide'
        | 'bar'
        | 'feed'
        | 'city'
        | 'tv'
        | 'museumBench'
        | 'library'
        | 'globe'
        | 'clock'
        | 'studio'
        | 'yard'
        | 'patio'
        | 'blankRoom'
        | 'crackers';
      const label = String(obj.userData.villaLabel || 'Showroom');
      if (rawAction === 'pc') {
        openStudioPc();
        return true;
      }
      if (rawAction === 'vip') {
        goToVipLounge();
        return true;
      }
      if (rawAction === 'lookbook') {
        activityMode = 'showroom';
        targetPose = 'showroom';
        activePose = 'showroom';
        showroomFocusHoldTimer = 14;
        const lookbookStand = new THREE.Vector3(LOOKBOOK_SHELF.x + 0.7, LOWER_Y, LOOKBOOK_SHELF.z);
        const lookbookTarget = new THREE.Vector3(LOOKBOOK_SHELF.x + 0.1, 1.36, LOOKBOOK_SHELF.z);
        const faceShelfYaw = Math.atan2(lookbookTarget.x - lookbookStand.x, lookbookTarget.z - lookbookStand.z);
        buildPathTo({
          floor: 'downstairs',
          pos: lookbookStand,
          facingY: faceShelfYaw,
          clip: 'showroom',
          label: 'Flipping through WCLUB Lookbook',
        });
        pendingPickup = {
          kind: 'lookbook',
          label: 'WCLUB Lookbook',
          targetWorld: lookbookTarget,
          hands: 'right',
          faceAfterYaw: -0.82,
          reachStarted: false,
        };
        if (povMode === 'third-person') triggerCameraPreset('showroom');
        options.onToast?.('Biggs is reaching for the WCLUB Lookbook');
        options.onOpenLookbook?.();
        return true;
      }
      if (rawAction === 'radio' || rawAction === 'ipod') {
        const isUpstairsIpod = rawAction === 'ipod' && /studio/i.test(label);
        applyAudioInteraction(rawAction, isUpstairsIpod);
        options.onOpenAudioDevice?.(rawAction);
        return true;
      }
      if (rawAction === 'booking') {
        takeOutFolder();
        return true;
      }
      if (rawAction === 'schedule') {
        const part = obj.userData.villaTo as 'calendar' | 'map';
        // Too far away to read, so go over to it first
        if (!at || !canReadSchedule()) {
          goToSchedule(part);
          return true;
        }
        const tapped = villa.scheduleWall.tap(at);
        if (tapped?.kind === 'turned') options.onPageTurn?.();
        else if (tapped?.kind === 'day') options.onOpenDay?.(tapped.dateKey);
        else if (tapped) openMap(tapped.kind === 'place' ? tapped.id : null);
        return true;
      }
      if (rawAction === 'studio') {
        goToStudio(obj.userData.villaTo as StudioSet);
        return true;
      }
      if (rawAction === 'patio') {
        if (obj.userData.villaTo !== 'tv') goToStudio(obj.userData.villaTo as StudioSet);
        else {
          askToHold('remote', 40);
          options.onOpenExhibit?.({ kind: 'video', videoId: 'cable99', title: 'Riverside TV', source: 'shop-tv', inPlace: true });
        }
        return true;
      }
      if (rawAction === 'yard') {
        if (label === SQUAD_BATTLE) playSquadBattle();
        else goToYard();
        return true;
      }
      if (rawAction === 'exhibit') {
        const tapped = obj;
        const exhibit = villa.museum.exhibits.find((e) => e.object === tapped);
        villa.museum.hangPhotos();
        activityMode = 'window';
        targetPose = 'window';
        activePose = 'window';
        if (exhibit?.kind === 'video') {
          buildPathTo(MUSEUM_VIDEO_STOP);
          if (povMode === 'third-person') triggerCameraPreset('videos');
          if (options.onOpenExhibit) {
            options.onOpenExhibit({
              kind: 'video',
              videoId: exhibit.item || 'reel',
              title: exhibit.label || 'Museum Video',
              source: 'museum',
            });
          } else {
            options.onOpenPage?.('media', exhibit.item || undefined);
          }
        } else {
          const isArt = MUSEUM_PHOTOS.some((photo) => photo.crop && photo.item === exhibit?.item);
          buildPathTo(isArt ? ART_STOP : MUSEUM_STOP);
          if (povMode === 'third-person') triggerCameraPreset(isArt ? 'art' : 'photos');
          const photoId = exhibit?.item || MUSEUM_PHOTOS[0].item;
          const photoTitle = exhibit?.label || MUSEUM_PHOTOS[0].title;
          if (options.onOpenExhibit) {
            options.onOpenExhibit({
              kind: 'photo',
              itemId: photoId,
              title: photoTitle,
            });
          } else {
            options.onOpenPage?.('media', exhibit?.item || undefined);
          }
        }
        emitStateSnapshot(true);
        return true;
      }
      if (rawAction === 'ad') {
        const spaceId = obj.userData.villaTo as VillaAdSpaceId;
        if (povMode === 'third-person' && spaceId !== 'vip-phone') triggerCameraPreset(spaceId);
        options.onOpenAd?.(spaceId);
        return true;
      }
      if (rawAction === 'roof') {
        // The steps take him up, the sofa sits him down
        goToRoof(obj.userData.villaLabel === 'Roof deck' ? 'sit' : 'stand');
        return true;
      }
      if (rawAction === 'slide') {
        if (!onRoof()) startSlideRide(); // sends him up first, with a toast
        else if (Math.hypot(biggs.root.position.x - TRAP_DOOR.x, biggs.root.position.z - TRAP_DOOR.z) < 1.7) startSlideRide();
        else walkRoofTo(TRAP_DOOR.stand, 'slide');
        return true;
      }
      if (rawAction === 'bar') {
        if (atBar()) options.onOpenHouseMenu?.();
        else goToRoof('menu');
        return true;
      }
      if (rawAction === 'feed') {
        // One big tank filling inside the red line: tap either half
        // and food drops in that half; the fish swim to it across
        // the one open volume.
        // No sound. He stands facing the glass he tapped.
        const biggsTank = label === 'Biggs fish tank';
        const pillarTank = label === 'Pillar fish tank';
        prop(label)?.userData.feed?.();
        buildPathTo({
          floor: 'upstairs',
          pos: pillarTank
            ? new THREE.Vector3(1.7, UPPER_Y, 4.0)
            : biggsTank
              ? new THREE.Vector3(1.45, UPPER_Y, -1.2)
              : new THREE.Vector3(-1.45, UPPER_Y, 1.55),
          facingY: biggsTank || pillarTank ? -Math.PI / 2 : Math.PI / 2,
          clip: 'window',
          label: pillarTank ? 'Feeding the pillar fish' : biggsTank ? "Feeding Biggs's fish" : 'Feeding the museum fish',
        });
        return true;
      }
      if (rawAction === 'city') {
        options.onOpenCity?.();
        return true;
      }
      if (rawAction === 'frontDoor') {
        // Out if he's in, and back in if he's out
        if (outFront()) buildPathTo({ floor: 'downstairs', pos: new THREE.Vector3(FRONT_DOOR.x, LOWER_Y, 4.6), facingY: Math.PI, clip: 'showroom', label: 'In the entry hall' });
        else goToFrontDoor();
        if (povMode === 'third-person') triggerCameraPreset('front-door');
        emitStateSnapshot(true);
        return true;
      }
      if (rawAction === 'bitcoin') {
        if (povMode === 'third-person') triggerCameraPreset('bitcoin');
        options.onOpenBitcoin?.();
        return true;
      }
      if (rawAction === 'mailbox') {
        if (mailboxOpens !== null) return true;
        if (povMode === 'third-person') triggerCameraPreset('mailbox');
        villa.mailbox.open();
        mailboxOpens = 1.15; // once the letter is out
        return true;
      }
      if (rawAction === 'bird') {
        // Tap only: a chirp and a hop. It never makes a sound on its own.
        villa.petBird.chirp();
        options.onToast?.("Biggs's pet bird chirps hello");
        return true;
      }
      if (rawAction === 'jewelry') {
        villa.jewelry.load();
        activityMode = 'showroom';
        commandShowroomStop(JEWELRY_STOP);
        if (povMode === 'third-person') triggerCameraPreset('jewelry');
        options.onOpenExhibit?.({
          kind: 'photo',
          itemId: JEWELRY_PIECES[0].item,
          title: JEWELRY_PIECES[0].title,
          from: 'jewelry',
        });
        emitStateSnapshot(true);
        return true;
      }
      // The TVs in the other rooms: he watches from where he is
      if (rawAction === 'tv' && obj.userData.villaTo !== 'media') {
        if (obj.userData.villaTo === 'cave' && !villa.cornerTv.rooms.cave.visible) goToStudio('cave');
        else {
          askToHold('remote', 40);
          options.onOpenExhibit?.({ kind: 'video', videoId: 'cable99', title: String(obj.userData.villaLabel), source: 'shop-tv', inPlace: true });
        }
        return true;
      }
      if (rawAction === 'tv') {
        activityMode = 'showroom';
        targetPose = 'showroom';
        activePose = 'showroom';
        buildPathTo(SHOP_TV_STOP);
        askToHold('remote', 40);
        if (povMode === 'third-person') triggerCameraPreset('tv');
        if (options.onOpenExhibit) {
          options.onOpenExhibit({
            kind: 'video',
            videoId: 'cable99',
            title: 'Shop TVs',
            source: 'shop-tv',
          });
        } else {
          options.onOpenPage?.('media');
        }
        emitStateSnapshot(true);
        return true;
      }
      if (rawAction === 'library') {
        goToLibrary(typeof hit.userData.course === 'number' ? hit.userData.course : 0);
        return true;
      }
      if (rawAction === 'clock') {
        goToClock();
        return true;
      }
      if (rawAction === 'globe') {
        goToGlobe();
        return true;
      }
      if (rawAction === 'museumBench') {
        const zone = obj.userData.villaTo === 'videos' ? 'videos' : 'photos';
        villa.museum.hangPhotos();
        activityMode = 'lounge';
        targetPose = 'lounge';
        activePose = 'lounge';
        buildPathTo(MUSEUM_BENCH_STOPS[zone]);
        if (povMode === 'third-person') triggerCameraPreset(zone);
        options.onToast?.(
          zone === 'videos'
            ? 'Biggs is sitting to watch the Video Wall'
            : 'Biggs is sitting to view the Photo Gallery'
        );
        emitStateSnapshot(true);
        return true;
      }
      if (rawAction === 'page') {
        const tapped = obj;
        const exhibit = villa.museum.exhibits.find((e) => e.object === tapped);
        options.onOpenPage?.(obj.userData.villaTo as VillaPage, exhibit?.item || undefined);
        return true;
      }
      if (rawAction === 'link') {
        // Never straight out of the house: the sheet inside names the
        // destination and leaving takes its own explicit tap
        options.onOpenLink?.(String(obj.userData.villaTo), label);
        return true;
      }
      const action = rawAction;
      const lockerBayIndex =
        typeof obj.userData.lockerBayIndex === 'number'
          ? (obj.userData.lockerBayIndex as number)
          : undefined;
      if (action === 'showroom') {
        activityMode = 'showroom';
        if (typeof lockerBayIndex === 'number') {
          highlightedLockerBayIndex = lockerBayIndex;
          lastTappedMerchSource = { kind: 'locker', bayIdx: lockerBayIndex, at: performance.now() };
          const bayMerchId =
            typeof obj.userData.merchItemId === 'string'
              ? (obj.userData.merchItemId as string)
              : undefined;
          options.onToast?.(`Reaching for ${label}`);
          options.onOpenShowroomShop?.(label, lockerBayIndex, bayMerchId);
          return true;
        }
        if (/mirror|closet/i.test(label)) {
          walkToMirror(merchItemId ?? null);
          return true;
        }
        const isChair = /chair/i.test(label);
        const spotIdx = /table|mannequin/i.test(label)
          ? 1
          : 0;
        if (isChair) {
          const armchair = seats.find((spot) => spot.label === 'Sit in the armchair');
          if (armchair) goToSeat(armchair);
          else commandShowroomStop(spotIdx);
          if (povMode === 'third-person') triggerCameraPreset('showroom');
          return true;
        }
        lastTappedMerchSource = { kind: 'rack', at: performance.now() };
        options.onToast?.(merchLabel ? `Reaching for ${merchLabel}` : `Reaching for piece on ${label}`);
        options.onOpenShowroomShop?.(label, merchSlotIndex ?? spotIdx, merchItemId);
        return true;
      }
      if (action === 'crackers') {
        activityMode = 'showroom';
        buildPathTo({ floor: 'downstairs', pos: new THREE.Vector3(4.65, LOWER_Y, -1.7), facingY: 0.68, clip: 'showroom', label: 'Checking the cheese crackers' });
        options.onToast?.('THE W CLUB BIGGS Cheese Crackers — Nashville, TN');
        return true;
      }
      if (action === 'blankRoom') {
        goToBlankRoom();
        return true;
      }
      applyActivityMode(action);
      options.onToast?.(`Guiding Biggs to ${label}`);
      return true;
    }
    return false;
  };

  /** The seat under the pointer, on the floor he's on or one that's in view */
  const seatTapped = (): Seat | null => {
    const { ray } = raycaster;
    let found: Seat | null = null;
    let nearest = Infinity;
    seats.forEach((spot) => {
      if (spot.act || (spot.floor === 'roof') !== onRoof() || (isPerspectivePov() && spot.floor !== floorUnder())) return;
      seatAt.set(spot.x, spot.top + 0.06, spot.z);
      const reach = spot.clip === 'recline' ? 0.42 : 0.3;
      if (ray.distanceSqToPoint(seatAt) > reach * reach) return;
      const away = seatAt.distanceTo(ray.origin);
      if (away >= nearest) return;
      // Seen from outside, the loft's floor is in front of the shop
      if (!isPerspectivePov() && spot.floor === 'downstairs' && ray.direction.y < 0) {
        const t = (UPPER_Y - ray.origin.y) / ray.direction.y;
        if (t > 0 && t < away && nav.contains('upstairs', ray.origin.x + ray.direction.x * t, ray.origin.z + ray.direction.z * t)) return;
      }
      nearest = away;
      found = spot;
    });
    return found;
  };

  /** Sends him to the spot on the floor under the pointer. */
  const walkToTap = (): boolean => {
    // Mid choose-a-car trip: taps don't walk him off the route to his car
    if (pickupTrip && (pickupTrip.phase === 'toCar' || pickupTrip.phase === 'toCityCar' || pickupTrip.phase === 'ready')) return false;
    const { origin, direction } = raycaster.ray;
    if (direction.y >= -0.02 || (currentFloor === 'stairs' && !onSteps)) return false;
    if (onRoof()) {
      const t = (ROOF.y - origin.y) / direction.y;
      const x = origin.x + direction.x * t;
      const z = origin.z + direction.z * t;
      if (act?.set !== 'roof' || t <= 0 || !nav.contains('roof', x, z)) return false;
      const spot = nav.nearest('roof', x, z);
      walkRoofTo(spot);
      tapRing.position.set(spot.x, groundAt('roof', spot.x, spot.z) + 0.035, spot.z);
      tapRingAge = 0;
      followWalk = true;
      return true;
    }
    // Seen from outside, the loft floor is in front of the shop floor
    const floors: ('upstairs' | 'downstairs')[] = isPerspectivePov() && currentFloor !== 'stairs' ? [currentFloor] : ['upstairs', 'downstairs'];
    for (const floor of floors) {
      const y = floor === 'upstairs' ? UPPER_Y : LOWER_Y;
      const t = (y - origin.y) / direction.y;
      const x = origin.x + direction.x * t;
      const z = origin.z + direction.z * t;
      if (t <= 0 || !nav.contains(floor, x, z)) continue;
      const spot = nav.nearest(floor, x, z);
      activityMode = floor === 'downstairs' ? 'showroom' : 'window';
      targetPose = activityMode;
      activePose = activityMode;
      showroomFocusHoldTimer = 30;
      buildPathTo({
        floor,
        pos: new THREE.Vector3(spot.x, y, spot.z),
        facingY: 0,
        clip: holdingItemSpec ? 'holdUp' : 'showroom',
        label: 'Walking over',
      });
      // Ends up facing the way he walked
      const before = waypoints[waypoints.length - 2] ?? biggs.root.position;
      arrivalFacingY = Math.atan2(spot.x - before.x, spot.z - before.z);
      tapRing.position.set(spot.x, y + 0.035, spot.z);
      tapRingAge = 0;
      followWalk = true;
      return true;
    }
    return false;
  };

  /** He stops what he's doing and his choices open around him. */
  const tapBiggs = () => {
    if (
      currentFloor !== 'stairs' &&
      waypoints.length > 0 &&
      !actComing &&
      !fetchingFolder &&
      libraryVisit !== 'now' &&
      !pendingPickup &&
      !biggs.isReaching() &&
      phoneWait === null &&
      pcWait === null &&
      mirrorWait === null
    ) {
      waypoints = [];
      arrivalClip = holdingItemSpec ? 'holdUp' : 'showroom';
      arrivalFacingY = biggs.root.rotation.y;
      activityMode = currentFloor === 'downstairs' ? 'showroom' : 'window';
      targetPose = activityMode;
      activePose = activityMode;
      biggs.playClip(arrivalClip, 0.25);
    }
    showroomFocusHoldTimer = 20;
    const w = viewW;
    const h = viewH;
    if (povMode === 'first-person') {
      options.onBiggsTapped?.({ x: w / 2, y: h / 2 });
      return;
    }
    if (povMode === 'third-person') {
      // Glide in so he stands in the middle of his choices
      if (inStudio()) focusOnHeld(getAspect() < 0.8 ? 2.9 : 5.2, 0.4);
      else focusOnHands(getAspect() < 0.8 ? 2.9 : 7.2, 0.4);
      options.onBiggsTapped?.({ x: w / 2, y: h * 0.42 });
      return;
    }
    promptVec.set(biggs.root.position.x, biggs.root.position.y + 1.05, biggs.root.position.z);
    promptVec.project(isPerspectivePov() ? fpCamera : camera);
    options.onBiggsTapped?.({ x: (promptVec.x * 0.5 + 0.5) * w, y: (-promptVec.y * 0.5 + 0.5) * h });
  };

  const onPointerUp = (ev: PointerEvent) => {
    activePointers.delete(ev.pointerId);
    if (activePointers.size < 2) pinchPrevDist = 0;
    const wasMultiTouch = pinchMoved || multiTouchUsed;
    const wasControlsMove = controlsMovedDuringPress;
    const maxTravel = pointerMaxTravel;
    if (activePointers.size === 0) {
      fpDragActive = false;
      fpPanDragActive = false;
      streetOrbit.dragging = false;
      pinchMoved = false;
      multiTouchUsed = false;
      controlsMovedDuringPress = false;
      pointerMaxTravel = 0;
    }
    if (
      wasMultiTouch ||
      wasControlsMove ||
      ev.button === 2 ||
      maxTravel > 8 ||
      performance.now() - lastWheelAt < 250
    ) {
      return;
    }
    const dist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
    if (dist > 7) return;
    if (driving) {
      if (driverPov && driving.interior?.radioScreen) {
        const rect = renderer.domElement.getBoundingClientRect();
        ndc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        ndc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(ndc, fpCamera);
        if (raycaster.intersectObject(driving.interior.radioScreen, false).length > 0) {
          options.onCarRadioTap?.();
        }
      }
      return; // taps don't reach the house from behind the wheel
    }

    const rect = renderer.domElement.getBoundingClientRect();
    ndc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, isPerspectivePov() ? fpCamera : camera);

    const markerHit = raycaster.intersectObjects(
      markers.filter((m) => m.sprite.visible).map((m) => m.sprite)
    )[0];
    if (markerHit) {
      const marker = markers.find((m) => m.sprite === markerHit.object);
      if (marker && interactWith(marker.target)) return;
    }

    // Whichever is in front: Biggs, or something he can use
    // There's a wall between the shop and the studio, so a tap in one can't reach the other
    const inRoom = studioInView();
    const shopSide = isPerspectivePov() || controls.target.x > 0;
    const outBack = yardInView();
    const furnHit = raycaster
      .intersectObjects(inReach(), true)
      .find(({ point }: { point: THREE.Vector3 }) =>
        outBack || point.y > 3.3 || (point.x < STUDIO_EDGE_X ? inRoom || !shopSide : !inRoom)
      );
    const biggsHit = povMode === 'first-person' ? undefined : raycaster.intersectObject(biggs.root, true)[0];
    if (biggsHit && (!furnHit || biggsHit.distance < furnHit.distance + 0.6)) {
      tapBiggs();
      return;
    }
    if (furnHit && interactWith(furnHit.object, furnHit.point)) return;

    const carHits = raycaster.intersectObjects(cars.carClickTargets, true);
    if (carHits.length > 0) {
      let obj: THREE.Object3D | null = carHits[0].object;
      while (obj && !obj.userData.carName) {
        obj = obj.parent;
      }
      carFlashTimer = 1.2;
      const tappedCar = driveVehicles.find((car) => car.group === obj);
      // A wall/furniture in front of the car means the tap never reached it
      const occluded = !!furnHit && furnHit.distance < carHits[0].distance - 0.3;
      const handsFree =
        !driving &&
        !elevatorBusy(elevator.phase) &&
        !holdingFolder &&
        !holdingItemSpec &&
        !usingPhone &&
        !act &&
        !seat &&
        !satDown;
      const sameLevel =
        !!tappedCar &&
        (cityWalk ? tappedCar.state.y < -10 : currentFloor === 'downstairs' && tappedCar.state.y > -10);
      // Boarding needs Biggs beside the car (footprint edge, not centre)
      const edgeGap = tappedCar
        ? Math.hypot(tappedCar.state.x - biggs.root.position.x, tappedCar.state.z - biggs.root.position.z) -
          footprintOf(tappedCar.name, tappedCar.state).halfLength
        : Infinity;
      const inReach = edgeGap < 1.6;
      if (tappedCar && !occluded && handsFree && sameLevel && autoMove?.vehicle !== tappedCar) {
        if (pickupTrip?.phase === 'ready' && pickupTrip.vehicle === tappedCar && inReach) {
          hopIn();
          return;
        }
        if (!pickupTrip && inReach) {
          enterVehicle(tappedCar);
          return;
        }
        if (!pickupTrip && tappedCar.state.y > -10 && canChooseCar()) {
          // Too far to board: choosing it sends Biggs walking to it himself
          chooseCar(tappedCar);
          return;
        }
      }
      options.onToast?.(
        occluded
          ? `${obj?.userData.carName || 'Whip'} · Headlights flashed`
          : tappedCar && !inReach && !pickupTrip
            ? `${tappedCar.name} · Walk closer to hop in`
            : `${obj?.userData.carName || 'Whip'} · Headlights flashed`
      );
      return;
    }

    const tappedSeat = seatTapped();
    if (tappedSeat) {
      goToSeat(tappedSeat);
      followWalk = true;
      return;
    }
    if (walkToTap()) return;
    // In first person there's no Biggs to tap, so an empty spot brings up his choices
    if (povMode === 'first-person') tapBiggs();
  };

  const onPointerCancel = (ev: PointerEvent) => {
    activePointers.delete(ev.pointerId);
    if (activePointers.size < 2) pinchPrevDist = 0;
    if (activePointers.size === 0) {
      fpDragActive = false;
      fpPanDragActive = false;
      streetOrbit.dragging = false;
      pinchMoved = false;
      multiTouchUsed = false;
      controlsMovedDuringPress = false;
      pointerMaxTravel = 0;
    }
  };

  const resetPointerState = () => {
    activePointers.clear();
    pinchPrevDist = 0;
    fpDragActive = false;
    fpPanDragActive = false;
    orbitDragging = false;
    pinchMoved = false;
    multiTouchUsed = false;
    controlsMovedDuringPress = false;
    pointerMaxTravel = 0;
  };
  const onWindowPointerEnd = (ev: PointerEvent) => {
    if (ev.target === renderer.domElement) return;
    if (!activePointers.has(ev.pointerId) && !fpDragActive && !orbitDragging) return;
    onPointerCancel(ev);
    if (activePointers.size === 0) orbitDragging = false;
  };

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('pointercancel', onPointerCancel);
  window.addEventListener('pointerup', onWindowPointerEnd);
  window.addEventListener('pointercancel', onWindowPointerEnd);
  renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
  renderer.domElement.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  let contextLostTimer = 0;
  const onContextLost = (ev: Event) => {
    ev.preventDefault();
    contextLost = true;
    // Phones often restore the context within a second; only surface the
    // fallback card if it is still gone after a short grace period.
    window.clearTimeout(contextLostTimer);
    contextLostTimer = window.setTimeout(() => {
      if (contextLost && !disposed) options.onContextLostChange?.(true);
    }, 1500);
    resetPointerState();
    letGoOfJoystick();
    stopLoop();
    villa.cornerTv.setPaused(true);
  };
  const onContextRestored = () => {
    if (disposed) return;
    contextLost = false;
    window.clearTimeout(contextLostTimer);
    options.onContextLostChange?.(false);
    try {
      reflections?.dispose();
      reflections = isWeakGpu ? null : buildReflections();
      const envTex = reflections?.texture ?? null;
      scene.environment = envTex;
      for (const mat of shinyMaterials) mat.envMap = envTex;
      for (const mat of glossMaterials) mat.envMap = envTex;
      villa.cobblestoneMat.envMap = envTex;
      renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
      if (!isSoftwareGpu) renderer.shadowMap.needsUpdate = true;
    } catch {
      // Renderer will retry on next frame if still recovering
    }
    if (!isLoopHalted()) {
      villa.cornerTv.setPaused(false);
      clock.getDelta();
      animate();
    }
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);

  const onVisibilityChange = () => {
    if (disposed || !sceneBuildReady) { docHidden = document.hidden; return; }
    docHidden = document.hidden;
    if (docHidden) {
      resetPointerState();
      pressedKeys.clear();
      letGoOfJoystick();
      villa.videoReel.setPlaying(false);
      villa.cornerTv.setPaused(true);
      reelCheck = 0;
      stopLoop();
      mirrors.release();
    } else if (!isLoopHalted()) {
      villa.cornerTv.setPaused(false);
      reelCheck = 0;
      clock.getDelta();
      animate();
    }
  };
  const onPageHide = () => {
    if (disposed || !sceneBuildReady) { docHidden = true; return; }
    docHidden = true;
    villa.videoReel.setPlaying(false);
    villa.cornerTv.setPaused(true);
    stopLoop();
    mirrors.release();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('pagehide', onPageHide);

  // =========================================================
  // RESPONSIVE RESIZE OBSERVER
  // =========================================================
  const handleResize = () => {
    if (isGlLost()) return;
    viewW = container.clientWidth || window.innerWidth;
    viewH = Math.max(1, container.clientHeight || window.innerHeight);
    const w = viewW;
    const h = viewH;
    const aspect = Math.max(0.35, w / h);
    const frustum = getFrustumForAspect(aspect);
    camera.left = (-frustum * aspect) / 2;
    camera.right = (frustum * aspect) / 2;
    camera.top = frustum / 2;
    camera.bottom = -frustum / 2;
    camera.updateProjectionMatrix();
    fpCamera.aspect = aspect;
    fpCamera.updateProjectionMatrix();
    renderer.setSize(w, h);
    // Resizing blanks the picture, and nothing redraws it while paused
    if (paused && !docHidden && !renderer.getContext().isContextLost()) {
      renderer.render(scene, isPerspectivePov() ? fpCamera : camera);
    }
  };
  const resizeObserver = new ResizeObserver(handleResize);
  resizeObserver.observe(container);
  window.addEventListener('resize', handleResize, { passive: true });

  // =========================================================
  // ENVIRONMENT & CUTAWAY STATE APPLICATION
  // =========================================================
  const targetBgTopColor = new THREE.Color(0xa9c9eb);
  const targetBgHorizonColor = new THREE.Color(0xe6eff8);
  const weatherTintColor = new THREE.Color();
  const weatherHorizonTint = new THREE.Color();
  const targetHemiSky = new THREE.Color(0xeef5ff);
  const targetHemiGround = new THREE.Color(0x8f887d);
  const targetSunColor = new THREE.Color(0xfff8ec);
  const targetRimColor = new THREE.Color(0xdbeaff);
  const targetSunPos = new THREE.Vector3(-9, 19, 14);
  const citySunDir = new THREE.Vector3(-0.5, 0.62, 0.6);

  // Blend the four palettes by where the real sun is, so dawn and dusk
  // roll through smoothly instead of snapping between slots.
  const mixHex = (a: number, b: number, t: number, out: THREE.Color) =>
    out.setHex(a).lerp(weatherTintColor.setHex(b), t);
  const palScratch = {
    bgTop: new THREE.Color(), bgHorizon: new THREE.Color(),
    hemiSky: new THREE.Color(), hemiGround: new THREE.Color(),
    sunColor: new THREE.Color(), rimColor: new THREE.Color(),
  };
  function blendedPalette(
    sun: ReturnType<typeof nashvilleSun>,
    moon: ReturnType<typeof nashvilleMoon>,
  ) {
    const dayPal = sun.nashvilleHour < 12.5 ? TIME_PALETTES.morning : TIME_PALETTES.afternoon;
    const toGolden = THREE.MathUtils.smoothstep(sun.elevationDeg, -9, 0.5);
    const toDay = THREE.MathUtils.smoothstep(sun.elevationDeg, 2, 20);
    const pick = (key: 'bgTop' | 'bgHorizon' | 'hemiSky' | 'hemiGround' | 'sunColor' | 'rimColor', out: THREE.Color) => {
      mixHex(TIME_PALETTES.night[key], TIME_PALETTES.sunset[key], toGolden, out);
      return out.lerp(weatherTintColor.setHex(dayPal[key]), toDay);
    };
    const num = (key: 'hemiIntensity' | 'sunIntensity' | 'rimIntensity' | 'interiorBoost' | 'exteriorBoost' | 'exposure') =>
      THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(TIME_PALETTES.night[key], TIME_PALETTES.sunset[key], toGolden),
        dayPal[key],
        toDay,
      );
    // Sun by day, the real moon by night (opposite the sun only when the
    // moon is down), so night shadows fall from the disc you can see
    const moonUp = moon.elevationDeg > -2;
    const az =
      ((sun.elevationDeg >= -2
        ? sun.azimuthDeg
        : moonUp
          ? moon.azimuthDeg
          : sun.azimuthDeg + 180) *
        Math.PI) /
      180;
    const el =
      (Math.max(
        sun.elevationDeg >= -2
          ? Math.abs(sun.elevationDeg)
          : moonUp
            ? moon.elevationDeg
            : Math.abs(sun.elevationDeg),
        9,
      ) *
        Math.PI) /
      180;
    return {
      bgTop: pick('bgTop', palScratch.bgTop),
      bgHorizon: pick('bgHorizon', palScratch.bgHorizon),
      hemiSky: pick('hemiSky', palScratch.hemiSky),
      hemiGround: pick('hemiGround', palScratch.hemiGround),
      sunColor: pick('sunColor', palScratch.sunColor),
      rimColor: pick('rimColor', palScratch.rimColor),
      hemiIntensity: num('hemiIntensity'),
      sunIntensity: num('sunIntensity'),
      rimIntensity: num('rimIntensity'),
      interiorBoost: num('interiorBoost'),
      exteriorBoost: num('exteriorBoost'),
      exposure: num('exposure'),
      carLightsOn: sun.daylight < 0.45,
      starsOpacity: (1 - sun.daylight) * 0.96,
      // Same bearing as the sun/moon discs (buildSunMoon): east is -x,
      // north is +z in city axes, so shadows fall away from the disc
      sunPos: [-Math.sin(az) * Math.cos(el) * 24, Math.sin(el) * 24, Math.cos(az) * Math.cos(el) * 24] as [number, number, number],
    };
  }

  function updateEnvironment(dt: number, elapsed: number) {
    const nowMs = Date.now();
    if (!cachedSun || !cachedMoon || !cachedPal || nowMs - cachedSunAt > 20_000) {
      cachedSun = nashvilleSun(new Date(nowMs));
      cachedMoon = nashvilleMoon(new Date(nowMs));
      cachedPal = blendedPalette(cachedSun, cachedMoon);
      cachedSunAt = nowMs;
    }
    // Room levels ease toward on/off — smooth fades, no hard cuts.
    for (const { id } of LIGHTING_ZONES) {
      lightingLevel[id] = THREE.MathUtils.lerp(
        lightingLevel[id],
        lightingRemote[id] ? 1 : 0,
        Math.min(1, dt * 3.5),
      );
    }
    const sun = cachedSun;
    const slot = sun.slot;
    const pal = cachedPal;
    pal.carLightsOn = sun.daylight < 0.45; // reset before weather ORs into it below

    // Ease the weather in/out so a new reading never snaps the sky
    wTarget.cloud = skyWeather.cloudCover;
    wTarget.precip = skyWeather.precip;
    wTarget.fog = skyWeather.fog;
    wTarget.snow = skyWeather.condition === 'snow' ? skyWeather.precip : 0;
    wTarget.storm = skyWeather.condition === 'storm' ? 1 : 0;
    if (!skySnapped) Object.assign(skyBlend, wTarget);
    const wRate = Math.min(1, dt * 0.45);
    skyBlend.cloud = THREE.MathUtils.lerp(skyBlend.cloud, wTarget.cloud, wRate);
    skyBlend.precip = THREE.MathUtils.lerp(skyBlend.precip, wTarget.precip, wRate);
    skyBlend.fog = THREE.MathUtils.lerp(skyBlend.fog, wTarget.fog, wRate);
    skyBlend.snow = THREE.MathUtils.lerp(skyBlend.snow, wTarget.snow, wRate);
    skyBlend.storm = THREE.MathUtils.lerp(skyBlend.storm, wTarget.storm, wRate);
    const isRain = skyBlend.precip > 0.04 && skyBlend.snow < skyBlend.precip * 0.6;
    const weatherDim = Math.max(0.3, 1 - skyBlend.cloud * 0.42 - skyBlend.precip * 0.22 - skyBlend.fog * 0.18);
    pal.carLightsOn = pal.carLightsOn || skyBlend.fog > 0.45 || skyBlend.storm > 0.4;

    // Occasional silent lightning in a real thunderstorm
    if (skyBlend.storm > 0.5) {
      lightningTimer -= dt;
      if (lightningTimer <= 0) {
        lightningFlash = 1;
        lightningTimer = 3 + Math.random() * 9;
      }
    }
    lightningFlash = Math.max(0, lightningFlash - dt * 5);

    targetBgTopColor.copy(pal.bgTop);
    targetBgHorizonColor.copy(pal.bgHorizon);
    const greyAmt = Math.min(0.72, skyBlend.cloud * 0.55 + skyBlend.fog * 0.35 + skyBlend.precip * 0.18);
    if (greyAmt > 0.01) {
      weatherTintColor.setHex(slot === 'night' ? 0x0a1220 : 0x72869c);
      weatherHorizonTint.setHex(slot === 'night' ? 0x14213a : 0xa7b6c4);
      targetBgTopColor.lerp(weatherTintColor, greyAmt);
      targetBgHorizonColor.lerp(weatherHorizonTint, greyAmt * 0.9);
    }
    if (lightningFlash > 0) {
      targetBgTopColor.lerp(weatherTintColor.setHex(0xcdd9ff), lightningFlash * 0.35);
      targetBgHorizonColor.lerp(weatherTintColor.setHex(0xe8eeff), lightningFlash * 0.3);
    }

    const lerpRate = skySnapped ? Math.min(1, dt * 3.5) : 1;
    skySnapped = true;
    // How much night fill Biggs gets: ramps in through sunset, full at
    // night, back out at sunrise — and only while the room/area he's in
    // has its lights on in the lighting remote (off stays dark). On the
    // roof the deck/VIP/bar toggles all count as "rooftop lights on".
    const nightAmt = THREE.MathUtils.clamp((0.62 - sun.daylight) / 0.62, 0, 1);
    const biggsZone = zoneOf(
      biggs.root.position.x,
      biggs.root.position.y + 0.4,
      biggs.root.position.z,
    );
    const zoneLightsOn = onRoof()
      ? Math.max(lightingLevel.rooftop, lightingLevel[biggsZone])
      : lightingLevel[biggsZone];
    const nightFill = nightAmt * zoneLightsOn;
    // Crisp reflections for chrome, gold, car paint, glass, and polished stone while walls keep architectural contrast
    const reflect = 0.14 + sun.daylight * 0.2;
    const prevEnvIntensity = scene.environmentIntensity;
    scene.environmentIntensity = THREE.MathUtils.lerp(prevEnvIntensity, reflect, lerpRate);
    if (Math.abs(scene.environmentIntensity - prevEnvIntensity) > 0.0005) {
      for (const mat of shinyMaterials) mat.envMapIntensity = scene.environmentIntensity * 3.4;
      for (const mat of glossMaterials) mat.envMapIntensity = scene.environmentIntensity * 2.4;
    }
    currentBgTop.lerp(targetBgTopColor, lerpRate);
    currentBgHorizon.lerp(targetBgHorizonColor, lerpRate);
    paintSkyBackdrop(currentBgTop, currentBgHorizon);
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.copy(currentBgHorizon);
      const inCity = driving !== null || cityWalk || cityVisit !== null || elevator.y < -1;
      const clearFar = inCity ? 1500 : 320;
      const murkFar = inCity ? 190 : 52;
      const murk = Math.min(1, skyBlend.fog + skyBlend.precip * 0.35 + skyBlend.cloud * 0.12);
      scene.fog.far = THREE.MathUtils.lerp(scene.fog.far, THREE.MathUtils.lerp(clearFar, murkFar, murk), lerpRate);
      scene.fog.near = scene.fog.far * 0.22;
    }
    // Whole Nashville is drawn frustumCulled=false, so don't pay for it from
    // enclosed rooms (man cave/studio, closet) where none of it can be seen —
    // that background draw was heating/crashing phones. It returns the moment
    // he's anywhere with a view out, driving, walking the city, or blending.
    const enclosedPov = isPerspectivePov() && (inStudio() || inCloset() || inBlankRoom()) && !onRoof();
    const needSkyline =
      (isPerspectivePov() && !enclosedPov) || driving !== null || cityWalk || elevator.phase !== 'idle' || elevator.y < -1 || camBlend !== null;
    if (needSkyline) {
      const s = ensureSkyline();
      if (s) {
        s.group.visible = true;
        // Traffic brakes for Biggs's car in the city
        const player =
          driving && driving.state.y < -10
            ? {
                x: driving.state.x,
                y: driving.state.y - CITY_STREET_Y,
                z: driving.state.z - DEEPER,
                vx: Math.sin(driving.state.yaw) * driving.state.speed,
                vz: Math.cos(driving.state.yaw) * driving.state.speed,
              }
            : null;
        // Traffic only inside a radius around Biggs (or the telescope landmark):
        // outside it cars pool instead of drawing/simulating across the city.
        const trafficFocus = cityVisit
          ? { x: -cityVisit.place.to[0], z: cityVisit.place.to[2], radius: isMobile ? 700 : 1000 }
          : {
              x: (driving ? driving.state.x : biggs.root.position.x),
              z: (driving ? driving.state.z : biggs.root.position.z) - DEEPER,
              radius: driving
                ? isMobile ? 650 : 950
                : cityWalk
                  ? isMobile ? 520 : 750
                  : isMobile ? 850 : 1250,
            };
        citySunDir.set(pal.sunPos[0], pal.sunPos[1], pal.sunPos[2]);
        s.setSky(currentBgTop, currentBgHorizon, player, trafficFocus, citySunDir);
      }
    } else if (skyline) {
      skyline.group.visible = false;
    }

    targetHemiSky.copy(pal.hemiSky);
    targetHemiGround.copy(pal.hemiGround);
    hemiLight.color.lerp(targetHemiSky, lerpRate);
    hemiLight.groundColor.lerp(targetHemiGround, lerpRate);
    // Ambient lift after dark while his room's lights are on, so walls
    // and Biggs both read instead of falling to black around the lamps.
    hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, pal.hemiIntensity * 0.76 * (1 - skyBlend.cloud * 0.18) + lightningFlash * 0.9 + nightFill * 0.24, lerpRate);

    targetSunColor.copy(pal.sunColor);
    sunLight.color.lerp(targetSunColor, lerpRate);
    sunLight.intensity = THREE.MathUtils.lerp(sunLight.intensity, pal.sunIntensity * weatherDim + lightningFlash * 1.6, lerpRate);
    const over = !yardInView() ? DEEPER / 2 : onField() ? -10.5 - PATIO : -8.2;
    if (over !== sunOver) {
      sunLight.position.z += over - sunOver;
      sunLight.target.position.z = sunOver = over;
      if (!isSoftwareGpu) renderer.shadowMap.needsUpdate = true;
    }
    targetSunPos.set(...pal.sunPos);
    targetSunPos.z += sunOver;
    sunLight.position.lerp(targetSunPos, lerpRate);

    targetRimColor.copy(pal.rimColor);
    // After dark the rim becomes a warm camera-side fill aimed at Biggs:
    // whichever way the camera looks at him, his front is lit — no more
    // silhouette against the night sky or a dark room. By day (or with
    // the room's lights off) it eases back to the palette rim.
    targetRimColor.lerp(warmFillColor, nightFill * 0.75);
    rimLight.color.lerp(targetRimColor, lerpRate);
    rimLight.intensity = THREE.MathUtils.lerp(
      rimLight.intensity,
      pal.rimIntensity * (1 - skyBlend.cloud * 0.3) + nightFill * 0.6,
      lerpRate,
    );
    const activeCam = isPerspectivePov() ? fpCamera : camera;
    nightCamDir.set(
      activeCam.position.x - biggs.root.position.x,
      0,
      activeCam.position.z - biggs.root.position.z,
    );
    if (nightCamDir.lengthSq() < 0.01) nightCamDir.set(0, 0, 1);
    nightCamDir.normalize();
    rimDesiredPos
      .set(14, 10, -12)
      .lerp(
        nightLightPos
          .copy(biggs.root.position)
          .addScaledVector(nightCamDir, 13)
          .add(rimDesiredTarget.set(0, 8.5, 0)),
        nightFill,
      );
    rimLight.position.lerp(rimDesiredPos, Math.min(1, dt * 4));
    rimDesiredTarget.set(0, 0, 0).lerp(biggs.root.position, nightFill);
    rimLight.target.position.lerp(rimDesiredTarget, Math.min(1, dt * 4));

    // Small exposure lift in his lit zone after dark (strongest on the
    // rooftop, where there's no ceiling bounce at all).
    renderer.toneMappingExposure = THREE.MathUtils.lerp(
      renderer.toneMappingExposure,
      pal.exposure + nightFill * (onRoof() ? 0.15 : 0.09),
      lerpRate,
    );

    const sleepingDim = activePose === 'sleep' && waypoints.length === 0 ? 0.42 : 1.0;
    const interiorBase = [5.5, 2.8, 6.2, 3.6];
    const interiorZone: LightingZone[] = ['biggs', 'biggs', 'showroom', 'showroom'];
    villa.interiorLights.forEach((l, i) => {
      const targetI = (interiorBase[i] ?? 3.6) * pal.interiorBoost * lightingLevel[interiorZone[i] ?? 'showroom'] * (i === 0 ? sleepingDim : 1);
      l.intensity = THREE.MathUtils.lerp(l.intensity, targetI, lerpRate);
    });
    const extBase = [2.6, 2.2];
    villa.exteriorLights.forEach((l, i) => {
      l.intensity = THREE.MathUtils.lerp(l.intensity, (extBase[i] ?? 2.2) * pal.exteriorBoost * lightingLevel.outside, lerpRate);
    });
    villa.emissiveWarmMaterials.forEach((m) => {
      m.emissiveIntensity = THREE.MathUtils.lerp(m.emissiveIntensity, 1.1 + pal.interiorBoost * 0.7, lerpRate);
    });

    // Tank lamps follow the Tank room toggle, stronger after dark so
    // sunset/sunrise vision stays clear. No new lights — phone-light.
    const tankBoost = lightingLevel.tank * (0.85 + (1 - sun.daylight) * 0.65);
    houseGlowBase.forEach((base, l) => {
      l.intensity = THREE.MathUtils.lerp(l.intensity, base * tankBoost, lerpRate);
    });
    // Per-room glow materials + fixture strips fade with their room;
    // fixtures read stronger at sunset/sunrise/night than at noon.
    const fixtureBoost = 0.45 + (1 - sun.daylight) * 1.15;
    // Deck/VIP/bar glow and fixtures burn stronger after dark so the
    // rooftop reads as lit (not just Biggs), other rooms a gentler lift.
    const roofZone = (z: LightingZone) => z === 'rooftop' || z === 'vip' || z === 'kitchenBar';
    for (const g of zoneGlow) {
      g.mat.emissiveIntensity =
        g.base *
        lightingLevel[g.zone] *
        (0.7 + pal.interiorBoost * 0.3) *
        (1 + nightAmt * (roofZone(g.zone) ? 0.9 : 0.35));
    }
    for (const f of zoneFixtures) {
      f.mat.emissiveIntensity =
        1.6 * fixtureBoost * lightingLevel[f.zone] * (1 + nightAmt * (roofZone(f.zone) ? 0.85 : 0.25));
    }

    const monitorPulse =
      runtimeSync.isPlayingMusic || activePose === 'work'
        ? 0.85 + Math.sin(elapsed * 5.2) * 0.2
        : 0.45;
    villa.monitorMat.emissiveIntensity = monitorPulse;

    const flashPulse = carFlashTimer > 0 ? (Math.sin(carFlashTimer * 22) > 0 ? 3.5 : 0.4) : 0;
    if (carFlashTimer > 0) carFlashTimer = Math.max(0, carFlashTimer - dt);
    const carHeadTarget = pal.carLightsOn ? 2.2 : 0.35;
    cars.headlightMaterials.forEach((m) => {
      m.emissiveIntensity = Math.max(carHeadTarget, flashPulse);
    });
    cars.taillightMaterials.forEach((m) => {
      m.emissiveIntensity = pal.carLightsOn ? 1.8 : 0.3;
    });
    cars.headlightSpots.forEach((sp) => {
      sp.intensity = pal.carLightsOn || flashPulse > 1 ? 3.6 : 0;
    });
    // Beam lights at intensity 0 still cost every pixel, so they only exist
    // while lit (after dark, fog, or a headlight flash) — all three toggle
    // together, so the light count changes once, not per car. Same picture:
    // off was intensity 0. On phones the outdoor lamps already did this.
    // In Nashville the whole house is out of every lamp's reach (street level
    // is ~62m down, the longest reach is 11.5m), so the six house lamps, the
    // two outdoor ones and the parked cars' beams switch off together and the
    // city is lit by the sun, the sky and the driven car's own beam alone:
    // (Tank spill consolidated to 3 lights; house night is ~13 point lights a pixel, 1 down in the city.)
    // The count only changes on the trip down or back up, and three.js keeps
    // both shader variants, so it compiles once each way, not per frame.
    const awayFromHouse = cityWalk || cityVisit !== null || (driving !== null && driving.state.y < -10);
    houseCoreLights.forEach((l) => (l.visible = !awayFromHouse));
    villa.exteriorLights.forEach(
      (l) => (l.visible = !awayFromHouse && (!isMobile || pal.carLightsOn))
    );
    cars.headlightSpots.forEach((l) => {
      const driven = driving !== null && l.parent?.userData.carName === driving.name;
      l.visible = (pal.carLightsOn || flashPulse > 1) && (!awayFromHouse || driven);
    });

    // Warm key light hovering camera-side above Biggs after dark, while
    // his room's lights are on: strongest on the rooftop (open sky, no
    // bounce — he was a silhouette up there), gentler indoors/outside,
    // dimmed while he sleeps, gone by day, with the room off, or down in
    // Nashville. One capped light, eased in/out — no hard cuts.
    const nightKeyTarget = awayFromHouse
      ? 0
      : nightFill * (onRoof() ? 7.2 : 5.2) * (sleepingDim < 1 ? 0.35 : 1);
    biggsNightLight.intensity = THREE.MathUtils.lerp(
      biggsNightLight.intensity,
      nightKeyTarget,
      Math.min(1, dt * 4),
    );
    biggsNightLight.visible = biggsNightLight.intensity > 0.03;
    if (biggsNightLight.visible) {
      nightLightPos
        .copy(biggs.root.position)
        .addScaledVector(nightCamDir, 1.35);
      nightLightPos.y = biggs.root.position.y + 2.35;
      if (biggsNightLight.position.lengthSq() === 0) {
        biggsNightLight.position.copy(nightLightPos);
      } else {
        biggsNightLight.position.lerp(nightLightPos, Math.min(1, dt * 5));
      }
    }

    villa.cobblestoneMat.roughness = THREE.MathUtils.lerp(
      villa.cobblestoneMat.roughness,
      skyBlend.snow > 0.2 ? 0.95 : THREE.MathUtils.lerp(0.86, 0.24, skyBlend.precip),
      lerpRate
    );
    villa.cobblestoneMat.envMapIntensity = THREE.MathUtils.lerp(
      villa.cobblestoneMat.envMapIntensity ?? 0.16,
      THREE.MathUtils.lerp(0.16, 1.2, skyBlend.precip * (1 - skyBlend.snow)),
      lerpRate
    );

    const targetMoteOpacity = sun.daylight * (1 - skyBlend.cloud) * (0.3 + sun.golden * 0.18);
    moteMat.opacity = THREE.MathUtils.lerp(moteMat.opacity, targetMoteOpacity, lerpRate);
    sunMotes.visible = moteMat.opacity > 0.02;
    if (sunMotes.visible) {
      // Smooth transform-only drift (zero per-frame GPU vertex buffer uploads!)
      sunMotes.position.set(
        Math.sin(elapsed * 0.26) * 0.14,
        Math.sin(elapsed * 0.38) * 0.09,
        Math.cos(elapsed * 0.22) * 0.12
      );
    }

    starMat.opacity = THREE.MathUtils.lerp(
      starMat.opacity,
      pal.starsOpacity * (1 - skyBlend.cloud * 0.88),
      lerpRate
    );
    starField.rotation.y += dt * 0.008;
    // Up close the city's sky has its own; and no draw at zero opacity all day
    starField.visible = !isPerspectivePov() && starMat.opacity > 0.01;

    // Sky weather only where the sky can be seen: shell view, roof, yard,
    // out front, or down in Nashville. Indoors in POV it just heated the phone
    // (and rained through the ceiling).
    const skyVisible =
      !isPerspectivePov() || onRoof() || inYard() || outFront() || cityWalk || driving !== null || cityVisit !== null;
    cloudGroup.visible = skyVisible && skyBlend.cloud > 0.12;
    if (cloudGroup.visible) {
      cloudMat.opacity = 0.22 + skyBlend.cloud * 0.63;
      cloudMat.color.setHex(slot === 'night' ? 0x2d3b55 : skyBlend.precip > 0.25 ? 0x8d9cae : 0xf4f7fb);
      const drift = 0.14 + skyWeather.windMph * 0.035;
      clouds.forEach((c, idx) => {
        c.position.x += dt * drift * (1 + idx * 0.16);
        if (c.position.x > 13) c.position.x = -13;
      });
    }

    // Sun + moon discs on their true bearings, hung off the live camera
    // far enough out for buildings/terrain to occlude them at rise/set.
    // Shell view is orthographic with a short far plane, so they hang
    // closer (and scale with the distance, same apparent size).
    const pov = isPerspectivePov();
    sunMoon.update({
      sun,
      moon: cachedMoon,
      anchor: pov ? fpCamera.position : controls.target,
      distance: pov ? 1200 : 38,
      cover: Math.min(
        1,
        skyBlend.cloud * 1.05 + skyBlend.fog * 0.7 + skyBlend.precip * 0.6,
      ),
      visible: skyVisible,
    });

    const snowing = skyBlend.snow > 0.04;
    rainLines.visible = skyVisible && (isRain || snowing);
    if (rainLines.visible) {
      // Weather follows Biggs, house or Nashville street level alike
      rainLines.position.set(biggs.root.position.x, biggs.root.position.y - 1.6, biggs.root.position.z);
      rainMat.color.setHex(snowing ? 0xffffff : 0xbddcff);
      rainMat.opacity = snowing ? 0.85 : 0.2 + skyBlend.precip * 0.4;
      const fall = snowing ? 2.1 : 11 + skyBlend.precip * 7;
      const streak = snowing ? 0.09 : 0.55;
      const slant = skyWeather.windMph * 0.006;
      const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < rainCount; i++) {
        let ry = arr[i * 6 + 1] - dt * fall;
        if (ry < 0) ry = 12.5 + Math.random() * 2;
        const sway = snowing ? Math.sin(elapsed * 1.7 + i) * 0.14 : 0;
        const rx = rainSeeds[i * 3] + sway;
        const rz = rainSeeds[i * 3 + 2];
        arr[i * 6] = rx;
        arr[i * 6 + 1] = ry;
        arr[i * 6 + 2] = rz;
        arr[i * 6 + 3] = rx - slant;
        arr[i * 6 + 4] = ry - streak;
        arr[i * 6 + 5] = rz;
      }
      posAttr.needsUpdate = true;
    }

    const windAmp = 0.02 + Math.min(0.09, skyWeather.windMph * 0.004);
    rooms.sway(elapsed, windAmp);

    const showShell = !cutawayEnabled;
    villa.cutawayRoofGroup.visible = showShell || act?.set === 'roof' || onRoof();
    villa.cutawayWallsGroup.visible = showShell;
    villa.museum.walls.visible = showShell;
    villa.studio.walls.visible = showShell;
    const targetGlassOpacity = cutawayEnabled ? 0.04 : 0.24;
    villa.frontGlassMeshes.forEach((mesh) => {
      const mat = mesh.material as THREE.MeshPhysicalMaterial;
      mat.opacity = THREE.MathUtils.lerp(mat.opacity, targetGlassOpacity, lerpRate);
    });
  }

  // =========================================================
  // MAIN ANIMATION LOOP
  // =========================================================
  // THREE.Clock is deprecated in r187 and logs a console warning on every
  // house open; this is the same two calls with no warning.
  const clock = (() => {
    let start = performance.now();
    let last = start;
    return {
      getDelta: () => {
        const now = performance.now();
        const dt = (now - last) / 1000;
        last = now;
        return dt;
      },
      getElapsedTime: () => (performance.now() - start) / 1000,
    };
  })();
  let rafId = 0;
  let loopRunning = false;
  let swTimerId = 0;
  const stopLoop = () => {
    loopRunning = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (swTimerId) {
      window.clearTimeout(swTimerId);
      swTimerId = 0;
    }
  };
  const afterSoftwareDraw = (cb: () => void) => {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      swTimerId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (isLoopHalted()) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        swTimerId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        swTimerId = window.setTimeout(cb, 80);
      }
    };
    swTimerId = window.setTimeout(poll, 5);
  };
  const MIRROR_STOP_LIST = Object.values(MIRROR_STOPS);

  const shinyMaterials = new Set<any>();
  const glossMaterials = new Set<any>();
  const registerReflectiveMaterial = (mat: any) => {
    if (!mat?.isMeshStandardMaterial) return;
    if (mat.metalness >= 0.5 || (mat.clearcoat ?? 0) >= 0.5) {
      mat.envMap = reflections?.texture ?? null;
      shinyMaterials.add(mat);
    } else if (mat.roughness <= 0.28 || mat.transparent || mat.name === 'gloss' || mat.name === 'stone') {
      mat.envMap = reflections?.texture ?? null;
      glossMaterials.add(mat);
    }
  };
  scene.traverse((obj: any) => {
    for (const mat of [obj.material].flat()) {
      registerReflectiveMaterial(mat);
    }
  });
  registerReflectiveMaterial(cars.glass);
  villa.cobblestoneMat.envMap = reflections?.texture ?? null;
  villa.cobblestoneMat.envMapIntensity = 0.16;

  // ---------- Lighter to draw ----------
  const audio = villa.audioProps;
  const villaStandIns = findStandIns(villa.group);
  const carStandIns = findStandIns(cars.group);
  batchStatic(villa.group, [
    villa.cutawayRoofGroup,
    villa.cutawayWallsGroup,
    villa.museum.walls,
    villa.studio.walls,
    villa.cornerTv.group,
    villa.merchRack.group,
    villa.closet.rail.group,
    villa.bookingFolder,
    villa.mailbox.group,
    villa.petBird.group, // it flies/roams — never join it into static batches
    villa.bitcoinBoard.coin,
    ...villa.entryHall.moving,
    ...villa.scheduleWall.moving,
    ...villa.globe.moving,
    ...villa.shopClock.moving,
    villa.stairRail.group,
    ...villa.studio.moving,
    ...villa.backyard.patio.moving,
    villa.cornerTv.outside,
    ...Object.values(villa.cornerTv.rooms),
    ...villa.mirrors.map((mirror) => mirror.mesh),
    audio.radioGroup,
    audio.ipodShowroomGroup,
    audio.ipodStudioGroup,
    ...villa.lockerBays.map((bay) => bay.garmentMesh),
    ...villa.frontGlassMeshes,
    ...[...villaStandIns.values()].flat(),
  ]);
  batchStatic(villa.cutawayRoofGroup);
  batchStatic(villa.cutawayWallsGroup);
  batchStatic(villa.museum.walls);
  batchStatic(villa.studio.walls);
  // The cars themselves stay whole: their bodies join under each car, so they can be driven.
  // (The Maybach and Supercar join in detailedRooms, under the car, for the same reason.)
  batchStatic(cars.group, [...[...carStandIns.values()].flat(), ...cars.carClickTargets]);
  await yieldBuild();
  const rooms = detailedRooms({
    parent: villa.group,
    standIns: [
      { root: villa.group, pieces: villaStandIns },
      { root: cars.group, pieces: carStandIns },
    ],
    shared: {
      head: cars.headlightMaterials[0],
      tail: cars.taillightMaterials[0],
      tint: cars.glass,
      lamp: villa.emissiveWarmMaterials[0],
    },
    onReady: (materials) => {
      materials.forEach((mat) => registerReflectiveMaterial(mat));
      if (!isSoftwareGpu) renderer.shadowMap.needsUpdate = true;
    },
    // The detailed Maybach and Supercar are lifted out of the outside file onto their
    // car groups, so the car Mike had before driving is the car he drives — same paint,
    // chrome, glass and wheels, in the garage, on the grounds and in Nashville.
    driveCars: cars.carClickTargets.map((car) => ({
      name: String(car.userData.carName ?? ''),
      group: car as THREE.Group,
      // Detailed triangles are baked at the original bay spots in outside.glb;
      // extraction reads from there even though the cars now start closer in
      home:
        car.userData.carName === 'Maybach Two-Tone'
          ? { x: -6.12, y: 0.02, z: 4.32, yaw: 0.52 }
          : car.userData.carName === 'Turquoise Supercar'
            ? { x: 0.6, y: 0.02, z: 4.75, yaw: 0.58 }
            : { x: car.position.x, y: car.position.y, z: car.position.z, yaw: car.rotation.y },
      onReady: (wheels) => {
        const vehicle = driveVehicles.find((v) => v.group === car);
        if (!vehicle) return;
        vehicle.wheels.forEach((wheel) => {
          wheel.group.visible = false;
        });
        vehicle.wheels = wheels.map((group) => {
          const front = Boolean(group.userData.wheel?.front);
          const was = vehicle.wheels.find(
            (wheel) => wheel.front === front && Math.sign(wheel.group.position.x) === Math.sign(group.position.x)
          );
          return { group, front, radius: Number(group.userData.wheel?.radius) || 0.3, spin: was?.spin ?? 0 };
        });
        // The detailed cars are a touch longer than their simple shapes; stretch the
        // contact shade to match so it still sits under the whole car.
        vehicle.shade.scale.set(1, 1, vehicle.name === 'Turquoise Supercar' ? 1.14 : 1.08);
        car.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) o.frustumCulled = false;
        });
      },
    })),
  });
  raycaster.layers.enable(TAP_ONLY_LAYER);
  // =========================================================
  // DRIVING: walk up to a car, get in, drive the grounds; the garage
  // car elevator is the way down to street level in Nashville
  // =========================================================
  // House grounds only: garage, driveway and forecourt. No street round the
  // house any more, so the hedge line is as far as a car goes at this level.
  const DRIVE_AREA: SolidRect[] = [{ x0: -12.42, x1: 7.1, z0: -0.6, z1: 12.0 }];
  const DRIVE_SOLIDS: SolidRect[] = [
    // The house itself (the garage bay is west of this)
    { x0: -6.95, x1: 6.3, z0: -3.75, z1: 7.95 },
    // Garage walls, with the door opening left clear
    { x0: -12.15, x1: -11.72, z0: -0.75, z1: 7.4 },
    { x0: -12.15, x1: -6.55, z0: -0.9, z1: -0.42 },
    { x0: -12.15, x1: -11.08, z0: 7.02, z1: 7.38 },
    { x0: -7.52, x1: -6.55, z0: 7.02, z1: 7.38 },
    { x0: -6.92, x1: -6.58, z0: -0.6, z1: 7.35 },
    // Bench, spare tires and jack inside the garage
    { x0: -11.9, x1: -11.02, z0: -0.05, z1: 3.0 },
    { x0: -11.9, x1: -10.68, z0: -0.58, z1: 0.62 },
    { x0: -7.78, x1: -7.28, z0: -0.58, z1: 0.62 },
    // Front pots, mailbox and signs
    { x0: -3.5, x1: -2.94, z0: 7.82, z1: 8.38 },
    { x0: -0.82, x1: -0.26, z0: 7.82, z1: 8.38 },
    { x0: 2.28, x1: 2.72, z0: 11.33, z1: 11.77 },
    { x0: 4.83, x1: 6.12, z0: 8.98, z1: 9.67 },
    { x0: 4.88, x1: 7.02, z0: 11.28, z1: 12.52 },
  ];
  // Biggs never drives: his seat is the passenger seat (Maybach back seat,
  // supercar front passenger); the chauffeur takes the driver seat.
  const DRIVE_SPECS: Record<string, { spec: VehicleSpec; seat: DriveVehicle['seat'] }> = {
    'Maybach Two-Tone': {
      spec: { wheelbase: 2.24, halfWidth: 0.71, maxSpeed: 10.5, maxReverse: 3.2, accel: 5 },
      seat: { x: -0.22, y: 0.16, z: -0.75, scale: 0.52 },
    },
    'Turquoise Supercar': {
      spec: { wheelbase: 1.76, halfWidth: 0.75, maxSpeed: 12, maxReverse: 3.2, accel: 6 },
      seat: { x: -0.21, y: 0, z: -0.08, scale: 0.54 },
    },
  };
  cars.carClickTargets.forEach((car, i) => {
    const name = String(car.userData.carName ?? 'Whip');
    const known = DRIVE_SPECS[name];
    if (!known) return;
    car.rotation.order = 'YXZ';
    const interior = (car.userData.carInterior as CarInteriorHandle | undefined) ?? null;
    const wheels: DriveVehicle['wheels'] = [];
    let steeringWheel: THREE.Object3D | null = interior?.steeringWheel ?? null;
    car.traverse((o) => {
      if (o.userData.wheel) wheels.push({ group: o, front: Boolean(o.userData.wheel.front), radius: Number(o.userData.wheel.radius) || 0.3, spin: 0 });
      if (!steeringWheel && o.userData.steeringWheel) steeringWheel = o;
    });
    const state: VehicleState = {
      x: car.position.x,
      z: car.position.z + DEEPER,
      y: 0,
      yaw: car.rotation.y,
      speed: 0,
      steer: 0,
      smoothThrottle: 0,
      yawRate: 0,
      longAccel: 0,
    };
    const citySpec: VehicleSpec = {
      ...known.spec,
      maxSpeed: known.spec.maxSpeed * 3.4,
      maxReverse: 7,
      accel: known.spec.accel * 2.4,
    };
    const highwaySpec: VehicleSpec = {
      ...citySpec,
      maxSpeed: citySpec.maxSpeed * 1.55,
      accel: citySpec.accel * 1.35,
    };
    driveVehicles.push({
      name,
      group: car,
      shade: carShadows[i],
      spec: known.spec,
      citySpec,
      highwaySpec,
      blendedSpec: { ...citySpec },
      cityBoundary: createCityBoundary(known.spec.halfWidth * 0.55),
      state,
      home: { x: state.x, z: state.z, yaw: state.yaw },
      seat: known.seat,
      wheels,
      steeringWheel,
      interior,
    });
    const chauffeur = buildChauffeur();
    chauffeur.position.set(-known.seat.x, known.seat.y + 0.02, name === 'Maybach Two-Tone' ? -0.13 : known.seat.z);
    chauffeur.scale.setScalar(0.82);
    chauffeur.visible = false;
    car.add(chauffeur);
    driveVehicles[driveVehicles.length - 1].chauffeur = chauffeur;
  });

  // A quiet engine, made on the spot. It only ever starts from the Drive tap.
  let engineCtx: AudioContext | null = null;
  let engineNodes: { osc: OscillatorNode; sub: OscillatorNode; gain: GainNode; filter: BiquadFilterNode } | null = null;
  function startEngine() {
    try {
      engineCtx = engineCtx ?? new AudioContext();
      void engineCtx.resume().catch(() => {});
      if (engineNodes) return;
      const osc = engineCtx.createOscillator();
      osc.type = 'sawtooth';
      const sub = engineCtx.createOscillator();
      sub.type = 'square';
      const filter = engineCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      const gain = engineCtx.createGain();
      gain.gain.value = 0.0;
      osc.connect(filter);
      sub.connect(filter);
      filter.connect(gain);
      gain.connect(engineCtx.destination);
      osc.start();
      sub.start();
      engineNodes = { osc, sub, gain, filter };
    } catch {
      engineNodes = null;
    }
  }
  function stopEngine() {
    if (!engineNodes || !engineCtx) return;
    const nodes = engineNodes;
    engineNodes = null;
    nodes.gain.gain.setTargetAtTime(0, engineCtx.currentTime, 0.08);
    window.setTimeout(() => {
      try { nodes.osc.stop(); nodes.sub.stop(); } catch { /* already stopped */ }
    }, 350);
  }
  function updateEngine(throttle: number) {
    if (!engineNodes || !engineCtx || !driving) return;
    const rev = Math.abs(driving.state.speed) / driving.spec.maxSpeed;
    const hz = 52 + rev * 130 + Math.max(0, throttle) * 26;
    const t = engineCtx.currentTime;
    engineNodes.osc.frequency.setTargetAtTime(hz, t, 0.06);
    engineNodes.sub.frequency.setTargetAtTime(hz / 2, t, 0.06);
    engineNodes.filter.frequency.setTargetAtTime(380 + rev * 900, t, 0.08);
    engineNodes.gain.gain.setTargetAtTime(0.028 + rev * 0.03, t, 0.09);
  }

  const onElevatorPlatform = (x: number, z: number, shrink = 0) =>
    Math.abs(x - ELEVATOR.x) <= ELEVATOR.halfW - shrink && Math.abs(z - ELEVATOR.z) <= ELEVATOR.halfD - shrink;
  const elevatorAtHouse = () => elevator.y > -1;
  const elevatorAtCity = () => elevator.y < CITY_STREET_Y + 1;

  /** A parked car sitting on the elevator platform (not the one being driven or excluded) */
  function platformBlocker(levelY: number, exclude?: DriveVehicle | null): DriveVehicle | null {
    return (
      driveVehicles.find(
        (v) =>
          v !== driving &&
          v !== exclude &&
          autoMove?.vehicle !== v &&
          Math.abs(v.state.y - levelY) < 4 &&
          onElevatorPlatform(v.state.x, v.state.z, -0.6)
      ) ?? null
    );
  }
  /** Whoever physically sits on the platform at a level, auto-moving car included */
  function platformOccupant(levelY: number, exclude?: DriveVehicle | null): DriveVehicle | null {
    return (
      driveVehicles.find(
        (v) =>
          v !== exclude &&
          Math.abs(v.state.y - levelY) < 4 &&
          onElevatorPlatform(v.state.x, v.state.z, -0.6)
      ) ?? null
    );
  }
  /** The car the platform is assigned to right now, tracked or physical */
  function elevatorOccupant(): DriveVehicle | null {
    return elevator.occupant ?? platformOccupant(elevator.y);
  }
  /** A parked car in the garage / tunnel exit, where an arriving car needs to be */
  function arrivalBlocker(atCity: boolean, exclude?: DriveVehicle | null): DriveVehicle | null {
    return (
      driveVehicles.find((v) => {
        if (v === driving || v === exclude || autoMove?.vehicle === v || v === pickupTrip?.vehicle) return false;
        if (atCity) return v.state.y < -10 && Math.abs(v.state.x - ELEVATOR.x) < 3.4 && v.state.z > -2 && v.state.z < 24;
        return v.state.y > -10 && v.state.x < -6.4 && v.state.z < 7.6 && v.state.z > -1;
      }) ?? null
    );
  }
  /** Is this spot footprint-clear for this car right now (no other car in it)? */
  function spotClearFor(v: DriveVehicle, spot: CarBay, margin = 0.02): boolean {
    const fp = footprintOf(v.name, spot);
    return driveVehicles.every(
      (o) =>
        o === v ||
        Math.abs(o.state.y - v.state.y) > 4 ||
        footprintSeparation(fp, footprintOf(o.name, o.state)) > margin
    );
  }
  /** The car sitting in a spot, if any (full footprint, not centre distance) */
  function spotOccupant(v: DriveVehicle, spot: CarBay): DriveVehicle | null {
    const fp = footprintOf(v.name, spot);
    return (
      driveVehicles.find(
        (o) =>
          o !== v &&
          Math.abs(o.state.y - v.state.y) <= 4 &&
          footprintSeparation(fp, footprintOf(o.name, o.state)) <= 0.02
      ) ?? null
    );
  }
  /** A clear bay for this car: its own first, then a verified-clear spare */
  function freeBayFor(v: DriveVehicle): CarBay {
    if (v.state.y < -10) {
      return [CITY_BAY, ...CITY_SPARE_BAYS].find((bay) => spotClearFor(v, bay)) ?? CITY_BAY;
    }
    const own = CAR_BAYS[v.name];
    if (own && spotClearFor(v, own)) return own;
    return SPARE_BAYS.find((bay) => spotClearFor(v, bay)) ?? own ?? SPARE_BAYS[0];
  }
  /** Driver-door standing point beside a car (local +x side, where the seat is) */
  function doorPoint(v: DriveVehicle): { x: number; z: number } {
    const fp = footprintOf(v.name, v.state);
    const rx = Math.cos(v.state.yaw);
    const rz = -Math.sin(v.state.yaw);
    return { x: v.state.x + rx * (fp.halfWidth + 0.42), z: v.state.z + rz * (fp.halfWidth + 0.42) };
  }
  function makeJob(
    v: DriveVehicle,
    dest: CarBay,
    opts?: { driver?: AutoMoveJob['driver']; onDone?: () => void }
  ): AutoMoveJob {
    return {
      vehicle: v,
      why: '',
      dest,
      quiet: true,
      driver: opts?.driver ?? 'none',
      t: 0,
      overlapFor: 0,
      onDone: opts?.onDone,
    };
  }
  /** Queue auto-move jobs, one at a time, in order. One car moving, ever. */
  function queueAutoMoveSequence(jobs: AutoMoveJob[]) {
    for (const job of jobs) {
      if (autoMove) autoMoveQueue.push(job);
      else beginAutoMoveJob(job);
    }
  }
  function beginAutoMoveJob(job: AutoMoveJob) {
    autoMove = job;
    job.t = 0;
    if (!job.quiet && job.why) options.onToast?.(job.why);
    job.run = planAutoMove(job.vehicle.state, job.dest);
    emitStateSnapshot(true);
  }
  function finishAutoMoveJob(job: AutoMoveJob) {
    if (autoMove === job) autoMove = null;
    job.onDone?.();
    const next = autoMoveQueue.shift();
    if (next) beginAutoMoveJob(next);
    emitStateSnapshot(true);
  }
  /** Drop all queued/active auto-move work for a car (cancel). It stops where it is. */
  function cancelAutoMoveFor(v: DriveVehicle) {
    for (let i = autoMoveQueue.length - 1; i >= 0; i -= 1) {
      if (autoMoveQueue[i].vehicle === v) autoMoveQueue.splice(i, 1);
    }
    if (autoMove?.vehicle === v) {
      v.state.speed = 0;
      autoMove = null;
      const next = autoMoveQueue.shift();
      if (next) beginAutoMoveJob(next);
    }
  }
  /**
   * Jobs that must run before `v` can settle in `dest`: whoever is in the
   * spot moves to ITS OWN bay first and fully arrives. Cycles (cars in
   * each other's bays) break via a verified-clear spare. Only used for
   * elevator sole-occupancy blockers Biggs can't reach himself.
   */
  function clearSpotJobs(v: DriveVehicle, dest: CarBay, seen = new Set<DriveVehicle>()): AutoMoveJob[] {
    const occupant = spotOccupant(v, dest);
    if (!occupant || occupant === driving || seen.has(occupant)) return [];
    seen.add(occupant);
    const ownBay = occupant.state.y < -10 ? freeBayFor(occupant) : CAR_BAYS[occupant.name];
    let target = ownBay && spotClearFor(occupant, ownBay) ? ownBay : null;
    const jobs: AutoMoveJob[] = [];
    if (!target && ownBay) {
      // Own bay taken too: clear that first, unless it's a cycle
      const inner = clearSpotJobs(occupant, ownBay, seen);
      if (inner.length && spotOccupant(occupant, ownBay) !== v) {
        jobs.push(...inner);
        target = ownBay;
      }
    }
    if (!target) {
      const spares = occupant.state.y < -10 ? CITY_SPARE_BAYS : SPARE_BAYS;
      target = spares.find((bay) => spotClearFor(occupant, bay)) ?? freeBayFor(occupant);
    }
    jobs.push(makeJob(occupant, target));
    return jobs;
  }
  /**
   * Move an unreachable elevator blocker to its bay, driverless, so the
   * platform keeps sole occupancy. Blockers on Biggs's own level never
   * come through here — those refuse and he moves them himself.
   */
  function clearBlockerToBay(blocker: DriveVehicle, why: string): boolean {
    if (autoMove?.vehicle === blocker) return true;
    const dest = freeBayFor(blocker);
    options.onToast?.(why);
    queueAutoMoveSequence([...clearSpotJobs(blocker, dest), makeJob(blocker, dest)]);
    return true;
  }
  function updateAutoMove(dt: number) {
    if (!autoMove) return;
    const job = autoMove;
    const v = job.vehicle;
    job.t += dt;
    if (!job.run) job.run = planAutoMove(v.state, job.dest);
    const playerAt =
      driving === v || job.driver === 'biggs'
        ? null
        : { x: biggs.root.position.x, z: biggs.root.position.z };
    const sameLevel = Math.abs(v.state.y - biggs.root.position.y) < 8;
    const done = stepAutoMove(v.state, job.run, dt, sameLevel ? playerAt : null, () =>
      spotClearFor(v, job.dest)
    );
    placeVehicle(v, dt, 0.4);
    // Anti-stack guard while moving: if we somehow end up overlapping
    // another car, stop and hand back rather than shove through it
    const overlapping = driveVehicles.some(
      (o) =>
        o !== v &&
        Math.abs(o.state.y - v.state.y) <= 4 &&
        footprintSeparation(footprintOf(v.name, v.state), footprintOf(o.name, o.state)) < -0.08
    );
    job.overlapFor = overlapping ? job.overlapFor + dt : 0;
    if (job.run.blocked || job.overlapFor > 1.4) {
      v.state.speed = 0;
      autoMove = null;
      autoMoveQueue.length = 0;
      if (pickupTrip) {
        const wasDriving = driving === pickupTrip.vehicle;
        if (!wasDriving) waypoints = [];
        pickupTrip = null;
        options.onToast?.(wasDriving ? "You're driving — a car is in the way" : 'Stopped — a car is in the way');
      } else {
        options.onToast?.('Stopped — a car is in the way');
      }
      emitStateSnapshot(true);
      return;
    }
    if (done) finishAutoMoveJob(job);
  }

  /** A clear house-level bay for this car: its own first, then a verified-clear spare */
  function freeHouseBayFor(v: DriveVehicle): CarBay {
    const own = CAR_BAYS[v.name];
    if (own && spotClearFor(v, own)) return own;
    return SPARE_BAYS.find((bay) => spotClearFor(v, bay)) ?? own ?? SPARE_BAYS[0];
  }

  /** Riverfront Drive rollout spots at street level, facing east toward Downtown bridges */
  const STREET_DEPLOY_SPOTS: CarBay[] = [
    CITY_EXIT_SPOT,
    { x: -16, z: 30, yaw: -Math.PI / 2 },
    { x: -2.5, z: 30, yaw: -Math.PI / 2 },
    { x: -24, z: 30, yaw: -Math.PI / 2 },
  ];

  /** Roll the car straight onto Riverfront Drive at street level, ready to drive to any Nashville landmark */
  function deployToRiverfront(v: DriveVehicle) {
    if (elevator.occupant === v) elevator.occupant = null;
    v.state.y = CITY_STREET_Y;
    const spot = STREET_DEPLOY_SPOTS.find((bay) => spotClearFor(v, bay)) ?? CITY_EXIT_SPOT;
    v.state.x = spot.x;
    v.state.z = spot.z;
    v.state.yaw = spot.yaw;
    v.state.speed = 0;
    v.state.steer = 0;
    v.state.smoothThrottle = 0;
    v.state.yawRate = 0;
    v.state.longAccel = 0;
    v.group.rotation.x = 0;
    v.group.rotation.z = 0;
    placeVehicle(v, 0.016, 0);
    if (driving === v) {
      const { state, seat } = v;
      const cos = Math.cos(state.yaw);
      const sin = Math.sin(state.yaw);
      biggs.root.position.set(
        state.x + seat.x * cos + seat.z * sin,
        state.y + seat.y,
        state.z - seat.x * sin + seat.z * cos
      );
      biggs.root.rotation.y = state.yaw;
      biggs.root.visible = !driverPov;
      chaseReady = false;
      startCamBlend(0.35, null, true);
      if (navRoute) {
        navRoute = planRoute(v.state, navRoute.destination);
        navProgress = routeProgress(navRoute, v.state);
        emitDriveHud(1, true);
        options.onToast?.(`Chauffeur heading to ${navRoute.destination.name}`);
      } else {
        options.onToast?.(`Nashville — pick where the chauffeur takes you`);
      }
    }
    emitStateSnapshot(true);
  }

  function nearDriveVehicle(): DriveVehicle | null {
    if (driving || waypoints.length > 0 || elevatorBusy(elevator.phase)) return null;
    if (!cityWalk && currentFloor !== 'downstairs') return null;
    if (holdingFolder || holdingItemSpec || usingPhone || act || seat || satDown) return null;
    const at = biggs.root.position;
    if (!cityWalk && at.y > 1.2) return null;
    let best: DriveVehicle | null = null;
    let bestGap = 2.65;
    driveVehicles.forEach((v) => {
      if (autoMove?.vehicle === v) return;
      // Same level only: a car in the garage is not driveable from the street
      // below it (or the other way round), however close it is on the map
      if (!sameDriveLevel(v.state.y, at.y, LOWER_Y)) return;
      const gap = Math.hypot(v.state.x - at.x, v.state.z - at.z);
      if (gap < bestGap) { bestGap = gap; best = v; }
    });
    return best;
  }
  /** Stopped in Nashville close enough to the tunnel for the direct ride home */
  const shortCarName = (name: string) => (name === 'Maybach Two-Tone' ? 'Maybach' : 'Supercar');
  /** On foot in/near the garage or on the grounds, where choosing a car makes sense */
  function canChooseCar(): boolean {
    if (driving || pickupTrip || cityWalk || elevator.phase !== 'idle' || autoMove || autoMoveQueue.length) return false;
    if (currentFloor !== 'downstairs' || waypoints.length > 0) return false;
    if (holdingFolder || holdingItemSpec || usingPhone || act || seat || satDown) return false;
    const at = biggs.root.position;
    if (at.y > 1.2) return false;
    return at.x < -6.4 || at.z > 6.6;
  }
  /** Stopped in Nashville close enough to the tunnel for the simple ride home */
  function nearTunnelMouth(): boolean {
    if (!driving || driving.state.y >= -10) return false;
    return Math.hypot(driving.state.x - ELEVATOR.x, driving.state.z - 18) < 55;
  }
  // ---- Passenger rides: Uber + Nashville bus (Biggs never drives) ----
  const routeStatePoints = (route: NavRoute) => route.points.map((pt) => ({ x: -pt[0], z: pt[1] + DEEPER }));
  function ensureRideMesh(kind: 'uber' | 'bus'): THREE.Group {
    if (kind === 'uber') {
      if (!uberMesh) { uberMesh = buildUberCar(); uberMesh.visible = false; scene.add(uberMesh); }
      return uberMesh;
    }
    if (!busMesh) {
      busMesh = buildBus(); busMesh.visible = false; scene.add(busMesh);
      for (const stop of BUS_STOPS) {
        const dest = NAV_DESTINATIONS.find((d) => d.id === stop.destId);
        if (!dest) continue;
        const sign = buildBusStopSign();
        sign.position.set(-dest.at[0] + 3.2, CITY_STREET_Y, dest.at[1] + DEEPER);
        scene.add(sign);
      }
    }
    return busMesh;
  }
  function startPassengerRide(kind: 'uber' | 'bus') {
    if (passengerRide || driving) return;
    if (!cityWalk) {
      pendingRide = kind;
      options.onToast?.(kind === 'uber' ? 'Uber will meet you at street level — ride down to Nashville' : 'Bus stop is at street level — ride down to Nashville');
      return;
    }
    const dest = navRoute?.destination ?? NAV_DESTINATIONS.find((d) => d.id === (kind === 'bus' ? 'bus-station' : 'broadway'));
    if (!dest) return;
    const at = biggs.root.position;
    let pickup = { x: at.x, z: at.z };
    if (kind === 'bus') {
      // Nearest stop; if he's far from it, point him there first
      let best: { name: string; x: number; z: number; gap: number } | null = null;
      for (const stop of BUS_STOPS) {
        const sd = NAV_DESTINATIONS.find((d) => d.id === stop.destId);
        if (!sd) continue;
        const x = -sd.at[0]; const z = sd.at[1] + DEEPER;
        const gap = Math.hypot(x - at.x, z - at.z);
        if (!best || gap < best.gap) best = { name: stop.name, x, z, gap };
      }
      if (!best) return;
      if (best.gap > 30) {
        options.onToast?.(`Nearest bus stop: ${best.name} · ${Math.round(best.gap)}m — walk there, then take the bus`);
        return;
      }
      pickup = { x: best.x, z: best.z };
    }
    const route = planRoute({ x: pickup.x, z: pickup.z, y: CITY_STREET_Y }, dest);
    const points = routeStatePoints(route);
    if (points.length < 2) { options.onToast?.(`You're already at ${dest.name}`); return; }
    const group = ensureRideMesh(kind);
    // Vehicle rolls in from 55m back along the route (or opposite heading)
    const back = points[Math.min(2, points.length - 1)];
    const dx = pickup.x - back.x; const dz = pickup.z - back.z;
    const len = Math.hypot(dx, dz) || 1;
    const spawn = { x: pickup.x + (dx / len) * 55, z: pickup.z + (dz / len) * 55 };
    group.position.set(spawn.x, CITY_STREET_Y, spawn.z);
    group.visible = true;
    passengerRide = {
      kind, group,
      points: [spawn, pickup, ...points.slice(1)],
      seg: 0, segDist: 0, phase: 'arriving',
      destName: dest.name,
      fare: kind === 'bus' ? BUS_FARE : uberFare(route.length),
      startedAt: performance.now(), wait: 0,
      yaw: Math.atan2(pickup.x - spawn.x, pickup.z - spawn.z),
    };
    options.onToast?.(kind === 'uber' ? `Uber on its way · $${passengerRide.fare} to ${dest.name}` : `Bus coming · $${BUS_FARE} to ${dest.name}`);
    emitStateSnapshot(true);
  }
  function updatePassengerRide(dt: number) {
    const ride = passengerRide;
    if (!ride) {
      if (pendingRide && cityWalk && !driving) { const k = pendingRide; pendingRide = null; startPassengerRide(k); }
      return;
    }
    if (ride.wait > 0) { ride.wait -= dt; return; }
    const speed = ride.kind === 'bus' ? 11 : 13;
    let move = speed * dt;
    while (move > 0 && ride.seg < ride.points.length - 1) {
      const a = ride.points[ride.seg]; const b = ride.points[ride.seg + 1];
      const segLen = Math.hypot(b.x - a.x, b.z - a.z);
      const left = segLen - ride.segDist;
      if (move < left) { ride.segDist += move; move = 0; }
      else { move -= left; ride.seg += 1; ride.segDist = 0; }
    }
    const a = ride.points[Math.min(ride.seg, ride.points.length - 2)];
    const b = ride.points[Math.min(ride.seg + 1, ride.points.length - 1)];
    const segLen = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const t = Math.min(1, ride.segDist / segLen);
    const x = a.x + (b.x - a.x) * t; const z = a.z + (b.z - a.z) * t;
    const targetYaw = Math.atan2(b.x - a.x, b.z - a.z);
    let dy = targetYaw - ride.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    ride.yaw += dy * Math.min(1, dt * 3.5);
    const groundY = cityGroundY(x, z, ride.group.position.y - CITY_STREET_Y);
    ride.group.position.set(x, groundY, z);
    ride.group.rotation.y = ride.yaw;
    if (ride.phase === 'arriving' && ride.seg >= 1) {
      ride.phase = 'riding'; ride.wait = 1.1;
      options.onToast?.(ride.kind === 'uber' ? 'Your Uber is here — hop in the back' : 'Bus is here — hop on');
      biggs.playClip('sitFloor', 0.4);
    }
    if (ride.phase === 'riding') {
      const back = ride.kind === 'bus' ? 0.5 : -0.85;
      const side = ride.kind === 'bus' ? -0.55 : -0.4;
      const cos = Math.cos(ride.yaw); const sin = Math.sin(ride.yaw);
      biggs.root.position.set(x + side * cos + back * sin, groundY + (ride.kind === 'bus' ? 0.95 : 0.42), z - side * sin + back * cos);
      biggs.root.rotation.y = ride.yaw;
      biggs.root.scale.setScalar(0.55);
      biggs.root.visible = true;
    }
    if (ride.seg >= ride.points.length - 1) {
      const end = ride.points[ride.points.length - 1];
      const mins = Math.max(1, Math.round((performance.now() - ride.startedAt) / 60000));
      const dropCandidates: { x: number; z: number }[] = [
        { x: end.x + 2.2, z: end.z },
        { x: end.x - 2.2, z: end.z },
        { x: end.x, z: end.z + 2.2 },
        { x: end.x, z: end.z - 2.2 },
        { x: end.x, z: end.z },
      ];
      const dropSpot =
        dropCandidates.find((sp) => {
          if (!isCityWalkable(sp.x, sp.z, -4.5)) return false;
          const solids = getCitySolidsNear(sp.x, sp.z);
          return !solids.some((r) => sp.x > r.x0 - 0.25 && sp.x < r.x1 + 0.25 && sp.z > r.z0 - 0.25 && sp.z < r.z1 + 0.25);
        }) ?? { x: end.x, z: end.z };
      cityWalk = true;
      chaseReady = false;
      streetOrbit.active = false;
      steering = false;
      waypoints = [];
      biggs.root.position.set(dropSpot.x, cityGroundY(dropSpot.x, dropSpot.z, 0) + LOWER_Y, dropSpot.z);
      biggs.root.scale.setScalar(1);
      biggs.root.visible = povMode !== 'first-person';
      if (povMode !== 'first-person') biggs.setFirstPersonMode(false);
      biggs.playClip('showroom', 0.3);
      options.onToast?.(`Arrived at ${ride.destName} (${ride.kind === 'uber' ? 'Uber' : 'Bus'} $${ride.fare} · ${mins} min) — walk around with the stick`);
      ride.group.visible = false;
      passengerRide = null;
      navRoute = null; navProgress = null;
      emitDriveHud(1, true);
      emitStateSnapshot(true);
    }
  }
  function drivePromptChoices(): string[] | null {
    const label = drivePromptLabel();
    if (label === 'Chauffeur · choose your car') return ['Maybach', 'Supercar', 'Uber', 'Bus'];
    if (label === 'Call Uber · take the bus') return ['Call Uber', 'Take bus'];
    return null;
  }
  function drivePromptDisabled(): boolean {
    if (elevator.phase !== 'idle') return true;
    if (!pickupTrip) return false;
    return pickupTrip.phase !== 'ready';
  }
  function drivePromptLabel(): string | null {
    if (pickupTrip && elevator.phase === 'idle') return pickupTrip.status;
    if (elevator.phase !== 'idle') {
      // Closing, moving or opening: a status line, never a tappable action —
      // getting out mid-shaft would strand him between floors
      if (elevator.phase === 'opening') return elevatorAtCity() ? 'Nashville…' : 'Garage…';
      return elevator.toY < elevator.fromY ? 'Going down to Nashville…' : 'Going up to the garage…';
    }
    if (driving) {
      const stopped = Math.abs(driving.state.speed) < 0.7;
      if (stopped && elevator.phase === 'idle' && onElevatorPlatform(driving.state.x, driving.state.z, 0.25)) {
        if (elevatorAtHouse() && driving.state.y > -1) return 'Ride down to Nashville';
        if (elevatorAtCity() && driving.state.y < CITY_STREET_Y + 1) return 'Ride up to the garage';
      }
      // Near the tunnel in Nashville, the simple way home is the main prompt:
      // tap it, the car rolls to the platform, rides up and parks in its bay
      // with Biggs in it; he steps out in the garage
      if (stopped && nearTunnelMouth()) return 'Back to the house';
      // Platform occupied by another car and we're waiting at the garage /
      // tunnel mouth: name it, he moves it himself — nothing fetches it
      if (stopped && !autoMove) {
        const levelY = driving.state.y < -10 ? CITY_STREET_Y : 0;
        const blocker = platformBlocker(levelY);
        const nearGarage = driving.state.y > -10 && driving.state.x < -5.4 && driving.state.z > 5.5;
        const nearTunnel = driving.state.y < -10 && Math.abs(driving.state.x - ELEVATOR.x) < 9 && driving.state.z < 36;
        if (blocker && (nearGarage || nearTunnel)) return `${blocker.name} is on the platform`;
        // Half on the platform: tell him to centre up instead of hiding the ride
        if (onElevatorPlatform(driving.state.x, driving.state.z, -1.1)) return 'Centre up on the platform';
      }
      if (autoMove && stopped) return `Clearing the ${autoMove.vehicle.name}…`;
      if (!stopped) {
        const mph = Math.round(Math.abs(driving.state.speed) * (driving.state.y < -10 ? 2.24 : 6));
        return `Chauffeur driving · ${mph} mph`;
      }
      if (driving.state.y < -10 && !navRoute && !nearTunnelMouth()) return 'Pick a destination';
      if (driving.state.y >= -10 && !navRoute && !autoMove && !pickupTrip) return 'Pick a destination';
      // Stopped in Nashville: Park is the prompt; the way home is its own
      // smaller second button (driveSecondaryPromptLabel), never a coin flip
      return 'Park · get out';
    }
    // On foot on the platform, he can ride it himself
    if (elevator.phase === 'idle' && onElevatorPlatform(biggs.root.position.x, biggs.root.position.z)) {
      if (elevatorAtHouse() && !cityWalk && biggs.root.position.y < 1.2) return 'Ride down to Nashville';
      if (elevatorAtCity() && cityWalk) return 'Ride up to the garage';
    }
    if (passengerRide) {
      const mins = Math.max(1, Math.round((performance.now() - passengerRide.startedAt) / 60000));
      return passengerRide.phase === 'arriving'
        ? `${passengerRide.kind === 'uber' ? 'Uber' : 'Bus'} on its way…`
        : `${passengerRide.kind === 'uber' ? 'Uber' : 'Bus'} · $${passengerRide.fare} · ${passengerRide.destName} · ${mins} min`;
    }
    // Biggs doesn't drive: chauffeur for his cars, Uber/bus in Nashville.
    if (canChooseCar()) return 'Chauffeur · choose your car';
    const v = nearDriveVehicle();
    if (v) return `Chauffeur · ${v.name}`;
    if (cityWalk) return 'Call Uber · take the bus';
    return null;
  }
  /** The prompt's smaller second button */
  function driveSecondaryPromptLabel(): string | null {
    if (elevator.phase !== 'idle') return null;
    if (pickupTrip) {
      if (pickupTrip.phase === 'toCar' || pickupTrip.phase === 'toCityCar' || pickupTrip.phase === 'ready' || pickupTrip.phase === 'toPlatform') return 'Cancel';
      return null;
    }
    if (!driving) return null;
    if (Math.abs(driving.state.speed) >= 0.7) return null;
    const label = drivePromptLabel();
    if (label === 'Back to the house') return 'Park · get out';
    // Guidance/status prompts still leave Park one tap away
    if (label && label !== 'Park · get out' && !label.startsWith('Ride')) return 'Park · get out';
    if (driving.state.y >= -10) return driveStuckFor > 1.2 ? 'Back to the house' : null;
    if (onElevatorPlatform(driving.state.x, driving.state.z, 0.25)) return null;
    return 'Back to the house';
  }

  function startElevatorRide(opts?: {
    turntable?: boolean;
    onArrive?: () => void;
    quiet?: boolean;
  }) {
    if (elevator.phase !== 'idle') return false;
    if (!opts?.quiet && performance.now() < levelLockUntil) return false;
    const down = elevatorAtHouse();
    if (!down && !elevatorAtCity()) return false;
    const aboard = driving;
    // Sole occupancy: the aboard car must actually be on the platform,
    // nobody else may be sitting on it at departure (a parked car left
    // behind would float when the platform leaves), and the arrival
    // spot must be clear BEFORE the rails close — never landed on.
    // A blocker Biggs can reach refuses with a toast naming the car and
    // he moves it himself; a blocker on the level he can't reach (the
    // arrival spot, or the platform at the far end) is the one
    // driverless move left, cleared to its bay, and the caller retries.
    if (aboard && !onElevatorPlatform(aboard.state.x, aboard.state.z, -0.6)) return false;
    const departureBlocker = platformOccupant(elevator.y, aboard);
    if (departureBlocker) {
      const biggsHere = driving ? true : down ? !cityWalk : cityWalk;
      if (biggsHere) {
        if (!opts?.quiet) options.onToast?.(`${departureBlocker.name} is on the platform — move it first`);
      } else {
        clearBlockerToBay(departureBlocker, `Clearing the ${departureBlocker.name} off the platform…`);
      }
      return false;
    }
    const arrivalCar = arrivalBlocker(down, aboard);
    const arrivalAutoMoveCar =
      autoMove?.vehicle && autoMove.vehicle !== aboard && !arrivalCar
        ? driveVehicles.find(
            (v) =>
              v === autoMove?.vehicle &&
              (down
                ? v.state.y < -10 && Math.abs(v.state.x - ELEVATOR.x) < 3.4 && v.state.z > -2 && v.state.z < 24
                : v.state.y > -10 && v.state.x < -6.4 && v.state.z < 7.6 && v.state.z > -1)
          ) ?? null
        : null;
    if (arrivalCar || arrivalAutoMoveCar) {
      const blocker = (arrivalCar ?? arrivalAutoMoveCar)!;
      if (arrivalCar) {
        clearBlockerToBay(blocker, `Moving the ${blocker.name} out of the way…`);
      } else if (!opts?.quiet) {
        options.onToast?.(`Moving the ${blocker.name} out of the way…`);
      }
      return false;
    }
    if (down) ensureSkyline();
    elevator.phase = 'closing';
    elevator.t = 0;
    elevator.fromY = elevator.y;
    elevator.toY = down ? CITY_STREET_Y : 0;
    elevator.occupant = aboard;
    elevator.turntable = Boolean(opts?.turntable);
    elevator.fromYaw = aboard?.state.yaw ?? 0;
    const gen = ++levelGen;
    const arrive = opts?.onArrive ?? null;
    elevator.onArrive = arrive
      ? () => {
          if (gen === levelGen) arrive();
        }
      : null;
    elevator.quiet = Boolean(opts?.quiet);
    // Biggs aboard only if he's driving or standing on it himself — an
    // empty platform coming up/down leaves him standing where he is
    elevator.walkRider =
      !driving && onElevatorPlatform(biggs.root.position.x, biggs.root.position.z);
    if (aboard) {
      aboard.state.speed = 0;
      aboard.state.steer = 0;
      aboard.state.smoothThrottle = 0;
      aboard.state.yawRate = 0;
      aboard.state.longAccel = 0;
    }
    if (driving || elevator.walkRider) {
      startCamBlend(0.35);
      biggsBlend = null;
      stopEngine();
      chaseReady = false;
      if (driving) biggs.root.visible = true;
      waypoints = [];
      steering = false;
      startEngine();
    }
    if (!elevator.quiet) {
      options.onToast?.(down ? 'Going down to street level…' : 'Going up — back to the garage');
    }
    emitStateSnapshot(true);
    return true;
  }

  const ELEVATOR_RIDE_SECONDS = 1.8;

  function updateElevator(dt: number) {
    if (elevator.phase === 'idle') return;
    elevator.t += dt;
    if (elevator.phase === 'closing') {
      elevator.rails = Math.min(1, elevator.t / 0.35);
      if (elevator.t >= 0.38) {
        elevator.phase = 'moving';
        elevator.t = 0;
      }
    } else if (elevator.phase === 'moving') {
      const k = Math.min(1, elevator.t / ELEVATOR_RIDE_SECONDS);
      const ease = k * k * (3 - 2 * k);
      elevator.y = elevator.fromY + (elevator.toY - elevator.fromY) * ease;
      if (k >= 1) {
        elevator.y = elevator.toY;
        elevator.phase = 'opening';
        elevator.t = 0;
        options.onDriveBump?.();
      }
    } else if (elevator.phase === 'opening') {
      elevator.rails = Math.max(0, 1 - elevator.t / 0.35);
      if (elevator.t >= 0.38) {
        elevator.phase = 'idle';
        elevator.rails = 0;
        stopEngine();
        const down = elevatorAtCity();
        if (elevator.walkRider) cityWalk = down;
        if (elevator.walkRider && !down) arriveInsideHouse();
        if (driving || elevator.walkRider) {
          if (elevator.walkRider && !down) {
            startCamBlend(0.38, housePose({ pos: new THREE.Vector3(), quat: new THREE.Quaternion() }), true);
          } else {
            startCamBlend(0.38, null, true);
          }
          if (driving) biggs.root.visible = !driverPov;
          if (!elevator.quiet && !elevator.onArrive) {
            options.onToast?.(down ? 'Nashville street level' : 'Back in the garage');
          }
        }
        const aboardArrived = driving;
        if (aboardArrived) {
          aboardArrived.state.y = elevator.y;
          if (elevator.turntable) aboardArrived.state.yaw = 0;
          placeVehicle(aboardArrived, dt, 0);
          elevator.occupant = aboardArrived;
        }
        elevator.turntable = false;
        const onArrive = elevator.onArrive;
        elevator.onArrive = null;
        elevator.quiet = false;
        emitStateSnapshot(true);
        onArrive?.();
      }
    }
    carElevator.setPlatformY(elevator.y);
    carElevator.setRails(elevator.rails);
    carElevator.setIndicator(elevatorAtCity(), elevator.phase === 'moving');
    const aboard = driving;
    if (aboard && elevator.phase !== 'idle') {
      aboard.state.y = elevator.y;
      if (elevator.turntable && elevator.phase === 'moving') {
        const k = Math.min(1, elevator.t / ELEVATOR_RIDE_SECONDS);
        const ease = k * k * (3 - 2 * k);
        aboard.state.yaw = elevator.fromYaw + shortestAngleDelta(elevator.fromYaw, 0) * ease;
      }
      placeVehicle(aboard, dt, 0);
      if (driving) {
      const { state, seat } = driving;
      const cos = Math.cos(state.yaw);
      const sin = Math.sin(state.yaw);
      biggs.root.position.set(
        state.x + seat.x * cos + seat.z * sin,
        state.y + seat.y,
        state.z - seat.x * sin + seat.z * cos
      );
      biggs.root.rotation.y = state.yaw;
      }
    } else if (elevator.walkRider && elevator.phase !== 'idle') {
      biggs.root.position.y = elevator.y + LOWER_Y;
    }
    updateEngine(0);
  }

  // =========================================================
  // CHOOSE YOUR CAR: Biggs walks to it himself, hops in, the car rolls
  // to the platform with him in it and the garage takes him down. A car
  // left in Nashville: he rides the elevator down on foot, walks to it,
  // hops in and drives. Return: roll in, ride up, stay in the car while
  // it parks in its bay, step out in the garage.
  // =========================================================
  function setTrip(phase: PickupPhase, status: string, step?: string) {
    if (!pickupTrip) return;
    pickupTrip.phase = phase;
    pickupTrip.status = status;
    pickupTrip.step = step;
    pickupTrip.age = 0;
    emitStateSnapshot(true);
  }
  function pickupReady(v: DriveVehicle) {
    if (pickupTrip?.vehicle !== v) return;
    setTrip('ready', `Chauffeur is ready — hop in the ${shortCarName(v.name)}`);
    options.onDriveBump?.();
  }
  /** Send Biggs walking to the chosen car's driver door, round the bay row */
  function walkBiggsToCar(v: DriveVehicle) {
    const door = doorPoint(v);
    activityMode = 'showroom';
    targetPose = activePose = 'showroom';
    showroomFocusHoldTimer = 30;
    followWalk = true;
    buildPathTo({
      floor: 'downstairs',
      pos: new THREE.Vector3(door.x, LOWER_Y, door.z),
      facingY: Math.atan2(v.state.x - door.x, v.state.z - door.z),
      clip: 'showroom',
      label: `Walking to the ${shortCarName(v.name)}`,
    });
  }
  /**
   * Chosen car is in Nashville: Biggs walks onto the platform and rides
   * down on foot, then walks to the car. Platform down there already?
   * It comes up empty first (a car sitting on it down there is on the
   * level he can't reach, so sole-occupancy clearing moves it to a bay).
   */
  function rideDownOnFoot(v: DriveVehicle) {
    if (pickupTrip?.vehicle !== v) return;
    if (elevator.phase !== 'idle') {
      setTrip('toCityCar', 'Elevator coming up…', 'waitRideDown');
      return;
    }
    if (elevatorAtCity()) {
      setTrip('toCityCar', 'Elevator coming up…', 'waitRideDown');
      startElevatorRide({ quiet: true, onArrive: () => rideDownOnFoot(v) });
      return;
    }
    if (!elevatorAtHouse()) {
      setTrip('toCityCar', 'Elevator coming up…', 'waitRideDown');
      return;
    }
    if (!onElevatorPlatform(biggs.root.position.x, biggs.root.position.z)) {
      setTrip('toCityCar', 'Walking to the elevator…', 'toPlatformWalk');
      activityMode = 'showroom';
      targetPose = activePose = 'showroom';
      showroomFocusHoldTimer = 30;
      followWalk = true;
      buildPathTo({
        floor: 'downstairs',
        pos: new THREE.Vector3(-10.8, LOWER_Y, 5.8),
        facingY: Math.atan2(ELEVATOR.x + 10.8, ELEVATOR.z - 5.8),
        clip: 'showroom',
        label: 'Walking to the elevator',
      });
      return;
    }
    setTrip('toCityCar', 'Going down to Nashville…', 'ridingDown');
    const started = startElevatorRide({
      quiet: true,
      onArrive: () => {
        if (pickupTrip?.vehicle !== v) return;
        const door = doorPoint(v);
        const walkPath: { x: number; z: number }[] = [];
        // Out of the tunnel first, then along Riverfront Drive to the door
        if (Math.abs(door.x - ELEVATOR.x) > 3) walkPath.push({ x: ELEVATOR.x, z: door.z });
        walkPath.push(door);
        setTrip('toCityCar', `Walking to the ${shortCarName(v.name)}…`, 'cityWalk');
        pickupTrip.walkPath = walkPath;
        pickupTrip.stuck = 0;
      },
    });
    if (!started) setTrip('toCityCar', 'Clearing the way down…', 'waitRideDown');
  }
  function chooseCar(v: DriveVehicle) {
    if (pickupTrip || driving || elevator.phase !== 'idle') return;
    if (autoMove || autoMoveQueue.length) {
      options.onToast?.(`Wait — the ${autoMove?.vehicle.name ?? 'car'} is still moving`);
      return;
    }
    if (v.state.y < -10) {
      // A car on the platform here is his to move first, not ride round
      const blocker = elevatorAtHouse() ? platformOccupant(0, v) : null;
      if (blocker) {
        options.onToast?.(`${blocker.name} is on the platform — move it first`);
        return;
      }
      // Outside the tunnel/riverfront corridor he can't walk to it in a
      // straight line, so stage it at the closest verified-clear
      // riverfront spot first. Verified-clear only — never stacked, and
      // stageCityCar checks clearance at street level even when the car
      // was left up on a deck, so it never lands floating over another car.
      if (!inCityWalkCorridor(v.state)) {
        const spots: CarBay[] = [
          CITY_EXIT_SPOT,
          { x: -2.5, z: 30, yaw: -Math.PI / 2, id: 'cityExit' },
          { x: 12, z: 30, yaw: Math.PI / 2, id: 'cityBay' },
          { x: -16, z: 30, yaw: -Math.PI / 2, id: 'cityExit' },
          CITY_BAY,
          { x: 36, z: 30, yaw: Math.PI / 2, id: 'cityBay' },
        ];
        const bay = stageCityCar(
          v.state,
          v.name,
          spots,
          driveVehicles
            .filter((o) => o !== v)
            .map((o) => ({ name: o.name, x: o.state.x, z: o.state.z, y: o.state.y, yaw: o.state.yaw })),
          CITY_STREET_Y
        );
        if (!bay) {
          options.onToast?.('Riverfront spots are full — move a car first');
          return;
        }
        if (elevator.occupant === v) elevator.occupant = null;
        v.group.rotation.x = 0;
        v.group.rotation.z = 0;
        placeVehicle(v, 0.016, 0);
      }
      pickupTrip = {
        vehicle: v,
        phase: 'toCityCar',
        age: 0,
        status: 'Walking to the elevator…',
      };
      steering = false;
      rideDownOnFoot(v);
    } else {
      pickupTrip = {
        vehicle: v,
        phase: 'toCar',
        age: 0,
        status: `Walking to the ${shortCarName(v.name)}…`,
      };
      steering = false;
      // Platform down in Nashville? Send it up empty while he walks over
      if (elevatorAtCity()) startElevatorRide({ quiet: true });
      walkBiggsToCar(v);
    }
    emitStateSnapshot(true);
  }
  function startDescent(v: DriveVehicle) {
    if (pickupTrip?.vehicle !== v) return;
    if (!(elevator.phase === 'idle' && elevatorAtHouse())) {
      setTrip('toPlatform', 'Elevator coming up…', 'waitDown');
      return;
    }
    setTrip('descending', 'Going down to Nashville…');
    const started = startElevatorRide({
      turntable: true,
      quiet: true,
      onArrive: () => {
        if (pickupTrip?.vehicle !== v) return;
        pickupTrip = null;
        deployToRiverfront(v);
        emitStateSnapshot(true);
      },
    });
    if (!started) setTrip('toPlatform', 'Elevator clearing…', 'waitDown');
  }
  function hopIn() {
    if (!pickupTrip || pickupTrip.phase !== 'ready') return;
    const v = pickupTrip.vehicle;
    if (v.state.y < -10) {
      // Already at street level: hop in, chauffeur drives, no platform roll
      enterVehicle(v, true);
      pickupTrip = null;
      options.onToast?.(`Chauffeur has the ${v.name} · tap the map for a destination`);
      emitStateSnapshot(true);
      return;
    }
    // A car on the platform is his to move first — refuse, stay ready so
    // Cancel is right there. One already clearing out of the way is fine:
    // the roll queues behind it, one car moving at a time.
    const blocker = platformOccupant(0, v);
    if (blocker && autoMove?.vehicle !== blocker) {
      options.onToast?.(`${blocker.name} is on the platform — move it first`);
      return;
    }
    enterVehicle(v, true);
    setTrip('toPlatform', 'Going down to Nashville…');
    queueAutoMoveSequence([
      makeJob(v, PLATFORM_SPOT, { driver: 'biggs', onDone: () => startDescent(v) }),
    ]);
  }
  function startAscent(v: DriveVehicle) {
    if (pickupTrip?.vehicle !== v) return;
    if (!(elevator.phase === 'idle' && elevatorAtCity())) {
      setTrip('returnToPlatform', 'Elevator coming down…', 'waitAscent');
      return;
    }
    setTrip('ascending', 'Going up to the garage…');
    const started = startElevatorRide({
      turntable: true,
      quiet: true,
      onArrive: () => {
        if (pickupTrip?.vehicle !== v) return;
        // Biggs stays in the car while it parks in its bay (or a verified-
        // clear spare), then steps out in the garage. No bay clear: he
        // steps out on the platform and the car stays there.
        const dest = freeBayFor(v);
        if (!spotClearFor(v, dest)) {
          pickupTrip = null;
          exitVehicle();
          options.onToast?.(`Bays are full — left the ${shortCarName(v.name)} on the platform`);
          emitStateSnapshot(true);
          return;
        }
        setTrip('parkBay', `Parking the ${shortCarName(v.name)}…`);
        queueAutoMoveSequence([
          makeJob(v, dest, {
            driver: 'biggs',
            onDone: () => {
              if (pickupTrip?.vehicle !== v) return;
              pickupTrip = null;
              exitVehicle();
              emitStateSnapshot(true);
            },
          }),
        ]);
      },
    });
    if (!started) setTrip('returnToPlatform', 'Elevator clearing…', 'waitAscent');
  }
  /** Back to the house, the simple way: roll in, ride up, park in the bay, step out */
  function returnHome() {
    if (!driving || pickupTrip || elevator.phase !== 'idle') return;
    if (autoMove || autoMoveQueue.length) {
      options.onToast?.(`Wait — the ${autoMove?.vehicle.name ?? 'car'} is still moving`);
      return;
    }
    const v = driving;
    // A car sitting in the tunnel platform spot is his to move first
    const blocker = platformOccupant(CITY_STREET_Y, v);
    if (blocker) {
      options.onToast?.(`${blocker.name} is in the tunnel — move it first`);
      return;
    }
    pickupTrip = { vehicle: v, phase: 'returnToPlatform', age: 0, status: 'Taking you back to the house…' };
    if (elevatorAtHouse()) startElevatorRide({ quiet: true });
    queueAutoMoveSequence([
      makeJob(v, PLATFORM_SPOT, { driver: 'biggs', onDone: () => startAscent(v) }),
    ]);
    emitStateSnapshot(true);
  }
  function cancelPickup() {
    if (!pickupTrip) return;
    const v = pickupTrip.vehicle;
    const phase = pickupTrip.phase;
    pickupTrip = null;
    if (phase === 'toCar' || phase === 'toCityCar' || phase === 'ready') {
      // He stops where he is; the car stays where it is
      waypoints = [];
      steering = false;
      options.onToast?.(cityWalk ? "Cancelled — you're on foot in Nashville" : 'Cancelled');
    } else {
      autoMoveQueue.length = 0;
      // Stop any blocker-clear too: never two cars moving at once
      if (autoMove) cancelAutoMoveFor(autoMove.vehicle);
      cancelAutoMoveFor(v);
      v.state.speed = 0;
      options.onToast?.("You're driving");
    }
    emitStateSnapshot(true);
  }
  /** Poll elevator waits, walk arrivals and the never-stuck watchdog (cancel clean, never teleport) */
  function updatePickupTrip(dt: number) {
    if (!pickupTrip) return;
    const trip = pickupTrip;
    trip.age += dt;
    if (trip.step === 'waitRideDown' && elevator.phase === 'idle' && !autoMove) rideDownOnFoot(trip.vehicle);
    else if (trip.step === 'waitDown' && elevator.phase === 'idle' && !autoMove) {
      if (elevatorAtHouse()) startDescent(trip.vehicle);
      else startElevatorRide({ quiet: true, onArrive: () => startDescent(trip.vehicle) });
    } else if (trip.step === 'waitAscent' && elevator.phase === 'idle' && !autoMove) {
      if (elevatorAtCity()) startAscent(trip.vehicle);
      else startElevatorRide({ quiet: true, onArrive: () => startAscent(trip.vehicle) });
    } else if (trip.phase === 'toCar' && waypoints.length === 0 && trip.age > 0.3) {
      const v = trip.vehicle;
      const edgeGap =
        Math.hypot(v.state.x - biggs.root.position.x, v.state.z - biggs.root.position.z) -
        footprintOf(v.name, v.state).halfLength;
      if (edgeGap < 2.2) pickupReady(v);
      else {
        pickupTrip = null;
        options.onToast?.(`Can't reach the ${shortCarName(v.name)} — walk to it yourself`);
        emitStateSnapshot(true);
        return;
      }
    } else if (
      trip.phase === 'toCityCar' &&
      trip.step === 'toPlatformWalk' &&
      waypoints.length === 0 &&
      trip.age > 0.3
    ) {
      if (onElevatorPlatform(biggs.root.position.x, biggs.root.position.z)) rideDownOnFoot(trip.vehicle);
      else {
        pickupTrip = null;
        options.onToast?.("Can't reach the elevator — walk onto the platform yourself");
        emitStateSnapshot(true);
        return;
      }
    } else if (trip.phase === 'toCityCar' && trip.step === 'cityWalk') {
      if (trip.walkPath && trip.walkPath.length === 0) pickupReady(trip.vehicle);
      else if ((trip.stuck ?? 0) > 4) {
        pickupTrip = null;
        options.onToast?.(`Walk to the ${shortCarName(trip.vehicle.name)} yourself — it's parked in Nashville`);
        emitStateSnapshot(true);
        return;
      }
    }
    const limit = trip.phase === 'toCar' || trip.phase === 'toCityCar' ? 90 : 60;
    if (trip.age > limit && elevator.phase === 'idle' && trip.phase !== 'ready') {
      cancelPickup();
    }
  }
  /** Cancel anything from the level he just left that could move him again */
  function cancelStaleTransitions() {
    cancelSlideRide();
    levelGen += 1;
    camTransition = null;
    fpPendingEnter = false;
    biggsBlend = null;
    waypoints = [];
    steering = false;
    letGoOfJoystick();
    pressedKeys.clear();
  }

  /**
   * Arrival inside, enforced every time: full body with his head on,
   * house camera with orbit controls handed back, and a short lock so the
   * same tap that brought him home can't immediately send him back out.
   */
  function arriveInsideHouse() {
    if (povMode !== 'third-person') applyPovMode('third-person', false);
    biggs.setFirstPersonMode(false);
    biggs.root.visible = true;
    biggs.root.scale.setScalar(1);
    controls.enabled = true;
    setViewInside(false);
    levelLockUntil = performance.now() + 800;
  }

  /** Return Biggs and his car directly from Nashville street level back to the house garage */
  function returnToHouse() {
    if (!driving) return;
    cancelStaleTransitions();
    pickupTrip = null;
    autoMoveQueue.length = 0;
    if (autoMove) cancelAutoMoveFor(autoMove.vehicle);
    const v = driving;
    // House level BEFORE the bay check: at street height the clear check
    // skipped every garage car, so he could land stacked on one in its bay
    v.state.y = 0;
    const bay = freeHouseBayFor(v);
    v.state.x = bay.x;
    v.state.z = bay.z;
    v.state.yaw = bay.yaw;
    v.state.speed = 0;
    v.state.steer = 0;
    v.state.smoothThrottle = 0;
    v.state.yawRate = 0;
    v.state.longAccel = 0;
    v.group.rotation.x = 0;
    v.group.rotation.z = 0;
    // Never snap the platform home under another car: only reset it when
    // no car is assigned to it or parked on it at either level
    if (elevator.occupant === v) elevator.occupant = null;
    if (!elevatorOccupant() && !platformOccupant(0) && !platformOccupant(CITY_STREET_Y)) {
      elevator.y = 0;
      elevator.phase = 'idle';
      elevator.rails = 0;
      elevator.onArrive = null;
      elevator.turntable = false;
      elevator.walkRider = false;
      carElevator.setPlatformY(0);
      carElevator.setRails(0);
      carElevator.setIndicator(false, false);
    }
    navRoute = null;
    navProgress = null;
    cityWalk = false;
    chaseReady = false;
    camBlend = null;
    placeVehicle(v, 0.016, 0);
    // Biggs comes with the car: seat him in the bay before he steps out.
    // Leaving him at the street-level seat made the step-out blend drag
    // him from Nashville up through the floor — the bounce-back glitch.
    const { seat: baySeat } = v;
    const bayCos = Math.cos(bay.yaw);
    const baySin = Math.sin(bay.yaw);
    biggs.root.position.set(
      bay.x + baySeat.x * bayCos + baySeat.z * baySin,
      baySeat.y,
      bay.z - baySeat.x * baySin + baySeat.z * bayCos
    );
    biggs.root.rotation.y = bay.yaw;
    exitVehicle();
    arriveInsideHouse();
    options.onToast?.('Back in the garage');
    emitStateSnapshot(true);
  }
  const chasePos = new THREE.Vector3();
  const chaseLook = new THREE.Vector3();
  const chaseLookOffset = new THREE.Vector3();
  const chaseTargetLookOffset = new THREE.Vector3();
  let chaseReady = false;
  let chaseYaw = 0;
  let chaseBack = 6.1;
  let chaseHeight = 2.95;
  let chaseSideX = 0;
  let chaseGarageBlend = 0;
  /**
   * Free-range orbit at street level (driving or walking): drag anywhere
   * outside the joystick/buttons to swing 360° round the car/Biggs, pinch
   * to zoom. User drag always wins over blends; double-tap or the
   * recenter button returns to chase. While driving fast it eases back
   * behind the car after a few idle seconds; walking it stays put.
   */
  const streetOrbit = {
    active: false,
    dragging: false,
    yaw: 0,
    pitch: 0.42,
    dist: 9,
    lastDragAt: 0,
    lastTapAt: 0,
  };
  const streetOrbitTarget = () =>
    driving
      ? { x: driving.state.x, y: driving.state.y, z: driving.state.z, yaw: driving.state.yaw }
      : { x: biggs.root.position.x, y: biggs.root.position.y, z: biggs.root.position.z, yaw: biggs.root.rotation.y };
  function recenterCamera() {
    if (!streetOrbit.active) return;
    streetOrbit.active = false;
    streetOrbit.dragging = false;
    chaseReady = false;
    startCamBlend(0.4, null, true);
    emitStateSnapshot(true);
  }
  let chaseTurnOffset = 0;
  const driveInput = { steer: 0, throttle: 0, handbrake: false };
  const drivingSolids: SolidRect[] = [];
  const smooth01 = (v: number) => {
    const t = THREE.MathUtils.clamp(v, 0, 1);
    return t * t * (3 - 2 * t);
  };
  const driverEyeWorld = new THREE.Vector3();
  const driverLookLocal = new THREE.Vector3();

  /** The house (ortho) framing as a perspective pose, so a blend can land on it */
  function housePose(out: { pos: THREE.Vector3; quat: THREE.Quaternion }) {
    const away =
      (camera.top - camera.bottom) / camera.zoom / (2 * Math.tan(THREE.MathUtils.degToRad(fpCamera.fov / 2)));
    out.pos.subVectors(camera.position, controls.target).setLength(away).add(controls.target);
    out.quat.copy(camera.quaternion);
    return out;
  }
  const blendScratchPose = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };

  /**
   * Start easing the camera from wherever it is now to whatever framing comes
   * next. Call before changing mode: the current pose is captured, then
   * applyCamBlend() chases the new framing each frame. From the house view
   * the start is that framing as a perspective pose. Reduced motion: no move.
   */
  function startCamBlend(
    dur = 0.35,
    fixed: { pos: THREE.Vector3; quat: THREE.Quaternion } | null = null,
    fromCurrent = false
  ) {
    if (calmMotion) {
      camBlend = null;
      return;
    }
    const fromHouse = !fromCurrent && !driving && !cityWalk && elevator.phase === 'idle' && !isPerspectivePov() && !camBlend;
    if (fromHouse) housePose(blendScratchPose);
    camBlend = {
      t: 0,
      dur,
      age: 0,
      fromPos: (fromHouse ? blendScratchPose.pos : fpCamera.position).clone(),
      fromQuat: (fromHouse ? blendScratchPose.quat : fpCamera.quaternion).clone(),
      fromFov: fpCamera.fov,
      // A gentle arc over the top on longer moves, none inside the car
      lift: fixed ? 0 : 0.35,
      fixedPos: fixed ? fixed.pos.clone() : null,
      fixedQuat: fixed ? fixed.quat.clone() : null,
    };
  }
  const blendTargetPos = new THREE.Vector3();
  const blendTargetQuat = new THREE.Quaternion();
  /** Ease fpCamera from the captured pose to this frame's framing. Returns true while blending. */
  function applyCamBlend(dt: number): boolean {
    if (!camBlend) return false;
    // Driving or dragging hurries the move along instead of fighting it
    const hurrying =
      fpDragActive || orbitDragging || Math.abs(joystick.x) > 0.25 || Math.abs(joystick.y) > 0.25 || pressedKeys.size > 0;
    camBlend.age += dt;
    // Watchdog: a blend never outlives ~1.2s, whatever interrupted it
    if (camBlend.age > 1.2) camBlend.t = 1;
    camBlend.t = Math.min(1, camBlend.t + (dt / camBlend.dur) * (hurrying ? 2.2 : 1));
    const e = smooth01(camBlend.t);
    if (camBlend.fixedPos && camBlend.fixedQuat) {
      blendTargetPos.copy(camBlend.fixedPos);
      blendTargetQuat.copy(camBlend.fixedQuat);
    } else {
      blendTargetPos.copy(fpCamera.position);
      blendTargetQuat.copy(fpCamera.quaternion);
    }
    const targetFov = fpCamera.fov;
    fpCamera.position.lerpVectors(camBlend.fromPos, blendTargetPos, e);
    // Arc only when the move is long enough to clip something on the way
    const span = camBlend.fromPos.distanceTo(blendTargetPos);
    if (span > 3) fpCamera.position.y += Math.sin(Math.PI * e) * Math.min(1.1, span * 0.08) * camBlend.lift * 2;
    fpCamera.quaternion.copy(camBlend.fromQuat).slerp(blendTargetQuat, e);
    if (Math.abs(fpCamera.fov - targetFov) > 0.001 || e < 1) {
      fpCamera.fov = THREE.MathUtils.lerp(camBlend.fromFov, targetFov, e);
      fpCamera.updateProjectionMatrix();
    }
    fpCamera.updateMatrixWorld();
    if (camBlend.t >= 1) camBlend = null;
    return true;
  }

  /** Ease Biggs into/out of the seat. Runs late, over whatever placed him this frame. */
  function applyBiggsBlend(dt: number) {
    if (!biggsBlend) return;
    const hurrying = Math.abs(joystick.x) > 0.3 || Math.abs(joystick.y) > 0.3;
    biggsBlend.t = Math.min(1, biggsBlend.t + (dt / biggsBlend.dur) * (hurrying ? 2.4 : 1));
    const e = smooth01(biggsBlend.t);
    const targetPos = biggsBlend.exitPos ?? biggs.root.position;
    const targetYaw = biggsBlend.exitPos ? biggsBlend.exitYaw : biggs.root.rotation.y;
    const targetScale = biggsBlend.exitPos ? 1 : (driving?.seat.scale ?? 1);
    biggs.root.position.lerpVectors(biggsBlend.fromPos, targetPos, e);
    biggs.root.rotation.y = biggsBlend.fromYaw + shortestAngleDelta(biggsBlend.fromYaw, targetYaw) * e;
    biggs.root.scale.setScalar(THREE.MathUtils.lerp(biggsBlend.fromScale, targetScale, e));
    if (biggsBlend.t >= 1) biggsBlend = null;
  }

  /** Only the car being driven from inside shows its interior; the glass is opaque from outside */
  function syncInteriorVisibility() {
    for (const v of driveVehicles) {
      if (!v.interior) continue;
      // Visible in driver POV, and through the short blend in or out of it
      // so the dash never pops while the camera is still in the cabin
      v.interior.group.visible =
        driving === v &&
        (driverPov || camBlend !== null) &&
        (elevator.phase === 'idle' || camBlend !== null);
    }
  }
  function setDriverPov(on: boolean) {
    if (!driving) return;
    if (driverPov === on) return;
    // Short eased move through the cabin, never a cut (and never through a wall:
    // both framings are on the car, so the path stays on it)
    startCamBlend(0.35);
    driverPov = on;
    driverLookYaw = 0;
    driverLookPitch = 0;
    driverLookTargetYaw = 0;
    driverLookTargetPitch = 0;
    driverLookHeldUntil = 0;
    chaseReady = false;
    biggs.root.visible = elevator.phase !== 'idle' ? true : !driverPov;
    syncInteriorVisibility();
    options.onToast?.(driverPov ? `${driving.name} · Passenger POV (drag to look)` : `${driving.name} · Chase camera`);
    emitStateSnapshot(true);
  }
  function toggleDriverPov() {
    if (!driving) return;
    setDriverPov(!driverPov);
  }
  function enterVehicle(v: DriveVehicle, quiet = false) {
    cancelSlideRide();
    if (elevator.phase !== 'idle' && !quiet) return;
    // Just arrived inside: the tap that brought him home doesn't bounce
    // him straight back into a car and down to the street
    if (!quiet && performance.now() < levelLockUntil) return;
    startCamBlend(0.4);
    biggsBlend =
      calmMotion
        ? null
        : {
            t: 0,
            dur: 0.32,
            fromPos: biggs.root.position.clone(),
            fromYaw: biggs.root.rotation.y,
            fromScale: biggs.root.scale.x,
            exitPos: null,
            exitYaw: 0,
          };
    driving = v;
    pendingRide = null;
    if (v.chauffeur) v.chauffeur.visible = true;
    cityWalk = false;
    chaseReady = false;
    driverPov = povMode === 'first-person';
    driverLookYaw = 0;
    driverLookPitch = 0;
    driverLookTargetYaw = 0;
    driverLookTargetPitch = 0;
    driverLookHeldUntil = 0;
    waypoints = [];
    steering = false;
    activityMode = 'walk';
    showroomFocusHoldTimer = 30;
    if (!biggsBlend) biggs.root.scale.setScalar(v.seat.scale);
    biggs.root.visible = !driverPov;
    syncInteriorVisibility();
    biggs.playClip('sitFloor', 0.25);
    startEngine();
    if (!quiet) {
      // Another car on the platform? Name it — he moves it himself before
      // he can ride down, nothing clears it for him
      const blocker = v.state.y > -10 ? platformOccupant(0, v) : null;
      options.onToast?.(
        blocker
          ? `${blocker.name} is on the platform — move it before you ride down`
          : `Chauffeur has the ${v.name} — pick where to drive`
      );
    }
    emitDriveHud(1, true);
    emitStateSnapshot(true);
    if (!navRoute) options.onOpenDestinationPicker?.();
  }
  function exitVehicle() {
    if (!driving) return;
    // Never mid-elevator: he'd be stranded in the shaft between floors
    if (elevatorBusy(elevator.phase)) return;
    // Mid auto-roll the car is moving with him in it; Cancel first
    if (pickupTrip?.vehicle === driving && pickupTrip.phase !== 'ready') return;
    if (Math.abs(driving.state.speed) >= 0.7) {
      options.onToast?.('Chauffeur is still rolling — wait for the stop');
      return;
    }
    const v = driving;
    if (v.chauffeur) v.chauffeur.visible = false;
    // Capture the in-car camera before anything changes: ease to the on-foot
    // follow in Nashville, or back onto the house framing in the garage
    if (v.state.y < -10 || isPerspectivePov()) startCamBlend(0.38);
    else startCamBlend(0.38, housePose({ pos: new THREE.Vector3(), quat: new THREE.Quaternion() }));
    const seatPos = biggs.root.position.clone();
    const seatYaw = biggs.root.rotation.y;
    const seatScale = biggs.root.scale.x;
    driving = null;
    driverPov = false;
    driverLookYaw = 0;
    driverLookPitch = 0;
    driverLookTargetYaw = 0;
    driverLookTargetPitch = 0;
    stopEngine();
    v.state.speed = 0;
    v.state.steer = 0;
    v.state.smoothThrottle = 0;
    v.state.yawRate = 0;
    v.state.longAccel = 0;
    v.group.rotation.x = 0;
    v.group.rotation.z = 0;
    v.wheels.forEach((wheel) => { wheel.group.rotation.y = 0; });
    if (v.steeringWheel) v.steeringWheel.rotation.z = 0;
    biggs.root.visible = true;
    if (calmMotion) biggs.root.scale.setScalar(1);
    // Step out on whichever side has room, facing the car
    const side = { x: Math.cos(v.state.yaw), z: -Math.sin(v.state.yaw) };
    const inCity = v.state.y < -10;
    // Step out somewhere genuinely open: beside the car first, then a ring
    // round it, so he never lands inside a wall, a car or the platform rails
    const candidates: { x: number; z: number }[] = [];
    for (const dist of [0.55, 0.95, 1.4]) {
      for (const sgn of [-1, 1]) {
        candidates.push({
          x: v.state.x + side.x * sgn * (v.spec.halfWidth + dist),
          z: v.state.z + side.z * sgn * (v.spec.halfWidth + dist),
        });
      }
    }
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      candidates.push({ x: v.state.x + Math.sin(a) * 2.1, z: v.state.z + Math.cos(a) * 2.1 });
    }
    const spot =
      candidates.find((sp) => {
        if (!inCity) return walkOpen('downstairs', sp.x, sp.z);
        // On foot he belongs on streets/sidewalks (or under the viaduct), never up on
        // the interstate — unless the car itself is parked on the deck
        const yAbove = v.state.y - CITY_STREET_Y;
        if (!isCityWalkable(sp.x, sp.z, -4.5) && !onHighwaySurface(sp.x, sp.z, yAbove, 0.3)) return false;
        // Same level as the car: never step out off a bridge or deck edge
        if (Math.abs(cityGroundY(sp.x, sp.z, yAbove) - CITY_STREET_Y - yAbove) > 0.62) return false;
        const solids = getCitySolidsNear(sp.x, sp.z);
        return !solids.some((r) => sp.x > r.x0 - 0.2 && sp.x < r.x1 + 0.2 && sp.z > r.z0 - 0.2 && sp.z < r.z1 + 0.2);
      }) ?? candidates[0];
    const clamped = inCity ? spot : nav.nearest('downstairs', spot.x, spot.z);
    cityWalk = inCity;
    chaseReady = false;
    streetOrbit.active = false;
    steering = false;
    waypoints = [];
    biggs.root.position.set(
      clamped.x,
      (inCity ? cityGroundY(clamped.x, clamped.z, v.state.y - CITY_STREET_Y) : v.state.y) + LOWER_Y,
      clamped.z
    );
    biggs.root.rotation.y = Math.atan2(v.state.x - clamped.x, v.state.z - clamped.z);
    // Ease out of the seat instead of teleporting beside the car — but only
    // when the seat is actually here. A seat left at another level would
    // drag him across the map; snap instead, full size, head on.
    const seatHere = seatPos.distanceTo(biggs.root.position) < 6;
    if (!calmMotion && seatHere) {
      biggsBlend = {
        t: 0,
        dur: 0.32,
        fromPos: seatPos,
        fromYaw: seatYaw,
        fromScale: seatScale,
        exitPos: biggs.root.position.clone(),
        exitYaw: biggs.root.rotation.y,
      };
    }
    if (calmMotion || !seatHere) {
      biggsBlend = null;
      biggs.root.scale.setScalar(1);
    }
    biggs.root.visible = !inCity || povMode !== 'first-person';
    if (!inCity || povMode !== 'first-person') biggs.setFirstPersonMode(false);
    syncInteriorVisibility();
    if (inCity) emitDriveHud(1, true);
    else options.onDriveHud?.(null);
    // Hand the house camera back clean: target on Biggs, no leftover clip
    // plane or disabled controls from the drive
    if (!inCity && povMode === 'third-person') {
      const dir = camera.position.clone().sub(controls.target);
      if (dir.lengthSq() < 0.01) dir.set(6, 7, 10);
      controls.target.set(clamped.x, LOWER_Y + 0.95, clamped.z);
      camera.position.copy(controls.target).add(dir);
      controls.enabled = true;
      setViewInside(false);
    }
    currentFloor = 'downstairs';
    activityMode = 'showroom';
    showroomFocusHoldTimer = 14;
    biggs.playClip('showroom', 0.3);
    if (!inCity) arriveInsideHouse();
    options.onToast?.(
      inCity
        ? `Chauffeur parked the ${v.name} — use the stick to walk around`
        : `Chauffeur parked the ${v.name} — Biggs is out`
    );
    emitStateSnapshot(true);
  }
  function placeVehicle(v: DriveVehicle, dt: number, throttle: number) {
    const { state } = v;
    v.group.position.set(state.x, state.y, state.z - DEEPER);
    v.group.rotation.y = state.yaw;
    // Body roll from actual lateral acceleration: turning right (yawRate < 0, speed > 0) leans gently left (rotation.z < 0)
    const latAccel = -(state.yawRate ?? 0) * state.speed;
    const targetRoll = THREE.MathUtils.clamp(-latAccel * 0.0045, -0.065, 0.065);
    v.group.rotation.z = THREE.MathUtils.damp(v.group.rotation.z, targetRoll, 7, dt);
    // Pitch from axle-to-axle bridge slope + longitudinal acceleration squat/dive
    const halfWb = v.spec.wheelbase * 0.5;
    const sinY = Math.sin(state.yaw);
    const cosY = Math.cos(state.yaw);
    let roadPitch = 0;
    if (state.y < -10) {
      const yAbove = state.y - CITY_STREET_Y;
      const frontY = cityGroundY(state.x + sinY * halfWb, state.z + cosY * halfWb, yAbove);
      const rearY = cityGroundY(state.x - sinY * halfWb, state.z - cosY * halfWb, yAbove);
      roadPitch = -Math.atan2(frontY - rearY, v.spec.wheelbase);
    }
    const accel = state.longAccel ?? throttle * v.spec.accel * 0.5;
    const accelPitch = THREE.MathUtils.clamp(-accel * 0.0022, -0.04, 0.05);
    v.group.rotation.x = THREE.MathUtils.damp(v.group.rotation.x, roadPitch + accelPitch, 8, dt);
    v.shade.position.set(state.x, state.y + 0.045, state.z - DEEPER);
    v.shade.rotation.y = state.yaw;
    v.wheels.forEach((wheel) => {
      wheel.spin += (state.speed * dt) / wheel.radius;
      wheel.group.rotation.order = 'YXZ';
      wheel.group.rotation.y = wheel.front ? -state.steer : 0;
      wheel.group.rotation.x = wheel.spin;
    });
    if (v.steeringWheel) v.steeringWheel.rotation.z = state.steer * 2.4;
    if (v.interior && v.interior.group.visible) {
      const inCity = state.y < -10;
      const topSpeed = inCity
        ? THREE.MathUtils.lerp(v.citySpec.maxSpeed, v.highwaySpec.maxSpeed, highwayBlend)
        : v.spec.maxSpeed;
      const speedRatio = THREE.MathUtils.clamp(Math.abs(state.speed) / Math.max(1, topSpeed), 0, 1);
      // The cluster wants signed mph (so R shows in reverse) and real rpm
      // (so the tach and shift lights move), not ratios
      const mph = state.speed * (inCity ? 2.24 : 6);
      const rpm = THREE.MathUtils.clamp(
        800 + speedRatio * 4600 + Math.max(0, throttle) * 1100 + Math.abs(state.speed) * 18,
        700,
        6800
      );
      const stationName = runtimeSync.isPlayingMusic ? runtimeSync.currentTrackTitle ?? 'WCLUB 717 FM' : null;
      const radioPlaying = Boolean(runtimeSync.isPlayingMusic);
      const timeSlot = liveSkySlot();
      const isNight = timeSlot === 'night' || timeSlot === 'sunset';
      v.interior.update({
        mph,
        rpm,
        stationName,
        stationDial: undefined,
        stationColor: undefined,
        radioPlaying,
        isNight,
        nav:
          navRoute && navProgress && driving === v
            ? {
                route: navRoute,
                instruction: navProgress.instruction,
                instructionIn: navProgress.instructionIn,
                remaining: navProgress.remaining,
                turn: navProgress.turn,
                x: state.x,
                z: state.z,
                y: state.y,
                yaw: state.yaw,
                cars: driveVehicles.map((o) => ({ name: o.name, x: o.state.x, z: o.state.z, y: o.state.y })),
              }
            : null,
      });
    }
    v.group.updateMatrixWorld();
  }

  function ensureDescentForCityRoute() {
    if (!driving || driving.state.y < -10) return;
    if (pickupTrip || autoMove || elevator.phase !== 'idle') return;
    const v = driving;
    if (onElevatorPlatform(v.state.x, v.state.z, -0.6)) {
      pickupTrip = { vehicle: v, phase: 'toPlatform', age: 0, status: 'Going down to Nashville…' };
      startDescent(v);
      emitStateSnapshot(true);
      return;
    }
    const blocker = platformOccupant(0, v);
    if (blocker) {
      options.onToast?.(`${blocker.name} is on the platform — move it first`);
      return;
    }
    pickupTrip = { vehicle: v, phase: 'toPlatform', age: 0, status: 'Going down to Nashville…' };
    queueAutoMoveSequence([
      makeJob(v, PLATFORM_SPOT, { driver: 'biggs', onDone: () => startDescent(v) }),
    ]);
    emitStateSnapshot(true);
  }

  function setNavDestination(id: string | null) {
    if (!id) {
      navRoute = null;
      navProgress = null;
      options.onToast?.('GPS route cleared');
      emitDriveHud(1, true);
      return;
    }
    const dest = NAV_DESTINATIONS.find((d) => d.id === id);
    if (!dest || (!driving && !cityWalk)) return;
    if (driving && driving.state.y >= -10 && dest.id === 'home') {
      options.onToast?.("You're already at the house");
      return;
    }
    const from = driving
      ? driving.state
      : { x: biggs.root.position.x, z: biggs.root.position.z, y: biggs.root.position.y };
    navRoute = planRoute(from, dest);
    navProgress = routeProgress(navRoute, from);
    if (navProgress.arrived) {
      navRoute = null;
      navProgress = null;
      options.onToast?.(`You're already at ${dest.name}`);
      emitDriveHud(1, true);
      return;
    }
    options.onToast?.(
      driving && driving.state.y >= -10
        ? `Heading to ${dest.name} — taking the garage elevator down`
        : `Chauffeur heading to ${dest.name} · ${navProgress.instruction}`
    );
    emitDriveHud(1, true);
    if (dest.id !== 'home') ensureDescentForCityRoute();
  }
  /** Free roam: route to wherever he tapped on the map (nearest street there) */
  function setNavWaypoint(at: [number, number] | null) {
    if (!at) {
      navRoute = null;
      navProgress = null;
      options.onToast?.('Waypoint cleared — free roam');
      emitDriveHud(1, true);
      return;
    }
    const from = driving
      ? driving.state
      : { x: biggs.root.position.x, z: biggs.root.position.z, y: biggs.root.position.y };
    navRoute = planRouteToPoint(from, at);
    navProgress = routeProgress(navRoute, from);
    options.onToast?.(
      driving && driving.state.y >= -10
        ? 'Heading to pin — taking the garage elevator down'
        : `Chauffeur heading to pin · ${navProgress.instruction}`
    );
    emitDriveHud(1, true);
    ensureDescentForCityRoute();
  }
  function updateNav(dt: number) {
    if (!navRoute || (!driving && !cityWalk)) return;
    navCheckAge += dt;
    if (navCheckAge < 0.5) return;
    navCheckAge = 0;
    const at = driving
      ? driving.state
      : { x: biggs.root.position.x, z: biggs.root.position.z, y: biggs.root.position.y };
    // Continuity: stay matched to the leg he was on, not a parallel leg
    navProgress = routeProgress(navRoute, at, navProgress?.travelled);
    if (navProgress.arrived && at.y < -10) {
      if (driving) chauffeurArrived = navRoute.destination.name;
      options.onToast?.(`You made it: ${navRoute.destination.name}`);
      navRoute = null;
      navProgress = null;
      emitDriveHud(1, true);
      return;
    }
    // Off the line: reroute from wherever he actually is
    if (navProgress.offRoute > 50 && at.y < -10) {
      navRoute = planRoute(at, navRoute.destination);
      navProgress = routeProgress(navRoute, at);
      options.onToast?.(`Rerouting · ${navProgress.instruction}`);
    }
  }
  let routeCacheFor: unknown = null;
  let routeCache: [number, number][] = [];
  const cachedRoutePoints = (route: typeof navRoute): [number, number][] => {
    if (route !== routeCacheFor) {
      routeCacheFor = route;
      routeCache = route ? route.points.map((pt) => [pt[0], pt[1]] as [number, number]) : [];
    }
    return routeCache;
  };
  function emitDriveHud(dt: number, force = false) {
    if (!options.onDriveHud) return;
    driveHudAge += dt;
    if (!force && driveHudAge < 0.15) return;
    driveHudAge = 0;
    // Always on (gameplay minimap, house + city): on foot at home it
    // reports Biggs so the house/grounds map tracks him too.
    const timeSlot = liveSkySlot();
    const at = driving
      ? driving.state
      : { x: biggs.root.position.x, z: biggs.root.position.z, y: biggs.root.position.y, yaw: biggs.root.rotation.y, speed: 0 };
    options.onDriveHud({
      carName: driving?.name ?? 'On foot',
      x: at.x,
      z: at.z,
      y: at.y,
      yaw: at.yaw,
      speedMph: driving ? Math.round(Math.abs(driving.state.speed) * (driving.state.y < -10 ? 2.24 : 6)) : 0,
      driverPov,
      inCity: at.y < -10,
      walking: !driving,
      waypoint: navRoute?.destination.id === 'waypoint' ? navRoute.destination.at : null,
      isNight: timeSlot === 'night' || timeSlot === 'sunset',
      destinationId: navRoute?.destination.id ?? null,
      destinationName: navRoute?.destination.name ?? null,
      destinationPin: navRoute ? [navRoute.destination.pin[0], navRoute.destination.pin[1]] : null,
      instruction: navProgress?.instruction ?? null,
      instructionIn: navProgress?.instructionIn ?? 0,
      remaining: navProgress?.remaining ?? 0,
      turn: navProgress?.turn ?? 0,
      routePoints: cachedRoutePoints(navRoute),
      cars: driveVehicles.map((v) => ({ name: v.name, x: v.state.x, z: v.state.z, y: v.state.y })),
    });
  }

  function updateDriving(dt: number) {
    // The garage door rolls up for a car coming or going, and shuts behind it
    const nearDoor = (c: DriveVehicle | null | undefined) =>
      !!c && Math.abs(c.state.x - TRUCK.x) < 3.4 && c.state.z > 0.2 && c.state.z < 11.4 && c.state.x < -5.9;
    const doorWanted = nearDoor(driving) || nearDoor(autoMove?.vehicle) ? 1 : 0;
    if (garageDoorAmount !== doorWanted) {
      garageDoorAmount = THREE.MathUtils.clamp(garageDoorAmount + (doorWanted ? dt : -dt) * 0.55, 0, 1);
      villa.studio.setGarageDoor(garageDoorAmount);
    }
    if (!driving) return;
    if (elevator.phase !== 'idle') return;
    // Auto-roll (hop-in roll, return roll, bay park): input locked, the
    // auto-move job moves the car and Biggs rides seated in it
    if (
      pickupTrip?.vehicle === driving &&
      (pickupTrip.phase === 'toPlatform' || pickupTrip.phase === 'returnToPlatform' || pickupTrip.phase === 'parkBay')
    ) {
      const { state, seat } = driving;
      const cos = Math.cos(state.yaw);
      const sin = Math.sin(state.yaw);
      biggs.root.position.set(
        state.x + seat.x * cos + seat.z * sin,
        state.y + seat.y,
        state.z - seat.x * sin + seat.z * cos
      );
      biggs.root.rotation.y = state.yaw;
      return;
    }
    // Chauffeur drives; Biggs rides. No player steering/throttle anywhere:
    // the chauffeur follows the GPS route, or waits for a destination.
    let steer = 0;
    let throttle = 0;
    let handbrake = false;
    if (driving.state.y < -10 && navRoute && navRoute.points.length > 1) {
      const pts = routeStatePoints(navRoute);
      let nearest = 0; let best = Infinity;
      for (let i = 0; i < pts.length; i++) {
        const d = Math.hypot(pts[i].x - driving.state.x, pts[i].z - driving.state.z);
        if (d < best) { best = d; nearest = i; }
      }
      let look = pts[pts.length - 1]; let acc = 0;
      for (let i = nearest; i < pts.length - 1; i++) {
        acc += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z);
        look = pts[i + 1];
        if (acc > 22) break;
      }
      const desired = Math.atan2(look.x - driving.state.x, look.z - driving.state.z);
      let diff = desired - driving.state.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      steer = THREE.MathUtils.clamp(-diff * 1.6, -1, 1); // steer>0 turns right = yaw decreases
      const remaining = navProgress?.remaining ?? acc;
      if (remaining < 10) {
        throttle = 0;
        handbrake = true;
      } else {
        throttle = remaining < 30 ? 0.18 : Math.abs(diff) > 0.9 ? 0.3 : 0.7;
      }
    } else if (driving.state.y < -10) {
      throttle = 0;
      handbrake = Math.abs(driving.state.speed) > 0.05; // smooth dead stop without ever reversing
    }
    // In Nashville the streets are real-size, so the car gets real speed;
    // round the house it stays gentle
    const inCity = driving.state.y < -10;
    // Interstate pace: top speed and accel ease up on the deck (or the
    // ground-level I-440) and back down on the exit ramp, so leaving the
    // highway never slams into a lower speed clamp. Steering lock in
    // stepVehicle is already speed-sensitive, so it stays stable up there.
    const yAboveStreet = driving.state.y - CITY_STREET_Y;
    const nearHwy = inCity ? nearestHighway(driving.state.x, driving.state.z, false) : null;
    const onHighway =
      inCity &&
      (isOnHighwayDeck(driving.state.x, driving.state.z, yAboveStreet) ||
        (!!nearHwy && !nearHwy.elevated && nearHwy.dist <= nearHwy.half && yAboveStreet < 2));
    highwayBlend = THREE.MathUtils.damp(highwayBlend, onHighway ? 1 : 0, 0.9, dt);
    if (inCity && highwayBlend >= 0.01) {
      driving.blendedSpec.maxSpeed = THREE.MathUtils.lerp(
        driving.citySpec.maxSpeed,
        driving.highwaySpec.maxSpeed,
        highwayBlend
      );
      driving.blendedSpec.accel = THREE.MathUtils.lerp(
        driving.citySpec.accel,
        driving.highwaySpec.accel,
        highwayBlend
      );
    }
    const spec = !inCity ? driving.spec : highwayBlend < 0.01 ? driving.citySpec : driving.blendedSpec;
    // Collect solids once per frame: city grid cells span 78m in each direction and other cars don't move during sub-steps
    drivingSolids.length = 0;
    if (inCity) {
      const nearby = getCitySolidsNear(driving.state.x, driving.state.z);
      for (let i = 0; i < nearby.length; i += 1) drivingSolids.push(nearby[i]);
      // Moving traffic nearby is solid too: it brakes for Biggs, and if
      // he still reaches it the collision push-out keeps bodies apart
      if (skyline) {
        for (const rect of skyline.trafficSolidsNear(driving.state.x, driving.state.z, yAboveStreet)) {
          drivingSolids.push(rect);
        }
      }
    } else {
      for (let i = 0; i < DRIVE_SOLIDS.length; i += 1) drivingSolids.push(DRIVE_SOLIDS[i]);
    }
    for (let i = 0; i < driveVehicles.length; i += 1) {
      const other = driveVehicles[i];
      if (other === driving) continue;
      if (Math.abs(other.state.y - driving.state.y) > 4) continue;
      const fx = Math.sin(other.state.yaw);
      const fz = Math.cos(other.state.yaw);
      const halfLen = other.spec.wheelbase / 2 + 0.5;
      for (const along of [-halfLen * 0.72, 0, halfLen * 0.72]) {
        const cx = other.state.x + fx * along;
        const cz = other.state.z + fz * along;
        const ext = other.spec.halfWidth + 0.12;
        drivingSolids.push({ x0: cx - ext, x1: cx + ext, z0: cz - ext, z1: cz + ext });
      }
    }
    driveInput.steer = steer;
    driveInput.throttle = throttle;
    driveInput.handbrake = handbrake;
    const area = inCity ? driving.cityBoundary : DRIVE_AREA;
    // Sub-step so a fast car can't jump a wall between frames
    const steps = Math.max(1, Math.ceil((Math.abs(driving.state.speed) * dt) / 0.35));
    const subDt = dt / steps;
    let bump = 0;
    for (let i = 0; i < steps; i += 1) {
      const prevX = driving.state.x;
      const prevZ = driving.state.z;
      stepVehicle(driving.state, spec, driveInput, subDt);
      bump = Math.max(bump, resolveVehicleCollision(driving.state, spec, drivingSolids, area));
      // Barrier containment on the viaduct: the street below is drivable, so
      // the boundary alone would happily let the car drive off the deck edge
      // and drop. Up here the car stays inside the route/ramp surface,
      // sliding along the barrier instead of falling off it.
      if (inCity && driving.state.y - CITY_STREET_Y > 3) {
        const yAbove = driving.state.y - CITY_STREET_Y;
        const inside = (x: number, z: number) => {
          const near = nearestHighway(x, z, true);
          return (
            !!near && near.dist <= near.half - spec.halfWidth * 0.55 && Math.abs(yAbove - near.y) < 3.5
          );
        };
        if (!inside(driving.state.x, driving.state.z)) {
          if (inside(driving.state.x, prevZ)) {
            driving.state.z = prevZ;
            driving.state.speed *= 0.985;
          } else if (inside(prevX, driving.state.z)) {
            driving.state.x = prevX;
            driving.state.speed *= 0.985;
          } else {
            driving.state.x = prevX;
            driving.state.z = prevZ;
            driving.state.speed *= 0.85;
          }
          bump = Math.max(bump, 0.6);
        }
      }
    }
    if (inCity) {
      // Follow the road up and over bridges/decks, smoothly damped with no
      // hard step snap; current height picks deck vs street underneath
      const groundY = cityGroundY(
        driving.state.x,
        driving.state.z,
        driving.state.y - CITY_STREET_Y
      );
      driving.state.y = THREE.MathUtils.damp(driving.state.y, groundY, 12, dt);
    }
    driveBumpCooldown -= dt;
    if (bump > 1.1 && driveBumpCooldown <= 0) {
      driveBumpCooldown = 0.45;
      options.onDriveBump?.();
    }
    placeVehicle(driving, dt, throttle);
    // Wedged against something with the stick pushed? Count it, so the
    // rescue prompt appears instead of leaving him stuck
    if (Math.abs(throttle) > 0.35 && Math.abs(driving.state.speed) < 0.25) driveStuckFor += dt;
    else driveStuckFor = Math.max(0, driveStuckFor - dt * 2);
    updateNav(dt);
    if (chauffeurArrived && Math.abs(driving.state.speed) < 0.65) {
      const destName = chauffeurArrived; chauffeurArrived = null;
      if (destName === 'Back to the house' && nearTunnelMouth()) returnHome();
      else { exitVehicle(); options.onToast?.(`Arrived at ${destName} — use the stick to walk around`); }
      return;
    }
    // Biggs rides passenger; the chauffeur has the wheel
    const { state, seat } = driving;
    const cos = Math.cos(state.yaw);
    const sin = Math.sin(state.yaw);
    biggs.root.position.set(
      state.x + seat.x * cos + seat.z * sin,
      state.y + seat.y,
      state.z - seat.x * sin + seat.z * cos
    );
    biggs.root.rotation.y = state.yaw;
    if (biggs.getCurrentClip() !== 'sitFloor') biggs.playClip('sitFloor', 0.2);
    updateEngine(throttle);
  }
  function frameDrivingCamera(dt: number) {
    // Free-range orbit: user put the camera here, it stays until recenter
    // (driving fast, it eases back behind the car after a few idle seconds)
    if (streetOrbit.active && !driverPov && elevator.phase === 'idle' && (driving || cityWalk)) {
      const t = streetOrbitTarget();
      if (
        driving &&
        Math.abs(driving.state.speed) > 3 &&
        performance.now() - streetOrbit.lastDragAt > 6000 &&
        !streetOrbit.dragging
      ) {
        const behind = driving.state.yaw + Math.PI;
        streetOrbit.yaw += shortestAngleDelta(streetOrbit.yaw, behind) * (1 - Math.exp(-1.6 * dt));
        if (Math.abs(shortestAngleDelta(streetOrbit.yaw, behind)) < 0.03) {
          streetOrbit.active = false;
          chaseReady = false;
        }
      }
      const inCity = t.y < -10;
      const dist = THREE.MathUtils.clamp(streetOrbit.dist, 3.5, inCity ? 28 : 16);
      let camX = t.x + Math.sin(streetOrbit.yaw) * Math.cos(streetOrbit.pitch) * dist;
      let camZ = t.z + Math.cos(streetOrbit.yaw) * Math.cos(streetOrbit.pitch) * dist;
      let camY = t.y + 1.1 + Math.sin(streetOrbit.pitch) * dist;
      // Pull in smoothly if a building is between camera and car (city)
      if (inCity) {
        for (let f = 0.25; f <= 1; f += 0.25) {
          const sx = t.x + (camX - t.x) * f;
          const sz = t.z + (camZ - t.z) * f;
          const solids = getCitySolidsNear(sx, sz);
          if (solids.some((r) => sx > r.x0 && sx < r.x1 && sz > r.z0 && sz < r.z1)) {
            const pull = Math.max(0.18, f - 0.25);
            camX = t.x + (camX - t.x) * pull;
            camZ = t.z + (camZ - t.z) * pull;
            camY = t.y + 1.1 + (camY - t.y - 1.1) * pull;
            break;
          }
        }
        camY = Math.max(camY, cityGroundY(camX, camZ, t.y - CITY_STREET_Y) + 0.55);
        // Orbiting a car up on the deck: never dip through the barrier/deck
        if (t.y - CITY_STREET_Y > 3) camY = Math.max(camY, t.y + 0.55);
      } else {
        camY = Math.max(camY, 0.45);
      }
      fpCamera.position.set(camX, camY, camZ);
      fpCamera.lookAt(t.x, t.y + 1.05, t.z);
      if (Math.abs(fpCamera.fov - 56) > 0.02) {
        fpCamera.fov = THREE.MathUtils.damp(fpCamera.fov, 56, 7, dt);
        fpCamera.updateProjectionMatrix();
      }
      fpCamera.updateMatrixWorld();
      return;
    }
    if (!driving && elevator.phase === 'idle' && !cityWalk) {
      // Landing back on the house framing after parking in the garage:
      // applyCamBlend() eases fpCamera onto its fixed target
      return;
    }
    // On foot in Nashville, or riding the elevator standing up: follow Biggs smoothly
    if (!driving) {
      const at = biggs.root.position;
      const yaw = biggs.root.rotation.y;
      const riding = elevator.phase !== 'idle';
      const targetBack = riding ? 11 : 5.2;
      const targetHeight = riding ? 3.4 : 2.6;
      const targetSideX = riding ? 3.5 : 0;
      chaseTargetLookOffset.set(Math.sin(yaw) * 6, 0.8, Math.cos(yaw) * 6);
      if (!chaseReady) {
        chaseYaw = yaw;
        chaseBack = targetBack;
        chaseHeight = targetHeight;
        chaseSideX = targetSideX;
        chaseLookOffset.copy(chaseTargetLookOffset);
        chaseReady = true;
      } else {
        chaseYaw += shortestAngleDelta(chaseYaw, yaw) * (1 - Math.exp(-5.5 * dt));
        chaseBack = THREE.MathUtils.damp(chaseBack, targetBack, 6, dt);
        chaseHeight = THREE.MathUtils.damp(chaseHeight, targetHeight, 6, dt);
        chaseSideX = THREE.MathUtils.damp(chaseSideX, targetSideX, 5, dt);
        chaseLookOffset.lerp(chaseTargetLookOffset, 1 - Math.exp(-10 * dt));
      }
      chasePos.set(
        at.x - Math.sin(chaseYaw) * chaseBack + chaseSideX,
        at.y + chaseHeight,
        at.z - Math.cos(chaseYaw) * chaseBack
      );
      chaseLook.set(
        at.x + chaseLookOffset.x,
        at.y + chaseLookOffset.y,
        at.z + chaseLookOffset.z
      );
      fpCamera.position.copy(chasePos);
      fpCamera.lookAt(chaseLook);
      if (Math.abs(fpCamera.fov - 56) > 0.02) {
        fpCamera.fov = THREE.MathUtils.damp(fpCamera.fov, 56, 7, dt);
        fpCamera.updateProjectionMatrix();
      }
      fpCamera.updateMatrixWorld();
      return;
    }
    const { state } = driving;
    const inCity = state.y < -10;
    const riding = elevator.phase !== 'idle';
    const topSpeed = inCity
      ? THREE.MathUtils.lerp(driving.citySpec.maxSpeed, driving.highwaySpec.maxSpeed, highwayBlend)
      : driving.spec.maxSpeed;
    const speedNorm = THREE.MathUtils.clamp(Math.abs(state.speed) / Math.max(1, topSpeed), 0, 1);

    // Interior Driver POV: locked inside the cockpit behind the wheel, looking out over the dash & hood
    if (driverPov && !riding) {
      const eye = driving.interior?.driverEye ?? {
        x: driving.seat.x,
        y: driving.seat.y + 0.85,
        z: driving.seat.z + 0.04,
      };
      // Gently re-center manual cabin look when driving forward after dragging
      if (!fpDragActive && performance.now() > driverLookHeldUntil && Math.abs(state.speed) > 0.6) {
        driverLookTargetYaw = THREE.MathUtils.damp(driverLookTargetYaw, 0, 3.2, dt);
        driverLookTargetPitch = THREE.MathUtils.damp(driverLookTargetPitch, 0, 3.2, dt);
      }
      driverLookYaw = THREE.MathUtils.damp(driverLookYaw, driverLookTargetYaw, 10, dt);
      driverLookPitch = THREE.MathUtils.damp(driverLookPitch, driverLookTargetPitch, 10, dt);
      // Subtle head glance into corners (turning right -> yawRate < 0 -> negative local yaw towards -X right)
      const turnGlance =
        state.speed < -0.2
          ? 0
          : THREE.MathUtils.clamp((state.yawRate ?? 0) * 0.09 - state.steer * 0.08, -0.18, 0.18);
      // Portrait phone: glance a touch toward the cabin centre so the radio
      // sits at the frame edge instead of off-screen
      const aspect = getAspect();
      const portraitGlance = aspect < 0.8 ? -0.07 * Math.min(1, (0.8 - aspect) / 0.35) : 0;
      const totalYaw = driverLookYaw + turnGlance + portraitGlance;
      const totalPitch = driverLookPitch - 0.055;

      driving.group.updateMatrixWorld();
      driverEyeWorld.set(eye.x, eye.y, eye.z).applyMatrix4(driving.group.matrixWorld);
      const cosP = Math.cos(totalPitch);
      driverLookLocal
        .set(
          eye.x + Math.sin(totalYaw) * cosP * 14,
          eye.y + Math.sin(totalPitch) * 14,
          eye.z + Math.cos(totalYaw) * cosP * 14
        )
        .applyMatrix4(driving.group.matrixWorld);

      fpCamera.position.copy(driverEyeWorld);
      fpCamera.lookAt(driverLookLocal);
      // 68° vertical is only ~35° across a portrait phone, which crops the
      // radio and mirror out. Widen by aspect toward ~54° across, capped so
      // it never goes fisheye; landscape keeps the original framing.
      const portraitFov =
        aspect < 1
          ? Math.min(92, 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(27)) / aspect)))
          : 0;
      const targetFov = Math.max(68 + speedNorm * (inCity ? 5.5 : 2), portraitFov + speedNorm * 2);
      if (Math.abs(fpCamera.fov - targetFov) > 0.02) {
        fpCamera.fov = THREE.MathUtils.damp(fpCamera.fov, targetFov, 6, dt);
        fpCamera.updateProjectionMatrix();
      }
      fpCamera.updateMatrixWorld();
      return;
    }

    // Continuous smooth garage blend (zero doorway pop) while preserving rear-wall clearance
    const garageX = smooth01((-5.4 - state.x) / 2.2);
    const garageZ = smooth01((9.2 - state.z) / 3.4);
    const targetGarageBlend = !riding && !inCity ? garageX * garageZ : 0;

    // On the interstate the chase cam pulls back and up a touch more
    const openBack = riding ? 13 : 6.1 + speedNorm * (inCity ? 1.55 : 0.75) + highwayBlend * 2.2;
    const garageBack = Math.min(openBack, Math.max(2.4, state.z + 0.35));
    const openHeight = riding ? 5.3 : 2.95 + speedNorm * (inCity ? 0.35 : 0.18) + highwayBlend * 0.5;
    const garageHeight = 2.32;
    const targetSideX = riding ? 4.5 : 0;

    // Look-into-turn offset along car right (-cos yaw, sin yaw) so turns open up smoothly
    const turnSignal =
      riding || state.speed < -0.2
        ? 0
        : THREE.MathUtils.clamp(-(state.yawRate ?? 0) * 0.45 + state.steer * (0.4 + speedNorm * 0.8), -1.2, 1.2);
    const targetTurnOffset = turnSignal * (0.65 + speedNorm * 1.45);
    const lookAhead = riding ? 14 : 2.8 + speedNorm * (inCity ? 6.5 : 2.2) + highwayBlend * 4;

    if (!chaseReady) {
      chaseYaw = state.yaw;
      chaseGarageBlend = targetGarageBlend;
      chaseBack = THREE.MathUtils.lerp(openBack, garageBack, chaseGarageBlend);
      chaseHeight = THREE.MathUtils.lerp(openHeight, garageHeight, chaseGarageBlend);
      chaseSideX = targetSideX;
      chaseTurnOffset = targetTurnOffset;
      chaseLookOffset.set(
        Math.sin(state.yaw) * lookAhead - Math.cos(state.yaw) * chaseTurnOffset,
        0.95 + speedNorm * 0.12,
        Math.cos(state.yaw) * lookAhead + Math.sin(state.yaw) * chaseTurnOffset
      );
      chaseReady = true;
    } else {
      chaseGarageBlend = THREE.MathUtils.damp(chaseGarageBlend, targetGarageBlend, 5.5, dt);
      const targetBack = THREE.MathUtils.lerp(openBack, garageBack, chaseGarageBlend);
      const targetHeight = THREE.MathUtils.lerp(openHeight, garageHeight, chaseGarageBlend);
      // Faster yaw alignment at speed, steady/gentle in reverse so reversing never flips the view
      const yawFollow = riding
        ? 4.2
        : state.speed < -0.2
          ? 1.2
          : state.speed > 0.2
            ? THREE.MathUtils.lerp(3.8, 6.8, speedNorm)
            : 2.4;
      chaseYaw += shortestAngleDelta(chaseYaw, state.yaw) * (1 - Math.exp(-yawFollow * dt));
      chaseBack = THREE.MathUtils.damp(chaseBack, targetBack, 6.5, dt);
      chaseHeight = THREE.MathUtils.damp(chaseHeight, targetHeight, 6.5, dt);
      chaseSideX = THREE.MathUtils.damp(chaseSideX, targetSideX, 4.5, dt);
      chaseTurnOffset = THREE.MathUtils.damp(chaseTurnOffset, targetTurnOffset, 7.5, dt);
      chaseTargetLookOffset.set(
        Math.sin(state.yaw) * lookAhead - Math.cos(state.yaw) * chaseTurnOffset,
        0.95 + speedNorm * 0.12,
        Math.cos(state.yaw) * lookAhead + Math.sin(state.yaw) * chaseTurnOffset
      );
      chaseLookOffset.lerp(chaseTargetLookOffset, 1 - Math.exp(-11 * dt));
    }

    // Anchor camera directly to the car along smoothed chaseYaw & chaseBack (zero rubber-band lag at speed)
    chasePos.set(
      state.x - Math.sin(chaseYaw) * chaseBack + chaseSideX,
      state.y + chaseHeight,
      state.z - Math.cos(chaseYaw) * chaseBack
    );
    if (chaseGarageBlend > 0.25 && !inCity) {
      // Keep the camera inside the garage volume, clear of walls and bench
      chasePos.x = THREE.MathUtils.clamp(chasePos.x, -11.35, -6.95);
      chasePos.z = THREE.MathUtils.clamp(chasePos.z, 0.35, 8.6);
      chasePos.y = Math.max(chasePos.y, state.y + 1.9);
    }
    chaseLook.set(
      state.x + chaseLookOffset.x,
      state.y + chaseLookOffset.y,
      state.z + chaseLookOffset.z
    );
    fpCamera.position.copy(chasePos);
    fpCamera.lookAt(chaseLook);

    // Subtle dynamic FOV widens smoothly with speed (56° at rest -> ~64° at Nashville top speed)
    const targetFov = riding ? 56 : 56 + speedNorm * (inCity ? 8 : 2.5) + highwayBlend * 3;
    if (Math.abs(fpCamera.fov - targetFov) > 0.02) {
      fpCamera.fov = THREE.MathUtils.damp(fpCamera.fov, targetFov, 6, dt);
      fpCamera.updateProjectionMatrix();
    }
    fpCamera.updateMatrixWorld();
  }

  for (const v of driveVehicles) {
    v.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.frustumCulled = false;
    });
  }
  // Interiors start hidden: only the driven car in driver POV shows one
  syncInteriorVisibility();

  /**
   * Warm up the city and car interiors while the house is being looked at, so
   * the first telescope / elevator / driver-POV frame doesn't compile ~9
   * programs and upload textures mid-transition. three's compile() traverses
   * every mesh whether it's visible or not (verified in r187), so the hidden
   * skyline and interiors warm up without ever flashing on screen. Idle-time
   * and chunked, so first paint and the opening seconds never wait on it.
   */
  let warmupTimer = 0;
  let warmupIdle = 0;
  let warmupTries = 0;
  const scheduleWarmup = (fn: () => void) => {
    const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number })
      .requestIdleCallback;
    if (idle) warmupIdle = idle(fn, { timeout: 2500 });
    else warmupTimer = window.setTimeout(fn, 900);
  };
  const warmUpCityAndInteriors = () => {
    if (isGlLost()) return;
    if (paused && warmupTries < 4) {
      warmupTries += 1;
      warmupTimer = window.setTimeout(() => scheduleWarmup(warmUpCityAndInteriors), 2000);
      return;
    }
    try {
      if (isGlLost()) return;
      void renderer.compileAsync(scene, fpCamera).catch(() => {});
      const textures = new Set<THREE.Texture>();
      const collect = (root: THREE.Object3D) =>
        root.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mat of mats) {
            if (!mat) continue;
            for (const value of Object.values(mat as unknown as Record<string, unknown>)) {
              if ((value as THREE.Texture)?.isTexture) textures.add(value as THREE.Texture);
            }
            const uniforms = (mat as THREE.ShaderMaterial).uniforms;
            if (uniforms) {
              for (const uniform of Object.values(uniforms)) {
                if ((uniform?.value as THREE.Texture)?.isTexture) textures.add(uniform.value as THREE.Texture);
              }
            }
          }
        });
      if (skyline) collect(skyline.group);
      for (const v of driveVehicles) if (v.interior) collect(v.interior.group);
      const queue = [...textures];
      const uploadChunk = () => {
        if (isGlLost()) return;
        for (let i = 0; i < 6 && queue.length > 0; i += 1) {
          if (isGlLost()) return;
          try {
            renderer.initTexture(queue.pop() as THREE.Texture);
          } catch {
            /* a texture that isn't ready yet uploads on first use instead */
          }
        }
        if (queue.length > 0) scheduleWarmup(uploadChunk);
      };
      scheduleWarmup(uploadChunk);
    } catch {
      /* warm-up is best-effort; first use still works without it */
    }
  };
  // Skip eager GPU shader/texture warmup on mobile and software GPUs so hidden city & car interiors never spike VRAM or trip context loss
  if (!isMobile && !isSoftwareGpu) {
    warmupTimer = window.setTimeout(() => scheduleWarmup(warmUpCityAndInteriors), 1200);
  }

  // Stagger secondary room textures: on mobile, museum photos load lazily only when entering/viewing the museum
  let museumPhotosRequested = false;
  const ensureMuseumPhotos = () => {
    if (museumPhotosRequested || disposed) return;
    museumPhotosRequested = true;
    villa.museum.hangPhotos();
  };
  let adSpacesTimer = 0;
  const photosTimer = window.setTimeout(() => {
    if (disposed) return;
    if (!isMobile) ensureMuseumPhotos();
    villa.jewelry.load();
    if (isMobile) {
      adSpacesTimer = window.setTimeout(() => {
        if (!disposed) villa.adSpaces.load();
      }, 2000);
    } else {
      villa.adSpaces.load();
    }
  }, isMobile ? 2500 : 3500);

  // He goes into the dark of the museum too
  lightAllForGallery(biggs.root, PERSON_IN_GALLERY);
  lightAllForGallery(heldFolder, PERSON_IN_GALLERY);

  // Fingers, laces and the like are too small for their shadows to be seen
  biggs.root.traverse((obj: any) => {
    if (!obj.isMesh || !obj.castShadow) return;
    if (!obj.geometry.boundingSphere) obj.geometry.computeBoundingSphere();
    if (obj.geometry.boundingSphere.radius < 0.035) obj.castShadow = false;
  });

  if (isMobile) {
    fpDetailLight.visible = false;
    // The big window panes don't need a second glossy layer
    scene.traverse((obj: any) => {
      if (obj.material?.isMeshPhysicalMaterial && obj.material.transparent) obj.material.clearcoat = 0;
    });
  }

  let sharp = false;
  let stillFor = 0;
  let slowFor = 0;
  let smoothFor = 0;
  let retries = 2;
  let lastTick = 0;
  let age = 0;
  const lastView = { x: 0, y: 0, z: 0, qx: 0, qy: 0, zoom: 0 };

  const applyRatio = () => {
    slowFor = 0;
    smoothFor = 0;
    renderer.setPixelRatio(sharp ? Math.max(STILL_STEPS[stillStep], RATIO_STEPS[quality]) : RATIO_STEPS[quality]);
  };

  const setQuality = (level: number) => {
    quality = level;
    applyRatio();
    saveQuality(level);
  };

  /** Keeps an eye on the real frame rate and moves the sharpness down (or back up) to suit. */
  const watchSpeed = (now: number) => {
    const gap = (now - lastTick) / 1000;
    lastTick = now;
    // Pictures are still arriving for the first while, and a long gap is a switched tab. A steady 30 a
    // second is fine: Low Power Mode holds every phone there, and a blurrier picture wouldn't speed it up.
    // The warm-up used to be 9s of ignoring plus 2.5s of proving it, so a phone that was struggling
    // cooked at full sharpness for ~11s before the first step down. 2.5s covers the opening texture
    // burst (long load gaps don't count toward it), and ~1s of sustained slow frames is proof enough;
    // a wrong step down still climbs back up below, and the saved level only ever moves one step.
    // Cap instead of ignore: sustained <4fps must still step down. One
    // tab-switch gap adds only 0.5 to slowFor, under the 0.6 threshold.
    const cappedGap = Math.min(gap, 0.25);
    if ((age += cappedGap) < 1.2) return;
    // Hard lag (under ~20fps) counts double so it reaches a step in ~0.3s;
    // 24-30fps counts half — a GPU-bound 30fps still steps down instead of
    // juddering at full sharpness forever, just more slowly.
    slowFor = cappedGap > 0.05 ? slowFor + cappedGap * 2 : cappedGap > 0.034 ? slowFor + cappedGap : Math.max(0, slowFor - cappedGap * 2); // capped-30fps phones never step down: blur wouldn't speed them
    smoothFor = cappedGap < 0.018 ? smoothFor + cappedGap : Math.max(0, smoothFor - cappedGap * 4);
    if (slowFor > 0.6) {
      if (sharp && stillStep < STILL_STEPS.length - 1) {
        stillStep += 1;
        applyRatio();
      } else if (!sharp && quality < RATIO_STEPS.length - 1) {
        setQuality(quality + 1);
      } else {
        slowFor = 0;
      }
    } else if (quality > 0 && retries > 0 && smoothFor > 8) {
      retries -= 1;
      setQuality(quality - 1);
    }
  };

  /** Tracks camera stillness for mobile idle power saving without thrashing framebuffer pixelRatio. */
  const updateSharpness = (cam: THREE.Object3D, frameSeconds: number) => {
    const { position: v, quaternion: q, zoom } = cam;
    const moved =
      Math.abs(v.x - lastView.x) + Math.abs(v.y - lastView.y) + Math.abs(v.z - lastView.z) > 0.004 ||
      Math.abs(q.x - lastView.qx) + Math.abs(q.y - lastView.qy) > 0.0008 ||
      Math.abs(zoom - lastView.zoom) > 0.002;
    lastView.x = v.x;
    lastView.y = v.y;
    lastView.z = v.z;
    lastView.qx = q.x;
    lastView.qy = q.y;
    lastView.zoom = zoom;
    stillFor = moved ? 0 : stillFor + frameSeconds;
  };

  /** Dynamic meshes that actually cast changing directional shadows (excludes camera-only orbit/transitions) */
  const isShadowCasterMoving = () => {
    if (cityWalk || (driving !== null && driving.state.y < -10)) return false;
    if (driving !== null) {
      return Math.abs(driving.state.speed) > 0.05 || (garageDoorAmount > 0.001 && garageDoorAmount < 0.999);
    }
    return (
      waypoints.length > 0 ||
      biggs.isReaching() ||
      pendingPickup !== null ||
      biggs.getCurrentClip() === 'dance' ||
      writing ||
      villa.mailbox.isMoving() ||
      act !== null ||
      slideRide !== null ||
      (seat !== null && seat.part !== 'sat') ||
      steering ||
      pressedKeys.size > 0
    );
  };

  /** Biggs is walking, reaching, dancing, busy with his hands, or camera is gliding */
  // Telescope/city-watching count via cityVisit, or traffic judders at half rate.
  // Plain POV standing still does NOT count: idle half-rate looks identical on a
  // still scene and was a steady heat source. Any input/motion restores full rate.
  const isActive = () =>
    Math.hypot(joystick.x, joystick.y) > 0.05 ||
    pressedKeys.size > 0 ||
    driving !== null ||
    cityWalk ||
    elevator.phase !== 'idle' ||
    cityVisit !== null ||
    camBlend !== null ||
    biggsBlend !== null ||
    isShadowCasterMoving() ||
    camTransition !== null ||
    portrait !== null;

  // =========================================================
  // JOYSTICK: walks him by hand, whichever way the screen is facing
  // =========================================================
  const steerForward = new THREE.Vector3();
  const steerFrom = new THREE.Vector3();
  /** Which way "up" on the stick is. It holds still while the view swings round under his thumb. */
  let steerYaw = 0;
  let steerStickAngle = 0;
  let steerYawHeld = false;
  /** Getting up, or on the stairs: he finishes that first */
  let steerWaiting = false;
  let steerBlockedFor = 0;

  function letGoOfJoystick() {
    joystick.x = 0;
    joystick.y = 0;
  }

  /** A live car footprint blocks walking; right-sized, not a big square */
  function walkBlockedByCar(x: number, z: number): boolean {
    for (const v of driveVehicles) {
      if (v.state.y < -10) continue;
      const fp = footprintOf(v.name, v.state);
      const dx = x - v.state.x;
      const dz = z - v.state.z;
      const fx = Math.sin(v.state.yaw);
      const fz = Math.cos(v.state.yaw);
      const along = dx * fx + dz * fz;
      const side = dx * fz - dz * fx;
      if (Math.abs(along) < fp.halfLength + 0.14 && Math.abs(side) < fp.halfWidth + 0.14) return true;
    }
    return false;
  }
  const walkOpen = (floor: NavFloor, x: number, z: number) =>
    nav.isOpen(floor, x, z) && (floor !== 'downstairs' || !walkBlockedByCar(x, z));

  /** Slides him along whatever is in the way. If he's up against something already, lets him step off it. */
  function slideTo(nextX: number, nextZ: number) {
    const { position: at } = biggs.root;
    const floor = floorUnder();
    const stuck = !walkOpen(floor, at.x, at.z);
    const edge = nav.bounds(floor);
    const x = THREE.MathUtils.clamp(nextX, edge.x0, edge.x1 - 0.05);
    const z = THREE.MathUtils.clamp(nextZ, edge.z0, edge.z1 - 0.05);
    if (stuck ? (x > 0.9 && floor !== 'roof') || walkOpen(floor, x, z) : walkOpen(floor, x, z)) {
      at.x = x;
      at.z = z;
    } else if (walkOpen(floor, x, at.z)) {
      at.x = x;
    } else if (walkOpen(floor, at.x, z)) {
      at.z = z;
    }
  }

  /** One step of the joystick. Goes round corners he only just catches, instead of stopping dead. */
  function steerStep(yaw: number, step: number) {
    const { position: at } = biggs.root;
    const floor = floorUnder();
    if (!walkOpen(floor, at.x, at.z)) {
      // Left leaning on something: ease him to the nearest clear floor
      const spot = nav.nearest(floor, at.x, at.z);
      const gap = Math.hypot(spot.x - at.x, spot.z - at.z);
      const t = gap > 0.001 ? Math.min(1, step / gap) : 1;
      at.x += (spot.x - at.x) * t;
      at.z += (spot.z - at.z) * t;
      return;
    }
    const edge = nav.bounds(floor);
    for (const bend of [0, 0.45, -0.45, 0.85, -0.85]) {
      const reach = step * Math.cos(bend);
      const x = THREE.MathUtils.clamp(at.x + Math.sin(yaw + bend) * reach, edge.x0, edge.x1 - 0.05);
      const z = THREE.MathUtils.clamp(at.z + Math.cos(yaw + bend) * reach, edge.z0, edge.z1 - 0.05);
      // Through his own eyes he stops a step short, or the wall fills the screen
      const ahead = povMode === 'first-person' ? 0.3 : 0;
      const clear = !ahead || walkOpen(floor, x + Math.sin(yaw + bend) * ahead, z + Math.cos(yaw + bend) * ahead);
      if (clear && walkOpen(floor, x, z)) {
        at.x = x;
        at.z = z;
        return;
      }
    }
    if (povMode !== 'first-person') slideTo(at.x + Math.sin(yaw) * step, at.z + Math.cos(yaw) * step);
  }

  /**
   * Pushed at the first step of a flight, from either end of it. Nothing happens just for being near. Through his own eyes
   * he's stopped a step short of what's in front of him, so it's that much further off.
   */
  function stepsAhead(yaw: number): Pick<NonNullable<typeof onSteps>, 'way' | 'at' | 'lane'> | null {
    const { x, z } = biggs.root.position;
    const north = -Math.cos(yaw);
    const short = povMode === 'first-person' ? 0.35 : 0;
    if (onRoof()) {
      const hatch = ROOF_STEPS.points[ROOF_STEPS.points.length - 1];
      return x < hatch.x + 0.1 + short && Math.abs(z - hatch.z) < 0.4 && Math.sin(yaw) < -0.7 ? { way: ROOF_STEPS, at: ROOF_STEPS.length, lane: 0 } : null;
    }
    const lane = x - sx;
    const onLane = THREE.MathUtils.clamp(lane, -STAIR_LANE, STAIR_LANE);
    if (currentFloor === 'downstairs') {
      const reached = HOUSE_STAIRS.points[0].z - z;
      return Math.abs(lane) < STAIRS.wide / 2 && reached > 0.08 && reached < 0.7 && north > 0.55 ? { way: HOUSE_STAIRS, at: reached, lane: onLane } : null;
    }
    if (currentFloor !== 'upstairs') return null;
    if (Math.abs(lane) < STAIRS.wide / 2 && z > stz - 0.75 && z < stz - 0.1 && north < -0.55) return { way: HOUSE_STAIRS, at: HOUSE_STAIRS.length, lane: onLane };
    const first = ROOF_STEPS.points[0];
    const reached = first.z - z;
    if (Math.abs(x - first.x) < 0.5 && reached > 0.03 - short && reached < 0.6 && north > 0.65) return { way: ROOF_STEPS, at: Math.max(0.01, reached), lane: 0 };
    return null;
  }

  /** Up or down, for as long as he's pushed that way, round any corners too. Let go and he stands on the step he's on. */
  function walkSteps(yaw: number, stick: number, push: number, dt: number) {
    if (!onSteps) return;
    const { root } = biggs;
    const { way } = onSteps;
    const { points, starts } = way;
    let leg = 0;
    while (leg < points.length - 2 && onSteps.at > starts[leg + 1]) leg += 1;
    const legEnd = leg < starts.length - 1 ? starts[leg + 1] : way.length;
    const alongLeg = (i: number) => {
      const dx = points[i + 1].x - points[i].x;
      const dz = points[i + 1].z - points[i].z;
      return (Math.sin(yaw) * dx + Math.cos(yaw) * dz) / Math.max(0.001, Math.hypot(dx, dz));
    };
    if (onSteps.heading === 0 || Math.abs(shortestAngleDelta(onSteps.stick, stick)) > 0.6) {
      let along = alongLeg(leg);
      // Near a corner, the way on the other side of it will do as well
      if (legEnd - onSteps.at < 1.2 && leg < points.length - 2 && Math.abs(alongLeg(leg + 1)) > Math.abs(along)) along = alongLeg(leg + 1);
      if (onSteps.at - starts[leg] < 1 && leg > 0 && Math.abs(alongLeg(leg - 1)) > Math.abs(along)) along = alongLeg(leg - 1);
      onSteps.heading = Math.abs(along) > 0.35 ? Math.sign(along) : 0;
      onSteps.stick = stick;
    }
    const { heading } = onSteps;
    const moving = heading !== 0;
    const wanted = moving ? (jogHeld() ? 2.35 : 1.55) * THREE.MathUtils.lerp(0.35, 1, THREE.MathUtils.smoothstep(push, 0.16, 0.85)) : 0;
    walkSpeedCurrent = THREE.MathUtils.damp(walkSpeedCurrent, wanted, 11, dt);
    onSteps.at += heading * walkSpeedCurrent * dt;
    // Pushed to the side he goes to that side of them
    if (way === HOUSE_STAIRS) onSteps.lane = THREE.MathUtils.clamp(onSteps.lane + Math.sin(yaw) * push * 1.1 * dt, -STAIR_LANE, STAIR_LANE);

    const at = THREE.MathUtils.clamp(onSteps.at, 0, way.length);
    leg = 0;
    while (leg < points.length - 2 && at > starts[leg + 1]) leg += 1;
    const t = (at - starts[leg]) / Math.max(0.001, (leg < starts.length - 1 ? starts[leg + 1] : way.length) - starts[leg]);
    steerFrom.lerpVectors(points[leg], points[leg + 1], t);
    steerFrom.x += onSteps.lane;
    const ease = 1 - Math.exp(-14 * dt);
    root.position.set(root.position.x + (steerFrom.x - root.position.x) * ease, steerFrom.y, root.position.z + (steerFrom.z - root.position.z) * ease);
    currentFloor = 'stairs';
    const flat = Math.abs(points[leg + 1].y - points[leg].y) < 0.1;
    if (moving) {
      const face = Math.atan2((points[leg + 1].x - points[leg].x) * heading, (points[leg + 1].z - points[leg].z) * heading);
      root.rotation.y += shortestAngleDelta(root.rotation.y, face) * Math.min(1, dt * 11);
      biggs.playClip(flat ? (walkSpeedCurrent > WALK_TOP + 0.45 ? 'jog' : 'walk') : 'climb', 0.2);
      biggs.setMotionHints(walkSpeedCurrent / 2.15, 0);
    } else {
      biggs.playClip('window', 0.28);
      biggs.setMotionHints(0, 0);
    }
    arrivalFacingY = root.rotation.y;

    if (onSteps.at > 0 && onSteps.at < way.length) return;
    // Off the end of them
    const top = onSteps.at >= way.length;
    onSteps = null;
    currentFloor = arrivalFloor = way === HOUSE_STAIRS && !top ? 'downstairs' : 'upstairs';
    activityMode = targetPose = activePose = currentFloor === 'downstairs' ? 'showroom' : 'window';
    if (way === ROOF_STEPS && top) {
      act = { set: 'roof', step: 2, t: 0, from: root.position.clone(), fromYaw: root.rotation.y, since: 0 };
      roofWalk = { route: [], then: 'stand' };
      if (povMode === 'third-person') triggerCameraPreset('roof-walk');
    }
    emitStateSnapshot(true);
  }

  /** Sat down: on the floor wherever he happened to be, or on a seat */
  let satDown = false;
  let seat: { spot: Seat; part: 'on' | 'sat' | 'off'; t: number; from: THREE.Vector3; fromYaw: number } | null = null;
  /** The one he's on his way over to */
  let seatNext: Seat | null = null;
  const seatAt = new THREE.Vector3();
  /** How far the close camera is from the stairs' rail */
  const railSpot = new THREE.Vector3();
  const railAway = () => {
    const { foot, end } = villa.stairRail;
    railSpot.subVectors(end, foot);
    const along = THREE.MathUtils.clamp(seatAt.subVectors(fpCamera.position, foot).dot(railSpot) / railSpot.lengthSq(), 0, 1);
    return railSpot.multiplyScalar(along).add(foot).distanceTo(fpCamera.position);
  };
  /** The seats he can get to, each with somewhere clear to get on it from */
  const seats = SEATS.flatMap((spot): Seat[] => {
    if (spot.act) return [spot];
    const from = nav.nearest(spot.floor, spot.from.x, spot.from.z);
    return Math.hypot(from.x - spot.from.x, from.z - spot.from.z) < 0.3 ? [{ ...spot, from }] : [];
  });

  function canSitHere(): boolean {
    return (
      (act === null || (roofWalk !== null && roofWalk.route.length === 0)) &&
      waypoints.length === 0 &&
      !actComing &&
      currentFloor !== 'stairs' &&
      onSteps === null &&
      !['sleep', 'lounge', 'work'].includes(activePose) &&
      !holdingFolder &&
      !fetchingFolder &&
      !holdingItemSpec &&
      !usingPhone &&
      !usingPc &&
      !activeAudioInteraction &&
      !pendingPickup &&
      !libraryVisit &&
      !globeVisit &&
      !portrait &&
      phoneWait === null &&
      pcWait === null &&
      mirrorWait === null &&
      !biggs.isReaching()
    );
  }

  /** The closest seat to him, if there's one a step or two away. It's only worked out again once he's moved */
  let nearFrom = { x: 99, z: 99, floor: 'roof' as NavFloor };
  let nearSeat: Seat | null = null;
  function seatNear(): Seat | null {
    const { x, z } = biggs.root.position;
    const floor = floorUnder();
    if (floor === nearFrom.floor && Math.hypot(x - nearFrom.x, z - nearFrom.z) < 0.08) return nearSeat;
    nearFrom = { x, z, floor };
    let closest = 1.25;
    nearSeat = null;
    seats.forEach((spot) => {
      const { x: mx, z: mz } = spot.middle ?? spot;
      const away = Math.hypot(mx - x, mz - z);
      if (spot.floor !== floor || away >= closest) return;
      closest = away;
      nearSeat = spot;
    });
    const spot = nearSeat as Seat | null;
    if (spot && !spot.act) {
      // Not one that's through a wall
      let far = 0;
      const route = nav.path(floor, { x, z }, spot.from);
      if (!route.length) far = Infinity;
      [{ x, z }, ...route].reduce((a, b) => {
        far += Math.hypot(b.x - a.x, b.z - a.z);
        return b;
      });
      if (far > 2.6) nearSeat = null;
    }
    return nearSeat;
  }

  /** The prompt floating over it already offers the same thing */
  const promptedSeat = () => {
    const act = seatNear()?.act;
    const to = promptMarker?.target.userData;
    if (!act || !to) return false;
    return act === 'roofSofa' ? to.villaLabel === 'Roof deck' : to.villaTo === act;
  };

  /** Over to a seat and onto it, from wherever he is */
  function goToSeat(spot: Seat) {
    if (spot.act === 'photos' || spot.act === 'videos') {
      const bench = prop(spot.act === 'photos' ? 'Photo gallery bench' : 'Video gallery bench');
      if (bench) interactWith(bench);
    } else if (spot.act === 'roofSofa') {
      goToRoof('sit');
    } else if (spot.act) {
      goToStudio(spot.act);
    } else {
      if (activeAudioInteraction) applyAudioInteraction(null);
      restoreTakenLockerBay();
      holdingItemSpec = null;
      holdingItemFlipped = false;
      inspectedItemLabel = null;
      highlightedLockerBayIndex = -1;
      biggs.setHeldGarment(null);
      if (spot.floor === 'roof') {
        if (!onRoof()) return;
        walkRoofTo(spot.from);
      } else {
        activityMode = targetPose = activePose = spot.floor === 'downstairs' ? 'showroom' : 'window';
        buildPathTo({
          floor: spot.floor,
          pos: new THREE.Vector3(spot.from.x, groundAt(spot.floor, spot.from.x, spot.from.z), spot.from.z),
          facingY: spot.yaw,
          clip: activityMode,
          label: spot.doing,
        });
      }
      seatNext = spot;
      emitStateSnapshot(true);
    }
  }

  function sitHere() {
    // Real seats only (sofa/chairs/benches/stools) — no sit-anywhere
    // floor/stairs/ledge option (Mike 2026-12-31).
    if (satDown || !canSitHere()) return;
    const spot = seatNear();
    if (spot) goToSeat(spot);
  }
  /** On a museum bench, in his bed, or still at the desk */
  const lyingBack = () =>
    act === null &&
    !seat &&
    waypoints.length === 0 &&
    (activePose === 'lounge' || activePose === 'sleep' || (activePose === 'work' && biggs.getCurrentClip() === 'work' && !usingPc && pcWait === null));
  function getUp() {
    if (lyingBack()) {
      const { x, z } = biggs.root.position;
      const spot = nav.nearest(floorUnder(), x, z);
      activityMode = targetPose = activePose = currentFloor === 'downstairs' ? 'showroom' : 'window';
      showroomFocusHoldTimer = 30;
      buildPathTo({
        floor: currentFloor === 'downstairs' ? 'downstairs' : 'upstairs',
        pos: new THREE.Vector3(spot.x, groundAt(floorUnder(), spot.x, spot.z), spot.z),
        facingY: biggs.root.rotation.y,
        clip: activityMode,
        label: 'Getting up',
      });
      emitStateSnapshot(true);
      return;
    }
    if (!satDown) return;
    showroomFocusHoldTimer = 30;
    activityMode = targetPose = activePose = currentFloor === 'downstairs' ? 'showroom' : 'window';
    arrivalClip = activityMode;
    biggs.playClip(arrivalClip, 0.5);
    if (seat) {
      if (seat.part === 'off') return;
      seat.part = 'off';
      seat.t = 0;
      seat.from.copy(biggs.root.position);
    } else satDown = false;
    emitStateSnapshot(true);
  }

  /** One frame of getting on or off a seat, or sitting on it */
  function updateSeat(dt: number) {
    const { root } = biggs;
    const stopped = waypoints.length === 0 && (!roofWalk || roofWalk.route.length === 0) && currentFloor !== 'stairs';
    // Stopped on the way there, so he's not going any more
    if (seatNext && stopped && Math.hypot(root.position.x - seatNext.from.x, root.position.z - seatNext.from.z) > 0.35) seatNext = null;
    if (seatNext && stopped) {
      seat = { spot: seatNext, part: 'on', t: 0, from: root.position.clone(), fromYaw: root.rotation.y };
      seatNext = null;
      satDown = true;
      arrivalClip = seat.spot.clip;
      biggs.playClip(arrivalClip, 0.5);
      // Through his own eyes, round he goes
      if (povMode === 'first-person' && !fpDragActive) fpTargetYaw += shortestAngleDelta(fpTargetYaw, seat.spot.yaw);
      emitStateSnapshot(true);
    }
    if (satDown) {
      // He won't wander off, and he's up again as soon as he does anything else
      showroomFocusHoldTimer = 30;
      const clip = biggs.getCurrentClip();
      if (!seat) satDown = clip === 'sitFloor';
      else if (seat.part === 'sat' && clip !== seat.spot.clip) getUp();
    }
    if (!seat || seat.part === 'sat') return;
    const { spot, part, from, fromYaw } = seat;
    seat.t = Math.min(1, seat.t + dt / (part === 'on' ? 0.75 : 0.5));
    const t = THREE.MathUtils.smoothstep(seat.t, 0, 1);
    if (part === 'on') seatAt.set(spot.x, spot.top - SEAT_HEIGHT[spot.clip], spot.z);
    else seatAt.set(spot.from.x, groundAt(spot.floor, spot.from.x, spot.from.z), spot.from.z);
    root.position.lerpVectors(from, seatAt, t);
    if (spot.clip !== 'lounge') root.position.y += 0.1 * 4 * seat.t * (1 - seat.t);
    if (part === 'on') root.rotation.y = fromYaw + shortestAngleDelta(fromYaw, spot.yaw) * Math.min(1, t * 1.5);
    arrivalFacingY = root.rotation.y;
    if (seat.t < 1) return;
    if (part === 'on') seat.part = 'sat';
    else {
      seat = null;
      satDown = false;
    }
    emitStateSnapshot(true);
  }

  /** He stops what he's doing and the joystick has him. */
  function startSteering() {
    const { position: at } = biggs.root;
    const inDiveBowl = act?.set === 'dive' && at.y < 1.85;
    const floor = (act ? STUDIO_SETS[act.set].fromLoft && !inDiveBowl : at.y > 1.85) ? 'upstairs' : 'downstairs';
    const settled = act !== null || activePose === 'sleep' || activePose === 'lounge' || activePose === 'work';
    if (activeAudioInteraction) applyAudioInteraction(null);
    releasePc();
    if (!holdingItemSpec) restoreTakenLockerBay();
    activityMode = floor === 'downstairs' ? 'showroom' : 'window';
    targetPose = activityMode;
    activePose = activityMode;
    const spot = inDiveBowl
      ? { x: -4.02, z: BOWL.z }
      : act
        ? { x: STUDIO_SETS[act.set].stand[0], z: STUDIO_SETS[act.set].stand[1] }
        : nav.nearest(floor, at.x, at.z);
    buildPathTo({
      floor,
      pos: new THREE.Vector3(spot.x, groundAt(floor, spot.x, spot.z), spot.z),
      facingY: biggs.root.rotation.y,
      clip: holdingItemSpec ? 'holdUp' : activityMode === 'window' ? 'window' : 'showroom',
      label: 'Walking around',
    });
    if (settled) {
      steerWaiting = true; // up off the bed, chair or prop first
    } else {
      waypoints = [];
    }
    takeTheStick();
  }

  function takeTheStick() {
    seatNext = null;
    tapRingAge = 9;
    steering = parked = true;
    steerYawHeld = false;
    steerBlockedFor = 0;
    watchDevice = false;
    if (povMode === 'third-person') {
      camTransition = null;
      frameDeviceIn = 0;
      if (!steerFramed) {
        steerFramed = true;
        if (camera.zoom < 1.9) thirdPersonZoomTarget = getAspect() < 0.8 ? 2.3 : 1.9;
      }
    }
    emitStateSnapshot(true);
  }

  function stopSteering() {
    steering = false;
    steerYawHeld = false;
    if (onSteps) onSteps.heading = 0;
    showroomFocusHoldTimer = 30; // stays where he was put for a while
    showroomWanderTimer = 0;
    if (waypoints.length > 0) return;
    arrivalFacingY = biggs.root.rotation.y;
    arrivalClip = holdingItemSpec ? 'holdUp' : currentFloor === 'upstairs' ? 'window' : 'showroom';
    biggs.playClip(arrivalClip, 0.28);
    emitStateSnapshot();
  }

  /**
   * Feet on real ground in Nashville: small steps and slopes ease, a drop
   * off a bridge, deck or podium falls with gravity and lands. He never
   * hovers at street height over the river or hangs in the air.
   */
  function settleCityGround(dt: number) {
    const at = biggs.root.position;
    const groundY = cityGroundY(at.x, at.z, at.y - LOWER_Y - CITY_STREET_Y) + LOWER_Y;
    if (at.y > groundY + 0.55) {
      cityFallSpeed += 22 * dt;
      at.y = Math.max(groundY, at.y - cityFallSpeed * dt);
      if (at.y <= groundY + 0.001) cityFallSpeed = 0;
    } else {
      cityFallSpeed = 0;
      at.y += (groundY - at.y) * Math.min(1, dt * 16);
      if (Math.abs(groundY - at.y) < 0.01) at.y = groundY;
    }
  }

  /** Moves him for this frame. False when he should carry on by himself. */
  function updateSteering(dt: number): boolean {
    if (slideRide) return true; // the chute has him
    if (driving || passengerRide?.phase === 'riding' || elevator.phase !== 'idle') return false;
    // Walking to his chosen car (or standing by it ready to hop in): the
    // stick doesn't wander him off — Cancel on the prompt is the way out.
    // In Nashville the walk to the car is driven from the city branch below.
    if (pickupTrip && (pickupTrip.phase === 'toCar' || pickupTrip.phase === 'ready')) return false;
    if (pickupTrip?.phase === 'toCityCar' && !cityWalk) return false;
    const push = Math.hypot(joystick.x, joystick.y);
    if (cityWalk) {
      // Chosen car in Nashville: he jogs to it himself, out of the tunnel
      // and along Riverfront Drive to its door (Cancel stops him)
      const autoWalk =
        pickupTrip?.phase === 'toCityCar' && pickupTrip.step === 'cityWalk' ? pickupTrip : null;
      let heading: number;
      let speed: number;
      if (autoWalk) {
        const target = autoWalk.walkPath?.[0];
        if (!target) return false;
        activityMode = 'walk';
        patrolTimer = 0;
        showroomFocusHoldTimer = 30;
        const dx = target.x - biggs.root.position.x;
        const dz = target.z - biggs.root.position.z;
        if (Math.hypot(dx, dz) < 0.35) {
          autoWalk.walkPath?.shift();
          return false;
        }
        heading = Math.atan2(dx, dz);
        speed = CITY_JOG_TOP;
      } else {
        // Loose in Nashville: free walk on the streets, same stick, chase camera
        if (push < 0.08) {
          if (steering) stopSteering();
          return false;
        }
        const stickAngle = Math.atan2(joystick.x, joystick.y);
        // Stick up walks away from the camera (fixed reference, so holding a
        // diagonal walks straight instead of spinning in place)
        const camYaw = Math.atan2(
          biggs.root.position.x - fpCamera.position.x,
          biggs.root.position.z - fpCamera.position.z
        );
        heading = camYaw - stickAngle;
        speed = (jogHeld() ? CITY_JOG_TOP : CITY_WALK_TOP) * THREE.MathUtils.lerp(0.55, 1, THREE.MathUtils.smoothstep(push, 0.08, 0.7));
      }
      steering = parked = true;
      waypoints = [];
      const walkFromX = biggs.root.position.x;
      const walkFromZ = biggs.root.position.z;
      const at = biggs.root.position;
      const tryMove = (nx: number, nz: number) => {
        // Streets and under the viaduct on foot, never up onto the
        // interstate; if he got out of a car parked on the deck he can walk
        // the deck/ramp back down, but he can't climb up from the street
        const yAbove = at.y - LOWER_Y - CITY_STREET_Y;
        // No climbing up the side of a bridge, deck or podium: the ground
        // there has to be within a stride of his feet. Stepping down off
        // an edge is allowed — gravity below brings him down, never floats.
        const destGround = cityGroundY(nx, nz, yAbove) - CITY_STREET_Y;
        const walkable =
          (isCityWalkable(nx, nz, -4.5) && destGround - yAbove < 0.62) ||
          (onHighwaySurface(at.x, at.z, yAbove, 0.3) &&
            onHighwaySurface(nx, nz, yAbove, 0.3) &&
            (yAbove > 3 || !isCityWalkable(at.x, at.z, -4.5)));
        if (!walkable) return false;
        const solids = getCitySolidsNear(nx, nz);
        if (solids.some((r) => nx > r.x0 - 0.25 && nx < r.x1 + 0.25 && nz > r.z0 - 0.25 && nz < r.z1 + 0.25)) return false;
        // Parked cars are solid at their real footprint, not a big square
        for (const v of driveVehicles) {
          if (v.state.y > -10) continue;
          const fp = footprintOf(v.name, v.state);
          const dx = nx - v.state.x;
          const dz = nz - v.state.z;
          const fx = Math.sin(v.state.yaw);
          const fz = Math.cos(v.state.yaw);
          if (Math.abs(dx * fx + dz * fz) < fp.halfLength + 0.14 && Math.abs(dx * fz - dz * fx) < fp.halfWidth + 0.14) return false;
        }
        at.x = nx;
        at.z = nz;
        return true;
      };
      // Slide round corners he only just catches, same as at the house.
      // Substepped, so jogging can't tunnel through a wall or off a bridge edge.
      const chunks = Math.max(1, Math.ceil((speed * dt) / 0.09));
      for (let c = 0; c < chunks; c++) {
        let moved = false;
        for (const bend of [0, 0.45, -0.45, 0.85, -0.85]) {
          const reach = (speed * dt * Math.cos(bend)) / chunks;
          if (tryMove(at.x + Math.sin(heading + bend) * reach, at.z + Math.cos(heading + bend) * reach)) {
            moved = true;
            break;
          }
        }
        if (!moved) {
          const dx = (Math.sin(heading) * speed * dt) / chunks;
          const dz = (Math.cos(heading) * speed * dt) / chunks;
          if (!tryMove(at.x + dx, at.z)) tryMove(at.x, at.z + dz);
        }
      }
      if (autoWalk) {
        const went = Math.hypot(biggs.root.position.x - walkFromX, biggs.root.position.z - walkFromZ);
        autoWalk.stuck = went < speed * dt * 0.25 ? (autoWalk.stuck ?? 0) + dt : 0;
      }
      settleCityGround(dt);
      const turn = shortestAngleDelta(biggs.root.rotation.y, heading) * Math.min(1, dt * 7);
      biggs.root.rotation.y += turn;
      arrivalFacingY = biggs.root.rotation.y;
      walkSpeedCurrent = speed;
      biggs.playClip(speed > CITY_WALK_TOP + 0.35 ? 'jog' : 'walk', 0.18);
      biggs.setMotionHints(speed / WALK_TOP, turn / Math.max(dt, 0.001));
      return true;
    }
    if (steerWaiting) {
      if (waypoints.length > 0 || actComing === 'roof') return false;
      steerWaiting = false;
    }
    if (push < 0.08) {
      if (steering) stopSteering();
      return false;
    }
    // Up off the seat first
    if (seat) {
      getUp();
      return false;
    }
    // Sent somewhere else by a tap: the stick still has him
    if (steering && (waypoints.length > 0 || (act && !roofWalk) || roofWalk?.route.length)) steering = false;
    if (!steering) {
      // Already climbing: he gets to the end of the stairs first
      const { x, y, z } = biggs.root.position;
      const midClimb = y > LOWER_Y + 0.05 && y < UPPER_Y - 0.05;
      const inStairwell = Math.abs(x - sx) < STAIRS.wide / 2 + 0.1 && !nav.isOpen(y > 1.85 ? 'upstairs' : 'downstairs', x, z);
      const comingOffRoof = y > UPPER_Y + 0.15 && act?.set !== 'dive';
      if (waypoints.length > 0 && (currentFloor === 'stairs' || midClimb || inStairwell || comingOffRoof)) return false;
      if (fpPendingEnter || biggs.isReaching()) return false;
      if (onSteps) {
        // Standing on a step: on from there
        if (activeAudioInteraction) applyAudioInteraction(null);
        cancelPendingPickup();
        releaseFolder();
        releasePhone();
        waypoints = [];
        takeTheStick();
      } else if (act?.set === 'roof') {
        if (act.step === 0) return false; // up the steps first
        // On his feet, and out on the roof with him
        if (activeAudioInteraction) applyAudioInteraction(null);
        cancelPendingPickup();
        releaseFolder();
        releasePhone();
        const { x, z } = biggs.root.position;
        if (Math.abs(z - ROOF_HATCH.z) < 0.3 && x > ROOF.steps.x - 0.1 && x < ROOF_HATCH.x - 0.02) {
          // Still between the rails at the top of the steps: he comes out by the way through them
          endAct();
          onSteps = { way: ROOF_STEPS, at: ROOF_STEPS.starts[2] + x - ROOF.steps.x, lane: 0, heading: 0, stick: 0 };
        } else standOnRoof();
        takeTheStick();
      } else {
        startSteering();
        if (steerWaiting) return false;
      }
    }

    // Second person: the view stays where it is and he turns in it
    if (povMode === 'second-person' && spOrbitFreeYaw === null && spWorldYawInitialized) spOrbitFreeYaw = spCurrentWorldYaw;

    // Up on the stick is away from you, whatever the view
    const stickAngle = Math.atan2(joystick.x, joystick.y);
    const turnedStick = Math.abs(shortestAngleDelta(steerStickAngle, stickAngle)) > 0.4;
    if (!steerYawHeld || turnedStick || !camTransition) {
      const cam = isPerspectivePov() ? fpCamera : camera;
      steerForward.set(0, 0, -1).applyQuaternion(cam.quaternion);
      if (Math.hypot(steerForward.x, steerForward.z) < 0.25) steerForward.set(0, 1, 0).applyQuaternion(cam.quaternion);
      // Up close it goes by the angle you're looking from, not by where a wall has pushed the camera to
      steerYaw =
        povMode === 'first-person'
          ? fpYawOffset
          : povMode === 'second-person' && spWorldYawInitialized
          ? spCurrentWorldYaw + Math.PI
          : Math.atan2(steerForward.x, steerForward.z);
      steerStickAngle = stickAngle;
      steerYawHeld = true;
    }
    const yaw = steerYaw - stickAngle;

    if (!onSteps) {
      const steps = stepsAhead(yaw);
      onSteps = steps && { ...steps, heading: 0, stick: stickAngle };
      if (steps?.way === ROOF_STEPS && onRoof()) {
        endAct();
        if (povMode === 'third-person') triggerCameraPreset('upstairs');
      }
    }

    // The camera behind him swings round as he turns, unless you're turning it yourself. The one in front holds still
    // while he walks, or he'd never get anywhere, and comes round to his face when he stops
    if (povMode === 'second-person' && closeSide === 'behind' && !freeLook && spOrbitFreeYaw !== null && !fpDragActive && performance.now() > userCamNavUntil) {
      // On the stairs it goes round the corner with them. Not when he's walking towards you
      const going = onSteps?.heading && joystick.y > 0 ? biggs.root.rotation.y : yaw;
      spOrbitFreeYaw += Math.sin(shortestAngleDelta(spOrbitFreeYaw, going + Math.PI)) * push * 2.1 * dt;
    }

    if (onSteps) {
      walkSteps(yaw, stickAngle, push, dt);
      return true;
    }

    const { root } = biggs;
    // A light push strolls, a full one is his normal walk — hold JOG (or Shift) and he jogs
    const top = jogHeld() ? JOG_TOP : WALK_TOP;
    const wanted = top * THREE.MathUtils.lerp(0.5, 1, THREE.MathUtils.smoothstep(push, 0.08, 0.7));
    // From rest he steps off at once instead of ramping up through a
    // slow first half-second; easing still smooths changes after that
    if (walkSpeedCurrent < wanted * 0.55) walkSpeedCurrent = wanted * 0.72;
    walkSpeedCurrent = THREE.MathUtils.damp(walkSpeedCurrent, wanted, jogHeld() ? 6.5 : 11, dt);
    steerFrom.copy(root.position);
    // Substepped so jogging never tunnels through furniture or walls
    const chunks = Math.max(1, Math.ceil((walkSpeedCurrent * dt) / 0.09));
    for (let c = 0; c < chunks; c++) steerStep(yaw, (walkSpeedCurrent * dt) / chunks);
    root.position.y = groundAt(floorUnder(), root.position.x, root.position.z);
    const went = Math.hypot(root.position.x - steerFrom.x, root.position.z - steerFrom.z) / Math.max(dt, 0.001);

    const facing = povMode === 'first-person' ? fpYawOffset : yaw;
    const turn = shortestAngleDelta(root.rotation.y, facing) * Math.min(1, dt * 11);
    root.rotation.y += turn;
    arrivalFacingY = root.rotation.y;

    // Up against a wall he stands rather than walking on the spot
    steerBlockedFor = went < 0.25 ? steerBlockedFor + dt : 0;
    if (steerBlockedFor > 0.15) {
      walkSpeedCurrent = 0.3;
      biggs.playClip(holdingItemSpec ? 'holdUp' : currentFloor === 'upstairs' ? 'window' : 'showroom', 0.25);
      biggs.setMotionHints(0, turn / Math.max(dt, 0.001));
    } else {
      biggs.playClip(walkSpeedCurrent > WALK_TOP + 0.45 ? 'jog' : 'walk', 0.18);
      biggs.setMotionHints(walkSpeedCurrent / WALK_TOP, turn / Math.max(dt, 0.001));
    }
    // Pushed up against the trap door on the roof: down he goes
    if (
      onRoof() &&
      !slideRide &&
      Math.hypot(root.position.x - TRAP_DOOR.x, root.position.z - TRAP_DOOR.z) < TRAP_DOOR.half + 0.24
    ) {
      startSlideRide();
    }
    // Run out from the museum walkway onto the tip of the diveboard: launch head-first into the cereal pit!
    if (
      currentFloor === 'upstairs' &&
      !act &&
      !slideRide &&
      Math.abs(root.position.x - DIVE.x) < 0.42 &&
      root.position.z > DIVE.tip - 0.42 &&
      Math.cos(yaw) > 0.2
    ) {
      launchDiveFromBoard();
    }
    return true;
  }

  /**
   * The house view goes along with him, from the angle it's at. By hand he stays in the middle. Sent somewhere with a
   * tap, he can walk about the picture, and it only moves to keep him in it.
   */
  function followSteering(dt: number) {
    if (povMode !== 'third-person' || camTransition || fpPendingEnter) return;
    const sent = (followWalk && (waypoints.length > 0 || Boolean(roofWalk?.route.length))) || (act?.set === 'swim' && Boolean(act.drifted));
    if (!steering && !sent) return;
    const { x, y, z } = biggs.root.position;
    let pace = 5;
    if (!steering) {
      promptVec.set(x, y + 0.95, z).project(camera);
      const out = Math.max(Math.abs(promptVec.x) - 0.45, Math.abs(promptVec.y) - 0.35);
      if (out <= 0) return;
      pace = Math.min(5, out * 9);
    }
    steerFrom.set(x, y + 0.95, z).sub(controls.target).multiplyScalar(1 - Math.exp(-pace * dt));
    controls.target.add(steerFrom);
    camera.position.add(steerFrom);
  }

  /** Inside the house, following him or turned by hand, the house view cuts away whatever's in front of him, like a doll's house */
  function openUpInFront(dt: number) {
    if (povMode !== 'third-person' || camTransition || camera.near <= 0 || !(steering || followWalk || houseTurned)) return;
    promptVec.copy(biggs.root.position).setY(biggs.root.position.y + 0.95);
    steerForward.set(0, 0, -1).applyQuaternion(camera.quaternion);
    const deep = steerFrom.subVectors(promptVec, camera.position).dot(steerForward);
    promptVec.project(camera);
    if (Math.abs(promptVec.x) > 1.1 || Math.abs(promptVec.y) > 1.1) return; // looking at something else
    camera.near = THREE.MathUtils.damp(camera.near, Math.max(0.01, deep - 1.9), 7, dt);
    camera.updateProjectionMatrix();
  }

  let shadowAge = 0;
  const updateShadows = (dt: number): boolean => {
    if (isSoftwareGpu) return false;
    const moving = isShadowCasterMoving();
    if (!moving && age >= 6) return false;
    shadowAge += dt;
    const every = moving
      ? isMobile
        ? quality >= 3
          ? 0.55
          : quality >= 2
          ? 0.4
          : quality >= 1
          ? 0.32
          : 0.24
        : 0.033
      : isMobile
      ? 0.35
      : 0.2;
    if (shadowAge < every) return false;
    shadowAge = 0;
    renderer.shadowMap.needsUpdate = true;
    return true;
  };

  /** Whether a TV in that room could be in the view */
  const tvInView = (room: TvRoom): boolean => {
    // The big screen's on from anywhere it can be seen: out back, up on the roof, or through the back windows
    if (room === 'yard') return isPerspectivePov() || yardInView();
    if (yardInView()) return false;
    if (room === 'cave') return studioInView() && villa.cornerTv.rooms.cave.visible;
    if (room === 'museum') return museumInView();
    if (room === 'loft') return isPerspectivePov() ? currentFloor === 'upstairs' && !inMuseum() && !onRoof() : controls.target.y > 3.3 && controls.target.y < 6.8 && !museumInView();
    return isPerspectivePov() ? currentFloor === 'downstairs' && !inStudio() : (controls.target.y < 3.25 || cutawayEnabled) && camera.position.z > -2.35;
  };

  // Screens that play the reel. It only runs while one of them is in sight
  const reelScreens = [
    { at: new THREE.Vector3(-2.12, 5.12, -3.55), inRoom: inMuseum, isShopTv: false },
    ...villa.cornerTv.screenQuads.map(({ center, room }) => ({ at: center, inRoom: () => tvInView(room), isShopTv: true })),
  ];
  const reelSpot = new THREE.Vector3();
  let reelCheck = 0;
  const updateReel = (cam: any, dt: number) => {
    reelCheck -= dt;
    if (reelCheck > 0) return;
    reelCheck = 0.4;
    let anyReelVisible = false;
    let anyShopTvVisible = false;
    for (let i = 0; i < reelScreens.length; i += 1) {
      const { at, inRoom, isShopTv } = reelScreens[i];
      if (isPerspectivePov() ? !inRoom() : camera.zoom < 1.15 || (isShopTv && !inRoom())) continue;
      reelSpot.copy(at).project(cam);
      const visible = Math.abs(reelSpot.x) < 1.2 && Math.abs(reelSpot.y) < 1.2 && reelSpot.z < 1;
      if (visible) {
        // The reel only decodes where it's actually shown: the museum screen,
        // or a shop TV that's on in W Club mode. In cable mode / TV off it was
        // decoding invisibly behind the YouTube picture — pure heat.
        if (!isShopTv || (shopTvPowered && shopTvWclub)) anyReelVisible = true;
        if (isShopTv) anyShopTvVisible = true;
      }
    }
    villa.videoReel.setPlaying(anyReelVisible);
    villa.cornerTv.setVisibleInView(anyShopTvVisible);
    if (anyShopTvVisible) villa.cornerTv.watch(0.4);
  };

  /** Draws one clean, sharp frame and crops it to a 4 by 5 post with the W Club name on it. */
  const takePhoto = async (): Promise<Blob | null> => {
    if (isGlLost() || paused) return null;
    const canvas = renderer.domElement;
    const cam = isPerspectivePov() ? fpCamera : camera;
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const extras = [...markers.map((m) => m.sprite), biggsRing, tapRing].filter((o) => o.visible);
    const usual = renderer.getPixelRatio();
    const out = document.createElement('canvas');
    out.width = 1080;
    out.height = 1350;
    const ctx = out.getContext('2d');
    if (!ctx) return null;
    extras.forEach((o) => (o.visible = false));
    biggs.setPlumbobVisible(false);
    villa.cornerTv.setWindow(-1); // the player isn't part of the scene, so its TV shows the still picture
    try {
      const cropW = Math.min(w, (h * 4) / 5);
      if (portrait?.ready) {
        // All of him in the middle of the picture, over the name along the bottom
        const cropH = (cropW * 5) / 4;
        const lensWas = { ...portraitLens };
        aimPortrait(portrait, { x: (w - cropW) / 2, y: Math.max(0, h - cropH) * 0.46 + cropH * 0.05, wide: cropW, tall: cropH * 0.86 }, 1);
        setPortraitLens(Math.max(PLAIN_NEAR, fpCamera.position.distanceTo(portraitAt) - PORTRAIT_CLEAR));
        Object.assign(portraitLens, lensWas);
      }
      if (isGlLost()) return null;
      const maxShotRatio = isSoftwareGpu ? 1 : isMobile ? 1.5 : 2;
      renderer.setPixelRatio(Math.min(maxShotRatio, Math.max(usual, 1080 / Math.max(1, cropW))));
      renderer.render(scene, cam);
      // The middle of the screen, as tall as a post allows
      const scale = canvas.width / w;
      const sw = cropW * scale;
      const sh = (sw * 5) / 4;
      ctx.drawImage(canvas, (canvas.width - sw) / 2, Math.max(0, (canvas.height - sh) * 0.46), sw, sh, 0, 0, 1080, 1350);
    } finally {
      extras.forEach((o) => (o.visible = true));
      biggs.setPlumbobVisible(!portrait?.ready);
      villa.cornerTv.setWindow(tvOn);
      if (!isGlLost()) {
        renderer.setPixelRatio(usual);
        if (portrait?.ready) framePortrait(0);
        renderer.render(scene, cam);
      }
    }
    await siteFonts();
    const shade = ctx.createLinearGradient(0, 1130, 0, 1350);
    shade.addColorStop(0, 'rgba(6,24,26,0)');
    shade.addColorStop(1, 'rgba(6,24,26,0.72)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 1130, 1080, 220);
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `800 52px ${HEADING}`;
    ctx.fillText('The W Club Biggs', 48, 1262);
    ctx.fillStyle = '#f4d482';
    ctx.font = `700 34px ${BODY}`;
    ctx.fillText('@thewclubbiggs', 48, 1310);
    return new Promise((resolve) =>
      out.toBlob(
        (blob) => {
          releaseCanvas(out);
          resolve(blob);
        },
        'image/jpeg',
        0.92
      )
    );
  };

  await yieldBuild();
  const mirrors = createMirrors(villa.mirrors, {
    renderer,
    scene,
    isMobile,
    tidy: () => {
      const icons = [...markers.map((m) => m.sprite), biggsRing, tapRing].filter((o) => o.visible);
      icons.forEach((o) => (o.visible = false));
      const headHidden = povMode === 'first-person';
      if (headHidden) biggs.setFirstPersonMode(false);
      biggs.setPlumbobVisible(false);
      // A mirror pass is a second full scene render: Nashville 62m below
      // contributes nothing readable in a 512px indoor reflection, so it
      // sits this pass out (the main view keeps it, unchanged)
      const skylineWasVisible = skyline?.group.visible ?? false;
      if (skyline) skyline.group.visible = false;
      return () => {
        if (headHidden) biggs.setFirstPersonMode(true);
        biggs.setPlumbobVisible(!portrait?.ready);
        icons.forEach((o) => (o.visible = true));
        if (skyline) skyline.group.visible = skylineWasVisible;
      };
    },
  });
  const updateMirrors = (cam: any, dt: number) => {
    if (!isWeakGpu && !contextLost && !paused) mirrors.update(cam, dt, isActive(), quality);
  };

  let skipFrame = false;
  const setPaused = (next: boolean) => {
    if (disposed || next === paused) return;
    paused = next;
    pressedKeys.clear();
    resetPointerState();
    letGoOfJoystick();
    sharp = false;
    stillFor = 0;
    if (paused) {
      if (engineNodes && engineCtx) engineNodes.gain.gain.setTargetAtTime(0, engineCtx.currentTime, 0.05);
      villa.videoReel.setPlaying(false);
      villa.cornerTv.setPaused(true);
      reelCheck = 0;
      stopLoop();
      // Free mirror & drawing-buffer memory while another full-screen view (e.g. Dress-Up) is on top
      mirrors.release();
      if (!contextLost && !docHidden && !renderer.getContext().isContextLost()) {
        renderer.setPixelRatio(isMobile ? 0.25 : 0.5);
        renderer.clear();
      }
    } else if (!isLoopHalted()) {
      villa.cornerTv.setPaused(false);
      renderer.setPixelRatio(RATIO_STEPS[quality]);
      clock.getDelta(); // skip the time spent paused
      animate();
    }
  };

  const animate = () => {
    if (!sceneBuildReady || isLoopHalted()) { loopRunning = false; return; }
    if (loopRunning && rafId) return;
    loopRunning = true;
    rafId = 0;
    if (!isSoftwareGpu) rafId = requestAnimationFrame(() => { rafId = 0; animate(); });
    if (renderer.getContext().isContextLost()) return;
    watchSpeed(performance.now());
    // Nothing going on: half the frames look the same and save battery and heat on a phone
    skipFrame =
      isMobile && !isSoftwareGpu && stillFor > 1.2 && !fpDragActive && !isActive() &&
      Math.hypot(joystick.x, joystick.y) < 0.05 && pressedKeys.size === 0 && !skipFrame;
    if (skipFrame) return;

    // Real frame time up to 100ms: the old 50ms cap meant a phone at
    // 10fps moved Biggs (and every animation) at HALF speed, 5fps at
    // quarter speed — "hard to get Biggs to move". Movement is
    // substepped in <=0.09m chunks, so a long frame can't tunnel him
    // through walls; it just covers the ground the frame really took.
    const dt = Math.min(clock.getDelta(), 0.1);
    const elapsed = clock.getElapsedTime();

    // You arrive outside, then on desktop the camera gently settles in behind him unless you already moved
    if (!settledIn && elapsed > 1.6) {
      settledIn = true;
      if (povMode === 'third-person' && !camTransition && waypoints.length === 0 && !holdingFolder && !act && !steering && activePointers.size === 0) {
        setView('behind');
      }
    }

    // 1. Update smooth orthographic camera transition & smooth 3rd-person zoom buttons
    if (camTransition) {
      camTransition.t = Math.min(1, camTransition.t + dt * (camTransition.speed ?? 2.1));
      const ease = 1 - Math.pow(1 - camTransition.t, 3);
      camera.position.lerpVectors(camTransition.startPos, camTransition.endPos, ease);
      controls.target.lerpVectors(camTransition.startTarget, camTransition.endTarget, ease);
      camera.zoom = THREE.MathUtils.lerp(camTransition.startZoom, camTransition.endZoom, ease);
      camera.updateProjectionMatrix();
      if (camTransition.t >= 1) {
        const cb = camTransition.onComplete;
        camTransition = null;
        cb?.();
      }
    } else if (thirdPersonZoomTarget !== null && povMode === 'third-person') {
      camera.zoom = THREE.MathUtils.damp(camera.zoom, thirdPersonZoomTarget, 8, dt);
      camera.updateProjectionMatrix();
      if (Math.abs(camera.zoom - thirdPersonZoomTarget) < 0.002) {
        camera.zoom = thirdPersonZoomTarget;
        camera.updateProjectionMatrix();
        thirdPersonZoomTarget = null;
      }
    }
    if (controls.enabled) {
      if (camTransition) turnLimits(null); // on its way to another view
      controls.update();
      if (!camTransition && povMode === 'third-person') {
        // Keep free-panning anchored around the villa compound so the house never flies offscreen
        const cx = THREE.MathUtils.clamp(controls.target.x, -9.5, 9.5);
        const cy = THREE.MathUtils.clamp(controls.target.y, 0.35, onRoof() ? 8.6 : 7.6);
        const cz = THREE.MathUtils.clamp(controls.target.z, -17 - PATIO, 8.5 + DEEPER);
        targetClampDelta.set(cx - controls.target.x, cy - controls.target.y, cz - controls.target.z);
        if (targetClampDelta.lengthSq() > 1e-8) {
          controls.target.add(targetClampDelta);
          camera.position.add(targetClampDelta);
        }
        if (camera.near > 0 && camera.zoom < Math.min(1.9, insideZoom * 0.96)) {
          setViewInside(false);
        }
      }
    }

    // 2. Auto-mode schedule
    if (activityMode === 'auto') {
      autoCycleTimer += dt;
      if (autoCycleTimer > 22) {
        autoCycleTimer = 0;
        autoCycleStep++;
        const desired = resolveAutoTarget();
        if (desired !== targetPose && waypoints.length === 0) {
          commandPose(desired);
        }
      }
    }

    // 3. Multi-floor waypoint navigation with smooth acceleration, ease-out braking & stride sync
    let frameTurnRate = 0;
    updateElevator(dt);
    updateAutoMove(dt);
    updatePickupTrip(dt);
    updateDriving(dt);
    updatePassengerRide(dt);
    // Watchdogs (Mike's phone test: floating, missing car, stuck, camera):
    // feet on the floor and full size whenever he's on foot downstairs,
    // and every car drawn whenever it's on his level
    // Level mismatch recovery: inside state at street height (or street
    // state at house height) can never persist — he lands at a known safe
    // spot with head, camera and controls, no reload needed
    if (!driving && elevator.phase === 'idle' && !biggsBlend) {
      if (!cityWalk && biggs.root.position.y < -10) {
        cancelStaleTransitions();
        endAct();
        seat = null;
        seatNext = null;
        satDown = false;
        currentFloor = 'downstairs';
        activityMode = targetPose = activePose = 'showroom';
        biggs.root.position.copy(OPEN_SPOT);
        biggs.root.rotation.y = 0.2;
        biggs.playClip('showroom', 0.3);
        arriveInsideHouse();
        controls.target.set(OPEN_SPOT.x, LOWER_Y + 0.95, OPEN_SPOT.z);
        camera.position.set(OPEN_SPOT.x + 4.6, LOWER_Y + 4.2, OPEN_SPOT.z + 7.6);
        camera.lookAt(controls.target);
        emitStateSnapshot(true);
      } else if (cityWalk && biggs.root.position.y > -10) {
        cancelStaleTransitions();
        const spot = toState(-6, 268);
        biggs.root.position.set(spot.x, CITY_STREET_Y + LOWER_Y, spot.z);
        biggs.root.scale.setScalar(1);
        biggs.root.visible = povMode !== 'first-person';
        if (povMode !== 'first-person') biggs.setFirstPersonMode(false);
        chaseReady = false;
        emitStateSnapshot(true);
      }
    }
    if (!driving && elevator.phase === 'idle' && !cityWalk && !act && !seat && !satDown && !slideRide && currentFloor === 'downstairs' && !biggsBlend) {
      const ground = groundAt('downstairs', biggs.root.position.x, biggs.root.position.z);
      if (Math.abs(biggs.root.position.y - ground) > 0.02) biggs.root.position.y = ground;
      if (Math.abs(biggs.root.scale.x - 1) > 0.01) biggs.root.scale.setScalar(1);
      if (!biggs.root.visible && povMode !== 'first-person') biggs.root.visible = true;
      // Head on whenever the camera isn't his eyes
      if (povMode !== 'first-person') biggs.setFirstPersonMode(false);
    }
    for (const v of driveVehicles) {
      if (!v.group.visible) v.group.visible = true;
    }
    updateSlideRide(dt);
    const steered = updateSteering(dt);
    if (cityWalk) {
      updateNav(dt);
      // Let go of the stick mid-drop and he still lands
      if (!steered && !driving && passengerRide?.phase !== 'riding' && elevator.phase === 'idle' && !biggsBlend) settleCityGround(dt);
    }
    if (steered) {
      showroomWanderTimer = 0;
    } else if (waypoints.length > 0) {
      const wp = waypoints[0];
      const pos = biggs.root.position;
      const dx = wp.x - pos.x;
      const dy = wp.y - pos.y;
      const dz = wp.z - pos.z;
      const dist = Math.hypot(dx, dy, dz);
      const maxSpeed = wp.isStair ? 1.55 : 2.15;
      const isFinalWp = waypoints.length === 1;
      const approachScale = isFinalWp
        ? Math.max(0.38, THREE.MathUtils.smoothstep(dist, 0.02, 0.48))
        : 1;
      const targetSpeed = maxSpeed * approachScale;
      walkSpeedCurrent = THREE.MathUtils.damp(walkSpeedCurrent, targetSpeed, 11, dt);
      const stepDist = walkSpeedCurrent * dt;

      if (wp.isStair || (pos.y > LOWER_Y + 0.25 && pos.y < UPPER_Y - 0.25)) {
        currentFloor = 'stairs';
        biggs.playClip('climb', 0.22);
      } else {
        currentFloor = pos.y > 1.85 ? 'upstairs' : 'downstairs';
        biggs.playClip('walk', 0.22);
      }

      const cornerThreshold = isFinalWp ? stepDist + 0.035 : Math.max(stepDist + 0.04, 0.16);
      if (dist <= cornerThreshold) {
        if (isFinalWp) {
          pos.set(wp.x, wp.y, wp.z);
        }
        waypoints.shift();
        if (waypoints.length === 0) {
          walkSpeedCurrent = 0;
          currentFloor = arrivalFloor;
          if (!pendingPickup) {
            biggs.playClip(arrivalClip, 0.34);
            if (arrivalClip === 'useRadio') {
              frameAudioInteraction();
            }
          } else {
            biggs.playClip(arrivalFloor === 'upstairs' ? 'window' : 'showroom', 0.24);
          }
          syncBiggsShoppingBag(false);
          emitStateSnapshot();
        }
      } else {
        pos.x += (dx / dist) * stepDist;
        pos.y += (dy / dist) * stepDist;
        pos.z += (dz / dist) * stepDist;
        // Up and down the stage's steps as he comes to them
        if (currentFloor === 'downstairs' && pos.z < OUTSIDE_Z) pos.y = groundAt('downstairs', pos.x, pos.z);

        const horizLen = Math.hypot(dx, dz);
        if (horizLen > 0.01) {
          const desiredYaw = Math.atan2(dx, dz);
          let diff = desiredYaw - biggs.root.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const prevYaw = biggs.root.rotation.y;
          biggs.root.rotation.y += diff * Math.min(1, dt * 9.5);
          frameTurnRate = (biggs.root.rotation.y - prevYaw) / Math.max(dt, 0.001);
        }
      }
      biggs.setMotionHints(walkSpeedCurrent / 2.15, frameTurnRate);
    } else {
      walkSpeedCurrent = THREE.MathUtils.damp(walkSpeedCurrent, 0, 14, dt);
      let diff = arrivalFacingY - biggs.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const prevYaw = biggs.root.rotation.y;
      biggs.root.rotation.y += diff * Math.min(1, dt * 8.2);
      frameTurnRate = (biggs.root.rotation.y - prevYaw) / Math.max(dt, 0.001);
      biggs.setMotionHints(0, frameTurnRate);

      // Trigger physical reach-and-grab once Biggs arrives and turns to face the item!
      if (pendingPickup && !pendingPickup.reachStarted && Math.abs(diff) < 0.28) {
        triggerPendingPickupReach(pendingPickup);
      }

      updatePhone(dt);
      updatePc(dt);
      updateFolder(dt);
      updateAct(dt, elapsed);
      if (squadBattleNext && Math.abs(diff) < 0.2) openSquadBattle();
      updateCardTrip(dt, diff);
      if (atSchedule && scheduleViewChanged && !fpPendingEnter) goToSchedule(schedulePart);
      if (atSchedule === 'coming' && waypoints.length === 0) {
        atSchedule = 'there';
        if (povMode === 'first-person') {
          const turn = arrivalFacingY - fpTargetYaw;
          fpTargetYaw += Math.atan2(Math.sin(turn), Math.cos(turn));
          fpTargetPitch = 0.02;
          if (schedulePart === 'map' && getAspect() < 0.8) {
            // Wide enough for the whole map, and down enough for the cities under it
            fpTargetFov = 78;
            fpTargetPitch = -0.13;
          }
        } else if (povMode === 'second-person') {
          fpTargetYaw = secondPersonYaw();
        }
      }
      if (holdingFolder) {
        if (writing) {
          // Held low and tipped back like a real clipboard, with the page turned to his own eyes
          bookingPad.group.position.set(0, -0.3, -0.08);
          bookingPad.group.rotation.set(0.85, Math.PI, 0);
          bookingPad.group.scale.setScalar(0.92);
          bookingPad.update(dt, elapsed);
        }
      }

      // At the mirror: a beat to face the glass, then the Dress-Up Game opens
      if (mirrorWait !== null) {
        if (mirrorWait === 0 && povMode === 'first-person') {
          const turn = arrivalFacingY - fpTargetYaw;
          fpTargetYaw += Math.atan2(Math.sin(turn), Math.cos(turn));
          fpTargetPitch = 0;
        } else if (mirrorWait === 0 && povMode === 'second-person') {
          fpTargetYaw = secondPersonYaw();
        }
        mirrorWait += dt;
        if (mirrorWait > 0.6) {
          mirrorWait = null;
          options.onMirrorReached?.(mirrorItem ?? holdingItemSpec?.itemId ?? null);
          mirrorItem = null;
        }
      }

      if (activityMode === 'walk' && !driving && !cityWalk && !pickupTrip) {
        patrolTimer += dt;
        if (patrolTimer > 3.2) {
          patrolTimer = 0;
          patrolIndex = (patrolIndex + 1) % PATROL_STOPS.length;
          const nextStop = PATROL_STOPS[patrolIndex];
          buildPathTo({ ...nextStop, label: 'Walking around the villa' });
        }
      } else if (
        activityMode === 'showroom' &&
        !driving &&
        !cityWalk &&
        !pickupTrip &&
        !portrait &&
        currentFloor === 'downstairs' &&
        !inStudio() &&
        !inYard() &&
        !holdingItemSpec &&
        !holdingFolder &&
        !pendingPickup &&
        !biggs.isReaching() &&
        !usingPhone &&
        !activeAudioInteraction &&
        !runtimeSync.isPlayingMusic &&
        povMode !== 'first-person'
      ) {
        if (showroomFocusHoldTimer > 0) {
          showroomFocusHoldTimer = Math.max(0, showroomFocusHoldTimer - dt);
        } else {
          showroomWanderTimer += dt;
          if (showroomWanderTimer > 5.8) {
            showroomWanderTimer = 0;
            commandShowroomStop((showroomStopIndex + 1) % SHOWROOM_SHOP_STOPS.length);
          }
        }
      }
    }

    // Through the back door either way, the view goes round to the side he's on
    if (inYard() !== wasInYard) {
      wasInYard = !wasInYard;
      const behind = camera.position.z < controls.target.z;
      if (povMode === 'third-person' && !camTransition && behind !== wasInYard) {
        triggerCameraPreset(houseView());
      }
      emitStateSnapshot();
    }

    followSteering(dt);
    openUpInFront(dt);

    // 3b. Gentle motion on illuminated Glass Locker bays & padded rolling Merch Rack
    if (villa.lockerBays.length > 0) {
      villa.lockerBays.forEach((bay) => {
        const isHighlighted = bay.index === highlightedLockerBayIndex && activityMode === 'showroom';
        const targetEmissive = isHighlighted ? 2.6 + Math.sin(elapsed * 4.5) * 0.45 : 1.35;
        bay.accentMat.emissiveIntensity = THREE.MathUtils.lerp(
          bay.accentMat.emissiveIntensity,
          targetEmissive,
          Math.min(1, dt * 7)
        );
        bay.garmentMesh.rotation.y = Math.sin(elapsed * 1.4 + bay.index * 0.9) * (isHighlighted ? 0.14 : 0.04);
      });
    }
    villa.merchRack.update(elapsed);
    // Its clothes are only fetched once someone's up there to see them
    if (currentFloor !== 'downstairs') {
      villa.closet.rail.load();
      villa.closet.rail.update(elapsed);
    }
    updateReading(dt);
    updateGlobe(dt);
    updateSeat(dt);
    updatePortrait(dt);
    villa.shopClock.update(dt);
    // Following him down the stairs, the camera passes right by the end of the rail
    villa.stairRail.group.visible = povMode !== 'second-person' || railAway() > 0.8;
    villa.scheduleWall.update(dt);
    villa.studio.update(dt, elapsed, cutawayEnabled || studioInView());
    villa.funSlide.update(dt, elapsed);
    villa.cornerTv.rooms.cave.visible = act?.set !== 'cave'; // the game's on it while he's playing
    villa.backyard.patio.update(elapsed, yardInView());
    if (cardTrip && !atSchedule) endCardTrip(); // he's been sent somewhere else
    biggs.setHandItem(inHand());
    villa.audioProps.update(elapsed, runtimeSync.isPlayingMusic);
    villa.mailbox.update(dt);
    villa.bitcoinBoard.update(elapsed);
    villa.iceStatue.update(dt, elapsed);
    // The pet bird lives outside: it only follows Biggs while he's out on
    // the property (yard, patio, driveway, roof), never indoors or in town.
    // Bird lives at the property: no update cost while Biggs is in Nashville
    if (biggs.root.position.y > -10) villa.petBird.update(
      dt,
      elapsed,
      biggs.root.position,
      !driving &&
        biggs.root.position.x > -13 &&
        biggs.root.position.x < 10.5 &&
        biggs.root.position.z > -32 &&
        biggs.root.position.z < 13.5 &&
        (biggs.root.position.z < -3.8 || biggs.root.position.z > 7.7 || biggs.root.position.y > 6.4)
    );
    emitDriveHud(dt); // gameplay minimap tracks him in the house too
    villa.entryHall.update(dt, biggs.root.position.y < 1.85 ? Math.hypot(biggs.root.position.x - FRONT_DOOR.x, biggs.root.position.z - FRONT_DOOR.z) : 99);
    if (mailboxOpens !== null) {
      mailboxOpens -= dt;
      if (mailboxOpens <= 0) {
        mailboxOpens = null;
        options.onOpenPage?.('newsletter');
      }
    }

    // 3c. Automatic beat-synced dancing whenever website music is playing!
    const fpManualWalking =
      povMode === 'first-person' &&
      (pressedKeys.has('KeyW') ||
        pressedKeys.has('ArrowUp') ||
        pressedKeys.has('KeyS') ||
        pressedKeys.has('ArrowDown'));
    const canAutoDance =
      !driving &&
      runtimeSync.isPlayingMusic &&
      waypoints.length === 0 &&
      !act &&
      !actComing &&
      !satDown &&
      !portrait &&
      !fpManualWalking &&
      !steering &&
      !holdingItemSpec &&
      !holdingFolder &&
      !libraryVisit &&
      !globeVisit &&
      !pendingPickup &&
      !biggs.isReaching() &&
      !usingPhone &&
      !activeAudioInteraction &&
      activePose !== 'sleep' &&
      activePose !== 'lounge' &&
      activePose !== 'work';

    if (canAutoDance && biggs.getCurrentClip() !== 'dance') {
      biggs.playClip('dance', 0.34);
    } else if (!canAutoDance && biggs.getCurrentClip() === 'dance' && waypoints.length === 0 && !fpManualWalking && !steering && !act) {
      biggs.playClip(arrivalClip, 0.34);
    }

    // 4. Advance AnimationMixer & secondary motion (with live music rhythm for hands!)
    biggs.mixer.update(dt);
    if (activeAudioInteraction === 'ipod') {
      if (isPerspectivePov()) {
        ipodViewer.copy(fpCamera.position);
      } else {
        biggs.ipodFace.getWorldPosition(ipodViewer).addScaledVector(deviceViewFrom('ipod'), 5);
      }
      biggs.showIpodTo(ipodViewer);
    }
    biggs.updateSecondaryMotion(
      elapsed,
      biggs.getCurrentClip() === 'sleep' && waypoints.length === 0,
      dt,
      runtimeSync.isPlayingMusic
    );

    // 4b. Sync Perspective Camera for Full 360° 1st-Person POV & 2nd-Person Orbit POV
    povPanOffset.lerp(povPanTarget, 1 - Math.exp(-9 * dt));
    fpDolly = THREE.MathUtils.damp(fpDolly, fpTargetDolly, 9, dt);
    spOrbitDist = THREE.MathUtils.damp(spOrbitDist, spTargetOrbitDist, 8, dt);

    if (povMode === 'first-person') {
      // Smooth keyboard 360° turning (A/D or Left/Right when not inspecting clothing) & W/S roaming
      const turnSpeed = 1.65;
      if (pressedKeys.has('KeyA') || (!holdingItemSpec && pressedKeys.has('ArrowLeft'))) {
        userLookedDuringWalk = true;
        fpTargetYaw += turnSpeed * dt;
      }
      if (pressedKeys.has('KeyD') || (!holdingItemSpec && pressedKeys.has('ArrowRight'))) {
        userLookedDuringWalk = true;
        fpTargetYaw -= turnSpeed * dt;
      }

      // Gently look where he's walking only if the user hasn't manually looked around
      if (waypoints.length > 0 && !userLookedDuringWalk) fpFollow = 0.8;
      if (fpDragActive || userLookedDuringWalk) fpFollow = 0;
      if (fpFollow > 0) {
        fpFollow -= dt;
        const turn = biggs.root.rotation.y - fpTargetYaw;
        fpTargetYaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 2.5);
      }
      fpYawOffset = THREE.MathUtils.damp(fpYawOffset, fpTargetYaw, 10, dt);
      fpPitchOffset = THREE.MathUtils.damp(fpPitchOffset, fpTargetPitch, 10, dt);

      const moveFwd =
        (pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp') ? 1 : 0) -
        (pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown') ? 1 : 0);
      if (moveFwd !== 0 && seat) getUp();
      else if (moveFwd !== 0 && act?.set === 'roof' && onRoof()) standOnRoof();
      else if (moveFwd !== 0 && act) leaveStudioSet();
      // House roaming only: in Nashville the joystick path owns walking,
      // with city collision and ground height (this branch would clamp him
      // to house bounds and snap him to the house floor)
      if (moveFwd !== 0 && waypoints.length === 0 && !steering && !onSteps && !seat && !cityWalk && !driving) {
        seatNext = null;
        if (roofWalk) roofWalk.route = [];
        const roamTop = jogHeld() ? JOG_TOP : WALK_TOP;
        const walkStep = moveFwd * roamTop * dt;
        const chunks = Math.max(1, Math.ceil(Math.abs(walkStep) / 0.09));
        for (let c = 0; c < chunks; c++) {
          slideTo(
            biggs.root.position.x + (Math.sin(fpYawOffset) * walkStep) / chunks,
            biggs.root.position.z + (Math.cos(fpYawOffset) * walkStep) / chunks
          );
        }
        if (currentFloor !== 'stairs') biggs.root.position.y = groundAt(floorUnder(), biggs.root.position.x, biggs.root.position.z);
        biggs.playClip(jogHeld() ? 'jog' : 'walk', 0.18);
        biggs.setMotionHints(roamTop / WALK_TOP, 0);
        if (
          onRoof() &&
          !slideRide &&
          Math.hypot(biggs.root.position.x - TRAP_DOOR.x, biggs.root.position.z - TRAP_DOOR.z) < TRAP_DOOR.half + 0.24
        ) {
          startSlideRide();
        }
      } else if (waypoints.length === 0 && (!act || (roofWalk && roofWalk.route.length === 0)) && !steering && biggs.getCurrentClip() === 'walk') {
        biggs.playClip(currentFloor === 'upstairs' ? 'window' : 'showroom', 0.25);
      }

      // Compute unrestricted 360° spherical look direction from world eye anchor + organic breath/beat micro-bob
      biggs.getEyeWorldAnchor(fpEyePos, fpEyeTarget);

      // Look down at what he's using, close enough to read it
      const device = watchDevice ? deviceInUse() : null;
      if (device) {
        device.screen.getWorldPosition(devicePos);
        // The dial sits low and upright, so he leans in to read it
        if (device.kind === 'radio') fpEyePos.copy(devicePos).addScaledVector(deviceViewFrom('radio'), 0.62);
        devicePos.sub(fpEyePos);
        const away = Math.max(0.1, devicePos.length());
        const turn = Math.atan2(devicePos.x, devicePos.z) - fpTargetYaw;
        fpTargetYaw += Math.atan2(Math.sin(turn), Math.cos(turn));
        fpTargetPitch = THREE.MathUtils.clamp(
          Math.asin(devicePos.y / away) - (audioWidgetOpen && getAspect() < 0.8 ? 0.1 : 0),
          -1.22,
          1.18
        );
        const half = device.width / (1.1 * away) / fpCamera.aspect;
        fpTargetFov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(Math.atan(half)) * 2, 22, 66);
        deviceFramed = true;
      } else if (deviceFramed) {
        deviceFramed = false;
        fpTargetFov = holdingItemSpec ? 56 : 66;
        if (watchDevice) fpTargetPitch = -0.04;
      }
      const fpBobY = moveFwd !== 0 || (steering && walkSpeedCurrent > 0.4) ? Math.abs(Math.sin(elapsed * 6.4)) * 0.014 : 0;
      fpEyePos.y += fpBobY;

      const cosPitch = Math.cos(fpPitchOffset);
      fpLookDir
        .set(
          Math.sin(fpYawOffset) * cosPitch,
          Math.sin(fpPitchOffset),
          Math.cos(fpYawOffset) * cosPitch
        )
        .normalize();

      fpEyePos.add(povPanOffset);
      // His face stays out of the back wall, unless he's in its doorway or past it
      if (biggs.root.position.z > -3.42) fpEyePos.z = Math.max(fpEyePos.z, -3.55);

      fpCamera.position.lerp(fpEyePos, 1 - Math.exp(-14 * dt));
      fpEyeTarget.copy(fpCamera.position).addScaledVector(fpLookDir, 2.5);
      fpCamera.lookAt(fpEyeTarget);
      if (libraryVisit === 'now' && povBeforeReading) lookAtPage(dt);

      // Warm near-field inspection light illuminates close-up hands, watch, iPod LCD & glass locker details!
      fpDetailLight.position.set(
        fpCamera.position.x + fpLookDir.x * 0.28,
        fpCamera.position.y - 0.16,
        fpCamera.position.z + fpLookDir.z * 0.28
      );
      fpDetailLight.intensity = THREE.MathUtils.lerp(fpDetailLight.intensity, holdingFolder || usingPhone || libraryVisit === 'now' ? 0.06 : 0.72, Math.min(1, dt * 8));

      // Lightweight 8Hz center-reticle probe to surface tactile prop labels as you look around in 1st POV!
      fpFocusProbeTimer += dt;
      if (fpFocusProbeTimer >= 0.125) {
        fpFocusProbeTimer = 0;
        raycaster.setFromCamera(centerNdc, fpCamera);
        const hits = raycaster.intersectObjects(inReach(), true);
        let nextLabel: string | null = null;
        if (hits.length > 0 && hits[0].distance < 4.8) {
          let o: THREE.Object3D | null = hits[0].object;
          let foundMerchLabel: string | undefined;
          while (o && !o.userData.villaAction) {
            foundMerchLabel ??= o.userData.merchLabel as string | undefined;
            o = o.parent;
          }
          if (foundMerchLabel) {
            nextLabel = foundMerchLabel;
          } else if (o?.userData.villaLabel) {
            nextLabel = String(o.userData.villaLabel);
          }
        }
        focusedPropLabel = device ? null : nextLabel; // no label over a screen he's reading

        // Walked up to a mirror by hand and looking into it
        let mirrorGap = Infinity;
        for (let i = 0; i < MIRROR_STOP_LIST.length; i += 1) {
          const stop = MIRROR_STOP_LIST[i];
          if (stop.floor !== currentFloor || onRoof()) continue;
          const d = Math.hypot(biggs.root.position.x - stop.pos.x, biggs.root.position.z - stop.pos.z);
          if (d < mirrorGap) mirrorGap = d;
        }
        if (mirrorGap > 1.3) {
          mirrorArmed = true;
        } else if (
          mirrorArmed &&
          holdingItemSpec &&
          !steering &&
          walkSpeedCurrent < 0.08 &&
          !fpDragActive &&
          mirrorGap < 0.6 &&
          waypoints.length === 0 &&
          nextLabel &&
          /mirror/i.test(nextLabel)
        ) {
          mirrorArmed = false;
          options.onMirrorReached?.(holdingItemSpec.itemId);
        }
      }

      if (Math.abs(fpCamera.fov - fpTargetFov) > 0.05) {
        fpCamera.fov = THREE.MathUtils.damp(fpCamera.fov, fpTargetFov, 8, dt);
        fpCamera.updateProjectionMatrix();
      }
    } else {
      fpDetailLight.intensity = THREE.MathUtils.lerp(fpDetailLight.intensity, 0, Math.min(1, dt * 10));
      focusedPropLabel = null;
    }

    if (povMode === 'second-person') {
      const turnSpeed = 1.65;
      const keyOrbitDelta =
        (pressedKeys.has('KeyD') || (!holdingItemSpec && pressedKeys.has('ArrowRight')) ? 1 : 0) -
        (pressedKeys.has('KeyA') || (!holdingItemSpec && pressedKeys.has('ArrowLeft')) ? 1 : 0);
      if (keyOrbitDelta !== 0) {
        const baseYaw =
          spOrbitFreeYaw ??
          (spWorldYawInitialized ? spCurrentWorldYaw : biggs.root.rotation.y + fpYawOffset);
        spOrbitFreeYaw = baseYaw + keyOrbitDelta * turnSpeed * dt;
        freeLook = true;
        markUserCameraNav(350);
      }

      const showingYou = holdingFolder || libraryVisit === 'now' || Boolean(holdingItemSpec) || usingPhone || Boolean(activeAudioInteraction);
      // He's got something to show you, so it comes round to that first. You can still turn it from there
      if (showingYou && !wasShowingYou) freeLook = false;
      wasShowingYou = showingYou;
      if (waypoints.length > 0 || (act && !roofWalk) || showingYou) parked = false;
      // Its own angle, until you turn it or walk him somewhere
      const handled =
        freeLook || steering || parked || fpDragActive || keyOrbitDelta !== 0 || activePointers.size > 1 || performance.now() < userCamNavUntil;
      if (!handled) {
        spOrbitFreeYaw = null;
        fpTargetYaw = showingYou ? 0 : secondPersonYaw();
        fpTargetYaw += roomToSee(biggs.root.rotation.y + fpTargetYaw, spOrbitDist);
        if (watchingBig()) fpTargetPitch = 0.02; // low, to see up to the screen
        else if (inBowl()) fpTargetPitch = 0.78; // over the rim
        else if (!showingYou) fpTargetPitch = CLOSE_VIEW[Math.abs(fpTargetYaw) < 1.2 ? 'facing' : 'behind'].pitch;
      }
      const overHisShoulder = !handled && Math.abs(fpTargetYaw) > 1.9;

      const desiredWorldYaw =
        spOrbitFreeYaw !== null ? spOrbitFreeYaw : biggs.root.rotation.y + fpTargetYaw;
      if (!spWorldYawInitialized) {
        spCurrentWorldYaw = desiredWorldYaw;
        spWorldYawInitialized = true;
      } else {
        spCurrentWorldYaw +=
          shortestAngleDelta(spCurrentWorldYaw, desiredWorldYaw) * (1 - Math.exp(-10 * dt));
      }
      fpYawOffset = spCurrentWorldYaw - biggs.root.rotation.y;
      fpPitchOffset = THREE.MathUtils.damp(fpPitchOffset, fpTargetPitch, 10, dt);

      const besideForm =
        activeAudioInteraction && audioWidgetOpen
          ? getAspect() < 0.8
            ? 'above'
            : 'left'
          : null;
      const lookY =
        biggs.root.position.y +
        (besideForm === 'above'
          ? 0.86
          : activeAudioInteraction
          ? 1.18
          : holdingItemSpec
          ? 1.16
          : act?.set === 'daybed' && waypoints.length === 0
          ? 0.74
          : seat
          ? seat.spot.clip === 'recline' ? 0.36 : 0.86
          : satDown
          ? 0.6
          : 1.06);
      spLookTarget.set(biggs.root.position.x, lookY, biggs.root.position.z).add(povPanOffset);

      const orbitAngle = spCurrentWorldYaw;
      if (besideForm === 'left') {
        spLookTarget.x += Math.cos(orbitAngle) * 0.45;
        spLookTarget.z -= Math.sin(orbitAngle) * 0.45;
      }

      // From behind, he's a little to the left so you see where he's going
      closeAside = THREE.MathUtils.damp(closeAside, overHisShoulder || (steering && closeSide === 'behind' && !freeLook) ? 1 : 0, 6, dt);
      spLookTarget.x += Math.cos(orbitAngle) * 0.26 * closeAside;
      spLookTarget.z -= Math.sin(orbitAngle) * 0.26 * closeAside;
      spLookTarget.y += 0.22 * closeAside;
      // The screen's up high, so look over his head at it, and stand back from the stage
      if (watchingBig() && closeSide === 'behind' && !handled) spLookTarget.y += 0.42;

      if (!spPivotInitialized) {
        spSmoothedPivot.copy(spLookTarget);
        spPivotInitialized = true;
        camOffReady = false;
        camGlide.set(0, 0, 0);
        spMoving.set(0, 0, 0);
        pivotWas.copy(spLookTarget);
      } else {
        spSmoothedPivot.lerp(spLookTarget, 1 - Math.exp(-9 * dt));
      }

      const dist = activeAudioInteraction
        ? Math.min(spOrbitDist, 1.55)
        : act?.set === 'stage'
        ? spOrbitDist + 1.9
        : watchingBig() && closeSide === 'behind'
        ? spOrbitDist + 1.15
        : spOrbitDist;
      const cosPitch = Math.cos(fpPitchOffset);
      const desiredX = spSmoothedPivot.x + Math.sin(orbitAngle) * dist * cosPitch;
      const desiredY = Math.max(
        biggs.root.position.y + 0.35,
        spSmoothedPivot.y + 0.1 + Math.sin(fpPitchOffset) * dist
      );
      const roaming = freeLook || steering || parked || waypoints.length > 0 || onSteps !== null;
      if (roaming) {
        // On the move, or at an angle you've picked: it holds that angle, and comes in closer when there's a wall behind it
        const edges = inYard() || onRoof() ? closeWalls() : null;
        const bounds: [number, number, number, number] | null = edges
          ? [edges[0], edges[1], edges[2], inYard() ? 99 : edges[3]] // the back wall and its doorway are counted already
          : outFront()
          ? [-12, 7, -99, 8.4 + DEEPER]
          : null;
        const { x, y, z } = spSmoothedPivot;
        const now = roomBehind(x, y, z, orbitAngle, dist * cosPitch, bounds);
        // Where he'll be in a moment counts too, so it starts coming in before he's in the doorway
        const soon = roomBehind(x + spMoving.x * 0.3, y, z + spMoving.z * 0.3, orbitAngle, dist * cosPitch, bounds);
        let back = Math.min(now, soon);
        let camY = desiredY;
        const climb = climbing();
        if (climb) [back, camY] = upThrough(climb, back, camY);
        spReach = THREE.MathUtils.damp(spReach, back, spReach > now ? 18 : back < spReach ? 8 : 3.5, dt);
        spCamPos.set(spSmoothedPivot.x + Math.sin(orbitAngle) * spReach, camY, spSmoothedPivot.z + Math.cos(orbitAngle) * spReach);
      } else {
        // Stay clear of the solid rear concrete wall while allowing wide zoom-out in 2nd-person
        const orbitZ = spSmoothedPivot.z + Math.cos(orbitAngle) * dist * cosPitch;
        const desiredZ = inYard() ? Math.min(-4.25, orbitZ) : onRoof() ? orbitZ : Math.max(-3.55, orbitZ);
        spCamPos.set(desiredX, desiredY, desiredZ);
        // Kept inside the room he's in. With less room behind him it looks down on him instead of through him
        const walls = currentFloor === 'stairs' ? null : closeWalls();
        if (walls) {
          spCamPos.x = THREE.MathUtils.clamp(spCamPos.x, walls[0], walls[1]);
          spCamPos.z = THREE.MathUtils.clamp(spCamPos.z, walls[2], walls[3]);
        }
        spReach = Math.hypot(spCamPos.x - spSmoothedPivot.x, spCamPos.z - spSmoothedPivot.z);
      }
      const gap = Math.hypot(spCamPos.x - spSmoothedPivot.x, spCamPos.z - spSmoothedPivot.z);
      if (gap < 1.5) spCamPos.y = Math.min(biggs.root.position.y + 2.5, spCamPos.y + (1.5 - gap) * 0.8);
      if (dt > 0) spMoving.lerp(pivotWas.subVectors(spSmoothedPivot, pivotWas).multiplyScalar(1 / dt).clampLength(0, 2.6), 1 - Math.exp(-10 * dt));
      pivotWas.copy(spSmoothedPivot);
      // Whatever moves it all at once (a new room, him stopping or setting off), it glides there
      camOff.subVectors(spCamPos, spSmoothedPivot);
      if (camOffReady && camOff.distanceTo(camOffLast) > 0.24) camGlide.add(camOffLast).sub(camOff);
      camOffLast.copy(camOff);
      camOffReady = true;
      camGlide.multiplyScalar(Math.exp(-6.5 * dt));
      spCamPos.add(camGlide);

      // Come in close on what he's using
      const device = (watchDevice || povBeforeIpod) && !writing ? deviceInUse() : null;
      let useDirectArc = true;
      let wholeScreen = false;
      if (atSchedule === 'there' && watchDevice) {
        useDirectArc = false;
        const z = CAMERA_PRESETS[schedulePart].target.z;
        const narrow = getAspect() < 0.8;
        const aside = narrow && schedulePart === 'map' ? 0 : (schedulePart === 'calendar' ? -0.18 : 0.14);
        spLookTarget.set(SCHEDULE_WALL.x, schedulePart === 'map' ? 4.86 : 5.02, z + aside);
        spCamPos.set(narrow && schedulePart === 'map' ? 2.15 : 2.95, schedulePart === 'map' ? 5.12 : 5.08, z + aside);
      }
      if (writing) {
        useDirectArc = false;
        overShoulder(dt);
      }
      if (globeVisit === 'now') {
        useDirectArc = false;
        frameGlobe();
      }
      if (act?.set === 'daybed' && closeSide === 'behind' && !handled && waypoints.length === 0) {
        // Under the daybed's roof with him, just over his head: from further back the roof's in front of the screen
        useDirectArc = false;
        spCamPos.set(DAYBED.x + 0.1, 1.62, DAYBED.z + 0.52);
        spLookTarget.set(PATIO_TV.x, PATIO_TV.y - 0.95, PATIO_TV.z);
        wholeScreen = getAspect() < 0.8;
      }
      if (device) {
        useDirectArc = false;
        device.screen.getWorldPosition(spLookTarget);
        const tall = 2 * Math.tan(THREE.MathUtils.degToRad(20));
        // The iPod's as big as fits, so its rows and wheel can be used with a thumb
        const share = device.kind === 'radio' ? 0.85 : Math.min(0.72, 272 / viewW);
        const away = device.kind === 'radio' ? Math.max(0.55, device.width / (share * tall * Math.min(1, fpCamera.aspect))) : Math.max(0.36, device.width / (share * tall * fpCamera.aspect), (0.192 * viewH) / (tall * Math.max(300, viewH - 268)));
        spCamPos.copy(spLookTarget).addScaledVector(deviceViewFrom(device.kind), away);
        if (device.kind === 'ipod') {
          // Aim a touch left of the iPod so it rests right of centre, past his shoulder
          const turn = biggs.root.rotation.y;
          const shift = away * tall * fpCamera.aspect * 0.13;
          spLookTarget.x += Math.cos(turn) * shift;
          spLookTarget.z -= Math.sin(turn) * shift;
        }
        if (audioWidgetOpen && getAspect() < 0.8) spLookTarget.y -= away * tall * 0.24;
        else if (device.kind === 'ipod') {
          // The screen's near the top of it, so the middle of the whole iPod is a bit lower. The buttons and player go under it
          const lower = 0.042 + ((audioWidgetOpen ? 0 : 58) * away * tall) / viewH;
          spLookTarget.y -= lower;
          spCamPos.y -= lower;
        }
      }
      if (useDirectArc) {
        // Direct spherical arc placement around smoothed pivot eliminates rubbery double-damping
        fpCamera.position.copy(spCamPos);
        fpCamera.lookAt(spSmoothedPivot);
      } else {
        // Once it's there it goes along with the iPod, so his breathing doesn't move it from under your thumb
        ipodSteady = device?.kind === 'ipod' && fpCamera.position.distanceTo(spCamPos) < 0.12 ? Math.min(1, ipodSteady + dt * 1.4) : device?.kind === 'ipod' ? ipodSteady : 0;
        fpCamera.position.lerp(spCamPos, THREE.MathUtils.lerp(1 - Math.exp(-8 * dt), 1, ipodSteady ** 2));
        fpCamera.lookAt(spLookTarget);
        if (writing) fpCamera.rotateZ(writeRoll);
      }

      const targetFov = wholeScreen ? 70 : device || globeVisit === 'now' || portrait?.ready ? 40 : holdingItemSpec ? 48 : 52;
      if (Math.abs(fpCamera.fov - targetFov) > 0.05) {
        fpCamera.fov = THREE.MathUtils.damp(fpCamera.fov, targetFov, 8, dt);
        fpCamera.updateProjectionMatrix();
      }
    }

    frameMap(dt);
    framePortrait(dt);
    frameCity(dt);

    // 5. Update day-night lighting, weather, and throttled HUD snapshot
    updateEnvironment(dt, elapsed);
    snapshotPollAge += dt;
    if (bagShownUntil && performance.now() > bagShownUntil) {
      bagShownUntil = 0;
      syncBiggsShoppingBag();
    }
    if (snapshotPollAge >= 0.3) {
      snapshotPollAge = 0;
      emitStateSnapshot();
    }

    const activeCam =
      driving || cityWalk || elevator.phase !== 'idle' || isPerspectivePov() || camBlend ? fpCamera : camera;
    if (driving || cityWalk || elevator.phase !== 'idle') frameDrivingCamera(dt);
    if (camBlend) applyCamBlend(dt);
    if (biggsBlend) applyBiggsBlend(dt);
    syncInteriorVisibility();
    placeIpod();
    updateThingsToUse(activeCam, dt, elapsed);
    const inNashville = (driving !== null && driving.state.y < -10) || cityWalk;
    const showMuseum = !inNashville && (cutawayEnabled || museumInView());
    if (showMuseum && !museumPhotosRequested) ensureMuseumPhotos();
    rooms.show(
      inNashville
        ? { loft: false, showroom: false, outside: true, studio: false, museum: false }
        : {
            loft: cutawayEnabled || loftInView(),
            showroom: true,
            outside: true,
            studio: cutawayEnabled || studioInView(),
            museum: showMuseum,
          }
    );
    updateSharpness(activeCam, dt);
    updateReel(activeCam, dt);
    if (frameDeviceIn > 0) {
      frameDeviceIn -= dt;
      if (frameDeviceIn <= 0 && povMode === 'third-person') focusOnDevice();
    }
    const shadowUpdated = updateShadows(dt);
    // On mobile, never stack a mirror pass on top of a shadow-map pass in the same frame
    if (!inNashville && !(isMobile && shadowUpdated)) updateMirrors(activeCam, dt);
    if (isGlLost()) return;
    renderer.render(scene, activeCam);

    // 6. Project world-anchored overhead player HUD coordinates (cached viewport + diffed DOM writes!)
    if (options.onPlayerOverheadUpdate) {
      const isHidden = povMode === 'first-person' || (driving !== null && driverPov) || readingWall() || writing || (activePose === 'sleep' && waypoints.length === 0);
      if (isHidden) {
        if (lastOverheadVisible) {
          lastOverheadVisible = false;
          options.onPlayerOverheadUpdate({ x: -999, y: -999, visible: false });
        }
      } else {
        biggs.getOverheadWorldAnchor(overheadProjVec);
        overheadProjVec.project(activeCam);
        const w = viewW;
        const h = viewH;
        const sx = (overheadProjVec.x * 0.5 + 0.5) * w;
        const sy = (-overheadProjVec.y * 0.5 + 0.5) * h;
        const inView =
          overheadProjVec.z >= -1 &&
          overheadProjVec.z <= 1 &&
          sx >= -40 &&
          sx <= w + 40 &&
          sy >= 48 &&
          sy <= h - 40;
        if (
          inView !== lastOverheadVisible ||
          (inView && (Math.abs(sx - lastOverheadX) >= 0.5 || Math.abs(sy - lastOverheadY) >= 0.5))
        ) {
          lastOverheadVisible = inView;
          lastOverheadX = sx;
          lastOverheadY = sy;
          options.onPlayerOverheadUpdate({ x: sx, y: sy, visible: inView });
        }
      }
    }

    // 7. Lines the player up behind the TV that's biggest in the view, and makes that TV's screen a window onto it.
    // Whatever's in front of the TV is in front of the player too
    if (options.onShopTvScreenUpdate) {
      let best = -1;
      let bestArea = 0;
      if (tvPictureOn && !villa.cornerTv.adOn()) {
        activeCam.getWorldDirection(tvCamFwd);
        const isOrtho = !isPerspectivePov();
        const indoors = !isOrtho && !inYard() && !onRoof();
        for (let i = 0; i < villa.cornerTv.screenQuads.length; i += 1) {
          const q = villa.cornerTv.screenQuads[i];
          // The man cave TV only gets Iron Meridian — never the channel picture
          if (q.room === 'cave') continue;
          if (!tvInView(q.room)) continue;
          if (isOrtho) {
            if (q.normal.dot(tvCamFwd) > -0.14) continue;
          } else {
            tvToCam.copy(activeCam.position).sub(q.center);
            const distSq = tvToCam.lengthSq();
            if (distSq < 0.16) continue;
            if (tvToCam.dot(q.normal) <= 0.12 * Math.sqrt(distSq)) continue;
            // All four corners have to be in front of the camera
            if (q.corners.some((corner) => tvCorner.copy(corner).sub(activeCam.position).dot(tvCamFwd) < 0.2)) continue;
          }
          let minX = Infinity;
          let maxX = -Infinity;
          let minY = Infinity;
          let maxY = -Infinity;
          for (let k = 0; k < 4; k += 1) {
            // A touch bigger than the screen, so its edges never show
            tvCorner.lerpVectors(q.center, q.corners[k], 1.03).project(activeCam);
            const x = (tvCorner.x * 0.5 + 0.5) * viewW;
            const y = (-tvCorner.y * 0.5 + 0.5) * viewH;
            tvPts[k * 2] = x;
            tvPts[k * 2 + 1] = y;
            minX = Math.min(minX, x);
            maxX = Math.max(maxX, x);
            minY = Math.min(minY, y);
            maxY = Math.max(maxY, y);
          }
          if (maxX < 8 || minX > viewW - 8 || maxY < 8 || minY > viewH - 8) continue;
          const [x0, y0, x1, y1, x2, y2, x3, y3] = tvPts;
          const area = 0.5 * ((x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0) + (x2 - x3) * (y1 - y3) - (y2 - y3) * (x1 - x3));
          if (area < 260) continue;
          // With two in sight it stays on the one it's on, until the other's clearly the one being watched
          let worth = i === tvOn ? area * 1.5 : area;
          // The big one out back, seen through a window, doesn't take the picture off the one in the room
          if (indoors && q.room === 'yard') worth *= 0.15;
          if (worth > bestArea) {
            bestArea = worth;
            best = i;
            tvBest.set(tvPts);
          }
        }
      }

      if (best >= 0 && (best !== tvOn || tvBest.some((v, k) => Math.abs(v - tvLast[k]) >= 0.35))) {
        // Exact closed-form homography from the 640 by 360 player to the screen's four corners
        const [bx0, by0, bx1, by1, bx2, by2, bx3, by3] = tvBest;
        const dx1 = bx1 - bx3;
        const dx2 = bx2 - bx3;
        const dx3 = bx0 - bx1 + bx3 - bx2;
        const dy1 = by1 - by3;
        const dy2 = by2 - by3;
        const dy3 = by0 - by1 + by3 - by2;
        const det = dx1 * dy2 - dx2 * dy1;
        if (Math.abs(det) > 1e-4) {
          const g = (dx3 * dy2 - dx2 * dy3) / det;
          const hCoef = (dx1 * dy3 - dx3 * dy1) / det;
          const a = (bx1 - bx0 + g * bx1) / 640;
          const b = (bx2 - bx0 + hCoef * bx2) / 360;
          const d = (by1 - by0 + g * by1) / 640;
          const e = (by2 - by0 + hCoef * by2) / 360;
          tvLast.set(tvBest);
          options.onShopTvScreenUpdate({
            visible: true,
            matrix3d: `matrix3d(${a.toFixed(6)},${d.toFixed(6)},0,${(g / 640).toFixed(8)},${b.toFixed(6)},${e.toFixed(6)},0,${(hCoef / 360).toFixed(8)},0,0,1,0,${bx0.toFixed(2)},${by0.toFixed(2)},0,1)`,
          });
        }
      } else if (best < 0 && tvOn >= 0) {
        options.onShopTvScreenUpdate({ visible: false, matrix3d: '' });
      }
      if (best !== tvOn) {
        tvOn = best;
        villa.cornerTv.setWindow(best);
      }
    }

    if (isSoftwareGpu && !isLoopHalted()) {
      afterSoftwareDraw(() => { rafId = 0; animate(); });
    }
  };

  let snapshotPollAge = 0;
  let lastOverheadX = -999;
  let lastOverheadY = -999;
  let lastOverheadVisible = false;
  const overheadProjVec = new THREE.Vector3();
  /** The player has a picture to show, and which TV it's behind */
  let tvPictureOn = false;
  let shopTvPowered = true;
  let shopTvWclub = false;
  let tvOn = -1;
  /** Corners on the page: top left, top right, bottom left, bottom right */
  const tvPts = new Float32Array(8);
  const tvBest = new Float32Array(8);
  const tvLast = new Float32Array(8);
  const tvCamFwd = new THREE.Vector3();
  const tvToCam = new THREE.Vector3();
  const tvCorner = new THREE.Vector3();

  await yieldBuild();
  sceneBuildReady = true;
  applyActivityMode(activityMode);
  animate();

  return {
    setActivityMode: (mode) => applyActivityMode(mode),
    setOutfit: (outfit) => {
      tryingOnItemId = null;
      biggs.setOutfit(outfit);
      emitStateSnapshot(true);
    },
    setCutaway: (enabled) => {
      cutawayEnabled = enabled;
      const showShell = !cutawayEnabled;
      villa.cutawayRoofGroup.visible = showShell;
      villa.cutawayWallsGroup.visible = showShell;
      villa.museum.walls.visible = showShell;
      villa.studio.walls.visible = showShell;
      if (!isSoftwareGpu) renderer.shadowMap.needsUpdate = true;
    },
    setLightingRemote: (state) => {
      // Levels ease toward the new on/off in updateEnvironment.
      lightingRemote = normalizeLightingRemote(state);
    },
    setCameraPreset: (preset) => {
      // Already at that wall, so he turns to the other half of it too (keeping active POV!)
      if (atSchedule && (preset === 'calendar' || preset === 'map')) {
        goToSchedule(preset);
        return;
      }
      scheduleViewChanged = false;
      // Up close the camera stays with Biggs. Only places away from the house, like the billboard, take it off him
      if (povMode === 'third-person' || AWAY_FROM_HIM.includes(preset)) triggerCameraPreset(preset);
    },
    setView: (view) => {
      if (atSchedule && view !== currentView()) scheduleViewChanged = true;
      setView(view);
    },
    goToYard: () => goToYard(),
    goToGarage: () => {
      activityMode = 'showroom';
      targetPose = 'showroom';
      activePose = 'showroom';
      showroomFocusHoldTimer = 14;
      buildPathTo(GARAGE_STOP);
      if (povMode === 'third-person') triggerCameraPreset('truck');
      emitStateSnapshot(true);
    },
    goToFrontDoor,
    sitHere: () => {
      if (satDown || lyingBack()) getUp();
      else sitHere();
    },
    haveADrink: () => {
      if (inHand() === 'drink') biggs.freshBottle();
      askToHold('drink', 60);
      wantsEnergy = true;
      options.onToast?.('Shaking up a Some Smooth');
    },
    setShowroomCatalog: (items) => {
      const gen = ++lockerCatalogGen;
      const jerseys = items.filter(isJerseyMerchSpec);
      villa.lockerBays.forEach((bay, idx) => {
        const item = jerseys[idx];
        if (!item?.frontImageUrl) {
          bay.garmentMesh.visible = false;
          bay.bayGroup.userData.villaLabel = `Jersey Locker #${idx + 1}`;
          delete bay.bayGroup.userData.merchItemId;
          return;
        }
        bay.bayGroup.userData.villaLabel = item.title;
        bay.bayGroup.userData.merchItemId = item.itemId;
        void loadMerchCutoutTexture(item.itemId, item.frontImageUrl).then((tex) => {
          if (disposed || gen !== lockerCatalogGen || !tex) return;
          const img = tex.image as { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number } | undefined;
          const natW = img?.naturalWidth || img?.width || 420;
          const natH = img?.naturalHeight || img?.height || 520;
          const aspect = Math.max(0.45, Math.min(1.6, natW / Math.max(1, natH)));
          const maxW = 0.44;
          const maxH = 0.62;
          let w = maxW;
          let h = w / aspect;
          if (h > maxH) {
            h = maxH;
            w = h * aspect;
          }
          bay.garmentMesh.scale.set(w, h, 1);
          bay.garmentMesh.position.set(0, 1.56 - h * 0.5, -0.01);
          bay.garmentMat.map = tex;
          bay.garmentMat.color.setHex(0xffffff);
          bay.garmentMat.needsUpdate = true;
          bay.garmentMesh.visible = idx !== takenLockerBayIndex;
        });
      });
    },
    holdUpShowroomItem: (spec, slotIndex = 0) => {
      if (activeAudioInteraction) {
        applyAudioInteraction(null);
      }
      if (holdingItemSpec?.itemId === spec.itemId && !pendingPickup) {
        return;
      }

      cancelPendingPickup();
      restoreTakenLockerBay();
      holdingItemSpec = null;
      holdingItemFlipped = false;
      biggs.setHeldGarment(null);

      activityMode = 'showroom';
      inspectedItemLabel = spec.title;
      showroomFocusHoldTimer = 16;

      // Determine exact physical source: specific Glass Locker bay vs. Rolling Merch Rack
      const freshTap =
        lastTappedMerchSource && performance.now() - lastTappedMerchSource.at < 900
          ? lastTappedMerchSource
          : null;
      lastTappedMerchSource = null;

      const matchedBayIdx = villa.lockerBays.findIndex(
        (b) => b.bayGroup.userData.merchItemId === spec.itemId
      );
      let sourceBayIdx: number | undefined;
      if (freshTap?.kind === 'locker' && typeof freshTap.bayIdx === 'number') {
        sourceBayIdx = freshTap.bayIdx;
      } else if (freshTap?.kind === 'rack') {
        sourceBayIdx = undefined;
      } else if (matchedBayIdx >= 0) {
        sourceBayIdx = matchedBayIdx;
      } else if (isJerseyMerchSpec(spec) && villa.lockerBays.length > 0) {
        const bayCount = villa.lockerBays.length;
        sourceBayIdx = ((slotIndex % bayCount) + bayCount) % bayCount;
      }

      let standPos: THREE.Vector3;
      let reachTarget: THREE.Vector3;
      let faceBeforeYaw: number;
      let faceAfterYaw: number;

      if (typeof sourceBayIdx === 'number' && villa.lockerBays[sourceBayIdx]) {
        highlightedLockerBayIndex = sourceBayIdx;
        const bayX = villa.lockerBays[sourceBayIdx].worldX;
        const spot = nav.nearest('downstairs', bayX, -2.56);
        standPos = new THREE.Vector3(spot.x, LOWER_Y, spot.z);
        reachTarget = new THREE.Vector3(bayX, 1.44, -3.14);
        faceBeforeYaw = Math.atan2(reachTarget.x - standPos.x, reachTarget.z - standPos.z);
        faceAfterYaw = 0.14;
      } else {
        highlightedLockerBayIndex = -1;
        // From whichever side of the rack he's on, and wherever he is along it. Far enough back that what he takes
        // doesn't end up among the rest of the clothes
        const here = biggs.root.position;
        const inFront = currentFloor !== 'downstairs' || here.z > SHOP_RACK_AT.z;
        const side = inFront ? 1 : -1;
        const along = THREE.MathUtils.clamp(here.x, SHOP_RACK_AT.x - SHOP_RACK_AT.half + 0.25, SHOP_RACK_AT.x + SHOP_RACK_AT.half - 0.25);
        const spot = nav.nearest('downstairs', along, SHOP_RACK_AT.z + side * 1.32);
        standPos = new THREE.Vector3(spot.x, LOWER_Y, spot.z);
        reachTarget = new THREE.Vector3(THREE.MathUtils.lerp(spot.x, SHOP_RACK_AT.x, 0.2), 1.34, SHOP_RACK_AT.z + side * 0.52);
        faceBeforeYaw = Math.atan2(reachTarget.x - standPos.x, reachTarget.z - standPos.z);
        // Behind the rack he turns his back to it, so you see him and not the clothes. From outside he steps out to the side
        faceAfterYaw = inFront ? 0.2 : povMode === 'third-person' ? -0.85 : Math.PI + (along > SHOP_RACK_AT.x ? 0.3 : -0.3);
      }

      targetPose = 'showroom';
      activePose = 'showroom';
      buildPathTo({
        floor: 'downstairs',
        pos: standPos,
        facingY: faceBeforeYaw,
        clip: 'showroom',
        label: `Reaching for ${spec.title}`,
      });
      if (biggs.root.position.distanceTo(standPos) < 0.3 && currentFloor === 'downstairs') {
        waypoints = [];
        arrivalFacingY = faceBeforeYaw;
      }

      takenFrom = { stand: standPos, target: reachTarget, facingY: faceBeforeYaw, spread: typeof sourceBayIdx === 'number' ? 0.13 : 0.12, bayIdx: sourceBayIdx };
      pendingPickup = {
        kind: 'garment',
        label: spec.title,
        targetWorld: reachTarget,
        hands: 'both',
        spread: typeof sourceBayIdx === 'number' ? 0.13 : 0.12,
        faceAfterYaw,
        reachStarted: false,
        bayIdx: sourceBayIdx,
        spec,
      };

      // Preload front & back textures in parallel while Biggs walks over and reaches
      const targetId = spec.itemId;
      void Promise.all([
        loadMerchTexture(spec.frontImageUrl),
        spec.backImageUrl ? loadMerchTexture(spec.backImageUrl) : Promise.resolve(null),
      ]).then(() => {
        if (!disposed && holdingItemSpec?.itemId === targetId) showHeldPiece(holdingItemSpec);
      });
      fetchHeldPiece(targetId);

      if (povMode === 'third-person') {
        triggerCameraPreset('showroom');
      } else if (povMode === 'first-person') {
        fpTargetYaw = faceBeforeYaw;
        fpTargetPitch = -0.06;
      } else {
        fpTargetYaw = 0;
        fpTargetPitch = 0.08;
      }
      emitStateSnapshot(true);
    },
    putDownShowroomItem: () => {
      const from = takenFrom;
      const title = holdingItemSpec?.title;
      cancelPendingPickup();
      showroomFocusHoldTimer = 30;
      showroomWanderTimer = 0;
      activityMode = 'showroom';
      targetPose = 'showroom';
      activePose = 'showroom';
      if (holdingItemSpec && from) {
        // Back to where it came from, and hangs it up himself
        buildPathTo({ floor: 'downstairs', pos: from.stand, facingY: from.facingY, clip: 'holdUp', label: 'Putting it back' });
        if (biggs.root.position.distanceTo(from.stand) < 0.3 && currentFloor === 'downstairs') {
          waypoints = [];
          arrivalFacingY = from.facingY;
        }
        pendingPickup = {
          kind: 'hangUp',
          label: title ?? 'it',
          targetWorld: from.target,
          hands: 'both',
          spread: from.spread,
          faceAfterYaw: from.facingY,
          reachStarted: false,
          bayIdx: from.bayIdx,
        };
      } else {
        // Nothing in his hands: he stays right where he is
        letGoOfGarment();
        if (currentFloor !== 'stairs') waypoints = [];
        arrivalClip = 'showroom';
        arrivalFacingY = biggs.root.rotation.y;
        if (waypoints.length === 0) biggs.playClip('showroom', 0.28);
      }
      if (povMode === 'first-person') fpTargetPitch = -0.04;
      else if (povMode === 'second-person') {
        fpTargetYaw = 0;
        fpTargetPitch = 0.08;
      } else triggerCameraPreset(houseView()); // back out from the close view of what he was holding
      emitStateSnapshot(true);
    },
    toggleHeldItemFlip: () => {
      if (!holdingItemSpec) return false;
      holdingItemFlipped = !holdingItemFlipped;
      biggs.setHeldGarmentFlipped(holdingItemFlipped);
      emitStateSnapshot(true);
      return holdingItemFlipped;
    },
    tryOnShowroomItem: (spec) => {
      cancelPendingPickup();
      restoreTakenLockerBay();
      activityMode = 'showroom';
      tryingOnItemId = spec.itemId;
      holdingItemSpec = null;
      holdingItemFlipped = false;
      inspectedItemLabel = spec.title;
      showroomFocusHoldTimer = 16;

      biggs.setHeldGarment(null);

      const cachedFront = merchTextureCache.get(spec.frontImageUrl) ?? null;
      const cachedBack = spec.backImageUrl ? merchTextureCache.get(spec.backImageUrl) ?? null : null;
      if (cachedFront) {
        biggs.applyLiveTryOn(spec.category, cachedFront, cachedBack, spec.isLongSleeve);
      }
      const targetId = spec.itemId;
      void Promise.all([
        loadMerchTexture(spec.frontImageUrl),
        spec.backImageUrl ? loadMerchTexture(spec.backImageUrl) : Promise.resolve(null),
      ]).then(([frontTex, backTex]) => {
        if (disposed || tryingOnItemId !== targetId) return;
        biggs.applyLiveTryOn(spec.category, frontTex, backTex, spec.isLongSleeve);
      });

      targetPose = 'showroom';
      activePose = 'showroom';
      buildPathTo({
        floor: 'downstairs',
        pos: new THREE.Vector3(2.55, LOWER_Y, -2.18),
        facingY: 0.24,
        clip: 'fitCheck',
        label: `Trying on · ${spec.title}`,
      });
      if (currentFloor === 'downstairs') {
        biggs.playClip('fitCheck', 0.26);
      }

      if (povMode === 'first-person') {
        setView('facing');
      } else if (povMode === 'third-person') {
        triggerThirdPersonBiggsFocus(2.3);
      } else {
        fpTargetYaw = 0;
        fpTargetPitch = 0.06;
      }
      emitStateSnapshot(true);
    },
    clearLiveTryOn: () => {
      tryingOnItemId = null;
      biggs.clearLiveTryOn();
      emitStateSnapshot(true);
    },
    setRuntimeSync: (sync) => {
      runtimeSync = { ...sync };
      const playingTitle = runtimeSync.isPlayingMusic ? runtimeSync.currentTrackTitle?.trim() || null : null;
      villa.audioProps.setTrack(playingTitle);
      villa.cornerTv.setNowPlaying(
        playingTitle
          ? `Playing: ${playingTitle}`
          : latestFeaturedVideoTitle
          ? `Now playing: ${latestFeaturedVideoTitle}`
          : 'Now playing: 360° reveal'
      );
      biggs.updateHeldIpodTrack({
        title: runtimeSync.currentTrackTitle,
        artist: runtimeSync.currentTrackArtist,
        isPlaying: runtimeSync.isPlayingMusic,
        percent: runtimeSync.playbackPercent,
      });
      emitStateSnapshot(true);
    },
    goToFloor: (floor) => {
      if (floor === 'downstairs') {
        applyActivityMode('showroom');
        options.onToast?.('Biggs is walking downstairs to the 1F Glass Lockers');
      } else {
        applyActivityMode('window');
        if (povMode === 'third-person') triggerCameraPreset('upstairs');
        options.onToast?.('Biggs is heading upstairs to the Studio Loft');
      }
    },
    enterShowroomShop: (spotIndex = 0) => {
      activityMode = 'showroom';
      commandShowroomStop(spotIndex);
      if (povMode === 'third-person') triggerCameraPreset('showroom');
      emitStateSnapshot(true);
    },
    goToMirror: () => {
      const held = holdingItemSpec?.itemId ?? null;
      const inTheHouse = !act && !onRoof() && !inYard() && !outFront() && !inStudio();
      if (inTheHouse) walkToMirror(held);
      else options.onMirrorReached?.(held);
    },
    goToCloset: () => walkToMirror(),
    goToBlankRoom,
    goToVipLounge,
    startDressing,
    turnBiggs: (dx) => {
      if (portrait) portrait.spin += dx * 0.012;
    },
    turnAround: () => {
      if (!portrait) return false;
      const toHisBack = Math.cos(portrait.spin) > 0;
      portrait.spin = toHisBack ? Math.PI : 0;
      return toHisBack;
    },
    setDressingClose: (close) => {
      if (portrait) portrait.close = THREE.MathUtils.clamp(close, 0, 1);
    },
    poseBiggs: (pose, seconds) => {
      if (portrait?.ready) holdPose(pose, seconds);
    },
    setDressingRoom: (room) => {
      portraitRoom = room;
    },
    leaveDressing: () => {
      if (!portrait) return;
      const { ready, back } = portrait;
      endPortrait();
      if (ready && back === 'third-person') {
        const preset = houseView();
        triggerCameraPreset(preset);
        setViewInside(Boolean(CAMERA_PRESETS[preset].inside)); // no wall comes between on the way
      }
      emitStateSnapshot(true);
    },
    startShow,
    strikeOnStage: (hit) => {
      if (portrait?.on !== 'show' || !act) return;
      // Not at the end yet? He poses right where he is
      act.step = Math.max(act.step, movesOf(act.set).length);
      act.since = 1;
      holdPose(hit ? SHOW_POSES[showPose++ % SHOW_POSES.length] : 'relaxed-stand');
    },
    endShow,
    showBookingFolder: takeOutFolder,
    setFolderTab: (tab) => {
      folderTab = tab;
    },
    setWriting,
    setWritingRoom,
    setBookingNotes: (notes, sent, color) => {
      if (color) bookingPad.setColor(color);
      bookingPad.setNotes(notes, sent);
    },
    holdBookingCard: villa.scheduleWall.holdCard,
    pinBookingCard,
    openChoices: () => tapBiggs(),
    usePrompt: () => {
      // Mid-elevator the prompt is only a status line: tapping it does nothing
      if (elevatorBusy(elevator.phase)) return;
      const now = performance.now();
      if (now - promptSpamAt < 350) return;
      promptSpamAt = now;
      const label = drivePromptLabel();
      if (pickupTrip) {
        if (pickupTrip.phase === 'ready') hopIn();
        return;
      }
      if (label === 'Chauffeur · choose your car' || label === 'Call Uber · take the bus') return; // big buttons do it
      if (label === 'Pick a destination' || label === 'Pick a destination on the map') {
        if (options.onOpenDestinationPicker) options.onOpenDestinationPicker();
        else options.onToast?.('Tap the map and pick where the chauffeur takes you');
        return;
      }
      if (label === 'Back to the house' && driving && nearTunnelMouth()) {
        returnHome();
        return;
      }
      if (label === 'Back to the house' && driving) {
        if (driving.state.y < -10) setNavDestination('home'); // chauffeur drives home
        else returnToHouse();
        return;
      }
      if (label === 'Ride down to Nashville' || label === 'Ride up to the garage') {
        startElevatorRide();
        return;
      }
      if (label === 'Centre up on the platform' || label?.endsWith('is on the platform') || label?.startsWith('Clearing the ')) {
        options.onToast?.(label === 'Centre up on the platform' ? 'Chauffeur is centring up on the platform' : 'Move it first, then ride');
        return;
      }
      if (passengerRide) return;
      if (driving) { exitVehicle(); return; }
      const v = nearDriveVehicle();
      if (v) { if (v.state.y > -10 && !cityWalk) chooseCar(v); else enterVehicle(v); return; }
      if (promptMarker) interactWith(promptMarker.target);
    },
    usePromptChoice: (index: number) => {
      const label = drivePromptLabel();
      if (label === 'Call Uber · take the bus') {
        startPassengerRide(index === 0 ? 'uber' : 'bus');
        return;
      }
      if (label !== 'Chauffeur · choose your car') return;
      if (index === 2) { startPassengerRide('uber'); return; }
      if (index === 3) { startPassengerRide('bus'); return; }
      const names = ['Maybach Two-Tone', 'Turquoise Supercar'];
      const v = driveVehicles.find((car) => car.name === names[index]);
      if (v) chooseCar(v);
    },
    useSecondaryPrompt: () => {
      if (elevatorBusy(elevator.phase)) return;
      const secondary = driveSecondaryPromptLabel();
      if (secondary === 'Cancel') cancelPickup();
      else if (secondary === 'Back to the house') {
        if (driving && driving.state.y < -10 && !nearTunnelMouth()) setNavDestination('home');
        else if (driving && nearTunnelMouth()) returnHome();
        else returnToHouse();
      }
      else if (secondary === 'Park · get out') exitVehicle();
    },
    playRadio: () => {
      applyAudioInteraction('radio');
      options.onOpenAudioDevice?.('radio');
    },
    playMusic: () => {
      const upstairs = currentFloor === 'upstairs';
      applyAudioInteraction('ipod', upstairs);
      options.onOpenAudioDevice?.('ipod');
    },
    setSocialStats: villa.bioWall.setStats,
    setPosts: (posts, videos) => {
      biggs.setPhonePosts(posts);
      textures.paintMonitor(posts, videos);
    },
    setWallVideos: (videos) => {
      villa.museum.setVideos(videos);
      latestFeaturedVideoTitle = videos[0]?.title?.trim() || null;
      if (!runtimeSync.isPlayingMusic) {
        villa.cornerTv.setNowPlaying(
          latestFeaturedVideoTitle ? `Now playing: ${latestFeaturedVideoTitle}` : 'Now playing: 360° reveal'
        );
      }
    },
    setShopTvState: (state) => {
      shopTvPowered = state.powered;
      shopTvWclub = state.mode === 'wclub' && Boolean(state.engaged);
      villa.cornerTv.setTvState(state);
    },
    setTvPicture: (on) => {
      tvPictureOn = on;
    },
    setSchedule: (schedule) => {
      villa.scheduleWall.setSchedule(schedule);
      villa.globe.setPins(schedule.pins);
    },
    setVisits: villa.shopClock.setVisits,
    goToClock,
    goToGlobe,
    showOnGlobe: (placeId) => {
      globePlace = placeId;
      if (globeVisit === 'now') villa.globe.show(placeId);
    },
    spinGlobe: (dx, dy) => {
      if (globeVisit !== 'now') return;
      // The ball keeps up with the finger
      const perPixel = (2 * Math.tan(THREE.MathUtils.degToRad(fpCamera.fov / 2)) * fpCamera.position.distanceTo(villa.globe.group.position)) / viewH / GLOBE.r;
      villa.globe.spin(dx * perPixel, dy * perPixel);
    },
    tapGlobe: (x, y) => (globeVisit === 'now' ? villa.globe.pick(fpCamera, x, y, viewW, viewH, 32) : null),
    setGlobeRoom: (room) => {
      globeRoom = room;
    },
    leaveGlobe: () => {
      if (!globeVisit) return;
      const had = globeVisit === 'now';
      letGoOfGlobe();
      if (povMode === 'third-person') triggerCameraPreset('globe');
      if (!had) return; // still on his way: he carries on over there
      arrivalClip = 'window';
      biggs.playClip('window', 0.28);
      emitStateSnapshot(true);
    },
    seeCity,
    turnCity,
    zoomCity: (factor) => {
      if (cityVisit) cityVisit.zoom = THREE.MathUtils.clamp(cityVisit.zoom / factor, 0.45, 1.7);
    },
    setCityRoom: (room) => {
      cityRoom = room;
    },
    leaveCity,
    showOnMap: (placeId) => {
      if (!mapVisit) return openMap(placeId);
      mapVisit.place = placeId;
      mapVisit.moved = false;
      villa.scheduleWall.showCity(placeId);
    },
    moveMap: (dx, dy) => {
      if (!mapVisit) return;
      mapVisit.moved = true;
      mapNow.z -= dx / mapNow.scale;
      mapNow.y += dy / mapNow.scale;
      keepOnMap();
    },
    zoomMap: (factor) => {
      if (!mapVisit) return;
      mapVisit.moved = true;
      const whole = wholeMapScale();
      mapNow.scale = THREE.MathUtils.clamp(mapNow.scale * factor, whole, whole * 4);
      keepOnMap();
    },
    tapMap: (x, y) => {
      if (!mapVisit) return null;
      raycaster.setFromCamera(ndc.set((x / viewW) * 2 - 1, 1 - (y / viewH) * 2), isPerspectivePov() ? fpCamera : camera);
      mapPlane.constant = -mapMiddle.x;
      const at = raycaster.ray.intersectPlane(mapPlane, mapRay);
      return at && villa.scheduleWall.cityAt(at);
    },
    setMapRoom: (room) => {
      mapRoom = room;
    },
    leaveMap: () => {
      if (!mapVisit) return;
      letGoOfMap();
      if (povMode === 'third-person') {
        triggerCameraPreset('map');
        setViewInside(true); // it never leaves the room
      }
      emitStateSnapshot(true);
    },
    setAds: villa.adSpaces.setAds,
    setBtcPrice: villa.bitcoinBoard.setPrice,
    showScheduleDay: villa.scheduleWall.showDay,
    goToSchedule,
    goToStudio,
    playSquadBattle,
    leaveStudioSet,
    walkRoof: () => standOnRoof(),
    goToRoof,
    takePhoto,
    goToMuseum: () => {
      activityMode = 'window';
      targetPose = 'window';
      activePose = 'window';
      villa.museum.hangPhotos();
      buildPathTo(MUSEUM_STOP);
      if (povMode === 'third-person') triggerCameraPreset('photos');
      emitStateSnapshot(true);
    },
    goToLibrary: () => goToLibrary(0),
    readCourse: (index) => {
      readingCourse = index;
      if (libraryVisit !== 'now') return;
      readingPage = 0;
      options.onBookOpen?.(villa.library.take(index));
    },
    turnPage: (page) => {
      if (libraryVisit !== 'now') return;
      readingPage = page;
      villa.library.turnTo(page);
    },
    setReadingRoom: (room) => {
      readingRoom = room;
    },
    leaveLibrary: () => {
      if (!libraryVisit) return;
      const had = libraryVisit === 'now';
      putBookBack();
      if (povMode === 'third-person') triggerCameraPreset('library');
      if (!had) return; // still on his way: he carries on over there
      arrivalClip = 'window';
      biggs.playClip('window', 0.28);
      emitStateSnapshot(true);
    },
    setCourses: villa.library.setCourses,
    takeOutPhone,
    takeOutRemote,
    putAwayRemote,
    pressRemoteButton: (index: number) => biggs.pressRemoteButton(index),
    putAwayPhone: () => {
      if (!usingPhone && phoneWait === null) return;
      releasePhone();
      // Tuck phone right back into his pocket where he's standing — no random walk
      const idleClip: BiggsClipName = onASeat() ? seat?.spot.clip ?? 'lounge' : currentFloor === 'downstairs' ? 'showroom' : 'window';
      arrivalClip = idleClip;
      biggs.playClip(idleClip, 0.28);
      showroomFocusHoldTimer = 10;
      if (povMode === 'third-person') triggerCameraPreset(houseView());
      emitStateSnapshot(true);
    },
    openStudioPc,
    closeStudioPc: () => {
      if (!usingPc && pcWait === null) return;
      releasePc();
      if (povMode === 'third-person') {
        triggerCameraPreset('upstairs');
      }
      emitStateSnapshot(true);
    },
    putAwayBookingFolder: () => {
      if (!holdingFolder && !fetchingFolder) return;
      releaseFolder();
      // Away again where he's standing, back to the room he's in
      arrivalClip = currentFloor === 'downstairs' ? 'showroom' : 'window';
      if (waypoints.length === 0) biggs.playClip(arrivalClip, 0.28);
      showroomFocusHoldTimer = 10;
      if (povMode === 'third-person') {
        triggerCameraPreset(houseView());
      }
      emitStateSnapshot(true);
    },
    setPaused,
    setJoystick: (x, y) => {
      if (paused || disposed) return letGoOfJoystick();
      const push = Math.hypot(x, y);
      if (push > 0.05) settledIn = true;
      const fit = push > 1 ? 1 / push : 1;
      joystick.x = x * fit;
      joystick.y = y * fit;
    },
    setJogging: (on) => {
      jogButton = on && !paused && !disposed;
    },
    setDriverPov,
    toggleDriverPov,
    setNavDestination,
    setNavWaypoint,
    recenterCamera,
    zoomCamera,
    inspectShowroomItem: (slotIndex, itemTitle) => {
      activityMode = 'showroom';
      const stopIdx = slotIndex % SHOWROOM_SHOP_STOPS.length;
      commandShowroomStop(stopIdx, itemTitle);
      if (povMode === 'third-person') triggerCameraPreset('showroom');
    },
    setShoppingBagState: (count, justBagged = false) => {
      bagItemCount = Math.max(0, count);
      syncBiggsShoppingBag(justBagged);
      emitStateSnapshot(true);
    },
    setCareerEnergyRatio: (ratio) => {
      biggs.setPlumbobEnergyRatio(ratio);
    },
    setAudioInteraction: (device) => {
      applyAudioInteraction(device);
    },
    setIpodColor: (color) => {
      biggs.setIpodColor(color);
      villa.audioProps.setIpodColor(color);
    },
    setAudioWidgetOpen: (open) => {
      if (audioWidgetOpen === open) return;
      audioWidgetOpen = open;
      if (activeAudioInteraction && waypoints.length === 0) {
        frameAudioInteraction();
      }
    },
    triggerAudioGesture: (kind) => {
      biggs.triggerAudioHandGesture(kind);
      if (kind === 'tune' || activeAudioInteraction === 'radio') {
        villa.audioProps.pulseRadioKnob(kind === 'tune' ? 1 : -1);
      }
    },
    resetCamera: () => triggerCameraPreset('hero'),
    dispose: () => {
      disposed = true;
      clearCrackerBrandingCache();
      window.clearInterval(skyWeatherTimer);
      stopEngine();
      if (engineCtx) void engineCtx.close().catch(() => {});
      rooms.dispose();
      dropHeldPiece();
      stopLoop();
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      controls.removeEventListener('start', onControlsStart);
      controls.removeEventListener('change', onControlsChange);
      controls.removeEventListener('end', onControlsEnd);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('pointerup', onWindowPointerEnd);
      window.removeEventListener('pointercancel', onWindowPointerEnd);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      biggs.mixer.stopAllAction();
      biggs.dispose();
      bookingPad.dispose();
      villa.merchRack.dispose();
      villa.closet.rail.dispose();
      villa.audioProps.dispose();
      villa.cornerTv.dispose();
      window.clearTimeout(photosTimer);
      window.clearTimeout(adSpacesTimer);
      window.clearTimeout(warmupTimer);
      const cancelIdle = (window as unknown as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
      if (warmupIdle && cancelIdle) cancelIdle(warmupIdle);
      window.clearTimeout(contextLostTimer);
      mirrors.dispose();
      villa.videoReel.dispose();
      merchTextureCache.forEach((t) => t.dispose());
      merchTextureCache.clear();
      textures.disposeAll();
      markers.forEach((m) => {
        m.sprite.material.dispose();
      });
      skyline?.dispose();
      carElevator.dispose();
      const disposedMats = new Set<THREE.Material>();
      const disposedTex = new Set<THREE.Texture>();
      const releaseMat = (mat: THREE.Material | undefined) => {
        if (!mat || disposedMats.has(mat)) return;
        disposedMats.add(mat);
        for (const val of Object.values(mat as unknown as Record<string, unknown>)) {
          if ((val as THREE.Texture)?.isTexture && !disposedTex.has(val as THREE.Texture)) {
            const tex = val as THREE.Texture;
            disposedTex.add(tex);
            const img = tex.image as HTMLCanvasElement | undefined;
            tex.dispose();
            if (img && typeof HTMLCanvasElement !== 'undefined' && img instanceof HTMLCanvasElement) {
              releaseCanvas(img);
            }
          }
        }
        mat.dispose();
      };
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose?.();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => releaseMat(mat));
          } else {
            releaseMat(m.material);
          }
        } else if ((obj as THREE.Sprite).isSprite) {
          const sp = obj as THREE.Sprite;
          releaseMat(sp.material);
        }
      });
      starGeo.dispose();
      starMat.dispose();
      rainGeo.dispose();
      rainMat.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      moteTex.dispose();
      releaseCanvas(moteCanvas);
      skyTexture.dispose();
      releaseCanvas(skyCanvas);
      reflections?.dispose();
      renderer.dispose();
      // Shrink and detach canvas to free the GPU backing store cleanly without calling
      // forceContextLoss() (WEBGL_lose_context.loseContext() can trip Chromium's origin
      // context-loss lock and trigger Shader Error 0/1282 on concurrent/subsequent renders).
      releaseCanvas(renderer.domElement);
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
