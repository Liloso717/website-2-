/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { KING_THRONE_LAYOUT, KING_THRONE_SEAT_POS } from './buildArtThrone';
import { BAR, ROOF } from './houseSize';
import type { NavFloor, NavPoint } from './villaNav';

/** How he sits: back on a sofa, up at a bar, or stretched out on a lounger */
export type SeatClip = 'lounge' | 'barSit' | 'recline';
/** The ones he has his own way of getting on, with something to do once he's there */
export type SeatAct = 'cave' | 'daybed' | 'fire' | 'roofSofa';

export interface Seat {
  floor: NavFloor;
  /** On the button */
  label: string;
  x: number;
  z: number;
  /** How high the seat is, in the house */
  top: number;
  /** Which way he faces */
  yaw: number;
  /** Where he gets on and off it */
  from: NavPoint;
  /** The middle of the thing, if he sits at one end of it */
  middle?: NavPoint;
  clip: SeatClip;
  /** What he's doing there */
  doing: string;
  /** There's room to look over his shoulder */
  openBack?: boolean;
  /** Up at a bar, which side to see his face from, and his back */
  sides?: [1 | -1, 1 | -1];
  act?: SeatAct;
}

/** How far each pose sits above his feet */
export const SEAT_HEIGHT: Record<SeatClip, number> = { lounge: 0.37, barSit: 0.463, recline: 0 };

const DOWN = 0.06;
const UP = 3.6;
const LEFT = -Math.PI / 2;
const RIGHT = Math.PI / 2;

const sofa = (x: number, z: number, side: 1 | -1): Seat => ({
  floor: 'downstairs',
  label: 'Sit on the sofa',
  x,
  z: z + side * 0.3,
  top: DOWN + 0.44,
  yaw: side > 0 ? 0 : Math.PI,
  from: { x, z: z + side * 0.94 },
  clip: 'lounge',
  doing: 'On the shop sofa',
  openBack: true,
});
const stool = (floor: NavFloor, x: number, z: number, top: number, yaw: number, doing: string, sides: [1 | -1, 1 | -1]): Seat => ({
  floor,
  label: 'Sit at the bar',
  x,
  z,
  top,
  yaw,
  from: { x: x - Math.sin(yaw) * 0.52, z: z - Math.cos(yaw) * 0.52 },
  clip: 'barSit',
  doing,
  openBack: true,
  sides,
});
const lounger = (x: number, z: number, side: 1 | -1): Seat => ({
  floor: 'downstairs',
  label: 'Lie back',
  x,
  z: z + 0.42,
  top: 0.365,
  yaw: Math.PI,
  from: { x: x + side * 0.68, z: z - 0.1 },
  middle: { x, z: z - 0.1 },
  clip: 'recline',
  doing: 'Catching some sun',
});
/** He already knows how to get on these */
const own = (act: SeatAct, floor: NavFloor, label: string, x: number, z: number, top: number): Seat => ({
  floor,
  label,
  x,
  z,
  top,
  yaw: 0,
  from: { x, z },
  clip: 'lounge',
  doing: '',
  act,
});

/** VIP Members Lounge banquette seats on the rooftop deck */
export const LOFT_SOFA: Seat = {
  floor: 'roof',
  label: 'Sit in the VIP booth',
  x: 2.62,
  z: -3.01,
  top: ROOF.y + 0.49,
  yaw: 0,
  from: { x: 2.18, z: -2.25 },
  clip: 'lounge',
  doing: 'Chilling in the WClub VIP Lounge',
  openBack: true,
};

/** Centerpiece King Jumbo Throne seat in the 2F Museum */
export const KING_THRONE_SEAT: Seat = {
  floor: 'upstairs',
  label: 'Sit on the King Throne',
  x: KING_THRONE_SEAT_POS.x,
  z: KING_THRONE_SEAT_POS.z,
  top: KING_THRONE_LAYOUT.seatTop,
  yaw: KING_THRONE_LAYOUT.yaw,
  from: { x: KING_THRONE_LAYOUT.from.x, z: KING_THRONE_LAYOUT.from.z },
  clip: 'lounge',
  doing: 'On the King Jumbo Throne',
};

/** Everywhere in the house there is to sit */
export const SEATS: Seat[] = [
  sofa(2.62, 4.95, 1),
  sofa(3.25, 4.95, 1),
  sofa(2.25, 4.95, -1),
  sofa(2.88, 4.95, -1),
  {
    floor: 'downstairs',
    label: 'Sit in the armchair',
    x: 4.92,
    z: 5.25,
    top: DOWN + 0.43,
    yaw: -2.35,
    from: { x: 4.42, z: 4.75 },
    clip: 'lounge',
    doing: 'In the velvet armchair',
  },
  own('cave', 'downstairs', 'Sit on the sofa', -1.94, 0.49, 0.5),
  // Out back
  ...[3.25, 4.15, 5.05].map((x) => stool('downstairs', x, -8.32, 0.755, 0, 'At the poolside bar', [1, 1])),
  // Between them and the daybed
  lounger(-6.58, -5.65, 1),
  lounger(-2.28, -5.65, -1),
  own('daybed', 'downstairs', 'Sit on the daybed', -4.85, -6.0, 0.52),
  own('daybed', 'downstairs', 'Sit on the daybed', -3.9, -6.0, 0.52),
  ...[3.2, 4.4, 5.6].map((x) => own('fire', 'downstairs', 'Sit by the fire', x, -11.05, 0.5)),
  ...[-10.1, -8.9].map((z) => own('fire', 'downstairs', 'Sit by the fire', 5.95, z, 0.5)),
  // The loft
  // Clear of the globe one way, and the lamp over the pool table the other
  ...[5.55, 6.15, 6.75].map((z) => stool('upstairs', 0.72, z, UP + 0.755, LEFT, 'At the bar', [-1, 1])),
  LOFT_SOFA,
  { ...LOFT_SOFA, x: 3.52, from: { x: 3.35, z: -1.63 } },
  {
    ...LOFT_SOFA,
    x: 4.16,
    z: -2.29,
    yaw: LEFT,
    from: { x: 3.68, z: -1.70 },
  },
  {
    floor: 'upstairs',
    label: 'Sit on the bed',
    x: 3.9,
    z: -2.35,
    top: UP + 0.42,
    yaw: LEFT,
    from: { x: 3.28, z: -2.35 },
    clip: 'lounge',
    doing: 'On the edge of the bed',
  },
  // The museum — centerpiece King Jumbo Throne (replaces the old excess gallery benches)
  KING_THRONE_SEAT,
  // The roof
  own('roofSofa', 'roof', 'Sit on the sofa', ROOF.seat.x - 0.7, ROOF.seat.z, ROOF.y + 0.4),
  own('roofSofa', 'roof', 'Sit on the sofa', ROOF.seat.x + 0.4, ROOF.seat.z, ROOF.y + 0.4),
  // The menu's on the counter between them
  ...BAR.stools.map((z) => stool('roof', BAR.stoolX, z, ROOF.y + 0.745, RIGHT, 'At the hydration bar', z < BAR.menuZ ? [1, 1] : [-1, -1])),
];
