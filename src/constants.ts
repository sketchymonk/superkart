// Screen
export const SCREEN_W = 800;
export const SCREEN_H = 600;
export const HORIZON_Y = Math.floor(SCREEN_H * 0.42); // horizon line ~252px

// Camera / perspective
export const CAMERA_DEPTH = 0.84;   // 1/tan(FOV/2), ~100° FOV
export const CAMERA_HEIGHT = 100;   // camera elevation above road (world units)

// Track geometry
export const SEGMENT_LENGTH = 20;   // world units per segment
export const ROAD_WIDTH = 100;      // road half-width in world units
export const DRAW_DISTANCE = 250;   // segments rendered ahead

// Physics (world units / second)
export const BASE_ACCEL = 400;
export const BASE_BRAKE = 600;
export const DRAG = 0.4;            // speed decay coefficient when coasting
export const CENTRIFUGAL = 0.3;     // lateral push from road curve
export const LATERAL_STEER = 80;    // lateral speed change per second (per input)
export const OFFTRACK_MULT = 0.5;   // speed multiplier when off tarmac
export const SPIN_RECOVERY_TIME = 1.5; // seconds to recover from spin

// Upgrade tables (index = upgrade level 0-4)
export const UPGRADE_MAX_SPEED  = [200, 240, 280, 320, 360];
export const UPGRADE_BRAKE      = [600, 720, 840, 960, 1080];
export const UPGRADE_GRIP_DAMP  = [0.82, 0.86, 0.90, 0.93, 0.96]; // lateral velocity kept per frame
export const UPGRADE_TURBO_MULT = [1.5,  1.6,  1.7,  1.8,  1.9];
export const UPGRADE_TURBO_DUR  = [3.0,  3.5,  4.0,  4.5,  5.0];  // seconds
export const UPGRADE_COST       = [500, 1000, 2000, 4000];         // cost to buy each level

// Surface friction (multiplier on max speed)
export const SURFACE_FRICTION: Record<string, number> = {
  asphalt: 1.00,
  stone:   0.90,
  clay:    0.80,
  grass:   0.68,
  sand:    0.55,
  ice:     0.35,
};

// Race
export const NUM_DRIVERS   = 8;
export const NUM_LAPS      = 3;
export const PRIZE_MONEY   = [1000, 700, 500, 350, 250, 150, 100, 50];
export const PICKUP_VALUE  = 50;
export const CHAMPIONSHIP_POINTS = [10, 7, 5, 4, 3, 2, 1, 0];
export const ELIMINATION_STRIKES = 3; // consecutive last-places before game over

// HUD / display
export const MINIMAP_W = 120;
export const MINIMAP_H = 90;

// Kart sprite sizes (world units)
export const KART_WORLD_W = 80;
export const KART_WORLD_H = 60;

// AI config
export const AI_UPDATE_RATE = 10;  // Hz
export const AI_RUBBER_BAND_STRENGTH = 0.15;

// Colors (shared palette)
export const COLOR_UI_BG     = '#0a0a1a';
export const COLOR_UI_PANEL  = '#1a1a3a';
export const COLOR_UI_BORDER = '#4444aa';
export const COLOR_UI_TEXT   = '#ffffff';
export const COLOR_UI_GOLD   = '#ffd700';
export const COLOR_UI_GREEN  = '#44ff44';
export const COLOR_UI_RED    = '#ff4444';
export const COLOR_UI_YELLOW = '#ffff44';
