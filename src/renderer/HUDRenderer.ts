// HUDRenderer.ts
// Draws the in-race heads-up display: speedometer, position, lap counter,
// timer, turbo bar, cash counter, countdown, and mini race-position strip.

import { KartState } from '../physics/KartState';
import {
  SCREEN_W, SCREEN_H,
  NUM_LAPS,
  COLOR_UI_BG, COLOR_UI_PANEL, COLOR_UI_BORDER,
  COLOR_UI_TEXT, COLOR_UI_GOLD, COLOR_UI_GREEN,
  COLOR_UI_RED, COLOR_UI_YELLOW,
} from '../constants';
import { drawPixelText } from './ProceduralGraphics';

interface CashPopup {
  x: number;
  y: number;
  value: number;
  life: number;   // seconds remaining (starts at 1.5)
}

const POPUP_LIFETIME = 1.5;

export class HUDRenderer {
  private cashPopups: CashPopup[] = [];

  // -------------------------------------------------------------------------
  addCashPopup(x: number, y: number, value: number): void {
    this.cashPopups.push({ x, y, value, life: POPUP_LIFETIME });
  }

  // -------------------------------------------------------------------------
  update(dt: number): void {
    for (const p of this.cashPopups) {
      p.life -= dt;
      p.y    -= 30 * dt; // float upward
    }
    this.cashPopups = this.cashPopups.filter(p => p.life > 0);
  }

  // -------------------------------------------------------------------------
  draw(
    ctx: CanvasRenderingContext2D,
    kart: KartState,
    countdown: number,
    frameCount: number,
  ): void {
    ctx.save();

    this.drawSpeedometer(ctx, kart);
    this.drawPosition(ctx, kart);
    this.drawLapCounter(ctx, kart);
    this.drawTimer(ctx, kart);
    this.drawTurboBar(ctx, kart, frameCount);
    this.drawCashCounter(ctx, kart);
    this.drawCashPopups(ctx);
    this.drawMiniPositions(ctx, kart);

    if (countdown > 0 || (countdown > -0.5 && countdown <= 0)) {
      this.drawCountdown(ctx, countdown, frameCount);
    }

    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // Speedometer — semi-circular arc gauge bottom-right
  // -------------------------------------------------------------------------
  private drawSpeedometer(ctx: CanvasRenderingContext2D, kart: KartState): void {
    const cx  = SCREEN_W - 68;
    const cy  = SCREEN_H - 52;
    const R   = 55;

    // Background panel
    ctx.fillStyle = 'rgba(0,0,0,0.60)';
    ctx.beginPath();
    ctx.arc(cx, cy, R + 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = COLOR_UI_BORDER;
    ctx.lineWidth   = 2;
    ctx.stroke();

    // Arc track (grey)
    const arcStart = Math.PI * 0.75;   // bottom-left
    const arcEnd   = Math.PI * 2.25;   // bottom-right (270° sweep)
    ctx.strokeStyle = '#333355';
    ctx.lineWidth   = 8;
    ctx.lineCap     = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, R, arcStart, arcEnd);
    ctx.stroke();

    // Speed marks and labels
    const maxDisplay = 320;
    const ticks = [0, 50, 100, 150, 200, 250, 300];
    ctx.font      = `${Math.round(R * 0.18)}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const spd of ticks) {
      const frac   = spd / maxDisplay;
      const angle  = arcStart + frac * (arcEnd - arcStart);
      const cos    = Math.cos(angle);
      const sin    = Math.sin(angle);

      // Major tick
      ctx.strokeStyle = '#888888';
      ctx.lineWidth   = 2;
      ctx.beginPath();
      ctx.moveTo(cx + cos * (R - 9),  cy + sin * (R - 9));
      ctx.lineTo(cx + cos * (R + 2),  cy + sin * (R + 2));
      ctx.stroke();

      // Label (only at 0, 100, 200, 300 to avoid clutter)
      if (spd % 100 === 0) {
        ctx.fillStyle = '#aaaacc';
        ctx.fillText(String(spd), cx + cos * (R - 18), cy + sin * (R - 18));
      }
    }

    // Coloured arc fill up to current speed
    const speedClamped = Math.max(0, Math.min(kart.speed, maxDisplay));
    const frac   = speedClamped / maxDisplay;
    const needle = arcStart + frac * (arcEnd - arcStart);

    // Gradient arc colour (green → yellow → red)
    const arcGrad = ctx.createLinearGradient(cx - R, cy, cx + R, cy);
    arcGrad.addColorStop(0,    '#00cc44');
    arcGrad.addColorStop(0.55, '#ffcc00');
    arcGrad.addColorStop(1,    '#ff2200');

    ctx.strokeStyle = arcGrad;
    ctx.lineWidth   = 6;
    ctx.lineCap     = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, R, arcStart, needle);
    ctx.stroke();

    // Needle
    ctx.strokeStyle = '#ff2200';
    ctx.lineWidth   = 2.5;
    ctx.lineCap     = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(needle) * (R - 4), cy + Math.sin(needle) * (R - 4));
    ctx.stroke();

    // Centre hub
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();

    // Speed digits
    const speedInt = Math.round(speedClamped);
    ctx.fillStyle    = '#ffffff';
    ctx.font         = `bold ${Math.round(R * 0.38)}px monospace`;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(speedInt), cx, cy + 10);

    ctx.fillStyle    = '#aaaacc';
    ctx.font         = `${Math.round(R * 0.20)}px monospace`;
    ctx.fillText('MPH', cx, cy + 22);
  }

  // -------------------------------------------------------------------------
  // Position indicator — top-right
  // -------------------------------------------------------------------------
  private drawPosition(ctx: CanvasRenderingContext2D, kart: KartState): void {
    const x  = SCREEN_W - 8;
    const y  = 8;
    const pos = kart.racePosition;

    const colour = pos === 1 ? COLOR_UI_GOLD
                 : pos <= 4  ? COLOR_UI_GREEN
                 : pos <= 6  ? COLOR_UI_YELLOW
                 : COLOR_UI_RED;

    // Panel
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(SCREEN_W - 90, y, 82, 44);
    ctx.strokeStyle = colour;
    ctx.lineWidth   = 1.5;
    ctx.strokeRect(SCREEN_W - 90, y, 82, 44);

    ctx.fillStyle    = colour;
    ctx.font         = `bold 28px monospace`;
    ctx.textAlign    = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(`P${pos}`, x, y + 6);

    ctx.fillStyle = '#888888';
    ctx.font      = '13px monospace';
    ctx.fillText(`/ 8`, x, y + 28);
  }

  // -------------------------------------------------------------------------
  // Lap counter — top-center
  // -------------------------------------------------------------------------
  private drawLapCounter(ctx: CanvasRenderingContext2D, kart: KartState): void {
    const cx = SCREEN_W / 2;
    const y  = 8;
    const lapDisplay = Math.min(kart.lap, NUM_LAPS);

    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(cx - 60, y, 120, 36);
    ctx.strokeStyle = COLOR_UI_BORDER;
    ctx.lineWidth   = 1.5;
    ctx.strokeRect(cx - 60, y, 120, 36);

    ctx.fillStyle    = COLOR_UI_TEXT;
    ctx.font         = 'bold 14px monospace';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LAP', cx, y + 10);

    ctx.fillStyle = COLOR_UI_GOLD;
    ctx.font      = 'bold 20px monospace';
    ctx.fillText(`${lapDisplay} / ${NUM_LAPS}`, cx, y + 26);
  }

  // -------------------------------------------------------------------------
  // Timer — top-left
  // -------------------------------------------------------------------------
  private drawTimer(ctx: CanvasRenderingContext2D, kart: KartState): void {
    const x = 8;
    const y = 8;
    const t = kart.totalTime;

    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, y, 120, 52);
    ctx.strokeStyle = COLOR_UI_BORDER;
    ctx.lineWidth   = 1.5;
    ctx.strokeRect(x, y, 120, 52);

    ctx.fillStyle    = '#aaaacc';
    ctx.font         = '11px monospace';
    ctx.textAlign    = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('TIME', x + 6, y + 4);

    ctx.fillStyle = COLOR_UI_TEXT;
    ctx.font      = 'bold 18px monospace';
    ctx.fillText(formatTime(t), x + 6, y + 18);

    // Best lap
    ctx.fillStyle = '#aaaacc';
    ctx.font      = '10px monospace';
    ctx.fillText('BEST LAP', x + 6, y + 38);
    ctx.fillStyle = COLOR_UI_GOLD;
    ctx.font      = '11px monospace';
    ctx.fillText(
      kart.bestLapTime === Infinity ? '--:--.-' : formatTime(kart.bestLapTime),
      x + 6, y + 48,
    );
  }

  // -------------------------------------------------------------------------
  // Turbo bar — bottom-center
  // -------------------------------------------------------------------------
  private drawTurboBar(
    ctx: CanvasRenderingContext2D,
    kart: KartState,
    frameCount: number,
  ): void {
    const panelW = 180;
    const panelH =  52;
    const px     = (SCREEN_W - panelW) / 2;
    const py     = SCREEN_H - panelH - 6;

    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(px, py, panelW, panelH);

    const borderColor = kart.turboActive
      ? `rgba(0,240,255,${0.7 + 0.3 * Math.sin(frameCount * 0.3)})`
      : COLOR_UI_BORDER;
    ctx.strokeStyle = borderColor;
    ctx.lineWidth   = 1.5;
    ctx.strokeRect(px, py, panelW, panelH);

    // "TURBO" label
    ctx.fillStyle    = kart.turboActive ? '#00eeff' : '#aaaacc';
    ctx.font         = 'bold 11px monospace';
    ctx.textAlign    = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('TURBO', px + 6, py + 4);

    // Turbo charge bar (shows turboTimeLeft when active)
    if (kart.turboActive) {
      const barW = panelW - 12;
      const frac = kart.turboTimeLeft > 0 ? Math.min(1, kart.turboTimeLeft / 5) : 0;
      ctx.fillStyle = '#113333';
      ctx.fillRect(px + 6, py + 18, barW, 10);
      const glow = ctx.createLinearGradient(px + 6, 0, px + 6 + barW * frac, 0);
      glow.addColorStop(0, '#00ffff');
      glow.addColorStop(1, '#00aaff');
      ctx.fillStyle = glow;
      ctx.fillRect(px + 6, py + 18, barW * frac, 10);
    }

    // Turbo count icons (rockets / blocks)
    const maxTurbo = 5;
    const iconW    = 24;
    const iconH    = 14;
    const iconGap  = 4;
    const totalIconW = maxTurbo * (iconW + iconGap) - iconGap;
    let ix = px + (panelW - totalIconW) / 2;
    const iy = py + 32;

    for (let t = 0; t < maxTurbo; t++) {
      const filled = t < kart.turboPower;
      ctx.fillStyle = filled
        ? (kart.turboActive ? '#00ffff' : '#0088ff')
        : '#112233';
      ctx.strokeStyle = '#0055aa';
      ctx.lineWidth   = 1;
      ctx.beginPath();
      // Rocket/diamond shape
      ctx.moveTo(ix + iconW / 2, iy);
      ctx.lineTo(ix + iconW,     iy + iconH * 0.6);
      ctx.lineTo(ix + iconW * 0.75, iy + iconH);
      ctx.lineTo(ix + iconW * 0.25, iy + iconH);
      ctx.lineTo(ix,             iy + iconH * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (filled && kart.turboActive) {
        // Glow pulse
        const alpha = 0.3 + 0.4 * Math.sin(frameCount * 0.35 + t * 0.8);
        ctx.fillStyle = `rgba(0,255,255,${alpha.toFixed(2)})`;
        ctx.fill();
      }

      ix += iconW + iconGap;
    }

    // Oil slick count (below turbo row, right-aligned)
    if (kart.oilCount > 0) {
      ctx.fillStyle    = '#ff8800';
      ctx.font         = 'bold 11px monospace';
      ctx.textAlign    = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`OIL x${kart.oilCount}`, px + panelW - 6, py + panelH - 2);
    }
  }

  // -------------------------------------------------------------------------
  // Cash counter — bottom-left
  // -------------------------------------------------------------------------
  private drawCashCounter(ctx: CanvasRenderingContext2D, kart: KartState): void {
    const x = 8;
    const y = SCREEN_H - 58;

    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, y, 120, 50);
    ctx.strokeStyle = '#446644';
    ctx.lineWidth   = 1.5;
    ctx.strokeRect(x, y, 120, 50);

    ctx.fillStyle    = '#aaccaa';
    ctx.font         = '11px monospace';
    ctx.textAlign    = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('CASH', x + 6, y + 4);

    ctx.fillStyle = COLOR_UI_GREEN;
    ctx.font      = 'bold 18px monospace';
    ctx.fillText(`$${kart.raceCash}`, x + 6, y + 18);

    // Total cash
    ctx.fillStyle = '#778877';
    ctx.font      = '11px monospace';
    ctx.fillText(`TOTAL: $${kart.cash}`, x + 6, y + 38);
  }

  // -------------------------------------------------------------------------
  // Cash pickup popups
  // -------------------------------------------------------------------------
  private drawCashPopups(ctx: CanvasRenderingContext2D): void {
    for (const p of this.cashPopups) {
      const alpha = Math.min(1, p.life / POPUP_LIFETIME * 2);
      ctx.globalAlpha = alpha;
      ctx.fillStyle   = COLOR_UI_GOLD;
      ctx.font        = 'bold 20px monospace';
      ctx.textAlign   = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`+$${p.value}`, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }

  // -------------------------------------------------------------------------
  // Mini position strip — right edge, vertical bar showing all 8 racer positions
  // -------------------------------------------------------------------------
  private drawMiniPositions(ctx: CanvasRenderingContext2D, kart: KartState): void {
    const barX = SCREEN_W - 16;
    const barY = 60;
    const barH = SCREEN_H - 160;
    const barW = 8;

    ctx.fillStyle = 'rgba(0,0,0,0.50)';
    ctx.fillRect(barX - 2, barY, barW + 4, barH);
    ctx.strokeStyle = COLOR_UI_BORDER;
    ctx.lineWidth   = 1;
    ctx.strokeRect(barX - 2, barY, barW + 4, barH);

    // Draw 8 position dots.
    // We don't have all kart states here, so we approximate with racePosition:
    // player dot + 7 AI approximations based on player's position.
    const totalRacers = 8;
    for (let rank = 1; rank <= totalRacers; rank++) {
      // Map rank to bar position (rank 1 = top)
      const frac   = (rank - 1) / (totalRacers - 1);
      const dotY   = barY + frac * barH;
      const isPlayer = rank === kart.racePosition;

      ctx.fillStyle = isPlayer ? COLOR_UI_GREEN : '#334455';
      ctx.beginPath();
      ctx.arc(barX + barW / 2, dotY, isPlayer ? 5 : 3, 0, Math.PI * 2);
      ctx.fill();
      if (isPlayer) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth   = 1;
        ctx.stroke();
      }
    }
  }

  // -------------------------------------------------------------------------
  // Countdown display — center screen
  // -------------------------------------------------------------------------
  private drawCountdown(
    ctx: CanvasRenderingContext2D,
    countdown: number,
    frameCount: number,
  ): void {
    let text  = '';
    let color = '#ffffff';

    if (countdown >= 3) {
      text  = '3';
      color = COLOR_UI_RED;
    } else if (countdown >= 2) {
      text  = '2';
      color = COLOR_UI_YELLOW;
    } else if (countdown >= 1) {
      text  = '1';
      color = COLOR_UI_GREEN;
    } else {
      text  = 'GO!';
      color = COLOR_UI_GOLD;
    }

    // Pulsing scale
    const pulse = 1 + 0.08 * Math.sin(frameCount * 0.4);

    ctx.save();
    ctx.translate(SCREEN_W / 2, SCREEN_H / 2 - 30);
    ctx.scale(pulse, pulse);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.font      = 'bold 96px monospace';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 4, 4);

    // Glow
    ctx.shadowBlur  = 30;
    ctx.shadowColor = color;
    ctx.fillStyle   = color;
    ctx.fillText(text, 0, 0);
    ctx.shadowBlur  = 0;

    // Outline
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth   = 4;
    ctx.strokeText(text, 0, 0);

    // Pixel-art style label below
    if (text === 'GO!') {
      ctx.fillStyle = '#ffffff';
      ctx.font      = 'bold 22px monospace';
      ctx.fillText('RACE START!', 0, 60);
    }

    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return '--:--.--';
  const m   = Math.floor(seconds / 60);
  const s   = Math.floor(seconds % 60);
  const cs  = Math.floor((seconds - Math.floor(seconds)) * 100);
  return `${m}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

// Keep COLOR_UI_PANEL in scope (used to avoid TS unused-import warning)
const _unusedPanel = COLOR_UI_PANEL;
const _unusedBg    = COLOR_UI_BG;
void _unusedPanel;
void _unusedBg;
