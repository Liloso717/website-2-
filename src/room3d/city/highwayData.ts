/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Nashville's interstates as pure numbers: centrelines in city coordinates
 * ([right, out] metres, y = metres above street level), no three.js. The
 * geometry (buildHighways), the drive physics (cityDrive) and the nav graph
 * (cityNav) all read the same polylines from here, so the deck you see is
 * exactly the deck you can drive on.
 *
 * The layout is stylized but relative-accurate against the landmarks already
 * in the city: the elevated downtown inner loop rings Broadway, the Capitol,
 * the Sounds ballpark and Bicentennial Mall without slicing any of them, its
 * east side crosses the Cumberland on the Silliman Evans Bridge, and the six
 * legs run out to turnaround loops at the edge of the world so there is never
 * a dead end or an invisible wall. I-440 is the southern bypass at ground
 * level (rising only to cross the river and to merge into its legs), and
 * Briley Parkway arcs round the north and east past Fisk and the airport.
 *
 * Every ramp is one polyline driven in both directions: highway end on the
 * route centreline at deck height, street end on a real drivable grid
 * intersection or connector at y = 0.
 */

export interface HighwayRoute {
  id: string;
  label: string;
  shields: string[];
  points: [number, number, number][];
  half: number;
  elevated: boolean;
}

export interface HighwayRamp {
  id: string;
  exit: string;
  name: string;
  points: [number, number, number][];
  half: number;
}

type Pt = [number, number, number];

/**
 * Smooths control points into a drivable centreline with a Catmull-Rom
 * spline, sampled roughly every 32m so segment distances stay honest on
 * curves. The spline passes through every control point; y is clamped to the
 * control range so a ramp never dips under the street or pops over its deck.
 */
function spline(controls: Pt[], closed = false): Pt[] {
  const ys = controls.map((p) => p[2]);
  const yLo = Math.min(...ys);
  const yHi = Math.max(...ys);
  const at = (i: number): Pt => {
    if (closed) return controls[((i % controls.length) + controls.length) % controls.length];
    return controls[Math.min(controls.length - 1, Math.max(0, i))];
  };
  const out: Pt[] = [];
  const spans = closed ? controls.length : controls.length - 1;
  for (let s = 0; s < spans; s += 1) {
    const p0 = at(s - 1);
    const p1 = at(s);
    const p2 = at(s + 1);
    const p3 = at(s + 2);
    const length = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const steps = Math.max(2, Math.ceil(length / 32));
    for (let k = s === 0 ? 0 : 1; k <= steps; k += 1) {
      const t = k / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const cr = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      const y = Math.min(yHi, Math.max(yLo, cr(p0[2], p1[2], p2[2], p3[2])));
      out.push([cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1]), Math.abs(y) < 1e-9 ? 0 : y]);
    }
  }
  // A closed spline's last span already lands back on the first point
  return out;
}

/**
 * Appends a turnaround loop (radius ~30m) to a leg's far end: the centreline
 * carries on round a full circle and back to where it came in, so a driver
 * who follows the leg to the edge of the world loops round and heads back
 * instead of meeting a wall.
 */
function withTurnaround(points: Pt[]): Pt[] {
  const end = points[points.length - 1];
  const prev = points[points.length - 2];
  const len = Math.hypot(end[0] - prev[0], end[1] - prev[1]) || 1;
  const tx = (end[0] - prev[0]) / len;
  const to = (end[1] - prev[1]) / len;
  const radius = 30;
  const cr = end[0] + tx * radius;
  const co = end[1] + to * radius;
  const a0 = Math.atan2(end[1] - co, end[0] - cr);
  // Sweep the way that keeps the circle's tangent aligned with the leg's
  const sweep = tx * -Math.sin(a0) + to * Math.cos(a0) >= 0 ? 1 : -1;
  const out = [...points];
  const steps = 14;
  for (let k = 1; k <= steps; k += 1) {
    const a = a0 + sweep * (k / steps) * Math.PI * 2;
    out.push([cr + Math.cos(a) * radius, co + Math.sin(a) * radius, end[2]]);
  }
  return out;
}

const DECK = 9; // downtown loop deck height above the street
const LEG_HALF = 11;
const RAMP_HALF = 5;

/**
 * The downtown inner loop. The east side is pushed out to r 880 so the deck
 * clears the Capitol hill (mound at [700, 590], 120m across) and the north
 * side bows up to o ~960 so it passes behind Bicentennial Mall (which runs
 * to o 916) instead of across it; the southwest corner swings west of the
 * amphitheater lawn. The (880, 420) -> (700, 180) stretch is the Silliman
 * Evans Bridge over the Cumberland.
 */
const LOOP: Pt[] = spline(
  [
    [-305, 125, DECK],
    [-335, 330, DECK],
    [-340, 520, DECK],
    [-300, 700, DECK],
    [-180, 830, DECK],
    [80, 900, DECK],
    [350, 900, DECK],
    [640, 975, DECK],
    [840, 880, DECK],
    [880, 700, DECK],
    [880, 460, DECK],
    [800, 300, DECK],
    [700, 180, DECK],
    [610, -20, DECK],
    [575, -260, DECK],
    [490, -455, DECK],
    [210, -475, DECK],
    [-80, -445, DECK],
    [-245, -270, DECK],
    [-295, -60, DECK],
  ],
  true
);

/** A leg out of the loop: deck height at the loop, ~6m mid-run, 0.5m and a turnaround at the far end */
function leg(controls: Pt[]): Pt[] {
  return withTurnaround(spline(controls));
}

export const HIGHWAY_ROUTES: HighwayRoute[] = [
  {
    id: 'loop',
    label: 'Downtown Loop',
    shields: ['I-40', 'I-65', 'I-24'],
    points: LOOP,
    half: LEG_HALF,
    elevated: true,
  },
  {
    id: 'i40w',
    label: 'I-40 West',
    shields: ['I-40'],
    points: leg([
      [-300, 700, DECK],
      [-550, 720, 7],
      [-850, 745, 5.5],
      [-1150, 760, 0.5],
    ]),
    half: LEG_HALF,
    elevated: true,
  },
  {
    id: 'i40e',
    label: 'I-40 East',
    shields: ['I-40'],
    // North of BNA terminal, control tower, and runways
    points: leg([
      [700, 180, DECK],
      [860, -20, 7.5],
      [980, -70, 6.5],
      [1150, 115, 4],
      [1360, 145, 0.5],
    ]),
    half: LEG_HALF,
    elevated: true,
  },
  {
    id: 'i65n',
    label: 'I-65 North',
    shields: ['I-65'],
    points: leg([
      [350, 900, DECK],
      [400, 1150, 7],
      [450, 1350, 4],
      [480, 1500, 0.5],
    ]),
    half: LEG_HALF,
    elevated: true,
  },
  {
    id: 'i65s',
    label: 'I-65 South',
    shields: ['I-65'],
    points: leg([
      [210, -475, DECK],
      [175, -630, 5.5],
      [145, -780, 3],
      [120, -920, 0.5],
    ]),
    half: LEG_HALF,
    elevated: true,
  },
  {
    id: 'i24nw',
    label: 'I-24 Northwest',
    shields: ['I-24'],
    points: leg([
      [-75, 869, DECK],
      [-300, 1050, 7],
      [-500, 1280, 4],
      [-650, 1450, 0.5],
    ]),
    half: LEG_HALF,
    elevated: true,
  },
  {
    id: 'i24se',
    label: 'I-24 Southeast',
    shields: ['I-24'],
    points: leg([
      [610, -20, DECK],
      [755, -180, 7],
      [850, -420, 5.5],
      [960, -600, 3],
      [1050, -750, 0.5],
    ]),
    half: LEG_HALF,
    elevated: true,
  },
  {
    id: 'i440',
    label: 'I-440',
    shields: ['I-440'],
    // Southern bypass in a ground-level cut at y 0.5, rising only where it
    // has to: over the Cumberland west of town, and up the merges into
    // I-40 West and I-24 Southeast, whose centrelines its ends overlap.
    // It crosses I-65 South at (175, -630), passing underneath it.
    points: spline([
      [-700, 732, 6.3],
      [-650, 680, 4],
      [-600, 480, 1.5],
      [-560, 300, 0.5],
      [-520, 180, 0.5],
      [-470, 60, 3],
      [-430, -40, 7],
      [-395, -180, 3],
      [-350, -340, 0.5],
      [-220, -510, 0.5],
      [-40, -605, 0.5],
      [175, -630, 0.5],
      [460, -610, 0.5],
      [670, -520, 0.5],
      [775, -455, 2.5],
      [850, -420, 5.5],
    ]),
    half: LEG_HALF,
    elevated: false,
  },
  {
    id: 'briley',
    label: 'Briley Parkway',
    shields: ['SR-155'],
    // The northern/eastern arc: off I-65 North, south of Fisk and TSU, over
    // the Cumberland, down the east side and into I-40 East north of the airport.
    points: spline([
      [410, 1200, 6.6],
      [700, 1120, 6],
      [950, 950, 6],
      [1150, 600, 5.5],
      [1180, 260, 5],
      [1150, 115, 4],
    ]),
    half: LEG_HALF,
    elevated: true,
  },
];

/**
 * Ramps, highway end first. Street ends land on grid intersections
 * (r = -6 + 78k, o = 214 + 78m) inside the drivable regions, or on the
 * airport/riverfront connectors — checked headlessly against isCityDrivable.
 * Two landings moved from the first sketch because the grid there is not
 * drivable: Wedgewood runs east to the r -162 avenue (the East Bank grid
 * starts at r -200) and Trinity Lane runs east to r 774 (the North Nashville
 * grid starts at r 720). There is no Dickerson Pike ramp: the Rosa L. Parks
 * ramp already takes the loop's northeast descent, and a second one would
 * have to cross Bicentennial Mall.
 */
export const HIGHWAY_RAMPS: HighwayRamp[] = [
  {
    id: 'broadway-church',
    exit: 'Exit 209',
    name: 'Broadway / Church St',
    points: spline([
      [-342, 427, DECK],
      [-260, 376, 5.5],
      [-150, 370, 2.5],
      [-6, 370, 0],
    ]),
    half: RAMP_HALF,
  },
  {
    id: 'rosa-parks',
    exit: 'Exit 85',
    name: 'Rosa L. Parks Blvd',
    // Down the boulevard itself, west of Bicentennial Mall and the Sounds
    points: spline([
      [615, 974, DECK],
      [618, 880, 6],
      [618, 760, 2.5],
      [618, 660, 0.8],
      [618, 604, 0],
    ]),
    half: RAMP_HALF,
  },
  {
    id: 'jefferson-28th',
    exit: 'Exit 207',
    name: 'Jefferson St / 28th Ave',
    points: spline([
      [-342, 489, DECK],
      [-260, 520, 5],
      [-162, 526, 0],
    ]),
    half: RAMP_HALF,
  },
  {
    id: 'east-bank-shelby',
    exit: 'Exit 210',
    name: 'East Bank / Shelby Ave',
    // Off the east loop well east of the stadiums down to the East Bank street grid
    points: spline([
      [592, -135, DECK],
      [560, -135, 5],
      [540, -118, 2],
      [540, -98, 0],
    ]),
    half: RAMP_HALF,
  },
  {
    id: 'james-robertson',
    exit: 'Exit 85',
    name: 'James Robertson Pkwy',
    points: spline([
      [109, 903, DECK],
      [185, 868, 4.5],
      [228, 838, 0],
    ]),
    half: RAMP_HALF,
  },
  {
    id: 'shelby-kvb',
    exit: 'Exit 211',
    name: 'Shelby Ave / Korean Veterans Blvd',
    // Down off the east loop cleanly along o=448 north of Oracle Campus to the r=618 East Bank avenue
    points: spline([
      [872, 428, DECK],
      [836, 448, 8],
      [730, 448, 4],
      [618, 448, 0],
    ]),
    half: RAMP_HALF,
  },
  {
    id: 'second-fourth',
    exit: 'Exit 210',
    name: '2nd / 4th Ave',
    // Off the west loop cleanly into downtown's 292 cross-street north of Ascend Amphitheater
    points: spline([
      [-332, 292, DECK],
      [-240, 292, 5],
      [-162, 292, 2],
      [-84, 292, 0],
    ]),
    half: RAMP_HALF,
  },
  {
    id: 'murfreesboro-pike',
    exit: 'Exit 213',
    name: 'Murfreesboro Pike',
    points: spline([
      [860, -20, 7.5],
      [868, -95, 4],
      [880, -175, 0],
    ]),
    half: RAMP_HALF,
  },
  {
    id: 'donelson-bna',
    exit: 'Exit 216',
    name: 'Donelson Pike / BNA Airport',
    // Onto the airport west loop north end, clear of the terminal and garages
    points: spline([
      [980, -70, 6.5],
      [955, -105, 3],
      [940, -140, 0],
    ]),
    half: RAMP_HALF,
  },
  {
    id: 'west-end',
    exit: 'Exit 1',
    name: 'West End Ave',
    points: spline([
      [-520, 180, 0.5],
      [-450, 200, 0.25],
      [-366, 214, 0],
    ]),
    half: RAMP_HALF,
  },
  {
    id: 'wedgewood',
    exit: 'Exit 3',
    name: 'Wedgewood Ave',
    points: spline([
      [-350, -340, 0.5],
      [-255, -335, 0.25],
      [-162, -332, 0],
    ]),
    half: RAMP_HALF,
  },
  {
    id: 'trinity-lane',
    exit: 'Exit 87',
    name: 'Trinity Lane',
    // East across to the North Nashville grid, south of Fisk
    points: spline([
      [400, 1150, 7],
      [540, 1150, 4],
      [660, 1150, 1.5],
      [774, 1150, 0],
    ]),
    half: RAMP_HALF,
  },
];

interface Seg<T> {
  owner: T;
  ar: number;
  ao: number;
  ay: number;
  dr: number;
  do_: number;
  dy: number;
  lenSq: number;
  r0: number;
  r1: number;
  o0: number;
  o1: number;
}

function segmentsOf<T extends { points: Pt[] }>(owners: T[]): Seg<T>[] {
  const segs: Seg<T>[] = [];
  for (const owner of owners) {
    for (let i = 1; i < owner.points.length; i += 1) {
      const a = owner.points[i - 1];
      const b = owner.points[i];
      segs.push({
        owner,
        ar: a[0],
        ao: a[1],
        ay: a[2],
        dr: b[0] - a[0],
        do_: b[1] - a[1],
        dy: b[2] - a[2],
        lenSq: (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2,
        r0: Math.min(a[0], b[0]),
        r1: Math.max(a[0], b[0]),
        o0: Math.min(a[1], b[1]),
        o1: Math.max(a[1], b[1]),
      });
    }
  }
  return segs;
}

const ROUTE_SEGS = segmentsOf(HIGHWAY_ROUTES);
const RAMP_SEGS = segmentsOf(HIGHWAY_RAMPS);

/**
 * Nearest centreline point over a segment list. Each segment's bounding box
 * gives a lower bound on its distance, so far-away segments (most of them,
 * most frames) are rejected with a few comparisons and no square roots.
 */
function nearest<T>(segs: Seg<T>[], r: number, o: number): { dist: number; y: number; owner: T | null } {
  let bestSq = Infinity;
  let bestY = 0;
  let best: T | null = null;
  for (const seg of segs) {
    const br = r < seg.r0 ? seg.r0 - r : r > seg.r1 ? r - seg.r1 : 0;
    if (br * br >= bestSq) continue;
    const bo = o < seg.o0 ? seg.o0 - o : o > seg.o1 ? o - seg.o1 : 0;
    if (br * br + bo * bo >= bestSq) continue;
    const t =
      seg.lenSq > 1e-8
        ? Math.min(1, Math.max(0, ((r - seg.ar) * seg.dr + (o - seg.ao) * seg.do_) / seg.lenSq))
        : 0;
    const er = r - (seg.ar + seg.dr * t);
    const eo = o - (seg.ao + seg.do_ * t);
    const dSq = er * er + eo * eo;
    if (dSq < bestSq) {
      bestSq = dSq;
      bestY = seg.ay + seg.dy * t;
      best = seg.owner;
    }
  }
  return { dist: Math.sqrt(bestSq), y: bestY, owner: best };
}

/** Distance to the nearest highway route centreline, and the deck height there */
export function highwayDistance(
  r: number,
  o: number
): { dist: number; y: number; route: HighwayRoute | null } {
  const near = nearest(ROUTE_SEGS, r, o);
  return { dist: near.dist, y: near.y, route: near.owner };
}

/** Distance to the nearest ramp centreline, and the ramp height there */
export function rampDistance(
  r: number,
  o: number
): { dist: number; y: number; ramp: HighwayRamp | null } {
  const near = nearest(RAMP_SEGS, r, o);
  return { dist: near.dist, y: near.y, ramp: near.owner };
}
