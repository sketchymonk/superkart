export type UpgradeLevel = 0 | 1 | 2 | 3 | 4;

export interface UpgradeSet {
  engine: UpgradeLevel;
  tires:  UpgradeLevel;
  turbo:  UpgradeLevel;
  grip:   UpgradeLevel;
  brakes: UpgradeLevel;
}

export function defaultUpgrades(): UpgradeSet {
  return { engine: 0, tires: 0, turbo: 0, grip: 0, brakes: 0 };
}

export interface KartState {
  // Position
  position:     number;   // distance along track (world units, wraps at trackLength)
  lateralPos:   number;   // lateral offset: -1=far left, +1=far right (road edge), beyond ±1 = off-track
  lateralSpeed: number;   // lateral velocity (world units/second)
  speed:        number;   // forward speed (world units/second)

  // Laps
  lap:          number;   // current lap (1-based)
  lapProgress:  number;   // 0-1 within current lap (for position ranking)
  lastLapTime:  number;   // seconds, most recently completed lap
  bestLapTime:  number;   // seconds, best lap
  totalTime:    number;   // seconds elapsed in race
  finishTime:   number;   // total race time (-1 until finished)

  // State flags
  turboActive:  boolean;
  turboTimeLeft: number;  // seconds
  turboPower:   number;   // how many turbos held (0-5)
  oilCount:     number;   // how many oil slicks held (0-5)
  offTrack:     boolean;
  spinOut:      boolean;
  spinTimer:    number;
  finished:     boolean;
  racePosition: number;   // 1-8

  // Upgrades and cash
  upgrades:     UpgradeSet;
  cash:         number;   // total cash (pickups + prize money)
  raceCash:     number;   // cash collected this race (for display)

  // Driver identity
  driverIndex:  number;   // 0-7
}

export function createKartState(driverIndex: number): KartState {
  return {
    position: 0,
    lateralPos: 0,
    lateralSpeed: 0,
    speed: 0,
    lap: 1,
    lapProgress: 0,
    lastLapTime: 0,
    bestLapTime: Infinity,
    totalTime: 0,
    finishTime: -1,
    turboActive: false,
    turboTimeLeft: 0,
    turboPower: 0,
    oilCount: 0,
    offTrack: false,
    spinOut: false,
    spinTimer: 0,
    finished: false,
    racePosition: 1,
    upgrades: defaultUpgrades(),
    cash: 0,
    raceCash: 0,
    driverIndex,
  };
}
