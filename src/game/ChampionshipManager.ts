import { RaceResult } from './RaceManager';
import { CHAMPIONSHIP_POINTS, ELIMINATION_STRIKES, NUM_DRIVERS } from '../constants';
import { TRACKS } from '../track/TrackData';

export interface DriverStanding {
  driverIndex: number;
  totalPoints: number;
  wins: number;
  positions: number[]; // finish position for each race
}

export class ChampionshipManager {
  standings: DriverStanding[] = [];
  currentTrackIndex: number = 0;
  consecutiveLastPlaces: number = 0;
  isEliminated: boolean = false;
  isComplete: boolean = false;

  // Track the player driver index so addRaceResults can update the streak
  private playerDriverIndex: number = 0;

  /**
   * Set up standings for every driver at the start of a new championship.
   */
  init(playerDriverIndex: number, aiDriverIndices: number[]): void {
    this.playerDriverIndex = playerDriverIndex;
    this.currentTrackIndex = 0;
    this.consecutiveLastPlaces = 0;
    this.isEliminated = false;
    this.isComplete = false;

    const allDrivers = [playerDriverIndex, ...aiDriverIndices];

    this.standings = allDrivers.map(idx => ({
      driverIndex: idx,
      totalPoints: 0,
      wins: 0,
      positions: [],
    }));
  }

  /**
   * Record results from one race.
   * Awards championship points and updates the player's consecutive-last-place counter.
   */
  addRaceResults(results: RaceResult[], playerDriverIndex: number): void {
    for (const result of results) {
      const standing = this.standings.find(s => s.driverIndex === result.driverIndex);
      if (!standing) continue;

      // Award points (CHAMPIONSHIP_POINTS is 0-indexed by position)
      const pointsIdx = Math.min(result.position - 1, CHAMPIONSHIP_POINTS.length - 1);
      const points = CHAMPIONSHIP_POINTS[pointsIdx] ?? 0;
      standing.totalPoints += points;

      // Track wins
      if (result.position === 1) {
        standing.wins += 1;
      }

      // Record the finish position for this race
      standing.positions.push(result.position);

      // Update consecutive last-place counter for the player
      if (result.driverIndex === playerDriverIndex) {
        const lastPlace = NUM_DRIVERS; // 8
        if (result.position >= lastPlace) {
          this.consecutiveLastPlaces += 1;
        } else {
          // Any finish other than last resets the streak
          this.consecutiveLastPlaces = 0;
        }
      }
    }
  }

  /**
   * Returns true if the player should be eliminated (game over).
   * Must be called after addRaceResults() each race.
   */
  checkElimination(playerDriverIndex: number): boolean {
    if (this.consecutiveLastPlaces >= ELIMINATION_STRIKES) {
      this.isEliminated = true;
    }
    return this.isEliminated;
  }

  /**
   * Returns the current track index, then advances to the next one.
   * Sets isComplete = true if there are no more tracks.
   */
  nextTrack(): number {
    const idx = this.currentTrackIndex;
    this.currentTrackIndex += 1;

    if (this.currentTrackIndex >= TRACKS.length) {
      this.isComplete = true;
    }

    return idx;
  }

  /**
   * Returns standings sorted by total points (descending).
   * Ties broken by wins (descending).
   */
  getSortedStandings(): DriverStanding[] {
    return [...this.standings].sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      return b.wins - a.wins;
    });
  }
}
