import {
  SCREEN_W, SCREEN_H,
  COLOR_UI_BG, COLOR_UI_PANEL, COLOR_UI_BORDER,
  COLOR_UI_TEXT, COLOR_UI_GOLD,
} from '../constants';

// ---------------------------------------------------------------------------
// drawPanel
// Fills a rounded-rect card with the standard panel colour, then draws a
// 1px border.  Optional title is drawn centred across the top edge.
// ---------------------------------------------------------------------------
export function drawPanel(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number,
  title?: string,
  alpha: number = 1,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;

  // Shadow
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 4;

  // Background fill
  ctx.fillStyle = COLOR_UI_PANEL;
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;

  // Border
  ctx.strokeStyle = COLOR_UI_BORDER;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 6);
  ctx.stroke();

  // Title bar
  if (title) {
    const barH = 26;
    ctx.fillStyle = COLOR_UI_BORDER;
    roundRectTop(ctx, x + 1, y + 1, w - 2, barH, 5);
    ctx.fill();

    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = COLOR_UI_TEXT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title.toUpperCase(), x + w / 2, y + barH / 2 + 1);
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// drawButton
// Draws a 3-D styled button with lighter top/left and darker bottom/right.
// ---------------------------------------------------------------------------
export function drawButton(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number,
  label: string,
  active: boolean,
  highlight: boolean = false,
): void {
  ctx.save();

  const baseColor  = active ? '#6666cc' : '#333366';
  const lightEdge  = active ? '#9999ee' : '#555599';
  const darkEdge   = active ? '#3333aa' : '#111133';
  const textColor  = active ? COLOR_UI_GOLD : (highlight ? '#aaaaff' : COLOR_UI_TEXT);
  const offsetY    = active ? 2 : 0;

  // Main body
  ctx.fillStyle = baseColor;
  roundRect(ctx, x, y + offsetY, w, h, 4);
  ctx.fill();

  // Top / left highlight
  ctx.strokeStyle = lightEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 4,     y + h + offsetY - 2);
  ctx.lineTo(x + 4,     y + 4 + offsetY);
  ctx.arcTo(x + 4, y + offsetY, x + w - 4, y + offsetY, 4);
  ctx.lineTo(x + w - 4, y + 2 + offsetY);
  ctx.stroke();

  // Bottom / right shadow
  ctx.strokeStyle = darkEdge;
  ctx.beginPath();
  ctx.moveTo(x + 4,     y + h - 2 + offsetY);
  ctx.lineTo(x + w - 4, y + h - 2 + offsetY);
  ctx.arcTo(x + w, y + h + offsetY, x + w, y + offsetY, 4);
  ctx.lineTo(x + w - 2, y + 4 + offsetY);
  ctx.stroke();

  // Outer border
  ctx.strokeStyle = highlight ? COLOR_UI_GOLD : COLOR_UI_BORDER;
  ctx.lineWidth = highlight ? 2 : 1;
  roundRect(ctx, x, y + offsetY, w, h, 4);
  ctx.stroke();

  // Label
  ctx.font = `bold 14px monospace`;
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + offsetY);

  ctx.restore();
}

// ---------------------------------------------------------------------------
// drawProgressBar
// ---------------------------------------------------------------------------
export function drawProgressBar(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number,
  value: number, maxValue: number,
  color: string,
): void {
  ctx.save();

  // Track
  ctx.fillStyle = '#111122';
  roundRect(ctx, x, y, w, h, 3);
  ctx.fill();

  ctx.strokeStyle = COLOR_UI_BORDER;
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 3);
  ctx.stroke();

  // Fill
  const ratio = Math.max(0, Math.min(1, value / maxValue));
  if (ratio > 0) {
    ctx.fillStyle = color;
    roundRect(ctx, x + 1, y + 1, (w - 2) * ratio, h - 2, 2);
    ctx.fill();

    // Shine
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, 'rgba(255,255,255,0.25)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.05)');
    grad.addColorStop(1, 'rgba(0,0,0,0.1)');
    ctx.fillStyle = grad;
    roundRect(ctx, x + 1, y + 1, (w - 2) * ratio, h - 2, 2);
    ctx.fill();
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// drawText
// ---------------------------------------------------------------------------
export function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number, y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'left',
  font: string = 'monospace',
): void {
  ctx.save();
  ctx.font = `${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillText(text, x + 1, y + 1);

  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// formatTime  →  "M:SS.mm"
// ---------------------------------------------------------------------------
export function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return '--:--.--';
  const m  = Math.floor(seconds / 60);
  const s  = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 100);
  return `${m}:${s.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`;
}

// ---------------------------------------------------------------------------
// drawPips  — filled / empty squares showing upgrade level
// ---------------------------------------------------------------------------
export function drawPips(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  level: number, maxLevel: number,
  color: string,
): void {
  ctx.save();
  const size = 10;
  const gap  = 4;
  for (let i = 0; i < maxLevel; i++) {
    const px = x + i * (size + gap);
    ctx.fillStyle = i < level ? color : '#222244';
    ctx.strokeStyle = COLOR_UI_BORDER;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.rect(px, y, size, size);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// drawMarquee  — scrolling message along the very bottom of the screen
// ---------------------------------------------------------------------------
export function drawMarquee(
  ctx: CanvasRenderingContext2D,
  message: string,
  frameCount: number,
): void {
  ctx.save();
  const barH = 20;
  const y = SCREEN_H - barH;
  ctx.fillStyle = '#000022';
  ctx.fillRect(0, y, SCREEN_W, barH);
  ctx.strokeStyle = COLOR_UI_BORDER;
  ctx.lineWidth = 1;
  ctx.strokeRect(0, y, SCREEN_W, barH);

  const scrollSpeed = 1.2; // pixels per frame
  const msgWidth = message.length * 9;  // approximate
  const offset = (frameCount * scrollSpeed) % (msgWidth + SCREEN_W);

  ctx.font = '12px monospace';
  ctx.fillStyle = COLOR_UI_GOLD;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(message, SCREEN_W - offset, y + barH / 2);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// drawTrophy  — simple pixel-art trophy shape
// ---------------------------------------------------------------------------
export function drawTrophy(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  size: number,
  gold: boolean,
): void {
  ctx.save();
  const color = gold ? COLOR_UI_GOLD : '#c0c0c0';
  ctx.fillStyle = color;
  ctx.strokeStyle = gold ? '#aa8800' : '#888888';
  ctx.lineWidth = 1;

  const s = size;
  // Cup body
  ctx.beginPath();
  ctx.moveTo(x - s * 0.35, y);
  ctx.lineTo(x + s * 0.35, y);
  ctx.lineTo(x + s * 0.28, y + s * 0.55);
  ctx.lineTo(x + s * 0.15, y + s * 0.65);
  ctx.lineTo(x + s * 0.15, y + s * 0.75);
  ctx.lineTo(x + s * 0.3,  y + s * 0.75);
  ctx.lineTo(x + s * 0.3,  y + s * 0.9);
  ctx.lineTo(x - s * 0.3,  y + s * 0.9);
  ctx.lineTo(x - s * 0.3,  y + s * 0.75);
  ctx.lineTo(x - s * 0.15, y + s * 0.75);
  ctx.lineTo(x - s * 0.15, y + s * 0.65);
  ctx.lineTo(x - s * 0.28, y + s * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Handles
  ctx.strokeStyle = color;
  ctx.lineWidth = size * 0.1;
  ctx.beginPath();
  ctx.arc(x - s * 0.42, y + s * 0.2, s * 0.12, Math.PI * 0.5, Math.PI * 1.5, true);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + s * 0.42, y + s * 0.2, s * 0.12, Math.PI * 0.5, Math.PI * 1.5, false);
  ctx.stroke();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y,     x + w, y + r,     r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x,     y + h, x,     y + h - r, r);
  ctx.lineTo(x,     y + r);
  ctx.arcTo(x,     y,     x + r, y,         r);
  ctx.closePath();
}

function roundRectTop(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x,     y + h);
  ctx.lineTo(x,     y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

// Re-export SCREEN constants so screens can use this single import for layout
export { SCREEN_W, SCREEN_H, COLOR_UI_BG };
