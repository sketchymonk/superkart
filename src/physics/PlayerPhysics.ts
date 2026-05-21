import { KartState } from './KartState';
import { Segment } from '../track/SegmentTypes';
import {
  BASE_ACCEL,
  BASE_BRAKE,
  DRAG,
  CENTRIFUGAL,
  LATERAL_STEER,
  OFFTRACK_MULT,
  SPIN_RECOVERY_TIME,
  SURFACE_FRICTION,
  UPGRADE_MAX_SPEED,
  UPGRADE_BRAKE,
  UPGRADE_GRIP_DAMP,
  UPGRADE_TURBO_MULT,
  UPGRADE_TURBO_DUR,
  PICKUP_VALUE,
} from '../constants';

export interface InputState {
  accelerate: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  turbo: boolean;
  back: boolean; // reverse
}

export class PlayerPhysics {
  update(kart: KartState, input: InputState, currentSegment: Segment, dt: number): void {
    const friction =
      SURFACE_FRICTION[currentSegment.surface] * (1 + kart.upgrades.tires * 0.04);
    const maxSpeed = UPGRADE_MAX_SPEED[kart.upgrades.engine] * friction;
    const turboMult = kart.turboActive ? UPGRADE_TURBO_MULT[kart.upgrades.turbo] : 1.0;

    // Handle spin-out state
    if (kart.spinOut) {
      kart.spinTimer -= dt;
      kart.speed *= 0.95; // decelerate
      kart.lateralSpeed += (Math.random() - 0.5) * 30 * dt; // wobble

      if (kart.spinTimer <= 0) {
        kart.spinOut = false;
        kart.lateralSpeed = 0;
      }

      // Still allow slow movement
      kart.position += kart.speed * dt;

      // Apply lateral
      kart.lateralPos += kart.lateralSpeed * dt;
      kart.lateralPos = Math.max(-2, Math.min(2, kart.lateralPos));
      kart.offTrack = Math.abs(kart.lateralPos) > 1.0;
      return;
    }

    // Forward speed
    if (input.accelerate) {
      const accelForce = BASE_ACCEL * (1 + kart.upgrades.engine * 0.2);
      kart.speed += accelForce * dt;
    } else if (input.brake) {
      const brakeForce = UPGRADE_BRAKE[kart.upgrades.brakes];
      kart.speed -= brakeForce * dt;
    } else if (input.back) {
      kart.speed -= BASE_BRAKE * 0.5 * dt; // slow reverse
      kart.speed = Math.max(kart.speed, -30); // cap reverse speed
    } else {
      // Natural drag
      kart.speed -= kart.speed * DRAG * dt;
    }

    // Apply turbo
    const effectiveMaxSpeed = maxSpeed * turboMult;
    kart.speed = Math.max(0, Math.min(effectiveMaxSpeed, kart.speed));

    // Off-track penalty
    if (kart.offTrack) {
      kart.speed *= 1 - (1 - OFFTRACK_MULT) * dt * 10;
    }

    // Update turbo timer
    if (kart.turboActive) {
      kart.turboTimeLeft -= dt;
      if (kart.turboTimeLeft <= 0) {
        kart.turboActive = false;
        kart.turboTimeLeft = 0;
      }
    }

    // Lateral (steering)
    const steerStrength = LATERAL_STEER * (1 + kart.upgrades.grip * 0.1);
    const gripDamping = UPGRADE_GRIP_DAMP[kart.upgrades.grip];

    if (input.left) kart.lateralSpeed -= steerStrength * dt;
    if (input.right) kart.lateralSpeed += steerStrength * dt;

    // Centrifugal drift from road curve
    const centrifugalForce = currentSegment.curve * (kart.speed / 200) * CENTRIFUGAL;
    kart.lateralSpeed += centrifugalForce * dt;

    // Grip damping (applies per frame)
    kart.lateralSpeed *= Math.pow(gripDamping, dt * 60);

    // Apply lateral movement
    kart.lateralPos += kart.lateralSpeed * dt * (kart.speed / 100);
    kart.lateralPos = Math.max(-2.5, Math.min(2.5, kart.lateralPos));
    kart.offTrack = Math.abs(kart.lateralPos) > 1.0;

    // Advance position
    kart.position += kart.speed * dt;
    kart.totalTime += dt;
  }

  activateTurbo(kart: KartState): void {
    if (kart.turboPower > 0) {
      kart.turboActive = true;
      kart.turboTimeLeft = UPGRADE_TURBO_DUR[kart.upgrades.turbo];
      kart.turboPower--;
    }
  }

  collectPickup(kart: KartState, pickupType: 'cash' | 'turbo' | 'oil'): number {
    switch (pickupType) {
      case 'cash':
        kart.raceCash += PICKUP_VALUE;
        kart.cash += PICKUP_VALUE;
        return PICKUP_VALUE;
      case 'turbo':
        kart.turboPower = Math.min(5, kart.turboPower + 1);
        return 0;
      case 'oil':
        kart.oilCount = Math.min(5, kart.oilCount + 1);
        return 0;
    }
  }
}
