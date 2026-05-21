import { KartState } from '../physics/KartState';
import { UpgradeSet } from '../physics/KartState';
import { DriverStanding } from '../game/ChampionshipManager';

const SAVE_KEY = 'superkarts_save';

export interface SaveData {
  cash: number;
  upgrades: UpgradeSet;
  championshipStandings: DriverStanding[];
  currentTrackIndex: number;
  playerDriverIndex: number;
  consecutiveLastPlaces: number;
}

export class SaveManager {
  /**
   * Persist save data to localStorage as a JSON string.
   * Silently fails if localStorage is unavailable (e.g. private browsing).
   */
  save(data: SaveData): void {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // localStorage may be blocked in some browser contexts; ignore
    }
  }

  /**
   * Load and parse save data from localStorage.
   * Returns null if no save exists or if the stored data is malformed.
   */
  load(): SaveData | null {
    try {
      const raw = localStorage.getItem(SAVE_KEY) ?? 'null';
      const parsed = JSON.parse(raw) as SaveData | null;
      return parsed;
    } catch {
      return null;
    }
  }

  /**
   * Erase any existing save from localStorage.
   */
  clear(): void {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch { /* ignore */ }
  }

  /**
   * Apply saved cash and upgrades onto a KartState.
   * Does not touch race-specific state (position, speed, laps, etc.).
   */
  applyToKart(kart: KartState, data: SaveData): void {
    kart.cash = data.cash;
    kart.upgrades = { ...data.upgrades };
  }
}
