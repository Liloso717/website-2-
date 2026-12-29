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

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** One step of driving. Mutates and returns the state. */
export function stepVehicle(state: VehicleState, spec: VehicleSpec, input: DriveInput, dt: number): VehicleState {
  const steerInput = clamp(input.steer, -1, 1);
  const throttle = clamp(input.throttle, -1, 1);
  // Steering is generous at parking speed and tightens as it goes faster
  const speedRatio = clamp(Math.abs(state.speed) / spec.maxSpeed, 0, 1);
  const maxSteer = 0.78 - 0.42 * speedRatio;
  const steerTarget = steerInput * maxSteer;
  const steerRate = input.handbrake ? 7 : 5.5;
  state.steer += clamp(steerTarget - state.steer, -steerRate * dt, steerRate * dt);

  if (throttle > 0.02) {
    // Gas: from reverse it brakes first, then pulls away
    const power = state.speed < 0 ? spec.accel * 2.2 : spec.accel * (1 - 0.55 * speedRatio);
    state.speed += throttle * power * dt;
  } else if (throttle < -0.02) {
    const power = state.speed > 0.1 ? spec.accel * 2.4 : spec.accel * 0.55;
    state.speed += throttle * power * dt;
  }
  // Rolling drag and engine braking bring it to a stop on their own
  const drag = input.handbrake ? 3.2 : 0.55;
  state.speed -= state.speed * Math.min(1, drag * dt * 0.45);
  if (Math.abs(throttle) <= 0.02 && Math.abs(state.speed) < 0.12) state.speed = 0;
  state.speed = clamp(state.speed, -spec.maxReverse, spec.maxSpeed);

  if (Math.abs(state.speed) > 0.001) {
    const turn = (state.speed / spec.wheelbase) * Math.tan(state.steer);
    state.yaw += turn * dt * (input.handbrake ? 1.35 : 1);
    state.x += Math.sin(state.yaw) * state.speed * dt;
    state.z += Math.cos(state.yaw) * state.speed * dt;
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
 * Pushes the vehicle out of solids and back inside the drivable area, sliding
 * along walls. Returns how hard it bumped (0 = nothing, roughly the speed
 * that was killed), so the caller can thud and buzz.
 */
export function resolveVehicleCollision(
  state: VehicleState,
  spec: VehicleSpec,
  solids: SolidRect[],
  area: SolidRect[] | ((x: number, z: number) => boolean)
): number {
  let bump = 0;
  const r = spec.halfWidth;
  for (let pass = 0; pass < 3; pass += 1) {
    let pushed = false;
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
        state.x += pushX;
        state.z += pushZ;
        c.x += pushX;
        c.z += pushZ;
        pushed = true;
        // Kill the speed heading into the wall, keep the slide along it
        const fx = Math.sin(state.yaw);
        const fz = Math.cos(state.yaw);
        const pushLen = Math.hypot(pushX, pushZ) || 1;
        const into = (fx * pushX + fz * pushZ) / pushLen;
        if (state.speed * into < 0) {
          bump = Math.max(bump, Math.abs(state.speed * into));
          state.speed *= 1 - Math.abs(into) * 0.92;
          if (Math.abs(state.speed) < 0.15) state.speed = 0;
        }
      }
    }
    // Drivable area: both axle circles have to stay on the grounds or the street.
    // In Nashville the area is a street network, checked by a predicate instead
    // of rects; a wheel off the road is pulled back the way it came.
    if (typeof area === 'function') {
      for (const c of circleHits(state, spec)) {
        if (area(c.x, c.z)) continue;
        // Nearest spot back on the road, searched in rings round the wheel
        let best: { x: number; z: number } | null = null;
        for (let radius = 0.3; radius <= 3.6 && !best; radius += 0.3) {
          for (let k = 0; k < 16; k += 1) {
            const a = (k / 16) * Math.PI * 2;
            const px = c.x + Math.sin(a) * radius;
            const pz = c.z + Math.cos(a) * radius;
            if (area(px, pz)) { best = { x: px, z: pz }; break; }
          }
        }
        if (!best) continue;
        state.x += best.x - c.x;
        state.z += best.z - c.z;
        c.x = best.x;
        c.z = best.z;
        pushed = true;
        bump = Math.max(bump, Math.abs(state.speed) * 0.7);
        state.speed *= 0.3;
        if (Math.abs(state.speed) < 0.15) state.speed = 0;
      }
      if (!pushed) break;
      continue;
    }
    for (const c of circleHits(state, spec)) {
      if (inAnyRect(c.x, c.z, area, r * 0.55)) continue;
      // Pull the whole vehicle toward the nearest allowed spot for this circle
      let best: { x: number; z: number } | null = null;
      let bestDist = Infinity;
      for (const rect of area) {
        const shrink = r * 0.55;
        const px = clamp(c.x, rect.x0 + shrink, rect.x1 - shrink);
        const pz = clamp(c.z, rect.z0 + shrink, rect.z1 - shrink);
        const d = Math.hypot(px - c.x, pz - c.z);
        if (d < bestDist) {
          bestDist = d;
          best = { x: px, z: pz };
        }
      }
      if (best && bestDist > 0.0001) {
        state.x += best.x - c.x;
        state.z += best.z - c.z;
        pushed = true;
        bump = Math.max(bump, Math.abs(state.speed) * 0.7);
        state.speed *= 0.35;
        if (Math.abs(state.speed) < 0.15) state.speed = 0;
      }
    }
    if (!pushed) break;
  }
  return bump;
}
