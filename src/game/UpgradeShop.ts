import { KartState, UpgradeSet, UpgradeLevel } from '../physics/KartState';
import { UPGRADE_COST } from '../constants';

export type UpgradeType = 'engine' | 'tires' | 'turbo' | 'grip' | 'brakes';

export const UPGRADE_NAMES: Record<UpgradeType, string> = {
  engine: 'ENGINE',
  tires: 'TIRES',
  turbo: 'TURBO BOOST',
  grip: 'GRIP',
  brakes: 'BRAKES',
};

export const UPGRADE_ICONS: Record<UpgradeType, string> = {
  engine: '🔧',
  tires: '🏎',
  turbo: '🚀',
  grip: '🤝',
  brakes: '🛑',
};

export const UPGRADE_DESCRIPTIONS: Record<UpgradeType, string> = {
  engine: 'Increases top speed',
  tires: 'Better surface traction',
  turbo: 'Stronger turbo boost',
  grip: 'Improved cornering',
  brakes: 'Shorter stopping distance',
};

export class UpgradeShop {
  /**
   * Returns the cost (in cash) to purchase the next upgrade level.
   * Returns -1 if the upgrade is already at maximum level (4).
   */
  getCost(kart: KartState, upgradeType: UpgradeType): number {
    const currentLevel = this.getLevel(kart, upgradeType);
    if (currentLevel >= 4) return -1; // maxed out
    return UPGRADE_COST[currentLevel]; // cost to go from currentLevel → currentLevel+1
  }

  /**
   * Attempts to purchase one level of the specified upgrade.
   * Deducts cash and increments the level on success.
   * Returns true on success, false if the player cannot afford it or the
   * upgrade is already maxed.
   */
  purchase(kart: KartState, upgradeType: UpgradeType): boolean {
    if (!this.canAfford(kart, upgradeType)) return false;

    const cost = this.getCost(kart, upgradeType);
    if (cost === -1) return false; // maxed

    kart.cash -= cost;

    // Increment the appropriate upgrade level
    const current = this.getLevel(kart, upgradeType);
    const next = (current + 1) as UpgradeLevel;

    switch (upgradeType) {
      case 'engine': kart.upgrades.engine = next; break;
      case 'tires':  kart.upgrades.tires  = next; break;
      case 'turbo':  kart.upgrades.turbo  = next; break;
      case 'grip':   kart.upgrades.grip   = next; break;
      case 'brakes': kart.upgrades.brakes = next; break;
    }

    return true;
  }

  /** Returns the current upgrade level (0-4) for the given upgrade type. */
  getLevel(kart: KartState, upgradeType: UpgradeType): UpgradeLevel {
    return kart.upgrades[upgradeType];
  }

  /** Returns true if the player has enough cash to afford the next level. */
  canAfford(kart: KartState, upgradeType: UpgradeType): boolean {
    const cost = this.getCost(kart, upgradeType);
    if (cost === -1) return false; // maxed — nothing to buy
    return kart.cash >= cost;
  }
}
