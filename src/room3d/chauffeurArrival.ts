/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Chauffeur arrival planning (Mike 2027-01-01): choosing a destination no
 * longer means watching the chauffeur drive point A to point B. The ride
 * skips to the arrival — the car is placed a short roll back from the
 * destination, facing the way the GPS route would have approached it, and
 * rolls in to a stop so Biggs can step out as a passenger.
 *
 * Pure numbers in vehicle-state coordinates, no three.js, so the placement
 * for every destination can be verified headlessly. The scene owns the
 * fade, the roll-in animation and stepping out; this only decides where
 * the car appears, which way it faces and how far it rolls.
 */

import { CITY_STREET_Y, cityGroundY, isCityDrivable, toCity, toState } from './cityDrive';
import { highwayDistance, rampDistance } from './city/highwayData';
import type { NavRoute } from './cityNav';

export interface ArrivalPoint {
  x: number;
  z: number;
  /** Ground height under the car (CITY_STREET_Y on the flat) */
  y: number;
}

export interface ChauffeurArrivalPlan {
  /**
   * 'skip': fade out where the car is, appear at the start of `path`
   * already rolling. 'near': the destination is already a short roll
   * away, so no fade and no jump — roll in from where the car sits.
   */
  mode: 'skip' | 'near';
  /** State-coordinate path the car rolls along, start to destination */
  path: ArrivalPoint[];
  /** Facing at the destination, along the route's final approach */
  endYaw: number;
  /** Metres of roll-in along `path` */
  rollDistance: number;
  /** Seconds the roll-in takes (fade and stepping out are the scene's) */
  duration: number;
}

/** How far back from the destination a skipped-to arrival starts rolling */
const ROLL_IN = 18;
/** At or under this much route left, he just rolls in — no fade, no jump */
const NEAR_REMAINING = 30;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Ground height at the destination. Named places end on the street in
 * front of them; a pin dropped on the interstate ends up on the deck, so
 * a highway/ramp final leg keeps its deck height even where the deck
 * crosses a street below. A ramp label on a street-edge endpoint (the
 * ramp foot) is just the street, which the height check sorts out.
 */
function destinationY(route: NavRoute, end: { x: number; z: number }): number {
  // Named places are street-level even when their final leg inherits a
  // ramp label from the goal node (the ramp may pass over the street
  // edge in front of them); only a dropped pin can end on the deck.
  const label = route.destination.id === 'waypoint' ? route.labels?.[route.labels.length - 1] ?? null : null;
  if (label) {
    const [r, o] = toCity(end.x, end.z);
    if (label.kind === 'highway') {
      const near = highwayDistance(r, o);
      if (near.route && near.dist <= near.route.half && near.y > 1.5) return CITY_STREET_Y + near.y;
    } else {
      const near = rampDistance(r, o);
      if (near.ramp && near.dist <= near.ramp.half && near.y > 1.5) return CITY_STREET_Y + near.y;
    }
  }
  // Street level, except a destination on a ramp foot (Music City
  // Loop), where the approach surface itself sits a metre up and the
  // car/Biggs must land on it, not under it.
  return cityGroundY(end.x, end.z, 0);
}

/**
 * Plan the arrival for a chauffeur route. `remaining` is the route
 * progress metres still to drive from where the car sits now.
 */
export function planChauffeurArrival(
  route: NavRoute,
  current: { x: number; z: number; y: number; yaw: number },
  remaining: number
): ChauffeurArrivalPlan {
  const pts = route.points.map((pt) => toState(pt[0], pt[1]));
  const end = pts[pts.length - 1] ?? { x: current.x, z: current.z };
  const endY = destinationY(route, end);

  // Final approach direction: from a point a good roll back along the
  // route, so a short last leg (street-edge endpoint) still faces the
  // car the way it would have driven in, never sideways across the road.
  let back = pts[0] ?? end;
  let acc = 0;
  for (let i = pts.length - 1; i > 0; i -= 1) {
    acc += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    back = pts[i - 1];
    if (acc >= 14) break;
  }
  let dx = end.x - back.x;
  let dz = end.z - back.z;
  if (Math.hypot(dx, dz) < 0.5) {
    dx = end.x - current.x;
    dz = end.z - current.z;
  }
  if (Math.hypot(dx, dz) < 0.5) {
    dx = Math.sin(current.yaw);
    dz = Math.cos(current.yaw);
  }
  const dirLen = Math.hypot(dx, dz) || 1;
  dx /= dirLen;
  dz /= dirLen;
  const endYaw = Math.atan2(dx, dz);
  const endAbove = endY - CITY_STREET_Y;

  // Already close, on the same level, and the rest of the route runs
  // ahead of the car: roll in along it from here. No fade, and the car
  // is never jumped backwards to manufacture a longer arrival.
  const forwardDot =
    pts.length > 1
      ? (pts[1].x - current.x) * Math.sin(current.yaw) + (pts[1].z - current.z) * Math.cos(current.yaw)
      : 1;
  if (
    remaining <= NEAR_REMAINING &&
    current.y < -10 &&
    Math.abs(current.y - endY) < 3 &&
    forwardDot > -1 &&
    pts.length > 1
  ) {
    const path: ArrivalPoint[] = [{ x: current.x, z: current.z, y: current.y }];
    let travelled = 0;
    let total = 0;
    for (let i = 1; i < pts.length; i += 1) {
      total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    }
    for (let i = 1; i < pts.length; i += 1) {
      travelled += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      // Height hint eases from the car's level to the destination's, so
      // a bridge or ramp approach tracks its surface instead of the
      // street underneath it.
      const hint =
        current.y - CITY_STREET_Y + (endAbove - (current.y - CITY_STREET_Y)) * (total > 0 ? travelled / total : 1);
      path.push({ x: pts[i].x, z: pts[i].z, y: cityGroundY(pts[i].x, pts[i].z, hint) });
    }
    path[path.length - 1].y = endY;
    let rollDistance = 0;
    for (let i = 1; i < path.length; i += 1) {
      rollDistance += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
    }
    return {
      mode: 'near',
      path,
      endYaw,
      rollDistance,
      duration: clamp(0.9 + rollDistance * 0.09, 1.1, 2.8),
    };
  }

  // Skip to the arrival: start a short roll back along the final
  // approach, shortened until the whole roll stays on drivable street
  // (a destination just past a corner or bridge landing rolls in from
  // closer rather than through a building or off the deck).
  let rollDistance = 0;
  let start = { x: end.x, z: end.z };
  for (const candidate of [ROLL_IN, 14, 10, 7, 4, 0]) {
    const sx = end.x - dx * candidate;
    const sz = end.z - dz * candidate;
    const mx = end.x - dx * candidate * 0.5;
    const mz = end.z - dz * candidate * 0.5;
    if (isCityDrivable(sx, sz, 0.2) && isCityDrivable(mx, mz, 0.2)) {
      rollDistance = candidate;
      start = { x: sx, z: sz };
      break;
    }
  }
  const path: ArrivalPoint[] = [
    { x: start.x, z: start.z, y: cityGroundY(start.x, start.z, endAbove) },
    { x: end.x, z: end.z, y: endY },
  ];
  return {
    mode: 'skip',
    path,
    endYaw,
    rollDistance,
    // Already rolling when the fade lifts, easing to the stop: long
    // enough to read as arriving, short enough to never feel like the
    // drive Mike asked to remove.
    duration: clamp(1.4 + rollDistance * 0.08, 1.6, 2.9),
  };
}
