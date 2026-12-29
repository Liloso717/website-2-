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
    state.speed *= Math.max(0, 1 - absInto * absInto * 0.85);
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
}

/**
 * Each car's own bay on the forecourt, clear of the garage door swing and
 * each other. The elevator platform is nobody's bay: the truck starts on it
 * for the showcase, and the valet clears it to here on first use.
 */
export const CAR_BAYS: Record<string, CarBay> = {
  'Lifted Dually': { x: -10.65, z: 10.25, yaw: 0.45 },
  'Maybach Two-Tone': { x: -6.12, z: 9.47, yaw: 0.52 },
  'Turquoise Supercar': { x: 0.6, z: 9.9, yaw: 0.58 },
};

/** Spare bays if a car's own is taken */
export const SPARE_BAYS: CarBay[] = [
  { x: -3.4, z: 10.45, yaw: 0.4 },
  { x: 3.6, z: 10.15, yaw: 0.5 },
  { x: -10.65, z: 8.05, yaw: 0.2 },
];

/** Where a valet-parked car waits in Nashville, on the riverfront drive */
export const CITY_BAY: CarBay = { x: 24, z: 30, yaw: Math.PI / 2 };

/** More riverfront spots, so a second valet-parked car doesn't land on the first */
export const CITY_SPARE_BAYS: CarBay[] = [
  { x: 36, z: 30, yaw: Math.PI / 2 },
  { x: 12, z: 30, yaw: Math.PI / 2 },
];

/**
 * Valet pickup: where the chosen car is brought to Biggs, on the forecourt
 * in front of the garage door, nose to the garage (yaw π) so hopping in and
 * rolling straight onto the platform needs no manoeuvring from him at all.
 */
export const PICKUP_SPOT: CarBay = { x: -9.3, z: 8.8, yaw: Math.PI };

/** On the elevator platform, nose to the house; the platform turntables it round on the ride */
export const PLATFORM_SPOT: CarBay = { x: -9.28, z: 3.35, yaw: Math.PI };

/** Out of the tunnel in Nashville, on the riverfront drive, nose to the street */
export const CITY_EXIT_SPOT: CarBay = { x: -9.28, z: 30, yaw: 0 };

export interface ValetRun {
  /** Waypoints still to drive through, last one is the bay */
  path: { x: number; z: number }[];
  bay: CarBay;
  /** Seconds spent waiting for the player to get out of the way */
  waiting: number;
  /** Seconds this run has been going, for the never-stuck watchdog */
  age: number;
}

const VALET_DOOR = { x: -9.3, z: 8.7 };

/**
 * The valet's route: out of the garage (if it's in there), along the
 * forecourt lane, into the bay. In Nashville: out of the tunnel, along the
 * riverfront, into the city bay. Short, smooth, no teleporting.
 *
 * The last leg runs through a point on the bay's own heading, a car-length
 * short of it, so the car arrives already lined up. Without that, steering
 * for the bay's heading while still short of it (the old stepValet) sent
 * the car past the bay and round in circles for ever — the supercar and
 * the city bay never parked at all, which locked every later valet out.
 */
export function planValet(state: VehicleState, bay: CarBay): ValetRun {
  const path: { x: number; z: number }[] = [];
  const fx = Math.sin(bay.yaw);
  const fz = Math.cos(bay.yaw);
  if (state.y < -10) {
    // Out of the tunnel first — unless the bay IS the tunnel mouth (city
    // exit spot), where that waypoint made the car loop back on itself
    if (state.z < 28 && Math.hypot(bay.x + 9.28, bay.z - 30) > 3) path.push({ x: -9.28, z: 30 });
    path.push({ x: bay.x - fx * 2.2, z: bay.z - fz * 2.2 });
  } else {
    const inGarage = state.z < 8.6 && state.x < -6.4;
    if (inGarage) {
      // In the garage or its doorway: centre up on the platform line, then out
      if (state.z < 7.4 && (Math.abs(state.x - VALET_DOOR.x) > 0.5 || state.z < 2.2)) {
        path.push({ x: VALET_DOOR.x, z: 3.35 });
      }
      path.push({ ...VALET_DOOR });
      // Coming out to face the garage again (pickup spot): loop wide west
      // so the car arrives lined up instead of snap-turning at the end
      if (fz < -0.9 && bay.z > 8.6) path.push({ x: -10.3, z: 10.2 });
    }
    // Forecourt lane south of the parked row, then line up on the bay
    // heading. Already out on the forecourt, the lane point only made the
    // car double-reverse, so it's skipped there.
    const pre = { x: Math.max(-10.9, bay.x - fx * 1.2), z: bay.z - fz * 1.2 };
    if (state.z <= 8.85 && !(fz < -0.9 && bay.z > 8.6)) {
      path.push({ x: pre.x, z: Math.min(pre.z, 8.85) });
    }
    path.push(pre);
  }
  path.push({ x: bay.x, z: bay.z });
  return {
    path: path.filter((p, i) => i === 0 || Math.hypot(p.x - path[i - 1].x, p.z - path[i - 1].z) > 0.4),
    bay,
    waiting: 0,
    age: 0,
  };
}

/**
 * One step of valet driving: steer toward the next waypoint at a gentle
 * pace, settle onto the bay's heading only in the last metre, stop and
 * wait if the player is in the way. Returns true when parked.
 *
 * Two never-stuck guards: a player who stays in the way (parked at the
 * garage mouth waiting for the valet, say) is crept past after a few
 * seconds instead of waited on for ever, and a run that somehow still
 * hasn't parked in 40s is settled into its bay rather than wandering
 * the forecourt blocking every later valet.
 */
export function stepValet(
  state: VehicleState,
  run: ValetRun,
  dt: number,
  playerAt: { x: number; z: number } | null
): boolean {
  const park = (): boolean => {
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
  if (run.age > 40) return park();
  const target = run.path[0];
  if (!target) return park();
  const dx = target.x - state.x;
  const dz = target.z - state.z;
  const gap = Math.hypot(dx, dz);
  const last = run.path.length === 1;
  if (gap < (last ? 0.22 : 0.55)) {
    run.path.shift();
    return run.path.length ? false : park();
  }
  // Don't run the player over: wait until they're clear of the nose —
  // but not for ever. After a few seconds, creep past on the far side.
  let creepPast = 0;
  if (playerAt) {
    const fx = Math.sin(state.yaw);
    const fz = Math.cos(state.yaw);
    const px = playerAt.x - state.x;
    const pz = playerAt.z - state.z;
    const ahead = px * fx + pz * fz;
    const sideSigned = px * fz - pz * fx;
    if (ahead > -0.5 && ahead < 3.2 && Math.abs(sideSigned) < 1.7) {
      run.waiting += dt;
      if (run.waiting < 4) {
        state.speed = Math.max(0, state.speed - dt * 6);
        state.yawRate = 0;
        return false;
      }
      creepPast = sideSigned >= 0 ? -1 : 1;
    }
  }
  if (!creepPast) run.waiting = 0;
  // Steer for the waypoint itself; only blend onto the bay's heading in
  // the last metre, when the pre-bay point has already lined the car up.
  // (Blending from 1.6m out at a 0.7m/s floor pace orbited the bay.)
  let desiredYaw = Math.atan2(dx, dz);
  if (last && gap < 1) {
    let bayDyaw = run.bay.yaw - desiredYaw;
    while (bayDyaw > Math.PI) bayDyaw -= Math.PI * 2;
    while (bayDyaw < -Math.PI) bayDyaw += Math.PI * 2;
    desiredYaw += bayDyaw * (1 - gap) * 0.65;
  }
  if (creepPast) desiredYaw += creepPast * 0.55;
  let dyaw = desiredYaw - state.yaw;
  while (dyaw > Math.PI) dyaw -= Math.PI * 2;
  while (dyaw < -Math.PI) dyaw += Math.PI * 2;
  // Overshot the bay and it's behind us within arm's reach: settle, don't loop
  if (last && gap < 0.45 && Math.abs(dyaw) > 1.2) return park();
  const turnCap = state.y < -10 && gap >= 2 ? 0.85 : 1.15;
  const turnRate = Math.max(-turnCap, Math.min(turnCap, dyaw * 1.8));
  state.yawRate = turnRate;
  state.yaw += turnRate * dt;
  while (state.yaw > Math.PI) state.yaw -= Math.PI * 2;
  while (state.yaw < -Math.PI) state.yaw += Math.PI * 2;
  state.steer = Math.max(-0.6, Math.min(0.6, -turnRate * 0.55));
  const paceCap = state.y < -10 ? 8 : 3.6;
  let pace = Math.min(paceCap, (last ? 0.45 : 0.7) + gap * (state.y < -10 ? 0.9 : 0.75));
  pace *= Math.max(0.28, 1 - Math.abs(dyaw) * 0.5);
  if (creepPast) pace = Math.min(pace, 0.8);
  state.speed += (pace - state.speed) * Math.min(1, dt * (pace < state.speed ? 3.5 : 2.2));
  state.x += Math.sin(state.yaw) * state.speed * dt;
  state.z += Math.cos(state.yaw) * state.speed * dt;
  state.longAccel = 0;
  return false;
}
