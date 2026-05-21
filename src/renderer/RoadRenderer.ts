// RoadRenderer.ts
// Core pseudo-3D segment-based road renderer (OutRun style).
// Projects world segments into screen space, then draws back-to-front.

import { Segment, SegmentProjection } from '../track/SegmentTypes';
import {
  SCREEN_W, SCREEN_H, HORIZON_Y,
  CAMERA_DEPTH, CAMERA_HEIGHT,
  SEGMENT_LENGTH, ROAD_WIDTH, DRAW_DISTANCE,
} from '../constants';

export class RoadRenderer {
  // -------------------------------------------------------------------------
  // projectSegments
  // Computes and stores proj on each visible segment.
  // Returns cumulative curve X offset (used to scroll the sky).
  // -------------------------------------------------------------------------
  projectSegments(
    segments: Segment[],
    playerPos: number,
    playerLateralPos: number,
  ): number {
    const N = segments.length;
    if (N === 0) return 0;

    const playerSegIdx = Math.floor(playerPos / SEGMENT_LENGTH) % N;
    const segOffset    = playerPos % SEGMENT_LENGTH; // distance inside current segment

    // Camera lateral offset (world units). Positive lateral = kart shifted right.
    let cameraX = -playerLateralPos * ROAD_WIDTH;
    let cameraY = 0;   // accumulated hill offset in screen pixels
    let totalCurveX = 0;

    for (let i = 0; i < DRAW_DISTANCE; i++) {
      const seg = segments[(playerSegIdx + i) % N];

      // Distance from camera to this segment's near edge (world units)
      const worldZ = Math.max(1, i * SEGMENT_LENGTH - segOffset);

      // Perspective scale factor
      // CAMERA_DEPTH / worldZ gives "1/z", scale to screen half-height
      const scale = (CAMERA_DEPTH / worldZ) * SCREEN_H * 0.5;

      // Road center projected to screen
      const screenX = SCREEN_W / 2 + scale * cameraX;

      // Road surface is at world Y=0; camera is at world Y=CAMERA_HEIGHT.
      // Relative Y of road to camera = 0 - CAMERA_HEIGHT = -CAMERA_HEIGHT
      // In screen space: positive scale * CAMERA_HEIGHT pushes point below horizon.
      const screenY = HORIZON_Y + scale * CAMERA_HEIGHT + cameraY;

      const roadW = scale * ROAD_WIDTH;

      const proj: SegmentProjection = { screenY, screenX, roadW, scale };
      seg.proj = proj;

      // Accumulate for next segment
      cameraX    += seg.curve;
      cameraY    += seg.hill;
      totalCurveX += seg.curve;
    }

    return totalCurveX;
  }

  // -------------------------------------------------------------------------
  // draw
  // Renders terrain + road + rumble strips + lane dividers back-to-front.
  // -------------------------------------------------------------------------
  draw(
    ctx: CanvasRenderingContext2D,
    segments: Segment[],
    playerPos: number,
    frameCount: number,
  ): void {
    const N = segments.length;
    if (N === 0) return;

    const playerSegIdx = Math.floor(playerPos / SEGMENT_LENGTH) % N;

    // Draw from far to near so near segments overdraw far ones correctly.
    for (let i = DRAW_DISTANCE - 1; i >= 0; i--) {
      const seg     = segments[(playerSegIdx + i) % N];
      const segNext = segments[(playerSegIdx + Math.max(0, i - 1)) % N];

      const proj = seg.proj;
      if (!proj) continue;

      // Skip completely above horizon or below screen
      if (proj.screenY < HORIZON_Y && i !== 0) continue;
      if (proj.screenY >= SCREEN_H) continue;

      const projNext: SegmentProjection | undefined = segNext.proj ?? undefined;

      // Top of this band (clamp to horizon)
      const yTop = Math.max(HORIZON_Y, Math.round(proj.screenY));

      // Bottom of this band (next segment's y, or screen bottom for segment 0)
      const yBot = i === 0
        ? SCREEN_H
        : Math.min(SCREEN_H, Math.round(projNext?.screenY ?? SCREEN_H));

      if (yTop >= yBot) continue;

      const bandH = yBot - yTop;

      // Next-segment projection values (fall back to current if unavailable)
      const nx     = projNext?.screenX ?? proj.screenX;
      const nRoadW = projNext?.roadW   ?? proj.roadW;

      // ----------------------------------------------------------------
      // 3. Terrain band (full-width rectangle)
      // ----------------------------------------------------------------
      ctx.fillStyle = seg.leftColor;
      ctx.fillRect(0, yTop, SCREEN_W, bandH);

      // ----------------------------------------------------------------
      // 4. Road trapezoid
      // ----------------------------------------------------------------
      ctx.fillStyle = seg.roadColor;
      ctx.beginPath();
      ctx.moveTo(nx             - nRoadW, yBot);
      ctx.lineTo(nx             + nRoadW, yBot);
      ctx.lineTo(proj.screenX   + proj.roadW, yTop);
      ctx.lineTo(proj.screenX   - proj.roadW, yTop);
      ctx.closePath();
      ctx.fill();

      // ----------------------------------------------------------------
      // 5. Rumble strips (alternating every 4 segments)
      // ----------------------------------------------------------------
      const rumbleOn = seg.index % 4 < 2;
      if (rumbleOn) {
        const rumbleW_top = proj.roadW * 0.14;
        const rumbleW_bot = nRoadW     * 0.14;

        // Left rumble
        ctx.fillStyle = seg.rumbleLeft;
        ctx.beginPath();
        ctx.moveTo(nx           - nRoadW,              yBot);
        ctx.lineTo(nx           - nRoadW + rumbleW_bot, yBot);
        ctx.lineTo(proj.screenX - proj.roadW + rumbleW_top, yTop);
        ctx.lineTo(proj.screenX - proj.roadW,          yTop);
        ctx.closePath();
        ctx.fill();

        // Right rumble
        ctx.fillStyle = seg.rumbleRight;
        ctx.beginPath();
        ctx.moveTo(nx           + nRoadW,              yBot);
        ctx.lineTo(nx           + nRoadW - rumbleW_bot, yBot);
        ctx.lineTo(proj.screenX + proj.roadW - rumbleW_top, yTop);
        ctx.lineTo(proj.screenX + proj.roadW,          yTop);
        ctx.closePath();
        ctx.fill();
      }

      // ----------------------------------------------------------------
      // 6. Lane dividers (asphalt only, dashed via index pattern)
      // ----------------------------------------------------------------
      if (seg.surface === 'asphalt' && seg.index % 6 < 3) {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        const dashW_top = Math.max(1, proj.roadW * 0.025);
        const dashW_bot = Math.max(1, nRoadW     * 0.025);

        // Two dividers at 1/3 and 2/3 road width (both sides of center)
        const offsets: number[] = [-1/3, 1/3];
        for (const frac of offsets) {
          ctx.beginPath();
          ctx.moveTo(nx           + nRoadW     * frac - dashW_bot, yBot);
          ctx.lineTo(nx           + nRoadW     * frac + dashW_bot, yBot);
          ctx.lineTo(proj.screenX + proj.roadW * frac + dashW_top, yTop);
          ctx.lineTo(proj.screenX + proj.roadW * frac - dashW_top, yTop);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // ----------------------------------------------------------------
    // Draw the terrain on either side of the road edges
    // (fill from the far road edge to the screen edge for the whole
    // visible road strip, back-to-front already handled above)
    // ----------------------------------------------------------------
    // The full-width terrain rect already covers both sides, so nothing
    // extra is needed here.
  }
}
