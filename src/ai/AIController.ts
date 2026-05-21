import { KartState } from '../physics/KartState';
import { Segment } from '../track/SegmentTypes';
import {
  SEGMENT_LENGTH,
  SURFACE_FRICTION,
  UPGRADE_MAX_SPEED,
  AI_RUBBER_BAND_STRENGTH,
  AI_UPDATE_RATE,
  SPIN_RECOVERY_TIME,
} from '../constants';

interface AIProfile {
  speedFactor: number;       // relative to max speed
  steeringError: number;     // simulated imprecision (0-0.3)
  reactionDelay: number;     // seconds
  aggressiveness: number;    // 0-1
  rubberBandStrength: number; // how much rubber-banding affects this AI
}

// Seven profiles with varying characteristics (one per AI opponent)
const AI_PROFILES: AIProfile[] = [
  { speedFactor: 0.85, steeringError: 0.20, reactionDelay: 0.15, aggressiveness: 0.3, rubberBandStrength: 0.8 },
  { speedFactor: 0.90, steeringError: 0.16, reactionDelay: 0.12, aggressiveness: 0.5, rubberBandStrength: 0.7 },
  { speedFactor: 0.92, steeringError: 0.14, reactionDelay: 0.10, aggressiveness: 0.6, rubberBandStrength: 0.7 },
  { speedFactor: 0.95, steeringError: 0.10, reactionDelay: 0.08, aggressiveness: 0.7, rubberBandStrength: 0.6 },
  { speedFactor: 0.97, steeringError: 0.08, reactionDelay: 0.06, aggressiveness: 0.7, rubberBandStrength: 0.5 },
  { speedFactor: 1.00, steeringError: 0.05, reactionDelay: 0.04, aggressiveness: 0.8, rubberBandStrength: 0.4 },
  { speedFactor: 1.03, steeringError: 0.03, reactionDelay: 0.02, aggressiveness: 0.9, rubberBandStrength: 0.3 },
];

// Difficulty multiplier based on championship track number (1-indexed)
function trackDifficultyMultiplier(trackIndex: number): number {
  const t = trackIndex + 1; // convert 0-based to 1-based
  if (t <= 4) return 0.85;
  if (t <= 8) return 0.92;
  if (t <= 12) return 1.0;
  return 1.08;
}

export class AIController {
  private aiAccumulator: number = 0;
  private trackLength: number = 0;
  private difficultyBonus: number = 0;

  init(trackLength: number, difficultyBonus: number): void {
    this.trackLength = trackLength;
    this.difficultyBonus = Math.max(0, Math.min(0.3, difficultyBonus));
    this.aiAccumulator = 0;
  }

  update(
    dt: number,
    aiKarts: KartState[],
    playerKart: KartState,
    segments: Segment[],
    trackLength: number,
  ): void {
    this.aiAccumulator += dt;
    const tickInterval = 1 / AI_UPDATE_RATE;

    if (this.aiAccumulator < tickInterval) return;

    // Consume one tick (keep any remainder for the next frame)
    this.aiAccumulator -= tickInterval;
    const adt = tickInterval; // fixed timestep used for physics integration

    for (let i = 0; i < aiKarts.length; i++) {
      const kart = aiKarts[i];
      if (kart.finished) continue;

      // Spin-out: just decelerate and wobble, skip normal logic
      if (kart.spinOut) {
        kart.spinTimer -= adt;
        kart.speed *= 0.95;
        kart.lateralSpeed += (Math.random() - 0.5) * 30 * adt;
        if (kart.spinTimer <= 0) {
          kart.spinOut = false;
          kart.lateralSpeed = 0;
        }
        kart.position += kart.speed * adt;
        kart.lateralPos += kart.lateralSpeed * adt;
        kart.lateralPos = Math.max(-1.5, Math.min(1.5, kart.lateralPos));
        kart.offTrack = Math.abs(kart.lateralPos) > 1.0;
        continue;
      }

      const profile = AI_PROFILES[i % AI_PROFILES.length];

      // Current segment
      const segIdx =
        ((Math.floor(kart.position / SEGMENT_LENGTH) % segments.length) +
          segments.length) %
        segments.length;
      const currentSeg = segments[segIdx];

      // Surface-adjusted max speed
      const friction = SURFACE_FRICTION[currentSeg.surface] ?? 1.0;
      const baseMaxSpeed = UPGRADE_MAX_SPEED[kart.upgrades.engine] * friction;
      const adjustedSpeedFactor = profile.speedFactor + this.difficultyBonus;
      let targetSpeed = baseMaxSpeed * adjustedSpeedFactor;

      // Rubber-band: adjust speed relative to player progress
      const playerProgress = this.raceProgress(playerKart, trackLength);
      const aiProgress = this.raceProgress(kart, trackLength);
      const progressDiff = playerProgress - aiProgress;

      if (progressDiff > 200) {
        // Player is well ahead — boost AI
        const boost =
          AI_RUBBER_BAND_STRENGTH * profile.rubberBandStrength * (progressDiff / 500);
        targetSpeed *= 1 + boost;
      } else if (progressDiff < -200) {
        // Player is well behind — slow AI slightly
        const slowdown =
          AI_RUBBER_BAND_STRENGTH * profile.rubberBandStrength * 0.5 *
          (Math.abs(progressDiff) / 500);
        targetSpeed *= 1 - slowdown;
      }

      // Look ahead for sharp curves (segments 10-30 ahead)
      let mustBrake = false;
      for (let look = 10; look <= 30; look++) {
        const lookIdx = (segIdx + look) % segments.length;
        if (Math.abs(segments[lookIdx].curve) > 2.0) {
          mustBrake = true;
          break;
        }
      }

      if (mustBrake) {
        // Brake toward a safe cornering speed
        const cornerSpeed = baseMaxSpeed * 0.5;
        targetSpeed = Math.min(targetSpeed, cornerSpeed);
      }

      // Smoothly adjust speed toward target
      const speedDiff = targetSpeed - kart.speed;
      kart.speed += speedDiff * 0.3; // 30% per tick feels snappy but not instant
      kart.speed = Math.max(0, kart.speed);

      // Turbo: activate if available and not already on
      if (kart.turboPower > 0 && !kart.turboActive && Math.random() < 0.05) {
        kart.turboActive = true;
        kart.turboTimeLeft = 3.0;
        kart.turboPower--;
      }
      if (kart.turboActive) {
        kart.turboTimeLeft -= adt;
        if (kart.turboTimeLeft <= 0) {
          kart.turboActive = false;
          kart.turboTimeLeft = 0;
        }
        kart.speed *= 1.3;
      }

      // Steering: target racing line (outside-inside-outside)
      const targetLateral = -currentSeg.curve * 1.5;

      // Add steering noise
      const noise = profile.steeringError * (Math.random() - 0.5);
      const desiredLateral = targetLateral + noise;

      // Smoothly move toward desired lateral position
      const latDiff = desiredLateral - kart.lateralPos;
      kart.lateralPos += latDiff * 0.15;
      kart.lateralPos = Math.max(-1.5, Math.min(1.5, kart.lateralPos));
      kart.offTrack = Math.abs(kart.lateralPos) > 1.0;

      // Advance position
      kart.position += kart.speed * adt;

      // Wrap position around track
      if (kart.position >= trackLength) {
        kart.position -= trackLength;
      }

      kart.totalTime += adt;
    }
  }

  /** Total race progress distance (for rubber-banding comparisons). */
  private raceProgress(kart: KartState, trackLength: number): number {
    return (kart.lap - 1) * trackLength + (kart.position % trackLength);
  }
}

// Export helper so callers can determine the difficulty bonus for a given track
export function difficultyBonusForTrack(trackIndex: number): number {
  const mult = trackDifficultyMultiplier(trackIndex);
  // Convert multiplier to a bonus in [0, 0.3]
  // mult range: 0.85-1.08; map linearly to 0.0-0.23 (capped at 0.3)
  return Math.min(0.3, Math.max(0, (mult - 0.85) * (0.3 / 0.23)));
}
