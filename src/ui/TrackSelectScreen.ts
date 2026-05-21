import { GameState } from '../engine/StateMachine';
import { InputState } from '../engine/InputManager';
import { TRACKS } from '../track/TrackData';
import {
  drawPanel, drawText, drawProgressBar, drawMarquee,
} from './UIRenderer';
import {
  SCREEN_W, SCREEN_H,
  COLOR_UI_BG, COLOR_UI_BORDER,
  COLOR_UI_TEXT, COLOR_UI_GOLD, COLOR_UI_YELLOW, COLOR_UI_GREEN,
} from '../constants';

// ---------------------------------------------------------------------------
// Grid layout for 16 tracks in 4×4
// ---------------------------------------------------------------------------
const GRID_COLS    = 4;
const GRID_ROWS    = 4;
const CELL_W       = 148;
const CELL_H       = 78;
const GAP          = 8;
const GRID_W       = GRID_COLS * CELL_W + (GRID_COLS - 1) * GAP;
const GRID_H       = GRID_ROWS * CELL_H + (GRID_ROWS - 1) * GAP;
const GRID_X       = 14;
const GRID_Y       = 72;

const PREVIEW_X    = GRID_X + GRID_W + 14;
const PREVIEW_Y    = GRID_Y;
const PREVIEW_W    = SCREEN_W - PREVIEW_X - 10;
const PREVIEW_H    = GRID_H;

// Surface display colors
const SURFACE_COLORS: Record<string, string> = {
  asphalt: '#555555',
  stone:   '#8a8a6a',
  clay:    '#cc7755',
  grass:   '#44aa44',
  sand:    '#ddcc66',
  ice:     '#aaddff',
};

const SURFACE_DESC: Record<string, string> = {
  asphalt: 'Fast tarmac — full grip',
  stone:   'Cobblestones — reduced grip',
  clay:    'Dusty clay — slippery bends',
  grass:   'Grass circuit — low traction',
  sand:    'Sandy desert — heavy drag',
  ice:     'Frozen surface — extreme slip',
};

// ---------------------------------------------------------------------------
// TrackSelectScreen
// ---------------------------------------------------------------------------
export class TrackSelectScreen {
  private selectedTrack: number = 0;
  private navCooldown:   number = 0;

  // -------------------------------------------------------------------------
  update(dt: number, input: InputState): GameState | null {
    this.navCooldown = Math.max(0, this.navCooldown - dt);

    const tryMove = (dir: 'left' | 'right' | 'up' | 'down', jp: boolean): void => {
      if (jp || this.navCooldown <= 0) {
        const col  = this.selectedTrack % GRID_COLS;
        const row  = Math.floor(this.selectedTrack / GRID_COLS);
        let nc = col, nr = row;
        if (dir === 'left')  nc = (nc - 1 + GRID_COLS) % GRID_COLS;
        if (dir === 'right') nc = (nc + 1) % GRID_COLS;
        if (dir === 'up')    nr = (nr - 1 + GRID_ROWS) % GRID_ROWS;
        if (dir === 'down')  nr = (nr + 1) % GRID_ROWS;
        const next = Math.min(nr * GRID_COLS + nc, TRACKS.length - 1);
        if (next !== this.selectedTrack) {
          this.selectedTrack = next;
          if (!jp) this.navCooldown = 0.18;
        }
      }
    };

    if (input.menuLeftJP  || (input.menuLeft  && this.navCooldown <= 0)) tryMove('left',  input.menuLeftJP);
    if (input.menuRightJP || (input.menuRight && this.navCooldown <= 0)) tryMove('right', input.menuRightJP);
    if (input.menuUpJP    || (input.menuUp    && this.navCooldown <= 0)) tryMove('up',    input.menuUpJP);
    if (input.menuDownJP  || (input.menuDown  && this.navCooldown <= 0)) tryMove('down',  input.menuDownJP);

    if (input.menuConfirmJP || input.touchConfirmJP) {
      return GameState.PRE_RACE;
    }

    if (input.menuBackJP) {
      return GameState.DRIVER_SELECT;
    }

    return null;
  }

  // -------------------------------------------------------------------------
  draw(ctx: CanvasRenderingContext2D, frameCount: number): void {
    // Background
    ctx.fillStyle = COLOR_UI_BG;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

    // Header
    drawPanel(ctx, 10, 6, SCREEN_W - 20, 58, undefined, 0.9);
    drawText(ctx, 'SELECT TRACK', SCREEN_W / 2, 16, 20, COLOR_UI_GOLD, 'center', 'bold monospace');
    drawText(ctx, `Track ${this.selectedTrack + 1} of ${TRACKS.length}  •  Arrow keys to browse  •  ENTER to race`,
      SCREEN_W / 2, 40, 11, '#8888aa', 'center');

    // Track grid
    for (let i = 0; i < TRACKS.length; i++) {
      const col   = i % GRID_COLS;
      const row   = Math.floor(i / GRID_COLS);
      const cx    = GRID_X + col * (CELL_W + GAP);
      const cy    = GRID_Y + row * (CELL_H + GAP);
      const track = TRACKS[i];
      const sel   = i === this.selectedTrack;

      this._drawTrackCell(ctx, cx, cy, CELL_W, CELL_H, i, sel, frameCount);
      void track;
    }

    // Preview panel
    this._drawPreview(ctx, frameCount);

    // Bottom marquee
    drawMarquee(ctx,
      `  TRACK SELECT  >>>  ${TRACKS.map(t => `${t.name} (${t.city})`).join('  |  ')}  >>>  `,
      frameCount);
  }

  // -------------------------------------------------------------------------
  getSelectedTrack(): number {
    return this.selectedTrack;
  }

  // -------------------------------------------------------------------------
  private _drawTrackCell(
    ctx: CanvasRenderingContext2D,
    x: number, y: number, w: number, h: number,
    index: number,
    selected: boolean,
    frameCount: number,
  ): void {
    const track  = TRACKS[index];
    const surfColor = SURFACE_COLORS[track.surface] ?? '#888888';

    ctx.save();

    // Shadow
    ctx.shadowColor   = selected ? `${surfColor}cc` : 'rgba(0,0,0,0.4)';
    ctx.shadowBlur    = selected ? 12 : 4;

    // Background
    ctx.fillStyle = selected ? '#181838' : '#0f0f28';
    this._rrect(ctx, x, y, w, h, 6);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Surface color strip on the left
    ctx.fillStyle = surfColor;
    this._rrectLeft(ctx, x, y, 6, h, 6);
    ctx.fill();

    // Border
    ctx.strokeStyle = selected ? COLOR_UI_GOLD : COLOR_UI_BORDER;
    ctx.lineWidth   = selected ? 2.5 : 1.5;
    this._rrect(ctx, x, y, w, h, 6);
    ctx.stroke();

    // Pulsing glow for selected
    if (selected) {
      const a = 0.15 + 0.1 * Math.sin(frameCount * 0.13);
      ctx.globalAlpha = a;
      ctx.fillStyle   = COLOR_UI_GOLD;
      this._rrect(ctx, x - 3, y - 3, w + 6, h + 6, 8);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.restore();

    // Track number badge
    ctx.save();
    ctx.fillStyle    = selected ? COLOR_UI_GOLD : surfColor;
    ctx.font         = `bold 11px monospace`;
    ctx.textAlign    = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`#${index + 1}`, x + 12, y + 5);
    ctx.restore();

    // Track name
    ctx.save();
    ctx.font         = `bold 12px sans-serif`;
    ctx.fillStyle    = selected ? COLOR_UI_GOLD : COLOR_UI_TEXT;
    ctx.textAlign    = 'left';
    ctx.textBaseline = 'top';
    // Truncate long names
    const name = track.name.length > 16 ? track.name.slice(0, 15) + '…' : track.name;
    ctx.fillText(name, x + 12, y + 18);
    ctx.restore();

    // City
    ctx.save();
    ctx.font         = `11px sans-serif`;
    ctx.fillStyle    = selected ? '#cccc88' : '#888899';
    ctx.textAlign    = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(track.city, x + 12, y + 34);
    ctx.restore();

    // Flag emoji + surface indicator
    ctx.save();
    ctx.font         = `14px serif`;
    ctx.textAlign    = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(track.flag, x + w - 6, y + h - 4);
    ctx.restore();

    // Surface mini-bar
    ctx.save();
    ctx.fillStyle    = surfColor;
    ctx.globalAlpha  = 0.9;
    ctx.font         = `9px monospace`;
    ctx.textAlign    = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(track.surface.toUpperCase(), x + 12, y + h - 5);
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  private _drawPreview(ctx: CanvasRenderingContext2D, frameCount: number): void {
    const track = TRACKS[this.selectedTrack];
    const px    = PREVIEW_X;
    const py    = PREVIEW_Y;
    const pw    = PREVIEW_W;
    const ph    = PREVIEW_H;

    drawPanel(ctx, px, py, pw, ph, 'TRACK DETAILS');

    const surfColor = SURFACE_COLORS[track.surface] ?? '#888888';
    const baseY  = py + 30;
    const lineH  = 26;
    let   row    = 0;

    const kv = (label: string, value: string, valueColor?: string): void => {
      const ry = baseY + row * lineH;
      drawText(ctx, label, px + 10, ry, 11, '#9999bb', 'left');
      drawText(ctx, value, px + pw - 10, ry, 12,
        valueColor ?? COLOR_UI_TEXT, 'right');
      row++;
    };

    // Track name heading
    drawText(ctx, track.name, px + pw / 2, baseY, 16, COLOR_UI_GOLD, 'center', 'bold sans-serif');
    row++;

    kv('City',    track.city);
    kv('Country', `${track.flag} ${track.country}`);

    // Divider
    ctx.fillStyle = COLOR_UI_BORDER;
    ctx.fillRect(px + 10, baseY + row * lineH, pw - 20, 1);
    row++;

    kv('Surface', track.surface.toUpperCase(), surfColor);
    kv('Laps',    `${track.laps}`);
    kv('Time',    track.sky.timeOfDay.toUpperCase(),
      track.sky.timeOfDay === 'night' ? '#8888ff'
        : track.sky.timeOfDay === 'dusk' ? '#ffaa44'
        : COLOR_UI_YELLOW);

    // Divider
    ctx.fillStyle = COLOR_UI_BORDER;
    ctx.fillRect(px + 10, baseY + row * lineH, pw - 20, 1);
    row++;

    // Description
    const desc = SURFACE_DESC[track.surface] ?? '';
    // Word-wrap at ~20 chars
    const words = desc.split(' ');
    let line = '';
    for (const word of words) {
      if ((line + word).length > 20) {
        drawText(ctx, line.trim(), px + 10, baseY + row * lineH, 11, '#9999cc', 'left');
        row++;
        line = word + ' ';
      } else {
        line += word + ' ';
      }
    }
    if (line.trim()) {
      drawText(ctx, line.trim(), px + 10, baseY + row * lineH, 11, '#9999cc', 'left');
      row++;
    }

    // Divider
    ctx.fillStyle = COLOR_UI_BORDER;
    ctx.fillRect(px + 10, baseY + row * lineH, pw - 20, 1);
    row++;

    // Sky / environment
    kv('Sky', track.sky.hasCity ? 'City' : track.sky.hasMountains ? 'Mountains' : 'Open');
    kv('Cash pickups', `${track.cashPickups}/lap`);

    // Surface grip bar
    const gripVals: Record<string, number> = {
      asphalt: 1.0, stone: 0.9, clay: 0.8, grass: 0.68, sand: 0.55, ice: 0.35,
    };
    const grip = gripVals[track.surface] ?? 0.7;
    const barY = baseY + row * lineH + 4;
    drawText(ctx, 'Grip level', px + 10, barY, 11, '#9999bb', 'left');
    row++;
    drawProgressBar(ctx, px + 10, baseY + row * lineH - 2, pw - 20, 14, grip, 1.0, surfColor);
    row++;

    // Sky colour swatch
    const swatchY = baseY + row * lineH;
    drawText(ctx, 'Horizon', px + 10, swatchY, 11, '#9999bb', 'left');
    const swatchX = px + pw - 38;
    const swatchH = 14;
    const swatchW = 28;
    const skyGrad = ctx.createLinearGradient(swatchX, swatchY, swatchX + swatchW, swatchY);
    skyGrad.addColorStop(0, track.sky.topColor);
    skyGrad.addColorStop(1, track.sky.bottomColor);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(swatchX, swatchY, swatchW, swatchH);
    ctx.strokeStyle = COLOR_UI_BORDER;
    ctx.lineWidth   = 1;
    ctx.strokeRect(swatchX, swatchY, swatchW, swatchH);
    row++;

    // Animated selection prompt
    row++;
    const promptAlpha = 0.6 + 0.4 * Math.sin(frameCount * 0.1);
    ctx.save();
    ctx.globalAlpha = promptAlpha;
    drawText(ctx, '>>> ENTER to race! <<<',
      px + pw / 2, baseY + row * lineH, 13, COLOR_UI_GREEN, 'center', 'bold monospace');
    ctx.restore();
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

  /** Rounded rect with only the left two corners rounded */
  private _rrectLeft(
    ctx: CanvasRenderingContext2D,
    x: number, y: number, w: number, h: number, r: number,
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }
}
