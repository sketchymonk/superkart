import { GameState, GameMode } from './StateMachine';
import { InputManager } from './InputManager';
import { AudioManager } from './AudioManager';
import { SaveManager, SaveData } from './SaveManager';

import { Renderer } from '../renderer/Renderer';
import { TrackBuilder, getSegmentAt } from '../track/TrackBuilder';
import { TRACKS } from '../track/TrackData';
import { spawnPickups, spawnRoadsideDecorations } from '../track/PickupSpawner';
import { Segment } from '../track/SegmentTypes';

import { KartState, createKartState, defaultUpgrades } from '../physics/KartState';
import { PlayerPhysics } from '../physics/PlayerPhysics';
import { CollisionManager } from '../physics/CollisionManager';
import { AIController } from '../ai/AIController';
import { RaceManager } from '../game/RaceManager';
import { ChampionshipManager } from '../game/ChampionshipManager';

import { TitleScreen } from '../ui/TitleScreen';
import { DriverSelectScreen } from '../ui/DriverSelectScreen';
import { TrackSelectScreen } from '../ui/TrackSelectScreen';
import { ResultsScreen } from '../ui/ResultsScreen';
import { ShopScreen } from '../ui/ShopScreen';
import { ChampionshipTable } from '../ui/ChampionshipTable';

import {
  SCREEN_W, SCREEN_H, SEGMENT_LENGTH, NUM_DRIVERS,
  COLOR_UI_BG, COLOR_UI_GOLD, COLOR_UI_TEXT, COLOR_UI_GREEN,
  PRIZE_MONEY,
} from '../constants';

// All 8 driver indices
const ALL_DRIVERS = [0, 1, 2, 3, 4, 5, 6, 7];

// Countdown durations
const COUNTDOWN_TOTAL = 4.0; // 3-2-1-GO over 4 seconds

export class Game {
  private ctx:         CanvasRenderingContext2D;
  private state:       GameState = GameState.TITLE;
  private mode:        GameMode  = 'arcade';
  private frameCount:  number    = 0;

  // Fixed timestep
  private lastTime:    number = 0;
  private accumulator: number = 0;
  private readonly FIXED_DT = 1 / 60;

  // Systems
  private input:      InputManager;
  private audio:      AudioManager;
  private save:       SaveManager;
  private renderer:   Renderer;
  private physics:    PlayerPhysics;
  private collision:  CollisionManager;
  private ai:         AIController;
  private raceMgr:    RaceManager;
  private champMgr:   ChampionshipManager;

  // Screens
  private titleScreen:  TitleScreen;
  private driverSelect: DriverSelectScreen;
  private trackSelect:  TrackSelectScreen;
  private resultsScreen: ResultsScreen;
  private shopScreen:   ShopScreen;
  private champTable:   ChampionshipTable;

  // Race state
  private segments:    Segment[]   = [];
  private trackLength: number      = 0;
  private playerKart:  KartState   = createKartState(0);
  private aiKarts:     KartState[] = [];
  private countdown:   number      = 0;
  private playerDriverIndex: number = 0;
  private aiDriverIndices:   number[] = [];
  private currentTrackIdx:   number   = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;

    this.input     = new InputManager();
    this.audio     = new AudioManager();
    this.save      = new SaveManager();
    this.renderer  = new Renderer(this.ctx);
    this.physics   = new PlayerPhysics();
    this.collision = new CollisionManager();
    this.ai        = new AIController();
    this.raceMgr   = new RaceManager();
    this.champMgr  = new ChampionshipManager();

    this.titleScreen   = new TitleScreen();
    this.driverSelect  = new DriverSelectScreen();
    this.trackSelect   = new TrackSelectScreen();
    this.resultsScreen = new ResultsScreen();
    this.shopScreen    = new ShopScreen();
    this.champTable    = new ChampionshipTable();

    this.input.init(canvas);
    this.audio.init();
  }

  start(): void {
    this.lastTime = performance.now();
    requestAnimationFrame(this.loop.bind(this));
  }

  private loop(timestamp: number): void {
    const dtRaw = Math.min((timestamp - this.lastTime) / 1000, 0.05);
    this.lastTime = timestamp;
    this.accumulator += dtRaw;

    // Update input once per visual frame
    this.input.update();

    // Fixed timestep physics
    while (this.accumulator >= this.FIXED_DT) {
      this.update(this.FIXED_DT);
      this.accumulator -= this.FIXED_DT;
    }

    this.render();
    this.frameCount++;
    requestAnimationFrame(this.loop.bind(this));
  }

  // ---------------------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------------------
  private update(dt: number): void {
    const inp = this.input.state;

    switch (this.state) {
      case GameState.TITLE: {
        const next = this.titleScreen.update(dt, inp);
        if (next !== null) this.transitionTo(next);
        break;
      }

      case GameState.DRIVER_SELECT: {
        const next = this.driverSelect.update(dt, inp, this.mode);
        if (next !== null) this.transitionTo(next);
        break;
      }

      case GameState.TRACK_SELECT: {
        const next = this.trackSelect.update(dt, inp);
        if (next !== null) this.transitionTo(next);
        break;
      }

      case GameState.PRE_RACE: {
        this.countdown -= dt;
        if (this.countdown <= 0) {
          this.countdown = 0;
          this.audio.playGo();
          this.transitionTo(GameState.RACING);
        } else {
          const beat = Math.ceil(this.countdown);
          if (beat <= 3 && this.countdown > beat - 0.05 && this.countdown < beat + 0.05) {
            this.audio.playCountdown(beat as 1 | 2 | 3);
          }
        }
        break;
      }

      case GameState.RACING: {
        this.updateRacing(dt);
        break;
      }

      case GameState.POST_RACE: {
        const next = this.resultsScreen.update(dt, inp);
        if (next !== null) this.transitionTo(next);
        break;
      }

      case GameState.SHOP: {
        const next = this.shopScreen.update(dt, inp, this.playerKart);
        if (next !== null) this.transitionTo(next);
        break;
      }

      case GameState.CHAMPIONSHIP_TABLE: {
        const next = this.champTable.update(dt, inp);
        if (next !== null) this.transitionTo(next);
        break;
      }

      case GameState.GAME_OVER:
      case GameState.CREDITS: {
        if (inp.menuConfirmJP || inp.touchConfirmJP) {
          this.transitionTo(GameState.TITLE);
        }
        break;
      }
    }

    // Renderer per-frame update (HUD popup animations etc.)
    this.renderer.update(dt);
  }

  private updateRacing(dt: number): void {
    const inp = this.input.state;

    // Turbo activation
    if (inp.turbo) {
      this.physics.activateTurbo(this.playerKart);
    }

    // Player physics
    const seg = getSegmentAt(this.segments, this.playerKart.position);
    this.physics.update(this.playerKart, inp, seg, dt);

    // Wrap position around track
    this.playerKart.position = ((this.playerKart.position % this.trackLength) + this.trackLength) % this.trackLength;

    // AI update
    this.ai.update(dt, this.aiKarts, this.playerKart, this.segments, this.trackLength);

    // Wrap AI positions
    for (const kart of this.aiKarts) {
      kart.position = ((kart.position % this.trackLength) + this.trackLength) % this.trackLength;
    }

    // Collision detection
    const wasHit = this.collision.checkPlayerCollisions(this.playerKart, this.aiKarts, this.segments, this.trackLength);
    if (wasHit) this.audio.playCollision();
    this.collision.checkWallCollision(this.playerKart);

    // Pickup collisions
    const pickup = this.collision.checkPickupCollisions(
      this.playerKart, this.aiKarts, this.segments, this.trackLength,
    );
    if (pickup && pickup.kartIdx === -1) {
      // Player collected it
      const cashGained = this.physics.collectPickup(this.playerKart, 'cash');
      if (cashGained > 0) {
        this.audio.playCashPickup();
        this.renderer.hud.addCashPopup(SCREEN_W / 2, SCREEN_H - 120, cashGained);
      }
      // Remove sprite
      const s = this.segments[pickup.segIdx];
      if (s) s.sprites.splice(pickup.spriteIdx, 1);
    }

    // Race manager update (lap counting, position ranking)
    this.raceMgr.update(dt, this.playerKart, this.aiKarts);

    // Audio: engine hum
    const trackDef = TRACKS[this.currentTrackIdx];
    const maxSpeed = 360; // absolute maximum
    this.audio.updateEngine(this.playerKart.speed, maxSpeed, this.playerKart.turboActive);

    // Check race over
    if (this.raceMgr.isRaceOver()) {
      const results = this.raceMgr.finalizeResults(this.playerKart, this.aiKarts);

      // Award prize money to player kart
      const playerResult = results.find(r => r.driverIndex === this.playerDriverIndex);
      if (playerResult) {
        this.playerKart.cash += playerResult.prizeMoney;
        this.playerKart.raceCash += playerResult.prizeMoney;
      }

      this.audio.playRaceFinish();

      this.resultsScreen.init(
        results,
        this.mode,
        TRACKS[this.currentTrackIdx].name,
        this.playerDriverIndex,
      );

      if (this.mode === 'championship') {
        this.champMgr.addRaceResults(results, this.playerDriverIndex);
        // Save progress
        this.saveProgress();
      }

      this.transitionTo(GameState.POST_RACE);
    }
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  private render(): void {
    switch (this.state) {
      case GameState.TITLE:
        this.titleScreen.draw(this.ctx, this.frameCount);
        break;

      case GameState.DRIVER_SELECT:
        this.driverSelect.draw(this.ctx, this.frameCount);
        break;

      case GameState.TRACK_SELECT:
        this.trackSelect.draw(this.ctx, this.frameCount);
        break;

      case GameState.PRE_RACE:
        // Draw racing scene with HUD showing countdown
        this.renderer.drawRace(this.segments, this.playerKart, this.aiKarts, this.frameCount, this.countdown);
        this.input.drawTouchControls(this.ctx, false);
        break;

      case GameState.RACING:
        this.renderer.drawRace(this.segments, this.playerKart, this.aiKarts, this.frameCount, 0);
        this.input.drawTouchControls(this.ctx, true);
        break;

      case GameState.POST_RACE:
        this.resultsScreen.draw(this.ctx, this.frameCount);
        break;

      case GameState.SHOP:
        this.shopScreen.draw(this.ctx, this.playerKart, this.frameCount);
        break;

      case GameState.CHAMPIONSHIP_TABLE:
        this.champTable.draw(this.ctx, this.frameCount);
        break;

      case GameState.GAME_OVER:
        this.drawGameOver();
        break;

      case GameState.CREDITS:
        this.drawCredits();
        break;
    }
  }

  // ---------------------------------------------------------------------------
  // State transitions
  // ---------------------------------------------------------------------------
  private transitionTo(next: GameState): void {
    const prev = this.state;
    this.state  = next;

    switch (next) {
      case GameState.DRIVER_SELECT:
        this.mode = this.titleScreen.getSelectedMode();
        break;

      case GameState.TRACK_SELECT:
        // Only reached in arcade mode
        this.playerDriverIndex = this.driverSelect.getSelectedDriver();
        break;

      case GameState.PRE_RACE: {
        if (prev === GameState.TRACK_SELECT) {
          // Arcade mode: player just selected a track
          this.currentTrackIdx   = this.trackSelect.getSelectedTrack();
          this.aiDriverIndices   = ALL_DRIVERS.filter(d => d !== this.playerDriverIndex);
        } else if (prev === GameState.DRIVER_SELECT) {
          // Championship: begin season (track 0) or resume saved progress
          this.playerDriverIndex = this.driverSelect.getSelectedDriver();
          this.aiDriverIndices   = ALL_DRIVERS.filter(d => d !== this.playerDriverIndex);
          this.champMgr.init(this.playerDriverIndex, this.aiDriverIndices);
          this.currentTrackIdx   = 0;

          const saved = this.save.load();
          if (saved && saved.playerDriverIndex === this.playerDriverIndex) {
            this.save.applyToKart(this.playerKart, saved);
            this.currentTrackIdx = saved.currentTrackIndex;
            this.champMgr.currentTrackIndex = saved.currentTrackIndex;
          }
        } else if (prev === GameState.CHAMPIONSHIP_TABLE) {
          // Next track in the championship
          this.currentTrackIdx = this.champMgr.currentTrackIndex;
        }

        this.loadTrack(this.currentTrackIdx);
        this.startRace();
        break;
      }

      case GameState.CHAMPIONSHIP_TABLE: {
        if (prev === GameState.SHOP) {
          // Check if eliminated
          if (this.champMgr.checkElimination(this.playerDriverIndex)) {
            this.transitionTo(GameState.GAME_OVER);
            return;
          }
          // Advance to next track
          this.champMgr.nextTrack();
        }

        if (this.champMgr.isComplete) {
          this.transitionTo(GameState.CREDITS);
          return;
        }

        this.champTable.init(
          this.champMgr.getSortedStandings(),
          this.champMgr.currentTrackIndex,
          this.playerDriverIndex,
        );
        break;
      }

      case GameState.SHOP:
        // Shop screen uses the player kart reference directly
        break;

      case GameState.POST_RACE:
        // resultsScreen was already initialized in updateRacing() when race ends
        break;

      case GameState.TITLE:
        // Reset championship state on return to title
        this.champMgr  = new ChampionshipManager();
        this.playerKart = createKartState(0);
        break;
    }
  }

  // ---------------------------------------------------------------------------
  // Track loading
  // ---------------------------------------------------------------------------
  private loadTrack(trackIdx: number): void {
    const def        = TRACKS[trackIdx];
    this.segments    = TrackBuilder.build(def);
    this.trackLength = this.segments.length * SEGMENT_LENGTH;

    // Place pickups and decorations
    spawnPickups(this.segments, def.cashPickups);
    spawnRoadsideDecorations(this.segments, def.surface);

    // Prepare renderer sky
    this.renderer.prepareTrack(def);
  }

  // ---------------------------------------------------------------------------
  // Race initialization
  // ---------------------------------------------------------------------------
  private startRace(): void {
    const def = TRACKS[this.currentTrackIdx];

    // Reset player kart position (keep cash/upgrades)
    const savedCash     = this.playerKart.cash;
    const savedUpgrades = { ...this.playerKart.upgrades };
    this.playerKart = createKartState(this.playerDriverIndex);
    this.playerKart.cash     = savedCash;
    this.playerKart.upgrades = savedUpgrades;

    // Grid start positions: spread across the track start
    // Player at position 0, AI staggered behind
    this.playerKart.position  = SEGMENT_LENGTH * 4; // 4 segments into track
    this.playerKart.lateralPos = 0.2; // slightly right of center

    // Create AI karts
    this.aiKarts = this.aiDriverIndices.map((driverIdx, i) => {
      const kart     = createKartState(driverIdx);
      // Stagger AI behind player on starting grid: 2 wide, multiple rows
      const col      = i % 2;   // 0=left, 1=right
      const row      = Math.floor(i / 2);
      kart.position  = Math.max(0, SEGMENT_LENGTH * (4 - (row + 1) * 2));
      kart.lateralPos = col === 0 ? -0.35 : 0.35;
      kart.speed     = 0;
      return kart;
    });

    // Initialize systems
    this.raceMgr.init(this.segments, def);
    this.ai.init(this.trackLength, this.getDifficultyBonus());

    // Start countdown
    this.countdown = COUNTDOWN_TOTAL;
    this.state     = GameState.PRE_RACE;
  }

  private getDifficultyBonus(): number {
    const idx = this.currentTrackIdx;
    if (idx < 4)  return 0.0;
    if (idx < 8)  return 0.07;
    if (idx < 12) return 0.14;
    return 0.22;
  }

  // ---------------------------------------------------------------------------
  // Persistence
  // ---------------------------------------------------------------------------
  private saveProgress(): void {
    const data: SaveData = {
      cash:                     this.playerKart.cash,
      upgrades:                 { ...this.playerKart.upgrades },
      championshipStandings:    this.champMgr.getSortedStandings(),
      currentTrackIndex:        this.champMgr.currentTrackIndex,
      playerDriverIndex:        this.playerDriverIndex,
      consecutiveLastPlaces:    this.champMgr.consecutiveLastPlaces,
    };
    this.save.save(data);
  }

  // ---------------------------------------------------------------------------
  // Simple inline screen draws
  // ---------------------------------------------------------------------------
  private drawCountdown(remaining: number): void {
    const ctx = this.ctx;
    const cx  = SCREEN_W / 2;
    const cy  = SCREEN_H / 2 - 40;

    // What to show
    let label: string;
    let color: string;
    if (remaining > 3) {
      label = ''; // not started yet
      color = COLOR_UI_TEXT;
    } else if (remaining > 2) {
      label = '3';
      color = '#ff4444';
    } else if (remaining > 1) {
      label = '2';
      color = '#ffaa00';
    } else if (remaining > 0) {
      label = '1';
      color = '#ffff00';
    } else {
      return; // countdown done, game running
    }

    if (!label) return;

    const pulse = 1 + 0.15 * Math.sin(this.frameCount * 0.3);
    const size  = Math.round(120 * pulse);

    ctx.save();
    ctx.font      = `bold ${size}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillText(label, cx + 4, cy + 4);
    ctx.fillStyle = color;
    ctx.fillText(label, cx, cy);
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth   = 2;
    ctx.strokeText(label, cx, cy);
    ctx.restore();
  }

  private drawGameOver(): void {
    const ctx = this.ctx;
    ctx.fillStyle = '#0a0005';
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

    ctx.save();
    ctx.font      = 'bold 64px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff2222';
    ctx.fillText('GAME OVER', SCREEN_W / 2, SCREEN_H / 2 - 40);
    ctx.font      = '20px monospace';
    ctx.fillStyle = COLOR_UI_TEXT;
    ctx.fillText('You were eliminated from the championship.', SCREEN_W / 2, SCREEN_H / 2 + 20);
    ctx.font      = '16px monospace';
    ctx.fillStyle = '#aaaaaa';
    ctx.fillText('Press ENTER or TAP to return to title', SCREEN_W / 2, SCREEN_H / 2 + 60);
    ctx.restore();
  }

  private drawCredits(): void {
    const ctx = this.ctx;
    ctx.fillStyle = COLOR_UI_BG;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

    const lines = [
      { text: 'SUPERKARTS REMASTERED',    size: 32, color: COLOR_UI_GOLD,  y: 80  },
      { text: 'Based on SuperKarts (1995)',size: 16, color: '#9999cc',      y: 130 },
      { text: 'by Manic Media Productions', size: 14, color: '#9999cc',    y: 152 },
      { text: 'Published by Virgin Interactive', size: 14, color: '#9999cc',y: 172 },
      { text: '',                          size: 14, color: '#9999cc',      y: 192 },
      { text: 'REMASTER CREDITS',          size: 20, color: COLOR_UI_TEXT, y: 230 },
      { text: 'Pseudo-3D Engine',          size: 14, color: '#aaaaff',      y: 264 },
      { text: 'Procedural Graphics',       size: 14, color: '#aaaaff',      y: 284 },
      { text: 'Web Audio Synthesis',       size: 14, color: '#aaaaff',      y: 304 },
      { text: '16 International Tracks',   size: 14, color: '#aaaaff',      y: 324 },
      { text: 'Touch & Keyboard Controls', size: 14, color: '#aaaaff',      y: 344 },
      { text: '',                          size: 14, color: '#aaaaff',      y: 364 },
      { text: 'Thank you for playing!',    size: 22, color: COLOR_UI_GREEN, y: 420 },
      { text: 'Press ENTER to play again', size: 14, color: '#888888',      y: 460 },
    ];

    ctx.save();
    ctx.textAlign = 'center';
    for (const line of lines) {
      ctx.font      = `bold ${line.size}px monospace`;
      ctx.fillStyle = line.color;
      ctx.fillText(line.text, SCREEN_W / 2, line.y);
    }
    ctx.restore();
  }
}
