// Renderer.ts
// Top-level renderer that orchestrates all sub-renderers.

import { RoadRenderer }   from './RoadRenderer';
import { SkyRenderer }    from './SkyRenderer';
import { SpriteRenderer } from './SpriteRenderer';
import { HUDRenderer }    from './HUDRenderer';
import { Segment, TrackDefinition } from '../track/SegmentTypes';
import { KartState }      from '../physics/KartState';
import { SCREEN_W, SCREEN_H } from '../constants';

export class Renderer {
  private road:    RoadRenderer;
  private sky:     SkyRenderer;
  private sprites: SpriteRenderer;
  public  hud:     HUDRenderer;   // public so Game can call hud.addCashPopup()

  constructor(private ctx: CanvasRenderingContext2D) {
    this.road    = new RoadRenderer();
    this.sky     = new SkyRenderer();
    this.sprites = new SpriteRenderer();
    this.hud     = new HUDRenderer();
  }

  // -------------------------------------------------------------------------
  // Call once per track load to cache the sky offscreen canvas.
  // -------------------------------------------------------------------------
  prepareTrack(trackDef: TrackDefinition): void {
    this.sky.prepare(trackDef.sky);
  }

  // -------------------------------------------------------------------------
  // Per-frame update (animates HUD popups, etc.)
  // -------------------------------------------------------------------------
  update(dt: number): void {
    this.hud.update(dt);
  }

  // -------------------------------------------------------------------------
  // Full race frame render.
  // -------------------------------------------------------------------------
  drawRace(
    segments:    Segment[],
    playerKart:  KartState,
    aiKarts:     KartState[],
    frameCount:  number,
    countdown:   number,
  ): void {
    // 1. Project all visible segments (stores proj on each Segment)
    const curveX = this.road.projectSegments(
      segments,
      playerKart.position,
      playerKart.lateralPos,
    );

    // 2. Draw sky with parallax scroll proportional to accumulated curve
    this.sky.draw(this.ctx, curveX * 8);

    // 3. Draw terrain bands + road trapezoids + rumble + lane dividers
    this.road.draw(this.ctx, segments, playerKart.position, frameCount);

    // 4. Draw roadside sprites + AI karts + player kart
    this.sprites.collectAndDraw(
      this.ctx,
      segments,
      playerKart,
      aiKarts,
      playerKart.position,
      frameCount,
    );

    // 5. Draw HUD overlay
    this.hud.draw(this.ctx, playerKart, countdown, frameCount);
  }

  // -------------------------------------------------------------------------
  // Clear the canvas (call before drawRace or for blank screens).
  // -------------------------------------------------------------------------
  clear(): void {
    this.ctx.fillStyle = '#000000';
    this.ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  }
}
