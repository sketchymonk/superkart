import { KartState } from './KartState';
import { Segment } from '../track/SegmentTypes';
import { SEGMENT_LENGTH, SPIN_RECOVERY_TIME } from '../constants';

export interface PickupCollisionResult {
  kartIdx: number;   // 0 = player, 1-7 = AI index+1; -1 means none
  segIdx: number;
  spriteIdx: number;
}

export class CollisionManager {
  /**
   * Check kart-kart collisions between the player and all AI karts.
   * Returns true if the player was hit by at least one AI kart.
   */
  checkPlayerCollisions(
    player: KartState,
    aiKarts: KartState[],
    segments: Segment[],
    trackLength: number,
  ): boolean {
    let playerWasHit = false;

    for (const ai of aiKarts) {
      if (ai.finished) continue;

      // Normalise positions relative to track length to handle wrap-around
      const rawDiff = player.position - ai.position;
      // Wrap to [-trackLength/2, trackLength/2]
      let posDiff = rawDiff % trackLength;
      if (posDiff > trackLength / 2) posDiff -= trackLength;
      if (posDiff < -trackLength / 2) posDiff += trackLength;

      const lateralDiff = player.lateralPos - ai.lateralPos;

      const posClose = Math.abs(posDiff) < SEGMENT_LENGTH * 1.5;
      const latClose = Math.abs(lateralDiff) < 0.4;

      if (!posClose || !latClose) continue;

      // Collision detected
      playerWasHit = true;

      // Push player laterally away from AI
      const pushDir = lateralDiff >= 0 ? 1 : -1;
      player.lateralPos += pushDir * 0.15;
      player.lateralSpeed += pushDir * 20;

      // Both karts lose 20% speed
      player.speed *= 0.8;
      ai.speed *= 0.8;

      // Player may spin if relative speed difference is large enough
      const speedDiff = Math.abs(player.speed - ai.speed);
      if (speedDiff > 50 && !player.spinOut) {
        player.spinOut = true;
        player.spinTimer = SPIN_RECOVERY_TIME * 0.5; // mild spin
      }
    }

    return playerWasHit;
  }

  /**
   * Check wall collision for a single kart.
   * Mutates kart state in-place and returns true if a wall was hit.
   */
  checkWallCollision(kart: KartState): boolean {
    const absLat = Math.abs(kart.lateralPos);

    if (absLat > 2.0) {
      // Hard wall: clamp and bounce
      kart.lateralPos = kart.lateralPos > 0 ? 2.0 : -2.0;
      kart.lateralSpeed *= -0.5;
      kart.speed *= 0.7; // reduce forward speed by 30%
      return true;
    }

    if (absLat > 1.5 && kart.speed > 150 && !kart.spinOut) {
      // Fast scrape: trigger spin
      kart.spinOut = true;
      kart.spinTimer = SPIN_RECOVERY_TIME;
      return true;
    }

    return false;
  }

  /**
   * Check whether any kart (player at index 0, AI at indices 1-N) collects a
   * 'cash' pickup sprite.  Returns the first collision found, or null.
   *
   * kartIdx in the result:
   *   0  = player
   *   1+ = aiKarts[kartIdx - 1]
   */
  checkPickupCollisions(
    player: KartState,
    aiKarts: KartState[],
    segments: Segment[],
    trackLength: number,
  ): PickupCollisionResult | null {
    const allKarts: KartState[] = [player, ...aiKarts];

    for (let ki = 0; ki < allKarts.length; ki++) {
      const kart = allKarts[ki];
      if (kart.finished) continue;

      // Determine which segment indices are close to this kart
      const kartSegIdx = Math.floor(kart.position / SEGMENT_LENGTH) % segments.length;

      for (let delta = -2; delta <= 2; delta++) {
        const si =
          ((kartSegIdx + delta) % segments.length + segments.length) % segments.length;
        const seg = segments[si];

        for (let spIdx = 0; spIdx < seg.sprites.length; spIdx++) {
          const sprite = seg.sprites[spIdx];
          if (sprite.type !== 'cash') continue;

          // Compute the world position of this segment's near edge
          const segWorldPos = si * SEGMENT_LENGTH;

          // Distance along track (wrap-aware)
          let rawDiff = kart.position - segWorldPos;
          rawDiff = rawDiff % trackLength;
          if (rawDiff > trackLength / 2) rawDiff -= trackLength;
          if (rawDiff < -trackLength / 2) rawDiff += trackLength;

          const posClose = Math.abs(rawDiff) < 15;
          const latClose = Math.abs(kart.lateralPos - sprite.offset) < 0.3;

          if (posClose && latClose) {
            return { kartIdx: ki, segIdx: si, spriteIdx: spIdx };
          }
        }
      }
    }

    return null;
  }
}
