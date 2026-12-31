/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * How far the front of the house has moved out, in metres. The back wall, the stairs and the yard behind them stayed
 * where they were, so every room is about twice as deep. Anything at the front, or out on the driveway, is this much further on.
 */
export const DEEPER = 6;

/** The entry hall between the shop and the studio, behind the front door: x0, x1, z0, z1 */
export const HALL = { x0: -3.19, x1: -0.81, z0: 2.1, z1: 6.07 };
/** The doorways from the hall into the shop and the studio, across from each other */
export const HALL_DOORWAY = { z0: 2.85, z1: 5.25, top: 2.6 };
/** Downstairs, the way through behind the stairs, from the back wall to here */
export const BACK_WAY = { z1: -1.95 };
/** The front door, a pair of them, and the doorway they stand in */
export const FRONT_DOOR = { x: -1.9, z: 0.3 + DEEPER, width: 1.8, top: 2.6 };
/** The pots out front, either side of the walkway */
export const FRONT_POTS = { x: [-3.22, -0.54], z: 2.1 + DEEPER };
/** The stairs from the shop to the loft: the middle of them, how wide they are, and where they start and stop */
export const STAIRS = { x: 0.305, wide: 1.45, foot: 1.9, head: -2.0 };
/** The hole in the loft's floor they come up through. The floor behind it, to the back wall, is the landing */
export const STAIRWELL: Rect = { x0: -0.56, x1: 1.1, z0: -2.2, z1: 1.9 };
/** Upstairs, the way through from that landing to the museum, from the back wall to here */
export const LANDING_WAY = { z1: -2.5 };
/** The Live Calendar and the tour map, on the open east wall of Biggs's loft beside his desk. The middles of each */
export const SCHEDULE_WALL = { x: 5.56, y: 4.92, z: 3.48, calendarZ: 2.66, mapZ: 4.30 };
/** Upstairs, a second way through from the loft to the museum */
export const LANDING_DOORWAY = { z0: 3.1, z1: 5.0 };

export interface Rect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/** Biggs's walk-in closet, in the front corner of the loft. You go in on the left, through `door`, and the mirror's at the other end */
export const CLOSET = { x0: 3.3, x1: 5.62, z0: 5.32, z1: 7.64, floor: 3.6, height: 2.44, door: { z0: 5.72, z1: 7.4, top: 2.2 }, mirrorZ: 6.56 };

/**
 * The secret attic over the walk-in closet, between Biggs's room and the
 * rooftop: pitched shell, floor just over the closet ceiling. The secret
 * entrance panel is in the closet's front-west corner (reached from
 * Biggs's room through the closet doorway); a ladder climbs through the
 * attic floor there. The exit ladder at the north end climbs through a
 * hatch in the south edge of the rooftop deck. VIP members get the code.
 */
export const ATTIC = {
  x0: 3.25,
  x1: 5.62,
  z0: 5.32,
  z1: 7.64,
  floor: 6.12,
  eave: 7.02,
  apex: 8.58,
  /** Secret panel + ladder foot in the closet corner, and where he stands to use it */
  entrance: { x: 3.48, z: 7.28, standX: 4.08, standZ: 7.28 },
  /** Secret passage under the deck from the attic's north door to the VIP flip couch */
  passage: { x: 3.5, floor: 5.75, z0: -2.99, z1: 5.32 },
  /** The VIP flip couch on the rooftop (centre seat of the banquette) */
  couch: { x: 3.44, z: -2.99, seatY: 7.63, standX: 3.44, standZ: -2.3 },
};

/** The tall hall at the front of the studio, open from its floor to the roof */
export const TALL_HALL: Rect = { x0: -6.6, x1: -3.45, z0: 1.15, z1: 1.2 + DEEPER };
/** The garage end of the studio, as tall as the hall it opens into. The truck's parked in it, nose to the door */
export const GARAGE: Rect & { top: number } = { x0: -11.8, x1: -6.76, z0: -0.5, z1: TALL_HALL.z1, top: 6.55 };
export const GARAGE_DOOR = { x0: -11.1, x1: -7.5, top: 3.0 };
export const TRUCK = { x: -9.15, z: 3.35 };
/**
 * The giant bowl of cereal he dives into, let into the tall hall's floor: `r` across half its rim, `rim` how high that
 * is, `milk` how high the milk comes. It's eight feet deep, so he goes right under. Nothing below the milk can be seen,
 * so nothing down there is drawn.
 */
export const BOWL = { x: -5.46, z: 4.62, r: 1.08, rim: 1.0, milk: 0.62 };
/** The tour globe, in the loft's front window. Its middle, how high up that is, and half how wide it is */
export const GLOBE = { x: 1.5, z: 7.15, y: 4.78, r: 0.47 };
/** The high dive over it, reached straight from the museum doorway walkway. He runs out at `y` to `tip` */
export const DIVE = { x: BOWL.x, z: 2.1, y: 3.64, tip: 3.75 };

/** What's left of a floor once a hole is cut out of it */
export function around(whole: Rect, hole: Rect): Rect[] {
  const { x0, x1, z0, z1 } = whole;
  const h = { x0: Math.max(x0, hole.x0), x1: Math.min(x1, hole.x1), z0: Math.max(z0, hole.z0), z1: Math.min(z1, hole.z1) };
  if (h.x0 >= h.x1 || h.z0 >= h.z1) return [whole];
  return [
    { x0, x1, z0, z1: h.z0 },
    { x0, x1, z0: h.z1, z1 },
    { x0, x1: h.x0, z0: h.z0, z1: h.z1 },
    { x0: h.x1, x1, z0: h.z0, z1: h.z1 },
  ].filter((r) => r.x1 - r.x0 > 0.001 && r.z1 - r.z0 > 0.001);
}

export interface Opening {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}
/** Windows in the back wall, looking out at the pool, the stage and the field */
export const BACK_WINDOWS: Record<'shop' | 'studio' | 'landing', Opening> = {
  /** Up over the lockers */
  shop: { x0: 0.95, x1: 5.45, y0: 2.3, y1: 3.04 },
  /** Over the indoor pool, onto the outdoor one */
  studio: { x0: -6.35, x1: -4.42, y0: 0.95, y1: 2.12 },
  /** At the top of the stairs */
  landing: { x0: -0.36, x1: 0.84, y0: 4.3, y1: 6.3 },
};

/** A wall with openings cut out of it, as the fewest pieces that don't have to be clever */
export function wallPieces(wall: Opening, openings: Opening[]): Opening[] {
  const xs = [...new Set([wall.x0, wall.x1, ...openings.flatMap((o) => [o.x0, o.x1])])].filter((x) => x >= wall.x0 && x <= wall.x1).sort((a, b) => a - b);
  const pieces: Opening[] = [];
  for (let i = 0; i < xs.length - 1; i++) {
    const [x0, x1] = [xs[i], xs[i + 1]];
    const mid = (x0 + x1) / 2;
    let y = wall.y0;
    openings
      .filter((o) => mid > o.x0 && mid < o.x1)
      .sort((a, b) => a.y0 - b.y0)
      .forEach((o) => {
        if (o.y0 > y) pieces.push({ x0, x1, y0: y, y1: Math.min(o.y0, wall.y1) });
        y = Math.max(y, o.y1);
      });
    if (y < wall.y1) pieces.push({ x0, x1, y0: y, y1: wall.y1 });
  }
  return pieces;
}

/** Where he sits on the edge of the roof, over the front of the house: the middle of the seat, and its edge */
export const LEDGE = { x: -2.15, z: 2.3 + DEEPER, y: 7.16 };
/** The viewer on the front edge, next to him on his seat, and which way it's turned */
export const SCOPE = { x: -3.55, y: 7.125, z: 2.3 + DEEPER - 0.5, turn: 0.03 };
/** Up on the roof: the deck's floor, the hatch the steps come up through, and the steps from the loft */
export const ROOF = {
  y: 7.18,
  deck: { x0: 1.5, x1: 5.9, z0: -3.6, z1: 5.7 },
  hatch: { x0: -0.5, x1: 0.62, z0: 0.62, z1: 2.5 },
  steps: { x: 0.06, foot: 3.0, head: 0.95 },
  /** Where he sits, looking out over the pool and the field */
  seat: { x: 3.7, z: 0.35 },
};

/** The WHOLE rooftop deck floor is see-through (Mike: whole floor, no black
 * borders, more transparency) — one frameless sheet over ROOF.deck, looking
 * down into Biggs's room. */

/**
 * The hydration bar at the front of the roof deck. The counter's middle, how long and high it is, the shelves behind it
 * and the stools. He stands between the stools, at `standX`, with the menu on the counter next to him.
 */
export const BAR = { x: 4.62, z: 3.7, long: 2.5, top: 1.08, back: 5.5, stoolX: 3.98, stools: [2.86, 4.56], standX: 3.86, menuZ: 3.28 };

/** The glass case with his jewelry in it, out in the middle of the shop */
export const JEWELRY_CASE = { x: 2.3, z: 3.0 };
/** The Lookbook's shelf, flat against the wall by the front window, clear of the stairs. It faces into the shop */
export const LOOKBOOK_SHELF = { x: -0.34, z: 5.95, turn: Math.PI / 2 };
/** The clothes rack in the shop: its middle, and how far it reaches either side */
export const SHOP_RACK_AT = { x: 4.15, z: 2.55, half: 1.0 };

/** The library in the museum: a bookcase against the glass, facing the doorway from the loft. Its middle, and its size */
export const LIBRARY = { x: -3.26, z: 3.5, wide: 2.1, deep: 0.32, high: 2.32 };

/** The picture on the man cave's TV, on the wall it shares with the shop. Its middle, a hair off the glass, and its size */
export const CAVE_SCREEN = { x: -0.902, y: 1.62, z: 0.49, width: 1.28, height: 0.76 };

/** The billboard, on the roof over the front of the shop */
export const BILLBOARD = { x: 0.75, z: 0.35 + DEEPER, turn: -0.4 };

/**
 * The trap door in the roof by the front ledge: step on it and he falls onto the fun slide, which
 * runs west over the tall hall (along the garage wall), loops back, and launches him into the
 * cereal bowl. `stand` is where he stands to use it without stepping on it by accident.
 */
export const TRAP_DOOR = { x: -2.75, z: 6.55, half: 0.52, stand: { x: -1.85, z: 6.55 } };
