import { GameState, GameMode } from '../engine/StateMachine';
import { InputState } from '../engine/InputManager';
import { RaceResult } from '../game/RaceManager';
import { DRIVER_COLORS, drawFlag } from '../renderer/ProceduralGraphics';
import {
  drawPanel, drawText, drawTrophy, drawMarquee, formatTime,
} from './UIRenderer';
import {
  SCREEN_W, SCREEN_H,
  COLOR_UI_BG, COLOR_UI_BORDER,
  COLOR_UI_TEXT, COLOR_UI_GOLD, COLOR_UI_GREEN,
  COLOR_UI_RED, COLOR_UI_YELLOW,
  PRIZE_MONEY,
} from '../constants';

// ---------------------------------------------------------------------------
// Ordinal suffix helper
// ---------------------------------------------------------------------------
function ordinal(n: number): string {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

// ---------------------------------------------------------------------------
// ResultsScreen
// ---------------------------------------------------------------------------
export class ResultsScreen {
  private timer:     number = 0;
  private animPhase: number = 0;    // how many rows have been revealed
  private ready:     boolean = false;

  private results:   RaceResult[] = [];
  private mode:      GameMode = 'arcade';
  private trackName: string  = '';
  private playerDriverIndex: number = 0;

  // Reveal timing — one row per 0.4 s
  private revealTimer: number = 0;
  private static readonly REVEAL_INTERVAL = 0.4;
  private static readonly AUTO_ADVANCE    = 6.0; // seconds before auto-continuing

  // -------------------------------------------------------------------------
  init(results: RaceResult[], mode: GameMode, trackName: string, playerDriverIndex: number = 0): void {
    this.results           = [...results].sort((a, b) => a.position - b.position);
    this.mode              = mode;
    this.trackName         = trackName;
    this.playerDriverIndex = playerDriverIndex;
    this.timer             = 0;
    this.animPhase         = 0;
    this.ready             = false;
    this.revealTimer       = 0;
  }

  // -------------------------------------------------------------------------
  update(dt: number, input: InputState): GameState | null {
    this.timer       += dt;
    this.revealTimer += dt;

    // Reveal next row
    if (this.revealTimer >= ResultsScreen.REVEAL_INTERVAL && this.animPhase < this.results.length) {
      this.animPhase++;
      this.revealTimer = 0;
    }

    // Mark ready once all rows revealed
    if (this.animPhase >= this.results.length) {
      this.ready = true;
    }

    // Input to advance (skip animation or continue)
    if (input.menuConfirmJP || input.touchConfirmJP) {
      if (!this.ready) {
        // Skip to full reveal
        this.animPhase = this.results.length;
        this.ready     = true;
        return null;
      }
      return this._nextState();
    }

    // Auto-advance after timeout (only after fully revealed)
    if (this.ready && this.timer >= ResultsScreen.AUTO_ADVANCE) {
      return this._nextState();
    }

    return null;
  }

  // -------------------------------------------------------------------------
  draw(ctx: CanvasRenderingContext2D, frameCount: number): void {
    // Background
    ctx.fillStyle = COLOR_UI_BG;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

    // Subtle background pattern
    for (let gy = 0; gy < SCREEN_H; gy += 40) {
      ctx.fillStyle = 'rgba(255,255,255,0.015)';
      ctx.fillRect(0, gy, SCREEN_W, 1);
    }

    // Header
    drawPanel(ctx, 10, 8, SCREEN_W - 20, 60, undefined, 0.95);
    drawText(ctx, 'RACE RESULTS', SCREEN_W / 2, 16, 22, COLOR_UI_GOLD, 'center', 'bold monospace');
    drawText(ctx, this.trackName, SCREEN_W / 2, 42, 13, '#9999cc', 'center');

    // Column headers
    const tableX = 30;
    const tableY = 80;
    const tableW = SCREEN_W - 60;
    const rowH   = 46;

    drawPanel(ctx, tableX, tableY, tableW, 28, undefined, 0.7);

    const cols = this._colPositions(tableX, tableW);

    ctx.save();
    ctx.font         = 'bold 11px monospace';
    ctx.fillStyle    = '#8888bb';
    ctx.textBaseline = 'middle';

    ctx.textAlign = 'center'; ctx.fillText('POS',    cols.pos,    tableY + 14);
    ctx.textAlign = 'left';   ctx.fillText('DRIVER', cols.driver, tableY + 14);
    ctx.textAlign = 'right';  ctx.fillText('TIME',   cols.time,   tableY + 14);
    ctx.textAlign = 'right';  ctx.fillText('GAP',    cols.gap,    tableY + 14);
    ctx.textAlign = 'right';  ctx.fillText('PRIZE',  cols.prize,  tableY + 14);
    ctx.restore();

    // Data rows
    const leaderTime = this.results[0]?.totalTime ?? 0;

    for (let i = 0; i < this.results.length; i++) {
      const result  = this.results[i];
      const visible = i < this.animPhase;
      if (!visible) break;

      const ry      = tableY + 28 + i * rowH;
      const isPlayer = result.driverIndex === this.playerDriverIndex;
      const isTop3   = result.position <= 3;

      // Slide-in animation: row slides from right
      const elapsed = Math.min(1, (this.timer - i * ResultsScreen.REVEAL_INTERVAL) / 0.3);
      const slideX  = (1 - elapsed) * 300;

      ctx.save();
      ctx.translate(slideX, 0);

      // Row background
      if (isPlayer) {
        // Gold highlight for player
        const grad = ctx.createLinearGradient(tableX, ry, tableX + tableW, ry);
        grad.addColorStop(0,   'rgba(255, 215, 0, 0.25)');
        grad.addColorStop(0.5, 'rgba(255, 215, 0, 0.15)');
        grad.addColorStop(1,   'rgba(255, 215, 0, 0.05)');
        ctx.fillStyle = grad;
        ctx.fillRect(tableX, ry, tableW, rowH - 2);
        // Gold left border
        ctx.fillStyle = COLOR_UI_GOLD;
        ctx.fillRect(tableX, ry, 4, rowH - 2);
      } else {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.1)';
        ctx.fillRect(tableX, ry, tableW, rowH - 2);
      }

      const rowMid = ry + rowH / 2 - 1;
      const d      = DRIVER_COLORS[result.driverIndex];

      // Position
      ctx.font         = `bold 18px monospace`;
      ctx.textBaseline = 'middle';
      ctx.textAlign    = 'center';
      ctx.fillStyle    = isTop3 ? COLOR_UI_GOLD : COLOR_UI_TEXT;
      ctx.fillText(ordinal(result.position), cols.pos, rowMid - 2);

      // Trophy for top 3
      if (isTop3) {
        drawTrophy(ctx, cols.pos - 24, rowMid - 10, 14, result.position === 1);
      }

      // Driver name + flag
      const flagW = 22;
      const flagH = 14;
      drawFlag(ctx, cols.driver, rowMid - flagH / 2, flagW, flagH, result.driverIndex);
      ctx.font         = `bold 13px sans-serif`;
      ctx.textAlign    = 'left';
      ctx.fillStyle    = isPlayer ? COLOR_UI_GOLD : COLOR_UI_TEXT;
      ctx.fillText(d.name, cols.driver + flagW + 6, rowMid - 6);
      ctx.font         = `11px sans-serif`;
      ctx.fillStyle    = '#9999aa';
      ctx.fillText(d.country, cols.driver + flagW + 6, rowMid + 8);

      // Time
      ctx.font         = `12px monospace`;
      ctx.textAlign    = 'right';
      ctx.fillStyle    = isPlayer ? COLOR_UI_YELLOW : COLOR_UI_TEXT;
      ctx.fillText(formatTime(result.totalTime), cols.time, rowMid);

      // Gap (time behind leader)
      ctx.textAlign = 'right';
      if (result.position === 1) {
        ctx.fillStyle = COLOR_UI_GREEN;
        ctx.fillText('—', cols.gap, rowMid);
      } else {
        const gap = result.totalTime - leaderTime;
        ctx.fillStyle = '#cc8888';
        ctx.fillText(`+${formatTime(gap)}`, cols.gap, rowMid);
      }

      // Prize money
      ctx.textAlign = 'right';
      ctx.fillStyle = isTop3 ? COLOR_UI_GOLD : COLOR_UI_TEXT;
      ctx.fillText(`$${result.prizeMoney}`, cols.prize, rowMid);

      ctx.restore();
    }

    // Player earnings section
    const playerResult = this.results.find(r => r.driverIndex === this.playerDriverIndex);
    if (playerResult && this.ready) {
      const earnY = tableY + 28 + this.results.length * rowH + 12;
      drawPanel(ctx, tableX, earnY, tableW, 52, undefined, 0.9);

      ctx.save();
      ctx.font         = 'bold 14px monospace';
      ctx.fillStyle    = COLOR_UI_TEXT;
      ctx.textAlign    = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('YOUR EARNINGS THIS RACE:', tableX + 12, earnY + 16);

      ctx.font      = 'bold 18px monospace';
      ctx.fillStyle = COLOR_UI_GOLD;
      ctx.textAlign = 'right';
      ctx.fillText(`$${playerResult.raceCash}`, tableX + tableW - 12, earnY + 16);

      ctx.font      = '12px monospace';
      ctx.fillStyle = '#9999bb';
      ctx.textAlign = 'left';
      ctx.fillText(`Prize: $${playerResult.prizeMoney}`, tableX + 12, earnY + 36);

      ctx.fillStyle    = COLOR_UI_GREEN;
      ctx.textAlign    = 'left';
      ctx.fillText(
        playerResult.bestLapTime > 0 ? `Best lap: ${formatTime(playerResult.bestLapTime)}` : '',
        tableX + 200, earnY + 36,
      );
      ctx.restore();
    }

    // Continue prompt
    if (this.ready) {
      const promptAlpha = 0.6 + 0.4 * Math.sin(frameCount * 0.12);
      ctx.save();
      ctx.globalAlpha = promptAlpha;
      drawText(ctx, 'Press ENTER / TAP to continue',
        SCREEN_W / 2, SCREEN_H - 42, 14, COLOR_UI_TEXT, 'center');
      // Auto-advance countdown
      const remaining = Math.max(0, ResultsScreen.AUTO_ADVANCE - this.timer);
      drawText(ctx, `Auto-advancing in ${remaining.toFixed(0)}s`,
        SCREEN_W / 2, SCREEN_H - 24, 11, '#666688', 'center');
      ctx.restore();
    }

    // Marquee
    drawMarquee(ctx,
      '  RACE COMPLETE  >>>  CHECK YOUR STANDINGS  >>>  VISIT THE SHOP TO UPGRADE YOUR KART  >>>  ',
      frameCount);
  }

  // -------------------------------------------------------------------------
  private _nextState(): GameState {
    if (this.mode === 'championship') {
      return GameState.SHOP;
    }
    // Arcade: check if player finished top 3
    const playerResult = this.results.find(r => r.driverIndex === this.playerDriverIndex);
    if (!playerResult || playerResult.position > 3) {
      return GameState.GAME_OVER;
    }
    // Advance to next track (handled by the game orchestrator via TRACK_SELECT)
    return GameState.TRACK_SELECT;
  }

  // -------------------------------------------------------------------------
  private _colPositions(tableX: number, tableW: number) {
    return {
      pos:    tableX + 36,
      driver: tableX + 72,
      time:   tableX + tableW - 210,
      gap:    tableX + tableW - 120,
      prize:  tableX + tableW - 10,
    };
  }
}
