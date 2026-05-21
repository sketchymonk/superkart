// ProceduralGraphics.ts
// All procedural canvas 2D drawing — no external image assets needed.

export const DRIVER_COLORS = [
  { body: '#1a44cc', helmet: '#ff2200', name: 'Kevin Moore',    country: 'USA'       },
  { body: '#cc1a1a', helmet: '#0055aa', name: 'Charlie Smith',  country: 'UK'        },
  { body: '#aaaaaa', helmet: '#333333', name: 'Klaus Krugel',   country: 'Germany'   },
  { body: '#ff6600', helmet: '#000000', name: 'Aki Sun',        country: 'Japan'     },
  { body: '#006600', helmet: '#ffff00', name: 'Katie Clark',    country: 'Australia' },
  { body: '#00aa44', helmet: '#ffcc00', name: 'Luis Sanchez',   country: 'Brazil'    },
  { body: '#ff8800', helmet: '#ffffff', name: 'Mustapha Gee',   country: 'India'     },
  { body: '#cc2222', helmet: '#ffffff', name: 'Ivan Zoomski',   country: 'Russia'    },
];

// ---------------------------------------------------------------------------
// drawKart — pseudo-3D rear-view billboard
// ---------------------------------------------------------------------------
export function drawKart(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number,
  w: number, h: number,
  driverIndex: number,
  facing: 'left' | 'straight' | 'right',
): void {
  const di = Math.max(0, Math.min(7, driverIndex));
  const bodyColor   = DRIVER_COLORS[di].body;
  const helmetColor = DRIVER_COLORS[di].helmet;

  ctx.save();
  ctx.translate(cx, cy);

  // Lean angle for left/right facing
  const lean = facing === 'left' ? -0.08 : facing === 'right' ? 0.08 : 0;
  ctx.transform(1, lean, 0, 1, 0, 0);

  const hw = w / 2;

  // --- Wheels (4 dark ellipses) ---
  const wheelW  = w * 0.22;
  const wheelH  = h * 0.28;
  const wheelY  = -h * 0.06;
  const axleGap = hw * 0.78;
  ctx.fillStyle = '#1a1a1a';
  for (const xSign of [-1, 1]) {
    // Rear wheels (larger)
    ctx.beginPath();
    ctx.ellipse(xSign * axleGap, wheelY, wheelW * 0.55, wheelH * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    // Front wheels (smaller, higher up)
    ctx.beginPath();
    ctx.ellipse(xSign * axleGap * 0.7, -h * 0.65, wheelW * 0.38, wheelH * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wheel rims
  ctx.fillStyle = '#888888';
  for (const xSign of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(xSign * axleGap, wheelY, wheelW * 0.28, wheelH * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(xSign * axleGap * 0.7, -h * 0.65, wheelW * 0.18, wheelH * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- Body (trapezoid wider at bottom / axle, narrower at top / front fairing) ---
  const bodyTop = -h * 0.85;
  const bodyBot = -h * 0.08;
  const topW    = hw * 0.55;
  const botW    = hw * 0.95;

  // Shadow/underside
  ctx.fillStyle = '#111111';
  ctx.beginPath();
  ctx.moveTo(-botW, bodyBot + h * 0.04);
  ctx.lineTo( botW, bodyBot + h * 0.04);
  ctx.lineTo( topW * 1.05, bodyTop + h * 0.04);
  ctx.lineTo(-topW * 1.05, bodyTop + h * 0.04);
  ctx.closePath();
  ctx.fill();

  // Main body fill
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.moveTo(-botW, bodyBot);
  ctx.lineTo( botW, bodyBot);
  ctx.lineTo( topW, bodyTop);
  ctx.lineTo(-topW, bodyTop);
  ctx.closePath();
  ctx.fill();

  // Body highlight (lighter stripe along top)
  ctx.fillStyle = lighten(bodyColor, 0.35);
  ctx.beginPath();
  ctx.moveTo(-topW, bodyTop);
  ctx.lineTo( topW, bodyTop);
  ctx.lineTo( topW * 0.9, bodyTop + h * 0.18);
  ctx.lineTo(-topW * 0.9, bodyTop + h * 0.18);
  ctx.closePath();
  ctx.fill();

  // Number / racing stripe
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  const mw1 = topW  * 0.35;
  const mw2 = botW  * 0.35;
  ctx.moveTo(-mw2, bodyBot);
  ctx.lineTo( mw2, bodyBot);
  ctx.lineTo( mw1, bodyTop);
  ctx.lineTo(-mw1, bodyTop);
  ctx.closePath();
  ctx.fill();

  // Body outline
  ctx.strokeStyle = darken(bodyColor, 0.4);
  ctx.lineWidth = Math.max(1, w * 0.025);
  ctx.beginPath();
  ctx.moveTo(-botW, bodyBot);
  ctx.lineTo( botW, bodyBot);
  ctx.lineTo( topW, bodyTop);
  ctx.lineTo(-topW, bodyTop);
  ctx.closePath();
  ctx.stroke();

  // --- Cockpit area ---
  const cockpitTop  = bodyTop + h * 0.22;
  const cockpitBot  = bodyTop + h * 0.52;
  const cockpitHalfW = topW * 0.62;
  ctx.fillStyle = '#222244';
  ctx.beginPath();
  ctx.moveTo(-cockpitHalfW, cockpitBot);
  ctx.lineTo( cockpitHalfW, cockpitBot);
  ctx.lineTo( cockpitHalfW * 0.7, cockpitTop);
  ctx.lineTo(-cockpitHalfW * 0.7, cockpitTop);
  ctx.closePath();
  ctx.fill();

  // Windscreen glare
  ctx.fillStyle = 'rgba(120,200,255,0.30)';
  ctx.beginPath();
  ctx.moveTo(-cockpitHalfW * 0.55, cockpitBot - h * 0.02);
  ctx.lineTo( cockpitHalfW * 0.2,  cockpitBot - h * 0.02);
  ctx.lineTo( cockpitHalfW * 0.1,  cockpitTop + h * 0.04);
  ctx.lineTo(-cockpitHalfW * 0.5,  cockpitTop + h * 0.04);
  ctx.closePath();
  ctx.fill();

  // --- Helmet (circle centered in cockpit) ---
  const helmetCY = (cockpitTop + cockpitBot) / 2 - h * 0.04;
  const helmetR  = h * 0.16;
  ctx.fillStyle = helmetColor;
  ctx.beginPath();
  ctx.arc(0, helmetCY, helmetR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = darken(helmetColor, 0.35);
  ctx.lineWidth = Math.max(1, w * 0.018);
  ctx.stroke();

  // Visor
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.ellipse(0, helmetCY + helmetR * 0.1, helmetR * 0.72, helmetR * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();

  // Helmet highlight
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.ellipse(-helmetR * 0.25, helmetCY - helmetR * 0.28, helmetR * 0.3, helmetR * 0.18, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // Driver number
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.max(8, Math.round(h * 0.16))}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(di + 1), 0, bodyBot - h * 0.28);

  ctx.restore();
}

// ---------------------------------------------------------------------------
// drawTree
// ---------------------------------------------------------------------------
export function drawTree(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number,
  w: number, h: number,
  variant: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);

  if (variant % 2 === 0) {
    // Palm tree
    const trunkW = Math.max(2, w * 0.12);
    const trunkH = h * 0.55;

    // Trunk
    const grad = ctx.createLinearGradient(-trunkW, -trunkH, trunkW, 0);
    grad.addColorStop(0, '#a0622a');
    grad.addColorStop(1, '#5c3310');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-trunkW * 0.6, 0);
    ctx.lineTo( trunkW * 0.6, 0);
    ctx.lineTo( trunkW * 0.4, -trunkH);
    ctx.lineTo(-trunkW * 0.4, -trunkH);
    ctx.closePath();
    ctx.fill();

    // Trunk rings
    ctx.strokeStyle = '#7a4820';
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const yy = -trunkH * (0.15 + i * 0.16);
      ctx.beginPath();
      ctx.moveTo(-trunkW * 0.45, yy);
      ctx.lineTo( trunkW * 0.45, yy);
      ctx.stroke();
    }

    // Fronds
    const topY = -trunkH;
    const frondLen = h * 0.48;
    const angles = [-1.3, -0.8, -0.3, 0.2, 0.7, 1.1, 1.5];
    for (const a of angles) {
      const ex = Math.cos(a - Math.PI / 2) * frondLen;
      const ey = Math.sin(a - Math.PI / 2) * frondLen;
      const frondW = w * 0.09;
      ctx.strokeStyle = '#2d8a1e';
      ctx.lineWidth = frondW;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, topY);
      ctx.quadraticCurveTo(ex * 0.5, topY + ey * 0.5 + frondW, ex, topY + ey);
      ctx.stroke();
      ctx.strokeStyle = '#3db82a';
      ctx.lineWidth = frondW * 0.45;
      ctx.beginPath();
      ctx.moveTo(0, topY);
      ctx.quadraticCurveTo(ex * 0.5, topY + ey * 0.5 + frondW, ex, topY + ey);
      ctx.stroke();
    }
  } else {
    // Pine / conifer
    const trunkW = Math.max(2, w * 0.1);
    const trunkH = h * 0.25;

    // Trunk
    ctx.fillStyle = '#7a4820';
    ctx.fillRect(-trunkW / 2, -trunkH, trunkW, trunkH);

    // Three triangle tiers
    const tiers = 3;
    for (let t = 0; t < tiers; t++) {
      const tierTop  = -trunkH - (h * 0.55) * (1 - t / tiers);
      const tierBot  = -trunkH - (h * 0.55) * (0.55 - t / tiers * 0.45);
      const tierHalfW = w * (0.42 + t * 0.08);
      const green = t === 0 ? '#1a6b0e' : t === 1 ? '#228b14' : '#2eaa1c';
      ctx.fillStyle = green;
      ctx.beginPath();
      ctx.moveTo(0, tierTop);
      ctx.lineTo(-tierHalfW, tierBot);
      ctx.lineTo( tierHalfW, tierBot);
      ctx.closePath();
      ctx.fill();
      // Snow highlight
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.moveTo(0, tierTop);
      ctx.lineTo(-tierHalfW * 0.35, tierTop + (tierBot - tierTop) * 0.4);
      ctx.lineTo( tierHalfW * 0.35, tierTop + (tierBot - tierTop) * 0.4);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// drawCactus
// ---------------------------------------------------------------------------
export function drawCactus(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number,
  w: number, h: number,
  variant: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);

  const baseColor = '#3a7a2a';
  const highlightColor = '#5db84a';
  const trunkW = Math.max(3, w * 0.22);

  // Main trunk
  ctx.fillStyle = baseColor;
  roundRect(ctx, -trunkW / 2, -h, trunkW, h, trunkW * 0.45);
  ctx.fill();

  // Highlight stripe
  ctx.fillStyle = highlightColor;
  roundRect(ctx, -trunkW * 0.15, -h * 0.95, trunkW * 0.18, h * 0.85, trunkW * 0.09);
  ctx.fill();

  if (variant % 2 === 0) {
    // Arms
    const armW  = trunkW * 0.8;
    const armH  = h * 0.30;
    const armSegW = trunkW * 0.72;

    // Left arm
    ctx.fillStyle = baseColor;
    roundRect(ctx, -trunkW / 2 - armW, -h * 0.68, armW, armSegW, armSegW * 0.45);
    ctx.fill();
    roundRect(ctx, -trunkW / 2 - armW - armSegW * 0.15, -h * 0.68 - armH, armSegW * 0.88, armH, armSegW * 0.35);
    ctx.fill();

    // Right arm
    ctx.fillStyle = baseColor;
    roundRect(ctx, trunkW / 2, -h * 0.55, armW, armSegW, armSegW * 0.45);
    ctx.fill();
    roundRect(ctx, trunkW / 2 + armW - armSegW * 0.73, -h * 0.55 - armH * 0.85, armSegW * 0.88, armH * 0.85, armSegW * 0.35);
    ctx.fill();
  } else {
    // Single shorter arm
    const armW    = trunkW * 0.72;
    const armSegW = trunkW * 0.68;
    ctx.fillStyle = baseColor;
    roundRect(ctx, trunkW / 2, -h * 0.62, armW * 1.1, armSegW, armSegW * 0.4);
    ctx.fill();
    roundRect(ctx, trunkW / 2 + armW * 0.9, -h * 0.62 - h * 0.28, armSegW, h * 0.28, armSegW * 0.4);
    ctx.fill();
  }

  // Spines
  ctx.strokeStyle = '#cccc88';
  ctx.lineWidth = 0.8;
  const spinePositions = [0.2, 0.4, 0.6, 0.8];
  for (const p of spinePositions) {
    const yy = -h * p;
    ctx.beginPath(); ctx.moveTo(-trunkW / 2, yy); ctx.lineTo(-trunkW / 2 - 4, yy - 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo( trunkW / 2, yy); ctx.lineTo( trunkW / 2 + 4, yy - 2); ctx.stroke();
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// drawRock
// ---------------------------------------------------------------------------
export function drawRock(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number,
  w: number, h: number,
  variant: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);

  const baseColor = variant % 3 === 0 ? '#888888'
                  : variant % 3 === 1 ? '#8a7055'
                  : '#556677';

  // Rock silhouette — irregular polygon
  const pts: [number, number][] = [
    [-w * 0.45, 0],
    [-w * 0.50, -h * 0.35],
    [-w * 0.30, -h * 0.70],
    [-w * 0.05, -h * 0.90],
    [ w * 0.20, -h * 0.85],
    [ w * 0.48, -h * 0.55],
    [ w * 0.50, -h * 0.20],
    [ w * 0.35,  0],
  ];

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.04, w * 0.46, h * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = baseColor;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fill();

  // Highlight
  ctx.fillStyle = lighten(baseColor, 0.30);
  ctx.beginPath();
  ctx.moveTo(-w * 0.20, -h * 0.55);
  ctx.lineTo(-w * 0.05, -h * 0.82);
  ctx.lineTo( w * 0.12, -h * 0.60);
  ctx.lineTo( w * 0.04, -h * 0.42);
  ctx.closePath();
  ctx.fill();

  // Dark shading
  ctx.fillStyle = darken(baseColor, 0.35);
  ctx.beginPath();
  ctx.moveTo( w * 0.28, -h * 0.48);
  ctx.lineTo( w * 0.48, -h * 0.52);
  ctx.lineTo( w * 0.50, -h * 0.20);
  ctx.lineTo( w * 0.35,  0);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// drawBuilding
// ---------------------------------------------------------------------------
export function drawBuilding(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number,
  w: number, h: number,
  variant: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);

  const palettes = [
    { wall: '#445566', window: '#ffee88', trim: '#334455' },
    { wall: '#554433', window: '#88ccff', trim: '#443322' },
    { wall: '#333355', window: '#ffcc44', trim: '#222244' },
    { wall: '#556644', window: '#ffffff', trim: '#445533' },
  ];
  const p = palettes[variant % palettes.length];

  const hw = w / 2;

  // Main tower
  ctx.fillStyle = p.wall;
  ctx.fillRect(-hw, -h, w, h);

  // Trim / darker outline
  ctx.strokeStyle = p.trim;
  ctx.lineWidth = 2;
  ctx.strokeRect(-hw, -h, w, h);

  // Windows grid
  const cols   = Math.max(1, Math.round(w / 14));
  const rows   = Math.max(1, Math.round(h / 16));
  const winW   = (w - 4) / cols * 0.55;
  const winH   = (h - 8) / rows * 0.50;
  const padX   = (w - 4) / cols;
  const padY   = (h - 8) / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = -hw + 2 + c * padX + padX * 0.22;
      const wy = -h  + 4 + r * padY + padY * 0.20;
      // Some windows lit, some dark
      const lit = ((r * 3 + c * 7 + variant * 11) % 5) !== 0;
      ctx.fillStyle = lit ? p.window : darken(p.window, 0.7);
      ctx.fillRect(wx, wy, winW, winH);
    }
  }

  // Roof / antenna
  if (variant % 2 === 0) {
    // Flat roof with antenna
    ctx.fillStyle = p.trim;
    ctx.fillRect(-hw, -h - 3, w, 4);
    ctx.fillStyle = '#888888';
    ctx.fillRect(-1.5, -h - 3 - h * 0.15, 3, h * 0.15);
  } else {
    // Stepped top
    ctx.fillStyle = p.trim;
    ctx.fillRect(-hw * 0.7, -h - h * 0.08, w * 0.7, h * 0.08);
    ctx.fillRect(-hw * 0.45, -h - h * 0.15, w * 0.45, h * 0.07);
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// drawBarrel
// ---------------------------------------------------------------------------
export function drawBarrel(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number,
  w: number, h: number,
  variant: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);

  if (variant % 2 === 0) {
    // Oil drum / barrel
    const hw = w * 0.42;
    const topY  = -h;
    const botY  = 0;

    ctx.fillStyle = '#cc4400';
    ctx.beginPath();
    ctx.ellipse(0, botY - h * 0.06, hw, hw * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Body
    ctx.fillStyle = '#cc4400';
    ctx.fillRect(-hw, topY + h * 0.06, hw * 2, h * 0.88);

    // Top cap
    ctx.fillStyle = '#dd5500';
    ctx.beginPath();
    ctx.ellipse(0, topY + h * 0.06, hw, hw * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    // White stripe
    ctx.fillStyle = '#eeeeee';
    ctx.fillRect(-hw, -h * 0.55, hw * 2, h * 0.1);

    // Highlight
    ctx.fillStyle = 'rgba(255,200,100,0.25)';
    ctx.fillRect(-hw * 0.6, topY + h * 0.1, hw * 0.3, h * 0.75);

  } else {
    // Traffic cone
    ctx.fillStyle = '#ff6600';
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(-w * 0.42, 0);
    ctx.lineTo( w * 0.42, 0);
    ctx.closePath();
    ctx.fill();

    // White stripes
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-w * 0.18, -h * 0.65);
    ctx.lineTo( w * 0.18, -h * 0.65);
    ctx.lineTo( w * 0.24, -h * 0.50);
    ctx.lineTo(-w * 0.24, -h * 0.50);
    ctx.closePath();
    ctx.fill();

    // Base
    ctx.fillStyle = '#ff6600';
    ctx.fillRect(-w * 0.5, -h * 0.1, w, h * 0.1);

    // Outline
    ctx.strokeStyle = '#cc4400';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(-w * 0.42, 0);
    ctx.lineTo( w * 0.42, 0);
    ctx.closePath();
    ctx.stroke();
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// drawCashPickup — spinning coin
// ---------------------------------------------------------------------------
export function drawCashPickup(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number,
  size: number,
  frameCount: number,
): void {
  const scaleX = Math.abs(Math.cos(frameCount * 0.12));
  const r      = size / 2;

  ctx.save();
  ctx.translate(cx, cy);

  // Glow
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.6);
  glow.addColorStop(0,   'rgba(255,220,0,0.45)');
  glow.addColorStop(1,   'rgba(255,220,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.6, r * 1.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Coin face (squished for spin effect)
  ctx.scale(scaleX, 1);

  ctx.fillStyle = '#ffd700';
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#cc9900';
  ctx.lineWidth = r * 0.12;
  ctx.stroke();

  // Inner shine
  ctx.fillStyle = '#ffe44d';
  ctx.beginPath();
  ctx.ellipse(-r * 0.2, -r * 0.2, r * 0.55, r * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dollar sign
  if (scaleX > 0.35) {
    ctx.fillStyle = '#cc8800';
    ctx.font = `bold ${Math.max(8, Math.round(r * 1.1))}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', 0, 0);
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// drawDriverPortrait
// ---------------------------------------------------------------------------
export function drawDriverPortrait(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  w: number, h: number,
  driverIndex: number,
): void {
  const di = Math.max(0, Math.min(7, driverIndex));
  const bodyColor   = DRIVER_COLORS[di].body;
  const helmetColor = DRIVER_COLORS[di].helmet;

  ctx.save();
  ctx.translate(x, y);

  // Background gradient
  const bg = ctx.createRadialGradient(w / 2, h * 0.4, 5, w / 2, h * 0.4, w * 0.7);
  bg.addColorStop(0, darken(bodyColor, 0.2));
  bg.addColorStop(1, '#0a0a1a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.82, w * 0.38, h * 0.06, 0, 0, Math.PI * 2);
  ctx.fill();

  // Draw kart (top-down / slight 3/4 perspective, centered)
  const kartW = w * 0.75;
  const kartH = h * 0.52;
  drawKart(ctx, w / 2, h * 0.82, kartW, kartH, di, 'straight');

  // Driver name plate
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, h * 0.85, w, h * 0.15);

  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.max(9, Math.round(h * 0.075))}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(DRIVER_COLORS[di].name, w / 2, h * 0.91);

  // Helmet badge (top of portrait)
  const hR = Math.min(w, h) * 0.14;
  ctx.fillStyle = helmetColor;
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.14, hR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = darken(helmetColor, 0.3);
  ctx.lineWidth = 2;
  ctx.stroke();

  // Visor strip
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.155, hR * 0.7, hR * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flag (bottom right)
  const flagW = w * 0.32;
  const flagH = h * 0.10;
  drawFlag(ctx, w - flagW - 4, h * 0.86, flagW, flagH, di);

  ctx.restore();

  // Country name
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = `${Math.max(7, Math.round(h * 0.055))}px sans-serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(DRIVER_COLORS[di].country, w - 2, h * 0.935);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// drawFlag
// ---------------------------------------------------------------------------
export function drawFlag(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  w: number, h: number,
  driverIndex: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();

  switch (driverIndex) {
    case 0: { // USA — red/white stripes + blue canton
      const stripes = 13;
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#bb0000' : '#ffffff';
        ctx.fillRect(0, i * h / stripes, w, h / stripes);
      }
      ctx.fillStyle = '#002868';
      ctx.fillRect(0, 0, w * 0.40, h * (7 / 13));
      // Stars suggestion
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
          ctx.beginPath();
          ctx.arc(w * 0.05 + c * w * 0.085, h * 0.07 + r * h * 0.12, h * 0.04, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 1: { // UK — Union Jack (simplified)
      ctx.fillStyle = '#012169';
      ctx.fillRect(0, 0, w, h);
      // Diagonals
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = h * 0.28;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(w, 0); ctx.lineTo(0, h); ctx.stroke();
      ctx.strokeStyle = '#cc0000';
      ctx.lineWidth = h * 0.14;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(w, 0); ctx.lineTo(0, h); ctx.stroke();
      // Cross
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = h * 0.35;
      ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
      ctx.strokeStyle = '#cc0000';
      ctx.lineWidth = h * 0.22;
      ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
      break;
    }
    case 2: { // Germany — black/red/gold horizontal stripes
      ctx.fillStyle = '#000000'; ctx.fillRect(0, 0,           w, h / 3);
      ctx.fillStyle = '#dd0000'; ctx.fillRect(0, h / 3,       w, h / 3);
      ctx.fillStyle = '#ffcc00'; ctx.fillRect(0, h * 2 / 3,   w, h / 3);
      break;
    }
    case 3: { // Japan — white + red circle
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#bc002d';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.32, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 4: { // Australia — blue + simplified crosses
      ctx.fillStyle = '#00008b';
      ctx.fillRect(0, 0, w, h);
      // Union Jack in corner (simplified)
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w * 0.5, h * 0.5);
      ctx.fillStyle = '#00008b';
      ctx.fillRect(0, 0, w * 0.5, h * 0.5);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = h * 0.12;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w * 0.5, h * 0.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(w * 0.5, 0); ctx.lineTo(0, h * 0.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(w * 0.25, 0); ctx.lineTo(w * 0.25, h * 0.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, h * 0.25); ctx.lineTo(w * 0.5, h * 0.25); ctx.stroke();
      // Southern cross suggestion (dots)
      ctx.fillStyle = '#ffffff';
      const stars: [number, number][] = [[0.70, 0.25],[0.82, 0.50],[0.65, 0.70],[0.88, 0.72],[0.75, 0.88]];
      for (const [sx, sy] of stars) {
        ctx.beginPath();
        ctx.arc(w * sx, h * sy, h * 0.055, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 5: { // Brazil — green + yellow diamond + blue circle
      ctx.fillStyle = '#009c3b';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffdf00';
      ctx.beginPath();
      ctx.moveTo(w / 2, h * 0.06);
      ctx.lineTo(w * 0.96, h / 2);
      ctx.lineTo(w / 2, h * 0.94);
      ctx.lineTo(w * 0.04, h / 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#002776';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.max(5, Math.round(h * 0.2))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ORDEM', w / 2, h * 0.44);
      ctx.fillText('E PROGRESSO', w / 2, h * 0.58);
      break;
    }
    case 6: { // India — saffron/white/green + blue Ashoka wheel
      ctx.fillStyle = '#ff9933'; ctx.fillRect(0, 0,         w, h / 3);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, h / 3,     w, h / 3);
      ctx.fillStyle = '#138808'; ctx.fillRect(0, h * 2 / 3, w, h / 3);
      // Wheel
      ctx.strokeStyle = '#000080';
      ctx.lineWidth = Math.max(1, h * 0.07);
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.22, 0, Math.PI * 2);
      ctx.stroke();
      // Spokes
      ctx.lineWidth = Math.max(0.5, h * 0.03);
      for (let s = 0; s < 12; s++) {
        const ang = (s / 12) * Math.PI * 2;
        const rIn = Math.min(w, h) * 0.06;
        const rOut = Math.min(w, h) * 0.21;
        ctx.beginPath();
        ctx.moveTo(w / 2 + Math.cos(ang) * rIn, h / 2 + Math.sin(ang) * rIn);
        ctx.lineTo(w / 2 + Math.cos(ang) * rOut, h / 2 + Math.sin(ang) * rOut);
        ctx.stroke();
      }
      break;
    }
    case 7: { // Russia — white/blue/red horizontal stripes
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0,         w, h / 3);
      ctx.fillStyle = '#0039a6'; ctx.fillRect(0, h / 3,     w, h / 3);
      ctx.fillStyle = '#d52b1e'; ctx.fillRect(0, h * 2 / 3, w, h / 3);
      break;
    }
    default:
      ctx.fillStyle = '#888888';
      ctx.fillRect(0, 0, w, h);
  }

  // Flag border
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0, 0, w, h);

  ctx.restore();
}

// ---------------------------------------------------------------------------
// drawPixelText — retro 5x7 pixel font
// Returns total pixel width drawn.
// ---------------------------------------------------------------------------
const PIXEL_FONT: Record<string, number[][]> = {
  'A': [[0,1,1,1,0],[1,0,0,0,1],[1,0,0,0,1],[1,1,1,1,1],[1,0,0,0,1],[1,0,0,0,1],[1,0,0,0,1]],
  'B': [[1,1,1,1,0],[1,0,0,0,1],[1,0,0,0,1],[1,1,1,1,0],[1,0,0,0,1],[1,0,0,0,1],[1,1,1,1,0]],
  'C': [[0,1,1,1,1],[1,0,0,0,0],[1,0,0,0,0],[1,0,0,0,0],[1,0,0,0,0],[1,0,0,0,0],[0,1,1,1,1]],
  'D': [[1,1,1,1,0],[1,0,0,0,1],[1,0,0,0,1],[1,0,0,0,1],[1,0,0,0,1],[1,0,0,0,1],[1,1,1,1,0]],
  'E': [[1,1,1,1,1],[1,0,0,0,0],[1,0,0,0,0],[1,1,1,1,0],[1,0,0,0,0],[1,0,0,0,0],[1,1,1,1,1]],
  'F': [[1,1,1,1,1],[1,0,0,0,0],[1,0,0,0,0],[1,1,1,1,0],[1,0,0,0,0],[1,0,0,0,0],[1,0,0,0,0]],
  'G': [[0,1,1,1,1],[1,0,0,0,0],[1,0,0,0,0],[1,0,1,1,1],[1,0,0,0,1],[1,0,0,0,1],[0,1,1,1,1]],
  'H': [[1,0,0,0,1],[1,0,0,0,1],[1,0,0,0,1],[1,1,1,1,1],[1,0,0,0,1],[1,0,0,0,1],[1,0,0,0,1]],
  'I': [[0,1,1,1,0],[0,0,1,0,0],[0,0,1,0,0],[0,0,1,0,0],[0,0,1,0,0],[0,0,1,0,0],[0,1,1,1,0]],
  'J': [[0,1,1,1,1],[0,0,0,1,0],[0,0,0,1,0],[0,0,0,1,0],[0,0,0,1,0],[1,0,0,1,0],[0,1,1,0,0]],
  'K': [[1,0,0,0,1],[1,0,0,1,0],[1,0,1,0,0],[1,1,0,0,0],[1,0,1,0,0],[1,0,0,1,0],[1,0,0,0,1]],
  'L': [[1,0,0,0,0],[1,0,0,0,0],[1,0,0,0,0],[1,0,0,0,0],[1,0,0,0,0],[1,0,0,0,0],[1,1,1,1,1]],
  'M': [[1,0,0,0,1],[1,1,0,1,1],[1,0,1,0,1],[1,0,0,0,1],[1,0,0,0,1],[1,0,0,0,1],[1,0,0,0,1]],
  'N': [[1,0,0,0,1],[1,1,0,0,1],[1,0,1,0,1],[1,0,0,1,1],[1,0,0,0,1],[1,0,0,0,1],[1,0,0,0,1]],
  'O': [[0,1,1,1,0],[1,0,0,0,1],[1,0,0,0,1],[1,0,0,0,1],[1,0,0,0,1],[1,0,0,0,1],[0,1,1,1,0]],
  'P': [[1,1,1,1,0],[1,0,0,0,1],[1,0,0,0,1],[1,1,1,1,0],[1,0,0,0,0],[1,0,0,0,0],[1,0,0,0,0]],
  'Q': [[0,1,1,1,0],[1,0,0,0,1],[1,0,0,0,1],[1,0,0,0,1],[1,0,1,0,1],[1,0,0,1,0],[0,1,1,0,1]],
  'R': [[1,1,1,1,0],[1,0,0,0,1],[1,0,0,0,1],[1,1,1,1,0],[1,0,1,0,0],[1,0,0,1,0],[1,0,0,0,1]],
  'S': [[0,1,1,1,1],[1,0,0,0,0],[1,0,0,0,0],[0,1,1,1,0],[0,0,0,0,1],[0,0,0,0,1],[1,1,1,1,0]],
  'T': [[1,1,1,1,1],[0,0,1,0,0],[0,0,1,0,0],[0,0,1,0,0],[0,0,1,0,0],[0,0,1,0,0],[0,0,1,0,0]],
  'U': [[1,0,0,0,1],[1,0,0,0,1],[1,0,0,0,1],[1,0,0,0,1],[1,0,0,0,1],[1,0,0,0,1],[0,1,1,1,0]],
  'V': [[1,0,0,0,1],[1,0,0,0,1],[1,0,0,0,1],[1,0,0,0,1],[1,0,0,0,1],[0,1,0,1,0],[0,0,1,0,0]],
  'W': [[1,0,0,0,1],[1,0,0,0,1],[1,0,0,0,1],[1,0,1,0,1],[1,0,1,0,1],[1,1,0,1,1],[1,0,0,0,1]],
  'X': [[1,0,0,0,1],[1,0,0,0,1],[0,1,0,1,0],[0,0,1,0,0],[0,1,0,1,0],[1,0,0,0,1],[1,0,0,0,1]],
  'Y': [[1,0,0,0,1],[1,0,0,0,1],[0,1,0,1,0],[0,0,1,0,0],[0,0,1,0,0],[0,0,1,0,0],[0,0,1,0,0]],
  'Z': [[1,1,1,1,1],[0,0,0,0,1],[0,0,0,1,0],[0,0,1,0,0],[0,1,0,0,0],[1,0,0,0,0],[1,1,1,1,1]],
  '0': [[0,1,1,1,0],[1,0,0,1,1],[1,0,1,0,1],[1,1,0,0,1],[1,0,1,0,1],[1,0,0,0,1],[0,1,1,1,0]],
  '1': [[0,0,1,0,0],[0,1,1,0,0],[0,0,1,0,0],[0,0,1,0,0],[0,0,1,0,0],[0,0,1,0,0],[0,1,1,1,0]],
  '2': [[0,1,1,1,0],[1,0,0,0,1],[0,0,0,0,1],[0,0,0,1,0],[0,0,1,0,0],[0,1,0,0,0],[1,1,1,1,1]],
  '3': [[0,1,1,1,0],[1,0,0,0,1],[0,0,0,0,1],[0,0,1,1,0],[0,0,0,0,1],[1,0,0,0,1],[0,1,1,1,0]],
  '4': [[0,0,0,1,0],[0,0,1,1,0],[0,1,0,1,0],[1,0,0,1,0],[1,1,1,1,1],[0,0,0,1,0],[0,0,0,1,0]],
  '5': [[1,1,1,1,1],[1,0,0,0,0],[1,0,0,0,0],[1,1,1,1,0],[0,0,0,0,1],[0,0,0,0,1],[1,1,1,1,0]],
  '6': [[0,0,1,1,1],[0,1,0,0,0],[1,0,0,0,0],[1,1,1,1,0],[1,0,0,0,1],[1,0,0,0,1],[0,1,1,1,0]],
  '7': [[1,1,1,1,1],[0,0,0,0,1],[0,0,0,1,0],[0,0,1,0,0],[0,1,0,0,0],[0,1,0,0,0],[0,1,0,0,0]],
  '8': [[0,1,1,1,0],[1,0,0,0,1],[1,0,0,0,1],[0,1,1,1,0],[1,0,0,0,1],[1,0,0,0,1],[0,1,1,1,0]],
  '9': [[0,1,1,1,0],[1,0,0,0,1],[1,0,0,0,1],[0,1,1,1,1],[0,0,0,0,1],[0,0,0,1,0],[0,1,1,0,0]],
  ' ': [[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0]],
  '.': [[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0],[0,0,1,0,0],[0,0,1,0,0]],
  ',': [[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0],[0,0,1,0,0],[0,1,0,0,0]],
  '!': [[0,0,1,0,0],[0,0,1,0,0],[0,0,1,0,0],[0,0,1,0,0],[0,0,1,0,0],[0,0,0,0,0],[0,0,1,0,0]],
  '?': [[0,1,1,1,0],[1,0,0,0,1],[0,0,0,0,1],[0,0,0,1,0],[0,0,1,0,0],[0,0,0,0,0],[0,0,1,0,0]],
  ':': [[0,0,0,0,0],[0,0,1,0,0],[0,0,1,0,0],[0,0,0,0,0],[0,0,1,0,0],[0,0,1,0,0],[0,0,0,0,0]],
  '/': [[0,0,0,0,1],[0,0,0,1,0],[0,0,0,1,0],[0,0,1,0,0],[0,0,1,0,0],[0,1,0,0,0],[0,1,0,0,0]],
  '-': [[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0],[0,1,1,1,0],[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0]],
  '+': [[0,0,0,0,0],[0,0,1,0,0],[0,0,1,0,0],[1,1,1,1,1],[0,0,1,0,0],[0,0,1,0,0],[0,0,0,0,0]],
  '$': [[0,0,1,0,0],[0,1,1,1,1],[1,0,1,0,0],[0,1,1,1,0],[0,0,1,0,1],[1,1,1,1,0],[0,0,1,0,0]],
  '#': [[0,1,0,1,0],[0,1,0,1,0],[1,1,1,1,1],[0,1,0,1,0],[1,1,1,1,1],[0,1,0,1,0],[0,1,0,1,0]],
  '%': [[1,1,0,0,1],[1,1,0,1,0],[0,0,0,1,0],[0,0,1,0,0],[0,1,0,0,0],[0,1,0,1,1],[1,0,0,1,1]],
  '"': [[0,1,0,1,0],[0,1,0,1,0],[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0]],
  "'": [[0,0,1,0,0],[0,0,1,0,0],[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0]],
  '(': [[0,0,1,0,0],[0,1,0,0,0],[1,0,0,0,0],[1,0,0,0,0],[1,0,0,0,0],[0,1,0,0,0],[0,0,1,0,0]],
  ')': [[0,0,1,0,0],[0,0,0,1,0],[0,0,0,0,1],[0,0,0,0,1],[0,0,0,0,1],[0,0,0,1,0],[0,0,1,0,0]],
};

export function drawPixelText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  pixelSize: number,
  color: string,
): number {
  ctx.fillStyle = color;
  const charW  = 5;
  const charH  = 7;
  const gap    = 1; // pixel gap between characters

  let curX = x;
  for (const ch of text.toUpperCase()) {
    const bitmap = PIXEL_FONT[ch] ?? PIXEL_FONT['?'];
    for (let row = 0; row < charH; row++) {
      for (let col = 0; col < charW; col++) {
        if (bitmap[row][col]) {
          ctx.fillRect(
            curX + col * pixelSize,
            y    + row * pixelSize,
            pixelSize,
            pixelSize,
          );
        }
      }
    }
    curX += (charW + gap) * pixelSize;
  }
  return curX - x;
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------
function lighten(hex: string, amount: number): string {
  return adjustColor(hex, amount);
}

function darken(hex: string, amount: number): string {
  return adjustColor(hex, -amount);
}

function adjustColor(hex: string, amount: number): string {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 0xff) + Math.round(255 * amount)));
  const g = Math.max(0, Math.min(255, ((num >>  8) & 0xff) + Math.round(255 * amount)));
  const b = Math.max(0, Math.min(255, ( num        & 0xff) + Math.round(255 * amount)));
  return `#${r.toString(16).padStart(2,'0')}${g.toString(16).padStart(2,'0')}${b.toString(16).padStart(2,'0')}`;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  w: number, h: number,
  r: number,
): void {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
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
