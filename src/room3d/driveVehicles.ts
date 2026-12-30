/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Arcade vehicle movement for the house grounds: a simple bicycle model with
 * two collision circles (front and rear axle) sliding along axis-aligned
 * solids. Pure numbers, no three.js, so it can be tested headlessly.
 * Forward is (sin yaw, cos yaw), matching how the cars are modelled (nose +z).
 */

export interface VehicleState {
  x: number;
  z: number;
  /** Ground height under the car: 0 at the house, -62 on Nashville streets */
  y: number;
  yaw: number;
  /** Metres per second along the nose; negative is reverse */
  speed: number;
  /** Front wheel angle in radians, positive turning right */
  steer: number;
  /** Exponentially smoothed throttle (-1..1) for progressive launch and braking */
  smoothThrottle?: number;
  /** Signed yaw angular velocity d(yaw)/dt in rad/s (negative when turning right forward) */
  yawRate?: number;
  /** Longitudinal acceleration in m/s² along the nose (positive = accelerating forward) */
  longAccel?: number;
}

export interface VehicleSpec {
  /** Distance between the axles */
  wheelbase: number;
  /** Half the body width, also the collision circle radius */
  halfWidth: number;
  maxSpeed: number;
  maxReverse: number;
  accel: number;
}

export interface DriveInput {
  /** -1 left .. 1 right */
  steer: number;
  /** -1 brake/reverse .. 1 gas */
  throttle: number;
  handbrake?: boolean;
}

export interface SolidRect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export interface DriveBoundary {
  contains(x: number, z: number): boolean;
  pushIn(x: number, z: number): { x: number; z: number } | null;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The elevator is closing, moving or opening: no getting in or out mid-shaft */
export const elevatorBusy = (phase: string): boolean => phase !== 'idle';

/** A car is only driveable from its own level, not the street/garage above or below it */
export const sameDriveLevel = (vehicleY: number, biggsY: number, lowerY: number): boolean =>
  Math.abs(vehicleY + lowerY - biggsY) <= 1.6;

// Low-speed lock: tight enough for garage manoeuvring, still inside the lateral-g envelope at speed
const LOW_SPEED_MAX_STEER_TAN = Math.tan(0.74);
const PREDICATE_SEARCH_RADII = [0.04, 0.1, 0.2, 0.35, 0.55, 0.85, 1.25, 1.8, 2.5, 3.6];
const PREDICATE_RING_SAMPLES = 24;

function applyDeadzone(v: number, dz: number): number {
  const av = Math.abs(v);
  if (av <= dz) return 0;
  return Math.sign(v) * ((av - dz) / (1 - dz));
}

function isDriveBoundary(
  area: SolidRect[] | ((x: number, z: number) => boolean) | DriveBoundary
): area is DriveBoundary {
  return typeof area === 'object' && !Array.isArray(area) && typeof area.contains === 'function' && typeof area.pushIn === 'function';
}

/** One step of driving. Mutates and returns the state. */
export function stepVehicle(state: VehicleState, spec: VehicleSpec, input: DriveInput, dt: number): VehicleState {
  if (dt <= 0) {
    state.yawRate = 0;
    state.longAccel = 0;
    return state;
  }

  const rawSteer = applyDeadzone(clamp(input.steer, -1, 1), 0.06);
  const rawThrottle = applyDeadzone(clamp(input.throttle, -1, 1), 0.04);

  // Progressive steering curve: fine lane control near center, full lock at full deflection
  const steerShaped = Math.sign(rawSteer) * (0.35 * Math.abs(rawSteer) + 0.65 * rawSteer * rawSteer);

  // Smooth speed-sensitive steering lock bounded by a sporty lateral-acceleration envelope
  const absSpeed = Math.abs(state.speed);
  const latLimit = input.handbrake ? 20 : 15;
  const latWheelbase = latLimit * Math.max(0.5, spec.wheelbase);
  const maxTan = (LOW_SPEED_MAX_STEER_TAN * latWheelbase) / Math.hypot(latWheelbase, LOW_SPEED_MAX_STEER_TAN * absSpeed * absSpeed);
  const maxSteer = Math.atan(maxTan);
  const steerTarget = steerShaped * maxSteer;

  // Frame-rate independent exponential steering damping: weighted turn-in, crisp self-centering / counter-steer
  const returningOrCounter =
    Math.abs(steerTarget) < Math.abs(state.steer) ||
    steerTarget * state.steer < 0;
  const baseSteerRate = returningOrCounter ? 10.5 : 6.5;
  const steerRate = input.handbrake ? baseSteerRate * 1.2 : baseSteerRate;
  state.steer += (steerTarget - state.steer) * (1 - Math.exp(-steerRate * dt));
  if (Math.abs(steerTarget) < 1e-4 && Math.abs(state.steer) < 1e-4) {
    state.steer = 0;
  }

  // Exponentially smoothed throttle for progressive launch and braking
  const prevSmoothThrottle = state.smoothThrottle ?? 0;
  const throttleReleasing =
    Math.abs(rawThrottle) < Math.abs(prevSmoothThrottle) ||
    rawThrottle * prevSmoothThrottle < 0;
  const throttleRate = throttleReleasing ? 10.5 : 8.5;
  let smoothThrottle = prevSmoothThrottle + (rawThrottle - prevSmoothThrottle) * (1 - Math.exp(-throttleRate * dt));
  if (rawThrottle === 0 && Math.abs(smoothThrottle) < 0.004) smoothThrottle = 0;
  state.smoothThrottle = smoothThrottle;

  const prevSpeed = state.speed;
  const speedRatio = clamp(absSpeed / Math.max(0.1, spec.maxSpeed), 0, 1);
  if (smoothThrottle > 0.004) {
    // Gas: from reverse it brakes first, then pulls away
    const power = state.speed < -0.05 ? spec.accel * 2.2 : spec.accel * (1 - 0.52 * speedRatio);
    state.speed += smoothThrottle * power * dt;
  } else if (smoothThrottle < -0.004) {
    const power = state.speed > 0.05 ? spec.accel * 2.4 : spec.accel * 0.55;
    state.speed += smoothThrottle * power * dt;
  }

  // Frame-rate independent exponential aerodynamic/engine drag plus gentle rolling friction to glide cleanly to 0
  const dragRate = input.handbrake ? 1.85 : 0.28;
  state.speed *= Math.exp(-dragRate * dt);
  if (rawThrottle === 0 || input.handbrake) {
    const rollingDecel = input.handbrake ? 4.5 : 0.65;
    const drop = rollingDecel * dt;
    if (Math.abs(state.speed) <= drop) {
      state.speed = 0;
    } else {
      state.speed -= Math.sign(state.speed) * drop;
    }
  }
  state.speed = clamp(state.speed, -spec.maxReverse, spec.maxSpeed);
  state.longAccel = (state.speed - prevSpeed) / dt;

  // Bicycle kinematics: forward is (sin yaw, cos yaw); in Three.js (+Y up), screen-right is
  // forward x up = (-cos yaw, 0, sin yaw), so turning right (steer > 0) MUST decrease yaw.
  if (Math.abs(state.speed) > 0.001) {
    const turn = (state.speed / spec.wheelbase) * Math.tan(state.steer) * (input.handbrake ? 1.25 : 1);
    const yawRate = -turn;
    const midYaw = state.yaw + yawRate * dt * 0.5;
    state.yaw += yawRate * dt;
    state.x += Math.sin(midYaw) * state.speed * dt;
    state.z += Math.cos(midYaw) * state.speed * dt;
    state.yawRate = yawRate;
  } else {
    state.yawRate = 0;
  }
  return state;
}

function circleHits(state: VehicleState, spec: VehicleSpec): { x: number; z: number }[] {
  const fx = Math.sin(state.yaw);
  const fz = Math.cos(state.yaw);
  const half = spec.wheelbase / 2;
  return [
    { x: state.x + fx * half, z: state.z + fz * half },
    { x: state.x - fx * half, z: state.z - fz * half },
  ];
}

function inAnyRect(x: number, z: number, rects: SolidRect[], shrink: number): boolean {
  return rects.some((r) => x >= r.x0 + shrink && x <= r.x1 - shrink && z >= r.z0 + shrink && z <= r.z1 - shrink);
}

/**
 * Applies a boundary push-back vector to the vehicle, killing only the normal
 * velocity component heading into the wall/curb and nudging yaw gently on shallow grazes.
 */
function applyBoundaryPush(
  state: VehicleState,
  spec: VehicleSpec,
  circle: { x: number; z: number },
  pushX: number,
  pushZ: number,
  allowYawAlign: boolean
): number {
  const pushLen = Math.hypot(pushX, pushZ);
  if (pushLen < 1e-6) return 0;

  state.x += pushX;
  state.z += pushZ;
  circle.x += pushX;
  circle.z += pushZ;

  const nx = pushX / pushLen;
  const nz = pushZ / pushLen;
  const fx = Math.sin(state.yaw);
  const fz = Math.cos(state.yaw);
  const into = fx * nx + fz * nz;

  if (state.longAccel !== undefined && state.longAccel * into < 0) {
    state.longAccel *= Math.max(0, 1 - Math.abs(into));
  }

  if (state.speed * into < 0) {
    const absInto = Math.abs(into);
    const impact = Math.abs(state.speed * into);

    // Gentle yaw-alignment nudge on shallow grazes so the car glides along curbs instead of snagging
    if (allowYawAlign && absInto > 0.01 && absInto < 0.75 && Math.abs(state.speed) > 0.3) {
      const cross = fz * nx - fx * nz;
      if (Math.abs(cross) > 0.1) {
        const dir = Math.sign(state.speed);
        const angleToWall = Math.asin(Math.min(1, absInto));
        const align = Math.min(
          angleToWall,
          0.08,
          (pushLen / Math.max(1, spec.wheelbase)) * 0.95
        );
        state.yaw += Math.sign(dir * cross) * align;
      }
    }

    // Kill the normal kinetic-energy component heading into the wall/curb while preserving tangential slide
    // Scale by penetration: a shallow graze slides, a real hit stops
    state.speed *= Math.max(0, 1 - absInto * absInto * 0.85 * Math.min(1, pushLen / 0.3));
    if (Math.abs(state.speed) < 0.12 && absInto > 0.45) {
      state.speed = 0;
    }
    return impact;
  }
  return 0;
}

/** Fallback nearest-point search for an arbitrary drivable-area predicate */
function findNearestInPredicate(
  cx: number,
  cz: number,
  contains: (x: number, z: number) => boolean
): { x: number; z: number } | null {
  for (let ri = 0; ri < PREDICATE_SEARCH_RADII.length; ri += 1) {
    const radius = PREDICATE_SEARCH_RADII[ri];
    let sumX = 0;
    let sumZ = 0;
    let count = 0;
    const hits: { dx: number; dz: number }[] = [];
    for (let k = 0; k < PREDICATE_RING_SAMPLES; k += 1) {
      const a = (k / PREDICATE_RING_SAMPLES) * Math.PI * 2;
      const dx = Math.sin(a);
      const dz = Math.cos(a);
      if (contains(cx + dx * radius, cz + dz * radius)) {
        sumX += dx;
        sumZ += dz;
        count += 1;
        hits.push({ dx, dz });
      }
    }
    if (count === 0) continue;

    // Average all valid directions on the first hit ring to approximate the true inward normal
    let dirX = hits[0].dx;
    let dirZ = hits[0].dz;
    const sumLen = Math.hypot(sumX, sumZ);
    if (sumLen > 1e-4) {
      dirX = sumX / sumLen;
      dirZ = sumZ / sumLen;
    }

    // If the averaged direction itself isn't valid (e.g. narrow notch), snap to the closest valid sample
    if (!contains(cx + dirX * radius, cz + dirZ * radius)) {
      let bestDot = -Infinity;
      for (const h of hits) {
        const d = h.dx * dirX + h.dz * dirZ;
        if (d > bestDot) {
          bestDot = d;
          dirX = h.dx;
          dirZ = h.dz;
        }
      }
    }

    // Binary search along the inward ray to place the wheel right on the curb edge
    let lo = ri > 0 ? PREDICATE_SEARCH_RADII[ri - 1] * 0.5 : 0;
    let hi = radius;
    if (lo > 0 && contains(cx + dirX * lo, cz + dirZ * lo)) {
      hi = lo;
      lo = 0;
    }
    for (let iter = 0; iter < 6; iter += 1) {
      const mid = (lo + hi) * 0.5;
      if (contains(cx + dirX * mid, cz + dirZ * mid)) {
        hi = mid;
      } else {
        lo = mid;
      }
    }
    return { x: cx + dirX * hi, z: cz + dirZ * hi };
  }
  return null;
}

/**
 * Pushes the vehicle out of solids and back inside the drivable area, sliding
 * along walls. Returns how hard it bumped (0 = nothing, roughly the speed
 * that was killed), so the caller can thud and buzz.
 */
export function resolveVehicleCollision(
  state: VehicleState,
  spec: VehicleSpec,
  solids: SolidRect[],
  area: SolidRect[] | ((x: number, z: number) => boolean) | DriveBoundary
): number {
  let bump = 0;
  const r = spec.halfWidth;
  for (let pass = 0; pass < 3; pass += 1) {
    let pushed = false;
    const allowYawAlign = pass === 0;
    for (const c of circleHits(state, spec)) {
      for (const s of solids) {
        const nearX = clamp(c.x, s.x0, s.x1);
        const nearZ = clamp(c.z, s.z0, s.z1);
        const dx = c.x - nearX;
        const dz = c.z - nearZ;
        const distSq = dx * dx + dz * dz;
        if (distSq >= r * r) continue;
        let pushX = 0;
        let pushZ = 0;
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          pushX = (dx / dist) * (r - dist);
          pushZ = (dz / dist) * (r - dist);
        } else {
          // Centre inside the solid: out through the nearest face
          const exits: [number, number, number][] = [
            [c.x - s.x0 + r, -1, 0],
            [s.x1 - c.x + r, 1, 0],
            [c.z - s.z0 + r, 0, -1],
            [s.z1 - c.z + r, 0, 1],
          ];
          exits.sort((a, b) => a[0] - b[0]);
          pushX = exits[0][1] * exits[0][0];
          pushZ = exits[0][2] * exits[0][0];
        }
        pushed = true;
        bump = Math.max(bump, applyBoundaryPush(state, spec, c, pushX, pushZ, allowYawAlign));
      }
    }

    // Drivable area: both axle circles have to stay on the grounds or street network.
    if (isDriveBoundary(area)) {
      for (const c of circleHits(state, spec)) {
        if (area.contains(c.x, c.z)) continue;
        const best = area.pushIn(c.x, c.z);
        if (!best) continue;
        const pushX = best.x - c.x;
        const pushZ = best.z - c.z;
        if (Math.hypot(pushX, pushZ) <= 1e-6) continue;
        pushed = true;
        bump = Math.max(bump, applyBoundaryPush(state, spec, c, pushX, pushZ, allowYawAlign));
      }
    } else if (typeof area === 'function') {
      for (const c of circleHits(state, spec)) {
        if (area(c.x, c.z)) continue;
        const best = findNearestInPredicate(c.x, c.z, area);
        if (!best) continue;
        const pushX = best.x - c.x;
        const pushZ = best.z - c.z;
        if (Math.hypot(pushX, pushZ) <= 1e-6) continue;
        pushed = true;
        bump = Math.max(bump, applyBoundaryPush(state, spec, c, pushX, pushZ, allowYawAlign));
      }
    } else {
      const shrink = r * 0.55;
      for (const c of circleHits(state, spec)) {
        if (inAnyRect(c.x, c.z, area, shrink)) continue;
        // Pull the whole vehicle toward the nearest allowed spot for this circle
        let best: { x: number; z: number } | null = null;
        let bestDist = Infinity;
        for (const rect of area) {
          const px = clamp(c.x, rect.x0 + shrink, rect.x1 - shrink);
          const pz = clamp(c.z, rect.z0 + shrink, rect.z1 - shrink);
          const d = Math.hypot(px - c.x, pz - c.z);
          if (d < bestDist) {
            bestDist = d;
            best = { x: px, z: pz };
          }
        }
        if (best && bestDist > 1e-5) {
          pushed = true;
          bump = Math.max(bump, applyBoundaryPush(state, spec, c, best.x - c.x, best.z - c.z, allowYawAlign));
        }
      }
    }
    if (!pushed) break;
  }
  return bump;
}

/** A parking bay a car calls home, in vehicle state coordinates */
export interface CarBay {
  x: number;
  z: number;
  yaw: number;
  /** Which reserved spot this is: 'bay:<car>', 'platform', 'spare', 'cityBay', 'cityExit' */
  id?: string;
}

/**
 * Each car's own bay: a nose-east row, driver doors to the lane along the hedge, clear of the
 * platform lane and each other by full footprint (not centre
 * distance — centre checks are how the truck and a car ended up stacked).
 * The lane along the house front (z 8.3) clears every bay, so a car
 * rolling from its bay to the platform never has to move another car first.
 */
export const CAR_BAYS: Record<string, CarBay> = {
  'Maybach Two-Tone': { x: -5.9, z: 10.82, yaw: 1.5, id: 'bay:Maybach Two-Tone' },
  'Turquoise Supercar': { x: -2.2, z: 10.82, yaw: 1.5, id: 'bay:Turquoise Supercar' },
  'Lifted Dually': { x: 1.6, z: 10.82, yaw: 1.5, id: 'bay:Lifted Dually' },
};

/** Spare spots, only used when a car's own bay is taken; verified clear before use */
export const SPARE_BAYS: CarBay[] = [
  { x: 5.3, z: 10.82, yaw: 1.5, id: 'spare' },
  { x: -4.2, z: 8.6, yaw: -Math.PI / 2, id: 'spare' },
];

/** Default riverfront spot in Nashville */
export const CITY_BAY: CarBay = { x: 24, z: 30, yaw: Math.PI / 2, id: 'cityBay' };

/** Additional riverfront spots so parked cars never overlap */
export const CITY_SPARE_BAYS: CarBay[] = [
  { x: 36, z: 30, yaw: Math.PI / 2, id: 'cityBay' },
  { x: 12, z: 30, yaw: Math.PI / 2, id: 'cityBay' },
];

/** On the elevator platform, nose to the house; the platform turntables it round on the ride */
export const PLATFORM_SPOT: CarBay = { x: -9.28, z: 3.35, yaw: Math.PI, id: 'platform' };

export const CITY_EXIT_SPOT: CarBay = { x: -9.28, z: 30, yaw: -Math.PI / 2, id: 'cityExit' };

/** Full body footprint per car (detailed bodies where they exist), for anti-stack checks */
export const CAR_FOOTPRINTS: Record<string, { halfLength: number; halfWidth: number }> = {
  'Lifted Dually': { halfLength: 1.78, halfWidth: 0.87 },
  'Maybach Two-Tone': { halfLength: 1.74, halfWidth: 0.78 },
  'Turquoise Supercar': { halfLength: 1.72, halfWidth: 0.8 },
};

export interface Footprint {
  x: number;
  z: number;
  yaw: number;
  halfLength: number;
  halfWidth: number;
}

export const footprintOf = (name: string, at: { x: number; z: number; yaw: number }): Footprint => ({
  x: at.x,
  z: at.z,
  yaw: at.yaw,
  ...(CAR_FOOTPRINTS[name] ?? { halfLength: 1.7, halfWidth: 0.8 }),
});

function footprintCorners(f: Footprint): { x: number; z: number }[] {
  const fx = Math.sin(f.yaw);
  const fz = Math.cos(f.yaw);
  const rx = Math.cos(f.yaw);
  const rz = -Math.sin(f.yaw);
  const out: { x: number; z: number }[] = [];
  for (const a of [f.halfLength, -f.halfLength]) {
    for (const b of [f.halfWidth, -f.halfWidth]) {
      out.push({ x: f.x + fx * a + rx * b, z: f.z + fz * a + rz * b });
    }
  }
  return out;
}

/**
 * Do two car footprints overlap (SAT on both cars' axes)? `margin` grows
 * both footprints, so margin 0.15 means "closer than 30cm counts".
 * Returns the separation: negative when overlapping (how deep), positive
 * gap when clear.
 */
export function footprintSeparation(a: Footprint, b: Footprint, margin = 0): number {
  const grow = (f: Footprint): Footprint => ({
    ...f,
    halfLength: f.halfLength + margin,
    halfWidth: f.halfWidth + margin,
  });
  const ca = footprintCorners(grow(a));
  const cb = footprintCorners(grow(b));
  let worst = -Infinity;
  for (const f of [a, b]) {
    const axes: [number, number][] = [
      [Math.sin(f.yaw), Math.cos(f.yaw)],
      [Math.cos(f.yaw), -Math.sin(f.yaw)],
    ];
    for (const [ax, az] of axes) {
      const pa = ca.map((c) => c.x * ax + c.z * az);
      const pb = cb.map((c) => c.x * ax + c.z * az);
      const sep = Math.max(Math.min(...pa) - Math.max(...pb), Math.min(...pb) - Math.max(...pa));
      if (sep > worst) worst = sep;
    }
  }
  return worst;
}

export const footprintsOverlap = (a: Footprint, b: Footprint, margin = 0): boolean =>
  footprintSeparation(a, b, margin) < 0;

/**
 * The riverfront/tunnel corridor Biggs can walk in a straight line after
 * riding down on foot. A chosen car outside it (a far-city car, >80m from
 * the tunnel included) is staged at a verified-clear riverfront spot
 * instead of sending him walking through blocks or across the river.
 */
export const inCityWalkCorridor = (state: { x: number; z: number }): boolean =>
  state.z >= -2 && state.z <= 38 && state.x >= -30 && state.x <= 45;

export interface StagingOccupant {
  name: string;
  x: number;
  z: number;
  y: number;
  yaw: number;
}

/**
 * Stage a far-city car at the first footprint-clear spot, at street level.
 * The level is normalised BEFORE the clear check: a car left up on an
 * interstate deck is ~9m above the street cars, so checking clearance at
 * its old height skipped every street car and the staged car landed
 * floating over (stacked on) one of them, still at deck height. Motion is
 * fully zeroed so it cannot roll off the spot. Returns the spot, or null
 * (state untouched) when every spot is taken.
 */
export function stageCityCar(
  state: VehicleState,
  name: string,
  spots: CarBay[],
  occupants: StagingOccupant[],
  streetY: number
): CarBay | null {
  const wasY = state.y;
  state.y = streetY;
  const bay = spots.find((spot) =>
    occupants.every(
      (o) =>
        Math.abs(o.y - streetY) > 4 ||
        footprintSeparation(footprintOf(name, spot), footprintOf(o.name, o)) > 0.02
    )
  );
  if (!bay) {
    state.y = wasY;
    return null;
  }
  state.x = bay.x;
  state.z = bay.z;
  state.yaw = bay.yaw;
  state.speed = 0;
  state.steer = 0;
  state.smoothThrottle = 0;
  state.yawRate = 0;
  state.longAccel = 0;
  return bay;
}

export interface AutoMoveRun {
  /** Waypoints still to drive through, last one is the bay */
  path: { x: number; z: number }[];
  bay: CarBay;
  /** Seconds spent waiting for the player to get out of the way */
  waiting: number;
  /** Seconds this run has been going, for the never-stuck watchdog */
  age: number;
  /** The destination turned out occupied: stopped short instead of settling onto another car */
  blocked?: boolean;
  /** Smoothed route the car follows, built on first step */
  curve?: { x: number; z: number }[];
  /** Metres travelled along the curve */
  travelled?: number;
  /** Total curve length */
  total?: number;
}

const GARAGE_DOOR_POINT = { x: -9.3, z: 8.7 };
/** The clear lane along the house front, north of the bay row */
const LANE_Z = 8.7;
/** West swing point: loop round here to nose onto the platform heading north */
const LOOP_POINT = { x: -10.55, z: 10.4 };

/**
 * An auto-move route, one car at a time, brisk and readable. Biggs is in
 * the car for the platform/bay rolls; the only driverless moves are
 * elevator sole-occupancy blockers on the level he can't reach.
 * - to the platform (nose north): along the lane, swing west, nose in;
 * - to a bay (nose east): along the lane, turn in behind the bay row;
 * - in Nashville: out of the tunnel to the exit/bay, or back in to the platform.
 * No teleporting, no snap-turns at the end.
 */
export function planAutoMove(state: VehicleState, bay: CarBay): AutoMoveRun {
  const path: { x: number; z: number }[] = [];
  const fx = Math.sin(bay.yaw);
  const fz = Math.cos(bay.yaw);
  const pre = { x: bay.x - fx * 3.1, z: bay.z - fz * 3.1 };
  if (state.y < -10) {
    if (bay.id === 'platform') {
      // Back into the tunnel, nose north onto the platform
      if (state.z > 20 || Math.abs(state.x + 9.28) > 2.5) path.push({ x: -9.28, z: 22 });
      path.push({ x: -9.28, z: 12 });
    } else if (bay.id === 'cityExit') {
      // Straight out of the tunnel; hand over driving as soon as he's clear
    } else {
      if (state.z < 20 && Math.abs(state.x + 9.28) < 3) path.push({ x: -9.28, z: 24 });
      path.push(pre);
    }
  } else if (bay.id === 'platform') {
    const inGarage = state.z < 8.6 && state.x < -6.4;
    if (inGarage) {
      // Already in the garage: centre up and roll on
      if (Math.abs(state.x - GARAGE_DOOR_POINT.x) > 0.5) path.push({ x: GARAGE_DOOR_POINT.x, z: Math.max(state.z, 6.4) });
    } else if (Math.abs(state.x - GARAGE_DOOR_POINT.x) < 1.2 && state.z > 7.4 && state.z < 9.6 && Math.abs(Math.abs(state.yaw) - Math.PI) < 0.5) {
      // Already nose-in at the garage door: straight north onto the platform
    } else {
      if (state.z > LANE_Z + 0.4) path.push({ x: state.x - 0.6, z: LANE_Z });
      path.push({ x: LOOP_POINT.x, z: LANE_Z }, { ...LOOP_POINT });
    }
  } else {
    // To a bay or spare on the grounds: along the lane, then drop in
    // from the north so the approach never crosses a neighbouring bay
    const inGarage = state.z < 8.6 && state.x < -6.4;
    if (inGarage) path.push({ ...GARAGE_DOOR_POINT });
    path.push({ x: bay.x + 0.35, z: LANE_Z }, { x: bay.x + 0.15, z: bay.z - 1.6 });
  }
  path.push({ x: bay.x, z: bay.z });
  // Facing away from the route: roll forward first and loop round, so the
  // tail never swings through a neighbouring car while turning on the spot
  const first = path[0];
  if (first) {
    const dx = first.x - state.x;
    const dz = first.z - state.z;
    const gap = Math.hypot(dx, dz);
    const dot = gap > 0.01 ? (dx * Math.sin(state.yaw) + dz * Math.cos(state.yaw)) / gap : 1;
    if (dot < -0.25 && state.y > -10 && state.z < 9.9) {
      path.unshift({
        x: state.x + Math.sin(state.yaw) * 2.4,
        z: Math.min(9.0, state.z + Math.cos(state.yaw) * 2.4),
      });
    }
  }
  return {
    path: path.filter(
      (p, i) =>
        Math.hypot(p.x - state.x, p.z - state.z) > 0.35 &&
        (i === 0 || Math.hypot(p.x - path[i - 1].x, p.z - path[i - 1].z) > 0.4)
    ),
    bay,
    waiting: 0,
    age: 0,
  };
}

/**
 * One step of auto-move driving. The car follows its route as a smoothed
 * curve (corner-cut polyline through the waypoints), easing out and in,
 * heading along the tangent and blending onto the bay's heading at the
 * end. Deterministic: no orbiting a waypoint, no overshoot into the
 * next bay, timing is just route length over pace.
 *
 * Anti-stack: `destClear` is asked before the settle. If the reserved
 * spot is occupied, the car stops short and flags run.blocked for the
 * caller to replan — it never settles/snaps onto another car.
 */
export function stepAutoMove(
  state: VehicleState,
  run: AutoMoveRun,
  dt: number,
  playerAt: { x: number; z: number } | null,
  destClear: () => boolean = () => true
): boolean {
  const park = (): boolean => {
    if (!destClear()) {
      run.blocked = true;
      state.speed = 0;
      state.yawRate = 0;
      return false;
    }
    state.x = run.bay.x;
    state.z = run.bay.z;
    state.yaw = run.bay.yaw;
    state.speed = 0;
    state.steer = 0;
    state.smoothThrottle = 0;
    state.yawRate = 0;
    run.path.length = 0;
    return true;
  };
  run.age += dt;
  if (!run.curve) {
    // Corner-cut the waypoint polyline twice for a smooth driving line,
    // keeping the start and the bay exactly where they are
    let pts = [{ x: state.x, z: state.z }, ...run.path];
    for (let pass = 0; pass < 2; pass += 1) {
      const next: { x: number; z: number }[] = [pts[0]];
      for (let i = 0; i < pts.length - 1; i += 1) {
        const a = pts[i];
        const b = pts[i + 1];
        next.push({ x: a.x * 0.72 + b.x * 0.28, z: a.z * 0.72 + b.z * 0.28 });
        next.push({ x: a.x * 0.28 + b.x * 0.72, z: a.z * 0.28 + b.z * 0.72 });
      }
      next.push(pts[pts.length - 1]);
      pts = next.filter((pt, i) => i === 0 || Math.hypot(pt.x - next[i - 1].x, pt.z - next[i - 1].z) > 0.02);
    }
    run.curve = pts;
    run.travelled = 0;
    run.total = 0;
    for (let i = 1; i < pts.length; i += 1) {
      run.total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    }
    if (run.total < 0.25) return park();
  }
  const curve = run.curve;
  const total = run.total ?? 0;
  const remaining = total - (run.travelled ?? 0);
  if (remaining <= 0.03) return park();
  if (run.age > 30) {
    run.blocked = true;
    state.speed = 0;
    state.yawRate = 0;
    return false;
  }
  // Don't run the player over: pause, then creep past after a moment
  let creep = false;
  if (playerAt) {
    const fx = Math.sin(state.yaw);
    const fz = Math.cos(state.yaw);
    const px = playerAt.x - state.x;
    const pz = playerAt.z - state.z;
    const ahead = px * fx + pz * fz;
    const side = px * fz - pz * fx;
    if (ahead > -0.5 && ahead < 3.0 && Math.abs(side) < 1.6) {
      run.waiting += dt;
      if (run.waiting < 1.5) {
        state.speed = Math.max(0, state.speed - dt * 9);
        state.yawRate = 0;
        return false;
      }
      creep = true;
    }
  }
  if (!creep) run.waiting = 0;
  const inCity = state.y < -10;
  const paceCap = inCity ? 15 : 6.6;
  let pace = Math.min(paceCap, 1.55 + remaining * (inCity ? 1.5 : 1.45));
  if (creep) pace = Math.min(pace, 0.8);
  const accel = pace < state.speed ? 9 : inCity ? 8.5 : 7;
  state.speed += Math.max(-accel * dt, Math.min(accel * dt, pace - state.speed));
  run.travelled = Math.min(total, (run.travelled ?? 0) + state.speed * dt);
  // Point + tangent at the travelled distance
  let acc = 0;
  let px = curve[curve.length - 1].x;
  let pz = curve[curve.length - 1].z;
  let tx = Math.sin(run.bay.yaw);
  let tz = Math.cos(run.bay.yaw);
  for (let i = 1; i < curve.length; i += 1) {
    const seg = Math.hypot(curve[i].x - curve[i - 1].x, curve[i].z - curve[i - 1].z);
    if (acc + seg >= (run.travelled ?? 0) || i === curve.length - 1) {
      const t = seg > 0 ? Math.min(1, Math.max(0, ((run.travelled ?? 0) - acc) / seg)) : 0;
      px = curve[i - 1].x + (curve[i].x - curve[i - 1].x) * t;
      pz = curve[i - 1].z + (curve[i].z - curve[i - 1].z) * t;
      if (seg > 0) {
        tx = (curve[i].x - curve[i - 1].x) / seg;
        tz = (curve[i].z - curve[i - 1].z) / seg;
      }
      break;
    }
    acc += seg;
  }
  state.x = px;
  state.z = pz;
  // Heading along the tangent, blending onto the bay heading for the settle
  let targetYaw = Math.atan2(tx, tz);
  if (remaining < 1.6) {
    let dyaw = run.bay.yaw - targetYaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    targetYaw += dyaw * (1 - remaining / 1.6);
  }
  let dyaw = targetYaw - state.yaw;
  while (dyaw > Math.PI) dyaw -= Math.PI * 2;
  while (dyaw < -Math.PI) dyaw += Math.PI * 2;
  const turn = Math.max(-3.4 * dt, Math.min(3.4 * dt, dyaw));
  state.yaw += turn;
  while (state.yaw > Math.PI) state.yaw -= Math.PI * 2;
  while (state.yaw < -Math.PI) state.yaw += Math.PI * 2;
  state.yawRate = dt > 0 ? turn / dt : 0;
  state.steer = Math.max(-0.6, Math.min(0.6, -state.yawRate * 0.4));
  state.longAccel = 0;
  return remaining - state.speed * dt <= 0.03 ? park() : false;
}
