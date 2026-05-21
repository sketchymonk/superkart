import { GameState } from '../engine/StateMachine';
import { InputState } from '../engine/InputManager';
import { KartState } from '../physics/KartState';
import {
  UpgradeShop, UpgradeType,
  UPGRADE_NAMES, UPGRADE_DESCRIPTIONS, UPGRADE_ICONS,
} from '../game/UpgradeShop';
import {
  drawPanel, drawText, drawButton, drawPips, drawMarquee,
} from './UIRenderer';
import {
  SCREEN_W, SCREEN_H,
  COLOR_UI_BG, COLOR_UI_BORDER,
  COLOR_UI_TEXT, COLOR_UI_GOLD, COLOR_UI_GREEN,
  COLOR_UI_RED, COLOR_UI_YELLOW,
  UPGRADE_COST,
} from '../constants';

// ---------------------------------------------------------------------------
// The five upgrade slots in display order
// ---------------------------------------------------------------------------
const UPGRADE_TYPES: UpgradeType[] = ['engine', 'tires', 'turbo', 'grip', 'brakes'];

const UPGRADE_EFFECT_LABELS: Record<UpgradeType, string[]> = {
  engine: ['Top speed: 200','240','280','320','360 mph'],
  tires:  ['Traction: base','x1.1','x1.2','x1.35','x1.5'],
  turbo:  ['Boost: x1.5','x1.6','x1.7','x1.8','x1.9 power'],
  grip:   ['Cornering: 82%','86%','90%','93%','96% lateral'],
  brakes: ['Braking: 600','720','840','960','1080 u/s²'],
};

// Cash animation state
interface CashAnim {
  active: boolean;
  fromVal: number;
  toVal:   number;
  elapsed: number;
  duration: number;
}

// ---------------------------------------------------------------------------
// ShopScreen
// ---------------------------------------------------------------------------
export class ShopScreen {
  private selectedItem: number = 0;
  private shop:         UpgradeShop;
  private cashAnim:     CashAnim = { active: false, fromVal: 0, toVal: 0, elapsed: 0, duration: 0.5 };
  private purchaseFlash: number  = 0; // frames remaining for green flash
  private navCooldown:   number  = 0;

  // -------------------------------------------------------------------------
  constructor() {
    this.shop = new UpgradeShop();
  }

  // -------------------------------------------------------------------------
  update(dt: number, input: InputState, kart: KartState): GameState | null {
    this.navCooldown  = Math.max(0, this.navCooldown - dt);
    this.purchaseFlash = Math.max(0, this.purchaseFlash - dt * 60);

    // Cash animation
    if (this.cashAnim.active) {
      this.cashAnim.elapsed += dt;
      if (this.cashAnim.elapsed >= this.cashAnim.duration) {
        this.cashAnim.active = false;
      }
    }

    // Navigation
    const navUp = input.menuUpJP || (input.menuUp && this.navCooldown <= 0);
    const navDn = input.menuDownJP || (input.menuDown && this.navCooldown <= 0);

    if (navUp) {
      this.selectedItem = (this.selectedItem - 1 + UPGRADE_TYPES.length + 1) % (UPGRADE_TYPES.length + 1);
      if (!input.menuUpJP) this.navCooldown = 0.18;
    } else if (navDn) {
      this.selectedItem = (this.selectedItem + 1) % (UPGRADE_TYPES.length + 1);
      if (!input.menuDownJP) this.navCooldown = 0.18;
    }

    // Confirm
    if (input.menuConfirmJP) {
      // "DONE" button is the last item (index = UPGRADE_TYPES.length)
      if (this.selectedItem === UPGRADE_TYPES.length) {
        return GameState.CHAMPIONSHIP_TABLE;
      }

      // Purchase upgrade
      const type = UPGRADE_TYPES[this.selectedItem];
      const prevCash = kart.cash;
      const ok = this.shop.purchase(kart, type);
      if (ok) {
        this.cashAnim = {
          active:   true,
          fromVal:  prevCash,
          toVal:    kart.cash,
          elapsed:  0,
          duration: 0.5,
        };
        this.purchaseFlash = 30;
      }
    }

    // Back / done
    if (input.menuBackJP) {
      return GameState.CHAMPIONSHIP_TABLE;
    }

    return null;
  }

  // -------------------------------------------------------------------------
  draw(ctx: CanvasRenderingContext2D, kart: KartState, frameCount: number): void {
    // Background
    ctx.fillStyle = COLOR_UI_BG;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

    // Animated cash display
    const displayCash = this.cashAnim.active
      ? Math.round(this.cashAnim.fromVal +
          (this.cashAnim.toVal - this.cashAnim.fromVal) *
          Math.min(1, this.cashAnim.elapsed / this.cashAnim.duration))
      : kart.cash;

    // Header panel
    drawPanel(ctx, 10, 8, SCREEN_W - 20, 60, undefined, 0.95);
    drawText(ctx, 'TUNE YOUR KART', SCREEN_W / 2 - 60, 18, 20, COLOR_UI_GOLD, 'left', 'bold monospace');

    // Budget display (animated)
    const budgetColor = displayCash < 500 ? COLOR_UI_RED
      : displayCash < 2000 ? COLOR_UI_YELLOW
      : COLOR_UI_GREEN;
    drawText(ctx, `BUDGET: $${displayCash}`,
      SCREEN_W - 20, 18, 18, budgetColor, 'right', 'bold monospace');
    drawText(ctx, `Total earned: $${kart.cash + (this.cashAnim.active ? this.cashAnim.fromVal - kart.cash : 0)}`,
      SCREEN_W - 20, 40, 11, '#8888aa', 'right');
    drawText(ctx, 'Up/Down to select  •  ENTER to buy  •  ESC to continue',
      SCREEN_W / 2 - 60, 42, 11, '#8888aa', 'left');

    // Upgrade rows
    const listX  = 20;
    const listY  = 80;
    const listW  = SCREEN_W - 280;
    const rowH   = 72;

    for (let i = 0; i < UPGRADE_TYPES.length; i++) {
      const type     = UPGRADE_TYPES[i];
      const sel      = i === this.selectedItem;
      const level    = this.shop.getLevel(kart, type);
      const maxed    = level >= 4;
      const cost     = this.shop.getCost(kart, type);
      const canAfford = !maxed && kart.cash >= cost;

      const ry = listY + i * rowH;
      this._drawUpgradeRow(
        ctx, listX, ry, listW, rowH - 6,
        type, level, cost, canAfford, maxed, sel,
        i === this.selectedItem && this.purchaseFlash > 0,
        frameCount,
      );
    }

    // DONE button
    const doneY   = listY + UPGRADE_TYPES.length * rowH + 8;
    const doneSel = this.selectedItem === UPGRADE_TYPES.length;
    drawButton(ctx, listX + 80, doneY, listW - 160, 44, 'CONTINUE TO STANDINGS >', doneSel, doneSel);

    // Right panel: selected upgrade detail
    const detailX  = listX + listW + 14;
    const detailY  = listY;
    const detailW  = SCREEN_W - detailX - 10;
    const detailH  = SCREEN_H - detailY - 30;

    this._drawDetailPanel(ctx, detailX, detailY, detailW, detailH, kart, frameCount);

    // Marquee
    drawMarquee(ctx,
      '  SHOP  >>>  UPGRADE YOUR KART  >>>  ENGINE: MORE SPEED  •  TIRES: MORE GRIP  •  TURBO: BETTER BOOST  •  GRIP: CORNERING  •  BRAKES: SHORTER STOPS  >>>  ',
      frameCount);
  }

  // -------------------------------------------------------------------------
  private _drawUpgradeRow(
    ctx: CanvasRenderingContext2D,
    x: number, y: number, w: number, h: number,
    type: UpgradeType,
    level: number,
    cost: number,
    canAfford: boolean,
    maxed: boolean,
    selected: boolean,
    purchased: boolean,
    frameCount: number,
  ): void {
    ctx.save();

    // Row background
    const bgColor = purchased ? 'rgba(68,255,68,0.12)'
      : selected ? 'rgba(80,80,180,0.25)'
      : 'rgba(20,20,50,0.5)';
    ctx.fillStyle = bgColor;
    this._rrect(ctx, x, y, w, h, 6);
    ctx.fill();

    // Border
    ctx.strokeStyle = purchased ? COLOR_UI_GREEN
      : selected ? COLOR_UI_GOLD
      : COLOR_UI_BORDER;
    ctx.lineWidth   = selected ? 2.5 : 1.5;
    this._rrect(ctx, x, y, w, h, 6);
    ctx.stroke();

    // Pulsing glow on selected
    if (selected) {
      const a = 0.15 + 0.08 * Math.sin(frameCount * 0.15);
      ctx.globalAlpha = a;
      ctx.fillStyle   = COLOR_UI_GOLD;
      this._rrect(ctx, x - 3, y - 3, w + 6, h + 6, 8);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Icon + name
    const icon = UPGRADE_ICONS[type] ?? '•';
    ctx.font         = '20px serif';
    ctx.textAlign    = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(icon, x + 10, y + h / 2 - 8);

    ctx.font         = `bold 15px monospace`;
    ctx.fillStyle    = selected ? COLOR_UI_GOLD : COLOR_UI_TEXT;
    ctx.textAlign    = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(UPGRADE_NAMES[type], x + 38, y + 8);

    // Effect label for current level
    const effectLabels = UPGRADE_EFFECT_LABELS[type];
    const effectLabel  = effectLabels[Math.min(level, effectLabels.length - 1)];
    ctx.font         = `11px monospace`;
    ctx.fillStyle    = '#9999cc';
    ctx.fillText(effectLabel, x + 38, y + 27);

    // Pip bar (upgrade level)
    drawPips(ctx, x + 38, y + h - 16, level, 4, selected ? COLOR_UI_GOLD : '#5555cc');

    // Level label
    ctx.font         = `bold 11px monospace`;
    ctx.fillStyle    = '#8888aa';
    ctx.textAlign    = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`Lv ${level}/4`, x + 38 + 4 * (10 + 4) + 8, y + h - 4);

    // Cost / MAX button
    const btnW = 100;
    const btnX = x + w - btnW - 10;
    const btnY = y + h / 2 - 18;
    const btnH = 36;

    if (maxed) {
      drawButton(ctx, btnX, btnY, btnW, btnH, 'MAX', false, false);
    } else {
      const btnLabel  = `$${cost}`;
      const btnActive = selected;
      const grayed    = !canAfford;
      ctx.globalAlpha = grayed ? 0.5 : 1;
      drawButton(ctx, btnX, btnY, btnW, btnH, btnLabel, btnActive, canAfford && selected);
      ctx.globalAlpha = 1;

      if (!canAfford && !maxed) {
        ctx.font         = '10px monospace';
        ctx.fillStyle    = COLOR_UI_RED;
        ctx.textAlign    = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText('need more $', btnX + btnW / 2, btnY + btnH + 2);
      }
    }

    ctx.restore();
  }

  // -------------------------------------------------------------------------
  private _drawDetailPanel(
    ctx: CanvasRenderingContext2D,
    x: number, y: number, w: number, h: number,
    kart: KartState,
    frameCount: number,
  ): void {
    drawPanel(ctx, x, y, w, h, 'UPGRADE INFO');

    const selIdx  = Math.min(this.selectedItem, UPGRADE_TYPES.length - 1);
    const type    = UPGRADE_TYPES[selIdx];

    if (this.selectedItem === UPGRADE_TYPES.length) {
      // Done button is selected
      drawText(ctx, 'Continue to', x + w / 2, y + 60, 14, COLOR_UI_TEXT, 'center');
      drawText(ctx, 'Championship', x + w / 2, y + 80, 14, COLOR_UI_GOLD, 'center');
      drawText(ctx, 'Standings', x + w / 2, y + 100, 14, COLOR_UI_GOLD, 'center');
      return;
    }

    const level   = this.shop.getLevel(kart, type);
    const icon    = UPGRADE_ICONS[type] ?? '•';
    const name    = UPGRADE_NAMES[type];
    const desc    = UPGRADE_DESCRIPTIONS[type];
    const labels  = UPGRADE_EFFECT_LABELS[type];

    // Icon + name
    ctx.font         = '32px serif';
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(icon, x + w / 2, y + 34);

    drawText(ctx, name, x + w / 2, y + 70, 14, COLOR_UI_GOLD, 'center', 'bold monospace');
    drawText(ctx, desc, x + w / 2, y + 92, 11, '#9999cc', 'center');

    // Divider
    ctx.fillStyle = COLOR_UI_BORDER;
    ctx.fillRect(x + 10, y + 112, w - 20, 1);

    // Level breakdown
    let ly = y + 122;
    for (let lv = 0; lv <= 4; lv++) {
      const isCurrent = lv === level;
      const isNext    = lv === level + 1;
      const isPast    = lv < level;

      const pip    = isPast ? '●' : isCurrent ? '◉' : '○';
      const color  = isCurrent ? COLOR_UI_GOLD
        : isNext   ? COLOR_UI_GREEN
        : isPast   ? '#5555aa'
        : '#444466';

      ctx.font         = `11px monospace`;
      ctx.fillStyle    = color;
      ctx.textAlign    = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`${pip} Lv${lv}: ${labels[lv]}`, x + 10, ly);

      if (isNext && level < 4) {
        const cost = UPGRADE_COST[lv - 1];
        ctx.fillStyle    = '#55cc55';
        ctx.textAlign    = 'right';
        ctx.fillText(`$${cost}`, x + w - 10, ly);
      }

      ly += 18;
    }

    // Current stats
    ctx.fillStyle = COLOR_UI_BORDER;
    ctx.fillRect(x + 10, ly + 4, w - 20, 1);
    ly += 12;

    drawText(ctx, 'CURRENT KART STATS', x + w / 2, ly, 11, '#8888bb', 'center');
    ly += 18;
    drawText(ctx, `Cash: $${kart.cash}`, x + w / 2, ly, 12, COLOR_UI_YELLOW, 'center');
    ly += 18;
    const totalLevels = kart.upgrades.engine + kart.upgrades.tires + kart.upgrades.turbo
      + kart.upgrades.grip + kart.upgrades.brakes;
    drawText(ctx, `Upgrade total: ${totalLevels}/20`, x + w / 2, ly, 12, '#9999cc', 'center');

    // Animated prompt
    if (level < 4) {
      const cost   = this.shop.getCost(kart, type);
      const afford = kart.cash >= cost;
      const a      = 0.6 + 0.4 * Math.sin(frameCount * 0.1);
      ctx.save();
      ctx.globalAlpha = a;
      drawText(ctx,
        afford ? `ENTER to buy ($${cost})` : `Need $${cost - kart.cash} more`,
        x + w / 2, y + h - 30, 12,
        afford ? COLOR_UI_GREEN : COLOR_UI_RED,
        'center');
      ctx.restore();
    } else {
      drawText(ctx, 'FULLY UPGRADED!', x + w / 2, y + h - 30, 13, COLOR_UI_GOLD, 'center');
    }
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
