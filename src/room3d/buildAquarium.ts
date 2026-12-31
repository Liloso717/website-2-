/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { Joiner, place, seeded, tint } from '../squads/shapes';
import { createEpoxyFloorBacking, createEpoxyTigerWall } from './marble';
import { TAP_ONLY_LAYER } from './staticBatch';

/**
 * Mike's fishtank, built into the divider wall between the museum and
 * Biggs's room. He drew a red line in the house Marker across the top
 * of the two old rectangle tanks and down the right side to the floor
 * and said "Make the fishtank fill inside the red line" — so it is now
 * ONE big rectangle filling that outline: the full divider-wall span
 * between the two museum doorways (back doorway to landing doorway,
 * both kept open and clear), from the loft floor up to the red top
 * line just under the ceiling. Frameless clear teal, no surround bands
 * narrowing the doorways. The museum half (south, beside the roof
 * stairs) and Biggs's half (north, on his marked wall) are one open
 * volume now — the pier between the old rectangles is gone, fish swim
 * the whole filled area and along the bottom between the halves.
 * Not above the globe, not in his closet or ceiling, nowhere near the
 * calendar/tour map.
 *
 * The TOP of the tank still runs under the roof stairs as an ARCHED
 * swim-through: an arch channel tucked under the flight (top always
 * below the treads, so it never blocks the climb, the camera or the
 * roof exit), fish swim through the arch and Biggs sees them beside
 * him as he goes up, before he exits to the roof. The aquarium
 * SURROUNDS the staircase — tank west, arched top under the flight,
 * and a surround channel east of the flight — so from the front Biggs
 * standing on the staircase looks like he is inside the tank. The
 * steps themselves stay solid and dry: the tank is never attached to
 * the treads or risers, with a clear gap on every side.
 *
 * Mike then drew the shape again in the Marker: a red ARCH over the
 * stair opening in His-eyes view (tank wall on his right, arch ahead
 * of him on the flight) and a red line across the top then down
 * between the tank and the Biggs Art Gallery. So the east surround's
 * top is now a true ARCHED tank top — arched across the channel and
 * cresting along the flight, arched end windows facing Biggs at the
 * stair foot and before the roof exit — and the reef/coral is kept
 * out of the gallery sightline, with a slim glow edge on the glass
 * where his red line separates tank from gallery. Mike confirmed:
 * "The stairway entrance has arch cause tank" — so the stairway
 * ENTRANCE itself is an arch: a tank arch band over the entrance at
 * the foot of the roof stairs, west leg in the big tank, east leg a
 * tank pillar joining the surround, fish swimming over the arch
 * while Biggs walks through the arched entrance onto the dry steps,
 * looking like he is inside the tank. Mike then drew it bigger in
 * His-eyes view looking up the roof stairs — "Should be arch tank":
 * a big red ARCH tunnel outline over the WHOLE stair flight, legs
 * down both sides. So the arch now runs the full flight as a tank
 * canopy following the slope — the arch tank IS the staircase
 * ceiling over the flight, fish overhead as the ceiling (west leg
 * rising out of the big tank,
 * east leg the surround raised to meet it), fish swimming over and
 * around Biggs for the whole climb while he stays dry on the steps,
 * head clearance the whole way and the roof exit open under the
 * north arch end. The gallery stays
 * on the museum side, readable, never inside the coral; the museum
 * tank on that other side is the same connected water.
 *
 * Mike then said he likes what he has, just add on: he thought he
 * was getting another wall tank, he has a pillar, "Expand from that
 * pillar". So the entrance-arch east tank pillar now expands south
 * into ANOTHER wall tank: a frameless clear-teal rectangle running
 * south from the pillar along the loft, same connected water, fish
 * swimming in and out through the pillar. Everything existing stays
 * — big wall tank, museum tank, arch staircase ceiling, surround.
 * The west corridor to the museum doorway and the east loft walkway
 * both stay wide open; steps stay dry and unattached.
 *
 * Mike then found the pillar tank blocking the doorway from Biggs's
 * room to the museum: it stood across the approach to the landing
 * doorway. So the pillar tank now CURVES into an ARCH over that
 * doorway — legs either side, arched tank band overhead with fish
 * swimming over it, and a clear arched passage through the tank
 * aligned with the museum doorway. Biggs walks dry through the arch
 * and straight into the museum. The back doorway was checked too:
 * the big tank ends at its jamb and nothing stands across it.
 *
 * Frameless clear teal glass, soft blue glow edge, teal epoxy swirl
 * pour lining inside with NO tiger print inside, NO gold, NO steel.
 * Reef kept low and sparse so the Biggs Art Gallery on the museum's
 * far wall stays readable through the glass. Biggs's fish live in the
 * whole tank: tiger fish, lion fish, puffer fish, stingray, Oscar
 * fish and clown fish. Players feed either half — tap it and food
 * drops in, the fish swim to it and eat, the puffers puff up and the
 * stingray glides up. No sound.
 * Phone-light: reef merged, one instanced mesh per species, animated
 * only while drawn and near.
 */
export interface TankBounds {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  y0: number;
  y1: number;
}
/**
 * The one big rectangle filling inside Mike's red line: divider wall
 * between the back museum doorway (z -2.5) and the landing doorway
 * (z 3.1), loft floor (y 3.6) to the red top line (y 6.4, just under
 * the 6.605 ceiling). Both doorways stay fully open either side.
 */
export const BIG_TANK: TankBounds = { x0: -0.84, x1: -0.5, z0: -2.5, z1: 3.1, y0: 3.6, y1: 6.4 };
/** South half of the big tank, beside the roof stairs (feed/home zone) */
export const MUSEUM_TANK: TankBounds = { ...BIG_TANK, z0: 0.3 };
/** North half of the big tank, on Biggs's marked wall (feed/home zone) */
export const BIGGS_TANK: TankBounds = { ...BIG_TANK, z1: 0.3 };
/**
 * The pillar wall tank (Mike: "Expand from that pillar"): another
 * wall tank expanding south from the entrance-arch east tank pillar
 * (x 0.7..1.08, z 2.44..3.02) along the loft, loft floor to the big
 * tank's top line. Its north end overlaps the pillar (z 2.9..3.02)
 * so the junction is open water with no margin gap — fish swim
 * straight through the pillar into it. West of it the corridor to
 * the museum landing doorway (x -0.5..0.7) stays 1.2m clear; east
 * is open loft; the south end stops short of the bar stools.
 */
export const PILLAR_TANK: TankBounds = { x0: 0.7, x1: 1.08, z0: 2.9, z1: 4.94, y0: 3.6, y1: 6.4 };
/**
 * The curved arch tank over the museum doorway (Mike: "Tank blocking
 * doorway biggsroom to muesuem curve arch tank for doorway"): an
 * arched passage cut through the pillar tank aligned with the
 * landing doorway (divider opening z 3.1..5.0), legs either side
 * (z 2.9..3.55 and 4.55..4.94), tank band overhead from the arch
 * underside (springs y 5.55, crests y 5.95 — 1.95..2.35m over the
 * loft floor) up to the tank top line, fish swimming over Biggs as
 * he walks dry through the arch into the museum. Opening is 1.0m
 * wide (0.74m clear with body padding in nav), head clearance
 * >=1.95m the whole way through.
 */
export const DOORWAY_ARCH = { x0: PILLAR_TANK.x0, x1: PILLAR_TANK.x1, z0: 3.55, z1: 4.55, springY: 5.55, rise: 0.4, topY: PILLAR_TANK.y1 };
export const doorwayUnderY = (z: number) => {
  const t = Math.min(1, Math.max(0, (z - DOORWAY_ARCH.z0) / (DOORWAY_ARCH.z1 - DOORWAY_ARCH.z0)));
  return DOORWAY_ARCH.springY + DOORWAY_ARCH.rise * Math.sin(Math.PI * t);
};
/** The bottom run between the halves — open water inside the big tank */
export const BOTTOM_CHANNEL: TankBounds = { x0: -0.84, x1: -0.5, z0: -0.05, z1: 0.65, y0: 3.75, y1: 4.35 };
/**
 * The arched top under the roof stairs: an arch channel east of the
 * museum tank, tucked under the flight. Its apex follows the stair
 * slope 0.38m below the treads at every z, so head clearance on the
 * climb and the roof exit are untouched.
 */
export const STAIR_ARCH = { x0: -0.5, x1: 0.3, z0: 1.15, z1: 2.35 };
/**
 * East surround channel beside the roof flight (treads x -0.43..0.55,
 * east handrail x 0.64): water starts at x 0.70, a clear dry gap from
 * the treads, and rises beside Biggs as he climbs so the tank surrounds
 * the staircase. It joins the arch through a cross channel under the
 * flight whose top stays 0.38m below the treads — never on the steps.
 */
export const STAIR_SURROUND = { x0: 0.7, x1: 1.08, z0: 1.05, z1: 2.5 };
export const surroundBottomY = (z: number) => stairSlopeY(z) - 1.05;
/**
 * Mike's red ARCH over the stair opening: the surround's top edge
 * crests along the flight (peak mid-flight, +0.38m) instead of a
 * straight sloped line, and the roof of the channel arches across
 * its width (+0.18m at the centre) — a proper arched tank top the
 * fish swim through, beside/above Biggs on the climb, steps dry.
 */
export const ARCH_CREST = 0.38;
export const ARCH_RISE = 0.18;
export const surroundTopY = (z: number) => {
  const t = Math.min(1, Math.max(0, (z - STAIR_SURROUND.z0) / (STAIR_SURROUND.z1 - STAIR_SURROUND.z0)));
  return stairSlopeY(z) + 0.62 + ARCH_CREST * Math.sin(Math.PI * t);
};
/** Arched roof height of the surround channel at (x, z) */
export const surroundArchY = (x: number, z: number) => {
  const t = Math.min(1, Math.max(0, (x - STAIR_SURROUND.x0) / (STAIR_SURROUND.x1 - STAIR_SURROUND.x0)));
  return surroundTopY(z) + ARCH_RISE * Math.sin(Math.PI * t);
};
/** Roof stair tread height at z (foot z 3.0 on the loft, head z 0.95 at the roof) */
export const stairSlopeY = (z: number) => 3.6 + ((7.18 - 3.6) * (3.0 - z)) / (3.0 - 0.95);
const archBottomY = (z: number) => stairSlopeY(z) - 1.05;
const archApexY = (x: number, z: number) => {
  const t = Math.min(1, Math.abs((x + 0.1) / 0.4));
  return archBottomY(z) + 0.35 + 0.32 * Math.sqrt(Math.max(0, 1 - t * t));
};
/**
 * The arched stairway entrance (Mike: "The stairway entrance has arch
 * cause tank"): a tank arch band over the entrance at the foot of the
 * roof stairs (z 2.78..3.02), spanning from the big tank's east face
 * (x -0.5, its west leg) to the east surround pillar (x 0.7..1.08).
 * Underside springs at y 5.55 and crests at y 5.95 over the middle of
 * the entrance — tread at the foot is y ~3.7, so head clearance
 * through the arch is ~2.25m. Band top stays under the 6.605 ceiling
 * and inside the big tank's top line where they join. Biggs walks
 * through the arched opening onto dry steps; fish swim over him.
 */
export const ENTRANCE_ARCH = { x0: -0.5, x1: 1.08, z0: 2.78, z1: 3.02, springY: 5.55, rise: 0.4, band: 0.42 };
export const entranceUnderY = (x: number) => {
  const t = Math.min(1, Math.max(0, (x - ENTRANCE_ARCH.x0) / (ENTRANCE_ARCH.x1 - ENTRANCE_ARCH.x0)));
  return ENTRANCE_ARCH.springY + ENTRANCE_ARCH.rise * Math.sin(Math.PI * t);
};
/**
 * The ARCH TANK tunnel over the whole roof stair flight (Mike's
 * His-eyes drawing: big red arch over the flight, legs both sides;
 * then "Staircase ceiling" — this canopy is the staircase ceiling,
 * fish swimming overhead as the ceiling for the whole climb).
 * Canopy band spans x -0.5..0.7 (over the treads x -0.43..0.55,
 * never attached), z 0.95 (roof head) .. 3.02 (entrance arch),
 * following the slope: underside springs 1.95m over the tread line
 * at both edges — matching the entrance arch spring at the foot —
 * and crests +0.45m at the centre, so head clearance is >=1.95m
 * the whole climb and the roof exit stays open under the north end.
 * West leg x -0.84..-0.5 rises out of the big tank; east leg
 * x 0.7..1.08 is the surround raised to the spring line.
 */
export const ARCH_TUNNEL = { x0: -0.5, x1: 0.7, z0: 0.95, z1: 3.02, spring: 1.95, rise: 0.45, band: 0.34, legX0: -0.84, legX1: 1.08 };
export const tunnelUnderY = (x: number, z: number) => {
  const t = Math.min(1, Math.max(0, (x - ARCH_TUNNEL.x0) / (ARCH_TUNNEL.x1 - ARCH_TUNNEL.x0)));
  return stairSlopeY(z) + ARCH_TUNNEL.spring + ARCH_TUNNEL.rise * Math.sin(Math.PI * t);
};
function insideTunnel(x: number, y: number, z: number, margin = 0): boolean {
  if (z < ARCH_TUNNEL.z0 + margin || z > ARCH_TUNNEL.z1 - margin) return false;
  // Canopy band over the flight, fish over Biggs the whole climb
  const canopy =
    x >= ARCH_TUNNEL.x0 - margin &&
    x <= ARCH_TUNNEL.x1 + margin &&
    y >= tunnelUnderY(x, z) + margin &&
    y <= tunnelUnderY(x, z) + ARCH_TUNNEL.band - margin;
  // Legs both sides, from beside the flight up to the spring line:
  // west leg out of the big tank, east leg the raised surround
  const leg = (lx0: number, lx1: number) =>
    x >= lx0 + margin && x <= lx1 - margin && y >= stairSlopeY(z) - 1.05 + margin && y <= stairSlopeY(z) + ARCH_TUNNEL.spring + ARCH_TUNNEL.band - margin;
  return canopy || leg(ARCH_TUNNEL.legX0, ARCH_TUNNEL.x0) || leg(ARCH_TUNNEL.x1, ARCH_TUNNEL.legX1);
}
function insideEntrance(x: number, y: number, z: number, margin = 0): boolean {
  // Arch band over the entrance, west end open into the big tank
  const band =
    x >= ENTRANCE_ARCH.x0 - 0.1 &&
    x <= ENTRANCE_ARCH.x1 - margin &&
    z >= ENTRANCE_ARCH.z0 + margin &&
    z <= ENTRANCE_ARCH.z1 - margin &&
    y >= entranceUnderY(x) + margin &&
    y <= entranceUnderY(x) + ENTRANCE_ARCH.band - margin;
  // East pillar: tank leg from the loft floor up to the arch band,
  // joining the east surround at its south end
  const pillar =
    x >= STAIR_SURROUND.x0 + margin &&
    x <= STAIR_SURROUND.x1 - margin &&
    z >= STAIR_SURROUND.z1 - 0.1 &&
    z <= ENTRANCE_ARCH.z1 - margin &&
    y >= BIG_TANK.y0 + margin &&
    y <= entranceUnderY(x) + ENTRANCE_ARCH.band - margin;
  return band || pillar;
}
function insideSurround(x: number, y: number, z: number, margin = 0): boolean {
  const east =
    x >= STAIR_SURROUND.x0 + margin &&
    x <= STAIR_SURROUND.x1 - margin &&
    z >= STAIR_SURROUND.z0 + margin &&
    z <= STAIR_SURROUND.z1 - margin &&
    y >= surroundBottomY(z) + margin &&
    y <= surroundArchY(x, z) - margin;
  // Cross channel under the flight joining arch to east surround,
  // top always below the treads so the steps stay dry and unattached
  const cross =
    x >= STAIR_ARCH.x1 - margin &&
    x <= STAIR_SURROUND.x0 + margin &&
    z >= 1.5 + margin &&
    z <= 2.0 - margin &&
    y >= archBottomY(z) + margin &&
    y <= stairSlopeY(z) - 0.38 - margin;
  return east || cross;
}
function insideArch(x: number, y: number, z: number, margin = 0): boolean {
  // West face overlaps into the museum tank: open water, no margin gap
  return (
    x >= STAIR_ARCH.x0 - 0.1 &&
    x <= STAIR_ARCH.x1 - margin &&
    z >= STAIR_ARCH.z0 + margin &&
    z <= STAIR_ARCH.z1 - margin &&
    y >= archBottomY(z) + margin &&
    y <= archApexY(x, z) - margin
  );
}
// One open volume: the whole red-line rectangle. Every outer glass
// face keeps its margin; the arch/surround join it as before.
// Pillar tank: no margin at its north (z0) end — that end is open
// water inside the entrance pillar, so fish cross with no dead gap.
const VOLUMES: [TankBounds, boolean, boolean][] = [[BIG_TANK, true, true]];
/** Pillar tank water: full legs either side of the doorway arch,
 * overhead band only over the arched passage itself */
function insidePillar(x: number, y: number, z: number, margin = 0): boolean {
  const v = PILLAR_TANK;
  if (x < v.x0 + margin || x > v.x1 - margin || y < v.y0 + margin || y > v.y1 - margin || z < v.z0 || z > v.z1 - margin) return false;
  // Over the doorway opening only the arched band overhead is water;
  // below the arch underside is Biggs's dry passage to the museum
  if (z > DOORWAY_ARCH.z0 && z < DOORWAY_ARCH.z1) return y >= doorwayUnderY(z) + margin;
  return true;
}
const CX = (MUSEUM_TANK.x0 + MUSEUM_TANK.x1) / 2;

/** Is a point inside the big tank (or arch/surround), at least `margin` from the glass? */
export function insideTank(x: number, y: number, z: number, margin = 0): boolean {
  return (
    VOLUMES.some(
      ([v, marginZ0, marginZ1]) =>
        x >= v.x0 + margin &&
        x <= v.x1 - margin &&
        y >= v.y0 + margin &&
        y <= v.y1 - margin &&
        z >= v.z0 + (marginZ0 ? margin : 0) &&
        z <= v.z1 - (marginZ1 ? margin : 0)
     ) || insidePillar(x, y, z, margin) || insideArch(x, y, z, margin) || insideSurround(x, y, z, margin) || insideEntrance(x, y, z, margin) || insideTunnel(x, y, z, margin)
  );
}

const BUBBLES = 56;
const FLAKES = 36;
const MEAL = 12;

type Species = 'tiger' | 'lion' | 'puffer' | 'stingray' | 'oscar' | 'clown';
const SPECIES_LABEL: Record<Species, string> = {
  tiger: 'tiger fish, tiger stripes',
  lion: 'lion fish, spiky fins',
  puffer: 'puffer fish, puffs when fed',
  stingray: 'stingray, flat ray gliding',
  oscar: 'Oscar fish',
  clown: 'clown fish, orange and white stripes',
};

export function buildAquarium(): { museum: THREE.Group; biggs: THREE.Group; pillar: THREE.Group } {
  const rand = seeded(717);
  const museum = new THREE.Group();
  museum.name = 'one big fishtank filling inside the red line, museum half';
  const biggs = new THREE.Group();
  biggs.name = "one big fishtank filling inside the red line, Biggs half";
  const pillar = new THREE.Group();
  pillar.name = 'pillar wall tank expanding south from the stair pillar, another wall tank';
  // The tank sits inside the divider wall, which is already a nav/camera
  // solid; the groups stay nav-passable so merged reef AABBs never seal
  // the doorways either side of them.
  museum.userData.navPassable = true;
  biggs.userData.navPassable = true;
  // Nav solid for the pillar wall tank is explicit in villaNav /
  // cameraWalls; the group stays passable so reef AABBs don't seal
  // the west corridor or the east walkway.
  pillar.userData.navPassable = true;

  const polishedEdge = new THREE.MeshStandardMaterial({
    color: 0xbfe6f2,
    transparent: true,
    opacity: 0.38,
    roughness: 0.05,
    metalness: 0,
    depthWrite: false,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x7fd4f2, transparent: true, opacity: 0.85, depthWrite: false });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x2f9db4,
    transparent: true,
    opacity: 0.16,
    roughness: 0.12,
    depthWrite: false,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xa9dde0,
    transparent: true,
    opacity: 0.1,
    roughness: 0.02,
    metalness: 0.1,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const wall = createEpoxyTigerWall();
  const pour = createEpoxyFloorBacking(true);

  /** One rectangle volume: surround, lining, reef, water, frameless glass */
  const shell = (parent: THREE.Group, v: TankBounds, name: string, reefCount: number, opts: { surround?: boolean; lightBar?: boolean; openStart?: boolean; openEnd?: boolean } = {}) => {
    const cx = (v.x0 + v.x1) / 2;
    const cy = (v.y0 + v.y1) / 2;
    const cz = (v.z0 + v.z1) / 2;
    const w = v.x1 - v.x0;
    const h = v.y1 - v.y0;
    const d = v.z1 - v.z0;
    const box = (bw: number, bh: number, bd: number, mat: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    const bar = (from: THREE.Vector3, to: THREE.Vector3, thick: number, mat: THREE.Material = polishedEdge) => {
      const dir = to.clone().sub(from);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(thick, dir.length(), thick), mat);
      mesh.position.copy(from).add(to).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      parent.add(mesh);
      return mesh;
    };

    // Built-in surround: the house wall design (see-through teal epoxy,
    // tiger print) as a frame band round the rectangle, proud of the
    // glass on both faces, so the tank reads as built into the wall.
    const band = opts.surround === false ? 0 : Math.min(0.16, h * 0.3);
    const framePieces: [number, number, number, number][] = [
      [band, d + band * 2, v.y1 + band / 2, cz],
      [band, d + band * 2, v.y0 - band / 2, cz],
      [h, band, cy, v.z0 - band / 2],
      [h, band, cy, v.z1 + band / 2],
    ];
    if (band > 0)
      framePieces.forEach(([fh, fd, fy, fz]) => {
        const panel = box(w + 0.1, fh, fd, wall, cx, fy, fz);
        panel.name = `${name} wall surround, built-in`;
      });

    // Inside: teal epoxy swirl pour lining (no tiger print), sand bed
    const bed = box(w - 0.03, 0.09, d - 0.03, pour, cx, v.y0 + 0.045, cz);
    bed.name = `${name} bed, teal epoxy swirl, no tiger print`;
    if (reefCount > 0) {
      // openStart: the z0 end is open water into the pillar — no
      // lining there, fish swim straight through the junction
      [...(opts.openStart ? [] : [v.z0 + 0.035]), ...(opts.openEnd ? [] : [v.z1 - 0.035])].forEach((z) => {
        const end = box(w - 0.03, h - 0.03, 0.04, pour, cx, cy, z);
        end.name = `${name} end lining, teal epoxy swirl, no tiger print`;
        end.castShadow = false;
      });
    }
    const reef = new Joiner();
    reef.add(place(new THREE.BoxGeometry(w - 0.06, 0.035, d - 0.1), cx, v.y0 + 0.105, cz), tint(0xcbb98f));
    const rockTints = [0x3a2f3f, 0x2e3a4a, 0x4a3548, 0x27343e, 0x54404a, 0x31424a];
    const coralTints = [0xe8b13c, 0xf2a7bb, 0xd84a3a, 0x2fb3a3, 0x8b5fd6, 0xf2762e, 0xf0ead8, 0x3a7bd8, 0xe85d9e, 0x7ac74f];
    for (let i = 0; i < reefCount; i++) {
      const r = 0.035 + rand() * 0.055;
      const rock = new THREE.IcosahedronGeometry(r, 0);
      rock.scale(0.55, 0.8 + rand() * 0.5, 1);
      rock.rotateY(rand() * Math.PI);
      reef.add(
        place(rock, cx + (rand() - 0.5) * (w - 0.18), v.y0 + 0.14 + Math.pow(rand(), 2.2) * Math.max(0.08, h * 0.34), v.z0 + Math.min(0.22, d / 3) + Math.pow(rand(), 0.6) * Math.max(0.02, d - Math.min(0.44, (d * 2) / 3))),
        tint(rockTints[i % rockTints.length], 0.8 + rand() * 0.45)
      );
    }
    [-1, 1].forEach((side) => {
      const faceX = cx + side * (w / 2 - 0.09);
      for (let i = 0; i < Math.round(reefCount / 2); i++) {
        const y = v.y0 + 0.22 + Math.pow(rand(), 1.8) * Math.max(0.08, h * 0.42);
        // Skewed to the south/stair half: Mike's red line separates
        // the tank from the Art Gallery beyond the north glass, so
        // coral stays out of the gallery sightline
        const z = v.z0 + Math.min(0.25, d / 3) + Math.pow(rand(), 0.62) * Math.max(0.02, d - Math.min(0.5, (d * 2) / 3));
        const color = tint(coralTints[Math.floor(rand() * coralTints.length)], 0.85 + rand() * 0.4);
        const kind = i % 5;
        if (kind === 0) {
          const fan = new THREE.CircleGeometry(0.055 + rand() * 0.05, 9);
          fan.scale(1, 1.25, 1);
          fan.rotateY(Math.PI / 2 + (rand() - 0.5) * 0.5);
          reef.add(place(fan, faceX, y, z), color);
        } else if (kind === 1) {
          for (let b = 0; b < 5; b++) {
            const branch = new THREE.CylinderGeometry(0.008, 0.016, 0.15 + rand() * 0.13, 5);
            branch.translate(0, 0.08, 0);
            branch.rotateZ(side * (0.5 + rand() * 0.6));
            branch.rotateY(rand() * Math.PI * 2);
            reef.add(place(branch, faceX, y, z), color);
          }
        } else if (kind === 2) {
          const plate = new THREE.CylinderGeometry(0.05 + rand() * 0.04, 0.035, 0.02, 10);
          plate.rotateZ(side * (0.7 + rand() * 0.5));
          reef.add(place(plate, faceX, y, z), color);
        } else if (kind === 3) {
          const mound = new THREE.SphereGeometry(0.042, 9, 7);
          mound.scale(0.6, 1, 1);
          reef.add(place(mound, faceX, y, z), color);
          for (let t = 0; t < 7; t++) {
            const tentacle = new THREE.ConeGeometry(0.011, 0.085, 5);
            tentacle.translate(0, 0.04, 0);
            tentacle.rotateZ(side * (1.1 + rand() * 0.5));
            tentacle.rotateY((t / 7) * Math.PI * 2);
            reef.add(place(tentacle, faceX, y, z), color);
          }
        } else {
          for (let t = 0; t < 3; t++) {
            const tube = new THREE.CylinderGeometry(0.02, 0.028, 0.13 + rand() * 0.15, 7, 1, true);
            tube.rotateZ((rand() - 0.5) * 0.35);
            reef.add(place(tube, faceX, y + (rand() - 0.5) * 0.08, z + (rand() - 0.5) * 0.1), color);
          }
        }
      }
    });
    const reefMesh = new THREE.Mesh(
      reef.build(),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide, emissive: 0x0d2f47, emissiveIntensity: 0.38 })
    );
    reefMesh.name = `${name} reef and coral`;
    parent.add(reefMesh);

    // Water volume + single clear frameless glass faces, polished edges
    // and the soft blue glow line round both rims. No metal trim.
    const water = box(w - 0.02, h - 0.02, d - 0.02, waterMat, cx, cy, cz);
    water.name = `${name} water, one rectangle volume`;
    water.renderOrder = 4;
    water.castShadow = water.receiveShadow = false;
    water.raycast = () => {};
    [v.x0 + 0.004, v.x1 - 0.004].forEach((x) => {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(d, h), glassMat);
      pane.position.set(x, cy, cz);
      pane.rotation.y = Math.PI / 2;
      pane.name = `${name} thin flat glass face, frameless`;
      pane.renderOrder = 7;
      pane.raycast = () => {};
      parent.add(pane);
    });
    const corners: THREE.Vector3[] = [];
    [v.x0, v.x1].forEach((x) => [v.y0, v.y1].forEach((y) => [v.z0, v.z1].forEach((z) => corners.push(new THREE.Vector3(x, y, z)))));
    const edgePairs: [number, number][] = [
      [0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7],
    ];
    edgePairs.forEach(([a, b]) => {
      const e = bar(corners[a], corners[b], 0.026);
      e.name = `${name} polished frameless glass edge`;
      e.renderOrder = 7;
      e.castShadow = false;
    });
    [v.x0 - 0.02, v.x1 + 0.02].forEach((x) => {
      const rim: [THREE.Vector3, THREE.Vector3][] = [
        [new THREE.Vector3(x, v.y0, v.z0), new THREE.Vector3(x, v.y0, v.z1)],
        [new THREE.Vector3(x, v.y1, v.z0), new THREE.Vector3(x, v.y1, v.z1)],
        [new THREE.Vector3(x, v.y0, v.z0), new THREE.Vector3(x, v.y1, v.z0)],
        [new THREE.Vector3(x, v.y0, v.z1), new THREE.Vector3(x, v.y1, v.z1)],
      ];
      rim.forEach(([a, b]) => {
        const glow = bar(a, b, 0.012, glowMat);
        glow.name = `${name} soft blue glow edge, frameless`;
        glow.castShadow = false;
      });
    });
    if (opts.lightBar !== false) {
      const lightBar = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, 0.025, Math.max(0.2, d - 0.5)), new THREE.MeshBasicMaterial({ color: 0xbfeaff }));
      lightBar.position.set(cx, v.y1 - 0.06, cz);
      parent.add(lightBar);
    }
  };

  // One big rectangle filling inside the red line, floor to top line,
  // doorway to doorway. No surround bands — they would narrow both
  // doorways and sink under the floor; frameless glass + glow edge
  // only. Reef sparse (30 over the full 5.6m) and low, so the art
  // gallery on the museum's far wall reads through the glass.
  shell(museum, BIG_TANK, 'big fishtank filling inside the red line', 30, { surround: false });
  // Tap-only panes for each half (never drawn): the shell is one mesh
  // set, so without these a tap on Biggs's half would read as the
  // museum half and send him through the doorway to feed. Nearest
  // pane wins, so each half feeds from its own side.
  const tapPane = (parent: THREE.Group, v: TankBounds, name: string) => {
    [v.x0 - 0.02, v.x1 + 0.02].forEach((x) => {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(v.z1 - v.z0, v.y1 - v.y0), glassMat);
      pane.position.set(x, (v.y0 + v.y1) / 2, (v.z0 + v.z1) / 2);
      pane.rotation.y = Math.PI / 2;
      pane.name = name;
      pane.layers.set(TAP_ONLY_LAYER);
      parent.add(pane);
    });
  };
  tapPane(museum, MUSEUM_TANK, 'museum half of the big tank, tap to feed');
  tapPane(biggs, BIGGS_TANK, "Biggs half of the big tank, tap to feed");
  // Another wall tank expanding south from the stair pillar (Mike:
  // keep what he has, just add on). Frameless clear teal, reef low
  // and sparse, north end open into the pillar's water.
  // Pillar tank in two legs with the curved arch tank over the
  // museum doorway between them (Mike: tank was blocking the
  // doorway) — arched passage through the tank aligned with the
  // landing doorway, fish overhead, Biggs walks dry through it.
  shell(pillar, { ...PILLAR_TANK, z1: DOORWAY_ARCH.z0 }, 'pillar wall tank north leg beside the museum doorway arch', 6, { surround: false, openStart: true, openEnd: true, lightBar: false });
  shell(pillar, { ...PILLAR_TANK, z0: DOORWAY_ARCH.z1 }, 'pillar wall tank south leg beside the museum doorway arch', 3, { surround: false, openStart: true, lightBar: false });
  {
    const A = DOORWAY_ARCH;
    const archGlass = new THREE.MeshStandardMaterial({
      color: 0x8fd4e2, transparent: true, opacity: 0.3, roughness: 0.05,
      metalness: 0, depthWrite: false, side: THREE.DoubleSide,
    });
    // East + west faces of the arched band over the doorway
    [A.x0 + 0.004, A.x1 - 0.004].forEach((x) => {
      const shape = new THREE.Shape(); const N = 24;
      for (let i = 0; i <= N; i++) {
        const z = A.z0 + ((A.z1 - A.z0) * i) / N;
        if (i === 0) shape.moveTo(z, doorwayUnderY(z)); else shape.lineTo(z, doorwayUnderY(z));
      }
      shape.lineTo(A.z1, A.topY); shape.lineTo(A.z0, A.topY); shape.closePath();
      const face = new THREE.Mesh(new THREE.ShapeGeometry(shape), archGlass);
      face.rotation.y = -Math.PI / 2; // shape x -> world z
      face.position.x = x;
      face.name = 'curved arch tank over the museum doorway, frameless clear teal, fish swim over Biggs';
      face.renderOrder = 7; face.raycast = () => {};
      pillar.add(face);
      // Glow outline along the arch underside + top, both faces
      [0, 1].forEach((top) => {
        for (let i = 0; i < N; i++) {
          const zA = A.z0 + ((A.z1 - A.z0) * i) / N;
          const zB = A.z0 + ((A.z1 - A.z0) * (i + 1)) / N;
          const from = new THREE.Vector3(x + (x < (A.x0 + A.x1) / 2 ? -0.012 : 0.012), top ? A.topY : doorwayUnderY(zA), zA);
          const to = new THREE.Vector3(x + (x < (A.x0 + A.x1) / 2 ? -0.012 : 0.012), top ? A.topY : doorwayUnderY(zB), zB);
          const dir = to.clone().sub(from);
          const seg = new THREE.Mesh(new THREE.BoxGeometry(0.02, dir.length(), 0.02), glowMat);
          seg.position.copy(from).add(to).multiplyScalar(0.5);
          seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
          seg.name = 'museum doorway arch tank glow outline, frameless';
          pillar.add(seg);
        }
      });
    });
    // Curved underside + top + mid water sheets across the passage
    const sheet = (yAt: (z: number) => number, mat: THREE.Material, name: string, order = 7) => {
      const pos: number[] = []; const idx: number[] = []; const N = 24;
      for (let i = 0; i <= N; i++) {
        const z = A.z0 + ((A.z1 - A.z0) * i) / N;
        pos.push(A.x0, yAt(z), z, A.x1, yAt(z), z);
      }
      for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
      g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      m.name = name; m.renderOrder = order; m.raycast = () => {};
      pillar.add(m);
    };
    sheet((z) => doorwayUnderY(z), archGlass, 'museum doorway arch tank curved underside, head clearance clear, Biggs walks dry under the fish');
    sheet(() => A.topY, archGlass, 'museum doorway arch tank top, frameless clear teal');
    sheet((z) => (doorwayUnderY(z) + A.topY) / 2, waterMat, 'museum doorway arch tank water overhead', 4);
    // Leg end glass below the arch springs, either side of the passage
    [A.z0, A.z1].forEach((z) => {
      const cap = new THREE.Mesh(new THREE.PlaneGeometry(A.x1 - A.x0, A.springY - PILLAR_TANK.y0), glassMat);
      cap.position.set((A.x0 + A.x1) / 2, (PILLAR_TANK.y0 + A.springY) / 2, z);
      cap.name = 'pillar tank leg end glass beside the museum doorway arch, frameless';
      cap.renderOrder = 7; cap.raycast = () => {};
      pillar.add(cap);
    });
    const archLightBar = new THREE.Mesh(new THREE.BoxGeometry(A.x1 - A.x0 - 0.12, 0.025, A.z1 - A.z0 - 0.3), new THREE.MeshBasicMaterial({ color: 0xbfeaff }));
    archLightBar.position.set((A.x0 + A.x1) / 2, A.topY - 0.06, (A.z0 + A.z1) / 2);
    pillar.add(archLightBar);
  }
  tapPane(pillar, { ...PILLAR_TANK, z1: DOORWAY_ARCH.z0 }, 'pillar wall tank, tap to feed');
  tapPane(pillar, { ...PILLAR_TANK, z0: DOORWAY_ARCH.z1 }, 'pillar wall tank, tap to feed');
  tapPane(pillar, { ...PILLAR_TANK, z0: DOORWAY_ARCH.z0, z1: DOORWAY_ARCH.z1, y0: DOORWAY_ARCH.springY }, 'museum doorway arch tank, tap to feed');
  // Slim glow edge on both glass faces where Mike's red line runs
  // down between the tank and the Biggs Art Gallery (the halves'
  // boundary): gallery art stays readable on the museum side of the
  // glass, fish swim straight past the line — it is light, not a wall.
  [BIG_TANK.x0 - 0.02, BIG_TANK.x1 + 0.02].forEach((x) => {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.012, BIG_TANK.y1 - BIG_TANK.y0, 0.012), glowMat);
    edge.position.set(x, (BIG_TANK.y0 + BIG_TANK.y1) / 2, BIGGS_TANK.z1);
    edge.name = 'tank glow edge separating tank from Biggs Art Gallery, frameless';
    museum.add(edge);
  });

  // The arched top under the roof stairs: a frameless arch channel east
  // of the museum tank, apex always 0.38m below the treads, open on the
  // museum side so fish swim in from the tank, through the arch, and
  // Biggs sees them beside him on the climb before the roof exit.
  {
    const sections = 14;
    const arcPoints = 9;
    const profile = (z: number): THREE.Vector3[] => {
      const bot = archBottomY(z);
      const pts: THREE.Vector3[] = [new THREE.Vector3(STAIR_ARCH.x1, bot, z), new THREE.Vector3(STAIR_ARCH.x1, bot + 0.35, z)];
      for (let i = 1; i < arcPoints; i++) {
        const a = (i / arcPoints) * Math.PI;
        pts.push(new THREE.Vector3(-0.1 + Math.cos(a) * 0.4, bot + 0.35 + Math.sin(a) * 0.32, z));
      }
      pts.push(new THREE.Vector3(STAIR_ARCH.x0, bot + 0.35, z));
      return pts;
    };
    const rows: THREE.Vector3[][] = [];
    for (let i = 0; i <= sections; i++) rows.push(profile(STAIR_ARCH.z0 + ((STAIR_ARCH.z1 - STAIR_ARCH.z0) * i) / sections));
    const strip = (pick: (row: THREE.Vector3[]) => THREE.Vector3[], mat: THREE.Material, name: string) => {
      const pos: number[] = [];
      const idx: number[] = [];
      rows.forEach((row) => pick(row).forEach((pt) => pos.push(pt.x, pt.y, pt.z)));
      const cols = pick(rows[0]).length;
      for (let r = 0; r < sections; r++)
        for (let c = 0; c < cols - 1; c++) {
          const a = r * cols + c;
          idx.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
        }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = name;
      mesh.renderOrder = 6;
      mesh.raycast = () => {};
      museum.add(mesh);
      return mesh;
    };
    const archGlass = new THREE.MeshStandardMaterial({
      color: 0x8fd4e2,
      transparent: true,
      opacity: 0.28,
      roughness: 0.05,
      metalness: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    strip((row) => row, archGlass, 'arched tank top under the roof stairs, frameless clear teal, fish swim through');
    strip(
      (row) => [new THREE.Vector3(STAIR_ARCH.x0, row[0].y, row[0].z), row[0]],
      pour,
      'arch channel bed, teal epoxy swirl, no tiger print'
    );
    // Glow rails along the east spring line and the arch apex
    const rail = (pick: (row: THREE.Vector3[]) => THREE.Vector3) => {
      for (let i = 0; i < sections; i++) {
        const from = pick(rows[i]);
        const to = pick(rows[i + 1]);
        const dir = to.clone().sub(from);
        const seg = new THREE.Mesh(new THREE.BoxGeometry(0.014, dir.length(), 0.014), glowMat);
        seg.position.copy(from).add(to).multiplyScalar(0.5);
        seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        seg.name = 'arch tank soft blue glow edge, frameless';
        museum.add(seg);
      }
    };
    rail((row) => row[1]);
    rail((row) => row[Math.floor(row.length / 2)]);
    // Arched end windows: north end faces Biggs before the roof exit,
    // south end faces the stair foot
    [STAIR_ARCH.z0, STAIR_ARCH.z1].forEach((z) => {
      const bot = archBottomY(z);
      const shape = new THREE.Shape();
      shape.moveTo(STAIR_ARCH.x0, bot);
      shape.lineTo(STAIR_ARCH.x1, bot);
      shape.lineTo(STAIR_ARCH.x1, bot + 0.35);
      for (let i = 1; i <= arcPoints; i++) {
        const a = (i / arcPoints) * Math.PI;
        shape.lineTo(-0.1 + Math.cos(a) * 0.4, bot + 0.35 + Math.sin(a) * 0.32);
      }
      shape.lineTo(STAIR_ARCH.x0, bot);
      const cap = new THREE.Mesh(new THREE.ShapeGeometry(shape), archGlass);
      cap.position.z = z;
      cap.name = 'arch tank end window, frameless clear teal';
      cap.renderOrder = 6;
      cap.raycast = () => {};
      museum.add(cap);
    });
  }

  // East surround channel: the aquarium wraps round the staircase —
  // museum tank west, arch under the flight, this channel east of the
  // handrail — so front-on Biggs on the steps looks inside the tank.
  // Steps stay dry: water starts x 0.70, clear of treads (to x 0.55)
  // and handrail (x 0.64), nothing attached to treads or risers.
  {
    const panel = (pts: THREE.Vector3[][], mat: THREE.Material, name: string, order = 6) => {
      const pos: number[] = []; const idx: number[] = [];
      pts.forEach((row) => row.forEach((pt) => pos.push(pt.x, pt.y, pt.z)));
      const cols = pts[0].length;
      for (let r = 0; r < pts.length - 1; r++)
        for (let c = 0; c < cols - 1; c++) {
          const a = r * cols + c;
          idx.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
      g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      m.name = name; m.renderOrder = order; m.raycast = () => {};
      museum.add(m);
    };
    const rows = (z0: number, z1: number, n: number, f: (z: number) => THREE.Vector3[]) =>
      Array.from({ length: n + 1 }, (_, i) => f(z0 + ((z1 - z0) * i) / n));
    const E = STAIR_SURROUND;
    const glassName = 'staircase east surround tank, frameless clear teal, steps dry and unattached';
    panel(rows(E.z0, E.z1, 12, (z) => [new THREE.Vector3(E.x0, surroundBottomY(z), z), new THREE.Vector3(E.x0, surroundTopY(z), z)]), glassMat, glassName, 7);
    panel(rows(E.z0, E.z1, 12, (z) => [new THREE.Vector3(E.x1, surroundBottomY(z), z), new THREE.Vector3(E.x1, surroundTopY(z), z)]), glassMat, glassName, 7);
    // Arched roof across the channel (Mike's red arch): five points
    // across, centre rising ARCH_RISE over the spring lines
    panel(
      rows(E.z0, E.z1, 16, (z) =>
        [0, 0.25, 0.5, 0.75, 1].map((t) => {
          const x = E.x0 + t * (E.x1 - E.x0);
          return new THREE.Vector3(x, surroundArchY(x, z), z);
        })
      ),
      glassMat,
      'arched tank top over the stair opening, frameless clear teal, fish swim through the arch',
      7
    );
    panel(rows(E.z0, E.z1, 12, (z) => [new THREE.Vector3(E.x0, surroundBottomY(z), z), new THREE.Vector3(E.x1, surroundBottomY(z), z)]), pour, 'staircase surround bed, teal epoxy swirl, no tiger print');
    panel(rows(E.z0, E.z1, 12, (z) => [new THREE.Vector3((E.x0 + E.x1) / 2, surroundBottomY(z) + 0.05, z), new THREE.Vector3((E.x0 + E.x1) / 2, surroundTopY(z) - 0.05, z)]), waterMat, 'staircase surround water beside the flight', 4);
    // Glow rails along the surround so the fishtank reads at the stairs
    // in front/stair views (Mike's second mark), steps still dry/clear.
    [E.x0 - 0.015, E.x1 + 0.015].forEach((x) => {
      [surroundBottomY, surroundTopY].forEach((yAt) => {
        for (let i = 0; i < 12; i++) {
          const zA = E.z0 + ((E.z1 - E.z0) * i) / 12;
          const zB = E.z0 + ((E.z1 - E.z0) * (i + 1)) / 12;
          const from = new THREE.Vector3(x, yAt(zA), zA);
          const to = new THREE.Vector3(x, yAt(zB), zB);
          const dir = to.clone().sub(from);
          const seg = new THREE.Mesh(new THREE.BoxGeometry(0.02, dir.length(), 0.02), glowMat);
          seg.position.copy(from).add(to).multiplyScalar(0.5);
          seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
          seg.name = 'staircase fishtank surround glow edge, steps dry';
          museum.add(seg);
        }
      });
    });
    // Glow rail along the arch apex so the arch outline reads in
    // His-eyes view on the climb and from the front
    for (let i = 0; i < 16; i++) {
      const zA = E.z0 + ((E.z1 - E.z0) * i) / 16;
      const zB = E.z0 + ((E.z1 - E.z0) * (i + 1)) / 16;
      const cxE = (E.x0 + E.x1) / 2;
      const from = new THREE.Vector3(cxE, surroundArchY(cxE, zA) + 0.01, zA);
      const to = new THREE.Vector3(cxE, surroundArchY(cxE, zB) + 0.01, zB);
      const dir = to.clone().sub(from);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.02, dir.length(), 0.02), glowMat);
      seg.position.copy(from).add(to).multiplyScalar(0.5);
      seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      seg.name = 'arched tank top apex glow edge, frameless';
      museum.add(seg);
    }
    // Arched end windows: south end faces Biggs at the stair foot,
    // north end faces him before he exits to the roof
    [E.z0, E.z1].forEach((z) => {
      const bot = surroundBottomY(z);
      const spring = surroundTopY(z);
      const shape = new THREE.Shape();
      shape.moveTo(E.x0, bot);
      shape.lineTo(E.x1, bot);
      shape.lineTo(E.x1, spring);
      shape.quadraticCurveTo((E.x0 + E.x1) / 2, spring + ARCH_RISE * 2, E.x0, spring);
      shape.lineTo(E.x0, bot);
      const cap = new THREE.Mesh(new THREE.ShapeGeometry(shape), glassMat);
      cap.position.z = z;
      cap.name = 'arched tank end window over the stair opening, frameless clear teal';
      cap.renderOrder = 7; cap.raycast = () => {};
      museum.add(cap);
    });
    // Cross channel under the flight, arch -> east surround, top below treads
    panel(rows(1.5, 2.0, 6, (z) => [new THREE.Vector3(STAIR_ARCH.x1, stairSlopeY(z) - 0.38, z), new THREE.Vector3(E.x0, stairSlopeY(z) - 0.38, z)]), glassMat, 'tank cross channel under stairs, clear of dry steps', 7);
    panel(rows(1.5, 2.0, 6, (z) => [new THREE.Vector3(STAIR_ARCH.x1, archBottomY(z), z), new THREE.Vector3(E.x0, archBottomY(z), z)]), pour, 'tank cross channel bed under stairs, no tiger print');
  }
  // The arched stairway entrance: tank arch band over the entrance
  // at the foot of the roof stairs + east tank pillar leg. Biggs
  // walks through the arched opening (x -0.5..0.7, underside cresting
  // y 5.95, ~2.25m over the foot tread) onto the dry steps, fish
  // swim over the arch between the big tank and the surround.
  {
    const A = ENTRANCE_ARCH;
    const archGlass = new THREE.MeshStandardMaterial({
      color: 0x8fd4e2, transparent: true, opacity: 0.3, roughness: 0.05,
      metalness: 0, depthWrite: false, side: THREE.DoubleSide,
    });
    // South + north faces of the arch band (the entrance outline)
    [A.z0, A.z1].forEach((z) => {
      const shape = new THREE.Shape();
      const N = 24;
      for (let i = 0; i <= N; i++) {
        const x = A.x0 + ((A.x1 - A.x0) * i) / N;
        const y = entranceUnderY(x);
        if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
      }
      for (let i = N; i >= 0; i--) {
        const x = A.x0 + ((A.x1 - A.x0) * i) / N;
        shape.lineTo(x, entranceUnderY(x) + A.band);
      }
      shape.closePath();
      const face = new THREE.Mesh(new THREE.ShapeGeometry(shape), archGlass);
      face.position.z = z;
      face.name = 'arched stairway entrance tank band, frameless clear teal, fish swim over Biggs';
      face.renderOrder = 7; face.raycast = () => {};
      museum.add(face);
      // Glow outline round the arch opening so the entrance reads
      // arched from the front and in His-eyes view
      [0, A.band].forEach((dy) => {
        for (let i = 0; i < N; i++) {
          const xA = A.x0 + ((A.x1 - A.x0) * i) / N;
          const xB = A.x0 + ((A.x1 - A.x0) * (i + 1)) / N;
          const from = new THREE.Vector3(xA, entranceUnderY(xA) + dy, z + (z === A.z1 ? 0.012 : -0.012));
          const to = new THREE.Vector3(xB, entranceUnderY(xB) + dy, z + (z === A.z1 ? 0.012 : -0.012));
          const dir = to.clone().sub(from);
          const seg = new THREE.Mesh(new THREE.BoxGeometry(0.02, dir.length(), 0.02), glowMat);
          seg.position.copy(from).add(to).multiplyScalar(0.5);
          seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
          seg.name = 'arched stairway entrance glow outline, tank arch';
          museum.add(seg);
        }
      });
    });
    // Curved underside + top of the band (single sheets along x)
    const sheet = (dy: number, mat: THREE.Material, name: string) => {
      const pos: number[] = []; const idx: number[] = []; const N = 24;
      for (let i = 0; i <= N; i++) {
        const x = A.x0 + ((A.x1 - A.x0) * i) / N;
        pos.push(x, entranceUnderY(x) + dy, A.z0, x, entranceUnderY(x) + dy, A.z1);
      }
      for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
      g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      m.name = name; m.renderOrder = 7; m.raycast = () => {};
      museum.add(m);
    };
    sheet(0, archGlass, 'arched stairway entrance underside, frameless clear teal, head clearance clear');
    sheet(A.band, archGlass, 'arched stairway entrance tank top, frameless clear teal');
    // East pillar leg: glass faces, water, bed — tank beside the
    // entrance, joining surround (south end) to the arch band
    const P = { x0: STAIR_SURROUND.x0, x1: STAIR_SURROUND.x1, z0: STAIR_SURROUND.z1 - 0.06, z1: A.z1, y0: BIG_TANK.y0 };
    const pillarTop = entranceUnderY((P.x0 + P.x1) / 2) + A.band;
    const pWater = new THREE.Mesh(new THREE.BoxGeometry(P.x1 - P.x0 - 0.02, pillarTop - P.y0 - 0.02, P.z1 - P.z0 - 0.02), waterMat);
    pWater.position.set((P.x0 + P.x1) / 2, (P.y0 + pillarTop) / 2, (P.z0 + P.z1) / 2);
    pWater.name = 'stairway entrance east tank pillar water, steps dry beside it';
    pWater.renderOrder = 4; pWater.raycast = () => {};
    museum.add(pWater);
    const pBed = new THREE.Mesh(new THREE.BoxGeometry(P.x1 - P.x0 - 0.03, 0.09, P.z1 - P.z0 - 0.03), pour);
    pBed.position.set((P.x0 + P.x1) / 2, P.y0 + 0.045, (P.z0 + P.z1) / 2);
    pBed.name = 'stairway entrance pillar bed, teal epoxy swirl, no tiger print';
    museum.add(pBed);
    [P.x0 + 0.004, P.x1 - 0.004].forEach((x) => {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(P.z1 - P.z0, pillarTop - P.y0), glassMat);
      pane.position.set(x, (P.y0 + pillarTop) / 2, (P.z0 + P.z1) / 2);
      pane.rotation.y = Math.PI / 2;
      pane.name = 'stairway entrance east tank pillar glass, frameless';
      pane.renderOrder = 7; pane.raycast = () => {};
      museum.add(pane);
    });
    // No south glass on the pillar any more: that face is open water
    // into the pillar wall tank expanding south from it — the tank's
    // own south end glass closes the far end instead.
  }

  // The ARCH TANK tunnel over the whole roof stair flight (Mike's
  // His-eyes drawing): arched water/glass canopy following the slope
  // from the entrance arch to the roof exit, legs down both sides —
  // west leg rising out of the big tank, east leg the surround
  // raised to the spring line. Fish swim over/around Biggs for the
  // whole climb; steps dry, nothing attached, head clearance
  // >=1.95m over the tread line, roof exit open under the north end.
  {
    const T = ARCH_TUNNEL;
    const archGlass = new THREE.MeshStandardMaterial({
      color: 0x8fd4e2, transparent: true, opacity: 0.26, roughness: 0.05,
      metalness: 0, depthWrite: false, side: THREE.DoubleSide,
    });
    const panel = (pts: THREE.Vector3[][], mat: THREE.Material, name: string, order = 7) => {
      const pos: number[] = []; const idx: number[] = [];
      pts.forEach((row) => row.forEach((pt) => pos.push(pt.x, pt.y, pt.z)));
      const cols = pts[0].length;
      for (let r = 0; r < pts.length - 1; r++)
        for (let c = 0; c < cols - 1; c++) {
          const a = r * cols + c;
          idx.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
      g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      m.name = name; m.renderOrder = order; m.raycast = () => {};
      museum.add(m);
    };
    const grid = (nz: number, nx: number, f: (x: number, z: number) => THREE.Vector3) =>
      Array.from({ length: nz + 1 }, (_, i) => {
        const z = T.z0 + ((T.z1 - T.z0) * i) / nz;
        return Array.from({ length: nx + 1 }, (_, j) => f(T.x0 + ((T.x1 - T.x0) * j) / nx, z));
      });
    // Staircase ceiling: canopy underside + top + mid water sheet,
    // following the slope so fish are the ceiling over the flight
    panel(grid(20, 12, (x, z) => new THREE.Vector3(x, tunnelUnderY(x, z), z)), archGlass, 'arch tank staircase ceiling underside over the whole roof stair flight, fish overhead, frameless clear teal, head clearance clear');
    panel(grid(20, 12, (x, z) => new THREE.Vector3(x, tunnelUnderY(x, z) + T.band, z)), archGlass, 'arch tank tunnel top over the whole roof stair flight, frameless clear teal');
    panel(grid(20, 8, (x, z) => new THREE.Vector3(x, tunnelUnderY(x, z) + T.band / 2, z)), waterMat, 'arch tank staircase ceiling water, fish overhead over Biggs on the climb, steps dry below', 4);
    // Arch band end faces: south meets the entrance arch, north is
    // the roof-exit arch Biggs walks out under
    [T.z0, T.z1].forEach((z) => {
      const shape = new THREE.Shape(); const N = 24;
      for (let i = 0; i <= N; i++) {
        const x = T.x0 + ((T.x1 - T.x0) * i) / N;
        if (i === 0) shape.moveTo(x, tunnelUnderY(x, z)); else shape.lineTo(x, tunnelUnderY(x, z));
      }
      for (let i = N; i >= 0; i--) {
        const x = T.x0 + ((T.x1 - T.x0) * i) / N;
        shape.lineTo(x, tunnelUnderY(x, z) + T.band);
      }
      shape.closePath();
      const face = new THREE.Mesh(new THREE.ShapeGeometry(shape), archGlass);
      face.position.z = z;
      face.name = z === T.z0
        ? 'arch tank tunnel roof-exit arch end, frameless clear teal, exit open under it'
        : 'arch tank tunnel entrance arch end, frameless clear teal';
      face.renderOrder = 7; face.raycast = () => {};
      museum.add(face);
      // Glow outline round the arch end so it reads like the drawing
      [0, T.band].forEach((dy) => {
        for (let i = 0; i < N; i++) {
          const xA = T.x0 + ((T.x1 - T.x0) * i) / N;
          const xB = T.x0 + ((T.x1 - T.x0) * (i + 1)) / N;
          const from = new THREE.Vector3(xA, tunnelUnderY(xA, z) + dy, z + (z === T.z1 ? 0.012 : -0.012));
          const to = new THREE.Vector3(xB, tunnelUnderY(xB, z) + dy, z + (z === T.z1 ? 0.012 : -0.012));
          const dir = to.clone().sub(from);
          const seg = new THREE.Mesh(new THREE.BoxGeometry(0.02, dir.length(), 0.02), glowMat);
          seg.position.copy(from).add(to).multiplyScalar(0.5);
          seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
          seg.name = 'arch tank tunnel arch glow outline, frameless';
          museum.add(seg);
        }
      });
    });
    // Glow rails along both spring lines + the apex, whole flight
    [T.x0, (T.x0 + T.x1) / 2, T.x1].forEach((x) => {
      for (let i = 0; i < 20; i++) {
        const zA = T.z0 + ((T.z1 - T.z0) * i) / 20;
        const zB = T.z0 + ((T.z1 - T.z0) * (i + 1)) / 20;
        const from = new THREE.Vector3(x, tunnelUnderY(x, zA) + T.band + 0.01, zA);
        const to = new THREE.Vector3(x, tunnelUnderY(x, zB) + T.band + 0.01, zB);
        const dir = to.clone().sub(from);
        const seg = new THREE.Mesh(new THREE.BoxGeometry(0.02, dir.length(), 0.02), glowMat);
        seg.position.copy(from).add(to).multiplyScalar(0.5);
        seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        seg.name = 'arch tank tunnel glow rail following the stairs, frameless';
        museum.add(seg);
      }
    });
    // Legs both sides up to the spring line. West leg rises out of
    // the big tank (drawn from its top line up, offset off its glass);
    // east leg raises the surround, full height at both ends.
    const legRows = (z0: number, z1: number, bot: (z: number) => number, top: (z: number) => number) =>
      Array.from({ length: 17 }, (_, i) => {
        const z = z0 + ((z1 - z0) * i) / 16;
        return { z, bot: bot(z), top: top(z) };
      });
    const legFace = (x: number, rows: { z: number; bot: number; top: number }[], name: string) =>
      panel(rows.map((r) => [new THREE.Vector3(x, r.bot, r.z), new THREE.Vector3(x, r.top, r.z)]), glassMat, name);
    const springTop = (z: number) => stairSlopeY(z) + T.spring + T.band;
    const westRows = legRows(T.z0, T.z1, (z) => Math.max(stairSlopeY(z) - 1.05, BIG_TANK.y1 - 0.02), springTop)
      .filter((r) => r.top > r.bot + 0.05);
    legFace(T.x0 + 0.005, westRows, 'arch tank tunnel west leg glass rising out of the big tank, frameless clear teal');
    legFace(T.legX0 - 0.005, westRows, 'arch tank tunnel west leg museum-side glass, frameless clear teal');
    panel(westRows.map((r) => [new THREE.Vector3(T.legX0, (r.bot + r.top) / 2, r.z), new THREE.Vector3(T.x0, (r.bot + r.top) / 2, r.z)]), waterMat, 'arch tank tunnel west leg water', 4);
    const eastRows = legRows(T.z0, T.z1, (z) => (z < STAIR_SURROUND.z0 || z > STAIR_SURROUND.z1 ? stairSlopeY(z) - 1.05 : surroundTopY(z)), springTop);
    legFace(T.x1 - 0.005, eastRows, 'arch tank tunnel east leg glass, surround raised to the arch, steps dry and unattached');
    legFace(T.legX1 + 0.005, eastRows, 'arch tank tunnel east leg outer glass, frameless clear teal');
    panel(eastRows.map((r) => [new THREE.Vector3(T.x1, (r.bot + r.top) / 2, r.z), new THREE.Vector3(T.legX1, (r.bot + r.top) / 2, r.z)]), waterMat, 'arch tank tunnel east leg water beside the flight', 4);
    // North end caps on both legs, facing the roof exit
    [[T.legX0, T.x0], [T.x1, T.legX1]].forEach(([lx0, lx1]) => {
      const bot = stairSlopeY(T.z0) - 1.05;
      const cap = new THREE.Mesh(new THREE.PlaneGeometry(lx1 - lx0, springTop(T.z0) - bot), glassMat);
      cap.position.set((lx0 + lx1) / 2, (bot + springTop(T.z0)) / 2, T.z0 - 0.004);
      cap.name = 'arch tank tunnel leg end glass at the roof exit, frameless';
      cap.renderOrder = 7; cap.raycast = () => {};
      museum.add(cap);
    });
  }
  // Soft blue spill from the tank: THREE lights for the whole connected
  // aquarium (museum side, loft side, pillar/doorway side), retuned
  // stronger/wider to cover the arch, surround, entrance and tunnel.
  // It used to be eleven point lights (six spill + five fixtures) and
  // in a forward renderer every lit pixel pays for every one of them,
  // wherever it is — that was the single biggest phone cost in the
  // house. The glow edges, light bars and emissive water carry the
  // rest of the read exactly as before.
  const spill = (parent: THREE.Group, v: TankBounds, side: number, strength: number) => {
    const light = new THREE.PointLight(0x2fa8d8, strength, 8.5, 1.7);
    light.position.set(side < 0 ? v.x0 - 0.45 : v.x1 + 0.45, (v.y0 + v.y1) / 2, (v.z0 + v.z1) / 2);
    parent.add(light);
  };
  spill(museum, MUSEUM_TANK, -1, 3.6);
  spill(biggs, BIGGS_TANK, 1, 3.4);
  spill(pillar, PILLAR_TANK, 1, 2.8);

  // ---------- Biggs's fish: one instanced mesh per species ----------
  // Local +z is the head. Vertex colours carry the markings.
  const add = (j: Joiner, geo: THREE.BufferGeometry, hex: number, k = 1, shade?: (y: number) => number) =>
    j.add(geo, tint(hex, k), shade);
  const body = (j: Joiner, wid: number, ht: number, len: number, hex: number, shade?: (y: number) => number) => {
    const geo = new THREE.SphereGeometry(0.5, 12, 9);
    geo.scale(wid, ht, len);
    add(j, geo, hex, 1, shade);
  };
  /** A stripe band round the body at z, sized to the body there */
  const band = (j: Joiner, wid: number, ht: number, len: number, z: number, tube: number, hex: number) => {
    const squeeze = Math.sqrt(Math.max(0.05, 1 - Math.pow((2 * z) / len, 2)));
    const geo = new THREE.TorusGeometry((ht / 2) * squeeze * 0.98, tube, 6, 18);
    geo.scale(wid / ht, 1, 1);
    geo.translate(0, 0, z);
    add(j, geo, hex);
  };
  const tail = (j: Joiner, len: number, spread: number, hex: number, fork = false) => {
    const one = (tilt: number) => {
      const geo = new THREE.ConeGeometry(spread, len, 6);
      geo.scale(0.16, 1, 1);
      geo.rotateX(-Math.PI / 2);
      geo.rotateZ(tilt);
      geo.translate(0, Math.sin(tilt) * len * 0.4, -len * 0.5);
      add(j, geo, hex, 0.9);
    };
    if (fork) {
      one(0.5);
      one(-0.5);
    } else one(0);
  };
  const dorsal = (j: Joiner, ht: number, z: number, size: number, hex: number) => {
    const geo = new THREE.ConeGeometry(size, size * 1.7, 5);
    geo.scale(0.16, 1, 1.4);
    geo.rotateX(-0.35);
    geo.translate(0, ht / 2 + size * 0.55, z);
    add(j, geo, hex, 0.92);
  };
  const pectorals = (j: Joiner, wid: number, z: number, size: number, hex: number) => {
    [-1, 1].forEach((side) => {
      const geo = new THREE.ConeGeometry(size, size * 2, 5);
      geo.scale(1, 1, 0.18);
      geo.rotateZ(side * 2.2);
      geo.translate(side * (wid / 2 + size * 0.7), -size * 0.4, z);
      add(j, geo, hex, 0.9);
    });
  };
  const eyes = (j: Joiner, wid: number, ht: number, len: number, r = 0.016) => {
    [-1, 1].forEach((side) => {
      const geo = new THREE.SphereGeometry(r, 7, 6);
      geo.translate(side * wid * 0.44, ht * 0.14, len * 0.34);
      add(j, geo, 0x101418);
    });
  };
  const spike = (j: Joiner, dir: THREE.Vector3, at: THREE.Vector3, len: number, hex: number) => {
    const geo = new THREE.ConeGeometry(0.008, len, 5);
    geo.translate(0, len / 2, 0);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
    geo.translate(at.x, at.y, at.z);
    add(j, geo, hex);
  };

  const speciesGeo = (): Record<Species, THREE.BufferGeometry> => {
    const out = {} as Record<Species, THREE.BufferGeometry>;
    {
      // Tiger fish: gold-orange, black tiger stripes, forked tail
      const j = new Joiner();
      body(j, 0.065, 0.15, 0.36, 0xe8912a, (y) => (y < -0.04 ? 1.45 : 1));
      [0.1, 0.04, -0.02, -0.08, -0.13].forEach((z) => band(j, 0.065, 0.15, 0.36, z, 0.011, 0x181410));
      tail(j, 0.11, 0.05, 0xe8912a, true);
      dorsal(j, 0.15, -0.02, 0.045, 0x181410);
      pectorals(j, 0.065, 0.06, 0.03, 0xf2b04a);
      eyes(j, 0.065, 0.15, 0.36);
      out.tiger = j.build();
    }
    {
      // Lion fish: cream and rust bands, a mane of long spines, fan fins
      const j = new Joiner();
      body(j, 0.07, 0.16, 0.3, 0xf0e2cc);
      [0.09, 0.045, 0, -0.045, -0.09, -0.125].forEach((z) => band(j, 0.07, 0.16, 0.3, z, 0.013, 0x8a3b26));
      tail(j, 0.1, 0.075, 0xd8b490);
      for (let i = 0; i < 9; i++) {
        const z = 0.11 - i * 0.028;
        spike(j, new THREE.Vector3(0, 1, -0.45 - i * 0.05), new THREE.Vector3(0, 0.07, z), 0.13, i % 2 ? 0xf0e2cc : 0x8a3b26);
      }
      [-1, 1].forEach((side) => {
        for (let i = 0; i < 5; i++) {
          const a = -0.5 + i * 0.3;
          spike(
            j,
            new THREE.Vector3(side * Math.cos(a), Math.sin(a), -0.25),
            new THREE.Vector3(side * 0.03, 0, 0.07),
            0.12,
            i % 2 ? 0xf0e2cc : 0x8a3b26
          );
        }
        const fan = new THREE.ConeGeometry(0.085, 0.14, 7);
        fan.scale(0.14, 1, 1);
        fan.rotateZ(side * 1.15);
        fan.translate(side * 0.075, -0.01, 0.02);
        add(j, fan, 0xe8d0ac, 0.85);
      });
      eyes(j, 0.07, 0.16, 0.3);
      out.lion = j.build();
    }
    {
      // Puffer fish: round, spotted, spiky all over — puffs up when fed
      const j = new Joiner();
      const geo = new THREE.SphereGeometry(0.105, 12, 10);
      geo.scale(0.92, 1, 1.08);
      add(j, geo, 0xc9c27a, 1, (y) => (y < -0.04 ? 1.35 : 1));
      for (let i = 0; i < 22; i++) {
        const a = rand() * Math.PI * 2;
        const b = Math.acos(2 * rand() - 1);
        const dir = new THREE.Vector3(Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a));
        if (dir.z > 0.75) continue; // keep the face clear
        spike(j, dir, dir.clone().multiplyScalar(0.1), 0.04, 0xf2ecc8);
        const spot = new THREE.SphereGeometry(0.016, 6, 5);
        spot.scale(1, 1, 0.4);
        spot.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir));
        const at = dir.clone().multiplyScalar(0.103);
        spot.translate(at.x, at.y, at.z);
        add(j, spot, 0x4a5230);
      }
      tail(j, 0.06, 0.035, 0xc9c27a);
      pectorals(j, 0.16, 0.02, 0.028, 0xe2da9e);
      const lips = new THREE.TorusGeometry(0.02, 0.009, 6, 12);
      lips.translate(0, -0.01, 0.112);
      add(j, lips, 0xd88a7a);
      eyes(j, 0.19, 0.2, 0.2, 0.02);
      out.puffer = j.build();
    }
    {
      // Stingray: flat diamond ray, pale spots, long thin tail
      const j = new Joiner();
      const geo = new THREE.SphereGeometry(0.5, 14, 8);
      geo.scale(0.3, 0.05, 0.38);
      add(j, geo, 0x5a6a72, 1, (y) => (y < 0 ? 2.1 : 1)); // pale underside
      [-1, 1].forEach((side) => {
        const wing = new THREE.SphereGeometry(0.5, 10, 6);
        wing.scale(0.2, 0.035, 0.26);
        wing.rotateY(side * -0.45);
        wing.translate(side * 0.1, 0, -0.03);
        add(j, wing, 0x66787f);
      });
      for (let i = 0; i < 12; i++) {
        const spot = new THREE.SphereGeometry(0.014, 6, 5);
        spot.scale(1, 0.35, 1);
        spot.translate((rand() - 0.5) * 0.2, 0.026, (rand() - 0.5) * 0.26);
        add(j, spot, 0xd8e4e8);
      }
      const tailGeo = new THREE.CylinderGeometry(0.004, 0.0015, 0.36, 5);
      tailGeo.rotateX(Math.PI / 2);
      tailGeo.translate(0, 0, -0.34);
      add(j, tailGeo, 0x46545c);
      eyes(j, 0.12, 0.09, 0.3, 0.013);
      out.stingray = j.build();
    }
    {
      // Oscar fish: deep oval body, dark olive with orange mottling
      const j = new Joiner();
      body(j, 0.07, 0.21, 0.33, 0x3d4230, (y) => (y < -0.06 ? 1.3 : 1));
      [-1, 1].forEach((side) => {
        for (let i = 0; i < 6; i++) {
          const patch = new THREE.SphereGeometry(0.028 + rand() * 0.02, 7, 6);
          patch.scale(0.25, 1, 1.3);
          patch.translate(side * 0.033, (rand() - 0.5) * 0.11, 0.08 - i * 0.038);
          add(j, patch, 0xe86a1e);
        }
        const ring = new THREE.TorusGeometry(0.022, 0.007, 6, 12);
        ring.rotateY(Math.PI / 2);
        ring.translate(side * 0.034, 0.045, -0.125);
        add(j, ring, 0xe86a1e);
      });
      tail(j, 0.09, 0.07, 0x4a5038);
      dorsal(j, 0.21, -0.05, 0.055, 0x333a28);
      pectorals(j, 0.07, 0.05, 0.035, 0x565e42);
      eyes(j, 0.07, 0.21, 0.33, 0.018);
      out.oscar = j.build();
    }
    {
      // Clown fish: orange with white bands edged in black
      const j = new Joiner();
      body(j, 0.055, 0.11, 0.19, 0xf2761a);
      [0.045, -0.015, -0.07].forEach((z) => {
        band(j, 0.055, 0.11, 0.19, z, 0.016, 0x14100c);
        band(j, 0.055, 0.11, 0.19, z, 0.011, 0xffffff);
      });
      tail(j, 0.06, 0.045, 0xf2761a);
      dorsal(j, 0.11, -0.01, 0.032, 0xf2761a);
      pectorals(j, 0.055, 0.03, 0.024, 0xffa04a);
      eyes(j, 0.055, 0.11, 0.19, 0.014);
      out.clown = j.build();
    }
    return out;
  };

  interface Fish {
    species: Species;
    mesh: THREE.InstancedMesh;
    index: number;
    pos: THREE.Vector3;
    vel: THREE.Vector3;
    queue: THREE.Vector3[];
    flake?: { pos: THREE.Vector3; live: boolean };
    phase: number;
    size: number;
    speed: number;
    puff: number;
  }
  const waypoint = (v: TankBounds) =>
    new THREE.Vector3(
      v.x0 + 0.09 + rand() * (v.x1 - v.x0 - 0.18),
      v.y0 + 0.24 + rand() * Math.max(0.1, v.y1 - v.y0 - 0.48),
      v.z0 + 0.24 + rand() * (v.z1 - v.z0 - 0.48)
    );
  /**
   * Routes: the halves are one open volume, so fish swim straight
   * between them (along the bottom run included); into the arched top
   * under the stairs from the museum half, and round the east
   * surround beside the flight.
   */
  type Zone = 'museum' | 'biggs' | 'arch' | 'surround' | 'entrance' | 'tunnel' | 'pillar';
  const zoneOf = (pos: THREE.Vector3): Zone =>
    // In the pillar wall tank south of the entrance pillar
    pos.x > PILLAR_TANK.x0 - 0.02 && pos.z > ENTRANCE_ARCH.z1
      ? 'pillar'
      : // In the arch tank tunnel canopy / upper legs over the flight
    pos.z >= ARCH_TUNNEL.z0 - 0.05 && pos.z <= ARCH_TUNNEL.z1 && pos.x > ARCH_TUNNEL.legX0 && pos.y > stairSlopeY(Math.min(3, Math.max(0.95, pos.z))) + 1.55
      ? 'tunnel'
      : pos.z > ENTRANCE_ARCH.z0 - 0.15 && pos.x > ENTRANCE_ARCH.x0 + 0.02 && pos.y > ENTRANCE_ARCH.springY - 0.6
      ? 'entrance'
      : pos.x > STAIR_SURROUND.x0 - 0.02
        ? 'surround'
        : pos.x > STAIR_ARCH.x0 + 0.02
          ? 'arch'
          : pos.z <= BIGGS_TANK.z1
            ? 'biggs'
            : 'museum';
  const G = {
    museumArch: new THREE.Vector3(CX, 4.55, 1.9), // below the arch spring line at the tank face
    archEntry: new THREE.Vector3(-0.1, 4.65, 1.9),
    // Low enough to stay under the arch apex at its east edge
    // (apex = slope - 0.70 there) all the way into the cross channel
    archEast: new THREE.Vector3(0.15, stairSlopeY(1.75) - 0.85, 1.75),
    surroundEntry: new THREE.Vector3(0.89, stairSlopeY(1.75) - 0.85, 1.75),
    // Over the arched stairway entrance: west end inside the big
    // tank, across the arch band, down the east pillar to surround
    entWest: new THREE.Vector3(CX, 5.78, 2.9),
    entMid: new THREE.Vector3(0.1, entranceUnderY(0.1) + 0.21, 2.9),
    // Crest waypoint: straight entMid->entEast would clip the arch
    // underside hump and bunch fish against it (sim-caught)
    entCrest: new THREE.Vector3(0.38, entranceUnderY(0.38) + 0.21, 2.9),
    entEast: new THREE.Vector3(0.89, entranceUnderY(0.89) + 0.18, 2.9),
    pillarDown: new THREE.Vector3(0.89, 4.85, 2.68),
    // Through the pillar into the pillar wall tank expanding south
    pillarEntry: new THREE.Vector3(0.89, 4.85, 3.3),
    surroundSouth: new THREE.Vector3(0.89, surroundBottomY(2.3) + 0.85, 2.3),
    // Arch tank tunnel: south end over the entrance arch, east leg
    // down into the surround, centre line up the whole flight
    tunnelSouth: new THREE.Vector3(0.1, tunnelUnderY(0.1, 2.9) + 0.17, 2.9),
    tunnelEast: new THREE.Vector3(0.89, stairSlopeY(2.3) + 1.6, 2.3),
  };
  const routeBase = (from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[] => {
    const a = zoneOf(from);
    const b = zoneOf(to);
    // Arch tank tunnel travel follows the canopy centreline in short
    // hops — a straight chord would dip under the arched underside
    // (sim-caught) and bunch fish against the glass over the steps.
    if (a === 'tunnel' || b === 'tunnel') {
      const centre = (z: number) => new THREE.Vector3(0.1, tunnelUnderY(0.1, z) + 0.17, z);
      const hops = (zA: number, zB: number) => {
        const pts: THREE.Vector3[] = [];
        const n = Math.max(1, Math.ceil(Math.abs(zB - zA) / 0.45));
        for (let i = 1; i <= n; i++) pts.push(centre(zA + ((zB - zA) * i) / n));
        return pts;
      };
      const clampZ = (z: number) => Math.min(2.9, Math.max(1.1, z));
      if (a === 'tunnel' && b === 'tunnel')
        return [centre(clampZ(from.z)), ...hops(clampZ(from.z), clampZ(to.z)), to.clone()];
      if (a === 'tunnel') {
        const exit = b === 'surround'
          ? [...hops(clampZ(from.z), 2.3), new THREE.Vector3(0.7, stairSlopeY(2.3) + 2.12, 2.3), new THREE.Vector3(0.89, stairSlopeY(2.3) + 2.05, 2.3), G.surroundSouth.clone()]
          : b === 'pillar'
            ? [...hops(clampZ(from.z), 2.9), G.entMid.clone(), G.entCrest.clone(), G.entEast.clone(), G.pillarDown.clone(), G.pillarEntry.clone()]
            : [...hops(clampZ(from.z), 2.9), G.entMid.clone(), ...(b === 'entrance' ? [] : [G.entWest.clone()]), ...(b === 'arch' ? [G.museumArch.clone(), G.archEntry.clone()] : [])];
        return [centre(clampZ(from.z)), ...exit, to.clone()];
      }
      const entry = a === 'surround'
        ? [G.surroundSouth.clone(), new THREE.Vector3(0.89, stairSlopeY(2.3) + 2.05, 2.3), new THREE.Vector3(0.7, stairSlopeY(2.3) + 2.12, 2.3), centre(2.3), ...hops(2.3, clampZ(to.z))]
        : a === 'pillar'
          ? [G.pillarEntry.clone(), G.pillarDown.clone(), G.entEast.clone(), G.entCrest.clone(), G.entMid.clone(), centre(2.9), ...hops(2.9, clampZ(to.z))]
          : [...(a === 'arch' ? [G.archEntry.clone(), G.museumArch.clone()] : []), ...(a === 'entrance' ? [] : [G.entWest.clone()]), G.entMid.clone(), centre(2.9), ...hops(2.9, clampZ(to.z))];
      return [...entry, to.clone()];
    }
    if (a === b) return [to.clone()];
    const path: Record<string, THREE.Vector3[]> = {
      'museum>arch': [G.museumArch, G.archEntry],
      'arch>museum': [G.archEntry, G.museumArch],
      'arch>biggs': [G.archEntry, G.museumArch],
      'biggs>arch': [G.museumArch, G.archEntry],
      'arch>surround': [G.archEast, G.surroundEntry],
      'surround>arch': [G.surroundEntry, G.archEast],
      'museum>surround': [G.museumArch, G.archEntry, G.archEast, G.surroundEntry],
      'surround>museum': [G.surroundEntry, G.archEast, G.archEntry, G.museumArch],
      'biggs>surround': [G.museumArch, G.archEntry, G.archEast, G.surroundEntry],
      'surround>biggs': [G.surroundEntry, G.archEast, G.archEntry, G.museumArch],
      'museum>entrance': [G.entWest, G.entMid, G.entCrest],
      'biggs>entrance': [G.entWest, G.entMid, G.entCrest],
      'entrance>museum': [G.entCrest, G.entMid, G.entWest],
      'entrance>biggs': [G.entCrest, G.entMid, G.entWest],
      'entrance>surround': [G.entCrest, G.entEast, G.pillarDown, G.surroundSouth],
      'surround>entrance': [G.surroundSouth, G.pillarDown, G.entEast, G.entCrest, G.entMid],
      'entrance>arch': [G.entCrest, G.entMid, G.entWest, G.museumArch, G.archEntry],
      'arch>entrance': [G.archEntry, G.museumArch, G.entWest, G.entMid, G.entCrest],
      'museum>tunnel': [G.entWest, G.entMid, G.tunnelSouth],
      'biggs>tunnel': [G.entWest, G.entMid, G.tunnelSouth],
      'tunnel>museum': [G.tunnelSouth, G.entMid, G.entWest],
      'tunnel>biggs': [G.tunnelSouth, G.entMid, G.entWest],
      'surround>tunnel': [G.surroundSouth, G.tunnelEast],
      'tunnel>surround': [G.tunnelEast, G.surroundSouth],
      'entrance>tunnel': [G.entMid, G.tunnelSouth],
      'tunnel>entrance': [G.tunnelSouth, G.entMid],
      'arch>tunnel': [G.archEntry, G.museumArch, G.entWest, G.entMid, G.tunnelSouth],
      'tunnel>arch': [G.tunnelSouth, G.entMid, G.entWest, G.museumArch, G.archEntry],
      // Pillar wall tank: in and out through the entrance pillar
      'pillar>surround': [G.pillarEntry, G.pillarDown, G.surroundSouth],
      'surround>pillar': [G.surroundSouth, G.pillarDown, G.pillarEntry],
      'pillar>entrance': [G.pillarEntry, G.pillarDown, G.entEast, G.entCrest],
      'entrance>pillar': [G.entCrest, G.entEast, G.pillarDown, G.pillarEntry],
      'pillar>museum': [G.pillarEntry, G.pillarDown, G.entEast, G.entCrest, G.entMid, G.entWest],
      'museum>pillar': [G.entWest, G.entMid, G.entCrest, G.entEast, G.pillarDown, G.pillarEntry],
      'pillar>biggs': [G.pillarEntry, G.pillarDown, G.entEast, G.entCrest, G.entMid, G.entWest],
      'biggs>pillar': [G.entWest, G.entMid, G.entCrest, G.entEast, G.pillarDown, G.pillarEntry],
      'pillar>arch': [G.pillarEntry, G.pillarDown, G.entEast, G.entCrest, G.entMid, G.entWest, G.museumArch, G.archEntry],
      'arch>pillar': [G.archEntry, G.museumArch, G.entWest, G.entMid, G.entCrest, G.entEast, G.pillarDown, G.pillarEntry],
    };
    return [...(path[`${a}>${b}`] ?? []).map((pt) => pt.clone()), to.clone()];
  };
  // Fish crossing the museum doorway arch travel over it, following
  // the curved underside — never through Biggs's dry passage below
  const route = (from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[] => {
    const pts = routeBase(from, to);
    const out: THREE.Vector3[] = [];
    let prev = from;
    pts.forEach((pt) => {
      const crosses =
        prev.x > DOORWAY_ARCH.x0 - 0.05 && pt.x > DOORWAY_ARCH.x0 - 0.05 &&
        ((prev.z < DOORWAY_ARCH.z1 && pt.z > DOORWAY_ARCH.z0) || (prev.z > DOORWAY_ARCH.z0 && pt.z < DOORWAY_ARCH.z1)) &&
        Math.min(prev.y, pt.y) < DOORWAY_ARCH.topY - 0.1;
      if (crosses) {
        const dir = pt.z >= prev.z ? 1 : -1;
        [3.45, 3.72, 4.05, 4.38, 4.65]
          .filter((z) => (dir > 0 ? z > prev.z && z < pt.z : z < prev.z && z > pt.z))
          .sort((a, b) => (dir > 0 ? a - b : b - a))
          .forEach((z) => out.push(new THREE.Vector3(0.89, doorwayUnderY(z) + 0.22, z)));
      }
      out.push(pt);
      prev = pt;
    });
    return out;
  };
  /** A spot inside the arch, up near the roof exit end */
  const archWaypoint = () => {
    const z = STAIR_ARCH.z0 + 0.25 + rand() * (STAIR_ARCH.z1 - STAIR_ARCH.z0 - 0.5);
    return new THREE.Vector3(-0.1 + (rand() - 0.5) * 0.3, archBottomY(z) + 0.3 + rand() * 0.2, z);
  };
  /** A spot over the arched stairway entrance, above Biggs walking in */
  const entranceWaypoint = () => {
    const x = -0.25 + rand() * 1.05;
    return new THREE.Vector3(x, entranceUnderY(x) + 0.12 + rand() * 0.18, 2.9 + (rand() - 0.5) * 0.08);
  };
  /** A spot in the arch tank tunnel canopy, over Biggs on the climb */
  const tunnelWaypoint = () => {
    const z = ARCH_TUNNEL.z0 + 0.2 + rand() * (ARCH_TUNNEL.z1 - ARCH_TUNNEL.z0 - 0.45);
    const x = 0.1 + (rand() - 0.5) * 0.36;
    return new THREE.Vector3(x, tunnelUnderY(x, z) + 0.15 + rand() * 0.09, z);
  };
  /** A spot in the pillar wall tank expanding south from the pillar */
  const pillarWaypoint = () => {
    const roll = rand();
    if (roll < 0.45) return new THREE.Vector3(0.89 + (rand() - 0.5) * 0.14, 4.0 + rand() * 1.9, 3.12 + rand() * 0.32); // north leg
    if (roll < 0.8) { // over the museum doorway arch
      const z = DOORWAY_ARCH.z0 + 0.18 + rand() * (DOORWAY_ARCH.z1 - DOORWAY_ARCH.z0 - 0.36);
      return new THREE.Vector3(0.89 + (rand() - 0.5) * 0.14, doorwayUnderY(z) + 0.16 + rand() * 0.14, z);
    }
    return new THREE.Vector3(0.89 + (rand() - 0.5) * 0.14, 4.0 + rand() * 1.9, 4.66 + rand() * 0.16); // south leg
  };
  /** A spot in the east surround beside the flight, framing Biggs on the steps */
  const surroundWaypoint = () => {
    const z = STAIR_SURROUND.z0 + 0.25 + rand() * (STAIR_SURROUND.z1 - STAIR_SURROUND.z0 - 0.5);
    return new THREE.Vector3(0.89 + (rand() - 0.5) * 0.14, surroundBottomY(z) + 0.35 + rand() * 1.35, z); // up into the arch crest
  };

  const fishMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, emissive: 0x1d3a52, emissiveIntensity: 1.05 });
  const geos = speciesGeo();
  const plan: { species: Species; museum: number; biggs: number; speed: number }[] = [
    { species: 'tiger', museum: 4, biggs: 2, speed: 0.3 },
    { species: 'lion', museum: 2, biggs: 2, speed: 0.16 },
    { species: 'puffer', museum: 2, biggs: 2, speed: 0.18 },
    { species: 'stingray', museum: 2, biggs: 1, speed: 0.2 },
    { species: 'oscar', museum: 3, biggs: 2, speed: 0.22 },
    { species: 'clown', museum: 8, biggs: 6, speed: 0.26 },
  ];
  const fish: Fish[] = [];
  plan.forEach(({ species, museum: inMuseum, biggs: inBiggs, speed }) => {
    const mesh = new THREE.InstancedMesh(geos[species], fishMat, inMuseum + inBiggs);
    mesh.name = `Biggs fish: ${SPECIES_LABEL[species]} (one big tank)`;
    // One sphere over the whole connected tank (big tank + arch tunnel +
    // pillar): off-screen fish cost nothing, on-screen they all draw.
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.12, 6.1, 1.2), 4.4);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    museum.add(mesh);
    for (let i = 0; i < inMuseum + inBiggs; i++) {
      const home = i < inMuseum ? MUSEUM_TANK : BIGGS_TANK;
      fish.push({
        species,
        mesh,
        index: i,
        pos: waypoint(home),
        vel: new THREE.Vector3(0, 0, i % 2 ? 0.1 : -0.1),
        queue: [],
        phase: rand() * Math.PI * 2,
        size: 1.02 + rand() * 0.3,
        speed: speed * (0.85 + rand() * 0.4),
        puff: 0,
      });
    }
  });

  // Food flakes: players tap either half, food drops in that half and
  // the fish swim to it across the one open tank
  const flakeMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.024, 0.007, 0.02),
    new THREE.MeshBasicMaterial({ color: 0xffa83a }),
    FLAKES
  );
  flakeMesh.name = 'fish food, dropped when players feed either half of the tank';
  flakeMesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.12, 6.1, 1.2), 4.4);
  flakeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  museum.add(flakeMesh);
  const flakes = Array.from({ length: FLAKES }, () => ({ pos: new THREE.Vector3(), live: false, floor: MUSEUM_TANK.y0 + 0.2 }));
  let fed = -Infinity;
  const feed = (v: TankBounds, centreZ?: number) => () => {
    fed = performance.now() / 1000;
    flakes.forEach((f) => {
      f.live = true;
      f.floor = v.y0 + 0.2;
      f.pos.set(
        v.x0 + 0.08 + rand() * (v.x1 - v.x0 - 0.16),
        v.y1 - 0.16 - rand() * 0.12,
        (centreZ ?? (v.z0 + v.z1) / 2) + (rand() - 0.5) * Math.min(1.4, v.z1 - v.z0 - 0.5)
      );
    });
    fish.forEach((f) => {
      f.flake = undefined;
      f.queue = [];
    });
  };
  museum.userData.feed = feed(MUSEUM_TANK);
  biggs.userData.feed = feed(BIGGS_TANK);
  pillar.userData.feed = feed(PILLAR_TANK, 3.22); // flakes drop in the north leg, clear of the doorway arch passage
  museum.userData.species = Object.values(SPECIES_LABEL);
  biggs.userData.species = Object.values(SPECIES_LABEL);
  pillar.userData.species = Object.values(SPECIES_LABEL);

  // Bubbles rising through the whole big tank
  const bubbleMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.011, 7, 6),
    new THREE.MeshBasicMaterial({ color: 0xd8f4ff, transparent: true, opacity: 0.55, depthWrite: false }),
    BUBBLES
  );
  bubbleMesh.name = 'bubbles in the one big tank';
  bubbleMesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.12, 6.1, 1.2), 4.4);
  bubbleMesh.renderOrder = 5;
  bubbleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  museum.add(bubbleMesh);
  const bubbleHome = (v: TankBounds) => ({
    v,
    x: v.x0 + 0.07 + rand() * (v.x1 - v.x0 - 0.14),
    y: v.y0 + 0.14 + rand() * 0.4,
    // Pillar bubbles rise in the north leg, never in the doorway passage
    z: v === PILLAR_TANK ? 3.02 + rand() * 0.42 : v.z0 + 0.16 + rand() * (v.z1 - v.z0 - 0.32),
  });
  const bubbles = Array.from({ length: BUBBLES }, (_, i) => {
    const home = bubbleHome(i % 7 < 3 ? MUSEUM_TANK : i % 7 < 5 ? BIGGS_TANK : PILLAR_TANK);
    return { ...home, y: home.v.y0 + 0.14 + rand() * (home.v.y1 - home.v.y0 - 0.3), speed: 0.22 + rand() * 0.3, wobble: rand() * Math.PI * 2 };
  });

  // Swim only while drawn and near: throttled to ~30fps, frozen when the
  // camera is out in Nashville.
  const dummy = new THREE.Object3D();
  const steer = new THREE.Vector3();
  const nextScratch = new THREE.Vector3();
  const lookScratch = new THREE.Vector3();
  const speciesMeshes = [...new Set(fish.map((f) => f.mesh))];
  const centre = new THREE.Vector3(CX, 5.2, 0.4);
  const swimIntervalMs = typeof window !== 'undefined' && (window.innerWidth <= 900 || (navigator.maxTouchPoints ?? 0) > 1) ? 50 : 33;
  let last = 0;
  let lastT = performance.now() / 1000;
  let flakesDirty = true;
  const swim = (camera: THREE.PerspectiveCamera) => {
    const now = performance.now();
    if (now - last < swimIntervalMs) return;
    const t = now / 1000;
    const dt = Math.min(0.1, t - lastT);
    last = now;
    lastT = t;
    if (camera.position.distanceTo(centre) > 22) return;
    const eating = t - fed < MEAL;
    if (eating || flakesDirty) {
      flakes.forEach((f, i) => {
        if (!eating) f.live = false;
        if (f.live) f.pos.y = Math.max(f.floor, f.pos.y - 0.045 * dt);
        dummy.position.copy(f.pos);
        dummy.rotation.set(0, i + t, 0);
        dummy.scale.setScalar(f.live ? 1 : 0);
        dummy.updateMatrix();
        flakeMesh.setMatrixAt(i, dummy.matrix);
      });
      flakeMesh.instanceMatrix.needsUpdate = true;
      flakesDirty = eating;
    }

    fish.forEach((f) => {
      // Pick a goal: nearest live flake while feeding, else wander —
      // often to the other tank, so they travel through the channel
      if (eating && (!f.flake?.live)) {
        let best: (typeof flakes)[number] | undefined;
        let bestDist = Infinity;
        flakes.forEach((flake) => {
          if (!flake.live) return;
          const dist = Math.abs(flake.pos.z - f.pos.z) + Math.abs(flake.pos.y - f.pos.y);
          if (dist < bestDist) {
            bestDist = dist;
            best = flake;
          }
        });
        f.flake = best;
        f.queue = best ? route(f.pos, best.pos) : [];
      }
      if (!eating && f.flake) {
        f.flake = undefined;
        f.queue = [];
      }
      if (f.queue.length === 0) {
        // Wander: through the arch under the stairs, across the big
        // tank to the other half, or stay in this half
        const here = zoneOf(f.pos);
        const roll = rand();
        const target =
          roll < 0.2
            ? tunnelWaypoint()
            : roll < 0.4
              ? surroundWaypoint()
              : roll < 0.5
                ? archWaypoint()
                : roll < 0.58
                  ? entranceWaypoint()
                  : roll < 0.7
                    ? pillarWaypoint()
            : roll < 0.85
              ? waypoint(here === 'biggs' ? MUSEUM_TANK : here === 'museum' || here === 'arch' ? BIGGS_TANK : rand() < 0.5 ? MUSEUM_TANK : BIGGS_TANK)
              : waypoint(here === 'biggs' ? BIGGS_TANK : MUSEUM_TANK);
        f.queue = route(f.pos, target);
      }
      const isFinal = f.queue.length === 1;
      const goal = isFinal && f.flake?.live ? f.flake.pos : f.queue[0];
      steer.copy(goal).sub(f.pos);
      const dist = steer.length();
      // Tight intermediate reach so momentum can't overshoot the arch /
      // cross-channel join into the pocket above the arch glass
      const reach = isFinal ? (f.species === 'stingray' || f.species === 'puffer' ? 0.15 : 0.09) : 0.12;
      if (dist < reach) {
        if (isFinal && f.flake?.live) f.flake.live = false;
        f.queue.shift();
      } else {
        steer.normalize().multiplyScalar(f.speed * (eating ? 1.8 : 1));
        f.vel.lerp(steer, Math.min(1, dt * 1.7));
        const next = nextScratch.copy(f.pos).addScaledVector(f.vel, dt);
        if (insideTank(next.x, next.y, next.z, 0.04)) {
          f.pos.copy(next);
        } else {
          let slid = false;
          if (insideTank(next.x, f.pos.y, f.pos.z, 0.04)) { f.pos.x = next.x; slid = true; }
          if (insideTank(f.pos.x, next.y, f.pos.z, 0.04)) { f.pos.y = next.y; slid = true; }
          if (insideTank(f.pos.x, f.pos.y, next.z, 0.04)) { f.pos.z = next.z; slid = true; }
          if (!slid) f.vel.multiplyScalar(-0.35);
        }
      }
      // Puffer puffs up while the food is out; stingray flaps as it glides
      f.puff += ((eating && f.species === 'puffer' ? 1 : 0) - f.puff) * Math.min(1, dt * 2.2);
      dummy.position.copy(f.pos);
      dummy.position.y += Math.sin(t * (f.species === 'stingray' ? 1.1 : 1.6) + f.phase) * (f.species === 'stingray' ? 0.035 : 0.018);
      dummy.lookAt(lookScratch.copy(f.pos).add(f.vel));
      dummy.rotateZ(
        f.species === 'stingray'
          ? Math.sin(t * 2.3 + f.phase) * 0.38
          : Math.sin(t * 7 + f.phase) * 0.13
      );
      const puffScale = 1 + f.puff * 0.55;
      dummy.scale.setScalar(f.size * puffScale);
      dummy.updateMatrix();
      f.mesh.setMatrixAt(f.index, dummy.matrix);
    });
    for (const mesh of speciesMeshes) mesh.instanceMatrix.needsUpdate = true;
    bubbles.forEach((b, i) => {
      b.y += b.speed * dt;
      if (!insideTank(b.x, b.y, b.z, 0.06)) Object.assign(b, bubbleHome(b.v));
      dummy.position.set(b.x + Math.sin(t * 3 + b.wobble) * 0.012, b.y, b.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(0.7 + ((i * 37) % 10) / 14);
      dummy.updateMatrix();
      bubbleMesh.setMatrixAt(i, dummy.matrix);
    });
    bubbleMesh.instanceMatrix.needsUpdate = true;
  };
  const driver = fish[0].mesh;
  driver.onBeforeRender = (_renderer: THREE.WebGLRenderer, _scene: THREE.Scene, camera: THREE.PerspectiveCamera) => swim(camera);
  swim(new THREE.PerspectiveCamera());

  // Join the hundreds of tiny glow-edge / polished-edge boxes into one
  // mesh per material per tank group. Same geometry, same materials,
  // same look — the phone just stops paying ~500 transparent draw
  // calls (and the per-frame scene-graph walk over them) for trim.
  // Originals stay tap-only so tap-to-feed raycasts are unchanged.
  const joinTrim = (group: THREE.Group) => {
    group.updateWorldMatrix(true, true);
    const toGroup = new THREE.Matrix4().copy(group.matrixWorld).invert();
    // Every static transparent panel (glass, water, arch glass, glow and
    // polished trim), grouped by material + render order: 51 transparent
    // draws become a handful, same geometry/shading/layering on screen.
    const byMat = new Map<string, { mat: THREE.Material; pieces: THREE.Mesh[] }>();
    group.traverse((obj: any) => {
      if (!obj.isMesh || obj.isInstancedMesh || obj.layers.mask !== 1) return;
      const mat = obj.material as THREE.Material;
      if (!mat?.transparent || !obj.geometry?.getAttribute('position') || !obj.geometry?.getAttribute('normal')) return;
      const key = `${mat.uuid}|${obj.renderOrder}`;
      const entry = byMat.get(key);
      if (entry) entry.pieces.push(obj);
      else byMat.set(key, { mat, pieces: [obj] });
    });
    for (const { mat, pieces } of byMat.values()) {
      if (pieces.length < 2) continue;
      let vertices = 0;
      let corners = 0;
      pieces.forEach((mesh: any) => {
        vertices += mesh.geometry.getAttribute('position').count;
        corners += mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.getAttribute('position').count;
      });
      const position = new Float32Array(vertices * 3);
      const normal = new Float32Array(vertices * 3);
      const uv = new Float32Array(vertices * 2);
      const index = vertices > 65535 ? new Uint32Array(corners) : new Uint16Array(corners);
      const m = new THREE.Matrix4();
      const normalMatrix = new THREE.Matrix3();
      const v = new THREE.Vector3();
      let vAt = 0;
      let iAt = 0;
      pieces.forEach((mesh: any) => {
        const g = mesh.geometry;
        const pos = g.getAttribute('position');
        const nor = g.getAttribute('normal');
        const tex = g.getAttribute('uv');
        m.multiplyMatrices(toGroup, mesh.matrixWorld);
        normalMatrix.getNormalMatrix(m);
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(m).toArray(position, (vAt + i) * 3);
          v.fromBufferAttribute(nor, i).applyMatrix3(normalMatrix).normalize().toArray(normal, (vAt + i) * 3);
          uv[(vAt + i) * 2] = tex ? tex.getX(i) : 0;
          uv[(vAt + i) * 2 + 1] = tex ? tex.getY(i) : 0;
        }
        const count = g.index ? g.index.count : pos.count;
        for (let i = 0; i < count; i++) index[iAt + i] = vAt + (g.index ? g.index.getX(i) : i);
        vAt += pos.count;
        iAt += count;
        mesh.layers.set(TAP_ONLY_LAYER);
        mesh.matrixAutoUpdate = false;
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.setIndex(new THREE.BufferAttribute(index, 1));
      const joined = new THREE.Mesh(geo, mat);
      joined.name = mat === glowMat ? 'tank soft blue glow edges, joined frameless trim' : 'tank glass/water panels, joined frameless';
      joined.renderOrder = pieces[0].renderOrder;
      joined.matrixAutoUpdate = false;
      joined.raycast = () => {};
      group.add(joined);
    }
  };
  joinTrim(museum);
  joinTrim(biggs);
  joinTrim(pillar);
  return { museum, biggs, pillar };
}
