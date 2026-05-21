import { GameState } from '../engine/StateMachine';
import { InputState } from '../engine/InputManager';
import { DriverStanding } from '../game/ChampionshipManager';
import { DRIVER_COLORS, drawFlag } from '../renderer/ProceduralGraphics';
import { TRACKS } from '../track/TrackData';
import {
  drawPanel, drawText, drawTrophy, drawProgressBar, drawMarquee,
} from './UIRenderer';
import {
  SCREEN_W, SCREEN_H,
  COLOR_UI_BG, COLOR_UI_BORDER,
  COLOR_UI_TEXT, COLOR_UI_GOLD, COLOR_UI_GREEN,
  COLOR_UI_RED, COLOR_UI_YELLOW,
  CHAMPIONSHIP_POINTS,
} from '../constants';

// ---------------------------------------------------------------------------
// ChampionshipTable
// ---------------------------------------------------------------------------
export class ChampionshipTable {
  private animTimer:         number  = 0;
  private standings:         DriverStanding[] = [];
  private currentTrack:      number  = 0;
  private playerDriverIndex: number  = 0;

  // Entry animation — rows slide in one by one
  private revealCount: number = 0;
  private revealTimer: number = 0;
  private static readonly REVEAL_INTERVAL = 0.12;

  // -------------------------------------------------------------------------
  init(standings: DriverStanding[], currentTrack: number, playerDriverIndex: number): void {
    this.standings         = standings;
    this.currentTrack      = currentTrack;
    this.playerDriverIndex = playerDriverIndex;
    this.animTimer         = 0;
    this.revealCount       = 0;
    this.revealTimer       = 0;
  }

  // -------------------------------------------------------------------------
  update(dt: number, input: InputState): GameState | null {
    this.animTimer   += dt;
    this.revealTimer += dt;

    if (this.revealTimer >= ChampionshipTable.REVEAL_INTERVAL && this.revealCount < this.standings.length) {
      this.revealCount++;
      this.revealTimer = 0;
    }

    if (input.menuConfirmJP || input.touchConfirmJP) {
      // Skip animation
      if (this.revealCount < this.standings.length) {
        this.revealCount = this.standings.length;
        return null;
      }
      return GameState.PRE_RACE;
    }

    return null;
  }

  // -------------------------------------------------------------------------
  draw(ctx: CanvasRenderingContext2D, frameCount: number): void {
    // Background
    ctx.fillStyle = COLOR_UI_BG;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

    // Subtle horizontal lines
    for (let gy = 0; gy < SCREEN_H; gy += 30) {
      ctx.fillStyle = 'rgba(68,68,170,0.05)';
      ctx.fillRect(0, gy, SCREEN_W, 1);
    }

    // Header
    const raceNum  = this.currentTrack + 1;
    const totalRaces = TRACKS.length;

    drawPanel(ctx, 10, 8, SCREEN_W - 20, 62, undefined, 0.95);
    drawText(ctx, 'CHAMPIONSHIP STANDINGS',
      SCREEN_W / 2, 16, 20, COLOR_UI_GOLD, 'center', 'bold monospace');
    drawText(ctx, `Race ${raceNum} of ${totalRaces} complete`,
      SCREEN_W / 2, 42, 13, '#9999cc', 'center');

    // Track progress bar
    const barX = 20;
    const barY = 54;
    const barW = SCREEN_W - 40;
    const barH = 10;
    drawProgressBar(ctx, barX, barY, barW, barH, raceNum, totalRaces, COLOR_UI_GOLD);

    // Individual track completed markers
    for (let t = 0; t < totalRaces; t++) {
      const tx = barX + (t / totalRaces) * barW + barW / totalRaces / 2;
      const done = t < raceNum;
      ctx.beginPath();
      ctx.arc(tx, barY + barH / 2, 3, 0, Math.PI * 2);
      ctx.fillStyle = done ? COLOR_UI_GOLD : '#333366';
      ctx.fill();
    }

    // Standings table
    const tableX = 20;
    const tableY = 78;
    const tableW = SCREEN_W - 240;
    const rowH   = 46;

    // Column headers
    drawPanel(ctx, tableX, tableY, tableW, 26, undefined, 0.7);
    const cols = this._colPositions(tableX, tableW);

    ctx.save();
    ctx.font         = 'bold 11px monospace';
    ctx.fillStyle    = '#8888bb';
    ctx.textBaseline = 'middle';
    ctx.textAlign    = 'center'; ctx.fillText('POS',    cols.pos,    tableY + 13);
    ctx.textAlign    = 'left';   ctx.fillText('DRIVER', cols.driver, tableY + 13);
    ctx.textAlign    = 'center'; ctx.fillText('PTS',    cols.points, tableY + 13);
    ctx.textAlign    = 'center'; ctx.fillText('W',      cols.wins,   tableY + 13);
    ctx.textAlign    = 'right';  ctx.fillText('LAST 3', cols.recent, tableY + 13);
    ctx.restore();

    for (let i = 0; i < this.standings.length; i++) {
      if (i >= this.revealCount) break;

      const s       = this.standings[i];
      const pos     = i + 1;
      const ry      = tableY + 26 + i * rowH;
      const isPlayer = s.driverIndex === this.playerDriverIndex;

      // Slide-in
      const elapsed = Math.min(1, (this.animTimer - i * ChampionshipTable.REVEAL_INTERVAL) / 0.25);
      const slideX  = (1 - this._easeOut(elapsed)) * 400;

      ctx.save();
      ctx.translate(slideX, 0);

      // Row background
      if (isPlayer) {
        const grad = ctx.createLinearGradient(tableX, ry, tableX + tableW, ry);
        grad.addColorStop(0,   'rgba(255,215,0,0.22)');
        grad.addColorStop(0.6, 'rgba(255,215,0,0.10)');
        grad.addColorStop(1,   'rgba(255,215,0,0.03)');
        ctx.fillStyle = grad;
        ctx.fillRect(tableX, ry, tableW, rowH - 2);
        ctx.fillStyle = COLOR_UI_GOLD;
        ctx.fillRect(tableX, ry, 4, rowH - 2);
      } else {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(tableX, ry, tableW, rowH - 2);
      }

      const rowMid = ry + rowH / 2 - 1;
      const d      = DRIVER_COLORS[s.driverIndex];

      // Position badge
      if (pos <= 3) {
        drawTrophy(ctx, cols.pos - 18, rowMid - 10, 12, pos === 1);
      }
      ctx.font         = `bold ${pos <= 3 ? 18 : 16}px monospace`;
      ctx.fillStyle    = pos === 1 ? COLOR_UI_GOLD
        : pos === 2 ? '#c0c0c0'
        : pos === 3 ? '#cd7f32'
        : isPlayer ? COLOR_UI_YELLOW
        : COLOR_UI_TEXT;
      ctx.textBaseline = 'middle';
      ctx.textAlign    = 'center';
      ctx.fillText(`${pos}`, cols.pos, rowMid);

      // Driver name + flag
      const flagW = 22;
      const flagH = 14;
      drawFlag(ctx, cols.driver, rowMid - flagH / 2, flagW, flagH, s.driverIndex);
      ctx.font         = `bold 13px sans-serif`;
      ctx.textAlign    = 'left';
      ctx.fillStyle    = isPlayer ? COLOR_UI_GOLD : COLOR_UI_TEXT;
      ctx.fillText(d.name, cols.driver + flagW + 6, rowMid - 6);
      ctx.font         = `11px sans-serif`;
      ctx.fillStyle    = '#9999aa';
      ctx.fillText(d.country, cols.driver + flagW + 6, rowMid + 8);

      // Points (animated pulse for leader)
      ctx.font         = `bold ${pos === 1 ? 18 : 15}px monospace`;
      ctx.textAlign    = 'center';
      if (pos === 1) {
        const pulse = 1 + 0.06 * Math.sin(frameCount * 0.15);
        ctx.save();
        ctx.translate(cols.points, rowMid);
        ctx.scale(pulse, pulse);
        ctx.fillStyle    = COLOR_UI_GOLD;
        ctx.fillText(`${s.totalPoints}`, 0, 0);
        ctx.restore();
      } else {
        ctx.fillStyle = isPlayer ? COLOR_UI_YELLOW : COLOR_UI_TEXT;
        ctx.fillText(`${s.totalPoints}`, cols.points, rowMid);
      }

      // Wins
      ctx.font         = `14px monospace`;
      ctx.fillStyle    = s.wins > 0 ? COLOR_UI_GOLD : '#666688';
      ctx.fillText(s.wins > 0 ? `★${s.wins}` : '-', cols.wins, rowMid);

      // Recent 3 positions (mini pips)
      const recent = s.positions.slice(-3);
      const pipW   = 20;
      let   pipX   = cols.recent - (recent.length - 1) * (pipW + 2);
      for (const finPos of recent) {
        const pipColor = finPos === 1 ? COLOR_UI_GOLD
          : finPos <= 3 ? '#cd7f32'
          : finPos === 8 ? COLOR_UI_RED
          : '#8888aa';
        ctx.fillStyle    = pipColor;
        ctx.font         = 'bold 11px monospace';
        ctx.textAlign    = 'center';
        ctx.fillText(`${finPos}`, pipX, rowMid);
        pipX += pipW + 2;
      }
      if (recent.length === 0) {
        ctx.font         = '11px monospace';
        ctx.fillStyle    = '#555577';
        ctx.textAlign    = 'right';
        ctx.fillText('—', cols.recent, rowMid);
      }

      ctx.restore();
    }

    // Right panel: next race info
    this._drawNextRacePanel(ctx, tableX + tableW + 14, tableY, SCREEN_W - tableX - tableW - 24, frameCount);

    // Point system legend
    const legendY = tableY + 26 + this.standings.length * rowH + 8;
    this._drawPointsLegend(ctx, tableX, legendY, tableW, frameCount);

    // Marquee
    drawMarquee(ctx,
      `  CHAMPIONSHIP  >>>  Race ${raceNum}/${totalRaces} complete  >>>  Leading: ${
        this.standings[0] ? DRIVER_COLORS[this.standings[0].driverIndex].name : '?'
      } with ${this.standings[0]?.totalPoints ?? 0} pts  >>>  `,
      frameCount);
  }

  // -------------------------------------------------------------------------
  private _drawNextRacePanel(
    ctx: CanvasRenderingContext2D,
    x: number, y: number, w: number,
    frameCount: number,
  ): void {
    const nextIdx   = Math.min(this.currentTrack, TRACKS.length - 1);
    const nextTrack = TRACKS[nextIdx];
    const panelH    = 220;

    drawPanel(ctx, x, y, w, panelH, 'NEXT RACE');

    const mx = x + w / 2;

    // Track name
    drawText(ctx, nextTrack.name,  mx, y + 36, 14, COLOR_UI_GOLD,  'center', 'bold sans-serif');
    drawText(ctx, nextTrack.city,  mx, y + 56, 12, COLOR_UI_TEXT,  'center');
    drawText(ctx, `${nextTrack.flag} ${nextTrack.country}`, mx, y + 74, 14, '#cccc88', 'center');

    // Surface swatch
    const surfColors: Record<string, string> = {
      asphalt: '#555', stone: '#8a8', clay: '#c75', grass: '#4a4', sand: '#dc6', ice: '#adf',
    };
    const sc = surfColors[nextTrack.surface] ?? '#888';
    ctx.fillStyle    = sc;
    ctx.fillRect(x + 10, y + 92, w - 20, 6);

    drawText(ctx, nextTrack.surface.toUpperCase(), mx, y + 106, 11, sc, 'center');

    // Laps
    drawText(ctx, `${nextTrack.laps} Laps`, mx, y + 124, 12, '#9999cc', 'center');

    // Time of day
    const tod = nextTrack.sky.timeOfDay;
    const todColor = tod === 'night' ? '#8888ff' : tod === 'dusk' ? '#ffaa44' : COLOR_UI_YELLOW;
    drawText(ctx, tod.toUpperCase(), mx, y + 142, 12, todColor, 'center');

    // Sky preview strip
    const skyGrad = ctx.createLinearGradient(x + 10, y + 156, x + 10, y + 178);
    skyGrad.addColorStop(0, nextTrack.sky.topColor);
    skyGrad.addColorStop(0.5, nextTrack.sky.midColor);
    skyGrad.addColorStop(1, nextTrack.sky.bottomColor);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(x + 10, y + 156, w - 20, 22);
    ctx.strokeStyle = COLOR_UI_BORDER;
    ctx.lineWidth   = 1;
    ctx.strokeRect(x + 10, y + 156, w - 20, 22);

    // Animated prompt
    const a = 0.6 + 0.4 * Math.sin(frameCount * 0.1);
    ctx.save();
    ctx.globalAlpha = a;
    drawText(ctx, 'ENTER to race!', mx, y + 196, 14, COLOR_UI_GREEN, 'center', 'bold monospace');
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  private _drawPointsLegend(
    ctx: CanvasRenderingContext2D,
    x: number, y: number, w: number,
    _frameCount: number,
  ): void {
    const h = 36;
    drawPanel(ctx, x, y, w, h, undefined, 0.7);

    drawText(ctx, 'Points:', x + 10, y + 10, 11, '#8888aa', 'left');

    const posLabels = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
    const colW      = (w - 70) / CHAMPIONSHIP_POINTS.length;

    for (let i = 0; i < CHAMPIONSHIP_POINTS.length; i++) {
      const px = x + 60 + i * colW + colW / 2;
      drawText(ctx, posLabels[i], px, y + 6,  10, '#666688', 'center');
      drawText(ctx, `${CHAMPIONSHIP_POINTS[i]}`, px, y + 20, 12, COLOR_UI_GOLD, 'center', 'bold monospace');
    }
  }

  // -------------------------------------------------------------------------
  private _colPositions(tableX: number, tableW: number) {
    return {
      pos:    tableX + 30,
      driver: tableX + 62,
      points: tableX + tableW - 200,
      wins:   tableX + tableW - 130,
      recent: tableX + tableW - 20,
    };
  }

  // -------------------------------------------------------------------------
  private _easeOut(t: number): number {
    return 1 - Math.pow(1 - Math.min(1, t), 3);
  }
}
