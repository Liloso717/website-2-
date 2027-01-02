export type BiggsActivityMode =
  | 'auto'
  | 'window'
  | 'work'
  | 'lounge'
  | 'showroom'
  | 'walk'
  | 'sleep';

export type BiggsResolvedPose =
  | 'window'
  | 'work'
  | 'lounge'
  | 'showroom'
  | 'walk'
  | 'sleep';

export type BiggsOutfitId = 'teal-tank' | 'cream-denim' | 'biggs-717';

/** Daylight is real Nashville time now — no manual modes, just the slot the sun is in. */
export type TimeOfDayMode = 'morning' | 'afternoon' | 'sunset' | 'night';

export type CameraPreset =
  | 'hero'
  | 'corner-fl'
  | 'corner-fr'
  | 'corner-br'
  | 'corner-bl'
  | 'front'
  | 'side'
  | 'above'
  | 'cars'
  | 'billboard'
  | 'street-sign'
  | 'mailbox'
  | 'bitcoin'
  | 'front-door'
  | 'hall'
  | 'roof'
  | 'ledge'
  | 'closet'
  | 'studio-banner'
  | 'shop-tv'
  | 'showroom'
  | 'shop-corner'
  | 'rack'
  | 'lockers'
  | 'blankRoom'
  | 'upstairs'
  | 'loft-corner'
  | 'vip-lounge'
  | 'studio'
  | 'bedroom'
  | 'bio'
  | 'photos'
  | 'art'
  | 'jewelry'
  | 'videos'
  | 'library'
  | 'library-open'
  | 'king-throne'
  | 'globe'
  | 'clock'
  | 'museum-corner'
  | 'tv'
  | 'calendar'
  | 'map'
  | 'ugc'
  | 'studio-corner'
  | 'pool'
  | 'high-dive'
  | 'in-bowl'
  | 'roof-walk'
  | 'bar'
  | 'gym'
  | 'run'
  | 'selfie'
  | 'mancave'
  | 'game-tv'
  | 'truck'
  | 'backyard'
  | 'patio'
  | 'daybed'
  | 'fire-pit'
  | 'stage';

/** The props Biggs can shoot content on, in the UGC studio and out by the river */
export type StudioSet = 'pool' | 'dive' | 'treadmill' | 'lift' | 'selfie' | 'cave' | 'swim' | 'daybed' | 'fire' | 'stage' | 'roof';

/** Parts of the site that open over the villa */
export type VillaPage = 'bio' | 'media' | 'calendar' | 'newsletter' | 'member';

export type ShowroomPovMode = 'third-person' | 'second-person' | 'first-person';

/** The fixed cameras: behind Biggs, in front of him, through his eyes, or the house from outside */
export type VillaView = 'behind' | 'facing' | 'eyes' | 'house';

/** Rooms Biggs can be sent to, and the two things on his wall */
export type VillaPlace = 'shop' | 'blankRoom' | 'studio' | 'garage' | 'loft' | 'vip' | 'museum' | 'yard' | 'front' | 'roof' | 'ledge' | 'closet' | 'calendar' | 'map';

export type VillaFloor = 'upstairs' | 'downstairs' | 'stairs';

export type MerchTryOnSlot = 'tops' | 'bottoms' | 'headwear';

export interface ShowroomMerchSpec {
  itemId: string;
  title: string;
  category: MerchTryOnSlot;
  isLongSleeve?: boolean;
  frontImageUrl: string;
  backImageUrl?: string | null;
  priceLabel?: string;
}

export interface RoomRuntimeSync {
  isPlayingMusic: boolean;
  currentTrackTitle?: string;
  currentTrackArtist?: string;
  playbackPercent?: number;
  activeVisitorsCount?: number;
  completedTasksCount?: number;
  userDisplayName?: string;
}

export interface RoomSceneStateSnapshot {
  resolvedPose: BiggsResolvedPose;
  floor: VillaFloor;
  isMoving: boolean;
  resolvedTimeSlot: TimeOfDayMode;
  /** "Nashville 5:42 PM · Rain · 58°" — real time and weather, read-only */
  skyLabel?: string;
  statusText: string;
  shoppingSpotLabel?: string;
  baggedCount?: number;
  povMode?: ShowroomPovMode;
  view?: VillaView;
  holdingItemId?: string | null;
  holdingItemFlipped?: boolean;
  holdingBookingFolder?: boolean;
  /** Seated on the 2F Museum King Jumbo Throne */
  onKingThrone?: boolean;
  /** Holding the oversized Jumbo Art Album open in his hands */
  holdingArtAlbum?: boolean;
  /** Current artwork plate index (0-based) in the held Jumbo Art Album */
  artAlbumPage?: number;
  /** Total plates in the Jumbo Art Album */
  artAlbumTotal?: number;
  /** True when camera is squared onto the held jumbo book pages in 1st-person close view */
  artAlbumCloseView?: boolean;
  /** The calendar or tour map on his wall fills the view */
  readingWall?: boolean;
  /** The studio prop he's on, ready to be photographed */
  studioSet?: StudioSet | null;
  /** Walking about on the roof */
  roamingRoof?: boolean;
  /** Standing somewhere he could sit down, on whatever's next to him or on the floor */
  canSit?: boolean;
  /** What the button for that says */
  sitLabel?: string;
  /** Sitting down, or lying down */
  sittingDown?: boolean;
  /** He's out the back door, in the yard */
  inYard?: boolean;
  /** The room he's in */
  place?: VillaPlace;
  usingPhone?: boolean;
  phoneUnlocked?: boolean;
  writingBooking?: boolean;
  tryingOnItemId?: string | null;
  focusedPropLabel?: string | null;
  isDancing?: boolean;
  driving?: { name: string; speedMph: number; driverPov?: boolean; arriving?: boolean } | null;
  /** On foot at Nashville street level (free-roam map + orbit apply) */
  cityWalk?: boolean;
  /** In a car or out in Nashville — the house TV remote and its sound stay in the house */
  awayFromHouse?: boolean;
}

export interface PlayerOverheadScreenAnchor {
  x: number;
  y: number;
  visible: boolean;
}

export interface PhoneScreenAnchor {
  x: number;
  y: number;
  visible: boolean;
  openAmount: number;
  dragging: boolean;
  unlocked: boolean;
}

export interface ShopTvScreenProjection {
  visible: boolean;
  matrix3d: string;
}



/** Live driving position for the mini map, sent a few times a second while driving */
export interface DriveHudState {
  carName: string;
  x: number;
  z: number;
  y: number;
  yaw: number;
  speedMph: number;
  driverPov: boolean;
  inCity: boolean;
  isNight: boolean;
  destinationId: string | null;
  destinationName: string | null;
  /** The place itself in city coords; the route line ends at its street */
  destinationPin?: [number, number] | null;
  instruction: string | null;
  instructionIn: number;
  remaining: number;
  turn: -1 | 0 | 1;
  routePoints: [number, number][];
  cars: { name: string; x: number; z: number; y: number }[];
  /** On foot in Nashville rather than driving */
  walking?: boolean;
  /** Dropped free-roam waypoint in city coords, if any */
  waypoint?: [number, number] | null;
}
