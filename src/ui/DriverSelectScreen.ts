import { GameState, GameMode } from '../engine/StateMachine';
import { InputState } from '../engine/InputManager';
import {
  DRIVER_COLORS, drawDriverPortrait, drawFlag,
} from '../renderer/ProceduralGraphics';
import {
  drawPanel, drawText, drawMarquee,
} from './UIRenderer';
import {
  SCREEN_W, SCREEN_H,
  COLOR_UI_BG, COLOR_UI_BORDER,
  COLOR_UI_TEXT, COLOR_UI_GOLD, COLOR_UI_YELLOW,
  NUM_DRIVERS,
} from '../constants';

// ---------------------------------------------------------------------------
// Grid layout constants
// ---------------------------------------------------------------------------
const COLS        = 4;
const ROWS        = 2;
const CARD_W      = 158;
const CARD_H      = 178;
const GAP         = 18;
const GRID_W      = COLS * CARD_W + (COLS - 1) * GAP;
const GRID_H      = ROWS * CARD_H + (ROWS - 1) * GAP;
const GRID_X      = Math.floor((SCREEN_W - GRID_W) / 2);
const GRID_Y      = 80;

// ---------------------------------------------------------------------------
// DriverSelectScreen
// ---------------------------------------------------------------------------
export class DriverSelectScreen {
  private selectedDriver: number  = 0;
  private confirmed:      boolean = false;
  private navCooldown:    number  = 0;

  // Touch: first tap selects, second tap confirms
  private tapTarget: number = -1;

  // -------------------------------------------------------------------------
  update(dt: number, input: InputState, mode: GameMode): GameState | null {
    void mode;

    this.navCooldown = Math.max(0, this.navCooldown - dt);

    // ---- Keyboard/gamepad navigation ----
    const tryMove = (dir: 'up' | 'down' | 'left' | 'right', jp: boolean): void => {
      if (jp || this.navCooldown <= 0) {
        const col = this.selectedDriver % COLS;
        const row = Math.floor(this.selectedDriver / COLS);
        let nc = col;
        let nr = row;
        if (dir === 'left')  nc = (nc - 1 + COLS) % COLS;
        if (dir === 'right') nc = (nc + 1) % COLS;
        if (dir === 'up')    nr = (nr - 1 + ROWS) % ROWS;
        if (dir === 'down')  nr = (nr + 1) % ROWS;
        const next = nr * COLS + nc;
        if (next !== this.selectedDriver) {
          this.selectedDriver = next;
          if (!jp) this.navCooldown = 0.18;
        }
      }
    };

    if (input.menuLeftJP  || (input.menuLeft  && this.navCooldown <= 0)) tryMove('left',  input.menuLeftJP);
    if (input.menuRightJP || (input.menuRight && this.navCooldown <= 0)) tryMove('right', input.menuRightJP);
    if (input.menuUpJP    || (input.menuUp    && this.navCooldown <= 0)) tryMove('up',    input.menuUpJP);
    if (input.menuDownJP  || (input.menuDown  && this.navCooldown <= 0)) tryMove('down',  input.menuDownJP);

    // ---- Confirm ----
    if (input.menuConfirmJP) {
      this.confirmed = true;
      return this._nextState(mode);
    }

    // ---- Back ----
    if (input.menuBackJP) {
      this.confirmed = false;
      return GameState.TITLE;
    }

    // ---- Touch tap handling ----
    if (input.touchConfirmJP) {
      if (this.tapTarget === this.selectedDriver) {
        // Second tap on already-selected → confirm
        this.confirmed = true;
        return this._nextState(mode);
      }
      // First tap — just select (handled below via tapTarget logic in draw)
      this.tapTarget = this.selectedDriver;
    }

    return null;
  }

  // -------------------------------------------------------------------------
  draw(ctx: CanvasRenderingContext2D, frameCount: number): void {
    // Background
    ctx.fillStyle = COLOR_UI_BG;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

    // Header panel
    drawPanel(ctx, 10, 6, SCREEN_W - 20, 64, undefined, 0.9);
    drawText(ctx, 'SELECT YOUR DRIVER', SCREEN_W / 2, 18, 20, COLOR_UI_GOLD, 'center', 'bold monospace');
    drawText(ctx, 'Arrow keys / tap to navigate  •  ENTER / tap to confirm  •  ESC to go back',
      SCREEN_W / 2, 45, 11, '#8888aa', 'center');

    // Draw driver cards
    for (let i = 0; i < NUM_DRIVERS; i++) {
      const col  = i % COLS;
      const row  = Math.floor(i / COLS);
      const cx   = GRID_X + col * (CARD_W + GAP);
      const cy   = GRID_Y + row * (CARD_H + GAP);
      const sel  = i === this.selectedDriver;
      const d    = DRIVER_COLORS[i];

      // Card background
      ctx.save();

      // Scale-up effect on selected card
      if (sel) {
        const scale  = 1.04;
        const scx    = cx + CARD_W / 2;
        const scy    = cy + CARD_H / 2;
        ctx.translate(scx, scy);
        ctx.scale(scale, scale);
        ctx.translate(-scx, -scy);
      }

      // Card shadow
      ctx.shadowColor   = sel ? `${d.body}aa` : 'rgba(0,0,0,0.5)';
      ctx.shadowBlur    = sel ? 20 : 8;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = sel ? 0 : 3;

      // Card background fill
      ctx.fillStyle = '#0d0d2b';
      this._rrect(ctx, cx, cy, CARD_W, CARD_H, 8);
      ctx.fill();

      ctx.shadowBlur = 0;

      // Colored border — thicker and gold-tinted for selected
      ctx.strokeStyle = sel
        ? COLOR_UI_GOLD
        : d.body;
      ctx.lineWidth = sel ? 3 : 2;
      this._rrect(ctx, cx, cy, CARD_W, CARD_H, 8);
      ctx.stroke();

      // Pulsing glow for selected card
      if (sel) {
        const glowAlpha = 0.25 + 0.18 * Math.sin(frameCount * 0.15);
        ctx.fillStyle   = `${d.body}`;
        ctx.globalAlpha = glowAlpha;
        this._rrect(ctx, cx - 4, cy - 4, CARD_W + 8, CARD_H + 8, 10);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.restore();

      // Portrait (without the card's scale applied — we redraw portrait separately)
      const portraitH = CARD_H - 52;
      drawDriverPortrait(ctx, cx + 4, cy + 4, CARD_W - 8, portraitH, i);

      // Name
      ctx.save();
      ctx.font = `bold 13px sans-serif`;
      ctx.fillStyle   = sel ? COLOR_UI_GOLD : COLOR_UI_TEXT;
      ctx.textAlign   = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(d.name, cx + CARD_W / 2, cy + portraitH + 8);
      ctx.restore();

      // Country + flag
      const flagW = 32;
      const flagH = 18;
      drawFlag(ctx, cx + CARD_W / 2 - flagW / 2, cy + portraitH + 26, flagW, flagH, i);

      ctx.save();
      ctx.font = `11px sans-serif`;
      ctx.fillStyle    = COLOR_UI_YELLOW;
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(d.country, cx + CARD_W / 2, cy + portraitH + 48);
      ctx.restore();

      // Selected indicator number badge
      if (sel) {
        ctx.save();
        ctx.fillStyle   = COLOR_UI_GOLD;
        ctx.strokeStyle = '#664400';
        ctx.lineWidth   = 1;
        ctx.beginPath();
        ctx.arc(cx + CARD_W - 14, cy + 14, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle    = '#000000';
        ctx.font         = 'bold 12px monospace';
        ctx.textAlign    = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${i + 1}`, cx + CARD_W - 14, cy + 14);
        ctx.restore();
      }
    }

    // Bottom hint
    const hintAlpha = 0.6 + 0.4 * Math.sin(frameCount * 0.08);
    ctx.save();
    ctx.globalAlpha = hintAlpha;
    drawText(ctx,
      `Selected: ${DRIVER_COLORS[this.selectedDriver].name}  —  Press ENTER to race!`,
      SCREEN_W / 2, GRID_Y + GRID_H + 14, 13, COLOR_UI_TEXT, 'center');
    ctx.restore();

    // Scrolling info
    drawMarquee(
      ctx,
      `  DRIVER SELECT  >>>  ${DRIVER_COLORS.map(d => d.name + ' (' + d.country + ')').join('  |  ')}  >>>  `,
      frameCount,
    );
  }

  // -------------------------------------------------------------------------
  getSelectedDriver(): number {
    return this.selectedDriver;
  }

  // -------------------------------------------------------------------------
  private _nextState(mode: GameMode): GameState {
    if (mode === 'championship') {
      return GameState.PRE_RACE;
    }
    return GameState.TRACK_SELECT;
  }

  // -------------------------------------------------------------------------
  private _rrect(
    ctx: CanvasRenderingContext2D,
    x: number, y: number, w: number, h: number, r: number,
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }
}
