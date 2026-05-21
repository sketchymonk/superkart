// SkyRenderer.ts
// Renders the sky background with parallax scrolling to an offscreen canvas,
// then blits it each frame with a horizontal scroll offset.

import { SkyDescriptor } from '../track/SegmentTypes';
import { SCREEN_W, HORIZON_Y } from '../constants';

export class SkyRenderer {
  private offscreen: HTMLCanvasElement;
  private offCtx: CanvasRenderingContext2D;
  private lastSkyKey: string = '';

  constructor() {
    this.offscreen = document.createElement('canvas');
    this.offscreen.width  = SCREEN_W * 2; // double width so we can tile seamlessly
    this.offscreen.height = HORIZON_Y;
    this.offCtx = this.offscreen.getContext('2d')!;
  }

  // -------------------------------------------------------------------------
  // prepare — render the full sky to the offscreen canvas.
  // Only re-renders when the sky descriptor changes.
  // -------------------------------------------------------------------------
  prepare(sky: SkyDescriptor): void {
    const key = JSON.stringify(sky);
    if (key === this.lastSkyKey) return;
    this.lastSkyKey = key;

    const ctx = this.offCtx;
    const W   = this.offscreen.width;   // SCREEN_W * 2
    const H   = this.offscreen.height;  // HORIZON_Y

    ctx.clearRect(0, 0, W, H);

    // ------------------------------------------------------------------
    // 1. Sky gradient (topColor → midColor → bottomColor)
    // ------------------------------------------------------------------
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0,    sky.topColor);
    grad.addColorStop(0.55, sky.midColor);
    grad.addColorStop(1,    sky.bottomColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // ------------------------------------------------------------------
    // 2. Sun / moon
    // ------------------------------------------------------------------
    if (sky.timeOfDay === 'day') {
      // Yellow sun near top-right
      const sunX = W * 0.72;
      const sunY = H * 0.20;
      const sunR = H * 0.14;
      const sunGlow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunR * 2.2);
      sunGlow.addColorStop(0,    'rgba(255,255,160,0.95)');
      sunGlow.addColorStop(0.35, 'rgba(255,230,60,0.6)');
      sunGlow.addColorStop(1,    'rgba(255,200,0,0)');
      ctx.fillStyle = sunGlow;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR * 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffee88';
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.fill();

    } else if (sky.timeOfDay === 'dusk') {
      // Orange sun low on horizon
      const sunX = W * 0.40;
      const sunY = H * 0.80;
      const sunR = H * 0.18;
      const sunGlow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunR * 2.8);
      sunGlow.addColorStop(0,    'rgba(255,140,0,0.95)');
      sunGlow.addColorStop(0.45, 'rgba(255,60,0,0.5)');
      sunGlow.addColorStop(1,    'rgba(255,0,0,0)');
      ctx.fillStyle = sunGlow;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR * 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff8800';
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.fill();
      // Horizon glow band
      const horizGrad = ctx.createLinearGradient(0, H * 0.60, 0, H);
      horizGrad.addColorStop(0, 'rgba(255,80,0,0)');
      horizGrad.addColorStop(1, 'rgba(255,120,20,0.45)');
      ctx.fillStyle = horizGrad;
      ctx.fillRect(0, H * 0.60, W, H * 0.40);

    } else {
      // Night — white moon + stars
      const moonX = W * 0.68;
      const moonY = H * 0.22;
      const moonR = H * 0.11;
      ctx.fillStyle = '#e8e8cc';
      ctx.beginPath();
      ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
      ctx.fill();
      // Moon crescent shadow
      ctx.fillStyle = sky.topColor;
      ctx.beginPath();
      ctx.arc(moonX + moonR * 0.35, moonY - moonR * 0.1, moonR * 0.82, 0, Math.PI * 2);
      ctx.fill();
      // Stars
      const rng = seededRng(99);
      for (let s = 0; s < 80; s++) {
        const sx = rng() * W;
        const sy = rng() * H * 0.85;
        const sr = rng() * 1.5 + 0.4;
        const alpha = rng() * 0.7 + 0.3;
        ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // ------------------------------------------------------------------
    // 3. Procedural clouds
    // ------------------------------------------------------------------
    if (sky.cloudDensity > 0) {
      const cloudCount = Math.round(sky.cloudDensity * 18);
      const rng = seededRng(hashString(key) & 0xffff);
      for (let c = 0; c < cloudCount; c++) {
        const cx = rng() * W;
        const cy = rng() * H * 0.70;
        const cr = (rng() * 0.08 + 0.04) * W;
        const puffs = 4 + Math.floor(rng() * 4);
        ctx.globalAlpha = sky.cloudDensity * (0.4 + rng() * 0.45);
        ctx.fillStyle = sky.cloudColor;
        for (let p = 0; p < puffs; p++) {
          const px = cx + (rng() - 0.5) * cr * 2.2;
          const py = cy + (rng() - 0.5) * cr * 0.55;
          const pr = cr * (0.45 + rng() * 0.55);
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }

    // ------------------------------------------------------------------
    // 4. Mountain silhouette
    // ------------------------------------------------------------------
    if (sky.hasMountains) {
      const rng = seededRng(hashString(key + 'mnt') & 0xffff);
      const peakCount = 8;
      const mountColor = sky.timeOfDay === 'night'
        ? 'rgba(15,15,30,0.85)'
        : sky.timeOfDay === 'dusk'
          ? 'rgba(80,30,10,0.75)'
          : 'rgba(60,70,80,0.70)';

      ctx.fillStyle = mountColor;
      ctx.beginPath();
      ctx.moveTo(0, H);
      let px = 0;
      while (px < W) {
        const peakH  = H * (0.25 + rng() * 0.40);
        const peakW  = W / peakCount * (0.5 + rng() * 1.0);
        ctx.lineTo(px + peakW / 2, H - peakH);
        ctx.lineTo(px + peakW,     H);
        px += peakW;
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      // Snow caps (day only)
      if (sky.timeOfDay === 'day') {
        ctx.fillStyle = 'rgba(240,245,255,0.85)';
        const rng2 = seededRng(hashString(key + 'snow') & 0xffff);
        px = 0;
        while (px < W) {
          const peakH  = H * (0.25 + rng2() * 0.40);
          const peakW  = W / peakCount * (0.5 + rng2() * 1.0);
          const capH   = peakH * (0.15 + rng2() * 0.15);
          const peakX  = px + peakW / 2;
          const peakY  = H - peakH;
          ctx.beginPath();
          ctx.moveTo(peakX, peakY);
          ctx.lineTo(peakX - capH * 1.4, peakY + capH);
          ctx.lineTo(peakX + capH * 1.4, peakY + capH);
          ctx.closePath();
          ctx.fill();
          px += peakW;
        }
      }
    }

    // ------------------------------------------------------------------
    // 5. City silhouette
    // ------------------------------------------------------------------
    if (sky.hasCity) {
      const rng = seededRng(hashString(key + 'city') & 0xffff);
      ctx.fillStyle = sky.cityColor;

      const buildingCount = Math.floor(W / 18);
      let bx = 0;
      for (let b = 0; b < buildingCount; b++) {
        const bw = 10 + rng() * 18;
        const bh = H * (0.15 + rng() * 0.55);
        ctx.fillRect(bx, H - bh, bw, bh);

        // Windows (tiny dots of light)
        if (sky.timeOfDay === 'night' || sky.timeOfDay === 'dusk') {
          const winAlpha = sky.timeOfDay === 'night' ? 0.80 : 0.45;
          ctx.fillStyle = `rgba(255,220,100,${winAlpha})`;
          const cols = Math.floor(bw / 5);
          const rows = Math.floor(bh / 6);
          for (let wr = 0; wr < rows; wr++) {
            for (let wc = 0; wc < cols; wc++) {
              if (rng() > 0.45) {
                ctx.fillRect(bx + 2 + wc * 5, H - bh + 2 + wr * 6, 2, 3);
              }
            }
          }
          ctx.fillStyle = sky.cityColor;
        }

        bx += bw + rng() * 4;
      }
    }
  }

  // -------------------------------------------------------------------------
  // draw — blit the offscreen canvas with parallax scroll
  // -------------------------------------------------------------------------
  draw(ctx: CanvasRenderingContext2D, scrollX: number): void {
    const W = SCREEN_W;
    const H = HORIZON_Y;
    // Wrap into [0, W) range
    const sx = ((scrollX % W) + W) % W;
    // Draw first copy
    ctx.drawImage(this.offscreen, -sx, 0, W, H, 0, 0, W, H);
    // Draw second copy to fill the gap on the right
    if (sx > 0) {
      ctx.drawImage(this.offscreen, W - sx, 0, W, H, 0, 0, W, H);
    }
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Simple seeded pseudo-random number generator (mulberry32). */
function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s  += 0x6d2b79f5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** djb2-style hash of a string → 32-bit integer. */
function hashString(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i++) {
    h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0;
  }
  return h;
}
