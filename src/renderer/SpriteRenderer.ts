// SpriteRenderer.ts
// Collects, sorts, and draws all billboard sprites (roadside objects, karts)
// using depth-sorted back-to-front rendering.

import { Segment, SpriteRef } from '../track/SegmentTypes';
import { KartState } from '../physics/KartState';
import {
  SCREEN_W, SCREEN_H, HORIZON_Y,
  SEGMENT_LENGTH, ROAD_WIDTH,
  KART_WORLD_W, KART_WORLD_H,
  DRAW_DISTANCE,
} from '../constants';
import {
  drawKart,
  drawTree,
  drawCactus,
  drawRock,
  drawBuilding,
  drawBarrel,
  drawCashPickup,
} from './ProceduralGraphics';

// Approximate world heights for roadside sprite types (used for sizing)
const SPRITE_WORLD_H: Record<SpriteRef['type'], number> = {
  tree:     120,
  sign:      60,
  cash:      30,
  building: 200,
  cactus:   100,
  rock:      60,
  barrel:    50,
};

interface RenderSprite {
  screenX:     number;
  screenY:     number;
  screenW:     number;
  screenH:     number;
  worldZ:      number;   // for depth sort (larger = farther)
  type:        'kart' | 'sprite';
  driverIndex?: number;
  facing?:     'left' | 'straight' | 'right';
  spriteRef?:  SpriteRef;
  frameCount?: number;
}

export class SpriteRenderer {
  // -------------------------------------------------------------------------
  // collectAndDraw
  // -------------------------------------------------------------------------
  collectAndDraw(
    ctx: CanvasRenderingContext2D,
    segments: Segment[],
    playerKart: KartState,
    aiKarts: KartState[],
    playerPos: number,
    frameCount: number,
  ): void {
    const N = segments.length;
    if (N === 0) return;

    const trackLength    = N * SEGMENT_LENGTH;
    const playerSegIdx   = Math.floor(playerPos / SEGMENT_LENGTH) % N;
    const sprites: RenderSprite[] = [];

    // ----------------------------------------------------------------
    // 1. Collect roadside sprites from visible segments
    // ----------------------------------------------------------------
    for (let i = 1; i < DRAW_DISTANCE; i++) {
      const seg = segments[(playerSegIdx + i) % N];
      if (!seg.proj) continue;
      if (seg.proj.screenY < HORIZON_Y) continue;
      if (seg.proj.screenY >= SCREEN_H) continue;

      for (const sprRef of seg.sprites) {
        const worldH  = SPRITE_WORLD_H[sprRef.type] ?? 80;
        const worldW  = worldH * 0.7;
        const screenH = seg.proj.scale * worldH;
        const screenW = seg.proj.scale * worldW;

        // Lateral offset: sprite offset is in [-3 .. 3] range outside road
        // Road edge = ± roadW; sprite.offset pushes further out
        const lateralWU = sprRef.offset * ROAD_WIDTH * 2.5;
        const screenX   = seg.proj.screenX + (lateralWU / ROAD_WIDTH) * seg.proj.roadW;
        const screenY   = seg.proj.screenY;

        sprites.push({
          screenX,
          screenY,
          screenW,
          screenH,
          worldZ:    i,
          type:      'sprite',
          spriteRef: sprRef,
          frameCount,
        });
      }
    }

    // ----------------------------------------------------------------
    // 2. Collect AI karts within view
    // ----------------------------------------------------------------
    for (const ai of aiKarts) {
      const relPos  = normalizeRelPos(ai.position - playerPos, trackLength);
      // Only draw karts that are ahead (positive) and within draw range
      if (relPos <= 0 || relPos > DRAW_DISTANCE * SEGMENT_LENGTH) continue;

      const aiSegDist = relPos / SEGMENT_LENGTH;
      const aiSegIdx  = (playerSegIdx + Math.floor(aiSegDist)) % N;
      const seg       = segments[(aiSegIdx + N) % N];
      if (!seg.proj) continue;
      if (seg.proj.screenY < HORIZON_Y) continue;
      if (seg.proj.screenY >= SCREEN_H) continue;

      const screenH   = seg.proj.scale * KART_WORLD_H;
      const screenW   = seg.proj.scale * KART_WORLD_W;
      const lateralPx = ai.lateralPos * seg.proj.roadW;
      const screenX   = seg.proj.screenX + lateralPx;
      const screenY   = seg.proj.screenY;

      // Facing direction based on lateral speed
      const facing: 'left' | 'straight' | 'right' =
        ai.lateralSpeed < -5 ? 'left'
        : ai.lateralSpeed >  5 ? 'right'
        : 'straight';

      sprites.push({
        screenX,
        screenY,
        screenW,
        screenH,
        worldZ:      Math.floor(aiSegDist),
        type:        'kart',
        driverIndex: ai.driverIndex,
        facing,
      });
    }

    // ----------------------------------------------------------------
    // 3. Sort far-to-near (descending worldZ) so near overdraw far
    // ----------------------------------------------------------------
    sprites.sort((a, b) => b.worldZ - a.worldZ);

    // ----------------------------------------------------------------
    // 4. Draw each sprite
    // ----------------------------------------------------------------
    for (const sp of sprites) {
      // Skip sprites that ended up above horizon after sorting
      if (sp.screenY - sp.screenH > SCREEN_H) continue;
      if (sp.screenY < HORIZON_Y) continue;

      if (sp.type === 'kart') {
        // cx, cy = center-bottom of kart
        const cx = sp.screenX;
        const cy = sp.screenY;
        const w  = Math.max(8, sp.screenW);
        const h  = Math.max(6, sp.screenH);

        // Clip karts if above horizon
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, HORIZON_Y, SCREEN_W, SCREEN_H - HORIZON_Y);
        ctx.clip();
        drawKart(ctx, cx, cy, w, h, sp.driverIndex ?? 0, sp.facing ?? 'straight');
        ctx.restore();

      } else if (sp.type === 'sprite' && sp.spriteRef) {
        const ref = sp.spriteRef;
        const cx  = sp.screenX;
        const cy  = sp.screenY; // bottom of sprite sits on road
        const w   = Math.max(4, sp.screenW);
        const h   = Math.max(4, sp.screenH);

        // Clip sprites to below horizon
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, HORIZON_Y, SCREEN_W, SCREEN_H - HORIZON_Y);
        ctx.clip();

        switch (ref.type) {
          case 'tree':
            drawTree(ctx, cx, cy, w, h, ref.variant);
            break;
          case 'cactus':
            drawCactus(ctx, cx, cy, w, h, ref.variant);
            break;
          case 'rock':
            drawRock(ctx, cx, cy, w, h, ref.variant);
            break;
          case 'building':
            drawBuilding(ctx, cx, cy, w, h, ref.variant);
            break;
          case 'barrel':
            drawBarrel(ctx, cx, cy, w, h, ref.variant);
            break;
          case 'cash': {
            const size = Math.max(8, Math.min(w, h) * 0.8);
            drawCashPickup(ctx, cx, cy - size / 2, size, sp.frameCount ?? 0);
            break;
          }
          case 'sign':
            // Simple road sign
            drawSign(ctx, cx, cy, w, h, ref.variant);
            break;
          default:
            break;
        }

        ctx.restore();
      }
    }

    // ----------------------------------------------------------------
    // 5. Draw PLAYER kart (fixed position at bottom of screen)
    // ----------------------------------------------------------------
    drawPlayerKart(ctx, playerKart, frameCount);
  }
}

// -------------------------------------------------------------------------
// Draw the player's own kart at the fixed bottom-center position
// -------------------------------------------------------------------------
function drawPlayerKart(
  ctx: CanvasRenderingContext2D,
  kart: KartState,
  frameCount: number,
): void {
  const kartW  = 120;
  const kartH  =  80;
  const cx     = SCREEN_W / 2 + kart.lateralPos * 80;
  const cy     = SCREEN_H - 60;

  // Turbo flame behind the kart
  if (kart.turboActive) {
    const flameLen = kartH * (0.8 + 0.4 * Math.sin(frameCount * 0.35));
    const flameCX  = cx;
    const flameBotY = cy + kartH * 0.08;

    // Outer flame (blue/white hot)
    const flameGrad = ctx.createLinearGradient(flameCX, flameBotY, flameCX, flameBotY + flameLen);
    flameGrad.addColorStop(0,   'rgba(255,255,255,0.95)');
    flameGrad.addColorStop(0.25,'rgba(0,200,255,0.85)');
    flameGrad.addColorStop(0.60,'rgba(255,120,0,0.65)');
    flameGrad.addColorStop(1,   'rgba(255,60,0,0)');
    ctx.fillStyle = flameGrad;
    ctx.beginPath();
    ctx.moveTo(flameCX - kartW * 0.22, flameBotY);
    ctx.quadraticCurveTo(flameCX, flameBotY + flameLen * 0.5, flameCX - kartW * 0.04, flameBotY + flameLen);
    ctx.lineTo(flameCX + kartW * 0.04, flameBotY + flameLen);
    ctx.quadraticCurveTo(flameCX, flameBotY + flameLen * 0.5, flameCX + kartW * 0.22, flameBotY);
    ctx.closePath();
    ctx.fill();

    // Inner flame (brighter)
    const innerGrad = ctx.createLinearGradient(flameCX, flameBotY, flameCX, flameBotY + flameLen * 0.7);
    innerGrad.addColorStop(0,   'rgba(255,255,255,1)');
    innerGrad.addColorStop(0.5, 'rgba(100,220,255,0.9)');
    innerGrad.addColorStop(1,   'rgba(0,150,255,0)');
    ctx.fillStyle = innerGrad;
    ctx.beginPath();
    ctx.moveTo(flameCX - kartW * 0.10, flameBotY);
    ctx.quadraticCurveTo(flameCX, flameBotY + flameLen * 0.4, flameCX, flameBotY + flameLen * 0.7);
    ctx.lineTo(flameCX + 0.5, flameBotY + flameLen * 0.7);
    ctx.quadraticCurveTo(flameCX, flameBotY + flameLen * 0.4, flameCX + kartW * 0.10, flameBotY);
    ctx.closePath();
    ctx.fill();
  }

  // Shadow on road
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, kartW * 0.45, kartH * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Player facing direction from lateral speed
  const facing: 'left' | 'straight' | 'right' =
    kart.lateralSpeed < -5 ? 'left'
    : kart.lateralSpeed >  5 ? 'right'
    : 'straight';

  drawKart(ctx, cx, cy, kartW, kartH, kart.driverIndex, facing);

  // Spin-out effect — spinning highlight
  if (kart.spinOut) {
    const spinAlpha = 0.6 + 0.4 * Math.sin(frameCount * 0.8);
    ctx.strokeStyle = `rgba(255,80,0,${spinAlpha.toFixed(2)})`;
    ctx.lineWidth   = 3;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.ellipse(cx, cy - kartH / 2, kartW * 0.6, kartH * 0.4, frameCount * 0.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

// -------------------------------------------------------------------------
// Simple road sign drawing
// -------------------------------------------------------------------------
function drawSign(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number,
  w: number, h: number,
  variant: number,
): void {
  const postW  = Math.max(2, w * 0.10);
  const postH  = h * 0.45;
  const boardW = w * 0.85;
  const boardH = h * 0.45;

  // Post
  ctx.fillStyle = '#888888';
  ctx.fillRect(cx - postW / 2, cy - postH, postW, postH);

  // Board
  const boardColors = ['#dd4400', '#0055cc', '#228800', '#ccaa00'];
  ctx.fillStyle = boardColors[variant % boardColors.length];
  ctx.fillRect(cx - boardW / 2, cy - postH - boardH, boardW, boardH);

  // Border
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth   = Math.max(1, w * 0.05);
  ctx.strokeRect(cx - boardW / 2 + 1, cy - postH - boardH + 1, boardW - 2, boardH - 2);

  // Exclamation / arrow inside (very small — approximate)
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.max(6, Math.round(boardH * 0.6))}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(variant % 2 === 0 ? '!' : '»', cx, cy - postH - boardH / 2);
}

// -------------------------------------------------------------------------
// Helper: normalise a relative track position to [-trackLength/2, trackLength/2]
// so we can tell whether a kart is ahead or behind regardless of lap wrap.
// -------------------------------------------------------------------------
function normalizeRelPos(relPos: number, trackLength: number): number {
  const half = trackLength / 2;
  while (relPos >  half) relPos -= trackLength;
  while (relPos < -half) relPos += trackLength;
  return relPos;
}
