import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createVillaTextures } from './textures';
import { buildVillaArchitecture } from './buildArchitecture';
import { buildDrivewayCars } from './buildCars';
import { buildBiggsCharacter, type BiggsClipName } from './buildCharacter';
import type {
  BiggsActivityMode,
  BiggsOutfitId,
  BiggsResolvedPose,
  CameraPreset,
  RoomRuntimeSync,
  RoomSceneStateSnapshot,
  TimeOfDayMode,
  VillaFloor,
  WeatherMode,
} from './types';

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
  setTimeOfDay: (mode: TimeOfDayMode) => void;
  setWeather: (mode: WeatherMode) => void;
  setCutaway: (enabled: boolean) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setRuntimeSync: (sync: RoomRuntimeSync) => void;
  goToFloor: (floor: 'upstairs' | 'downstairs') => void;
  resetCamera: () => void;
  dispose: () => void;
}

export interface VillaSceneOptions {
  container: HTMLElement;
  initialOutfit?: BiggsOutfitId;
  initialActivity?: BiggsActivityMode;
  initialTime?: TimeOfDayMode;
  initialWeather?: WeatherMode;
  initialCutaway?: boolean;
  runtimeSync: RoomRuntimeSync;
  onStateChange?: (snapshot: RoomSceneStateSnapshot) => void;
  onToast?: (message: string) => void;
}

const UPPER_Y = 3.6;
const LOWER_Y = 0.06;

const POSE_TARGETS: Record<Exclude<BiggsResolvedPose, 'walk'>, PoseTarget> = {
  window: {
    floor: 'upstairs',
    pos: new THREE.Vector3(2.02, UPPER_Y, 1.18),
    facingY: 0,
    clip: 'window',
    label: 'Looking out the upstairs glass',
  },
  work: {
    floor: 'upstairs',
    pos: new THREE.Vector3(4.15, UPPER_Y, -0.34),
    facingY: 0,
    clip: 'work',
    label: 'Producing at the studio desk',
  },
  lounge: {
    floor: 'upstairs',
    pos: new THREE.Vector3(2.05, UPPER_Y, -1.58),
    facingY: 0,
    clip: 'lounge',
    label: 'Chilling on the loft sofa',
  },
  sleep: {
    floor: 'upstairs',
    pos: new THREE.Vector3(4.35, UPPER_Y + 0.04, -2.52),
    facingY: 0,
    clip: 'sleep',
    label: 'Sleeping in the loft bed',
  },
  showroom: {
    floor: 'downstairs',
    pos: new THREE.Vector3(2.55, LOWER_Y, -1.65),
    facingY: 0.25,
    clip: 'showroom',
    label: 'Browsing the Biggs Showroom',
  },
};

function resolveLiveTimeSlot(date: Date): Exclude<TimeOfDayMode, 'live'> {
  const h = date.getHours() + date.getMinutes() / 60;
  if (h >= 6.5 && h < 11) return 'morning';
  if (h >= 11 && h < 17.5) return 'afternoon';
  if (h >= 17.5 && h < 20.5) return 'sunset';
  return 'night';
}

const TIME_PALETTES: Record<
  Exclude<TimeOfDayMode, 'live'>,
  {
    bgTop: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    sunColor: number;
    sunIntensity: number;
    sunPos: [number, number, number];
    interiorBoost: number;
    exteriorBoost: number;
    carLightsOn: boolean;
    starsOpacity: number;
    exposure: number;
  }
> = {
  morning: {
    bgTop: 0xd9e6f4,
    hemiSky: 0xfff0dd,
    hemiGround: 0x8b8278,
    hemiIntensity: 1.05,
    sunColor: 0xffe4be,
    sunIntensity: 1.9,
    sunPos: [14, 15, 11],
    interiorBoost: 0.72,
    exteriorBoost: 0.35,
    carLightsOn: false,
    starsOpacity: 0,
    exposure: 1.08,
  },
  afternoon: {
    bgTop: 0xdce5f0,
    hemiSky: 0xeef5ff,
    hemiGround: 0x8f887d,
    hemiIntensity: 1.15,
    sunColor: 0xfff8ec,
    sunIntensity: 2.05,
    sunPos: [-9, 19, 14],
    interiorBoost: 0.9,
    exteriorBoost: 0.25,
    carLightsOn: false,
    starsOpacity: 0,
    exposure: 1.06,
  },
  sunset: {
    bgTop: 0x3b334f,
    hemiSky: 0xffa776,
    hemiGround: 0x453b4a,
    hemiIntensity: 0.75,
    sunColor: 0xff8b4d,
    sunIntensity: 1.75,
    sunPos: [-17, 7, 10],
    interiorBoost: 1.45,
    exteriorBoost: 1.25,
    carLightsOn: true,
    starsOpacity: 0.35,
    exposure: 1.02,
  },
  night: {
    bgTop: 0x0d1424,
    hemiSky: 0x4b6399,
    hemiGround: 0x191d29,
    hemiIntensity: 0.42,
    sunColor: 0x99b8ff,
    sunIntensity: 0.75,
    sunPos: [-12, 16, 9],
    interiorBoost: 1.85,
    exteriorBoost: 1.95,
    carLightsOn: true,
    starsOpacity: 0.95,
    exposure: 1.05,
  },
};

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: THREE.Vector3; target: THREE.Vector3; zoom: number }
> = {
  // Exact 3/4 front-left architectural angle matching IMG_4312 with balanced HUD clearance!
  hero: {
    pos: new THREE.Vector3(-12.2, 9.6, 15.8),
    target: new THREE.Vector3(-0.2, 2.35, 0.55),
    zoom: 0.96,
  },
  upstairs: {
    pos: new THREE.Vector3(6.8, 9.8, 12.6),
    target: new THREE.Vector3(2.8, 4.75, -0.6),
    zoom: 1.62,
  },
  showroom: {
    pos: new THREE.Vector3(4.5, 4.6, 13.8),
    target: new THREE.Vector3(2.55, 1.55, -0.75),
    zoom: 1.65,
  },
  cars: {
    pos: new THREE.Vector3(-10.5, 6.2, 13.5),
    target: new THREE.Vector3(-2.5, 0.65, 3.65),
    zoom: 1.62,
  },
};

const SHOWROOM_PHONE_VIEW = {
  pos: new THREE.Vector3(4.3, 3.6, 13.8),
  target: new THREE.Vector3(3.2, 1.0, 0.3),
  zoom: 2.9,
};

export function createVillaScene(options: VillaSceneOptions): VillaSceneController {
  const { container } = options;
  const isMobile = window.innerWidth < 768;

  // =========================================================
  // RENDERER, SCENE, ORTHOGRAPHIC CAMERA & ORBIT CONTROLS
  // =========================================================
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdce5f0);

  const baseFrustumSize = 13.8;
  const getAspect = () =>
    Math.max(0.35, (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight));
  const getFrustumForAspect = (aspect: number) =>
    aspect < 1 ? baseFrustumSize * Math.min(1.65, 1.02 / aspect) : baseFrustumSize;

  const initAspect = getAspect();
  const initFrustum = getFrustumForAspect(initAspect);
  const camera = new THREE.OrthographicCamera(
    (-initFrustum * initAspect) / 2,
    (initFrustum * initAspect) / 2,
    initFrustum / 2,
    -initFrustum / 2,
    -40,
    90
  );
  camera.position.copy(CAMERA_PRESETS.hero.pos);
  camera.zoom = CAMERA_PRESETS.hero.zoom;
  camera.updateProjectionMatrix();

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.target.copy(CAMERA_PRESETS.hero.target);
  controls.minZoom = 0.58;
  controls.maxZoom = 3.6;
  controls.minPolarAngle = 0.18;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.enablePan = true;
  controls.panSpeed = 0.85;
  controls.rotateSpeed = 0.78;
  controls.update();

  // =========================================================
  // BUILD SCENE MODULES (TEXTURES, ARCHITECTURE, CARS, BIGGS)
  // =========================================================
  const textures = createVillaTextures();
  const villa = buildVillaArchitecture(textures);
  const cars = buildDrivewayCars();
  const biggs = buildBiggsCharacter(textures, options.initialOutfit ?? 'teal-tank');

  scene.add(villa.group);
  scene.add(cars.group);
  scene.add(biggs.root);

  // Start Biggs at the iconic upstairs floor-to-ceiling window (matching IMG_4312!)
  biggs.root.position.copy(POSE_TARGETS.window.pos);
  biggs.root.rotation.y = POSE_TARGETS.window.facingY;

  // =========================================================
  // LIGHTING, STARS, CLOUDS & 3D RAIN SYSTEM
  // =========================================================
  const hemiLight = new THREE.HemisphereLight(0xeef5ff, 0x8f887d, 1.15);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff8ec, 2.05);
  sunLight.position.set(-9, 19, 14);
  sunLight.castShadow = true;
  const shadowRes = isMobile ? 1024 : 2048;
  sunLight.shadow.mapSize.set(shadowRes, shadowRes);
  sunLight.shadow.camera.left = -13;
  sunLight.shadow.camera.right = 13;
  sunLight.shadow.camera.top = 13;
  sunLight.shadow.camera.bottom = -13;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 55;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);

  // Subtle cool rim fill light from opposite side for crisp miniature volume
  const rimLight = new THREE.DirectionalLight(0xcfe4ff, 0.42);
  rimLight.position.set(14, 10, -12);
  scene.add(rimLight);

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

  // Low-poly stylized drifting clouds (visible in cloudy / rain weather)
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

  // 3D Rain Streak System
  const rainCount = isMobile ? 220 : 420;
  const rainPositions = new Float32Array(rainCount * 6);
  const rainSeeds = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    const rx = (Math.random() - 0.5) * 18;
    const ry = Math.random() * 13;
    const rz = (Math.random() - 0.5) * 15;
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

  // =========================================================
  // MULTI-FLOOR PATHFINDING ENGINE (UPSTAIRS <-> STAIRS <-> DOWNSTAIRS)
  // =========================================================
  let activityMode: BiggsActivityMode = options.initialActivity ?? 'auto';
  let timeMode: TimeOfDayMode = options.initialTime ?? 'live';
  let weatherMode: WeatherMode = options.initialWeather ?? 'clear';
  let cutawayEnabled = options.initialCutaway ?? false;
  let runtimeSync: RoomRuntimeSync = { ...options.runtimeSync };

  let currentFloor: VillaFloor = 'upstairs';
  let activePose: BiggsResolvedPose = 'window';
  let targetPose: Exclude<BiggsResolvedPose, 'walk'> = 'window';
  let waypoints: Waypoint[] = [];
  let arrivalClip: BiggsClipName = 'window';
  let arrivalFacingY = 0;
  let arrivalFloor: 'upstairs' | 'downstairs' = 'upstairs';
  let patrolTimer = 0;
  let patrolIndex = 0;
  let autoCycleTimer = 0;
  let autoCycleStep = 0;
  let carFlashTimer = 0;
  let lastNotifiedKey = '';

  const { xCenter: sx, bottomZ: sbz, topZ: stz, bottomY: sby, topY: sty } = villa.stairwayConfig;

  function appendUpstairsRoute(
    path: Waypoint[],
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number
  ) {
    // Open corridor hubs upstairs avoiding the sofa/coffee-table zone (x: 1.05..3.05, z: -2.15..-0.35)
    const AISLE_X = 3.25;
    const BACK_Z = -2.85;
    const FRONT_Z = 1.02;

    const fromBack = fromZ < -2.2;
    const toBack = toZ < -2.2;
    const fromFront = fromZ > 0.25;
    const toFront = toZ > 0.25;

    if (fromBack && toBack) {
      path.push({ x: toX, y: UPPER_Y, z: toZ });
      return;
    }
    if (fromFront && toFront) {
      path.push({ x: toX, y: UPPER_Y, z: toZ });
      return;
    }

    // Route smoothly through the clear center aisle (x = 3.25) between the sofa and desk/bed
    if (fromFront) {
      path.push({ x: AISLE_X, y: UPPER_Y, z: FRONT_Z });
    } else if (fromBack) {
      path.push({ x: AISLE_X, y: UPPER_Y, z: BACK_Z });
    } else if (fromX < 3.1) {
      // Starting from sofa: step forward to front walkway, then to aisle
      path.push({ x: fromX, y: UPPER_Y, z: FRONT_Z });
      path.push({ x: AISLE_X, y: UPPER_Y, z: FRONT_Z });
    } else {
      path.push({ x: AISLE_X, y: UPPER_Y, z: fromZ });
    }

    if (toBack) {
      path.push({ x: AISLE_X, y: UPPER_Y, z: BACK_Z });
    } else if (toFront) {
      path.push({ x: AISLE_X, y: UPPER_Y, z: FRONT_Z });
    } else if (toX < 3.1) {
      // Heading to sofa: approach cleanly from front walkway
      path.push({ x: AISLE_X, y: UPPER_Y, z: FRONT_Z });
      path.push({ x: toX, y: UPPER_Y, z: FRONT_Z });
    } else {
      path.push({ x: AISLE_X, y: UPPER_Y, z: toZ });
    }

    path.push({ x: toX, y: UPPER_Y, z: toZ });
  }

  function buildPathTo(destination: PoseTarget) {
    const start = biggs.root.position.clone();
    const startFloor: 'upstairs' | 'downstairs' =
      start.y > 1.85 ? 'upstairs' : 'downstairs';

    const path: Waypoint[] = [];

    if (startFloor === destination.floor) {
      if (startFloor === 'upstairs') {
        appendUpstairsRoute(path, start.x, start.z, destination.pos.x, destination.pos.z);
      } else {
        path.push({ x: destination.pos.x, y: destination.pos.y, z: destination.pos.z });
      }
    } else if (startFloor === 'upstairs' && destination.floor === 'downstairs') {
      // Upstairs -> Clear Corridors -> Top Landing -> Descend Floating Oak Stairs -> Downstairs Showroom
      appendUpstairsRoute(path, start.x, start.z, 1.15, -2.85);
      path.push({ x: sx, y: sty, z: stz - 0.35 });
      path.push({ x: sx, y: sby, z: sbz + 0.25, isStair: true });
      path.push({ x: 1.15, y: LOWER_Y, z: 0.95 });
      path.push({ x: destination.pos.x, y: destination.pos.y, z: destination.pos.z });
    } else {
      // Downstairs -> Bottom Landing -> Climb Floating Oak Stairs -> Top Landing -> Clear Corridors -> Destination
      path.push({ x: 1.05, y: LOWER_Y, z: 0.95 });
      path.push({ x: sx, y: sby, z: sbz + 0.25 });
      path.push({ x: sx, y: sty, z: stz - 0.35, isStair: true });
      path.push({ x: 1.15, y: UPPER_Y, z: -2.85 });
      appendUpstairsRoute(path, 1.15, -2.85, destination.pos.x, destination.pos.z);
    }

    waypoints = path;
    arrivalClip = destination.clip;
    arrivalFacingY = destination.facingY;
    arrivalFloor = destination.floor;
  }

  function commandPose(pose: Exclude<BiggsResolvedPose, 'walk'>) {
    targetPose = pose;
    activePose = pose;
    buildPathTo(POSE_TARGETS[pose]);
  }

  // Patrol stops covering BOTH upstairs & downstairs so Biggs climbs up & down continuously in Walk mode!
  const PATROL_STOPS: { floor: 'upstairs' | 'downstairs'; pos: THREE.Vector3; facingY: number; clip: BiggsClipName }[] = [
    { floor: 'upstairs', pos: new THREE.Vector3(2.02, UPPER_Y, 1.18), facingY: 0, clip: 'window' },
    { floor: 'downstairs', pos: new THREE.Vector3(2.55, LOWER_Y, -1.65), facingY: 0.25, clip: 'showroom' },
    { floor: 'downstairs', pos: new THREE.Vector3(3.15, LOWER_Y, -0.45), facingY: 0.4, clip: 'showroom' },
    { floor: 'upstairs', pos: new THREE.Vector3(3.15, UPPER_Y, 0.75), facingY: -0.35, clip: 'window' },
  ];

  function resolveAutoTarget(): Exclude<BiggsResolvedPose, 'walk'> {
    const timeSlot = timeMode === 'live' ? resolveLiveTimeSlot(new Date()) : timeMode;
    if (timeSlot === 'night') return 'sleep';
    if (runtimeSync.isPlayingMusic) return 'work';
    const cycle: Exclude<BiggsResolvedPose, 'walk'>[] = ['window', 'showroom', 'work', 'lounge'];
    return cycle[autoCycleStep % cycle.length];
  }

  function applyActivityMode(mode: BiggsActivityMode) {
    activityMode = mode;
    if (mode === 'auto') {
      const next = resolveAutoTarget();
      commandPose(next);
    } else if (mode === 'walk') {
      activePose = 'walk';
      patrolTimer = 0;
      const stop = PATROL_STOPS[patrolIndex % PATROL_STOPS.length];
      buildPathTo({ ...stop, label: 'Walking around the villa' });
    } else {
      commandPose(mode);
    }
    emitStateSnapshot(true);
  }

  function computeStatusText(): string {
    const resolvedTime = timeMode === 'live' ? resolveLiveTimeSlot(new Date()) : timeMode;
    if (currentFloor === 'stairs') {
      return arrivalFloor === 'downstairs' ? 'Walking downstairs to Showroom' : 'Heading upstairs to Studio';
    }
    if (waypoints.length > 0) {
      return arrivalFloor === 'downstairs' ? 'Heading to Biggs Showroom' : 'Moving through Upstairs Loft';
    }
    if (activityMode === 'auto') {
      if (resolvedTime === 'night') return 'Sleeping · Night Auto-Sync';
      if (runtimeSync.isPlayingMusic) {
        return runtimeSync.currentTrackTitle
          ? `Studio Session · ${runtimeSync.currentTrackTitle}`
          : 'Studio Session · Music Playing';
      }
    }
    if (activePose === 'walk') return 'Exploring Upstairs & Downstairs';
    return POSE_TARGETS[targetPose].label;
  }

  function emitStateSnapshot(force = false) {
    const resolvedTimeSlot = timeMode === 'live' ? resolveLiveTimeSlot(new Date()) : timeMode;
    const snap: RoomSceneStateSnapshot = {
      resolvedPose: activePose,
      floor: currentFloor,
      isMoving: waypoints.length > 0,
      resolvedTimeSlot,
      statusText: computeStatusText(),
    };
    const key = `${snap.resolvedPose}|${snap.floor}|${snap.isMoving}|${snap.resolvedTimeSlot}|${snap.statusText}`;
    if (force || key !== lastNotifiedKey) {
      lastNotifiedKey = key;
      options.onStateChange?.(snap);
    }
  }

  // Smooth Camera Preset Transition State
  let camTransition: {
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
    startTarget: THREE.Vector3;
    endTarget: THREE.Vector3;
    startZoom: number;
    endZoom: number;
    t: number;
  } | null = null;

  function triggerCameraPreset(preset: CameraPreset) {
    // Upright phones get a closer look at the shop floor, or the merch is too small to see
    const p = preset === 'showroom' && getAspect() < 0.8 ? SHOWROOM_PHONE_VIEW : CAMERA_PRESETS[preset];
    camTransition = {
      startPos: camera.position.clone(),
      endPos: p.pos.clone(),
      startTarget: controls.target.clone(),
      endTarget: p.target.clone(),
      startZoom: camera.zoom,
      endZoom: p.zoom,
      t: 0,
    };
  }

  // Cancel preset tween if user manually interacts with camera
  const onControlsStart = () => {
    camTransition = null;
  };
  controls.addEventListener('start', onControlsStart);

  // =========================================================
  // RAYCAST CLICK-TO-INTERACT (TAP FURNITURE OR CARS!)
  // =========================================================
  const raycaster = new THREE.Raycaster();
  const pointerDownPos = new THREE.Vector2();
  const ndc = new THREE.Vector2();

  const onPointerDown = (ev: PointerEvent) => {
    pointerDownPos.set(ev.clientX, ev.clientY);
  };

  const onPointerUp = (ev: PointerEvent) => {
    // Ignore drags (orbiting/panning)
    const dist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
    if (dist > 7) return;

    const rect = renderer.domElement.getBoundingClientRect();
    ndc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);

    // Check interactive furniture zones first
    const furnHits = raycaster.intersectObjects(villa.interactables, true);
    if (furnHits.length > 0) {
      let obj: THREE.Object3D | null = furnHits[0].object;
      let merchLabel: string | undefined;
      while (obj && !obj.userData.villaAction) {
        merchLabel ??= obj.userData.merchLabel;
        obj = obj.parent;
      }
      if (obj?.userData.villaAction) {
        const action = obj.userData.villaAction as Exclude<BiggsResolvedPose, 'walk'>;
        applyActivityMode(action);
        options.onToast?.(merchLabel ?? `Guiding Biggs to ${obj.userData.villaLabel}`);
        return;
      }
    }

    // Check luxury cars for headlight flash easter egg!
    const carHits = raycaster.intersectObjects(cars.carClickTargets, true);
    if (carHits.length > 0) {
      let obj: THREE.Object3D | null = carHits[0].object;
      while (obj && !obj.userData.carName) {
        obj = obj.parent;
      }
      carFlashTimer = 1.2;
      options.onToast?.(`${obj?.userData.carName || 'Whip'} · Headlights flashed`);
    }
  };

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);

  // =========================================================
  // RESPONSIVE RESIZE OBSERVER
  // =========================================================
  const handleResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    const aspect = Math.max(0.35, w / h);
    const frustum = getFrustumForAspect(aspect);
    camera.left = (-frustum * aspect) / 2;
    camera.right = (frustum * aspect) / 2;
    camera.top = frustum / 2;
    camera.bottom = -frustum / 2;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  const resizeObserver = new ResizeObserver(handleResize);
  resizeObserver.observe(container);
  window.addEventListener('resize', handleResize);

  // =========================================================
  // ENVIRONMENT & CUTAWAY STATE APPLICATION
  // =========================================================
  const targetBgColor = new THREE.Color(0xdce5f0);
  const targetHemiSky = new THREE.Color(0xeef5ff);
  const targetHemiGround = new THREE.Color(0x8f887d);
  const targetSunColor = new THREE.Color(0xfff8ec);
  const targetSunPos = new THREE.Vector3(-9, 19, 14);

  function updateEnvironment(dt: number, elapsed: number) {
    const slot = timeMode === 'live' ? resolveLiveTimeSlot(new Date()) : timeMode;
    const pal = TIME_PALETTES[slot];

    // Weather modifies sky tone, sun intensity, and cobblestone wetness
    const isRain = weatherMode === 'rain';
    const isCloudy = weatherMode === 'cloudy';
    const weatherDim = isRain ? 0.52 : isCloudy ? 0.72 : 1.0;

    targetBgColor.setHex(pal.bgTop);
    if (isRain) {
      targetBgColor.lerp(new THREE.Color(slot === 'night' ? 0x09101d : 0x6f7f91), 0.55);
    } else if (isCloudy) {
      targetBgColor.lerp(new THREE.Color(slot === 'night' ? 0x151e30 : 0x9fb0c2), 0.35);
    }

    const lerpRate = Math.min(1, dt * 3.5);
    (scene.background as THREE.Color).lerp(targetBgColor, lerpRate);

    targetHemiSky.setHex(pal.hemiSky);
    targetHemiGround.setHex(pal.hemiGround);
    hemiLight.color.lerp(targetHemiSky, lerpRate);
    hemiLight.groundColor.lerp(targetHemiGround, lerpRate);
    hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, pal.hemiIntensity * (isRain ? 0.85 : 1), lerpRate);

    targetSunColor.setHex(pal.sunColor);
    sunLight.color.lerp(targetSunColor, lerpRate);
    sunLight.intensity = THREE.MathUtils.lerp(sunLight.intensity, pal.sunIntensity * weatherDim, lerpRate);
    targetSunPos.set(...pal.sunPos);
    sunLight.position.lerp(targetSunPos, lerpRate);

    renderer.toneMappingExposure = THREE.MathUtils.lerp(renderer.toneMappingExposure, pal.exposure, lerpRate);

    // Interior warm architectural lighting (dims softly when sleeping at night!)
    const sleepingDim = activePose === 'sleep' && waypoints.length === 0 ? 0.42 : 1.0;
    const interiorBase = [5.5, 2.8, 6.2, 3.6];
    villa.interiorLights.forEach((l, i) => {
      const targetI = interiorBase[i] * pal.interiorBoost * (i === 0 ? sleepingDim : 1);
      l.intensity = THREE.MathUtils.lerp(l.intensity, targetI, lerpRate);
    });
    const extBase = [2.6, 2.2];
    villa.exteriorLights.forEach((l, i) => {
      l.intensity = THREE.MathUtils.lerp(l.intensity, extBase[i] * pal.exteriorBoost, lerpRate);
    });
    villa.emissiveWarmMaterials.forEach((m) => {
      m.emissiveIntensity = THREE.MathUtils.lerp(m.emissiveIntensity, 1.1 + pal.interiorBoost * 0.7, lerpRate);
    });

    // Studio DAW monitor pulses subtly when music is playing or Biggs is working
    const monitorPulse =
      runtimeSync.isPlayingMusic || activePose === 'work'
        ? 0.85 + Math.sin(elapsed * 5.2) * 0.2
        : 0.45;
    villa.monitorMat.emissiveIntensity = monitorPulse;

    // Car headlights & taillights glow at sunset/night or when flashed!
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

    // Wet cobblestone sheen during rain!
    villa.cobblestoneMat.roughness = THREE.MathUtils.lerp(
      villa.cobblestoneMat.roughness,
      isRain ? 0.36 : 0.86,
      lerpRate
    );

    // Stars
    starMat.opacity = THREE.MathUtils.lerp(
      starMat.opacity,
      isRain ? pal.starsOpacity * 0.2 : pal.starsOpacity,
      lerpRate
    );
    starField.rotation.y += dt * 0.008;

    // Drifting clouds
    cloudGroup.visible = isCloudy || isRain;
    if (cloudGroup.visible) {
      cloudMat.color.setHex(slot === 'night' ? 0x2d3b55 : isRain ? 0x9aa6b5 : 0xf4f7fb);
      clouds.forEach((c, idx) => {
        c.position.x += dt * (0.32 + idx * 0.07);
        if (c.position.x > 12) c.position.x = -12;
      });
    }

    // Falling 3D rain streaks
    rainLines.visible = isRain;
    if (isRain) {
      const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < rainCount; i++) {
        let ry = arr[i * 6 + 1] - dt * 15.5;
        if (ry < 0) ry = 12.5 + Math.random() * 2;
        const rx = rainSeeds[i * 3];
        const rz = rainSeeds[i * 3 + 2];
        arr[i * 6] = rx;
        arr[i * 6 + 1] = ry;
        arr[i * 6 + 2] = rz;
        arr[i * 6 + 3] = rx - 0.12;
        arr[i * 6 + 4] = ry - 0.55;
        arr[i * 6 + 5] = rz;
      }
      posAttr.needsUpdate = true;
    }

    // Subtle breeze swaying ornamental grasses
    const windAmp = isRain ? 0.08 : 0.028;
    villa.grassBlades.forEach((tuft, idx) => {
      tuft.rotation.z = Math.sin(elapsed * 2.2 + idx * 1.1) * windAmp;
    });

    // Cutaway roof & glass transparency
    villa.cutawayRoofGroup.visible = !cutawayEnabled;
    const targetGlassOpacity = cutawayEnabled ? 0.06 : 0.24;
    villa.frontGlassMeshes.forEach((mesh) => {
      const mat = mesh.material as THREE.MeshPhysicalMaterial;
      mat.opacity = THREE.MathUtils.lerp(mat.opacity, targetGlassOpacity, lerpRate);
    });
  }

  // =========================================================
  // MAIN ANIMATION LOOP
  // =========================================================
  const clock = new THREE.Clock();
  let rafId = 0;
  let disposed = false;

  const animate = () => {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);

    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.getElapsedTime();

    // 1. Update smooth camera preset transition
    if (camTransition) {
      camTransition.t = Math.min(1, camTransition.t + dt * 2.1);
      const ease = 1 - Math.pow(1 - camTransition.t, 3);
      camera.position.lerpVectors(camTransition.startPos, camTransition.endPos, ease);
      controls.target.lerpVectors(camTransition.startTarget, camTransition.endTarget, ease);
      camera.zoom = THREE.MathUtils.lerp(camTransition.startZoom, camTransition.endZoom, ease);
      camera.updateProjectionMatrix();
      if (camTransition.t >= 1) camTransition = null;
    }
    controls.update();

    // 2. Auto-mode gentle schedule & live sync check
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

    // 3. Multi-floor waypoint navigation (including smooth stair climbing!)
    if (waypoints.length > 0) {
      const wp = waypoints[0];
      const pos = biggs.root.position;
      const dx = wp.x - pos.x;
      const dy = wp.y - pos.y;
      const dz = wp.z - pos.z;
      const dist = Math.hypot(dx, dy, dz);
      const speed = wp.isStair ? 1.55 : 2.15;

      // Determine floor state & animation clip
      if (wp.isStair || (pos.y > LOWER_Y + 0.25 && pos.y < UPPER_Y - 0.25)) {
        currentFloor = 'stairs';
        biggs.playClip('climb', 0.22);
      } else {
        currentFloor = pos.y > 1.85 ? 'upstairs' : 'downstairs';
        biggs.playClip('walk', 0.22);
      }

      if (dist <= speed * dt + 0.04) {
        pos.set(wp.x, wp.y, wp.z);
        waypoints.shift();
        if (waypoints.length === 0) {
          currentFloor = arrivalFloor;
          biggs.playClip(arrivalClip, 0.34);
          emitStateSnapshot();
        }
      } else {
        pos.x += (dx / dist) * speed * dt;
        pos.y += (dy / dist) * speed * dt;
        pos.z += (dz / dist) * speed * dt;

        // Smoothly rotate to face movement direction
        const horizLen = Math.hypot(dx, dz);
        if (horizLen > 0.01) {
          const desiredYaw = Math.atan2(dx, dz);
          let diff = desiredYaw - biggs.root.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          biggs.root.rotation.y += diff * Math.min(1, dt * 10);
        }
      }
    } else {
      // Smoothly settle to destination facing angle
      let diff = arrivalFacingY - biggs.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      biggs.root.rotation.y += diff * Math.min(1, dt * 7);

      // In Walk patrol mode, pause briefly then head to the next upstairs/downstairs stop!
      if (activityMode === 'walk') {
        patrolTimer += dt;
        if (patrolTimer > 3.2) {
          patrolTimer = 0;
          patrolIndex = (patrolIndex + 1) % PATROL_STOPS.length;
          const nextStop = PATROL_STOPS[patrolIndex];
          buildPathTo({ ...nextStop, label: 'Walking around the villa' });
        }
      }
    }

    // 4. Advance AnimationMixer & secondary motion (locs, Cuban chain, Zzz sprites)
    biggs.mixer.update(dt);
    biggs.updateSecondaryMotion(
      elapsed,
      biggs.getCurrentClip() === 'sleep' && waypoints.length === 0
    );

    // 5. Update day-night lighting, weather, and HUD snapshot
    villa.merchRack.update(elapsed);
    updateEnvironment(dt, elapsed);
    emitStateSnapshot();

    renderer.render(scene, camera);
  };

  applyActivityMode(activityMode);
  animate();

  return {
    setActivityMode: (mode) => applyActivityMode(mode),
    setOutfit: (outfit) => biggs.setOutfit(outfit),
    setTimeOfDay: (mode) => {
      timeMode = mode;
      if (activityMode === 'auto') {
        const desired = resolveAutoTarget();
        if (desired !== targetPose) commandPose(desired);
      }
      emitStateSnapshot(true);
    },
    setWeather: (mode) => {
      weatherMode = mode;
    },
    setCutaway: (enabled) => {
      cutawayEnabled = enabled;
    },
    setCameraPreset: (preset) => triggerCameraPreset(preset),
    setRuntimeSync: (sync) => {
      const prevPlaying = runtimeSync.isPlayingMusic;
      runtimeSync = { ...sync };
      if (activityMode === 'auto' && prevPlaying !== runtimeSync.isPlayingMusic) {
        const desired = resolveAutoTarget();
        if (desired !== targetPose) commandPose(desired);
      }
      emitStateSnapshot(true);
    },
    goToFloor: (floor) => {
      if (floor === 'downstairs') {
        applyActivityMode('showroom');
        options.onToast?.('Biggs is walking downstairs to the Showroom');
      } else {
        applyActivityMode('window');
        options.onToast?.('Biggs is heading upstairs to the Studio Loft');
      }
    },
    resetCamera: () => triggerCameraPreset('hero'),
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', onControlsStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      biggs.mixer.stopAllAction();
      villa.merchRack.dispose();
      textures.disposeAll();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose?.();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material?.dispose?.();
          }
        }
      });
      starGeo.dispose();
      starMat.dispose();
      rainGeo.dispose();
      rainMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
