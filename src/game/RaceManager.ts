import { KartState, createKartState } from '../physics/KartState';
import { Segment, TrackDefinition } from '../track/SegmentTypes';
import { SEGMENT_LENGTH, NUM_LAPS, PRIZE_MONEY, CHAMPIONSHIP_POINTS } from '../constants';

export interface RaceResult {
  driverIndex: number;
  position: number;
  totalTime: number;
  bestLapTime: number;
  raceCash: number;
  prizeMoney: number;
}

export class RaceManager {
  private trackLength: number = 0;
  private numLaps: number = NUM_LAPS;
  private raceStartTime: number = 0;
  private raceOver: boolean = false;
  public results: RaceResult[] = [];

  /**
   * Initialise the race manager for a new race.
   * Must be called before the first update().
   */
  init(segments: Segment[], trackDef: TrackDefinition): void {
    this.trackLength = segments.length * SEGMENT_LENGTH;
    this.numLaps = trackDef.laps ?? NUM_LAPS;
    this.raceOver = false;
    this.results = [];
    this.raceStartTime = 0;
  }

  /**
   * Call every frame.  Handles:
   *  - Lap counting for each kart
   *  - Recording lap times and best-lap times
   *  - Marking karts as finished when they complete all laps
   *  - Updating race positions
   */
  update(dt: number, playerKart: KartState, aiKarts: KartState[]): void {
    if (this.raceOver) return;

    const allKarts: KartState[] = [playerKart, ...aiKarts];

    for (const kart of allKarts) {
      if (kart.finished) continue;

      // Track total elapsed time for this kart (player physics does this already,
      // but we do it here for AI karts too and keep it in one place).
      // (AI physics also increments totalTime, so we avoid double-counting.)

      // Check if the kart has crossed a lap boundary.
      // We detect this by seeing whether the wrapped position has gone past the
      // start/finish line (position 0) since the last frame.
      // Because positions advance forward each frame we compare the raw (unwrapped)
      // position against (lap * trackLength).
      const lapBoundary = kart.lap * this.trackLength;

      if (kart.position >= lapBoundary) {
        // Completed one full lap
        const lapTime = kart.totalTime - kart.lastLapTime;
        kart.lastLapTime = kart.totalTime;

        if (lapTime > 0 && (kart.bestLapTime === Infinity || lapTime < kart.bestLapTime)) {
          kart.bestLapTime = lapTime;
        }

        kart.lap += 1;

        // Check if the kart has finished the race
        if (kart.lap > this.numLaps) {
          kart.finished = true;
          kart.finishTime = kart.totalTime;
        }
      }

      // Update lapProgress (0-1 within the current lap) used for position ranking
      const posInCurrentLap = kart.position - (kart.lap - 1) * this.trackLength;
      kart.lapProgress = Math.max(0, Math.min(1, posInCurrentLap / this.trackLength));
    }

    // Update race positions every frame
    this.updatePositions(playerKart, aiKarts);

    // Check if all karts have finished
    if (allKarts.every(k => k.finished)) {
      this.raceOver = true;
    }
  }

  /** Returns true when every kart (player + AI) has crossed the finish line. */
  isRaceOver(): boolean {
    return this.raceOver;
  }

  /**
   * Rank all karts by their total race progress (laps completed * trackLength +
   * current position within the lap).  Assigns racePosition 1-8 in-place.
   */
  updatePositions(playerKart: KartState, aiKarts: KartState[]): void {
    const allKarts: KartState[] = [playerKart, ...aiKarts];

    // Build (kart, progress) pairs
    const ranked = allKarts.map(k => ({
      kart: k,
      progress: this.raceProgress(k),
    }));

    // Sort descending — more progress = better position
    ranked.sort((a, b) => b.progress - a.progress);

    // Assign positions
    ranked.forEach((entry, idx) => {
      entry.kart.racePosition = idx + 1;
    });
  }

  /**
   * Call once after the race is complete.
   * Awards prize money and returns the sorted result array.
   */
  finalizeResults(playerKart: KartState, aiKarts: KartState[]): RaceResult[] {
    const allKarts: KartState[] = [playerKart, ...aiKarts];

    // Make sure positions are up to date
    this.updatePositions(playerKart, aiKarts);

    // Build results sorted by position
    const sorted = [...allKarts].sort((a, b) => a.racePosition - b.racePosition);

    this.results = sorted.map(kart => {
      const posIdx = Math.min(kart.racePosition - 1, PRIZE_MONEY.length - 1);
      const prize = PRIZE_MONEY[posIdx] ?? 0;

      // Award prize money to the kart directly so it persists
      kart.cash += prize;
      kart.raceCash += prize;

      return {
        driverIndex: kart.driverIndex,
        position: kart.racePosition,
        totalTime: kart.finishTime >= 0 ? kart.finishTime : kart.totalTime,
        bestLapTime: kart.bestLapTime === Infinity ? 0 : kart.bestLapTime,
        raceCash: kart.raceCash,
        prizeMoney: prize,
      } satisfies RaceResult;
    });

    return this.results;
  }

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  /** Monotonically increasing progress value — used for ranking. */
  private raceProgress(kart: KartState): number {
    // Finished karts are ordered by finish time (earlier = better)
    if (kart.finished) {
      // Give finished karts a huge head-start in the sort, then break ties by
      // finish time (sooner is better → negate).
      return 1e9 - (kart.finishTime >= 0 ? kart.finishTime : kart.totalTime);
    }
    return kart.position; // position already accumulates across laps (not wrapped)
  }
}
