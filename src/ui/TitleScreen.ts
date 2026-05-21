import { GameState, GameMode } from '../engine/StateMachine';
import { InputState } from '../engine/InputManager';
import {
  drawPixelText, drawKart, DRIVER_COLORS,
} from '../renderer/ProceduralGraphics';
import {
  drawPanel, drawButton, drawText, drawMarquee,
} from './UIRenderer';
import {
  SCREEN_W, SCREEN_H,
  COLOR_UI_BG, COLOR_UI_PANEL, COLOR_UI_BORDER,
  COLOR_UI_TEXT, COLOR_UI_GOLD, COLOR_UI_YELLOW,
} from '../constants';

// ---------------------------------------------------------------------------
// Menu option descriptors
// ---------------------------------------------------------------------------
const OPTIONS: { label: string; sublabel: string }[] = [
  { label: 'ARCADE RACE',   sublabel: 'Finish top 3 to advance' },
  { label: 'CHAMPIONSHIP',  sublabel: 'Full 16-race season'     },
  { label: 'CREDITS',       sublabel: 'Meet the team'           },
];

// ---------------------------------------------------------------------------
// TitleScreen
// ---------------------------------------------------------------------------
export class TitleScreen {
  private selectedOption: number = 0;
  private animFrame:      number = 0;
  private kartX:          number = -120;
  private mode:           GameMode = 'arcade';

  // Throttle for held key repeat
  private navCooldown: number = 0;

  // -------------------------------------------------------------------------
  update(dt: number, input: InputState): GameState | null {
    this.animFrame += 1;

    // Animated kart
    this.kartX += dt * 180;
    if (this.kartX > SCREEN_W + 200) this.kartX = -200;

    // Navigation cooldown (held-key repeat rate)
    if (this.navCooldown > 0) this.navCooldown -= dt;

    const canNav = input.menuUpJP || input.menuDownJP ||
                   (this.navCooldown <= 0 && (input.menuUp || input.menuDown));

    if (input.menuUpJP || (this.navCooldown <= 0 && input.menuUp)) {
      this.selectedOption = (this.selectedOption - 1 + OPTIONS.length) % OPTIONS.length;
      if (!input.menuUpJP) this.navCooldown = 0.18;
    } else if (input.menuDownJP || (this.navCooldown <= 0 && input.menuDown)) {
      this.selectedOption = (this.selectedOption + 1) % OPTIONS.length;
      if (!input.menuDownJP) this.navCooldown = 0.18;
    }
    void canNav; // suppress unused warning

    // Confirm selection
    if (input.menuConfirmJP || input.touchConfirmJP) {
      return this._confirm();
    }

    return null;
  }

  // -------------------------------------------------------------------------
  draw(ctx: CanvasRenderingContext2D, frameCount: number): void {
    // --- Background gradient ---
    const bgGrad = ctx.createLinearGradient(0, 0, 0, SCREEN_H);
    bgGrad.addColorStop(0,   '#050510');
    bgGrad.addColorStop(0.5, '#0a0a2a');
    bgGrad.addColorStop(1,   '#0d0520');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

    // --- Star field ---
    this._drawStars(ctx, frameCount);

    // --- Road strip at bottom ---
    ctx.fillStyle = '#111122';
    ctx.fillRect(0, SCREEN_H - 90, SCREEN_W, 90);
    ctx.fillStyle = '#222233';
    ctx.fillRect(0, SCREEN_H - 95, SCREEN_W, 5);
    // Lane markings
    ctx.fillStyle = '#ffd70066';
    for (let lx = (frameCount * 3) % 120 - 120; lx < SCREEN_W + 120; lx += 120) {
      ctx.fillRect(lx, SCREEN_H - 52, 80, 8);
    }

    // --- Animated kart ---
    drawKart(ctx, this.kartX, SCREEN_H - 58, 80, 60, 0, 'straight');

    // --- Title text (pixel art) ---
    const title      = 'SUPERKARTS';
    const pixSize    = 5;
    const charWidth  = (5 + 1) * pixSize;       // 6px per char
    const titleWidth = title.length * charWidth;
    const titleX     = Math.floor((SCREEN_W - titleWidth) / 2);
    const titleY     = 52;

    // Drop shadow
    drawPixelText(ctx, title, titleX + 3, titleY + 3, pixSize, 'rgba(0,0,0,0.7)');
    // Outer glow
    for (const [ox, oy, alpha] of [[-1,-1,0.2],[1,-1,0.2],[-1,1,0.2],[1,1,0.2]]) {
      drawPixelText(ctx, title, titleX + ox, titleY + oy, pixSize, `rgba(255,200,0,${alpha})`);
    }
    // Gold fill
    drawPixelText(ctx, title, titleX, titleY, pixSize, COLOR_UI_GOLD);
    // Yellow shine on first two rows (simulated by drawing a lighter pass clipped to top)
    ctx.save();
    ctx.rect(titleX, titleY, titleWidth, pixSize * 2);
    ctx.clip();
    drawPixelText(ctx, title, titleX, titleY, pixSize, '#ffe680');
    ctx.restore();

    // --- Subtitle ---
    drawText(ctx, 'REMASTERED EDITION 2024',
      SCREEN_W / 2, titleY + pixSize * 7 + 10, 14, '#aaaaff', 'center');

    // --- Neon underline ---
    const underY = titleY + pixSize * 7 + 28;
    const underGrad = ctx.createLinearGradient(0, underY, SCREEN_W, underY);
    underGrad.addColorStop(0, 'transparent');
    underGrad.addColorStop(0.5, COLOR_UI_GOLD);
    underGrad.addColorStop(1, 'transparent');
    ctx.strokeStyle = underGrad;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(SCREEN_W * 0.1, underY);
    ctx.lineTo(SCREEN_W * 0.9, underY);
    ctx.stroke();

    // --- Menu panel ---
    const panelW = 340;
    const panelH = OPTIONS.length * 62 + 28;
    const panelX = Math.floor((SCREEN_W - panelW) / 2);
    const panelY = 180;

    drawPanel(ctx, panelX, panelY, panelW, panelH, 'SELECT MODE');

    for (let i = 0; i < OPTIONS.length; i++) {
      const opt     = OPTIONS[i];
      const btnX    = panelX + 16;
      const btnY    = panelY + 30 + i * 62;
      const btnW    = panelW - 32;
      const btnH    = 50;
      const sel     = i === this.selectedOption;

      // Highlight box for selected
      if (sel) {
        // Glowing selection box
        const glowAlpha = 0.5 + 0.25 * Math.sin(frameCount * 0.12);
        ctx.save();
        ctx.globalAlpha = glowAlpha;
        ctx.fillStyle   = '#3333aa';
        ctx.strokeStyle = COLOR_UI_GOLD;
        ctx.lineWidth   = 2;
        this._rrect(ctx, btnX - 2, btnY - 2, btnW + 4, btnH + 4, 6);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      drawButton(ctx, btnX, btnY, btnW, btnH, opt.label, false, sel);

      // Sublabel
      drawText(
        ctx, opt.sublabel,
        btnX + btnW / 2, btnY + btnH + 4, 11,
        sel ? COLOR_UI_YELLOW : '#777799',
        'center',
      );
    }

    // --- Blinking arrow indicator ---
    if (Math.floor(frameCount / 20) % 2 === 0) {
      const arrY = panelY + 30 + this.selectedOption * 62 + 25;
      ctx.fillStyle = COLOR_UI_GOLD;
      ctx.beginPath();
      ctx.moveTo(panelX + 6,  arrY);
      ctx.lineTo(panelX + 14, arrY - 6);
      ctx.lineTo(panelX + 14, arrY + 6);
      ctx.closePath();
      ctx.fill();
    }

    // --- Hint text ---
    const hintAlpha = 0.6 + 0.4 * Math.sin(frameCount * 0.08);
    ctx.globalAlpha = hintAlpha;
    drawText(ctx, 'Press ENTER / TAP to select',
      SCREEN_W / 2, panelY + panelH + 16, 13, COLOR_UI_TEXT, 'center');
    ctx.globalAlpha = 1;

    // --- Credits line ---
    drawText(
      ctx,
      "Based on SuperKarts (1995) by Manic Media Productions",
      SCREEN_W / 2, SCREEN_H - 34, 11, '#555577', 'center',
    );

    // --- Scrolling marquee ---
    drawMarquee(
      ctx,
      '  SUPERKARTS REMASTERED  >>>  SELECT YOUR MODE  >>>  ARCADE: SURVIVE RACE-BY-RACE  >>>  CHAMPIONSHIP: 16 RACES, ONE CHAMPION  >>>  ',
      frameCount,
    );
  }

  // -------------------------------------------------------------------------
  getSelectedMode(): GameMode {
    return this.mode;
  }

  // -------------------------------------------------------------------------
  private _confirm(): GameState {
    switch (this.selectedOption) {
      case 0:
        this.mode = 'arcade';
        return GameState.DRIVER_SELECT;
      case 1:
        this.mode = 'championship';
        return GameState.DRIVER_SELECT;
      case 2:
      default:
        return GameState.CREDITS;
    }
  }

  // -------------------------------------------------------------------------
  private _drawStars(ctx: CanvasRenderingContext2D, frame: number): void {
    ctx.save();
    // Seed-based deterministic star positions
    for (let i = 0; i < 80; i++) {
      const sx = ((i * 137 + 23) % SCREEN_W);
      const sy = ((i * 91  + 47) % (SCREEN_H - 100));
      const sz = ((i * 53  + 11) % 3) + 1;
      const twinkle = Math.sin(frame * 0.05 + i * 0.9);
      ctx.globalAlpha = 0.3 + 0.5 * ((twinkle + 1) / 2);
      ctx.fillStyle = i % 5 === 0 ? '#ffffcc' : '#ffffff';
      ctx.fillRect(sx, sy, sz, sz);
    }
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
}
